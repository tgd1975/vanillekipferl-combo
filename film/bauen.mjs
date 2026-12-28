// Baut den Film: Sprache, Bilder der echten Seite, Ton, film.json für die Bühne und – sobald die Bühne
// (film/buehne/index.html) alle Szenen zeichnen kann – die MP4, und schreibt, was die Filmseite docs/film/index.html aus
// dem Drehbuch zeigt (ändert sie oder ein Vorschaubild sich: nicht selbst stempeln, das macht die Übernahme bzw.
// tools/uebernehmen.py --direkt).
//
//     node film/bauen.mjs [--szene 6] [--entwurf] [--floete] [--parallel 4] [--frisch] [--buehne <Seite>]
//     node film/bauen.mjs --skizze | --vorschau | --filmseite | --nur-film | --holen | --ablegen
//
// --szene n    nur die Bilder (und die MP4) dieser Szene neu; Ton und film.json gelten immer für alles
// --entwurf    kleinere Bilder und MP4, schneller; alles unter film/build/entwurf/, der volle Bau bleibt unberührt
// --floete     zusätzlich die Fassung, in der die Flöte singt (ton-floete.wav, einfuehrung-floete.mp4)
// --skizze     der ganze Film als Bögen, zwei Bilder je Sekunde, alles unter film/build/skizze/ (ohne MP4), und der
//              Vergleich der Seite mit dem letzten Bau
// --parallel n so viele Seiten rechnen nebeneinander (höchstens die halbe Zahl der Kerne)
// --frisch     auch die Schrittliste neu singen (sonst gemerkt unter build/cache)
// --buehne p   eine andere Bühnenseite als film/buehne/index.html (muss im Repo liegen)
// --vorschau   nur die Vorschaubilder docs/film/vorschau.jpg und vorschau-quer.jpg (ohne Sprache, Seite und Ton)
// --filmseite  nur die Filmseite aus dem Drehbuch (ohne Chrome, Sprache und Ton)
// --nur-film   nur Bühne und MP4 aus dem, was unter film/build/ schon liegt (Seitenbilder, film.json, ton-*.wav);
//              mit --entwurf aus film/build/entwurf/
// --holen      den letzten Bau nach film/build kopieren; --ablegen: film/build geprüft als letzten Bau ablegen – nur
//              den Film, der online ist (film/online.json)
//
// film/build/stand.json gehört immer zur ganzen MP4 dort (Prüfsummen vom Start des Baus); nach Läufen ohne fertige ganze
// MP4 wartet der neuere Stand in stand-laeufe.json. Jeder Lauf, der in film/build schreibt, verwirft zuerst pruefung.json.
//
// Browser-Profile und Zwischendateien liegen unter ~/.cache/vanillekipferl-film/tmp (/tmp ist dafür oft zu klein).
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { ablageOrt, ablegen, holen } from "./ablage.mjs";
import { server, browser, WURZEL } from "./seite.mjs";
import { laden, anfaenge, gesamtDauer } from "./drehbuch.mjs";
import { CACHE, Fortschritt, dauerText } from "./fortschritt.mjs";
import { bauOrdner, cacheVorfuellen, seitenLaeufe, sprache, vertonen, RASTER, VOKAL, FLOETE } from "./laeufe.mjs";
import { buehneBilder, mp4, vorschauBild } from "./video.mjs";
import { filmSeite } from "./filmseite.mjs";
import { filmBoegen } from "./buehne/bogen.mjs";
import { beimBau, filmStand, geaendert, imFilm, standNachFilm, standNachLaeufen, standVerwerfen } from "./seitenstand.mjs";
import { berichtZeilen, boegenVergleich, vergleichen } from "./vergleich.mjs";

const { values: a } = parseArgs({ options: { szene: { type: "string" },
  entwurf: { type: "boolean", default: false }, floete: { type: "boolean", default: false }, skizze: { type: "boolean", default: false },
  parallel: { type: "string" }, frisch: { type: "boolean", default: false },
  buehne: { type: "string" }, vorschau: { type: "boolean", default: false }, filmseite: { type: "boolean", default: false },
  "nur-film": { type: "boolean", default: false }, holen: { type: "boolean", default: false }, ablegen: { type: "boolean", default: false } } });

