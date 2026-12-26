// Rhythmus und Pausen im Ergebnis (Konzept trainer.md, 4.3, 6.3, E-7 bis E-9): je Note ein Urteil zur Zeit und eines zum Ton,
// Rot ab einem halben Schlag mit dem Abstand in Notenwerten, Pausen als eigene Urteile, Sterne aus (2 × Rhythmus + Töne) / 3.
// Künstliche Aufnahmen (tests/klang.mjs) mit erfundenen Tonfolgen.
// Hier die Urteile zur Note, der gleichmäßige Versatz und das Ende der Aufnahme; Pausen in rhythmus-pausen, „ohne
// Rhythmus“ in rhythmus-ohne, Gemeinsames in rhythmus-helfer.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sterne, luecken, notenwertText, bisZumEndeGehoert } from "../docs/js/bewertung.js";
import { SPW, STUECK, PAUSEN, LAENGE, GANZE, NACH_PAUSE, stimme, aufnehmen, werten, lauf, sagt, stufen, pausen, TONHOEHE } from "./rhythmus-helfer.mjs";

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
