// Zeigt der Film, der online ist, noch die Seite, wie sie ist? Vergleicht zuerst die Prüfsummen aus film/online.json;
// hat sich etwas geändert, macht es die Läufe mit jedem 15. Foto und vergleicht sie mit dem letzten Bau. Endet das ohne
// Befund, merkt es sich den geprüften Stand (~/.cache/vanillekipferl-film/geprueft.json): Solange Film und alle Dateien so
// bleiben, antwortet der nächste Aufruf sofort.
//
//     node film/aktuell.mjs [--passt]
//
// --passt  nach einem Lauf, der „anders“ gemeldet hat: Die Bögen sind angesehen, der Film bleibt. Gemerkt werden die
//          Seitenfotos und alle Prüfsummen dieses Laufs (~/.cache/vanillekipferl-film/angesehen); gemeldet wird danach nur,
//          was neu anders ist. Gilt nur für den Film, der jetzt online ist, und nie für Drehbuch oder Bühne.
//
// Rückgabe: 0 aktuell, 1 anders (mit Szene, Filmzeit und Bogen alt | neu), 2 nicht feststellbar oder --passt abgelehnt.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { cp, mkdir, rename, rm, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { abgebrochen, ablageOrt } from "./ablage.mjs";
import { laden, anfaenge, gesamtDauer } from "./drehbuch.mjs";
import { CACHE, Fortschritt } from "./fortschritt.mjs";
import { cacheVorfuellen, seitenLaeufe, RASTER } from "./laeufe.mjs";
import { server, browser, WURZEL } from "./seite.mjs";
import { beimBau, filmStand, geaendert, gruppe, pruefsumme } from "./seitenstand.mjs";
import { berichtZeilen, boegenVergleich, sichtbar, vergleichen } from "./vergleich.mjs";
import { uhr } from "./filmseite.mjs";

export const ONLINE = join(WURZEL, "film", "online.json");
const LAUF = join(WURZEL, "film", "build", "aktuell");   // was der letzte Lauf gemacht hat: lauf.json und seite/
export const ANGESEHEN = join(CACHE, "angesehen");
export const GEPRUEFT = join(CACHE, "geprueft.json");
const TON = "Die Änderung kann auch den Ton betreffen (Werkzeug, Skript, Lied oder Klang); den vergleicht aktuell.mjs nicht.";

// Kann sich durch diese Änderung der Ton des Films ändern?
export const kannKlingen = (p) => gruppe(p) === "werkzeug"
  || (gruppe(p) === "seite" && (/\.(m?js|wav|mp3|ogg|m4a|flac|sf2)$/.test(p) || p.startsWith("docs/songs/")));

const liste = (pfade) => pfade.map((p) => `  ${p}`).join("\n");

const imBild = (pfade) => pfade.filter((p) => ["drehbuch", "buehne"].includes(gruppe(p)));
const szenenText = (s) => `${s.length === 1 ? "Szene" : "Szenen"} ${s.map((x) => x.nr).join(", ").replace(/, (\d+)$/, " und $1")}`;
const wann = (g) => `${szenenText(g.szenen)} angesehen am ${g.datum}`;

/* Was heißt das zusammen? geaendert: Pfade, die anders sind als beim Film online; vergleich: Ergebnis von vergleichen() oder
 * null, wenn keine Läufe nötig waren; boegen: Pfade; angesehen: das Gemerkte zu diesem Film oder null. → { code, zeilen } */
export function urteil({ geaendert: pfade, vergleich = null, boegen = [], angesehen = null }) {
  if (!pfade.length) return { code: 0, zeilen: ["Aktuell: keine Datei, die der Film zeigt oder aus der er entsteht, hat sich geändert."] };
  const zeilen = [], neuer = imBild(pfade);
  if (neuer.length) zeilen.push(`Anders: Drehbuch oder Bühne sind neuer als der Film online:\n${liste(neuer)}`);
  const anders = vergleich ? sichtbar(vergleich) : [];
  for (const e of anders) {
    zeilen.push(e.alt === null ? `Anders: Szene ${e.nr} (${e.name}) gab es im Film online nicht.`
      : `Anders: die Seite sieht in Szene ${e.nr} ab ${uhr(e.anders[0].t)} anders aus (${e.anders.length} von ${e.fotos - e.ohne} Fotos).`);
  }
  if (boegen.length) zeilen.push(`Bögen alt | neu:\n${liste(boegen)}`);
  if (anders.length && !neuer.length) zeilen.push("Den Bogen ansehen; ist kein neuer Film nötig: node film/aktuell.mjs --passt");
  if (neuer.length || anders.length) return { code: 1, zeilen };
  const gesehen = angesehen && vergleich?.some((e) => e.gesehen);
  zeilen.push(`${gesehen ? `Aktuell: neu anders ist nichts (${wann(angesehen)}). Geändert gegenüber dem Film online:` : "Aktuell: Dateien geändert, zu sehen ist davon nichts:"}\n${liste(pfade)}`);
  if (pfade.some(kannKlingen)) zeilen.push(TON);
  return { code: 0, zeilen };
}