const BUILD = join(WURZEL, "film", "build");
const { ordner: AUS, abfrage } = bauOrdner(BUILD, a);   // Skizze und Entwurf lassen den vollen Bau in Ruhe
const AUSKURZ = relative(WURZEL, AUS);
const ARTEN = a.floete ? [VOKAL, FLOETE] : [VOKAL];
const start = Date.now();
const sag = (text) => console.log(`[${String(Math.round((Date.now() - start) / 1000)).padStart(3)} s] ${text}`);
const ende = (text) => { console.error(text); process.exit(1); };
const BUEHNE = join(WURZEL, "film", "buehne", "index.html");
const buehne = resolve(a.buehne || BUEHNE);
const VORSCHAU = join(WURZEL, "docs", "film", "vorschau.jpg");
const VORSCHAU_QUER = join(WURZEL, "docs", "film", "vorschau-quer.jpg");   // der Ausschnitt für die Startseite
const FILMSEITE = join(WURZEL, "docs", "film", "index.html");
process.env.TMPDIR = join(CACHE, "tmp");   // Chrome und FluidSynth, auch als Kinder
mkdirSync(process.env.TMPDIR, { recursive: true });

// nur schreiben, wenn es anders aussieht: sonst bleibt der Versionsstempel gültig
async function vorschau(br, web) {
  const { jpg, guete, quer } = await vorschauBild(br, web.basis, buehne);
  for (const [ziel, bild] of [[VORSCHAU, jpg], [VORSCHAU_QUER, quer]]) {
    const alt = await readFile(ziel).catch(() => null);
    const neu = !alt?.equals(bild);
    if (neu) { await mkdir(dirname(ziel), { recursive: true }); await writeFile(ziel, bild); }
    sag(`${relative(WURZEL, ziel)}: ${Math.round(bild.length / 1000)} KB${ziel === VORSCHAU ? ` (Güte ${guete})` : ""}, ${neu ? "neu (gestempelt wird erst beim Veröffentlichen)" : "unverändert"}`);
  }
}

async function filmseite(d) {
  const alt = await readFile(FILMSEITE, "utf8"), neu = filmSeite(alt, d);
  if (neu !== alt) await writeFile(FILMSEITE, neu);
  sag(`${relative(WURZEL, FILMSEITE)}: ${neu === alt ? "unverändert" : "neu (gestempelt wird erst beim Veröffentlichen)"}`);
}

// die Szenen, für die die Bühne noch keine Zeichnung hat (szenen/<nr>-….js neben der Seite)
function ohneZeichnung(szenen) {
  const ordner = join(dirname(buehne), "szenen");
  if (!existsSync(ordner)) return [];
  const da = new Set(readdirSync(ordner).map((f) => parseInt(f, 10)));
  return szenen.map((s) => s.nr).filter((nr) => !da.has(nr));
}

const OHNE_STAND = "Kein stand.json im Bau: der Stand entsteht beim nächsten vollen Bau";
// die alte Prüfung gehört nicht mehr zu dem, was gleich in film/build entsteht
const pruefungVerwerfen = () => rm(join(BUILD, "pruefung.json"), { force: true });

// stand.json zur eben geschriebenen ganzen MP4 (seitenstand.mjs)
function standZurMp4() {
  if (buehne !== BUEHNE) {
    standVerwerfen(BUILD);
    return sag("--buehne: diese MP4 ist nicht aus der Bühne im Repo – stand.json gelöscht, --hoch lehnt sie ab");
  }
  if (!standNachFilm(BUILD, anfang)) sag(OHNE_STAND);
}

// Was sich während des Baus geändert hat, steht im Stand noch in der Fassung vom Anfang: --hoch merkt es
function waehrenddessen(stand, nurFilm = false) {
  const anders = geaendert(stand, filmStand(Object.keys(stand).filter((p) => p.startsWith("docs/")))).filter((p) => !nurFilm || imFilm(p));
  if (anders.length) sag(`während des Baus geändert: ${anders.join(", ")} – im Stand steht die Fassung vom Anfang; vor dem Veröffentlichen noch einmal bauen`);
}

