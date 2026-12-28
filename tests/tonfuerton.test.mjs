// „Ton für Ton“ (docs/js/tonfuerton.js): Üben ohne Tempo, mit künstlichen Aufnahmen durch die unveränderte Erkennung – so wie
// sie dafür angelegt wird (fluss und akkorde an). Töne aus dem Bereich der Lagenübungen (klingend c bis a'); alle erfunden.
import { test } from "node:test";
import assert from "node:assert/strict";
import { TONFUERTON, anschlaege, erkennerOptionen, neuesTonFuerTon } from "../docs/js/tonfuerton.js";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { render, rauschen as rauschSignal } from "./klang.mjs";

const SR = 48000;
const PART = { kind: "fretted", strings: [64, 59, 55, 50, 45, 40].map((m) => ({ m })), notes: [{ m: 48 }, { m: 69 }] };
const folgeAus = (toene) => toene.map((m, i) => ({ t: i / 4, d: 1 / 4, toene: [m].flat() }));

// die Erkennung so angelegt wie für die Seite
function erkennung(noise = 0.0008) {
  const { deckel, fluss, akkorde } = erkennerOptionen(noise);
  return Object.assign(new Analysator({ sr: SR, range: rangeFor(PART) }), { noise, deckel, fluss, akkorde });
}

// Aufnahme durch Erkennung und „Ton für Ton“: → Stand am Ende, wann weitergesprungen wurde (s Ton, die dafür nötig waren)
// und welche Fehler dazukamen
function spielen(samples, toene, { noise = 0.0008, tft = neuesTonFuerTon(folgeAus(toene)) } = {}) {
  const ana = erkennung(noise);
  const erreicht = [], fehler = [];
  let stand = tft.stand();
  for (let i = 0; i < samples.length; i += 1024) {
    for (const f of ana.feed(samples.subarray(i, i + 1024), i / SR)) {
      stand = tft.hoere(f);
      const jetzt = f.tl + 0.01;   // Ende des Messpunkts: so lange hat es gedauert
      if (stand.erreicht) erreicht.push(jetzt);
      if (stand.neuFalsch) fehler.push({ t: jetzt, i: stand.stelle, m: stand.falscherTon });
    }
  }
  return { stand, erreicht, fehler, tft };
}

// eine gezupfte Saite, kurz vor dem nächsten Ton abgedämpft
const saite = (t, m, mehr = {}) => ({ t, d: 0.57, m, klang: "saite", ...mehr });
// Töne im Abstand `abstand` ab 0,3 s
const reihe = (toene, mehr = {}, abstand = 0.6) => toene.map((m, i) => saite(0.3 + i * abstand, m, { d: abstand - 0.03, ...mehr }));
const aufnahme = (events, dauer, mehr = {}) => render(events, { sr: SR, dauer: dauer ?? events.at(-1).t + 1.2, ...mehr });
// wie lange nach dem jeweiligen Anschlag weitergesprungen wurde
const dauern = (erreicht, zeiten) => erreicht.map((t, i) => t - zeiten[i]);
function prompt(erreicht, zeiten, hoechstens) {
  assert.equal(erreicht.length, zeiten.length);
  for (const d of dauern(erreicht, zeiten)) assert.ok(d > 0 && d < hoechstens, `${(d * 1000).toFixed(0)} ms: ${dauern(erreicht, zeiten).map((x) => x.toFixed(2))}`);
}

const TONLEITER = [48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69];

test("eine Tonfolge richtig: jede Note springt rund 0,1 s nach dem Anschlag weiter, ohne Fehler, mit Zusammenfassung", () => {
  const e = reihe(TONLEITER);
  const r = spielen(aufnahme(e), TONLEITER);
  prompt(r.erreicht, e.map((x) => x.t), 0.15);
  assert.deepEqual(r.fehler, []);
  assert.equal(r.stand.fertig, true);
  assert.equal(r.stand.note, null);
  assert.deepEqual(r.stand.zusammenfassung, { noten: 13, gleichRichtig: 13, falschGesamt: 0, falsch: TONLEITER.map(() => 0) });
  // nach dem Ende zählt nichts mehr
  const nach = spielen(aufnahme(reihe([50])), TONLEITER, { tft: r.tft });
  assert.deepEqual([nach.erreicht, nach.fehler], [[], []]);
});

