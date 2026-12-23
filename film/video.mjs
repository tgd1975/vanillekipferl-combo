// Der letzte Schritt: die Bühne (film/buehne/index.html mit `await window.zeichne(t)`) Bild für Bild abfotografieren,
// 1080 × 1350, und mit ffmpeg samt Ton zu MP4 (H.264/AAC, yuv420p, faststart) machen. Dazu das Vorschaubild.
import { spawn } from "node:child_process";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { WURZEL } from "./seite.mjs";

export const BILD = { width: 1080, height: 1350 };

// Bilder [von, bis) der Bühne nach `ordner`; `parallel` Seiten teilen sich die Arbeit
// Die Bühnenseite in 1080 × 1350 öffnen; `foto()` gibt den Augenblick als PNG, `foto(güte)` als JPEG, mit `clip` einen Ausschnitt
async function oeffnen(br, basis, seitePfad, abfrage = "") {
  const ctx = await br.newContext({ viewport: BILD, deviceScaleFactor: 1, colorScheme: "light", locale: "de-AT", serviceWorkers: "block" });
  const page = await ctx.newPage(), fehler = [];
  page.on("pageerror", (e) => fehler.push(e.message));
  await page.goto(`${basis}/${relative(WURZEL, seitePfad).split(sep).join("/")}${abfrage}`);
  await page.waitForFunction(() => typeof window.zeichne === "function", null, { timeout: 30000 })
    .catch(() => { throw new Error(`Bühne: window.zeichne fehlt${fehler.length ? ` (${fehler[0]})` : ""}`); });
  const cdp = await ctx.newCDPSession(page);
  const foto = async (quality, clip) => Buffer.from((await cdp.send("Page.captureScreenshot", quality ? { format: "jpeg", quality, ...(clip && { clip }) } : { format: "png", optimizeForSpeed: true })).data, "base64");
  return { ctx, page, fehler, foto };
}

export async function buehneBilder(br, basis, seitePfad, { fps, von, bis, ordner, abfrage = "", parallel = 4, melde = () => {} }) {
  await rm(ordner, { recursive: true, force: true });
  await mkdir(ordner, { recursive: true });
  let fertig = 0, naechstes = von;
  const arbeiter = async () => {
    const { ctx, page, fehler, foto } = await oeffnen(br, basis, seitePfad, abfrage);
    try {
      for (;;) {
        const f = naechstes++;
        if (f >= bis) break;
        await page.evaluate(async (t) => { await window.zeichne(t); }, f / fps);
        if (fehler.length) throw new Error(`Bühne, Bild ${f}: ${fehler[0]}`);
        await writeFile(join(ordner, `${String(f - von).padStart(5, "0")}.png`), await foto());   // verlustfrei: nur H.264 komprimiert
        if (++fertig % 60 === 0 || fertig === bis - von) melde(fertig);
      }
    } finally { await ctx.close(); }
  };
  await Promise.all(Array.from({ length: parallel }, arbeiter));
}

/* Querformat für den Block auf der Startseite: 16:9 aus demselben Bild, unter der Titeltafel – Kipferl und Kekserl mit Platz
 * fürs Play-Zeichen dazwischen –, 640 × 360 (reicht für doppelte Pixeldichte) */
export const QUER = { y: 680, width: 1080, height: 607.5, scale: 640 / 1080 };

// Vorschaubild der Filmseite: window.zeichneVorschau() der Bühne (braucht kein film.json) als JPEG unter `grenze` Bytes;
// dazu `quer`, der Ausschnitt für die Startseite
export async function vorschauBild(br, basis, seitePfad, { grenze = 250000 } = {}) {
  const { ctx, page, fehler, foto } = await oeffnen(br, basis, seitePfad);
  try {
    await page.evaluate(async () => { await window.zeichneVorschau(); });
    if (fehler.length) throw new Error(`Bühne, Vorschaubild: ${fehler[0]}`);
    for (let guete = 90; guete >= 50; guete -= 5) {
      const jpg = await foto(guete);
      if (jpg.length < grenze) return { jpg, guete, quer: await foto(82, { x: 0, ...QUER }) };
    }
    throw new Error(`Bühne: das Vorschaubild bleibt über ${grenze} Bytes`);
  } finally { await ctx.close(); }
}

// ab: Sekunde im Ton, bei der das erste Bild liegt. Die Bilder sind sRGB; das Video trägt BT.709 mit kleinem Wertebereich
// und sagt das auch, sonst verschieben Browser die Farben. Jede 2 s ein Schlüsselbild, damit das Springen flott ist.
// Geschrieben wird erst unter anderem Namen: ein abgebrochener Lauf hinterlässt keine halbe MP4 unter `ziel`.
// `melde(n)`: so viele Bilder sind fertig.
export async function mp4(ordner, fps, ton, ziel, { ab = 0, bilder, entwurf = false, melde = () => {} }) {
  const teil = `${ziel}.teil.mp4`;
  const p = spawn("ffmpeg", ["-v", "error", "-y", "-nostats", "-progress", "pipe:1", "-framerate", String(fps), "-i", join(ordner, "%05d.png"),
    "-ss", String(ab), "-t", String(bilder / fps), "-i", ton,
    "-vf", `scale=${entwurf ? "540:676:" : ""}out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv`,
    "-c:v", "libx264", "-profile:v", "high", "-level:v", "4.0", "-refs", "4",   // Stufe 4.0: auch ältere Handys
    "-preset", entwurf ? "veryfast" : "slow", "-tune", "animation", "-crf", entwurf ? "26" : "19", "-g", String(2 * fps),
    "-maxrate", "1900k", "-bufsize", "3800k",   // der ganze Film (2:55) bleibt damit unter 45 MB
    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
    "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", teil], { stdio: ["ignore", "pipe", "pipe"] });
  let fehler = "";
  p.stderr.on("data", (x) => { fehler += x; });
  p.stdout.on("data", (x) => { const n = [...String(x).matchAll(/^frame=(\d+)/gm)].pop(); if (n) melde(+n[1]); });
  const status = await new Promise((ok, nein) => { p.on("error", nein); p.on("close", ok); });
  if (status !== 0) throw new Error(`ffmpeg: ${fehler.trim().split("\n").slice(-3).join(" ")}`);
  await rename(teil, ziel);
}
