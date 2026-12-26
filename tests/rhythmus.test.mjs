// Rhythmus und Pausen im Ergebnis (Konzept trainer.md, 4.3, 6.3, E-7 bis E-9): je Note ein Urteil zur Zeit und eines zum Ton,
// Rot ab einem halben Schlag mit dem Abstand in Notenwerten, Pausen als eigene Urteile, Sterne aus (2 × Rhythmus + Töne) / 3.
// Künstliche Aufnahmen (tests/klang.mjs) mit erfundenen Tonfolgen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { bewerte, sterne, luecken, notenwertText, rauschdeckel, flussFuer } from "../docs/js/bewertung.js";
import { render, klangFuer, rauschen } from "./klang.mjs";

const SR = 48000, SPW = 2.4, BEAT = 0.25;       // ♩ = 100: Viertel 0,6 s, halbe Note 1,2 s
const saiten = [[1, "e", 64], [2, "h", 59], [3, "G", 55], [4, "D", 50], [5, "A", 45], [6, "E", 40]].map(([n, name, m]) => ({ n, name, m }));

// [t, d, m] in ganzen Noten: drei Viertel, Viertelpause, Halbe, zwei Viertel, ganze Note, zwei Viertel, Achtelpause, Halbe,
// Viertelpause, zwei Viertel
const STUECK = [[0, .25, 60], [.25, .25, 62], [.5, .25, 64], [1, .5, 65], [1.5, .25, 67], [1.75, .25, 64], [2, 1, 62],
  [3, .25, 60], [3.25, .25, 64], [3.625, .5, 67], [4.375, .25, 64], [4.625, .25, 60]];
const PAUSEN = [[.75, 1], [3.5, 3.625], [4.125, 4.375]];
const LAENGE = 4.875;
const GANZE = 6, NACH_PAUSE = 3, VOR_PAUSE = 2;

function stimme(kind, noten = STUECK) {
  const notes = noten.map(([t, d, m]) => ({ t, d, m: kind === "shaker" ? 60 : m, s: 2, f: 1, hole: 4 }));
  return { id: "x", name: "X", kind, role: "melodie", notes, strings: kind === "fretted" ? saiten : undefined };
}

/* Spielen: versatz (s) für alle; je Note (fehler[i]): weg, spaet (s, negativ = früher), cent, halbtoene, laenger (s, Ton hält
 * länger), ring, daempfen. Was früher kommt, kürzt den Ton davor. zusatz: weitere Ereignisse, noise: Geräusch dazumischen. */
function aufnehmen(part, { versatz = 0, fehler = {}, zusatz = [], noise = null, spw = SPW } = {}) {
  const ev = [];
  part.notes.forEach((n, i) => {
    const f = fehler[i] || {};
    if (f.weg) return;
    const t = 1 + n.t * spw + versatz + (f.spaet || 0);
    ev.push({ t, d: n.d * spw * 0.97 + (f.laenger || 0), m: n.m + (f.halbtoene || 0), klang: klangFuer(part), verstimmt: f.cent || 0,
      ring: f.ring, daempfen: f.daempfen });
  });
  ev.sort((a, b) => a.t - b.t);
  for (let i = 0; i < ev.length - 1; i++) if (ev[i].t + ev[i].d > ev[i + 1].t && !ev[i].ring) ev[i].d = ev[i + 1].t - ev[i].t - 0.02;
  const s = render([...ev, ...zusatz.map((z) => ({ klang: klangFuer(part), m: 62, ...z, t: 1 + z.t }))], { sr: SR, dauer: 1 + LAENGE * spw + 1.5 });
  if (noise) noise(s);
  const a = new Analysator({ sr: SR, range: rangeFor(part) });
  a.setNoise(0.0008); a.deckel = rauschdeckel(part, 0.0008); a.fluss = flussFuer(part);
  for (let i = 0; i < s.length; i += 1024) a.feed(s.subarray(i, i + 1024), i / SR);
  return a.frames;
}
const werten = (part, frames, opt = {}) => bewerte(part, frames, { spw: opt.spw || SPW, beatLength: BEAT, barLength: 1, laenge: LAENGE,
  zuSong: (t) => (t - 1) / (opt.spw || SPW), ...opt });
const lauf = (part, opt = {}, wert = {}) => werten(part, aufnehmen(part, opt), { ...wert, ...(opt.spw ? { spw: opt.spw } : {}) });
const sagt = (r) => r.noten.map((x, i) => `${i + 1}:${x.urteil}/${x.stufe}`).join(" ") + " | Pausen " + r.pausen.map((p) => p.stufe || p.grund).join(",");
const stufen = (r) => r.noten.map((x) => x.stufe);
const pausen = (r) => r.pausen.map((p) => p.stufe);
const TONHOEHE = (kind) => kind === "voice" || kind === "fretted";

