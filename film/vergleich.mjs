// Zeigt die Seite noch dasselbe? Die Seitenbilder eines neuen Laufs (Skizze, aktuell.mjs) gegen die des letzten Baus:
// je Szene und Zeit in der Szene, also gleiche Bildnummer. Szenen dürfen länger, kürzer oder verschoben sein. Zuerst
// die Bytes, nur bei Unterschied die Pixel (mit ffmpeg dekodiert). Verglichen wird nur die Seite, nicht die Bühne.
import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { uhr } from "./filmseite.mjs";
import { hatSeite } from "./laeufe.mjs";

const lauf = promisify(execFile);
const BREIT = 540;   // verglichen wird in halber Auflösung, das glättet das Rauschen der Kanten

/* Ein Pixel ist anders, wenn sich einer seiner drei Farbwerte um mehr als `kanal` unterscheidet; ein Foto ist anders, wenn
 * mehr als `anteil` der Pixel anders sind. Gemessen: Das Rauschen der JPEG bleibt bei 0, andere Spaltenbreiten in einem
 * schmalen Streifen der Startseite sind 0,012 %, ein anderes Wort liegt darüber. Chrome erwischt in Szene 10 und 11 einzelne
 * CSS-Übergänge (der Zeitbonus-Balken, eine ausblendende Note) je nach Last in einem anderen Augenblick, bis rund 0,6 %
 * der Pixel. Darum zählt ein Unterschied unter `gross` nur, wenn er bleibt: auch das Foto eine halbe Sekunde davor oder
 * danach ist anders.
 * `flaeche`: eine leichte Farbänderung auf großer Fläche (mehr als 8 Stufen auf mehr als 1 % der Pixel) – ein anderer
 * Grundton liegt unter `kanal`. Gemessen an zwei Läufen gegen den letzten Bau bei 8 Stufen: alle Szenen bytegleich außer
 * den Übergängen in Szene 10 (höchstens 0,25 %) und 11 (höchstens 0,64 %). Sie zählt ebenso erst, wenn sie bleibt. */
export const SCHWELLE = { kanal: 32, anteil: 0.00005, gross: 0.01, flaeche: { kanal: 8, anteil: 0.01 } };

// Anteil der anderen Pixel zweier gleich großer RGB-Puffer
export function abweichung(a, b, kanal = SCHWELLE.kanal) {
  if (a.length !== b.length) return 1;
  let n = 0;
  for (let i = 0; i < a.length; i += 3) {
    if (Math.abs(a[i] - b[i]) > kanal || Math.abs(a[i + 1] - b[i + 1]) > kanal || Math.abs(a[i + 2] - b[i + 2]) > kanal) n++;
  }
  return n / (a.length / 3);
}
// zwei Bilder als Puffer: null, wenn sie als gleich gelten; sonst { anteil (über `kanal`), farbe (über `flaeche.kanal`) }
export function unterschied(a, b, schwelle = SCHWELLE) {
  const anteil = abweichung(a, b, schwelle.kanal), farbe = abweichung(a, b, schwelle.flaeche.kanal);
  return anteil > schwelle.anteil || farbe > schwelle.flaeche.anteil ? { anteil, farbe } : null;
}
// von den anderen Fotos einer Szene (`n`: Bildnummer in der Szene) die, die zählen; `abstand`: eine halbe Sekunde in Bildern
export const bleibend = (anders, abstand, schwelle = SCHWELLE) => anders.filter((x) => x.anteil > schwelle.gross
  || anders.some((y) => Math.abs(y.n - x.n) === abstand));

// Welche alte Szene gehört zu welcher neuen? Zuerst nach dem Namen, was dann noch übrig ist, nach der Nummer.
export function zuordnen(neu, alt) {
  const frei = new Set(alt), paare = neu.map((s) => ({ neu: s, alt: null }));
  for (const p of paare) {
    const gleiche = [...frei].filter((a) => a.name === p.neu.name);
    const a = gleiche.find((x) => x.nr === p.neu.nr) || gleiche[0];
    if (a) { p.alt = a; frei.delete(a); }
  }
  for (const p of paare) {
    if (p.alt) continue;
    const a = [...frei].find((x) => x.nr === p.neu.nr);
    if (a) { p.alt = a; frei.delete(a); }
  }
  return paare;
}

export async function dekodieren(pfad) {
  const { stdout } = await lauf("ffmpeg", ["-v", "error", "-i", pfad, "-vf", `scale=${BREIT}:-2:flags=area`, "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"],
    { encoding: "buffer", maxBuffer: 64 * 1024 * 1024 });
  return stdout;
}

const zwei = (n) => String(n).padStart(2, "0");
const foto = (ordner, nr, n) => join(ordner, "seite", zwei(nr), `${String(n).padStart(5, "0")}.jpg`);

// ein Foto: null, wenn gleich; sonst der Anteil gegen das alte Bild zur selben Zeit
async function pruefeFoto(neuDatei, altDatei) {
  const [jetzt, davor] = await Promise.all([readFile(neuDatei), readFile(altDatei).catch(() => null)]);
  if (!davor) return { anteil: 1, altDatei: null };
  if (davor.equals(jetzt)) return null;
  const u = unterschied(await dekodieren(neuDatei), await dekodieren(altDatei));
  return u && { ...u, altDatei };
}

