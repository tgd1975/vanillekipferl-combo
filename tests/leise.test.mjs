// Leise Töne (Schritt „Leise Töne“): der Besitzer singt Bass am Handy-Mikrofon, seine Stimme liegt nur wenige dB über dem
// Rauschen. Künstlicher Gesang (Stille Nacht, Bass, Takte 1–4) über Rauschen von −60 dBFS; dazu die Gegenproben, dass
// reines Rauschen, Brummen und Pausen nicht als Ton oder Einsatz gelten und das Rauschen richtig nachgeführt wird.
// Aufruf: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { bewerte } from "../docs/js/bewertung.js";
import { gesang, hochpass, ueberRauschen, rauschen } from "./klang.mjs";
import { lesenText } from "./stuecke.mjs";

const SR = 48000, RAUSCHEN = 0.001;   // −60 dBFS (RMS)
const dB = (v) => 20 * Math.log10(v);
const song = JSON.parse(await lesenText("songs/stille-nacht.json"));   // unabhängig von VK_NUR: diese Tests brauchen Stille Nacht
const spw = 60 / song.tempo / song.beatLength;
const stimme = (id) => song.parts.find((p) => p.id === id);

// Signal durch den Analysator; liefert Messpunkte und den Verlauf der Rauschschätzung (alle 1024 Werte)
function lauf(y, part, { noise = RAUSCHEN, deckel } = {}) {
  const a = new Analysator({ sr: SR, range: rangeFor(part) });
  a.setNoise(noise); if (deckel) a.deckel = deckel;
  const frames = [], verlauf = [];
  for (let i = 0; i + 1024 <= y.length; i += 1024) {
    frames.push(...a.feed(y.subarray(i, i + 1024), i / SR));
    verlauf.push({ t: (i + 1024) / SR, noise: a.noise });
  }
  return { a, frames, verlauf };
}
const noiseBei = (verlauf, t) => verlauf.find((v) => v.t >= t).noise;
const bewerten = (part, frames, bis) => bewerte(part, frames, { from: 0, to: bis, spw, barLength: song.barLength, pickup: 0, zuSong: (s) => s / spw });
const urteile = (r) => { const u = {}; for (const n of r.noten) u[n.urteil] = (u[n.urteil] || 0) + 1; return u; };

const bass = stimme("bass");
const takte1bis4 = (opt) => gesang(bass, { sr: SR, spw, bis: 3, ...opt });

// ------------------------------------------------------------------ a) gebunden gesungen, 30 und 10 dB über dem Rauschen
for (const abstand of [30, 10]) {
  test(`Leiser Gesang: Bass gebunden, ${abstand} dB über dem Rauschen – alle 13 Noten gewertet, Rauschschätzung steigt nicht`, () => {
    const { a, frames, verlauf } = lauf(ueberRauschen(takte1bis4({ legato: true }), { abstandDb: abstand }), bass);
    const r = bewerten(bass, frames, 3);
    assert.equal(r.noten.length, 13);
    assert.equal(r.noten.filter((n) => n.urteil === "fehlt").length, 0, `fehlt: ${r.noten.filter((n) => n.urteil === "fehlt").map((n) => n.n.syl).join(" ")} – ${JSON.stringify(urteile(r))}`);
    const hoechst = Math.max(...verlauf.map((v) => dB(v.noise / RAUSCHEN)));
    assert.ok(dB(a.noise / RAUSCHEN) <= 3 && hoechst <= 3, `Rauschschätzung am Ende ${dB(a.noise / RAUSCHEN).toFixed(1)} dB, höchstens ${hoechst.toFixed(1)} dB über dem Anfang`);
  });
}

// ------------------------------------------------------------------ b) abgesetzt, Hochpass 200 Hz, 5 dB über dem Rauschen
test("Leiser Gesang: Bass abgesetzt über Hochpass 200 Hz, 5 dB über dem Rauschen – keine Note fehlt", () => {
  const { frames } = lauf(ueberRauschen(takte1bis4({ legato: false, hp: 200 }), { abstandDb: 5 }), bass);
  const r = bewerten(bass, frames, 3);
  assert.equal(r.noten.length, 13);
  assert.equal(r.noten.filter((n) => n.urteil === "fehlt").length, 0, `fehlt: ${r.noten.filter((n) => n.urteil === "fehlt").map((n) => n.n.syl).join(" ")} – ${JSON.stringify(urteile(r))}`);
});