test("Lücken in den Noten: auch nach der letzten Note bis zum Ende des Stücks, keine bei Noten, die aneinander anschließen", () => {
  assert.deepEqual(luecken(stimme("voice"), LAENGE).map((l) => [l.von, l.bis]), PAUSEN);
  assert.deepEqual(luecken(stimme("voice"), 5).at(-1), { von: 4.875, bis: 5 });
  assert.deepEqual(luecken(stimme("voice", [[.25, .25, 60]])), [{ von: 0, bis: .25 }]);
});

test("Abstand in Notenwerten", () => {
  assert.equal(notenwertText(0.13), "eine Achtel");
  assert.equal(notenwertText(0.19), "eine punktierte Achtel");
  assert.equal(notenwertText(0.26), "eine Viertel");
  assert.equal(notenwertText(0.49), "eine halbe Note");
  assert.equal(notenwertText(1.05), "eine ganze Note");
  assert.equal(notenwertText(1.6), "mehr als eine ganze Note");
});

for (const kind of ["voice", "fretted", "keys", "shaker"]) {
  const part = stimme(kind);
  const gut = () => lauf(part);

  test(`${kind}: alles im Takt – alles grün, alle Pausen still, 100 %`, () => {
    const r = gut();
    assert.deepEqual(stufen(r), part.notes.map(() => "ok"), sagt(r));
    assert.equal(r.summary.rhythmus, 100);
    assert.equal(r.summary.toene, TONHOEHE(kind) ? 100 : null);
    assert.equal(r.summary.pct, 100);
    assert.equal(r.summary.werte, TONHOEHE(kind) ? "Rhythmus 100 % · Töne 100 %" : "Rhythmus 100 %");
    // die Achtelpause (0,3 s) ist für Gesang und Klavier zu kurz, bei Saiten und Schüttelei wird sie gewertet
    const kurz = kind === "voice" || kind === "keys";
    assert.deepEqual(pausen(r), ["ok", kurz ? null : "ok", "ok"], sagt(r));
    if (kurz) assert.equal(r.pausen[1].hinweis, "Pause – zu kurz, um sie zu prüfen");
  });

  test(`${kind}: eine halbe Note zu spät bzw. zu früh – rot, mit dem Abstand in Notenwerten, Ton zählt`, () => {
    for (const [i, spaet, wort] of [[GANZE, 1.2, "eine halbe Note zu spät"], [GANZE + 1, -1.2, "eine halbe Note zu früh"]]) {
      const r = lauf(part, { fehler: { [i]: { spaet } } }), x = r.noten[i];
      assert.equal(x.stufe, "bad", sagt(r));
      assert.equal(x.hinweis, wort);
      assert.equal(x.zeichen, "⏱");
      assert.equal(x.punkte.zeit, 0);
      assert.equal(x.ton, TONHOEHE(kind) ? "ok" : null);
      r.noten.forEach((y, k) => { if (k !== i) assert.equal(y.stufe, "ok", `${k + 1}: ${sagt(r)}`); });
      assert.equal(r.verschoben, 0);
    }
  });

  test(`${kind}: knapp daneben (unter einem halben Schlag) bleibt orange und zählt halb`, () => {
    const r = lauf(part, { fehler: { [NACH_PAUSE]: { spaet: 0.22 } } }), x = r.noten[NACH_PAUSE];
    // Gesang: 0,2 s gelten noch als „im Takt“
    const spaet = kind === "voice" ? 0.26 : 0.22;
    const y = kind === "voice" ? lauf(part, { fehler: { [NACH_PAUSE]: { spaet } } }).noten[NACH_PAUSE] : x;
    assert.equal(y.stufe, "near", sagt(r));
    assert.equal(y.punkte.zeit, 0.5);
    assert.match(y.hinweis, /zu spät$/);
    assert.doesNotMatch(y.hinweis, /eine /);
  });

  test(`${kind}: jeder zweite Einsatz eine halbe Note daneben schneidet viel schlechter ab als alles im Takt`, () => {
    const fehler = Object.fromEntries(part.notes.map((n, i) => [i, { spaet: i % 2 ? 1.2 : 0 }]));
    const r = lauf(part, { fehler });
    assert.ok(r.summary.rhythmus <= 65, `${r.summary.werte} ${sagt(r)}`);
    assert.ok(sterne(r.summary.pct) <= 1, `${r.summary.pct} %`);
  });
}

