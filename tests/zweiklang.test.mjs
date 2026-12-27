// Zugleich gezupfte Töne einer Saitenstimme (Bass und Melodie, Akkorde; Konzept trainer.md, 6.3): ein Anschlag, jeder der Töne
// zählt. Die Periodensuche liefert dafür oft nichts oder einen Unterton, darum bestimmt der Analysator die Töne je Anschlag
// (anschlagToene, akkordeFuer). Die Noten hier sind erfunden – keine aus einem Stück.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Analysator, rangeFor, anschlagToene, midiToHz } from "../docs/js/erkennung.js";
import { bewerte, zielNoten, rauschdeckel, flussFuer, akkordeFuer, akkordTon } from "../docs/js/bewertung.js";
import { render, zufall } from "./klang.mjs";

const SR = 48000;
// wie tools/lied.py (mark_chord_tones): der tiefste Ton trägt die anderen als "alt", diese sind "x" und werden nicht einzeln gewertet
const note = (t, d, ...toene) => toene.sort((a, b) => a - b).map((m, i) => ({
  t, d, m, s: 1, f: 0, ...(i === 0 && toene.length > 1 && { alt: toene.slice(1) }), ...(i > 0 && { x: 1 }),
}));
const STIMME = {
  id: "g", name: "Gitarre", kind: "fretted", role: "uebrige", noGrip: true,
  strings: [{ n: 1, name: "e", m: 64 }, { n: 6, name: "E", m: 40 }],
  notes: [
    note(0, 0.25, 48, 64), note(0.25, 0.25, 67), note(0.5, 0.25, 43, 71),
    note(0.75, 0.25, 45, 60, 69), note(1, 0.25, 62), note(1.25, 0.25, 40, 68),
    note(1.5, 0.25, 41, 72), note(1.75, 0.25, 55), note(2, 0.25, 47, 62, 67),
    note(2.25, 0.25, 50, 66), note(2.5, 0.25, 59), note(2.75, 0.25, 40, 69),
    note(3, 0.25, 46, 65), note(3.25, 0.25, 53), note(3.5, 0.5, 48, 55, 64, 72),
  ].flat(),
};
const LAENGE = 4;
const ZIEL = zielNoten(STIMME);
const ZWEI = ZIEL.map((n, i) => i).filter((i) => ZIEL[i].alt);

/* Ein Durchlauf. je(n) für die Zweiklänge: {weg, spaet (s), halbtoene, nur: "bass" | "oben"}; ring: die Saiten klingen aus,
 * statt beim nächsten Ton abgedämpft zu werden (Sekunden). */
function durchlauf({ tempo = 45, je = () => ({}), welche = ZWEI, ring = 0 } = {}) {
  const spw = 60 / tempo / 0.25, rnd = zufall(3), ev = [];
  ZIEL.forEach((n, i) => {
    const f = welche.includes(i) ? je(n) : {};
    if (f.weg) return;
    const t0 = n.t * spw + 0.5 + (rnd() * 2 - 1) * 0.03 + (f.spaet || 0), d = n.d * spw - (f.spaet || 0);
    for (const o of STIMME.notes.filter((o) => o.t === n.t)) {
      if (f.nur === "bass" && o.m !== n.m) continue;
      if (f.nur === "oben" && o.m === n.m) continue;
      ev.push({ t: t0, d: d * 0.95, m: o.m + (f.halbtoene || 0), klang: "saite", ring: ring || undefined });
    }
  });
  const s = render(ev, { sr: SR, dauer: LAENGE * spw + 1.5 });
  const a = new Analysator({ sr: SR, range: rangeFor(STIMME) });
  a.setNoise(0.0008);
  a.deckel = rauschdeckel(STIMME, 0.0008);   // wie im Viewer
  a.fluss = flussFuer(STIMME);
  a.akkorde = akkordeFuer(STIMME);
  for (let i = 0; i < s.length; i += 1024) a.feed(s.subarray(i, i + 1024), i / SR);
  return bewerte(STIMME, a.frames, { spw, barLength: 0.75, zuSong: (t) => (t - 0.5) / spw });
}
const kurz = (r, i) => `${ZIEL[i].m}+${ZIEL[i].alt} bei ${ZIEL[i].t}: ${r.noten[i].urteil} ${r.noten[i].cents} (${r.noten[i].hinweis})`;
const alle = (r, pruefe) => { for (const i of ZWEI) assert.ok(pruefe(r.noten[i], ZIEL[i]), kurz(r, i)); };
// jeder dritte Zweiklang: die Nachbarn bleiben richtig
const EINIGE = ZWEI.filter((i, k) => k % 3 === 1);
const einige = (r, pruefe) => { for (const i of EINIGE) assert.ok(pruefe(r.noten[i]), kurz(r, i)); };

test("Töne eines Anschlags: zwei zugleich angeschlagene Töne werden beide genannt, was nur nachklingt nicht", () => {
  const sinus = (hz, amp) => Float32Array.from({ length: 10000 }, (_, i) => hz.reduce((x, f) => x + amp * Math.sin(2 * Math.PI * f * i / SR), 0));
  const davor = sinus([midiToHz(62)], 0.2);                                        // klingt schon
  const danach = sinus([midiToHz(62), midiToHz(40), midiToHz(69)], 0.2);           // E und a' kommen dazu
  const { grund } = anschlagToene(danach, davor, SR, 75, 1200);
  assert.deepEqual(grund.map((m) => Math.round(m * 10) / 10), [40, 69]);
  assert.equal(akkordTon({ grund }, { m: 40, alt: [69] }).tm, 40, "bei Gleichstand der tiefste Ton der Note");
  assert.ok(Math.abs(akkordTon({ grund: [71] }, { m: 40, alt: [69] }).d - 2) < 1e-9);
  assert.equal(akkordTon({ grund: [] }, { m: 40, alt: [69] }), null);
});

