// „Gehörter Ton“ (docs/js/tonanzeige.js): die Glättung mit künstlichen Aufnahmen durch die unveränderte Erkennung und mit
// erfundenen Messpunkten. Alle Töne hier sind erfunden.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ANZEIGE, neueAnzeige, trainerKlingt } from "../docs/js/tonanzeige.js";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { render } from "./klang.mjs";

const SR = 48000;
// eine Gitarrenstimme mit erfundenem Umfang c bis a'
const PART = { kind: "fretted", strings: [64, 59, 55, 50, 45, 40].map((m) => ({ m })), notes: [{ m: 48 }, { m: 69 }] };

// Aufnahme durch Erkennung und Anzeige: → die Messpunkte mit dem Stand der Anzeige nach jedem
function anzeigen(samples, noise = 0.0008) {
  const ana = new Analysator({ sr: SR, range: rangeFor(PART) });
  ana.setNoise(noise);
  const anzeige = neueAnzeige(), lauf = [];
  for (let i = 0; i < samples.length; i += 1024) {
    for (const f of ana.feed(samples.subarray(i, i + 1024), i / SR)) lauf.push({ t: f.t, ...anzeige.hoere(f) });
  }
  return lauf;
}
// eine gezupfte Saite, vor dem nächsten Ton abgedämpft
const saite = (t, m, d = 0.45) => ({ t, d, m, klang: "saite" });
// die Folge der angezeigten Töne, Wiederholungen zusammengefasst
const folge = (lauf) => lauf.map((x) => x.m).filter((m, i, a) => m !== null && m !== a[i - 1]);

test("ein gezupfter Ton erscheint kurz nach dem Anschlag, steht ruhig und bleibt nach dem Ausklingen blasser stehen", () => {
  const lauf = anzeigen(render([saite(0.3, 57, 1.2)], { sr: SR, dauer: 3 }));
  assert.deepEqual(folge(lauf), [57]);
  const erster = lauf.find((x) => x.m === 57);
  assert.ok(erster.t > 0.3 && erster.t < 0.55, `erschienen bei ${erster.t}`);
  // kein Flackern: ein Block „kräftig“, dann ein Block „blass“
  const wechsel = lauf.map((x) => x.klingt).filter((k, i, a) => i === 0 || k !== a[i - 1]);
  assert.deepEqual(wechsel, [false, true, false]);
  assert.deepEqual({ m: lauf.at(-1).m, klingt: lauf.at(-1).klingt }, { m: 57, klingt: false });
});

test("Töne nacheinander, auch dieselbe Note eine Oktave höher: die Anzeige folgt ohne Zwischentöne", () => {
  const lauf = anzeigen(render([saite(0.3, 57), saite(0.8, 60), saite(1.3, 52), saite(1.8, 64), saite(2.3, 57), saite(2.8, 69)], { sr: SR, dauer: 3.8 }));
  assert.deepEqual(folge(lauf), [57, 60, 52, 64, 57, 69]);
});

test("Rauschen und Metronomklicks ergeben keinen Ton", () => {
  assert.deepEqual(folge(anzeigen(render([], { sr: SR, dauer: 2, rauschen: 0.01 }), 0.002)), []);
  const s = render([], { sr: SR, dauer: 1.8, rauschen: 0.0005 });
  // Klick wie SY.click: Rechteck 1000 bzw. 1600 Hz, in 40 ms abklingend
  for (const [t0, hz, laut] of [[0.3, 1600, 0.25], [0.8, 1000, 0.12], [1.3, 1000, 0.25]]) {
    for (let k = 0; k < 0.05 * SR; k++) {
      const t = k / SR;
      s[Math.round(t0 * SR) + k] += (Math.sin(2 * Math.PI * hz * t) >= 0 ? 1 : -1) * laut * Math.pow(0.001 / laut, Math.min(t, 0.04) / 0.04);
    }
  }
  assert.deepEqual(folge(anzeigen(s)), []);
});

const punkt = (m, mehr = {}) => ({ m, clarity: 0.95, onset: false, ton: false, ...mehr });
function fuettern(anzeige, f, mal) {
  let stand;
  for (let i = 0; i < mal; i++) stand = anzeige.hoere(i ? { ...f, onset: false } : f);
  return stand;
}