const json = (pfad) => { try { return JSON.parse(readFileSync(pfad, "utf8")); } catch { return null; } };
const docs = (stand) => Object.keys(stand).filter((p) => p.startsWith("docs/"));
const zwei = (n) => String(n).padStart(2, "0");
const heute = () => new Date().toLocaleDateString("sv-SE");   // 2026-12-23

// Das Gemerkte gilt nur für den Film, zu dem es gemerkt wurde
export const gueltig = (angesehen, filmSha) => (angesehen?.film === filmSha && angesehen.stand && angesehen.szenen?.length ? angesehen : null);
// Ist seit dem Ansehen gar nichts geändert worden? jetzt: filmStand() über die Pfade des Gemerkten
export const unveraendert = (angesehen, jetzt) => !!angesehen && !geaendert(angesehen.stand, jetzt).length;

/* Darf --passt das Ergebnis des letzten Laufs merken? lauf: lauf.json oder null; jetzt: der Stand über dessen Pfade.
 * → warum nicht, oder null */
export function weigerung(lauf, { filmSha, onlineStand, jetzt }) {
  if (!lauf) return "Es gibt keinen Lauf, der etwas gemeldet hat: zuerst node film/aktuell.mjs.";
  if (lauf.film !== filmSha) return "Der letzte Lauf gehört zu einem anderen Film online: zuerst node film/aktuell.mjs.";
  const seither = geaendert(lauf.stand, jetzt);
  if (seither.length) return `Seit dem Lauf hat sich wieder etwas geändert: zuerst node film/aktuell.mjs.\n${liste(seither)}`;
  const neuer = imBild(geaendert(onlineStand, lauf.stand));
  if (neuer.length) return `Drehbuch oder Bühne sind neuer als der Film online – da gibt es nichts zu bestätigen, der Film passt nicht.\n${liste(neuer)}`;
  if (!lauf.szenen.length) return "Der letzte Lauf hat keine Szene gemeldet.";
  return null;
}

/* Den Lauf unter `quelle` als angesehen merken: die Seitenfotos der abweichenden Szenen, alle Prüfsummen, Film und Datum.
 * Ersetzt das bisher Gemerkte im Ganzen; was wieder wie im Film aussieht, fällt so heraus. */
export async function merken(lauf, { quelle = LAUF, ziel = ANGESEHEN, datum }) {
  const neu = `${ziel}.${process.pid}.neu`;
  await rm(neu, { recursive: true, force: true });
  await mkdir(neu, { recursive: true });
  for (const s of lauf.szenen) {
    const unter = join("seite", zwei(s.nr));
    if (!existsSync(join(quelle, unter))) throw new Error(`Die Fotos des Laufs fehlen (${join(quelle, unter)}): zuerst node film/aktuell.mjs`);
    await cp(join(quelle, unter), join(neu, unter), { recursive: true });
  }
  await writeFile(join(neu, "angesehen.json"), JSON.stringify({ film: lauf.film, datum, szenen: lauf.szenen, stand: lauf.stand }, null, 1) + "\n");
  await rm(ziel, { recursive: true, force: true });
  await rename(neu, ziel);
}

/* Ein Lauf ohne Befund: Film, Datum und Stand ganz oder gar nicht merken (`ton`: der Hinweis zum Ton gehörte dazu) */
export function gepruefMerken({ film, datum, stand }, { pfade = [], ziel = GEPRUEFT } = {}) {
  mkdirSync(dirname(ziel), { recursive: true });
  const neu = `${ziel}.${process.pid}.neu`;
  writeFileSync(neu, JSON.stringify({ film, datum, ton: pfade.some(kannKlingen), stand }, null, 1) + "\n");
  renameSync(neu, ziel);
}

// Gilt die gemerkte Prüfung noch? jetzt: filmStand() über ihre Pfade. → { code, zeilen } oder null
export function schonGeprueft(geprueft, filmSha, jetzt) {
  if (geprueft?.film !== filmSha || !geprueft.stand || geaendert(geprueft.stand, jetzt).length) return null;
  return { code: 0, zeilen: [`Aktuell: seit der Prüfung am ${geprueft.datum} hat sich nichts geändert.`, ...(geprueft.ton ? [TON] : [])] };
}

const nicht = (warum) => { console.log(`Nicht feststellbar: ${warum}`); process.exit(2); };

function onlineLesen() {
  const online = json(ONLINE);
  if (!online) nicht("film/online.json ist nicht lesbar");
  if (!online.stand) nicht("film/online.json hat keinen Stand");
  return online;
}

async function passt() {
  const online = onlineLesen(), lauf = json(join(LAUF, "lauf.json"));
  const nein = weigerung(lauf, { filmSha: online.sha256, onlineStand: online.stand, jetzt: lauf && filmStand(docs(lauf.stand)) });
  if (nein) return { code: 2, zeilen: [`Nicht gemerkt: ${nein}`] };
  await merken(lauf, { datum: heute() });
  return { code: 0, zeilen: [`Gemerkt: ${szenenText(lauf.szenen)} angesehen, der Film bleibt. aktuell.mjs meldet ab jetzt nur, was neu anders ist (${ANGESEHEN}).`] };
}

