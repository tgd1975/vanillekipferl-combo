#!/usr/bin/env node
/* Rauchtest für das Mikrofon im Dauerbetrieb (docs/js/mikro.js, docs/js/wach.js) im echten Browser mit gefälschtem Mikrofon.
 *
 * Auf dem Gesangstrainer und der Übungsseite: Mikrofon einschalten, den Track mit stop() beenden („ended“, wie wenn das
 * System das Mikrofon wegnimmt) und prüfen, dass `Mikro` dasselbe Gerät von selbst neu öffnet und wieder Blöcke kommen;
 * dazu ein künstliches „mute“ (länger als eine Sekunde), die Aufnahme, die dabei wie „Stopp“ endet, und der Wake Lock.
 * Kein Teil von `node --test`: das Projekt hat kein package.json, der Browser-Treiber kommt von außerhalb.
 *
 * Chrome (Playwright):
 *   NODE_PATH=<Ordner mit playwright-core> node tools/mikro-pruefen.cjs [--browser chrome]
 *   Chromium: Umgebungsvariable CHROME (Pfad), sonst /usr/bin/google-chrome. Fälschung per
 *   --use-fake-device-for-media-stream --use-fake-ui-for-media-stream.
 * Firefox (puppeteer-core über WebDriver BiDi, kein gepatchtes Firefox nötig):
 *   NODE_PATH=<Ordner mit puppeteer-core> node tools/mikro-pruefen.cjs --browser firefox
 *   Firefox: Umgebungsvariable FIREFOX (Pfad), sonst /snap/bin/firefox; Fälschung per Einstellungen
 *   media.navigator.streams.fake und media.navigator.permission.disabled.
 * Rückgabewert 1, wenn eine Prüfung fehlschlägt.
 */
const http = require("http"), fs = require("fs"), path = require("path");
const WURZEL = path.resolve(__dirname, "..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".pdf": "application/pdf", ".wav": "audio/wav" };
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const BROWSER = arg("--browser", "chrome");
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

function server() {
  return new Promise((ok) => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      const f = path.join(WURZEL, p);
      if (!f.startsWith(WURZEL) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
    }).listen(0, "127.0.0.1", () => ok(s));
  });
}

// Läuft vor der Seite: merkt jeden getUserMedia-Aufruf und seinen Strom, zählt Blöcke des Worklets und Wake-Lock-Anfragen
function vorSeite() {
  window.__vk = { gum: [], streams: [], blocks: 0, wake: 0, wakeFrei: 0 };
  const md = navigator.mediaDevices, orig = md.getUserMedia.bind(md);
  md.getUserMedia = async (c) => {
    window.__vk.gum.push(c && c.audio && c.audio.deviceId ? JSON.stringify(c.audio.deviceId) : "std");
    const s = await orig(c); window.__vk.streams.push(s); return s;
  };
  // Firefox liefert künstlich ausgelöste Ereignisse nicht an Track-Hörer: die Hörer merken und von Hand aufrufen
  const addL = MediaStreamTrack.prototype.addEventListener;
  MediaStreamTrack.prototype.addEventListener = function (t, f, o) { (this.__hoerer = this.__hoerer || []).push([t, f]); return addL.call(this, t, f, o); };
  window.__vk.feuer = (t, art) => { for (const [a, f] of t.__hoerer || []) if (a === art) f.call(t, new Event(art)); };
  const AWN = window.AudioWorkletNode;
  if (AWN) window.AudioWorkletNode = class extends AWN {
    constructor(...a) { super(...a); this.port.addEventListener("message", () => { window.__vk.blocks++; }); this.port.start(); }
  };
  if (navigator.wakeLock) {
    const wl = navigator.wakeLock, o = wl.request.bind(wl);
    wl.request = async (t) => { window.__vk.wake++; const l = await o(t); l.addEventListener("release", () => window.__vk.wakeFrei++); return l; };
  }
}

