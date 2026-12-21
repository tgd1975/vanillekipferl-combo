// Erkennung: Tonhöhe, Einsätze und Pegel aus Abtastwerten – reine Funktionen, ohne Browser.
// Wird vom Trainer (über mikro.js) und von den Tests (node --test tests/) benutzt.

/* global SY */
// Kammerton a' in Hz: 440 (Vorgabe) oder 443, auf dem Gerät gemerkt. Gilt für Tonerkennung, Bewertung und Klang.
export const KAMMERTOENE = [440, 443];
const KT_KEY = "vk.kammerton";
export let kammerton = 440;
try { const v = +globalThis.localStorage.getItem(KT_KEY); if (KAMMERTOENE.includes(v)) kammerton = v; } catch { /* ohne Speicher: 440 */ }
export function setzeKammerton(hz) {
  kammerton = KAMMERTOENE.includes(+hz) ? +hz : 440;
  try { globalThis.localStorage.setItem(KT_KEY, String(kammerton)); } catch { /* egal */ }
  if (typeof SY !== "undefined") SY.a4 = kammerton;        // Klangerzeugung (synth.js) stimmt mit
  return kammerton;
}
export const midiToHz = (m) => kammerton * Math.pow(2, (m - 69) / 12);
export const hzToMidi = (f) => 69 + 12 * Math.log2(f / kammerton);

export function rms(buf, from = 0, to = buf.length) {
  let e = 0;
  for (let i = from; i < to; i++) e += buf[i] * buf[i];
  return Math.sqrt(e / Math.max(1, to - from));
}

export function peak(buf) {
  let p = 0;
  for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]); if (a > p) p = a; }
  return p;
}

// Fensterlänge (Abtastwerte) für eine tiefste Frequenz: mindestens vier Schwingungen (M-7)
export function windowFor(fmin, sr) {
  return Math.max(1024, Math.ceil(4 * sr / fmin / 256) * 256);
}

// Tiefpass + Dezimierung (zwei einfache Biquad-Stufen reichen für die Periodensuche)
function decimate(x, dec) {
  if (dec === 1) return x;
  const n = Math.floor(x.length / dec), y = new Float32Array(n);
  // gleitender Mittelwert über 2·dec Werte: dämpft alles oberhalb der neuen Nyquist-Grenze deutlich
  const w = 2 * dec;
  let s = 0;
  const pre = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    s += x[i]; if (i >= w) s -= x[i - w];
    pre[i] = s / Math.min(i + 1, w);
  }
  for (let i = 0; i < n; i++) y[i] = pre[i * dec + dec - 1];
  return y;
}

// YIN-Periodensuche. Liefert {f, clarity} oder null. clarity: 1 = rein periodisch, 0 = Rauschen.
export function yin(buf, sr, fmin, fmax, threshold = 0.15) {
  let dec = 1;
  while (sr / (dec * 2) >= fmax * 16 && dec < 8) dec *= 2;   // mindestens 16 Werte je Schwingung des höchsten Tons
  const x = decimate(buf, dec), rate = sr / dec;
  const tauMin = Math.max(2, Math.floor(rate / fmax));
  const tauMax = Math.min(Math.ceil(rate / fmin), Math.floor(x.length / 2) - 1);
  if (tauMax <= tauMin + 2) return null;
  const W = x.length - tauMax;
  const d = new Float32Array(tauMax + 2);
  for (let tau = 1; tau <= tauMax + 1; tau++) {
    let s = 0;
    for (let j = 0; j < W; j++) { const v = x[j] - x[j + tau]; s += v * v; }
    d[tau] = s;
  }
  const cm = new Float32Array(tauMax + 2); cm[0] = 1;
  let run = 0;
  for (let tau = 1; tau <= tauMax + 1; tau++) { run += d[tau]; cm[tau] = run ? d[tau] * tau / run : 1; }
  let best = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (cm[tau] < threshold) {
      while (tau + 1 <= tauMax && cm[tau + 1] < cm[tau]) tau++;
      best = tau; break;
    }
  }
  if (best < 0) {
    // kein Wert unter der Schwelle: globales Minimum, wenn es halbwegs deutlich ist
    let mv = 1;
    for (let tau = tauMin; tau <= tauMax; tau++) if (cm[tau] < mv) { mv = cm[tau]; best = tau; }
    if (mv > 0.35) return null;
  }
  const a = cm[best - 1], b = cm[best], c = cm[best + 1];
  const den = a - 2 * b + c;
  const shift = den > 0 ? clamp((a - c) / (2 * den), -1, 1) : 0;
  return { f: rate / (best + shift), clarity: clamp(1 - b, 0, 1) };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Tonbereich einer Stimme: ±1 Oktave um den Umfang (Oktavfehler bleiben so erkennbar)
