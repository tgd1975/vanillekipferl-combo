// Die Bögen von film/pruefen.mjs: Bilder aus der MP4, jedes mit Filmzeit und Szene beschriftet, zu Seiten von höchstens
// rund 2000 Pixeln zusammengelegt. Was auf welchen Bogen kommt, ist eine reine Funktion (boegenPlan, szenenPlan).
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { filmzeit, szeneBei, rahmen } from "./pruef-mess.mjs";

export const KACHEL = { breite: 384, hoehe: 480, kopf: 24 };   // 5 × 4 Kacheln: 1920 × 2016
const REIHEN = 4;

/* bogen: Name; spalten; kacheln: [{ bild (Nummer in der MP4), text }] – in Seiten zu `spalten × REIHEN` geteilt */
function seiten(name, spalten, kacheln) {
  const je = spalten * REIHEN, aus = [];
  for (let i = 0; i < kacheln.length; i += je) aus.push({ name: `${name}-${String(aus.length + 1).padStart(2, "0")}.jpg`, spalten, kacheln: kacheln.slice(i, i + je) });
  return aus;
}

// film: film.json; die vier Bogenarten über den ganzen Film
export function boegenPlan(film) {
  const fps = film.fps, gesamt = Math.round(film.dauer * fps);
  const kachel = (sek, extra = "") => {
    const bild = Math.min(gesamt - 1, Math.max(0, Math.round(sek * fps)));
    return { bild, text: `${filmzeit(bild / fps, 2)} · Szene ${szeneBei(film, bild / fps)}${extra ? ` · ${extra}` : ""}` };
  };
  const ganz = [];
  for (let s = 0; s < film.dauer - 1e-6; s++) ganz.push(kachel(s));
  const tipps = film.szenen.flatMap((s) => (s.tipps ?? []).flatMap((t) => [["davor", -0.4], ["Tipp", 0], ["danach", 0.4]]
    .map(([wann, v]) => kachel(t.t + v, `${t.ziel} ${wann}`))));
  const grenzen = film.szenen.slice(1).flatMap((s) => [-2, -1, 0, 1].map((k) => kachel(s.start + k / fps)));
  const zeilen = film.szenen.flatMap((s) => s.zeilen.map((z) => kachel(z.t + z.dauer / 2, z.wer === "silben" ? "Gesang" : z.wer)));
  return [...seiten("film", 5, ganz), ...seiten("tipps", 3, tipps), ...seiten("grenzen", 4, grenzen), ...seiten("untertitel", 5, zeilen)];
}

/* Eine Szene dicht: vier Bilder je Sekunde. entwurf: Die MP4 beginnt mit dieser Szene (Bild 0), die Beschriftung zeigt
 * trotzdem die Filmzeit. */
export function szenenPlan(film, nr, { entwurf = false } = {}) {
  const s = film.szenen.find((x) => x.nr === nr);
  if (!s) throw new Error(`Szene ${nr} steht nicht in film.json (${film.szenen.map((x) => x.nr).join(", ")})`);
  const ab = entwurf ? 0 : Math.round(s.start * film.fps), kacheln = [];
  for (let i = 0; i < s.bilder; i += film.fps / 4) {
    const k = Math.floor(i);
    kacheln.push({ bild: ab + k, text: `${filmzeit(s.start + k / film.fps, 2)} · Szene ${nr}` });
  }
  return seiten(`szene-${String(nr).padStart(2, "0")}`, 5, kacheln);
}

/* Sammelt aus dem Strom der auf Kachelgröße verkleinerten RGB-Bilder die, die auf einen Bogen kommen.
 * → { filter, dazu(stueck), bilder: Map(Nummer → Bild) } */
export function sammler(plan) {
  const { breite, hoehe } = KACHEL;
  const gesucht = new Set(plan.flatMap((s) => s.kacheln.map((k) => k.bild))), bilder = new Map();
  return { filter: `scale=${breite}:${hoehe}:flags=area,format=rgb24`, bilder,
    dazu: rahmen(breite * hoehe * 3, (bild, nr) => { if (gesucht.has(nr)) bilder.set(nr, Buffer.from(bild)); }) };
}

// die Bilder eines Plans allein aus der MP4 holen
async function bilderHolen(mp4, plan) {
  const s = sammler(plan), letzte = Math.max(...plan.flatMap((x) => x.kacheln.map((k) => k.bild)));
  const p = spawn("ffmpeg", ["-v", "error", "-i", mp4, "-an", "-frames:v", String(letzte + 1), "-vf", s.filter, "-f", "rawvideo", "-"],
    { stdio: ["ignore", "pipe", "pipe"] });
  let fehler = "";
  p.stderr.on("data", (d) => { fehler += d; });
  p.stdout.on("data", s.dazu);
  const status = await new Promise((ok, nein) => { p.on("error", nein); p.on("close", ok); });
  if (!s.bilder.size) throw new Error(`Bögen: ffmpeg (${status}) ${fehler.trim().split("\n")[0]}`);
  return s.bilder;
}

const SCHRIFT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";

async function bogenSchreiben(seite, bilder, ziel, tmp) {
  const { breite, hoehe, kopf } = KACHEL;
  const ordner = await mkdtemp(join(tmp, "bogen-"));
  try {
    const da = seite.kacheln.filter((k) => bilder.has(k.bild));
    const schrift = existsSync(SCHRIFT) ? `fontfile=${SCHRIFT}:` : "";
    const texte = await Promise.all(da.map(async (k, i) => {
      const f = join(ordner, `${i}.txt`);
      await writeFile(f, k.text);
      return `drawtext=${schrift}textfile=${f}:expansion=none:fontsize=17:fontcolor=white:x=6:y=4:enable='eq(n\\,${i})'`;
    }));
    const reihen = Math.ceil(da.length / seite.spalten);
    const vf = [`pad=${breite}:${hoehe + kopf}:0:${kopf}:color=0x202020`, ...texte, `tile=${seite.spalten}x${reihen}:padding=0:color=0x808080`].join(",");
    const p = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${breite}x${hoehe}`, "-i", "-",
      "-vf", vf, "-frames:v", "1", "-q:v", "3", "-update", "1", ziel], { stdio: ["pipe", "ignore", "pipe"] });
    let fehler = "";
    p.stderr.on("data", (d) => { fehler += d; });
    const ende = new Promise((ok, nein) => { p.on("error", nein); p.on("close", ok); });
    p.stdin.on("error", () => {});
    for (const k of da) p.stdin.write(bilder.get(k.bild));
    p.stdin.end();
    if ((await ende) !== 0) throw new Error(`Bogen ${ziel}: ${fehler.trim().split("\n")[0]}`);
  } finally { await rm(ordner, { recursive: true, force: true }); }
}

/* Schreibt die Bögen nach `ordner` und gibt ihre Pfade zurück; vorher verschwinden die alten Bögen derselben Art
 * (`alt`: Muster der Dateinamen). bilder: schon geholt (sammler), sonst aus `mp4` */
export async function boegenSchreiben({ mp4, bilder, plan, ordner, tmp, alt }) {
  await mkdir(ordner, { recursive: true });
  for (const f of await readdir(ordner)) if (alt.test(f)) await rm(join(ordner, f));
  if (!plan.length) return [];
  bilder ??= await bilderHolen(mp4, plan);
  const offen = plan.filter((s) => s.kacheln.some((k) => bilder.has(k.bild))), aus = offen.map((s) => join(ordner, s.name));
  let i = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (i < offen.length) { const k = i++; await bogenSchreiben(offen[k], bilder, aus[k], tmp); }
  }));
  return aus;
}
