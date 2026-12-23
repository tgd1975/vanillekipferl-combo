// Die Mischung des Films: was die Seite selbst spielt (Anfangston, Klicks, Abspielen, die Töne der Trainer –
// mitgeschrieben, nicht nachgebaut), der Gesang des Kekserls, die gesprochenen Sätze, Musik und Geräusche aus dem
// Drehbuch und im Finale alle Stimmen des Stücks. Was nicht Sprache ist, wird unter Sprache abgesenkt; die Mischung liegt
// bei −16 LUFS mit Spitze unter −1 dBFS.
import { SR, stereo, lege, absenken, meistern, fluid, gesang, raum, mund, wavLesen, wischen, db } from "./ton.mjs";
import { gesprochen, satzId } from "./drehbuch.mjs";
import { GERAEUSCHE } from "./geraeusche.mjs";
import { stimmNoten } from "./szenen.mjs";

// Lautstärken vor dem Mastern: Effektivwert der hörbaren Stellen (dBFS) bzw. Spitze
const SPRACHE_RMS = -18, GESANG_RMS = -20, SUMMEN_RMS = -23, BRUMM_RMS = -17, COMBO_RMS = -15.5;
// die Begleitmusik aus dem Drehbuch: in Sprechpausen 10 dB unter der Sprache, während gesprochen wird 18 dB
const MUSIK_RMS = -28;
const SPITZE = {
  seite: -9, glocke: -11, wisch: -26,
  plopp: -12, holz: -15, klappern: -14, pusten: -18, rieseln: -25, spritzen: -18, trippeln: -23, strassenbahn: -21,
  bremse: -24, klirr: -19, klatschen: -14,
};
const BEGLEITUNG = -9;       // die Seite, während gesungen wird (dB)
const UNTER_SPRACHE = -8;    // Seite, Musik und Gesang, während gesprochen wird (dB)
const GERAEUSCH = -6;        // Geräusche sind kurz und sollen neben dem Satz zu hören sein (dB)
const GLOCKE = -3;           // die Glocken der Zeichenreihe ebenso, etwas deutlicher (dB)
const EINZAEHLEN = 7;        // die Einzählklicks der Seite sind sehr leise (dB)
const MUSIK = new Set(["saite", "klavier", "gitarre"]);

// Die Stimmen im Finale: Lautstärke (dBFS), Lage im Raum (-1 links … 1 rechts) und womit sie klingen
export const COMBO = {
  sopran: { rms: -19, lage: 0 },
  alt1: { rms: -24, lage: -0.35, farbe: 0.95 },
  alt2: { rms: -24, lage: 0.35, farbe: 0.9 },
  bass: { rms: -22, lage: 0.12, farbe: 0.72 },
  mundharmonika: { rms: -29, lage: -0.65, instrument: "mundharmonika" },
  gitarre: { rms: -26, lage: -0.45, instrument: "gitarre" },
  "uke-high": { rms: -30, lage: 0.55, instrument: "ukulele" },
  "uke-low": { rms: -30, lage: -0.55, instrument: "ukulele" },
  "e-bass": { rms: -23, lage: 0, instrument: "ebass" },
  klavier: { rms: -25, lage: 0.45, instrument: "klavier" },
  schuettelei: { rms: -33, lage: 0.7, instrument: "ei" },
};

const spitzeVon = (k) => { let s = 0; for (const x of k) for (const v of x) if (Math.abs(v) > s) s = Math.abs(v); return s || 1; };
// Effektivwert nur über die Stellen, an denen etwas klingt (Blöcke über −50 dBFS); null: es klingt nichts
function rmsOder(x) {
  const n = 2400; let summe = 0, zahl = 0;
  for (let i = 0; i + n <= x.length; i += n) {
    let e = 0;
    for (let j = i; j < i + n; j++) e += x[j] * x[j];
    if (e / n > 1e-5) { summe += e; zahl += n; }
  }
  return zahl ? Math.sqrt(summe / zahl) : null;
}
const rmsLaut = (x) => rmsOder(x) || 1;
const aufRms = (x, ziel) => 10 ** (ziel / 20) / rmsLaut(x);
const aufSpitze = (kanaele, ziel) => 10 ** (ziel / 20) / spitzeVon(kanaele);
// kurze Blende an beiden Rändern, damit an Schnitten nichts knackst
function blende(x, sek = 0.01) {
  const n = Math.min(Math.floor(x.length / 2), Math.round(sek * SR));
  for (let i = 0; i < n; i++) { x[i] *= i / n; x[x.length - 1 - i] *= i / n; }
  return x;
}
function tiefpass(x, hz) {
  const a = Math.exp(-2 * Math.PI * hz / SR);
  const y = Float32Array.from(x);
  for (let runde = 0; runde < 2; runde++) { let v = 0; for (let i = 0; i < y.length; i++) { v = y[i] + (v - y[i]) * a; y[i] = v; } }
  return y;
}

