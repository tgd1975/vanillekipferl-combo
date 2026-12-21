// Lagentrainer: das Griffbrett zeichnen, tippen, Runde von 10 Fragen (Konzept konzept/offen/lagentrainer.md, Stufe 1).
// Alle Regeln – Töne, Fragen, Punkte, Sterne – stehen in ../js/griffbrett.js (ohne Browser geprüft); hier nur Zeichnen,
// Tippen und der Ablauf. Noch kein Stand je Stelle (Stufe 2); gemerkt werden nur Lage, Aufgabe und Klang (`vk.lagen`).
/* global SY */
import * as G from "../js/griffbrett.js?v=5fbb971f";
import { merkhilfeKasten } from "./merkhilfe-kasten.js?v=5fbb971f";

const LAGEN_ANGEBOT = [0, 2, 5, 7];     // Stufe 3 schaltet alle Lagen frei; die Logik kann sie schon
const VORRAT = G.STAMMTOENE;            // Stufe 3: „alle zwölf“
const PAUSE = 1100;                     // Millisekunden bis zur nächsten Frage nach einer richtigen Antwort
const $ = (id) => document.getElementById(id);
const merkhilfe = merkhilfeKasten($("merkhilfe"));   // aufklappbarer Kasten, nur vor und nach der Runde (merkhilfe-kasten.js)
const html = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Speicher: ist localStorage gesperrt, gilt die Wahl bis zum Neuladen
const speicher = (() => {
  try { const s = window.localStorage; s.getItem("vk.lagen"); return s; }
  catch { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; }
})();
const cfg = G.leseEinstellung(speicher, LAGEN_ANGEBOT);
const merke = (teil) => { Object.assign(cfg, teil); G.schreibeEinstellung(speicher, teil); };

// ------------------------------------------------------------------ Griffbrett zeichnen
const OBEN = 6, UNTEN = 22, LINKS = 48, RAND = 6;
// Höhe einer Stelle (Tippfläche): mindestens 44px; auf hohen Bildschirmen bis 56px, damit das Griffbrett den Platz nutzt, ohne dass
// die Seite scrollt (die übrigen Teile der Seite brauchen rund 700px)
const zeilenHoehe = () => Math.max(44, Math.min(56, 46 + Math.floor((window.innerHeight - 700) / 6)));
const DICKE = [1, 1.3, 1.7, 2.2, 2.7, 3.2];   // Saitenstärke, Saite 1 bis 6
const key = (s) => `${s.saite}.${s.bund}`;

function geometrie(breite, lage) {
  const { von, leer } = G.lageBuende(lage);
  const spalten = leer ? 5 : 4, ZEILE = zeilenHoehe();
  const zelle = Math.max(44, Math.min(96, (breite - LINKS - RAND) / spalten));
  const bund = (i) => (leer ? i : von + i);                 // Bund der Spalte i (in der 0. Lage ist Spalte 0 die leere Saite)
  const mitteX = (i) => LINKS + (i + 0.5) * zelle;
  const mitteY = (saite) => OBEN + (saite - 0.5) * ZEILE;
  return { von, leer, spalten, zelle, zeile: ZEILE, bund, mitteX, mitteY, w: Math.round(LINKS + spalten * zelle + RAND), h: OBEN + 6 * ZEILE + UNTEN };
}

// Die Markierung wächst mit der Zeilenhöhe (Kreis 0,38 × Zeile, Schrift 0,8 × Radius; das „?“ etwas größer)
function markeSvg(m, cx, cy, zeile) {
  if (!m) return "";
  const r = Math.round(zeile * 0.38), schrift = Math.round(r * 0.82) + (m.art === "gefragt" ? 4 : 0), z = Math.round(r * 0.5);
  let s = `<circle class="m" cx="${cx}" cy="${cy}" r="${r}"/><text class="ton" style="font-size:${schrift}px" x="${cx}" y="${cy + 1}">${html(m.art === "gefragt" ? "?" : m.text)}</text>`;
  if (m.art === "richtig" || m.art === "falsch")
    s += `<circle class="zeichen" cx="${cx + r - 3}" cy="${cy - r + 3}" r="${z}"/><text class="zeichen" style="font-size:${Math.round(z * 1.4)}px" x="${cx + r - 3}" y="${cy - r + 4}">${m.art === "richtig" ? "✓" : "✗"}</text>`;
  return s;
}

