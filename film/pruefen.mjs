// Prüft die fertige MP4 des Einführungsfilms und macht Bögen daraus (Konzept filmwerkstatt.md, Abschnitt 3).
//
//     node film/pruefen.mjs [--bau <Ordner>] [--szene n] [--gegen <Ordner>] [--ohne-boegen] [--ziel <Ordner>]
//
// --bau     der Ordner mit einfuehrung.mp4, film.json, pegel.json, ton-vokal.wav, seite/ und buehne-bilder/
//           (sonst film/build)
// --szene n nur dichte Bögen dieser Szene (vier Bilder je Sekunde), keine Prüfung; aus einem Entwurf der Szene, wenn
//           er neuer ist als der ganze Film
// --gegen   mit diesem Bau vergleichen (sonst der letzte Bau, wenn dort ein anderer Film liegt)
// --ziel    wohin pruefung.json und boegen/ kommen (sonst in den Bau; nötig beim letzten Bau, der nur gelesen wird)
//
// Eine Zeile je Punkt (✓, ✗ oder – = nicht prüfbar), Rückgabe 1 bei mindestens einem ✗, 2 wenn gar nicht geprüft werden
// konnte. Das Ergebnis samt Prüfsumme der MP4 liegt in pruefung.json; film/veroeffentlichen.mjs liest es.
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, createReadStream, existsSync, fstatSync, openSync, readSync, realpathSync, statSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, join, relative, resolve, sep } from "node:path";
import { parseArgs, promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { laden, gesamtDauer } from "./drehbuch.mjs";
import { KLEIN, GRENZE, technikPunkte, istFaststart, lautheitLesen, stilleLesen, stilleUnerwartet, versatz, tonPunkte,
  bildPruefer, bildPunkte, zeile, urteil, rahmen } from "./pruef-mess.mjs";
import { vergleichen, vergleichZeilen } from "./pruef-vergleich.mjs";
import { boegenPlan, szenenPlan, boegenSchreiben, sammler } from "./pruef-boegen.mjs";

const WURZEL = resolve(fileURLToPath(new URL("..", import.meta.url)));
const CACHE = join(homedir(), ".cache", "vanillekipferl-film");
const TMP = join(CACHE, "tmp");
const lauf = promisify(execFile);

export async function pruefsumme(datei) {
  const h = createHash("sha256");
  for await (const s of createReadStream(datei)) h.update(s);
  return h.digest("hex");
}

const jsonOder = async (f) => { try { return JSON.parse(await readFile(f, "utf8")); } catch { return null; } };
const echt = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
const liegtIn = (p, ordner) => echt(p) === echt(ordner) || echt(p).startsWith(echt(ordner) + sep);
const kurz = (p) => (liegtIn(p, process.cwd()) ? relative(process.cwd(), p) || "." : p);

// ffmpeg, das seine Ausgabe (stdout, weitere ab pipe:3) stückweise an `dazu` gibt; → was es auf stderr sagt
function ffmpeg(args, ...dazu) {
  return new Promise((ok, nein) => {
    const p = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe", ...dazu.slice(1).filter(Boolean).map(() => "pipe")] });
    let text = "";
    p.stderr.on("data", (d) => { text += d; });
    if (dazu[0]) p.stdout.on("data", dazu[0]); else p.stdout.resume();
    dazu.slice(1).filter(Boolean).forEach((f, i) => p.stdio[3 + i].on("data", f));
    p.on("error", nein);
    p.on("close", (status) => ok({ text, status }));
  });
}

/* Alle Bilder in einem Durchgang: verkleinert und grau durch den Bildprüfer, dabei die Lesefehler, und – für die Bögen –
 * die Bilder des Plans in Kachelgröße (dritter Ausgang) */
async function bilderPruefen(mp4, fps, plan) {
  const pruefer = bildPruefer(fps), kacheln = plan?.length ? sammler(plan) : null;
  const grau = `scale=${KLEIN.breite}:${KLEIN.hoehe}:flags=area,format=gray`;
  const args = ["-v", "error", "-i", mp4, "-map", "0:v:0", "-vf", grau, "-f", "rawvideo", "pipe:1"];
  if (kacheln) args.push("-map", "0:v:0", "-vf", kacheln.filter, "-f", "rawvideo", "pipe:3");
  const { text, status } = await ffmpeg(args, rahmen(KLEIN.breite * KLEIN.hoehe, (bild) => pruefer.dazu(bild)), kacheln?.dazu);
  return { ...pruefer.ergebnis(), fehler: text || (status ? `ffmpeg endet mit ${status}` : ""), kacheln: kacheln?.bilder ?? null };
}

// Mono, 8000 Werte je Sekunde: genug, um einen Versatz auf eine Achtelmillisekunde zu finden
const SR = 8000;
async function tonLesen(datei) {
  const teile = [];
  const { text, status } = await ffmpeg(["-v", "error", "-i", datei, "-vn", "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"], (s) => teile.push(s));
  const alles = Buffer.concat(teile);
  const x = new Float32Array(alles.length >> 2);
  for (let i = 0; i < x.length; i++) x[i] = alles.readFloatLE(4 * i);
  return { x, fehler: text || (status ? `ffmpeg endet mit ${status}` : "") };
}

const messen = async (datei) => (await ffmpeg(["-hide_banner", "-nostats", "-i", datei, "-vn", "-af",
  `silencedetect=noise=${GRENZE.stille.db}dB:d=${GRENZE.stille.ab},ebur128=peak=true:framelog=verbose`, "-f", "null", "-"])).text;

function faststart(datei) {
  const f = openSync(datei, "r");
  try { return istFaststart((ab, n) => { const b = Buffer.alloc(n); readSync(f, b, 0, n, ab); return b; }, fstatSync(f).size); }
  finally { closeSync(f); }
}

/* Alle Punkte zur MP4 des Baus. soll: { fps, dauer } aus dem Drehbuch; plan: die Bögen, deren Bilder dabei geholt werden */
export async function pruefeFilm(bau, soll, plan = null) {
  const mp4 = join(bau, "einfuehrung.mp4"), wav = join(bau, "ton-vokal.wav");
  const film = await jsonOder(join(bau, "film.json")), pegel = await jsonOder(join(bau, "pegel.json"));
  const nurMischung = existsSync(wav);
  const [probe, bild, ton, mischung, gemessen, mischMessung] = await Promise.all([
    lauf("ffprobe", ["-v", "error", "-of", "json", "-show_format", "-show_streams", mp4]).then((r) => JSON.parse(r.stdout)).catch(() => null),
    bilderPruefen(mp4, soll.fps, plan),
    tonLesen(mp4),
    nurMischung ? tonLesen(wav) : null,
    messen(mp4),
    nurMischung ? messen(wav) : null,
  ]);
  const dauer = +probe?.format?.duration || soll.dauer;
  const stille = stilleUnerwartet(stilleLesen(gemessen, dauer), mischMessung === null ? null : stilleLesen(mischMessung, dauer));
  const punkte = [
    ...technikPunkte({ probe, soll, bilder: bild.bilder, fehler: `${bild.fehler}${ton.fehler}`, bytes: statSync(mp4).size, faststart: faststart(mp4) }),
    ...tonPunkte({ lautheit: lautheitLesen(gemessen), pegel, stellen: mischung ? versatz(mischung.x, ton.x, SR) : null, stille, fps: soll.fps, film }),
    ...bildPunkte(bild, soll.fps, film),
  ];
  return { punkte, film, dauer, kacheln: bild.kacheln };
}

// die neueste MP4 nur dieser Szene, wenn sie neuer ist als der ganze Film
export function entwurf(bau, nr) {
  const zeit = (f) => { try { return statSync(join(bau, f)).mtimeMs; } catch { return null; } };
  const ganz = zeit("einfuehrung.mp4") ?? -Infinity;
  const da = [`einfuehrung-szene-${nr}-entwurf.mp4`, `einfuehrung-vokal-szene-${nr}-entwurf.mp4`, `einfuehrung-szene-${nr}.mp4`, `einfuehrung-vokal-szene-${nr}.mp4`]
    .map((f) => [f, zeit(f)]).filter(([, t]) => t !== null && t > ganz).sort((a, b) => b[1] - a[1]);
  return da.length ? join(bau, da[0][0]) : null;
}

async function szenenBoegen(bau, ziel, nr) {
  const film = await jsonOder(join(bau, "film.json"));
  if (!film) throw new Error(`${kurz(join(bau, "film.json"))} fehlt: zuerst bauen`);
  const aus = entwurf(bau, nr), mp4 = aus ?? join(bau, "einfuehrung.mp4");
  if (!existsSync(mp4)) throw new Error(`Weder ein Entwurf der Szene ${nr} noch ${kurz(mp4)}: zuerst bauen`);
  const plan = szenenPlan(film, nr, { entwurf: !!aus });
  console.log(`Szene ${nr} aus ${basename(mp4)}, vier Bilder je Sekunde (nur Bögen, keine Prüfung)`);
  return boegenSchreiben({ mp4, plan, ordner: join(ziel, "boegen"), tmp: TMP, alt: new RegExp(`^szene-${String(nr).padStart(2, "0")}-\\d+\\.jpg$`) });
}

async function main() {
  const { values: a } = parseArgs({ options: { bau: { type: "string" }, szene: { type: "string" }, gegen: { type: "string" },
    "ohne-boegen": { type: "boolean", default: false }, ziel: { type: "string" } } });
  const bau = resolve(a.bau ?? join(WURZEL, "film", "build")), ziel = resolve(a.ziel ?? bau);
  const ablage = join(CACHE, "letzter-bau");
  if (liegtIn(ziel, ablage) || liegtIn(ziel, join(CACHE, "release-alt")))
    throw new Error("Der letzte Bau und release-alt werden nur gelesen: --ziel <anderer Ordner> angeben.");
  await mkdir(TMP, { recursive: true });
  const boegenListe = (l) => { console.log(`\nBögen (${l.length}):`); for (const f of l) console.log(`  ${f}`); };

  if (a.szene !== undefined) { boegenListe(await szenenBoegen(bau, ziel, +a.szene)); return 0; }

  const mp4 = join(bau, "einfuehrung.mp4");
  if (!existsSync(mp4)) throw new Error(`${kurz(mp4)} fehlt: zuerst node film/bauen.mjs`);
  const d = laden(), soll = { fps: d.fps, dauer: gesamtDauer(d) };
  const summe = await pruefsumme(mp4);
  console.log(`Prüfung von ${kurz(mp4)} (sha256 ${summe.slice(0, 8)}…)`);

  // der Vergleich: mit --gegen, sonst mit dem letzten Bau, wenn dort ein anderer Film liegt
  const gegen = async () => {
    const g = resolve(a.gegen ?? ablage), andere = join(g, "einfuehrung.mp4");
    const nicht = (grund) => ({ grund });
    if (!existsSync(join(g, "film.json"))) return nicht(a.gegen ? `${kurz(g)} hat keine film.json` : "es gibt keinen letzten Bau");
    if (!existsSync(join(bau, "film.json"))) return nicht("dieser Bau hat keine film.json");
    if (!a.gegen && existsSync(andere) && (await pruefsumme(andere)) === summe) return nicht("der letzte Bau ist derselbe Film");
    return { ordner: g, ...(await vergleichen(g, bau)) };
  };

  const film = await jsonOder(join(bau, "film.json"));
  const plan = a["ohne-boegen"] || !film ? null : boegenPlan(film);
  const [{ punkte, dauer, kacheln }, vergleich] = await Promise.all([pruefeFilm(bau, soll, plan), gegen()]);
  const boegen = plan && await boegenSchreiben({ mp4, bilder: kacheln, plan, ordner: join(ziel, "boegen"), tmp: TMP,
    alt: /^(film|tipps|grenzen|untertitel)-\d+\.jpg$/ });
  for (const p of punkte) console.log(zeile(p));
  if (vergleich.grund) console.log(`– Vergleich mit dem letzten Bau: ${vergleich.grund}`);
  else {
    console.log(`\nGegen ${kurz(vergleich.ordner)} (Auskunft, kein Fehler – nur die gewollten Szenen sollen anders sein):`);
    for (const z of vergleichZeilen(vergleich)) console.log(`  ${z}`);
  }
  if (boegen) boegenListe(boegen);
  else if (!a["ohne-boegen"]) console.log("– Bögen: film.json fehlt");

  const ok = !punkte.some((p) => p.ergebnis === "fehler");
  await mkdir(ziel, { recursive: true });
  await writeFile(join(ziel, "pruefung.json"), JSON.stringify({ datei: "einfuehrung.mp4", sha256: summe, bytes: statSync(mp4).size,
    dauer, zeit: new Date().toISOString(), ok, punkte, vergleich }, null, 1) + "\n");
  console.log(`\n${urteil(punkte)} (${kurz(join(ziel, "pruefung.json"))})`);
  return ok ? 0 : 1;
}

if (process.argv[1] && echt(process.argv[1]) === echt(fileURLToPath(import.meta.url))) {
  main().then((code) => { process.exitCode = code; }, (e) => { console.error(e.message); process.exitCode = 2; });
}
