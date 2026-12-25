// Notenlesetrainer: die Seite – Startbild, Lernrunde, Challenge, Ende, „Meine Noten“ (Konzept konzept/erledigt/notenlesen.md, Abschnitte 3 bis 8; Stufen 1 bis 6).
// Alle Regeln – Töne und Plätze, Ziehen, Punkte, Ränge, Strom, Freischalten, Merkhilfe – stehen in ../js/notenlesen.js (ohne Browser geprüft), das Zeichnen in
// zeile.js (SVG als Text); hier nur Tippen und der Ablauf: Start, Strom mit der Uhr des Browsers, Antworten, Fehler-Halt (Lernrunde), Fehler-Satz und „Fine.“
// (Challenge), Pause, Ende; die Karte „Meine Noten“ und „Stand zurücksetzen“ (Stufe 5). Alles gibt es im Violin- und im Bassschlüssel (Stufe 6); der gewählte Schlüssel
// steckt im Set (`R.satz.schluessel`, nur beim Bass). Gemerkt wird alles unter `vk.lesen`: die Wahl (Schlüssel, Bereich, Klang), je Set der Stand mit den Rängen und dem Bestwert der
// Challenge und der Stand je Note, beides je Schlüssel getrennt; ist der Speicher gesperrt, gilt der Stand bis zum Neuladen.
/* global SY */
import * as N from "../js/notenlesen.js?v=ebf94c5a";
import * as A from "../js/abzeichen.js?v=ebf94c5a";
import { medailleEl } from "../js/medaille.js?v=ebf94c5a";
import { bahnSvg, platzSvg, zeilenSvg, rueckSvg, karteGruppenSvg, MARKEN_ZEICHEN, ZIEL_X, TAKT } from "./zeile.js?v=ebf94c5a";

