// Der Ton des Films: WAV lesen und schreiben, der künstliche Gesang des Kekserls (Vokal oder Flöte), Klatscher,
// Klänge aus FluidSynth, die Mischung und ihre Lautheit. Alles rechnet mit 48 kHz; Stereo als [links, rechts].
// Alles ist wiederholbar: Zufall nur aus festen Startwerten.
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const SR = 48000;
export const midiHz = (m) => 440 * 2 ** ((m - 69) / 12);

const zufallVon = (saat) => {
  let s = saat >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
};

// ------------------------------------------------------------------ WAV
export function wavLesen(pfad) {
  const b = readFileSync(pfad);
  if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WAVE") throw new Error(`keine WAV-Datei: ${pfad}`);
  let o = 12, fmt = null, daten = null;
  while (o + 8 <= b.length) {
    const id = b.toString("ascii", o, o + 4), n = b.readUInt32LE(o + 4);
    if (id === "fmt ") fmt = { art: b.readUInt16LE(o + 8), kanaele: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12), bit: b.readUInt16LE(o + 22) };
    if (id === "data") daten = b.subarray(o + 8, Math.min(b.length, o + 8 + n));
    o += 8 + n + (n & 1);
  }
  if (!fmt || !daten || fmt.bit !== 16) throw new Error(`nur 16-Bit-WAV: ${pfad}`);
  const n = Math.floor(daten.length / 2 / fmt.kanaele), k = Array.from({ length: fmt.kanaele }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) for (let c = 0; c < fmt.kanaele; c++) k[c][i] = daten.readInt16LE((i * fmt.kanaele + c) * 2) / 32768;
  return { sr: fmt.sr, kanaele: k };
}

export function wavSchreiben(pfad, kanaele, sr = SR) {
  const n = kanaele[0].length, c = kanaele.length, b = Buffer.alloc(44 + n * c * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write("WAVE", 8); b.write("fmt ", 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * c * 2, 40);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, kanaele[k][i])) * 32767), 44 + (i * c + k) * 2);
  writeFileSync(pfad, b);
}

export const f32B64 = (x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength).toString("base64");
export const b64F32 = (s) => { const b = Buffer.from(s, "base64"); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };

// ------------------------------------------------------------------ Gesang
/* Vokale: Formanten [Mitte Hz, Bandbreite Hz] einer hellen, kindlichen Stimme. */
const VOKALE = {
  a: [[950, 130], [1500, 160], [3000, 250], [4100, 350]],
  e: [[520, 90], [2350, 200], [3100, 280], [4200, 350]],
  i: [[380, 80], [2750, 220], [3400, 300], [4300, 350]],
  ä: [[720, 110], [2000, 180], [3050, 260], [4200, 350]],
  o: [[560, 100], [1000, 120], [2900, 250], [4000, 350]],
  u: [[400, 90], [850, 110], [2800, 250], [3900, 350]],
};
// Verstärkung eines Formant-Resonators (Spitze Mitte, 1 bei 0 Hz), hintereinander geschaltet
const formant = (f, [m, b]) => (m * m) / Math.sqrt((m * m - f * f) ** 2 + (b * f) ** 2);

/* noten: [{ t, d, m, vokal?, silbe?, rutsch? }] in Sekunden ab dem Anfang; `silbe` = hier beginnt eine neue Silbe,
 * `rutsch` = der Ton beginnt so viele Halbtöne höher und gleitet hinunter (das Ausrutschen auf der Zuckerlacke).
 * art: „vokal“ (Formanten) oder „floete“; `farbe` < 1: tiefere Formanten (Alt, Bass). → Float32Array, Spitze 0,4, mit
 * etwas Raum. */
