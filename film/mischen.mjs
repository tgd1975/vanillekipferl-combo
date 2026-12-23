// Die Mischung der Probeszene: was die Seite selbst spielt (Anfangston, Einzählklicks, Begleitung – mitgeschrieben,
// nicht nachgebaut), der Gesang des Kekserls, die gesprochenen Sätze und die Klänge aus dem Drehbuch. Musik ist unter
// Sprache abgesenkt, die Mischung liegt bei −16 LUFS mit Spitze unter −1 dBFS.
import { SR, stereo, lege, absenken, meistern, fluid, mund, wavLesen, wischen, db } from "./ton.mjs";
import { anfaenge, gesamtDauer, gesprochen, satzId } from "./drehbuch.mjs";

// Lautstärken: Effektivwert der hörbaren Stellen (dBFS) bzw. Spitze, vor dem Mastern
const SPRACHE_RMS = -18, GESANG_RMS = -20;
const SPITZE = { seite: -9, saite: -13, klavier: -9, glocke: -11, wisch: -26 };
const BEGLEITUNG = -9;       // die Seite, während gesungen wird (dB)
const UNTER_SPRACHE = -8;    // Seite und Klavier, während gesprochen wird (dB)
const GERAEUSCH = -3;        // Saite und Glocken sind kurz und sollen neben dem Satz zu hören sein (dB)
const EINZAEHLEN = 7;        // die Einzählklicks der Seite sind sehr leise (dB)

const spitzeVon = (k) => { let s = 0; for (const x of k) for (const v of x) if (Math.abs(v) > s) s = Math.abs(v); return s || 1; };
// Effektivwert nur über die Stellen, an denen etwas klingt (Blöcke über −50 dBFS)
function rmsLaut(x) {
  const n = 2400; let summe = 0, zahl = 0;
  for (let i = 0; i + n <= x.length; i += n) {
    let e = 0;
    for (let j = i; j < i + n; j++) e += x[j] * x[j];
    if (e / n > 1e-5) { summe += e; zahl += n; }
  }
  return Math.sqrt(summe / (zahl || 1)) || 1;
}
const aufRms = (x, ziel) => 10 ** (ziel / 20) / rmsLaut(x);
const aufSpitze = (kanaele, ziel) => 10 ** (ziel / 20) / spitzeVon(kanaele);

// die Klavierstimme der Takte [von, bis] bei `tempo`
export function klavierNoten(song, [von, bis], tempo) {
  const spw = 60 / tempo / song.beatLength, a = (von - 1) * song.barLength, b = bis * song.barLength;
  const part = song.parts.find((p) => p.id === "klavier");
  if (!part) throw new Error("Das Stück hat keine Klavierstimme");
  return part.notes.filter((n) => n.t >= a - 1e-6 && n.t < b - 1e-6)
    .map((n) => ({ t: (n.t - a) * spw, d: n.d * spw * 0.96, m: n.m, v: n.hand === "lh" ? 52 : 68 }));
}

/* saetze: { satzId: { datei, dauer } }; lauf: Ergebnis von probeLauf; song: das Lied.
 * Schreibt `pfad` und gibt { lufs, spitze, mund: { K, KE, gesang }, pegel } zurück. */
export function mischen({ d, lauf, saetze, song, pfad }) {
  const starts = anfaenge(d), dauer = gesamtDauer(d), bilder = Math.round(dauer * d.fps), n = Math.round(dauer * SR);
  const ziel = stereo(dauer), spuren = { K: new Float32Array(n), KE: new Float32Array(n), gesang: new Float32Array(n) };

  const gesprochene = [];
  d.szene.forEach((s, k) => s.zeile.forEach((z, i) => {
    if (!gesprochen(z)) return;
    const satz = saetze[satzId(s, i)];
    if (!satz) throw new Error(`Szene ${s.nr}: der Satz „${z.text}“ ist noch nicht gesprochen (python3 film/sprache.py)`);
    gesprochene.push({ t: starts[k] + z.t, dauer: satz.dauer, datei: satz.datei, wer: z.wer });
  }));
  const fenster = gesprochene.map((g) => [g.t - 0.05, g.t + g.dauer]);
  const unterSprache = absenken(fenster, UNTER_SPRACHE);
  const gesungen = lauf.noten.length ? [[lauf.T0, lauf.T0 + Math.max(...lauf.noten.map((x) => x.t + x.d))]] : [];
  const unterGesang = absenken(gesungen, BEGLEITUNG, { an: 0.3, ab: 0.4 });

  // die Einzählklicks: von der „1“ der Seite bis Takt 1. Sie sind sehr leise und werden darum angehoben und auch nicht
  // abgesenkt, wenn der Satz davor noch läuft – sonst geht gerade die „1“ unter
  const zaehlt = (t) => t > lauf.gesehen.einzaehlen - 0.06 && t < lauf.T0 - 0.03;
  const klicks = 10 ** (EINZAEHLEN / 20);
  const fSeite = aufSpitze(lauf.seitenTon, SPITZE.seite);
  lege(ziel, lauf.seitenTon, 0, fSeite, (t) => (zaehlt(t) ? klicks : unterSprache(t) * unterGesang(t)));

  const fGesang = aufRms(lauf.stimme, GESANG_RMS);
  lege(ziel, [lauf.stimme], lauf.T0, fGesang);
  { const a = Math.round(lauf.T0 * SR); for (let i = 0; i < lauf.stimme.length && a + i < n; i++) spuren.gesang[a + i] += lauf.stimme[i] * fGesang; }

  for (const g of gesprochene) {
    const x = wavLesen(g.datei);
    if (x.sr !== SR) throw new Error(`Sprache nicht mit 48 kHz: ${g.datei}`);
    const mono = x.kanaele[0], f = aufRms(mono, SPRACHE_RMS), a = Math.round(g.t * SR);
    lege(ziel, [mono], g.t, f);
    for (let i = 0; i < mono.length && a + i < n; i++) spuren[g.wer][a + i] += mono[i] * f;
  }

  const neben = absenken(fenster, GERAEUSCH);
  d.szene.forEach((s, k) => (s.klang || []).forEach((kl) => {
    let noten;
    if (kl.art === "klavier") noten = klavierNoten(song, kl.takte, kl.tempo);
    else noten = kl.toene.map((m, i) => ({ t: i * (kl.abstand || 0), d: kl.dauer - i * (kl.abstand || 0), m, v: kl.art === "saite" ? 84 : 80 }));
    const klang = fluid(noten, kl.art);
    lege(ziel, klang, starts[k] + kl.t, aufSpitze(klang, SPITZE[kl.art]), kl.art === "klavier" ? unterSprache : neben, kl.dauer);
  }));

  // das Zurückwischen der Seite, genau dort, wo das Bild es zeigt
  for (const w of (lauf.wische || []).flat()) { const x = wischen(w.dauer); lege(ziel, [x], w.t, aufSpitze([x], SPITZE.wisch)); }

  // Ganz am Ende kurz ausblenden
  for (const kanal of ziel) for (let i = 0; i < SR * 0.3; i++) kanal[n - 1 - i] *= i / (SR * 0.3);

  const messung = meistern(ziel, pfad);
  return { ...messung, pegel: { seite: db(fSeite), gesang: db(fGesang) },
    mund: { K: mund(spuren.K, d.fps, bilder), KE: mund(spuren.KE, d.fps, bilder), gesang: mund(spuren.gesang, d.fps, bilder) } };
}
