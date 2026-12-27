#!/usr/bin/env node
/* Trainer vorher/nachher: jede Stimme jedes Stücks geht mit künstlichen Aufnahmen (tests/klang.mjs) durch Erkennung und
 * Bewertung in zwei Fassungen, verglichen wird Note für Note (Konzept „Schneller arbeiten“).
 *
 *   node tools/trainer-vergleich.mjs                  Merge-Basis mit main gegen den Arbeitsstand, alle Stücke
 *   --von <Commit|Ordner> --bis <Commit|Ordner>       andere Fassungen (Ordner: einer mit docs/js)
 *   --nur milonga,canon  --stimme gitarre             nur diese Stücke bzw. Stimmen
 *   --tempo 0.7,1  (Vielfache; über 4: Schläge/min)   --faelle rein,klingend,fehler,verschoben,akkord   --seeds 1,2
 *   --gruendlich       viel mehr Tempi, Fälle und Zufallsreihen (dauert ein Vielfaches)
 *   --trotzdem         auch rechnen, wenn Erkennung und Bewertung in beiden Fassungen dieselben sind
 *   --privat <Ordner>  das private Repo mit den geschützten Stücken (Vorgabe: ../vanillekipferl-combo-privat)
 *   --daten <Ordner>   Stück-Daten (*.json) aus diesem Ordner statt docs/songs/   --kerne <n>
 *
 * Rückgabe: 0 nichts schlechter (Besseres und anders Benanntes wird genannt), 1 etwas wurde schlechter, 2 nicht prüfbar.
 * Geschützte Stücke werden aus den Quellen des privaten Repos mit einem Probe-Passwort gebaut und verschlüsselt unter
 * ~/.cache/vanillekipferl-combo/trainer-vergleich/ gemerkt (Schlüssel: Inhalt von Quellen und Bauwerkzeug). Das echte
 * Passwort braucht und liest das Werkzeug nie. */
import { Worker } from "node:worker_threads";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { availableParallelism, getPriority, homedir, loadavg, setPriority, tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ARTEN, abschnitte, dauerVon, faelleFuer, fallName, fassungLaden, zahl, zielBeider } from "./trainer-vergleich-kern.mjs";

const WURZEL = resolve(fileURLToPath(new URL("..", import.meta.url)));
const KERN = new URL("./trainer-vergleich-kern.mjs", import.meta.url);
const PROBE = "Probe-Passwort-nur-fuer-Tests";
const KLEIN = 1500;          // Sekunden Aufnahme: darunter wartet der Lauf nicht auf die Sperre der schweren Läufe
const ZEIGE = 12;            // so viele Noten je Stimme und Art werden ohne --alle-noten genannt
const start = Date.now();
let gewartet = 0;            // Millisekunden an der Sperre

class Nichts extends Error {}   // nicht prüfbar, mit Meldung und ohne Stacktrace

// ------------------------------------------------------------------ Angaben

function angaben(argv) {
  const o = { nur: null, stimme: null, tempi: null, arten: null, seeds: null };
  const flaggen = { "--gruendlich": "gruendlich", "--trotzdem": "trotzdem", "--alle-noten": "alleNoten" };
  const werte = { "--von": "von", "--bis": "bis", "--nur": "nur", "--stimme": "stimme", "--tempo": "tempi", "--faelle": "arten",
    "--seeds": "seeds", "--privat": "privat", "--daten": "daten", "--kerne": "kerne" };
  for (let i = 0; i < argv.length; i++) {
    const [k, direkt] = argv[i].split(/=(.*)/s);
    if (flaggen[k]) { o[flaggen[k]] = true; continue; }
    const wert = direkt ?? argv[++i];
    if (!werte[k] || wert === undefined) throw new Nichts(`unbekannte oder unvollständige Angabe: ${argv[i] ?? k}\nAufruf: siehe den Kopf von tools/trainer-vergleich.mjs`);
    o[werte[k]] = wert;
  }
  const liste = (x) => (x === null ? null : x.split(",").map((s) => s.trim()).filter(Boolean));
  const zahlen = (x, was) => liste(x)?.map((s) => { const n = Number(s); if (!(n > 0)) throw new Nichts(`${was}: „${s}“ ist keine Zahl`); return n; }) ?? null;
  o.nur = liste(o.nur); o.stimme = liste(o.stimme); o.arten = liste(o.arten);
  o.tempi = zahlen(o.tempi, "--tempo"); o.seeds = zahlen(o.seeds, "--seeds");
  for (const a of o.arten || []) if (!ARTEN.includes(a)) throw new Nichts(`--faelle: „${a}“ gibt es nicht (${ARTEN.join(", ")})`);
  return o;
}

