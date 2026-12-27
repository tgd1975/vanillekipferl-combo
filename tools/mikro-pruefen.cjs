#!/usr/bin/env node
/* Rauchtest für das Mikrofon im Dauerbetrieb (docs/js/mikro.js, docs/js/wach.js) im echten Browser mit gefälschtem Mikrofon.
 *
 * Auf dem Gesangstrainer und der Übungsseite: Mikrofon einschalten, den Track mit stop() beenden („ended“, wie wenn das
 * System das Mikrofon wegnimmt) und prüfen, dass `Mikro` dasselbe Gerät von selbst neu öffnet und wieder Blöcke kommen;
 * dazu ein künstliches „mute“ (länger als eine Sekunde), die Aufnahme, die dabei wie „Stopp“ endet, und der Wake Lock.
 * Kein Teil von `node --test`: das Projekt hat kein package.json, der Browser-Treiber kommt von außerhalb (tools/browser.cjs
 * sucht ihn: NODE_PATH, sonst der Zwischenspeicher von npx).
 *
 * Chrome (Playwright):
 *   node tools/mikro-pruefen.cjs [--browser chrome]
 *   Chromium: Umgebungsvariable CHROME (Pfad; dann nur dieses), sonst Playwrights eigenes, sonst /usr/bin/google-chrome,
 *   /usr/bin/chromium.
 *   Fälschung per --use-fake-device-for-media-stream --use-fake-ui-for-media-stream.
 * Firefox (puppeteer-core über WebDriver BiDi, kein gepatchtes Firefox nötig):
 *   node tools/mikro-pruefen.cjs --browser firefox
 *   Firefox: Umgebungsvariable FIREFOX (Pfad), sonst /snap/bin/firefox; Fälschung per Einstellungen
 *   media.navigator.streams.fake und media.navigator.permission.disabled. Dort gibt es nur ein Fälschgerät: die Teile, die
 *   zwischen zwei Geräten wechseln (Wechsel aus der Liste, Tipp und Verlassen während des Öffnens), sind Chrome vorbehalten.
 * Einstellungsseite und Stimmgerät: ein gemerktes Gerät, das fehlt („„X“ ist nicht da – es läuft „Y““), Wechsel aus der Liste,
 * Mikro-Check von der Einstellungsseite (dreimal ein Geräusch) und die Werte danach. Auf beiden Seiten außerdem, mit angehaltenem
 * getUserMedia: Tipp während des Wechsels, Doppeltipp und Verlassen während des Öffnens; dann ein anderswo geänderter Kammerton
 * beim Zurückkommen.
 * Gemerktes Mikrofon (Einstellungsseite, Stimmgerät, Übungsseite, Gesangstrainer): fehlt es, bleibt `vk.mikro` auch nach dem
 * Neuladen und dem zweiten Einschalten; gleicher Name unter neuer Kennung läuft und merkt die Kennung – auch in Firefox, das
 * die Namen erst mit offenem Mikrofon nennt. Chrome: gemerkter Standard („default“) folgt dem System, ohne Hinweis.
 * Einstellungsseite: Mikro-Check vorzeitig geschlossen ändert nichts, bis zum Ende gemacht merkt er das laufende Gerät; der
 * Einstieg nur bei Schritt 4 (Verzögerung) ändert die Wahl nicht, außer man geht von dort bis zu Schritt 2 zurück.
 * Eine Wahl aus der Liste ist gemerkt, noch während das Gerät öffnet (Einstellungsseite, Stimmgerät, Mikro-Check).
 * Rückgabewert 1, wenn eine Prüfung fehlschlägt. `--nur-stille` führt nur die Prüfung „Stiller Eingang“ aus (rund 15 s).
 *
 * Das Protokoll (docs/js/protokoll.js): nach erzwungenem „ended“ und „mute“ müssen die passenden Zeilen samt Grund drinstehen.
 *   --protokoll <Datei>   schreibt das Protokoll der Übungsseite (Firefox/Chrome des Laufs) dorthin
 * Stiller Eingang (Schritt „Leise Töne“): während einer laufenden Aufnahme auf der Übungsseite 6 s lang track.enabled = false (der
 * Browser liefert Stille; Firefox gibt dem Worklet dann keine Eingangskanäle). Der Worklet reicht Stille weiter: die Blöcke kommen
 * weiter, die Wache sagt nicht „verloren“, das Mikrofon wird nicht neu geöffnet, die Aufnahme läuft weiter.
 * Treiber liegen außerhalb des Repos; mehrere Ordner in NODE_PATH werden durch „:“ getrennt.
 */
const fs = require("fs"), path = require("path");
const { server, lade, starteChrome, Fehlt } = require("./browser.cjs");
const WURZEL = path.resolve(__dirname, "..");
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const BROWSER = arg("--browser", "chrome");
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

