// Baut den Film (Stand: die Probeszene, Szene 5 und 6): Sprache, Bilder der echten Seite, Ton in zwei Fassungen,
// film.json für die Bühne und – sobald es film/buehne/index.html gibt – die MP4 und das Vorschaubild der Probeseite
// (docs/film/vorschau.jpg; ändert es sich, danach python3 tools/stempel.py).
//
//     NODE_PATH=<Ordner mit playwright-core> node film/bauen.mjs [--szene 6] [--entwurf] [--parallel 4] [--buehne <Seite>] [--vorschau]
//
// --szene n    nur die Bilder (und die MP4) dieser Szene neu; Ton und film.json gelten immer für alles
// --entwurf    kleinere Bilder und MP4, schneller
// --parallel n so viele Chrome-Seiten rechnen nebeneinander (höchstens die halbe Zahl der Kerne)
// --buehne p   eine andere Bühnenseite als film/buehne/index.html (muss im Repo liegen)
// --vorschau   nur das Vorschaubild (ohne Sprache, Seite und Ton)
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { server, browser, WURZEL } from "./seite.mjs";
import { laden, pruefen, anfaenge, gesamtDauer, gesprochen, satzId, filmDaten } from "./drehbuch.mjs";
import { probeLauf, liedLaden } from "./szenen.mjs";
import { mischen } from "./mischen.mjs";
import { buehneBilder, mp4, vorschauBild } from "./video.mjs";

const { values: a } = parseArgs({ options: { szene: { type: "string" }, entwurf: { type: "boolean", default: false },
  parallel: { type: "string" }, buehne: { type: "string" }, vorschau: { type: "boolean", default: false } } });

const BUILD = join(WURZEL, "film", "build");
const ARTEN = ["vokal", "floete"];
const start = Date.now();
const sag = (text) => console.log(`[${String(Math.round((Date.now() - start) / 1000)).padStart(3)} s] ${text}`);
const buehne = resolve(a.buehne || join(WURZEL, "film", "buehne", "index.html"));
const VORSCHAU = join(WURZEL, "docs", "film", "vorschau.jpg");

// nur schreiben, wenn es anders aussieht: sonst bleibt der Versionsstempel gültig
async function vorschau(br, web) {
  const { jpg, guete } = await vorschauBild(br, web.basis, buehne);
  const alt = await readFile(VORSCHAU).catch(() => null);
  const neu = !alt?.equals(jpg);
  if (neu) { await mkdir(dirname(VORSCHAU), { recursive: true }); await writeFile(VORSCHAU, jpg); }
  sag(`${relative(WURZEL, VORSCHAU)}: ${Math.round(jpg.length / 1000)} KB (Güte ${guete}), ${neu ? "neu – python3 tools/stempel.py ausführen" : "unverändert"}`);
}

if (a.vorschau) {
  if (!existsSync(buehne)) { console.error(`Keine Bühne: ${buehne} fehlt`); process.exit(1); }
  const web = await server(), br = await browser();
  try { await vorschau(br, web); } finally { await br.close(); await web.zu(); }
  process.exit(0);
}

const d = laden();
const nur = a.szene === undefined ? null : d.szene.findIndex((s) => s.nr === +a.szene);
if (nur === -1) { console.error(`Szene ${a.szene} steht nicht im Drehbuch (${d.szene.map((s) => s.nr).join(", ")})`); process.exit(1); }
const parallel = Math.max(1, Math.min(Math.floor(availableParallelism() / 2), +(a.parallel || 4)));
const starts = anfaenge(d), bilder = Math.round(gesamtDauer(d) * d.fps);
const [von, bis] = nur === null ? [0, bilder] : [Math.round(starts[nur] * d.fps), Math.round((starts[nur] + d.szene[nur].dauer) * d.fps)];

sag("Sprache");
const saetze = JSON.parse(execFileSync("python3", [fileURLToPath(new URL("./sprache.py", import.meta.url))], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }));
const laengen = Object.fromEntries(Object.entries(saetze).map(([k, v]) => [k, v.dauer]));
const fehler = pruefen(d, laengen);
if (fehler.length) { console.error(`Das Drehbuch stimmt nicht:\n  ${fehler.join("\n  ")}`); process.exit(1); }
d.szene.forEach((s) => s.zeile.forEach((z, i) => {
  if (gesprochen(z) && Math.abs(laengen[satzId(s, i)] - z.laenge) > 0.05)
    console.log(`  Hinweis: „${z.text}“ dauert jetzt ${laengen[satzId(s, i)]} s, im Drehbuch steht laenge = ${z.laenge}`);
}));

