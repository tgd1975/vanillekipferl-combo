// Der letzte Schritt: die Bühne (film/buehne/index.html mit `await window.zeichne(t)`) Bild für Bild abfotografieren,
// 1080 × 1350, und mit ffmpeg samt Ton zu MP4 (H.264/AAC, yuv420p, faststart) machen.
import { spawnSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { WURZEL } from "./seite.mjs";

export const BILD = { width: 1080, height: 1350 };

// Bilder [von, bis) der Bühne nach `ordner`; `parallel` Seiten teilen sich die Arbeit
export async function buehneBilder(br, basis, seitePfad, { fps, von, bis, ordner, parallel = 4, melde = () => {} }) {
  await rm(ordner, { recursive: true, force: true });
  await mkdir(ordner, { recursive: true });
  const url = `${basis}/${relative(WURZEL, seitePfad).split(sep).join("/")}`;
  let fertig = 0, naechstes = von;
  const arbeiter = async () => {
    const ctx = await br.newContext({ viewport: BILD, deviceScaleFactor: 1, colorScheme: "light", locale: "de-AT", serviceWorkers: "block" });
    try {
      const page = await ctx.newPage(), fehler = [];
      page.on("pageerror", (e) => fehler.push(e.message));
      await page.goto(url);
      await page.waitForFunction(() => typeof window.zeichne === "function", null, { timeout: 30000 })
        .catch(() => { throw new Error(`Bühne: window.zeichne fehlt${fehler.length ? ` (${fehler[0]})` : ""}`); });
      const cdp = await ctx.newCDPSession(page);
      for (;;) {
        const f = naechstes++;
        if (f >= bis) break;
        await page.evaluate(async (t) => { await window.zeichne(t); }, f / fps);
        if (fehler.length) throw new Error(`Bühne, Bild ${f}: ${fehler[0]}`);
        const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95 });
        await writeFile(join(ordner, `${String(f - von).padStart(5, "0")}.jpg`), Buffer.from(data, "base64"));
        if (++fertig % 60 === 0 || fertig === bis - von) melde(fertig);
      }
    } finally { await ctx.close(); }
  };
  await Promise.all(Array.from({ length: parallel }, arbeiter));
}

// ab: Sekunde im Ton, bei der das erste Bild liegt
export function mp4(ordner, fps, ton, ziel, { ab = 0, bilder, entwurf = false }) {
  const p = spawnSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(fps), "-i", join(ordner, "%05d.jpg"),
    "-ss", String(ab), "-t", String(bilder / fps), "-i", ton,
    "-vf", `${entwurf ? "scale=540:676:" : "scale="}in_range=pc:out_range=tv,format=yuv420p`,
    "-c:v", "libx264", "-preset", entwurf ? "veryfast" : "slow", "-crf", entwurf ? "26" : "19", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", ziel], { encoding: "utf8" });
  if (p.status !== 0) throw new Error(`ffmpeg: ${p.stderr.trim().split("\n").slice(-3).join(" ")}`);
}
