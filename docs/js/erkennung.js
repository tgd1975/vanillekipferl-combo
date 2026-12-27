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
  // Saiteninstrumente klingen nie tiefer als ihre tiefste leere Saite, die Mundharmonika (`range` im JSON: tiefster und höchster Ton
  // des Instruments) weder tiefer noch höher als ihr Umfang
  const floor = part.strings ? Math.min(...part.strings.map((s) => s.m)) : part.range ? part.range[0] : lo - 12;
  const top = part.range ? Math.min(hi + 12, part.range[1]) : hi + 12;
  return { fmin: Math.max(30, midiToHz(Math.max(lo - 12, floor)) * 0.95), fmax: midiToHz(top) * 1.05 };
}

// Schnelle Fourier-Transformation (Radix 2, in place) für den spektralen Fluss des Analysators
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {               // Bitumkehr
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const a = re[i]; re[i] = re[j]; re[j] = a; const b = im[i]; im[i] = im[j]; im[j] = b; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang), h = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < h; k++) {
        const a = i + k, b = a + h;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

/* Die Töne eines Anschlags (Analysator.akkorde, Saitenstimmen mit Zweiklängen und Akkorden). Warum: die Periodensuche liefert
 * einen Ton je Messpunkt. Zupft jemand Bass und Melodie zugleich, hat die Summe keine gemeinsame Periode – sie findet nichts
 * oder einen Unterton (E mit a' wird als F gelesen). Hier wird stattdessen das Spektrum kurz nach dem Anschlag mit dem kurz
 * davor verglichen: was neu dazugekommen ist, sind die angeschlagenen Saiten (was nachklingt, wird nicht lauter).
 * nach, vor: gleich lange Abschnitte der Aufnahme. Liefert {grund, kraft}: `grund` als MIDI-Kommazahlen die deutlichen neuen
 * Spitzen des Spektrums, die kein Oberton einer tieferen sind (die Töne selbst; die Oktave über einem Basston fällt damit weg – in der
 * Bewertung zählt jeder Ton des Zweiklangs, der tiefere genügt). Zwei Töne, die weniger als rund 10 Hz auseinanderliegen,
 * werden nicht getrennt; ein Ton, dessen Grundton das Mikrofon nicht liefert, erscheint als sein zweiter Teilton. `kraft`: die
 * Summe des Neuen dieser Spitzen – daran erkennt die Bewertung unter mehreren Einsätzen den eigentlichen Anschlag. */
// Abschnitt nach dem Anschlag (Sekunden ab ot) und Ende des gleich langen davor; so lange hält der Speicher die Aufnahme
const AKKORD_AB = 0.015, AKKORD_BIS = 0.225, AKKORD_VOR = 0.02, AKKORD_SPEICHER = 0.6;
const AKKORD_N = 16384;          // Länge der Transformation (mit Nullen aufgefüllt, feine Frequenzschritte)
const AKKORD_ANTEIL = 0.12;      // eine Spitze zählt ab diesem Anteil der stärksten neuen
const AKKORD_NEU = 0.5;          // … und wenn mindestens die Hälfte ihres Betrags neu ist
const OBERTON = 0.015;           // ein Vielfaches gilt auf 1,5 % genau (rund 25 Cent) als Oberton
export function anschlagToene(nach, vor, sr, fmin, fmax) {
  const spek = (x) => {
    const re = new Float64Array(AKKORD_N), im = new Float64Array(AKKORD_N), n = Math.min(x.length, AKKORD_N);
    for (let i = 0; i < n; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n));
    fft(re, im);
    const a = new Float64Array(AKKORD_N / 2);
    for (let k = 0; k < a.length; k++) a[k] = Math.hypot(re[k], im[k]);
    return a;
  };
  const a = spek(nach), b = spek(vor), df = sr / AKKORD_N;
  const lo = Math.max(1, Math.floor(fmin / df)), hi = Math.min(a.length - 2, Math.ceil(fmax / df));
  const neu = (k) => a[k] - b[k];
  let max = 0;
  for (let k = lo; k <= hi; k++) if (a[k] >= a[k - 1] && a[k] > a[k + 1] && neu(k) > max) max = neu(k);
  const spitzen = [];
  let kraft = 0;
  for (let k = lo; k <= hi; k++) {
    if (!(a[k] >= a[k - 1] && a[k] > a[k + 1]) || neu(k) < AKKORD_ANTEIL * max || neu(k) < AKKORD_NEU * a[k]) continue;
    const l = Math.log(a[k - 1] + 1e-12), m = Math.log(a[k] + 1e-12), r = Math.log(a[k + 1] + 1e-12), den = l - 2 * m + r;
    spitzen.push((k + (den < 0 ? clamp((l - r) / (2 * den), -0.5, 0.5) : 0)) * df);
    kraft += neu(k);
  }
  const grund = [];
  for (const f of spitzen) {
    if (!grund.some((g) => { const h = Math.round(f / g); return h >= 2 && h <= 10 && Math.abs(f / (h * g) - 1) < OBERTON; })) grund.push(f);
  }
  return { grund: grund.map(hzToMidi), kraft };
}

