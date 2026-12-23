// Baut den Film: Sprache, Bilder der echten Seite, Ton in zwei Fassungen, film.json für die Bühne und – sobald die
// Bühne (film/buehne/index.html) alle Szenen zeichnen kann – die MP4 und das Vorschaubild der Probeseite
// (docs/film/vorschau.jpg) und schreibt, was die Filmseite docs/film/index.html aus dem Drehbuch zeigt (ändert sich
// eines davon, danach python3 tools/stempel.py).
//
//     node film/bauen.mjs [--szene 6] [--probe] [--entwurf] [--parallel 4]
//                        [--frisch] [--buehne <Seite>] [--vorschau] [--filmseite] [--nur-film]
//
// --szene n    nur die Bilder (und die MP4) dieser Szene neu; Ton und film.json gelten immer für alles
// --probe      nur die Probeszene (Szene 5 und 6), für sich gezählt ab 0:00
// --entwurf    kleinere Bilder und MP4, schneller
// --parallel n so viele Seiten rechnen nebeneinander (höchstens die halbe Zahl der Kerne)
// --frisch     auch die Schrittliste neu singen (sonst gemerkt unter build/cache)
// --buehne p   eine andere Bühnenseite als film/buehne/index.html (muss im Repo liegen)
// --vorschau   nur das Vorschaubild (ohne Sprache, Seite und Ton)
// --filmseite  nur die Filmseite aus dem Drehbuch (ohne Chrome, Sprache und Ton)
// --nur-film   nur Bühne und MP4 aus dem, was unter film/build/ schon liegt (Seitenbilder, film.json, ton-*.wav)
//
// Browser-Profile und Zwischendateien liegen unter ~/.cache/vanillekipferl-film/tmp (/tmp ist dafür oft zu klein).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { availableParallelism, homedir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { server, browser, WURZEL } from "./seite.mjs";
import { laden, pruefen, auswahl, anfaenge, gesamtDauer, gesprochen, satzId, filmDaten } from "./drehbuch.mjs";
import { Film } from "./dreh.mjs";
import { liedLaden } from "./szenen.mjs";
import { startLauf, hauptLauf, finaleLauf } from "./haupt.mjs";
import { gesangsLauf, lesenLauf, lagenLauf } from "./trainer.mjs";
import { mischen } from "./mischen.mjs";
import { buehneBilder, mp4, vorschauBild } from "./video.mjs";
import { filmSeite } from "./filmseite.mjs";

const { values: a } = parseArgs({ options: { szene: { type: "string" }, probe: { type: "boolean", default: false },
  entwurf: { type: "boolean", default: false }, parallel: { type: "string" }, frisch: { type: "boolean", default: false },
  buehne: { type: "string" }, vorschau: { type: "boolean", default: false }, filmseite: { type: "boolean", default: false },
  "nur-film": { type: "boolean", default: false } } });

const BUILD = join(WURZEL, "film", "build");
const ARTEN = ["vokal", "floete"];   // die erste ist die Vorgabe
const start = Date.now();
const sag = (text) => console.log(`[${String(Math.round((Date.now() - start) / 1000)).padStart(3)} s] ${text}`);
const buehne = resolve(a.buehne || join(WURZEL, "film", "buehne", "index.html"));
const VORSCHAU = join(WURZEL, "docs", "film", "vorschau.jpg");
const FILMSEITE = join(WURZEL, "docs", "film", "index.html");
process.env.TMPDIR = join(homedir(), ".cache", "vanillekipferl-film", "tmp");   // Chrome und FluidSynth, auch als Kinder
mkdirSync(process.env.TMPDIR, { recursive: true });

// nur schreiben, wenn es anders aussieht: sonst bleibt der Versionsstempel gültig
async function vorschau(br, web) {
  const { jpg, guete } = await vorschauBild(br, web.basis, buehne);
  const alt = await readFile(VORSCHAU).catch(() => null);
  const neu = !alt?.equals(jpg);
  if (neu) { await mkdir(dirname(VORSCHAU), { recursive: true }); await writeFile(VORSCHAU, jpg); }
  sag(`${relative(WURZEL, VORSCHAU)}: ${Math.round(jpg.length / 1000)} KB (Güte ${guete}), ${neu ? "neu – python3 tools/stempel.py ausführen" : "unverändert"}`);
}

async function filmseite(d) {
  const alt = await readFile(FILMSEITE, "utf8"), neu = filmSeite(alt, d);
  if (neu !== alt) await writeFile(FILMSEITE, neu);
  sag(`${relative(WURZEL, FILMSEITE)}: ${neu === alt ? "unverändert" : "neu – python3 tools/stempel.py ausführen"}`);
}

