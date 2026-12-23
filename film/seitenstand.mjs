// Woraus der Film online entstanden ist: Prüfsummen von Drehbuch, Werkzeug, Bühne und aller Dateien unter docs/, die die
// Läufe geladen haben. Die Versionsstempel ?v=… sind herausgerechnet, sonst wäre nach jedem Stempeln alles „geändert“;
// beim Drehbuch zählt, was darin steht, nicht seine Kommentare. Der Stand entsteht beim Bauen (stand.json beim Bau,
// bauen.mjs) und wandert beim Veröffentlichen nach film/online.json; aktuell.mjs vergleicht damit.
// stand.json gehört immer zur ganzen MP4 im Bau. Was Läufe seither neu gemacht haben, wartet in stand-laeufe.json.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { laden } from "./drehbuch.mjs";
import { summe, WURZEL } from "./seite.mjs";

// Werkzeugdateien, die Bild oder Ton bestimmen (bauen.mjs ruft nur auf, die Prüfung und das Ablegen ändern nichts am Film)
export const WERKZEUG = ["dreh.mjs", "drehbuch.mjs", "filmuhr.js", "geraeusche.mjs", "haupt.mjs", "laeufe.mjs", "mischen.mjs",
  "seite.mjs", "sprache.py", "stellen.mjs", "szenen.mjs", "ton.mjs", "trainer.mjs", "video.mjs"].map((n) => `film/${n}`);

const sha = (x) => createHash("sha256").update(x).digest("hex");

export function pruefsumme(pfad) {
  let b;
  try { b = readFileSync(pfad); } catch { return "fehlt"; }
  return summe(pfad, b);
}

// die Bühnenseite und ihre Skripte (die Bogenwerkzeuge daneben ändern nichts am Film)
function buehne(wurzel) {
  const js = (ordner) => { try { return readdirSync(join(wurzel, ordner)).filter((n) => n.endsWith(".js")).map((n) => `${ordner}/${n}`); } catch { return []; } };
  return ["film/buehne/index.html", ...js("film/buehne/js"), ...js("film/buehne/szenen")];
}

// „drehbuch“, „buehne“, „werkzeug“ oder „seite“
export const gruppe = (pfad) => (pfad === "film/drehbuch.toml" ? "drehbuch" : pfad.startsWith("film/buehne/") ? "buehne" : pfad.startsWith("film/") ? "werkzeug" : "seite");

/* geladen: Pfade im Repo, die die Läufe ausgeliefert bekommen haben (nur die unter docs/ zählen). → { pfad: sha256 } */
export function filmStand(geladen = [], wurzel = WURZEL) {
  const drehbuch = "film/drehbuch.toml", inhalt = laden(join(wurzel, drehbuch)), song = `docs/songs/${inhalt.stueck}.json`;
  const pfade = new Set([drehbuch, song, ...WERKZEUG, ...buehne(wurzel), ...geladen.filter((p) => p.startsWith("docs/"))]);
  return Object.fromEntries([...pfade].sort().map((p) => [p, p === drehbuch ? sha(JSON.stringify(inhalt)) : pruefsumme(join(wurzel, p))]));
}

// was erst mit der MP4 entsteht: die Bühne und video.mjs
export const imFilm = (p) => gruppe(p) === "buehne" || p === "film/video.mjs";

/* Der Stand, wie er beim Bauen galt: `anfang` = filmStand() beim Start (Drehbuch, Werkzeug, Bühne), dazu die Dateien unter
 * docs/ so, wie der Server sie beim ersten Mal ausgeliefert hat (`geladen`: die Map von seite.mjs). */
export const beimBau = (anfang, geladen) => Object.fromEntries(Object.entries({ ...anfang,
  ...Object.fromEntries([...geladen].filter(([p]) => p.startsWith("docs/"))) }).sort(([a], [b]) => (a < b ? -1 : 1)));

/* stand.json eines Baus fortschreiben: erneuert wird nur, was der Lauf wirklich neu macht. `alt`: der Stand im Bau,
 * `neu`: frisch gerechnet. laeufe: Seitenläufe, Ton und film.json (Seite, Werkzeug, Drehbuch); film: die ganze MP4
 * (Bühne und video.mjs); teil: --szene, die anderen Szenen zeigen noch den alten Stand – bei Seite und Werkzeug bleibt
 * eine ältere Prüfsumme, nur neue Pfade kommen dazu. */
export function standErneuern(alt, neu, { laeufe = false, film = false, teil = false } = {}) {
  const erneuert = (p) => (imFilm(p) ? film : laeufe);
  const bleibt = (p) => teil && gruppe(p) !== "drehbuch";
  const aus = Object.entries(alt).filter(([p]) => !erneuert(p) || bleibt(p));
  const da = new Set(aus.map(([p]) => p));
  return Object.fromEntries([...aus, ...Object.entries(neu).filter(([p]) => erneuert(p) && !da.has(p))].sort(([a], [b]) => (a < b ? -1 : 1)));
}

const lesen = (pfad) => { try { return JSON.parse(readFileSync(pfad, "utf8")); } catch { return null; } };
const schreiben = (pfad, x) => { writeFileSync(`${pfad}.${process.pid}.neu`, JSON.stringify(x, null, 1) + "\n"); renameSync(`${pfad}.${process.pid}.neu`, pfad); };
const basis = (bau) => lesen(join(bau, "stand-laeufe.json")) || lesen(join(bau, "stand.json"));

/* Nach Seitenläufen, Ton und film.json: nur stand-laeufe.json, die MP4 ist noch die alte. `teil` (--szene) braucht einen
 * früheren Stand – ein halber hielte Altes für aktuell. → false: nichts geschrieben */
export function standNachLaeufen(bau, stand, { teil = false } = {}) {
  const alt = basis(bau);
  if (!alt && teil) return false;
  schreiben(join(bau, "stand-laeufe.json"), standErneuern(alt || {}, stand, { laeufe: true, teil }));
  return true;
}

/* Nach der ganzen MP4: stand.json übernimmt, was die Läufe neu gemacht haben, dazu Bühne und video.mjs.
 * → false: es gibt nichts zu übernehmen (ein Bau ohne Stand) */
export function standNachFilm(bau, stand) {
  const alt = basis(bau);
  if (!alt) return false;
  schreiben(join(bau, "stand.json"), standErneuern(alt, stand, { film: true }));
  rmSync(join(bau, "stand-laeufe.json"), { force: true });
  return true;
}

// Die MP4 ist nicht aus der Bühne im Repo (--buehne): kein stand.json; was die Läufe neu gemacht haben, bleibt liegen
export function standVerwerfen(bau) {
  const alt = basis(bau);
  if (alt) schreiben(join(bau, "stand-laeufe.json"), alt);
  rmSync(join(bau, "stand.json"), { force: true });
}

// die Pfade, die dazugekommen, verschwunden oder anders sind
export const geaendert = (alt, neu) => [...new Set([...Object.keys(alt), ...Object.keys(neu)])].filter((p) => alt[p] !== neu[p]).sort();
