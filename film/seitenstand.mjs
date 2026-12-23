// Woraus der Film online entstanden ist: Prüfsummen von Drehbuch, Werkzeug, Bühne und aller Dateien unter docs/, die die
// Läufe geladen haben. Die Versionsstempel ?v=… sind herausgerechnet, sonst wäre nach jedem Stempeln alles „geändert“;
// beim Drehbuch zählt, was darin steht, nicht seine Kommentare. Der Stand entsteht beim Bauen (stand.json beim Bau,
// bauen.mjs) und wandert beim Veröffentlichen nach film/online.json; aktuell.mjs vergleicht damit.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { laden } from "./drehbuch.mjs";
import { WURZEL } from "./seite.mjs";

const TEXT = new Set([".html", ".js", ".mjs", ".css", ".json", ".svg", ".toml", ".py"]);

// Werkzeugdateien, die Bild oder Ton bestimmen (bauen.mjs ruft nur auf, die Prüfung und das Ablegen ändern nichts am Film)
export const WERKZEUG = ["dreh.mjs", "drehbuch.mjs", "filmuhr.js", "geraeusche.mjs", "haupt.mjs", "laeufe.mjs", "mischen.mjs",
  "seite.mjs", "sprache.py", "stellen.mjs", "szenen.mjs", "ton.mjs", "trainer.mjs", "video.mjs"].map((n) => `film/${n}`);

const sha = (x) => createHash("sha256").update(x).digest("hex");

export function pruefsumme(pfad) {
  let b;
  try { b = readFileSync(pfad); } catch { return "fehlt"; }
  if (TEXT.has(extname(pfad))) b = Buffer.from(b.toString("latin1").replace(/\?v=[0-9a-f]{8}/g, ""), "latin1");
  return sha(b);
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

/* stand.json eines Baus fortschreiben: erneuert wird nur, was der Lauf wirklich neu macht. `alt`: der Stand im Bau,
 * `neu`: frisch gerechnet. laeufe: Seitenläufe, Ton und film.json (Seite, Werkzeug, Drehbuch); film: die ganze MP4
 * (Bühne und video.mjs); teil: --szene, die anderen Szenen zeigen noch den alten Stand – bei Seite und Werkzeug bleibt
 * eine ältere Prüfsumme, nur neue Pfade kommen dazu. */
export function standErneuern(alt, neu, { laeufe = false, film = false, teil = false } = {}) {
  const inFilm = (p) => gruppe(p) === "buehne" || p === "film/video.mjs";
  const erneuert = (p) => (inFilm(p) ? film : laeufe);
  const bleibt = (p) => teil && gruppe(p) !== "drehbuch";
  const aus = Object.entries(alt).filter(([p]) => !erneuert(p) || bleibt(p));
  const da = new Set(aus.map(([p]) => p));
  return Object.fromEntries([...aus, ...Object.entries(neu).filter(([p]) => erneuert(p) && !da.has(p))].sort(([a], [b]) => (a < b ? -1 : 1)));
}

// die Pfade, die dazugekommen, verschwunden oder anders sind
export const geaendert = (alt, neu) => [...new Set([...Object.keys(alt), ...Object.keys(neu)])].filter((p) => alt[p] !== neu[p]).sort();
