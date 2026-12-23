// Die Messungen von film/pruefen.mjs, ohne ffmpeg und Dateisystem: was aus den Ausgaben von ffprobe und ffmpeg, aus den
// verkleinerten Bildern und aus dem Ton herauszulesen ist, und wie daraus Punkte mit ✓, ✗ oder – werden
// (Konzept konzept/erledigt/filmwerkstatt.md, Abschnitt 3; Test: tests/film-pruefen.test.mjs).

// Was verlangt ist. Die Schwellen fürs Bild sind am Film gemessen, der online ist: sein ruhigstes Sekundenfenster
// ändert noch über 1500 Bildpunkte (von 91 260), und kein Bild liegt dort näher als zur Hälfte an „fällt aus der Reihe“.
export const GRENZE = {
  breite: 1080, hoehe: 1350, level: 40, hz: 48000, kanaele: 2, maxBytes: 50e6,
  lufs: -16, lufsSpiel: 0.5, spitze: -1, sprache: 8, tonDauer: 0.1,
  stille: { db: -50, ab: 0.5, lang: 3 },   // unerwartet: ab `lang` immer, ab `ab`, wenn die Mischung dort nicht still ist
  korrelation: 0.8,
  schwarz: 16, einfarbig: 3, blende: { sprung: 10, sek: 0.5 },   // Helligkeit 0…255 und ihre Streuung
  stand: { stufe: 12, punkte: 90, sek: 1 },
  einzeln: { mittel: 3, aussen: 0.4, stufe: 24, punkte: 0.02, aussenPunkte: 0.25 },
};
// auf diese Größe verkleinert werden die Bilder verglichen
export const KLEIN = { breite: 270, hoehe: 338 };

export const zahl = (x, stellen = 1) => x.toFixed(stellen).replace(".", ",");
// Filmzeit als m:ss,hh
export function filmzeit(sek, stellen = 1) {
  const f = 10 ** stellen, ganz = Math.round(sek * f);
  const m = Math.floor(ganz / f / 60);
  return `${m}:${((ganz - m * 60 * f) / f).toFixed(stellen).padStart(stellen ? 3 + stellen : 2, "0").replace(".", ",")}`;
}
export const szeneBei = (film, sek) => film?.szenen.find((s) => sek >= s.start - 1e-6 && sek < s.ende - 1e-6)?.nr ?? film?.szenen.at(-1)?.nr ?? null;
const stelle = (film, sek) => `${filmzeit(sek)}${film ? ` (Szene ${szeneBei(film, sek)})` : ""}`;

export const punkt = (gruppe, name, gut, text) => ({ gruppe, name, ergebnis: gut === null ? "offen" : gut ? "ok" : "fehler", text });
const ZEICHEN = { ok: "✓", fehler: "✗", offen: "–" };
export const zeile = (p) => `${ZEICHEN[p.ergebnis]} ${p.gruppe ? `${p.gruppe} · ` : ""}${p.name}: ${p.text}`;

// Fehlt ein Programm (ffmpeg, gh …), sagt der Fehler von Node nur „spawn … ENOENT“ → ein Satz, der sagt, was zu tun ist
const HOLEN = { ffmpeg: "sudo apt install ffmpeg", ffprobe: "sudo apt install ffmpeg", gh: "sudo apt install gh, dann gh auth login",
  git: "sudo apt install git", python3: "sudo apt install python3" };
export const programmFehlt = (e) => (e?.code === "ENOENT" && /^spawn(Sync)? /.test(e.syscall ?? "")
  ? `Das Programm „${e.path}“ fehlt oder liegt nicht im Suchpfad: installieren (${HOLEN[e.path] ?? e.path}) und den Befehl wiederholen.` : null);

/* Aus einem Strom von Stücken Bilder zu je `n` Bytes machen; `je(bild, nummer)` bekommt jedes (der Puffer wird wieder
 * benutzt – wer es behalten will, kopiert es) */