async function start() {
  if (BROWSER === "firefox") {
    const puppeteer = require("puppeteer-core");
    const b = await puppeteer.launch({ browser: "firefox", executablePath: process.env.FIREFOX || "/snap/bin/firefox", headless: true,
      protocol: "webDriverBiDi", userDataDir: process.env.FIREFOX_PROFIL || undefined, extraPrefsFirefox: { "media.navigator.streams.fake": true, "media.navigator.permission.disabled": true } });
    return { b, neueSeite: async () => { const p = await b.newPage(); await p.evaluateOnNewDocument(vorSeite); return p; } };
  }
  const { chromium } = require("playwright-core");
  const exe = process.env.CHROME || "/usr/bin/google-chrome";
  const b = await chromium.launch({ executablePath: exe, headless: true,
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
  return { b, neueSeite: async () => { const c = await b.newContext({ permissions: ["microphone"] }); const p = await c.newPage(); await p.addInitScript(vorSeite); return p; } };
}

const ergebnisse = [];
function pruefe(name, ok, was = "") { ergebnisse.push({ name, ok }); console.log(`${ok ? "ok    " : "FEHLER"} ${name}${ok ? "" : was ? ` – ${was}` : ""}`); }
async function bis(p, fn, arg0, ms = 10000) {
  const ende = Date.now() + ms;
  while (Date.now() < ende) { if (await p.evaluate(fn, arg0)) return true; await warte(150); }
  return false;
}
const vk = (p, ausdruck) => p.evaluate(`(${ausdruck})(window.__vk)`);
const track0 = () => { const t = window.__vk.streams.at(-1).getAudioTracks()[0]; return t; };

async function seite(b, url, vorbereiten) {
  const p = await b.neueSeite();
  await p.goto(url, { waitUntil: "load" });
  await p.evaluate(() => localStorage.setItem("vk.mikro", JSON.stringify({ geprueft: "2026-01-01", latency: 0.05, headphones: true, noise: 0.002 })));
  await p.reload({ waitUntil: "load" });
  if (vorbereiten) await vorbereiten(p);
  return p;
}

async function gemeinsam(name, p, ampelSel) {
  const blocks = () => p.evaluate(() => window.__vk.blocks);
  pruefe(`${name}: Mikrofon geöffnet, Blöcke kommen`, await bis(p, () => window.__vk.gum.length === 1 && window.__vk.blocks > 20), `gum=${await vk(p, "(v)=>v.gum.length")} blocks=${await blocks()}`);
  const hatWake = await p.evaluate(() => !!navigator.wakeLock);
  if (hatWake) pruefe(`${name}: Bildschirm wird wachgehalten (Wake Lock angefordert)`, await bis(p, () => window.__vk.wake >= 1, null, 3000));
  else console.log(`hinweis ${name}: dieser Browser hat keinen Wake Lock – nicht geprüft`);
  // 1) Track endet (das System nimmt das Mikrofon weg)
  let vor = await blocks();
  await p.evaluate(() => { const t = window.__vk.streams.at(-1).getAudioTracks()[0]; t.stop(); window.__vk.feuer(t, "ended"); });
  const neu = await bis(p, () => window.__vk.gum.length >= 2, null, 8000);
  pruefe(`${name}: nach „ended“ von selbst neu geöffnet, ohne Nachfrage`, neu);
  pruefe(`${name}: nach dem Wiederöffnen kommen wieder Blöcke`, await bis(p, (v) => window.__vk.blocks > v + 20, vor, 6000), `blocks=${await blocks()} vor=${vor}`);
  pruefe(`${name}: Ampel nicht rot/aus`, await p.evaluate((s) => !/\b(rot|aus)\b/.test(document.querySelector(s).className), ampelSel));
  // 2) nur stumm (Firefox im Hintergrund): künstliches „mute“, das länger als eine Sekunde dauert
  const n2 = await vk(p, "(v)=>v.gum.length");
  vor = await blocks();
  await p.evaluate(() => { const t = window.__vk.streams.at(-1).getAudioTracks()[0]; window.__vk.feuer(t, "mute"); });
  pruefe(`${name}: nach „mute“ über einer Sekunde neu geöffnet`, await bis(p, (n) => window.__vk.gum.length > n, n2, 6000));
  pruefe(`${name}: danach wieder Blöcke`, await bis(p, (v) => window.__vk.blocks > v + 20, vor, 6000));
  // 3) Stummsein unter einer Sekunde löst nichts aus
  const n3 = await vk(p, "(v)=>v.gum.length");
  await p.evaluate(() => { const t = window.__vk.streams.at(-1).getAudioTracks()[0]; window.__vk.feuer(t, "mute"); setTimeout(() => window.__vk.feuer(t, "unmute"), 300); });
  await warte(2000);
  pruefe(`${name}: kurzes „mute“ (300 ms) lässt das Mikrofon in Ruhe`, (await vk(p, "(v)=>v.gum.length")) === n3);
}

(async () => {
  const srv = await server(), port = srv.address().port, B = await start();
  const basis = `http://127.0.0.1:${port}/docs`;
  try {
    // Gesangstrainer
    let p = await seite(B, `${basis}/gesang/`);
    await p.click("#startBtn");
    await gemeinsam("Gesangstrainer", p, "#mikBtn");
    await p.close();
    // Übungsseite: Aufnahme läuft, das Mikrofon fällt weg -> Aufnahme endet wie bei Stopp, Mikrofon verbindet sich neu
    p = await seite(B, `${basis}/viewer/?song=stille-nacht&part=sopran`);
    await p.waitForSelector("#pages svg");
    await p.click("#recBtn");
    pruefe("Übung: Aufnahme läuft", await bis(p, () => document.querySelector("#recBtn").classList.contains("an"), null, 6000));
    await bis(p, () => window.__vk.gum.length === 1 && window.__vk.blocks > 20);
    const gum = await vk(p, "(v)=>v.gum.length");
    await p.evaluate(() => { const t = window.__vk.streams.at(-1).getAudioTracks()[0]; t.stop(); window.__vk.feuer(t, "ended"); });
    pruefe("Übung: Wegfall des Mikrofons beendet die Aufnahme (wie „Stopp“)", await bis(p, () => !document.querySelector("#recBtn").classList.contains("an"), null, 6000));
    pruefe("Übung: Meldung zum Ausfall steht da", await p.evaluate(() => /ausgefallen/.test(document.querySelector("#zusammenfassung").textContent)));
    pruefe("Übung: Mikrofon wieder da", await bis(p, (n) => window.__vk.gum.length > n, gum, 8000));
    await p.close();
    await gemeinsamNachUebung(B, basis);
  } finally { await B.b.close(); srv.close(); }
  const schlecht = ergebnisse.filter((e) => !e.ok);
  console.log(schlecht.length ? `${schlecht.length} von ${ergebnisse.length} Prüfungen fehlgeschlagen` : `alle ${ergebnisse.length} Prüfungen ok`);
  process.exit(schlecht.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

// Übungsseite ohne Aufnahme: nur Mikrofon offen -> Bildschirm wach (Abspielen allein hielt ihn schon vorher wach)
async function gemeinsamNachUebung(B, basis) {
  const p = await seite(B, `${basis}/viewer/?song=stille-nacht&part=sopran`);
  await p.waitForSelector("#pages svg");
  await p.click("#recBtn");
  await bis(p, () => window.__vk.gum.length === 1 && window.__vk.blocks > 20);
  await p.click("#recBtn");   // Stopp: das Mikrofon bleibt offen
  await warte(500);
  pruefe("Übung: nach „Stopp“ bleibt der Bildschirm wach, solange das Mikrofon offen ist", await p.evaluate(() => !navigator.wakeLock || window.__vk.wake > window.__vk.wakeFrei));
  await p.close();
}