export function gesang(noten, { art = "vokal", dauer, saat = 11, farbe = 1 } = {}) {
  const n = Math.ceil(dauer * SR), x = new Float32Array(n);
  const zufall = zufallVon(saat);
  const SCHRITT = 192;   // alle 4 ms neue Werte für Tonhöhe, Lautstärke und Vokal
  // Bögen: Töne ohne Pause dazwischen werden gebunden gesungen
  const boegen = [];
  for (const nt of noten) {
    const b = boegen[boegen.length - 1];
    if (b && nt.t - (b[b.length - 1].t + b[b.length - 1].d) < 0.03) b.push(nt); else boegen.push([nt]);
  }
  const H = 40;
  for (const bogen of boegen) {
    const von = bogen[0].t, bis = bogen[bogen.length - 1].t + bogen[bogen.length - 1].d;
    const i0 = Math.round(von * SR), i1 = Math.min(n, Math.round((bis + 0.02) * SR));
    const phasen = new Float64Array(H), amp = new Float64Array(H), ampNeu = new Float64Array(H);
    for (let h = 0; h < H; h++) phasen[h] = zufall() * 2 * Math.PI * (art === "vokal" ? 0.15 : 0);
    let vib = 0, zittern = 0, ziel = 0, f0 = 0, laut = 0, lautNeu = 0;
    let formanten = VOKALE[bogen[0].vokal || "a"].map((p) => [p[0] * farbe, p[1]]);
    let rauschTief = 0, rauschHoch = 0, k = 0;
    for (let i = i0; i < i1; i += SCHRITT) {
      const t = i / SR;
      while (k + 1 < bogen.length && t >= bogen[k + 1].t - 0.02) k++;
      const nt = bogen[k], vorher = k > 0 ? bogen[k - 1] : null, in_ = Math.max(0, t - nt.t);
      // Tonhöhe: kurzes Hinüberziehen vom vorigen Ton, Ansatz eine Spur von unten, Vibrato erst nach einer Weile
      const gl = Math.min(1, Math.max(0, (t - (nt.t - 0.02)) / 0.07));
      let m = vorher ? vorher.m + (nt.m - vorher.m) * (gl * gl * (3 - 2 * gl)) : nt.m - 0.35 * Math.exp(-in_ / 0.05);
      if (nt.rutsch) { const p = Math.min(1, in_ / 0.16); m = nt.m + nt.rutsch * (1 - p * p); }
      const vt = Math.min(1, Math.max(0, (in_ - 0.22) / 0.25));
      vib += 2 * Math.PI * (art === "vokal" ? 5.6 : 5.0) * SCHRITT / SR;
      zittern = zittern * 0.9 + (zufall() - 0.5) * 0.02;
      m += Math.sin(vib) * vt * (art === "vokal" ? 0.28 : 0.16) + zittern * (art === "vokal" ? 1 : 0.3);
      ziel = midiHz(m); f0 = f0 || ziel;
      // Lautstärke: sanfter Einsatz, weiches Ende, kurze Senke am Anfang jeder neuen Silbe
      let a = Math.min(1, Math.max(0, (t - von) / (art === "vokal" ? 0.09 : 0.05))) ** 1.5 * Math.min(1, Math.max(0, (bis - t) / 0.12));
      if (k > 0 && nt.silbe) { const d = (t - nt.t) / 0.045; a *= 1 - (art === "vokal" ? 0.72 : 0.6) * Math.exp(-d * d); }
      a *= 1 + 0.12 * Math.sin(Math.PI * Math.min(1, in_ / Math.max(0.2, nt.d))) + Math.sin(vib) * vt * 0.05;
      lautNeu = a;
      // Obertöne
      if (art === "vokal") {
        const zf = VOKALE[nt.vokal || "a"];
        for (let q = 0; q < formanten.length; q++) for (let j = 0; j < 2; j++) formanten[q][j] += (zf[q][j] * (j ? 1 : farbe) - formanten[q][j]) * 0.12;
        let summe = 0;
        for (let h = 0; h < H; h++) {
          const f = ziel * (h + 1);
          if (f > 9000) { ampNeu[h] = 0; continue; }
          let g = 1 / (h + 1) ** 1.15;
          for (const fm of formanten) g *= formant(f, fm);
          ampNeu[h] = g; summe += g * g;
        }
        const norm = 0.25 / Math.sqrt(summe || 1);
        for (let h = 0; h < H; h++) ampNeu[h] *= norm;
      } else {
        const flo = [1, 0.22, 0.09, 0.03];
        for (let h = 0; h < H; h++) ampNeu[h] = (flo[h] || 0) * 0.34;
      }
      const lang = Math.min(SCHRITT, i1 - i);
      // Hauch: beim Vokal leise und bei „h“-Silben am Anfang mehr, bei der Flöte das Anblasen
      const hauch = art === "vokal" ? 0.006 + (nt.vokal && nt.h ? 0.09 * Math.exp(-in_ / 0.05) : 0)
        : 0.03 + (nt.silbe || k === 0 ? 0.12 * Math.exp(-in_ / 0.035) : 0);
      const tief = Math.exp(-2 * Math.PI * Math.min(7000, ziel * (art === "vokal" ? 8 : 3)) / SR), hoch = Math.exp(-2 * Math.PI * ziel * (art === "vokal" ? 2 : 1.2) / SR);
      for (let s = 0; s < lang; s++) {
        const u = s / SCHRITT, f = f0 + (ziel - f0) * u, lv = laut + (lautNeu - laut) * u;
        let v = 0;
        for (let h = 0; h < H; h++) {
          if (amp[h] === 0 && ampNeu[h] === 0) continue;
          phasen[h] += 2 * Math.PI * f * (h + 1) / SR;
          v += (amp[h] + (ampNeu[h] - amp[h]) * u) * Math.sin(phasen[h]);
        }
        const w = zufall() * 2 - 1;
        rauschTief = w + (rauschTief - w) * tief; rauschHoch = rauschTief + (rauschHoch - rauschTief) * hoch;
        x[i + s] += (v + (rauschTief - rauschHoch) * hauch) * lv;
      }
      f0 = ziel; laut = lautNeu; amp.set(ampNeu);
    }
  }
  const y = raum(x, art === "vokal" ? 0.16 : 0.2);
  let sp = 0; for (const v of y) sp = Math.max(sp, Math.abs(v));
  return y.map((v) => (v / (sp || 1)) * 0.4);
}