export function rangeFor(part) {
  if (!part || part.kind === "shaker" || part.kind === "keys") return null;
  const ms = part.notes.map((n) => n.m);
  const lo = Math.min(...ms), hi = Math.max(...ms);
  // Saiteninstrumente klingen nie tiefer als ihre tiefste leere Saite
  const floor = part.strings ? Math.min(...part.strings.map((s) => s.m)) : lo - 12;
  return { fmin: Math.max(30, midiToHz(Math.max(lo - 12, floor)) * 0.95), fmax: midiToHz(hi + 12) * 1.05 };
}

/* Laufende Auswertung eines Mikrofon-Signals.
 * feed(samples, t0) mit t0 = Zeit (Sekunden) des ersten Abtastwerts.
 * Alle `hop` Sekunden entsteht ein Messpunkt {t, rms, m (MIDI, Kommazahl) | null, clarity, onset, ton}
 * (ton: der Einsatz wurde nur am Wechsel der Tonhöhe erkannt, nicht am Pegelsprung).
 * t ist die Mitte des jüngsten Teils des Fensters (Einsätze werden so nicht zu spät datiert).
 * gate: Schwelle für Einsätze, tonGate: Schwelle für die Tonhöhensuche (beide aus dem gemessenen Grundrauschen, siehe setNoise),
 * hoerGate: die Schwelle für „ich höre dich“ (Ampel, Pegelbalken).
 */
export class Analysator {
  constructor({ sr, range = null, hop = 0.02, onFrame = null } = {}) {
    this.sr = sr;
    this.hop = hop;
    this.onFrame = onFrame;
    this.setRange(range);
    this.noise = 0.002;          // Grundrauschen (RMS), wird laufend nachgeführt
    this.deckel = Infinity;      // höchstens so hoch darf das Grundrauschen steigen (Gesangstrainer: lange gehaltene Töne)
    this.lastOnset = -1;
    this.slow = 0; this.hist = [0, 0, 0];
    this.quiet = []; this.lang = []; this.nFrames = 0;   // Pegel der letzten 5 s ohne Tonhöhe und der letzten 20 s (Grundrauschen)
    this.prevM = null; this.stableM = null;
    this.frames = [];
  }

  setRange(range) {
    this.range = range;
    const fmin = range ? range.fmin : 80;
    this.win = Math.min(windowFor(Math.max(fmin, 30), this.sr), 16384);
    this.shortN = Math.round(0.02 * this.sr);
    this.win = Math.max(this.win, this.shortN);
    this.buf = new Float32Array(this.win);
    this.filled = 0;
    this.pos = 0;                 // Schreibposition im Ringpuffer
    this.hopN = Math.round(this.hop * this.sr);
    this.sinceHop = 0;
    this.lin = new Float32Array(this.win);
  }

