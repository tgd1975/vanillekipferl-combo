// Künstliche Aufnahmen für die Tests: Gesang, gezupfte Saiten, E-Bass ohne Grundton, Schüttelei, Rauschen.
import { midiToHz } from "../docs/js/erkennung.js";

// deterministischer Zufall (Tests sollen bei jedem Lauf gleich ausgehen)
export function zufall(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/* render(events, {sr, dauer, rauschen}) – events: [{t, d, m, klang}] in Sekunden. Gezupftes und Klavier werden beim Ende (d)
 * in 0,05 s abgedämpft; `daempfen`: so lange stattdessen (langsames Abdämpfen), `ring`: gar nicht, sie klingen noch so viele
 * Sekunden aus (liegengelassene Saite). */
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
  else if (e.klang === "zunge") { harm = [1, 0.8, 0.55, 0.4, 0.3, 0.22, 0.16, 0.12]; ausklingen = null; attack = 0.04; halten = true; }   // Mundharmonika: Zunge, gehaltener Ton, kein Vibrato
  else if (e.klang === "saite") { harm = [1, 0.5, 0.33, 0.25, 0.2, 0.16]; ausklingen = e.ausklingen ?? 0.45; attack = 0.003; halten = false; }
  else if (e.klang === "bass") { harm = [0.08, 0.6, 0.45, 0.3, 0.2]; ausklingen = 0.8; attack = 0.005; halten = false; } // Grundton fast weg (kleines Mikrofon)
  else { harm = [1, 0.4, 0.2]; ausklingen = 0.6; attack = 0.005; halten = false; }       // Klavier
  const n = Math.round((halten ? e.d : e.d + Math.max(0.3, e.ring ?? 0)) * sr);
  const vib = e.klang === "stimme" ? 0.004 : 0;   // ±7 Cent Vibrato
  let ph = 0;
  for (let k = 0; k < n && i0 + k < out.length; k++) {
    const t = k / sr;
    let env = Math.min(1, t / attack);
    if (ausklingen) env *= Math.exp(-t / ausklingen);
    if (halten) env *= Math.min(1, (e.d - t) / 0.05);
    if (!halten && !e.ring && t > e.d) env *= Math.max(0, 1 - (t - e.d) / (e.daempfen ?? 0.05));   // abgedämpft beim nächsten Ton
    ph += 2 * Math.PI * f * (1 + vib * Math.sin(2 * Math.PI * 5.5 * t)) / sr;
    let v = 0;
    for (let h = 0; h < harm.length; h++) v += harm[h] * Math.sin((h + 1) * ph);
    out[i0 + k] += v * env * amp;
  }
}

export const klangFuer = (part) => part.kind === "voice" ? "stimme" : part.kind === "harmonica" ? "zunge" : part.role === "bass" ? "bass"
  : part.kind === "fretted" ? "saite" : part.kind === "shaker" ? "schuettel" : "klavier";

/* Gesang einer Stimme mit Formant (um 600 Hz) und Vibrato, Takt für Takt wie im Lied – für die Tests mit leisem Gesang.
 * part: Stimme aus dem Lied-JSON, spw: Sekunden je ganzer Note, bis: Songzeit (ganze Noten), bis zu der gesungen wird,
 * legato: ohne Lücke (gebunden) statt je Note an- und abschwellend, hp: Hochpass 2. Ordnung in Hz (kleines Mikrofon),
 * wiederholen: so oft hintereinander (für lange Aufnahmen). Liefert Abtastwerte ohne Rauschen, Pegel beliebig. */
export function gesang(part, { sr = 48000, spw, bis, legato = false, hp = 0, wiederholen = 1 } = {}) {
  const noten = part.notes.filter((n) => n.t < bis);
  const ende = Math.max(...noten.map((n) => n.t + n.d));
  const len = Math.ceil(ende * spw * sr * wiederholen + sr), x = new Float32Array(len);
  for (let w = 0; w < wiederholen; w++) {
    for (const n of noten) {
      const f = midiToHz(n.m), i0 = Math.round((n.t + w * ende) * spw * sr), N = Math.round(n.d * spw * sr);
      let ph = 0;
      for (let k = 0; k < N; k++) {
        const t = k / sr;
        const env = legato ? 1 : Math.min(1, t / 0.06) * Math.min(1, (n.d * spw - t) / 0.05);
        ph += 2 * Math.PI * f * (1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t)) / sr;
        let v = 0;
        for (let h = 1; h <= 12; h++) v += Math.sin(h * ph) / h * (1 + 1.5 * Math.exp(-(((h * f - 600) / 250) ** 2)));
        x[i0 + k] += v * env;
      }
    }
  }
  return hp ? hochpass(x, hp, sr) : x;
}

// Hochpass 2. Ordnung (Butterworth), wie ein kleines Handymikrofon
export function hochpass(x, fc, sr = 48000) {
  const w0 = 2 * Math.PI * fc / sr, c = Math.cos(w0), al = Math.sin(w0) / Math.SQRT2, a0 = 1 + al;
  const b0 = (1 + c) / 2 / a0, b1 = -(1 + c) / a0, b2 = b0, a1 = -2 * c / a0, a2 = (1 - al) / a0;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

/* Signal auf einen Abstand (dB, RMS über die klingenden Teile) über weißes Rauschen mit RMS `rauschen` bringen (Standard −60 dBFS).
 * Das Rauschen läuft über die ganze Länge; stille Stellen des Signals bleiben nur Rauschen. */
export function ueberRauschen(x, { abstandDb, rauschen = 0.001, seed = 7 } = {}) {
  let e = 0, c = 0; for (const v of x) if (v !== 0) { e += v * v; c++; }
  const g = rauschen * 10 ** (abstandDb / 20) / Math.sqrt(e / c), rnd = zufall(seed);
  return x.map((v) => v * g + (rnd() * 2 - 1) * rauschen * Math.sqrt(3));
}

// Weißes Rauschen mit RMS `rauschen`; `form(i, r)` darf es pro Abtastwert verändern (r in −1…1)
export function rauschen(n, { rauschen = 0.001, seed = 3, form = (i, r) => r } = {}) {
  const rnd = zufall(seed), y = new Float32Array(n);
  for (let i = 0; i < n; i++) y[i] = form(i, (rnd() * 2 - 1) * rauschen * Math.sqrt(3));
  return y;
}
