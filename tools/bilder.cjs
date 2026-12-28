#!/usr/bin/env node
/* Bildschirmfotos der Seite in einem Aufruf (Konzept „Neues Stück schneller“, Abschnitt 4; Skill seite-ansehen).
 *
 * Aufruf, an der Repo-Wurzel:
 *   node tools/bilder.cjs <kennung>            Startseite (erster Bildschirm und Block des Stücks) und je eine Stimme jeder Art
 *                                              des Stücks (erster Bildschirm und ganze Seite), hell und dunkel, groß und Handy
 *   node tools/bilder.cjs --seite gesang/      ohne Kennung nur die genannten Seiten
 *   node tools/bilder.cjs --geaendert [<Basis>]  nur die Seiten, die der Diff gegen die Basis (Vorgabe main, ab dem
 *                                              gemeinsamen Stand, samt nicht Committetem) unter docs/ berührt; reine
 *                                              Versionsstempel zählen nicht, ohne Änderung entstehen keine Bilder. Verglichen
 *                                              wird immer docs/ des Repos; eine Kopie ansehen: <kennung> --docs <Ordner>
 *   --docs <Ordner>        andere Fassung von docs/ ansehen (Kopie im Scratchpad, gebaut mit tools/lied.py --docs)
 *   --ziel <Ordner>        dorthin die Bilder (Vorgabe: ein neuer Ordner im Temp-Verzeichnis)
 *   --stimmen a,b          diese Stimmen statt je einer pro Art; `keine` = keine Übungsseite
 *   --blatt [<Blatt>]      dazu das Notenblatt ohne Stimme (z. B. partitur)
 *   --seite <Pfad>         dazu eine Seite, Pfad ab docs/ (mehrfach möglich; samt ?…&… in Anführungszeichen)
 *   --klick <Auswahl>      auf den --seite-Seiten vor dem Foto antippen (CSS-Auswahl, mehrfach möglich, der Reihe nach)
 *   --mikro [<wav>]        mit gefälschtem Mikrofon und erteilter Erlaubnis (Chrome), etwa mit --klick "#startBtn"; mit WAV-Datei hört es diese (in Schleife)
 *   --speicher <Schlüssel>=<Wert>  gemerkter Stand (localStorage) vor dem Laden (mehrfach möglich), etwa vk.mikro={"label":"X"}
 *   --nur hell,handy       nur diese Schemata (hell, dunkel) und Größen (gross, handy; nur wenn genannt: `quer` = Handy quer 844×390, `flach` = flaches Handy quer 800×360,
 *                          `breit` = großer Rechner 2080×1100, `klein` = kleines iPhone 375×667, `querklein` = dasselbe quer 667×375, `laptop` = 1280×800)
 *
 * Dazu je Schema ein Bogen (`bogen-hell.png`, bei vielen Bildern `bogen-hell-1.png` …) mit allen Bildern beschriftet – zuerst
 * ihn ansehen, einzelne Bilder nur, wo etwas auffällt. Sehr hohe Bilder stehen darin in Spalten nebeneinander (höchstens drei, der Rest nur im Bild selbst),
 * passt eine Seite auf den Bildschirm, steht sie einmal da.
 *
 * Geschützte Stücke: den Passwortdialog füllt das Werkzeug mit dem Probe-Passwort aus – nur damit (die Kopie also mit
 * `--geheim <Scratchpad>/geheim-probe.toml` bauen). Ein anderes Passwort lässt sich nicht angeben.
 * Rückgabewert: 0 = in Ordnung, 1 = die Seite hat Fehler (Konsole, fehlende Datei, fehlender Block, nicht fertig geladen),
 * 2 = Aufruf oder Einrichtung (Playwright, Chrome). Server (freier Port) und Browser beendet es selbst.
 */
const fs = require("fs"), path = require("path"), os = require("os");
const { spawnSync } = require("child_process");
const { server, lade, starteChrome, Fehlt } = require("./browser.cjs");

const WURZEL = path.resolve(__dirname, "..");
const PROBE_PASSWORT = "Probe-Passwort-nur-fuer-Tests";
const FORMATE = { gross: { viewport: { width: 1280, height: 900 } }, handy: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  quer: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
  flach: { viewport: { width: 800, height: 360 }, isMobile: true, hasTouch: true },
  breit: { viewport: { width: 2080, height: 1100 } },
  klein: { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true },
  querklein: { viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true },
  laptop: { viewport: { width: 1280, height: 800 } } };