  setNoise(n) { this.noise = Math.max(1e-5, n); }
  // Schwelle für Einsätze („da wird etwas angeschlagen“): deutlich über dem Grundrauschen
  get gate() { return Math.max(this.noise * 2.5, 0.0008); }
  // Schwelle für die Tonhöhensuche: näher am Rauschen, weil Rauschen selbst bei der Periodensuche durchfällt (keine
  // Periode) – so zählen auch leise gesungene Töne, die nur wenige dB über dem Rauschen liegen
  get tonGate() { return Math.max(this.noise * 1.6, 0.0005); }
  // Schwelle für „ich höre dich“ (Ampel, Pegelbalken): mit Tonhöhensuche deren Schwelle, sonst die der Einsätze
  get hoerGate() { return this.range ? this.tonGate : this.gate; }

  feed(samples, t0) {
    const out = [];
    for (let i = 0; i < samples.length; i++) {
      this.buf[this.pos] = samples[i];
      this.pos = (this.pos + 1) % this.win;
      if (this.filled < this.win) this.filled++;
      if (++this.sinceHop >= this.hopN) {
        this.sinceHop = 0;
        const t = t0 + (i + 1) / this.sr;
        const fr = this.measure(t);
        out.push(fr);
        this.frames.push(fr);
        if (this.onFrame) this.onFrame(fr);
      }
    }
    return out;
  }

  measure(tEnd) {
    // Ringpuffer linearisieren (ältester Wert zuerst)
    const w = this.win, lin = this.lin;
    for (let k = 0; k < w; k++) lin[k] = this.buf[(this.pos + k) % w];
    const short = rms(lin, w - this.shortN, w);
    // Grundrauschen: folgt leiseren Stellen sofort (digitale Stille – ein stummes Gerät – zählt nie, sie sagt nichts über
    // das Rauschen); steigt nur, wenn es lange nirgends leiser war (siehe unten)
    const still = short < 1e-6;
    if (!still && short < this.noise) this.noise = this.noise * 0.7 + short * 0.3;
    // Einsatz: kurzer Pegel springt deutlich über den gleitenden Schnitt oder über den Wert von vor 40 ms
    const before = this.hist[this.hist.length - 2];
    const tShort = tEnd - this.shortN / this.sr / 2;
    const onsetCand = short > this.gate * 2 && (short > this.slow * 1.8 || short > before * 1.45) &&
      tShort - this.lastOnset > 0.09;
    this.slow = this.slow * 0.85 + short * 0.15;
    this.hist.push(short); this.hist.shift();
    let m = null, clarity = 0;
    const voicedWin = this.filled >= w ? rms(lin, w - Math.min(w, Math.round(0.05 * this.sr)), w) : 0;
    if (this.range && voicedWin > this.tonGate) {
      const r = yin(lin, this.sr, this.range.fmin, this.range.fmax);
      if (r) { m = hzToMidi(r.f); clarity = r.clarity; }
    }
    // Das Grundrauschen steigt nur, wenn es lange nirgends leiser war (sonst würde lautes Dauerspiel die Schwelle über das
    // Spiel selbst heben): Messpunkte ohne Tonhöhe zählen dafür nach 5 s (mindestens 25 solche im Fenster), solche mit
    // Tonhöhe erst nach 20 s – ein gehaltener oder gebundener Ton ist kein Rauschen, ein Brummen, das bleibt, schon.
    this.quiet.push(m !== null || still ? Infinity : short); if (this.quiet.length > 250) this.quiet.shift();
    this.lang.push(still ? Infinity : short); if (this.lang.length > 1000) this.lang.shift();
    if (++this.nFrames % 25 === 0 && this.quiet.length === 250) {
      let lo = Infinity, n = 0;
      for (const q of this.quiet) if (q !== Infinity) { n++; if (q < lo) lo = q; }
      if (n < 25) { lo = Infinity; if (this.lang.length === 1000) for (const q of this.lang) if (q < lo) lo = q; }
      if (lo !== Infinity && lo > this.noise) this.noise = Math.min(this.deckel, this.noise + (lo - this.noise) * 0.1);
    }
    // Einsatz auch bei Tonwechsel ohne Pegelsprung (gebundene Töne, Gesang). Der neue Ton setzt sich im
    // Tonhöhen-Fenster durch, wenn er etwa die Hälfte davon füllt – so weit zurück wird er datiert.
    let onset = onsetCand, ot = onsetCand ? tShort : null, ton = false;
    const tPitch = tEnd - w / this.sr / 2;
    if (!onset && m !== null && this.stableM !== null && Math.abs(m - this.stableM) > 0.6 &&
        this.prevM !== null && Math.abs(m - this.prevM) < 0.3 && tPitch - this.lastOnset > 0.12) { onset = true; ot = tPitch; ton = true; }
    if (m !== null && this.prevM !== null && Math.abs(m - this.prevM) < 0.3) this.stableM = m;
    if (m === null && short < this.tonGate) this.stableM = null;
    this.prevM = m;
    if (onset) this.lastOnset = ot;
    // t: Mitte des Tonhöhen-Fensters (dort gilt die gemessene Tonhöhe), ot: Zeitpunkt des Einsatzes
    return { t: m !== null ? tPitch : tShort, tl: tShort, rms: short, m, clarity, onset, ot, ton };
  }
}