// die Stimme `partId` der Takte [von, bis] bei `tempo`, für FluidSynth
export function stimmeNoten(song, partId, [von, bis], tempo) {
  const spw = 60 / tempo / song.beatLength, a = (von - 1) * song.barLength, b = bis * song.barLength;
  const part = song.parts.find((p) => p.id === partId);
  if (!part) throw new Error(`Das Stück hat keine Stimme „${partId}“`);
  return part.notes.filter((n) => n.t >= a - 1e-6 && n.t < b - 1e-6)
    .map((n) => ({ t: (n.t - a) * spw, d: n.d * spw * 0.96, m: n.m, v: n.hand === "lh" ? 52 : 68 }));
}

// Die Töne eines Klangs aus dem Drehbuch
export function klangNoten(song, kl) {
  if (kl.toene) return kl.toene.map((m, i) => ({ t: i * (kl.abstand || 0), d: kl.dauer - i * (kl.abstand || 0), m, v: kl.art === "saite" ? 84 : kl.art === "klavier" ? 66 : 80 }));
  if (kl.art === "klavier") return stimmeNoten(song, "klavier", kl.takte, kl.tempo);
  // gezupft: die Gitarrenstimme (Melodie), darunter leise der Bass
  const noten = [...stimmeNoten(song, "gitarre", kl.takte, kl.tempo).map((n) => ({ ...n, v: 82 })),
    ...stimmeNoten(song, "e-bass", kl.takte, kl.tempo).map((n) => ({ ...n, m: n.m + 12, v: 48 }))];
  if (kl.stolpern === undefined) return noten;
  // ab `stolpern` kommt sie aus dem Tritt: immer später, daneben, und am Ende ein tiefer Plumps
  const ab = kl.stolpern - kl.t;
  let i = 0;
  const out = noten.sort((x, y) => x.t - y.t).map((n) => {
    if (n.t < ab) return n;
    i++;
    return { ...n, t: n.t + 0.05 * i + (i % 2 ? 0.09 : 0), d: Math.min(n.d, 0.35), m: n.m + [0, 1, -1, 0, 2, -2][i % 6] };
  }).filter((n) => n.t < kl.dauer - 0.45);
  out.push({ t: kl.dauer - 0.4, d: 0.4, m: 40, v: 96 }, { t: kl.dauer - 0.37, d: 0.37, m: 41, v: 70 });
  return out;
}

/* Wo im Drehbuch `ausklingen` steht, wird die Seite leiser und schweigt, bis in der nächsten Szene wieder etwas
 * angetippt ist (dort hört sie mit dem Lied auf). → Faktor zur Filmzeit */
export function ausklaenge(film) {
  const fenster = film.d.szene.flatMap((s, k) => {
    if (!s.ausklingen) return [];
    const von = film.starts[k] + s.ausklingen.ab, still = von + s.ausklingen.dauer;
    const tipp = film.tipps[k + 1]?.[0]?.t;
    return [{ von, still, bis: tipp === undefined ? Infinity : tipp + 0.25 }];
  });
  return (t) => fenster.reduce((f, x) => (t <= x.von || t >= x.bis ? f : f * Math.max(0, 1 - (t - x.von) / (x.still - x.von)) ** 2), 1);
}

