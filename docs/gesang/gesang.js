// Gesangstrainer: Ton anhören, nachsingen, an der Kurve sehen, ob zu hoch oder zu tief – bis er sitzt.
// Unabhängig von einem Lied. Mikrofon, Mikro-Check und Tonhöhe wie auf der Übungsseite.
/* global SY */
import { Mikro, einstellungen, fehlerText } from "../js/mikro.js?v=c2540b3b";
import { mikroCheck } from "../js/mikrocheck.js?v=c2540b3b";
import { Analysator, midiToHz, median, kammerton, setzeKammerton } from "../js/erkennung.js?v=c2540b3b";
import { noteName } from "../js/bewertung.js?v=c2540b3b";
import { LAGEN, GENAU, naechsterTon, falte, Halten, rat, stufe } from "../js/tonziel.js?v=c2540b3b";

const $ = (id) => document.getElementById(id);
const KEY = "vk.gesang";
const FENSTER = 7;          // Sekunden Verlauf in der Kurve
const VOR = 1.2;            // Dauer des vorgespielten Tons
const NACHHALL = 0.35;      // danach kurz nicht zuhören (ohne Kopfhörer hört das Mikrofon den Ton noch)
const ZU_LANG = 12;         // nach so vielen Sekunden ohne Treffer: Tipp zum Anhören

const cfg = { lage: "alt", uebung: "treffen", sprung: "klein", genau: "normal", hilfston: false };
try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* egal */ }
if (!LAGEN[cfg.lage]) cfg.lage = "alt";
const speichern = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* egal */ } };

const G = {
  mik: null, ana: null, off: null,
  laeuft: false, phase: "aus",          // aus | hoeren | singen | getroffen | frei
  ziel: null, halten: null, singenAb: 0, weiterAb: 0, tStart: 0, anteil: 0, dauer: 0,
  letzte: [], ist: null, verlauf: [],
  hilf: null, meldung: { text: "Auf „Start“ tippen: du hörst einen Ton, dann singst du ihn nach.", art: "" },
  stat: { treffer: 0, ausgelassen: 0, zeiten: [] },
};
globalThis.VKG = G;        // zum Nachsehen in der Browser-Konsole
const tol = () => GENAU[cfg.genau] || GENAU.normal;
const zahl = (x) => x.toLocaleString("de-AT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// ------------------------------------------------------------------ Einstellungen
function knoepfeSetzen() {
  $("lage").innerHTML = Object.entries(LAGEN).map(([k, l]) => `<button data-v="${k}" title="${noteName(l.lo)} – ${noteName(l.hi)}">${l.name}</button>`).join("");
  for (const id of ["lage", "uebung", "sprung", "genau"]) {
    const seg = $(id);
    const markieren = () => seg.querySelectorAll("button").forEach((b) => b.classList.toggle("an", b.dataset.v === cfg[id]));
    markieren();
    seg.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b || cfg[id] === b.dataset.v) return;
      cfg[id] = b.dataset.v; speichern(); markieren(); geaendert(id);
      b.blur();
    });
  }
  // Kammerton: gilt für die ganze Seite (auch Übungsseite und Stimmgerät), darum eigener Speicher in erkennung.js
  const kt = $("kammer"), ktMarkieren = () => kt.querySelectorAll("button").forEach((b) => b.classList.toggle("an", +b.dataset.v === kammerton));
  ktMarkieren();
  kt.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    setzeKammerton(+b.dataset.v); ktMarkieren(); b.blur();
    if (G.mik && G.mik.offen) verbinden();
    if (G.hilf) G.hilf.o.frequency.value = SY.hz(G.ziel);
  });
  $("hilfston").checked = cfg.hilfston;
  $("hilfston").onchange = (e) => { cfg.hilfston = e.target.checked; speichern(); if (G.phase === "singen") (cfg.hilfston ? hilfAn() : hilfAus()); hilfWarn(); };
  hilfWarn();
  document.body.classList.toggle("frei", cfg.uebung === "frei");
}

function hilfWarn() {
  const w = $("hilfWarn"), ohne = einstellungen.laden().headphones === false;
  w.className = cfg.hilfston && ohne ? "warn" : "";
  w.textContent = cfg.hilfston && ohne ? "(laut Mikro-Check ohne Kopfhörer – der Hilfston bleibt aus, sonst zählt er selbst als Treffer)"
    : "(nur mit Kopfhörern – sonst hört das Mikrofon ihn mit)";
}

