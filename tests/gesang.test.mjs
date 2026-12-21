// Gesangstrainer (Töne treffen) und Spuren je Stimme.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LAGEN, naechsterTon, falte, Halten, rat, stufe } from "../docs/js/tonziel.js";
import { spurenFuer } from "../docs/js/kurs.js";

const zufall = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

test("Zieltöne bleiben in der Stimmlage, wechseln immer und springen höchstens so weit wie gewählt", () => {
  for (const [k, l] of Object.entries(LAGEN)) {
    for (const [sprung, max] of [["klein", 4], ["mittel", 7], ["gross", 12]]) {
      const rnd = zufall(k.length * 31 + max);
      let prev = naechsterTon(l, null, sprung, rnd);
      assert.ok(prev >= l.lo && prev <= l.hi, `${k}: erster Ton ${prev}`);
      for (let i = 0; i < 300; i++) {
        const m = naechsterTon(l, prev, sprung, rnd);
        assert.ok(m >= l.lo && m <= l.hi, `${k}/${sprung}: ${m} außerhalb`);
        assert.notEqual(m, prev);
        assert.ok(Math.abs(m - prev) <= max, `${k}/${sprung}: Sprung ${m - prev}`);
        prev = m;
      }
    }
  }
  // auch mit den Grenzwerten des Zufalls (0 und knapp 1)
  for (const r of [0, 0.999999]) assert.ok(Number.isInteger(naechsterTon(LAGEN.bass, 41, "klein", () => r)));
});

test("Oktave egal: Männerstimme eine Oktave tiefer wird gefaltet, ein falscher Ton nicht", () => {
  assert.deepEqual(falte(57.1, 69), { m: 69.1, oktaven: -1 });
  assert.deepEqual(falte(81, 69), { m: 69, oktaven: 1 });
  assert.deepEqual(falte(64, 69), { m: 64, oktaven: 0 });      // Quart daneben bleibt daneben
  assert.deepEqual(falte(62, 69), { m: 62, oktaven: 0 });      // 7 Halbtöne: nicht in die Oktave „gerettet“
});

test("Halten: erst nach 0,8 s im Band getroffen, kurze Aussetzer schaden nicht, längere setzen zurück", () => {
  const h = new Halten({ tol: 25, dauer: 0.8, luecke: 0.2 });
  let r;
  for (let t = 0; t < 0.5; t += 0.02) r = h.feed(t, 10);
  assert.equal(r.zustand, "halten");
  r = h.feed(0.52, null); r = h.feed(0.6, 60);                 // kurzer Wackler
  assert.equal(r.zustand, "halten");
  for (let t = 0.62; t < 0.84; t += 0.02) r = h.feed(t, -5);
  assert.equal(r.zustand, "getroffen");

  const h2 = new Halten({ tol: 25, dauer: 0.8 });
  for (let t = 0; t < 0.6; t += 0.02) h2.feed(t, 0);
  for (let t = 0.6; t < 1.0; t += 0.02) r = h2.feed(t, 80);    // zu lange daneben
  assert.equal(r.zustand, "daneben"); assert.equal(r.anteil, 0);
  assert.equal(h2.feed(1.02, null).zustand, "still");
});

test("Rat in Worten und Farbstufe", () => {
  assert.equal(rat(10, 25), "passt – halten …");
  assert.equal(rat(-40, 25), "etwas höher");
  assert.equal(rat(45, 25), "etwas tiefer");
  assert.equal(rat(-210, 25), "einen Ganzton zu tief – höher singen");
  assert.equal(rat(300, 25), "drei Halbtöne zu hoch – tiefer singen");
  assert.equal(stufe(20, 25), "ok"); assert.equal(stufe(-90, 25), "near"); assert.equal(stufe(150, 25), "bad");
  assert.equal(stufe(null), null);
});

const song = JSON.parse(readFileSync(new URL("../docs/songs/stille-nacht.json", import.meta.url)));
const part = (id) => song.parts.find((p) => p.id === id);

test("Gitarre und Klavier hören nur sich selbst – in jedem Schritt des Lernpfads", () => {
  for (const id of ["gitarre", "klavier"]) {
    for (const name of ["anhoeren", "langsam", "imTempo", "zusammen", "auftritt", "frei"]) {
      const s = spurenFuer(part(id), name);
      assert.equal(s.klavier + s.bass + s.andere, 0, `${id}/${name}: Begleitung klingt mit`);
      if (!s.leit && name !== "auftritt") assert.ok(s.metro, `${id}/${name}: weder eigene Stimme noch Metronom`);
    }
  }
  // Gesang behält die Begleitung
  assert.ok(spurenFuer(part("sopran"), "imTempo").klavier > 0);
});

test("Ein 20 s lang gehaltener Ton bleibt erkennbar, wenn das Grundrauschen gedeckelt ist", async () => {
  const { Analysator, midiToHz } = await import("../docs/js/erkennung.js");
  const sr = 48000, f = 110, n = sr * 20, s = new Float32Array(n);
  for (let i = 0; i < n; i++) { const ph = (i * f / sr) % 1; s[i] = (ph < .5 ? 4 * ph - 1 : 3 - 4 * ph) * .2; }
  const lauf = (deckel) => {
    const a = new Analysator({ sr, range: { fmin: midiToHz(41) * 0.95, fmax: midiToHz(86) * 1.05 } });
    a.setNoise(0.001); if (deckel) a.deckel = deckel;
    let letzte = null;
    for (let i = 0; i < n; i += 1024) for (const fr of a.feed(s.subarray(i, i + 1024), i / sr)) letzte = fr;
    return letzte.m;
  };
  assert.ok(Math.abs(lauf(0.004) - 45) < 0.1, "mit Deckel erkannt");
});

test("Kammerton 443 Hz: a' = 443 Hz wird als a' erkannt, 440 Hz liegt dann 12 Cent tiefer", async () => {
  const E = await import("../docs/js/erkennung.js");
  assert.equal(E.kammerton, 440);
  E.setzeKammerton(443);
  assert.ok(Math.abs(E.hzToMidi(443) - 69) < 1e-9);
  assert.equal(Math.round((E.hzToMidi(440) - 69) * 100), -12);
  assert.ok(Math.abs(E.midiToHz(57) - 221.5) < 1e-9);
  E.setzeKammerton(999);                      // nur 440 und 443 erlaubt
  assert.equal(E.kammerton, 440);
});

test("Tonverlauf im Streifen: logarithmisch, ein Halbton auf halber Höhe, erst der Tritonus am Rand", async () => {
  const { linienHoehe } = await import("../docs/viewer/streifen.js");
  assert.equal(linienHoehe(0), 0);
  assert.ok(Math.abs(linienHoehe(1) - 0.5) < 0.02);
  assert.ok(Math.abs(linienHoehe(-1) + 0.5) < 0.02);
  assert.ok(linienHoehe(0.25) > 0.15 && linienHoehe(0.25) < 0.3);
  assert.ok(linienHoehe(3) < 0.9);
  assert.equal(linienHoehe(6), 1);
  assert.equal(linienHoehe(9), 1);
});