export function rahmen(n, je) {
  const puffer = Buffer.alloc(n);
  let voll = 0, nummer = 0;
  return (stueck) => {
    for (let i = 0; i < stueck.length;) {
      const m = Math.min(n - voll, stueck.length - i);
      stueck.copy(puffer, voll, i, i + m);
      voll += m; i += m;
      if (voll === n) { je(puffer, nummer++); voll = 0; }
    }
  };
}

// ---------------- Technik

const bruch = (s) => { const [a, b] = String(s || "").split("/").map(Number); return b ? a / b : a; };

/* probe: ffprobe -show_streams -show_format als JSON; soll: { fps, dauer }; dazu die gelesenen Bilder, Lesefehler,
 * Größe und ob moov vor mdat steht */
export function technikPunkte({ probe, soll, bilder, fehler, bytes, faststart }) {
  const v = probe?.streams?.find((s) => s.codec_type === "video"), a = probe?.streams?.find((s) => s.codec_type === "audio");
  const p = (name, gut, text) => punkt("Technik", name, gut, text);
  if (!v) return [p("Lesbarkeit", false, `keine lesbare Videospur${fehler.trim() ? `: ${fehler.trim().split("\n")[0]}` : " – die Datei ist kaputt oder kein Film"}`)];
  const dauer = +probe?.format?.duration, bildDauer = +(v?.duration ?? dauer), toleranz = 1 / soll.fps + 1e-6;
  const sollBilder = Math.round(soll.dauer * soll.fps);
  const farben = [v?.color_primaries, v?.color_transfer, v?.color_space];
  const tonDauer = +a?.duration;   // die Tonspur für sich: Die Dauer der Datei verrät nicht, wenn der Ton früher aufhört
  return [
    p("Dauer", Math.abs(dauer - soll.dauer) <= toleranz && Math.abs(bildDauer - soll.dauer) <= toleranz && Math.abs(tonDauer - soll.dauer) <= GRENZE.tonDauer + 1e-6,
      `Bild ${zahl(bildDauer, 2)} s, Ton ${Number.isFinite(tonDauer) ? `${zahl(tonDauer, 2)} s` : "ohne Angabe"}, im Drehbuch ${zahl(soll.dauer, 2)} s`),
    p("Bildzahl", bilder === sollBilder, `${bilder} Bilder gelesen, laut Drehbuch ${sollBilder}`),
    p("Videoformat", v?.codec_name === "h264" && v.profile === "High" && v.level === GRENZE.level,
      `${v.codec_name} ${v.profile}, Stufe ${zahl(v.level / 10)} (soll: H.264 High 4,0)`),
    p("Bildgröße", v?.width === GRENZE.breite && v?.height === GRENZE.hoehe, `${v?.width} × ${v?.height} (soll: ${GRENZE.breite} × ${GRENZE.hoehe})`),
    p("Bildrate", bruch(v?.r_frame_rate) === soll.fps && bruch(v?.avg_frame_rate) === soll.fps,
      `${zahl(bruch(v?.avg_frame_rate) || 0, 2)} Bilder je Sekunde (soll: ${soll.fps})`),
    p("Pixelformat", v?.pix_fmt === "yuv420p", `${v?.pix_fmt} (soll: yuv420p)`),
    p("Farbraum", farben.every((f) => f === "bt709") && v?.color_range === "tv",
      `${farben.map((f) => f ?? "ohne Angabe").join("/")}, Wertebereich ${v?.color_range ?? "ohne Angabe"} (soll: bt709, tv)`),
    p("Tonformat", a?.codec_name === "aac" && +a.sample_rate === GRENZE.hz && a.channels === GRENZE.kanaele,
      a ? `${a.codec_name}, ${a.sample_rate} Hz, ${a.channels} Kanäle (soll: AAC 48 kHz Stereo)` : "keine Tonspur"),
    p("faststart", faststart, faststart ? "moov steht vor mdat" : "moov steht nicht vor mdat: der Film startet erst, wenn er ganz geladen ist"),
    p("Lesbarkeit", !fehler.trim(), fehler.trim() ? `Lesefehler: ${fehler.trim().split("\n")[0]}` : "ganz ohne Fehler gelesen"),
    p("Größe", bytes < GRENZE.maxBytes, `${zahl(bytes / 1e6)} MB (soll: unter ${GRENZE.maxBytes / 1e6} MB)`),
  ];
}

