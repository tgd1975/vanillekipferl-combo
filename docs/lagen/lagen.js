// Lagentrainer: das Griffbrett zeichnen, tippen, Runde von 10 Fragen, Blitzrunde und Abzeichen (Konzept konzept/erledigt/lagentrainer.md, Stufen 1 bis 5).
// Alle Regeln – Töne, Fragen nach Gewicht, Punkte, Sterne, Stand je Stelle – stehen in ../js/griffbrett.js (ohne Browser geprüft);
// hier nur Zeichnen, Tippen und der Ablauf. Gemerkt wird alles unter `vk.lagen`: Instrument (Gitarre, E-Bass, Ukulele – E-13), bei der Ukulele hohes g
// oder low G (E-14), Lage, Aufgabe, Klang und je Instrument der Stand der Stellen und die Bestwerte; dazu der Tonvorrat (Stammtöne oder alle zwölf, E-3).
// Das Instrument kommt auch aus der Adresse (`?instrument=e-bass`, von den Knöpfen der Startseite). Drei Ansichten: Üben (die Runde), Lagen
// (Kacheln mit Sternen), Mein Griffbrett (die Karte). Stufe 7: Zeitbonus-Balken (E-29), Punkte am Ende aufgeschlüsselt, die Antwortknöpfe bei „Benennen“
// im Notenkreis (E-30, E-31) oder als Tasten, keine Frage doppelt in einer Runde (E-32), das beschriftete Brett in der Merkhilfe (E-33).
/* global SY */
import * as G from "../js/griffbrett.js?v=d1dea557";
import { merkhilfeKasten } from "./merkhilfe-kasten.js?v=d1dea557";
import { brettSvg, brettLageVon, markeSvg, geometrie, key, html, LINKS, OBEN, UNTEN } from "./brett.js?v=d1dea557";
import * as A from "../js/abzeichen.js?v=d1dea557";
import { feldEl } from "../js/medaille.js?v=d1dea557";
import { halsHtml, faerbeLage } from "../js/hals.js?v=d1dea557";

const LAGEN_ANGEBOT = [...G.ALLE_LAGEN, G.GEMISCHT];   // alles frei wählbar (E-5); „gemischt“ fragt in allen Lagen mit einem Stern
const PAUSE = 1100;                     // Millisekunden bis zur nächsten Frage nach einer richtigen Antwort
const PAUSE_FALSCH = 2500;              // … nach einer falschen Antwort bei „Benennen“: länger, damit der richtige Ton gelesen werden kann („Weiter“ kürzt ab)
const BLITZ_RICHTIG = 250, BLITZ_FALSCH = 1200;   // Blitzrunde: so lange bleibt die Rückmeldung stehen (nach einem Fehler steht die Uhr)
const $ = (id) => document.getElementById(id);
const merkhilfe = merkhilfeKasten($("merkhilfe"));   // aufklappbarer Kasten, nur vor und nach der Runde (merkhilfe-kasten.js)

// Speicher: ist localStorage gesperrt, gilt die Wahl bis zum Neuladen
const speicher = (() => {
  try { const s = window.localStorage; s.getItem("vk.lagen"); return s; }
  catch { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; }
})();
const cfg = G.leseEinstellung(speicher, LAGEN_ANGEBOT);
const merke = (teil) => { Object.assign(cfg, teil); G.schreibeEinstellung(speicher, teil); };
// Die Knöpfe der Startseite öffnen mit ihrem Instrument („?instrument=e-bass“); das Instrument wird wie jede Wahl gemerkt, der Parameter
// danach aus der Adresse genommen – ein Neuladen gilt dann wieder dem gemerkten Instrument. Ein ungültiger Wert wird ignoriert.
{
  const adresse = new URL(location.href);
  const wunsch = adresse.searchParams.get("instrument");
  if (wunsch !== null) {
    if (G.INSTRUMENTE.includes(wunsch) && wunsch !== cfg.instrument) merke({ instrument: wunsch });
    adresse.searchParams.delete("instrument");
    try { history.replaceState(history.state, "", adresse.pathname + adresse.search + adresse.hash); } catch { /* ohne Verlauf (Tests) bleibt die Adresse */ }
  }
}
// Die Stimmung des gewählten Instruments (E-Bass, Ukulele mit hohem g oder low G, Gitarre): Saiten, Namen und Töne – alles Weitere folgt daraus
const stimmung = () => G.stimmungVon(cfg.instrument, cfg.uke);
const saitenZahl = () => stimmung().saiten.length;
// Der Tonvorrat der Wahl: die Töne (Tonklassen) und der Name in den gemerkten Bestwerten („stamm“ oder „alle“); mit allen zwölf stehen Doppelnamen da
const vorrat = () => G.vorratVon(cfg.toene);
const vorratKey = () => cfg.toene;
const doppelt = () => cfg.toene === "alle";
let stand = G.leseStand(speicher, cfg.instrument);       // Stand je Stelle und Bestwerte des gewählten Instruments (die Ukulele gemeinsam für hohes g und low G)
const merkeStand = () => G.schreibeStand(speicher, stand, cfg.instrument);
// Neu erreichte Abzeichen (nach jeder Antwort und am Rundenende) merkt die Runde für die Anzeige am Ende
const abzeichenPruefen = () => { const neu = G.pruefeAbzeichen(stand, G.heuteIso(), stimmung()); if (neu.length && R) R.neu.push(...neu); };

// ------------------------------------------------------------------ Griffbrett zeichnen
// Höhe einer Stelle (Tippfläche): mindestens 44px; auf hohen Bildschirmen bis 56px, damit das Griffbrett den Platz nutzt, ohne dass
// die Seite scrollt (die übrigen Teile der Seite brauchen rund 720px, der Hals über dem Griffbrett zählt mit; die Lupe darunter liegt im
// freien Rand OBEN oder bekommt ihren Platz nur, wo ohnehin genug Höhe ist – lagen.css)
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
// Mit vier Saiten (E-Bass, Ukulele) bleibt dieselbe Höhe für das Griffbrett: die Zeilen werden höher (bis 72px), die Tippflächen größer
const zeilenHoehe = (ende = false) => {
  const n = saitenZahl(), grenze = n === 6 ? 56 : 72;
  if (!ende) return Math.max(44, Math.min(grenze, Math.floor((6 * 46 + window.innerHeight - 718) / n)));
  // Aufgeklappte Kästen über dem Griffbrett (Einstellungen, Merkhilfe) zählen nicht: bei offenem Kasten darf die Seite scrollen, das Griffbrett
  // behält seine Höhe wie bei zugeklapptem
  const offen = [$("wahl"), $("merkhilfe")].reduce((h, d) => h + (d && d.open && !d.hidden ? d.getBoundingClientRect().height - d.querySelector("summary").getBoundingClientRect().height : 0), 0);
  const oben = $("brett").getBoundingClientRect().top - offen;
  return Math.max(20, Math.min(grenze, Math.floor((window.innerHeight - oben - OBEN - UNTEN - 16 - darunter()) / n)));
};
const querformat = () => matchMedia("(max-height: 500px) and (min-width: 600px)").matches;   // Handy quer: das Griffbrett steht links neben Frage und Antworten, der Kreis nimmt ihm keine Höhe
// Der Kreis (E-30) ist 230px hoch; quer steht er zwischen Griffbrett und Frage und passt, wenn das Bild breit (800px) und hoch genug (360px) ist –
// sonst zeigt die Seite quer die Tasten (nur die Darstellung: die Einstellung bleibt „Kreis“), damit nichts unter dem Bildrand liegt
const kreisDa = () => cfg.antworten === "kreis" && (!querformat() || matchMedia("(min-width: 800px) and (min-height: 360px)").matches);
const ohneTippen = () => !!R && (R.phase === "ende" || R.phase === "bereit");
// Die Zeilenhöhe richtet sich nach dem Platz, wo nichts getippt wird – und bei „Benennen“ mit allen zwölf Tönen, weil die zwei Reihen Knöpfe
// (Töne mit Vorzeichen oben, Stammtöne unten, wie die Tasten eines Klaviers) mehr Platz brauchen
// Der Kreis (E-30) braucht noch mehr Platz als zwei Reihen Tasten, und am kleinen iPhone nimmt der Zeitbonus-Balken auch den Tasten die letzten Pixel:
// bei „Benennen“ passt sich das Griffbrett dem Platz darunter an
const passend = () => ohneTippen() || (!!R && !!R.st && R.st.frage.art === "benennen" && (R.toene === "alle" || (!querformat() && (kreisDa() || window.innerHeight <= 700))));
// Die Lage, die Griffbrett und Hals darüber zeigen; null = kein Griffbrett (brett.js)
const brettLage = () => brettLageVon(R.lage, R.phase, R.st && R.st.frage);
let marken = new Map();   // "saite.bund" → { art: gefragt | richtig | falsch | antwort | zeig, text }

