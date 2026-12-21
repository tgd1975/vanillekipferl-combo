// Mikro-Check: Klatschen mit Kopfhörern (Schritt 4) und Abweichungsanzeige (Schritt 3), mit künstlichen Aufnahmen.
// Aufruf: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { Analysator, klickZuordnung, naechsterKlick, Uhrabgleich, tonAbweichung, median } from "../docs/js/erkennung.js";
import { zufall } from "./klang.mjs";
import { hoerSchwelle } from "../docs/js/mikrocheck.js";

// Ein Klatscher: kurzer Rauschstoß mit schnell abklingender Hülle (tau in Sekunden)
function klatsch(sr, amp, tau, rnd) {
  const n = Math.round(0.12 * sr), s = new Float32Array(n);
  for (let i = 0; i < n; i++) s[i] = (rnd() * 2 - 1) * amp * Math.exp(-i / (tau * sr));
  return s;
}
function aufnahme(sr, zeiten, { amp = 0.6, tau = 0.012, rauschen = 0.001, dauer = 8, seed = 5 } = {}) {
  const rnd = zufall(seed), out = new Float32Array(Math.round(dauer * sr));
  for (let i = 0; i < out.length; i++) out[i] = (rnd() * 2 - 1) * rauschen * 1.7;
  for (const t of zeiten) { const k = klatsch(sr, amp, tau, rnd), i0 = Math.round(t * sr); for (let i = 0; i < k.length && i0 + i < out.length; i++) out[i0 + i] += k[i]; }
  return out;
}
// Wie mikro.js: Blöcke zu 1024 Werten; zeitversatz(blockNr) liefert die Uhr-Umrechnung (Sekunden) je Block
function einsaetze(samples, sr, { noise = 0.001, zeitversatz = () => 0, t0 = 0 } = {}) {
  const a = new Analysator({ sr, range: null });
  a.setNoise(noise);
  const ons = [];
  for (let i = 0, b = 0; i < samples.length; i += 1024, b++)
    for (const f of a.feed(samples.subarray(i, i + 1024), t0 + i / sr + zeitversatz(b))) if (f.onset) ons.push(f.ot);
  return ons;
}

const KLICKS = Array.from({ length: 8 }, (_, k) => 1 + k * 0.6);

for (const sr of [44100, 48000]) {
  for (const [name, opt] of [["laut", {}], ["sehr kurz (3 ms)", { tau: 0.003 }], ["leise", { amp: 0.05 }], ["hohes Grundrauschen", { rauschen: 0.01, amp: 0.5 }]]) {
    test(`Klatschen (${name}, ${sr} Hz): jeder Klatscher wird erkannt und zum Klick zugeordnet`, () => {
      const lat = 0.12;                                    // Spielende klatschen etwas nach dem Klick
      const ons = einsaetze(aufnahme(sr, KLICKS.map((t) => t + lat), opt), sr, { noise: opt.rauschen ?? 0.001 });
      assert.equal(ons.length, 8, `erkannt: ${ons.length}`);
      const d = klickZuordnung(KLICKS, ons);
      assert.ok(d.every((x) => x !== null), "nicht jeder Klick zugeordnet");
      assert.ok(Math.abs(median(d) - lat) < 0.03, `gemessene Verzögerung ${median(d)}`);
    });
  }
}

test("Klatschen: der Einsatz ist sofort da, nicht erst am Ende (Live-Anzeige)", () => {
  const sr = 48000, a = new Analysator({ sr, range: null }); a.setNoise(0.001);
  const s = aufnahme(sr, [1.0], { dauer: 2 });
  let gemeldetBei = null;
  for (let i = 0; i < s.length; i += 1024) for (const f of a.feed(s.subarray(i, i + 1024), i / sr)) if (f.onset && gemeldetBei === null) gemeldetBei = (i + 1024) / sr;
  assert.ok(gemeldetBei !== null && gemeldetBei < 1.1, `gemeldet bei ${gemeldetBei}`);
});