// ------------------------------------------------------------------ Fassungen

function git(...args) {
  const r = spawnSync("git", ["-C", WURZEL, ...args], { maxBuffer: 200 * 1024 * 1024 });
  if (r.status !== 0) throw new Nichts(`git ${args.join(" ")}: ${String(r.stderr || r.error?.message).trim()}`);
  return r.stdout;
}
const kurz = (c) => String(git("rev-parse", "--short=8", c)).trim();

/* Eine Fassung nach <ziel>/docs/js legen. `was`: Commit, Ordner oder null (= Arbeitsstand). Liefert den Namen fürs Protokoll. */
function fassung(was, ziel) {
  mkdirSync(ziel, { recursive: true });
  writeFileSync(join(ziel, "package.json"), '{ "type": "module" }\n');
  if (was === null || (existsSync(join(was, "docs", "js")))) {
    const von = was === null ? WURZEL : resolve(was);
    cpSync(join(von, "docs", "js"), join(ziel, "docs", "js"), { recursive: true });
    if (was !== null) return basename(von);
    const offen = String(git("status", "--porcelain", "--", "docs/js")).trim();
    return `Arbeitsstand (${kurz("HEAD")}${offen ? " + nicht committet" : ""})`;
  }
  const commit = String(git("rev-parse", "--verify", `${was}^{commit}`)).trim();
  const tar = git("archive", "--format=tar", commit, "docs/js");
  const r = spawnSync("tar", ["-x", "-C", ziel], { input: tar });
  if (r.status !== 0) throw new Nichts(`tar: ${String(r.stderr || r.error?.message).trim()}`);
  return kurz(commit);
}

