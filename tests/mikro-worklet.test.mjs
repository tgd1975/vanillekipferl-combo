// Der Audio-Worklet (docs/js/mikro-worklet.js) mit gefälschtem AudioWorkletProcessor: Blöcke zu 1024 Werten mit fortlaufender
// Abtastwert-Nummer; Eingang ohne Kanäle schickt keinen Block, zählt aber `leer` (mit dem nächsten Block mitgeschickt und
// zurückgesetzt) und meldet sich bei durchgehend leerem Eingang einmal pro Sekunde mit { leer }.
// Aufruf: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";

const SR = 48000;
let frame = 0;
let Klasse = null;
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { gesendet: [], postMessage(m) { this.gesendet.push(m); } }; } };
globalThis.registerProcessor = (name, k) => { Klasse = k; assert.equal(name, "vk-abgriff"); };
Object.defineProperty(globalThis, "currentFrame", { configurable: true, get: () => frame });
globalThis.sampleRate = SR;
await import("../docs/js/mikro-worklet.js");

const neu = () => { frame = 0; return new Klasse(); };
const schritt = (p, inputs) => { const r = p.process(inputs); frame += 128; return r; };
const ton = (w) => [[new Float32Array(128).fill(w)]];

test("Worklet: normaler Eingang liefert Blöcke zu 1024 Werten mit fortlaufender Abtastwert-Nummer", () => {
  frame = 4096; const p = new Klasse();
  for (let i = 0; i < 24; i++) assert.equal(schritt(p, ton(0.25)), true);
  const g = p.port.gesendet;
  assert.equal(g.length, 3);
  assert.deepEqual(g.map((m) => m.frame), [4096, 4096 + 1024, 4096 + 2048]);
  assert.ok(g.every((m) => m.data.length === 1024 && m.data[0] === 0.25 && m.leer === 0));
});

test("Worklet: Stereo wird zu einem Kanal gemischt", () => {
  const p = neu();
  for (let i = 0; i < 8; i++) schritt(p, [[new Float32Array(128).fill(0.5), new Float32Array(128).fill(-0.1)]]);
  assert.ok(Math.abs(p.port.gesendet[0].data[0] - 0.2) < 1e-6);
});

test("Worklet: Eingang ohne Kanäle schickt keinen Block, zählt aber leer – eine Nachricht { leer } je Sekunde, ohne Abtastwerte", () => {
  const p = neu();
  for (let i = 0; i < 100; i++) schritt(p, i % 2 ? [[]] : []);   // beide Formen: keine Kanäle, gar kein Eingang
  assert.equal(p.port.gesendet.length, 0, "unter einer Sekunde: nichts");
  for (let i = 100; i < 1126; i++) schritt(p, [[]]);            // insgesamt 1126 Schritte ≈ 3 s
  const g = p.port.gesendet;
  assert.equal(g.length, 3, "genau eine Nachricht je Sekunde");
  assert.deepEqual(g.map((m) => Object.keys(m)), [["leer"], ["leer"], ["leer"]], "nur { leer }, kein Block");
  assert.deepEqual(g.map((m) => m.leer), [376, 375, 375]);
  assert.equal(g.reduce((s, m) => s + m.leer, 0), 1126, "kein leerer Schritt geht verloren");
});

test("Worklet: leer wird mit dem nächsten Block mitgeschickt und danach zurückgesetzt; kehrt der Eingang zurück, beginnt die Sekunde neu", () => {
  const p = neu();
  for (let i = 0; i < 100; i++) schritt(p, [[]]);
  for (let i = 0; i < 8; i++) schritt(p, ton(0.1));
  for (let i = 0; i < 8; i++) schritt(p, ton(0.1));
  assert.equal(p.port.gesendet.length, 2);
  assert.equal(p.port.gesendet[0].leer, 100);
  assert.equal(p.port.gesendet[1].leer, 0);
  // 300 leere Schritte, Ton, wieder 300: zusammen über einer Sekunde, aber nie durchgehend – keine eigene Nachricht
  const q = neu();
  for (let k = 0; k < 2; k++) { for (let i = 0; i < 300; i++) schritt(q, [[]]); schritt(q, ton(0.1)); }
  assert.equal(q.port.gesendet.filter((m) => !m.data).length, 0);
});
