// Die Läufe über die echte Seite und was aus ihnen wird (Ton, film.json). Voller Bau, --skizze (bauen.mjs) und
// aktuell.mjs nehmen denselben Code: was hier steht, bestimmt Bild und Ton und gehört darum zum Stand des Films
// (seitenstand.mjs).
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { pruefen, gesprochen, satzId, filmDaten } from "./drehbuch.mjs";
import { Film } from "./dreh.mjs";
import { liedLaden } from "./szenen.mjs";
import { startLauf, hauptLauf, finaleLauf } from "./haupt.mjs";
import { gesangsLauf, lesenLauf, lagenLauf } from "./trainer.mjs";
import { mischen } from "./mischen.mjs";
import { STELLEN } from "./stellen.mjs";

export const VOKAL = "vokal", FLOETE = "floete";   // die Fassungen des Gesangs; der Film zeigt den Vokal (E-5)
export const RASTER = 15;                          // die Skizze hält nur jedes 15. Bild fest (zwei je Sekunde)

// Szenen, die ein Handy mit der Seite zeigen (und darum Seitenbilder haben)
export const hatSeite = (nr) => nr in STELLEN;

// die gesprochenen Sätze (nur neue gehen zu Azure), samt Prüfung des Drehbuchs mit ihren Längen
export function sprache(d) {
  const saetze = JSON.parse(execFileSync("python3", [fileURLToPath(new URL("./sprache.py", import.meta.url))], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }));
  const laengen = Object.fromEntries(Object.entries(saetze).map(([k, v]) => [k, v.dauer]));
  const fehler = pruefen(d, laengen);
  if (fehler.length) throw new Error(`Das Drehbuch stimmt nicht:\n  ${fehler.join("\n  ")}`);
  d.szene.forEach((s) => s.zeile.forEach((z, i) => {
    if (gesprochen(z) && Math.abs(laengen[satzId(s, i)] - z.laenge) > 0.05)
      console.log(`  Hinweis: „${z.text}“ dauert jetzt ${laengen[satzId(s, i)]} s, im Drehbuch steht laenge = ${z.laenge}`);
  }));
  return { saetze, laengen };
}

// die gemerkten Schrittlisten eines früheren Baus übernehmen (nach Inhalt benannt: eine veraltete wird nie genommen)
export function cacheVorfuellen(cache, vorlage) {
  if (!existsSync(vorlage)) return;
  mkdirSync(cache, { recursive: true });
  for (const n of readdirSync(vorlage).filter((x) => /^liste-\w+\.json$/.test(x))) if (!existsSync(join(cache, n))) copyFileSync(join(vorlage, n), join(cache, n));
}

/* Wohin ein Lauf unter film/build/ schreibt: Skizze und Entwurf haben einen eigenen Ordner und lassen den vollen Bau in
 * Ruhe. `abfrage` sagt der Bühnenseite, wo sie film.json und die Seitenbilder findet. */
export function bauOrdner(build, { skizze = false, entwurf = false } = {}) {
  const unter = skizze ? "skizze" : entwurf ? "entwurf" : "";
  return { ordner: join(build, unter), abfrage: unter ? `?daten=../build/${unter}/` : "" };
}

/* Alle Läufe über die Seite. `ordner`: dorthin die Seitenbilder (<ordner>/<Szene>/<Bild>.jpg), nur Bilder im `raster`
 * und, mit `nur` (Index der Szene), nur die dieser Szene. `floete`: zusätzlich ein Lauf ohne Bilder, in dem die Flöte
 * singt – der Trainer muss dasselbe sagen. `melde(anteil)` alle paar Sekunden. → { film, floeteFilm } */
