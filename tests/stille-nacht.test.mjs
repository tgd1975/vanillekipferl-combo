// Was nur für „Stille Nacht“ gilt: Namen der Teile, Zweiklänge im E-Bass, die Karte mit „Ruuuh“, besondere Fälle der
// Bewertung mit künstlichen Aufnahmen. Alles Allgemeine prüfen stuecke.test.mjs und trainer.test.mjs über alle Stücke.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Analysator, rangeFor, median } from "../docs/js/erkennung.js";
import { bewerte, zielNoten } from "../docs/js/bewertung.js";
import { render, klangFuer, zufall } from "./klang.mjs";
import { karteLesen } from "./stuecke.mjs";

const song = JSON.parse(readFileSync(new URL("../docs/songs/stille-nacht.json", import.meta.url)));
const part = (id) => song.parts.find((p) => p.id === id);
const SR = 48000;
const spw = 60 / song.tempo / song.beatLength;

function analysiere(samples, p, sr = SR) {
  const a = new Analysator({ sr, range: rangeFor(p) });
  a.setNoise(0.0008);
  for (let i = 0; i < samples.length; i += 1024) a.feed(samples.subarray(i, i + 1024), i / sr);
  return a.frames;
}

function durchlauf(p, { fehler = {}, jitter = 0.03, seed = 3, extra = [] } = {}) {
  const rnd = zufall(seed);
  const ev = [];
  zielNoten(p).forEach((n, i) => {
    const f = fehler[i] || {};
    if (f.weg) return;
    const t0 = n.t * spw + 0.5 + (rnd() * 2 - 1) * jitter;
    for (const o of p.notes.filter((o) => Math.abs(o.t - n.t) < 1e-6)) {
      ev.push({ t: t0, d: Math.max(0.08, n.d * spw * 0.95), m: o.m + (f.halbtoene || 0), klang: klangFuer(p), verstimmt: f.cent || 0 });
    }
  });
  const s = render(ev.concat(extra), { sr: SR, dauer: song.length * spw + 1.5 });
  return bewerte(p, analysiere(s, p), { spw, barLength: song.barLength, zuSong: (t) => (t - 0.5) / spw });
}

test("Teile heißen nach der Zeile, die darin beginnt", () => {
  assert.deepEqual(song.phrases.map((p) => [p.from, p.to]), [[1, 3], [3, 5], [5, 7], [7, 9], [9, 11], [11, 12]]);
  assert.equal(song.phrases[0].name, "Stille Nacht, heilige Nacht");
  assert.equal(song.phrases[1].name, "Alles schläft, einsam wacht");
  assert.equal(song.phrases.at(-1).to * song.barLength, song.length);
});

test("E-Bass: Takt 11 hat Zweiklänge – der tiefere Ton wird gewertet, der obere zählt ebenfalls als richtig", () => {
  const bass = part("e-bass");
  const zwei = bass.notes.filter((n) => n.alt);
  assert.ok(zwei.length >= 2, "Zweiklänge in Takt 11");
  assert.ok(zwei.every((n) => n.t >= 10 * song.barLength - 1e-6 && n.t < 11 * song.barLength - 1e-6));
  assert.ok(zwei.every((n) => bass.notes.some((o) => o.x === 1 && Math.abs(o.t - n.t) < 1e-6 && n.alt.includes(o.m))));
  assert.equal(zielNoten(bass).length, bass.notes.filter((n) => !n.x).length);
});

test("Karte: 6 Zeilen, 23 Eier auf den Silben der Schüttler, „Ruuuh“ statt „Ruh,“, am Schluss die Hand", () => {
  const karte = karteLesen(readFileSync(new URL("../docs/viewer/stille-nacht-schuettelei.html", import.meta.url), "utf8"));
  assert.equal(karte.length, 6);
  assert.deepEqual(karte.map((z) => z.zellen.filter((c) => c.ei).length), [4, 4, 4, 4, 4, 3]);
  assert.equal(karte.flatMap((z) => z.zellen).filter((c) => c.ei).length, 23);
  const text = (i) => karte[i].zellen.map((c) => (c.ei ? `[${c.text}]` : c.text)).join(" ");
  assert.equal(text(0), "[Stil] le [Nacht,] [hei] li ge [Nacht!]");
  assert.equal(text(2), "[nur] das [trau] te hoch [hei] li ge [Paar.]");
  assert.equal(text(4), "[schlaf] in [himm] li scher [Ruuuh] […]");
  assert.equal(text(5), "[schlaf] in [himm] li scher [Ruh!]");
  assert.deepEqual(karte.map((z) => z.hand), [false, false, false, false, false, true]);
  assert.ok(!karte.flatMap((z) => z.zellen).some((c) => c.text === "Ruh,"));
});

test("Gesang: knapp daneben (70 Cent) wird orange, Oktave tiefer zählt", () => {
  const r = durchlauf(part("sopran"), { fehler: { 5: { cent: 75 }, 9: { halbtoene: -12 } } });
  assert.equal(r.noten[5].urteil, "knapp");
  assert.equal(r.noten[5].stufe, "near");
  assert.equal(r.noten[9].stufe, "ok");
});

test("Gitarre: Oktave daneben zählt als falsch", () => {
  const r = durchlauf(part("gitarre"), { fehler: { 7: { halbtoene: 12 } } });
  assert.equal(r.noten[7].urteil, "falsch");
});

test("E-Bass: andere Abtastrate (44,1 kHz) und Grundtöne der Bassgitarre", () => {
  const p = part("e-bass");
  for (const m of [31, 36, 43, 52]) {
    const s = render([{ t: 0.05, d: 0.6, m, klang: "bass" }], { sr: 44100, dauer: 0.8 });
    const fr = analysiere(s, p, 44100).filter((f) => f.t > 0.2 && f.t < 0.5 && f.m !== null);
    assert.ok(Math.abs(median(fr.map((f) => f.m)) - m) < 0.2, `m=${m}`);
  }
});

test("Mit leiser Begleitung im Hintergrund (Lautsprecher) bleibt Gesang bewertbar", () => {
  const extra = part("klavier").notes.map((n) => ({ t: n.t * spw + 0.5, d: n.d * spw, m: n.m, klang: "klavier", amp: 0.025 }));
  const r = durchlauf(part("sopran"), { extra });
  assert.ok(r.summary.pct >= 90, `${r.summary.text}`);
});