function geaendert(was) {
  if (was === "lage") { if (G.mik && G.mik.offen) verbinden(); G.verlauf = []; G.ziel = null; }
  if (was === "uebung") document.body.classList.toggle("frei", cfg.uebung === "frei");
  if ((was === "lage" || was === "uebung") && G.laeuft) { stoppen(); starten(); return; }
  if (was === "uebung") stoppen();   // passenden Starttext zeigen
  if (was === "genau" && G.halten) G.halten.tol = tol();
}

// ------------------------------------------------------------------ Mikrofon
function stimme() {   // für den Mikro-Check: eine „Stimme“ in der gewählten Lage
  const l = LAGEN[cfg.lage], mitte = Math.round((l.lo + l.hi) / 2);
  return { id: `gesang-${cfg.lage}`, name: `Gesangstrainer (${l.name})`, kind: "voice", notes: [{ m: mitte }, { m: l.lo }, { m: l.hi }] };
}

async function mikEin() {
  SY.ensure();
  if (SY.ctx.state === "suspended") await SY.ctx.resume();
  if (!G.mik) G.mik = new Mikro(SY.ctx);
  if (!G.mik.offen) {
    const e = einstellungen.laden();
    if (!e.geprueft) { await pruefen(); return G.mik.offen; }
    try { await G.mik.open(e.deviceId); } catch (err) {
      const f = fehlerText(err); melden(`${f.titel} ${f.text}`, "bad"); return false;
    }
  }
  verbinden();
  return true;
}

async function pruefen() {
  SY.ensure();
  if (!G.mik) G.mik = new Mikro(SY.ctx);
  const lief = G.laeuft; stoppen();
  await mikroCheck({ mikro: G.mik, part: stimme(), synth: SY, start: G.mik.offen ? 2 : 1 });
  hilfWarn();
  if (G.mik.offen) { verbinden(); if (lief) starten(); }
}

function verbinden() {
  const l = LAGEN[cfg.lage];
  // Stimmlage ±1 Oktave (Oktave tiefer/höher gesungen bleibt erkennbar)
  G.ana = new Analysator({ sr: G.mik.sr, range: { fmin: Math.max(30, midiToHz(l.lo - 14) * 0.95), fmax: midiToHz(l.hi + 14) * 1.05 } });
  const rauschen = einstellungen.laden().noise || 0.002;
  G.ana.setNoise(rauschen);
  // Ein lange gehaltener Ton ohne Pause soll nicht als „Grundrauschen“ gelten und verschwinden
  G.ana.deckel = Math.max(0.004, rauschen * 4);
  G.letzte = [];
  if (G.off) G.off();
  G.off = G.mik.onBlock((d, t) => { for (const f of G.ana.feed(d, t)) messpunkt(f); });
}

// ------------------------------------------------------------------ Ablauf
async function starten() {
  if (!(await mikEin())) return;
  G.laeuft = true;
  if (cfg.uebung === "frei") { G.phase = "frei"; G.ziel = null; }
  else neuerTon(G.ziel);
  knoepfe();
}

function stoppen() {
  G.laeuft = false; G.phase = "aus"; G.anteil = 0;
  hilfAus();
  melden(cfg.uebung === "frei" ? "Auf „Start“ tippen und einfach singen." : "Auf „Start“ tippen: du hörst einen Ton, dann singst du ihn nach.");
  knoepfe();
}

function neuerTon(m) {
  G.ziel = m != null ? m : naechsterTon(LAGEN[cfg.lage], G.ziel, cfg.sprung);
  anspielen();
}

function anspielen() {
  if (G.ziel == null) return;
  SY.ensure();
  hilfAus();
  const t = SY.ctx.currentTime + 0.05;
  SY.tone(SY.master, t, G.ziel, VOR, "voice", 0.9);
  if (!G.laeuft) return;
  G.phase = "hoeren"; G.singenAb = t + VOR + NACHHALL; G.anteil = 0;
}

function auslassen() {
  if (!G.laeuft || cfg.uebung !== "treffen") return;
  if (G.phase === "singen" || G.phase === "hoeren") G.stat.ausgelassen++;
  neuerTon();
}

function getroffen(t) {
  G.phase = "getroffen"; hilfAus();
  G.dauer = Math.max(0, t - G.tStart);
  G.stat.treffer++; G.stat.zeiten.push(G.dauer);
  G.weiterAb = SY.ctx.currentTime + 1.4;
}

