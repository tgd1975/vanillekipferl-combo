// Probedaten für die Bühne, solange film/build/ fehlt: die echte Übungsseite in Handygröße, ein künstliches Mikrofon
// singt Teil 1 (ein Ton einen Ganzton zu tief), alle paar Zehntel ein Bild und die Orte. Ergebnis in probe/daten/:
// film.json und seite/<szene>/<bild>.jpg in der Form, die auch das Werkzeug liefert.
//   node film/buehne/probe/aufnehmen.mjs
import { mkdir, writeFile, copyFile, rm, link } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { server, WURZEL } from "../server.mjs";
import { starte } from "../playwright.mjs";

const ZIEL = fileURLToPath(new URL("daten/", import.meta.url));
const FPS = 30, DAUER = 31, TIPP_FERTIG = 2.85, TEMPO = 35;
const s = await server(0, WURZEL);
const br = await starte(["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", "--mute-audio"]);
const c = await br.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2.77, hasTouch: true, isMobile: true, colorScheme: "light", permissions: ["microphone"] });
await c.addInitScript(() => {
  // künstliches Mikrofon: ein leises Rauschen, auf Zuruf der Gesang
  let ctx, ziel;
  const bau = () => {
    if (ctx) return;
    ctx = new AudioContext(); ziel = ctx.createMediaStreamDestination();
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
    let z = 7; for (let i = 0; i < d.length; i++) { z = (z * 1664525 + 1013904223) >>> 0; d[i] = (z / 4294967296 - 0.5) * 0.002; }
    const q = ctx.createBufferSource(); q.buffer = b; q.loop = true; q.connect(ziel); q.start();
  };
  navigator.mediaDevices.getUserMedia = async () => { bau(); await ctx.resume(); return ziel.stream.clone(); };
  window.__singe = (ab, noten) => {
    bau();
    const t0 = ctx.currentTime + ab;
    for (const [t, d, m] of noten) {
      const g = ctx.createGain(); g.connect(ziel);
      g.gain.setValueAtTime(0, t0 + t); g.gain.linearRampToValueAtTime(0.25, t0 + t + 0.05);
      g.gain.setValueAtTime(0.25, t0 + t + d - 0.06); g.gain.linearRampToValueAtTime(0, t0 + t + d - 0.01);
      const o = ctx.createOscillator();
      o.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(5), new Float32Array([0, 1, 0.35, 0.2, 0.08])));
      o.frequency.value = 440 * 2 ** ((m - 69) / 12);
      const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 5.5; vg.gain.value = o.frequency.value * 0.004; v.connect(vg); vg.connect(o.frequency); v.start(t0 + t); v.stop(t0 + t + d);
      o.connect(g); o.start(t0 + t); o.stop(t0 + t + d);
    }
  };
});
const p = await c.newPage();
p.setDefaultTimeout(8000);
await p.goto(s.url + "docs/#stille-nacht");
await p.locator("#stille-nacht a.tile", { hasText: "Sopran" }).click();
await p.waitForSelector("#pages svg");
await p.locator("#weiterBtn").click();
await p.click("#recBtn");
await p.click("[data-a=ein]");
await p.waitForSelector("[data-a=weiter]:not([disabled])", { timeout: 15000 });
await p.click("[data-a=weiter]");
await p.click("[data-a=skip]");
await p.waitForSelector("[data-a=kh]");
await p.click("[data-a=kh]");
await p.click("[data-a=skip]");
await p.waitForSelector("[data-a=ok]");
await p.waitForTimeout(400);

