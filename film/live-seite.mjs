// Kontrolle der veröffentlichten Filmseite (film/veroeffentlichen.mjs --live): in Chrome ohne Fenster, in Handy-Größe
// hell und am Rechner dunkel. Vor dem Antippen kein Abruf von fremden Servern, Antippen startet den Film, Dauer wie im Drehbuch,
// Springen nach hinten geht. Chrome und Treiber kommen wie beim Bau von außerhalb (tools/browser.cjs).
// „Antippen“ ist auch am Handy ein Klick ohne Finger-Nachbildung: Mit ihr gibt Chrome ohne Fenster beim Tippen ins Bild
// eines Videos gar keinen Klick weiter. Den Finger am echten Handy prüft das hier also nicht.
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { uhr } from "./filmseite.mjs";
import { punkt, zahl, filmzeit } from "./pruef-mess.mjs";

export const BASIS = "https://tgd1975.github.io/vanillekipferl-combo/";
export const GERAETE = [
  { name: "Handy, hell", datei: "handy", opts: { viewport: { width: 390, height: 844 }, colorScheme: "light" } },
  { name: "Rechner, dunkel", datei: "rechner", opts: { viewport: { width: 1280, height: 900 }, colorScheme: "dark" } },
];
export const filmAdresse = (basis) => (/\/film\/(index\.html)?$/.test(basis) ? basis : new URL("docs/film/", basis.endsWith("/") ? basis : `${basis}/`).href);

async function starten() {
  const { chromium } = createRequire(import.meta.url)("../tools/browser.cjs").lade("playwright-core");
  // das installierte Chrome: nur das spielt H.264
  const pfad = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
  return chromium.launch({ executablePath: pfad, args: ["--mute-audio"] });
}

async function geraet(br, g, adresse, dauer, ziel) {
  const ctx = await br.newContext({ ...g.opts, locale: "de-AT" });
  const page = await ctx.newPage(), aus = [], fehler = [], fremd = new Set();
  const p = (name, gut, text) => aus.push(punkt(g.name, name, gut, text));
  const eigen = new URL(adresse).origin;
  page.on("request", (r) => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && u.origin !== eigen) fremd.add(u.host); });
  page.on("pageerror", (e) => fehler.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400) fehler.push(`${r.status()} bei ${new URL(r.url()).pathname}`); });
  const lies = () => page.evaluate(() => {
    const v = document.querySelector("video");
    return v && { t: v.currentTime, d: v.duration, pause: v.paused, fehler: v.error?.message ?? null, breite: v.videoWidth };
  });
  // wartet, bis der Film läuft und über `ab` hinaus ist
  const laeuft = (ab) => page.waitForFunction((x) => { const v = document.querySelector("video"); return v && !v.paused && v.videoWidth > 0 && v.currentTime > x; }, ab, { timeout: 30000 })
    .then(() => true, () => false);
  try {
    const antwort = await page.goto(adresse, { waitUntil: "networkidle", timeout: 30000 });
    p("Seite lädt", !!antwort?.ok(), `${adresse} → ${antwort?.status()}`);
    await page.screenshot({ path: join(ziel, `${g.datei}-vor-dem-antippen.png`) });
    const vorher = [...fremd];
    p("Vor dem Antippen", !vorher.length, vorher.length ? `Abrufe an ${vorher.join(", ")}` : "kein Abruf von fremden Servern");
    const nennt = await page.locator(".film figcaption").innerText({ timeout: 5000 }).catch(() => "");
    p("Genannte Dauer", nennt.includes(`${uhr(dauer)} Minuten`), `die Seite sagt „${/\d+:\d\d Minuten/.exec(nennt)?.[0] ?? "nichts"}“, das Drehbuch ${uhr(dauer)}`);
    const kasten = await page.locator("video").boundingBox({ timeout: 5000 }).catch(() => null);
    if (!kasten) p("Antippen startet den Film", false, "kein Film auf der Seite zu sehen");
    else {
      await page.mouse.click(kasten.x + kasten.width / 2, kasten.y + kasten.height / 2);
      const los = await laeuft(1), stand = await lies();
      p("Antippen startet den Film", los, los ? `läuft, Bild ${stand.breite} Pixel breit` : `läuft nicht (${stand?.fehler ?? (stand?.pause ? "steht" : "lädt nicht")})`);
      p("Dauer des Films", Math.abs(stand.d - dauer) < 0.5, `${Number.isFinite(stand.d) ? `${zahl(stand.d, 2)} s` : "unbekannt"}, im Drehbuch ${zahl(dauer, 2)} s`);
      const ab = Math.floor(dauer * 0.8);
      await page.evaluate((t) => { document.querySelector("video").currentTime = t; }, ab);
      const weiter = los && await laeuft(ab + 1), dort = await lies();
      p("Springen nach hinten", weiter, weiter ? `auf ${filmzeit(ab, 0)} gesprungen, läuft weiter (${filmzeit(dort.t, 0)})` : `steht bei ${filmzeit(dort.t, 0)}`);
      await page.screenshot({ path: join(ziel, `${g.datei}-nach-dem-springen.png`) });
      if (dort.fehler) fehler.push(dort.fehler);
    }
    p("Fehler auf der Seite", !fehler.length, fehler.length ? fehler.slice(0, 3).join("; ") : "keine");
  } catch (e) {
    p("Kontrolle", false, e.message.split("\n")[0]);
  } finally { await ctx.close(); }
  return aus;
}

// → Punkte für beide Geräte; die Bildschirmfotos liegen unter `ziel`
export async function seitePruefen({ basis = BASIS, dauer, ziel }) {
  await mkdir(ziel, { recursive: true });
  const br = await starten();
  try {
    return (await Promise.all(GERAETE.map((g) => geraet(br, g, filmAdresse(basis), dauer, ziel)))).flat();
  } finally { await br.close(); }
}