// Etwas Raum: vier Kammfilter und zwei Allpässe (Schroeder), leise dazugemischt
export function raum(x, anteil = 0.16) {
  const nass = new Float32Array(x.length);
  for (const [ms, fb] of [[29.7, 0.74], [37.1, 0.72], [41.1, 0.7], [43.7, 0.68]]) {
    const len = Math.round(ms * SR / 1000), buf = new Float32Array(len);
    let p = 0, tp = 0;
    for (let i = 0; i < x.length; i++) {
      const v = buf[p]; tp = v * 0.6 + tp * 0.4;
      buf[p] = x[i] + tp * fb; p = (p + 1) % len;
      nass[i] += v * 0.25;
    }
  }
  for (const ms of [5, 1.7]) {
    const len = Math.round(ms * SR / 1000), buf = new Float32Array(len);
    let p = 0;
    for (let i = 0; i < nass.length; i++) { const v = buf[p], ein = nass[i] + v * 0.5; buf[p] = ein; p = (p + 1) % len; nass[i] = v - ein * 0.5; }
  }
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] + nass[i] * anteil;
  return y;
}

// Ein Händeklatschen für den Mikro-Check: kurzer Rauschstoß
export function klatscher(saat = 5) {
  const zufall = zufallVon(saat), x = new Float32Array(Math.round(0.08 * SR));
  let vor = 0;
  for (let i = 0; i < x.length; i++) { const w = zufall() * 2 - 1; x[i] = (w - vor) * 0.3 * Math.min(1, i / 40) * Math.exp(-i / (0.012 * SR)); vor = w; }
  return x;
}