const $ = (id) => document.getElementById(id);
const el = (name, klasse, text) => { const e = document.createElement(name); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
const komma = (x) => String(x).replace(".", ",");

const speicher = N.speicherOeffnen();
const stand = A.lesenOeffnen(speicher);   // trägt Ränge aus Stufe 1 bis 3 nach und liefert den Stand mit den Rängen beider Seiten
// `?schluessel=bass` (Knöpfe der Startseite, Links der Abzeichen-Seite) wählt den Schlüssel, merkt ihn und verschwindet aus der Adresse
const ausAdresse = N.adresseSchluessel(location.href);
if (ausAdresse) {
  if (ausAdresse.schluessel) N.schreibeEinstellung(speicher, { schluessel: ausAdresse.schluessel });
  try { history.replaceState(history.state, "", ausAdresse.adresse); } catch { /* ohne Verlauf bleibt die Adresse stehen */ }
}
const cfg = N.leseEinstellung(speicher, stand);
const merke = (teil) => { Object.assign(cfg, teil); N.schreibeEinstellung(speicher, teil); };
let wunsch = N.leseBereichWunsch(speicher);   // der selbst gewählte Bereich; `R.satz.bereich` ist davon die Anzeige (Kernoktave, solange er im Set zu ist)
const reduziert = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Die Runde: phase „bereit“ (Startbild), „lauf“ (Runde läuft), „falsch“ (Halt nach einem Fehler, nur Lernrunde), „fine“ (Ende der Challenge: die Bahn bleibt stehen),
// „ende“ (Ende der Lernrunde); `modus` „lern“ oder „challenge“
const R = {
  phase: "bereit", modus: "lern", satz: N.mitSchluessel({ vorzeichen: cfg.vorzeichen, bereich: cfg.bereich }, cfg.schluessel), z: null, ergebnisse: [], punkte: 0, serie: 0, gezeichnet: 0,
  vorgemerkt: null, letzte: null, handle: 0, endeTimer: 0, rueckTimer: 0, blitzTimer: 0, accelTimer: 0, zufall: Math.random, manuell: false, gedrueckt: null, gelernt: false,
};
let ansicht = "start";   // „start“ (Startbild, Runde, Ende) oder „karte“ (Meine Noten, nur vom Startbild aus)
const imSpiel = () => R.phase === "lauf" || R.phase === "falsch";
const challenge = () => R.modus === "challenge";
const schluessel = () => N.schluesselVon(R.satz);   // „violin“ oder „bass“: der Schlüssel des gewählten Sets
let teile = {};   // die Elemente der Bahn (nach jedem Zeichnen neu gesucht)

// ------------------------------------------------------------------ Klang
function klingt(n) {
  if (!cfg.klang || typeof SY === "undefined") return;
  try {
    SY.ensure();
    if (SY.ctx.state === "suspended") SY.ctx.resume();
    // in der geschriebenen Höhe; im Bassschlüssel mit dem Bass-Klang (Obertöne, wie beim E-Bass im Lagentrainer) – tiefe reine Töne gibt ein Handylautsprecher kaum wieder
    SY.tone(SY.master, SY.ctx.currentTime + 0.02, n.midi, 1, N.schluesselVon(n) === "bass" ? "bass" : "piano", 0.9);
  } catch { /* kein Ton ist besser als ein Fehler */ }
}

// ------------------------------------------------------------------ Einstellungen
function zeichneWahl() {
  $("wahlZeile").textContent = N.wahlZeile(cfg);
  $("schluessel").replaceChildren(...N.SCHLUESSEL.map((s) => { const b = el("button", s === schluessel() ? "an" : "", N.SCHLUESSEL_KNOPF[s]); b.type = "button"; b.dataset.v = s; b.title = N.SCHLUESSEL_NAMEN[s]; return b; }));
  const vz = $("vorzeichen");
  $("vzFeld").hidden = N.VORZEICHEN_ANGEBOT.length < 2;
  vz.replaceChildren(...N.VORZEICHEN_ANGEBOT.map((v) => { const b = el("button", v === R.satz.vorzeichen ? "an" : "", N.VORZEICHEN_KNOPF[v]); b.type = "button"; b.dataset.v = v; return b; }));
  const bereich = $("bereich"), sperr = $("sperr"), gesperrt = [];
  bereich.replaceChildren(...N.BEREICHE.map((b) => {
    const satz = { ...R.satz, bereich: b }, frei = N.offen(stand, satz);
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
// Die Medaille eines Sets und alles, was die Seite über sie weiß (Rang, Fortschritt, Bestwert): aus `abzeichen.js`
const kontext = () => A.lesenKontext(speicher, stand);
const feldVon = (satz) => A.lesenAlle(kontext(), N.schluesselVon(satz)).find((x) => N.satzKey(x.satz) === N.satzKey(satz));
function zeichneStart() {
  $("startName").textContent = N.satzName(R.satz);
  $("startMedaille").replaceChildren(medailleEl(feldVon(R.satz).m, { basis: "../", ohneLink: true }));   // der Rang als Medaille, in der Sprechblase der Fortschritt
  $("startRang").textContent = N.fortschritt(stand, R.satz);
  $("startBest").textContent = `⚡ ${N.bestwertText(stand, R.satz)}`;
  bauBahn([]);
  zeichneMerkhilfe();
  zeichneUebersicht();
}

// ------------------------------------------------------------------ Übersicht der Sets (6.2): 4 × 4 mit Medaille und Bestwert der Challenge, ein Tipp wählt ein offenes Set
function zeichneUebersicht() {
  const u = A.lesenUebersicht(kontext(), schluessel()), t = el("table", "ue-tab");
  const imBass = schluessel() === "bass" ? ` im ${N.SCHLUESSEL_NAMEN.bass}` : "";
  const kopf = el("tr"), korpus = el("tbody");
  t.createCaption().textContent = `Alle Sets${imBass}: Zeilen Vorzeichen, Spalten Bereich`; t.caption.className = "nur-lesen";
  kopf.append(el("td"));
  for (const b of N.BEREICHE) { const th = el("th", null, N.BEREICH_KNOPF[b]); th.scope = "col"; kopf.append(th); }
  t.createTHead().append(kopf);
  let mitRang = 0;
  for (const zeile of u) {
    const tr = el("tr"), th = el("th", null, N.VORZEICHEN_NAMEN[zeile.vorzeichen]);
    th.scope = "row"; tr.append(th);
    for (const f of zeile.felder) {
      const td = el("td"), b = el("button", `ue-feld${f.offen ? "" : " gesperrt"}${N.satzKey(f.satz) === N.satzKey(R.satz) ? " an" : ""}`);
      b.type = "button"; b.dataset.v = f.satz.vorzeichen; b.dataset.b = f.satz.bereich;
      const best = f.challenge ? `${f.challenge.noten} ${f.challenge.noten === 1 ? "Note" : "Noten"}` : "";
      b.setAttribute("aria-label", `${N.satzName(f.satz)}: ${f.m.rang ? N.RANG_NAMEN[f.m.rang] : f.offen ? "noch kein Rang" : "noch gesperrt"}${best ? `, Challenge-Bestwert ${best}` : ""}${f.offen ? "" : `, ${f.sperr}`}`);
      if (f.offen) b.setAttribute("aria-pressed", String(N.satzKey(f.satz) === N.satzKey(R.satz)));
      else b.setAttribute("aria-disabled", "true");
      if (f.m.rang) mitRang++;
      if (f.offen) b.append(medailleEl(f.m, { bild: true })); else b.append(el("span", "ue-leer"));
      b.append(el("span", "ue-best", f.challenge ? `⚡ ${f.challenge.noten}` : ""));
      td.append(b); tr.append(td);
    }
    korpus.append(tr);
  }
  t.append(korpus);
  $("uebersichtInhalt").replaceChildren(
    el("p", "ue-text", `${mitRang} von 16 Sets${imBass} mit Medaille. Tippe auf ein Feld, um das Set zu wählen; unter der Medaille steht der Bestwert der Challenge (⚡).`), t,
    Object.assign(el("p", "ue-hinweis"), { id: "ueHinweis", role: "status" }));
}
function uebersichtTippen(e) {
  const b = e.target.closest("button.ue-feld");
  if (!b) return;
  const satz = N.mitSchluessel({ vorzeichen: b.dataset.v, bereich: b.dataset.b }, schluessel());
  if (!N.offen(stand, satz)) { $("ueHinweis").textContent = `${N.satzKurz(satz)}: ${N.sperrText(satz)}.`; return; }
  R.satz = satz; wunsch = satz.bereich; merke({ vorzeichen: satz.vorzeichen, bereich: satz.bereich });
  zeichneWahl(); zeichneStart(); $("uebersicht").open = false;
}
function zeigePhase() {
  const p = R.phase, lauf = p === "lauf" || p === "falsch", fine = p === "fine", bereit = p === "bereit", ende = p === "ende", karte = ansicht === "karte";
  $("karteAnsicht").hidden = !karte;
  $("buehne").hidden = karte;
  $("wahl").hidden = lauf || fine || karte;
  $("merkhilfe").hidden = lauf || fine || karte;
  $("uebersicht").hidden = !bereit || karte;
  $("leiste").hidden = !(lauf || fine);
  $("leiste").querySelector(".steuer").hidden = fine;
  $("startInfo").hidden = !bereit;
  $("bahn").hidden = ende;
  $("tempo").hidden = !(lauf && !challenge());   // der Zeitbonus gehört der Lernrunde; in der Challenge ist das Tempo der Gegner
  $("antwort").hidden = !lauf;
  $("startBox").hidden = !bereit;
  $("fine").hidden = !fine;
  $("ende").hidden = !ende;
  $("buehne").classList.toggle("ende-an", ende);
  $("buehne").classList.toggle("start-an", bereit);
  if (lauf || fine) $("merkhilfe").open = false;
  if (!bereit) $("uebersicht").open = false;
}

// ------------------------------------------------------------------ Bahn und Antworten
function bauBahn(noten, { tempo = false } = {}) {
  $("bahn").innerHTML = bahnSvg(R.satz.bereich, noten, { tempo, schluessel: schluessel() }) + `<button type="button" class="decke" id="decke" hidden>Pause<small>weiter mit ▶</small></button>`;   // die Decke der Pause (Challenge, E-15)
  teile = { strom: $("strom"), band: $("band"), marken: $("marken"), rueck: $("rueck") };
  $("decke").addEventListener("click", pause);
  R.gezeichnet = noten.length;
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
  const sichtbar = N.bandSichtbar(z);
  teile.band.toggleAttribute("hidden", !sichtbar); teile.marken.toggleAttribute("hidden", !sichtbar);   // SVG-Elemente haben keine Eigenschaft .hidden
  teile.band.setAttribute("transform", `translate(${vorneX.toFixed(2)} 0)`);
  teile.marken.setAttribute("transform", `translate(${vorneX.toFixed(2)} 0)`);
  $("tempo").querySelector("i").style.width = `${(100 * N.tempoAnteil(z.lesezeit)).toFixed(1)}%`;
}
function zeichneLeiste() {
  const z = R.z;
  const serie = $("serie");
  if (challenge()) {   // Wert = Zahl der richtig benannten Noten; das Tempo steht über der Notenzeile
    $("stand").textContent = `${N.satzKurz(R.satz)} · Challenge`;
    $("punkte").textContent = `${z.richtig} ${z.richtig === 1 ? "Note" : "Noten"}`;
    serie.hidden = true; serie.textContent = "";
    return;
  }
  $("stand").textContent = `${N.satzKurz(R.satz)} · Note ${Math.min(z.beantwortet + 1, N.REGELN.noten)} von ${N.REGELN.noten}`;
  $("punkte").textContent = `${R.punkte} ${R.punkte === 1 ? "Punkt" : "Punkte"}`;
  serie.hidden = R.serie < N.REGELN.serieAb;
  serie.textContent = R.serie >= N.REGELN.serieAb ? ` · ${R.serie} in Folge` : "";
}

// ------------------------------------------------------------------ Uhr: requestAnimationFrame mit der Zeit des Browsers
function tick(ts) {
  R.handle = 0;
  if (!imSpiel()) return;
  const u = N.uhrSchritt(R.z, R.letzte, ts, { sichtbar: !document.hidden });   // eine unsichtbare Seite hält die Uhr (rein und getestet)
  R.z = u.z; R.letzte = u.letzte;
  zeichneStrom();
  if (R.z.aus) { fine(); return; }   // Challenge: die vorderste Note ist an der Ziellinie angekommen
  planen();
}
function planen() {
  const z = R.z;
  if (R.handle || R.manuell || !z || document.hidden || z.pause || z.halt || z.aus || N.fertig(z) || !imSpiel()) { if (!R.handle) R.letzte = null; return; }
  R.handle = requestAnimationFrame(tick);
}
function haltUhr() { if (R.handle) cancelAnimationFrame(R.handle); R.handle = 0; R.letzte = null; }

// ------------------------------------------------------------------ Ablauf
function zeitgeberLoeschen() { for (const t of ["endeTimer", "rueckTimer", "blitzTimer", "accelTimer"]) { clearTimeout(R[t]); R[t] = 0; } }
function starte(modus = "lern") {
  zeitgeberLoeschen();
  R.modus = modus === "challenge" ? "challenge" : "lern";
  let noten;
  if (challenge()) { R.z = N.neueChallenge({ satz: R.satz, zufall: R.zufall }); noten = R.z.noten; }   // zufällig, endlos: der Strom füllt sich nach
  else { noten = N.ziehen({ satz: R.satz, zufall: R.zufall, runde: N.satzStand(stand, R.satz).runden, gewicht: N.gewichtAus(stand) }); R.z = N.neuerStrom({ noten }); }   // Unsicheres kommt öfter (Stufe 5); die Challenge bleibt reiner Zufall
  R.ergebnisse = []; R.punkte = 0; R.serie = 0; R.vorgemerkt = null; R.gedrueckt = null; R.gelernt = false; R.phase = "lauf";
  bauBahn(noten, { tempo: challenge() }); baueTasten(); zeigePhase(); zeichneLeiste(); zeichneStrom(); tastenZustand(); meldung("");
  if (challenge()) tempoText(N.tempoNach(0));
  pauseKnopf(false); $("decke").hidden = true;
  R.letzte = null; planen();
}
function zurueckZumStart() {   // ✕: Abbrechen ohne Wertung – kein Rang, nichts geöffnet, kein Bestwert
  haltUhr(); zeitgeberLoeschen();
  R.phase = "bereit"; R.z = null;
  zeichneWahl(); zeichneStart(); zeigePhase();
}
// Die Tempoangabe über der Notenzeile (Challenge); `accel` zeigt kurz „accel. →“ davor
function tempoText(t, accel = false) {
  const name = $("tempoName"), a = $("accel");
  if (!name) return;
  name.textContent = N.tempoAngabe(t);
  clearTimeout(R.accelTimer);
  a.textContent = accel ? "accel." : "";
  if (accel) R.accelTimer = setTimeout(() => { a.textContent = ""; }, 1800);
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
  if (challenge()) return antworteChallenge(name, z, n);
  if (R.phase === "falsch") { if (name === n.antwort) weiterNach(); return; }   // nach einem Fehler gilt nur der richtige Knopf
  if (name === n.antwort) {
    const punkte = N.punkteNote({ richtig: true, sek: z.lesezeit });
    R.ergebnisse.push({ note: n, richtig: true, punkte, sek: z.lesezeit });
    R.punkte += punkte; R.serie = N.serieNach(R.serie, true);
    teile.rueck.setAttribute("transform", `translate(${(ZIEL_X + z.vorn * TAKT).toFixed(2)} 0)`);
    teile.rueck.innerHTML = rueckSvg(R.satz.bereich, punkte, false, schluessel());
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
// Challenge (Abschnitt 5): richtig – die Note hüpft, die nächste rückt nach, nach je 10 wechselt das Tempo („accel.“); falsch – die Note bleibt (ohne Namen, ohne Hilfe),
// der Strom macht einen Satz um einen halben Takt nach vorn, und ist weniger als ein halber Takt übrig, ist das Spiel aus
function antworteChallenge(name, z, n) {
  if (name === n.antwort) {
    const e = teile.strom.querySelector(`.platz[data-k="${z.beantwortet}"] .note`);
    if (e) e.classList.add("weg");
    klingt(n);
    teile.rueck.setAttribute("transform", `translate(${(ZIEL_X + z.vorn * TAKT).toFixed(2)} 0)`);
    teile.rueck.innerHTML = rueckSvg(R.satz.bereich, null, true, schluessel());
    clearTimeout(R.rueckTimer); R.rueckTimer = setTimeout(() => { if (teile.rueck) teile.rueck.replaceChildren(); }, 950);
    clearTimeout(R.blitzTimer); teile.band.classList.remove("bad"); tastenFarben();
    const eintrag = N.antwortEintrag(z, true); if (eintrag) R.ergebnisse.push(eintrag);   // für den Stand je Note: richtig nur, wenn der erste Tipp stimmte
    const r = N.challengeRichtig(z, R.satz, R.zufall);
    R.z = r.z;
    for (let k = R.gezeichnet; k < r.z.beantwortet + r.z.noten.length; k++) { teile.strom.insertAdjacentHTML("beforeend", platzSvg(r.z.noten[k - r.z.beantwortet], k, R.satz.bereich, true)); R.gezeichnet = k + 1; }
    for (const alt of teile.strom.querySelectorAll("[data-k]")) if (Number(alt.dataset.k) < r.z.beantwortet - 1) alt.remove();   // was links vom Schlüssel verschwunden ist
    if (r.wechsel) tempoText(r.tempo, true);
    meldung("");
    zeichneLeiste(); zeichneStrom();
    R.letzte = null; planen();
    return;
  }
  const fehler = N.antwortEintrag(z, false); if (fehler) R.ergebnisse.push(fehler);   // der erste Fehler an dieser Note zählt einmal
  R.z = N.challengeFalsch(z); R.serie = 0;
  tastenFarben(null, name);
  teile.band.classList.add("bad"); teile.marken.querySelector(".m-zeichen").textContent = "✗";
  clearTimeout(R.blitzTimer);
  R.blitzTimer = setTimeout(() => { teile.band.classList.remove("bad"); teile.marken.querySelector(".m-zeichen").textContent = ""; tastenFarben(); meldung(""); }, 700);
  if (R.z.aus) { zeichneStrom(); fine(); return; }
  meldung("Falsch – der Strom ist einen halben Takt vorgerückt.", "bad");
  zeichneLeiste(); zeichneStrom();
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
  if (!imSpiel() || !R.z || N.fertig(R.z) || R.z.aus) return;
  R.z = N.pausiere(R.z, !R.z.pause);
  const an = R.z.pause;
  pauseKnopf(an);
  tastenZustand();
  $("decke").hidden = !(an && challenge());   // in der Challenge ist die Bahn in der Pause zugedeckt, damit niemand in Ruhe vorausliest (E-15)
  if (an) { haltUhr(); meldung(challenge() ? "" : "Pause – tippe ▶, dann läuft die Bahn weiter."); }   // in der Challenge sagt es die Decke über der Bahn
  else { meldung(R.phase === "falsch" && !challenge() ? `Falsch – das ist ${N.vorderste(R.z).name}. Tippe ${N.vorderste(R.z).name}, dann geht es weiter.` : "", R.phase === "falsch" ? "bad" : ""); R.letzte = null; planen(); }
}

// Das Ende der Challenge: „Fine.“ über der Bahn, die angekommene Note zeigt ihren Namen, darunter das Ergebnis; der Bestwert des Sets wird gemerkt (nur eine fertige,
// nie eine abgebrochene Challenge, und nur mit mindestens einer richtigen Note)
function fine() {
  haltUhr(); zeitgeberLoeschen();
  const z = R.z, n = N.vorderste(z), t = N.tempoNach(z.richtig);
  R.phase = "fine";
  teile.band.classList.remove("ok"); teile.band.classList.add("bad");
  teile.marken.querySelector(".m-zeichen").textContent = "✗"; teile.marken.querySelector(".m-name").textContent = n.name;
  teile.rueck.replaceChildren();
  const name = $("tempoName"); name.textContent = "Fine."; name.classList.add("fine-text"); $("accel").textContent = "";
  const m = N.merkeChallenge(stand, R.satz, { noten: z.richtig, npm: t.npm });
  if (!R.gelernt) { R.gelernt = true; N.lerne(stand, R.ergebnisse); }   // die Challenge zählt für den Stand je Note mit (Abschnitt 8)
  N.schreibeStand(speicher, stand);
  $("fZahl").textContent = z.richtig; $("fNoten").textContent = z.richtig === 1 ? "Note" : "Noten";
  $("fText").textContent = `bis ins ${N.tempoEnde(t.npm)}`;
  const c = N.satzStand(stand, R.satz).challenge;
  $("fBest").textContent = m.neu ? `neuer Bestwert!${m.bisher ? ` Bisher: ${m.bisher.noten} ${m.bisher.noten === 1 ? "Note" : "Noten"}.` : ""}`
    : c ? `Bestwert: ${N.challengeText(c)} · ${N.datumKurz(c.datum)}` : "Noch kein Bestwert – dafür braucht es mindestens eine richtige Note.";
  $("fBest").classList.toggle("neu", m.neu);
  zeichneLeiste(); zeigePhase();
}

// Das Ende: auswerten, merken, anzeigen
function ende() {
  haltUhr();
  const a = N.rundeAuswerten(R.ergebnisse), satz = R.satz, jetzt = new Date();
  const m = N.merkeRunde(stand, satz, a, N.datumZeit(jetzt));
  if (!R.gelernt) { R.gelernt = true; N.lerne(stand, R.ergebnisse); }   // der Stand je Note: jede Antwort der Runde, richtig oder falsch
  N.schreibeStand(speicher, stand);
  const medaillen = A.lesenGespielt(speicher, { ...satz, rang: a.rang }, jetzt);   // der Rang der Runde geht in die Medaille des Sets ein (höher schließt niedriger ein)
  R.phase = "ende"; R.z = null;
  $("ePunkte").textContent = a.punkte;
  $("eVon").textContent = `von ${a.hoechstens}`;
  $("eText").textContent = `${a.richtig} von ${a.n} richtig${a.serie >= N.REGELN.serieAb ? ` · längste Serie: ${a.serie} in Folge` : ""}`;
  $("eAuf").textContent = `Antworten ${a.antwortPunkte} von ${a.antwortHoechstens} · Tempo ${a.tempoPunkte} von ${a.tempoHoechstens}`;
  $("eRegelText").textContent = `Tempo: voll bis ${komma(N.REGELN.tempoVoll)} s, ab ${komma(N.REGELN.tempoNull)} s keine · So zählt es ›`;
  $("eRang").textContent = `Rang dieser Runde: ${a.rang ? N.RANG_NAMEN[a.rang] : "noch keiner"}`;
  $("eFort").textContent = N.fortschritt(stand, satz);
  $("eMedaille").replaceChildren(medailleEl(feldVon(satz).m, { neu: medaillen.length > 0, basis: "../", ohneLink: true }));   // der Rang als Medaille, „neu“, wenn diese Runde ihn gebracht hat
  const neu = [...A.meldungen(medaillen)];   // „🏅 Neues Abzeichen: Notenlesen · Kreuz · Kernoktave – Silber“
  if (m.geoeffnet) neu.push(`Neu geöffnet: ${N.satzKurz(m.geoeffnet)}`);
  $("eNeu").hidden = neu.length === 0; $("eNeu").textContent = neu.join("\n");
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

// ------------------------------------------------------------------ Meine Noten (Stufe 5, Abschnitt 8): alle 52 Noten mit ihrem Stand, nur zum Ansehen
// Die Noten sind dieselben schwarzen bzw. weißen wie auf der Bahn; der Stand steht nur in den Zeichen darunter – Scheibe mit ✓ (sitzt), ~ (geht), ! (unsicher), leerer Ring (neu).
// Gezeichnet wird in `zeile.js` (SVG als Text, ohne Browser geprüft); hier die Größe in px: so breit wie der Platz (mindestens 20 px je Note, sonst bricht die Zeile um) und nie höher
// als das Bild – quer müssen alle drei Zeilen ohne Scrollen untereinander passen.
const KARTE_NAMEN = { ohne: "ohne Vorzeichen", kreuz: "mit Kreuz", b: "mit B" };
const KARTE_KURZ = { ohne: "ohne", kreuz: "Kreuz", b: "B" };   // quer steht die Beschriftung links neben der Zeile und bleibt einzeilig
const quer = () => matchMedia("(max-height: 500px) and (min-width: 600px)").matches;   // wie in lesen.css: die Beschriftung steht dann links neben der Zeile (64 px und 8 px Luft)
function zeichneKarte() {
  const box = $("karte"), px = (Math.floor(box.getBoundingClientRect().width) || 340) - (quer() ? 52 : 0), standVon = (n) => N.standAn(stand, n);
  const karten = N.karteNoten(schluessel()), noten = karten.map((g) => g.noten), imBass = schluessel() === "bass";
  const name = (i) => `Meine Noten ${imBass ? `im ${N.SCHLUESSEL_NAMEN.bass} ` : ""}${KARTE_NAMEN[karten[i].vorzeichen]}`;
  $("karteZeile").textContent = `${imBass ? `${N.SCHLUESSEL_NAMEN.bass} · ` : ""}${N.sitzenText(N.zaehleStand(stand, noten.flat()))}`;
  const zeichne = (umbruch) => {   // eine Fassung der Karte: die SVGs je Gruppe, Größe noch offen
    const alle = karteGruppenSvg(noten, standVon, { px: px - 8, umbruch, name });   // 8 px: Rand und Polster des Blatts
    box.innerHTML = karten.map((g, i) => `<div class="k-gruppe" data-v="${g.vorzeichen}"><span class="k-label"><span class="k-lang">${KARTE_NAMEN[g.vorzeichen]}</span><span class="k-kurz">${KARTE_KURZ[g.vorzeichen]}</span></span><div class="k-blatt">${alle[i].map((z) => z.svg).join("")}</div></div>`).join("");
    const svgs = [...box.querySelectorAll(".k-gruppe")].map((k) => [...k.querySelectorAll("svg")]);
    for (const reihe of svgs) for (const svg of reihe) { svg.style.width = "0"; svg.style.height = "0"; }
    return { alle, svgs, zeilen: alle.reduce((a, z) => a + z.length, 0) };
  };
  zeichneLegende();
  // Größe in px: jede Gruppe auf die ganze Breite (die Zeilen einer Gruppe im selben Maßstab), alle zusammen höchstens so hoch, dass sie ins Bild passen
  let f1 = zeichne(!quer());
  const kopf = document.querySelector(".kopf").getBoundingClientRect().height, main = document.querySelector("main");
  // was neben den Zeilen noch Platz hat; quer steht links die Spalte mit „Zurück“ und der Legende (höher als die Zeilen mit Höhe 0), also zählt dort nur, was unter der Karte bleibt
  const unten = [$("karteAnsicht"), main].reduce((u, e) => u + parseFloat(getComputedStyle(e).paddingBottom) + parseFloat(getComputedStyle(e).borderBottomWidth), 0);
  const boxR = box.getBoundingClientRect(), fest = [...box.querySelectorAll(".k-gruppe")].reduce((a, k) => a + k.querySelector(".k-blatt").getBoundingClientRect().height + parseFloat(getComputedStyle(k).marginBottom), 0);   // quer steht die Beschriftung neben dem Blatt: nur das Blatt kostet Höhe
  const rest0 = quer() ? window.innerHeight - boxR.top - fest - unten - 2 : window.innerHeight - kopf - main.getBoundingClientRect().height - 2;
  const plan = (v) => {   // Maßstab je Gruppe (px je Einheit), der Verkleinerungsfaktor für die Höhe und der kleinste Maßstab, der dabei herauskommt
    const maße = v.alle.map((zeilen) => (px - 8) / zeilen[0].w), rest = rest0 - 2 * (v.zeilen - f1.zeilen);   // je weitere Zeile 2 px Abstand im Blatt
    const hoch = v.alle.reduce((a, zeilen, i) => a + zeilen.reduce((b, z) => b + z.h * maße[i], 0), 0);
    const f = Math.max(0.3, Math.min(1, rest / hoch));
    return { v, maße, f, klein: Math.min(...maße) * f };
  };
  let p = plan(f1);
  if (!quer()) {   // Hochkant: bleibt Höhe übrig, sind Kreuz und B nicht kleiner als „ohne“ – dann alle drei in zwei Zeilen im selben Maßstab, solange die Noten dabei nicht kleiner werden als in der einzeiligen Fassung
    const zwei = plan(zeichne("alle"));
    if (zwei.klein > p.klein + 0.001) p = zwei; else { f1 = zeichne(true); p = plan(f1); }
  }
  p.v.alle.forEach((zeilen, i) => zeilen.forEach((z, j) => {
    const svg = p.v.svgs[i][j];
    svg.style.width = `${Math.floor(z.w * p.maße[i] * p.f)}px`; svg.style.height = `${Math.floor(z.h * p.maße[i] * p.f)}px`;
  }));
}
function zeichneLegende() {
  const punkt = (k, inh = "") => `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><g class="k-${k}"><circle cx="11" cy="11" r="${k === "geht" ? 7.5 : k === "neu" ? 8 : 9}"/>${inh}</g></svg>`;
  const zeichen = (k) => (MARKEN_ZEICHEN[k] ? `<text style="font-size:${k === "geht" ? 17 : 12}px" x="11" y="12">${MARKEN_ZEICHEN[k]}</text>` : "");
  $("legende").innerHTML = N.STAND_NAMEN.slice().reverse().map((k) => `<li>${punkt(k, zeichen(k))}<span>${N.STAND_TEXT[k]}</span></li>`).join("");   // sitzt, geht, unsicher, noch nie gefragt
}
function zeigeKarte(an) {
  if (an && R.phase !== "bereit") return;
  ansicht = an ? "karte" : "start";
  zeigePhase();
  if (an) { zeichneKarte(); window.scrollTo(0, 0); $("karteZurueck").focus({ preventScroll: true }); zeichneKarte(); }   // zweimal: nach dem Einblenden stimmen Breite und freie Höhe erst richtig
  else { window.scrollTo(0, 0); $("karteBtn").focus({ preventScroll: true }); }
}

// ------------------------------------------------------------------ Stand zurücksetzen (Einstellungen): erst die Rückfrage im Seitentext, dann „Wirklich löschen“ (kein Browser-Dialog)
function rueckfrage(auf) {
  if (auf) $("rueckfrageText").textContent = `Im ${N.SCHLUESSEL_NAMEN[schluessel()]} werden der Stand aller Noten („Meine Noten“) und die Bestwerte der Challenge gelöscht. Der andere Schlüssel bleibt, wie er ist. Ränge, Medaillen und freigeschaltete Bereiche, deine Wahl und der Klang bleiben. Das lässt sich nicht rückgängig machen.`;
  $("rueckfrage").hidden = !auf;
  $("resetMeldung").textContent = "";
  $("resetFeld").hidden = auf;
  if (auf) $("resetAbbrBtn").focus({ preventScroll: true });
  else if (document.activeElement === $("loeschBtn") || document.activeElement === $("resetAbbrBtn")) $("resetBtn").focus({ preventScroll: true });
}
function standLoeschen() {
  const s = schluessel();
  N.setzeZurueck(stand, s);   // löscht im gewählten Schlüssel den Stand je Note und die Bestwerte der Challenge; Ränge, Medaillen, Freigeschaltetes, Wahl und Klang bleiben
  N.schreibeStand(speicher, stand);
  rueckfrage(false);
  $("resetMeldung").textContent = `✓ Der Stand im ${N.SCHLUESSEL_NAMEN[s]} ist gelöscht.`;
  zeichneStart();
}

// ------------------------------------------------------------------ Bedienung
function waehleBereich(bereich) {
  if (!N.BEREICHE.includes(bereich) || !N.offen(stand, { ...R.satz, bereich })) return;
  R.satz = { ...R.satz, bereich }; wunsch = bereich; merke({ bereich });
  zeichneWahl(); zeichneStart();
}
function waehleVorzeichen(v) {
  if (!N.VORZEICHEN_ANGEBOT.includes(v)) return;
  const folgt = R.satz.bereich === wunsch;   // nein: der Wunsch war bisher zu (Schlüssel gewechselt), er bleibt gemerkt
  R.satz = N.mitWunschBereich(stand, { ...R.satz, vorzeichen: v }, wunsch);
  if (folgt) wunsch = R.satz.bereich;
  merke({ vorzeichen: v, bereich: wunsch });
  zeichneWahl(); zeichneStart();
}
function waehleSchluessel(s) {
  if (!N.SCHLUESSEL.includes(s) || s === schluessel()) return;
  R.satz = N.mitWunschBereich(stand, N.mitSchluessel(R.satz, s), wunsch); merke({ schluessel: s });   // jeder Schlüssel schaltet für sich frei
  rueckfrage(false);   // eine offene Rückfrage nannte den alten Schlüssel
  zeichneWahl(); zeichneStart();
}
function verdrahte() {
  $("bereich").addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (b && !b.disabled) waehleBereich(b.dataset.v); });
  $("vorzeichen").addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (b) waehleVorzeichen(b.dataset.v); });
  $("schluessel").addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (b) waehleSchluessel(b.dataset.v); });
  $("klang").addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (b) { merke({ klang: b.dataset.v === "an" }); zeichneWahl(); } });
  $("tasten").addEventListener("click", (e) => { const b = e.target.closest("button[data-name]"); if (b && !b.disabled) antworte(b.dataset.name); });
  $("startBtn").addEventListener("click", () => starte("lern"));
  $("nochmalBtn").addEventListener("click", () => starte("lern"));
  $("challengeBtn").addEventListener("click", () => starte("challenge"));
  $("fNochmalBtn").addEventListener("click", () => starte("challenge"));
  $("fStartBtn").addEventListener("click", zurueckZumStart);
  $("uebersichtInhalt").addEventListener("click", uebersichtTippen);
  $("karteBtn").addEventListener("click", () => zeigeKarte(true));
  $("karteZurueck").addEventListener("click", () => zeigeKarte(false));
  $("resetBtn").addEventListener("click", () => rueckfrage(true));
  $("resetAbbrBtn").addEventListener("click", () => rueckfrage(false));
  $("loeschBtn").addEventListener("click", standLoeschen);
  let kbreite = 0;
  new ResizeObserver(() => { const b = $("karte").clientWidth; if (b && b !== kbreite) { kbreite = b; if (ansicht === "karte") zeichneKarte(); } }).observe($("karte"));   // die Breite ändert sich (Drehen, Fenster)
  window.addEventListener("resize", () => { if (ansicht === "karte") zeichneKarte(); });
  $("naechsteBtn").addEventListener("click", () => {
    const n = N.naechstesSatz(stand, R.satz);
    R.satz = n; wunsch = n.bereich; merke({ vorzeichen: n.vorzeichen, bereich: n.bereich }); R.phase = "bereit";
    zeichneWahl(); zeichneStart(); zeigePhase();
  });
  $("pauseBtn").addEventListener("click", pause);
  $("abbrBtn").addEventListener("click", zurueckZumStart);
  // Tasten: Buchstaben nennen den Stammton (im Set „Kreuz“ oder „B“ genügt der Buchstabe, bei „gemischt“ kommt das Vorzeichen zuerst), P hält an, Enter oder Leertaste startet
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (ansicht === "karte") { if (e.key === "Escape") { e.preventDefault(); zeigeKarte(false); } return; }   // die Karte ist nur zum Ansehen: Enter startet dort nichts
    if (R.phase === "lauf" || R.phase === "falsch") {
      if (e.key === "p" || e.key === "P") { e.preventDefault(); pause(); return; }
      const t = N.tasteAntwort(R.satz, e.key, e.shiftKey, R.vorgemerkt);
      const davor = R.vorgemerkt;
      R.vorgemerkt = t.vorgemerkt;
      if (t.antwort) { e.preventDefault(); antworte(t.antwort); }
      else if (R.phase === "lauf" && (t.vorgemerkt || davor)) { e.preventDefault(); meldung(t.vorgemerkt ? `${t.vorgemerkt === "kreuz" ? "Kreuz" : "B"} gewählt – jetzt den Buchstaben tippen.` : ""); }   // „#“ oder „-“ zuerst, dann der Buchstabe (bei „gemischt“)
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && (R.phase === "bereit" || R.phase === "ende" || R.phase === "fine") && !/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)) { e.preventDefault(); starte(R.phase === "fine" ? "challenge" : "lern"); }
  });
  // Ist die Seite nicht sichtbar (anderer Tab, Bildschirm aus), steht der Strom samt Uhr; in der Challenge pausiert das Spiel dabei von selbst (Bahn zugedeckt, E-15)
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { haltUhr(); if (challenge() && imSpiel() && R.z && !R.z.pause) pause(); }
    else { R.letzte = null; planen(); }
  });
}

// ------------------------------------------------------------------ Start
verdrahte();
zeichneWahl(); zeichneStart(); zeigePhase();
// zum Nachsehen in der Konsole und für tools/layout-pruefen.cjs (die Uhr lässt sich anhalten und von Hand vorspulen)
globalThis.VKN = {
  get runde() { return R; },
  setze(satz) { R.satz = N.mitSchluessel(satz, satz.schluessel || schluessel()); Object.assign(cfg, R.satz, { schluessel: schluessel() }); wunsch = R.satz.bereich; zeichneWahl(); zeichneStart(); zeigePhase(); },
  starte,
  starteChallenge: () => starte("challenge"),
  antworte,
  vorderste: () => (R.z ? N.vorderste(R.z) : null),
  halteUhr() { R.manuell = true; haltUhr(); },
  spule(sek) { if (R.z) { R.z = N.schritt(R.z, sek); zeichneStrom(); if (R.z.aus && imSpiel()) fine(); } },
  ende,
  fine,
  get stand() { return stand; },
  zeigeKarte,
};
