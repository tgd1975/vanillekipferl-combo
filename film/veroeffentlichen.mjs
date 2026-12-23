// Den Einführungsfilm veröffentlichen (Konzept filmwerkstatt.md, Abschnitt 3; Test: tests/film-pruefen.test.mjs).
//
//     node film/veroeffentlichen.mjs --hoch [--bau <Ordner>] [--probe]
//     node film/veroeffentlichen.mjs --zurueck [--probe]
//     node film/veroeffentlichen.mjs --live [--basis <URL>] [--ziel <Ordner>]
//
// --hoch     den Film aus film/build (oder --bau) ins GitHub-Release `film`: nur mit fehlerfreier Prüfung genau dieser
//            MP4 (film/pruefen.mjs), wenn Drehbuch und Filmseite dazu passen; vorher wird der bisherige Film unter
//            ~/.cache/vanillekipferl-film/release-alt gesichert, danach die Prüfsumme bei GitHub verglichen und
//            film/online.json geschrieben
// --zurueck  den vorigen Film (Feld `vorher` in online.json) wieder hinauf
// --live     die Filmseite online ansehen (Handy hell, Rechner dunkel)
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
import { punkt, zeile, zahl } from "./pruef-mess.mjs";
import { pruefsumme } from "./pruefen.mjs";

export const REPO = "tgd1975/vanillekipferl-combo", TAG = "film", NAME = "einfuehrung.mp4";
export const BEHALTEN = 3;
const EIGENE = /^einfuehrung-[0-9a-f]{8}\.mp4$/;   // nur diese Sicherungen gehören diesem Werkzeug
const WURZEL = resolve(fileURLToPath(new URL("..", import.meta.url)));
const ABLAGE = join(homedir(), ".cache", "vanillekipferl-film");

export class Weigerung extends Error {}