// Der Hals über dem Griffbrett (GESTALTUNG.md 7.8): Bund 0 bis 15 in der Lagenfarbe, so breit wie die Saiten darunter und in ihrer Flucht,
// die Bünde der Lage hell. Die „Lupe“ verbindet ihren linken und rechten Rand mit den Rändern des Griffbretts. Er zeigt nur die Lage,
// nie die gefragte Stelle; ohne Griffbrett gibt es auch ihn nicht (beide liegen in der ausgeblendeten .brettbox).
function zeigeHals(lage) {
  faerbeLage($("brettHals"), lage);
  const inhalt = halsHtml({ lage, bis: G.MAX_BUND }), e = $("halsStreifen");
  if (e.innerHTML !== inhalt) e.innerHTML = inhalt;
}
// Breite und Flucht nach den Maßen des Griffbretts (in Prozent, damit beide auch gemeinsam schrumpfen), die Lupe nach den hellen Zellen
function richteHals(g) {
  const hals = $("brettHals"), streifen = $("halsStreifen"), lupe = $("lupe");
  const links = (100 * LINKS) / g.w, rechts = (100 * (LINKS + g.spalten * g.zelle)) / g.w;
  hals.style.width = `${g.w}px`;
  streifen.style.marginLeft = `${links}%`; streifen.style.width = `${rechts - links}%`;
  const hell = streifen.querySelectorAll("i.an"), rand = hals.getBoundingClientRect();
  let flaeche = "", linien = "";
  if (rand.width) {   // 0, solange die Ansicht „Üben“ ausgeblendet ist: gezeichnet wird beim Zurückkommen
    const x = (px) => (100 * (px - rand.left)) / rand.width;
    const a = x(hell[0].getBoundingClientRect().left), b = x(hell[hell.length - 1].getBoundingClientRect().right);
    flaeche = `${a},0 ${b},0 ${rechts},10 ${links},10`;
    linien = `M${a} 0L${links} 10M${b} 0L${rechts} 10`;
  }
  lupe.querySelector("polygon").setAttribute("points", flaeche);
  lupe.querySelector("path").setAttribute("d", linien);
}

function zeichneBrett(tippbar) {
  const box = $("brett"), lage = brettLage();
  box.parentElement.hidden = lage === null;   // „gemischt“ vor und nach der Runde: weder Griffbrett noch Hals
  if (lage === null) { box.innerHTML = ""; return; }
  // 1px Luft: sonst skaliert max-width die Zeichnung unter 44px
  const breite = (box.getBoundingClientRect().width || 340) - 1, saiten = saitenZahl();
  zeigeHals(lage);   // vor der Zeilenhöhe: der Hals zählt beim Platz mit
  const zeile = zeilenHoehe(passend());
  box.innerHTML = brettSvg({ lage, stimmung: stimmung(), breite, zeile, marken, tippbar, beschreibung: G.instrumentText(cfg.instrument, cfg.uke) });
  richteHals(geometrie({ breite, lage, zeile, saiten }));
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
    // in der Lage des Instruments: der E-Bass klingt eine Oktave unter der Gitarre (MIDI aus der Stimmung), die Ukulele mit hohem g oder low G; der Bass mit seinem Klang
    SY.tone(SY.master, SY.ctx.currentTime + 0.02, G.midiAn(stelle, stimmung()), 1, cfg.instrument === "e-bass" ? "bass" : "pluck", 0.9);
  } catch { /* kein Ton ist besser als ein Fehler */ }
}

// ------------------------------------------------------------------ Runde
let R = null;   // die laufende Runde: Lage, Aufgabe, Fragen, Punkte, Uhr
globalThis.VKL = { get runde() { return R; } };   // zum Nachsehen in der Konsole und für tools/layout-pruefen.cjs

const jetzt = () => performance.now();
const sek = () => R.uhr.sekunden(jetzt());

// Eine Runde: Lage (oder „gemischt“ mit den Lagen, in denen schon ein Stern erreicht ist), Aufgabe und Tonvorrat der Wahl
function rundeAnlegen(phase) {
  return { lage: cfg.lage, lagen: cfg.lage === G.GEMISCHT ? G.lagenMitStern(stand) : [cfg.lage], aufgabe: cfg.aufgabe, toene: cfg.toene, stimmung: stimmung(),
    nr: 0, ergebnisse: [], serie: 0, punkte: 0, letzte: null, st: null, phase, timer: null,
    ersteArt: Math.random() < 0.5 ? "finden" : "benennen", uhr: new G.Uhr(),
    blitz: false, richtig: 0, fehler: 0, neu: [], gefragt: [] };   // Blitzrunde: richtige Antworten, Fehler; neu: die in dieser Runde erreichten Abzeichen
}
// Die Uhr der Runde läuft nur in der Ansicht „Üben“ und bei sichtbarer Seite; in der Blitzrunde auch nicht während der Rückmeldung nach einem Fehler
function uhrStarten() {
  if (document.hidden || ansicht !== "ueben") return;
  if (R.blitz && (R.phase === "weiter" || R.phase === "ende")) return;
  R.uhr.start(jetzt());
}
// „in der II. Lage“ bzw. „in den Lagen II. · XI.“
const lagenListe = (lagen) => (lagen.length === 1 ? `in der ${G.lageName(lagen[0])}` : `in den Lagen ${lagen.map((l) => (l === 0 ? "0." : `${G.roemisch(l)}.`)).join(" · ")}`);