/* neu, alt: Ordner mit film.json und seite/. Je neuer Szene mit Seite:
 * { nr, name, alt (Nummer oder null), fotos, anders: [{ n, t (Filmzeit neu), anteil, altDatei, neuDatei }], ohne, laenger,
 *   gesehen (Zahl), abweichend }
 * `angesehen`: Ordner mit seite/, dessen Fotos ebenfalls als gleich gelten (aktuell.mjs --passt); `anders` nennt dann nur,
 * was neu anders ist, `abweichend` sagt weiter, ob die Szene vom letzten Bau abweicht. */
export async function vergleichen(neu, alt, { parallel = 6, angesehen = null } = {}) {
  const lies = (o) => JSON.parse(readFileSync(join(o, "film.json"), "utf8"));
  const a = lies(neu), b = lies(alt), raster = a.raster || 1;
  const aus = [];
  for (const { neu: s, alt: davor } of zuordnen(a.szenen, b.szenen)) {
    if (!hatSeite(s.nr)) continue;
    const e = { nr: s.nr, name: s.name, alt: davor?.nr ?? null, fotos: 0, anders: [], ohne: 0, laenger: davor ? (s.bilder - davor.bilder) / a.fps : 0 };
    const offen = [], alle = [];
    for (let n = 0; n < s.bilder; n += raster) {
      if (!existsSync(foto(neu, s.nr, n))) throw new Error(`Foto fehlt: ${foto(neu, s.nr, n)}`);
      e.fotos++;
      if (!davor || n >= davor.bilder) e.ohne++; else offen.push(n);
    }
    await Promise.all(Array.from({ length: parallel }, async () => {
      while (offen.length) {
        const n = offen.shift(), datei = foto(neu, s.nr, n);
        const anders = await pruefeFoto(datei, foto(alt, davor.nr, n));
        if (!anders) continue;
        const da = angesehen && foto(angesehen, s.nr, n);
        const gesehen = !!da && existsSync(da) && !(await pruefeFoto(datei, da));
        alle.push({ n, t: s.start + n / a.fps, neuDatei: datei, gesehen, ...anders });
      }
    }));
    alle.sort((x, y) => x.n - y.n);
    const abstand = Math.max(raster, Math.round(a.fps / 2));
    e.abweichend = bleibend(alle, abstand).length > 0;
    e.gesehen = alle.filter((x) => x.gesehen).length;
    e.anders = bleibend(alle.filter((x) => !x.gesehen), abstand);
    aus.push(e);
  }
  return aus;
}

const sek = (s) => `${Math.abs(s).toFixed(1).replace(/\.0$/, "").replace(".", ",")} s`;
export const sichtbar = (ergebnis) => ergebnis.filter((e) => e.anders.length || e.alt === null);

// eine Zeile je Szene
export function berichtZeilen(ergebnis) {
  return ergebnis.map((e) => {
    const wo = `Szene ${e.nr} (${e.name})`;
    if (e.alt === null) return `${wo}: neu, im letzten Bau nicht vorhanden`;
    const laenge = Math.abs(e.laenger) > 0.01 ? ` (Szene ist ${sek(e.laenger)} ${e.laenger > 0 ? `länger, ${e.ohne} Fotos ohne Gegenstück` : "kürzer"})` : "";
    if (!e.anders.length) return `${wo}: ${e.gesehen ? "wie angesehen" : "gleich"}${laenge}`;
    return `${wo}: ${e.anders.length} von ${e.fotos - e.ohne} Fotos anders, ab ${uhr(e.anders[0].t)}${laenge}`;
  });
}

// die deutlichsten Stellen einer Szene: die erste und dann die größten Unterschiede, mindestens eine Sekunde auseinander
export function deutlichste(anders, zahl = 4) {
  const wahl = anders.slice(0, 1);
  const wie = (x) => Math.max(x.anteil, x.farbe || 0);
  for (const x of [...anders].sort((a, b) => wie(b) - wie(a) || a.n - b.n)) {
    if (wahl.length >= zahl) break;
    if (wahl.every((w) => Math.abs(w.t - x.t) >= 1)) wahl.push(x);
  }
  return wahl.sort((a, b) => a.n - b.n);
}

// je geänderter Szene ein Bogen alt | neu nach `ordner` (br: ein Chrome von seite.mjs) → Pfade
export async function boegenVergleich(br, ergebnis, ordner) {
  const { zusammensetzen } = await import("./buehne/bogen.mjs");
  const geandert = ergebnis.filter((e) => e.anders.length);
  if (!geandert.length) return [];
  await mkdir(ordner, { recursive: true });
  const page = await br.newPage(), aus = [];
  const url = async (p) => (p ? `data:image/jpeg;base64,${(await readFile(p)).toString("base64")}` : null);
  try {
    for (const e of geandert) {
      const kacheln = [];
      for (const x of deutlichste(e.anders)) {
        const nurFarbe = x.anteil <= SCHWELLE.anteil && x.farbe > 0, wert = nurFarbe ? x.farbe : x.anteil;
        const prozent = (wert * 100).toFixed(wert < 0.001 ? 2 : 1).replace(".", ",");
        kacheln.push({ bild: await url(x.altDatei), text: `${uhr(x.t)} alt` });
        kacheln.push({ bild: await url(x.neuDatei), text: `${uhr(x.t)} neu (${prozent} % ${nurFarbe ? "Farbe" : "anders"})` });
      }
      const pfad = join(ordner, `vergleich-szene-${zwei(e.nr)}.jpg`);
      await writeFile(pfad, await zusammensetzen(page, kacheln, { spalten: 4, breit: 380, hoch: 760 }));
      aus.push(pfad);
    }
  } finally { await page.close(); }
  return aus;
}
