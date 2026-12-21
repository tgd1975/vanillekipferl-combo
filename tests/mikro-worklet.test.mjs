// Der Audio-Worklet (docs/js/mikro-worklet.js) mit gefälschtem AudioWorkletProcessor: Blöcke zu 1024 Werten mit fortlaufender
// Abtastwert-Nummer; Eingang ohne Kanäle wird als Stille (Nullen) weitergereicht und in `leer` gezählt (mit dem Block
// mitgeschickt und zurückgesetzt); nach { ende: true } gibt process() false zurück.
// Aufruf: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";

const SR = 48000;
let frame = 0;
let Klasse = null;
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { gesendet: [], onmessage: null, postMessage(m) { this.gesendet.push(m); } }; } };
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

test("Worklet: Eingang ohne Kanäle wird als Stille weitergereicht – Blöcke aus Nullen mit fortlaufender Nummer, leer wird gezählt", () => {
  frame = 128000; const p = new Klasse();
  for (let i = 0; i < 100; i++) schritt(p, i % 2 ? [[]] : []);   // beide Formen: keine Kanäle, gar kein Eingang
  const g = p.port.gesendet;
  assert.equal(g.length, 12, "100 Schritte zu 128 Werten = 12 Blöcke zu 1024 und ein Rest");
  assert.deepEqual(g.map((m) => m.frame), Array.from({ length: 12 }, (_, i) => 128000 + i * 1024), "fortlaufende Abtastwert-Nummern");
  assert.ok(g.every((m) => m.data.length === 1024 && m.data.every((v) => v === 0)), "nur Nullen");
  assert.deepEqual(g.map((m) => m.leer), [8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8], "jeder Schritt ohne Kanäle gezählt, mit dem Block geschickt");
  assert.ok(g.every((m) => Object.keys(m).sort().join() === "data,frame,leer"), "keine eigene { leer }-Nachricht ohne Abtastwerte mehr");
});

test("Worklet: Stille und Ton wechseln ohne Sprung in der Nummer; leer wird mit dem Block zurückgesetzt", () => {
  const p = neu();
  for (let i = 0; i < 4; i++) schritt(p, [[]]);        // 4 Schritte Stille ...
  for (let i = 0; i < 4; i++) schritt(p, ton(0.1));    // ... 4 Schritte Ton: ein Block, halb Nullen, halb 0,1
  for (let i = 0; i < 8; i++) schritt(p, ton(0.1));
  const g = p.port.gesendet;
  assert.equal(g.length, 2);
  assert.deepEqual(g.map((m) => m.frame), [0, 1024]);
  assert.equal(g[0].leer, 4);
  assert.equal(g[1].leer, 0);
  assert.equal(g[0].data[0], 0); assert.ok(Math.abs(g[0].data[4 * 128] - 0.1) < 1e-6);
});

test("Worklet: nach der Nachricht { ende } gibt process() false zurück und schickt nichts mehr", () => {
  const p = neu();
  assert.equal(schritt(p, ton(0.1)), true);
  p.port.onmessage({ data: { ende: true } });
  for (let i = 0; i < 50; i++) assert.equal(schritt(p, [[]]), false);
  assert.equal(p.port.gesendet.length, 0);
  const q = neu(); q.port.onmessage({ data: { irgendwas: 1 } }); q.port.onmessage({ data: null });
  assert.equal(schritt(q, ton(0.1)), true, "andere Nachrichten stören nicht");
});