function neueRunde() {
  if (R && R.timer) clearTimeout(R.timer);
  R = rundeAnlegen("frage");
  if (R.lage === G.GEMISCHT && !R.lagen.length) return bereitStellen();   // ohne Stern gibt es nichts zu mischen: das Startbild erklärt es
  uhrStarten();
  naechsteFrage();
}

// Das Startbild (E-22): beim Öffnen der Seite und nach jedem Lagenwechsel zuerst das Griffbrett der Lage, die Merkhilfe (zu) und „Runde starten“;
// erst der Knopf beginnt mit Frage 1 und startet die Uhr. „Noch einmal“ am Rundenende beginnt dagegen gleich (neueRunde).
// „gemischt“ hat kein einzelnes Griffbrett: dort steht, in welchen Lagen gefragt wird – oder warum es noch nicht geht.
function bereitStellen() {
  if (R && R.timer) clearTimeout(R.timer);
  R = rundeAnlegen("bereit");
  const gemischt = R.lage === G.GEMISCHT;
  marken = new Map();
  $("stand").textContent = `Bereit · ${G.REGELN.runde} Fragen`;
  $("punkte").textContent = ""; $("serie").hidden = true; blitzAnzeige(false);
  $("frage").textContent = gemischt ? "Bereit für die gemischte Runde?" : `Bereit für die ${G.lageName(R.lage)}?`;
  $("kaestchen").hidden = true;
  $("brettKopf").textContent = gemischt ? "" : G.lageUeberschrift(R.lage);
  if (!gemischt) rat("Sieh dir vorher das Griffbrett und die Merkhilfe an.");
  else if (R.lagen.length) rat(`Gefragt wird ${lagenListe(R.lagen)} – dort hast du schon einen Stern. Sieh dir vorher die Merkhilfe an.`);
  else rat("„gemischt“ fragt in allen Lagen, in denen du schon einen Stern hast – und das ist noch keine. Spiel zuerst eine Runde in einer Lage: ab 60 % ohne Fehler gibt es ★.");
  $("startRundeBtn").disabled = !R.lagen.length;
  // Blitzrunde (E-4): nur in einer Lage, nicht bei „gemischt“; die Zeile darunter nennt die Regel und den Bestwert für diese Lage und diesen Tonvorrat
  const blitz = G.blitzMoeglich(R.lage), best = blitz ? G.blitzBest(stand, R.lage, R.toene) : null;
  $("blitzBtn").hidden = !blitz; $("blitzInfo").hidden = !blitz;
  if (blitz) $("blitzInfo").textContent = `⚡ ${G.BLITZ.sekunden} s „Welcher Ton?“, Fehler −${G.BLITZ.strafe} s · Bestwert: ${best || "–"}`;
  $("tempo").hidden = true; $("antwort").classList.remove("kreis"); $("buehne").classList.remove("kreis-an", "ende-an");
  for (const id of ["aufgabeBox", "rat", "startBox"]) $(id).hidden = false;
  for (const id of ["tasten", "knoepfe", "ende"]) $(id).hidden = true;
  zeichneBrett(false);
  merkhilfe.zeigen(R.phase, R.lage, doppelt(), R.stimmung);
  // die Zeilenhöhe hängt vom Platz darunter ab, der erst jetzt steht: noch einmal zeichnen
  zeichneBrett(false);
  // Auch wer in „Lagen“, „Griffbrett“ oder „Abzeichen“ in den Einstellungen das Instrument oder die Lage wechselt, bekommt dort keinen Kasten
  if (ansicht !== "ueben") merkhilfe.zeigen("ansicht", R.lage, doppelt(), R.stimmung);
}
function startRunde() {
  if (!R || R.phase !== "bereit" || !R.lagen.length) return;
  $("startBox").hidden = true; $("blitzInfo").hidden = true;
  R.lagen = R.lage === G.GEMISCHT ? G.lagenMitStern(stand) : R.lagen;
  R.uhr = new G.Uhr();
  uhrStarten();
  naechsteFrage();
}

// ------------------------------------------------------------------ Blitzrunde (E-4)
// 60 Sekunden, so viele „Benennen“-Fragen wie möglich in der gewählten Lage und dem gewählten Tonvorrat; ein Fehler kostet 3 Sekunden.
// Eine richtige Antwort geht nach einem Atemzug weiter, nach einem Fehler steht die Uhr, bis die Rückmeldung (der richtige Ton) gezeigt ist.
// Die Antworten zählen für den Stand je Stelle wie in jeder Runde (und damit für die Abzeichen), nicht aber für die Sterne.
function blitzStarten() {
  if (!G.blitzMoeglich(cfg.lage)) return;
  if (R && R.timer) clearTimeout(R.timer);
  R = rundeAnlegen("frage");
  R.blitz = true; R.aufgabe = "benennen";
  $("startBox").hidden = true; $("blitzInfo").hidden = true;
  uhrStarten();
  naechsteFrage();
}
const blitzRest = () => G.blitzRest(sek(), R.fehler);
// Die Leiste in der Blitzrunde: links die Restzeit (groß), rechts „14 richtig · 1 Fehler“; dazu der Balken
function blitzStatus() {
  const rest = blitzRest(), s = $("stand");
  s.textContent = `⚡ ${Math.ceil(rest)} s`; s.classList.add("blitz");
  $("punkte").textContent = `${R.richtig} richtig${R.fehler ? ` · ${R.fehler} Fehler` : ""}`;
  $("serie").hidden = true;
  blitzAnzeige(true, rest);
}
function blitzAnzeige(da, rest = G.BLITZ.sekunden) {
  const b = $("blitzUhr");
  b.hidden = !da;
  if (!da) { $("stand").classList.remove("blitz"); return; }
  b.firstElementChild.style.width = `${Math.max(0, Math.min(100, (100 * rest) / G.BLITZ.sekunden))}%`;
  b.classList.toggle("knapp", rest <= 10);
  b.setAttribute("aria-label", `Blitzrunde: noch ${Math.ceil(rest)} Sekunden`);
}
// Ein Takt von 100 ms: Anzeige nachführen und die Runde beenden, wenn die Zeit um ist (auch mitten in einer Frage)
setInterval(() => {
  if (!R || !R.blitz || (R.phase !== "frage" && R.phase !== "pause")) return;
  blitzStatus();
  if (blitzRest() <= 0) blitzEnde();
}, 100);
function blitzAbschliessen(richtig) {
  if (blitzRest() <= 0) return blitzEnde();   // die Zeit ist schon um (der Takt kam noch nicht): diese Antwort zählt nicht
  const e = G.ergebnis(R.st);
  R.ergebnisse.push(e); R.nr++; R.letzte = R.st.frage;
  G.lerne(stand, e); abzeichenPruefen(); merkeStand();
  if (R.timer) clearTimeout(R.timer);
  if (richtig) { R.richtig++; R.phase = "pause"; blitzStatus(); R.timer = setTimeout(blitzWeiter, BLITZ_RICHTIG); return; }
  R.fehler++; R.uhr.halt(jetzt()); blitzStatus();
  if (blitzRest() <= 0) return blitzEnde();
  R.phase = "weiter"; R.timer = setTimeout(blitzWeiter, BLITZ_FALSCH);
}
function blitzWeiter() {
  if (!R || !R.blitz || (R.phase !== "pause" && R.phase !== "weiter")) return;
  if (R.timer) { clearTimeout(R.timer); R.timer = null; }
  R.phase = "frage";   // erst dann darf die Uhr laufen (uhrStarten): nach einem Fehler steht sie bis hierher
  uhrStarten();
  if (blitzRest() <= 0) return blitzEnde();
  naechsteFrage();
}
function blitzEnde() {
  if (R.timer) { clearTimeout(R.timer); R.timer = null; }
  R.uhr.halt(jetzt()); R.phase = "ende";
  const a = G.rundeAuswerten(R.ergebnisse);
  const b = G.merkeBlitz(stand, R.lage, R.toene, R.richtig);
  abzeichenPruefen(); merkeStand();
  $("ePunkte").textContent = R.richtig;
  $("eVon").textContent = "richtig";
  $("eSterne").textContent = "⚡"; $("eSterne").setAttribute("aria-label", "Blitzrunde");
  $("eTempo").hidden = true; $("eRegel").hidden = true;   // die Blitzrunde zählt richtige Antworten, keine Tempo-Punkte
  $("eText").textContent = `In ${G.BLITZ.sekunden} Sekunden · ${R.fehler ? `${R.fehler} Fehler (−${R.fehler * G.BLITZ.strafe} s)` : "kein Fehler"}`;
  $("eBest").innerHTML = b.rekord ? `<b>Neuer Bestwert!</b> ${R.richtig} richtig${b.davor ? ` (vorher ${b.davor})` : ""}` : b.best ? `Bestwert: <b>${b.best}</b> richtig` : "Noch kein Bestwert – ab einer richtigen Antwort zählt er.";
  endeRest(a);
}

