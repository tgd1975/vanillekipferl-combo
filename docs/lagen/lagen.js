// Lagentrainer: das Griffbrett zeichnen, tippen, Runde von 10 Fragen (Konzept konzept/offen/lagentrainer.md, Stufen 1 und 2).
// Alle Regeln – Töne, Fragen nach Gewicht, Punkte, Sterne, Stand je Stelle – stehen in ../js/griffbrett.js (ohne Browser geprüft);
// hier nur Zeichnen, Tippen und der Ablauf. Gemerkt wird alles unter `vk.lagen`: Lage, Aufgabe, Klang und der Stand der Stellen
// und die Bestwerte der Gitarre. Drei Ansichten: Üben (die Runde), Lagen (Kacheln mit Sternen), Mein Griffbrett (die Karte).
/* global SY */
import * as G from "../js/griffbrett.js?v=0ed0da91";
import { merkhilfeKasten } from "./merkhilfe-kasten.js?v=0ed0da91";

const LAGEN_ANGEBOT = [0, 2, 5, 7];     // Stufe 3 schaltet alle Lagen frei; die Logik kann sie schon
const VORRAT = G.STAMMTOENE;            // Stufe 3: „alle zwölf“
const VORRAT_KEY = "stamm";             // so heißt der Tonvorrat in den gemerkten Bestwerten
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
let stand = G.leseStand(speicher);                       // Stand je Stelle und Bestwerte der Gitarre
const merkeStand = () => G.schreibeStand(speicher, stand);

// ------------------------------------------------------------------ Griffbrett zeichnen
const OBEN = 6, UNTEN = 22, LINKS = 48, RAND = 6;
// Höhe einer Stelle (Tippfläche): mindestens 44px; auf hohen Bildschirmen bis 56px, damit das Griffbrett den Platz nutzt, ohne dass
// die Seite scrollt (die übrigen Teile der Seite brauchen rund 700px)
// Am Rundenende und im Startbild (das Griffbrett zeigt nur, nichts wird getippt) genügen 20–24px; die Zeile wird so hoch, wie der Platz
// unter dem Griffbrett es lässt (abzüglich dessen, was darunter noch steht: Rückmeldung, „Runde starten“).
const darunter = () => {
  let h = 0;
  for (let e = $("brett").parentElement.nextElementSibling; e; e = e.nextElementSibling) {
    if (e.hidden) continue;
    const cs = getComputedStyle(e);
    h += e.getBoundingClientRect().height + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
  }
  return h;
};
const zeilenHoehe = (ende = false) => {
  if (!ende) return Math.max(44, Math.min(56, 46 + Math.floor((window.innerHeight - 700) / 6)));
  const oben = $("brett").getBoundingClientRect().top;
  return Math.max(20, Math.min(56, Math.floor((window.innerHeight - oben - OBEN - UNTEN - 16 - darunter()) / 6)));
};
const ohneTippen = () => !!R && (R.phase === "ende" || R.phase === "bereit");
const DICKE = [1, 1.3, 1.7, 2.2, 2.7, 3.2];   // Saitenstärke, Saite 1 bis 6
const key = (s) => `${s.saite}.${s.bund}`;

function geometrie(breite, lage, ende) {
  const { von, leer } = G.lageBuende(lage);
  const spalten = leer ? 5 : 4, ZEILE = zeilenHoehe(ende);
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
  const box = $("brett"), g = geometrie((box.getBoundingClientRect().width || 340) - 1, R.lage, ohneTippen());   // 1px Luft: sonst skaliert max-width die Zeichnung unter 44px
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
  if (!document.hidden && ansicht === "ueben") R.uhr.start(jetzt());
  naechsteFrage();
}