// Alle Module, von denen `einstieg` abhängt, ohne Versionsstempel: {Name: Inhalt}
export function abhaengigkeiten(ordner, einstieg, gesehen = {}) {
  if (einstieg in gesehen) return gesehen;
  const pfad = join(ordner, "docs", "js", einstieg);
  if (!existsSync(pfad)) throw new Nichts(`${einstieg} fehlt in der Fassung ${ordner}`);
  const text = readFileSync(pfad, "utf8").replace(/\?v=\w+/g, "");
  gesehen[einstieg] = text;
  for (const m of text.matchAll(/(?:from|import)\s*\(?\s*"\.\/([\w.-]+\.js)"/g)) abhaengigkeiten(ordner, m[1], gesehen);
  return gesehen;
}

// ------------------------------------------------------------------ Stücke

function quellenSchluessel(ordner) {
  const h = createHash("sha256");
  const dazu = (pfad, name) => { h.update(`${name}\0`); h.update(readFileSync(pfad)); h.update("\0"); };
  const lauf = (o, vor, ohne) => {
    for (const d of readdirSync(o, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      // das fertige PDF ist keine Quelle; eine geheim.toml wird nie gelesen
      if (ohne.includes(d.name) || d.name.startsWith("geheim") || d.name.startsWith(".")) continue;
      if (d.isDirectory()) lauf(join(o, d.name), `${vor}${d.name}/`, ohne); else dazu(join(o, d.name), vor + d.name);
    }
  };
  lauf(ordner, "stueck/", ["pdf", "README.md"]);
  lauf(join(WURZEL, "tools", "lilypond"), "lilypond/", []);
  for (const f of ["besetzung.toml", "tools/lied.py", "tools/karte.py", "tools/lochzeile.py", "tools/schutz.py", "tools/notenzeichen.py", "tools/vergleich-daten.py"]) {
    if (existsSync(join(WURZEL, f))) dazu(join(WURZEL, f), f);
  }
  return h.digest("hex").slice(0, 24);
}

function cacheOrdner() {
  const o = resolve(process.env.VK_VERGLEICH_CACHE
    || join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "vanillekipferl-combo", "trainer-vergleich"));
  if (!relative(WURZEL, o).startsWith("..")) throw new Nichts(`der Zwischenspeicher darf nicht im Arbeitsbaum liegen: ${o}`);
  return o;
}

const kinder = new Set();   // laufende Bauläufe, jeder in seiner eigenen Prozessgruppe (uv → Python → LilyPond)
const abschiessen = (k) => { try { process.kill(-k.pid, "SIGKILL"); } catch { /* schon zu Ende */ } };

/* TMPDIR: was der Bau und LilyPond zwischendurch ablegen (die Noten im Klartext), landet im eigenen Zwischenordner und geht
 * mit ihm weg, auch bei einem Abbruch. Seine Ausgabe wird verworfen: Meldungen von LilyPond zeigen Quellzeilen. */
const ablauf = (befehl, args, tmp) => new Promise((fertig) => {
  const k = spawn(befehl, args, { cwd: WURZEL, stdio: "ignore", detached: true, env: { ...process.env, TMPDIR: tmp } });
  kinder.add(k);
  const frist = setTimeout(() => abschiessen(k), 600000);
  const ende = (r) => { clearTimeout(frist); kinder.delete(k); fertig(r); };
  k.on("error", (e) => ende({ status: -1, startfehler: e.message }));
  k.on("close", (status, signal) => ende({ status, signal }));
});

// Die verschlüsselte Datei eines geschützten Stücks: aus dem Zwischenspeicher oder frisch gebaut
async function geschuetzteDaten(ordner, kennung, cache, geheim, tmp) {
  const platz = join(cache, quellenSchluessel(ordner)), datei = join(platz, `${kennung}.json.enc`);
  if (existsSync(datei)) { const jetzt = new Date(); utimesSync(platz, jetzt, jetzt); return { datei, gebaut: false }; }
  const bau = mkdtempSync(join(tmp, "bau-"));
  const r = await ablauf("nice", ["-n", "10", "uv", "run", "--with", "lilypond", "--with", "cryptography", "python", "tools/vergleich-daten.py", ordner, bau, geheim], bau);
  const neu = join(bau, `${kennung}.json.enc`);
  if (r.status !== 0 || !existsSync(neu)) {
    throw new Nichts(`Bau ging nicht (${r.startfehler ?? `Status ${r.status}${r.signal ? ", " + r.signal : ""}`}) – die Ursache zeigt: ` +
      `uv run --with lilypond --with pypdf --with cryptography python tools/lied.py ${relative(WURZEL, ordner)} --pruefen ` +
      "--docs <Kopie von docs/> --geheim <Datei mit Probe-Passwort> (dessen Meldungen zeigen Quellzeilen: nicht weitergeben)");
  }
  mkdirSync(platz, { recursive: true });
  const halb = `${datei}.${process.pid}`;
  cpSync(neu, halb);
  renameSync(halb, datei);   // ein anderer Lauf sieht nie eine halbe Datei
  return { datei, gebaut: true };
}

// nur die eigenen Einträge (quellenSchluessel): in einem falsch gesetzten VK_VERGLEICH_CACHE liegt vielleicht anderes
export function aufraeumen(cache) {
  if (!existsSync(cache)) return;
  for (const d of readdirSync(cache).filter((d) => /^[0-9a-f]{24}$/.test(d))) {
    const p = join(cache, d);
    try { if (Date.now() - statSync(p).mtimeMs > 30 * 86400e3) rmSync(p, { recursive: true, force: true }); } catch { /* ein anderer Lauf war schneller */ }
  }
}

/* Alle Stücke: offene aus docs/songs/ (oder --daten), geschützte aus dem privaten Repo. Was in der Liste steht und sich nicht
 * laden lässt, kommt in `fehlt` – nie still weglassen. */
async function stueckeLaden(o, tmp) {
  const daten = resolve(o.daten || join(WURZEL, "docs", "songs"));
  const privat = o.privat ? resolve(o.privat) : o.daten ? null : resolve(WURZEL, "..", "vanillekipferl-combo-privat");
  const gewollt = (k) => !o.nur || o.nur.includes(k);
  const songs = [], fehlt = [], bekannt = new Set();
  for (const f of readdirSync(daten).filter((f) => f.endsWith(".json") && f !== "index.json").sort()) {
    const kennung = f.replace(/\.json$/, "");
    bekannt.add(kennung);
    if (gewollt(kennung)) songs.push(JSON.parse(readFileSync(join(daten, f), "utf8")));
  }
  const liste = existsSync(join(daten, "index.json")) ? JSON.parse(readFileSync(join(daten, "index.json"), "utf8")).stuecke : [];
  const quellen = new Map();   // Kennung -> Stück-Ordner im privaten Repo
  if (privat && existsSync(privat)) {
    for (const d of readdirSync(privat, { withFileTypes: true })) {
      const toml = join(privat, d.name, "lied.toml");
      if (!d.isDirectory() || !existsSync(toml)) continue;
      const text = readFileSync(toml, "utf8"), kennung = text.match(/^kennung\s*=\s*"([^"]+)"/m)?.[1];
      if (kennung && /^geschuetzt\s*=\s*true\b/m.test(text)) quellen.set(kennung, join(privat, d.name));
    }
  }
  for (const e of liste.filter((e) => e.protected)) {
    bekannt.add(e.id);
    if (gewollt(e.id) && !quellen.has(e.id)) {
      fehlt.push({ was: e.id, warum: privat && existsSync(privat) ? `geschützt, aber keine Quellen in ${privat}` : `geschützt, das private Repo fehlt (${privat ?? "--privat"})` });
    }
  }
  // ein neues offenes Stück, das noch nicht gebaut ist, hätte keine Daten – auch das nicht still übergehen
  if (!o.daten) {
    for (const d of readdirSync(WURZEL, { withFileTypes: true })) {
      const toml = join(WURZEL, d.name, "lied.toml");
      const kennung = d.isDirectory() && existsSync(toml) ? readFileSync(toml, "utf8").match(/^kennung\s*=\s*"([^"]+)"/m)?.[1] : null;
      if (kennung && !bekannt.has(kennung) && gewollt(kennung)) { bekannt.add(kennung); fehlt.push({ was: kennung, warum: `keine Daten in docs/songs/ – erst bauen (${d.name})` }); }
    }
  }
  const cache = cacheOrdner(), geheim = join(tmp, "geheim-probe.toml");
  writeFileSync(geheim, `passwort = "${PROBE}"\n`);
  const { entschluessle } = await import(pathToFileURL(join(WURZEL, "docs", "js", "schutz.js")).href);
  let gebaut = 0, gemerkt = 0;
  const geschuetzt = await Promise.all([...quellen].filter(([k]) => gewollt(k)).sort().map(async ([kennung, ordner]) => {
    bekannt.add(kennung);
    try {
      const r = await geschuetzteDaten(ordner, kennung, cache, geheim, tmp);
      if (r.gebaut) gebaut++; else gemerkt++;
      return JSON.parse(new TextDecoder().decode(await entschluessle(new Uint8Array(readFileSync(r.datei)), PROBE)));
    } catch (e) {
      fehlt.push({ was: kennung, warum: e.message });
      return null;
    }
  }));
  for (const k of o.nur || []) if (!bekannt.has(k) && !quellen.has(k)) throw new Nichts(`--nur: das Stück „${k}“ gibt es nicht (${[...bekannt].sort().join(", ")})`);
  aufraeumen(cache);
  return { songs: songs.concat(geschuetzt.filter(Boolean)), fehlt, gebaut, gemerkt };
}