let marken = new Map();   // "saite.bund" → { art: gefragt | richtig | falsch | antwort | zeig, text }

function zeichneBrett(tippbar) {
  const box = $("brett"), g = geometrie((box.getBoundingClientRect().width || 340) - 1, R.lage);   // 1px Luft: sonst skaliert max-width die Zeichnung unter 44px
  const { von, leer, spalten, zelle, zeile: ZEILE } = g;
  const xEnde = LINKS + spalten * zelle;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${g.w}" height="${g.h}" viewBox="0 0 ${g.w} ${g.h}" role="group" aria-label="Griffbrett, ${html(G.lageUeberschrift(R.lage))}">`;
  // Punkteinlagen (hinter allem), Doppelpunkt bei 12
  for (let i = 0; i < spalten; i++) {
    const b = g.bund(i);
    if (!G.EINLAGEN.includes(b)) continue;
    const ys = b === 12 ? [OBEN + 2 * ZEILE, OBEN + 4 * ZEILE] : [OBEN + 3 * ZEILE];
    for (const y of ys) s += `<circle class="einlage" cx="${g.mitteX(i)}" cy="${y}" r="7"/>`;
  }
  // Bundstäbchen und Sattel an den Rändern der Spalten. 0. Lage: der Sattel liegt zwischen den leeren Saiten und Bund 1, links davon
  // nichts; sonst steht am linken Rand das Stäbchen vor dem ersten Bund – bei der 1. Lage ist das der Sattel.
  for (let i = leer ? 1 : 0; i <= spalten; i++) {
    const x = LINKS + i * zelle, sattel = leer ? i === 1 : i === 0 && von === 1;
    s += `<line class="${sattel ? "sattel" : "bund"}" x1="${x}" y1="${OBEN}" x2="${x}" y2="${OBEN + 6 * ZEILE}"/>`;
  }
  // Saiten mit Beschriftung „3 · G“
  for (let saite = 1; saite <= 6; saite++) {
    const y = g.mitteY(saite);
    s += `<line class="saite" stroke-width="${DICKE[saite - 1]}" x1="${LINKS}" y1="${y}" x2="${xEnde}" y2="${y}"/>`;
    s += `<text class="name" x="${LINKS - 8}" y="${y + 4.5}" text-anchor="end">${saite} · ${G.saiteName(saite)}</text>`;
  }
  // Nummern der Bünde vom Sattel gezählt, unter dem Ausschnitt
  for (let i = 0; i < spalten; i++)
    s += `<text class="nummer" x="${g.mitteX(i)}" y="${OBEN + 6 * ZEILE + 16}">${G.bundText(g.bund(i))}</text>`;
  // Die Stellen: Tippfläche, darauf die Markierung
  for (let saite = 1; saite <= 6; saite++) for (let i = 0; i < spalten; i++) {
    const st = { saite, bund: g.bund(i) }, cx = g.mitteX(i), cy = g.mitteY(saite), m = marken.get(key(st));
    const name = `${saite}. Saite, ${st.bund === 0 ? "leer" : "Bund " + st.bund}`;
    s += `<g class="stelle${tippbar ? " tipp" : ""}" data-saite="${saite}" data-bund="${st.bund}"${tippbar ? ` tabindex="0" role="button" aria-label="${name}"` : ""}>` +
      `<rect class="flaeche" x="${LINKS + i * zelle}" y="${OBEN + (saite - 1) * ZEILE}" width="${zelle}" height="${ZEILE}"/>` +
      `<g class="marke${m ? " " + m.art : ""}" data-cx="${cx}" data-cy="${cy}" data-z="${ZEILE}">${markeSvg(m, cx, cy, ZEILE)}</g></g>`;
  }
  box.innerHTML = s + "</svg>";
}

function markiere(stelle, m) {
  marken.set(key(stelle), m);
  const g = $("brett").querySelector(`.stelle[data-saite="${stelle.saite}"][data-bund="${stelle.bund}"] .marke`);
  if (!g) return;
  g.setAttribute("class", `marke ${m.art}`);
  g.innerHTML = markeSvg(m, +g.dataset.cx, +g.dataset.cy, +g.dataset.z);
}

