// Die echte Seite in Chrome ohne Fenster, Bild für Bild mit der Filmuhr (filmuhr.js). Playwright kommt wie bei
// tools/bilder.cjs von außerhalb (tools/browser.cjs: NODE_PATH, sonst der Zwischenspeicher von npx), Chrome über CHROME.
import { createHash } from "node:crypto";
import http from "node:http";
import { createReadStream, existsSync, statSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { f32B64 } from "./ton.mjs";

export const WURZEL = resolve(fileURLToPath(new URL("..", import.meta.url)));
export const HANDY = { width: 390, height: 780 };
export const FAKTOR = 2.77;
const DATUM = Date.parse("2026-12-22T18:00:00+01:00");
const AGENT = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".wav": "audio/wav", ".woff2": "font/woff2" };

// Prüfsumme eines Dateiinhalts; aus Textdateien sind die Versionsstempel ?v=… herausgerechnet
const TEXT = new Set([".html", ".js", ".mjs", ".css", ".json", ".svg", ".toml", ".py"]);
export function summe(pfad, inhalt) {
  const b = TEXT.has(extname(pfad)) ? Buffer.from(inhalt.toString("latin1").replace(/\?v=[0-9a-f]{8}/g, ""), "latin1") : inhalt;
  return createHash("sha256").update(b).digest("hex");
}

/* Server für das Repo auf einem freien Port; `geladen`: alles, was er ausgeliefert hat (Pfad im Repo -> bei Dateien unter
 * docs/ die Prüfsumme dessen, was beim ersten Mal hinausging, sonst null) */
export function server(wurzel = WURZEL) {
  const geladen = new Map();
  return new Promise((ok) => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      const f = join(wurzel, p);
      if (!f.startsWith(wurzel + sep) || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
      const pfad = relative(wurzel, f).split(sep).join("/");
      res.writeHead(200, { "content-type": MIME[extname(f)] || "application/octet-stream", "cache-control": "no-store" });
      // gemerkt wird genau, was hinausgeht: eine spätere Änderung an der Datei ändert den Stand dieses Baus nicht
      if (pfad.startsWith("docs/") && !geladen.has(pfad)) {
        const inhalt = readFileSync(f);
        geladen.set(pfad, summe(pfad, inhalt));
        res.end(inhalt);
        return;
      }
      if (!geladen.has(pfad)) geladen.set(pfad, null);
      createReadStream(f).pipe(res);
    }).listen(0, "127.0.0.1", () => ok({ basis: `http://127.0.0.1:${s.address().port}`, geladen, zu: () => new Promise((r) => { s.closeAllConnections(); s.close(r); }) }));
  });
}