function naechsteFrage() {
  if (R.timer) { clearTimeout(R.timer); R.timer = null; }
  if (!R.blitz && R.nr >= G.REGELN.runde) return ende();
  if (R.blitz && blitzRest() <= 0) return blitzEnde();
  const art = G.naechsteArt(R.aufgabe, R.nr, Math.random, R.ersteArt);
  const frage = G.neueFrage({ lage: R.lage, lagen: R.lagen, art, vorrat: G.vorratVon(R.toene), gewicht: G.gewichtAus(stand), letzte: R.letzte, schon: R.gefragt, stimmung: R.stimmung });
  R.gefragt.push(frage);   // E-32: in dieser Runde (auch in der Blitzrunde) kommt keine Frage doppelt, solange der Vorrat reicht
  R.st = G.starteFrage(frage, sek(), R.stimmung);
  R.phase = "frage";
  marken = new Map();
  if (art === "benennen") marken.set(key(frage.stelle), { art: "gefragt", text: "?" });
  anzeigen();
}

function rat(text, art = "") { const e = $("rat"); e.textContent = text; e.className = "rat" + (art ? " " + art : ""); }

function anzeigen() {
  const f = R.st.frage, benennen = f.art === "benennen";
  if (R.blitz) blitzStatus(); else status(`Frage ${Math.min(R.nr + 1, G.REGELN.runde)} von ${G.REGELN.runde}`);
  $("frage").innerHTML = benennen ? html(G.frageText(f.lage, f.stelle)) : `Wo ist überall ein <b>${html(G.frageName(f))}</b>?`;
  kaestchen();
  $("brettKopf").textContent = G.lageUeberschrift(f.lage);
  $("tasten").hidden = !benennen;
  const imKreis = benennen && kreisDa();
  if ($("tasten").classList.contains("kreis") !== kreisDa()) baueTasten();   // gedreht oder die Einstellung gewechselt: die andere Darstellung
  $("antwort").classList.toggle("kreis", imKreis);   // beim Kreis steht die Rückmeldung in seiner Mitte
  $("buehne").classList.toggle("kreis-an", imKreis);
  $("zeigBtn").hidden = benennen;
  for (const b of $("tasten").children) { b.className = ""; b.disabled = false; }
  stellungKnoepfe();
  rat(benennen ? "Welcher Ton liegt an dieser Stelle?" : `Tippe alle Stellen mit einem ${G.frageName(f)} an.`);
  alles(true);
  if (R.blitz) { $("knoepfe").hidden = true; blitzStatus(); }   // in der Blitzrunde gibt es kein „Weiter“ und kein „Zeig’s mir“: es geht von selbst weiter
  tempoAnzeige();
  zeichneBrett(!benennen);   // zuletzt: die Zeilenhöhe hängt vom Platz ab, den Knöpfe und Rückmeldung lassen
}

// ------------------------------------------------------------------ Zeitbonus-Balken (E-29)
// Ein kleiner Balken unter der Leiste, nur in „Benennen“ und „Finden“ (die Blitzrunde hat ihre eigene Uhr): voll bis 2 s, dann linear leer bei 6 s –
// die Kurve von tempoPunkte (G.tempoAnteil). Kein Zeitlimit: leer heißt nur „kein Zeitbonus mehr“, die Frage läuft weiter. Bei „Finden“ beginnt er mit
// jeder gefundenen Stelle neu (die Zeit je Stelle läuft ab der Marke, wie in G.tippe). Er steht, wenn die Uhr steht (Seite unsichtbar) und nach der
// Antwort: dann zeigt er, was die Frage an Tempo gebracht hat (Benennen mit Fehler und „Zeig’s mir“: nichts, wie bei den Punkten).
function tempoStand() {
  const st = R.st, f = st.frage;
  if (R.phase === "frage") return G.tempoAnteil(Math.max(0, sek() - st.marke));
  return G.tempoAnteilFrage({ art: f.art, fehler: st.fehler, aufgeloest: st.aufgeloest, zeiten: st.zeiten });   // nach der Antwort: was die Punkte rechnen (Finden: das Mittel über alle Stellen)
}
function tempoAnzeige() {
  const t = $("tempo"), da = !!R && !R.blitz && !!R.st && ansicht === "ueben" && (R.phase === "frage" || R.phase === "pause" || R.phase === "weiter");
  t.hidden = !da;
  if (!da) return;
  const a = tempoStand(), prozent = Math.round(100 * a);
  t.querySelector("i").style.width = `${prozent}%`;
  t.setAttribute("aria-label", `Zeitbonus: ${prozent < 1 ? "aufgebraucht" : `noch ${prozent} Prozent`}`);
}
setInterval(() => { if (R && R.phase === "frage" && !R.blitz) tempoAnzeige(); }, 100);

