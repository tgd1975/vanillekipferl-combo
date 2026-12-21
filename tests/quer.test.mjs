// Übung quer (Konzept Layout, Stufe 3): Kopfleiste und Schritt-Zeile als eine Zeile (E-5, Stylesheet), keine graue Grundlinie
// vor der ersten Aufnahme einer Zeile (E-4) und Tippfläche der Streifen von mindestens 44px (L-13). Gemessen am
// Bildschirm wird mit tools/layout-pruefen.cjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const DOCS = join(dirname(fileURLToPath(import.meta.url)), "..", "docs");
const css = readFileSync(join(DOCS, "viewer", "viewer.css"), "utf8");

// document und window gibt es in Node nicht; streifen.js liest nur die Farb-Variablen und die Pixeldichte
globalThis.document = { documentElement: {} };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => "#123456" });
globalThis.window = { devicePixelRatio: 1 };
const { zeichnen, tippPolster, TIPP_MIN } = await import("../docs/viewer/streifen.js");

// Zeichenfläche, die jeden Aufruf mitschreibt
const flaeche = () => {
  const log = [];
  const g = new Proxy({}, { get: (_, n) => (n === "log" ? log : (...a) => { log.push(n); }), set: () => true });
  return g;
};
const zeile = () => {
  const g = flaeche();
  return { g, s: { canvas: { getContext: () => g }, cw: 300, ch: 30, W: 400, t0: 0, t1: 4, lane: { x0: 0.1 } } };
};
const daten = (urteile, bereiche) => ({
  part: { kind: "voice" }, ziel: [{ n: { t: 0, d: 1 }, i: 0 }, { n: { t: 1, d: 1 }, i: 1 }], urteile: new Map(urteile), env: [], linie: [],
  bereiche, xAt: (s, t) => 0.1 + t * 0.1, bis: undefined,
});

test("Streifen: vor der ersten Aufnahme der Zeile wird nichts gezeichnet (keine graue Grundlinie)", () => {
  const { g, s } = zeile();
  zeichnen(s, daten([], []));
  assert.ok(!g.log.includes("fill") && !g.log.includes("stroke"), `gezeichnet: ${g.log.join(",")}`);
});

test("Streifen: mit einer Aufnahme steht die Grundlinie und die gefärbte Note", () => {
  const { g, s } = zeile();
  zeichnen(s, daten([[0, { stufe: "ok", zeichen: "✓", hinweis: "" }]], [[0, 2]]));
  assert.ok(g.log.filter((n) => n === "fill").length >= 2, `gezeichnet: ${g.log.join(",")}`);
});

test("Streifen-Tippfläche: Polster bringt die Fläche auf 44px, zuerst in die freie Lücke", () => {
  assert.equal(TIPP_MIN, 44);
  assert.deepEqual(tippPolster(44, { oben: 20, unten: 20 }), { oben: 0, unten: 0 });
  assert.deepEqual(tippPolster(50, { oben: 0, unten: 0 }), { oben: 0, unten: 0 });
  for (const [h, luecke] of [[30, { oben: 40, unten: 40 }], [30, { oben: 3, unten: 2 }], [18.4, { oben: 0, unten: 5 }], [42, { oben: 30, unten: 30 }], [37.5, { oben: 100, unten: 0 }]]) {
    const p = tippPolster(h, luecke);
    assert.ok(h + p.oben + p.unten >= 44, `${h} + ${p.oben} + ${p.unten} < 44`);
    assert.ok(h + p.oben + p.unten < 44 + 3, "nicht mehr als nötig (Aufrunden auf ganze Pixel)");
    assert.ok(Number.isInteger(p.oben) && Number.isInteger(p.unten));
  }
  // in die Lücke zuerst: genug Platz → gleichmäßig, kein Überlauf auf die Notenzeile
  assert.deepEqual(tippPolster(30, { oben: 40, unten: 40 }), { oben: 7, unten: 7 });
  // Lücke oben zu klein: der Rest geht nach unten
  assert.deepEqual(tippPolster(30, { oben: 2, unten: 3 }), { oben: 2, unten: 12 });
});

test("Übung quer: Kopfleiste und Schritt-Zeile sind im Querformat eine Zeile (Stylesheet)", () => {
  const m = css.match(/@media \(max-height: 500px\) and \(min-width: 600px\) \{([\s\S]*?)\n\}\n/);
  assert.ok(m, "Block für Querformat fehlt");
  const b = m[1];
  assert.match(b, /\.kopfbereich \{ display: grid;/);
  assert.match(b, /\.kopfbereich \.kopf, \.kopfbereich \.schrittzeile, \.kopfbereich #pfad, \.kopfbereich #freiZeile \{ display: contents; \}/);
  for (const id of ["#schrittName", "#weiterBtn", "#ampel", "#fertigBtn", ".hilfe", ".thema-kopf", ".zur"]) assert.ok(b.includes(id), `${id} ohne Platz in der Zeile`);
  // Leiste unten bleibt, ohne Luft: 44px-Knöpfe, 2px Polster
  assert.match(css, /\.randleiste \{ padding-top: 2px; padding-bottom: calc\(2px /);
});
