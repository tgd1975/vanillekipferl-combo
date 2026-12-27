// Gemeinsames der Rhythmus-Tests (rhythmus*.test.mjs, auf mehrere Dateien verteilt, damit sie gleichzeitig laufen): die
// erfundene Tonfolge mit Pausen, die künstliche Aufnahme (tests/klang.mjs) und ihre Bewertung.
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { bewerte, rauschdeckel, flussFuer, akkordeFuer } from "../docs/js/bewertung.js";
import { render, klangFuer } from "./klang.mjs";

export const SR = 48000, SPW = 2.4, BEAT = 0.25;       // ♩ = 100: Viertel 0,6 s, halbe Note 1,2 s
export const saiten = [[1, "e", 64], [2, "h", 59], [3, "G", 55], [4, "D", 50], [5, "A", 45], [6, "E", 40]].map(([n, name, m]) => ({ n, name, m }));

// [t, d, m] in ganzen Noten: drei Viertel, Viertelpause, Halbe, zwei Viertel, ganze Note, zwei Viertel, Achtelpause, Halbe,
// Viertelpause, zwei Viertel
export const STUECK = [[0, .25, 60], [.25, .25, 62], [.5, .25, 64], [1, .5, 65], [1.5, .25, 67], [1.75, .25, 64], [2, 1, 62],
  [3, .25, 60], [3.25, .25, 64], [3.625, .5, 67], [4.375, .25, 64], [4.625, .25, 60]];
export const PAUSEN = [[.75, 1], [3.5, 3.625], [4.125, 4.375]];
export const LAENGE = 4.875;
export const GANZE = 6, NACH_PAUSE = 3, VOR_PAUSE = 2;

export function stimme(kind, noten = STUECK) {
  const notes = noten.map(([t, d, m]) => ({ t, d, m: kind === "shaker" ? 60 : m, s: 2, f: 1, hole: 4 }));
  return { id: "x", name: "X", kind, role: "melodie", notes, strings: kind === "fretted" ? saiten : undefined };
}

/* Spielen: versatz (s) für alle; je Note (fehler[i]): weg, spaet (s, negativ = früher), cent, halbtoene, laenger (s, Ton hält
 * länger), ring, daempfen. Was früher kommt, kürzt den Ton davor. zusatz: weitere Ereignisse, noise: Geräusch dazumischen. */
export function aufnehmen(part, { versatz = 0, fehler = {}, zusatz = [], noise = null, spw = SPW } = {}) {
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
  a.setNoise(0.0008); a.deckel = rauschdeckel(part, 0.0008); a.fluss = flussFuer(part); a.akkorde = akkordeFuer(part);
  for (let i = 0; i < s.length; i += 1024) a.feed(s.subarray(i, i + 1024), i / SR);
  return a.frames;
}
export const werten = (part, frames, opt = {}) => bewerte(part, frames, { spw: opt.spw || SPW, beatLength: BEAT, barLength: 1, laenge: LAENGE,
  zuSong: (t) => (t - 1) / (opt.spw || SPW), ...opt });
export const lauf = (part, opt = {}, wert = {}) => werten(part, aufnehmen(part, opt), { ...wert, ...(opt.spw ? { spw: opt.spw } : {}) });
export const sagt = (r) => r.noten.map((x, i) => `${i + 1}:${x.urteil}/${x.stufe}`).join(" ") + " | Pausen " + r.pausen.map((p) => p.stufe || p.grund).join(",");
export const stufen = (r) => r.noten.map((x) => x.stufe);
export const pausen = (r) => r.pausen.map((p) => p.stufe);
export const TONHOEHE = (kind) => kind === "voice" || kind === "fretted";