// die elf Stimmen der Takte 9–12: je Stimme [links, rechts] ab Takt 9, im Verhältnis zueinander gemischt
function comboStimmen(song, { takte = [9, 12], sopran, art }) {
  const von = (takte[0] - 1) * song.barLength, bis = takte[1] * song.barLength;
  return Object.entries(COMBO).map(([id, c], i) => {
    let k;
    if (id === "sopran") k = [sopran, sopran];
    else if (c.farbe) {
      const s = stimmNoten(song, id, { von, bis, tempo: song.tempo });
      const x = gesang(s.noten, { art, dauer: s.dauer + 0.7, saat: 11 + 7 * i, farbe: c.farbe });
      k = [x, x];
    } else {
      const noten = stimmeNoten(song, id, takte, song.tempo);
      const ende = Math.max(...noten.map((n) => n.t + n.d));
      for (const n of noten) {
        n.v = id === "e-bass" || id === "gitarre" ? 84 : 74;
        if (n.t + n.d > ende - 0.05) n.d += 0.5;   // der Schlussakkord klingt aus
        if (id === "schuettelei") { n.m = 82; n.d = Math.min(n.d, 0.2); n.v = 90; }
      }
      k = fluid(noten, c.instrument).map((x) => x.slice(0, Math.round((ende + 2) * SR)));
    }
    const f = aufRms(k[0], c.rms), links = Math.min(1, 1 - c.lage) * f, rechts = Math.min(1, 1 + c.lage) * f;
    return { id, kanaele: [k[0].map((v) => v * links), k[1].map((v) => v * rechts)] };
  });
}

/* film: was der Dreh gesammelt hat (dreh.mjs); saetze: { satzId: { datei, dauer } }; song: das Lied.
 * Schreibt `pfad` und gibt { lufs, spitze, mund, zeilen (Abstand der Sprache), szenen (Pegel) } zurück. */
