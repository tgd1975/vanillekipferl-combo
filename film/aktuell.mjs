// Zeigt der Film, der online ist, noch die Seite, wie sie ist? Vergleicht zuerst die Prüfsummen aus film/online.json;
// hat sich etwas geändert, macht es die Läufe mit jedem 15. Foto und vergleicht sie mit dem letzten Bau.
//
//     node film/aktuell.mjs
//
// Rückgabe: 0 aktuell, 1 anders (mit Szene, Filmzeit und Bogen alt | neu), 2 nicht feststellbar.
import { mkdirSync, readFileSync } from "node:fs";
import { rm, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ablageOrt } from "./ablage.mjs";
import { laden, anfaenge, gesamtDauer } from "./drehbuch.mjs";
import { CACHE, Fortschritt } from "./fortschritt.mjs";
import { cacheVorfuellen, seitenLaeufe, RASTER } from "./laeufe.mjs";
import { server, browser, WURZEL } from "./seite.mjs";
import { filmStand, geaendert, gruppe, pruefsumme } from "./seitenstand.mjs";
import { berichtZeilen, boegenVergleich, sichtbar, vergleichen } from "./vergleich.mjs";
import { uhr } from "./filmseite.mjs";

export const ONLINE = join(WURZEL, "film", "online.json");

const liste = (pfade) => pfade.map((p) => `  ${p}`).join("\n");

/* Was heißt das zusammen? geaendert: Pfade, die anders sind; vergleich: Ergebnis von vergleichen() oder null, wenn keine
 * Läufe nötig waren; boegen: Pfade. → { code, zeilen } */
export function urteil({ geaendert: pfade, vergleich = null, boegen = [] }) {
  if (!pfade.length) return { code: 0, zeilen: ["Aktuell: keine Datei, die der Film zeigt oder aus der er entsteht, hat sich geändert."] };
  const zeilen = [], neuer = pfade.filter((p) => ["drehbuch", "buehne"].includes(gruppe(p)));
  if (neuer.length) zeilen.push(`Anders: Drehbuch oder Bühne sind neuer als der Film online:\n${liste(neuer)}`);
  const anders = vergleich ? sichtbar(vergleich) : [];
  for (const e of anders) {
    zeilen.push(e.alt === null ? `Anders: Szene ${e.nr} (${e.name}) gab es im Film online nicht.`
      : `Anders: die Seite sieht in Szene ${e.nr} ab ${uhr(e.anders[0].t)} anders aus (${e.anders.length} von ${e.fotos - e.ohne} Fotos).`);
  }
  if (boegen.length) zeilen.push(`Bögen alt | neu:\n${liste(boegen)}`);
  if (neuer.length || anders.length) return { code: 1, zeilen };
  const werkzeug = pfade.filter((p) => gruppe(p) === "werkzeug");
  zeilen.push(`Aktuell: Dateien geändert, zu sehen ist davon nichts:\n${liste(pfade)}`);
  if (werkzeug.length) zeilen.push("Geändertes Werkzeug kann auch den Ton ändern; den vergleicht aktuell.mjs nicht.");
  return { code: 0, zeilen };
}

const nicht = (warum) => { console.log(`Nicht feststellbar: ${warum}`); process.exit(2); };

async function main() {
  let online;
  try { online = JSON.parse(readFileSync(ONLINE, "utf8")); } catch (e) { nicht(`film/online.json ist nicht lesbar (${e.message})`); }
  if (!online.stand) nicht("film/online.json hat keinen Stand");
  console.log(`Film online: ${online.datum}, Commit ${online.commit}, ${uhr(online.dauer)}`);
  const jetzt = filmStand(Object.keys(online.stand).filter((p) => p.startsWith("docs/")));
  const pfade = geaendert(online.stand, jetzt);
  // Nur an der Bühne ist an den Seitenbildern nichts zu vergleichen
  if (!pfade.length || pfade.every((p) => gruppe(p) === "buehne")) return urteil({ geaendert: pfade });

  console.log(`Geändert:\n${liste(pfade)}`);
  const ablage = ablageOrt();
  const summe = pruefsumme(join(ablage, "einfuehrung.mp4"));
  if (summe === "fehlt") nicht(`kein letzter Bau unter ${ablage}`);
  if (summe !== online.sha256) nicht(`der letzte Bau unter ${ablage} gehört nicht zum Film online (andere Prüfsumme der MP4)`);

  const d = laden(), ordner = join(WURZEL, "film", "build", "aktuell"), cache = join(WURZEL, "film", "build", "cache");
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
    const ergebnis = await vergleichen(ordner, ablage);
    console.log(berichtZeilen(ergebnis).join("\n"));
    const boegen = await boegenVergleich(br, ergebnis, join(ordner, "boegen"));
    fortschritt.ende(true);
    return urteil({ geaendert: pfade, vergleich: ergebnis, boegen });
  } finally { await br.close(); await web.zu(); }
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  try {
    const { code, zeilen } = await main();
    console.log(zeilen.join("\n"));
    process.exit(code);
  } catch (e) {
    nicht(`die Läufe sind abgebrochen – ${e.message.split("\n")[0]}`);
  }
}