// ------------------------------------------------------------------ c) Gegenproben (gelten heute und nachher)
const FAELLE = [
  ["weißes Rauschen", (i, r) => r],
  ["Rauschen schwankt um ±6 dB (2 s)", (i, r) => r * 10 ** (0.3 * Math.sin(2 * Math.PI * i / SR / 2))],
  ["Rauschen mit gleich lautem Brummen (100 Hz)", (i, r) => r + 0.0014 * Math.sin(2 * Math.PI * 100 * i / SR)],
];
for (const id of ["bass", "sopran", "gitarre", "e-bass"]) {
  for (const [fall, form] of FAELLE) {
    test(`Gegenprobe ${id}: ${fall} – keine Tonhöhe, kein Einsatz`, () => {
      const { frames } = lauf(rauschen(30 * SR, { form }), stimme(id));
      assert.equal(frames.filter((f) => f.m !== null).length, 0, "Tonhöhe aus Rauschen");
      assert.equal(frames.filter((f) => f.onset).length, 0, "Einsatz aus Rauschen");
    });
  }
}

test("Gegenprobe: ein Rauschsprung um 12 dB ist nach 15 s nachgeführt (innerhalb 3 dB)", () => {
  for (const id of ["bass", "sopran", "gitarre", "e-bass"]) {
    const { verlauf, frames } = lauf(rauschen(20 * SR, { form: (i, r) => r * (i > 5 * SR ? 4 : 1) }), stimme(id));
    const abw = Math.abs(dB(noiseBei(verlauf, 15) / (4 * RAUSCHEN)));
    assert.ok(abw <= 3, `${id}: Schätzung nach 15 s ${abw.toFixed(1)} dB neben dem wahren Rauschen`);
    assert.equal(frames.filter((f) => f.m !== null || f.onset).length, 0, `${id}: Ton oder Einsatz aus dem Rauschen`);
  }
});

test("Gegenprobe: ein Brummen (100 Hz, 12 dB über dem Rauschen), das einsetzt und bleibt, liefert nach 30 s keine Tonhöhe mehr", () => {
  for (const id of ["bass", "gitarre", "e-bass"]) {
    const { frames } = lauf(rauschen(33 * SR, { form: (i, r) => r + (i > 5 * SR ? 0.0056 * Math.sin(2 * Math.PI * 100 * i / SR) : 0) }), stimme(id));
    const spaet = frames.filter((f) => f.t > 30);
    assert.ok(spaet.length > 100);
    assert.equal(spaet.filter((f) => f.m !== null).length, 0, `${id}: Brummen noch als Ton gehört`);
  }
});

test("Gegenprobe: ein Brummen (100 Hz, 6 dB über dem Rauschen), das nach 2 s einsetzt und 60 s bleibt, wird spätestens nach 30 s nicht mehr als Ton gehört", () => {
  const brumm = RAUSCHEN * 10 ** (6 / 20), gesamt = Math.sqrt(RAUSCHEN ** 2 + brumm ** 2);   // RMS des Brummens, des Gemischs
  for (const id of ["bass", "e-bass", "gitarre"]) {
    const { a, frames } = lauf(rauschen(60 * SR, { form: (i, r) => r + (i > 2 * SR ? brumm * Math.SQRT2 * Math.sin(2 * Math.PI * 100 * i / SR) : 0) }), stimme(id));
    const mitTon = frames.filter((f) => f.m !== null);
    assert.ok(mitTon.length > 0 && mitTon.at(-1).t < 32, `${id}: letzte Tonhöhe bei ${mitTon.length ? mitTon.at(-1).t.toFixed(1) : "–"} s (höchstens 30 s nach dem Einsetzen)`);
    const letzte = frames.filter((f) => f.t > 50);
    assert.equal(letzte.filter((f) => f.m !== null).length, 0, `${id}: in den letzten 10 s noch Tonhöhe`);
    assert.ok(Math.abs(dB(a.noise / gesamt)) <= 3, `${id}: Rauschschätzung am Ende ${dB(a.noise / gesamt).toFixed(1)} dB neben dem Pegel aus Rauschen und Brummen`);
  }
});