// Grundrauschen aus einer Messreihe (RMS-Werte): unteres Zehntel
export function noiseFloor(values) {
  const v = [...values].sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length * 0.1)] : 0.002;
}

// Digitale Stille: das Gerät liefert (fast) nur Nullen – stummgeschaltet oder tot
export const isDigitalSilence = (peakValue) => peakValue < 1e-6;

// Medianwert
export function median(a) {
  if (!a.length) return null;
  const b = [...a].sort((x, y) => x - y), i = b.length >> 1;
  return b.length % 2 ? b[i] : (b[i - 1] + b[i]) / 2;
}

/* Einsätze den Klicks zuordnen (Mikro-Check Schritt 4): je Klick der erste Einsatz, der von 0,15 s davor bis 0,45 s
 * danach liegt (Klick-Zeit und Einsatz-Zeit müssen auf derselben Uhr stehen). Liefert je Klick den Abstand
 * (Einsatz minus Klick, Sekunden) oder null. */
export function klickZuordnung(klicks, einsaetze, { vor = 0.15, nach = 0.45 } = {}) {
  return klicks.map((t) => {
    const o = einsaetze.find((x) => x > t - vor && x < t + nach);
    return o === undefined ? null : o - t;
  });
}

// Abstand jedes Einsatzes zum nächsten Klick (für die Fehlersuche, wenn nichts zugeordnet werden konnte)
export function naechsterKlick(klicks, einsaetze) {
  return einsaetze.map((o) => klicks.reduce((b, t) => (Math.abs(o - t) < Math.abs(b) ? o - t : b), Infinity));
}

/* Zwei Audio-Uhren abgleichen (Firefox: eigener Kontext fürs Mikrofon, siehe mikro.js). Jeder Block liefert eine
 * Messung „Haupt-Uhr minus Mikro-Uhr“; die einzelne Messung schwankt (currentTime springt in Schritten und wird auf
 * den beiden Kontexten nicht im selben Augenblick aktualisiert). Der Median der letzten Messungen ist ruhig. */
export class Uhrabgleich {
  constructor(n = 40) { this.n = n; this.werte = []; }
  add(abstand) {
    this.werte.push(abstand); if (this.werte.length > this.n) this.werte.shift();
    return median(this.werte);
  }
}

/* Abweichung eines gehörten Tons vom Ziel in Halbtönen (Kommazahl). oktavfrei: auf ±6 Halbtöne gefaltet
 * (Gesang: eine Oktave höher oder tiefer zählt). */
export function tonAbweichung(m, ziel, oktavfrei = false) {
  const d = m - ziel;
  return oktavfrei ? ((((d + 6) % 12) + 12) % 12) - 6 : d;
}