/* Einsätze aus dem spektralen Fluss (Analysator.fluss). Warum: Der Pegelsprung (short > slow·1,8 oder > before·1,45) sieht einen
 * Anschlag nur, wenn der Gesamtpegel merklich steigt. Bei dichten Anschlägen über einem noch klingenden Ton (Sechzehntel-
 * Arpeggio über einer Basshalben, ♩ = 70 bis 130: Abstand 0,21 bis 0,115 s) klingen immer zwei, drei Töne nach, der neue
 * bringt nur einen kleinen Zuwachs – der Pegel springt kaum (im Test bei ♩ = 100 nur 120 von 225 Anschlägen). Die Tonhöhe
 * hilft nicht: sie liefert einen Ton je Messpunkt, und derselbe Ton kann zweimal hintereinander kommen. Der Fluss sieht
 * dagegen, dass in irgendeinem Teilton Energie dazukommt, wo vorher keine war (Spektrum aus 20 ms, Betrag logarithmisch
 * gestaucht, nur die Zunahme gegenüber dem vorigen Messpunkt zählt; Anstiege neben einem lauteren Nachbarbin zählen nicht,
 * das fängt Schwebungen und kleine Verstimmungen ab). Er braucht kein Wissen über die Noten, nur das gemessene Grundrauschen.
 * Der Zeitpunkt kommt aus dem Fenster des Maximums (wie bei den Tonwechseln zurückdatiert, der Messpunkt trägt `ot`).
 * Spektrum aus 20 ms heißt: Fenster der Länge N (Zweierpotenz nahe 20 ms), alle 10 ms eines (zwei je Messpunkt, siehe flussEinsatz). */
const FLUSS_BODEN = 3;        // Betrag unter dem Dreifachen des Rausch-Bins zählt nicht (weißes Rauschen überschreitet das nie)
const FLUSS_FAKTOR = 2;       // Schwelle: Zweifaches des mittleren Flusses der letzten 0,5 s …
const FLUSS_PLUS = 1;         // … plus das
const FLUSS_MIN = 2.5;        // … mindestens
const FLUSS_VERSATZ = 0.015;  // Sekunden später datiert: der Pegelsprung meldet erst, wenn der Pegel im 20-ms-Fenster merklich gestiegen ist, der
                              // Fluss schon beim ersten Zuwachs. Der Mikro-Check misst die Verzögerung am Pegelsprung – beide Wege haben dieselbe Uhr
const FLUSS_ABSTAND = 0.05;   // Sekunden zum vorigen Einsatz (Sechzehntel bei ♩ = 130: 0,115 s)