for (const [kind, cent] of [["voice", 70], ["fretted", 60]]) {
  test(`${kind}: leicht unsauber, aber im Takt, schneidet viel besser ab als sauber und daneben`, () => {
    const part = stimme(kind);
    const unsauber = lauf(part, { fehler: Object.fromEntries(part.notes.map((n, i) => [i, { cent }])) });
    assert.ok(unsauber.noten.every((x) => x.zeit === "takt" && x.ton === "knapp" && x.stufe === "near" && x.urteil === "knapp"), sagt(unsauber));
    assert.equal(unsauber.summary.rhythmus, 100);
    assert.equal(unsauber.summary.toene, 50);
    assert.equal(unsauber.summary.pct, 83);
    const daneben = lauf(part, { versatz: 0, fehler: Object.fromEntries(part.notes.map((n, i) => [i, { spaet: i % 2 ? 1.2 : -0 }])) });
    assert.ok(unsauber.summary.pct >= daneben.summary.pct + 20, `${unsauber.summary.pct} gegen ${daneben.summary.pct}`);
  });

  test(`${kind}: falscher Ton im Takt hat den vollen Rhythmuspunkt`, () => {
    const part = stimme(kind), r = lauf(part, { fehler: { [GANZE]: { halbtoene: 2 } } }), x = r.noten[GANZE];
    assert.deepEqual([x.zeit, x.ton, x.stufe, x.urteil, x.zeichen], ["takt", "falsch", "bad", "falsch", "↑"], sagt(r));
    assert.equal(x.punkte.zeit, 1);
    assert.equal(r.summary.rhythmus, 100);
  });

  test(`${kind}: falscher Ton UND zu spät – Zeichen und Hinweis nennen zuerst das Timing`, () => {
    // schneller (Viertel 0,4 s): dort ist schon 0,25 s über einem halben Schlag und noch im Fenster der Note
    const part = stimme(kind), r = lauf(part, { fehler: { [GANZE]: { spaet: 0.25, halbtoene: -1 } }, spw: 1.6 }), x = r.noten[GANZE];
    assert.equal(x.stufe, "bad", sagt(r));
    assert.equal(x.zeichen, "⏱↓");
    assert.match(x.hinweis, /^eine (Achtel|punktierte Achtel) zu spät, /, x.hinweis);
  });
}

test("zu spät und etwas zu tief: beides im Hinweis, die Farbe ist das schlechtere", () => {
  const part = stimme("fretted"), r = lauf(part, { fehler: { [GANZE]: { spaet: 0.22, cent: -60 } } }), x = r.noten[GANZE];
  assert.deepEqual([x.zeit, x.ton, x.stufe, x.zeichen], ["spaet", "knapp", "near", "⏱↓"], sagt(r));
  assert.equal(x.hinweis, "zu spät, etwas zu tief – Saite nachstimmen?");
});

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

// ------------------------------------------------------------------ gleichmäßig versetzt
for (const kind of ["voice", "fretted", "keys", "shaker"]) {
  for (const versatz of [0.45, 0.9]) {
    test(`${kind}: alles ${versatz} s zu spät (Verzögerung) – orange, nie rot; die Pausen an der verschobenen Stelle`, () => {
      const part = stimme(kind), r = lauf(part, { versatz });
      assert.deepEqual(stufen(r), part.notes.map(() => "near"), sagt(r));
      assert.ok(r.noten.every((x) => x.zeit === "spaet" && x.punkte.zeit === 0.5 && x.zeichen === "⏱"), sagt(r));
      assert.equal(r.versatz.gleichmaessig, true);
      assert.deepEqual(pausen(r).filter((x) => x), pausen(r).filter((x) => x).map(() => "ok"), sagt(r));
      assert.ok(pausen(r)[0] === "ok", sagt(r));
    });
  }
}

test("kleiner gleichmäßiger Versatz (0,15 s): Töne orange, die Pausen wandern mit", () => {
  const part = stimme("fretted"), r = lauf(part, { versatz: 0.16 });
  assert.ok(r.noten.every((x) => x.stufe === "near"), sagt(r));
  assert.deepEqual(pausen(r), ["ok", "ok", "ok"], sagt(r));
});

// ------------------------------------------------------------------ während der Aufnahme
for (const [name, opt] of [["im Takt", {}], ["in die Pause gespielt", { zusatz: [{ t: 2.1, d: 0.2 }] }], ["alles 0,45 s zu spät", { versatz: 0.45 }],
  ["eine halbe Note zu spät", { fehler: { [GANZE]: { spaet: 1.2 } } }]]) {
  for (const kind of ["voice", "fretted"]) {
    test(`live, ${kind}, ${name}: beendete Noten und Pausen springen nicht um`, () => {
      const part = stimme(kind), frames = aufnehmen(part, opt), verlauf = new Map();
      const merke = (k, v) => { const w = verlauf.get(k) || []; if (w[w.length - 1] !== v) w.push(v); verlauf.set(k, w); };
      for (let jetzt = 0.5; jetzt <= LAENGE * SPW + 1; jetzt += 0.1) {
        const laufend = jetzt < LAENGE * SPW;
        const r = werten(part, frames.filter((f) => f.t <= 1 + jetzt), { to: Math.min(jetzt / SPW, LAENGE), laufend });
        r.noten.forEach((x, i) => { if ((x.n.t + x.n.d) * SPW + 1.1 <= jetzt) merke(`Note ${i + 1}`, x.stufe); });
        for (const p of r.pausen) if (p.bis * SPW + 1.1 <= jetzt) merke(`Pause ${p.von}`, String(p.stufe));
      }
      for (const [k, w] of verlauf) {
        // eine verschobene Aufnahme ist erst nach ein paar Tönen als solche zu erkennen: höchstens ein Wechsel
        assert.ok(w.length <= (opt.versatz ? 2 : 1), `${k}: ${w.join(" → ")}`);
      }
    });
  }
}
