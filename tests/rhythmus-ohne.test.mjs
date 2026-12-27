// Rhythmus (siehe rhythmus.test.mjs): wer keinen hält, schneidet schlecht ab.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { bewerte, sterne, rauschdeckel, flussFuer, akkordeFuer, zielNoten } from "../docs/js/bewertung.js";
import { render, klangFuer, zufall } from "./klang.mjs";
import { SR, stimme, lauf, sagt, stufen } from "./rhythmus-helfer.mjs";

// ------------------------------------------------------------------ ohne Rhythmus
/* Wer keinen Rhythmus hält, darf nicht gut abschneiden: ein durchgesummter Ton, beliebige Einsätze mit beliebigen oder mit
 * den richtigen Tönen. „Stille Nacht“ (frei), ganzes Stück, volles Tempo. */
const SN = JSON.parse(readFileSync(new URL("../docs/songs/stille-nacht.json", import.meta.url)));
const SN_SPW = 60 / SN.tempo / SN.beatLength, SN_ENDE = SN.length * SN_SPW;
function ohneRhythmus(part, fall, seed = 1) {
  const rnd = zufall(seed * 101 + 5), ziel = zielNoten(part), klang = klangFuer(part), ev = [];
  const toene = [...new Set(ziel.map((n) => n.m))], anzahl = (m) => ziel.filter((n) => n.m === m).length;
  if (fall === "dauer") ev.push({ t: 1, d: SN_ENDE, m: toene.sort((a, b) => anzahl(b) - anzahl(a))[0], klang });
  else for (let t = 0.1 + rnd() * 0.6, i = 0; t < SN_ENDE - 0.3;) {
    const d = 0.2 + rnd() * 1.2, m = fall === "beliebig" ? toene[Math.floor(rnd() * toene.length)] : ziel[i++ % ziel.length].m;
    ev.push({ t: 1 + t, d: Math.min(d, SN_ENDE - t) * 0.95, m: part.kind === "shaker" ? 60 : m, klang });
    t += d;
  }
  const s = render(ev, { sr: SR, dauer: 1 + SN_ENDE + 2 });
  const a = new Analysator({ sr: SR, range: rangeFor(part) });
  a.setNoise(0.0008); a.deckel = rauschdeckel(part, 0.0008); a.fluss = flussFuer(part); a.akkorde = akkordeFuer(part);
  for (let i = 0; i < s.length; i += 1024) a.feed(s.subarray(i, i + 1024), i / SR);
  return bewerte(part, a.frames, { spw: SN_SPW, beatLength: SN.beatLength, barLength: SN.barLength, pickup: SN.pickup || 0,
    laenge: SN.length, zuSong: (t) => (t - 1) / SN_SPW });
}
const snTeil = (id) => SN.parts.find((p) => p.id === id);
const ohneEinsatz = (r) => r.noten.filter((x) => x.hinweis.includes("kein neuer Einsatz zu hören"));

for (const id of ["sopran", "alt2", "bass", "mundharmonika"]) {
  test(`${id}: ein durchgesummter Ton gibt keinen Stern – „kein neuer Einsatz zu hören“, 0 Rhythmuspunkte`, () => {
    const r = ohneRhythmus(snTeil(id), "dauer");
    assert.equal(sterne(r.summary.pct), 0, `${r.summary.pct} % ${r.summary.werte}`);
    assert.ok(r.summary.rhythmus <= 25, r.summary.werte);
    const still = ohneEinsatz(r);
    assert.ok(still.length > r.noten.length / 2, sagt(r));
    assert.ok(still.every((x) => x.punkte.zeit === 0 && x.stufe === "bad" && x.zeit === "ohne"));
  });

  test(`${id}: beliebiger Rhythmus schneidet schlecht ab, mit beliebigen wie mit den richtigen Tönen`, () => {
    const beliebig = ohneRhythmus(snTeil(id), "beliebig"), richtig = ohneRhythmus(snTeil(id), "richtig");
    assert.equal(sterne(beliebig.summary.pct), 0, `${beliebig.summary.pct} % ${beliebig.summary.werte}`);
    assert.ok(beliebig.summary.rhythmus <= 65, beliebig.summary.werte);
    // Alt 2 und Bass singen lange dieselben Töne: dort reicht es mit den richtigen Tönen noch für einen Stern
    assert.ok(sterne(richtig.summary.pct) <= 1, `${richtig.summary.pct} % ${richtig.summary.werte}`);
    assert.ok(richtig.summary.rhythmus <= 75, richtig.summary.werte);
  });
}

for (const id of ["gitarre", "klavier", "schuettelei"]) {
  test(`${id}: beliebiger Rhythmus schneidet schlecht ab`, () => {
    const r = ohneRhythmus(snTeil(id), "richtig");
    // die Schüttelei hat keine Töne: dort kommt es vereinzelt bis knapp über 60 %
    assert.ok(r.summary.pct <= (id === "schuettelei" ? 67 : 50), `${r.summary.pct} % ${r.summary.werte}`);
  });
}

test("Gesang: derselbe Ton zweimal ohne Pause darf gebunden gesungen werden – nur wenn der erste richtig war", () => {
  const part = stimme("voice", [[0, .25, 60], [.25, .25, 60], [.5, .25, 64], [.75, .25, 64]]);
  // Note 2 und 4 ohne neuen Einsatz: der Ton davor läuft weiter
  const gebunden = lauf(part, { fehler: { 0: { laenger: 0.6 }, 1: { weg: true }, 2: { laenger: 0.6 }, 3: { weg: true } } });
  assert.deepEqual(stufen(gebunden), ["ok", "ok", "ok", "ok"], sagt(gebunden));
  const falsch = lauf(part, { fehler: { 0: { laenger: 0.6, halbtoene: 3 }, 1: { weg: true } } });
  assert.equal(falsch.noten[1].punkte.zeit, 0, sagt(falsch));
});

test("Gesang: zwei Töne einen Halbton auseinander, ohne Absetzen und im Takt – beide passen", () => {
  const part = stimme("voice", [[0, .25, 60], [.25, .25, 61], [.5, .25, 60]]);
  const r = lauf(part, { fehler: { 0: { laenger: 0.03 }, 1: { laenger: 0.03 } } });
  assert.deepEqual(stufen(r), ["ok", "ok", "ok"], sagt(r));
});