// Die Leiste oben: Frage, Punkte, Serie (und rechts die Knöpfe zu „Lagen“ und „Griffbrett“)
function status(text) {
  $("stand").textContent = text; blitzAnzeige(false);
  $("punkte").textContent = R.blitz ? `${R.richtig} richtig` : `${R.punkte} Punkte`;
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
  if (!frageDa) { $("tempo").hidden = true; $("antwort").classList.remove("kreis"); $("buehne").classList.remove("kreis-an"); }   // am Ende zählt die Aufteilung der Frage (Kreis zwischen Brett und Leiste) nicht mehr
  $("buehne").classList.toggle("ende-an", !frageDa);
  merkhilfe.zeigen(R.phase, R.lage, doppelt(), R.stimmung);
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

// Eine Frage ist fertig: Ergebnis merken; richtige Antworten gehen von selbst weiter, eine falsche Antwort nach einer längeren Pause (`spaeter`),
// „Zeig’s mir“ wartet auf „Weiter“
function abschliessen(vonSelbst, spaeter = false) {
  if (R.blitz) return blitzAbschliessen(vonSelbst);   // richtig = von selbst weiter
  const e = G.ergebnis(R.st);
  R.ergebnisse.push(e); R.nr++; R.punkte += e.punkte;
  R.serie = G.serieNach(R.serie, G.fehlerfrei(e)); R.letzte = R.st.frage;
  R.phase = vonSelbst ? "pause" : "weiter";
  G.lerne(stand, e); abzeichenPruefen(); merkeStand();   // der Stand jeder Stelle wächst mit jeder Antwort, auch wenn die Runde nicht zu Ende gespielt wird
  status(`Frage ${Math.min(R.nr, G.REGELN.runde)} von ${G.REGELN.runde}`);
  stellungKnoepfe(); tempoAnzeige();
  if (vonSelbst || spaeter) R.timer = setTimeout(naechsteFrage, vonSelbst ? PAUSE : PAUSE_FALSCH);
}

function tippe(stelle) {
  if (R.phase !== "frage" || R.st.frage.art !== "finden") return;
  const r = G.tippe(R.st, stelle, sek());
  if (r.art === "richtig") {
    markiere(stelle, { art: "richtig", text: G.frageName(R.st.frage) });
    klingt(stelle); kaestchen();
    if (!r.fertig) tempoAnzeige();   // die nächste Stelle: der Balken beginnt neu
    if (r.fertig) {
      const n = R.st.frage.stellen.length;
      rat(n === 1 ? "✓ Gefunden!" : `✓ Alle ${n} gefunden!`, "ok");
      abschliessen(true);
    } else rat(`✓ ${G.frageName(R.st.frage)} – ${G.stellenText(stelle)}`, "ok");
  } else if (r.art === "falsch") {
    markiere(stelle, { art: "falsch", text: G.tonName(r.ton) });
    rat(`✗ Dort liegt ${G.tonText(r.ton)}, kein ${G.frageName(R.st.frage)}.`, "bad");
  }
}

function zeigsMir() {
  if (R.phase !== "frage" || R.st.frage.art !== "finden") return;
  for (const s of G.loese(R.st)) markiere(s, { art: "zeig", text: G.frageName(R.st.frage) });
  rat(`Da liegen die übrigen ${G.frageName(R.st.frage)}.`);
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
    rat(`✓ Richtig: ${G.tonText(f.ton)}`, "ok");
    abschliessen(true);
  } else {
    knopf.className = "falsch";
    markiere(f.stelle, { art: "antwort", text: G.tonName(f.ton) });
    rat(`✗ Das ist ${G.tonText(f.ton)}, nicht ${G.tonText(k)}.${R.blitz ? ` −${G.BLITZ.strafe} s` : ""}`, "bad");
    abschliessen(false, true);
  }
}

function weiter() {
  if (R.blitz) return blitzWeiter();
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
  // Die Punkte erklärt (E-29): Antworten und Tempo getrennt, dazu die Regel; die Summe ist genau die Punktzahl oben
  $("eTempo").innerHTML = `Antworten <b>${a.antwortPunkte}</b> von ${a.antwortHoechstens} · Tempo <b>${a.tempoPunkte}</b> von ${a.tempoHoechstens}`;
  $("eTempo").hidden = false; $("eRegel").hidden = false;
  $("eRegelText").textContent = `Tempo: voll unter ${G.REGELN.tempoVoll} s, ab ${G.REGELN.tempoNull} s keine · So zählt es ›`;
  // Bestes Ergebnis je Lage, Aufgabe und Tonvorrat – gemerkt, auch wenn diese Runde schlechter war
  const b = G.merkeBeste(stand, R.lage, R.aufgabe, R.toene, a);
  merkeStand();
  $("eBest").innerHTML = `${b.rekord && b.davor ? "<b>Neuer Bestwert!</b> " : ""}Bestes hier: <span class="stern">${G.sterneText(b.sterne)}</span> · ${b.punkte} Punkte`;
  abzeichenPruefen(); merkeStand();   // „Mit Vorzeichen“ hängt an den Sternen, die eben gemerkt wurden
  endeRest(a);
}
// Der gemeinsame Rest des Endes (Rundenende und Blitzrunde): was saß, was noch nicht, neue Abzeichen, das Griffbrett mit den Fehlern
function endeRest(a) {
  status(R.blitz ? "Blitzrunde zu Ende" : "Runde zu Ende");
  const sass = $("eSass"), noch = $("eNoch");
  sass.hidden = !a.sass.length;
  sass.innerHTML = `<b class="gut">✓ Das saß:</b> ${a.sass.map((k) => html(G.tonPaar(k))).join(" · ")}`;
  noch.hidden = !a.nochNicht.length;
  noch.innerHTML = `<b class="noch">✗ Das noch nicht:</b> ` + a.nochNicht.map((x) =>
    `<b>${html(G.tonPaar(x.ton))}</b> (${x.stellen.map((s) => html(G.stellenText(s))).join("; ")})`).join(" · ");
  const abz = $("eAbz");
  abz.hidden = !R.neu.length;
  abz.textContent = R.neu.length ? `🏅 ${R.neu.length === 1 ? "Neues Abzeichen" : "Neue Abzeichen"}: ${R.neu.map((id) => G.ABZEICHEN.find((x) => x.id === id).titel).join(" · ")}` : "";
  $("naechsteBtn").hidden = R.lage === G.GEMISCHT;   // bei „gemischt“ gibt es keine nächste Lage
  // Das Griffbrett zeigt, wo es noch hakt: die Stellen mit Fehlern, mit dem Ton, der dort wirklich liegt
  marken = new Map();
  for (const x of a.nochNicht) for (const s of x.stellen) marken.set(key(s), { art: "falsch", text: G.tonName(G.tonAn(s, R.stimmung)) });
  $("brettKopf").textContent = R.lage === G.GEMISCHT ? "" : G.lageUeberschrift(R.lage) + (a.nochNicht.length ? " · ✗ = noch nicht sicher" : "");
  alles(false);
  zeichneBrett(false);
}

// „Nächste Lage“ (E-24): erst 0 → 2 → 5 → 7, dann I., III., IV., VI., VIII. … XII., nach der XII. wieder die 0. Lage; „gemischt“ hat keine nächste
function naechsteLage() {
  if (Number.isInteger(R.lage)) { merke({ lage: G.naechsteLageNach(R.lage) }); einstellungenZeigen(); bereitStellen(); }
}

