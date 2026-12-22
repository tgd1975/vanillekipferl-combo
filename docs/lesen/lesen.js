// Notenlesetrainer: die Seite – Startbild, Lernrunde, Ende (Konzept konzept/offen/notenlesen.md, Abschnitte 3, 4 und 7; Stufen 1 und 2).
// Alle Regeln – Töne und Plätze, Ziehen, Punkte, Ränge, Strom, Freischalten, Merkhilfe – stehen in ../js/notenlesen.js (ohne Browser geprüft), das Zeichnen in
// zeile.js (SVG als Text); hier nur Tippen und der Ablauf: Start, Strom mit der Uhr des Browsers, Antworten, Fehler-Halt, Pause, Ende.
// Gemerkt wird alles unter `vk.lesen`: die Wahl (Bereich, Klang) und je Set der Stand mit den Rängen; ist der Speicher gesperrt, gilt der Stand bis zum Neuladen.
/* global SY */
import * as N from "../js/notenlesen.js?v=1d6a17f1";
import { bahnSvg, zeilenSvg, rueckSvg, ZIEL_X, TAKT } from "./zeile.js?v=1d6a17f1";

const $ = (id) => document.getElementById(id);
const el = (name, klasse, text) => { const e = document.createElement(name); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
const komma = (x) => String(x).replace(".", ",");

const speicher = N.speicherOeffnen();
const stand = N.leseStand(speicher);
const cfg = N.leseEinstellung(speicher, stand);
const merke = (teil) => { Object.assign(cfg, teil); N.schreibeEinstellung(speicher, teil); };
const reduziert = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Die Runde: phase „bereit“ (Startbild), „lauf“ (Runde läuft), „falsch“ (Halt nach einem Fehler), „ende“
const R = {
  phase: "bereit", satz: { vorzeichen: cfg.vorzeichen, bereich: cfg.bereich }, z: null, ergebnisse: [], punkte: 0, serie: 0,
  vorgemerkt: null, letzte: null, handle: 0, endeTimer: 0, rueckTimer: 0, zufall: Math.random, manuell: false, gedrueckt: null,
};
let teile = {};   // die Elemente der Bahn (nach jedem Zeichnen neu gesucht)

// ------------------------------------------------------------------ Klang
function klingt(n) {
  if (!cfg.klang || typeof SY === "undefined") return;
  try {
    SY.ensure();
    if (SY.ctx.state === "suspended") SY.ctx.resume();
    SY.tone(SY.master, SY.ctx.currentTime + 0.02, n.midi, 1, "piano", 0.9);   // Klavierklang in der geschriebenen Höhe
  } catch { /* kein Ton ist besser als ein Fehler */ }
}

// ------------------------------------------------------------------ Einstellungen
function zeichneWahl() {
  $("wahlZeile").textContent = N.wahlZeile(cfg);
  const vz = $("vorzeichen");
  $("vzFeld").hidden = N.VORZEICHEN_ANGEBOT.length < 2;
  vz.replaceChildren(...N.VORZEICHEN_ANGEBOT.map((v) => { const b = el("button", v === R.satz.vorzeichen ? "an" : "", N.VORZEICHEN_KNOPF[v]); b.type = "button"; b.dataset.v = v; return b; }));
  const bereich = $("bereich"), sperr = $("sperr"), gesperrt = [];
  bereich.replaceChildren(...N.BEREICHE.map((b) => {
    const satz = { vorzeichen: R.satz.vorzeichen, bereich: b }, frei = N.offen(stand, satz);
    const k = el("button", `${b === R.satz.bereich ? "an" : ""}${frei ? "" : " gesperrt"}`.trim(), N.BEREICH_KNOPF[b]);
    k.type = "button"; k.dataset.v = b; k.title = frei ? N.BEREICH_LANG[b] : `${N.BEREICH_LANG[b]}: ${N.sperrText(satz)}`;
    if (!frei) { k.disabled = true; gesperrt.push({ b, text: N.sperrText(satz) }); }
    return k;
  }));
  sperr.hidden = gesperrt.length === 0;
  sperr.replaceChildren(...gesperrt.map((g) => { const li = el("li"); li.append(el("b", null, N.BEREICH_KNOPF[g.b]), `: ${g.text}`); return li; }));
  for (const b of $("klang").querySelectorAll("button")) b.classList.toggle("an", (b.dataset.v === "an") === cfg.klang);
}

// ------------------------------------------------------------------ Merkhilfe (nur im Startbild und am Ende)
function zeichneMerkhilfe() {
  const inhalt = $("merkhilfeInhalt");
  inhalt.replaceChildren();
  const noten = N.tonvorrat(R.satz).sort((a, b) => a.platz - b.platz || a.vz - b.vz);
  const rows = Math.ceil(noten.length / 7), proZeile = Math.ceil(noten.length / rows);   // höchstens 7 Noten je Zeile: mit Kreuz und B brauchen sie Platz (zeile.js)
  const z = el("div", "mh-zeilen");
  z.innerHTML = zeilenSvg(noten, { proZeile, namen: true, beschreibung: `Die Noten dieses Sets: ${N.satzName(R.satz)}` });
  inhalt.append(el("p", "mh-kopf", `Die Noten des Sets · ${N.satzName(R.satz)}`), z);
  for (const a of N.merkhilfe(R.satz)) inhalt.append(el("p", "mh-kopf", a.titel), el("p", "mh-text", a.text));
}

// ------------------------------------------------------------------ Startbild
function zeichneStart() {
  $("startName").textContent = N.satzName(R.satz);
  $("startRang").textContent = `${N.rangText(stand, R.satz)} · ${N.fortschritt(stand, R.satz)}`;
  bauBahn([]);
  zeichneMerkhilfe();
}
function zeigePhase() {
  const p = R.phase, lauf = p === "lauf" || p === "falsch", bereit = p === "bereit", ende = p === "ende";
  $("wahl").hidden = lauf;
  $("merkhilfe").hidden = lauf;
  $("leiste").hidden = !lauf;
  $("startInfo").hidden = !bereit;
  $("bahn").hidden = ende;
  $("tempo").hidden = !lauf;
  $("antwort").hidden = !lauf;
  $("startBox").hidden = !bereit;
  $("ende").hidden = !ende;
  $("buehne").classList.toggle("ende-an", ende);
  $("buehne").classList.toggle("start-an", bereit);
  if (lauf) $("merkhilfe").open = false;
}

// ------------------------------------------------------------------ Bahn und Antworten
function bauBahn(noten) {
  $("bahn").innerHTML = bahnSvg(R.satz.bereich, noten);
  teile = { strom: $("strom"), band: $("band"), marken: $("marken"), rueck: $("rueck") };
}
function baueTasten() {
  const host = $("tasten");
  host.replaceChildren();
  for (const reihe of N.reihenFuer(R.satz)) {
    const zeile = el("div", "tasten");
    zeile.dataset.reihe = reihe;
    for (const name of N.REIHEN[reihe]) {
      if (!name) { zeile.append(el("span", "leer")); continue; }
      const b = el("button", null, name);
      b.type = "button"; b.dataset.name = name; b.setAttribute("aria-label", name);
      zeile.append(b);
    }
    host.append(zeile);
  }
}
function tastenZustand() {
  for (const b of $("tasten").querySelectorAll("button")) b.disabled = !!(R.z && R.z.pause);
}

// Strom, Band und Marken auf die Lage der Runde stellen (nur transform und Text)
function zeichneStrom() {
  const z = R.z;
  if (!z || !teile.strom) return;
  const q = reduziert() ? (v) => Math.round(v * 4) / 4 : (v) => v;   // „Bewegung reduzieren“: die Noten rücken in kleinen Schritten vor
  const x = ZIEL_X + q(z.vorn - z.beantwortet) * TAKT, vorneX = ZIEL_X + q(z.vorn) * TAKT;
  teile.strom.setAttribute("transform", `translate(${x.toFixed(2)} 0)`);
  const sichtbar = !N.fertig(z) && z.vorn <= N.STROM.takte;
  teile.band.toggleAttribute("hidden", !sichtbar); teile.marken.toggleAttribute("hidden", !sichtbar);   // SVG-Elemente haben keine Eigenschaft .hidden
  teile.band.setAttribute("transform", `translate(${vorneX.toFixed(2)} 0)`);
  teile.marken.setAttribute("transform", `translate(${vorneX.toFixed(2)} 0)`);
  $("tempo").querySelector("i").style.width = `${(100 * N.tempoAnteil(z.lesezeit)).toFixed(1)}%`;
}
function zeichneLeiste() {
  const z = R.z;
  $("stand").textContent = `${N.satzKurz(R.satz)} · Note ${Math.min(z.beantwortet + 1, N.REGELN.noten)} von ${N.REGELN.noten}`;
  $("punkte").textContent = `${R.punkte} ${R.punkte === 1 ? "Punkt" : "Punkte"}`;
  const serie = $("serie");
  serie.hidden = R.serie < N.REGELN.serieAb;
  serie.textContent = R.serie >= N.REGELN.serieAb ? ` · ${R.serie} in Folge` : "";
}

// ------------------------------------------------------------------ Uhr: requestAnimationFrame mit der Zeit des Browsers
function tick(ts) {
  R.handle = 0;
  if (R.phase !== "lauf" && R.phase !== "falsch") return;
  if (R.letzte !== null) R.z = N.schritt(R.z, Math.min((ts - R.letzte) / 1000, 0.5));
  R.letzte = ts;
  zeichneStrom();
  planen();
}
function planen() {
  const z = R.z;
  if (R.handle || R.manuell || !z || document.hidden || z.pause || z.halt || N.fertig(z) || (R.phase !== "lauf" && R.phase !== "falsch")) { if (!R.handle) R.letzte = null; return; }
  R.handle = requestAnimationFrame(tick);
}
function haltUhr() { if (R.handle) cancelAnimationFrame(R.handle); R.handle = 0; R.letzte = null; }

// ------------------------------------------------------------------ Ablauf
function starte() {
  clearTimeout(R.endeTimer); clearTimeout(R.rueckTimer);
  const noten = N.ziehen({ satz: R.satz, zufall: R.zufall, runde: N.satzStand(stand, R.satz).runden });
  R.z = N.neuerStrom({ noten });
  R.ergebnisse = []; R.punkte = 0; R.serie = 0; R.vorgemerkt = null; R.gedrueckt = null; R.phase = "lauf";
  bauBahn(noten); baueTasten(); zeigePhase(); zeichneLeiste(); zeichneStrom(); tastenZustand(); meldung("");
  pauseKnopf(false);
  R.letzte = null; planen();
}
function zurueckZumStart() {   // ✕: Abbrechen ohne Wertung – kein Rang, nichts geöffnet
  haltUhr(); clearTimeout(R.endeTimer); clearTimeout(R.rueckTimer);
  R.phase = "bereit"; R.z = null;
  zeichneWahl(); zeichneStart(); zeigePhase();
}
function meldung(text, art = "") { const r = $("rat"); r.textContent = text; r.className = `rat${art ? " " + art : ""}`; }
function tastenFarben(richtigName = null, gedrueckt = null) {
  for (const b of $("tasten").querySelectorAll("button")) {
    b.classList.toggle("richtig", b.dataset.name === richtigName);
    b.classList.toggle("falsch", b.dataset.name === gedrueckt);
  }
}

// Die vorderste ist beantwortet (richtig, oder nach dem Fehler mit dem richtigen Knopf): sie hüpft und verschwindet, die nächste rückt nach
function weiterNach() {
  const z = R.z, n = N.vorderste(z);
  const e = teile.strom.querySelector(`.platz[data-k="${z.beantwortet}"] .note`);
  if (e) e.classList.add("weg");
  klingt(n);
  R.z = N.weiter(N.halte(z, false));
  R.phase = "lauf"; R.vorgemerkt = null;
  teile.band.classList.remove("ok", "bad"); teile.marken.querySelector(".m-zeichen").textContent = ""; teile.marken.querySelector(".m-name").textContent = "";
  tastenFarben(); meldung("");
  zeichneLeiste(); zeichneStrom();
  if (N.fertig(R.z)) { clearTimeout(R.endeTimer); R.endeTimer = setTimeout(ende, 700); }
  R.letzte = null; planen();
}
function antworte(name) {
  if (R.phase !== "lauf" && R.phase !== "falsch") return;
  const z = R.z;
  if (!z || z.pause || N.fertig(z) || z.vorn > N.STROM.takte) return;   // Pause, schon fertig, oder die vorderste ist noch nicht ganz in der Bahn
  const n = N.vorderste(z);
  R.vorgemerkt = null;                                                          // ein vorgemerktes „#“ oder „-“ gilt nur für die nächste Taste
  if (R.phase === "falsch") { if (name === n.antwort) weiterNach(); return; }   // nach einem Fehler gilt nur der richtige Knopf
  if (name === n.antwort) {
    const punkte = N.punkteNote({ richtig: true, sek: z.lesezeit });
    R.ergebnisse.push({ note: n, richtig: true, punkte, sek: z.lesezeit });
    R.punkte += punkte; R.serie = N.serieNach(R.serie, true);
    teile.rueck.setAttribute("transform", `translate(${(ZIEL_X + z.vorn * TAKT).toFixed(2)} 0)`);
    teile.rueck.innerHTML = rueckSvg(R.satz.bereich, punkte);
    clearTimeout(R.rueckTimer); R.rueckTimer = setTimeout(() => { if (teile.rueck) teile.rueck.replaceChildren(); }, 950);
    weiterNach();
  } else {
    R.ergebnisse.push({ note: n, richtig: false, punkte: 0, sek: z.lesezeit });
    R.serie = 0; R.phase = "falsch"; R.z = N.halte(z, true); R.gedrueckt = name;
    teile.band.classList.remove("ok"); teile.band.classList.add("bad");
    teile.marken.querySelector(".m-zeichen").textContent = "✗"; teile.marken.querySelector(".m-name").textContent = n.name;
    tastenFarben(n.antwort, name);
    meldung(`Falsch – das ist ${n.name}. Tippe ${n.name}, dann geht es weiter.`, "bad");
    zeichneLeiste(); haltUhr();
  }
}
// ⏸ und ▶ als kleine Zeichnung (die Zeichen der Schriften sind je Gerät verschieden groß)
const PAUSE_ZEICHEN = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="3" y="2" width="3.6" height="12" rx=".6" fill="currentColor"/><rect x="9.4" y="2" width="3.6" height="12" rx=".6" fill="currentColor"/></svg>';
const WEITER_ZEICHEN = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 2 L13.5 8 L4 14 Z" fill="currentColor"/></svg>';
function pauseKnopf(an) {
  const b = $("pauseBtn");
  b.innerHTML = an ? WEITER_ZEICHEN : PAUSE_ZEICHEN;
  b.setAttribute("aria-label", an ? "Weiter" : "Pause"); b.title = an ? "Weiter: die Bahn läuft wieder" : "Pause: hält die Bahn an"; b.setAttribute("aria-pressed", String(an));
}
function pause() {
  if ((R.phase !== "lauf" && R.phase !== "falsch") || !R.z || N.fertig(R.z)) return;
  R.z = N.pausiere(R.z, !R.z.pause);
  const an = R.z.pause;
  pauseKnopf(an);
  tastenZustand();
  if (an) { haltUhr(); meldung("Pause – tippe ▶, dann läuft die Bahn weiter."); }
  else { meldung(R.phase === "falsch" ? `Falsch – das ist ${N.vorderste(R.z).name}. Tippe ${N.vorderste(R.z).name}, dann geht es weiter.` : "", R.phase === "falsch" ? "bad" : ""); R.letzte = null; planen(); }
}

// Das Ende: auswerten, merken, anzeigen
function ende() {
  haltUhr();
  const a = N.rundeAuswerten(R.ergebnisse), satz = R.satz;
  const m = N.merkeRunde(stand, satz, a);
  N.schreibeStand(speicher, stand);
  R.phase = "ende"; R.z = null;
  $("ePunkte").textContent = a.punkte;
  $("eVon").textContent = `von ${a.hoechstens}`;
  $("eText").textContent = `${a.richtig} von ${a.n} richtig${a.serie >= N.REGELN.serieAb ? ` · längste Serie: ${a.serie} in Folge` : ""}`;
  $("eAuf").textContent = `Antworten ${a.antwortPunkte} von ${a.antwortHoechstens} · Tempo ${a.tempoPunkte} von ${a.tempoHoechstens}`;
  $("eRegelText").textContent = `Tempo: voll bis ${komma(N.REGELN.tempoVoll)} s, ab ${komma(N.REGELN.tempoNull)} s keine · So zählt es ›`;
  $("eRang").textContent = `Rang dieser Runde: ${a.rang ? N.RANG_NAMEN[a.rang] : "noch keiner"}`;
  $("eFort").textContent = N.fortschritt(stand, satz);
  const neu = [];
  if (m.neu.length) neu.push(`Neu erreicht: ${m.neu.map((r) => N.RANG_NAMEN[r]).join(" und ")}`);
  if (m.geoeffnet) neu.push(`Neu geöffnet: ${N.satzKurz(m.geoeffnet)}`);
  $("eNeu").hidden = neu.length === 0; $("eNeu").textContent = neu.join(" · ");
  const sass = $("eSass"), noch = $("eNoch");
  sass.hidden = a.sassNamen.length === 0;
  sass.replaceChildren(el("b", "gut", "✓ Das saß:"), ` ${a.sassNamen.join(" · ")}`);
  noch.hidden = a.nochNicht.length === 0;
  const zeigen = a.nochNicht.slice(0, 8);
  noch.replaceChildren(el("b", "noch", "✗ Das noch nicht:"), a.nochNicht.length > zeigen.length ? ` (die ersten ${zeigen.length} von ${a.nochNicht.length})` : "");
  $("eNochZeile").innerHTML = zeigen.length ? zeilenSvg(zeigen, { proZeile: 8, namen: true, beschreibung: "Diese Noten saßen noch nicht" }) : "";
  const weiter = N.naechstesSatz(stand, satz);
  $("naechsteBtn").hidden = N.satzKey(weiter) === N.satzKey(satz);
  $("naechsteBtn").textContent = "Nächstes Set ▶";
  $("naechsteBtn").title = `Weiter mit: ${N.satzName(weiter)}`;
  zeichneWahl(); zeichneMerkhilfe(); zeigePhase();
}

// ------------------------------------------------------------------ Bedienung
function waehleBereich(bereich) {
  if (!N.BEREICHE.includes(bereich) || !N.offen(stand, { vorzeichen: R.satz.vorzeichen, bereich })) return;
  R.satz = { ...R.satz, bereich }; merke({ bereich });
  zeichneWahl(); zeichneStart();
}
function waehleVorzeichen(v) {
  if (!N.VORZEICHEN_ANGEBOT.includes(v)) return;
  const bereich = N.offen(stand, { vorzeichen: v, bereich: R.satz.bereich }) ? R.satz.bereich : N.VORGABE.bereich;
  R.satz = { vorzeichen: v, bereich }; merke({ vorzeichen: v, bereich });
  zeichneWahl(); zeichneStart();
}
function verdrahte() {
  $("bereich").addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (b && !b.disabled) waehleBereich(b.dataset.v); });
  $("vorzeichen").addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (b) waehleVorzeichen(b.dataset.v); });
  $("klang").addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (b) { merke({ klang: b.dataset.v === "an" }); zeichneWahl(); } });
  $("tasten").addEventListener("click", (e) => { const b = e.target.closest("button[data-name]"); if (b && !b.disabled) antworte(b.dataset.name); });
  $("startBtn").addEventListener("click", starte);
  $("nochmalBtn").addEventListener("click", starte);
  $("naechsteBtn").addEventListener("click", () => {
    const n = N.naechstesSatz(stand, R.satz);
    R.satz = n; merke({ vorzeichen: n.vorzeichen, bereich: n.bereich }); R.phase = "bereit";
    zeichneWahl(); zeichneStart(); zeigePhase();
  });
  $("pauseBtn").addEventListener("click", pause);
  $("abbrBtn").addEventListener("click", zurueckZumStart);
  // Tasten: Buchstaben nennen den Stammton (im Set „Kreuz“ oder „B“ genügt der Buchstabe, bei „gemischt“ kommt das Vorzeichen zuerst), P hält an, Enter oder Leertaste startet
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (R.phase === "lauf" || R.phase === "falsch") {
      if (e.key === "p" || e.key === "P") { e.preventDefault(); pause(); return; }
      const t = N.tasteAntwort(R.satz, e.key, e.shiftKey, R.vorgemerkt);
      const davor = R.vorgemerkt;
      R.vorgemerkt = t.vorgemerkt;
      if (t.antwort) { e.preventDefault(); antworte(t.antwort); }
      else if (R.phase === "lauf" && (t.vorgemerkt || davor)) { e.preventDefault(); meldung(t.vorgemerkt ? `${t.vorgemerkt === "kreuz" ? "Kreuz" : "B"} gewählt – jetzt den Buchstaben tippen.` : ""); }   // „#“ oder „-“ zuerst, dann der Buchstabe (bei „gemischt“)
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && (R.phase === "bereit" || R.phase === "ende") && !/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)) { e.preventDefault(); starte(); }
  });
  // Ist die Seite nicht sichtbar (anderer Tab, Bildschirm aus), steht der Strom samt Uhr
  document.addEventListener("visibilitychange", () => { if (document.hidden) haltUhr(); else { R.letzte = null; planen(); } });
}

// ------------------------------------------------------------------ Start
verdrahte();
zeichneWahl(); zeichneStart(); zeigePhase();
// zum Nachsehen in der Konsole und für tools/layout-pruefen.cjs (die Uhr lässt sich anhalten und von Hand vorspulen)
globalThis.VKN = {
  get runde() { return R; },
  setze(satz) { R.satz = satz; Object.assign(cfg, satz); zeichneWahl(); zeichneStart(); zeigePhase(); },
  starte,
  antworte,
  vorderste: () => (R.z ? N.vorderste(R.z) : null),
  halteUhr() { R.manuell = true; haltUhr(); },
  spule(sek) { if (R.z) { R.z = N.schritt(R.z, sek); zeichneStrom(); } },
  ende,
};