// ------------------------------------------------------------------ Klang
function klingt(stelle) {
  if (!cfg.klang || typeof SY === "undefined") return;
  try {
    SY.ensure();
    if (SY.ctx.state === "suspended") SY.ctx.resume();
    SY.tone(SY.master, SY.ctx.currentTime + 0.02, G.midiAn(stelle), 1, "pluck", 0.9);
  } catch { /* kein Ton ist besser als ein Fehler */ }
}

// ------------------------------------------------------------------ Runde
let R = null;   // die laufende Runde: Lage, Aufgabe, Fragen, Punkte, Uhr
globalThis.VKL = { get runde() { return R; } };   // zum Nachsehen in der Konsole und für tools/layout-pruefen.cjs

const jetzt = () => performance.now();
const sek = () => R.uhr.sekunden(jetzt());

function neueRunde() {
  if (R && R.timer) clearTimeout(R.timer);
  R = { lage: cfg.lage, aufgabe: cfg.aufgabe, nr: 0, ergebnisse: [], serie: 0, punkte: 0, letzte: null, st: null, phase: "frage", timer: null,
    ersteArt: Math.random() < 0.5 ? "finden" : "benennen", uhr: new G.Uhr() };
  if (!document.hidden) R.uhr.start(jetzt());
  naechsteFrage();
}

function naechsteFrage() {
  if (R.timer) { clearTimeout(R.timer); R.timer = null; }
  if (R.nr >= G.REGELN.runde) return ende();
  const art = G.naechsteArt(R.aufgabe, R.nr, Math.random, R.ersteArt);
  const frage = G.neueFrage({ lage: R.lage, art, vorrat: VORRAT, letzte: R.letzte });
  R.st = G.starteFrage(frage, sek());
  R.phase = "frage";
  marken = new Map();
  if (art === "benennen") marken.set(key(frage.stelle), { art: "gefragt", text: "?" });
  anzeigen();
}

function rat(text, art = "") { const e = $("rat"); e.textContent = text; e.className = "rat" + (art ? " " + art : ""); }

function anzeigen() {
  const f = R.st.frage, benennen = f.art === "benennen";
  $("stand").textContent = `Frage ${Math.min(R.nr + 1, G.REGELN.runde)} von ${G.REGELN.runde} · ${R.punkte} Punkte`;
  const s = $("serie");
  s.hidden = R.serie < G.REGELN.serieAb;
  s.textContent = `${R.serie} in Folge`;
  $("frage").innerHTML = benennen ? html(G.frageText(f.lage, f.stelle)) : `Wo ist überall ein <b>${html(G.tonName(f.ton))}</b>?`;
  kaestchen();
  $("brettKopf").textContent = G.lageUeberschrift(R.lage);
  zeichneBrett(!benennen);
  $("tasten").hidden = !benennen;
  $("zeigBtn").hidden = benennen;
  for (const b of $("tasten").children) { b.className = ""; b.disabled = false; }
  stellungKnoepfe();
  rat(benennen ? "Welcher Ton liegt an dieser Stelle?" : `Tippe alle Stellen mit einem ${G.tonName(f.ton)} an.`);
  alles(true);
}

// Die Teile der Frage zeigen oder verstecken: im Ende der Runde stehen Ergebnis und Griffbrett
function alles(frageDa) {
  for (const id of ["status", "aufgabeBox", "rat", "knoepfe"]) $(id).hidden = !frageDa;
  if (!frageDa) { $("tasten").hidden = true; }
  $("ende").hidden = frageDa;
  merkhilfe.zeigen(R.phase, R.lage);
}

function kaestchen() {
  const f = R.st.frage, e = $("kaestchen");
  e.hidden = f.art !== "finden";
  if (e.hidden) return;
  const n = f.stellen.length, voll = R.st.gefunden.length;
  e.innerHTML = Array.from({ length: n }, (_, i) => (i < voll ? '<span class="voll">●</span>' : "○")).join(" ");
  e.setAttribute("aria-label", `${voll} von ${n} Stellen gefunden`);
  e.setAttribute("role", "img");
}

function stellungKnoepfe() {
  $("weiterBtn").disabled = !(R.phase === "pause" || R.phase === "weiter");
  $("zeigBtn").disabled = R.phase !== "frage";
}

