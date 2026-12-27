// Rhythmus und Pausen (siehe rhythmus.test.mjs): die Urteile über die Pausen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { bewerte, luecken, rauschdeckel, flussFuer, akkordeFuer } from "../docs/js/bewertung.js";
import { render, rauschen } from "./klang.mjs";
import { SR, SPW, NACH_PAUSE, VOR_PAUSE, stimme, aufnehmen, werten, lauf, sagt, stufen, pausen } from "./rhythmus-helfer.mjs";

// ------------------------------------------------------------------ Pausen
for (const [kind, text] of [["voice", "Pause – hier still sein"], ["fretted", "Pause – hier still sein: Saiten abdämpfen"],
  ["keys", "Pause – hier still sein"], ["shaker", "Pause – hier still sein"]]) {
  test(`${kind}: in die Pause hineingespielt – die Pause ist rot, die Noten daneben bleiben, wie sie sind`, () => {
    const part = stimme(kind), ohne = lauf(part);
    // in der ersten Viertelpause (1,8–2,4 s) ein kurzer eigener Ton
    const r = lauf(part, { zusatz: [{ t: 2.1, d: 0.2, m: 62 }] });
    assert.deepEqual(pausen(r).slice(0, 1), ["bad"], sagt(r));
    assert.equal(r.pausen[0].hinweis, text);
    assert.equal(r.pausen[0].zeichen, "✕");
    assert.deepEqual(stufen(r), stufen(ohne), sagt(r));
    assert.ok(r.summary.rhythmus < 100);
    assert.equal(r.summary.toene, ohne.summary.toene);
  });
}

test("Gesang: den Ton vor der Pause weiter halten – die Pause ist rot", () => {
  const part = stimme("voice"), r = lauf(part, { fehler: { [VOR_PAUSE]: { laenger: 0.6 } } });
  assert.equal(r.pausen[0].stufe, "bad", sagt(r));
  assert.equal(r.noten[VOR_PAUSE].stufe, "ok", sagt(r));
  assert.equal(r.noten[NACH_PAUSE].stufe, "ok", sagt(r));
});

test("Saiten: kurz ausklingen und gemächlich abdämpfen ist still, die liegengelassene Saite nicht", () => {
  const part = stimme("fretted");
  for (const daempfen of [0.05, 0.15]) assert.equal(lauf(part, { fehler: { [VOR_PAUSE]: { daempfen } } }).pausen[0].stufe, "ok", `${daempfen}`);
  const r = lauf(part, { fehler: { [VOR_PAUSE]: { ring: 1.5 } } });
  assert.equal(r.pausen[0].stufe, "bad", sagt(r));
  assert.match(r.pausen[0].hinweis, /abdämpfen/);
});

for (const kind of ["voice", "fretted"]) {
  test(`${kind}: Atem und Rauschen in der Pause zählen nicht`, () => {
    // lautes Rauschen (ohne Tonhöhe) während der ersten Viertelpause
    const atem = rauschen(Math.round(0.35 * SR), { rauschen: 0.08 });
    const r = lauf(stimme(kind), { noise: (s) => { const i0 = Math.round((1 + 1.95) * SR); atem.forEach((v, i) => { s[i0 + i] += v; }); } });
    assert.equal(r.pausen[0].stufe, "ok", sagt(r));
  });
}

for (const kind of ["voice", "fretted", "shaker"]) {
  test(`${kind}: rundherum nichts gespielt – die stille Pause wird nicht mitgezählt`, () => {
    const part = stimme(kind), r = werten(part, aufnehmen(part, { fehler: Object.fromEntries(part.notes.map((n, i) => [i, { weg: true }])) }));
    assert.deepEqual(pausen(r), [null, null, null], sagt(r));
    assert.equal(r.summary.pct, 0);
    assert.equal(r.summary.rhythmus, 0);
  });
}

test("Metronom ohne Kopfhörer: sein Klick in der Pause zählt nicht; bleibt nichts übrig, wird die Pause nicht gewertet", () => {
  const part = stimme("fretted");
  const klick = { zusatz: [{ t: 0.875 * SPW, d: 0.05, m: 84 }, { t: 0.875 * SPW + 0.04, d: 0.05, m: 84 }] };
  const r = lauf(part, klick, { klicks: [0.875, 0.875 + 0.04 / SPW] });
  assert.equal(r.pausen[0].stufe, "ok", sagt(r));
  const voll = lauf(part, {}, { klicks: Array.from({ length: 30 }, (_, k) => 0.75 + k * 0.1 / SPW) });
  assert.equal(voll.pausen[0].stufe, null, sagt(voll));
  assert.equal(voll.pausen[0].grund, "metronom");
});

test("nur bis mitten in die Aufnahme gehört: eine Pause dahinter wird nicht als still gezählt", () => {
  const part = stimme("fretted"), frames = aufnehmen(part).filter((f) => f.t < 1 + 0.75 * SPW + 0.1);
  const r = werten(part, frames, { to: 1 });
  assert.equal(r.pausen[0].stufe, null, sagt(r));
});