// Zustandswechsel nach Uhrzeit (im Bild-Takt geprüft)
function takt(now) {
  if (G.phase === "hoeren" && now >= G.singenAb) {
    G.phase = "singen"; G.tStart = now; G.halten = new Halten({ tol: tol() });
    if (cfg.hilfston && einstellungen.laden().headphones !== false) hilfAn();
  } else if (G.phase === "getroffen" && now >= G.weiterAb && G.laeuft) neuerTon();
}

// leiser Dauerton als Hilfe (nur mit Kopfhörern)
function hilfAn() {
  hilfAus();
  const ctx = SY.ctx, o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = "sine"; o.frequency.value = SY.hz(G.ziel);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.25);
  o.connect(g).connect(SY.master); o.start(t);
  G.hilf = { o, g };
}
function hilfAus() {
  if (!G.hilf) return;
  const { o, g } = G.hilf, t = SY.ctx.currentTime;
  g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.15);
  o.stop(t + 0.2); G.hilf = null;
}

// ------------------------------------------------------------------ Messpunkte
function messpunkt(f) {
  if (G.ana.frames.length > 500) G.ana.frames.length = 0;      // nicht endlos sammeln
  if (f.m == null) G.letzte.length = 0;
  else { G.letzte.push(f.m); if (G.letzte.length > 5) G.letzte.shift(); }
  const m = G.letzte.length >= 3 ? median(G.letzte) : null;
  let ist = null;
  if (m != null) {
    if (cfg.uebung === "treffen" && G.ziel != null) {
      const fz = falte(m, G.ziel);
      ist = { m: fz.m, roh: m, oktaven: fz.oktaven, cents: Math.round((fz.m - G.ziel) * 100), t: f.t };
      ist.z = G.phase === "singen" || G.phase === "getroffen" ? stufe(ist.cents, tol()) : "leise";
    } else {
      const n = Math.round(m), c = Math.round((m - n) * 100);
      ist = { m, roh: m, oktaven: 0, naechste: n, cents: c, t: f.t, z: Math.abs(c) <= 15 ? "ok" : "near" };
    }
  }
  G.ist = ist;
  G.verlauf.push({ t: f.t, m: ist ? ist.m : null, z: ist ? ist.z : null });
  while (G.verlauf.length && G.verlauf[0].t < f.t - FENSTER - 1) G.verlauf.shift();
  if (G.phase === "singen") {
    const r = G.halten.feed(f.t, ist ? ist.cents : null);
    G.anteil = r.anteil;
    if (r.zustand === "getroffen") getroffen(f.t);
  }
}

// ------------------------------------------------------------------ Anzeige
function melden(text, art = "") { G.meldung = { text, art }; }

function knoepfe() {
  $("startBtn").textContent = G.laeuft ? "■ Stopp" : "▶ Start";
  $("weiterBtn").disabled = !G.laeuft;
  $("nochBtn").disabled = G.ziel == null;
}

function texte(now) {
  const ist = G.ist && now - G.ist.t < 0.35 ? G.ist : null;
  $("zielName").textContent = G.ziel != null ? noteName(G.ziel) : "–";
  const istEl = $("istName"), cent = $("istCent"), box = istEl.parentElement;
  if (ist) {
    const n = cfg.uebung === "treffen" && G.ziel != null ? Math.round(ist.roh) : ist.naechste;
    istEl.textContent = noteName(n);
    const c = ist.cents;
    cent.textContent = cfg.uebung === "frei" || G.ziel == null ? `${c > 0 ? "+" : ""}${c} Cent` :
      `${c > 0 ? "+" : ""}${c} Cent zum Ziel${ist.oktaven ? ` · eine Oktave ${ist.oktaven < 0 ? "tiefer" : "höher"}` : ""}`;
  } else { istEl.textContent = "–"; cent.textContent = ""; }
  box.className = `ist ${ist && ist.z !== "leise" ? ist.z || "" : ""}`;
  $("haltenBalken").style.width = `${Math.round((G.phase === "getroffen" ? 1 : G.anteil) * 100)}%`;
  $("nochBtn").disabled = G.ziel == null;
  $("nochBtn").classList.toggle("blink", G.phase === "singen" && now - G.tStart > ZU_LANG);

  let text = G.meldung.text, art = G.meldung.art;
  if (G.laeuft) {
    art = "";
    if (G.phase === "hoeren") text = "Hör zu …";
    else if (G.phase === "singen") {
      if (!ist) text = now - G.tStart > ZU_LANG ? "Schwierig? 🔊 Ton nochmal anhören – oder ⏭ nächster Ton." : "Jetzt du – sing den Ton nach.";
      else { text = rat(ist.cents, tol()); if (ist.z === "ok") art = "ok"; }
    } else if (G.phase === "getroffen") { text = `✓ getroffen – nach ${zahl(G.dauer)} s`; art = "ok"; }
    else if (G.phase === "frei") {
      text = !ist ? "Sing einen Ton – die Kurve zeigt, welcher es ist." : ist.z === "ok" ? `sauber auf ${noteName(ist.naechste)}`
        : `zwischen zwei Tönen – ${ist.cents < 0 ? "etwas höher" : "etwas tiefer"} für ${noteName(ist.naechste)}`;
      if (ist && ist.z === "ok") art = "ok";
    }
  }
  const r = $("rat"); if (r.textContent !== text) r.textContent = text; r.className = `rat ${art}`;

  const s = G.stat, n = s.zeiten.length;
  $("statistik").textContent = cfg.uebung === "treffen" && (s.treffer || s.ausgelassen)
    ? `${s.treffer} getroffen${s.ausgelassen ? ` · ${s.ausgelassen} ausgelassen` : ""}${n ? ` · im Schnitt ${zahl(s.zeiten.reduce((a, b) => a + b, 0) / n)} s bis zum Treffer` : ""}` : "";
}

