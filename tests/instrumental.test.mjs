// Stück ohne Gesang (Konzept geschuetzte-stuecke.md, E-7 und E-8), soweit es ohne LilyPond prüfbar ist: der Trainer
// nennt in seinen Hinweisen keine Saite und keinen Bund, wenn die Stimme `noGrip` trägt (lied.toml: griff_nennen =
// false) – die Noten nennen dort Lage und Finger, nicht Saite und Bund. Der Bau des Probestücks ohne Gesang samt
// Fingersatz, Lage und Halb-Barré steht in tests/probestueck.py.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { bewerte, zielNoten } from "../docs/js/bewertung.js";
import { render, klangFuer } from "./klang.mjs";

const SR = 48000;
const SAITEN = [64, 59, 55, 50, 45, 40].map((m, i) => ({ n: i + 1, name: ["e", "H", "G", "D", "A", "E"][i], m }));
// vier Viertel in Klanghöhe, wie sie der Bau für eine Gitarre ohne Bundangaben rechnet (höchste Saite, auf der der Ton liegt)
const NOTEN = [66, 67, 69, 67].map((m, i) => ({ t: i * 0.25, d: 0.25, m, s: 1, f: m - 64 }));
const stimme = (extra = {}) => ({ id: "gitarre1", name: "Gitarre 1", kind: "fretted", role: "uebrige", strings: SAITEN, notes: NOTEN, ...extra });
const spw = 60 / 72 / 0.25;   // 72 Viertel pro Minute

function durchlauf(p, fehler) {
  const ev = [];
  zielNoten(p).forEach((n, i) => {
    const f = fehler[i] || {};
    if (f.weg) return;
    ev.push({ t: n.t * spw + 0.5, d: n.d * spw * 0.9, m: n.m + (f.halbtoene || 0), klang: klangFuer(p) });
  });
  const s = render(ev, { sr: SR, dauer: 1 * spw + 1.5 });
  const a = new Analysator({ sr: SR, range: rangeFor(p) });
  a.setNoise(0.0008);
  for (let i = 0; i < s.length; i += 1024) a.feed(s.subarray(i, i + 1024), i / SR);
  return bewerte(p, a.frames, { spw, barLength: 1, pickup: 0, zuSong: (t) => (t - 0.5) / spw });
}

test("ohne noGrip nennt der Hinweis Saite und Bund (wie bisher)", () => {
  const r = durchlauf(stimme(), { 1: { weg: true }, 2: { halbtoene: 2 } });
  assert.equal(r.noten[1].urteil, "fehlt");
  assert.equal(r.noten[1].hinweis, "Ton fehlt – e-Saite, Bund 3");
  assert.equal(r.noten[2].urteil, "falsch");
  assert.match(r.noten[2].hinweis, /Saite/);
});

test("mit noGrip nennt der Hinweis den Ton, keine Saite und keinen Bund", () => {
  const r = durchlauf(stimme({ noGrip: true }), { 1: { weg: true }, 2: { halbtoene: 2 } });
  assert.equal(r.noten[1].urteil, "fehlt");
  assert.equal(r.noten[1].hinweis, "Ton fehlt – g'");
  assert.equal(r.noten[2].urteil, "falsch");
  assert.match(r.noten[2].hinweis, /gehört – gemeint ist a'$/);
  for (const n of r.noten) assert.doesNotMatch(n.hinweis, /Saite|Bund/, n.hinweis);
});

test("mit noGrip bleibt der Tipp bei einem knappen Ton: „Saite nachstimmen?“ ist ein Rat zum Instrument, keine Saitenangabe", () => {
  const knapp = { 2: { halbtoene: 0.6 } };   // 60 Cent zu hoch: über der Toleranz (40), unter dem Doppelten
  for (const extra of [{}, { noGrip: true }]) {
    const r = durchlauf(stimme(extra), knapp);
    assert.equal(r.noten[2].urteil, "knapp", JSON.stringify(extra));
    assert.equal(r.noten[2].hinweis, "etwas zu hoch – Saite nachstimmen?", JSON.stringify(extra));
  }
});