// Der Finger wischt über die Seite: leises, weiches Rauschen (rund 600 bis 2000 Hz), das an- und abschwillt
export function wischen(dauer, saat = 11) {
  const zufall = zufallVon(saat), x = new Float32Array(Math.round(dauer * SR));
  let hoch = 0, weich = 0, tief = 0;
  for (let i = 0; i < x.length; i++) {
    const huelle = Math.sin((Math.PI * i) / x.length) ** 2;
    const a = 1 - Math.exp((-2 * Math.PI * (900 + 1100 * huelle)) / SR);   // in der Mitte etwas heller
    hoch += a * (zufall() * 2 - 1 - hoch); weich += a * (hoch - weich); tief += 0.08 * (weich - tief);
    x[i] = (weich - tief) * huelle;
  }
  return x;
}

// ------------------------------------------------------------------ FluidSynth
export const KLANGFILE = ["/usr/share/sounds/sf2/FluidR3_GM.sf2", "/usr/share/soundfonts/FluidR3_GM.sf2"];
const PROGRAMM = { klavier: 0, saite: 24, gitarre: 24, glocke: 9, mundharmonika: 22, ukulele: 24, ebass: 33, ei: 0 };
const SCHLAGZEUG = new Set(["ei"]);   // Kanal 10: die Note ist der Schlag (82 = Shaker)

const vlq = (n) => { const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b; };
/* MIDI-Datei mit einem Instrument: noten [{ t, d, m, v }] in Sekunden (960 Schritte je Sekunde). */
function midiDatei(noten, programm, kanal = 0) {
  const ev = [];
  for (const n of noten) { ev.push([Math.round(n.t * 960), 1, [0x90 | kanal, n.m, n.v ?? 90]]); ev.push([Math.round((n.t + n.d) * 960), 0, [0x80 | kanal, n.m, 0]]); }
  ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const spur = [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20, 0, 0xc0 | kanal, programm];
  let t = 0;
  for (const [zeit, , d] of ev) { spur.push(...vlq(zeit - t), ...d); t = zeit; }
  spur.push(...vlq(1920), 0xff, 0x2f, 0);
  const kopf = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0]);   // 480 Schritte je Viertel, 120 Viertel/min
  const lang = Buffer.alloc(8); lang.write("MTrk"); lang.writeUInt32BE(spur.length, 4);
  return Buffer.concat([kopf, lang, Buffer.from(spur)]);
}

export function fluid(noten, instrument) {
  const sf2 = KLANGFILE.find((p) => existsSync(p));
  if (!sf2) throw new Error(`Klangdatei FluidR3_GM.sf2 fehlt (${KLANGFILE.join(", ")})`);
  const ordner = mkdtempSync(join(tmpdir(), "vk-film-"));
  try {
    writeFileSync(join(ordner, "a.mid"), midiDatei(noten, PROGRAMM[instrument], SCHLAGZEUG.has(instrument) ? 9 : 0));
    execFileSync("fluidsynth", ["-ni", "-q", "-r", String(SR), "-g", "0.6", "-F", join(ordner, "a.wav"), sf2, join(ordner, "a.mid")], { stdio: ["ignore", "ignore", "pipe"] });
    return wavLesen(join(ordner, "a.wav")).kanaele;
  } finally { rmSync(ordner, { recursive: true, force: true }); }
}

// ------------------------------------------------------------------ Mischen
export const stereo = (dauer) => [new Float32Array(Math.round(dauer * SR)), new Float32Array(Math.round(dauer * SR))];
export const spitze = (kanaele) => { let s = 0; for (const k of kanaele) for (const v of k) if (Math.abs(v) > s) s = Math.abs(v); return s; };
export const db = (x) => 20 * Math.log10(x || 1e-9);

// legt `quelle` ([mono] oder [l, r]) ab der Zeit `t` ins Stereobild `ziel`; `huelle(sek)` = Faktor zur Zielzeit
export function lege(ziel, quelle, t, faktor = 1, huelle = null, dauer = null) {
  const a = Math.round(t * SR), n = Math.min(quelle[0].length, dauer === null ? Infinity : Math.round(dauer * SR));
  for (let c = 0; c < 2; c++) {
    const q = quelle[Math.min(c, quelle.length - 1)], z = ziel[c];
    for (let i = 0; i < n && a + i < z.length; i++) {
      if (a + i < 0) continue;
      const aus = dauer === null ? 1 : Math.min(1, (n - i) / (0.8 * SR));   // weiches Ende, wo gekürzt wird
      z[a + i] += q[i] * faktor * aus * (huelle ? huelle((a + i) / SR) : 1);
    }
  }
}