const OHNE_ANGABE = ["gross", "handy"];   // Handy quer nur auf Wunsch (--nur quer, flach)
const SCHEMATA = { hell: "light", dunkel: "dark" };
const GLEICHZEITIG = Math.max(2, Math.min(6, Math.floor(os.cpus().length / 2)));
const WARTEN = 30000;   // nur im Fehlerfall ausgeschöpft; der Rechner darf dabei ausgelastet sein
const AUFRUF = "node tools/bilder.cjs <kennung>|--geaendert [<Basis>]|--seite <Pfad> [--docs <Ordner>] [--ziel <Ordner>] [--stimmen a,b|keine] [--blatt [<Blatt>]] [--seite <Pfad ab docs/>] [--klick <Auswahl>] [--mikro] [--speicher <Schlüssel>=<Wert>] [--nur hell,dunkel,gross,handy,quer,flach,breit,klein,querklein,laptop]";

class Aufruf extends Error {}

function lies(argv) {
  const a = { kennung: null, geaendert: null, docs: path.join(WURZEL, "docs"), ziel: null, stimmen: null, blatt: null, seiten: [], klicks: [], mikro: false, speicher: [], formate: OHNE_ANGABE, schemata: Object.keys(SCHEMATA) };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    const wert = () => { const w = argv[++i]; if (w === undefined || w.startsWith("--")) throw new Aufruf(`${x} braucht eine Angabe`); return w; };
    if (x === "--docs") a.docs = path.resolve(wert());
    else if (x === "--ziel") a.ziel = path.resolve(wert());
    else if (x === "--geaendert") a.geaendert = argv[i + 1] !== undefined && !argv[i + 1].startsWith("--") ? argv[++i] : "main";
    else if (x === "--stimmen") a.stimmen = wert().split(",").filter((s) => s && s !== "keine");
    else if (x === "--blatt") a.blatt = argv[i + 1] !== undefined && !argv[i + 1].startsWith("--") ? argv[++i] : "";
    else if (x === "--seite") a.seiten.push(wert().replace(/^\/?(docs\/)?/, ""));
    else if (x === "--klick") a.klicks.push(wert());
    else if (x === "--mikro") { a.mikro = true; if (/\.wav$/i.test(argv[i + 1] || "")) a.ton = path.resolve(argv[++i]); }
    else if (x === "--speicher") {
      const w = wert(), i = w.indexOf("=");
      if (i < 1) throw new Aufruf("--speicher braucht <Schlüssel>=<Wert>");
      a.speicher.push([w.slice(0, i), w.slice(i + 1)]);
    }
    else if (x === "--nur") {
      const w = wert().split(",");
      const fremd = w.find((n) => !(n in FORMATE) && !(n in SCHEMATA));
      if (fremd) throw new Aufruf(`--nur kennt „${fremd}“ nicht (hell, dunkel, gross, handy, quer, flach, breit, klein, querklein, laptop)`);
      if (w.some((n) => n in FORMATE)) a.formate = Object.keys(FORMATE).filter((n) => w.includes(n));
      if (w.some((n) => n in SCHEMATA)) a.schemata = a.schemata.filter((n) => w.includes(n));
    } else if (x.startsWith("--") || a.kennung !== null) throw new Aufruf(`Unbekannte Angabe „${x}“`);
    else a.kennung = x;
  }
  if (a.geaendert !== null && (a.kennung || a.stimmen || a.blatt !== null)) throw new Aufruf("--geaendert wählt die Seiten selbst (ohne Kennung, --stimmen, --blatt)");
  if (!a.kennung && !a.seiten.length && a.geaendert === null) throw new Aufruf("Kennung des Stücks oder --seite fehlt (oder --geaendert)");
  if (!a.kennung && (a.stimmen || a.blatt !== null)) throw new Aufruf("--stimmen und --blatt brauchen die Kennung des Stücks");
  if (a.klicks.length && !a.seiten.length) throw new Aufruf("--klick braucht --seite");
  if (!fs.existsSync(path.join(a.docs, "index.html"))) throw new Aufruf(`${a.docs} hat keine index.html – --docs zeigt auf eine Fassung von docs/`);
  return a;
}