// Eine Frage ist fertig: Ergebnis merken; richtige Antworten gehen von selbst weiter, bei Fehler und „Zeig’s mir“ wartet es auf „Weiter“
function abschliessen(vonSelbst) {
  const e = G.ergebnis(R.st);
  R.ergebnisse.push(e); R.nr++; R.punkte += e.punkte;
  R.serie = G.serieNach(R.serie, G.fehlerfrei(e)); R.letzte = R.st.frage;
  R.phase = vonSelbst ? "pause" : "weiter";
  $("stand").textContent = `Frage ${Math.min(R.nr, G.REGELN.runde)} von ${G.REGELN.runde} · ${R.punkte} Punkte`;
  const s = $("serie"); s.hidden = R.serie < G.REGELN.serieAb; s.textContent = `${R.serie} in Folge`;
  stellungKnoepfe();
  if (vonSelbst) R.timer = setTimeout(naechsteFrage, PAUSE);
}

function tippe(stelle) {
  if (R.phase !== "frage" || R.st.frage.art !== "finden") return;
  const r = G.tippe(R.st, stelle, sek());
  if (r.art === "richtig") {
    markiere(stelle, { art: "richtig", text: G.tonName(r.ton) });
    klingt(stelle); kaestchen();
    if (r.fertig) {
      const n = R.st.frage.stellen.length;
      rat(n === 1 ? "✓ Gefunden!" : `✓ Alle ${n} gefunden!`, "ok");
      abschliessen(true);
    } else rat(`✓ ${G.tonName(r.ton)} – ${G.stellenText(stelle)}`, "ok");
  } else if (r.art === "falsch") {
    markiere(stelle, { art: "falsch", text: G.tonName(r.ton) });
    rat(`✗ Dort liegt ${G.tonText(r.ton)}, kein ${G.tonName(R.st.frage.ton)}.`, "bad");
  }
}

function zeigsMir() {
  if (R.phase !== "frage" || R.st.frage.art !== "finden") return;
  for (const s of G.loese(R.st)) markiere(s, { art: "zeig", text: G.tonName(R.st.frage.ton) });
  rat(`Da liegen die übrigen ${G.tonName(R.st.frage.ton)}.`);
  abschliessen(false);
}

function antworte(k) {
  if (R.phase !== "frage" || R.st.frage.art !== "benennen") return;
  const f = R.st.frage, r = G.antworte(R.st, k, sek());
  if (r.art === "nichts") return;
  const knopf = [...$("tasten").children].find((b) => +b.dataset.ton === k);
  for (const b of $("tasten").children) b.disabled = true;
  if (r.art === "richtig") {
    knopf.className = "richtig";
    markiere(f.stelle, { art: "richtig", text: G.tonName(f.ton) });
    klingt(f.stelle);
    rat(`✓ Richtig: ${G.tonName(f.ton)}`, "ok");
    abschliessen(true);
  } else {
    knopf.className = "falsch";
    markiere(f.stelle, { art: "antwort", text: G.tonName(f.ton) });
    rat(`✗ Das ist ${G.tonText(f.ton)}, nicht ${G.tonText(k)}.`, "bad");
    abschliessen(false);
  }
}

function weiter() {
  if (R.phase === "pause" || R.phase === "weiter") naechsteFrage();
}

// ------------------------------------------------------------------ Ende der Runde
function ende() {
  R.phase = "ende";
  const a = G.rundeAuswerten(R.ergebnisse);
  $("ePunkte").textContent = a.punkte;
  $("eVon").textContent = `von ${a.hoechstens}`;
  $("eSterne").textContent = G.sterneText(a.sterne);
  $("eSterne").setAttribute("aria-label", `${a.sterne} von 3 Sternen`);
  $("eText").textContent = `${a.fehlerfrei} von ${a.n} ohne Fehler (${a.prozent} %)${a.serie >= G.REGELN.serieAb ? ` · längste Serie: ${a.serie} in Folge` : ""}`;
  const sass = $("eSass"), noch = $("eNoch");
  sass.hidden = !a.sass.length;
  sass.innerHTML = `<b class="gut">✓ Das saß:</b> ${a.sass.map((k) => html(G.tonName(k))).join(" · ")}`;
  noch.hidden = !a.nochNicht.length;
  noch.innerHTML = `<b class="noch">✗ Das noch nicht:</b> ` + a.nochNicht.map((x) =>
    `<b>${html(G.tonName(x.ton))}</b> (${x.stellen.map((s) => html(G.stellenText(s))).join("; ")})`).join(" · ");
  const letzte = LAGEN_ANGEBOT[LAGEN_ANGEBOT.length - 1];
  $("naechsteBtn").hidden = R.lage === letzte;
  // Das Griffbrett zeigt, wo es noch hakt: die Stellen mit Fehlern, mit dem Ton, der dort wirklich liegt
  marken = new Map();
  for (const x of a.nochNicht) for (const s of x.stellen) marken.set(key(s), { art: "falsch", text: G.tonName(G.tonAn(s)) });
  $("brettKopf").textContent = G.lageUeberschrift(R.lage) + (a.nochNicht.length ? " · ✗ = noch nicht sicher" : "");
  zeichneBrett(false);
  alles(false);
}