// „anders“ festhalten, damit --passt weiß, worauf es sich bezieht
async function laufSchreiben(ergebnis, film, stand, szenen) {
  if (ergebnis.code !== 1) return ergebnis;
  await mkdir(LAUF, { recursive: true });
  await writeFile(join(LAUF, "lauf.json"), JSON.stringify({ film, szenen, stand }, null, 1) + "\n");
  return ergebnis;
}

async function main() {
  await rm(join(LAUF, "lauf.json"), { force: true });
  const online = onlineLesen();
  console.log(`Film online: ${online.datum}, Commit ${online.commit}, ${uhr(online.dauer)}`);
  const jetzt = filmStand(docs(online.stand));
  const pfade = geaendert(online.stand, jetzt);
  if (!pfade.length) return urteil({ geaendert: pfade });
  const angesehen = gueltig(json(join(ANGESEHEN, "angesehen.json")), online.sha256);
  if (unveraendert(angesehen, angesehen && filmStand(docs(angesehen.stand)))) {
    return { code: 0, zeilen: [`Aktuell (${wann(angesehen)}): seither hat sich nichts geändert.`] };
  }
  const geprueft = json(GEPRUEFT), schon = schonGeprueft(geprueft, online.sha256, geprueft?.stand && filmStand(docs(geprueft.stand)));
  if (schon) return schon;
  // Nur an der Bühne ist an den Seitenbildern nichts zu vergleichen
  if (pfade.every((p) => gruppe(p) === "buehne")) return laufSchreiben(urteil({ geaendert: pfade }), online.sha256, jetzt, []);

  console.log(`Geändert:\n${liste(pfade)}`);
  const ablage = ablageOrt();
  const summe = pruefsumme(join(ablage, "einfuehrung.mp4"));
  if (summe === "fehlt") nicht(`kein letzter Bau unter ${ablage}${abgebrochen(ablage)}`);
  if (summe !== online.sha256) nicht(`der letzte Bau unter ${ablage} gehört nicht zum Film online (andere Prüfsumme der MP4)`);

  const d = laden(), ordner = LAUF, cache = join(WURZEL, "film", "build", "cache");
  process.env.TMPDIR = join(CACHE, "tmp");
  mkdirSync(process.env.TMPDIR, { recursive: true });
  const fortschritt = new Fortschritt({ art: "aktuell", was: "Film noch aktuell?", sag: (t) => console.log(t),
    schritte: [{ id: "seiten", name: "Seitenläufe" }, { id: "vergleich", name: "Vergleich" }] });
  await rm(ordner, { recursive: true, force: true });
  cacheVorfuellen(cache, join(ablage, "cache"));
  const web = await server(), br = await browser();
  try {
    fortschritt.schritt("seiten");
    const parallel = Math.max(1, Math.min(Math.floor(availableParallelism() / 2), 4));
    await seitenLaeufe(d, { br, basis: web.basis, ordner: join(ordner, "seite"), cache, parallel, raster: RASTER, melde: (p) => fortschritt.melde(p) });
    // für den Vergleich genügen die Zeiten aus dem Drehbuch, Ton und Sprache braucht es nicht
    const starts = anfaenge(d);
    await writeFile(join(ordner, "film.json"), JSON.stringify({ fps: d.fps, dauer: gesamtDauer(d), raster: RASTER,
      szenen: d.szene.map((s, k) => ({ nr: s.nr, name: s.name, start: starts[k], ende: starts[k] + s.dauer, bilder: Math.round(s.dauer * d.fps) })) }));
    fortschritt.schritt("vergleich");
    const ergebnis = await vergleichen(ordner, ablage, { angesehen: angesehen && ANGESEHEN });
    console.log(berichtZeilen(ergebnis).join("\n"));
    const boegen = await boegenVergleich(br, ergebnis, join(ordner, "boegen"));
    fortschritt.ende(true);
    // geprüft ist die Fassung vom Anfang und, was die Seite neu dazulädt, so wie ausgeliefert
    const stand = beimBau(jetzt, web.geladen);
    const ausgang = urteil({ geaendert: pfade, vergleich: ergebnis, boegen, angesehen });
    if (ausgang.code === 0) gepruefMerken({ film: online.sha256, datum: heute(), stand }, { pfade });
    return laufSchreiben(ausgang, online.sha256, stand, ergebnis.filter((e) => e.abweichend).map(({ nr, name }) => ({ nr, name })));
  } finally { await br.close(); await web.zu(); }
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  try {
    const { values } = parseArgs({ options: { passt: { type: "boolean", default: false } } });
    const { code, zeilen } = await (values.passt ? passt() : main());
    console.log(zeilen.join("\n"));
    process.exit(code);
  } catch (e) {
    nicht(`die Läufe sind abgebrochen – ${e.message.split("\n")[0]}`);
  }
}