// Das Startbild (E-22): beim Öffnen der Seite und nach jedem Lagenwechsel zuerst das Griffbrett der Lage, die Merkhilfe (zu) und „Runde starten“;
// erst der Knopf beginnt mit Frage 1 und startet die Uhr. „Noch einmal“ am Rundenende beginnt dagegen gleich (neueRunde).
function bereitStellen() {
  if (R && R.timer) clearTimeout(R.timer);
  R = { lage: cfg.lage, aufgabe: cfg.aufgabe, nr: 0, ergebnisse: [], serie: 0, punkte: 0, letzte: null, st: null, phase: "bereit", timer: null,
    ersteArt: Math.random() < 0.5 ? "finden" : "benennen", uhr: new G.Uhr() };
  marken = new Map();
  $("stand").textContent = `Bereit · ${G.REGELN.runde} Fragen`;
  $("punkte").textContent = ""; $("serie").hidden = true;
  $("frage").textContent = `Bereit für die ${G.lageName(R.lage)}?`;
  $("kaestchen").hidden = true;
  $("brettKopf").textContent = G.lageUeberschrift(R.lage);
  rat(`${G.REGELN.runde} Fragen – sieh dir vorher das Griffbrett und die Merkhilfe an.`);
  for (const id of ["aufgabeBox", "rat", "startBox"]) $(id).hidden = false;
  for (const id of ["tasten", "knoepfe", "ende"]) $(id).hidden = true;
  zeichneBrett(false);
  merkhilfe.zeigen(R.phase, R.lage);
  // die Zeilenhöhe hängt vom Platz darunter ab, der erst jetzt steht: noch einmal zeichnen
  zeichneBrett(false);
}
function startRunde() {
  if (!R || R.phase !== "bereit") return;
  $("startBox").hidden = true;
  R.uhr = new G.Uhr();
  if (!document.hidden && ansicht === "ueben") R.uhr.start(jetzt());
  naechsteFrage();
}

function naechsteFrage() {
  if (R.timer) { clearTimeout(R.timer); R.timer = null; }
  if (R.nr >= G.REGELN.runde) return ende();
  const art = G.naechsteArt(R.aufgabe, R.nr, Math.random, R.ersteArt);
  const frage = G.neueFrage({ lage: R.lage, art, vorrat: VORRAT, gewicht: G.gewichtAus(stand), letzte: R.letzte });
  R.st = G.starteFrage(frage, sek());
  R.phase = "frage";
  marken = new Map();
  if (art === "benennen") marken.set(key(frage.stelle), { art: "gefragt", text: "?" });
  anzeigen();
}

function rat(text, art = "") { const e = $("rat"); e.textContent = text; e.className = "rat" + (art ? " " + art : ""); }