/* Steht moov vor mdat? `lesen(ab, n)` liefert die Bytes einer MP4; laenge: ihre Größe */
export function istFaststart(lesen, laenge) {
  for (let ab = 0; ab + 8 <= laenge;) {
    const kopf = lesen(ab, 16);
    let n = kopf.readUInt32BE(0);
    const art = kopf.toString("latin1", 4, 8);
    if (art === "moov") return true;
    if (art === "mdat") return false;
    if (n === 1) n = Number(kopf.readBigUInt64BE(8));
    if (n < 8) break;
    ab += n;
  }
  return false;
}

// ---------------- Ton

// aus der Ausgabe von `-af ebur128=peak=true`: die Zusammenfassung am Ende → { lufs, spitze } (null, wenn sie fehlt)
export function lautheitLesen(text) {
  const rest = text.slice(text.lastIndexOf("Summary:"));
  const i = /\bI:\s*(-?[\d.]+|-inf) LUFS/.exec(rest), s = /True peak:\s*\n\s*Peak:\s*(-?[\d.]+|-inf) dBFS/.exec(rest);
  const wert = (m) => (!m ? null : m[1] === "-inf" ? -Infinity : +m[1]);
  return { lufs: wert(i), spitze: wert(s) };
}

// aus der Ausgabe von `-af silencedetect` → [[von, bis]]; eine Stille bis zum Ende endet bei `ende`
export function stilleLesen(text, ende) {
  const aus = [];
  let von = null;
  for (const [, art, wert] of text.matchAll(/silence_(start|end): (-?[\d.]+)/g)) {
    if (art === "start") von = Math.max(0, +wert);
    else if (von !== null) { aus.push([von, +wert]); von = null; }
  }
  if (von !== null && ende > von) aus.push([von, ende]);
  return aus;
}

/* Unerwartete Stille: lange immer; kürzere nur, wo die Mischung (`mischung`, null: nicht vorhanden) nicht auch still ist */
export function stilleUnerwartet(film, mischung) {
  const { ab, lang } = GRENZE.stille;
  const aus = [];
  for (const [von, bis] of film) {
    if (bis - von >= lang) { aus.push([von, bis]); continue; }
    if (!mischung) continue;
    let reste = [[von, bis]];
    for (const [a, b] of mischung) {
      reste = reste.flatMap(([x, y]) => (b + 0.1 <= x || a - 0.1 >= y ? [[x, y]] : [[x, a - 0.1], [b + 0.1, y]].filter(([p, q]) => q > p)));
    }
    aus.push(...reste.filter(([x, y]) => y - x >= ab));
  }
  return aus;
}

// schnelle Fouriertransformation an Ort und Stelle (Länge eine Zweierpotenz)
function fft(re, im, invers) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const w = (invers ? 2 : -2) * Math.PI / len, halb = len >> 1;
    for (let k = 0; k < halb; k++) {
      const c = Math.cos(w * k), s = Math.sin(w * k);
      for (let i = k; i < n; i += len) {
        const j = i + halb, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c;
        re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y;
      }
    }
  }
}

// wo in `lang` passt `kurz` am besten? → { lage, r } (normierte Korrelation)
function passung(kurz, lang) {
  let n = 1;
  while (n < lang.length) n <<= 1;
  const ar = new Float64Array(n), ai = new Float64Array(n), br = new Float64Array(n), bi = new Float64Array(n);
  ar.set(kurz); br.set(lang);
  fft(ar, ai); fft(br, bi);
  for (let i = 0; i < n; i++) { const x = ar[i] * br[i] + ai[i] * bi[i], y = ar[i] * bi[i] - ai[i] * br[i]; ar[i] = x; ai[i] = y; }
  fft(ar, ai, true);
  const summe = new Float64Array(lang.length + 1);
  for (let i = 0; i < lang.length; i++) summe[i + 1] = summe[i] + lang[i] * lang[i];
  let energie = 0;
  for (const v of kurz) energie += v * v;
  let beste = { lage: 0, r: -Infinity };
  for (let lage = 0; lage + kurz.length <= lang.length; lage++) {
    const nenner = Math.sqrt(energie * (summe[lage + kurz.length] - summe[lage]));
    const r = nenner > 0 ? ar[lage] / n / nenner : 0;
    if (r > beste.r) beste = { lage, r };
  }
  return beste;
}