const orte = () => p.evaluate(() => {
  const kasten = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); if (!r.width || !r.height || el.closest("[hidden]")) return null; return { x: r.x, y: r.y, w: r.width, h: r.height }; };
  const o = { einzaehlen: null };
  o.fertig = kasten(document.querySelector("[data-a=ok]"));
  const ez = document.getElementById("einzaehlen");
  if (ez && !ez.hidden && ez.textContent) { const rg = document.createRange(); rg.selectNodeContents(ez); const r = rg.getBoundingClientRect(); o.einzaehlen = { x: r.x, y: r.y, w: r.width, h: r.height }; }
  const st = document.querySelector("canvas.streifen");
  // wie das Werkzeug: die gezeichnete Fläche ohne das Polster zum Antippen
  if (st) { const k = kasten(st); if (k) { const cs = getComputedStyle(st), oben = parseFloat(cs.paddingTop); o.streifen = { x: k.x, y: k.y + oben, w: k.w, h: k.h - oben - parseFloat(cs.paddingBottom) }; } }
  if (st) {
    const g = st.getContext("2d"), { width: W, height: H } = st, d = g.getImageData(0, 0, W, H).data;
    const rot = getComputedStyle(document.documentElement).getPropertyValue("--st-bad").trim();
    const [rr, gg, bb] = [1, 3, 5].map((i) => parseInt(rot.slice(i, i + 2), 16));
    let x0 = W, x1 = -1, y0 = H, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (d[i + 3] > 200 && Math.abs(d[i] - rr) < 12 && Math.abs(d[i + 1] - gg) < 12 && Math.abs(d[i + 2] - bb) < 12) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    const r = st.getBoundingClientRect(), cs = getComputedStyle(st), pt = parseFloat(cs.paddingTop), ch = st.clientHeight - pt - parseFloat(cs.paddingBottom);
    if (x1 - x0 > 8) o.rotesFeld = { x: r.x + (x0 / W) * r.width, y: r.y + pt + (y0 / H) * ch, w: ((x1 - x0) / W) * r.width, h: ((y1 - y0) / H) * ch };
  }
  o.sprechblase = kasten([...document.querySelectorAll(".blase")].find((b) => !b.hidden));
  o.sterne = kasten(document.querySelector("#zusammenfassung .sterne"));
  o.zusammenfassung = kasten(document.getElementById("zusammenfassung"));
  o.weiter = kasten(document.getElementById("weiterBtn"));
  o.nochmal = kasten(document.getElementById("nochmalBtn"));
  o.strich = kasten(document.querySelector(".strich, .cursor, #strich"));
  return o;
});

await rm(ZIEL, { recursive: true, force: true });
await mkdir(ZIEL + "roh", { recursive: true });
const bilder = [];   // {t, datei, orte}
const nimm = async (t) => {
  const datei = ZIEL + "roh/" + String(bilder.length).padStart(4, "0") + ".jpg";
  const o = await orte();
  await p.screenshot({ path: datei, type: "jpeg", quality: 88 });
  bilder.push({ t, datei, orte: o });
};
await nimm(0);

const lied = await (await fetch(s.url + "docs/songs/stille-nacht.json")).json();
const sopran = lied.parts.find((x) => x.id === "sopran");
const spw = 60 / TEMPO / lied.beatLength;
const teil = sopran.notes.filter((n) => n.t < 2.25 - 1e-6);
const falsch = teil.findIndex((n) => n.syl === "hei-");
const noten = teil.map((n, i) => [n.t * spw, n.d * spw, i === falsch ? n.m - 2 : n.m]);
const vorSingen = 0.15 + 1.8 + 0.75 * spw;   // Anfangston, Pause, ein Takt Einzählen
const start = performance.now();
await p.click("[data-a=ok]");
await p.evaluate(([ab, n]) => window.__singe(ab, n), [vorSingen + 0.08, noten]);
const jetzt = () => TIPP_FERTIG + (performance.now() - start) / 1000;
while (jetzt() < TIPP_FERTIG + vorSingen + 2.25 * spw + 1.6) { await nimm(jetzt()); await p.waitForTimeout(40); }
await p.waitForTimeout(800);
await nimm(jetzt());
// wie ein Wisch mit dem Finger: die Seite zurück, damit die Sprechblase ganz zu sehen ist
await p.evaluate(() => document.querySelectorAll("*").forEach((e) => { if (e.scrollLeft > 0) e.scrollTo({ left: 0, behavior: "instant" }); }));
await p.waitForTimeout(400);
for (let i = bilder.length - 1; i >= 0; i--) if (bilder[i].t >= 19.3) bilder.splice(i, 1);
await nimm(19.3);
await br.close(); s.zu();