function naechsteLage() {
  const i = LAGEN_ANGEBOT.indexOf(R.lage);
  if (i >= 0 && i < LAGEN_ANGEBOT.length - 1) { merke({ lage: LAGEN_ANGEBOT[i + 1] }); einstellungenZeigen(); neueRunde(); }
}

// ------------------------------------------------------------------ Einstellungen
function einstellungenZeigen() {
  const zeile = G.wahlZeile(cfg);
  if ($("wahlZeile").textContent !== zeile) { $("wahlZeile").textContent = zeile; $("wahlKopf").title = zeile; }
  const an = (id, v) => { for (const b of $(id).children) b.classList.toggle("an", b.dataset.v === String(v)); };
  an("lage", cfg.lage); an("aufgabe", cfg.aufgabe); an("klang", cfg.klang ? "an" : "aus");
}

function aufbauen() {
  $("tasten").innerHTML = VORRAT.map((k) => `<button type="button" data-ton="${k}" aria-label="${html(G.tonName(k))}">${html(G.tonName(k))}</button>`).join("");
  $("tasten").addEventListener("click", (e) => { const b = e.target.closest("button[data-ton]"); if (b) antworte(+b.dataset.ton); });
  const brett = $("brett");
  const stelleVon = (e) => { const g = e.target.closest && e.target.closest(".stelle.tipp"); return g ? { saite: +g.dataset.saite, bund: +g.dataset.bund } : null; };
  brett.addEventListener("click", (e) => { const s = stelleVon(e); if (s) tippe(s); });
  brett.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const s = stelleVon(e); if (s) { e.preventDefault(); tippe(s); }
  });
  $("zeigBtn").addEventListener("click", zeigsMir);
  $("weiterBtn").addEventListener("click", weiter);
  $("nochmalBtn").addEventListener("click", neueRunde);
  $("naechsteBtn").addEventListener("click", naechsteLage);
  $("lage").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && LAGEN_ANGEBOT.includes(+b.dataset.v)) { merke({ lage: +b.dataset.v }); einstellungenZeigen(); neueRunde(); } });
  $("aufgabe").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && G.AUFGABEN.includes(b.dataset.v)) { merke({ aufgabe: b.dataset.v }); einstellungenZeigen(); neueRunde(); } });
  $("klang").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { merke({ klang: b.dataset.v === "an" }); einstellungenZeigen(); } });
  // Tasten: C D E F G A H nennen den Ton; Enter oder Leertaste geht weiter
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = VORRAT.find((t) => G.tonName(t).toLowerCase() === e.key.toLowerCase());
    if (k !== undefined && R.phase === "frage" && R.st.frage.art === "benennen") { e.preventDefault(); antworte(k); return; }
    if ((e.key === "Enter" || e.key === " ") && (R.phase === "pause" || R.phase === "weiter") && !/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)) { e.preventDefault(); weiter(); }
  });
  // Ist die Seite nicht sichtbar (anderer Tab, Bildschirm aus), steht die Uhr
  document.addEventListener("visibilitychange", () => { if (document.hidden) R.uhr.halt(jetzt()); else R.uhr.start(jetzt()); });
  // Neu zeichnen, wenn sich die Breite ändert (Drehen, Fenster); die Markierungen bleiben
  let breite = 0;
  new ResizeObserver(() => {
    const b = brett.clientWidth;
    if (b && b !== breite) { const erster = !breite; breite = b; if (!erster && R) zeichneBrett(R.phase !== "ende" && R.st.frage.art === "finden"); }
  }).observe(brett);
}

aufbauen();
einstellungenZeigen();
neueRunde();
