// Überlappungsregel der Bewertung (Saitenstimme, z. B. Arpeggio über einer Basshalben): Setzt ein Anschlag ein, während eine
// andere Note derselben Stimme laut Noten noch klingt, beurteilt der Trainer nur den Einsatz, nicht die Tonhöhe
// (Mikrofon-Erkennung liefert einen Ton je Messpunkt). Freie Noten bleiben bei Höhe und Zeit. Reine Rechnung, ohne Aufnahme.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bewerte, klingtNoch, rauschdeckel, akkordeFuer } from "../docs/js/bewertung.js";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { render } from "./klang.mjs";
import { stuecke } from "./stuecke.mjs";

const spw = 2.6;                                   // Sekunden pro ganzer Note (♩ = 92)
const note = (t, d, m) => ({ t, d, m, s: 1, f: 0 });
// Basshalbe D (m 50) von 0 bis 0,5, darüber Achtel A (57) bei 0,125 und Fis (66) bei 0,25, danach frei: Bass A (45) bei 0,5
const stimme = (notes) => ({ id: "g", name: "G", kind: "fretted", role: "begleitung", strings: [{ n: 1, name: "e", m: 64 }, { n: 6, name: "E", m: 40 }], notes });
const arpeggio = stimme([note(0, 0.5, 50), note(0.125, 0.125, 57), note(0.25, 0.125, 66), note(0.5, 0.5, 45)]);
// Messpunkte: ein Anschlag bei st (Einsatz), danach klingt der Ton m (oder keiner) bis st + 0,3 s
const anschlag = (st, m) => {
  const fr = [];
  for (let k = 0; k <= 60; k++) fr.push({ t: 0, st: st + k * 0.005, sot: null, onset: false, m: k < 2 ? null : m, rms: 0.1 });
  fr[0] = { ...fr[0], onset: true, sot: st, m: null };
  return fr;
};
const urteil = (part, frames) => bewerte(part, frames, { spw }).noten.map((r) => r.urteil);

test("klingtNoch: nur ein früher begonnener, noch nicht beendeter Ton der Stimme zählt", () => {
  const [bass, a, fis, frei] = arpeggio.notes;
  assert.equal(klingtNoch(arpeggio, bass), false);
  assert.equal(klingtNoch(arpeggio, a), true);       // über der Basshalben
  assert.equal(klingtNoch(arpeggio, fis), true);
  assert.equal(klingtNoch(arpeggio, frei), false);   // die Halbe ist zu Ende
  // genau anschließende Noten und Zweiklänge (gleicher Anfang) überlappen nicht
  const zwei = stimme([note(0, 0.25, 60), note(0, 0.25, 64), note(0.25, 0.25, 62)]);
  assert.ok(zwei.notes.every((n) => !klingtNoch(zwei, n)));
});

test("Note über klingendem Ton: richtiger Einsatz gilt, auch wenn das Mikrofon den Bass hört", () => {
  const frames = [...anschlag(0, 50), ...anschlag(0.125, 50), ...anschlag(0.25, 50)];
  // Tonhöhe 50 gehört (Bass klingt nach) bei allen drei Anschlägen; zu bewerten sind die beiden Achtel
  const u = urteil(stimme(arpeggio.notes.slice(0, 3)), frames);
  assert.deepEqual(u, ["ok", "ok", "ok"]);
});

test("Note über klingendem Ton: Einsatz zu spät und fehlender Einsatz werden benannt", () => {
  const p = stimme(arpeggio.notes.slice(0, 3));
  const spaet = urteil(p, [...anschlag(0, 50), ...anschlag(0.125 + 0.16 / spw, 50), ...anschlag(0.25, 50)]);
  assert.deepEqual(spaet, ["ok", "spaet", "ok"]);
  const weg = urteil(p, [...anschlag(0, 50), ...anschlag(0.25, 50)]);
  assert.deepEqual(weg, ["ok", "fehlt", "ok"]);
});

test("freie Note: Tonhöhe zählt weiter (falscher Ton → falsch, richtiger → ok)", () => {
  const frei = stimme([note(0, 0.5, 50)]);
  assert.deepEqual(urteil(frei, anschlag(0, 52)), ["falsch"]);
  assert.deepEqual(urteil(frei, anschlag(0, 50)), ["ok"]);
});

test("derselbe falsche Ton über einem klingenden Ton wird nicht als Höhenfehler gewertet", () => {
  const p = stimme([note(0, 0.5, 50), note(0.125, 0.125, 57)]);
  const u = urteil(p, [...anschlag(0, 50), ...anschlag(0.125, 59)]);   // 59 statt 57, aber nur Einsatz beurteilbar
  assert.deepEqual(u, ["ok", "ok"]);
});