// ---------------------------------------------------------------- film.json und Bildfolgen
const T1 = TIPP_FERTIG + 0.15 + 1.8 + 0.75 * spw, takt = 0.75 * spw;
const silbenZeile = (von, bis) => {
  const n = teil.filter((x) => x.t >= von - 1e-6 && x.t < bis - 1e-6);
  const silben = [];
  for (const x of n) { if (x.syl) silben.push({ t: T1 + x.t * spw, dauer: x.d * spw, text: x.syl }); else silben.at(-1).dauer += x.d * spw; }
  const text = silben.map((q) => q.text.endsWith("-") ? q.text : q.text + " ").join("").trim();
  return { t: silben[0].t, dauer: silben.at(-1).t + silben.at(-1).dauer - silben[0].t, wer: "silben", text, silben };
};
const zeile = (t, dauer, wer, text) => ({ t, dauer, wer, text });
const szenen = [
  { nr: 5, name: "Singen", start: 0, ende: 20, zeilen: [
      zeile(0.25, 3.7, "K", "Danach geht es gleich los: Du hörst deinen ersten Ton, …"),
      zeile(4.35, 2.7, "K", "… die Seite zählt ein, und du singst."),
      silbenZeile(0, 0.75), silbenZeile(0.75, 1.5), silbenZeile(1.5, 2.25),
    ], tipps: [{ t: TIPP_FERTIG, ziel: "fertig" }] },
  { nr: 6, name: "Der rote Fleck", start: 20, ende: 31, zeilen: [
      zeile(20.45, 1.0, "KE", "Oje. Rot!"),
      zeile(22.2, 2.2, "K", "Rot ist keine Note im Zeugnis."),
      zeile(25.0, 2.8, "K", "Rot heißt nur: Da schauen wir noch einmal hin."),
      zeile(28.4, 1.8, "K", "Zwei Sterne reichen schon."),
    ], tipps: [] },
];
const bei = (t) => { let b = bilder[0]; for (const x of bilder) { if (x.t <= t + 1e-6) b = x; else break; } return t < TIPP_FERTIG + 0.05 ? bilder[0] : b; };
for (const sz of szenen) {
  const dir = ZIEL + "seite/" + String(sz.nr).padStart(2, "0") + "/";
  await mkdir(dir, { recursive: true });
  sz.bilder = Math.round((sz.ende - sz.start) * FPS);
  sz.stellen = {};
  let davor = {};
  for (let i = 0; i < sz.bilder; i++) {
    const t = sz.start + i / FPS, b = bei(t);
    await link(b.datei, dir + String(i).padStart(5, "0") + ".jpg");
    for (const [name, r] of Object.entries(b.orte)) {
      const neu = r ? JSON.stringify(r) : "";
      if (neu === (davor[name] ?? "")) continue;
      davor[name] = neu;
      (sz.stellen[name] ??= []).push(r ? { ab: t, ...r } : { ab: t, x: 0, y: 0, w: 0, h: 0 });
    }
  }
  for (const tp of sz.tipps) { const r = bilder[0].orte[tp.ziel]; tp.x = r.x + r.w / 2; tp.y = r.y + r.h / 2; }
}

// Münder: Sprechen als feste Silbenfolge, Gesang aus den Noten
const n = DAUER * FPS;
const mund = { K: Array(n).fill(0), KE: Array(n).fill(0), gesang: Array(n).fill(0) };
let z = 3;
const zufall = () => (z = (z * 1664525 + 1013904223) >>> 0) / 4294967296;
for (const sz of szenen) for (const q of sz.zeilen) if (q.wer !== "silben") {
  let t = q.t;
  while (t < q.t + q.dauer - 0.1) {
    const d = 0.11 + zufall() * 0.12, auf = 0.45 + zufall() * 0.55;
    for (let i = Math.round(t * FPS); i < Math.round((t + d) * FPS) && i < n; i++) mund[q.wer][i] = +(auf * Math.sin(Math.PI * (i / FPS - t + 0.015) / (d + 0.03))).toFixed(3);
    t += d + (zufall() < 0.15 ? 0.18 : 0.02);
  }
}
for (const x of teil) { const a = T1 + x.t * spw, d = x.d * spw;
  for (let i = Math.round(a * FPS); i < Math.round((a + d) * FPS); i++) { const u = i / FPS - a; mund.gesang[i] = +Math.max(0, Math.min(1, u / 0.08, (d - u) / 0.1) * 0.85).toFixed(3); } }

await writeFile(ZIEL + "film.json", JSON.stringify({ fps: FPS, dauer: DAUER, szenen, mund }));
console.log(`${bilder.length} Aufnahmen, Gesang ab ${T1.toFixed(2)} s, Takt ${takt.toFixed(2)} s`);
console.log(JSON.stringify(szenen.map((s) => ({ nr: s.nr, stellen: Object.fromEntries(Object.entries(s.stellen).map(([k, v]) => [k, [v.length, v.at(-1)]])) }))));