const liederliste = (docs) => JSON.parse(fs.readFileSync(path.join(docs, "songs", "index.json"), "utf8")).stuecke;
const jeArt = (s) => s.parts.filter((p, i) => s.parts.findIndex((q) => q.kind === p.kind) === i).map((p) => p.id);
const uebungen = (s, stimmen) => stimmen.map((id) => ({ name: `uebung-${id}`, url: `viewer/?song=${encodeURIComponent(s.id)}&part=${encodeURIComponent(id)}`, art: "viewer" }));

// ------------------------------------------------------------------ --geaendert: welche Seiten berührt der Diff?

function git(...angaben) {
  const r = spawnSync("git", ["-C", WURZEL, ...angaben], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Aufruf(`git ${angaben.join(" ")}: ${r.error ? r.error.message : String(r.stderr).trim()}`);
  return r.stdout;
}

/** Die unter docs/ geänderten Dateien (Pfade ab docs/) seit dem gemeinsamen Stand mit `basis`, samt nicht Committetem.
 *  `nurStempel`: wie viele sich nur im Versionsstempel unterscheiden – die zählen nicht. */
function diff(basis) {
  const stand = String(git("merge-base", basis, "HEAD")).trim();
  const namen = (roh) => String(roh).split("\0").filter(Boolean);
  const alle = [...new Set([...namen(git("diff", "--name-only", "--no-renames", "-z", stand, "--", "docs")),
    ...namen(git("ls-files", "-z", "--others", "--exclude-standard", "--", "docs"))])];
  const ohne = (puffer) => puffer.toString("latin1").replace(/\?v=[0-9a-f]{8}/g, "");
  const gleich = (p) => {
    const f = path.join(WURZEL, p), alt = spawnSync("git", ["-C", WURZEL, "show", `${stand}:${p}`], { maxBuffer: 1 << 28 });
    return alt.status === 0 && fs.existsSync(f) && ohne(alt.stdout) === ohne(fs.readFileSync(f));
  };
  const dateien = alle.filter((p) => !gleich(p)).map((p) => p.slice("docs/".length));
  return { dateien, nurStempel: alle.length - dateien.length };
}

const VERWEIS = /(?:\b(?:href|src|poster)=|\bfrom\s+|\bimport\s*\(?\s*|new URL\(\s*|@import\s+|url\()["']([^"'?#`$]+\.(?:js|mjs|css|jpg|png|svg))(?:\?[^"']*)?["']/g;

/** Alles, was die Seite `html` (Pfad ab docs/) lädt, unmittelbar und über Importe – auch Genanntes, das es nicht mehr gibt. */
function laedt(docs, html) {
  const gesehen = new Set([html]), offen = [html];
  while (offen.length) {
    const datei = offen.pop(), voll = path.join(docs, datei);
    if (!/\.(html|js|mjs|css)$/.test(datei) || !fs.existsSync(voll)) continue;
    for (const [, ziel] of fs.readFileSync(voll, "utf8").matchAll(VERWEIS)) {
      if (/^[a-z]+:|^\/\//i.test(ziel)) continue;
      const pfad = path.posix.join(path.posix.dirname(datei), ziel);
      if (!pfad.startsWith("..") && !gesehen.has(pfad)) { gesehen.add(pfad); offen.push(pfad); }
    }
  }
  return gesehen;
}

/** Die Seiten von `docs`: jede HTML-Datei außer der Weiterleitung trainer/ und den Karten, die nur im Rahmen der Übungsseite stehen. */
function htmlSeiten(docs) {
  return fs.readdirSync(docs, { recursive: true }).map((f) => f.split(path.sep).join("/"))
    .filter((f) => f.endsWith(".html") && !f.startsWith("trainer/") && !(f.startsWith("viewer/") && f !== "viewer/index.html")).sort();
}

/** Zu den geänderten Dateien die betroffenen Seiten und Stücke. Im Zweifel lieber eine Seite zu viel: was sich keiner Seite
 *  zuordnen lässt, betrifft alle. */
function betroffen(docs, dateien) {
  const stuecke = liederliste(docs), seiten = htmlSeiten(docs), graph = new Map(seiten.map((s) => [s, laedt(docs, s)]));
  const treffer = new Set(), ids = new Set(), unklar = [], unsichtbar = [], geloescht = [];
  const mit = (datei) => seiten.filter((s) => graph.get(s).has(datei));
  let uebungCode = false;   // gemeinsamer Code der Übungsseite: dann an allen Arten ansehen, nicht nur an den geänderten Stücken
  for (const d of dateien) {
    if (d.endsWith(".html") && !fs.existsSync(path.join(docs, d))) geloescht.push(d);
    const name = path.posix.basename(d);
    const id = /^(songs|viewer|viewer\/svg)\/[^/]+$/.test(d) && stuecke.map((s) => s.id).filter((x) => name.startsWith(`${x}.json`) || name.startsWith(`${x}-`))
      .sort((a, b) => b.length - a.length)[0];
    if (id) { ids.add(id); treffer.add("index.html"); treffer.add("viewer/index.html"); treffer.add("gesang/index.html"); }
    else if (d.startsWith("noten/") || d.startsWith("trainer/")) unsichtbar.push(d);   // PDF zum Laden, Weiterleitung: nichts zu fotografieren
    else if (d === "songs/index.json") [...mit("js/liste.js"), "index.html"].forEach((s) => treffer.add(s));
    else if (d.startsWith("pedal/")) treffer.add("handbuch/pedal.html");
    else if (mit(d).length) { mit(d).forEach((s) => treffer.add(s)); uebungCode ||= mit(d).includes("viewer/index.html"); }
    else if (!d.endsWith(".html")) { unklar.push(d); seiten.forEach((s) => treffer.add(s)); uebungCode = true; }
  }
  return { seiten: seiten.filter((s) => treffer.has(s)), ids: [...ids], uebungCode, unklar, unsichtbar, geloescht };
}

/** Die Fotoliste zu --geaendert, samt den Zeilen, die sagen, was warum dabei ist. */
function geaenderteSeiten(a) {
  const { dateien, nurStempel } = diff(a.geaendert);
  const stempel = nurStempel ? ` (${nurStempel} Dateien nur mit neuem Versionsstempel zählen nicht)` : "";
  const kopie = a.docs === path.join(WURZEL, "docs") ? []
    : [`Verglichen wird docs/ des Repos, nicht die Kopie – was nur in der Kopie anders ist: node tools/bilder.cjs <kennung> --docs ${a.docs}`];
  if (!dateien.length) return { liste: [], sagen: [`Unter docs/ ändert sich gegen ${a.geaendert} nichts${stempel}.`, ...kopie] };
  const b = betroffen(a.docs, dateien), sagen = [`Geändert gegen ${a.geaendert}: ${dateien.length} Dateien unter docs/${stempel}`, ...kopie];
  if (b.geloescht.length) sagen.push(`gelöscht, darum ohne Foto: ${b.geloescht.join(", ")}`);
  if (b.unklar.length) sagen.push(`keiner Seite zuzuordnen, darum alle Seiten: ${b.unklar.join(", ")}`);
  const stuecke = liederliste(a.docs), offen = (s) => !fs.existsSync(path.join(a.docs, "songs", `${s.id}.json.enc`)) || a.docs !== path.join(WURZEL, "docs");
  let gewaehlt = stuecke.filter((s) => b.ids.includes(s.id));
  const zu = gewaehlt.filter((s) => !offen(s));
  if (zu.length) sagen.push(`geschützt und hier nicht zu öffnen (Kopie mit --docs angeben): ${zu.map((s) => s.id).join(", ")}`);
  gewaehlt = gewaehlt.filter(offen);
  // Die Übungsseite zeigt sich an einem offenen Stück: ohne geändertes, und bei geändertem gemeinsamem Code zusätzlich,
  // am ersten mit den meisten Arten.
  const unverschluesselt = stuecke.filter((s) => !fs.existsSync(path.join(a.docs, "songs", `${s.id}.json.enc`)));
  const muster = unverschluesselt.sort((x, y) => jeArt(y).length - jeArt(x).length)[0];
  if (muster && (!gewaehlt.length || (b.uebungCode && !gewaehlt.includes(muster)))) gewaehlt.push(muster);
  const liste = [];
  for (const html of b.seiten) {
    if (html === "viewer/index.html") for (const s of gewaehlt) {
      liste.push(...uebungen(s, jeArt(s)).map((x) => (gewaehlt.length > 1 ? { ...x, name: `${x.name}-${s.id}` } : x)));
      liste.push({ name: gewaehlt.length > 1 ? `noten-${s.id}` : "noten", url: `viewer/?song=${encodeURIComponent(s.id)}`, art: "viewer" });
    } else if (html === "index.html") {
      liste.push({ name: "start", url: "", art: "seite" });
      for (const id of b.ids) liste.push({ name: `block-${id}`, url: "", art: "block", kennung: id });
    } else {
      const url = html.replace(/(^|\/)index\.html$/, "$1");
      liste.push({ name: `seite-${url.replace(/\.html$/, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/-+$/, "")}`, url, art: "seite" });
    }
  }
  if (!liste.length && b.unsichtbar.length) sagen.push(`Keine Seite zeigt davon etwas: ${b.unsichtbar.join(", ")}`);
  return { liste, sagen };
}

/** Was fotografiert wird: { name, url (ab docs/), art: start | viewer | seite | block } */
function seitenListe(a, vorweg = []) {
  const liste = [...vorweg];
  if (a.kennung) {
    const datei = path.join(a.docs, "songs", "index.json");
    const stuecke = liederliste(a.docs);
    const s = stuecke.find((x) => x.id === a.kennung);
    if (!s) throw new Aufruf(`Stück „${a.kennung}“ steht nicht in ${datei} (dort: ${stuecke.map((x) => x.id).join(", ")}). Ist es in diese Fassung gebaut?`);
    const stimmen = a.stimmen || jeArt(s);
    const fremd = stimmen.find((id) => !s.parts.some((p) => p.id === id));
    if (fremd) throw new Aufruf(`${a.kennung} hat keine Stimme „${fremd}“ (dort: ${s.parts.map((p) => p.id).join(", ")})`);
    const lied = `viewer/?song=${encodeURIComponent(a.kennung)}`;
    liste.push({ name: "start", url: "", art: "start", kennung: a.kennung });
    liste.push(...uebungen(s, stimmen));
    if (a.blatt !== null) {
      const blaetter = (s.sheets || []).map((b) => b.id || b);
      if (a.blatt && blaetter.length && !blaetter.includes(a.blatt)) throw new Aufruf(`${a.kennung} hat kein Blatt „${a.blatt}“ (dort: ${blaetter.join(", ")})`);
      liste.push({ name: a.blatt ? `noten-${a.blatt}` : "noten", url: a.blatt ? `${lied}&sheet=${encodeURIComponent(a.blatt)}` : lied, art: "viewer" });
    }
  }
  for (const url of a.seiten) {
    let name = "seite-" + (url.replace(/\.html/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "start");
    while (liste.some((x) => x.name === name)) name += "-2";
    liste.push({ name, url, art: url.startsWith("viewer/") ? "viewer" : "seite", eigen: true });
  }
  return liste;
}

// Läuft in der Seite: was steht gerade da?
function stand(art) {
  if (document.querySelector("#sa-pw")) { const f = document.querySelector("dialog.sa .sa-fehler"); return f && f.textContent ? "falsch" : "passwort"; }
  if (document.querySelector(".ladefehler, .ladehinweis")) return "fehler";
  if (art !== "viewer") return "da";
  const rahmen = document.querySelector("#pages iframe");   // Bildkarte (Schüttelei)
  const innen = rahmen && rahmen.contentDocument;
  return document.querySelector("#pages .page svg") || (innen && innen.body && innen.body.children.length) ? "da" : false;
}

async function oeffne(p, seite, basis) {
  await p.goto(basis + seite.url, { waitUntil: "load" });
  for (let versuch = 0; versuch < 4; versuch++) {
    await p.waitForLoadState("networkidle");
    let was;
    try { was = await (await p.waitForFunction(stand, seite.art, { timeout: WARTEN })).jsonValue(); }
    catch { throw new Error(`kein Notenblatt nach ${WARTEN / 1000} s`); }
    if (was === "da") return;
    if (was === "fehler") throw new Error(`die Seite meldet: ${(await p.locator(".ladefehler p, .ladehinweis p").first().textContent()).trim()}`);
    if (was === "falsch") break;
    await p.fill("#sa-pw", PROBE_PASSWORT);
    await p.click("dialog.sa button.prim");
    await p.waitForTimeout(1000);   // Schlüssel ableiten und entschlüsseln
  }
  throw new Error("das Probe-Passwort passt nicht – geschützte Stücke nur aus einer Kopie ansehen, die mit " +
    "`tools/lied.py … --docs <Scratchpad>/seite/docs --geheim <Scratchpad>/geheim-probe.toml` gebaut ist (--docs hier angeben)");
}

async function aufnehmen(browser, basis, { seite, format, schema }, a, melde) {
  const wo = `${seite.name} ${format} ${schema}`, bilder = [];
  const datei = (name) => path.join(a.ziel, `${name}-${format}-${schema}.png`);
  const bild = async (ziel, name, optionen = {}) => { const f = datei(name); await ziel.screenshot({ path: f, animations: "disabled", ...optionen }); bilder.push(f); };
  const ctx = await browser.newContext({ ...FORMATE[format], colorScheme: SCHEMATA[schema], ...(a.mikro ? { permissions: ["microphone"] } : {}) });   // eigener Kontext: nichts gemerkt
  try {
    const p = await ctx.newPage();
    if (a.speicher.length) await p.addInitScript((werte) => { for (const [k, v] of werte) localStorage.setItem(k, v); }, a.speicher);
    p.on("pageerror", (e) => melde(`Seitenfehler: ${e.message.split("\n")[0]}`, wo));
    p.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) melde(`Konsole: ${m.text().split("\n")[0]}`, wo); });
    p.on("response", (r) => { const pfad = new URL(r.url()).pathname; if (r.status() >= 400 && pfad !== "/favicon.ico") melde(`fehlt: ${pfad} (${r.status()})`, wo); });
    p.on("requestfailed", (r) => { const f = r.failure().errorText; if (f !== "net::ERR_ABORTED") melde(`nicht geladen: ${r.url()} (${f})`, wo); });
    try {
      await oeffne(p, seite, basis);
      await p.evaluate(() => document.fonts.ready.then(() => true));
      await p.waitForTimeout(700);   // die Seite richtet sich noch aus (Zuschnitt der Blätter, Strich)
      if (seite.eigen) for (const auswahl of a.klicks) { await p.click(auswahl, { timeout: 5000 }); await p.waitForTimeout(700); }
    } catch (e) { melde(`${seite.name}: ${e.message.split("\n")[0]}`, wo); }   // trotzdem fotografieren: was steht da?
    if (seite.art !== "block") await bild(p, seite.name);
    if (seite.art === "start" || seite.art === "block") {
      const block = p.locator(`section.song[data-song="${seite.kennung}"]`);
      if (!await block.count()) melde(`der Block von „${seite.kennung}“ fehlt auf der Startseite`, wo);
      else {
        await block.evaluate((e) => { for (let x = e.parentElement; x; x = x.parentElement) if (x.tagName === "DETAILS") x.open = true; });   // „Frühere Jahre“
        if (!await block.isVisible()) melde(`der Block von „${seite.kennung}“ auf der Startseite ist nicht zu sehen`, wo);
        else await bild(block, seite.art === "block" ? seite.name : "block");
      }
    } else {
      // Ganze Seite: das Fenster so hoch machen wie der Inhalt, damit feste Leisten unten bleiben und nichts verdecken; der
      // leere Platz, den die Übungsseite zum Mitblättern unten anhängt, zählt nicht dazu
      await p.addStyleTag({ content: ".pages-ende { display: none !important; }" });
      const { width, height } = FORMATE[format].viewport;
      const hoch = await p.evaluate(() => document.documentElement.scrollHeight);
      await p.setViewportSize({ width, height: Math.max(height, hoch) });
      await p.waitForTimeout(500);
      await bild(p, `${seite.name}-ganz`);
    }
  } catch (e) {
    melde(`${seite.name}: ${e.message.split("\n")[0]}`, wo);
  } finally { await ctx.close(); }
  return bilder;
}

// ------------------------------------------------------------------ Bogen: alle Bilder eines Schemas beschriftet auf einem Blatt
// Zusammengesetzt wird mit demselben Browser – keine weitere Abhängigkeit. Zuerst die großen Bilder, dann die vom Handy, jedes
// verkleinert; ist es dann höher als eine Spalte, läuft es in der nächsten weiter (höchstens drei, mehr zeigt nur das Bild selbst). Ist die ganze Seite nicht höher als der
// erste Bildschirm, steht sie einmal da, mit beiden Namen. Passt nicht alles auf ein Blatt, gibt es mehrere.
const BOGEN = { breite: 2400, hoehe: 2400, rand: 14, titel: 24, spalten: 3, gross: { b: 400, spalte: 500 }, handy: { b: 240, spalte: 520 }, quer: { b: 400, spalte: 500 }, flach: { b: 400, spalte: 500 },
  breit: { b: 700, spalte: 500 }, klein: { b: 240, spalte: 520 }, querklein: { b: 340, spalte: 500 }, laptop: { b: 400, spalte: 500 } };

function kacheln(bilder) {
  const stellen = new Map();   // Format und Name ohne „-ganz“ und Maße → { format, namen, roh }
  for (const format of Object.keys(FORMATE)) for (const f of bilder.filter((x) => path.basename(x).includes(`-${format}-`))) {
    const roh = fs.readFileSync(f), name = path.basename(f, ".png").replace(new RegExp(`-(${Object.keys(FORMATE).join("|")})-(hell|dunkel)$`), "");
    const b = roh.readUInt32BE(16), h = roh.readUInt32BE(20);   // PNG-Kopf: Breite, Höhe
    const schluessel = `${format} ${name.replace(/-ganz$/, "")} ${b} ${h}`;   // ist die ganze Seite nicht höher, zeigt sie dasselbe
    if (!stellen.has(schluessel)) stellen.set(schluessel, { format, roh, b, h, namen: [] });
    stellen.get(schluessel).namen.push(name);
  }
  return [...stellen.values()].map(({ format, roh, b: voll, h: vollH, namen }, nr) => {
    const { b, spalte } = BOGEN[format], h = Math.round(vollH * b / voll);
    const noetig = Math.max(1, Math.ceil(h / (spalte * 1.1)));   // keine Spalte für einen Rest
    const spalten = Math.min(noetig, BOGEN.spalten), stueck = noetig > BOGEN.spalten ? spalte : Math.ceil(h / spalten);
    const teile = Array.from({ length: spalten }, (_, i) => `<div class="k${nr}" style="width:${b}px;height:${stueck}px;background-position:0 -${i * stueck}px"></div>`);
    const breite = spalten * (b + 4) - 4;
    const titel = `${namen[0]}${namen.length > 1 ? " (+ ganz)" : ""} · ${format}${noetig > spalten ? " · nur der Anfang" : ""}`;
    // das Bild steht als Stil einmal im Blatt, auch wenn es in mehreren Spalten gezeigt wird
    const stil = `.k${nr}{background:url(data:image/png;base64,${roh.toString("base64")}) no-repeat;background-size:${b}px auto}`;
    return { breite, hoehe: stueck + BOGEN.titel, stil, html: `<figure style="width:${breite}px"><figcaption>${titel}</figcaption><div class="spalten">${teile.join("")}</div></figure>` };
  });
}

/** Kacheln der Reihe nach in Zeilen und die Zeilen auf Blätter. */
function umbrechen(alle) {
  const zeilen = [];
  let breite = Infinity;
  for (const k of alle) {
    if (breite + k.breite + BOGEN.rand > BOGEN.breite) { zeilen.push({ hoehe: 0, kacheln: [] }); breite = BOGEN.rand; }
    breite += k.breite + BOGEN.rand;
    const z = zeilen.at(-1);
    z.kacheln.push(k); z.hoehe = Math.max(z.hoehe, k.hoehe + BOGEN.rand);
  }
  const blaetter = [];
  let hoch = Infinity;
  for (const z of zeilen) {
    if (hoch + z.hoehe > BOGEN.hoehe) { blaetter.push([]); hoch = 0; }
    hoch += z.hoehe;
    blaetter.at(-1).push(z);
  }
  return blaetter;
}

async function boegen(browser, bilder, a) {
  const fertig = [];
  const ctx = await browser.newContext({ viewport: { width: BOGEN.breite, height: 800 } });
  try {
    const p = await ctx.newPage();
    for (const schema of a.schemata) {
      const blaetter = umbrechen(kacheln(bilder.filter((x) => x.endsWith(`-${schema}.png`))));
      for (const [i, zeilen] of blaetter.entries()) {
        await p.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:0 0 ${BOGEN.rand}px;background:#8a8f98;font:bold 15px sans-serif;color:#000}
          .zeile,.spalten{display:flex;align-items:flex-start}.zeile{gap:${BOGEN.rand}px;padding:${BOGEN.rand}px ${BOGEN.rand}px 0}.spalten{gap:4px}
          figure{margin:0;flex:none}figcaption{height:${BOGEN.titel}px;white-space:nowrap;overflow:hidden}
          ${zeilen.flatMap((z) => z.kacheln.map((k) => k.stil)).join("")}</style>` +
          zeilen.map((z) => `<div class="zeile">${z.kacheln.map((k) => k.html).join("")}</div>`).join(""), { waitUntil: "load" });
        const datei = path.join(a.ziel, `bogen-${schema}${blaetter.length > 1 ? `-${i + 1}` : ""}.png`);
        await p.screenshot({ path: datei, fullPage: true });
        fertig.push(datei);
      }
    }
  } finally { await ctx.close(); }
  return fertig;
}

async function lauf() {
  const beginn = Date.now();
  const a = lies(process.argv.slice(2));
  const g = a.geaendert === null ? { liste: [], sagen: [] } : geaenderteSeiten(a);
  for (const zeile of g.sagen) console.log(zeile);
  const seiten = seitenListe(a, g.liste);
  if (!seiten.length) return;
  const { chromium } = lade("playwright-core");
  const browser = await starteChrome(chromium, a.mikro ? { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream",
    ...(a.ton ? [`--use-file-for-fake-audio-capture=${a.ton}`] : [])] } : {});
  const fehler = new Map();   // Meldung → wo
  const melde = (text, wo) => { if (!fehler.has(text)) fehler.set(text, new Set()); fehler.get(text).add(wo); };
  const auftraege = seiten.flatMap((seite) => a.formate.flatMap((format) => a.schemata.map((schema) => ({ seite, format, schema }))));
  const bilder = [];
  let srv, blaetter = [], dauerBogen = 0;
  try {
    if (a.ziel) fs.mkdirSync(a.ziel, { recursive: true });
    else a.ziel = fs.mkdtempSync(path.join(os.tmpdir(), `vk-bilder-${a.kennung || (a.geaendert === null ? "seiten" : "geaendert")}-`));
    srv = await server(a.docs, "/docs/");
    const basis = `http://127.0.0.1:${srv.address().port}/docs/`;
    let n = 0;
    await Promise.all(Array.from({ length: GLEICHZEITIG }, async () => {
      while (n < auftraege.length) { const i = n++; bilder[i] = await aufnehmen(browser, basis, auftraege[i], a, melde); }
    }));
    const vorBogen = Date.now();
    blaetter = await boegen(browser, bilder.flat(), a);
    dauerBogen = (Date.now() - vorBogen) / 1000;
  } finally { await browser.close(); if (srv) srv.close(); }

  console.log(`${a.kennung || "Seiten"} aus ${a.docs}`);
  if (fehler.size) {
    console.log(`Fehler (${fehler.size}):`);
    for (const [text, wo] of fehler) console.log(`  ${text}  [${[...wo][0]}${wo.size > 1 ? ` und ${wo.size - 1} weitere` : ""}]`);
  } else console.log("Fehler: keine (Konsole, fehlende Dateien)");
  console.log("Bilder:");
  for (const f of bilder.flat()) console.log(f);
  console.log("Bogen (zuerst ansehen):");
  for (const f of blaetter) console.log(f);
  console.log(`${bilder.flat().length} Bilder in ${((Date.now() - beginn) / 1000).toFixed(1)} s (davon Bogen ${dauerBogen.toFixed(1)} s)`);
  process.exitCode = fehler.size ? 1 : 0;
}

// für die Layout-Prüfung: dieselbe Zuordnung „geänderte Datei → betroffene Seiten“
module.exports = { diff, betroffen };

if (require.main === module) lauf().catch((e) => {
  if (e instanceof Aufruf) console.error(`${e.message}\nAufruf: ${AUFRUF}`);
  else console.error(e instanceof Fehlt ? e.message : e);
  process.exitCode = 2;
});