test("falsche Töne dazwischen zählen je Anschlag einmal, an ihrer Note und insgesamt", () => {
  // Ziel 52, 55, 59: vor 55 zwei falsche (auch zweimal derselbe), vor 59 einer
  const e = reihe([52, 53, 53, 55, 62, 59]);
  const tft = neuesTonFuerTon(folgeAus([52, 55, 59]));
  const ana = erkennung();
  const verlauf = [];
  for (const f of ana.feed(aufnahme(e), 0)) {
    const s = tft.hoere(f);
    if (s.erreicht || s.neuFalsch) verlauf.push([s.stelle, s.erreicht ? "richtig" : "falsch", s.falsch, s.falschGesamt, s.falscherTon]);
  }
  assert.deepEqual(verlauf, [
    [1, "richtig", 0, 0, null],
    [1, "falsch", 1, 1, 53],
    [1, "falsch", 2, 2, 53],
    [2, "richtig", 0, 2, null],
    [2, "falsch", 1, 3, 62],
    [3, "richtig", 0, 3, null],
  ]);
  assert.deepEqual(tft.stand().zusammenfassung, { noten: 3, gleichRichtig: 1, falschGesamt: 3, falsch: [0, 2, 1] });
});

test("die falsche Oktave ist falsch, nach oben und nach unten", () => {
  const e = reihe([64, 52, 48, 60]);
  const r = spielen(aufnahme(e), [52, 60]);
  assert.deepEqual(r.fehler.map((f) => [f.i, f.m]), [[0, 64], [1, 48]]);
  prompt(r.erreicht, [e[1].t, e[3].t], 0.15);
});

test("zweimal dieselbe Note braucht zwei Anschläge", () => {
  // einmal lang gezupft: nur eine Note
  const lang = spielen(aufnahme([saite(0.3, 57, { d: 2.5, ausklingen: 1.5 })], 3.5), [57, 57]);
  assert.equal(lang.stand.stelle, 1);
  assert.deepEqual(lang.fehler, []);
  // abgedämpft und neu gezupft, rasch und gemächlich
  for (const [abstand, hoechstens] of [[0.35, 0.3], [0.6, 0.3], [1.5, 0.15]]) {
    const e = reihe([57, 57, 57, 57], {}, abstand);
    const r = spielen(aufnahme(e), [57, 57, 57, 57]);
    prompt(r.erreicht, e.map((x) => x.t), hoechstens);
    assert.deepEqual(r.fehler, [], `Abstand ${abstand}`);
  }
});

test("ohne Abdämpfen ineinander klingende Töne: alle werden erreicht, kein Fehler", () => {
  // jede Saite klingt 2 s weiter; auch die Quinte, Oktave und Terz zum Vorigen (Unter- und Obertöne der Summe)
  for (const toene of [TONLEITER, [48, 55, 60, 67, 64, 52, 59, 50, 57, 62], [57, 51, 63, 56, 49, 61, 54, 66]]) {
    const e = reihe(toene, { ring: 2, ausklingen: 0.8 }, 0.8);
    const r = spielen(aufnahme(e), toene);
    prompt(r.erreicht, e.map((x) => x.t), 0.3);
    assert.deepEqual(r.fehler, [], toene.join(" "));
  }
});

test("ein falscher Ton über dem noch klingenden vorigen zählt, der vorige nicht – die falsche Oktave darüber ist nicht richtig", () => {
  const ring = { ring: 2, ausklingen: 0.8 };
  const r = spielen(aufnahme(reihe([55, 58, 62], ring, 0.8)), [55, 62]);
  assert.deepEqual(r.fehler.map((f) => [f.i, f.m]), [[1, 58]]);
  assert.equal(r.stand.fertig, true);
  // 53 klingt noch und wird wieder erwartet, gezupft wird die Oktave darüber
  const o = spielen(aufnahme(reihe([53, 65], ring, 0.6)), [53, 53]);
  assert.equal(o.stand.stelle, 1);
});

test("leise Töne über ihrem Rauschen: richtig und falsch wie laut", () => {
  const e = reihe([50, 52, 57, 60], { amp: 0.008 });
  const r = spielen(aufnahme(e), [50, 57, 60]);
  prompt(r.erreicht, [e[0].t, e[2].t, e[3].t], 0.15);
  assert.deepEqual(r.fehler.map((f) => [f.i, f.m]), [[1, 52]]);
});