// Bilder der Seite: jede Seite läuft durch beide Szenen und speichert ihr Stück – jeder Lauf geht gleich aus
const seiten = join(BUILD, "seite");
for (const [k, s] of d.szene.entries()) {
  const ordner = join(seiten, String(s.nr).padStart(2, "0"));
  if (nur === null || nur === k) await rm(ordner, { recursive: true, force: true });
  await mkdir(ordner, { recursive: true });
}
sag(`Seite: ${bis - von} Bilder in ${parallel} Läufen, dazu ein Lauf mit Flötenklang`);
const web = await server(), br = await browser();
let ok = false;
try {
  const teil = Math.ceil((bis - von) / parallel), stand = new Array(parallel).fill(0);
  let gemeldet = 0;
  const melde = (i) => (n) => {
    stand[i] = n;
    const summe = stand.reduce((x, y) => x + y, 0);
    if (summe - gemeldet >= 150) { gemeldet = summe; sag(`Seite: ${summe}/${bis - von} Bilder`); }
  };
  const entwurf = a.entwurf ? { faktor: 1.2, guete: 75 } : {};
  const laeufe = Array.from({ length: parallel }, (_, i) =>
    probeLauf(br, web.basis, d, { art: "vokal", ordner: seiten, aufnehmen: (f) => f >= von + i * teil && f < Math.min(bis, von + (i + 1) * teil), melde: melde(i), ...entwurf }));
  laeufe.push(probeLauf(br, web.basis, d, { art: "floete" }));
  const ergebnisse = await Promise.all(laeufe);
  const lauf = { vokal: ergebnisse[0], floete: ergebnisse[ergebnisse.length - 1] };

  // alle Läufe müssen dasselbe gesehen haben
  const gleich = (x) => JSON.stringify([x.stellen, x.tipps, x.wische, x.ergebnis]);
  if (ergebnisse.slice(0, -1).some((x) => gleich(x) !== gleich(lauf.vokal))) throw new Error("Die Läufe sind nicht gleich ausgegangen: die Seite ist nicht wiederholbar gerechnet");
  for (const art of ARTEN) sag(`Trainer (${art}): ${lauf[art].ergebnis.zusammenfassung} – ${lauf[art].ergebnis.blase}`);
  if (JSON.stringify(lauf.vokal.ergebnis) !== JSON.stringify(lauf.floete.ergebnis)) throw new Error("Vokal und Flöte bringen vor dem Trainer nicht dasselbe Ergebnis");
  for (const s of d.szene) {
    const da = (await readdir(join(seiten, String(s.nr).padStart(2, "0")))).length, soll = Math.round(s.dauer * d.fps);
    if (da !== soll && (nur === null || d.szene[nur] === s)) throw new Error(`Szene ${s.nr}: ${da} von ${soll} Bildern`);
  }

  sag("Ton");
  const song = liedLaden(d.stueck), mundArten = {};
  for (const art of ARTEN) {
    const m = mischen({ d, lauf: lauf[art], saetze, song, pfad: join(BUILD, `ton-${art}.wav`) });
    mundArten[art] = m.mund;
    sag(`  ton-${art}.wav: ${m.lufs} LUFS, Spitze ${m.spitze} dBFS`);
    if (!(m.spitze < -1)) throw new Error(`ton-${art}.wav übersteuert: Spitze ${m.spitze} dBFS`);
  }
  await writeFile(join(BUILD, "film.json"), JSON.stringify(filmDaten(d, lauf.vokal, laengen, mundArten.vokal), null, 1) + "\n");
  sag("film.json geschrieben");

  if (!existsSync(buehne)) sag("Keine Bühne (film/buehne/index.html fehlt): ohne MP4 und Vorschaubild");
  else {
    const ordner = join(BUILD, "buehne-bilder");
    sag(`Bühne: ${bis - von} Bilder`);
    await buehneBilder(br, web.basis, buehne, { fps: d.fps, von, bis, ordner, parallel, melde: (n) => sag(`Bühne: ${n}/${bis - von} Bilder`) });
    for (const art of ARTEN) {
      const ziel = join(BUILD, `einfuehrung-${art}${nur === null ? "" : `-szene-${d.szene[nur].nr}`}${a.entwurf ? "-entwurf" : ""}.mp4`);
      mp4(ordner, d.fps, join(BUILD, `ton-${art}.wav`), ziel, { ab: von / d.fps, bilder: bis - von, entwurf: a.entwurf });
      sag(`  ${ziel}`);
    }
    if (nur === null && !a.entwurf) await vorschau(br, web);
  }
  ok = true;
} finally { await br.close(); await web.zu(); }
if (ok) sag("fertig");