/* Um wie viel ist der Ton des Films gegen die Mischung versetzt? Beides Mono mit `sr` Abtastwerten je Sekunde. An bis zu
 * acht lauten Stellen über den ganzen Film verteilt, gesucht bis ±`weit` Sekunden. → [{ t, versatz (s, positiv: der Ton
 * im Film kommt später), r }] */
export function versatz(mischung, film, sr, { fenster = 4, weit = 1 } = {}) {
  const n = Math.min(mischung.length, film.length);
  const w = Math.min(Math.round(fenster * sr), n), s = Math.round(weit * sr);
  if (w < sr) return [];
  const teile = Math.max(1, Math.min(8, Math.floor(n / w))), aus = [];
  for (let k = 0; k < teile; k++) {
    let ab = -1, laut = 0;
    for (let a = Math.floor(k * n / teile); a < (k + 1) * n / teile && a + w <= n; a += sr) {
      let e = 0;
      for (let i = a; i < a + w; i++) e += mischung[i] * mischung[i];
      if (Math.sqrt(e / w) > laut) { laut = Math.sqrt(e / w); ab = a; }
    }
    if (ab < 0 || laut < 0.005) continue;
    const lang = new Float64Array(w + 2 * s);
    for (let i = 0; i < lang.length; i++) lang[i] = film[ab - s + i] ?? 0;
    const { lage, r } = passung(mischung.subarray(ab, ab + w), lang);
    aus.push({ t: ab / sr, versatz: (lage - s) / sr, r });
  }
  return aus;
}

/* lautheit: aus lautheitLesen; pegel: pegel.json (null: fehlt); stellen: aus versatz() (null: keine Mischung);
 * stille: unerwartete Stücke aus stilleUnerwartet. pegelFehler/mischungFehler: die Datei ist da, aber nicht zu lesen –
 * das ist ein Fehler, nur eine fehlende bleibt „nicht prüfbar“ */