function anzeigen() {
  const f = R.st.frage, benennen = f.art === "benennen";
  status(`Frage ${Math.min(R.nr + 1, G.REGELN.runde)} von ${G.REGELN.runde}`);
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

// Die Leiste oben: Frage, Punkte, Serie (und rechts die Knöpfe zu „Lagen“ und „Griffbrett“)
function status(text) {
  $("stand").textContent = text;
  $("punkte").textContent = `${R.punkte} Punkte`;
  const s = $("serie");
  s.hidden = R.serie < G.REGELN.serieAb;
  s.textContent = ` · ${R.serie} in Folge`;
}

// Die Teile der Frage zeigen oder verstecken: im Ende der Runde stehen Ergebnis und Griffbrett
function alles(frageDa) {
  for (const id of ["aufgabeBox", "rat", "knoepfe"]) $(id).hidden = !frageDa;
  if (!frageDa) { $("tasten").hidden = true; }
  $("ende").hidden = frageDa;
  $("startBox").hidden = true;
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
  G.lerne(stand, e); merkeStand();   // der Stand jeder Stelle wächst mit jeder Antwort, auch wenn die Runde nicht zu Ende gespielt wird
  status(`Frage ${Math.min(R.nr, G.REGELN.runde)} von ${G.REGELN.runde}`);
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
  // Bestes Ergebnis je Lage, Aufgabe und Tonvorrat – gemerkt, auch wenn diese Runde schlechter war
  const b = G.merkeBeste(stand, R.lage, R.aufgabe, VORRAT_KEY, a);
  merkeStand();
  $("eBest").innerHTML = `${b.rekord && b.davor ? "<b>Neuer Bestwert!</b> " : ""}Bestes hier: <span class="stern">${G.sterneText(b.sterne)}</span> · ${b.punkte} Punkte`;
  status("Runde zu Ende");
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
  alles(false);
  zeichneBrett(false);
}

function naechsteLage() {
  const i = LAGEN_ANGEBOT.indexOf(R.lage);
  if (i >= 0 && i < LAGEN_ANGEBOT.length - 1) { merke({ lage: LAGEN_ANGEBOT[i + 1] }); einstellungenZeigen(); bereitStellen(); }
}

// ------------------------------------------------------------------ Lagen-Übersicht
const sterneLabel = (n) => `${n} von 3 Sternen`;
function zeichneKacheln() {
  const standBalken = (z) => ["sitzt", "geht", "unsicher", "neu"].filter((k) => z.je[k]).map((k) => `<i class="b-${k}" style="flex:${z.je[k]}"></i>`).join("");
  $("kacheln").innerHTML = LAGEN_ANGEBOT.map((lage) => {
    const { von, bis, leer } = G.lageBuende(lage), z = G.zaehle(stand, G.stellen(lage), VORRAT);
    const zeilen = G.AUFGABEN.map((aufgabe) => {
      const b = G.besteAn(stand, lage, aufgabe, VORRAT_KEY), n = b ? b.sterne : 0;
      return `<span class="k-zeile"><span>${html(G.AUFGABEN_NAMEN[aufgabe][0].toUpperCase() + G.AUFGABEN_NAMEN[aufgabe].slice(1))}</span><span class="sterne${b ? "" : " leer"}" role="img" aria-label="${b ? sterneLabel(n) : "noch nicht gespielt"}">${G.sterneText(n)}</span></span>`;
    }).join("");
    return `<button type="button" class="kachel fokus${lage === cfg.lage ? " aktuell" : ""}" data-lage="${lage}" aria-label="${html(G.lageUeberschrift(lage))}, ${html(G.sitzenText(z))}">` +
      `<b class="k-name">${html(G.lageName(lage))}</b><span class="k-bund">${leer ? "leer + " : ""}Bund ${von}–${bis}</span>` +
      `<span class="k-stand">${z.sitzen} von ${z.gesamt} sitzen</span><span class="k-balken" aria-hidden="true">${standBalken(z)}</span>${zeilen}</button>`;
  }).join("");
}

// ------------------------------------------------------------------ Mein Griffbrett (nur zum Ansehen, E-6)
// Das ganze Griffbrett, Bund 0 bis 15, jede Stelle nach ihrem Stand; Stellen außerhalb des Tonvorrats bleiben blass (E-4).
// Der Stand steht nicht nur in der Farbe: sitzt = Scheibe mit ✓, geht = etwas kleinere Scheibe mit ~, unsicher = Scheibe mit ✗, neu = leerer Ring.
const STAND_ART = { sitzt: "sitzt", geht: "geht", unsicher: "unsicher", neu: "neu" };
function zeichneKarte() {
  const box = $("karte"), breite = Math.floor(box.getBoundingClientRect().width) || 340;
  const LI = 26, RE = 4, OB = 4, UN = 20, spalten = G.MAX_BUND + 1;
  const zelle = Math.min(48, (breite - LI - RE) / spalten), zeile = Math.max(28, Math.min(46, Math.round(zelle * 1.5)));
  const r = Math.floor(Math.min(zelle, zeile) / 2) - 2, w = Math.round(LI + spalten * zelle + RE), h = OB + 6 * zeile + UN;
  const x = (b) => LI + (b + 0.5) * zelle, y = (saite) => OB + (saite - 0.5) * zeile;
  const z = G.zaehle(stand, G.alleStellen(), VORRAT);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Mein Griffbrett, Bund 0 bis ${G.MAX_BUND}: ${html(G.sitzenText(z))}">`;
  for (let b = 0; b <= spalten; b++) { const xx = LI + b * zelle; s += `<line class="${b === 1 ? "sattel" : "bund"}" x1="${xx}" y1="${OB}" x2="${xx}" y2="${OB + 6 * zeile}"/>`; }
  for (let saite = 1; saite <= 6; saite++) {
    s += `<line class="saite" stroke-width="1" x1="${LI + zelle}" y1="${y(saite)}" x2="${LI + spalten * zelle}" y2="${y(saite)}"/>`;
    s += `<text class="name" x="${LI - 6}" y="${y(saite) + 4}" text-anchor="end">${G.saiteName(saite)}</text>`;
  }
  for (let b = 0; b <= G.MAX_BUND; b++) s += `<text class="nummer${G.EINLAGEN.includes(b) ? " ein" : ""}" x="${x(b)}" y="${OB + 6 * zeile + 14}">${b}</text>`;   // die Bünde mit Punkteinlage fett
  for (const st of G.alleStellen()) {
    const ton = G.tonAn(st), k = VORRAT.includes(ton) ? G.standAn(stand, st) : null, cx = x(st.bund), cy = y(st.saite);
    const name = `${st.saite}. Saite, ${G.bundText(st.bund) === "leer" ? "leer" : "Bund " + st.bund}, ${G.tonText(ton)}`;
    if (!k) { s += `<g class="k-fremd"><title>${html(name)}</title><circle cx="${cx}" cy="${cy}" r="${Math.max(2, Math.round(r * 0.25))}"/></g>`; continue; }
    const rr = k === "geht" ? Math.round(r * 0.85) : r, schrift = Math.max(9, Math.round(r * 1.2));
    s += `<g class="k-${STAND_ART[k]}"><title>${html(name)} – ${html(G.STAND_TEXT[k])}</title><circle cx="${cx}" cy="${cy}" r="${rr}"/>` +
      `<text style="font-size:${k === "geht" ? Math.round(schrift * 1.5) : schrift}px" x="${cx}" y="${cy + 1}">${{ sitzt: "✓", unsicher: "✗", geht: "~" }[k] || ""}</text>` + `</g>`;
  }
  box.innerHTML = s + "</svg>";
  $("karteZeile").textContent = `${G.sitzenText(z)} · Stammtöne`;
}
function zeichneLegende() {
  const dot = (k, inh = "") => `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><g class="k-${k}"><circle cx="11" cy="11" r="${k === "geht" ? 7 : 9}"/>${inh}</g></svg>`;
  $("legende").innerHTML = [
    ["sitzt", dot("sitzt", '<text style="font-size:12px" x="11" y="12">✓</text>'), "sitzt"],
    ["geht", dot("geht", '<text style="font-size:17px" x="11" y="12">~</text>'), "geht"],
    ["unsicher", dot("unsicher", '<text style="font-size:12px" x="11" y="12">✗</text>'), "unsicher"],
    ["neu", dot("neu"), "noch nie gefragt"],
    ["fremd", `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><g class="k-fremd"><circle cx="11" cy="11" r="3"/></g></svg>`, "nicht im Tonvorrat"],
  ].map(([, svg, text]) => `<li>${svg}<span>${text}</span></li>`).join("");
}

// ------------------------------------------------------------------ Ansichten: Üben, Lagen, Mein Griffbrett
let ansicht = "ueben";
function ansichtenZeigen() {
  if (ansicht === "lagen") zeichneKacheln();
  if (ansicht === "karte") zeichneKarte();
}
function zeigeAnsicht(neu) {
  if (neu === ansicht) return;
  ansicht = neu;
  $("buehne").hidden = neu !== "ueben";
  $("lagenAnsicht").hidden = neu !== "lagen";
  $("karteAnsicht").hidden = neu !== "karte";
  // Außerhalb der Runde steht die Uhr (wie bei einem versteckten Tab)
  if (R) { if (neu === "ueben") { if (!document.hidden) R.uhr.start(jetzt()); } else R.uhr.halt(jetzt()); }
  ansichtenZeigen();
  merkhilfe.zeigen(neu === "ueben" ? R.phase : "ansicht", R.lage);   // der Kasten steht außerhalb der Bühne: in „Lagen“ und „Griffbrett“ nicht da
  if (neu === "ueben" && R) zeichneBrett(R.phase === "frage" && R.st.frage.art === "finden");
  window.scrollTo(0, 0);
  const ziel = neu === "ueben" ? $("zuLagen") : neu === "lagen" ? $("lagenZurueck") : $("karteZurueck");
  ziel.focus({ preventScroll: true });
}
function waehleLage(lage) {
  if (lage !== cfg.lage) { merke({ lage }); einstellungenZeigen(); zeigeAnsicht("ueben"); bereitStellen(); }
  else zeigeAnsicht("ueben");
}

// ------------------------------------------------------------------ Einstellungen
// „Stand zurücksetzen“: erst die Rückfrage im Seitentext, dann „Wirklich löschen“ (kein Browser-Dialog)
function rueckfrage(auf) {
  $("rueckfrage").hidden = !auf;
  $("resetMeldung").textContent = "";
  $("resetFeld").hidden = auf;
  if (auf) $("abbrBtn").focus({ preventScroll: true }); else if (document.activeElement === $("loeschBtn") || document.activeElement === $("abbrBtn")) $("resetBtn").focus({ preventScroll: true });
}
function standLoeschen() {
  G.loescheStand(speicher);
  stand = G.leseStand(speicher);
  rueckfrage(false);
  $("resetMeldung").textContent = "✓ Der Stand ist gelöscht.";
  ansichtenZeigen();
}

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
  $("startRundeBtn").addEventListener("click", startRunde);
  $("lage").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && LAGEN_ANGEBOT.includes(+b.dataset.v)) { merke({ lage: +b.dataset.v }); einstellungenZeigen(); bereitStellen(); } });
  $("aufgabe").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && G.AUFGABEN.includes(b.dataset.v)) { merke({ aufgabe: b.dataset.v }); einstellungenZeigen(); if (R.phase === "bereit") bereitStellen(); else neueRunde(); } });
  $("klang").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { merke({ klang: b.dataset.v === "an" }); einstellungenZeigen(); } });
  // Stand zurücksetzen: Rückfrage im Text, die Einstellungen zuklappen nehmen sie zurück
  $("resetBtn").addEventListener("click", () => rueckfrage(true));
  $("abbrBtn").addEventListener("click", () => rueckfrage(false));
  $("loeschBtn").addEventListener("click", standLoeschen);
  $("wahl").addEventListener("toggle", () => { if (!$("wahl").open) rueckfrage(false); });
  // Ansichten
  $("zuLagen").addEventListener("click", () => zeigeAnsicht("lagen"));
  $("zuKarte").addEventListener("click", () => zeigeAnsicht("karte"));
  $("lagenZurueck").addEventListener("click", () => zeigeAnsicht("ueben"));
  $("karteZurueck").addEventListener("click", () => zeigeAnsicht("ueben"));
  $("kacheln").addEventListener("click", (e) => { const k = e.target.closest("button[data-lage]"); if (k) waehleLage(+k.dataset.lage); });
  // Tasten: C D E F G A H nennen den Ton; Enter oder Leertaste geht weiter
  document.addEventListener("keydown", (e) => {
    if (ansicht !== "ueben" || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = VORRAT.find((t) => G.tonName(t).toLowerCase() === e.key.toLowerCase());
    if (k !== undefined && R.phase === "frage" && R.st.frage.art === "benennen") { e.preventDefault(); antworte(k); return; }
    if ((e.key === "Enter" || e.key === " ") && R.phase === "bereit" && !/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)) { e.preventDefault(); startRunde(); return; }
    if ((e.key === "Enter" || e.key === " ") && (R.phase === "pause" || R.phase === "weiter") && !/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)) { e.preventDefault(); weiter(); }
  });
  // Ist die Seite nicht sichtbar (anderer Tab, Bildschirm aus), steht die Uhr
  document.addEventListener("visibilitychange", () => { if (document.hidden || ansicht !== "ueben") R.uhr.halt(jetzt()); else R.uhr.start(jetzt()); });
  // Neu zeichnen, wenn sich die Breite ändert (Drehen, Fenster); die Markierungen bleiben
  let breite = 0;
  new ResizeObserver(() => {
    const b = brett.clientWidth;
    if (b && b !== breite) { const erster = !breite; breite = b; if (!erster && R) zeichneBrett(R.phase === "frage" && R.st.frage.art === "finden"); }
  }).observe(brett);
  let kbreite = 0;
  new ResizeObserver(() => { const b = $("karte").clientWidth; if (b && b !== kbreite) { kbreite = b; if (ansicht === "karte") zeichneKarte(); } }).observe($("karte"));
}

aufbauen();
zeichneLegende();
einstellungenZeigen();
bereitStellen();
