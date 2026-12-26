// Rhythmus und Pausen im Ergebnis (Konzept trainer.md, 4.3, 6.3, E-7 bis E-9): je Note ein Urteil zur Zeit und eines zum Ton,
// Rot ab einem halben Schlag mit dem Abstand in Notenwerten, Pausen als eigene Urteile, Sterne aus (2 × Rhythmus + Töne) / 3.
// Künstliche Aufnahmen (tests/klang.mjs) mit erfundenen Tonfolgen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { bewerte, sterne, luecken, notenwertText, rauschdeckel, flussFuer, bisZumEndeGehoert, zielNoten } from "../docs/js/bewertung.js";
import { render, klangFuer, rauschen, zufall } from "./klang.mjs";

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
    // die Achtelpause (0,3 s) ist fürs Singen zu kurz (ein Einsatz gilt bis 0,2 s davor als „im Takt“), sonst wird sie gewertet
    const kurz = kind === "voice";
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
    a.setNoise(0.0008); a.deckel = rauschdeckel(part, 0.0008); a.fluss = flussFuer(part);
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
    test(`live, ${kind}, ${name}: beendete Noten und Pausen springen nicht um, auch mit nachhinkenden Messpunkten`, () => {
      const part = stimme(kind), frames = aufnehmen(part, opt);
      // wie viewer.js: die Messpunkte hinken um die Verzögerung nach, bis sie das Ende erreichen, gilt die Aufnahme als laufend
      for (const verzoegerung of [0, 0.25]) {
        const verlauf = new Map();
        const merke = (k, v) => { const w = verlauf.get(k) || []; if (w[w.length - 1] !== v) w.push(v); verlauf.set(k, w); };
        let stand = null;
        for (let jetzt = 0.5; jetzt <= LAENGE * SPW + 1; jetzt += 0.1) {
          const bisher = frames.filter((f) => f.t <= 1 + jetzt - verzoegerung);
          const letzter = bisher.length ? (bisher.at(-1).tl - 1) / SPW : -Infinity;
          const laufend = jetzt < LAENGE * SPW || !bisZumEndeGehoert(stand, letzter, LAENGE, SPW);
          stand = werten(part, bisher, { to: Math.min(jetzt / SPW, LAENGE), laufend });
          const fertig = (bis) => bis * SPW + 1.1 + verzoegerung <= jetzt;
          stand.noten.forEach((x, i) => { if (fertig(x.n.t + x.n.d)) merke(`Note ${i + 1}`, x.stufe); });
          for (const p of stand.pausen) if (fertig(p.bis)) merke(`Pause ${p.von}`, String(p.stufe));
        }
        for (const [k, w] of verlauf) {
          // eine verschobene Aufnahme ist erst nach ein paar Tönen als solche zu erkennen: höchstens ein Wechsel
          assert.ok(w.length <= (opt.versatz ? 2 : 1), `${verzoegerung} s, ${k}: ${w.join(" → ")}`);
        }
      }
    });
  }
}

// ------------------------------------------------------------------ Ende der Aufnahme
// Die Messpunkte hinken um die Verzögerung nach: viewer.js hört weiter, bis sie das Ende erreichen.
test("Pause am Ende: mit nachhinkenden Messpunkten erst gewertet, wenn bis ans Ende gehört ist", () => {
  const part = stimme("fretted", STUECK.slice(0, -2)), frames = aufnehmen(part), to = 4.375;
  assert.equal(part.notes.at(-1).t + part.notes.at(-1).d, 4.125);
  for (const verzoegerung of [0, 0.15, 0.25]) {
    // so weit ist die Aufnahme, wenn die Wiedergabe am Ende ankommt: die letzten `verzoegerung` Sekunden fehlen noch
    const bisher = frames.filter((f) => f.t <= 1 + to * SPW - verzoegerung);
    const letzter = (bisher.at(-1).tl - 1) / SPW;
    const offen = werten(part, bisher, { to, laufend: true });
    if (verzoegerung) {
      assert.equal(bisZumEndeGehoert(offen, letzter, to, SPW), false, `${verzoegerung}`);
      assert.equal(offen.pausen.find((p) => p.bis === to), undefined, sagt(offen));
    }
    const fertig = werten(part, frames.filter((f) => f.t <= 1 + to * SPW + 0.05), { to });
    assert.equal(fertig.pausen.at(-1).stufe, "ok", sagt(fertig));
  }
  assert.equal(bisZumEndeGehoert({ versatz: { gleichmaessig: true, median: 0.1 } }, to, to, SPW), false);
  assert.equal(bisZumEndeGehoert({ versatz: { gleichmaessig: true, median: 0.1 } }, to + 0.1 / SPW, to, SPW), true);
});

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
  a.setNoise(0.0008); a.deckel = rauschdeckel(part, 0.0008); a.fluss = flussFuer(part);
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