export function tonPunkte({ lautheit, pegel, stellen, stille, fps, film, pegelFehler = null, mischungFehler = null }) {
  const p = (name, gut, text) => punkt("Ton", name, gut, text);
  const { lufs, spitze } = lautheit;
  const aus = [
    p("Lautheit", lufs !== null && Math.abs(lufs - GRENZE.lufs) <= GRENZE.lufsSpiel + 1e-9,
      lufs === null ? "nicht messbar" : `${zahl(lufs)} LUFS (soll: ${GRENZE.lufs} ±${zahl(GRENZE.lufsSpiel)})`),
    p("Spitze", spitze !== null && spitze < GRENZE.spitze,
      spitze === null ? "nicht messbar" : `${zahl(spitze)} dBFS echte Spitze (soll: unter ${GRENZE.spitze})`),
  ];
  if (pegelFehler) aus.push(p("Sprache über Musik", false, `pegel.json ist nicht lesbar (${pegelFehler}): neu bauen`));
  else if (!pegel) aus.push(p("Sprache über Musik", null, "pegel.json fehlt"));
  else {
    const zeilen = (pegel.vokal ?? pegel).zeilen.filter((z) => z.musik !== null && z.musik !== undefined);
    const leise = zeilen.filter((z) => z.musik < GRENZE.sprache);
    aus.push(p("Sprache über Musik", !leise.length, leise.length
      ? leise.map((z) => `„${z.text}“ bei ${filmzeit(z.t)} (Szene ${z.szene}) nur ${zahl(z.musik)} dB`).join(", ")
      : zeilen.length ? `mindestens ${zahl(Math.min(...zeilen.map((z) => z.musik)))} dB (soll: ${GRENZE.sprache} dB)` : "unter keiner gesprochenen Zeile liegt Musik"));
  }
  if (mischungFehler) aus.push(p("Versatz", false, `ton-vokal.wav ist nicht lesbar (${mischungFehler}): neu bauen`));
  else if (!stellen) aus.push(p("Versatz", null, "ton-vokal.wav fehlt"));
  else if (!stellen.length) aus.push(p("Versatz", false, "kein Vergleich mit ton-vokal.wav möglich: Ton zu kurz oder zu leise"));
  else {
    const fremd = stellen.filter((s) => s.r < GRENZE.korrelation);
    const weit = stellen.reduce((m, s) => (Math.abs(s.versatz) > Math.abs(m.versatz) ? s : m));
    aus.push(fremd.length
      ? p("Versatz", false, `der Ton passt nicht zu ton-vokal.wav: ab ${stelle(film, fremd[0].t)} (Übereinstimmung ${zahl(Math.max(0, fremd[0].r), 2)})`)
      : p("Versatz", Math.abs(weit.versatz) < 1 / fps,
        `${zahl(Math.abs(weit.versatz) * 1000, 0)} ms gegen ton-vokal.wav${Math.abs(weit.versatz) < 1 / fps ? "" : `, der Ton kommt ${weit.versatz > 0 ? "zu spät" : "zu früh"}, gemessen ab ${stelle(film, weit.t)}`} (soll: unter ${zahl(1000 / fps, 0)} ms)`));
  }
  aus.push(p("Stille", !stille.length, stille.length
    ? `still von ${stille.slice(0, 4).map(([a, b]) => `${stelle(film, a)} bis ${filmzeit(b)}`).join(", ")}${stille.length > 4 ? ` und ${stille.length - 4} weitere` : ""}`
    : "keine unerwartete Stille"));
  return aus;
}

// ---------------- Bild

// Abstand zweier Graubilder: mittlere Abweichung und wie viele Punkte um mehr als `stufe` abweichen
function abstand(a, b, stufe) {
  let summe = 0, punkte = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] > b[i] ? a[i] - b[i] : b[i] - a[i];
    summe += d;
    if (d > stufe) punkte++;
  }
  return { mittel: summe / a.length, punkte };
}

/* Nimmt die Bilder (Graustufen, ein Byte je Punkt) der Reihe nach an; ergebnis() nennt, was auffällt (Bildnummern). */
export function bildPruefer(fps) {
  const schwarz = [], einfarbig = [], stand = [], einzeln = [];
  let n = 0, vor = null, davor = null, anker = null, ankerAb = 0, offen = null, letzter = null;
  const dazuRun = (liste, i) => { const l = liste.at(-1); if (l && l.bis === i - 1) l.bis = i; else liste.push({ von: i, bis: i }); };
  const standEnde = (bis) => { if (anker && bis - ankerAb >= Math.round(GRENZE.stand.sek * fps)) stand.push({ von: ankerAb, bis: bis - 1 }); };
  return {
    dazu(bild) {
      const b = Uint8Array.from(bild), i = n++;
      let summe = 0, quadrate = 0;
      for (let k = 0; k < b.length; k++) { summe += b[k]; quadrate += b[k] * b[k]; }
      const hell = summe / b.length, streuung = Math.sqrt(Math.max(0, quadrate / b.length - hell * hell));
      const zumVor = vor ? abstand(vor, b, GRENZE.einzeln.stufe) : null;
      // schwarz oder eine einzige Farbe; bei dieser zählt, ob sie weich kommt und geht (eine Blende ist gewollt)
      if (hell < GRENZE.schwarz) dazuRun(schwarz, i);
      else if (streuung < GRENZE.einfarbig) {
        if (offen && offen.bis === i - 1) offen.bis = i;
        else { offen = { von: i, bis: i, sprung: zumVor?.mittel ?? 0 }; einfarbig.push(offen); }
      }
      if (offen && offen.bis === i - 1) { offen.sprung = Math.max(offen.sprung, zumVor.mittel); offen = null; }
      // Standbild: bleibt gegen das erste Bild der Folge (nicht nur gegen das vorige) fast alles gleich?
      if (!anker || abstand(anker, b, GRENZE.stand.stufe).punkte > GRENZE.stand.punkte) { standEnde(i); anker = b; ankerAb = i; }
      // fällt das vorige Bild aus der Reihe: anders als beide Nachbarn, die einander gleichen?
      if (davor) {
        const aussen = abstand(davor, b, GRENZE.einzeln.stufe), g = GRENZE.einzeln;
        const mittel = Math.min(letzter.mittel, zumVor.mittel), punkte = Math.min(letzter.punkte, zumVor.punkte);
        if ((mittel > g.mittel && aussen.mittel < g.aussen * mittel) || (punkte > g.punkte * b.length && aussen.punkte < g.aussenPunkte * punkte)) einzeln.push(i - 1);
      }
      davor = vor; vor = b; letzter = zumVor;
    },
    ergebnis() {
      standEnde(n);
      anker = null;
      const lang = Math.round(GRENZE.blende.sek * fps);
      const weich = (r) => r.sprung < GRENZE.blende.sprung && r.bis - r.von < lang;
      return { bilder: n, schwarz, leer: einfarbig.filter((r) => !weich(r)), blenden: einfarbig.filter(weich), stand, einzeln };
    },
  };
}

