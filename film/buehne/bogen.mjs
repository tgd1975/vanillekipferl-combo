// Kontaktbögen und Einzelbilder der Bühne.
//   node film/buehne/bogen.mjs <ziel.jpg> <von> <bis> <schritt> [spalten] [kachelbreite]
//   node film/buehne/bogen.mjs <ziel.jpg> 1,2.5,7.3 …      (Liste von Zeiten)
//   node film/buehne/bogen.mjs --einzeln <ordner> 1,2.5,7.3  (volle Größe; „vorschau“ als Zeit geht auch)
// Die Daten kommen aus film/build/ (zuerst `node film/bauen.mjs`); DATEN=<Ordner, von film/buehne/ aus> wählt andere.
// Die Skizze (bauen.mjs --skizze) und der Vergleich nehmen die Funktionen darunter.
import { existsSync, mkdirSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const RAND = 4, KOPF = 24;

// die Bühne zur Zeit t, auf `breit` Pixel verkleinert (Data-URL)
async function kachel(p, t, breit) {
  await p.evaluate((t) => window.zeichne(t), t);
  return p.evaluate((w) => { const c = document.createElement("canvas"); c.width = w; c.height = w * 1.25; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(document.getElementById("bild"), 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.92); }, breit);
}

/* Kacheln zu einem Bogen: [{ bild (Data-URL oder null), text }] → JPEG. `hoch`: Höhe eines Bilds ohne Beschriftung */
export async function zusammensetzen(page, kacheln, { spalten, breit, hoch = breit * 1.25 }) {
  const url = await page.evaluate(async ({ kacheln, spalten, breit, hoch, rand, kopf }) => {
    const c = document.createElement("canvas");
    spalten = Math.min(spalten, kacheln.length);
    c.width = spalten * (breit + rand) - rand; c.height = Math.ceil(kacheln.length / spalten) * (hoch + kopf);
    const g = c.getContext("2d"); g.fillStyle = "#555"; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < kacheln.length; i++) {
      const x = (i % spalten) * (breit + rand), y = Math.floor(i / spalten) * (hoch + kopf);
      if (kacheln[i].bild) { const im = new Image(); im.src = kacheln[i].bild; await im.decode(); g.drawImage(im, x, y + kopf, breit, hoch); }
      g.fillStyle = "#fff"; g.font = "bold 18px sans-serif"; g.fillText(kacheln[i].text, x + 6, y + 18);
    }
    return c.toDataURL("image/jpeg", 0.9);
  }, { kacheln, spalten, breit, hoch, rand: RAND, kopf: KOPF });
  return Buffer.from(url.split(",")[1], "base64");
}

// Minuten:Sekunden mit einer Nachkommastelle
export const filmzeit = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0").replace(".", ",")}`;

// die Zeiten der Skizze: jedes `raster`-te Bild jeder Szene, je Bogen höchstens `je` davon
export function bogenPlan(film, raster, je = 20) {
  return film.szenen.flatMap((s) => {
    const zeiten = Array.from({ length: Math.ceil(s.bilder / raster) }, (_, i) => s.start + (i * raster) / film.fps);
    const teile = Math.ceil(zeiten.length / je);
    return Array.from({ length: teile }, (_, k) => ({ name: `szene-${String(s.nr).padStart(2, "0")}${teile > 1 ? `-${k + 1}` : ""}.jpg`, zeiten: zeiten.slice(k * je, (k + 1) * je) }));
  });
}

/* Der ganze Film als Bögen (höchstens rund 2000 × 2000, Kacheln 380 breit) nach `ordner`. `seite`: Adresse der Bühne
 * samt ?daten=…; mehrere Seiten zeichnen nebeneinander. → Pfade */
export async function filmBoegen(br, seite, film, { raster, ordner, parallel = 4, melde = () => {} }) {
  const plan = bogenPlan(film, raster), breit = 380;
  mkdirSync(ordner, { recursive: true });
  const alle = plan.reduce((a, b) => a + b.zeiten.length, 0);
  let naechster = 0, fertig = 0;
  await Promise.all(Array.from({ length: Math.min(parallel, plan.length) }, async () => {
    const ctx = await br.newContext({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1, colorScheme: "light", locale: "de-AT" });
    const page = await ctx.newPage(), fehler = [];
    page.on("pageerror", (e) => fehler.push(e.message));
    try {
      await page.goto(seite);
      await page.waitForFunction(() => typeof window.zeichne === "function", null, { timeout: 30000 });
      while (naechster < plan.length) {
        const bogen = plan[naechster++], kacheln = [];
        for (const t of bogen.zeiten) {
          kacheln.push({ bild: await kachel(page, t, breit), text: filmzeit(t) });
          if (fehler.length) throw new Error(`Bühne bei ${filmzeit(t)}: ${fehler[0]}`);
          melde(++fertig / alle);
        }
        await writeFile(join(ordner, bogen.name), await zusammensetzen(page, kacheln, { spalten: 5, breit }));
      }
    } finally { await ctx.close(); }
  }));
  return plan.map((b) => join(ordner, b.name));
}

async function werkzeug() {
  const { server, WURZEL } = await import("./server.mjs");
  const { starte } = await import("./playwright.mjs");
  const daten = process.env.DATEN || "../build/";
  if (!process.env.DATEN && !existsSync(WURZEL + "film/build/film.json")) {
    console.error("film/build/film.json fehlt: zuerst `node film/bauen.mjs` ausführen (siehe film/README.md).");
    process.exit(1);
  }
  const s = await server(0);
  const br = await starte();
  try {
    const p = await br.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    p.on("pageerror", (e) => console.error("Seitenfehler:", e.message));
    p.on("console", (m) => m.type() === "error" && console.error("Konsole:", m.text()));
    await p.goto(`${s.url}film/buehne/index.html?daten=${encodeURIComponent(daten)}`);
    let [erstes, ...rest] = process.argv.slice(2);
    if (erstes === "--einzeln") {
      const male = (t) => p.evaluate((t) => (t === "vorschau" ? window.zeichneVorschau() : window.zeichne(t)), t);
      const [ordner, liste] = rest;
      mkdirSync(ordner, { recursive: true });
      for (const x of liste.split(",")) {
        const t = x === "vorschau" ? x : Number(x), a = performance.now();
        await male(t);
        const b = performance.now();
        const datei = `${ordner}/${x === "vorschau" ? "vorschau" : "t" + Number(x).toFixed(2).padStart(5, "0")}.png`;
        await p.screenshot({ path: datei });
        console.log(datei, `zeichnen ${(b - a).toFixed(0)} ms, Foto ${(performance.now() - b).toFixed(0)} ms`);
      }
    } else {
      let zeiten, spalten, breit;
      if (rest[0].includes(",")) { zeiten = rest[0].split(",").map(Number); spalten = Number(rest[1] || 4); breit = Number(rest[2] || 360); }
      else { const [a, b, d] = rest.map(Number); zeiten = []; for (let t = a; t <= b + 1e-6; t += d) zeiten.push(Math.round(t * 1000) / 1000); spalten = Number(rest[3] || 5); breit = Number(rest[4] || 360); }
      const kacheln = [], a = performance.now();
      for (const t of zeiten) kacheln.push({ bild: await kachel(p, t, breit), text: `t = ${t.toFixed(2)} s` });
      const dauer = performance.now() - a;
      await writeFile(erstes, await zusammensetzen(p, kacheln, { spalten, breit }));
      console.log(erstes, `${zeiten.length} Bilder, im Mittel ${(dauer / zeiten.length).toFixed(0)} ms je Bild`);
    }
  } finally { await br.close(); s.zu(); }
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) await werkzeug();