// Metronomklick wie SY.click: Rechteck, in 40 ms abklingend
function klick(s, t0, hz, laut) {
  for (let k = 0; k < 0.05 * SR; k++) {
    const t = k / SR;
    s[Math.round(t0 * SR) + k] += (Math.sin(2 * Math.PI * hz * t) >= 0 ? 1 : -1) * laut * Math.pow(0.001 / laut, Math.min(t, 0.04) / 0.04);
  }
}
// Greif- oder Anschlagsgeräusch: ein kurzer Rauschstoß
function geraeusch(s, t0, laut, seed) {
  const n = Math.round(0.08 * SR);
  const x = rauschSignal(n, { rauschen: laut, seed, form: (i, r) => r * Math.exp(-i / (0.02 * SR)) });
  for (let i = 0; i < n; i++) s[Math.round(t0 * SR) + i] += x[i];
}

test("langes Warten mit Stille, Rauschen, Klicks und Geräuschen: nichts passiert, danach geht es sofort weiter", () => {
  const s = aufnahme([saite(12.3, 57)], 13.5, { rauschen: 0.002 });
  for (let t = 0.5; t < 6; t += 0.7) klick(s, t, t % 2 < 1 ? 1600 : 1000, 0.2);
  for (let t = 6.2, i = 1; t < 11.5; t += 0.55, i++) geraeusch(s, t, i % 2 ? 0.05 : 0.15, i);
  const r = spielen(s, [57], { noise: 0.002 });
  prompt(r.erreicht, [12.3], 0.15);
  assert.deepEqual(r.fehler, []);
});

test("Geräusche, Klicks und Stille über einem ausklingenden Ton sind kein Fehler", () => {
  const s = aufnahme([saite(0.3, 52, { d: 6, ausklingen: 2 })], 7);
  for (let t = 1.2, i = 1; t < 5.5; t += 0.5, i++) i % 2 ? geraeusch(s, t, 0.08, i) : klick(s, t, 1000, 0.2);
  const r = spielen(s, [52, 59]);
  assert.equal(r.stand.stelle, 1);
  assert.deepEqual(r.fehler, []);
});

test("Obertöne beim Ausklingen: weder Fehler noch Weiterspringen", () => {
  // der Grundton (50) verklingt rasch, Oktave und Duodezime bleiben stehen – auch wenn sie als Nächstes erwartet würden
  for (const oben of [62, 69]) {
    const s = aufnahme([saite(0.3, 50, { d: 4, ausklingen: 0.3 }), saite(0.3, oben, { d: 4, ausklingen: 3, amp: 0.05 })], 5);
    for (const erwartet of [oben, 55]) {
      const r = spielen(s, [50, erwartet]);
      assert.equal(r.stand.stelle, 1, `${oben}, erwartet ${erwartet}`);
      assert.deepEqual(r.fehler, []);
    }
  }
});

test("Zurücksetzen beginnt wieder bei der ersten Note und vergisst die Fehler", () => {
  const erst = spielen(aufnahme(reihe([50, 53, 52])), [50, 52, 55]);
  assert.equal(erst.stand.stelle, 2);
  assert.equal(erst.stand.falschGesamt, 1);
  const s = erst.tft.zuruecksetzen();
  assert.deepEqual([s.stelle, s.falsch, s.falschGesamt, s.falscherTon, s.fertig, s.zusammenfassung], [0, 0, 0, null, false, null]);
  assert.deepEqual(s.note.toene, [50]);
  const noch = spielen(aufnahme(reihe([50, 52, 55])), null, { tft: erst.tft });
  assert.equal(noch.stand.fertig, true);
  assert.equal(noch.stand.falschGesamt, 0);
});

test("Zweiklänge sind ein Anschlag: erreicht mit dem Zupfen, ein falscher zählt einmal", () => {
  const paar = (t, a, b) => [saite(t, a), saite(t, b)];
  const e = [...paar(0.3, 48, 64), ...paar(0.9, 50, 65), ...paar(1.5, 53, 69), ...paar(2.1, 55, 62)];
  const r = spielen(aufnahme(e, 3.3), [[48, 64], [53, 69], [55, 62]]);
  assert.equal(r.stand.fertig, true);
  assert.equal(r.fehler.length, 1);
  assert.equal(r.fehler[0].i, 1);
  prompt(r.erreicht, [0.3, 1.5, 2.1], 0.3);
});