export function bildPunkte(e, fps, film) {
  const p = (name, gut, text) => punkt("Bild", name, gut, text);
  const stellen = (runs) => `${runs.slice(0, 4).map((r) => `${stelle(film, r.von / fps)}${r.bis > r.von ? `, ${r.bis - r.von + 1} Bilder` : ""}`).join("; ")}${runs.length > 4 ? ` und ${runs.length - 4} weitere` : ""}`;
  const leer = [...e.schwarz.map((r) => ({ ...r, art: "schwarz" })), ...e.leer.map((r) => ({ ...r, art: "leer" }))].sort((a, b) => a.von - b.von);
  return [
    p("Schwarz oder leer", !leer.length, leer.length
      ? `${[...new Set(leer.map((r) => r.art))].join(" und ")} bei ${stellen(leer)}`
      : `keines${e.blenden.length ? ` (weiche Blende über eine Farbe bei ${stellen(e.blenden)})` : ""}`),
    p("Standbild", !e.stand.length, e.stand.length
      ? `nichts bewegt sich bei ${e.stand.slice(0, 4).map((r) => `${stelle(film, r.von / fps)}, ${zahl((r.bis - r.von + 1) / fps)} s`).join("; ")}${e.stand.length > 4 ? ` und ${e.stand.length - 4} weitere` : ""}`
      : "keines"),
    p("Einzelne Bilder", !e.einzeln.length, e.einzeln.length
      ? `aus der Reihe: ${e.einzeln.slice(0, 6).map((i) => stelle(film, i / fps)).join("; ")}${e.einzeln.length > 6 ? ` und ${e.einzeln.length - 6} weitere` : ""}`
      : "keines fällt aus der Reihe"),
  ];
}

// das Urteil in einem Satz; was nicht geprüft werden konnte, wird beim Namen genannt
export function urteil(punkte) {
  const fehler = punkte.filter((p) => p.ergebnis === "fehler").length, offen = punkte.filter((p) => p.ergebnis === "offen");
  const nicht = offen.length ? `nicht geprüft: ${offen.map((p) => p.name).join(", ")}` : "";
  if (fehler) return `Urteil: nicht in Ordnung – ${fehler} Fehler in ${punkte.length} Punkten${nicht ? `; ${nicht}` : ""}.`;
  return nicht ? `Urteil: in Ordnung, ${nicht} (${punkte.length - offen.length} von ${punkte.length} Punkten geprüft, kein Fehler).`
    : `Urteil: in Ordnung – ${punkte.length} von ${punkte.length} Punkten geprüft, kein Fehler.`;
}
