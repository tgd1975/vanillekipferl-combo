// Gemeinsames für die Tests über alle Stücke: welche Stücke es gibt, wo ihre Quellen liegen, die Karte lesen.
// Standard: alle Stücke unter docs/songs/ (außer index.json) und ihre Ordner an der Repo-Wurzel. Für das Probestück
// (tests/probestueck.py) lenken die Umgebungsvariablen um: VK_DOCS = Wegwerf-Ordner mit songs/ und viewer/,
// VK_STUECKE = Stück-Ordner, kommagetrennt, VK_PASSWORT = das Probe-Passwort geschützter Probestücke (Konzept
// geschuetzte-stuecke.md): ohne es sind geschützte Stücke (Endung .enc) nicht lesbar und werden übergangen – das echte
// Passwort steht nie in den Tests.
// VK_NUR=<kennung> beschränkt die Tests über alle Stücke auf dieses eine (Konzept neues-stueck-schneller.md, 3.2): andere
// Stücke werden nicht entschlüsselt, das Probe-Passwort reicht also. Ist genau dieses Stück nicht geladen, bricht der Import
// ab – so ist kein Lauf grün, der das Stück gar nicht geprüft hat. Die Action des privaten Repos setzt VK_NUR nie.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { entschluessle } from "../docs/js/schutz.js";

export const WURZEL = resolve(fileURLToPath(new URL("..", import.meta.url)));
export const DOCS = process.env.VK_DOCS ? resolve(process.env.VK_DOCS) : join(WURZEL, "docs");
export const PASSWORT = process.env.VK_PASSWORT || null;
export const NUR = process.env.VK_NUR || null;

/** Eine Datei aus docs/ als Text: offen oder – mit Probe-Passwort – aus der verschlüsselten Fassung (`<rel>.enc`).
 *  `rel` darf schon auf .enc enden. Gibt null zurück, wenn es sie nur verschlüsselt gibt und das Passwort fehlt. */
export async function lesenText(rel) {
  const offen = join(DOCS, rel.replace(/\.enc$/, ""));
  if (existsSync(offen)) return readFileSync(offen, "utf8");
  const enc = offen + ".enc";
  if (!existsSync(enc)) throw new Error(`${rel}: weder offen noch verschlüsselt in ${DOCS}`);
  if (!PASSWORT) return null;
  return new TextDecoder().decode(await entschluessle(new Uint8Array(readFileSync(enc)), PASSWORT));
}

/** Alle Stücke unter docs/songs/ (mit VK_NUR nur dieses); geschützte nur mit Probe-Passwort (sonst übergangen, Kennungen
 *  in `uebergangen`). */
export const uebergangen = [];
export const stuecke = [];
for (const f of readdirSync(join(DOCS, "songs")).filter((f) => /\.json(\.enc)?$/.test(f) && f !== "index.json").sort()) {
  const kennung = f.replace(/\.json(\.enc)?$/, "");
  if (NUR && kennung !== NUR) continue;
  let text;
  try {
    text = await lesenText(`songs/${f}`);
  } catch (e) {
    throw new Error(`Stück „${kennung}“ (${join(DOCS, "songs", f)}) lässt sich mit VK_PASSWORT nicht lesen: ${e.message}. ` +
      (NUR ? `VK_NUR=${NUR}: Ist VK_DOCS auf die Kopie gesetzt, die mit diesem Passwort gebaut wurde?`
        : "Es ist wohl mit einem anderen Passwort gebaut. Ausweg: mit VK_NUR=<kennung> nur das eigene Stück prüfen " +
          "(VK_DOCS = die Kopie, in die es gebaut wurde), oder alle geschützten Stücke mit diesem Passwort bauen."), { cause: e });
  }
  if (text === null) uebergangen.push(kennung); else stuecke.push(JSON.parse(text));
}
if (NUR) {
  if (!stuecke.length) {
    throw new Error(`VK_NUR=${NUR}: Dieses Stück ist nicht geladen, geprüft wäre also nichts. ` +
      (uebergangen.length ? "Es liegt nur verschlüsselt vor: VK_PASSWORT fehlt."
        : `In ${join(DOCS, "songs")} gibt es keine Daten dazu: Stimmt die Kennung (lied.toml)? Ist VK_DOCS auf die Kopie gesetzt, in die gebaut wurde?`));
  }
  console.log(`nur Stück ${NUR}`);
}

function stueckOrdner() {
  const liste = process.env.VK_STUECKE ? process.env.VK_STUECKE.split(",").map((p) => resolve(p))
    : readdirSync(WURZEL, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => join(WURZEL, d.name));
  return liste.filter((o) => existsSync(join(o, "lied.toml")));
}

/** Die Kartenangaben aus lied.toml des Stücks: { zeilen: [[von, bis], …], ersatz: { "5": { "Ruh,": "Ruuuh" } } }.
 *  Ein bewusst kleiner Leser nur für diese Tabelle (kein TOML-Paket, keine Abhängigkeit). */
export function karteInhalt(song) {
  const ordner = stueckOrdner().find((o) => new RegExp(`^kennung\\s*=\\s*"${song.id}"`, "m").test(readFileSync(join(o, "lied.toml"), "utf8")));
  if (!ordner) throw new Error(`kein Stück-Ordner mit lied.toml für „${song.id}“`);
  const toml = readFileSync(join(ordner, "lied.toml"), "utf8");
  const z = toml.match(/^\[karte_inhalt\][\s\S]*?^zeilen\s*=\s*(\[\[[\s\S]*?\]\])\s*$/m);
  const ersatz = {};
  const tab = toml.match(/^\[karte_inhalt\.ersatz\]\s*\n([\s\S]*?)(?=^\[|(?![\s\S]))/m);
  for (const m of (tab ? tab[1] : "").matchAll(/^(\d+)\s*=\s*\{(.*)\}\s*$/gm)) {
    ersatz[m[1]] = Object.fromEntries([...m[2].matchAll(/"([^"]+)"\s*=\s*"([^"]+)"/g)].map((p) => [p[1], p[2]]));
  }
  return { zeilen: z ? JSON.parse(z[1]) : null, ersatz };
}

const entschluesseln = (t) => t.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");

/** Die erzeugte Karte als [{ nr, zellen: [{ text, ei, gross }], hand }]; `hand` = die Zelle mit ✋ und „still!“. */
export function karteLesen(html) {
  const zeilen = [];
  for (const chunk of html.split('<div class="row">').slice(1)) {
    const nr = +chunk.match(/^<div class="num">(\d+)<\/div>/)[1];
    const zellen = [...chunk.matchAll(/<div class="cell"><div class="top">(.*?)<\/div><div class="([^"]*)">([^<]*)<\/div><\/div>/g)]
      .map((m) => ({ text: entschluesseln(m[3]), ei: m[1].includes('<svg class="egg"'), gross: m[2].split(" ").includes("big"), stop: m[2].split(" ").includes("stop") }));
    zeilen.push({ nr, zellen: zellen.filter((z) => !z.stop), hand: zellen.some((z) => z.stop) });
  }
  return zeilen;
}

/** Takt (1 = erster voller Takt; der Auftakt zählt zu Takt 1) zu einem Zeitpunkt. */
export const taktNr = (song, t) => (t < song.pickup - 1e-6 ? 1 : Math.floor((t - song.pickup) / song.barLength + 1e-6) + 1);