test("Zuordnung: Fenster von 0,15 s vor bis 0,45 s nach dem Klick; sonst null", () => {
  const k = [1, 1.6, 2.2];
  assert.deepEqual(klickZuordnung(k, [0.9, 1.7, 3.0]).map((x) => x && +x.toFixed(2)), [-0.1, 0.1, null]);
  assert.deepEqual(klickZuordnung(k, [1.5]).map((x) => x && +x.toFixed(2)), [null, -0.1, null]);
  assert.deepEqual(naechsterKlick(k, [1.2, 2.5]).map((x) => +x.toFixed(2)), [0.2, 0.3]);
});

test("Zwei Uhren (Firefox, eigener Kontext fürs Mikrofon): umgerechnete Zeiten passen zu den Klicks", () => {
  const sr = 44100, versatz = 0.5, lat = 0.1, rnd = zufall(11), ab = new Uhrabgleich();
  // Mikro-Uhr = Haupt-Uhr − versatz. Jede Einzelmessung des Abstands schwankt ±60 ms, gelegentlich ±250 ms.
  const messung = () => versatz + (rnd() < 0.08 ? (rnd() - 0.5) * 0.5 : (rnd() - 0.5) * 0.12);
  const aufn = aufnahme(sr, KLICKS.map((t) => t + lat - versatz), { dauer: 9 });
  const ons = einsaetze(aufn, sr, { zeitversatz: () => ab.add(messung()) });
  const d = klickZuordnung(KLICKS, ons).filter((x) => x !== null);
  assert.ok(d.length >= 7, `zugeordnet: ${d.length}`);
  assert.ok(Math.abs(median(d) - lat) < 0.03, `gemessen ${median(d)}`);
});

test("Uhrabgleich: Median unterdrückt Ausreißer", () => {
  const ab = new Uhrabgleich(9);
  let r; for (const x of [1, 1, 1, 5, 1, 1, -3, 1, 1]) r = ab.add(x);
  assert.equal(r, 1);
});

test("Abweichung: Instrument genau, Gesang oktavfrei (±6 Halbtöne)", () => {
  assert.ok(Math.abs(tonAbweichung(57.3, 57) - 0.3) < 1e-9);
  assert.ok(Math.abs(tonAbweichung(45.3, 57) + 11.7) < 1e-9);               // Instrument: Oktave daneben bleibt daneben
  assert.ok(Math.abs(tonAbweichung(45.3, 57, true) - 0.3) < 1e-9);          // Gesang: eine Oktave tiefer ist egal
  assert.ok(Math.abs(tonAbweichung(68.6, 57, true) - -0.4) < 1e-9);         // 11,6 Halbtöne höher = 0,4 tiefer als eine Oktave höher
  assert.ok(Math.abs(tonAbweichung(56.6, 57, true) + 0.4) < 1e-9);
});

test("Schritt 2: „Ich höre dich“ ab dem Dreifachen des Rauschens, mindestens 0,0015 – ein leiser Sänger scheitert nicht mehr", () => {
  assert.equal(hoerSchwelle(0.001), 0.003);
  assert.equal(hoerSchwelle(0.0002), 0.0015, "bei sehr leisem Rauschen gilt der Mindestwert");
  assert.equal(hoerSchwelle(1e-5), 0.0015);
  assert.ok(Math.abs(hoerSchwelle(0.01) - 0.03) < 1e-12);
  // Handy-Mikrofon: Rauschen −60 dBFS (0,001), Stimme 12 dB darüber (RMS 0,004): früher (6 ×, mindestens 0,003) unter 0,006, jetzt drüber
  const rausch = 0.001, stimme = rausch * 10 ** (12 / 20);
  assert.ok(stimme < Math.max(rausch * 6, 0.003), "früher nicht gehört");
  assert.ok(stimme > hoerSchwelle(rausch), "jetzt gehört");
  // und er liegt über dem, was die Tonhöhensuche an Rauschen schon durchlässt: nie „gehört“ bei bloßem Rauschen
  const a = new Analysator({ sr: 48000, range: { fmin: 60, fmax: 600 } }); a.setNoise(rausch);
  assert.ok(hoerSchwelle(rausch) > a.tonGate && hoerSchwelle(rausch) > a.hoerGate);
  assert.ok(hoerSchwelle(rausch) >= rausch * 2, "auch ein um 6 dB lauteres Rauschen erreicht sie nicht");
});
