// Die Ablage des letzten Baus (~/.cache/vanillekipferl-film/letzter-bau, sonst FILM_ABLAGE). Sie gehört immer zu dem Film,
// der online ist: --ablegen nach dem Veröffentlichen, --holen, um ohne vollen Bau weiterzuarbeiten (bauen.mjs).
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statfsSync, statSync } from "node:fs";
import { cp, mkdir, rename, rm, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { CACHE } from "./fortschritt.mjs";
import { hatSeite } from "./laeufe.mjs";
import { WURZEL } from "./seite.mjs";

export const ablageOrt = () => resolve(process.env.FILM_ABLAGE || join(CACHE, "letzter-bau"));

// Was zu einem Bau gehört. Entwürfe, Skizze, Bögen und Zwischenordner gehen nicht mit.
const MUSS = ["film.json", "einfuehrung.mp4", "ton-vokal.wav", "seite", "buehne-bilder"];
const KANN = ["pegel.json", "stand.json", "pruefung.json", "cache", "einfuehrung-floete.mp4", "ton-floete.wav"];
const BREITE = 1080;   // Seitenbilder des vollen Baus; ein Entwurf macht 468

const fuenf = (i) => String(i).padStart(5, "0");

// Breite eines JPEG aus seinem SOF-Abschnitt (null: nicht erkennbar)
export function jpegBreite(b) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let o = 2; o + 9 < b.length && b[o] === 0xff; o += 2 + b.readUInt16BE(o + 2)) {
    if (b[o + 1] >= 0xc0 && b[o + 1] <= 0xc3) return b.readUInt16BE(o + 7);
  }
  return null;
}

const groesse = (p) => { try { return statSync(p).size; } catch { return 0; } };
const namen = (p) => { try { return readdirSync(p); } catch { return []; } };

// Was fehlt, damit der Ordner ein vollständiger Bau ist? (leer: nichts)
export function maengel(ordner) {
  let film;
  try { film = JSON.parse(readFileSync(join(ordner, "film.json"), "utf8")); } catch { return ["film.json fehlt oder ist nicht lesbar"]; }
  if (film.raster) return ["film.json gehört zu einer Skizze"];
  const f = [];
  // genau die Bilder 0 … n−1, keines leer
  const reihe = (unter, n, endung) => {
    const da = new Set(namen(join(ordner, unter)));
    let fehlt = 0;
    for (let i = 0; i < n; i++) if (!da.has(`${fuenf(i)}.${endung}`) || !groesse(join(ordner, unter, `${fuenf(i)}.${endung}`))) fehlt++;
    if (fehlt) f.push(`${unter}: ${fehlt} von ${n} Bildern fehlen`);
    else if (da.size !== n) f.push(`${unter}: ${da.size} Dateien statt ${n}`);
    return !fehlt;
  };
  for (const s of film.szenen) {
    if (!hatSeite(s.nr)) continue;
    const unter = join("seite", String(s.nr).padStart(2, "0"));
    if (!reihe(unter, s.bilder, "jpg")) continue;
    const breit = jpegBreite(readFileSync(join(ordner, unter, `${fuenf(0)}.jpg`)));
    if (breit !== null && breit !== BREITE) f.push(`${unter}: Bilder aus einem Entwurf (${breit} statt ${BREITE} Pixel breit)`);
  }
  const bilder = Math.round(film.dauer * film.fps), buehne = reihe("buehne-bilder", bilder, "png");
  for (const n of ["einfuehrung.mp4", "ton-vokal.wav"]) if (!groesse(join(ordner, n))) f.push(`${n} fehlt`);
  // die MP4 entsteht nach film.json und den Bühnenbildern; ist sie älter, stammt sie aus einem früheren Lauf
  const zeit = (p) => statSync(join(ordner, p)).mtimeMs;
  if (groesse(join(ordner, "einfuehrung.mp4"))) {
    if (buehne && zeit("einfuehrung.mp4") < zeit(join("buehne-bilder", `${fuenf(bilder - 1)}.png`))) f.push("einfuehrung.mp4 ist älter als die Bühnenbilder");
    else if (zeit("einfuehrung.mp4") < zeit("film.json")) f.push("einfuehrung.mp4 ist älter als film.json");
  }
  return f;
}

// alle Dateien unter `p` (ein Pfad relativ zu `wurzel` je Datei)
function dateien(wurzel, p) {
  const ganz = join(wurzel, p);
  if (!existsSync(ganz)) return [];
  return statSync(ganz).isDirectory() ? readdirSync(ganz).flatMap((n) => dateien(wurzel, join(p, n))) : [p];
}

// ein abgebrochenes Ablegen: das Ziel fehlt, der bisherige letzte Bau liegt noch daneben
const liegtDaneben = (ziel) => !existsSync(ziel) && existsSync(`${ziel}.alt`);
export const abgebrochen = (ziel = ablageOrt()) => (liegtDaneben(ziel)
  ? ` – er liegt nach einem abgebrochenen Ablegen unter ${ziel}.alt: node film/bauen.mjs --ablegen stellt ihn wieder her` : "");

const sha256 = async (pfad) => createHash("sha256").update(await readFile(pfad)).digest("hex");
const onlineLesen = async (pfad) => { try { return JSON.parse(await readFile(pfad, "utf8")); } catch { return null; } };
const ONLINE = join(WURZEL, "film", "online.json");

const platz = (ordner) => { const s = statfsSync(ordner); return s.bavail * s.bsize; };
const gb = (x) => `${(x / 1e9).toFixed(1).replace(".", ",")} GB`;