// Bühne Bild für Bild und daraus die MP4: der ganze Film (oder mit --szene eine Szene)
async function filmBilder(br, web, dauer, fortschritt) {
  const fehlt = existsSync(buehne) ? ohneZeichnung(nur === null ? d.szene : [d.szene[nur]]) : null;
  if (!fehlt) return sag("Keine Bühne (film/buehne/index.html fehlt): ohne MP4");
  if (fehlt.length) return sag(`Bühne ohne Zeichnung für Szene ${fehlt.join(", ")}: ohne MP4`);
  const fps = d.fps, von0 = nur === null ? 0 : anfaenge(d)[nur];
  const [von, bis] = [Math.round(von0 * fps), Math.round((nur === null ? dauer : von0 + d.szene[nur].dauer) * fps)];
  const ordner = join(AUS, "buehne-bilder"), seiten = Math.max(1, Math.min(Math.floor(availableParallelism() / 2), +(a.parallel || 6)));
  fortschritt.schritt("buehne");
  sag(`Bühne: ${bis - von} Bilder, ${seiten} Seiten nebeneinander`);
  await buehneBilder(br, web.basis, buehne, { fps, von, bis, ordner, abfrage, parallel: seiten, melde: (n) => fortschritt.melde(n / (bis - von)) });
  const zusatz = `${nur === null ? "" : `-szene-${d.szene[nur].nr}`}${a.entwurf ? "-entwurf" : ""}`;
  fortschritt.schritt("mp4");
  for (const [i, art] of ARTEN.entries()) {
    const ziel = join(AUS, `einfuehrung${art === VOKAL ? "" : `-${art}`}${zusatz}.mp4`);
    await mp4(ordner, fps, join(AUS, `ton-${art}.wav`), ziel, { ab: von / fps, bilder: bis - von, entwurf: a.entwurf,
      melde: (n) => fortschritt.melde((i + n / (bis - von)) / ARTEN.length) });
    sag(`  ${ziel}`);
    // nur die ganze MP4 in voller Größe ist der Film (ein Entwurf oder eine Szene ändert seinen Stand nicht); gleich nach
    // ihr, damit ein Abbruch danach keine neue MP4 mit altem Stand zurücklässt
    if (i === 0 && !zusatz) standZurMp4();
  }
}

if (a.holen && a.ablegen) ende("--holen oder --ablegen, nicht beides");
if (a.holen || a.ablegen) {
  try { await (a.holen ? holen(BUILD, { sag }) : ablegen(BUILD, { sag })); } catch (e) { ende(e.message); }
  process.exit(0);
}

if (a.filmseite) {
  await filmseite(laden());
  process.exit(0);
}

if (a.vorschau) {
  if (!existsSync(buehne)) ende(`Keine Bühne: ${buehne} fehlt`);
  const web = await server(), br = await browser();
  try { await vorschau(br, web); } finally { await br.close(); await web.zu(); }
  process.exit(0);
}

if (a.skizze && (a.szene !== undefined || a.entwurf || a["nur-film"] || a.buehne)) ende("--skizze zeigt immer den ganzen Film: ohne --szene, --entwurf, --nur-film und --buehne");
const d = laden();
// Drehbuch, Werkzeug und Bühne, wie sie beim Start sind (nur der volle Bau führt einen Stand)
const anfang = a.skizze || a.entwurf ? null : filmStand();
if (!a.skizze) await filmseite(d);
const nur = a.szene === undefined ? null : d.szene.findIndex((s) => s.nr === +a.szene);
if (nur === -1) ende(`Szene ${a.szene} steht nicht im Drehbuch (${d.szene.map((s) => s.nr).join(", ")})`);
const parallel = Math.max(1, Math.min(Math.floor(availableParallelism() / 2), 4, +(a.parallel || 4)));

const SCHRITTE = { sprache: "Sprache", seiten: "Seitenläufe", ton: "Ton", buehne: "Bühne", mp4: "MP4", boegen: "Bögen", vergleich: "Vergleich mit dem letzten Bau" };
const art = a.skizze ? "skizze" : a["nur-film"] ? "nur-film" : nur !== null ? "szene" : "voll";
const folge = a.skizze ? ["sprache", "seiten", "ton", "boegen", "vergleich"] : a["nur-film"] ? ["buehne", "mp4"] : ["sprache", "seiten", "ton", "buehne", "mp4"];
const zusatz = `${a.entwurf ? "-entwurf" : ""}${a.floete ? "+floete" : ""}`;
const fortschritt = new Fortschritt({ art: art + zusatz, sag,
  was: a.skizze ? "Skizze" : a["nur-film"] ? "nur Bühne und MP4" : nur !== null ? `Szene ${a.szene}${a.entwurf ? " (Entwurf)" : ""}` : `voller Bau${a.entwurf ? " (Entwurf)" : ""}`,
  schritte: folge.map((id) => ({ id, name: SCHRITTE[id] })) });
