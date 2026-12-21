// Gemeinsames für die Tests über alle Stücke: welche Stücke es gibt, wo ihre Quellen liegen, die Karte lesen.
// Standard: alle Stücke unter docs/songs/ (außer index.json) und ihre Ordner an der Repo-Wurzel. Für das Probestück
// (tests/probestueck.py) lenken die Umgebungsvariablen um: VK_DOCS = Wegwerf-Ordner mit songs/ und viewer/,
// VK_STUECKE = Stück-Ordner, kommagetrennt.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

export const WURZEL = resolve(fileURLToPath(new URL("..", import.meta.url)));
export const DOCS = process.env.VK_DOCS ? resolve(process.env.VK_DOCS) : join(WURZEL, "docs");

export const stuecke = readdirSync(join(DOCS, "songs"))
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .sort()
  .map((f) => JSON.parse(readFileSync(join(DOCS, "songs", f), "utf8")));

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