test("ein Ton braucht mehrere gleiche Messpunkte; einzelne Ausreißer und unklare Messpunkte ändern nichts", () => {
  const a = neueAnzeige();
  assert.equal(fuettern(a, punkt(57, { onset: true }), ANZEIGE.gleich - 1).m, null);
  assert.deepEqual(a.hoere(punkt(57.2)), { m: 57, klingt: true });
  assert.deepEqual(a.hoere(punkt(45)), { m: 57, klingt: true });
  assert.deepEqual(a.hoere(punkt(57)), { m: 57, klingt: true });
  assert.equal(fuettern(a, punkt(60, { clarity: 0.5 }), 40).m, 57);
});

test("Oktave und Duodezime ohne neuen Anschlag erst nach längerer Zeit, mit Anschlag sofort", () => {
  for (const sprung of [12, 19, -12]) {
    const a = neueAnzeige();
    fuettern(a, punkt(57, { onset: true }), 60);
    assert.equal(fuettern(a, punkt(57 + sprung), ANZEIGE.oktave - 1).m, 57, `Sprung ${sprung}`);
    assert.equal(a.hoere(punkt(57 + sprung)).m, 57 + sprung);
    const b = neueAnzeige();
    fuettern(b, punkt(57, { onset: true }), 60);
    assert.equal(fuettern(b, punkt(57 + sprung, { onset: true }), ANZEIGE.gleich).m, 57 + sprung);
  }
  // anderer Ton ohne Anschlag (gebunden): doppelt so lang wie mit; ein bloßer Tonwechsel (`ton`) ist kein Anschlag
  const c = neueAnzeige();
  fuettern(c, punkt(57, { onset: true }), 60);
  assert.equal(fuettern(c, punkt(59, { onset: true, ton: true }), ANZEIGE.ohneAnschlag - 1).m, 57);
  assert.equal(c.hoere(punkt(59)).m, 59);
});

test("verklungen: blass, wieder kräftig erst mit mehreren Messpunkten; leere() löscht den Ton", () => {
  const a = neueAnzeige();
  fuettern(a, punkt(57, { onset: true }), 10);
  assert.deepEqual(fuettern(a, punkt(null), ANZEIGE.verklungen - 1), { m: 57, klingt: true });
  assert.deepEqual(a.hoere(punkt(null)), { m: 57, klingt: false });
  assert.deepEqual(a.hoere(punkt(57)), { m: 57, klingt: false });
  assert.deepEqual(fuettern(a, punkt(57), ANZEIGE.gleich - 1), { m: 57, klingt: true });
  assert.deepEqual(a.leere(), { m: null, klingt: false });
});

test("bleiben die Messpunkte aus, bleibt der Ton blass stehen und wird erst mit mehreren wieder kräftig", () => {
  const a = neueAnzeige();
  fuettern(a, punkt(57, { onset: true }), 10);
  assert.deepEqual(a.verklinge(), { m: 57, klingt: false });
  assert.deepEqual(fuettern(a, punkt(57), ANZEIGE.gleich - 1), { m: 57, klingt: false });
  assert.deepEqual(a.hoere(punkt(57)), { m: 57, klingt: true });
});

test("beim Abspielen aus dem Lautsprecher zeigt die Anzeige nichts – mit Kopfhörern, beim Aufnehmen und nur mit Metronom schon", () => {
  const wirk = (w) => ({ art: "play", wirk: { leit: 0, begleitung: 0, bass: 0, andere: 0, metro: 0, aufn: 0, ...w } });
  assert.equal(trainerKlingt(null, false, 0), false);
  assert.equal(trainerKlingt(wirk({ leit: 1 }), false, 0), true);
  assert.equal(trainerKlingt(wirk({ aufn: 0.8 }), false, 0), true);
  assert.equal(trainerKlingt(wirk({ leit: 1 }), true, 0), false);
  assert.equal(trainerKlingt(wirk({ metro: 1 }), false, 0), false);
  // Aufnahme mit Anfangston: nur bis zum Einzählen
  const rec = { art: "rec", vorTon: 1.8, T0: 10, vorlauf: 2, wirk: { metro: 1 } };
  assert.equal(trainerKlingt(rec, false, 6.5), true);
  assert.equal(trainerKlingt(rec, false, 8), false);
  assert.equal(trainerKlingt({ ...rec, vorTon: 0 }, false, 6.5), false);
});