// ------------------------------------------------------------------ Lagen-Übersicht
const sterneLabel = (n) => `${n} von 3 Sternen`;
const standBalken = (z) => ["sitzt", "geht", "unsicher", "neu"].filter((k) => z.je[k]).map((k) => `<i class="b-${k}" style="flex:${z.je[k]}"></i>`).join("");
// Die vier Fokus-Lagen groß, mit den Sternen je Aufgabe; die weiteren Lagen klein (ein Sternfeld: das beste Ergebnis über alle Aufgaben) und
// „gemischt“ als eigene breite Kachel. Gezählt wird je Tonvorrat (E-4): „n von 59“ mit Stammtönen, mit allen zwölf entsprechend mehr.
function zeichneKacheln() {
  const toene = vorrat(), vk = vorratKey(), stim = stimmung();
  const aktuell = (lage) => (lage === cfg.lage ? " aktuell" : "");
  $("kacheln").innerHTML = G.FOKUS_LAGEN.map((lage) => {
    const { von, bis, leer } = G.lageBuende(lage), z = G.zaehle(stand, G.stellen(lage, stim), toene, stim);
    const zeilen = G.AUFGABEN.map((aufgabe) => {
      const b = G.besteAn(stand, lage, aufgabe, vk), n = b ? b.sterne : 0;
      return `<span class="k-zeile"><span>${html(G.AUFGABEN_NAMEN[aufgabe][0].toUpperCase() + G.AUFGABEN_NAMEN[aufgabe].slice(1))}</span><span class="sterne${b ? "" : " leer"}" role="img" aria-label="${b ? sterneLabel(n) : "noch nicht gespielt"}">${G.sterneText(n)}</span></span>`;
    }).join("");
    return `<button type="button" class="kachel fokus${aktuell(lage)}" data-lage="${lage}" aria-label="${html(G.lageUeberschrift(lage))}, ${html(G.sitzenText(z))}">` +
      `<span class="k-farbe"><span class="k-kopf"><b class="k-name">${html(G.lageName(lage))}</b><span class="k-bund">Bund ${leer ? 0 : von}–${bis}</span></span>` +
      `${halsHtml({ lage, bis: G.MAX_BUND, nummern: false })}</span>` +
      `<span class="k-stand">${z.sitzen} von ${z.gesamt} sitzen</span><span class="k-balken" aria-hidden="true">${standBalken(z)}</span>${zeilen}</button>`;
  }).join("");
  $("kachelnMehr").innerHTML = G.WEITERE_LAGEN.map((lage) => {
    const { von, bis } = G.lageBuende(lage), z = G.zaehle(stand, G.stellen(lage, stim), toene, stim), n = G.besteSterne(stand, lage, vk);
    return `<button type="button" class="kachel klein${aktuell(lage)}" data-lage="${lage}" title="${html(G.lageName(lage))} · Bund ${von}–${bis}" ` +
      `aria-label="${html(G.lageUeberschrift(lage))}, ${html(G.sitzenText(z))}, ${n ? sterneLabel(n) : "noch nicht gespielt"}">` +
      `<b class="k-name">${G.roemisch(lage)}.</b><span class="sterne${n ? "" : " leer"}" aria-hidden="true">${G.sterneText(n)}</span>` +
      `<span class="k-balken" aria-hidden="true">${standBalken(z)}</span></button>`;
  }).join("");
  const mit = G.lagenMitStern(stand), gn = G.besteSterne(stand, G.GEMISCHT, vk);
  $("kachelGemischt").innerHTML = `<button type="button" class="kachel gemischt${aktuell(G.GEMISCHT)}" data-lage="${G.GEMISCHT}" ` +
    `aria-label="gemischt: ${mit.length ? `Fragen aus ${mit.length} ${mit.length === 1 ? "Lage" : "Lagen"} mit Stern` : "braucht erst einen Stern in einer Lage"}, ${gn ? sterneLabel(gn) : "noch nicht gespielt"}">` +
    `<b class="k-name">gemischt</b><span class="k-stand">${mit.length ? `${mit.length} ${mit.length === 1 ? "Lage" : "Lagen"} mit Stern` : "braucht erst einen Stern"}</span>` +
    `<span class="sterne${gn ? "" : " leer"}" aria-hidden="true">${G.sterneText(gn)}</span></button>`;
  const az = G.abzeichenZahl(stand), knopf = $("zuAbzeichen");
  knopf.textContent = `🏅 Abzeichen ${az}/${G.ABZEICHEN.length}`;
  knopf.setAttribute("aria-label", `Abzeichen: ${az} von ${G.ABZEICHEN.length} erreicht`);
}

// ------------------------------------------------------------------ Abzeichen (E-7): nur Meilensteine, jedes mit Datum
// Erreicht heißt: einmal erreicht, mit dem Datum – auch wenn eine Stelle später wieder unsicher wird. Offene Abzeichen zeigen, wie weit es ist.
function zeichneAbzeichen() {
  // Die drei Medaillen des Instruments (E-11, E-13) mit Sprechblase; die Liste darunter bleibt, wie sie war (Bedingungen unverändert)
  const medaillen = A.lagenMedaillen(A.lies(speicher)).filter((m) => m.instrument === cfg.instrument);
  const raster = $("abzeichenMedaillen"), ohneRunde = ohneTippen() || !R;
  raster.textContent = ""; raster.hidden = !medaillen.length;
  for (const m of medaillen) raster.append(feldEl(m, { basis: "../", ohneLink: true }));
  $("alleAbzeichen").hidden = !ohneRunde;   // der Link steht nur, wo nichts läuft: nicht mitten in einer Runde
  const az = G.abzeichenZahl(stand), frisch = new Set(R ? R.neu : []);
  $("abzeichenTitel").textContent = `Abzeichen · ${az} von ${G.ABZEICHEN.length}`;
  $("abzeichenTitel").setAttribute("aria-label", `Abzeichen: ${az} von ${G.ABZEICHEN.length} erreicht`);
  $("abzeichenListe").innerHTML = G.ABZEICHEN.map((a) => {
    const datum = stand.abzeichen[a.id], f = G.abzeichenLage(stand, a, stimmung());
    return `<li class="abz ${datum ? "da" : "offen"}${frisch.has(a.id) ? " frisch" : ""}"><span class="abz-zeichen" aria-hidden="true">${datum ? "✓" : ""}</span>` +
      `<span class="abz-text"><span class="abz-kopf"><b>${html(a.titel)}</b><span class="abz-stand">${datum ? `erreicht am ${html(G.datumText(datum))}` : html(f.fortschritt)}</span></span>` +
      `<span class="abz-was">${html(f.was)}</span></span></li>`;
  }).join("");
}