let farben = null;
function leseFarben() {
  const cs = getComputedStyle(document.documentElement), v = (k) => cs.getPropertyValue(k).trim();
  farben = { weiss: v("--k-weiss"), schwarz: v("--k-schwarz"), linie: v("--k-linie"), c: v("--k-c"), leise: v("--k-leise"),
    ink: v("--ink"), muted: v("--muted"), acc: v("--acc"), band: v("--band"), ok: v("--ok"), near: v("--near"), bad: v("--bad") };
}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", leseFarben);

function bereich() { const l = LAGEN[cfg.lage]; return { unten: l.lo - 3, oben: l.hi + 3 }; }

function kurve(now) {
  const cv = $("kurve"), dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext("2d"), F = farben;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const { unten, oben } = bereich(), l = LAGEN[cfg.lage];
  const zh = H / (oben - unten + 1), y = (m) => H - (m - unten + 0.5) * zh;
  const LX = 46, RX = W - 18, pps = (RX - LX) / FENSTER, x = (t) => RX - (now - t) * pps;
  // Notenzeilen wie eine liegende Klaviatur
  for (let m = unten; m <= oben; m++) {
    const pc = ((m % 12) + 12) % 12, schwarz = [1, 3, 6, 8, 10].includes(pc);
    c.fillStyle = schwarz ? F.schwarz : F.weiss; c.fillRect(0, y(m) - zh / 2, W, zh);
    c.fillStyle = pc === 0 ? F.c : F.linie; c.fillRect(0, y(m) + zh / 2 - (pc === 0 ? 1.5 : 1), W, pc === 0 ? 1.5 : 1);
  }
  // Zielton: Zeile hervorheben, grünes Band = Toleranz
  const zielDa = cfg.uebung === "treffen" && G.ziel != null;
  if (zielDa) {
    const yz = y(G.ziel), bt = (tol() / 100) * zh;
    c.fillStyle = F.band; c.fillRect(LX, yz - zh / 2, W - LX, zh);
    c.fillStyle = F.ok; c.globalAlpha = 0.35; c.fillRect(LX, yz - bt, W - LX, 2 * bt); c.globalAlpha = 1;
    c.fillStyle = F.ok; c.fillRect(LX, yz - 1, W - LX, 2);
  }
  // Notennamen links
  c.font = `${Math.min(13, Math.max(10, zh * 0.62))}px system-ui, sans-serif`; c.textBaseline = "middle";
  for (let m = unten; m <= oben; m++) {
    const pc = ((m % 12) + 12) % 12, schwarz = [1, 3, 6, 8, 10].includes(pc), ziel = zielDa && m === G.ziel;
    if (schwarz && !ziel && zh < 18) continue;
    c.font = `${ziel || pc === 0 ? "700 " : ""}${Math.min(13, Math.max(10, zh * 0.62))}px system-ui, sans-serif`;
    c.fillStyle = ziel ? F.acc : m < l.lo || m > l.hi ? F.leise : F.muted;
    c.fillText(noteName(m), 6, y(m));
  }
  // gesungene Linie
  c.lineWidth = 4; c.lineCap = "round"; c.lineJoin = "round";
  const farbe = (z) => (z === "ok" ? F.ok : z === "near" ? F.near : z === "bad" ? F.bad : F.leise);
  const klemm = (m) => Math.max(unten - 0.45, Math.min(oben + 0.45, m));
  const v = G.verlauf;
  for (let i = 1; i < v.length; i++) {
    const a = v[i - 1], b = v[i];
    if (a.m == null || b.m == null || b.t - a.t > 0.12 || x(b.t) < LX) continue;
    c.strokeStyle = farbe(b.z);
    c.beginPath(); c.moveTo(Math.max(LX, x(a.t)), y(klemm(a.m))); c.lineTo(x(b.t), y(klemm(b.m))); c.stroke();
  }
  // aktueller Punkt; außerhalb des Bilds ein Pfeil am Rand
  const ist = G.ist && now - G.ist.t < 0.35 ? G.ist : null;
  if (ist) {
    const px = Math.min(RX, x(ist.t)), aus = ist.m > oben + 0.5 ? -1 : ist.m < unten - 0.5 ? 1 : 0;
    c.fillStyle = farbe(ist.z);
    if (aus) {
      const py = aus < 0 ? 4 : H - 4;
      c.beginPath(); c.moveTo(px, py); c.lineTo(px - 9, py + 14 * aus); c.lineTo(px + 9, py + 14 * aus); c.closePath(); c.fill();
    } else { c.beginPath(); c.arc(px, y(ist.m), 7, 0, Math.PI * 2); c.fill(); }
  }
}

