// Künstliche Aufnahmen für die Tests: Gesang, gezupfte Saiten, E-Bass ohne Grundton, Schüttelei, Rauschen.
import { midiToHz } from "../docs/js/erkennung.js";

// deterministischer Zufall (Tests sollen bei jedem Lauf gleich ausgehen)
export function zufall(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/* render(events, {sr, dauer, rauschen}) – events: [{t, d, m, klang}] in Sekunden */
export function render(events, { sr = 48000, dauer, rauschen = 0.0005, seed = 7 } = {}) {
  const len = Math.ceil((dauer ?? Math.max(...events.map((e) => e.t + e.d)) + 0.5) * sr);
  const out = new Float32Array(len);
  const rnd = zufall(seed);
  for (const e of events) addEvent(out, sr, e, rnd);
  for (let i = 0; i < len; i++) out[i] += (rnd() * 2 - 1) * rauschen * 1.7;
  return out;
}

function addEvent(out, sr, e, rnd) {
  const i0 = Math.max(0, Math.round(e.t * sr));
  const amp = e.amp ?? 0.25;
  if (e.klang === "schuettel") {
    const n = Math.round(0.12 * sr);
    let prev = 0;
    for (let k = 0; k < n && i0 + k < out.length; k++) {
      const env = Math.min(1, k / (0.004 * sr)) * Math.exp(-k / (0.03 * sr));
      const w = rnd() * 2 - 1, hp = w - prev; prev = w;        // grob hochpassgefiltert
      out[i0 + k] += hp * env * amp;
    }
    return;
  }
  const f = midiToHz(e.m + (e.verstimmt || 0) / 100);
  let harm, ausklingen, attack, halten;
  if (e.klang === "stimme") { harm = [1, 0.35, 0.2, 0.08]; ausklingen = null; attack = 0.06; halten = true; }
  else if (e.klang === "saite") { harm = [1, 0.5, 0.33, 0.25, 0.2, 0.16]; ausklingen = 0.45; attack = 0.003; halten = false; }
  else if (e.klang === "bass") { harm = [0.08, 0.6, 0.45, 0.3, 0.2]; ausklingen = 0.8; attack = 0.005; halten = false; } // Grundton fast weg (kleines Mikrofon)
  else { harm = [1, 0.4, 0.2]; ausklingen = 0.6; attack = 0.005; halten = false; }       // Klavier
  const n = Math.round((halten ? e.d : e.d + 0.3) * sr);
  const vib = e.klang === "stimme" ? 0.004 : 0;   // ±7 Cent Vibrato
  let ph = 0;
  for (let k = 0; k < n && i0 + k < out.length; k++) {
    const t = k / sr;
    let env = Math.min(1, t / attack);
    if (ausklingen) env *= Math.exp(-t / ausklingen);
    if (halten) env *= Math.min(1, (e.d - t) / 0.05);
    if (!halten && t > e.d) env *= Math.max(0, 1 - (t - e.d) / 0.05);   // abgedämpft beim nächsten Ton
    ph += 2 * Math.PI * f * (1 + vib * Math.sin(2 * Math.PI * 5.5 * t)) / sr;
    let v = 0;
    for (let h = 0; h < harm.length; h++) v += harm[h] * Math.sin((h + 1) * ph);
    out[i0 + k] += v * env * amp;
  }
}

export const klangFuer = (part) => part.kind === "voice" ? "stimme" : part.id === "e-bass" ? "bass"
  : part.kind === "fretted" ? "saite" : part.kind === "shaker" ? "schuettel" : "klavier";