/* Hülle zum Absenken: 1, in den Fenstern [von, bis] (Sekunden) auf `tief` dB, mit weichem Übergang */
export function absenken(fenster, tief, { an = 0.15, ab = 0.35 } = {}) {
  const f = 10 ** (tief / 20);
  return (t) => {
    let s = 0;
    for (const [a, b] of fenster) {
      const w = t < a ? 1 - (a - t) / an : t > b ? 1 - (t - b) / ab : 1;
      if (w > s) s = w;
    }
    return 1 - (1 - f) * Math.min(1, Math.max(0, s));
  };
}

// integrierte Lautheit und echte Spitze, gemessen von ffmpeg (EBU R128)
export function lautheit(pfad) {
  const p = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", pfad, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" });
  const ende = p.stderr.slice(p.stderr.lastIndexOf("Summary:"));
  const lufs = +(/I:\s+(-?[\d.]+) LUFS/.exec(ende) || [])[1], peak = +(/Peak:\s+(-?[\d.]+) dBFS/.exec(ende) || [])[1];
  if (!Number.isFinite(lufs) || !Number.isFinite(peak)) throw new Error("Lautheit ließ sich nicht messen (ffmpeg ebur128)");
  return { lufs, spitze: peak };
}

// Spitzenbegrenzer mit Vorausschau: hält jeden Wert unter `decke`
export function begrenzen(kanaele, decke) {
  const n = kanaele[0].length, g = new Float32Array(n).fill(1);
  for (let i = 0; i < n; i++) { const s = Math.max(Math.abs(kanaele[0][i]), Math.abs(kanaele[1][i])); if (s > decke) g[i] = decke / s; }
  const vor = Math.round(0.004 * SR), los = Math.exp(-1 / (0.08 * SR));
  for (let i = 1; i < n; i++) g[i] = Math.min(g[i], 1 - (1 - g[i - 1]) * los);          // langsam wieder auf
  for (let i = n - 2; i >= 0; i--) g[i] = Math.min(g[i], g[i + 1] + (1 - g[i + 1]) / vor);   // schon vorher zu
  for (const k of kanaele) for (let i = 0; i < n; i++) k[i] *= g[i];
}

// Auf `lufs` LUFS bringen, Spitze unter `decke` dBFS; schreibt die WAV und gibt die Messung zurück
export function meistern(kanaele, pfad, { lufs = -16, decke = -1.8 } = {}) {
  let m = null;
  for (let runde = 0; runde < 4; runde++) {
    wavSchreiben(pfad, kanaele);
    m = lautheit(pfad);
    if (Math.abs(m.lufs - lufs) < 0.3 && m.spitze < -1.05) break;
    const f = 10 ** ((lufs - m.lufs) / 20);
    for (const k of kanaele) for (let i = 0; i < k.length; i++) k[i] *= f;
    begrenzen(kanaele, 10 ** (decke / 20));
  }
  return m;
}

/* Mundöffnung je Bild (0 … 1) aus der Lautstärke einer Spur (mono, ganze Länge) */
export function mund(x, fps, bilder) {
  const roh = [], halb = Math.round(0.025 * SR);
  for (let b = 0; b < bilder; b++) {
    const mitte = Math.round(b / fps * SR);
    let e = 0, n = 0;
    for (let i = Math.max(0, mitte - halb); i < Math.min(x.length, mitte + halb); i++) { e += x[i] * x[i]; n++; }
    roh.push(Math.sqrt(e / (n || 1)));
  }
  const sort = roh.filter((v) => v > 1e-4).sort((a, b) => a - b), voll = sort[Math.floor(sort.length * 0.92)] || 1;
  return roh.map((v) => Math.round(Math.min(1, Math.max(0, (v / voll - 0.08) / 0.92)) * 100) / 100);
}