// die Szenen, für die die Bühne noch keine Zeichnung hat (szenen/<nr>-….js neben der Seite)
function ohneZeichnung(szenen) {
  const ordner = join(dirname(buehne), "szenen");
  if (!existsSync(ordner)) return [];
  const da = new Set(readdirSync(ordner).map((f) => parseInt(f, 10)));
  return szenen.map((s) => s.nr).filter((nr) => !da.has(nr));
}

// Bühne Bild für Bild und daraus die MP4: der ganze Film (oder mit --szene eine Szene) in beiden Fassungen
async function filmBilder(br, web, dauer) {
  const fehlt = existsSync(buehne) ? ohneZeichnung(nur === null ? d.szene : [d.szene[nur]]) : null;
  if (!fehlt) return sag("Keine Bühne (film/buehne/index.html fehlt): ohne MP4");
  if (fehlt.length) return sag(`Bühne ohne Zeichnung für Szene ${fehlt.join(", ")}: ohne MP4`);
  const fps = d.fps, start = nur === null ? 0 : anfaenge(d)[nur];
  const [von, bis] = [Math.round(start * fps), Math.round((nur === null ? dauer : start + d.szene[nur].dauer) * fps)];
  const ordner = join(BUILD, "buehne-bilder"), seiten = Math.max(1, Math.min(Math.floor(availableParallelism() / 2), +(a.parallel || 6)));
  sag(`Bühne: ${bis - von} Bilder, ${seiten} Seiten nebeneinander`);
  await buehneBilder(br, web.basis, buehne, { fps, von, bis, ordner, parallel: seiten, melde: (n) => sag(`Bühne: ${n}/${bis - von} Bilder`) });
  const zusatz = `${nur === null ? "" : `-szene-${d.szene[nur].nr}`}${a.entwurf ? "-entwurf" : ""}`;
  for (const art of ARTEN) {
    const ziel = join(BUILD, `${a.probe ? "probe" : "einfuehrung"}-${art}${zusatz}.mp4`);
    mp4(ordner, fps, join(BUILD, `ton-${art}.wav`), ziel, { ab: von / fps, bilder: bis - von, entwurf: a.entwurf });
    sag(`  ${ziel}`);
  }
  // die Vorgabe (Gesang als Vokal) trägt den Namen ohne Fassung
  if (!a.probe && !zusatz) { await copyFile(join(BUILD, `einfuehrung-${ARTEN[0]}.mp4`), join(BUILD, "einfuehrung.mp4")); sag(`  ${join(BUILD, "einfuehrung.mp4")} (= ${ARTEN[0]})`); }
  if (a.probe && nur === null && !a.entwurf) await vorschau(br, web);
}

if (a.filmseite) {
  await filmseite(laden());
  process.exit(0);
}

if (a.vorschau) {
  if (!existsSync(buehne)) { console.error(`Keine Bühne: ${buehne} fehlt`); process.exit(1); }
  const web = await server(), br = await browser();
  try { await vorschau(br, web); } finally { await br.close(); await web.zu(); }
  process.exit(0);
}

const ganz = laden();
if (!a.probe) await filmseite(ganz);
const d = a.probe ? auswahl(ganz, [5, 6]) : ganz;
const nur = a.szene === undefined ? null : d.szene.findIndex((s) => s.nr === +a.szene);
if (nur === -1) { console.error(`Szene ${a.szene} steht nicht im Drehbuch (${d.szene.map((s) => s.nr).join(", ")})`); process.exit(1); }
const parallel = Math.max(1, Math.min(Math.floor(availableParallelism() / 2), 4, +(a.parallel || 4)));

if (a["nur-film"]) {
  const da = JSON.parse(await readFile(join(BUILD, "film.json"), "utf8"));
  if (da.dauer !== gesamtDauer(d)) { console.error("film/build/film.json passt nicht zum Drehbuch: zuerst ohne --nur-film bauen"); process.exit(1); }
  const web = await server(), br = await browser();
  try { await filmBilder(br, web, da.dauer); } finally { await br.close(); await web.zu(); }
  sag("fertig");
  process.exit(0);
}

sag("Sprache");
const saetze = JSON.parse(execFileSync("python3", [fileURLToPath(new URL("./sprache.py", import.meta.url))], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }));
const laengen = Object.fromEntries(Object.entries(saetze).map(([k, v]) => [k, v.dauer]));
const fehler = pruefen(d, laengen);
if (fehler.length) { console.error(`Das Drehbuch stimmt nicht:\n  ${fehler.join("\n  ")}`); process.exit(1); }
d.szene.forEach((s) => s.zeile.forEach((z, i) => {
  if (gesprochen(z) && Math.abs(laengen[satzId(s, i)] - z.laenge) > 0.05)
    console.log(`  Hinweis: „${z.text}“ dauert jetzt ${laengen[satzId(s, i)]} s, im Drehbuch steht laenge = ${z.laenge}`);
}));