test("akkordeFuer: nur Saitenstimmen mit Zweiklängen, nicht der E-Bass", () => {
  assert.equal(akkordeFuer(STIMME), true);
  assert.equal(akkordeFuer({ ...STIMME, role: "bass" }), false);
  assert.equal(akkordeFuer({ ...STIMME, kind: "voice" }), false);
  assert.equal(akkordeFuer({ ...STIMME, notes: note(0, 0.25, 48) }), false);
});

test("Zweiklänge fehlerfrei: alle richtig, abgedämpft und nachklingend, in zwei Tempi", () => {
  for (const tempo of [45, 90]) {
    for (const ring of [0, 2]) {
      const r = durchlauf({ tempo, ring });
      alle(r, (x) => x.urteil === "ok" && x.ton === "ok");
      // die einzelnen Töne dazwischen nur abgedämpft: über nachklingenden Saiten verhört sich die Periodensuche auch so
      if (!ring) assert.ok(r.summary.pct >= 95, `tempo ${tempo}: ${r.summary.text}`);
    }
  }
});

test("Zweiklänge: jeder Ton zählt – nur der Bass oder nur die Töne darüber sind richtig", () => {
  for (const nur of ["bass", "oben"]) alle(durchlauf({ je: () => ({ nur }) }), (x) => x.urteil === "ok");
});

test("Zweiklänge: alle Töne daneben heißt „falsch“, mit dem Abstand", () => {
  for (const halbtoene of [2, -1]) {
    const r = durchlauf({ welche: EINIGE, je: () => ({ halbtoene }) });
    einige(r, (x) => x.urteil === "falsch" && Math.abs(x.cents - 100 * halbtoene) < 30);
    einige(r, (x) => /gehört – gemeint ist/.test(x.hinweis));
  }
});

test("Zweiklänge: ein ausgelassener Anschlag heißt „fehlt“, auch wenn der vorige noch klingt", () => {
  for (const ring of [0, 2]) einige(durchlauf({ welche: EINIGE, ring, je: () => ({ weg: true }) }), (x) => x.urteil === "fehlt");
});

test("Zweiklänge: ein später Anschlag heißt „zu spät“, auch weit daneben", () => {
  einige(durchlauf({ welche: EINIGE, je: () => ({ spaet: 0.26 }) }), (x) => x.urteil === "spaet" && x.ton === "ok");
  // außerhalb des Suchfensters der Note (0,3 s): gefunden wird er beim Nachholen, an seinen Tönen
  const i = EINIGE[1], r = durchlauf({ welche: [i], je: () => ({ spaet: 0.6 }) });
  assert.equal(r.noten[i].urteil, "spaet", kurz(r, i));
  assert.equal(r.noten[i].ton, "ok", kurz(r, i));
});

// Ein schnelles Arpeggio, dessen Töne auch in Zweiklängen vorkommen, die anderswo im Stück stehen: in einem Abschnitt nach dem
// Anschlag liegen dann zwei davon (der nächste Ton steckt schon darin). Als Zweiklang zählt ein Einsatz aber nur, wo laut Noten
// einer steht – sonst fiele der richtige Anschlag danach weg.
function arpeggio(figur, zwei) {
  const notes = [...note(0, 0.25, ...zwei[0]), ...note(0.25, 0.25, ...zwei[1])];
  [45, 40, 45, 41].forEach((bass, k) => {
    const t = 0.5 + k * 0.5;
    notes.push(...note(t, 0.5, bass), ...figur.flatMap((m, i) => note(t + (i + 1) / 16, 1 / 16, m)));
  });
  return { ...STIMME, notes };
}

test("Zweiklänge: Töne eines anderswo stehenden Zweiklangs stören die Einzeltöne eines schnellen Arpeggios nicht", () => {
  for (const [figur, zwei, tempo, seed] of [
    [[64, 69, 72, 76, 72, 69, 64], [[64, 69], [69, 72]], 70, 1],
    [[57, 60, 64, 69, 64, 60, 57], [[64, 69], [69, 72]], 100, 1],
    [[52, 59, 64, 67, 71, 67, 64], [[59, 64], [64, 67]], 70, 3],
  ]) {
    const p = arpeggio(figur, zwei), spw = 60 / tempo / 0.25, rnd = zufall(seed), ev = [];
    for (const n of zielNoten(p)) {
      const t0 = n.t * spw + 0.5 + (rnd() * 2 - 1) * 0.03;
      for (const o of p.notes.filter((o) => o.t === n.t)) ev.push({ t: t0, d: n.d * spw * 0.95, m: o.m, klang: "saite", ring: 2 });
    }
    const s = render(ev, { sr: SR, dauer: 2.5 * spw + 1.5 });
    const urteile = (akkorde) => {
      const a = new Analysator({ sr: SR, range: rangeFor(p) });
      a.setNoise(0.0008);
      a.deckel = rauschdeckel(p, 0.0008);
      a.fluss = flussFuer(p);
      a.akkorde = akkorde;
      for (let i = 0; i < s.length; i += 1024) a.feed(s.subarray(i, i + 1024), i / SR);
      return bewerte(p, a.frames, { spw, barLength: 0.5, zuSong: (t) => (t - 0.5) / spw }).noten;
    };
    const ohne = urteile(false), mit = urteile(akkordeFuer(p));
    const schlechter = mit.filter((r, i) => !r.n.alt && r.stufe !== "ok" && ohne[i].stufe === "ok").map((r) => `t=${r.n.t} ${r.urteil}`);
    assert.deepEqual(schlechter, [], `tempo ${tempo}, ${figur.join(" ")}`);
  }
});