/* Laufende Auswertung eines Mikrofon-Signals.
 * feed(samples, t0) mit t0 = Zeit (Sekunden) des ersten Abtastwerts.
 * Alle `hop` Sekunden entsteht ein Messpunkt {t, rms, m (MIDI, Kommazahl) | null, clarity, onset, ton}
 * (ton: der Einsatz wurde nur am Wechsel der Tonhöhe erkannt, nicht am Pegelsprung).
 * t ist die Mitte des jüngsten Teils des Fensters (Einsätze werden so nicht zu spät datiert).
 * gate: Schwelle für Einsätze, tonGate: Schwelle für die Tonhöhensuche (beide aus dem gemessenen Grundrauschen, siehe setNoise),
 * hoerGate: die Schwelle für „ich höre dich“ (Ampel, Pegelbalken).
 * fluss (Vorgabe: aus): Einsätze auch aus dem spektralen Fluss, siehe oben; der Aufrufer schaltet ihn für Stimmen mit dichten
 * Anschlägen über klingendem Ton ein (flussFuer in bewertung.js).
 * akkorde (Vorgabe: aus): zu jedem Anschlag rund 0,23 s später die neu angeschlagenen Töne (anschlagToene) an den dann fälligen
 * Messpunkt hängen: akkord = {ot (Zeit des Anschlags), grund, kraft}. Für Stimmen mit Zweiklängen (akkordeFuer in bewertung.js).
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
    this.lastAnschlag = -1;      // der letzte Einsatz aus Pegel oder Fluss (ein Tonwechsel sperrt den Fluss nicht: er meldet oft nur, dass der Bass durch die Melodie ersetzt wird)
    this.slow = 0; this.hist = [0, 0, 0];
    this.quiet = []; this.lang = []; this.nFrames = 0;   // Pegel der letzten 5 s ohne Tonhöhe und der letzten 20 s (Grundrauschen)
    this.prevM = null; this.stableM = null;
    this.frames = [];
    this.fluss = false;          // Einsätze auch aus dem spektralen Fluss (dichte Anschläge über klingendem Ton, flussFuer in bewertung.js)
    this.akkorde = false;        // Töne je Anschlag mitschreiben (Zweiklänge, akkordeFuer in bewertung.js)
    this.offen = [];             // Anschläge, deren Töne noch nicht bestimmt sind (Zeitpunkte)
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
    // Spektraler Fluss (siehe oben): Fenster von rund 20 ms (Zweierpotenz), Hann
    let N = 256; while (N < 0.02 * this.sr) N *= 2;
    this.fN = N;
    this.fWin = new Float32Array(N); let sw = 0;
    for (let i = 0; i < N; i++) { this.fWin[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / N); sw += this.fWin[i] ** 2; }
    this.fRef = Math.sqrt(sw);                                  // Betrag eines Rausch-Bins je RMS 1
    this.fRe = new Float64Array(N); this.fIm = new Float64Array(N);
    // Bereich 80 Hz bis 5 kHz: dort liegen die Teiltöne von Gitarre, Ukulele und E-Bass (die Grundtöne der tiefen Saiten
    // dürfen fehlen, siehe M-7), darunter Brummen und Trittschall, darüber Rauschen
    this.fLo = Math.max(2, Math.ceil(80 * N / this.sr)); this.fHi = Math.min(N / 2 - 2, Math.ceil(5000 * N / this.sr));
    this.fL = new Float32Array(N / 2); this.fPrev = new Float32Array(N / 2);
    this.fHist = []; this.fLetzte = [{ flux: 0, t: 0 }, { flux: 0, t: 0 }, { flux: 0, t: 0 }];
    this.fRing = new Float32Array(N + this.hopN); this.fPos = 0; this.fFilled = 0;   // letzte Abtastwerte für zwei Fenster je Messpunkt
    this.aRing = new Float32Array(Math.ceil(AKKORD_SPEICHER * this.sr)); this.aPos = 0;    // für die Töne je Anschlag
  }

  /* Die Töne des ältesten offenen Anschlags, sobald genug Aufnahme dahinter liegt: Abschnitte gleicher Länge davor und danach.
   * tEnd: Zeit des letzten Abtastwerts im Speicher. */
  akkordFaellig(tEnd) {
    const ot = this.offen[0];
    if (ot === undefined || tEnd < ot + AKKORD_BIS) return null;
    this.offen.shift();
    const R = this.aRing.length, lang = Math.round((AKKORD_BIS - AKKORD_AB) * this.sr);
    const abschnitt = (bis) => {
      const out = new Float32Array(lang), ende = this.aPos - Math.round((tEnd - bis) * this.sr);
      for (let i = 0; i < lang; i++) out[i] = this.aRing[(((ende - lang + i) % R) + R) % R];
      return out;
    };
    const fmin = this.range ? this.range.fmin : 80, fmax = this.range ? this.range.fmax : 2000;
    return { ot, ...anschlagToene(abschnitt(ot + AKKORD_BIS), abschnitt(ot - AKKORD_VOR), this.sr, fmin, fmax) };
  }

  setNoise(n) { this.noise = Math.max(1e-5, n); }
  // Schwelle für Einsätze („da wird etwas angeschlagen“): deutlich über dem Grundrauschen
  get gate() { return Math.max(this.noise * 2.5, 0.0008); }
  // Schwelle für die Tonhöhensuche: näher am Rauschen, weil Rauschen selbst bei der Periodensuche durchfällt (keine
  // Periode) – so zählen auch leise gesungene Töne, die nur wenige dB über dem Rauschen liegen
  get tonGate() { return Math.max(this.noise * 1.6, 0.0005); }
  // Schwelle für „ich höre dich“ (Ampel, Pegelbalken): mit Tonhöhensuche deren Schwelle, sonst die der Einsätze
  get hoerGate() { return this.range ? this.tonGate : this.gate; }

  /* Spektraler Fluss: zwei Fenster je Messpunkt (eines endet jetzt, eines eine halbe Schrittweite früher), damit ein Anschlag nie
   * genau zwischen zwei Fenstern liegt und an deren Rändern kaum zählt (Hann-Fenster). Jedes Fenster liefert die Summe der
   * Zunahmen im gestauchten Spektrum gegenüber dem vorigen. Ein Einsatz ist ein lokales Maximum dieser Reihe über der Schwelle
   * aus den letzten 0,5 s (also erst einen Schritt später sicher). Liefert {ot} (Mitte des Fensters mit dem Maximum) oder null. */
  flussEinsatz(short, tEnd) {
    const N = this.fN, ring = this.fRing, R = ring.length, half = this.hopN >> 1;
    let best = null;
    for (const [nachBack, tFenster] of [[half, tEnd - this.hop / 2], [0, tEnd]]) {
      const re = this.fRe, im = this.fIm, w = this.fWin, start = this.fPos - N - nachBack + 2 * R;
      for (let i = 0; i < N; i++) { re[i] = ring[(start + i) % R] * w[i]; im[i] = 0; }
      fft(re, im);
      const ref = Math.max(this.noise, 0.0005) * this.fRef, L = this.fL, P = this.fPrev;
      for (let k = this.fLo - 1; k <= this.fHi + 1; k++) L[k] = Math.log(1 + Math.max(0, Math.hypot(re[k], im[k]) / ref - FLUSS_BODEN));
      let flux = 0;
      for (let k = this.fLo; k <= this.fHi; k++) {
        const z = L[k] - Math.max(P[k - 1], P[k], P[k + 1]);
        if (z > 0) flux += z;
      }
      P.set(L);
      const h = this.fHist; h.push(flux); if (h.length > 52) h.shift();
      const f = this.fLetzte; f.push({ flux, t: tFenster - N / this.sr / 2 }); f.shift();
      if (h.length < 12 || !(f[1].flux > f[0].flux && f[1].flux >= f[2].flux) || short <= this.gate * 2) continue;
      const vor = h.slice(0, -2).sort((a, b) => a - b);      // die 0,5 s vor dem Maximum
      if (f[1].flux > Math.max(vor[vor.length >> 1] * FLUSS_FAKTOR + FLUSS_PLUS, FLUSS_MIN) && (!best || f[1].flux > best.flux)) best = { ot: f[1].t + FLUSS_VERSATZ, flux: f[1].flux };
    }
    return best;
  }

  feed(samples, t0) {
    const out = [];
    for (let i = 0; i < samples.length; i++) {
      this.buf[this.pos] = samples[i];
      this.pos = (this.pos + 1) % this.win;
      if (this.akkorde) { this.aRing[this.aPos] = samples[i]; this.aPos = (this.aPos + 1) % this.aRing.length; }
      if (this.fluss) { this.fRing[this.fPos] = samples[i]; this.fPos = (this.fPos + 1) % this.fRing.length; if (this.fFilled < this.fRing.length) this.fFilled++; }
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
    const fl = this.fluss && this.fFilled >= this.fRing.length ? this.flussEinsatz(short, tEnd) : null;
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
    if (!onset && fl && fl.ot - this.lastAnschlag > FLUSS_ABSTAND && fl.ot - this.lastOnset > FLUSS_ABSTAND / 2) { onset = true; ot = fl.ot; }
    const tPitch = tEnd - w / this.sr / 2;
    if (!onset && m !== null && this.stableM !== null && Math.abs(m - this.stableM) > 0.6 &&
        this.prevM !== null && Math.abs(m - this.prevM) < 0.3 && tPitch - this.lastOnset > 0.12) { onset = true; ot = tPitch; ton = true; }
    if (m !== null && this.prevM !== null && Math.abs(m - this.prevM) < 0.3) this.stableM = m;
    if (m === null && short < this.tonGate) this.stableM = null;
    this.prevM = m;
    if (onset) { this.lastOnset = ot; if (!ton) this.lastAnschlag = ot; }
    if (this.akkorde && onset && !ton) this.offen.push(ot);   // ein bloßer Tonwechsel ist kein Anschlag
    const akkord = this.akkorde ? this.akkordFaellig(tEnd) : null;
    // t: Mitte des Tonhöhen-Fensters (dort gilt die gemessene Tonhöhe), ot: Zeitpunkt des Einsatzes
    const fr = { t: m !== null ? tPitch : tShort, tl: tShort, rms: short, m, clarity, onset, ot, ton };
    if (akkord) fr.akkord = akkord;
    return fr;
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

/* Verzögerung messen (Mikro-Check Schritt 4). Acht Klicks im Abstand KLICK.abstand, zugeordnet von KLICK.vor davor bis
 * KLICK.nach danach: so passt jede Verzögerung bis 0,9 s zu genau einem Klick – auch wenn das Mikrofon die vier Einzählklicks
 * mithört (Kopfhörer ans Mikrofon gehalten). Was länger unterwegs ist als ein Klickabstand, verrät sich: nach dem letzten
 * Klick kommt noch die Antwort auf ihn, und davor fehlt die auf den ersten oder es ist die eines Einzählklicks zu hören – dann
 * gibt es kein Ergebnis statt eines um einen Klick verschobenen. Ebenso bei 0 oder weniger (das ist nicht möglich) und wenn die
 * Abstände weit streuen. einsaetze: Zeiten aller erkannten Einsätze auf der Uhr der Klicks, auch vor dem ersten und nach dem
 * letzten Klick. Liefert {ok, latency, diffs, grund}: grund = null | "wenige" | "kurz" | "verschoben" | "ungleich" (latency
 * dann null, bei "kurz" der unplausible Median). */
export const KLICK = { abstand: 1.2, vor: 0.15, nach: 1.0, mindestens: 5, kleinste: 0.01, nahe: { lautsprecher: 0.08, kopfhoerer: 0.15 } };
export function verzoegerungMessen(klicks, einsaetze, { kopfhoerer = false } = {}) {
  const je = klickZuordnung(klicks, einsaetze, KLICK), diffs = je.filter((x) => x !== null);
  const nein = (grund, latency = null) => ({ ok: false, grund, latency, diffs });
  const erster = klicks[0], letzter = klicks[klicks.length - 1], lat = median(diffs);
  const nachzuegler = einsaetze.filter((o) => o >= letzter + KLICK.nach);
  // Antwort auf den letzten Klick erst nach seinem Fenster, um genau einen Klickabstand später als die zugeordneten?
  const umEins = (o, klick) => lat !== null && Math.abs(o - klick - lat) <= KLICK.nahe.kopfhoerer;
  const vorher = einsaetze.some((o) => o < erster - KLICK.vor && umEins(o, erster - KLICK.abstand));
  if (nachzuegler.length && (je[0] === null || (vorher && nachzuegler.some((o) => umEins(o, letzter + KLICK.abstand))))) return nein("verschoben");
  if (diffs.length < KLICK.mindestens) return nein("wenige");
  if (lat < KLICK.kleinste) return nein("kurz", lat);
  const nahe = kopfhoerer ? KLICK.nahe.kopfhoerer : KLICK.nahe.lautsprecher;
  if (diffs.filter((d) => Math.abs(d - lat) <= nahe).length < KLICK.mindestens) return nein("ungleich");
  return { ok: true, grund: null, latency: lat, diffs };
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