let mikZuletzt = 0;
function mikAnzeige(now) {
  if (now - mikZuletzt < 0.4) return;
  mikZuletzt = now;
  const b = $("mikBtn"), t = $("mikText");
  let z = "aus", text = "Mikrofon";
  if (G.mik && G.mik.offen) {
    const s = G.mik.zustand(G.ana ? G.ana.gate : 0.002);
    if (s === "stumm") { z = "rot"; text = "stumm?"; if (G.laeuft) melden(`„${G.mik.label}“ liefert nur Stille – oben auf „stumm?“ tippen für den Mikro-Check.`, "bad"); }
    else if (s === "hoert") { z = "gruen"; text = "Mikrofon"; }
    else { z = "gelb"; text = "Mikrofon"; }
  } else if (G.mik && G.mik.beendet) { z = "rot"; text = "Mikrofon weg"; }
  b.className = `ampel ${z}`; t.textContent = text;
  b.title = G.mik && G.mik.offen ? `${G.mik.label} – antippen für den Mikro-Check` : "Mikrofon einrichten";
}

function bild() {
  const now = SY.ctx ? SY.ctx.currentTime : performance.now() / 1000;
  takt(now);
  texte(now);
  kurve(now);
  mikAnzeige(now);
  requestAnimationFrame(bild);
}

// ------------------------------------------------------------------ Bedienung
function init() {
  knoepfeSetzen(); leseFarben(); knoepfe();
  $("startBtn").onclick = () => (G.laeuft ? stoppen() : starten());
  $("nochBtn").onclick = () => anspielen();
  $("weiterBtn").onclick = () => auslassen();
  $("mikBtn").onclick = () => pruefen();
  // Auf eine Notenzeile tippen: dieser Ton wird das Ziel (bei „Frei singen“: nur anhören)
  $("kurve").addEventListener("click", async (e) => {
    const r = e.currentTarget.getBoundingClientRect(), { unten, oben } = bereich();
    const zh = r.height / (oben - unten + 1);
    const m = Math.max(unten, Math.min(oben, Math.round(unten + (r.bottom - e.clientY) / zh - 0.5)));
    SY.ensure(); if (SY.ctx.state === "suspended") await SY.ctx.resume();
    if (cfg.uebung === "frei") { SY.tone(SY.master, SY.ctx.currentTime + 0.05, m, VOR, "voice", 0.9); return; }
    if (!G.laeuft) { G.ziel = m; await starten(); } else neuerTon(m);
  });
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, select, textarea, dialog")) return;
    if (e.code === "Space") { e.preventDefault(); G.laeuft ? stoppen() : starten(); }
    else if (e.key === "n" || e.key === "N") auslassen();
    else if (e.key === "t" || e.key === "T") anspielen();
  });
  stoppen();
  requestAnimationFrame(bild);
}

init();