// ------------------------------------------------------------------ Rechnen

function rechnen(auftraege, workerData, kerne, fortschritt) {
  return new Promise((fertig, fehler) => {
    const ergebnisse = new Array(auftraege.length), faeden = [];
    let naechster = 0, offen = auftraege.length;
    const gib = (w) => {
      if (naechster >= auftraege.length) return;
      const nr = naechster++, { song, part, fall } = auftraege[nr];
      w.laeuft = nr;
      w.postMessage({ nr, song, part, fall });
    };
    const ende = () => { for (const w of faeden) w.terminate(); };
    for (let i = 0; i < Math.min(kerne, auftraege.length); i++) {
      const w = new Worker(KERN, { workerData });
      faeden.push(w);
      w.on("message", (m) => {
        ergebnisse[m.nr] = m;
        fortschritt(auftraege.length - --offen, auftraege.length);
        if (!offen) { ende(); fertig(ergebnisse); } else gib(w);
      });
      w.on("error", (e) => { ende(); fehler(e); });
      w.on("exit", (code) => { if (offen) { ende(); fehler(new Nichts(`ein Rechenfaden endete ohne Ergebnis (Code ${code})`)); } });
      gib(w);
    }
    if (!auftraege.length) fertig(ergebnisse);
  });
}

// ------------------------------------------------------------------ Ausgabe