test("anschlaege(): Zweiklänge zusammen, der Ausschnitt nach ganzen Noten", () => {
  // wie im Lied-JSON: der tiefste Ton trägt die anderen in `alt`, die anderen tragen `x`
  const part = { notes: [{ t: 0, d: 0.25, m: 48, alt: [64] }, { t: 0, d: 0.25, m: 64, x: 1 }, { t: 0.25, d: 0.5, m: 55 }, { t: 0.75, d: 0.25, m: 57 }] };
  assert.deepEqual(anschlaege(part).map((a) => [a.t, a.d, a.toene]), [[0, 0.25, [48, 64]], [0.25, 0.5, [55]], [0.75, 0.25, [57]]]);
  assert.equal(anschlaege(part)[0].note, part.notes[0]);
  assert.deepEqual(anschlaege(part, 0.25, 0.75).map((a) => a.toene), [[55]]);
});

// erfundene Messpunkte, einer alle 20 ms
function messpunkte(tft) {
  let tl = 0, stand;
  return (mal, m, mehr = {}) => {
    for (let i = 0; i < mal; i++) {
      tl += 0.02;
      stand = tft.hoere({ tl, t: tl, ot: mehr.onset && !i ? tl : null, rms: 0.1, m, clarity: m === null ? 0 : 0.95, ton: false, ...mehr, onset: !!mehr.onset && !i });
    }
    return stand;
  };
}

test("ohne erkannten Anschlag gibt es nie einen Fehler; der Zielton zählt dann erst nach längerer Zeit", () => {
  const spiele = messpunkte(neuesTonFuerTon(folgeAus([57, 60])));
  assert.equal(spiele(100, 52).falschGesamt, 0);
  assert.equal(spiele(TONFUERTON.ohneAnschlag - 1, 57).stelle, 0);
  assert.equal(spiele(1, 57).stelle, 1);
  // ein bloßer Tonwechsel (`ton`) ist kein Anschlag
  assert.equal(spiele(30, 55, { onset: true, ton: true }).falschGesamt, 0);
});

test("fehlen Messpunkte (Mikrofon neu verbunden), gehört der Anschlag davor nicht mehr dazu", () => {
  const tft = neuesTonFuerTon(folgeAus([57]));
  const punkt = (tl, m, mehr = {}) => tft.hoere({ tl, t: tl, ot: tl, rms: 0.1, m, clarity: 0.95, onset: false, ton: false, ...mehr });
  punkt(1, null, { onset: true, rms: 0.2 });
  for (let i = 0; i < 40; i++) punkt(3 + i * 0.02, 52, { rms: 0.4 });
  assert.equal(tft.stand().falschGesamt, 0);
});

test("die Töne je Anschlag zählen nicht, wenn sie schwach sind (Schwebung) oder viele (Geräusch)", () => {
  const tft = neuesTonFuerTon(folgeAus([57]));
  const punkt = (tl, mehr = {}) => tft.hoere({ tl, t: tl, ot: tl, rms: 0.1, m: null, clarity: 0, onset: false, ton: false, ...mehr });
  punkt(1, { onset: true, rms: 0.2 });
  assert.equal(punkt(1.02, { akkord: { ot: 1, grund: [57], kraft: 1 } }).stelle, 0);
  assert.equal(punkt(1.04, { akkord: { ot: 1, grund: [43, 47, 57, 62, 71], kraft: 900 } }).stelle, 0);
  assert.equal(punkt(1.06, { akkord: { ot: 1, grund: [57], kraft: 900 } }).stelle, 1);
});

test("wer nie abdämpft, wird auch nach einer halben Minute noch gehört", () => {
  const toene = Array.from({ length: 40 }, (_, i) => TONLEITER[(i * 5) % TONLEITER.length]);
  const e = reihe(toene, { ring: 2.5, ausklingen: 1.2 }, 0.7);
  const r = spielen(aufnahme(e), toene);
  assert.equal(r.stand.stelle, 40);
  assert.deepEqual(r.fehler, []);
});