const ghEcht = (args) => execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 24 });
const gitEcht = (wurzel) => (args) => execFileSync("git", ["-C", wurzel, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
// filmStand kommt aus dem Bau-Werkzeug (film/seitenstand.mjs) und wird erst hier geladen
const standEcht = async (geladen, wurzel) => (await import("./seitenstand.mjs")).filmStand(geladen, wurzel);

const jsonOder = async (f) => { try { return JSON.parse(await readFile(f, "utf8")); } catch { return null; } };
const kurz = (p, wurzel) => (p.startsWith(wurzel + "/") ? relative(wurzel, p) : p.startsWith(homedir() + "/") ? `~/${relative(homedir(), p)}` : p);

export const sicherungsName = (sha) => `einfuehrung-${sha.slice(0, 8)}.mp4`;
const ohne = (e) => { if (!e) return null; const { stand, vorher, ...rest } = e; return rest; };

/* Was liegt im Release `film`? → { sha256, bytes } oder null (keine Datei dort) */
export function imRelease(gh = ghEcht) {
  const r = JSON.parse(gh(["api", `repos/${REPO}/releases/tags/${TAG}`]));
  const a = r.assets?.find((x) => x.name === NAME);
  if (!a) return null;
  const m = /^sha256:([0-9a-f]{64})$/.exec(a.digest ?? "");
  if (!m) throw new Weigerung(`GitHub nennt für ${NAME} im Release keine Prüfsumme.`);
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
    else gh(["release", "download", TAG, "-R", REPO, "-p", NAME, "-O", teil, "--clobber"]);
    if (!(await passt(teil))) throw new Weigerung("Die Sicherung des bisherigen Films hat eine andere Prüfsumme als das Release – nichts hochgeladen.");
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

async function hinauf({ datei, sha256, ablage, gh, warte }) {
  // der Name im Release ist der Dateiname: eine Sicherung geht über eine Kopie, die richtig heißt
  let tmp = null;
  try {
    if (!datei.endsWith(`/${NAME}`)) {
      await mkdir(join(ablage, "tmp"), { recursive: true });
      tmp = await mkdtemp(join(ablage, "tmp", "hinauf-"));
      await copyFile(datei, join(tmp, NAME));
      datei = join(tmp, NAME);
    }
    gh(["release", "upload", TAG, datei, "-R", REPO, "--clobber"]);
  } finally { if (tmp) await rm(tmp, { recursive: true, force: true }); }
  for (let versuch = 0; versuch < 5; versuch++) {
    let da = null;
    try { da = imRelease(gh); } catch { /* gleich nach dem Hochladen fehlt die Prüfsumme manchmal noch */ }
    if (da?.sha256 === sha256) return;
    await warte(2000);
  }
  throw new Weigerung("Nach dem Hochladen nennt GitHub eine andere Prüfsumme als die der Datei.");
}

// sichern, hochladen, vergleichen; schlägt das Hochladen fehl, sagt die Meldung, wo der bisherige Film liegt
async function ersetzen({ datei, sha256, release, ablage, gh, probe, sag, warte }) {
  let sicherung = null;
  if (release) {
    sicherung = await sichern({ release, ablage, gh, probe });
    sag(`${probe ? "Würde den bisherigen Film sichern" : "Bisheriger Film gesichert"}: ${kurz(sicherung.pfad, ablage)} (${sicherung.woher})`);
  } else sag("Im Release liegt noch keine Datei: nichts zu sichern.");
  if (probe) sag(`Würde hochladen: ${datei} → Release „${TAG}“ als ${NAME}, danach die Prüfsumme bei GitHub vergleichen.`);
  else {
    try { await hinauf({ datei, sha256, ablage, gh, warte }); }
    catch (e) {
      throw new Weigerung(`Hochladen fehlgeschlagen: ${e.message.split("\n")[0]}${sicherung ? `\nDer bisherige Film liegt unter ${sicherung.pfad}. Nachsehen, was im Release „${TAG}“ liegt, und den Befehl wiederholen.` : ""}`);
    }
    sag(`Hochgeladen, die Prüfsumme bei GitHub stimmt (${sha256.slice(0, 8)}…).`);
  }
  const weg = aufraeumen(join(ablage, "release-alt"), { probe, neu: probe && sicherung ? sicherungsName(release.sha256) : null });
  if (weg.length) sag(`${probe ? "Würde ältere Sicherungen löschen" : "Ältere Sicherungen gelöscht"}: ${weg.join(", ")}`);
}

/* Die Bedingungen für --hoch. → { punkte, film: { sha256, bytes, dauer } | null, stand, fehltStand } */
export async function bedingungen({ bau, wurzel = WURZEL, stand = standEcht }) {
  const punkte = [], p = (name, gut, text) => { punkte.push(punkt("", name, gut, text)); return gut; };
  const mp4 = join(bau, NAME), aus = { punkte, film: null, stand: null };
  if (!p("Film", existsSync(mp4), existsSync(mp4) ? kurz(mp4, wurzel) : `${kurz(mp4, wurzel)} fehlt: zuerst node film/bauen.mjs`)) return aus;
  const d = laden(join(wurzel, "film", "drehbuch.toml")), soll = gesamtDauer(d);
  const sha256 = await pruefsumme(mp4), pruefung = await jsonOder(join(bau, "pruefung.json"));
  aus.film = { sha256, bytes: statSync(mp4).size, dauer: Math.round(soll * 1000) / 1000 };
  const befehl = `node film/pruefen.mjs${bau === join(wurzel, "film", "build") ? "" : ` --bau ${bau}`}`;
  if (p("Prüfung", !!pruefung, pruefung ? `vom ${String(pruefung.zeit).slice(0, 16).replace("T", " ")} UTC` : `es gibt keine (pruefung.json fehlt): zuerst ${befehl}`)) {
    const passt = pruefung.sha256 === sha256;
    p("Prüfung gehört zu diesem Film", passt, passt ? `Prüfsumme ${sha256.slice(0, 8)}…` : `sie gehört zu einem anderen Film (Prüfsumme ${String(pruefung.sha256).slice(0, 8)}…, dieser hat ${sha256.slice(0, 8)}…): nochmal ${befehl}`);
    const fehler = (pruefung.punkte ?? []).filter((x) => x.ergebnis === "fehler");
    const gut = pruefung.ok === true && !fehler.length && (pruefung.punkte?.length ?? 0) > 0;
    const offen = (pruefung.punkte ?? []).filter((x) => x.ergebnis === "offen");
    p("Prüfung ohne Fehler", gut, gut ? `${pruefung.punkte.length - offen.length} Punkte in Ordnung${offen.length ? `, nicht geprüft: ${offen.map((x) => x.name).join(", ")}` : ""}`
      : `sie meldet ${fehler.map((x) => `${x.gruppe} · ${x.name}`).join(", ") || "kein Ergebnis"}: erst beheben und neu bauen`);
    const dauer = Number.isFinite(pruefung.dauer) && Math.abs(pruefung.dauer - soll) <= 1 / d.fps + 1e-6;
    p("Drehbuch gleich lang", dauer, `Film ${Number.isFinite(pruefung.dauer) ? zahl(pruefung.dauer, 2) : "?"} s, Drehbuch ${zahl(soll, 2)} s`);
  }
  const seite = join(wurzel, "docs", "film", "index.html");
  let passt = false, warum = "";
  try { const alt = await readFile(seite, "utf8"); passt = filmSeite(alt, d) === alt; } catch (e) { warum = ` (${e.message})`; }
  p("Filmseite passt zum Drehbuch", passt, passt ? `docs/film/index.html, ${uhr(soll)} Minuten` : `docs/film/index.html passt nicht${warum}: node film/bauen.mjs --filmseite, dann python3 tools/stempel.py`);
  // woraus der Film entstanden ist – ohne das kann film/aktuell.mjs später nichts vergleichen
  const geladen = await jsonOder(join(bau, "geladen.json"));
  try {
    if (!geladen) throw new Error(`${kurz(join(bau, "geladen.json"), wurzel)} fehlt: der Bau stammt von einem älteren Werkzeug`);
    aus.stand = await stand(geladen, wurzel);
    p("Stand der gezeigten Dateien", true, `${Object.keys(aus.stand).length} Prüfsummen`);
  } catch (e) {
    aus.fehltStand = e.code === "ERR_MODULE_NOT_FOUND" ? "film/seitenstand.mjs fehlt" : e.message.split("\n")[0];
    p("Stand der gezeigten Dateien", null, aus.fehltStand);
  }
  return aus;
}

const warteEcht = (ms) => new Promise((r) => setTimeout(r, ms));
const onlinePfad = (wurzel) => join(wurzel, "film", "online.json");
const schreiben = (wurzel, e) => writeFile(onlinePfad(wurzel), JSON.stringify(e, null, 2) + "\n");

export async function hoch({ bau, wurzel = WURZEL, ablage = ABLAGE, gh = ghEcht, git = gitEcht(wurzel), stand = standEcht, probe = false, sag = console.log, warte = warteEcht, heute = new Date() }) {
  bau ??= join(wurzel, "film", "build");
  const b = await bedingungen({ bau, wurzel, stand });
  for (const p of b.punkte) sag(zeile(p));
  const nein = b.punkte.filter((p) => p.ergebnis === "fehler");
  if (nein.length) throw new Weigerung(`Nicht hochgeladen: ${nein[0].name} – ${nein[0].text}.`);
  if (!b.stand) {
    const satz = `Ohne den Stand der gezeigten Dateien (${b.fehltStand}) wird nicht hochgeladen.`;
    if (!probe) throw new Weigerung(`Nicht hochgeladen. ${satz}`);
    sag(`Ein echtes --hoch würde hier abbrechen: ${satz}`);
  }
  const alt = await jsonOder(onlinePfad(wurzel)), release = imRelease(gh);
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
  else await ersetzen({ datei: join(bau, NAME), sha256: b.film.sha256, release, ablage, gh, probe, sag, warte });

  const commit = git(["rev-parse", "--short", "HEAD"]).trim();
  const datum = `${heute.getFullYear()}-${String(heute.getMonth() + 1).padStart(2, "0")}-${String(heute.getDate()).padStart(2, "0")}`;
  const eintrag = { datei: NAME, sha256: b.film.sha256, bytes: b.film.bytes, dauer: b.film.dauer, datum, commit, vorher, stand: b.stand };
  if (git(["status", "--porcelain", "--", "film", "docs/film"]).split("\n").some((z) => z && !z.endsWith("film/online.json")))
    sag(`Hinweis: Unter film/ oder docs/film/ ist noch nicht alles committet; „commit“ nennt ${commit}.`);
  if (probe) {
    sag(`Würde film/online.json schreiben: ${JSON.stringify({ ...eintrag, stand: b.stand ? `${Object.keys(b.stand).length} Prüfsummen` : null })}`);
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
  if (!jetzt) throw new Weigerung("film/online.json fehlt: Es ist nicht festgehalten, welcher Film vorher online war.");
  const ziel = jetzt.vorher;
  if (!ziel?.sha256) throw new Weigerung("film/online.json nennt keinen vorigen Film (vorher).");
  const datei = join(ablage, "release-alt", sicherungsName(ziel.sha256));
  if (!existsSync(datei)) throw new Weigerung(`Die Sicherung des vorigen Films fehlt: ${datei}.`);
  if ((await pruefsumme(datei)) !== ziel.sha256) throw new Weigerung(`Die Sicherung ${datei} hat eine andere Prüfsumme als der vorige Film in film/online.json.`);
  sag(zeile(punkt("", "Voriger Film", true, `${kurz(datei, ablage)}${ziel.datum ? `, vom ${ziel.datum}` : ""}, Prüfsumme stimmt`)));
  const release = imRelease(gh);
  if (release?.sha256 === ziel.sha256) sag("Der vorige Film liegt schon im Release: nichts zu sichern und hochzuladen.");
  else await ersetzen({ datei, sha256: ziel.sha256, release, ablage, gh, probe, sag, warte });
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
  sag(`\nDrehbuch und Filmseite im Repo müssen ebenfalls zurück: film/drehbuch.toml und docs/film/index.html auf den Stand${ziel.commit ? ` von ${ziel.commit}` : " des vorigen Films"} bringen, python3 tools/stempel.py, committen, übernehmen, pushen, dann --live.`);
  return eintrag;
}

export async function live({ basis, ziel, wurzel = WURZEL, gh = ghEcht, sag = console.log }) {
  const { seitePruefen, BASIS } = await import("./live-seite.mjs");
  const d = laden(join(wurzel, "film", "drehbuch.toml"));
  ziel ??= join(wurzel, "film", "build", "live");
  const punkte = await seitePruefen({ basis: basis ?? BASIS, dauer: gesamtDauer(d), ziel });
  const online = await jsonOder(onlinePfad(wurzel));
  const p = (gut, text) => punkte.push(punkt("Release", "Datei", gut, text));
  try {
    const release = imRelease(gh);
    if (!release) p(false, `im Release „${TAG}“ liegt kein ${NAME}`);
    else if (!online) p(null, `${zahl(release.bytes / 1e6)} MB, film/online.json fehlt zum Vergleich`);
    else p(release.bytes === online.bytes && release.sha256 === online.sha256, release.bytes === online.bytes && release.sha256 === online.sha256
      ? `${release.bytes} Bytes, Größe und Prüfsumme wie in film/online.json` : `${release.bytes} Bytes (${release.sha256.slice(0, 8)}…), film/online.json nennt ${online.bytes} (${String(online.sha256).slice(0, 8)}…)`);
  } catch (e) { p(null, `GitHub nicht befragbar: ${e.message.split("\n")[0]}`); }
  for (const x of punkte) sag(zeile(x));
  const fehler = punkte.filter((x) => x.ergebnis === "fehler").length;
  sag(`\n${fehler ? `Urteil: nicht in Ordnung – ${fehler} Fehler.` : "Urteil: Die Filmseite ist in Ordnung."} Bildschirmfotos: ${ziel}`);
  return !fehler;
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
  main().then((code) => { process.exitCode = code; }, (e) => { console.error(e instanceof Weigerung ? e.message : `Fehler: ${e.message}`); process.exitCode = 1; });
}