const analysator = (part, sr = 48000) => {
  const a = new Analysator({ sr, range: rangeFor(part) });
  a.setNoise(0.0008);
  a.deckel = rauschdeckel(part, 0.0008);   // so setzt der Viewer es beim Verbinden des Mikrofons
  a.akkorde = akkordeFuer(part);
  return a;
};
const fuettern = (a, s, sr = 48000) => { for (let i = 0; i < s.length; i += 1024) a.feed(s.subarray(i, i + 1024), i / sr); };

test("zwei Stimmen ohne Pause: das Grundrauschen steigt nicht auf den eigenen Pegel, Anschläge werden auch nach Minuten erkannt", () => {
  const SR = 48000, ev = [];
  for (let k = 0; k < 150; k++) ev.push({ t: 0.5 + k * 0.3, d: 0.28, m: [57, 62, 66][k % 3], klang: "saite" });   // Achtel über …
  for (let k = 0; k < 38; k++) ev.push({ t: 0.5 + k * 1.2, d: 1.15, m: 45 + (k % 2) * 2, klang: "saite" });        // … klingendem Bass
  const s = render(ev, { sr: SR, dauer: 47 });
  const part = stimme([...ev.map((e) => note(e.t / spw, e.d / spw, e.m))]);
  const a = analysator(part);
  assert.equal(a.deckel, 0.004, "Deckel für die Nachführung des Grundrauschens");
  fuettern(a, s);
  const spaet = a.frames.filter((f) => f.onset && f.ot > 35 && f.ot < 45).length;   // Soll: 33 Achtel im Fenster
  assert.ok(spaet >= 30, `nach 35 s nur ${spaet} von 33 Anschlägen erkannt`);
});

// Gegenprobe: ohne Überlappung wird ein Dauerbrummen, das nach dem Mikro-Check einsetzt, weiter als Rauschen nachgeführt
function mitBrummen(part, brummen) {
  const SR = 48000, s = render([], { sr: SR, dauer: 40 });
  for (let i = 5 * SR; i < s.length; i++) s[i] += brummen * Math.sin((2 * Math.PI * 100 * i) / SR);
  const a = analysator(part);
  fuettern(a, s);
  return { a, tonNach30s: a.frames.filter((f) => f.t > 30 && f.m !== null).length };
}
test("Stimme ohne Überlappung: lautes Dauerbrummen (ab 5 s) wird nachgeführt, nach 30 s keine Dauer-Tonhöhe", () => {
  const einstimmig = stimme([note(0, 0.25, 45), note(0.25, 0.25, 57), note(0.5, 0.25, 62)]);
  assert.equal(rauschdeckel(einstimmig, 0.0008), Infinity);
  const { a, tonNach30s } = mitBrummen(einstimmig, 0.03);   // rund 33 dB über dem Rauschen
  assert.equal(tonNach30s, 0, "Dauer-Tonhöhe trotz Nachführung");
  assert.ok(a.noise > 0.015, `Grundrauschen nur bis ${a.noise.toFixed(4)} nachgeführt`);
});

test("Gegenprobe zur Gegenprobe: mit Deckel (Stimme mit Überlappung) bliebe dasselbe Brummen als Ton stehen", () => {
  const { tonNach30s } = mitBrummen(arpeggio, 0.03);
  assert.ok(tonNach30s > 100, `nur ${tonNach30s} Messpunkte mit Tonhöhe: der Deckel greift nicht`);
});

test("rauschdeckel: nur Saitenstimmen mit überlappenden Noten bekommen einen Deckel (jede Stimme jedes Stücks)", () => {
  assert.equal(rauschdeckel(arpeggio, 0.0008), 0.004);
  assert.equal(rauschdeckel(arpeggio, 0.01), 0.04);
  for (const song of stuecke) for (const p of song.parts) {
    const ueberlappt = p.kind === "fretted" && p.notes.some((n) => klingtNoch(p, n));
    assert.equal(rauschdeckel(p, 0.002) === Infinity, !ueberlappt, `${song.id}/${p.id}`);
  }
});

test("Einsatz nur am Wechsel der Tonhöhe zählt bei einer Note über klingendem Ton nicht", () => {
  const p = stimme(arpeggio.notes.slice(0, 2));
  const fr = anschlag(0, 50);
  const nurTon = anschlag(0.125, 50).map((f) => (f.onset ? { ...f, ton: true } : f));
  assert.deepEqual(urteil(p, [...fr, ...nurTon]), ["ok", "fehlt"]);
});
