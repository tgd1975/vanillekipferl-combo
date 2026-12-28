// Den Einführungsfilm veröffentlichen (Konzept filmwerkstatt.md, Abschnitt 3; Test: tests/film-pruefen.test.mjs).
//
//     node film/veroeffentlichen.mjs --hoch [--bau <Ordner>] [--probe]
//     node film/veroeffentlichen.mjs --zurueck [--probe]
//     node film/veroeffentlichen.mjs --live [--basis <URL>] [--ziel <Ordner>]
//
// --hoch     den Film aus film/build (oder --bau) ins GitHub-Release `film`: nur mit vollständiger, fehlerfreier Prüfung
//            genau dieser MP4 (film/pruefen.mjs), wenn Drehbuch, Bühne und Filmseite dazu passen (stand.json vom Bau);
//            vorher wird der bisherige Film unter ~/.cache/vanillekipferl-film/release-alt gesichert, danach die Prüfsumme
//            bei GitHub verglichen und film/online.json geschrieben
// --zurueck  liegt im Release nicht der Film aus online.json (gescheitertes Hochladen), ihn aus der Sicherung wieder
//            hinauf; sonst den vorigen Film (Feld `vorher` in online.json)
// --live     die Filmseite online ansehen (Handy hell, Rechner dunkel) und das Release mit online.json vergleichen
// --probe    alles prüfen und sagen, was geschähe – nichts hochladen, nichts schreiben
//
// Rückgabe 0, 1 wenn etwas nicht stimmt oder verweigert wird, 2 bei falschem Aufruf.
// Hochladen darf nur die Regie, nie ein Agent.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, realpathSync, rmSync, statSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, utimes, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { laden, gesamtDauer } from "./drehbuch.mjs";
import { filmSeite, uhr } from "./filmseite.mjs";
import { punkt, zeile, zahl, programmFehlt } from "./pruef-mess.mjs";
import { pruefsumme } from "./pruefen.mjs";

export const REPO = "tgd1975/vanillekipferl-combo", TAG = "film", NAME = "einfuehrung.mp4";
export const BEHALTEN = 3, VERSUCHE = 3;
const EIGENE = /^einfuehrung-[0-9a-f]{8}\.mp4$/;   // nur diese Sicherungen gehören diesem Werkzeug
const WURZEL = resolve(fileURLToPath(new URL("..", import.meta.url)));
const ABLAGE = join(homedir(), ".cache", "vanillekipferl-film");

export class Weigerung extends Error {}
class NichtPruefbar extends Error {}