// ------------------------------------------------------------------ Mein Griffbrett (nur zum Ansehen, E-6)
// Das ganze Griffbrett, Bund 0 bis 15, jede Stelle nach ihrem Stand; Stellen außerhalb des Tonvorrats bleiben blass (E-4).
// Der Stand steht nicht nur in der Farbe: sitzt = Scheibe mit ✓, geht = etwas kleinere Scheibe mit ~, unsicher = Scheibe mit ✗, neu = leerer Ring.
const STAND_ART = { sitzt: "sitzt", geht: "geht", unsicher: "unsicher", neu: "neu" };
function zeichneKarte() {
  const box = $("karte"), breite = Math.floor(box.getBoundingClientRect().width) || 340;
  const stim = stimmung(), n = stim.saiten.length;
  const LI = 26, RE = 4, OB = 4, UN = 20, spalten = G.MAX_BUND + 1;
  const zelle = Math.min(48, (breite - LI - RE) / spalten), zeile = Math.max(28, Math.min(46, Math.round(zelle * 1.5)));
  const r = Math.floor(Math.min(zelle, zeile) / 2) - 2, w = Math.round(LI + spalten * zelle + RE), h = OB + n * zeile + UN;
  const x = (b) => LI + (b + 0.5) * zelle, y = (saite) => OB + (saite - 0.5) * zeile;
  const toene = vorrat(), z = G.zaehle(stand, G.alleStellen(stim), toene, stim);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Mein Griffbrett ${html(G.instrumentText(cfg.instrument, cfg.uke))}, Bund 0 bis ${G.MAX_BUND}: ${html(G.sitzenText(z))}">`;
  for (let b = 0; b <= spalten; b++) { const xx = LI + b * zelle; s += `<line class="${b === 1 ? "sattel" : "bund"}" x1="${xx}" y1="${OB}" x2="${xx}" y2="${OB + n * zeile}"/>`; }
  for (let saite = 1; saite <= n; saite++) {
    s += `<line class="saite" stroke-width="1" x1="${LI + zelle}" y1="${y(saite)}" x2="${LI + spalten * zelle}" y2="${y(saite)}"/>`;
    s += `<text class="name" x="${LI - 6}" y="${y(saite) + 4}" text-anchor="end">${html(G.saiteName(saite, stim))}</text>`;
  }
  for (let b = 0; b <= G.MAX_BUND; b++) s += `<text class="nummer${G.EINLAGEN.includes(b) ? " ein" : ""}" x="${x(b)}" y="${OB + n * zeile + 14}">${b}</text>`;   // die Bünde mit Punkteinlage fett
  for (const st of G.alleStellen(stim)) {
    const ton = G.tonAn(st, stim), k = toene.includes(ton) ? G.standAn(stand, st) : null, cx = x(st.bund), cy = y(st.saite);
    const name = `${st.saite}. Saite, ${G.bundText(st.bund) === "leer" ? "leer" : "Bund " + st.bund}, ${G.tonText(ton)}`;
    if (!k) { s += `<g class="k-fremd"><title>${html(name)}</title><circle cx="${cx}" cy="${cy}" r="${Math.max(2, Math.round(r * 0.25))}"/></g>`; continue; }
    const rr = k === "geht" ? Math.round(r * 0.85) : r, schrift = Math.max(9, Math.round(r * 1.2));
    s += `<g class="k-${STAND_ART[k]}"><title>${html(name)} – ${html(G.STAND_TEXT[k])}</title><circle cx="${cx}" cy="${cy}" r="${rr}"/>` +
      `<text style="font-size:${k === "geht" ? Math.round(schrift * 1.5) : schrift}px" x="${cx}" y="${cy + 1}">${{ sitzt: "✓", unsicher: "✗", geht: "~" }[k] || ""}</text>` + `</g>`;
  }
  box.innerHTML = s + "</svg>";
  $("karteZeile").textContent = `${G.sitzenText(z)} · ${cfg.toene === "alle" ? "alle zwölf Töne" : "Stammtöne"}`;
  zeichneLegende();
}
function zeichneLegende() {
  const dot = (k, inh = "") => `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><g class="k-${k}"><circle cx="11" cy="11" r="${k === "geht" ? 7 : 9}"/>${inh}</g></svg>`;
  $("legende").innerHTML = [
    ["sitzt", dot("sitzt", '<text style="font-size:12px" x="11" y="12">✓</text>'), "sitzt"],
    ["geht", dot("geht", '<text style="font-size:17px" x="11" y="12">~</text>'), "geht"],
    ["unsicher", dot("unsicher", '<text style="font-size:12px" x="11" y="12">✗</text>'), "unsicher"],
    ["neu", dot("neu"), "noch nie gefragt"],
    ...(cfg.toene === "alle" ? [] : [["fremd", `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><g class="k-fremd"><circle cx="11" cy="11" r="3"/></g></svg>`, "nicht im Tonvorrat"]]),
  ].map(([, svg, text]) => `<li>${svg}<span>${text}</span></li>`).join("");
}

// ------------------------------------------------------------------ Ansichten: Üben, Lagen, Mein Griffbrett
let ansicht = "ueben";
function ansichtenZeigen() {
  if (ansicht === "lagen") zeichneKacheln();
  if (ansicht === "karte") zeichneKarte();
  if (ansicht === "abzeichen") zeichneAbzeichen();
}
function zeigeAnsicht(neu) {
  if (neu === ansicht) return;
  ansicht = neu;
  $("buehne").hidden = neu !== "ueben";
  $("lagenAnsicht").hidden = neu !== "lagen";
  $("karteAnsicht").hidden = neu !== "karte";
  $("abzeichenAnsicht").hidden = neu !== "abzeichen";
  // Außerhalb der Runde steht die Uhr (wie bei einem versteckten Tab)
  if (R) { if (neu === "ueben") uhrStarten(); else R.uhr.halt(jetzt()); }
  tempoAnzeige();
  ansichtenZeigen();
  merkhilfe.zeigen(neu === "ueben" ? R.phase : "ansicht", R.lage, doppelt(), R.stimmung);   // der Kasten steht außerhalb der Bühne: in „Lagen“ und „Griffbrett“ nicht da
  if (neu === "ueben" && R) zeichneBrett(R.phase === "frage" && R.st.frage.art === "finden");
  window.scrollTo(0, 0);
  const ziel = neu === "ueben" ? $("zuLagen") : neu === "lagen" ? $("lagenZurueck") : neu === "abzeichen" ? $("abzeichenZurueck") : $("karteZurueck");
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
  G.loescheStand(speicher, cfg.instrument);   // nur der Stand dieses Instruments
  stand = G.leseStand(speicher, cfg.instrument);
  rueckfrage(false);
  $("resetMeldung").textContent = "✓ Der Stand ist gelöscht.";
  ansichtenZeigen();
}

const an = (id, v) => { for (const b of $(id).children) if (b.dataset.v !== undefined) b.classList.toggle("an", b.dataset.v === String(v)); };
let mehrOffen = G.WEITERE_LAGEN.includes(cfg.lage);   // „weitere Lagen“ ist offen, wenn eine davon gewählt ist
function einstellungenZeigen() {
  const zeile = G.wahlZeile(cfg);
  if ($("wahlZeile").textContent !== zeile) { $("wahlZeile").textContent = zeile; $("wahlKopf").title = zeile; }
  an("instrument", cfg.instrument); an("uke", cfg.uke);
  $("ukeFeld").hidden = cfg.instrument !== "ukulele";   // hohes g / low G gibt es nur bei der Ukulele (E-14)
  $("rueckfrageText").textContent = `Alle Sterne, Bestwerte, Abzeichen und der Stand aller Stellen der ${G.INSTRUMENT_NAMEN[cfg.instrument]} werden gelöscht – die anderen Instrumente, Lage, Aufgabe und Klang bleiben. Das lässt sich nicht rückgängig machen.`;
  $("resetBtn").title = `Sterne, Bestwerte, Abzeichen und Stand aller Stellen der ${G.INSTRUMENT_NAMEN[cfg.instrument]} löschen`;
  an("lage", cfg.lage); an("lage2", cfg.lage); an("lageMehr", cfg.lage);
  // Die Kopfleiste zeigt die gewählte Lage; „gemischt“ bleibt braun (der Hals über dem Griffbrett zeigt dagegen die Lage des Griffbretts)
  faerbeLage($("kopfbereich"), cfg.lage === G.GEMISCHT ? null : cfg.lage);
  an("aufgabe", cfg.aufgabe); an("toene", cfg.toene); an("antworten", cfg.antworten); an("klang", cfg.klang ? "an" : "aus");
  if (G.WEITERE_LAGEN.includes(cfg.lage)) mehrOffen = true;
  $("lageMehr").hidden = !mehrOffen;
  $("mehrBtn").setAttribute("aria-expanded", String(mehrOffen));
  $("mehrBtn").textContent = mehrOffen ? "weitere Lagen ▴" : "weitere Lagen ▾";
  $("mehrBtn").classList.toggle("an", G.WEITERE_LAGEN.includes(cfg.lage));
}