const entwurf = a.entwurf ? { faktor: 1.2, guete: 75 } : {};
const neuerFilm = (bilder) => new Film(d, { ordner: bilder ? join(BUILD, "seite") : null, sag,
  aufnehmen: (nr) => nur === null || d.szene[nur].nr === nr, ...entwurf });
const film = neuerFilm(true), probeFloete = neuerFilm(false), cache = a.frisch ? null : join(BUILD, "cache");
const hat = (nr) => d.szene.some((s) => s.nr === nr);
const fertig = async (...nummern) => { for (const nr of nummern) if (hat(nr)) await film.fertig(nr); };
await rm(join(BUILD, "seite-neu"), { recursive: true, force: true });

sag(`Seite: Läufe, ${parallel} nebeneinander`);
const web = await server(), br = await browser();
let ok = false;
try {
  // Ketten von Läufen; jede Kette hat eine Seite offen, die erste zum Singen der Schrittliste kurz eine zweite
  const ketten = a.probe
    ? [async () => {
        await hauptLauf(film, br, web.basis, { probe: true });
        await fertig(5, 6);
        await hauptLauf(probeFloete, br, web.basis, { probe: true, art: "floete", nurTrainer: true });
      }]
    : [
        async () => {
          await startLauf(film, br, web.basis);
          const { speicher } = await hauptLauf(film, br, web.basis, { cache });
          await fertig(2, 3, 4, 5, 6, 7);
          await finaleLauf(film, br, web.basis, speicher);
          await fertig(12);
          // Vokal oder Flöte: der Trainer muss in beiden Fassungen dasselbe sagen
          await hauptLauf(probeFloete, br, web.basis, { art: "floete", nurTrainer: true });
          await finaleLauf(probeFloete, br, web.basis, speicher, { art: "floete" });
        },
        async () => { await gesangsLauf(film, br, web.basis); await fertig(9); },
        async () => { await lesenLauf(film, br, web.basis); await fertig(10); await lagenLauf(film, br, web.basis); await fertig(11); },
      ];
  const offen = [...ketten];
  await Promise.all(Array.from({ length: Math.min(parallel, offen.length) }, async () => { while (offen.length) await offen.shift()(); }));
  for (const [was, text] of Object.entries(film.ergebnis).sort()) sag(`Seite ${was}: ${[].concat(text).join(" | ")}`);
  for (const was of Object.keys(probeFloete.ergebnis)) {
    if (probeFloete.ergebnis[was] !== film.ergebnis[was]) throw new Error(`${was}: Vokal und Flöte bringen vor dem Trainer nicht dasselbe (Flöte: ${probeFloete.ergebnis[was]})`);
  }
  sag(`Vokal und Flöte: gleiche Ergebnisse (${Object.keys(probeFloete.ergebnis).join(", ")})`);

  sag("Ton");
  const song = liedLaden(d.stueck);
  let mund = null;
  const pegel = {};
  for (const art of ARTEN) {
    const m = mischen({ film, saetze, song, art, pfad: join(BUILD, `ton-${art}.wav`) });
    mund ||= m.mund;
    pegel[art] = { lufs: m.lufs, spitze: m.spitze, zeilen: m.zeilen, szenen: m.szenen };
    sag(`  ton-${art}.wav: ${m.lufs} LUFS, Spitze ${m.spitze} dBFS, Sprache über Musik mindestens ${Math.min(...m.zeilen.map((z) => z.musik ?? Infinity))} dB`);
    if (!(m.spitze < -1)) throw new Error(`ton-${art}.wav übersteuert: Spitze ${m.spitze} dBFS`);
    const leise = m.zeilen.filter((z) => z.musik !== null && z.musik < 8);
    if (leise.length) throw new Error(`ton-${art}.wav: die Sprache liegt weniger als 8 dB über der Musik: ${leise.map((z) => `„${z.text}“ ${z.musik} dB`).join(", ")}`);
  }
  await writeFile(join(BUILD, "pegel.json"), JSON.stringify(pegel, null, 1) + "\n");
  const noten = d.szene.flatMap((s) => (s.zeile.some((z) => z.wer === "silben") ? film.noten[s.nr] : []));
  await writeFile(join(BUILD, "film.json"), JSON.stringify(filmDaten(d, { noten, stellen: film.stellen, tipps: film.tipps, wische: film.wische,
    ansichten: film.ansichten, ereignisse: film.ereignisse }, laengen, mund), null, 1) + "\n");
  sag("film.json geschrieben");

  await filmBilder(br, web, film.dauer);
  ok = true;
} finally { await br.close(); await web.zu(); }
if (ok) sag("fertig");