const ghEcht = (args) => execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 24 });
const gitEcht = (wurzel) => (args) => execFileSync("git", ["-C", wurzel, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
// der Stand (filmStand, geaendert, gruppe) kommt aus dem Bau-Werkzeug und wird erst beim Aufruf geladen
const standEcht = () => import("./seitenstand.mjs");
const seiteEcht = async (opts) => (await import("./live-seite.mjs")).seitePruefen(opts);

// gh aufrufen; scheitert es, sagt die Meldung, was zu tun ist
function ghRufen(gh, args) {
  try { return gh(args); }
  catch (e) {
    const fehlt = programmFehlt(e);
    if (fehlt) throw new Weigerung(fehlt);
    const grund = String(e.stderr ?? "").trim().split("\n")[0] || e.message.split("\n").find((z) => z.trim() && !z.startsWith("Command failed"))?.trim() || e.message.split("\n")[0];
    throw Object.assign(new Weigerung(`GitHub: „gh ${args.slice(0, 2).join(" ")}“ ist gescheitert (${grund}). Netz und Anmeldung prüfen (gh auth status), dann den Befehl wiederholen.`), { grund });
  }
}

const jsonOder = async (f) => { try { return JSON.parse(await readFile(f, "utf8")); } catch { return null; } };
const kurz = (p, wurzel) => (p.startsWith(wurzel + "/") ? relative(wurzel, p) : p.startsWith(homedir() + "/") ? `~/${relative(homedir(), p)}` : p);

export const sicherungsName = (sha) => `einfuehrung-${sha.slice(0, 8)}.mp4`;
const ohne = (e) => { if (!e) return null; const { stand, vorher, ...rest } = e; return rest; };

/* Was liegt im Release `film`? → { sha256, bytes } oder null (keine Datei dort). Ein unfertiger Eintrag, wie ihn ein
 * abgebrochenes Hochladen hinterlässt, gilt als keine Datei; `hinweis` sagt das */
export function imRelease(gh = ghEcht, hinweis = () => {}) {
  const roh = ghRufen(gh, ["api", `repos/${REPO}/releases/tags/${TAG}`]);
  let r;
  try { r = JSON.parse(roh); } catch { throw new Weigerung("GitHub antwortet unlesbar: in ein paar Minuten den Befehl wiederholen."); }
  const a = r.assets?.find((x) => x.name === NAME);
  if (!a) return null;
  if (a.state && a.state !== "uploaded") {
    hinweis(`Hinweis: Im Release „${TAG}“ steht ein unfertiger Eintrag ${NAME} (Zustand „${a.state}“, wohl ein abgebrochenes Hochladen): Er gilt als keine Datei, das nächste Hochladen ersetzt ihn.`);
    return null;
  }
  const m = /^sha256:([0-9a-f]{64})$/.exec(a.digest ?? "");
  if (!m) throw new Weigerung(`GitHub nennt für ${NAME} im Release noch keine Prüfsumme: in ein paar Minuten den Befehl wiederholen; bleibt es so, mit gh release view ${TAG} -R ${REPO} nachsehen.`);
  return { sha256: m[1], bytes: a.size };
}

/* Den Film aus dem Release nach release-alt/ sichern (aus dem letzten Bau kopiert, wenn er es ist, sonst geladen) und die
 * Sicherung prüfen. probe: nur sagen, woher er käme. → { pfad, woher } */
export async function sichern({ release, ablage, gh, probe }) {
  const ordner = join(ablage, "release-alt"), pfad = join(ordner, sicherungsName(release.sha256));
  const passt = async (f) => existsSync(f) && (await pruefsumme(f)) === release.sha256;
  if (await passt(pfad)) {
    if (!probe) { const jetzt = new Date(); await utimes(pfad, jetzt, jetzt); }   // zählt als die neueste
    return { pfad, woher: "liegt schon dort" };
  }
  const bau = join(ablage, "letzter-bau", NAME), kopieren = await passt(bau);
  const woher = kopieren ? "Kopie aus dem letzten Bau" : "aus dem Release geladen";
  if (probe) return { pfad, woher };
  await mkdir(ordner, { recursive: true });
  const teil = `${pfad}.teil`;
  try {
    if (kopieren) await copyFile(bau, teil);
    else ghRufen(gh, ["release", "download", TAG, "-R", REPO, "-p", NAME, "-O", teil, "--clobber"]);
    if (!(await passt(teil))) throw new Weigerung("Die Sicherung des bisherigen Films hat eine andere Prüfsumme als das Release – nichts hochgeladen. Den Befehl wiederholen; bleibt es so, wird der Film im Release gerade von anderswo ersetzt.");
    await rename(teil, pfad);
  } finally { await rm(teil, { force: true }); }
  const jetzt = new Date();
  await utimes(pfad, jetzt, jetzt);
  return { pfad, woher };
}

/* Von den eigenen Sicherungen die neuesten `behalten`; `neu`: eine, die gleich dazukommt (für die Probe). Andere Dateien
 * im Ordner werden nicht angerührt. → die Namen, die weichen */
export function aufraeumen(ordner, { behalten = BEHALTEN, probe = false, neu = null } = {}) {
  let da = [];
  try { da = readdirSync(ordner).filter((n) => EIGENE.test(n)); } catch { /* noch keine */ }
  const alt = da.filter((n) => n !== neu).map((n) => [n, statSync(join(ordner, n)).mtimeMs]).sort((a, b) => b[1] - a[1]);
  const weg = alt.slice(Math.max(0, behalten - (neu ? 1 : 0))).map(([n]) => n);
  if (!probe) for (const n of weg) rmSync(join(ordner, n));
  return weg;
}

const sicherungsPfad = (ablage, sha) => join(ablage, "release-alt", sicherungsName(sha));

// hochgeladen wird immer eine Kopie (mit dem richtigen Namen), und nur, wenn sie die geprüfte Prüfsumme hat
async function kopieren({ datei, sha256, ablage }) {
  await mkdir(join(ablage, "tmp"), { recursive: true });
  const ordner = await mkdtemp(join(ablage, "tmp", "hinauf-"));
  const pfad = join(ordner, NAME), weg = () => rm(ordner, { recursive: true, force: true });
  try {
    await copyFile(datei, pfad);
    if ((await pruefsumme(pfad)) !== sha256)
      throw new Weigerung(`${datei} hat nicht mehr die geprüfte Prüfsumme – nichts hochgeladen: node film/pruefen.mjs noch einmal, dann den Befehl wiederholen.`);
  } catch (e) { await weg(); throw e; }
  return { pfad, weg };
}

// hochladen (höchstens VERSUCHE mal) und die Prüfsumme bei GitHub vergleichen
async function hinauf({ datei, sha256, gh, warte, sag }) {
  for (let versuch = 1; ; versuch++) {
    try { ghRufen(gh, ["release", "upload", TAG, datei, "-R", REPO, "--clobber"]); break; }
    catch (e) {
      let da = null;   // manchmal ist die Datei trotzdem angekommen
      try { da = imRelease(gh); } catch { /* auch das geht gerade nicht */ }
      if (da?.sha256 === sha256) break;
      if (versuch === VERSUCHE) throw e;
      sag(`Hochladen gescheitert (${e.grund ?? e.message.split("\n")[0]}), Versuch ${versuch + 1} von ${VERSUCHE} folgt.`);
      await warte(5000);
    }
  }
  let stumm = null;
  for (let versuch = 0; versuch < 5; versuch++) {
    try {
      const da = imRelease(gh);
      stumm = null;
      if (da?.sha256 === sha256) return;
    } catch (e) { stumm = e; }   // gleich nach dem Hochladen fehlt die Prüfsumme manchmal noch
    await warte(2000);
  }
  if (stumm) throw new NichtPruefbar(stumm.grund ?? stumm.message);
  throw new Weigerung("GitHub nennt nach dem Hochladen eine andere Prüfsumme als die der Datei.");
}

// was jetzt online ist, und der Befehl, der den bisherigen Film wiederherstellt
function nachFehlschlag({ e, gh, release, online, sicherung, ablage }) {
  let jetzt = null, bekannt = true;
  try { jetzt = imRelease(gh); } catch { bekannt = false; }
  // der bisherige Film: was eben noch im Release lag; war es schon leer, der aus online.json, wenn er gesichert ist
  let bisher = sicherung ? { sha256: release.sha256, pfad: sicherung.pfad } : null;
  if (!bisher && online?.sha256 && existsSync(sicherungsPfad(ablage, online.sha256))) bisher = { sha256: online.sha256, pfad: sicherungsPfad(ablage, online.sha256) };
  const nochDa = !!jetzt && jetzt.sha256 === bisher?.sha256;
  const lage = !bekannt ? "Was gerade im Release liegt, ist nicht feststellbar."
    : !jetzt ? "Im Release liegt gerade kein Film: Die Filmseite ist ohne Film."
    : nochDa ? "Im Release liegt noch der bisherige Film."
    : `Im Release liegt gerade ein anderer Film (${jetzt.sha256.slice(0, 8)}…).`;
  const tmp = join(ablage, "tmp", NAME);
  const tun = nochDa || !bisher ? `${nochDa ? "Nichts wiederherzustellen. " : ""}Die Ursache beheben und den Befehl wiederholen.`
    // --zurueck nimmt den Film aus online.json, solange im Release ein anderer oder keiner liegt
    : bekannt && online?.sha256 === bisher.sha256 ? "Den bisherigen Film wiederherstellen: node film/veroeffentlichen.mjs --zurueck"
    : `Den bisherigen Film wiederherstellen: mkdir -p ${join(ablage, "tmp")} && cp ${bisher.pfad} ${tmp} && gh release upload ${TAG} ${tmp} -R ${REPO} --clobber`;
  return `Hochladen fehlgeschlagen: ${e.grund ?? e.message.split("\n")[0]}\n${lage}\n${tun}`;
}

// sichern, hochladen, vergleichen
async function ersetzen({ datei, sha256, release, online, ablage, gh, probe, sag, warte, nichtPruefbar }) {
  const kopie = probe ? null : await kopieren({ datei, sha256, ablage });   // vor allem anderen: stimmt die Datei noch?
  let sicherung = null;
  try {
    if (release) {
      sicherung = await sichern({ release, ablage, gh, probe });
      sag(`${probe ? "Würde den bisherigen Film sichern" : "Bisheriger Film gesichert"}: ${kurz(sicherung.pfad, ablage)} (${sicherung.woher})`);
    } else sag("Im Release liegt keine Datei: nichts zu sichern.");
    if (probe) sag(`Würde hochladen: ${datei} → Release „${TAG}“ als ${NAME}, danach die Prüfsumme bei GitHub vergleichen.`);
    else {
      try { await hinauf({ datei: kopie.pfad, sha256, gh, warte, sag }); }
      catch (e) {
        if (e instanceof NichtPruefbar) throw new Weigerung(`Hochgeladen, aber nicht nachprüfbar: GitHub antwortet nicht (${e.message}).\n${nichtPruefbar}`);
        throw new Weigerung(nachFehlschlag({ e, gh, release, online, sicherung, ablage }));
      }
      sag(`Hochgeladen, die Prüfsumme bei GitHub stimmt (${sha256.slice(0, 8)}…).`);
    }
  } finally { await kopie?.weg(); }
  const weg = aufraeumen(join(ablage, "release-alt"), { probe, neu: probe && sicherung ? sicherungsName(release.sha256) : null });
  if (weg.length) sag(`${probe ? "Würde ältere Sicherungen löschen" : "Ältere Sicherungen gelöscht"}: ${weg.join(", ")}`);
}

const namen = (liste) => liste.map((x) => `${x.gruppe ? `${x.gruppe} · ` : ""}${x.name}`).join(", ");

// Drehbuch, Bühne, Werkzeug und Seite seit dem Bau: stand.json gegen den Stand von jetzt
async function standPruefen({ bau, wurzel, seitenstand, p, hinweise }) {
  const datei = join(bau, "stand.json"), alt = await jsonOder(datei);
  const taugt = alt && typeof alt === "object" && !Array.isArray(alt) && Object.keys(alt).length && Object.values(alt).every((v) => typeof v === "string");
  if (!taugt) {
    p("Stand vom Bau", false, `${kurz(datei, wurzel)} fehlt oder ist nicht lesbar – der Bau stammt von einem älteren Werkzeug: zuerst node film/bauen.mjs, dann node film/pruefen.mjs`);
    return null;
  }
  try {
    const { filmStand, geaendert, gruppe } = await seitenstand();
    const anders = geaendert(alt, filmStand(Object.keys(alt).filter((x) => x.startsWith("docs/")), wurzel));
    const imBild = anders.filter((x) => ["drehbuch", "buehne"].includes(gruppe(x))), sonst = anders.filter((x) => !imBild.includes(x));
    p("Stand vom Bau", !imBild.length, imBild.length
      ? `Drehbuch oder Bühne sind seit dem Bau anders (${imBild.join(", ")}): node film/bauen.mjs, dann node film/pruefen.mjs`
      : `${Object.keys(alt).length} Prüfsummen, Drehbuch und Bühne unverändert`);
    if (sonst.length) hinweise.push(`Seit dem Bau anders (Werkzeug oder Seite, kein Hindernis): ${sonst.join(", ")}. Ob der Film die Seite noch zeigt, sagt danach node film/aktuell.mjs.`);
  } catch (e) {
    p("Stand vom Bau", false, e.code === "ERR_MODULE_NOT_FOUND" ? "film/seitenstand.mjs fehlt: zuerst den Zweig mit dem Bau-Werkzeug übernehmen"
      : `nicht vergleichbar (${e.message.split("\n")[0]}): node film/bauen.mjs, dann node film/pruefen.mjs`);
  }
  return alt;
}

/* Die Bedingungen für --hoch. → { punkte, hinweise, film: { sha256, bytes, dauer } | null, stand (aus stand.json) } */
export async function bedingungen({ bau, wurzel = WURZEL, seitenstand = standEcht }) {
  const punkte = [], hinweise = [], p = (name, gut, text) => { punkte.push(punkt("", name, gut, text)); return gut; };
  const mp4 = join(bau, NAME), aus = { punkte, hinweise, film: null, stand: null };
  if (!p("Film", existsSync(mp4), existsSync(mp4) ? kurz(mp4, wurzel) : `${kurz(mp4, wurzel)} fehlt: zuerst node film/bauen.mjs`)) return aus;
  const d = laden(join(wurzel, "film", "drehbuch.toml")), soll = gesamtDauer(d);
  const sha256 = await pruefsumme(mp4), pruefung = await jsonOder(join(bau, "pruefung.json"));
  aus.film = { sha256, bytes: statSync(mp4).size, dauer: Math.round(soll * 1000) / 1000 };
  const befehl = `node film/pruefen.mjs${bau === join(wurzel, "film", "build") ? "" : ` --bau ${bau}`}`;
  if (p("Prüfung", !!pruefung, pruefung ? `vom ${String(pruefung.zeit).slice(0, 16).replace("T", " ")} UTC` : `es gibt keine (pruefung.json fehlt oder ist nicht lesbar): zuerst ${befehl}`)) {
    const passt = pruefung.sha256 === sha256;
    p("Prüfung gehört zu diesem Film", passt, passt ? `Prüfsumme ${sha256.slice(0, 8)}…` : `sie gehört zu einem anderen Film (Prüfsumme ${String(pruefung.sha256).slice(0, 8)}…, dieser hat ${sha256.slice(0, 8)}…): nochmal ${befehl}`);
    const alle = pruefung.punkte ?? [], fehler = alle.filter((x) => x.ergebnis === "fehler"), offen = alle.filter((x) => x.ergebnis === "offen");
    const gut = pruefung.ok === true && !fehler.length && alle.length > 0, zahlOk = alle.filter((x) => x.ergebnis === "ok").length;
    p("Prüfung ohne Fehler", gut, gut ? `${zahlOk} ${zahlOk === 1 ? "Punkt" : "Punkte"} in Ordnung`
      : `sie meldet ${namen(fehler) || "kein Ergebnis"}: erst beheben, neu bauen und ${befehl}`);
    p("Alles geprüft", !offen.length, offen.length ? `nicht geprüft: ${namen(offen)} – erst ein voller Bau (node film/bauen.mjs), dann ${befehl}` : "kein Punkt offen");
    const dauer = Number.isFinite(pruefung.dauer) && Math.abs(pruefung.dauer - soll) <= 1 / d.fps + 1e-6;
    p("Drehbuch gleich lang", dauer, `Film ${Number.isFinite(pruefung.dauer) ? zahl(pruefung.dauer, 2) : "?"} s, Drehbuch ${zahl(soll, 2)} s${dauer ? "" : `: neu bauen (node film/bauen.mjs), dann ${befehl}`}`);
  }
  const seite = join(wurzel, "docs", "film", "index.html");
  let passt = false, warum = "";
  try { const alt = await readFile(seite, "utf8"); passt = filmSeite(alt, d) === alt; } catch (e) { warum = ` (${e.message})`; }
  p("Filmseite passt zum Drehbuch", passt, passt ? `docs/film/index.html, ${uhr(soll)} Minuten` : `docs/film/index.html passt nicht${warum}: node film/bauen.mjs --filmseite, dann veröffentlichen (Übernahme bzw. tools/uebernehmen.py --direkt stempelt selbst)`);
  aus.stand = await standPruefen({ bau, wurzel, seitenstand, p, hinweise });
  return aus;
}

const warteEcht = (ms) => new Promise((r) => setTimeout(r, ms));
const onlinePfad = (wurzel) => join(wurzel, "film", "online.json");
const schreiben = (wurzel, e) => writeFile(onlinePfad(wurzel), JSON.stringify(e, null, 2) + "\n");

export async function hoch({ bau, wurzel = WURZEL, ablage = ABLAGE, gh = ghEcht, git = gitEcht(wurzel), seitenstand = standEcht, probe = false, sag = console.log, warte = warteEcht, heute = new Date() }) {
  bau ??= join(wurzel, "film", "build");
  const b = await bedingungen({ bau, wurzel, seitenstand });
  for (const p of b.punkte) sag(zeile(p));
  for (const h of b.hinweise) sag(`Hinweis: ${h}`);
  const nein = b.punkte.filter((p) => p.ergebnis === "fehler");
  if (nein.length) throw new Weigerung(`Nicht hochgeladen: ${nein[0].name} – ${nein[0].text}.`);
  // vor dem Hochladen: Scheitert git, soll noch nichts geschehen sein
  const commit = git(["rev-parse", "--short", "HEAD"]).trim();
  const unfertig = git(["status", "--porcelain", "--", "film", "docs/film"]).split("\n").some((z) => z && !z.endsWith("film/online.json"));
  const alt = await jsonOder(onlinePfad(wurzel)), release = imRelease(gh, sag);
  // der bisherige Eintrag gilt nur, wenn er beschreibt, was wirklich im Release liegt (oder dort nichts liegt)
  const schon = release?.sha256 === b.film.sha256;
  let vorher;
  if (alt?.sha256 === b.film.sha256) vorher = alt.vorher ?? null;
  else if (alt && (!release || schon || alt.sha256 === release.sha256)) vorher = ohne(alt);
  else if (release && !schon) {
    vorher = { datei: NAME, ...release, dauer: null, datum: null, commit: null };
    sag(`Hinweis: ${alt ? "Im Release liegt ein anderer Film, als film/online.json nennt" : "film/online.json fehlt"}; als „vorher“ gilt, was im Release liegt (${release.sha256.slice(0, 8)}…).`);
  } else vorher = null;
  if (schon) sag("Genau dieser Film liegt schon im Release: nichts zu sichern und hochzuladen.");
  else await ersetzen({ datei: join(bau, NAME), sha256: b.film.sha256, release, online: alt, ablage, gh, probe, sag, warte,
    nichtPruefbar: "film/online.json ist noch nicht geschrieben. Sobald GitHub wieder antwortet, denselben --hoch noch einmal: Liegt der Film schon oben, schreibt er nur film/online.json." });

  const datum = `${heute.getFullYear()}-${String(heute.getMonth() + 1).padStart(2, "0")}-${String(heute.getDate()).padStart(2, "0")}`;
  const eintrag = { datei: NAME, sha256: b.film.sha256, bytes: b.film.bytes, dauer: b.film.dauer, datum, commit, vorher, stand: b.stand };
  if (unfertig) sag(`Hinweis: Unter film/ oder docs/film/ ist noch nicht alles committet; „commit“ nennt ${commit}.`);
  if (probe) {
    sag(`Würde film/online.json schreiben: ${JSON.stringify({ ...eintrag, stand: `${Object.keys(b.stand).length} Prüfsummen` })}`);
    sag("Probe: nichts hochgeladen, nichts geschrieben.");
    return eintrag;
  }
  await schreiben(wurzel, eintrag);
  sag("film/online.json geschrieben.");
  sag(`\nNächste Schritte:\n  1. film/online.json committen (mit Filmseite und Drehbuch, falls geändert)\n  2. den Zweig nach main übernehmen und pushen\n  3. node film/veroeffentlichen.mjs --live\n  4. node film/bauen.mjs --ablegen`);
  return eintrag;
}

// der Eintrag von online.json zu genau diesem Film, wie er einmal committet war (samt Stand)
function ausDemVerlauf(git, sha256) {
  try {
    for (const c of git(["log", "--format=%H", "--", "film/online.json"]).split("\n").filter(Boolean)) {
      try { const e = JSON.parse(git(["show", `${c}:film/online.json`])); if (e.sha256 === sha256) return e; } catch { /* dort nicht lesbar */ }
    }
  } catch { /* kein Verlauf */ }
  return null;
}

export async function zurueck({ wurzel = WURZEL, ablage = ABLAGE, gh = ghEcht, git = gitEcht(wurzel), probe = false, sag = console.log, warte = warteEcht }) {
  const jetzt = await jsonOder(onlinePfad(wurzel));
  if (!jetzt?.sha256) throw new Weigerung("film/online.json fehlt oder ist nicht lesbar: Es ist nicht festgehalten, welcher Film online war. Aus dem Verlauf holen (git log -- film/online.json, dann git show <Commit>:film/online.json) und den Befehl wiederholen.");
  const release = imRelease(gh, sag);
  const passt = async (sha) => existsSync(sicherungsPfad(ablage, sha)) && (await pruefsumme(sicherungsPfad(ablage, sha))) === sha;
  // liegt dort nicht, was online.json nennt (gescheitertes Hochladen, von Hand ersetzt), kommt genau das zurück
  const wiederher = release?.sha256 !== jetzt.sha256 && await passt(jetzt.sha256);
  const ziel = wiederher ? jetzt : jetzt.vorher;
  if (!ziel?.sha256) throw new Weigerung(`film/online.json nennt keinen vorigen Film (vorher). Einen früheren Eintrag mit git log -p -- film/online.json suchen; die Datei dazu aus ${join(ablage, "release-alt")} als ${NAME} mit gh release upload ${TAG} <Datei> -R ${REPO} --clobber hinaufladen.`);
  const datei = sicherungsPfad(ablage, ziel.sha256);
  const ersatz = `Stattdessen den Film neu bauen (Stand${ziel.commit ? ` von ${ziel.commit}` : " von damals"}), prüfen und mit --hoch hinaufladen.`;
  if (!existsSync(datei)) throw new Weigerung(`Die Sicherung des ${wiederher ? "" : "vorigen "}Films fehlt: ${datei}. ${ersatz}`);
  if (!(await passt(ziel.sha256))) throw new Weigerung(`Die Sicherung ${datei} hat eine andere Prüfsumme als in film/online.json: nicht verwenden. ${ersatz}`);
  sag(zeile(punkt("", "Welcher Film", true, wiederher
    ? `der aus film/online.json (${ziel.sha256.slice(0, 8)}…), weil im Release ${release ? "ein anderer" : "gerade keiner"} liegt; film/online.json bleibt, wie sie ist`
    : `der vorige (${ziel.sha256.slice(0, 8)}…${ziel.datum ? `, vom ${ziel.datum}` : ""}), weil ${release?.sha256 === jetzt.sha256 ? "im Release der aus film/online.json liegt" : "es vom Film aus film/online.json keine Sicherung gibt"}`)));
  if (release?.sha256 === ziel.sha256) sag("Er liegt schon im Release: nichts zu sichern und hochzuladen.");
  else await ersetzen({ datei, sha256: ziel.sha256, release, online: jetzt, ablage, gh, probe, sag, warte,
    nichtPruefbar: "film/online.json ist unverändert. Sobald GitHub wieder antwortet, zeigt node film/veroeffentlichen.mjs --live, was online ist. Ein weiteres --zurueck stellt wieder den Film aus film/online.json her, ein zweites geht dann zum vorigen." });
  if (wiederher) {
    if (probe) sag("Probe: nichts hochgeladen, nichts geschrieben.");
    return jetzt;
  }
  const frueher = ausDemVerlauf(git, ziel.sha256);
  // als „vorher“ gilt, was eben abgelöst wurde – meist der Eintrag, der bisher hier stand
  const abgeloest = !release || release.sha256 === jetzt.sha256 || release.sha256 === ziel.sha256
    ? ohne(jetzt) : { datei: NAME, ...release, dauer: null, datum: null, commit: null };
  const eintrag = { ...(frueher ? ohne(frueher) : ziel), vorher: abgeloest, stand: frueher?.stand ?? null };
  if (probe) sag("Probe: nichts hochgeladen, nichts geschrieben.");
  else {
    await schreiben(wurzel, eintrag);
    sag(`film/online.json geschrieben${frueher?.stand ? " (samt Stand aus dem Verlauf)" : " (ohne Stand: der steht in keinem Commit)"}.`);
  }
  sag(`\nDrehbuch und Filmseite im Repo müssen ebenfalls zurück: film/drehbuch.toml und docs/film/index.html auf den Stand${ziel.commit ? ` von ${ziel.commit}` : " des vorigen Films"} bringen und veröffentlichen (Übernahme bzw. tools/uebernehmen.py --direkt; nicht selbst stempeln oder pushen), dann --live.`);
  return eintrag;
}

export async function live({ basis, ziel, wurzel = WURZEL, gh = ghEcht, sag = console.log, seite = seiteEcht }) {
  const d = laden(join(wurzel, "film", "drehbuch.toml"));
  ziel ??= join(wurzel, "film", "build", "live");
  const punkte = await seite({ basis, dauer: gesamtDauer(d), ziel });
  const online = await jsonOder(onlinePfad(wurzel));
  const p = (gut, text) => punkte.push(punkt("Release", "Datei", gut, text));
  let verglichen = false;
  try {
    const release = imRelease(gh, sag);
    if (!release) p(false, `im Release „${TAG}“ liegt kein ${NAME}: node film/veroeffentlichen.mjs --zurueck`);
    else if (!online) p(null, `${zahl(release.bytes / 1e6)} MB, film/online.json fehlt oder ist nicht lesbar: den Stand mit film/online.json holen und wiederholen`);
    else {
      const gleich = release.bytes === online.bytes && release.sha256 === online.sha256;
      p(gleich, gleich ? `${release.bytes} Bytes, Größe und Prüfsumme wie in film/online.json`
        : `${release.bytes} Bytes (${release.sha256.slice(0, 8)}…), film/online.json nennt ${online.bytes} (${String(online.sha256).slice(0, 8)}…): ist der Stand mit dem neuen online.json da? Sonst --hoch oder --zurueck`);
    }
    verglichen = !release || !!online;
  } catch (e) { p(null, e.message); }
  for (const x of punkte) sag(zeile(x));
  const fehler = punkte.filter((x) => x.ergebnis === "fehler").length;
  const urteil = fehler ? `nicht in Ordnung – ${fehler} Fehler${verglichen ? "" : "; Release nicht verglichen"}.`
    : verglichen ? "Die Filmseite ist in Ordnung." : "Release nicht verglichen (die Seite selbst ist in Ordnung).";
  sag(`\nUrteil: ${urteil} Bildschirmfotos: ${ziel}`);
  return !fehler && verglichen;
}

const AUFRUF = `Aufruf:
  node film/veroeffentlichen.mjs --hoch [--bau <Ordner>] [--probe]
  node film/veroeffentlichen.mjs --zurueck [--probe]
  node film/veroeffentlichen.mjs --live [--basis <URL>] [--ziel <Ordner>]`;

async function main() {
  let a;
  try {
    a = parseArgs({ options: { hoch: { type: "boolean" }, zurueck: { type: "boolean" }, live: { type: "boolean" }, probe: { type: "boolean" },
      bau: { type: "string" }, basis: { type: "string" }, ziel: { type: "string" } } }).values;
  } catch (e) { console.error(`${e.message}\n${AUFRUF}`); return 2; }
  if ([a.hoch, a.zurueck, a.live].filter(Boolean).length !== 1) { console.error(AUFRUF); return 2; }
  if (a.live) return (await live({ basis: a.basis, ziel: a.ziel && resolve(a.ziel) })) ? 0 : 1;
  if (a.hoch) await hoch({ bau: a.bau && resolve(a.bau), probe: a.probe });
  else await zurueck({ probe: a.probe });
  return 0;
}

const echt = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
if (process.argv[1] && echt(process.argv[1]) === echt(fileURLToPath(import.meta.url))) {
  main().then((code) => { process.exitCode = code; }, (e) => { console.error(programmFehlt(e) ?? (e instanceof Weigerung ? e.message : `Fehler: ${e.message}`)); process.exitCode = 1; });
}