export async function browser() {
  const { chromium } = createRequire(import.meta.url)("../tools/browser.cjs").lade("playwright-core");
  const pfad = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
  return chromium.launch({ executablePath: pfad, headless: true,
    args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio", "--hide-scrollbars", "--force-color-profile=srgb", "--disable-gpu"] });
}

const warteEcht = (ms) => new Promise((r) => setTimeout(r, ms));
const FILMUHR = () => readFileSync(new URL("./filmuhr.js", import.meta.url), "utf8").replace(/^(\/\/.*\n)+/, "").trim();

export class Seite {
  /* szene: Name für Fehlermeldungen; speicher: Einträge für den leeren localStorage; sekunden: so lange reicht der Ton */
  static async oeffnen(br, basis, pfad, { szene, fps = 30, saat = 1, speicher = {}, sekunden = 120, faktor = FAKTOR }) {
    const ctx = await br.newContext({ viewport: HANDY, deviceScaleFactor: faktor, hasTouch: true, isMobile: true, colorScheme: "light",
      userAgent: AGENT, locale: "de-AT", timezoneId: "Europe/Vienna", permissions: ["microphone"], serviceWorkers: "block" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    const s = new Seite();
    Object.assign(s, { ctx, page, szene, fps, faktor, fehler: [] });
    page.on("pageerror", (e) => s.fehler.push(e.message));
    await page.addInitScript(`for (const [k, v] of Object.entries(${JSON.stringify(speicher)})) localStorage.setItem(k, v);`);
    await page.addInitScript(`(${FILMUHR()})(${JSON.stringify({ saat, datum: DATUM, sekunden, geraet: "Mikrofon" })});`);
    // Nur für die Fotos, am Aussehen ändert es nichts: Androids kurze Markierung beim Antippen läuft mit der echten Zeit
    // (aus), und der Kopf bekommt eine eigene Ebene, sonst fällt die Naht darunter von Lauf zu Lauf um eine Spur anders aus
    await page.addInitScript(`document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "*{-webkit-tap-highlight-color:transparent!important} header,.kopfbereich{will-change:transform}"; document.head.append(s); });`);
    await page.goto(basis + pfad);
    return s;
  }

  abbruch(text) { return new Error(`Szene ${this.szene}: ${text}${this.fehler.length ? ` (Fehler der Seite: ${this.fehler[0]})` : ""}`); }

  // Laden braucht echte Zeit (fetch); die Filmzeit steht dabei
  async geladen(bedingung, was) {
    for (let i = 0; i < 400; i++) {
      if (await this.page.evaluate(bedingung)) { await this.page.evaluate(async () => { await document.fonts.ready; }); return; }
      await warteEcht(25);
    }
    throw this.abbruch(`die Seite wird nicht fertig: ${was}`);
  }

  // n Bilder weiter
  async schritt(n = 1) { await this.page.evaluate(async ([anzahl, ms]) => { for (let i = 0; i < anzahl; i++) await __film.weiter(ms); }, [n, 1000 / this.fps]); }
  async laufen(sek) { await this.schritt(Math.round(sek * this.fps)); }
  // in größeren Schritten weiter: für Wege, die nicht im Film sind (die Aufnahme wertet am Ende alles)
  async weiter(ms) { await this.page.evaluate((x) => __film.weiter(x), ms); }
  // weiter, bis die Ton-Uhr der Seite bei `tau` Sekunden steht
  async bisZeit(tau) {
    const ms = (tau - (await this.zeit())) * 1000, bild = 1000 / this.fps;
    if (ms < -5) throw this.abbruch(`die Seite ist schon ${(-ms / 1000).toFixed(2)} s weiter, als sie sein soll`);
    const ganze = Math.floor(Math.max(0, ms) / bild);
    await this.schritt(ganze);
    if (ms - ganze * bild > 0.5) await this.weiter(ms - ganze * bild);
  }
  speicher() { return this.page.evaluate(() => Object.fromEntries(Object.entries(localStorage))); }

  // weiter, bis `bedingung` (in der Seite) gilt; höchstens `maxSek` Filmsekunden
  async bis(bedingung, was, maxSek = 20) {
    for (let i = 0; i < maxSek * this.fps; i++) {
      if (await this.page.evaluate(bedingung)) return;
      await this.schritt(1);
    }
    throw this.abbruch(`nach ${maxSek} s nicht erreicht: ${was}`);
  }

  // Mitte des Elements in CSS-Pixeln; bricht ab, wenn es fehlt, unsichtbar oder verdeckt ist
  async finde(selektor, name) {
    const r = await this.page.evaluate((sel) => {
      const el = typeof sel === "string" ? document.querySelector(sel) : null;
      if (!el) return { grund: "nicht gefunden" };
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return { grund: "unsichtbar" };
      const x = b.left + b.width / 2, y = b.top + b.height / 2;
      const oben = document.elementFromPoint(x, y);
      if (!oben || !(el === oben || el.contains(oben))) return { grund: "verdeckt oder außerhalb des Bilds" };
      return { x, y, aus: el.disabled };
    }, selektor);
    if (r.grund) throw this.abbruch(`Element „${name || selektor}“ (${selektor}) ${r.grund}`);
    if (r.aus) throw this.abbruch(`Element „${name || selektor}“ (${selektor}) ist gesperrt`);
    return { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10 };
  }

  async tippe(selektor, name) {
    const p = await this.finde(selektor, name);
    await this.page.touchscreen.tap(p.x, p.y);
    await this.page.evaluate(() => __film.atmen());
    return p;
  }

  zeit() { return this.page.evaluate(() => __film.tonZeit); }
  hoere(ab, x) { return this.page.evaluate(([t, b]) => __film.hoere(t, b), [ab, f32B64(x)]); }
  // Das Foto in Gerätepixeln (CDP ohne Umweg gäbe es nur in CSS-Pixeln, also 390 breit)
  bild(guete = 92) { return this.page.screenshot({ type: "jpeg", quality: guete, scale: "device", caret: "hide" }); }
  zu() { return this.ctx.close(); }
}