// Die Knöpfe für „Benennen“ (E-30, E-31): Vorgabe der Notenkreis – die zwölf Töne chromatisch wie eine Uhr, C oben, im Uhrzeigersinn Halbton für Halbton;
// mit Stammtönen bleiben die Plätze der Töne mit Vorzeichen leer (so liegen E–F und H–C als Nachbarn da). Oder wie bisher Tasten: sieben Stammtöne in
// einer Reihe, mit allen zwölf zwei Reihen wie ein Klavier – oben die Töne mit Vorzeichen („Fis / Ges“, jede der beiden Schreibweisen ist richtig, E-3),
// unten C D E F G A H, jeder Knopf über der Lücke seiner Nachbarn. Die Plätze im Kreis rechnet G.kreisPlatz, das Bild die Klasse `kreis` in lagen.css.
function baueTasten() {
  const alle = cfg.toene === "alle", kreis = kreisDa(), t = $("tasten");
  t.className = "tasten" + (kreis ? " kreis" : alle ? " alle" : "");
  t.innerHTML = vorrat().map((k) => {
    const n = G.NAMEN[k], schwarz = n.length > 1;
    let platz = "";
    if (kreis) { const p = G.kreisPlatz(k); platz = ` style="--x:${p.x};--y:${p.y}"`; }
    else if (alle) platz = ` style="grid-row:${schwarz ? 1 : 2};grid-column:${(schwarz ? G.STAMMTOENE.indexOf(k - 1) * 2 + 2 : G.STAMMTOENE.indexOf(k) * 2 + 1)} / span 2"`;
    return `<button type="button" data-ton="${k}"${schwarz ? ' class="vz"' : ""} aria-label="${html(n.join(" oder "))}" title="${html(G.tonText(k))}"${platz}>` +
      (schwarz ? `<span>${html(n[0])}</span><span class="zwei">${html(n[1])}</span>` : html(n[0])) + "</button>";
  }).join("");
}

// Ein anderes Instrument (Einstellungen): sein eigener Stand, seine Saiten – neues Startbild; die Ansichten „Lagen“, „Griffbrett“ und „Abzeichen“ zeigen den Stand des neuen.
// Mit „hohes g / low G“ ändern sich nur Klang und Beschriftung der 4. Saite, der Stand der Ukulele bleibt derselbe (E-14).
function waehleInstrument(instrument, uke = cfg.uke) {
  if (!G.INSTRUMENTE.includes(instrument) || !G.UKE.includes(uke) || (instrument === cfg.instrument && uke === cfg.uke)) return;
  const anderes = instrument !== cfg.instrument;
  merke({ instrument, uke });
  if (anderes) { stand = G.leseStand(speicher, cfg.instrument); rueckfrage(false); }
  einstellungenZeigen(); ansichtenZeigen(); bereitStellen();
}

// Eine andere Wahl der Lage (Einstellungen oder Kachel): neues Startbild
function waehle(lage) {
  if (!LAGEN_ANGEBOT.includes(lage)) return;
  merke({ lage }); einstellungenZeigen(); bereitStellen();
}

function aufbauen() {
  baueTasten();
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
  $("nochmalBtn").addEventListener("click", () => (R.blitz ? blitzStarten() : neueRunde()));
  $("naechsteBtn").addEventListener("click", naechsteLage);
  $("startRundeBtn").addEventListener("click", startRunde);
  $("blitzBtn").addEventListener("click", () => { if (R.phase === "bereit") blitzStarten(); });
  const lageWahl = (e) => { const b = e.target.closest("button[data-v]"); if (b) waehle(b.dataset.v === G.GEMISCHT ? G.GEMISCHT : +b.dataset.v); };
  for (const id of ["lage", "lage2", "lageMehr"]) $(id).addEventListener("click", lageWahl);
  $("mehrBtn").addEventListener("click", () => { mehrOffen = !mehrOffen; einstellungenZeigen(); });
  $("instrument").addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (b) waehleInstrument(b.dataset.v); });
  $("uke").addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (b) waehleInstrument(cfg.instrument, b.dataset.v); });
  $("toene").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || !G.TOENE.includes(b.dataset.v) || b.dataset.v === cfg.toene) return;
    merke({ toene: b.dataset.v }); einstellungenZeigen(); baueTasten();
    if (R.phase === "bereit" || R.blitz) bereitStellen(); else neueRunde();
  });
  $("aufgabe").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && G.AUFGABEN.includes(b.dataset.v)) { merke({ aufgabe: b.dataset.v }); einstellungenZeigen(); if (R.phase === "bereit" || R.blitz) bereitStellen(); else neueRunde(); } });
  $("antworten").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || !G.ANTWORTEN.includes(b.dataset.v) || b.dataset.v === cfg.antworten) return;
    merke({ antworten: b.dataset.v }); einstellungenZeigen(); baueTasten();
    if (R.phase === "bereit" || R.blitz) bereitStellen(); else neueRunde();
  });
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
  $("abzeichenZurueck").addEventListener("click", () => zeigeAnsicht("lagen"));
  $("zuAbzeichen").addEventListener("click", () => zeigeAnsicht("abzeichen"));
  $("lagenAnsicht").addEventListener("click", (e) => { const k = e.target.closest("button[data-lage]"); if (k) waehleLage(k.dataset.lage === G.GEMISCHT ? G.GEMISCHT : +k.dataset.lage); });
  // Tasten: C D E F G A H nennen den Ton, mit allen zwölf Tönen auch B und Umschalt + C D F G A (Cis Dis Fis Gis Ais); Enter oder Leertaste geht weiter
  document.addEventListener("keydown", (e) => {
    if (ansicht !== "ueben" || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = G.tonVonTaste(e.key, e.shiftKey, G.vorratVon(R.toene));
    if (k !== null && R.phase === "frage" && R.st.frage.art === "benennen") { e.preventDefault(); antworte(k); return; }
    if ((e.key === "Enter" || e.key === " ") && R.phase === "bereit" && !/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)) { e.preventDefault(); startRunde(); return; }
    if ((e.key === "Enter" || e.key === " ") && (R.phase === "pause" || R.phase === "weiter") && !/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)) { e.preventDefault(); weiter(); }
  });
  // Ist die Seite nicht sichtbar (anderer Tab, Bildschirm aus), steht die Uhr
  document.addEventListener("visibilitychange", () => { if (document.hidden || ansicht !== "ueben") R.uhr.halt(jetzt()); else uhrStarten(); });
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