// Nach langem Spiel ohne Stille hebt der Analysator sein Grundrauschen an: der Ausklang vor der Pause hat dann keine
// erkannte Tonhöhe mehr. Stille Nacht (frei), Gitarre, Tempo ×0,7: die eine Pause kommt nach über 20 s.
test("Saiten: lange durchgespielt, die Saite vor der Pause nicht abgedämpft – die Pause ist rot; abgedämpft ist sie still", () => {
  const song = JSON.parse(readFileSync(new URL("../docs/songs/stille-nacht.json", import.meta.url)));
  const part = song.parts.find((p) => p.id === "gitarre"), spw = 60 / (song.tempo * 0.7) / song.beatLength;
  const pause = luecken(part, song.length)[0];
  assert.ok(pause.von * spw > 20, `${pause.von * spw} s`);
  const spiele = (durch) => {
    const N = part.notes.filter((n) => !n.x);
    const ev = N.map((n, i) => {
      const naechste = N[i + 1] ? N[i + 1].t : n.t + n.d, vorPause = Math.abs(n.t + n.d - pause.von) < 1e-4;
      return { t: 1 + n.t * spw, d: (durch && vorPause ? naechste - n.t : n.d) * spw, m: n.m, klang: "saite", ausklingen: 1.2 };
    });
    const s = render(ev, { sr: SR, dauer: 1 + song.length * spw + 1.5 });
    const a = new Analysator({ sr: SR, range: rangeFor(part) });
    a.setNoise(0.0008); a.deckel = rauschdeckel(part, 0.0008); a.fluss = flussFuer(part); a.akkorde = akkordeFuer(part);
    for (let i = 0; i < s.length; i += 1024) a.feed(s.subarray(i, i + 1024), i / SR);
    return bewerte(part, a.frames, { spw, beatLength: song.beatLength, barLength: song.barLength, pickup: song.pickup || 0,
      laenge: song.length, zuSong: (t) => (t - 1) / spw }).pausen[0];
  };
  assert.equal(spiele(true).stufe, "bad");
  assert.equal(spiele(false).stufe, "ok");
});

test("Klavier: der Akkord davor klingt in die Pause – rot; Geräusch allein nicht", () => {
  const part = stimme("keys");
  const liegt = lauf(part, { fehler: { [VOR_PAUSE]: { ring: 1.5 } } });
  assert.equal(liegt.pausen[0].stufe, "bad", sagt(liegt));
  const atem = rauschen(Math.round(0.35 * SR), { rauschen: 0.08 });
  const r = lauf(part, { noise: (s) => { const i0 = Math.round((1 + 1.95) * SR); atem.forEach((v, i) => { s[i0 + i] += v; }); } });
  assert.notEqual(r.pausen[0].stufe, "bad", sagt(r));
});

test("Gesang: der Ton nach der Pause 0,12 bis 0,18 s zu früh – er passt, und die Pause ist nicht gleichzeitig rot", () => {
  const part = stimme("voice");
  for (const spaet of [-0.12, -0.15, -0.18]) {
    const r = lauf(part, { fehler: { [NACH_PAUSE]: { spaet } } });
    assert.equal(r.noten[NACH_PAUSE].stufe, "ok", `${spaet}: ${sagt(r)}`);
    assert.notEqual(r.pausen[0].stufe, "bad", `${spaet}: ${sagt(r)}`);
  }
});

// keine doppelte Strafe: was am Nachbarton schon gezählt ist, zählt nicht noch einmal an der Pause
test("Nachbarton zu spät oder zu früh – die Pause wird nicht dafür rot, wer zusätzlich hineinklingt, schon", () => {
  // langsamer (Viertelpause 1 s): bleibt nach dem verschobenen Ton noch ein Fenster
  const part = stimme("voice"), spw = 4, l = (fehler) => lauf(part, { fehler, spw });
  const spaet = l({ [VOR_PAUSE]: { spaet: 0.45 } });
  assert.equal(spaet.noten[VOR_PAUSE].zeit, "spaet", sagt(spaet));
  assert.equal(spaet.pausen[0].stufe, "ok", sagt(spaet));
  const hinein = l({ [VOR_PAUSE]: { spaet: 0.45, laenger: 0.6 } });
  assert.equal(hinein.pausen[0].stufe, "bad", sagt(hinein));
  const frueh = l({ [NACH_PAUSE]: { spaet: -0.5 } });
  assert.equal(frueh.noten[NACH_PAUSE].zeit, "frueh", sagt(frueh));
  assert.notEqual(frueh.pausen[0].stufe, "bad", sagt(frueh));
  // kurze Pause (0,6 s): bleibt zu wenig übrig, steht die Note als Ursache da
  const kurz = lauf(part, { fehler: { [VOR_PAUSE]: { spaet: 0.3 } } });
  assert.deepEqual([kurz.pausen[0].stufe, kurz.pausen[0].hinweis], [null, "Pause – nicht gewertet: der Ton davor kam zu spät"], sagt(kurz));
});