// Läuft vor der Seite: merkt jeden getUserMedia-Aufruf und seinen Strom, zählt Blöcke des Worklets und Wake-Lock-Anfragen
function vorSeite() {
  window.__vk = { gum: [], streams: [], blocks: 0, leerSumme: 0, letzterBlock: 0, gumZeiten: [], wake: 0, wakeFrei: 0 };
  const md = navigator.mediaDevices, orig = md.getUserMedia.bind(md);
  md.getUserMedia = async (c) => {
    window.__vk.gumZeiten.push(performance.now());
    window.__vk.gum.push(c && c.audio && c.audio.deviceId ? JSON.stringify(c.audio.deviceId) : "std");
    if (window.__vk.bremse) await window.__vk.bremse;   // Öffnen anhalten: so lange ist „Mikrofon“ weder aus noch offen
    const s = await orig(c); window.__vk.streams.push(s); return s;
  };
  // Firefox liefert künstlich ausgelöste Ereignisse nicht an Track-Hörer: die Hörer merken und von Hand aufrufen
  const addL = MediaStreamTrack.prototype.addEventListener;
  MediaStreamTrack.prototype.addEventListener = function (t, f, o) { (this.__hoerer = this.__hoerer || []).push([t, f]); return addL.call(this, t, f, o); };
  window.__vk.feuer = (t, art) => { for (const [a, f] of t.__hoerer || []) if (a === art) f.call(t, new Event(art)); };
  const AWN = window.AudioWorkletNode;
  if (AWN) window.AudioWorkletNode = class extends AWN {
    constructor(...a) { super(...a); this.port.addEventListener("message", (ev) => {
      const m = ev.data;   // Blöcke tragen Abtastwerte (data) und zählen Schritte ohne Eingangskanäle (leer), die als Stille kamen
      if (m && m.data) { window.__vk.blocks++; window.__vk.letzterBlock = performance.now(); window.__vk.leerSumme += m.leer || 0; }
    }); this.port.start(); }
  };
  if (navigator.wakeLock) {
    const wl = navigator.wakeLock, o = wl.request.bind(wl);
    wl.request = async (t) => { window.__vk.wake++; const l = await o(t); l.addEventListener("release", () => window.__vk.wakeFrei++); return l; };
  }
}