const takt = (song, t) => (t < (song.pickup || 0) - 1e-6 ? 1 : Math.floor((t - (song.pickup || 0)) / song.barLength + 1e-6) + 1);

// gleiche Abweichungen aus mehreren Fällen zusammenfassen
function buendeln(eintraege) {
  const out = new Map();
  for (const { fall, a } of eintraege) {
    const k = [a.wie, a.t, a.m, a.alt, a.neu].join("|");
    if (!out.has(k)) out.set(k, { ...a, faelle: [] });
    out.get(k).faelle.push(fall);
  }
  return [...out.values()].sort((x, y) => x.t - y.t || (x.m ?? 0) - (y.m ?? 0));
}

function zeile(song, x, noteName) {
  const wo = x.ganz ? "ganze Aufnahme" : `Takt ${takt(song, x.t)}, ${x.m === null ? "Pause" : noteName(x.m)} (t ${zahl(+x.t.toFixed(4))})`;
  const soll = x.soll === "ok" ? "" : ` [richtig wäre „${x.soll}“]`;
  const f = x.faelle.length > 3 ? `${x.faelle.slice(0, 3).join("; ")}; +${x.faelle.length - 3}` : x.faelle.join("; ");
  return `    ${wo}: ${x.alt} → ${x.neu}${soll} – ${f}`;
}

const WIE = ["schlechter", "besser", "anders"];

// die Zahlen je Fall in Zeilen von höchstens 150 Zeichen
function umbrechen(teile, breite = 150) {
  const zeilen = [""];
  for (const t of teile) {
    if (zeilen.at(-1) && zeilen.at(-1).length + t.length + 2 > breite) zeilen.push("");
    zeilen[zeilen.length - 1] += (zeilen.at(-1) ? "; " : "") + t;
  }
  return zeilen.map((z) => `    ${z}`).join("\n");
}