const fertig = () => { fortschritt.ende(true); sag(`fertig nach ${dauerText((Date.now() - start - fortschritt.geschlafen) / 1000)}`); };

if (a["nur-film"]) {
  const ohne = `zuerst ohne --nur-film bauen${a.entwurf ? " (mit --entwurf)" : ""}`;
  if (!existsSync(join(AUS, "film.json"))) ende(`${AUSKURZ}/film.json fehlt: ${ohne}`);
  const da = JSON.parse(await readFile(join(AUS, "film.json"), "utf8"));
  if (da.dauer !== gesamtDauer(d)) ende(`${AUSKURZ}/film.json passt nicht zum Drehbuch: ${ohne}`);
  const fehlt = ARTEN.filter((x) => !existsSync(join(AUS, `ton-${x}.wav`)));
  if (fehlt.length) ende(`${AUSKURZ}/ton-${fehlt[0]}.wav fehlt: ${ohne}`);
  if (!a.entwurf) await pruefungVerwerfen();
  const web = await server(), br = await browser();
  try { await filmBilder(br, web, da.dauer, fortschritt); } finally { await br.close(); await web.zu(); }
  if (anfang) waehrenddessen(anfang, true);
  fertig();
  process.exit(0);
}

fortschritt.schritt("sprache");
let gesprochen;
try { gesprochen = sprache(d); } catch (e) { ende(e.message); }
const { saetze, laengen } = gesprochen;

const cache = a.frisch ? null : join(BUILD, "cache");
if (a.skizze) {
  await rm(AUS, { recursive: true, force: true });
  if (cache) cacheVorfuellen(cache, join(ablageOrt(), "cache"));
}
await mkdir(AUS, { recursive: true });
if (!a.skizze && !a.entwurf) await pruefungVerwerfen();
const web = await server(), br = await browser();
try {
  fortschritt.schritt("seiten");
  sag(`Seite: Läufe, ${parallel} nebeneinander`);
  const { film } = await seitenLaeufe(d, { br, basis: web.basis, ordner: join(AUS, "seite"), cache, parallel, nur,
    raster: a.skizze ? RASTER : 1, entwurf: a.entwurf, floete: a.floete, sag, melde: (p) => fortschritt.melde(p) });
  const stand = anfang && beimBau(anfang, web.geladen);   // was die Läufe von docs/ geladen haben, gehört zum Stand

  fortschritt.schritt("ton");
  vertonen(d, film, { saetze, laengen, ordner: AUS, floete: a.floete, raster: a.skizze ? RASTER : 1, sag });
  sag("film.json geschrieben");
  if (stand && !standNachLaeufen(BUILD, stand, { teil: nur !== null })) sag(OHNE_STAND);

  if (!a.skizze) await filmBilder(br, web, film.dauer, fortschritt);
  else {
    fortschritt.schritt("boegen");
    const daten = JSON.parse(await readFile(join(AUS, "film.json"), "utf8"));
    const boegen = await filmBoegen(br, `${web.basis}/film/buehne/index.html${abfrage}`, daten,
      { raster: RASTER, ordner: join(AUS, "boegen"), parallel: Math.max(1, Math.min(Math.floor(availableParallelism() / 2), +(a.parallel || 6))), melde: (p) => fortschritt.melde(p) });
    fortschritt.schritt("vergleich");
    const ablage = ablageOrt();
    let alt = [];
    if (!existsSync(join(ablage, "film.json")) || !existsSync(join(ablage, "seite"))) sag(`Kein letzter Bau unter ${ablage}: nichts zu vergleichen`);
    else {
      const ergebnis = await vergleichen(AUS, ablage);
      for (const zeile of berichtZeilen(ergebnis)) sag(zeile);
      alt = await boegenVergleich(br, ergebnis, join(AUS, "boegen"));
    }
    sag(`Bögen (${boegen.length + alt.length}):`);
    for (const p of [...boegen, ...alt]) console.log(`  ${p}`);
  }
  if (stand) waehrenddessen(stand);
  fertig();
} finally { await br.close(); await web.zu(); }