test("Gegenprobe: ein Brummen 3 dB über dem Rauschen von Anfang an (schon im gemessenen Rauschen) ergibt keine Tonhöhe, keinen Einsatz", () => {
  const brumm = RAUSCHEN * 10 ** (3 / 20), gesamt = Math.sqrt(RAUSCHEN ** 2 + brumm ** 2);
  for (const id of ["bass", "e-bass", "gitarre"]) {
    const { frames } = lauf(rauschen(30 * SR, { form: (i, r) => r + brumm * Math.SQRT2 * Math.sin(2 * Math.PI * 100 * i / SR) }), stimme(id), { noise: gesamt });
    assert.equal(frames.filter((f) => f.m !== null).length, 0, `${id}: Tonhöhe aus dem Brummen`);
    assert.equal(frames.filter((f) => f.onset).length, 0, `${id}: Einsatz aus dem Brummen`);
  }
});

test("Gegenprobe: 3 s digitale Stille mitten im Gesang lassen die Rauschschätzung nicht einbrechen", () => {
  const y = ueberRauschen(takte1bis4({ legato: false }), { abstandDb: 10 });
  const von = 4 * SR, bis = 7 * SR;
  for (let i = von; i < bis; i++) y[i] = 0;
  const { verlauf } = lauf(y, bass);
  const vorher = noiseBei(verlauf, 4), danach = Math.min(...verlauf.filter((v) => v.t > 7).map((v) => v.noise));
  assert.ok(dB(danach / vorher) >= -3, `Schätzung nach der Stille ${dB(danach / vorher).toFixed(1)} dB gegenüber vorher`);
});

// ------------------------------------------------------------------ Schwellen
test("Schwellen: Tonhöhensuche ab 1,6 × Rauschen (mindestens 0,0005), Einsätze weiter ab 2,5 × (mindestens 0,0008); hoerGate je nach Stimme", () => {
  const a = new Analysator({ sr: SR, range: rangeFor(bass) });
  a.setNoise(0.001);
  assert.ok(Math.abs(a.tonGate - 0.0016) < 1e-9 && Math.abs(a.gate - 0.0025) < 1e-9);
  a.setNoise(0.0001);
  assert.equal(a.tonGate, 0.0005);
  assert.equal(a.gate, 0.0008);
  assert.equal(a.hoerGate, a.tonGate, "mit Stimme (Tonhöhensuche): die Schwelle der Tonhöhensuche");
  assert.equal(new Analysator({ sr: SR }).hoerGate, new Analysator({ sr: SR }).gate, "ohne Tonhöhensuche (Schüttelei): die Einsatz-Schwelle");
});

// ------------------------------------------------------------------ Ampel und Pegelbalken
test("Ampel: leiser Gesang (6 dB über dem Rauschen) liegt über hoerGate – die Ampel sagt „hört“, während die Töne gewertet werden", async () => {
  const { ampelZustand } = await import("../docs/js/mikro.js");
  const y = ueberRauschen(takte1bis4({ legato: false }), { abstandDb: 6 });
  const { a, frames } = lauf(y, bass);
  const rmsBlock = (i) => { let e = 0; for (let k = 0; k < 1024; k++) e += y[i + k] ** 2; return Math.sqrt(e / 1024); };
  const pegel = []; for (let i = 0; i + 1024 <= 8 * SR; i += 1024) pegel.push(rmsBlock(i));
  const ueber = (g) => pegel.filter((p) => p > g).length / pegel.length;
  const anteilTon = frames.filter((f) => f.m !== null).length / frames.length;
  assert.ok(anteilTon > 0.5, `Tonhöhe in ${Math.round(anteilTon * 100)} % der Messpunkte`);
  assert.ok(ueber(0.0025) < 0.2, `über der alten Schwelle (2,5 ×): ${Math.round(ueber(0.0025) * 100)} % der Blöcke`);
  assert.ok(ueber(a.hoerGate) > 0.7, `über hoerGate: ${Math.round(ueber(a.hoerGate) * 100)} % der Blöcke`);
  const s = (level) => ampelZustand({ offen: true, since: 0, letzteNichtStille: 1000, level, lautZuletzt: 0 }, 2000, a.hoerGate);
  assert.equal(s(0.0022), "hoert");
  assert.equal(s(0.0012), "leise", "reines Rauschen: nicht gehört");
});