function ausgabe(gruppen, alleNoten, noteName) {
  const summe = { schlechter: [], besser: [], anders: [] };
  for (const g of gruppen) {
    const b = buendeln(g.abweichungen), name = `${g.song.id} · ${g.part.id}`;
    // bei einem Abschnitt steht dahinter, wie viele Noten er hat
    const faelle = g.faelle.map((f) => `${f.name}: ${f.richtig[0] === f.richtig[1] ? f.richtig[0] : `${f.richtig[0]}→${f.richtig[1]}`}${f.fall.teil ? `/${f.noten}` : ""}`);
    console.log(`\n${name} (${g.noten} Noten${b.length ? "" : ", nichts anders"}) – ganz richtig:\n${umbrechen(faelle)}`);
    for (const wie of WIE) {
      const l = b.filter((x) => x.wie === wie);
      if (!l.length) continue;
      summe[wie].push({ name, n: l.length });
      console.log(`  ${wie} (${l.length}):`);
      const zeige = alleNoten ? l : l.slice(0, wie === "schlechter" ? ZEIGE : ZEIGE / 2);
      for (const x of zeige) console.log(zeile(g.song, x, noteName));
      if (zeige.length < l.length) console.log(`    … und ${l.length - zeige.length} weitere (--alle-noten, oder mit --nur/--stimme einschränken)`);
    }
  }
  return summe;
}

const anzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const liste = (l) => (l.length ? l.map((x) => `${x.name.replace(" · ", "/")} ${x.n}`).join(", ") : "nichts");

function bericht({ kopf, module, abdeckung, summe, fehlt, ohneFall = [], gebaut, gemerkt, bauzeit, kerne, nichts }) {
  const worse = summe.schlechter.length > 0, code = worse ? 1 : fehlt.length ? 2 : 0;
  console.log("\nFür den Bericht");
  console.log(`Trainer-Vergleich: ${kopf}`);
  console.log(`Geänderte Module: ${module}`);
  if (nichts) console.log(nichts);
  else {
    console.log(`Abdeckung: ${abdeckung}`);
    console.log(`Schlechter (Noten je Stimme): ${liste(summe.schlechter)}`);
    console.log(`Besser: ${liste(summe.besser)} · Anders: ${liste(summe.anders)}`);
  }
  const offen = [...fehlt, ...ohneFall];
  console.log(`Nicht geprüft: ${offen.length ? offen.map((f) => `${f.was} (${f.warum})`).join("; ") : "nichts"}`);
  const daten = gebaut + gemerkt ? `, geschützte Stücke: ${gebaut} gebaut${gebaut ? ` (${bauzeit} s)` : ""}, ${gemerkt} aus dem Zwischenspeicher` : "";
  const warten = gewartet >= 1000 ? ` (dazu ${Math.round(gewartet / 1000)} s an der Sperre gewartet)` : "";
  console.log(`Dauer: ${Math.round((Date.now() - start - gewartet) / 1000)} s${warten}${daten}; Last ${zahl(loadavg()[0].toFixed(1))} bei ${availableParallelism()} Kernen${kerne ? `, ${kerne} Fäden` : ""}`);
  console.log(`Ergebnis: ${code === 1 ? "etwas wurde SCHLECHTER" : code === 2 ? "NICHT ganz prüfbar" : summe.besser.length || summe.anders.length ? "nichts schlechter (anderes oben genannt)" : "nichts anders"} (Rückgabe ${code})`);
  return code;
}

// ------------------------------------------------------------------ Ablauf

