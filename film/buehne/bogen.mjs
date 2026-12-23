// Kontaktbögen und Einzelbilder der Bühne.
//   node film/buehne/bogen.mjs <ziel.jpg> <von> <bis> <schritt> [spalten] [kachelbreite]
//   node film/buehne/bogen.mjs <ziel.jpg> 1,2.5,7.3 …      (Liste von Zeiten)
//   node film/buehne/bogen.mjs --einzeln <ordner> 1,2.5,7.3  (volle Größe; „vorschau“ als Zeit geht auch)
// Die Daten kommen aus film/build/ (zuerst `node film/bauen.mjs`); DATEN=<Ordner, von film/buehne/ aus> wählt andere.
import { existsSync, mkdirSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { server, WURZEL } from "./server.mjs";
import { starte } from "./playwright.mjs";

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
  const male = (t) => p.evaluate((t) => (t === "vorschau" ? window.zeichneVorschau() : window.zeichne(t)), t);
  let [erstes, ...rest] = process.argv.slice(2);
  if (erstes === "--einzeln") {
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
    const bilder = []; let dauer = 0;
    for (const t of zeiten) {
      const a = performance.now(); await male(t); dauer += performance.now() - a;
      bilder.push(await p.evaluate((w) => { const c = document.createElement("canvas"); c.width = w; c.height = w * 1.25; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(document.getElementById("bild"), 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.92); }, breit));
    }
    const url = await p.evaluate(async ({ bilder, zeiten, spalten, breit }) => {
      const hoch = breit * 1.25, c = document.createElement("canvas");
      c.width = spalten * (breit + 6); c.height = Math.ceil(bilder.length / spalten) * (hoch + 28);
      const g = c.getContext("2d"); g.fillStyle = "#555"; g.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < bilder.length; i++) {
        const im = new Image(); im.src = bilder[i]; await im.decode();
        const x = (i % spalten) * (breit + 6), y = Math.floor(i / spalten) * (hoch + 28);
        g.drawImage(im, x, y + 28); g.fillStyle = "#fff"; g.font = "bold 20px sans-serif"; g.fillText(`t = ${zeiten[i].toFixed(2)} s`, x + 6, y + 21);
      }
      return c.toDataURL("image/jpeg", 0.9);
    }, { bilder, zeiten, spalten, breit });
    await writeFile(erstes, Buffer.from(url.split(",")[1], "base64"));
    console.log(erstes, `${zeiten.length} Bilder, im Mittel ${(dauer / zeiten.length).toFixed(0)} ms zeichnen`);
  }
} finally { await br.close(); s.zu(); }