export function mischen({ film, saetze, song, art, pfad }) {
  const d = film.d, fps = d.fps, dauer = film.dauer, bilder = Math.round(dauer * fps), n = Math.round(dauer * SR);
  const bus = { sprache: stereo(dauer), seite: stereo(dauer), musik: stereo(dauer), gesang: stereo(dauer), geraeusch: stereo(dauer) };
  const spuren = { K: new Float32Array(n), KE: new Float32Array(n), gesang: new Float32Array(n), brumm: new Float32Array(n) };
  const dazu = (spur, x, t, f = 1) => { const a = Math.round(t * SR); for (let i = 0; i < x.length && a + i < n; i++) if (a + i >= 0) spur[a + i] += x[i] * f; };
  const hat = (nr) => d.szene.some((s) => s.nr === nr);
  const finale = hat(12) ? [film.anfang(12), film.anfang(12) + film.szene(12).dauer] : null;
  const imFinale = (t) => !!finale && t >= finale[0] - 1e-6 && t < finale[1];

  // ---------------- Sprache
  const gesprochene = [];
  d.szene.forEach((s, k) => s.zeile.forEach((z, i) => {
    if (!gesprochen(z)) return;
    const satz = saetze[satzId(s, i)];
    if (!satz) throw new Error(`Szene ${s.nr}: der Satz „${z.text}“ ist noch nicht gesprochen (python3 film/sprache.py)`);
    gesprochene.push({ t: film.starts[k] + z.t, dauer: satz.dauer, datei: satz.datei, wer: z.wer, klang: z.klang, text: z.text, nr: s.nr });
  }));
  const fenster = gesprochene.map((g) => [g.t - 0.05, g.t + g.dauer]);
  const unterSprache = absenken(fenster, UNTER_SPRACHE);
  const neben = absenken(fenster, GERAEUSCH);
  const glockig = absenken(fenster, GLOCKE);
  for (const g of gesprochene) {
    const x = wavLesen(g.datei);
    if (x.sr !== SR) throw new Error(`Sprache nicht mit 48 kHz: ${g.datei}`);
    const mono = g.klang === "dumpf" ? tiefpass(x.kanaele[0], 950) : x.kanaele[0];
    lege(bus.sprache, [mono], g.t, aufRms(mono, SPRACHE_RMS));
    dazu(spuren[g.wer], x.kanaele[0], g.t, aufRms(x.kanaele[0], SPRACHE_RMS));
  }

  // ---------------- der Gesang des Kekserls
  const gesungen = film.gesang.filter((g) => !imFinale(g.t)).map((g) => [g.t, g.t + g.bis - g.ab]);
  const unterGesang = absenken(gesungen, BEGLEITUNG, { an: 0.3, ab: 0.4 });
  const gemerkt = new Map();
  const singt = (g) => {
    const key = JSON.stringify([g.noten, g.dauer]);
    if (!gemerkt.has(key)) { const x = gesang(g.noten, { art, dauer: g.dauer }); gemerkt.set(key, { x, f: aufRms(x, GESANG_RMS) }); }
    const { x, f } = gemerkt.get(key);
    return { x: blende(x.slice(Math.round(g.ab * SR), Math.round(g.bis * SR))), f };
  };
  let sopran = null, sopranAb = 0;
  for (const g of film.gesang) {
    const { x, f } = singt(g);
    if (imFinale(g.t)) { sopran = x; sopranAb = g.t; continue; }   // im Finale singt das Kekserl in der Combo
    lege(bus.gesang, [x], g.t, f, unterSprache);
    dazu(spuren.gesang, x, g.t, f);
  }
  for (const s of film.summen) {
    const x = blende(gesang([{ t: 0, d: s.d, m: s.m, vokal: "a", silbe: true }], { art, dauer: s.d + 0.1 }));
    const f = aufRms(x, SUMMEN_RMS);
    lege(bus.gesang, [x], s.t, f, unterSprache);
    dazu(spuren.gesang, x, s.t, f);
  }

  // ---------------- die Seite
  const stuecke = film.seitenton.filter((s) => !imFinale(s.t));   // im Finale spielt die Combo
  const fSeite = 10 ** (SPITZE.seite / 20) / (stuecke.reduce((m, s) => Math.max(m, spitzeVon([s.l, s.r])), 0) || 1);
  // Die Einzählklicks: von der „1“ der Seite bis Takt 1. Sie sind sehr leise und werden darum angehoben und auch nicht
  // abgesenkt, wenn der Satz davor noch läuft – sonst geht gerade die „1“ unter
  const T0 = hat(5) && film.noten[5] ? film.noten[5][0].t : null;
  const zaehlt = (t) => T0 !== null && film.einzaehlen !== undefined && t > film.einzaehlen - 0.06 && t < T0 - 0.03;
  const lauter = 10 ** (EINZAEHLEN / 20);
  const ausklingen = ausklaenge(film);
  for (const s of stuecke) {
    lege(bus.seite, [blende(Float32Array.from(s.l), 0.008), blende(Float32Array.from(s.r), 0.008)], s.t, fSeite,
      (t) => (zaehlt(t) ? lauter : unterSprache(t) * unterGesang(t)) * ausklingen(t));
  }

  // ---------------- Musik und Geräusche aus dem Drehbuch
  d.szene.forEach((s, k) => (s.klang || []).forEach((kl) => {
    const t = film.starts[k] + kl.t;
    if (kl.art === "brumm") {
      const x = blende(gesang([{ t: 0, d: kl.dauer - 0.3, m: kl.toene[0], vokal: "o", silbe: true }], { art: "vokal", dauer: kl.dauer, farbe: 0.6, saat: 5 }), 0.05);
      const f = aufRms(x, BRUMM_RMS);
      lege(bus.geraeusch, [x], t, f, neben);
      dazu(spuren.brumm, x, t, f);
    } else if (GERAEUSCHE[kl.art]) {
      const x = GERAEUSCHE[kl.art](kl.dauer);
      lege(bus.geraeusch, x, t, aufSpitze(x, SPITZE[kl.art]), neben);
    } else {
      const x = fluid(klangNoten(song, kl), kl.art);
      if (MUSIK.has(kl.art)) lege(bus.musik, x, t, aufRms(x[0], MUSIK_RMS), unterSprache, kl.dauer);
      else lege(bus.geraeusch, x, t, aufSpitze(x, SPITZE[kl.art]), glockig, kl.dauer);
    }
  }));
  // Geräusche, die aus dem Lauf über die Seite kommen
  for (const e of film.ereignisse.flat()) {
    const welches = { klatsch: "klatschen", holz: "holz" }[e.art];
    if (!welches) continue;
    const x = GERAEUSCHE[welches](0.2);
    lege(bus.geraeusch, x, e.t, aufSpitze(x, SPITZE[welches]), neben);
  }

  // das Zurückwischen der Seite, genau dort, wo das Bild es zeigt
  for (const w of film.wische.flat()) { const x = wischen(w.dauer); lege(bus.geraeusch, [x], w.t, aufSpitze([x], SPITZE.wisch)); }

  // ---------------- das Finale: alle Stimmen des Stücks
  const comboMund = {};
  if (finale && film.noten[12]) {
    if (!sopran) throw new Error("Im Finale fehlt der Gesang des Kekserls");
    const t9 = film.noten[12][0].t;
    // die hörbare Spur des Kekserls beginnt kurz vor Takt 9; aufgefüllt, damit der Raum ausklingen kann
    const ab9 = new Float32Array(sopran.length + Math.round(2 * SR));
    ab9.set(sopran.subarray(Math.round(Math.max(0, t9 - sopranAb) * SR)), 0);
    const stimmen = comboStimmen(song, { sopran: ab9, art });
    const lang = Math.max(...stimmen.map((s) => s.kanaele[0].length));
    const summe = [new Float32Array(lang), new Float32Array(lang)];
    for (const s of stimmen) {
      for (let c = 0; c < 2; c++) for (let i = 0; i < s.kanaele[c].length; i++) summe[c][i] += s.kanaele[c][i];
      const spur = new Float32Array(n);
      dazu(spur, s.kanaele[0].map((v, i) => (Math.abs(v) + Math.abs(s.kanaele[1][i])) / 2), t9);
      comboMund[s.id] = mund(spur, fps, bilder);
      if (s.id === "sopran") dazu(spuren.gesang, spur, 0);
    }
    const nass = summe.map((x) => raum(x, 0.12));
    const f = 10 ** (COMBO_RMS / 20) / rmsLaut(nass[0]);
    // nach dem Schlussakkord kurz stehen lassen, dann weg: es wird wieder gesprochen
    const ausAb = 4 * song.barLength * (60 / song.tempo / song.beatLength) + 0.2;
    for (const x of nass) for (let i = Math.round(ausAb * SR); i < x.length; i++) x[i] *= Math.max(0, 1 - (i / SR - ausAb) / 1.4);
    lege(bus.musik, nass, t9, f, unterSprache);
  }

  // ---------------- zusammen
  const ziel = stereo(dauer);
  for (const b of Object.values(bus)) for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) ziel[c][i] += b[c][i];
  for (const kanal of ziel) for (let i = 0; i < SR * 0.3; i++) kanal[n - 1 - i] *= i / (SR * 0.3);   // am Ende ausblenden

  // Wie weit liegt die Sprache über dem, was Musik ist (Musik, Gesang, Töne der Seite), und über den Geräuschen?
  const block = SR / 20;
  const energie = (kanaele, a) => { let e = 0; for (const k of kanaele) for (let i = a; i < a + block && i < n; i++) e += k[i] * k[i]; return e / 2; };
  const zeilen = gesprochene.map((g) => {
    let sprache = 0, musik = 0, geraeusch = 0;
    for (let a = Math.round(g.t * SR); a < (g.t + g.dauer) * SR; a += block) {
      const s = energie(bus.sprache, a);
      if (s / block < 1e-4) continue;   // Sprechpause
      sprache += s; musik += energie(bus.musik, a) + energie(bus.seite, a) + energie(bus.gesang, a); geraeusch += energie(bus.geraeusch, a);
    }
    const ueber = (x) => (x > 1e-9 * sprache ? Math.round(10 * Math.log10(sprache / x) * 10) / 10 : null);
    return { szene: g.nr, t: Math.round(g.t * 100) / 100, text: g.text, musik: ueber(musik), geraeusch: ueber(geraeusch) };
  });

  const messung = meistern(ziel, pfad);
  const fertig = wavLesen(pfad).kanaele;
  const szenen = d.szene.map((s, k) => {
    const a = Math.round(film.starts[k] * SR), b = Math.round((film.starts[k] + s.dauer) * SR);
    const teil = (kanaele) => kanaele.map((x) => x.subarray(a, b));
    const laut = (kanaele) => { const [l, r] = teil(kanaele); const x = rmsOder(l.map((v, i) => (v + r[i]) / 2)); return x === null ? null : Math.round(db(x) * 10) / 10; };
    return { szene: s.nr, rms: laut(fertig), spitze: Math.round(db(spitzeVon(teil(fertig))) * 10) / 10, sprache: laut(bus.sprache),
      musik: laut(bus.musik), seite: laut(bus.seite), gesang: laut(bus.gesang), geraeusch: laut(bus.geraeusch) };
  });
  const munde = { K: mund(spuren.K, fps, bilder), KE: mund(spuren.KE, fps, bilder), gesang: mund(spuren.gesang, fps, bilder) };
  if (hat(9)) munde.brumm = mund(spuren.brumm, fps, bilder);
  if (finale) munde.combo = comboMund;
  return { ...messung, mund: munde, zeilen, szenen };
}