async function start() {
  if (BROWSER === "firefox") {
    const puppeteer = lade("puppeteer-core");
    const b = await puppeteer.launch({ browser: "firefox", executablePath: process.env.FIREFOX || "/snap/bin/firefox", headless: true,
      protocol: "webDriverBiDi", userDataDir: process.env.FIREFOX_PROFIL || undefined, extraPrefsFirefox: { "media.navigator.streams.fake": true, "media.navigator.permission.disabled": true } });
    return { b, neueSeite: async () => { const p = await b.newPage(); await p.evaluateOnNewDocument(vorSeite); return p; } };
  }
  const b = await starteChrome(lade("playwright-core").chromium, { headless: true,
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
const protokollText = (p) => p.evaluate(() => window[Symbol.for("vk.protokoll")].text());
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
  let prot = await protokollText(p);
  pruefe(`${name}: Protokoll: „Track ended“ und „verloren: Track nicht live“ samt Zustand`, /Track ended: readyState ended/.test(prot) && /verloren: Track nicht live \(ctx running, sichtbar, Track ended, nicht muted\)/.test(prot), prot.split("\n").slice(-12).join(" | "));
  pruefe(`${name}: Protokoll: Neuöffnen mit Versuch und Ausgang, danach „wieder“`, /Neuöffnen Versuch 1 von 3/.test(prot) && /Neuöffnen Versuch 1: geglückt/.test(prot) && /wieder: Neuöffnen, Versuch 1/.test(prot));
  pruefe(`${name}: Protokoll: open ok mit Einstellungen, Kontext und Abgriff`, /Einstellungen \{/.test(prot) && /micRate (\d+|\?) Hz, Hauptkontext \d+ Hz/.test(prot) && /Abgriff (Worklet|ScriptProcessor)/.test(prot));
  // 2) nur stumm (Firefox im Hintergrund): künstliches „mute“, das länger als eine Sekunde dauert
  const n2 = await vk(p, "(v)=>v.gum.length");
  vor = await blocks();
  await p.evaluate(() => { const t = window.__vk.streams.at(-1).getAudioTracks()[0]; window.__vk.feuer(t, "mute"); });
  pruefe(`${name}: nach „mute“ über einer Sekunde neu geöffnet`, await bis(p, (n) => window.__vk.gum.length > n, n2, 6000));
  pruefe(`${name}: danach wieder Blöcke`, await bis(p, (v) => window.__vk.blocks > v + 20, vor, 6000));
  prot = await protokollText(p);
  pruefe(`${name}: Protokoll: „Track mute“ und „verloren: muted seit … ms“ samt Zustand`, /Track mute:/.test(prot) && /verloren: muted seit \d+ ms \(ctx running, sichtbar, Track live,/.test(prot), prot.split("\n").slice(-12).join(" | "));
  // 3) Stummsein unter einer Sekunde löst nichts aus
  const n3 = await vk(p, "(v)=>v.gum.length");
  await p.evaluate(() => { const t = window.__vk.streams.at(-1).getAudioTracks()[0]; window.__vk.feuer(t, "mute"); setTimeout(() => window.__vk.feuer(t, "unmute"), 300); });
  await warte(2000);
  pruefe(`${name}: kurzes „mute“ (300 ms) lässt das Mikrofon in Ruhe`, (await vk(p, "(v)=>v.gum.length")) === n3);
}

// Welches Mikrofon: das gemerkte fehlt, Wechsel aus der Liste (Einstellungsseite und Stimmgerät), Mikro-Check ohne Stimme
async function welchesMikro(B, basis) {
  const fehlt = { deviceId: "gibt-es-nicht", label: "Abgestecktes Mikro", geprueft: "2026-01-01", latency: 0.05, latencyGemessen: true, headphones: true, noise: 0.002 };
  for (const [name, pfad] of [["Einstellungen", "einstellungen/"], ["Stimmgerät", "stimmen/"]]) {
    const p = await B.neueSeite();
    const gemerkt = () => p.evaluate(() => JSON.parse(localStorage.getItem("vk.mikro")));
    const text = (id) => p.evaluate((i) => { const e = document.getElementById(i); return e.hidden ? "" : e.textContent; }, id);
    await p.goto(`${basis}/${pfad}`, { waitUntil: "load" });
    await p.evaluate((e) => localStorage.setItem("vk.mikro", JSON.stringify(e)), fehlt);
    await p.reload({ waitUntil: "load" });
    await bis(p, () => document.getElementById("mikName").textContent !== "", null, 4000);   // die Zeile steht erst nach der Geräteliste da
    pruefe(`${name}: vor dem Einschalten steht das gemerkte Gerät da, nichts geöffnet`, (await text("mikName")) === "Gemerkt: Abgestecktes Mikro" && (await vk(p, "(v)=>v.gum.length")) === 0, await text("mikName"));
    await p.click("#startBtn");
    await bis(p, () => !document.getElementById("mikHinweis").hidden && document.getElementById("geraet").options.length > 1, null, 8000);
    pruefe(`${name}: das gemerkte fehlt – Hinweis „ist nicht da – es läuft …“`, /^„Abgestecktes Mikro“ ist nicht da – es läuft „.+“$/.test(await text("mikHinweis")), await text("mikHinweis"));
    if (name === "Stimmgerät") await p.click("#mikAendern");
    // ein anderes aus der Liste: öffnet sofort, merkt es sich, der Hinweis geht weg
    const anderes = await p.evaluate(() => { const s = document.getElementById("geraet"); const o = [...s.options].filter((x) => !x.selected && !x.disabled).pop(); return o && { wert: o.value, text: o.text }; });
    const vor = await vk(p, "(v)=>({ gum: v.gum.length, blocks: v.blocks })");
    if (BROWSER === "firefox") await p.select("#geraet", anderes.wert); else await p.selectOption("#geraet", anderes.wert);
    await bis(p, (t) => document.getElementById("mikName").textContent === `Läuft: ${t}`, anderes.text, 8000);
    pruefe(`${name}: Wechsel öffnet das andere Gerät und merkt es`, (await vk(p, "(v)=>v.gum.length")) > vor.gum && (await text("mikName")) === `Läuft: ${anderes.text}` && (await gemerkt()).label === anderes.text && (await text("mikHinweis")) === "", `${await text("mikName")} / ${(await gemerkt()).label} / ${await text("mikHinweis")}`);
    pruefe(`${name}: danach kommen Blöcke`, await bis(p, (v) => window.__vk.blocks > v + 20, vor.blocks, 6000));
    pruefe(`${name}: das Format von vk.mikro bleibt`, Object.keys(await gemerkt()).sort().join() === Object.keys(fehlt).sort().join(), Object.keys(await gemerkt()).join());
    if (name === "Einstellungen") {
      await p.click("#pruefBtn");
      await bis(p, () => { const w = document.querySelector("dialog.mc [data-a=weiter]"); return w && !w.disabled; }, null, 15000);
      await p.click("dialog.mc [data-a=weiter]");
      pruefe("Einstellungen: Mikro-Check Schritt 3 „Mach dreimal ein kurzes Geräusch: …“", await p.evaluate(() => document.querySelector("dialog.mc .mc-big").textContent === "Mach dreimal ein kurzes Geräusch: Saite zupfen, Taste anschlagen oder klatschen."));
      await p.click("dialog.mc [data-a=skip]");
      await p.click("dialog.mc [data-a=skip]");
      const zeile = await p.evaluate(() => document.querySelector("dialog.mc .mc-diag").textContent);
      pruefe("Einstellungen: Diagnosezeile des Mikro-Checks", / · Gerät: .+ · Mikro \d+ Hz, Ausgabe \d+ Hz · Verzögerung \d+ ms \(geschätzt\) · Rauschen -\d+ dBFS · Kopfhörer: ja$/.test(zeile), zeile);
      await p.click("dialog.mc [data-a=ok]");
      const werte = () => p.evaluate(() => [...document.querySelectorAll("#messwerte dd:not(.erklaerung)")].map((e) => e.textContent));
      pruefe("Einstellungen: nach dem Mikro-Check stehen die neuen Werte da", await bis(p, () => /geschätzt/.test(document.getElementById("messwerte").textContent) && !/noch nicht|Jänner 2026/.test(document.getElementById("messwerte").textContent), null, 4000), (await werte()).join(" | "));
      await p.click("#startBtn");
      pruefe("Einstellungen: Mikrofon aus – Technik sagt, dass man es einschalten soll", await p.evaluate(() => !document.getElementById("technikHinweis").hidden && /^Gemerkt: /.test(document.getElementById("mikName").textContent)));
    }
    await p.close();
  }
}

// Das gewählte Mikrofon bleibt gemerkt, auch wenn es beim Einschalten fehlt (alle Seiten, die eines öffnen)
async function gemerktBleibt(B, basis) {
  const fehlt = { deviceId: "gibt-es-nicht", label: "Abgestecktes Mikro", geprueft: "2026-01-01", latency: 0.05, latencyGemessen: true, headphones: true, noise: 0.002 };
  const soll = JSON.stringify(fehlt);
  const roh = (p) => p.evaluate(() => localStorage.getItem("vk.mikro"));
  const setze = async (p, e) => { await p.evaluate((x) => localStorage.setItem("vk.mikro", JSON.stringify(x)), e); await p.reload({ waitUntil: "load" }); };
  // „Mikrofon an“ je Seite; die Übungsseite schaltet ein eingerichtetes Mikrofon beim Laden selbst ein
  const seiten = [["Einstellungen", "einstellungen/", "#startBtn"], ["Stimmgerät", "stimmen/", "#startBtn"], ["Gesangstrainer", "gesang/", "#startBtn"],
    ["Übung", "viewer/?song=stille-nacht&part=sopran", null]];
  for (const [name, pfad, knopf] of seiten) {
    const p = await B.neueSeite();
    await p.goto(`${basis}/${pfad}`, { waitUntil: "load" });
    await setze(p, fehlt);
    const einschalten = async () => {
      if (knopf) await p.click(knopf);
      return bis(p, () => window.__vk.streams.length >= 1 && window.__vk.blocks > 20, null, 8000);
    };
    for (const wann of ["beim ersten Einschalten", "nach dem Neuladen"]) {
      const laeuft = await einschalten();
      const gum = await vk(p, "(v)=>v.gum");
      pruefe(`${name}: gemerktes fehlt, ${wann} – zuerst danach gefragt, dann läuft der Standard`, laeuft && /gibt-es-nicht/.test(gum[0]) && gum[1] === "std", JSON.stringify(gum));
      await warte(300);
      pruefe(`${name}: gemerktes fehlt, ${wann} – vk.mikro bleibt unverändert`, (await roh(p)) === soll, await roh(p));
      if (name === "Einstellungen" || name === "Stimmgerät") {
        pruefe(`${name}: ${wann} steht der Hinweis „ist nicht da“ da`, await bis(p, () => /^„Abgestecktes Mikro“ ist nicht da – es läuft „.+“$/.test(document.getElementById("mikHinweis").textContent) && !document.getElementById("mikHinweis").hidden, null, 4000));
        await p.click("#startBtn"); await p.click("#startBtn");
        await bis(p, () => window.__vk.streams.length >= 2, null, 8000);
        await warte(300);
        pruefe(`${name}: ${wann}, aus und wieder ein – vk.mikro bleibt`, (await roh(p)) === soll && await p.evaluate(() => /Abgestecktes Mikro/.test(document.getElementById("mikHinweis").textContent)), await roh(p));
      }
      await p.reload({ waitUntil: "load" });
    }
    // wieder da, aber mit neuer Kennung: über den Namen gefunden, die Kennung wird gemerkt
    const echt = await p.evaluate(async () => {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      const l = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput" && d.label && d.deviceId !== "default").pop();
      s.getTracks().forEach((t) => t.stop());
      return l && { id: l.deviceId, label: l.label };
    });
    await setze(p, { ...fehlt, deviceId: "alte-kennung", label: echt.label });
    await einschalten();
    await bis(p, (id) => JSON.parse(localStorage.getItem("vk.mikro")).deviceId === id, echt.id, 4000);
    const jetzt = JSON.parse(await roh(p)), gum = await vk(p, "(v)=>v.gum");
    const laeuftMit = await p.evaluate(() => window.__vk.streams.at(-1).getAudioTracks()[0].getSettings().deviceId);
    // Chrome nennt die Namen schon vorher und fragt gleich das richtige; Firefox erst mit offenem Mikrofon
    pruefe(`${name}: neue Kennung, gleicher Name – das Gerät läuft, die Kennung wird gemerkt`,
      (BROWSER === "firefox" || gum[0].includes(echt.id)) && laeuftMit === echt.id && jetzt.deviceId === echt.id && jetzt.label === echt.label, `${JSON.stringify(gum)} ${laeuftMit} ${JSON.stringify(jetzt)}`);
    if (BROWSER !== "firefox") {
      // gemerkt ist der Standard des Systems, der inzwischen anders heißt: er läuft, der Name zieht mit
      await setze(p, { ...fehlt, deviceId: "default", label: "Default - Mikro von früher" });
      await einschalten();
      await bis(p, () => !/früher/.test(localStorage.getItem("vk.mikro")), null, 4000);
      await warte(300);
      const std = JSON.parse(await roh(p)), g = await vk(p, "(v)=>v.gum");
      const laeuft = await p.evaluate(() => window.__vk.streams.at(-1).getAudioTracks()[0].label);
      const hinweis = await p.evaluate(() => { const e = document.getElementById("mikHinweis"); return e && !e.hidden ? e.textContent : ""; });
      pruefe(`${name}: gemerkter Standard („default“) folgt dem System – läuft, Name aufgefrischt, kein Hinweis`,
        g.length === 1 && /default/.test(g[0]) && std.deviceId === "default" && std.label === laeuft && !hinweis, `${JSON.stringify(g)} ${laeuft} ${JSON.stringify(std)} ${hinweis}`);
    }
    if (name === "Einstellungen") {
      await p.reload({ waitUntil: "load" });
      await setze(p, fehlt);
      const durch = async () => {
        await p.click("#pruefBtn");
        await p.waitForSelector("dialog.mc [data-a=ein]"); await p.click("dialog.mc [data-a=ein]");
        await bis(p, () => { const w = document.querySelector("dialog.mc [data-a=weiter]"); return w && !w.disabled; }, null, 15000);
      };
      await durch();
      await p.click("dialog.mc .mc-x"); await warte(400);
      pruefe("Einstellungen: Mikro-Check vorzeitig geschlossen – die Wahl bleibt, der Hinweis steht da",
        JSON.parse(await roh(p)).deviceId === fehlt.deviceId && JSON.parse(await roh(p)).label === fehlt.label && await p.evaluate(() => /Abgestecktes Mikro/.test(document.getElementById("mikHinweis").textContent)), await roh(p));
      if (BROWSER !== "firefox") {
        await p.click("#pruefBtn");
        await p.waitForSelector("dialog.mc [data-a=dev] option", { state: "attached" });
        await warte(300);
        const wahl = await p.evaluate(() => { const s = document.querySelector("dialog.mc [data-a=dev]"); const o = [...s.options].filter((x) => !x.selected).pop(); return { wert: o.value, text: o.text }; });
        await p.evaluate(() => { window.__vk.bremse = new Promise((r) => { window.__vk.los = () => { window.__vk.bremse = null; r(); }; }); });
        await p.selectOption("dialog.mc [data-a=dev]", wahl.wert);
        await warte(200);
        const e1 = JSON.parse(await roh(p));
        pruefe("Einstellungen: Wahl im Mikro-Check ist gemerkt, noch während das Gerät öffnet", e1.deviceId === wahl.wert && e1.label === wahl.text, JSON.stringify(e1));
        await p.evaluate(() => window.__vk.los());
        await warte(800);
        await p.click("dialog.mc .mc-x"); await warte(400);
        await p.click("#startBtn");   // aus
        await setze(p, fehlt);
        await p.click("#startBtn"); await bis(p, () => window.__vk.streams.length >= 1, null, 8000); await warte(400);
      }
      await p.click("#pruefBtn");
      await bis(p, () => { const w = document.querySelector("dialog.mc [data-a=weiter]"); return w && !w.disabled; }, null, 15000);
      await p.click("dialog.mc [data-a=weiter]"); await p.click("dialog.mc [data-a=skip]"); await p.click("dialog.mc [data-a=skip]");
      await p.click("dialog.mc [data-a=ok]"); await warte(400);
      const e = JSON.parse(await roh(p));
      pruefe("Einstellungen: Mikro-Check bis zum Ende – das laufende Gerät ist gemerkt, der Hinweis ist weg",
        e.label !== fehlt.label && await p.evaluate((l) => document.getElementById("mikName").textContent === `Läuft: ${l}` && document.getElementById("mikHinweis").hidden, e.label), await roh(p));
      // Einstieg nur zur Verzögerung (Schritt 4, wie der Knopf „Mikro-Check“ unter einem Ergebnis), während das Ersatzgerät läuft
      await p.click("#startBtn");   // aus
      await setze(p, fehlt);
      const abSchritt4 = () => p.evaluate(async () => {
        const js = new URL("../js/", location.href).href;
        const [{ Mikro, gemerkteKennung }, { mikroCheck }] = await Promise.all([import(`${js}mikro.js`), import(`${js}mikrocheck.js`)]);
        SY.ensure(); await SY.ctx.resume();
        const mikro = new Mikro(SY.ctx); await mikro.open(await gemerkteKennung());
        mikroCheck({ mikro, part: { id: "einstellungen", kind: "clap" }, synth: SY, start: 4 });
        return { schritt: document.querySelector("dialog.mc small").textContent, laeuft: mikro.label };
      });
      const bisEnde = async () => { await p.click("dialog.mc [data-a=skip]"); await p.click("dialog.mc [data-a=ok]"); await warte(300); return JSON.parse(await roh(p)); };
      const vier = await abSchritt4();
      const nur4 = await bisEnde();
      pruefe("Einstellungen: nur Schritt 4 bis zum Ende, Ersatzgerät läuft – gemerkt bleibt das gewählte",
        vier.schritt === "Schritt 4 von 4" && vier.laeuft !== fehlt.label && nur4.geprueft !== fehlt.geprueft && nur4.deviceId === fehlt.deviceId && nur4.label === fehlt.label, `${JSON.stringify(vier)} ${JSON.stringify(nur4)}`);
      const zwei = await abSchritt4();
      await p.click("dialog.mc [data-a=zur]"); await p.click("dialog.mc [data-a=zur]");
      await bis(p, () => { const w = document.querySelector("dialog.mc [data-a=weiter]"); return w && !w.disabled; }, null, 15000);
      await p.click("dialog.mc [data-a=weiter]"); await p.click("dialog.mc [data-a=skip]");
      const zurueck = await bisEnde();
      pruefe("Einstellungen: von Schritt 4 zurück bis Schritt 2 und zu Ende – das laufende Gerät ist gemerkt", zurueck.label === zwei.laeuft, `${JSON.stringify(zwei)} ${JSON.stringify(zurueck)}`);
    }
    await p.close();
  }
}

// Tipp und Verlassen, während getUserMedia noch läuft (Einstellungsseite und Stimmgerät), und der Kammerton beim Zurückkommen
async function waehrendOeffnen(B, basis) {
  for (const [name, pfad] of [["Einstellungen", "einstellungen/"], ["Stimmgerät", "stimmen/"]]) {
    const p = await seite(B, `${basis}/${pfad}`);
    const knopf = () => p.evaluate(() => document.getElementById("startBtn").textContent);
    const bremsen = () => p.evaluate(() => { window.__vk.bremse = new Promise((r) => { window.__vk.los = () => { window.__vk.bremse = null; r(); }; }); });
    const los = async () => { await p.evaluate(() => window.__vk.los()); await warte(1200); };
    const allesZu = async () => (await knopf()) === "🎤 Mikrofon an" && await p.evaluate(() => window.__vk.streams.every((s) => s.getAudioTracks()[0].readyState === "ended"));
    const stille = async () => { const a = await vk(p, "(v)=>v.blocks"); await warte(600); return (await vk(p, "(v)=>v.blocks")) === a; };
    const lage = async () => `${await knopf()}, Tracks ${await p.evaluate(() => window.__vk.streams.map((s) => s.getAudioTracks()[0].readyState).join(" "))}`;

    await bremsen();
    await p.click("#startBtn"); await warte(200); await p.click("#startBtn");
    await los();
    pruefe(`${name}: Doppeltipp beim ersten Einschalten – Mikrofon bleibt aus`, await allesZu() && await stille(), await lage());

    await bremsen();
    await p.click("#startBtn"); await warte(200);
    await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
    await los();
    pruefe(`${name}: Seite verlassen während des Öffnens – Mikrofon bleibt zu`, await allesZu() && await stille(), await lage());

    await p.click("#startBtn");
    await bis(p, () => document.getElementById("geraet").options.length > 1 && window.__vk.blocks > 20, null, 8000);
    if (name === "Stimmgerät") await p.click("#mikAendern");
    const anderes = await p.evaluate(() => [...document.getElementById("geraet").options].filter((x) => !x.selected && !x.disabled).pop().value);
    await bremsen();
    if (BROWSER === "firefox") await p.select("#geraet", anderes); else await p.selectOption("#geraet", anderes);
    await warte(300);
    pruefe(`${name}: während des Wechsels bleibt der Knopf auf „Mikrofon aus“`, (await knopf()) === "■ Mikrofon aus", await knopf());
    const gewaehlt = () => p.evaluate(() => JSON.parse(localStorage.getItem("vk.mikro")).deviceId);
    pruefe(`${name}: die Wahl aus der Liste ist sofort gemerkt`, (await gewaehlt()) === anderes, await gewaehlt());
    await p.click("#startBtn");
    await los();
    pruefe(`${name}: Tipp während des Wechsels schaltet aus, der Wechsel kommt nicht nach`, await allesZu() && await stille(), await lage());
    pruefe(`${name}: die Wahl bleibt trotz Ausschalten gemerkt`, (await gewaehlt()) === anderes, await gewaehlt());
    if (name === "Stimmgerät") {   // Mikrofon aus: die Wahl aus der Liste merkt nur, sie öffnet nichts
      const andere = await p.evaluate(() => [...document.getElementById("geraet").options].filter((x) => !x.selected && !x.disabled).pop().value);
      const vorher = await vk(p, "(v)=>v.gum.length");
      await p.selectOption("#geraet", andere);
      await warte(300);
      pruefe("Stimmgerät: Wahl bei ausgeschaltetem Mikrofon ist gemerkt, nichts geht an", (await gewaehlt()) === andere && (await vk(p, "(v)=>v.gum.length")) === vorher, await gewaehlt());
    }
    if (name === "Stimmgerät") pruefe("Stimmgerät: danach steht „Mikrofon ist aus“ da", await p.evaluate(() => /^Mikrofon ist aus\./.test(document.getElementById("rat").textContent)));

    await p.evaluate(() => { localStorage.setItem("vk.kammerton", "443"); window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); });
    const kt = await p.evaluate(() => ({ knopf: document.querySelector("#kammer button.an").dataset.v, klang: SY.a4 }));
    pruefe(`${name}: anderswo auf 443 Hz gestellt – beim Zurückkommen gewählt, der Klang zieht mit`, kt.knopf === "443" && kt.klang === 443, JSON.stringify(kt));
    await p.evaluate(() => localStorage.removeItem("vk.kammerton"));
    await p.close();
  }
}

// Stiller Eingang mitten in der Aufnahme (Übungsseite): track.enabled = false für 6 s, dann wieder true
async function stilleEingang(B, basis) {
  const p = await seite(B, `${basis}/viewer/?song=stille-nacht&part=bass`);
  await p.waitForSelector("#pages svg");
  await p.click("#recBtn");
  pruefe("Stiller Eingang: Aufnahme läuft", await bis(p, () => document.querySelector("#recBtn").classList.contains("an") && window.__vk.gum.length === 1 && window.__vk.blocks > 20, null, 8000));
  await warte(1000);
  await p.evaluate(() => window[Symbol.for("vk.protokoll")].schreibe("test", "MARKE-STILLE"));   // das Protokoll liegt im localStorage und überlebt Seiten desselben Laufs
  const zahlen = () => p.evaluate(() => ({ blocks: window.__vk.blocks, leer: window.__vk.leerSumme, gum: window.__vk.gum.length, t: performance.now(), an: document.querySelector("#recBtn").classList.contains("an") }));
  const a1 = await zahlen();
  await p.evaluate(() => { window.__vk.streams.at(-1).getAudioTracks()[0].enabled = false; });
  await warte(6000);
  const a2 = await zahlen();
  const dann = await p.evaluate(() => ({ ampel: document.querySelector("#ampel").className, rec: document.querySelector("#recBtn").classList.contains("an") }));
  await p.evaluate(() => { window.__vk.streams.at(-1).getAudioTracks()[0].enabled = true; });
  await warte(2000);
  const a3 = await zahlen();
  const sek = (a2.t - a1.t) / 1000;
  const proSek = (a2.blocks - a1.blocks) / sek;
  console.log(`  (6 s enabled=false: ${a2.blocks - a1.blocks} Blöcke in ${sek.toFixed(1)} s = ${proSek.toFixed(0)} je s, leere Worklet-Schritte ${a2.leer - a1.leer}, getUserMedia-Aufrufe ${a2.gum - a1.gum})`);
  pruefe("Stiller Eingang: die Blöcke kommen weiter (mindestens 30 je Sekunde, Normalbetrieb rund 47)", proSek >= 30, `${proSek.toFixed(1)} je s`);
  pruefe("Stiller Eingang: kein neuer getUserMedia-Aufruf", a3.gum === a1.gum, `${a1.gum} → ${a3.gum}`);
  pruefe("Stiller Eingang: die Aufnahme läuft weiter, auch nach dem Wiedereinschalten", dann.rec && a3.an);
  pruefe("Stiller Eingang: nach dem Wiedereinschalten kommen weiter Blöcke", a3.blocks - a2.blocks > 60, `${a3.blocks - a2.blocks}`);
  const prot = (await protokollText(p)).split("MARKE-STILLE").pop();
  pruefe("Stiller Eingang: Protokoll ohne „verloren“ und ohne Neuöffnen", !/verloren:/.test(prot) && !/Neuöffnen/.test(prot), prot.split("\n").filter((z) => /verloren|Neuöffnen/.test(z)).join(" | "));
  if (BROWSER === "firefox") pruefe("Stiller Eingang (Firefox: Eingang ohne Kanäle): Protokoll nennt „als Stille weitergereicht“, der Worklet zählt leere Schritte", /Eingang ohne Kanäle – als Stille weitergereicht, \d+ Schritte/.test(prot) && a2.leer - a1.leer > 100, `leer ${a2.leer - a1.leer}`);
  else console.log(`  (hinweis Chrome: Eingang liefert Stille mit Kanälen; leere Worklet-Schritte ${a2.leer - a1.leer}, Zeile „Eingang ohne Kanäle“ ${/Eingang ohne Kanäle/.test(prot) ? "da" : "nicht da"})`);
  if (arg("--protokoll")) { fs.writeFileSync(arg("--protokoll"), (await protokollText(p)) + "\n"); console.log(`Protokoll geschrieben: ${arg("--protokoll")}`); }
  await p.close();
}

(async () => {
  const B = await start();
  const srv = await server(WURZEL), port = srv.address().port;
  const basis = `http://127.0.0.1:${port}/docs`;
  try {
    if (process.argv.includes("--nur-stille")) { await stilleEingang(B, basis); } else {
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
    const prot = await protokollText(p);
    pruefe("Übung: Protokoll: Start und Ende der Aufnahme (Mikrofon verloren), Hinweis, Ampel", /uebung +Start Aufnehmen: Stück stille-nacht, Stimme sopran/.test(prot) && /uebung +Ende Aufnahme: Mikrofon verloren/.test(prot) && /Hinweis \(bad\): Das Mikrofon ist ausgefallen/.test(prot) && /Ampel (gruen|gelb)/.test(prot), prot.split("\n").slice(-15).join(" | "));
    pruefe("Übung: Protokoll: Kopfzeile des Seitenstarts mit Pfad, Browser und Fenster", /seite +Seitenstart \/docs\/viewer\/\?song=stille-nacht&part=sopran · Stempel [0-9a-f]{8} · .*(Firefox|Chrome)\/\d+.* · Fenster \d+x\d+/.test(prot));
    await p.close();
    await gemeinsamNachUebung(B, basis);
    await aufnahmeUndKnoepfe(B, basis);
    await stilleEingang(B, basis);
    const zweiGeraete = BROWSER !== "firefox";
    if (zweiGeraete) await welchesMikro(B, basis);
    else console.log("übersprungen: Welches Mikrofon (Wechsel aus der Liste) – Firefox fälscht nur ein Gerät, nur in Chrome geprüft");
    await gemerktBleibt(B, basis);
    if (zweiGeraete) await waehrendOeffnen(B, basis);
    else console.log("übersprungen: Tipp und Verlassen während des Öffnens (mit Gerätewechsel) – nur in Chrome geprüft");
    }
  } finally { await B.b.close(); srv.close(); }
  const schlecht = ergebnisse.filter((e) => !e.ok);
  console.log(schlecht.length ? `${schlecht.length} von ${ergebnisse.length} Prüfungen fehlgeschlagen` : `alle ${ergebnisse.length} Prüfungen ok`);
  process.exit(schlecht.length ? 1 : 0);
})().catch((e) => { console.error(e instanceof Fehlt ? e.message : e); process.exit(e instanceof Fehlt ? 2 : 1); });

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

// Eine echte Aufnahme bis zum Stopp: Protokoll mit Nachrechnen-Zeile, Messpunkten, Urteilen, Pegel-/Tonspur; die Knöpfe
// „Protokoll kopieren“ und „Aufnahme speichern (WAV)“ im Popup „Mehr“
async function aufnahmeUndKnoepfe(B, basis) {
  const p = await seite(B, `${basis}/viewer/?song=stille-nacht&part=sopran`);
  await p.waitForSelector("#pages svg");
  await p.evaluate(() => { window.__vk.downloads = []; const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__vk.downloads.push(this.download); else c.call(this); }; });
  await p.click("#recBtn");
  await bis(p, () => window.__vk.gum.length === 1 && window.__vk.blocks > 20);
  await warte(14000);
  await p.click("#recBtn");   // Stopp
  await warte(800);
  let prot = await protokollText(p);
  pruefe("Übung: Protokoll nach der Aufnahme: Nachrechnen-Zeile mit Abtastrate, Rohblöcken, Rauschen und Schwelle", /aufn +Nachrechnen: Stück stille-nacht, Stimme sopran, from [\d.]+, to [\d.]+, spw [\d.]+, T0 [\d.]+ s, Verzögerung \d+ ms, Abtastrate \d+, erster Rohblock t=[\d.]+ s, Rohblöcke \d+, Abtastwerte \d+, Lücken zwischen Rohblöcken \d+ \(Summe \d+ ms, größte \d+ ms\), Rauschen zu Beginn .*Schwelle am Ende .*gemerktes Rauschen/.test(prot), prot.split("\n").slice(-14).join(" | "));
  pruefe("Übung: Protokoll nach der Aufnahme: Messpunkte, Urteile, Pegel-, Ton- und Sollspur", /aufn +Messpunkte \d+: mit Tonhöhe/.test(prot) && /aufn +Urteile: ok \d+, früh/.test(prot) && /spur +\[.*\] +Pegel [_a-z ]+/.test(prot) && /spur +Ton   [#+.\- ]+/.test(prot) && /spur +Soll  [|= ]+/.test(prot) && /spur +Schwellenspur \(ein Zeichen = 1 s/.test(prot) && /spur +\[0 s\] +Rauschen [_a-z]+/.test(prot));
  pruefe("Übung: Protokoll: Ende der Aufnahme mit Art (Stopp) und Ergebnis", /uebung +Ende Aufnahme: Stopp \(Knopf oder Taste\)/.test(prot) && /uebung +Ergebnis: \d+ % – \d+ von \d+ Tönen getroffen/.test(prot), prot.split("\n").slice(-20).join(" | "));
  await p.click("#mehrBtn");
  pruefe("Übung: Popup „Mehr“: „Protokoll kopieren“ und „Aufnahme speichern (WAV)“ stehen da", await p.evaluate(() => !!document.querySelector("#pop [data-a=protokoll]") && !!document.querySelector("#pop [data-a=wav]")));
  const hoehen = await p.evaluate(() => [...document.querySelectorAll("#pop [data-a=protokoll], #pop [data-a=wav]")].map((b) => Math.round(b.getBoundingClientRect().height)));
  const vorGum = await vk(p, "(v)=>v.gum.length");
  await p.click("#pop [data-a=protokoll]");
  await warte(400);
  const kop = await p.evaluate(() => ({ knopf: document.querySelector("#pop [data-a=protokoll]").textContent, feld: !!document.querySelector("#pop textarea") }));
  pruefe("Übung: „Protokoll kopieren“ sagt „kopiert ✓ (n Zeilen)“ oder zeigt das Textfeld mit „bitte markieren und kopieren“", /^kopiert ✓ \(\d+ Zeilen\)$/.test(kop.knopf) || kop.feld, JSON.stringify(kop));
  pruefe("Übung: „Protokoll kopieren“ stößt Mikrofon und Aufnahme nicht an", (await vk(p, "(v)=>v.gum.length")) === vorGum && await p.evaluate(() => !document.querySelector("#recBtn").classList.contains("an") && !document.querySelector("#dlg, dialog.mc")));
  await p.click("#pop [data-a=wav]");
  await warte(300);
  const dl = await p.evaluate(() => window.__vk.downloads);
  prot = await protokollText(p);
  pruefe("Übung: „Aufnahme speichern (WAV)“ lädt aufnahme-stille-nacht-sopran.wav herunter, Protokollzeile mit Nachrechnen-Werten", dl.length === 1 && dl[0] === "aufnahme-stille-nacht-sopran.wav" && /aufn +WAV gespeichert: aufnahme-stille-nacht-sopran\.wav, [\d.]+ s, \d+ Abtastwerte, \d+ Hz;.*Abtastrate \d+, erster Rohblock/.test(prot), JSON.stringify(dl));
  console.log(`  (Knopfhöhen im Popup am Rechner: ${hoehen.join(", ")} px)`);
  if (arg("--protokoll")) { fs.writeFileSync(arg("--protokoll"), prot + "\n"); console.log(`Protokoll geschrieben: ${arg("--protokoll")}`); }
  await p.close();
}
