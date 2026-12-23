// Vergleich mit dem letzten Bau (film/pruefen.mjs): je Szene, wie viele Bühnenbilder und Fotos der Seite anders sind,
// Byte für Byte, zugeordnet nach Szene und Zeit in der Szene. Eine Auskunft, kein Urteil.
import { readdirSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { filmzeit, zahl } from "./pruef-mess.mjs";

export const szenenOrdner = (nr) => String(nr).padStart(2, "0");
export const bildName = (k, art) => `${String(k).padStart(5, "0")}.${art}`;

/* Welche Szene gehört zu welcher? alt, neu: film.json. → { paare: [{ nr, name, start, neu, alt }], verschoben }
 * `neu`/`alt` sind { ab (erstes Bild im Film), bilder } oder null, wenn es die Szene dort nicht gibt. */
export function zuordnen(alt, neu) {
  const lage = (s, fps) => (s ? { ab: Math.round(s.start * fps), bilder: s.bilder } : null);
  const nummern = [...new Set([...neu.szenen, ...alt.szenen].map((s) => s.nr))].sort((a, b) => a - b);
  const paare = nummern.map((nr) => {
    const n = neu.szenen.find((s) => s.nr === nr), a = alt.szenen.find((s) => s.nr === nr);
    return { nr, name: (n ?? a).name, start: (n ?? a).start, neu: lage(n, neu.fps), alt: lage(a, alt.fps) };
  });
  const verschoben = paare.some((p) => !p.neu || !p.alt || p.neu.ab !== p.alt.ab || p.neu.bilder !== p.alt.bilder);
  return { paare, verschoben };
}

const anzahl = (ordner) => { try { return readdirSync(ordner).filter((f) => /^\d{5}\.(png|jpg)$/.test(f)).length; } catch { return 0; } };

async function gleich(a, b) {
  const [x, y] = await Promise.all([stat(a), stat(b)].map((s) => s.catch(() => null)));
  if (!x || !y || x.size !== y.size) return false;
  const [p, q] = await Promise.all([readFile(a), readFile(b)]);
  return p.equals(q);
}

// Paare von Dateien vergleichen, ein paar auf einmal. `paare`: [k, alterPfad, neuerPfad] → die k, die anders sind
async function anders(paare) {
  const aus = [];
  let i = 0;
  await Promise.all(Array.from({ length: 16 }, async () => {
    while (i < paare.length) { const [k, a, b] = paare[i++]; if (!(await gleich(a, b))) aus.push(k); }
  }));
  return aus.sort((a, b) => a - b);
}

/* altBau, neuBau: Ordner mit film.json, seite/<Szene>/ und buehne-bilder/. →
 * { verschoben, buehne: null | Grund, szenen: [{ nr, name, start, laenge: [alt, neu] (s), buehne, seite }] }
 * buehne/seite: null (nicht vergleichbar oder keine) oder { gesamt, anders, nurNeu, nurAlt, von, bis (s in der Szene) } */
export async function vergleichen(altBau, neuBau) {
  const lies = async (b) => JSON.parse(await readFile(join(b, "film.json"), "utf8"));
  const [alt, neu] = await Promise.all([lies(altBau), lies(neuBau)]);
  const { paare, verschoben } = zuordnen(alt, neu);
  // die Bühnenbilder sind nach dem ganzen Film durchgezählt: nach --szene liegen dort nur die einer Szene
  let grund = null;
  for (const [bau, film, wer] of [[neuBau, neu, "in diesem Bau"], [altBau, alt, "im letzten Bau"]]) {
    const soll = Math.round(film.dauer * film.fps), da = anzahl(join(bau, "buehne-bilder"));
    if (!grund && da !== soll) grund = `${wer} liegen ${da} Bühnenbilder statt ${soll}`;
  }
  const bereich = async (p, fps, pfad) => {
    const n = p.neu.bilder, a = p.alt.bilder, beide = [];
    for (let k = 0; k < Math.min(n, a); k++) beide.push([k, pfad(altBau, p.alt, k), pfad(neuBau, p.neu, k)]);
    const k = await anders(beide);
    return { gesamt: Math.min(n, a), anders: k.length, nurNeu: Math.max(0, n - a), nurAlt: Math.max(0, a - n),
      von: k.length ? k[0] / fps : null, bis: k.length ? k.at(-1) / fps : null };
  };
  const szenen = [];
  for (const p of paare) {
    const s = { nr: p.nr, name: p.name, start: p.start, laenge: [p.alt ? p.alt.bilder / alt.fps : null, p.neu ? p.neu.bilder / neu.fps : null], buehne: null, seite: null };
    szenen.push(s);
    if (!p.neu || !p.alt) continue;
    if (!grund) s.buehne = await bereich(p, neu.fps, (bau, l, k) => join(bau, "buehne-bilder", bildName(l.ab + k, "png")));
    const foto = (bau, l, k) => join(bau, "seite", szenenOrdner(p.nr), bildName(k, "jpg"));
    if (anzahl(join(neuBau, "seite", szenenOrdner(p.nr))) || anzahl(join(altBau, "seite", szenenOrdner(p.nr)))) s.seite = await bereich(p, neu.fps, foto);
  }
  return { verschoben, buehne: grund, szenen };
}

// die Auskunft in Zeilen
export function vergleichZeilen(v) {
  const aus = [];
  if (v.verschoben) aus.push("Längen haben sich verschoben: Die Bühnenbilder sind darum überall anders (Schnee und Ruhebewegungen hängen an der Filmzeit) – es zählen die Fotos der Seite.");
  if (v.buehne) aus.push(`Bühnenbilder nicht vergleichbar: ${v.buehne}.`);
  const teil = (s, x, wort) => {
    if (!x) return null;
    if (!x.anders && !x.nurNeu && !x.nurAlt) return `${wort} gleich`;
    const mehr = `${x.nurNeu ? `, ${x.nurNeu} dazu` : ""}${x.nurAlt ? `, ${x.nurAlt} weg` : ""}`;
    const wo = x.anders ? ` (${filmzeit(s.start + x.von)} bis ${filmzeit(s.start + x.bis)})` : "";
    return `${wort} ${x.anders} von ${x.gesamt} anders${mehr}${wo}`;
  };
  for (const s of v.szenen) {
    const [a, n] = s.laenge;
    const was = a === null ? "neu" : n === null ? "weg"
      : [a !== n ? `Länge ${zahl(a)} → ${zahl(n)} s` : null, teil(s, s.seite, "Seite"), teil(s, s.buehne, "Bühne")].filter(Boolean).join(" · ") || "nichts zu vergleichen";
    aus.push(`Szene ${s.nr} (${filmzeit(s.start, 0)}, ${s.name}): ${was}`);
  }
  return aus;
}