async function lauf(argv) {
  const o = angaben(argv);
  const tmp = mkdtempSync(join(tmpdir(), "vk-vergleich-"));
  process.on("exit", () => {
    kinder.forEach(abschiessen);
    try { rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }); } catch { /* bleibt liegen */ }
  });
  for (const z of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(z, () => process.exit(2));

  const bis = o.bis ?? null;
  const von = o.von ?? String(git("merge-base", bis ?? "HEAD", "main")).trim();
  const alt = join(tmp, "vorher"), neu = join(tmp, "nachher");
  const nameAlt = fassung(von, alt) + (o.von ? "" : " (Merge-Basis mit main)"), nameNeu = fassung(bis, neu);
  const kopf = `${nameAlt} → ${nameNeu}`;
  console.log(`Trainer-Vergleich: ${kopf}`);

  const [mAlt, mNeu] = [alt, neu].map((d) => abhaengigkeiten(d, "bewertung.js", abhaengigkeiten(d, "erkennung.js")));
  const anders = [...new Set([...Object.keys(mAlt), ...Object.keys(mNeu)])].filter((n) => mAlt[n] !== mNeu[n]).sort();
  const module = anders.length ? anders.join(", ") : "keine";
  if (!anders.length && !o.trotzdem) {
    return bericht({ kopf, module, summe: { schlechter: [], besser: [], anders: [] }, fehlt: [], gebaut: 0, gemerkt: 0,
      nichts: "Erkennung und Bewertung sind in beiden Fassungen dieselben – nichts zu vergleichen (--trotzdem rechnet dennoch)." });
  }
  const [eAlt, eNeu] = [alt, neu].map((d) => JSON.stringify(abhaengigkeiten(d, "erkennung.js")));
  const laden = (name, ordner) => fassungLaden(ordner).catch((e) => { throw new Nichts(`Fassung ${name} lädt nicht: ${e.message}`); });
  const faAlt = await laden("vorher", alt), faNeu = await laden("nachher", neu);

  const vorBau = Date.now();
  const { songs, fehlt, gebaut, gemerkt } = await stueckeLaden(o, tmp);
  const bauzeit = Math.round((Date.now() - vorBau) / 1000);
  const stimmen = new Set(songs.flatMap((song) => song.parts.map((p) => p.id)));
  for (const s of o.stimme || []) {
    if (stimmen.has(s)) continue;
    if (!fehlt.length) throw new Nichts(`--stimme: „${s}“ gibt es nicht (${[...stimmen].sort().join(", ")})`);
    fehlt.push({ was: `--stimme ${s}`, warum: "in keinem geladenen Stück" });
  }

  const gruppen = [], auftraege = [], ohneFall = [];
  songs.forEach((song, s) => {
    song.parts.forEach((part, p) => {
      if (o.stimme && !o.stimme.includes(part.id)) return;
      // empfindlich und die Zahl der Noten nach beiden Fassungen: was die neue verliert, darf die Prüfung nicht verkleinern
      const empfindlich = [faAlt, faNeu].some((f) => f.b.flussFuer?.(part) || f.b.akkordeFuer?.(part));
      const tempi = o.tempi?.map((t) => (t > 4 ? t / song.tempo : t)) ?? null;
      const faelle = faelleFuer(part, { gruendlich: o.gruendlich, empfindlich, tempi, arten: o.arten, seeds: o.seeds, teile: abschnitte(song) });
      // ohne --faelle hat jede Stimme Fälle; fehlen sie doch, ist der Lauf unvollständig
      if (!faelle.length) { (o.arten ? ohneFall : fehlt).push({ was: `${song.id}/${part.id}`, warum: "kein Fall für diese Stimme" }); return; }
      let noten = 0;
      try { noten = zielBeider(faAlt, faNeu, part, 0, song.length).length; } catch { /* meldet der Rechenfaden */ }
      const g = { song, part, noten, faelle: [], abweichungen: [] };
      gruppen.push(g);
      for (const fall of faelle) auftraege.push({ g, song: s, part: p, fall, aufwand: dauerVon(song, fall) * (empfindlich ? 3 : 1), dauer: dauerVon(song, fall) });
    });
  });
  for (const f of [...fehlt, ...ohneFall]) console.log(`NICHT GEPRÜFT: ${f.was} – ${f.warum}`);
  if (!auftraege.length && !fehlt.length) throw new Nichts("kein Fall ausgewählt: --nur, --stimme, --faelle prüfen");

  const abdeckungVon = (liste) => {
    const tempi = [...new Set(liste.map((a) => a.fall.faktor))].sort((a, b) => a - b).map((t) => `${zahl(+t.toFixed(2))}×`);
    return `${anzahl(new Set(liste.map((a) => a.g.song.id)).size, "Stück", "Stücke")}, ${anzahl(new Set(liste.map((a) => a.g)).size, "Stimme", "Stimmen")}, ${anzahl(liste.length, "Aufnahme", "Aufnahmen")}` +
      ` – Tempi ${tempi.length > 8 ? `${tempi[0]} bis ${tempi.at(-1)}` : tempi.join("/") || "keine"}, Fälle ${ARTEN.filter((art) => liste.some((a) => a.fall.art === art)).join(", ") || "keine"}` +
      `${liste.some((a) => a.fall.teil) ? ", lange Stücke in Abschnitten (A1, A2 …): rein in jedem, die übrigen Fälle je in einem" : ""}` +
      `${o.gruendlich ? " (gründlich)" : ""}${o.nur || o.stimme || o.tempi || o.arten || o.seeds ? " (eingeschränkt)" : " (Voreinstellung; mehr: --gruendlich)"}`;
  };
  console.log(`Geänderte Module: ${module}\nAbdeckung: ${abdeckungVon(auftraege)}`);

  // ein großer Lauf tritt zurück (nice) und steht an; ein kleiner (auch der Test) tut beides nicht
  if (auftraege.reduce((x, a) => x + a.dauer, 0) > KLEIN) {
    try { if (getPriority() < 10) setPriority(10); } catch { /* dann eben ohne */ }
    const vor = Date.now();
    await createRequire(import.meta.url)("./browser.cjs").sperreAbwarten("Trainer-Vergleich");
    gewartet = Date.now() - vor;
  }
  const kerne = Math.max(1, Math.min(Number(o.kerne) || Infinity, availableParallelism() - 2));
  auftraege.sort((a, b) => b.aufwand - a.aufwand);
  const t0 = Date.now();
  let gemeldet = t0, stufe = 0;
  const ergebnisse = await rechnen(auftraege, { trainerVergleich: true, alt, neu, songs, gleicheErkennung: eAlt === eNeu }, kerne, (n, von_) => {
    if (n < von_ && Date.now() - gemeldet < 10000 && Math.floor((n * 4) / von_) === stufe) return;
    gemeldet = Date.now(); stufe = Math.floor((n * 4) / von_);
    if (von_ > 20) process.stderr.write(`  ${n}/${von_} Aufnahmen, ${Math.round((Date.now() - t0) / 1000)} s\n`);
  });

  const kaputt = new Map();
  auftraege.forEach((a, i) => {
    const { ergebnis, fehler } = ergebnisse[i];
    if (fehler) { kaputt.set(`${a.g.song.id}/${a.g.part.id}`, fehler); return; }
    a.g.faelle.push({ name: fallName(a.fall), fall: a.fall, richtig: ergebnis.richtig, noten: ergebnis.noten });
    a.g.abweichungen.push(...ergebnis.abweichungen.map((x) => ({ fall: fallName(a.fall), a: x })));
  });
  for (const [was, warum] of kaputt) { fehlt.push({ was, warum }); console.log(`NICHT GEPRÜFT: ${was} – ${warum}`); }
  for (const g of gruppen) g.faelle.sort((a, b) => ARTEN.indexOf(a.fall.art) - ARTEN.indexOf(b.fall.art) || a.fall.faktor - b.fall.faktor || a.fall.seed - b.fall.seed || (a.fall.teil || 0) - (b.fall.teil || 0));

  if (!gruppen.some((g) => g.faelle.length)) console.log("\nKeine Stimme wurde verglichen.");

  const summe = ausgabe(gruppen.filter((g) => g.faelle.length), o.alleNoten, faNeu.b.noteName ?? String);
  const abdeckung = abdeckungVon(auftraege.filter((a, i) => !ergebnisse[i].fehler));
  return bericht({ kopf, module, abdeckung, summe, fehlt, ohneFall, gebaut, gemerkt, bauzeit, kerne });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = 2;   // bleibt stehen, falls der Lauf endet, ohne je fertig zu werden
  lauf(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => {
    console.error(e instanceof Nichts ? `nicht prüfbar: ${e.message}` : e);
    process.exitCode = 2;
  });
}