export async function seitenLaeufe(d, { br, basis, ordner, cache = null, parallel = 4, raster = 1, nur = null, entwurf = false, floete = false, sag = () => {}, melde = () => {} }) {
  const bildwerte = entwurf ? { faktor: 1.2, guete: 75 } : {};
  const neuerFilm = (bilder) => new Film(d, { ordner: bilder ? ordner : null, sag, raster,
    aufnehmen: (nr) => nur === null || d.szene[nur].nr === nr, ...bildwerte });
  const film = neuerFilm(true), probe = floete ? neuerFilm(false) : null;
  const hat = (nr) => d.szene.some((s) => s.nr === nr);
  const fertig = async (...nummern) => { for (const nr of nummern) if (hat(nr)) await film.fertig(nr); };
  await rm(ordner + "-neu", { recursive: true, force: true });

  // Ketten von Läufen; jede Kette hat eine Seite offen, die erste zum Singen der Schrittliste kurz eine zweite
  const ketten = [
    async () => {
      await startLauf(film, br, basis);
      const { speicher } = await hauptLauf(film, br, basis, { cache });
      await fertig(2, 3, 4, 5, 6, 7);
      await finaleLauf(film, br, basis, speicher);
      await fertig(12);
      if (!probe) return;
      // Vokal oder Flöte: der Trainer muss in beiden Fassungen dasselbe sagen
      await hauptLauf(probe, br, basis, { art: FLOETE, nurTrainer: true });
      await finaleLauf(probe, br, basis, speicher, { art: FLOETE });
    },
    async () => { await gesangsLauf(film, br, basis); await fertig(9); },
    async () => { await lesenLauf(film, br, basis); await fertig(10); await lagenLauf(film, br, basis); await fertig(11); },
  ];
  const soll = d.szene.filter((s) => hatSeite(s.nr)).reduce((a, s) => a + Math.round(s.dauer * d.fps), 0);
  const uhr = setInterval(() => melde(Math.min(0.99, film.bildzahl.reduce((a, x) => a + x, 0) / soll)), 3000);
  uhr.unref();
  try {
    const offen = [...ketten];
    await Promise.all(Array.from({ length: Math.min(parallel, offen.length) }, async () => { while (offen.length) await offen.shift()(); }));
  } finally { clearInterval(uhr); }
  for (const [was, text] of Object.entries(film.ergebnis).sort()) sag(`Seite ${was}: ${[].concat(text).join(" | ")}`);
  if (probe) {
    for (const was of Object.keys(probe.ergebnis)) {
      if (probe.ergebnis[was] !== film.ergebnis[was]) throw new Error(`${was}: Vokal und Flöte bringen vor dem Trainer nicht dasselbe (Flöte: ${probe.ergebnis[was]})`);
    }
    sag(`Vokal und Flöte: gleiche Ergebnisse (${Object.keys(probe.ergebnis).join(", ")})`);
  }
  return { film, floeteFilm: probe };
}

/* Ton mischen (je Fassung eine WAV), pegel.json und film.json nach `ordner` schreiben */
export function vertonen(d, film, { saetze, laengen, ordner, floete = false, raster = 1, sag = () => {} }) {
  const song = liedLaden(d.stueck);
  let mund = null;
  const pegel = {};
  mkdirSync(ordner, { recursive: true });
  for (const art of floete ? [VOKAL, FLOETE] : [VOKAL]) {
    const m = mischen({ film, saetze, song, art, pfad: join(ordner, `ton-${art}.wav`) });
    mund ||= m.mund;
    pegel[art] = { lufs: m.lufs, spitze: m.spitze, zeilen: m.zeilen, szenen: m.szenen };
    sag(`  ton-${art}.wav: ${m.lufs} LUFS, Spitze ${m.spitze} dBFS, Sprache über Musik mindestens ${Math.min(...m.zeilen.map((z) => z.musik ?? Infinity))} dB`);
    if (!(m.spitze < -1)) throw new Error(`ton-${art}.wav übersteuert: Spitze ${m.spitze} dBFS`);
    const leise = m.zeilen.filter((z) => z.musik !== null && z.musik < 8);
    if (leise.length) throw new Error(`ton-${art}.wav: die Sprache liegt weniger als 8 dB über der Musik: ${leise.map((z) => `„${z.text}“ ${z.musik} dB`).join(", ")}`);
  }
  writeFileSync(join(ordner, "pegel.json"), JSON.stringify(pegel, null, 1) + "\n");
  const noten = d.szene.flatMap((s) => (s.zeile.some((z) => z.wer === "silben") ? film.noten[s.nr] : []));
  const daten = filmDaten(d, { noten, stellen: film.stellen, tipps: film.tipps, wische: film.wische,
    ansichten: film.ansichten, ereignisse: film.ereignisse }, laengen, mund);
  // `raster` sagt der Bühne, dass es nicht zu jedem Bild ein Foto gibt (nur die Skizze)
  writeFileSync(join(ordner, "film.json"), JSON.stringify(raster > 1 ? { ...daten, raster } : daten, null, 1) + "\n");
}