// die genannten Einträge eines Baus nach `ziel` kopieren (echte Kopie, Zeiten bleiben) und die Kopie nachprüfen
async function kopiere(quelle, ziel, eintraege, frei) {
  const alle = eintraege.flatMap((e) => dateien(quelle, e));
  const braucht = alle.reduce((a, p) => a + statSync(join(quelle, p)).size, 0);
  await mkdir(dirname(ziel), { recursive: true });
  const da = frei(dirname(ziel));
  if (da < braucht * 1.05) throw new Error(`Zu wenig Platz für ${ziel}: es braucht ${gb(braucht)}, frei sind ${gb(da)}`);
  await mkdir(ziel);
  for (const e of eintraege) if (existsSync(join(quelle, e))) await cp(join(quelle, e), join(ziel, e), { recursive: true, preserveTimestamps: true });
  for (const p of alle) {
    const [a, b] = await Promise.all([readFile(join(quelle, p)), readFile(join(ziel, p)).catch(() => null)]);
    if (!b?.equals(a)) throw new Error(`Die Kopie stimmt nicht: ${p}`);
  }
  return alle.length;
}

/* Den Bau unter `quelle` als letzten Bau ablegen: erst prüfen, in einen Nebenordner kopieren, die Kopie prüfen, dann
 * tauschen. Bis dahin bleibt der bisherige letzte Bau, wie er ist. Der letzte Bau gehört immer zum Film online. */
export async function ablegen(quelle, { ziel = ablageOrt(), sag = () => {}, frei = platz, online = ONLINE } = {}) {
  if (liegtDaneben(ziel)) {
    await rename(`${ziel}.alt`, ziel);
    sag(`Ein abgebrochenes Ablegen: den bisherigen letzten Bau aus ${ziel}.alt wiederhergestellt`);
  }
  const f = maengel(quelle);
  if (f.length) throw new Error(`${quelle} ist kein vollständiger Bau:\n  ${f.join("\n  ")}`);
  if ((await onlineLesen(online))?.sha256 !== await sha256(join(quelle, "einfuehrung.mp4"))) {
    throw new Error(`${join(quelle, "einfuehrung.mp4")} ist nicht der Film online (film/online.json) – abgelegt wird nur, was veröffentlicht ist: zuerst node film/veroeffentlichen.mjs --hoch`);
  }
  if (existsSync(ziel) && !existsSync(join(ziel, "film.json"))) {
    throw new Error(`${ziel} ist da, aber kein Bau (ohne film.json) – nichts geändert. Stimmt FILM_ABLAGE?`);
  }
  const neu = `${ziel}.neu`, alt = `${ziel}.alt`;
  await rm(neu, { recursive: true, force: true });
  let zahl;
  try { zahl = await kopiere(quelle, neu, [...MUSS, ...KANN], frei); }
  catch (e) { await rm(neu, { recursive: true, force: true }); throw e; }
  await rm(alt, { recursive: true, force: true });
  if (existsSync(ziel)) await rename(ziel, alt);
  await rename(neu, ziel);
  await rm(alt, { recursive: true, force: true });
  sag(`Als letzten Bau abgelegt: ${ziel} (${zahl} Dateien)`);
  return ziel;
}

/* Ein letzter Bau ohne stand.json (älter als diese Datei): Gehört er zum Film online, steht sein Stand in film/online.json.
 * Sonst bleibt er ohne; er entsteht beim nächsten vollen Bau. In die Ablage wird dabei nichts geschrieben. */
async function standErgaenzen(ziel, online, sag) {
  const eintrag = await onlineLesen(online);
  if (eintrag?.stand && eintrag.sha256 === await sha256(join(ziel, "einfuehrung.mp4"))) {
    await writeFile(join(ziel, "stand.json"), JSON.stringify(eintrag.stand, null, 1) + "\n");
    sag("Der letzte Bau hat keine stand.json; sein Film ist der Film online – stand.json aus film/online.json ergänzt");
  } else sag("Hinweis: Der letzte Bau hat keine stand.json und sein Film ist nicht der aus film/online.json – der Stand entsteht erst beim nächsten vollen Bau");
}

// Den letzten Bau nach `ziel` (film/build) kopieren. Ein dort liegender Bau wird nicht überschrieben.
export async function holen(ziel, { quelle = ablageOrt(), sag = () => {}, frei = platz, online = ONLINE } = {}) {
  const f = maengel(quelle);
  if (f.length) throw new Error(`Der letzte Bau (${quelle}) ist nicht vollständig${abgebrochen(quelle)}:\n  ${f.join("\n  ")}`);
  const liegt = MUSS.filter((e) => existsSync(join(ziel, e)));
  if (liegt.length) throw new Error(`Unter ${ziel} liegt schon ein Bau (${liegt.join(", ")}) – nichts kopiert. Zuerst wegräumen oder umbenennen.`);
  const teil = join(ziel, ".holen");
  await rm(teil, { recursive: true, force: true });
  await mkdir(ziel, { recursive: true });
  // übrig gebliebene Stände gehören zu einem anderen Bau
  for (const n of ["stand.json", "stand-laeufe.json"]) await rm(join(ziel, n), { force: true });
  try {
    await kopiere(quelle, teil, [...MUSS, ...KANN], frei);
    for (const e of [...MUSS, ...KANN]) {
      if (!existsSync(join(teil, e))) continue;
      // die gemerkten Schrittlisten dürfen schon da sein
      if (e === "cache") await cp(join(teil, e), join(ziel, e), { recursive: true });
      else { await rm(join(ziel, e), { recursive: true, force: true }); await rename(join(teil, e), join(ziel, e)); }
    }
  } finally { await rm(teil, { recursive: true, force: true }); }
  sag(`Letzten Bau geholt: ${quelle} → ${ziel}`);
  if (!existsSync(join(ziel, "stand.json"))) await standErgaenzen(ziel, online, sag);
  return ziel;
}
