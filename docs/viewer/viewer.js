// Üben am Notenblatt: das Blatt steht ruhig, ein Strich läuft mit, beim Aufnehmen wächst über jeder
// Notenzeile der Rückmelde-Streifen. Dazu Lernpfad (Schritte mit Sternen), Spuren, Tempo, Schleife.
// Ohne gewählte Stimme ist es der Noten-Viewer (Abspielen mit mitlaufendem Strich).
// Konzept: konzept/erledigt/trainer.md. Zeiten in ganzen Noten (wie im Lied-JSON).
//
// Jeder Notenkopf/Pause/Taktstrich im SVG trägt data-t (Zeit) und data-sys (Startzeit seiner Notenzeile);
// daraus werden Strich- und Streifenposition interpoliert.

import { rangeFor, median, kammerton, KAMMERTOENE, setzeKammerton } from "../js/erkennung.js?v=40144484";
import { Erkennerdienst } from "../js/erkenner.js?v=40144484";
import { Lastwaechter, wechselText, auswertenBis, rollen, NOETIG } from "../js/lastwaechter.js?v=40144484";
import { NACHLAUF, offen, nachholen } from "../js/nachlauf.js?v=40144484";
import { echteBereiche, ersetzeBereich, merkForm, wiederAuswerten } from "../js/aufnahme.js?v=40144484";
import { bewerte, zielNoten, luecken, sterne, noteName, rauschdeckel, flussFuer, akkordeFuer, versatzText, bisZumEndeGehoert } from "../js/bewertung.js?v=40144484";
import { Mikro, einstellungen, fehlerText, gemerkteKennung, standardVerzoegerung, wav } from "../js/mikro.js?v=40144484";
import { mikroCheck } from "../js/mikrocheck.js?v=40144484";
import { wachHalter } from "../js/wach.js?v=40144484";
import { protokoll as P, seitenStempel, knopfAnbinden, KNOPF_TEXT, dB, messpunktStatistik, rohStatistik, urteilSumme, pausenZeile, versatzZeile, fehltZeilen, spurZeilen, schwellenZeilen, schwelleBei, SPUR_LEGENDE, wiedergabeZeile } from "../js/protokoll.js?v=40144484";
import { stimmgeraet } from "../js/stimmgeraet.js?v=40144484";
import * as A from "../js/abzeichen.js?v=40144484";
import * as K from "../js/kurs.js?v=40144484";
import * as TP from "../js/tempi.js?v=40144484";
import { tempoWahl } from "./tempowahl.js?v=40144484";
import * as WD from "../js/wiedergabe.js?v=40144484";
import { Tonpuffer } from "../js/tonpuffer.js?v=40144484";
import * as ST from "./streifen.js?v=40144484";
import * as U from "../js/uebung.js?v=40144484";
import { pedalAnbinden } from "../js/pedalanzeige.js?v=40144484";
import * as L from "../js/liste.js?v=40144484";
import * as S from "../js/schutz.js?v=40144484";
import { tonFuerTonSeite } from "./tonfuerton-seite.js?v=40144484";
import { abfrage } from "../js/schutzabfrage.js?v=40144484";
import { lageAus, zeigeLage } from "../js/hals.js?v=40144484";
import { lageName } from "../js/griffbrett.js?v=40144484";
import { griffhilfe } from "./griffhilfe.js?v=40144484";
import { gehoerterTon } from "./gehoert.js?v=40144484";
import { trainerKlingt } from "../js/tonanzeige.js?v=40144484";

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Knopfleiste unten statt links: Handy hochkant und Handy quer (wenig Höhe) – gleiche Bedingung wie in viewer.css
const LEISTE_UNTEN = matchMedia("(max-width: 760px), (max-height: 500px)");
// Schmale Bildschirme (Handy hochkant und quer): ein Blatt mit schmaler Ansicht (Lochzeile mit `pagesNarrow`, ein Takt je Zeile; Schüttelei-Karte)
// zeigt diese – ohne seitliches Wischen
const SCHMAL = matchMedia("(max-width: 699px)");
// Gemerkte Einstellungen: je Stück und Stimme (Schlüsselnamen und Übernahme der alten in js/uebung.js)
const store = {
  get(name, d, stimme) { try { const v = localStorage.getItem(U.schluessel(name, V.song.id, stimme)); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(name, v, stimme) { try { localStorage.setItem(U.schluessel(name, V.song.id, stimme), JSON.stringify(v)); } catch { /* egal */ } },
};

const V = {
  song: null, part: null, sheet: null,
  pfad: null,              // worunter Lernpfad, Stand und Einstellungen liegen: die Stimme, bei einem Lagenstück der gemeinsame Pfad (K.LAGEN_PFAD)
  lagen: null,             // Lagenstück: seine Lagen; dann bestimmt der gewählte Schritt die Stimme (V.part), Blatt, Farbe und Griffhilfe
  svg: new Map(),          // Blätter eines Lagenstücks, vorab geholt: der Lagenwechsel geht damit ohne Warten
  systems: [], pos: 0, lastSys: null, zoom: 1,
  tempo: 50, bereich: null, wiederholen: false, folgen: true,
  strich: true,            // Noten ohne Stimme: Strich zeigen (ein-/ausschaltbar); mit Stimme immer an
  spuren: { ...K.SPUREN.frei }, aufnSpur: 0.8,
  aufnMetro: false,        // Metronom beim Aufnehmen ohne Kopfhörer
  anfangston: false,       // vor dem Einzählen den ersten eigenen Ton vorspielen
  schritte: [], schritt: null, frei: false,
  stelle: null,            // Schritt an der Stelle eines Verweises geübt (notengleicher Teil): sonst null
  lauf: null,              // laufendes Abspielen/Aufnehmen
  mik: null, ana: null, offBlock: null,
  neuNr: 0,                // zählt neue Aufnahmen und Schrittwechsel: eine spätere Wertung zeigt sich dann nicht mehr (werten)
  loeschNr: 0,             // zählt „Streifen löschen“: eine spätere Wertung bringt dann weder Streifen noch Zusammenfassung zurück
  gehoert: null,           // Anzeige „Gehörter Ton“ (nur Lagenübungen, gehoert.js)
  aufn: { urteile: new Map(), env: [], linie: [], bereiche: [], pausen: [] },
  roh: null,               // letzte Aufnahme (Abtastwerte) zum Anhören
  wahl: null,              // Schleife: 0 = Anfangstakt antippen, Zahl = Anfang gewählt
  stuecke: [],             // die Liederliste, bereinigt (A.stueckeVon): Titel, Stimmen und Motive für die Abzeichen
  abzMeldung: "",          // „🏅 Sopran · Stille Nacht ist jetzt Silber: Ganzes Stück“ in der Schrittzeile, bis ein anderer Schritt oder ein neuer Lauf kommt
};
globalThis.VKV = V;        // zum Nachsehen in der Browser-Konsole

// Die Tonerkennung rechnet im Worker (js/erkenner.js): die Messpunkte kommen etwas später, darum wartet alles, was einen Lauf
// wertet oder auf der Wertung aufbaut, den Rückstand ab (erkennung.danach)
const erkennung = new Erkennerdienst({ log: (t) => P.schreibe("erkennung", t) });
// Nach Aussetzern bekommt der nächste Durchgang einen größeren Tonpuffer; was der später klingt, rechnen Strich und Wertung ein
const puffer = new Tonpuffer(SY, { log: (t) => P.schreibe("uebung", t), darf: () => !V.lauf });
V.puffer = puffer;   // zum Nachsehen und Messen
// Am ausgelasteten Rechner spart die Seite bei Anzeige und Zeitpunkt, nie bei der Wertung (js/lastwaechter.js);
// ?laststufe=1|2 hält eine Stufe fest (zum Ausprobieren und Messen)
const lastFest = new URLSearchParams(location.search).get("laststufe");
const waechter = new Lastwaechter({ fest: ["0", "1", "2"].includes(lastFest) ? +lastFest : null });
document.addEventListener("visibilitychange", () => waechter.pause());
Object.assign(V, { erkennung, waechter });   // zum Nachsehen und Messen
// Wer die Seite verlässt, während „wird ausgewertet …“ steht, soll Sterne und Streifen nicht verlieren
addEventListener("pagehide", () => erkennung.sofort());
addEventListener("pagehide", () => startAbbrechen());   // ein wartender Start soll nicht erst beim Zurückkommen beginnen
addEventListener("pageshow", (e) => { if (e.persisted && V.mik && V.mik.offen && !V.lauf) verbinden(); });

// ------------------------------------------------------------------ Lage
// Stimme bzw. Blatt `lage<n>` (Lagenübungen): Kopfbereich in der Lagenfarbe, darunter der Gitarrenhals (../js/hals.js). Alle
// anderen Stücke und Blätter bleiben, wie sie sind.
function zeigeHals(kennung) {
  const lage = lageAus(kennung), kopfbereich = document.querySelector(".kopfbereich"), leiste = $("halsleiste");
  if (lage !== null) zeigeLage(kopfbereich, leiste, lage);
  else delete kopfbereich.dataset.lage;
  leiste.hidden = lage === null;
  kopfbereich.classList.toggle("mit-hals", lage !== null);
  return lage;
}

// Unter der Kopfleiste einer Lagenübung mit Stimme: die Griffhilfe (griffhilfe.js) und der gehörte Ton (gehoert.js). Ändert
// die Zeile ihre Höhe, richtet sich das Blatt danach (kopfGeaendert)
function lagenZeile() {
  if (!V.part || lageAus(V.part.id) === null) return;
  const zeile = $("lagenhilfe");
  zeile.hidden = false;
  griffhilfe(zeile, V.part);   // beim Lagenwechsel wird nur dieser Kasten ersetzt (neueGriffhilfe), der gehörte Ton läuft weiter
  V.gehoert = gehoerterTon(zeile, {
    offen: () => !!(V.mik && V.mik.offen && SY.ctx.state === "running"),
    oeffnen: () => { SY.ensure(); SY.ctx.resume(); if (!(V.mik && V.mik.offen)) micEin(false); },
    klingt: () => !!V.lauf && trainerKlingt(V.lauf, kopfhoerer(), SY.ctx.currentTime),
    spaeter: () => puffer.zusatz(),
  });
  let hoehe = null;
  new ResizeObserver(() => { const h = zeile.offsetHeight; if (hoehe !== null && h !== hoehe) kopfGeaendert(); hoehe = h; }).observe(zeile);
}

// Lagenwechsel: die Griffhilfe der neuen Lage an die Stelle der alten, aufgeklappt bleibt aufgeklappt
function neueGriffhilfe() {
  const zeile = $("lagenhilfe"), alt = zeile.querySelector(".griffhilfe");
  const offen = !!alt?.open;
  alt?.remove();
  griffhilfe(zeile, V.part);
  const neu = zeile.querySelector(".griffhilfe"), gehoert = zeile.querySelector(".gehoert");
  if (!neu) return;
  if (gehoert) zeile.insertBefore(neu, gehoert);
  neu.open = offen;
}

// Rechner (Leiste links): die Leiste steht fest am Bildschirm, direkt unter Kopfleiste, Hals und Schrittzeile. Was im Kopf
// darunter folgt (Griffhilfe, Abzeichen-Meldung, Zusammenfassung), steht rechts daneben (viewer.css); die aufgeklappte
// Schrittliste darf sie überdecken. Gemerkt wird die größte Höhe seit dem letzten Ändern der Fenstergröße.
const LEISTE_UNTER = [".kopf", "#halsleiste", ".schrittzeile"];
let leisteOben = 0;
function leisteSetzen() {
  if (!$("schrittListe").hidden) return;
  const h = LEISTE_UNTER
    .reduce((summe, sel) => summe + (document.querySelector(`.kopfbereich ${sel}`)?.offsetHeight || 0), 0);
  if (h <= leisteOben) return;
  leisteOben = h;
  document.documentElement.style.setProperty("--leiste-oben", `${h}px`);
}
function leisteBeobachten() {
  const beobachter = new ResizeObserver(leisteSetzen);
  for (const sel of LEISTE_UNTER) beobachter.observe(document.querySelector(`.kopfbereich ${sel}`));
  addEventListener("resize", () => { leisteOben = 0; leisteSetzen(); });
}

// ------------------------------------------------------------------ Start
// Versionsstempel (tools/stempel.py) auch an die Daten hängen, sonst mischt der Browser alte und neue Stände
const VER = new URL(import.meta.url).search;
const mitVer = (u) => u + (u.includes("?") ? VER.replace("?", "&") : VER);

async function init() {
  P.anbinden({ stempel: seitenStempel() });
  P.schreibe("seite", SPUR_LEGENDE);
  const q = new URLSearchParams(location.search);
  zeigeHals(q.get("part") || q.get("sheet"));   // schon vor dem Laden (und vor der Passwortfrage) in der richtigen Farbe
  // ohne Angabe eines Stücks das erste der Liederliste (Konzept 5.5)
  // Ein geschütztes Stück (`protected` in der Liste) liegt verschlüsselt (.enc): die Seite fragt nach dem Passwort (js/schutz.js)
  const liste = await L.ladeListe("../", VER).catch(() => null);
  V.stuecke = A.stueckeVon(liste);
  const id = q.get("song") || L.erstesStueck(liste);
  const eintrag = liste && (liste.stuecke || []).find((e) => e.id === id);
  V.song = await S.ladeJson(mitVer(S.songUrl("../", eintrag, id)), { abfrage });
  try { U.uebernehmeAlte(localStorage); } catch { /* kein Speicher: nichts zu übernehmen */ }
  // Lagenstück (alle Stimmen `lage<n>`): ein gemeinsamer Lernpfad. `part=lagen` öffnet ihn beim nächsten offenen Schritt, `part=lage<n>`
  // (auch die alten Adressen) bei dieser Lage; welche Stimme dann gilt, sagt `startStimme`
  const wunsch = q.get("part"), lagen = K.lagenVon(V.song.parts), wunschLage = lageAus(wunsch);
  V.lagen = lagen && (wunsch === K.LAGEN_PFAD || lagen.includes(wunschLage)) ? lagen : null;
  V.part = V.lagen ? V.song.parts.find((p) => p.id === `lage${lagen[0]}`) : V.song.parts.find((p) => p.id === wunsch) || null;
  V.pfad = V.lagen ? { id: K.LAGEN_PFAD } : V.part;
  document.body.classList.toggle("mit-stimme", !!V.part);
  // Gemerkten Stand umschreiben, noch vor dem ersten `await`: „fertig“ (Knopf, Pedal) darf erst danach schreiben können
  if (V.lagen) K.uebernimmLagen(V.song);   // die Ergebnisse der Lagen wandern in den gemeinsamen Pfad
  else if (V.part) {
    K.uebernimmEinTeil(V.song, V.part);   // ohne „Teil 1“: sein Ergebnis gehört jetzt „Das ganze Stück“
    K.uebernimmVerweise(V.song, V.part);   // nichts mehr übersprungen: die Ergebnisse wandern mit den Nummern
  }
  K.merkeZuletzt(V.song, V.pfad);   // „weiter üben“ auf der Startseite
  if (V.lagen) startStimme(wunschLage);
  // Kopfleiste: am Handy nur der Name („Sopran“, bei langen Namen der Kurzname der Stimme: „Ukulele“), das Eingeklammerte
  // („Melodie“) und das Stück stehen klein daneben (ab 600px) bzw. im Tooltip und für Vorleser (kopf.css)
  // Das Notenblatt einer Lage ohne Stimme (?sheet=lage0) nennt die Lage statt „Noten“: die Farbe steht nie allein.
  const handy = matchMedia("(max-width: 599px)"), flach = matchMedia("(max-height: 500px)");
  kopfSetzen = () => {
    const kn = L.kopfName(V.part);
    const lage = zeigeHals(V.part ? V.part.id : $("sheetSelect").value), blatt = !V.part && lage !== null ? lageName(lage) : null;
    // Lagenstück quer am Handy: neben den Lagen-Knöpfen des freien Übens ist nur für „V. Lage“ Platz
    $("partName").textContent = blatt || (handy.matches || (V.lagen && flach.matches) ? kn.kurz : kn.name);
    $("songTitle").textContent = [blatt ? "Noten" : kn.klammer, V.song.title].filter(Boolean).join(" · ");
    $("kopfTitel").title = `${blatt ? `Noten · ${blatt}` : kn.voll} · ${V.song.title}`;
    document.title = `${V.part ? V.part.name : blatt ? `Noten ${blatt}` : "Noten"} · ${V.song.title}`;
  };
  handy.addEventListener("change", kopfSetzen);
  flach.addEventListener("change", kopfSetzen);

  // Blatt: das eigene der Stimme (nur sie), sonst das erste, auf dem sie steht
  const sel = $("sheetSelect");
  for (const s of V.song.sheets) { const o = document.createElement("option"); o.value = s.id; o.textContent = s.title; sel.appendChild(o); }
  const eigen = V.part && U.eigenesBlatt(V.song.sheets, V.part.id);
  sel.value = (!V.lagen && q.get("sheet")) || (eigen ? eigen.id : store.get("sheet", "partitur"));
  if (!V.song.sheets.some((s) => s.id === sel.value)) sel.value = V.song.sheets[0].id;
  kopfSetzen();
  lagenZeile();
  leisteBeobachten();

  const pk = V.pfad ? V.pfad.id : "-";
  V.tempo = store.get("tempo", V.song.tempo, pk);
  V.spuren = { ...K.spurenFuer(V.part, "frei", V.song), ...gemerkteSpuren(pk) };   // spuren2: ältere Einstellungen mit Begleitung verwerfen
  V.aufnMetro = store.get("aufnMetro", false, pk);
  V.anfangston = store.get("anfangston", !!V.part && (V.part.kind === "voice" || V.part.kind === "harmonica"), pk);
  V.zoom = store.get("zoom", window.innerWidth < 700 ? 1.6 : 1);
  V.folgen = store.get("folgen", true);
  V.strich = V.part ? true : store.get("strich", true);
  V.frei = store.get("frei", false, pk);
  ladeAufnahme();
  if (V.lagen) freiLagenBauen();

  sel.addEventListener("change", async () => { if (!V.part) store.set("sheet", sel.value); kopfSetzen(); anhalten("Stopp (Blatt gewechselt)"); await loadSheet(); });
  $("playBtn").addEventListener("click", () => (V.lauf || wartend ? anhalten() : starten("play")));
  $("recBtn").addEventListener("click", aufnehmenDruecken);
  $("tempoBtn").addEventListener("click", (e) => popup(e.currentTarget, tempoPop));
  $("loopBtn").addEventListener("click", (e) => popup(e.currentTarget, schleifePop));
  $("spurenBtn").addEventListener("click", (e) => popup(e.currentTarget, spurenPop));
  $("mehrBtn").addEventListener("click", (e) => popup(e.currentTarget, mehrPop));
  $("strichBtn").addEventListener("click", () => { V.strich = !V.strich; store.set("strich", V.strich); drawCursor(false); kopf(); });
  $("ampel").addEventListener("click", () => openCheck());
  $("stimmBtn").addEventListener("click", stimmen);
  if (V.part) {
    $("stimmBtn").hidden = !(V.part.kind === "fretted" || V.part.kind === "voice");
    $("stimmBtn").querySelector("small").textContent = V.part.kind === "voice" ? "Anfangs\u00ADton" : "Stim\u00ADmen";
  }
  $("fertigBtn").addEventListener("click", () => { const st = K.stand(V.song, V.pfad); K.setzeFertig(V.song, V.pfad, !st.fertig); kopf(); });
  $("schrittName").addEventListener("click", () => { $("schrittListe").hidden = !$("schrittListe").hidden; });
  $("weiterBtn").addEventListener("click", () => weiterGehen());
  $("nochmalBtn").addEventListener("click", () => { waehleSchritt(V.schritt); starten("rec"); });
  $("zumPfad").addEventListener("click", () => { V.frei = false; store.set("frei", false, pk); waehleSchritt(K.naechster(V.schritte, K.stand(V.song, V.pfad))); });
  // Tasten: r = aufnehmen/stopp, Esc = Popup zu. Die Leertaste und die übrigen Tasten des Fußpedals (Bild auf/ab, Pos1, Ende)
  // laufen über js/pedal.js – je nach Seite: mit Stimme aufnehmen, ohne Stimme abspielen (pedalSeite); nicht in Feldern, nicht
  // bei offenem Popup oder Mikro-Check
  document.addEventListener("keydown", (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === "r" && V.part) { e.preventDefault(); aufnehmenDruecken(); }
    if (e.key === "Escape") popupZu();
  });
  pedalAnbinden(pedalSeite());
  document.addEventListener("click", (e) => { if (!e.target.closest(".pop, .randleiste button")) popupZu(); });
  let rt = 0, breite = window.innerWidth;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => {
    // Nur die Höhe anders, während das Ergebnis dasteht (am Handy die Adressleiste beim eigenen Rollen): nicht zum Strich springen
    const bleibt = window.innerWidth === breite && !$("zusammenfassung").hidden;
    breite = window.innerWidth; neuMessen(bleibt);
  }, 150); });
  SCHMAL.addEventListener("change", async () => {          // Gerät gedreht oder Fenster verändert: die andere Fassung des Blatts laden
    if (!U.schmaleAnsicht(V.sheet) || V.schmal === SCHMAL.matches) return;
    V.zoom = store.get("zoom", window.innerWidth < 700 ? 1.6 : 1);     // ohne gemerkte Größe gilt die Vorgabe der neuen Breite
    if (V.sheet.html) { V.schmal = SCHMAL.matches; applyZoom(); neuMessen(); return; }   // die Karte bleibt geladen, sie passt sich selbst an
    if (V.lauf || wartend) anhalten("Stopp (Bildschirm gedreht)");
    await loadSheet();
  });
  document.addEventListener("vk-thema", () => zeichneAlle());
  if (V.part) {
    if (einstellungen.laden().geprueft) micEin(true);   // still einschalten, wenn schon eingerichtet
    setInterval(ampel, 250);
  }
  if (V.lagen) await Promise.all(V.song.sheets.flatMap((s) => [...(s.pages || []), ...(s.pagesNarrow || [])]).map(holeSvg));   // alle Lagen, damit der Wechsel sofort geht
  await loadSheet();
  zeigeLast();   // nur mit ?laststufe=2 gleich zu sehen
}

// ------------------------------------------------------------------ Blatt
async function holeSvg(u) {
  if (!V.svg.has(u)) V.svg.set(u, /\.enc$/.test(u) ? await S.ladeText(mitVer(u), { abfrage }) : await fetch(mitVer(u)).then((r) => r.text()));
  return V.svg.get(u);
}
// Die Seiten des gewählten Blatts neu anlegen (leer); gibt den Behälter und den Platzhalter am Ende zurück
function blattLeeren() {
  V.sheet = V.song.sheets.find((s) => s.id === $("sheetSelect").value);
  V.schmal = U.schmaleAnsicht(V.sheet) && SCHMAL.matches;
  const root = $("pages"); root.innerHTML = "";
  const inner = document.createElement("div"); inner.className = "pages-inner"; root.appendChild(inner);
  const ende = document.createElement("div"); ende.className = "pages-ende"; ende.setAttribute("aria-hidden", "true");
  if (seitenBeobachter) seitenBeobachter.disconnect();   // die alten Seiten sind weg; die neuen werden unten beobachtet
  applyZoom();
  V.systems = []; V.lastSys = null; V.strichEl = null; V.breit = false;
  return { inner, ende };
}
function seitenEinsetzen(inner, svgs) {
  svgs.forEach((txt, i) => {
    const pg = document.createElement("div"); pg.className = "page"; pg.dataset.page = i;
    pg.innerHTML = txt;
    const cur = document.createElement("div"); cur.className = "cursor"; cur.hidden = true; pg.appendChild(cur);
    pg.addEventListener("click", (e) => onPageClick(e, pg));
    inner.appendChild(pg);
    seiteBeobachten(pg);
    cropSvg(pg.querySelector("svg"));
  });
}
const seitenVon = () => (V.schmal ? V.sheet.pagesNarrow : V.sheet.pages);

async function loadSheet() {
  const { inner, ende } = blattLeeren();
  if (V.sheet.html) {
    const pg = document.createElement("div"); pg.className = "page html";
    const fr = document.createElement("iframe"); fr.title = V.sheet.title;
    pg.appendChild(fr); inner.appendChild(pg);
    V.karte = null;
    fr.addEventListener("load", () => { karteVerbinden(fr); karteEinpassen(fr); });
    if (/\.enc$/.test(V.sheet.html)) fr.srcdoc = await S.ladeText(mitVer(V.sheet.html), { abfrage });   // geschützt: entschlüsselt einsetzen
    else fr.src = mitVer(V.sheet.html);
  } else seitenEinsetzen(inner, await Promise.all(seitenVon().map(holeSvg)));
  if (!V.sheet.html) inner.appendChild(ende);   // Platz unten (platzUnten)
  neuMessen();
  if (V.part) {
    baueSchritte();
    abzeichenPruefen(false);   // was der Stand schon hergibt (7.3), jetzt, wo die Zahl der Teile da ist: ohne Meldung
    // die Liste ist neu gebaut: den gewählten Schritt über die Kennung auf ihr Objekt umhängen, Tempo, Spuren und Stelle bleiben
    const gleich = V.schritt && V.schritte.find((s) => s.id === V.schritt.id);
    if (gleich) {
      V.schritt = gleich;
    } else if (V.frei) { V.bereich = store.get("bereich", null, V.pfad.id); zeichneBereich(); }
    else waehleSchritt(V.schritte.find((s) => s.id === V.startSchritt) || K.naechster(V.schritte, K.stand(V.song, V.pfad)), true);
  }
  kopf();
}

function cropSvg(svg) {
  if (!svg) return;
  try {
    const bb = svg.getBBox(), pad = 3;
    svg.setAttribute("viewBox", `${bb.x - pad} ${bb.y - pad} ${bb.width + 2 * pad} ${bb.height + 2 * pad}`);
    svg.removeAttribute("width"); svg.removeAttribute("height");
  } catch { /* dann eben mit Rand */ }
}

function neuMessen(ohneRollen) {
  measure();
  zeilenOberkanten();
  if (V.part) {
    ST.lanes(V.systems);
    ST.aufbauen(V.systems, tippStreifen);
  }
  zeichneBereich();
  zeichneAlle();
  platzUnten();
  const box = $("pages"); V.breit = box.scrollWidth > box.clientWidth + 4;   // seitlich scrollbar? (drawCursor liest es nicht in jedem Bild)
  drawCursor(!V.lauf && !ohneRollen);
}

function measure() {
  const bySys = new Map();
  document.querySelectorAll(".page").forEach((pg) => {
    const pr = pg.getBoundingClientRect(); const W = pr.width; pg._breite = W;
    pg.querySelectorAll("g.vk").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) return;
      const t = parseFloat(el.dataset.t), sys = el.dataset.sys;
      if (Number.isNaN(t) || sys === "") return;
      const key = `${pg.dataset.page}|${sys}`;
      if (!bySys.has(key)) bySys.set(key, { page: +pg.dataset.page, el: pg, t0: parseFloat(sys), items: [], top: 1e9, bottom: -1e9 });
      const s = bySys.get(key);
      s.items.push({ t, x: (r.left + r.width / 2 - pr.left) / W, bar: el.dataset.k === "bar" });
      s.top = Math.min(s.top, (r.top - pr.top) / W);
      s.bottom = Math.max(s.bottom, (r.bottom - pr.top) / W);
    });
  });
  const old = new Map(V.systems.map((s) => [`${s.page}|${s.t0}`, s]));
  const systems = [...bySys.values()].sort((a, b) => a.t0 - b.t0);
  for (const s of systems) {
    const byT = new Map();
    for (const it of s.items) {
      const k = it.t.toFixed(5);
      if (!byT.has(k)) byT.set(k, { t: it.t, notes: [], bars: [] });
      (it.bar ? byT.get(k).bars : byT.get(k).notes).push(it.x);
    }
    const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
    s.pts = [...byT.values()].map((v) => ({ t: v.t, x: v.notes.length ? med(v.notes) : med(v.bars) })).sort((a, b) => a.t - b.t);
    for (let i = 1; i < s.pts.length; i++) s.pts[i].x = Math.max(s.pts[i].x, s.pts[i - 1].x);
    delete s.items;
    const o = old.get(`${s.page}|${s.t0}`);   // Canvas, Blase und Band einer früheren Messung weiterverwenden
    if (o) { s.canvas = o.canvas; s.blase = o.blase; s.band = o.band; }
  }
  systems.forEach((s, i) => { s.t1 = i + 1 < systems.length ? systems[i + 1].t0 : V.song.length; });
  V.systems = systems;
}

// Oberkante jeder Notenzeile samt allem, was dazugehört (Akkorde, Tempoangabe, Text über dem System): von der Oberkante der Noten
// (s.top) nach oben, solange der Abstand zum nächsten Zeichen im Blatt höchstens ZEILE_LUECKE (Seitenbreiten) beträgt. Dorthin
// blättert der Lauf, damit die Zeile ganz oben steht – s.top allein (Noten, Taktstriche) ließe Akkorde unter dem Kopf verschwinden.
const ZEILE_LUECKE = 0.04;
function zeilenOberkanten() {
  const byPage = new Map();
  for (const s of V.systems) { if (!byPage.has(s.el)) byPage.set(s.el, []); byPage.get(s.el).push(s); }
  for (const [pg, list] of byPage) {
    const svg = pg.querySelector("svg"); if (!svg) continue;
    const pr = pg.getBoundingClientRect(), W = pr.width;
    const iv = [];
    svg.querySelectorAll("path, text, rect, line, polygon, polyline, ellipse, circle, use").forEach((e) => {
      const r = e.getBoundingClientRect();
      if (r.width || r.height) iv.push([(r.top - pr.top) / W, (r.bottom - pr.top) / W]);
    });
    iv.sort((a, b) => a[0] - b[0]);
    const bloecke = [];
    for (const [a, b] of iv) {
      const l = bloecke[bloecke.length - 1];
      if (l && a <= l[1] + ZEILE_LUECKE) l[1] = Math.max(l[1], b); else bloecke.push([a, b]);
    }
    list.sort((a, b) => a.top - b.top);
    list.forEach((s, i) => {
      const bl = bloecke.find(([a, b]) => a <= s.top + 0.002 && b >= s.top);
      s.oben = Math.max(bl ? bl[0] : s.top, i ? list[i - 1].bottom : 0, 0);
      if (s.oben > s.top) s.oben = s.top;
      s.ende = bl ? bl[1] : s.bottom;
    });
    // Unterkante samt Liedtext: derselbe Block nach unten, höchstens bis zur nächsten Zeile (für zeigeGespielt)
    list.forEach((s, i) => { s.unten = Math.max(s.bottom, Math.min(s.ende, i + 1 < list.length ? list[i + 1].oben : s.ende)); });
  }
}
// Oberkante der Zeile fürs Blättern: der Rückmelde-Streifen darüber zählt nur mit, wenn er gerade etwas zeigt (Aufnahme läuft, Blase
// oder Urteile einer Aufnahme stehen da); sonst die Oberkante samt Akkorden und Text
function streifenZeigt(s) {
  if (!s.lane || !V.part) return false;
  const aufnehmen = !!V.lauf && V.lauf.art === "rec", blase = !!(s.blase && !s.blase.hidden);
  const ziel = aufnehmen || blase ? [] : zielNoten(V.part).map((n) => ({ n, i: V.part.notes.indexOf(n) }));
  return WD.streifenZeigt(s, { aufnehmen, blase, ziel, urteile: V.aufn.urteile, bereiche: V.aufn.bereiche });
}
const zeilenOben = (s) => Math.min(streifenZeigt(s) ? s.lane.top : Infinity, s.oben === undefined ? s.top : s.oben);
// Abstand zur Oberkante des Fensters, bis zu dem die Zeile beim Blättern unter den Kopfbereich rückt
const ZEILE_RAND = 12;
// Wohin die Seite für die Zeile `s` rollt: ihre Oberkante (`zeileOben`, im Blatt) unter den Kopfbereich; reicht der Platz bis
// zur unteren Leiste nicht, weiter, bis die Noten ganz zu sehen sind (WD.blattZeile). `notenOben`: was dabei nicht unter den Kopf darf
function zeilenZiel(s, zeileOben = zeilenOben(s), notenOben = s.top) {
  const r = s.el.getBoundingClientRect(), W = seitenBreite(s.el);
  const kopfUnten = document.querySelector(".kopfbereich").getBoundingClientRect().bottom;
  const leisteOben = window.innerHeight - (LEISTE_UNTEN.matches ? document.querySelector(".randleiste").offsetHeight : 0);
  return WD.blattZeile(window.scrollY, { zeileOben: r.top + (zeileOben - 0.008) * W, notenOben: r.top + notenOben * W, notenUnten: r.top + s.bottom * W },
    { kopfUnten, leisteOben }, ZEILE_RAND);
}

// Damit auch die letzten Zeilen ganz nach oben rücken können, bekommt das Blatt unten so viel Platz, wie dafür fehlt (gerechnet ohne
// Streifen, dem ungünstigsten Fall: ohne ihn steht die Zeile am tiefsten im Blatt)
function platzUnten() {
  const sp = document.querySelector(".pages-ende"); if (!sp) return;
  const GROSS = 10000;
  sp.style.height = `${GROSS}px`;   // erst groß, damit scrollHeight die Höhe des Inhalts zeigt (sie ist sonst nie unter der Fensterhöhe)
  const s = V.systems[V.systems.length - 1];
  if (!s) { sp.style.height = "0px"; return; }
  const inhalt = document.documentElement.scrollHeight - GROSS;
  const ziel = zeilenZiel(s, s.oben === undefined ? s.top : s.oben);
  sp.style.height = `${Math.max(0, Math.ceil(ziel + window.innerHeight - inhalt))}px`;
}

// Der Kopfbereich ist höher oder niedriger geworden: Platz unten neu, und die aktuelle Notenzeile bleibt ganz zu sehen
function kopfGeaendert() {
  platzUnten();
  const s = systemAt(V.pos); if (!s) return;
  const r = s.el.getBoundingClientRect(), W = seitenBreite(s.el);
  const oben = document.querySelector(".kopfbereich").getBoundingClientRect().bottom;
  const unten = window.innerHeight - (LEISTE_UNTEN.matches ? document.querySelector(".randleiste").offsetHeight : 0);
  if (r.top + (zeilenOben(s) - 0.008) * W < oben || r.top + (s.unten ?? s.bottom) * W > unten) rolleZu(s);
}

const systemAt = (t) => { let s = null; for (const x of V.systems) if (x.t0 <= t + 1e-9) s = x; return s; };
function xAt(s, t) {
  const p = s.pts; if (!p.length) return null;
  if (t <= p[0].t) return p[0].x;
  for (let i = 0; i < p.length - 1; i++) if (t < p[i + 1].t) return p[i].x + (p[i + 1].x - p[i].x) * (t - p[i].t) / (p[i + 1].t - p[i].t);
  return p[p.length - 1].x;
}
function tAt(s, x) {
  const p = s.pts;
  if (x <= p[0].x) return p[0].t;
  for (let i = 0; i < p.length - 1; i++) if (x < p[i + 1].x && p[i + 1].x > p[i].x) return p[i].t + (p[i + 1].t - p[i].t) * (x - p[i].x) / (p[i + 1].x - p[i].x);
  return p[p.length - 1].t;
}

function setZoom(z) { V.zoom = clamp(Math.round(z * 10) / 10, 0.6, 2.6); store.set("zoom", V.zoom); applyZoom(); neuMessen(); }
function applyZoom() {
  const inner = document.querySelector(".pages-inner"); if (!inner) return;
  const z = U.blattZoom(V.zoom, V.schmal, !!V.sheet?.html);
  inner.style.width = `min(${Math.round(z * 100)}%, ${Math.round(z * 900)}px)`;
}

// ------------------------------------------------------------------ Strich
// Der Strich läuft in jedem Bild der Anzeige. Auf einem Mittelklasse-Handy darf das kein Layout erzwingen: gelesen wird
// nur, wenn sich etwas ändert (Zeilenwechsel, Sprung, breites Blatt), die Breite der Seite kommt aus einer Messung
// (neuMessen, ResizeObserver) statt aus getBoundingClientRect, und geschrieben wird nur, wenn sich ein Wert um mehr als
// STRICH_PX ändert.
const STRICH_PX = 0.5;
const seitenBreite = (pg) => pg._breite || (pg._breite = pg.getBoundingClientRect().width);
let seitenBeobachter = null;
function seiteBeobachten(pg) {
  if (typeof ResizeObserver === "undefined") return;
  seitenBeobachter ||= new ResizeObserver((eintraege) => { for (const e of eintraege) e.target._breite = e.target.getBoundingClientRect().width; });
  seitenBeobachter.observe(pg);
}
const stricheSchreiben = (c, o) => {
  const w = c._w || (c._w = {});
  for (const k of ["left", "top", "height"]) if (w[k] === undefined || Math.abs(w[k] - o[k]) >= STRICH_PX) { w[k] = o[k]; c.style[k] = `${o[k]}px`; }
};

function drawCursor(force) {
  if (V.karte) karteJetzt();
  const s = systemAt(V.pos), x = s ? xAt(s, V.pos) : null;
  if (x === null) { if (V.strichEl) { V.strichEl.hidden = true; V.strichEl = null; } return; }
  const c = s.cursor || (s.cursor = s.el.querySelector(".cursor"));
  const neu = s !== V.lastSys, sk = zeilenKey(s), L = V.lauf;
  if (V.strichEl && V.strichEl !== c) V.strichEl.hidden = true;
  const box = $("pages");
  // Lesen vor Schreiben: breites Blatt (seitlich scrollbar) – wo steht der Strich im Fenster? Nur bei einem Zeilenwechsel oder
  // Sprung wird neu geprüft, ob das Blatt breiter ist als das Fenster; sonst gilt der Wert von der letzten Messung.
  if (neu || force) V.breit = box.scrollWidth > box.clientWidth + 4;
  const W2 = seitenBreite(s.el);
  const top = s.lane ? Math.min(s.lane.top, s.top) : s.top;
  const links = x * W2;
  let cx = null;
  if (V.breit && V.folgen) cx = s.el.getBoundingClientRect().left + links - 1.5 - box.getBoundingClientRect().left;
  stricheSchreiben(c, { left: links, top: (top - 0.008) * W2, height: (s.bottom - top + 0.02) * W2 });
  if (c.hidden) c.hidden = false;
  V.strichEl = c;
  const aus = !V.strich;
  if (c._aus !== aus) { c._aus = aus; c.classList.toggle("aus", aus); }   // ausgeblendet, aber vermessen – Mitscrollen läuft weiter
  if ((force || neu) && V.folgen && (V.lauf || force)) {
    const r = c.getBoundingClientRect();
    const oben = document.querySelector(".kopfbereich").getBoundingClientRect().bottom;
    const unten = window.innerHeight - (LEISTE_UNTEN.matches ? document.querySelector(".randleiste").offsetHeight : 0);
    const visible = r.top > oben + 10 && r.bottom < unten - 10;
    // im Lauf steht die Zeile samt Akkorden und Text oben (wie beim Vorblättern); sonst (Klick, Strich setzen) wie bisher am Strich
    const ziel = V.lauf ? r.top + (zeilenOben(s) - Math.min(s.lane ? s.lane.top : Infinity, s.top)) * seitenBreite(s.el) : r.top;
    // im Lauf ist zu dieser Zeile schon vorher gescrollt worden (vorBlaettern): je Zeile genau ein Sprung
    if (!(neu && L && L.vorKey === sk) && (!visible || (V.lauf && neu))) window.scrollTo({ top: Math.max(window.scrollY + ziel - oben - ZEILE_RAND, zeilenZiel(s)), behavior: force ? "auto" : rollen(waechter.stufe) });
  }
  if (L && V.folgen && !force) vorBlaettern(s, L, box);
  if (V.breit && V.folgen && !(L && L.vorVon === sk)) {   // nach dem Vorblättern gehört das seitliche Scrollen der nächsten Zeile
    if (neu || force) cx = c.getBoundingClientRect().left - box.getBoundingClientRect().left;   // nach dem Zeilenwechsel genau messen
    if (cx < box.clientWidth * 0.15 || cx > box.clientWidth * 0.8) box.scrollTo({ left: WD.blattSeitlich(box.scrollLeft, cx, box.clientWidth), behavior: V.lauf ? rollen(waechter.stufe) : "auto" });
  }
  V.lastSys = s;
}

// Ein paar Zehntel vor dem Ende der Zeile schon zur nächsten scrollen (je Zeile einmal, nur im Lauf): senkrecht wie beim
// Zeilenwechsel – die nächste Zeile oben unter dem Kopfbereich –, bei einem breiten Blatt auch seitlich zu ihrem Anfang.
const zeilenKey = (s) => `${s.page}|${s.t0}`;
function vorBlaettern(s, L, box) {
  const nx = WD.naechsteZeile(V.systems, s, V.pos, L.spw, L.to);
  if (!nx || L.vorKey === zeilenKey(nx)) return;
  L.vorKey = zeilenKey(nx); L.vorVon = zeilenKey(s);
  const pr = nx.el.getBoundingClientRect(), Wn = seitenBreite(nx.el);
  window.scrollTo({ top: zeilenZiel(nx), behavior: rollen(waechter.stufe) });
  if (V.breit) {
    const cx = pr.left + (xAt(nx, nx.t0) || 0) * Wn - 1.5 - box.getBoundingClientRect().left;
    if (cx < box.clientWidth * 0.15 || cx > box.clientWidth * 0.8) box.scrollTo({ left: WD.blattSeitlich(box.scrollLeft, cx, box.clientWidth), behavior: rollen(waechter.stufe) });
  }
}

// Start eines Laufs und Zurücksetzen der Stelle: das Blatt steht so wie im Lauf für die Zeile von V.pos – die Zeile samt Akkorden und
// Text oben unter dem Kopfbereich, ein breites Blatt an ihrer Stelle –, auch wenn die Zeile dieselbe wie zuletzt oder noch zu sehen
// ist. Sofort, nicht sanft. Läuft gerade noch ein sanftes Rollen (Vorblättern, zeigeGespielt), rechnet Chrome dessen letzten Schritt
// auf den Sprung drauf (gemessen: bis 50 px daneben): darum zwei Bilder später nachfassen – außer es wird inzwischen vorgeblättert.
function zurZeile() {
  const s = systemAt(V.pos);
  if (!V.folgen || !s || xAt(s, V.pos) === null) return;
  rolleZu(s);
  V.lastSys = s;   // gerollt ist schon: das erste Bild des Laufs rollt nicht noch einmal
  const nr = startNr;
  requestAnimationFrame(() => requestAnimationFrame(() => { if (nr === startNr && systemAt(V.pos) === s && !V.lauf?.vorKey) rolleZu(s); }));
}
function rolleZu(s) {
  const box = $("pages"), W = seitenBreite(s.el), pr = s.el.getBoundingClientRect();
  window.scrollTo({ top: zeilenZiel(s), behavior: "auto" });
  V.breit = box.scrollWidth > box.clientWidth + 4;
  if (V.breit) box.scrollTo({ left: WD.blattSeitlich(box.scrollLeft, pr.left + xAt(s, V.pos) * W - 1.5 - box.getBoundingClientRect().left, box.clientWidth), behavior: "auto" });
}

// Nach dem Ende einer Aufnahme wächst der klebende Kopfbereich um die Zusammenfassung. Weil der Browser dabei die Noten an ihrer
// Stelle hält (Scroll-Verankerung), läge die zuletzt gespielte Zeile darunter. Ist sie nicht ganz zu sehen, rückt sie an den unteren
// Rand – darüber steht so viel Blatt, wie Platz hat –, aber nie so weit, dass sie oben unter den Kopf gerät (quer: sie steht oben).
// Ein einziges Mal, und nicht, wenn inzwischen etwas anderes geschieht (neuer Lauf, anderer Schritt, Tipp ins Blatt) oder das
// Mitscrollen abgeschaltet ist.
function zeigeGespielt(L, pos, nr) {
  // erst im übernächsten Bild: dann hat der Kopf seine neue Höhe und der Browser die Noten verankert
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const s = systemAt(L.to - 1e-3);
    if (!s || !V.folgen || V.lauf || nr !== startNr || V.pos !== pos || $("zusammenfassung").hidden) return;
    const r = s.el.getBoundingClientRect(), W = seitenBreite(s.el);
    const top = r.top + (zeilenOben(s) - 0.008) * W, bot = r.top + (s.unten ?? s.bottom) * W;
    const oben = document.querySelector(".kopfbereich").getBoundingClientRect().bottom;
    const unten = window.innerHeight - (LEISTE_UNTEN.matches ? document.querySelector(".randleiste").offsetHeight : 0);
    if (top >= oben && bot <= unten) return;
    // passen die Noten nicht unter den Kopf, gilt dasselbe Ziel wie beim Start (zeilenZiel) – nur darf die Rückmeldung im Streifen
    // nicht unter den Kopf: hat beides keinen Platz, bleibt sie oben zu sehen
    const amRand = window.scrollY + top - oben - ZEILE_RAND, tiefer = zeilenZiel(s, zeilenOben(s), streifenZeigt(s) ? Math.min(s.lane.top, s.top) : s.top);
    window.scrollTo({ top: tiefer > amRand + 0.5 ? tiefer : Math.min(window.scrollY + bot - unten + ZEILE_RAND, amRand), behavior: rollen(waechter.stufe) });
  }));
}

function onPageClick(e, pg) {
  if (tft.hoert()) return;   // „Ton für Ton“: der Strich gehört der erwarteten Note
  const pr = pg.getBoundingClientRect(); const W = pr.width;
  const x = (e.clientX - pr.left) / W, y = (e.clientY - pr.top) / W;
  const cands = V.systems.filter((s) => s.el === pg);
  if (!cands.length) return;
  let best = null, bd = 1e9;
  for (const s of cands) { const d = y < s.top ? s.top - y : y > s.bottom ? y - s.bottom : 0; if (d < bd) { bd = d; best = s; } }
  if (bd > 0.08) return;
  let t = tAt(best, x);
  if (V.wahl !== null) { taktGewaehlt(t); return; }
  t = U.einrasten(V.song, t);
  seek(clamp(t, best.t0, best.t1 - 1e-6));
}

function seek(t) { const was = V.lauf ? V.lauf.art : wartend; if (was) anhalten("Stopp (Sprung im Blatt)"); V.pos = t; drawCursor(true); if (was === "play") starten("play"); }

// ------------------------------------------------------------------ Bereich (Schleife, Schritt)
// Takt 1 ist der erste volle Takt, davor steht der Auftakt (js/uebung.js)
const taktNr = (t) => U.taktNr(V.song, t);
const taktText = (nr) => U.taktKurz(nr);

// `imBlatt`: die Takte wurden im Blatt angetippt – dann bleibt es unter dem Finger stehen, solange die Stelle zu sehen ist
function setzeBereich(b, imBlatt = false) {
  tft.beenden("Bereich gewählt");
  V.bereich = b;
  if (V.part) { V.frei = true; store.set("frei", true, V.pfad.id); store.set("bereich", b, V.pfad.id); tft.angleichen(); }
  V.pos = b ? b.from : 0;
  zeichneBereich(); kopf();   // vor dem Rollen: der Kopf kann dabei seine Höhe ändern
  drawCursor(true);
  if (!imBlatt && !V.lauf) zurZeile();
}

function zeichneBereich() {
  for (const s of V.systems) {
    const b = V.bereich;
    const show = b && s.pts.length && b.to > s.t0 && b.from < s.t1 && !(b.from <= 0 && b.to >= V.song.length);
    if (!show) { if (s.band) s.band.hidden = true; continue; }
    if (!s.band) { s.band = document.createElement("div"); s.band.className = "band"; s.el.appendChild(s.band); }
    const W = s.el.getBoundingClientRect().width;
    const xa = b.from <= s.t0 ? s.pts[0].x - 0.01 : xAt(s, b.from) - 0.008;
    const xb = b.to >= s.t1 ? s.pts[s.pts.length - 1].x + 0.004 : xAt(s, b.to) - 0.008;
    const top = s.lane ? s.lane.top : s.top;
    Object.assign(s.band.style, { left: `${xa * W}px`, width: `${(xb - xa) * W}px`, top: `${(top - 0.006) * W}px`, height: `${(s.bottom - top + 0.014) * W}px` });
    s.band.hidden = false;
  }
  zeichneWie();
}

// Im Lernpfad einer Stimme, die zusammenlegt: die Takte, die nicht eigens zu üben sind, sind im Blatt als „wie Teil 1 (T1–5)“
// gekennzeichnet – dezent hinter den Noten, der Text in dem freien Streifen über jeder Notenzeile der Strecke. Zeigt dort eine
// Aufnahme ihren Streifen, rückt der Text links neben ihn. Nichts davon nimmt Tipps an.
function zeichneWie() {
  const strecken = V.part && !V.frei && V.schritt ? K.blattVerweise(V.schritte, V.schritt, amOrt()) : [];
  document.querySelectorAll(".page > .wie, .page > .wie-text").forEach((e) => e.remove());
  wieKarte(strecken);
  if (!strecken.length) return;
  const ziel = zielNoten(V.part).map((n) => ({ n, i: V.part.notes.indexOf(n) }));
  for (const s of V.systems) {
    if (!s.pts.length) continue;
    const W = seitenBreite(s.el), streifen = WD.streifenZeigt(s, { ziel, urteile: V.aufn.urteile, bereiche: V.aufn.bereiche });
    for (const { from, to, wie } of strecken) {
      if (to <= s.t0 + 1e-6 || from >= s.t1 - 1e-6) continue;
      const xa = from <= s.t0 ? s.pts[0].x - 0.01 : xAt(s, from) - 0.008;
      const xb = to >= s.t1 ? s.pts[s.pts.length - 1].x + 0.004 : xAt(s, to) - 0.008;
      const oben = s.oben === undefined ? s.top : s.oben;
      const feld = document.createElement("div"); feld.className = "wie";
      Object.assign(feld.style, { left: `${xa * W}px`, width: `${(xb - xa) * W}px`, top: `${(oben - 0.004) * W}px`, height: `${(s.bottom - oben + 0.016) * W}px` });
      const text = document.createElement("div"); text.className = "wie-text"; text.textContent = `wie ${wie}`.replace(/(Teil|Teile|Takt) /g, "$1\u00a0").replace(/–/g, "–\u2060");   // bricht nicht im Taktbereich um
      text.style.top = `${(s.lane ? s.lane.top + s.lane.h / 2 : oben - 0.012) * W}px`;
      if (streifen && s.lane) { text.classList.add("daneben"); text.style.width = `${s.lane.x0 * W - 4}px`; }
      else text.style.left = `${xa * W + 2}px`;
      s.el.append(feld, text);
    }
  }
}

function taktGewaehlt(t) {
  const b = U.bereichNr(V.song, t);   // ein Tipp in den Auftakt wählt Takt 1 (der Auftakt gehört dazu)
  if (V.wahl === 0) { V.wahl = b; setzeBereich({ from: U.bereichAnfang(V.song, b), to: U.taktGrenze(V.song, b + 1) }, true); hinweis(`Anfang: Takt ${b}. Jetzt den letzten Takt antippen.`); return; }
  const a = Math.min(V.wahl, b), e = Math.max(V.wahl, b);
  V.wahl = null;
  setzeBereich({ from: U.bereichAnfang(V.song, a), to: U.taktGrenze(V.song, e + 1) }, true);
  hinweis(`Schleife: Takt ${a}–${e}`);
}

// ------------------------------------------------------------------ Ton für Ton (tonfuerton-seite.js)
const tft = tonFuerTonSeite({
  zaehler: $("tonzaehler"), ergebnis: $("zusammenfassung"),
  lage: () => ({ song: V.song, part: V.part, schritt: V.schritt, frei: V.frei }),
  jetzt: () => SY.ctx?.currentTime ?? 0,
  stumm: () => checkKommt || !!document.querySelector("dialog[open]") || (!!V.lauf && trainerKlingt(V.lauf, kopfhoerer(), SY.ctx.currentTime)),
  springe(t, neu) {
    V.pos = t;
    const andere = neu || systemAt(t) !== V.lastSys;
    drawCursor(false);
    if (andere) zurZeile();
  },
  stelle(t) { V.pos = t; drawCursor(false); },
  verbinden: () => verbinden(),
  angeschlossen: () => !!(V.mik && V.mik.offen && V.ana),
  geaendert() { knoepfe(); kopfGeaendert(); },
  geschafft() { K.eintragen(V.song, V.pfad, V.schritt, null, V.schritte.length); kopf(); },
});

// ------------------------------------------------------------------ Lernpfad
// `stelle`: der Schritt wird dort geübt, wo ein Verweis steht (notengleicher Teil); ohne Angabe bleibt die Stelle beim selben
// Schritt („nochmal“, nach dem Mikro-Check) und fällt bei einem anderen weg. V.schritt bleibt der Eintrag der Liste; „weiter“,
// „zurück“ und das Pedal zählen von der Stelle im Stück aus (K.platz).
const amOrt = () => (V.stelle ? K.anStelle(V.schritt, V.stelle) : V.schritt);   // Bereich und Name, wie gerade geübt

function waehleSchritt(s, still, stelle = s === V.schritt ? V.stelle : null) {
  if (!s || !V.part) return;
  anhalten("Stopp (anderer Schritt gewählt)");
  if (s.id !== V.schritt?.id) tft.beenden("anderer Schritt gewählt");
  if (s.stimme) wechsleStimme(s.stimme);   // Lagenstück: der Schritt bestimmt die Lage
  V.stelle = stelle;
  V.schritt = s; V.frei = false; store.set("frei", false, V.pfad.id);
  V.abzMeldung = "";
  if (!still) V.neuNr++;   // die Zusammenfassung des vorigen Schritts gehört nicht mehr hierher
  V.tempo = Math.round(V.song.tempo * s.tempo);
  V.spuren = K.spurenFuer(V.part, s.spuren, V.song);
  const b = amOrt();
  V.bereich = { from: b.from, to: b.to };
  V.wiederholen = false;
  V.pos = b.from;
  $("schrittListe").hidden = true;
  zeichneBereich(); kopf();
  tft.angleichen();
  // erst die Zusammenfassung weg (sie gehört zum klebenden Kopf), dann rollen
  if (!still) { $("zusammenfassung").hidden = true; drawCursor(true); zurZeile(); }
  tft.zeigen();   // hört „Ton für Ton“ noch zu (derselbe Schritt neu gesetzt): Strich zurück zur erwarteten Note
}

function baueSchritte() {
  V.schritte = K.schritte(V.song, V.pfad);
  K.merkeAnzahl(V.song, V.pfad, V.schritte.length, K.anzahlTeile(V.schritte));
}

// ------------------------------------------------------------------ Lagenstück
let kopfSetzen = () => {};   // setzt init
// Mit welcher Lage beginnt die Seite? Frei geübt wird in der zuletzt gewählten; `part=lage<n>` nennt sie selbst (beim Üben im
// Pfad: ihr erster offene Schritt, sonst ihr erster). Sonst der nächste offene Schritt des ganzen Pfads.
function startStimme(wunschLage) {
  const liste = K.schritte(V.song, V.pfad), st = K.stand(V.song, V.pfad);
  const der = wunschLage === null ? [] : liste.filter((s) => s.lage === wunschLage);
  const schritt = der.find((s) => K.offen(s, st)) || der.find((s) => !s.tonfuerton) || K.naechster(liste, st);
  V.startSchritt = schritt.id;
  const gemerkt = store.get("lage", null, V.pfad.id), frei = store.get("frei", false, V.pfad.id);
  const lage = frei ? wunschLage ?? (V.lagen.includes(gemerkt) ? gemerkt : V.lagen[0]) : schritt.lage ?? V.lagen[0];
  V.part = V.song.parts.find((p) => p.id === `lage${lage}`);
  store.set("lage", lage, V.pfad.id);
}
// Andere Lage, ohne die Seite neu zu laden: Kopffarbe, Hals, Notenblatt, Griffhilfe, Streifen. Mikrofon und „Gehörter Ton“ laufen
// weiter (die Noten sind gleich, die Erkennung bleibt, wie sie ist). Läuft gerade nichts mehr (anhalten), ist die Aufnahme vorbei;
// wird sie noch gewertet, wertet `abschliessen` sie für ihre Lage.
function wechsleStimme(id) {
  const p = V.part && V.part.id !== id && V.song.parts.find((x) => x.id === id);
  if (!p) return;
  V.part = p;
  store.set("lage", lageAus(id), V.pfad.id);
  V.aufn = leereAufnahme();   // die letzte Aufnahme (V.roh) bleibt: zum Speichern, mitgespielt wird sie nur in ihrer Lage
  ladeAufnahme();
  const eigen = U.eigenesBlatt(V.song.sheets, id);
  if (eigen) $("sheetSelect").value = eigen.id;
  kopfSetzen();
  neueGriffhilfe();
  const { inner, ende } = blattLeeren();
  seitenEinsetzen(inner, seitenVon().map((u) => V.svg.get(u)));
  inner.appendChild(ende);
  neuMessen(true);
}
// Beim freien Üben lässt sich die Lage wählen (in der Zeile „Frei üben“)
function freiLagenBauen() {
  const box = document.createElement("div");
  box.className = "frei-lagen"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "Lage wählen");
  for (const lage of V.lagen) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.lage = lage; b.textContent = lageName(lage).replace(/ Lage$/, "");
    b.setAttribute("aria-label", lageName(lage));
    b.addEventListener("click", () => {
      if (V.part.id === `lage${lage}`) return;
      anhalten("Stopp (Lage gewechselt)");
      V.neuNr++; $("zusammenfassung").hidden = true;
      wechsleStimme(`lage${lage}`);
      kopf(); drawCursor(true); zurZeile();
    });
    box.append(b);
  }
  const wort = document.createElement("span"); wort.className = "frei-lagen-wort"; wort.textContent = "Lage";
  box.prepend(wort);
  $("freiZeile").insertBefore(box, $("freiZeile").querySelector(".sp"));
}
// Die Tempi des Lernpfads wurden umgestellt (Popup „Tempo“): die Liste neu bauen; der gewählte Schritt bleibt gewählt, wenn es ihn
// noch gibt, sonst der nächste offene. Beim freien Üben bleiben Bereich und Tempo, wie sie sind.
function tempiNeu() {
  if (V.lauf || wartend) anhalten("Stopp (Tempo geändert)");
  baueSchritte();
  const gleich = V.schritt && V.schritte.find((s) => s.id === V.schritt.id);
  const s = gleich || K.naechster(V.schritte, K.stand(V.song, V.pfad));
  if (V.frei) { V.schritt = s; V.stelle = null; kopf(); return; }
  waehleSchritt(s, !!gleich, gleich ? V.stelle : null);
  drawCursor(false);
}

// „weiter ▶“ und Pedal B; wohin, sagt K.nachSchritt. false: man bleibt im Schritt, weil zuerst noch langsam gilt (steht die
// Wertung noch aus, entscheidet sich das erst mit ihr, die Antwort ist dann true). nieVonVorn (Pedal): nicht zum ersten Schritt
function weiterGehen(nieVonVorn = false) {
  nachlaufEnde("regulär zu Ende (weiter)");   // erst werten, dann mit dem neuen Stand weitergehen
  const nr = startNr, vorher = V.schritt;
  let ging = true;
  erkennung.danach(() => {
    if (nr !== startNr || V.schritt !== vorher) return;   // inzwischen etwas anderes getan
    const st = K.stand(V.song, V.pfad), s = K.nachSchritt(V.schritte, st, V.schritt, V.stelle);
    if (nieVonVorn && V.schritte.indexOf(V.schritt) + 1 >= V.schritte.length && s === V.schritte[0]) { ging = false; return; }
    if (s !== V.schritt) { waehleSchritt(s); return; }
    zuerstLangsam(K.zuerstLangsamText(!!st.schritte[s.id]?.mitMikro || !!(V.mik && V.mik.offen), s, V.schritte, st));
    ging = false;
  }, 0);   // wartet nur, wenn eine Wertung wartet
  return ging;
}

// Der Hinweis „Zuerst langsam“ ersetzt kein Aufnahme-Ergebnis: steht eines da, kommt er (nur einmal) darunter und bleibt
function zuerstLangsam(text) {
  const z = $("zusammenfassung");
  if (z.hidden || !("ergebnis" in z.dataset)) { hinweis(text); return; }
  clearTimeout(hinweis.t);   // der Zeitgeber eines früheren Hinweises darf das Ergebnis nicht leeren
  if (z.querySelector(".zuerst-langsam")) return;
  const p = document.createElement("p"); p.className = "zuerst-langsam"; p.textContent = text; z.append(p);
  P.schreibe("uebung", `Hinweis: ${text}`);
}

function kopf() {
  $("tempoVal").textContent = `${V.tempo}`;
  $("tempoBtn").classList.toggle("an", V.tempo !== V.song.tempo);
  $("loopBtn").classList.toggle("an", !!V.bereich && (V.frei || !V.part));
  $("strichBtn").classList.toggle("an", V.strich);
  $("strichBtn").setAttribute("aria-pressed", String(V.strich));
  if (!V.part) return;
  const st = K.stand(V.song, V.pfad);
  $("fertigBtn").textContent = st.fertig ? "✓ fertig" : "fertig";
  $("fertigBtn").classList.toggle("an", !!st.fertig);
  $("pfad").hidden = V.frei; $("freiZeile").hidden = !V.frei;
  for (const b of $("freiZeile").querySelectorAll(".frei-lagen button")) {
    const an = V.part.id === `lage${b.dataset.lage}`;
    b.classList.toggle("an", an); b.setAttribute("aria-pressed", String(an));
  }
  // Rechner: die Abzeichen-Meldung als eigene Zeile rechts der Leiste (am Handy steht sie in der Schrittzeile, viewer.css)
  $("abzZeile").textContent = V.abzMeldung; $("abzZeile").hidden = !V.abzMeldung || V.frei;
  if (V.frei) {
    const was = V.bereich ? U.bereichText(V.song, V.bereich.from, V.bereich.to) : "ganzes Stück";
    const wort = document.createElement("span"); wort.className = "frei-wort"; wort.textContent = "Frei üben · ";
    $("freiText").replaceChildren(wort, was);   // bei Lagenstücken entfällt das Wort quer am Handy (viewer.css)
  } else if (V.schritt) {
    const i = V.schritte.indexOf(V.schritt), r = st.schritte[V.schritt.id] || {};
    const jetzt = amOrt();
    $("schrittName").textContent = `Schritt ${i + 1} von ${V.schritte.length} · ${jetzt.kurz || jetzt.titel} ▾`;
    $("schrittName").title = jetzt.titel;
    $("schrittSterne").textContent = V.schritt.tonfuerton ? (r.geuebt ? "✓" : "")   // ohne Sterne
      : V.schritt.aufnahme ? (r.mitMikro ? K.sternText(r.sterne || 0) : r.geuebt ? "✓ geübt" : K.sternText(0)) : r.geuebt ? "✓" : "";
    const ok = K.geschafft(V.schritt, st);
    $("weiterBtn").classList.toggle("prim", ok); $("nochmalBtn").classList.toggle("prim", !ok && !!r.geuebt);
    $("nochmalBtn").hidden = !V.schritt.aufnahme || !r.geuebt;
    $("schrittHinweis").classList.toggle("abz", !!V.abzMeldung);
    $("schrittHinweis").textContent = V.abzMeldung || (V.schritt.tonfuerton ? `${jetzt.titel} · ⏺ drücken, dann Note für Note spielen`
      : V.schritt.aufnahme ? `${jetzt.titel} · ⏺ Aufnehmen drücken` : "▶ Abspielen drücken und zuhören");
    $("schrittHinweis").title = $("schrittHinweis").textContent;
    const davor = V.stelle ? "" : K.gleichText(V.schritt) || K.davorText(V.schritt.davor);
    $("schrittDavor").textContent = davor; $("schrittDavor").title = davor; $("schrittDavor").hidden = !davor;
  } else $("schrittDavor").hidden = true;
  const ul = $("schrittListe"); ul.innerHTML = "";
  let abs = null;
  for (const { abschnitt, schritt: s, verweis } of K.eintraege(V.schritte)) {
    if (abschnitt !== abs) { abs = abschnitt; const hd = document.createElement("li"); hd.className = "abs"; hd.textContent = abs; ul.appendChild(hd); }
    if (verweis) { ul.appendChild(verweisZeile(verweis, st)); continue; }
    const li = document.createElement("li");
    const b = listenKnopf(`${V.schritte.indexOf(s) + 1}. ${s.titel}`, standZeichen(s, st));
    if (s.lage !== undefined) b.firstChild.replaceChildren(`${V.schritte.indexOf(s) + 1}. `, lagenMarke(s.lage), ` – ${s.wort}`);
    if (s === V.schritt && !V.stelle && !V.frei) b.classList.add("akt");
    b.onclick = () => waehleSchritt(s, false, null);
    li.appendChild(b); ul.appendChild(li);
  }
}

// Die Lage eines Schritts in der Liste: ihr Name auf ihrer Farbe (lage.css) – die Farbe steht nie allein
function lagenMarke(lage) {
  const e = document.createElement("span");
  e.className = "lage-marke"; e.dataset.lage = lage; e.textContent = lageName(lage);
  return e;
}
const standZeichen = (s, st) => {
  const r = st.schritte[s.id] || {};
  return s.aufnahme ? (r.mitMikro ? K.sternText(r.sterne || 0) : r.geuebt ? "✓" : "") : r.geuebt ? "✓" : "";
};
function listenKnopf(text, zeichen) {
  const b = document.createElement("button");
  const a = document.createElement("span"); a.textContent = text;
  const z = document.createElement("b"); z.textContent = zeichen;
  b.append(a, z);
  return b;
}

// Zeile für zusammengelegte Teile an ihrer Stelle im Stück: ohne Nummer, mit dem Stand des gemeinsamen Schritts. Ein Teil: die
// Zeile ist der Knopf. Mehrere: die Zeile nennt sie, darunter je ein Knopf.
function verweisZeile(verweis, st) {
  const ziel = V.schritte.find((s) => s.id === verweis.ziel);
  const li = document.createElement("li"); li.className = "verweis";
  const knopf = (b, stelle) => {
    if (V.schritt === ziel && V.stelle?.von === stelle.von && !V.frei) b.classList.add("akt");
    b.onclick = () => waehleSchritt(ziel, false, stelle);
    return b;
  };
  const text = K.verweisText(verweis), zeichen = standZeichen(ziel, st);
  if (verweis.stellen.length === 1) { li.appendChild(knopf(listenKnopf(text, zeichen), verweis.stellen[0])); return li; }
  const kopfZeile = listenKnopf(text, zeichen), oben = document.createElement("div");
  oben.className = "vkopf"; oben.append(...kopfZeile.childNodes);
  const unten = document.createElement("div"); unten.className = "stellen";
  for (const stelle of verweis.stellen) {
    const b = document.createElement("button"); b.textContent = K.stellenName(stelle);
    b.setAttribute("aria-label", K.stelleLabel(verweis, stelle));
    unten.appendChild(knopf(b, stelle));
  }
  li.append(oben, unten);
  return li;
}

// ------------------------------------------------------------------ Fußpedal
// Was die Pedaltasten hier tun (Belegung und Regeln: js/pedal.js, Konzept konzept/offen/pedal.md, Abschnitt 3). Jede Funktion
// antwortet false (geht gerade nicht) oder mit dem Knopf, der aufleuchten soll, und ggf. dem Gesicht des Hinweises.
// Die Leertaste (nur Tastatur) folgt E-7: mit Stimme ist die Hauptsache Aufnehmen, ohne Stimme Abspielen; läuft gerade das
// andere, stoppt sie es. Pedal C (Pos1) folgt E-8: Aufnehmen, und läuft die Aufnahme schon, sofort von vorn mit Einzählen –
// nie Stopp, damit ein zweiter Tritt nichts beendet; im Schritt „Anhören“ (ohne Aufnahme) und ohne Stimme Abspielen.
// Seit E-9 zählt C auch vor dem Abspielen einen Takt ein (der Knopf ▶ beginnt sofort, eine Schleife zählt nur vor dem ersten Durchgang).
const hauptArt = () => (V.part ? "rec" : "play");
const pedalArt = () => (V.part && !(V.schritt && !V.frei && !V.schritt.aufnahme) ? "rec" : "play");
const artKnopf = (art) => (art === "rec" ? "recBtn" : "playBtn");
function pedalSeite() {
  // läuft etwas: Stopp; sonst Start der Hauptsache
  function startstopp() {
    nachlaufEnde("regulär zu Ende (Taste)");   // fertig gespielt: wie außerhalb eines Laufs geht es von vorn los
    if (tft.hoert()) { tft.beenden("Taste"); return { aktion: "stopp", knopf: "recBtn" }; }
    if (V.lauf || wartend) { const art = V.lauf ? V.lauf.art : wartend; anhalten("Stopp (Taste)"); return { aktion: "stopp", knopf: artKnopf(art) }; }
    const art = hauptArt(); starten(art);
    return { aktion: "start", knopf: artKnopf(art) };
  }
  // Aufnehmen bzw. Abspielen vom Anfang des Abschnitts; läuft es schon, von vorn (eine angefangene Aufnahme wird verworfen).
  // Läuft das andere (Abspielen statt Aufnehmen), endet es ohne Wertung.
  function neustart() {
    // „Ton für Ton“: sofort zur ersten Note. Ist das Mikrofon zu, hilft nur der normale Startweg unten – er öffnet es neu
    if (tft.hoert() && V.mik && V.mik.offen) { tft.zuruecksetzen(); return { aktion: "neustart", knopf: "recBtn" }; }
    const art = pedalArt(), lief = (V.lauf ? V.lauf.art : wartend) === art;
    abbrechen();
    V.pos = V.bereich ? V.bereich.from : 0;
    starten(art, { einzaehlen: true });
    return { aktion: lief ? "neustart" : "start", knopf: artKnopf(art) };
  }
  // Ohne Stimme gibt es keinen Lernpfad: Bild auf/ab und Ende gehören dem Browser (scrollen das Notenblatt)
  if (!V.part) return { startstopp, neustart, zurueck: null, weiter: null, fertig: null };
  return {
    startstopp, neustart,
    // voriger Schritt (beendet, was läuft); im ersten Schritt und beim freien Üben gibt es keinen
    zurueck() {
      const davor = !V.frei && K.vorSchritt(V.schritte, V.schritt, V.stelle);
      if (!davor) return false;
      waehleSchritt(davor, false, null);
      return { knopf: "schrittName" };
    },
    // nächster Schritt wie der Knopf „weiter ▶“, aber nie von vorn: im letzten Schritt gibt es nur noch einen, solange ein
    // langsamer offen ist. Im letzten offenen langsamen geht es auch nicht (Hinweis wie beim Knopf)
    weiter() {
      nachlaufEnde("regulär zu Ende (weiter)");
      if (V.frei || V.schritte.indexOf(V.schritt) < 0) return false;
      return weiterGehen(true) && { knopf: "weiterBtn" };
    },
    fertig() {
      const neu = !K.stand(V.song, V.pfad).fertig;
      K.setzeFertig(V.song, V.pfad, neu); kopf();
      return { aktion: neu ? "fertig" : "unfertig", knopf: "fertigBtn" };
    },
  };
}

// ------------------------------------------------------------------ Mikrofon
// Die Verzögerung: gemerkt oder geschätzt (für den normalen Tonpuffer), mit `L` dazu, was dessen größerer Puffer dazulegt
const latenz = (L) => puffer.latenz(L && L.ton, einstellungen.laden().latency, standardVerzoegerung);

// Das Mikrofon der Seite: bleibt im Dauerbetrieb (verbindet sich nach Sperre und App-Wechsel selbst neu, js/mikro.js);
// der Bildschirm bleibt wach, solange es offen ist.
function mikroAnlegen() {
  if (V.mik) return;
  V.mik = new Mikro(SY.ctx);
  V.mik.onEreignis(({ art }) => {
    wach.setze("mikro", V.mik.offen);
    if (art === "wieder") verbinden();   // neuer Strom, neue Abtastrate möglich: Erkennung neu verdrahten
    tft.mikro(art);                      // „Ton für Ton“: Hinweis beim Ausfall, Ende beim Aufgeben
    if (art === "verloren" && V.lauf && V.lauf.art === "rec" && !nachlaufEnde("Mikrofon verloren im Nachlauf")) {
      // wie „Stopp“: bis zum angefangenen Takt werten, den Rest nicht still als verpasst zählen
      const z = $("zusammenfassung"); z.hidden = true; z.textContent = "";
      stop("Mikrofon verloren");
      const nr = startNr;
      erkennung.danach(() => {   // erst mit der Wertung steht fest, ob es ein Ergebnis gibt
        if (nr !== startNr) return;
        if (z.hidden) hinweis("Das Mikrofon ist ausgefallen – die Aufnahme ist beendet. Es verbindet sich neu, dann nochmal aufnehmen.", "bad");
        else z.append(" · Das Mikrofon ist ausgefallen, gewertet ist nur bis dahin.");
      }, 0);
    }
  });
}

// Wartet, bis das Mikrofon wieder verbunden ist (höchstens `ms`); antwortet, ob es jetzt bereit ist
async function mikroWarten(ms) {
  const bis = performance.now() + ms;
  while (V.mik.verbindet && performance.now() < bis) await new Promise((r) => setTimeout(r, 100));
  return !V.mik.verbindet;
}

async function micEin(still) {
  SY.ensure();
  if (puffer.umbau) await puffer.umbau;   // das Mikrofon gehört in den Kontext, der danach gilt
  mikroAnlegen();
  // offen, aber gerade ohne Signal (Wiederverbinden nach Sperre oder Ausfall): nichts starten, das ins Leere hört
  // verbindet sich gerade neu (nach Sperre oder App-Wechsel): kurz warten statt ablehnen – sonst braucht der Start mehrere Tritte
  if (V.mik.verbindet && !still) await mikroWarten(4000);
  if (V.mik.verbindet) { if (!still) hinweis("Mikrofon verbindet sich gerade neu – gleich nochmal.", "bad"); return false; }
  if (!V.mik.offen) {
    const e = einstellungen.laden();
    if (!e.geprueft) { if (still) return false; await openCheck(undefined, true); return V.mik.offen; }
    try { await V.mik.open(await gemerkteKennung()); } catch (err) {
      if (still) return false;
      const f = fehlerText(err); hinweis(`${f.titel} ${f.text}`, "bad"); return false;
    }
    if (!V.mik.offen) return false;   // das Öffnen wurde überholt (close, anderes Gerät): nichts, was man verdrahten kann
  }
  verbinden();
  return true;
}

function verbinden() {
  const e = einstellungen.laden();
  if (V.ana) V.ana.schliessen();
  V.ana = erkennung.neu({
    sr: V.mik.sr, range: rangeFor(V.part), noise: e.noise || 0.002,
    deckel: rauschdeckel(V.part, e.noise || 0.002),   // nur Stimmen mit klingendem Ton unter dem nächsten (Konzept E-10)
    fluss: flussFuer(V.part),                        // nur Stimmen mit dichten Anschlägen über klingendem Ton (Sechzehntel)
    akkorde: akkordeFuer(V.part),                    // Stimmen mit Zweiklängen: die Töne je Anschlag
    ...tft.optionen(e.noise || 0.002),               // „Ton für Ton“ hört anders (js/tonfuerton.js)
  }, (f, { L, stumm }) => { V.gehoert?.hoere(f, stumm); if (L) L.frames.push(f); tft.hoere(f); });   // L: der Lauf beim Übergeben des Blocks, auch wenn er schon zu Ende ist
  if (V.offBlock) V.offBlock();
  V.offBlock = V.mik.onBlock((d, t) => {
    const L = V.lauf;
    const mit = L && L.art === "rec" && t >= L.T0 - L.vorlauf - 0.1 + puffer.zusatz(L.ton);   // ab dem Einzählen, ohne den Anfangston
    if (mit) L.roh.push({ t, d: new Float32Array(d) });
    // `stumm`: klang beim Übergeben der Trainer selbst? Der Messpunkt kommt später, da wäre er schon verklungen
    const nr = V.ana.feed(d, t, { L: mit ? L : null, stumm: V.gehoert?.stumm() });
    if (mit) L.bisBlock = nr;                    // bis dahin wartet die Wertung
  });
}

let checkKommt = false;   // der Mikro-Check ist angefordert, der Tonpuffer wird noch zurückgestellt
// `ausMicEin`: das Mikrofon braucht den Check, ein Start wartet auf ihn – sonst gilt der Check als letzter Druck
async function openCheck(schritt, ausMicEin = false) {
  if (!V.part || checkKommt) return;
  SY.ensure();
  if (!ausMicEin) startNr++;   // ein Start, der noch aufs Mikrofon wartet, beginnt nicht hinter dem Dialog
  anhalten("Stopp (Mikro-Check geöffnet)");
  const nr = startNr;
  checkKommt = true;
  try {
    if (puffer.umbau) await puffer.umbau;
    mikroAnlegen();
    // gemessen und geschätzt wird die Verzögerung immer beim normalen Tonpuffer; zieht das offene Mikrofon nicht mit, geht es zu
    let neu = await puffer.angleichen(V.mik, false);
    if (nr === startNr && puffer.gross) { V.mik.close(); neu = await puffer.angleichen(V.mik, false); }
    if (neu && V.mik.offen) verbinden();
  } finally { checkKommt = false; }
  if (nr !== startNr) return;   // inzwischen wurde gestartet: der letzte Druck gilt
  if (puffer.gross) { hinweis("Der Ton lässt sich gerade nicht umstellen – bitte die Seite neu laden, dann den Mikro-Check nochmal öffnen.", "bad"); return; }
  await mikroCheck({ mikro: V.mik, part: V.part, synth: SY, start: schritt || (V.mik.offen ? 2 : 1) });
  if (V.mik.offen) verbinden();
  // Spuren je nach Kopfhörer neu setzen; die Stelle steht danach am Anfang des Schritts – Strich und Blatt ziehen nach (der Dialog
  // ist hier schon zu)
  if (V.schritt && !V.frei) { waehleSchritt(V.schritt, true); drawCursor(true); if (!V.lauf) zurZeile(); }
}

function ampel() {
  const a = $("ampel");
  let z = "aus", t = "Mikrofon aus – antippen zum Einrichten";
  if (V.mik && V.mik.offen) {
    const s = V.mik.zustand(V.ana ? V.ana.hoerGate : 0.002);
    if (s === "stumm") { z = "rot"; t = `„${V.mik.label}“ liefert nur Stille – stummgeschaltet? Antippen für den Mikro-Check`; }
    else if (s === "hoert") { z = "gruen"; t = `ich höre dich (${V.mik.label})`; }
    else { z = "gelb"; t = `Mikrofon an (${V.mik.label}) – gerade ist nichts zu hören`; }
  } else if (V.mik && V.mik.beendet) { z = "rot"; t = "Mikrofon getrennt – antippen für den Mikro-Check"; }
  if (ampel.zuletzt !== z) { ampel.zuletzt = z; P.schreibe("uebung", `Ampel ${z}: ${t}`); }
  a.className = `ampel ${z} nur-stimme`; a.title = t; $("ampelText").textContent = t;
}

// ------------------------------------------------------------------ Abspielen und Aufnehmen
// Gemerkte Spuren; der Schlüssel `klavier` hieß vor Stufe 2 der Stückwerkzeuge so, was heute `begleitung` ist
function gemerkteSpuren(pk) {
  const g = { ...store.get("spuren2", {}, pk) };
  if ("klavier" in g) { if (!("begleitung" in g)) g.begleitung = g.klavier; delete g.klavier; }
  return g;
}

function spurTeile() {
  const self = V.part && V.part.id;
  // Gruppe über die Rolle der Stimme (`role` im JSON, aus lied.toml), nicht über ihre Kennung
  const kat = (p) => (p.id === self ? "leit" : p.role === "begleitung" ? "begleitung" : p.role === "bass" ? "bass" : "andere");
  return V.song.parts.map((p) => ({ p, k: kat(p) }));
}

// Ohne Kopfhörer klingt beim Aufnehmen nichts mit (höchstens das Metronom): sonst hört das Mikrofon die Begleitung
// statt des Spielers. Unbekannt (kein Mikro-Check, nichts angehakt) zählt als „ohne Kopfhörer“ (K.mitKopfhoerern).
const kopfhoerer = () => K.mitKopfhoerern(einstellungen.laden());
function lautstaerken(L) {
  if (!L) return;
  const w = WD.wirksameSpuren({ art: L.art, kopfhoerer: kopfhoerer(), spuren: V.spuren, aufnMetro: V.aufnMetro, hatStimme: !!V.part, aufnSpur: V.aufnSpur });
  for (const k of WD.GRUPPEN) L.g[k].gain.value = w[k];
  L.g.metro.gain.value = w.metro;
  L.g.aufn.gain.value = w.aufn;
  L.wirk = w;   // nachplanen legt nur Töne von Gruppen an, die gerade zu hören sind
}

// Jeder Start bekommt eine Nummer: wartet er noch (Mikrofon, Audio), und kommt inzwischen ein neuer Start (zweiter Tritt,
// zweiter Klick), gibt der ältere auf – es startet genau einmal, mit dem letzten Druck.
let startNr = 0;
// Art des Starts, der auf den neuen Tonpuffer wartet: sein Knopf zeigt schon „Stopp“ bzw. „Pause“
let wartend = null;
// Den wartenden Start verwerfen: was einen laufenden Durchgang beendet (Stopp, Schritt, Sprung, Mikro-Check …), gilt auch ihm
function startAbbrechen() {
  if (!wartend) return;
  startNr++; wartend = null;
  knoepfe();
  P.schreibe("uebung", "Start verworfen, bevor er begonnen hat");
}
function anhalten(wie) { startAbbrechen(); stop(wie); }

// `einzaehlen`: auch ein Abspielen beginnt mit einem Takt Einzählen (Pedal C); beim Aufnehmen wird immer eingezählt
async function starten(art, { einzaehlen = false } = {}) {
  const nr = ++startNr;
  popupZu();
  tft.beenden(art === "play" ? "Abspielen" : "neuer Start");
  // Größerer oder wieder normaler Tonpuffer (js/tonpuffer.js): nur hier, zwischen zwei Durchgängen
  const umstellen = puffer.faellig(V.lauf && V.lauf.ton);
  if (umstellen) stop("Stopp (neuer Start)");
  if (umstellen || wartend) { wartend = art; knoepfe(); }
  try {
    if (umstellen) {
      if (await puffer.angleichen(V.mik) && V.mik && V.mik.offen) verbinden();
      if (nr !== startNr) return;
    }
    if (art === "rec") {
      if (!V.part) return;
      // kommt gleich der Mikro-Check, wartet der Start auf ihn und nicht mehr auf den Tonpuffer
      if (wartend && !(V.mik && V.mik.offen) && !einstellungen.laden().geprueft) { wartend = null; knoepfe(); }
      if (!(await micEin(false)) || nr !== startNr) return;
    }
    SY.ensure();
    if (SY.ctx.state === "suspended") await SY.ctx.resume();
    if (nr !== startNr) return;
    stop("Stopp (neuer Start)");
    if (V.abzMeldung) { V.abzMeldung = ""; kopf(); }   // ein neuer Lauf: die Meldung vom letzten ist erledigt
    if (art === "rec") V.neuNr++;   // die Zusammenfassung der vorigen Aufnahme gehört nicht mehr hierher
    wartetWeg();
    // „Ton für Ton“: kein Einzählen, kein Tempo – nur zuhören
    if (art === "rec" && tft.aktiv()) { $("zusammenfassung").hidden = true; ST.blasenWeg(V.systems); tft.beginnen(); return; }
    const b = V.bereich || { from: 0, to: V.song.length };
    let from = V.pos >= b.from - 1e-6 && V.pos < b.to - 1e-3 ? V.pos : b.from;
    if (art === "rec") from = V.frei ? U.taktBeginn(V.song, from) : b.from;
    planen(art, from, b.to, { mitTon: art === "rec" && V.anfangston, einzaehlen });
    if (art === "rec") { $("zusammenfassung").hidden = true; ST.blasenWeg(V.systems); }
    knoepfe();
    zurZeile();   // vor dem ersten Bild: beim Einzählen ist die erste Zeile schon zu sehen; ein Vorblättern kommt erst danach
    requestAnimationFrame(frame);
  } finally {
    if (nr === startNr && wartend) { wartend = null; knoepfe(); }
  }
}

// Anfangston: der erste eigene Ton (bei Akkorden alle Töne des ersten Anschlags) ab `from`, vor dem Einzählen
const TON = 1.2, TON_PAUSE = 0.6;
function ersterAnschlag(from) {
  const n = V.part.notes.find((x) => x.t >= from - 1e-6);
  return n ? V.part.notes.filter((x) => Math.abs(x.t - n.t) < 1e-6).map((x) => x.m) : [];
}

function planen(art, from, to, { mitTon = false, einzaehlen = false } = {}) {
  const ctx = SY.ctx, spw = 60 / V.tempo / V.song.beatLength;
  const out = ctx.createGain(); out.connect(SY.master);
  const g = {};
  for (const k of ["leit", "begleitung", "bass", "andere", "metro", "aufn"]) { g[k] = ctx.createGain(); g[k].connect(out); }
  const vorlauf = U.vorlaufDauer(V.song, art, from, spw, einzaehlen);
  const ton = mitTon && V.part ? ersterAnschlag(from) : [];
  const vorTon = ton.length ? TON + TON_PAUSE : 0;
  const T0 = ctx.currentTime + 0.15 + vorTon + vorlauf;
  if (ton.length) { const tb = SY.timbreFor(V.part); for (const m of ton) SY.tone(out, ctx.currentTime + 0.15, m, TON, tb, 0.9); }
  const at = (t) => T0 + (t - from) * spw;
  // Töne und Klicks erst sammeln und nur ein Stück voraus anlegen (nachplanen): alle auf einmal sind in der
  // Gesamtpartitur über 500 Töne mit je fünf bis sieben Audio-Knoten – das Anlegen dauert länger als der Vorlauf
  // und alle Knoten laufen ab dem Start mit, darum stotterte der Anfang.
  const ev = [];
  for (const { p, k } of spurTeile()) {
    const tb = SY.timbreFor(p);
    const vel = p.kind === "keys" ? 0.55 : p.role === "bass" ? 0.8 : p.kind === "shaker" ? 0.4 : k === "leit" ? 0.9 : 0.5;
    for (const n of p.notes) {
      if (n.t + n.d <= from + 1e-6 || n.t >= to - 1e-6) continue;
      const st = Math.max(n.t, from), en = Math.min(n.t + n.d, to), w = at(st);
      ev.push({ w, k, d: (en - st) * spw, f: () => SY.tone(g[k], w, n.m, (en - st) * spw, tb, vel) });
    }
  }
  // Einzählen (ein Takt, bei einem Auftakt ist er sein Ende; Schläge unterteilt und betont) und Metronom
  if (vorlauf) for (const c of U.einzaehlSchlaege(V.song, from)) { const w = at(c.t); ev.push({ w, f: () => SY.click(out, w, c.betont) }); }
  for (const c of U.metronomSchlaege(V.song, from, to)) { const w = at(c.t); ev.push({ w, k: "metro", f: () => SY.click(g.metro, w, c.betont) }); }
  ev.sort((a, b) => a.w - b.w);
  // eigene Aufnahme mitspielen (nach einer Aufnahme dieses Bereichs, gleiches Tempo), samt dem, was nach ihrem Ende noch kam
  let nach = 0;
  if (art === "play" && V.roh && V.roh.part === V.part.id && Math.abs(V.roh.spw - spw) < 1e-6) {
    const r = V.roh;
    const s0 = r.from + (r.t0 - r.lat - r.T0) / r.spw;   // Song-Zeit des ersten Abtastwerts
    if (r.to > from && s0 < to) {
      const src = ctx.createBufferSource(); src.buffer = r.buf; src.connect(g.aufn);
      const beg = Math.max(from, s0);
      if (to >= r.to - 1e-6) nach = r.nach;
      src.start(at(beg), (beg - s0) * spw, Math.max(0, (Math.min(to, r.to) - beg) * spw + nach));
    }
  }
  const L = V.lauf = { nach, art, from, to, T0, spw, vorlauf, vorTon, out, g, ev, ei: 0, frames: [], roh: [], lastEval: 0, takt: 80, kosten: null, schwelle: [], schwelleZeit: 0 };
  L.ausgabe0 = WD.ausgabeStand(ctx);
  L.ton = puffer.beginne();
  protokollStart(L, mitTon);
  lautstaerken(L);   // vor dem ersten Anlegen: nur Gruppen, die klingen, bekommen Töne
  // eigener Takt statt frame(): requestAnimationFrame ruht im Hintergrund-Tab, ein Intervall läuft gedrosselt weiter
  L.uhr = setInterval(() => { if (document.hidden) L.bildZeit = 0; nachplanen(L); }, 200);
  nachplanen(L);
  V.pos = from;
}

// Legt alle gesammelten Töne und Klicks an, die in den nächsten VORAUS Sekunden beginnen – ohne die Töne stumm gestellter
// Gruppen (wiedergabe.js: anlegen). Wird eine Spur während des Laufs lauter gedreht, setzt sie bis zu VORAUS Sekunden später ein.
const VORAUS = 2;
function nachplanen(L) {
  const jetzt = SY.ctx.currentTime;
  if (WD.anlegen(L, jetzt + VORAUS, jetzt)) clearInterval(L.uhr);
}

// `lat`: wer viele Messpunkte umrechnet, holt die Verzögerung einmal vorab – sie gilt dann für alle gleich
const songZeit = (L, sec, lat = latenz(L)) => L.from + (sec - lat - L.T0) / L.spw;

// Wann nach dem Ende einer Aufnahme Schluss ist (Nachlauf), steht in js/nachlauf.js
const letzterMesspunkt = (L, lat) => L.frames.length ? songZeit(L, L.frames[L.frames.length - 1].tl, lat) : -Infinity;

// Bei „Nur das Nötigste“ kommt die Rückmeldung am Zeilenende: bis hierher sind die Töne der letzten Notenzeile gehört
// (ohne Notenzeilen, auf der Schüttelei-Karte, bis zum letzten Taktstrich)
function zeileBis(L) {
  const da = Math.min(letzterMesspunkt(L), L.to);
  if (!V.systems.length) { const t = U.taktGrenze(V.song, taktNr(da)); return t > L.from && t <= da ? t : null; }
  let bis = null;
  for (const s of V.systems) if (s.t1 > L.from + 1e-6 && s.t1 <= da) bis = s.t1;
  return bis;
}

// Laststufe: je Bild eines Laufs den Abstand zum vorigen und den Rückstand melden
function lastMessen(L) {
  const jetzt = performance.now();
  if (!L.gemessen) {   // der nächste Durchgang einer Schleife: nur die Zeit je Stufe beginnt neu, kein neuer Anlauf
    L.gemessen = true;
    if (L.weiter) waechter.zeitNeu(); else waechter.neustart(jetzt);
  }
  if (document.hidden) waechter.pause();
  else {
    const w = waechter.bild(jetzt, erkennung.rueckstand);
    if (w) P.schreibe("last", wechselText(w));
  }
  zeigeLast();
}

// Der Hinweis „Rechner ausgelastet“ in der Kopfleiste: nur bei „Nur das Nötigste“, nur solange etwas läuft
function zeigeLast() {
  const an = waechter.stufe === NOETIG && (!!V.lauf || waechter.fest !== null), el = $("lastHinweis");
  if (el.hidden !== an) return;
  el.hidden = !an;
  $("kopfTitel").classList.toggle("last", an);
}

function frame() {
  const L = V.lauf; if (!L) return;
  lastMessen(L);
  WD.bildGezaehlt(L, performance.now(), document.hidden);
  const ctx = SY.ctx, out = puffer.ausgabe(L.ton);
  const p = L.from + (ctx.currentTime - out - L.T0) / L.spw;
  const ez = $("einzaehlen");   // nur schreiben, was sich ändert: jedes Schreiben kann ein neues Layout kosten
  if (p < L.from && L.vorlauf) {
    const n = U.einzaehlZahl(V.song, L.from, p), txt = n >= 1 ? String(n) : L.vorTon ? "♪" : "";
    if (ez.hidden) ez.hidden = false;
    if (ez.textContent !== txt) ez.textContent = txt;
  } else if (!ez.hidden) ez.hidden = true;
  V.pos = clamp(p, L.from, L.to);
  drawCursor();
  if (L.art === "rec") {   // wie oft, hängt an der Laststufe; ab dem Ende des Laufs immer wie bei „Voll“
    const stufe = waechter.stufe, bis = auswertenBis({ stufe, vorbei: p >= L.to, seit: performance.now() - L.lastEval, takt: L.takt, bis: Math.min(p, L.to),
      zeileBis: stufe === NOETIG && p < L.to ? zeileBis(L) : null, gezeigtBis: L.standBis });
    if (bis !== null) live(L, bis);
  }
  if (L.art === "rec" && V.ana && performance.now() - L.schwelleZeit >= 1000) { L.schwelleZeit = performance.now(); L.schwelle.push({ t: SY.ctx.currentTime, noise: V.ana.noise, tonGate: V.ana.tonGate }); }   // nur lesen, fürs Protokoll
  const vorbei = p >= L.to + 0.01;
  if (vorbei && L.art === "rec" && nachholen(L.stand, L.standBis, L.standLetzter, letzterMesspunkt(L), L.to, L.spw)) live(L, L.to);
  const wartet = vorbei && L.art === "rec" && p < L.to + NACHLAUF / L.spw && offen(L.stand, letzterMesspunkt(L), L.to, L.spw);
  if (wartet && !L.nachlauf) { L.nachlauf = true; knoepfe(); }   // für die Spielenden ist Schluss: der Knopf zeigt „Aufnehmen“
  if (vorbei && !wartet && (L.art === "rec" || p >= L.to + Math.max(0.01, L.nach / L.spw))) {
    endeLog(L, "regulär zu Ende");
    if (L.art === "rec") { L.ende = "regulär zu Ende"; werten(L); }
    else if (V.schritt && !V.frei && !V.schritt.tonfuerton && L.from <= amOrt().from + 1e-6 && L.to >= amOrt().to - 1e-6 &&
      (!V.schritt.aufnahme || !(V.mik && V.mik.offen))) { K.eintragen(V.song, V.pfad, V.schritt, null, V.schritte.length); abzeichenPruefen(true); kopf(); }
    if (V.wiederholen && V.bereich) {
      stopAudio(L);
      planen(L.art, V.bereich.from, V.bereich.to);
      V.lauf.weiter = true;   // ohne Pause: der Lastwächter misst durch (lastMessen)
      if (L.art === "rec") ST.blasenWeg(V.systems);
      requestAnimationFrame(frame);
      return;
    }
    V.lauf = null; stopAudio(L); $("einzaehlen").hidden = true; knoepfe();
    V.pos = L.to >= V.song.length - 1e-6 ? (V.bereich ? V.bereich.from : 0) : L.to;
    drawCursor();
    if (L.art === "rec") gespieltZeigen(L);
    return;
  }
  requestAnimationFrame(frame);
}

function stopAudio(L) {
  clearInterval(L.uhr);
  const g = L.out;
  try { g.gain.setTargetAtTime(0, SY.ctx.currentTime, 0.02); } catch { /* */ }
  setTimeout(() => g.disconnect(), 300);
  tft.klang();
}

function stop(wie = "Stopp (Knopf oder Taste)") {
  const L = V.lauf; if (!L) { knoepfe(); return; }
  V.lauf = null;
  stopAudio(L);
  $("einzaehlen").hidden = true;
  endeLog(L, wie);
  if (L.art === "rec") {
    // vorzeitig beendet: bis zum angefangenen Takt werten
    const p = clamp(V.pos, L.from, L.to);
    if (p > L.from + V.song.beatLength) { const g = { ...L, to: Math.min(L.to, U.taktSchluss(V.song, p)), ende: wie }; werten(g); gespieltZeigen(g); }
    else P.schreibe("uebung", "Aufnahme zu kurz, nicht gewertet");
  }
  knoepfe();
}

// Im Nachlauf ist für die Spielenden schon Schluss: jetzt werten, ohne „Stopp“ und ohne Schleife. false: kein Nachlauf.
function nachlaufEnde(wie) {
  const L = V.lauf; if (!L || !L.nachlauf) return false;
  V.lauf = null; stopAudio(L); $("einzaehlen").hidden = true;
  endeLog(L, wie);
  L.ende = wie; werten(L);
  knoepfe();
  V.pos = L.to >= V.song.length - 1e-6 ? (V.bereich ? V.bereich.from : 0) : L.to;
  drawCursor();
  gespieltZeigen(L);
  return true;
}

// Aufnehmen-Knopf und Taste r: läuft etwas, Stopp – sonst (auch im Nachlauf) eine neue Aufnahme
function aufnehmenDruecken() {
  if (tft.hoert()) { tft.beenden("Knopf oder Taste"); return; }
  nachlaufEnde("regulär zu Ende (neue Aufnahme)");
  if (V.lauf || wartend) anhalten(); else starten("rec");
}

// Abbrechen ohne zu werten (Neustart per Pedal): anders als stop() wird eine angefangene Aufnahme nicht ausgewertet
function abbrechen() {
  const L = V.lauf; if (!L) return;
  if (nachlaufEnde("Neustart per Pedal im Nachlauf")) return;   // fertig gespielt: werten
  endeLog(L, "abgebrochen per Pedal (Neustart, nicht gewertet)");
  V.lauf = null; stopAudio(L); $("einzaehlen").hidden = true; knoepfe();
}

function knoepfe() {
  zeigeLast();
  const L = V.lauf, spielt = (L ? L.art : wartend) === "play";
  const nimmtAuf = tft.hoert() || (L ? L.art === "rec" && !L.nachlauf : wartend === "rec");
  $("tempoBtn").disabled = $("loopBtn").disabled = tft.hoert();   // beim Zuhören ohne Wirkung
  $("playBtn").classList.toggle("an", spielt);
  $("recBtn").classList.toggle("an", nimmtAuf);
  $("playBtn").querySelector("b").textContent = spielt ? "⏸" : "▶";
  $("playBtn").querySelector("small").textContent = spielt ? "Pause" : "Ab\u00ADspielen";
  $("recBtn").querySelector("small").textContent = nimmtAuf ? "Stopp" : "Auf\u00ADnehmen";
  $("recBtn").querySelector("b").textContent = nimmtAuf ? "■" : "⏺";
  wachHalten();
}

// Bildschirm wach halten, solange abgespielt oder aufgenommen wird oder das Mikrofon offen ist – sonst sperrt sich Handy
// oder Tablet mitten im Üben, wenn die Hände am Instrument sind (js/wach.js; beim Zurückkommen neu angefordert).
const wach = wachHalter();
const wachHalten = () => wach.setze("lauf", !!V.lauf || tft.hoert());

// ------------------------------------------------------------------ Bewertung und Streifen
// Live-Auswertung beim Aufnehmen, adaptiv: so oft wie möglich (bis 20-mal pro Sekunde), aber höchstens rund ein
// Sechstel der Rechenzeit – die Auswertung wächst mit der Länge der Aufnahme, langsame Geräte rechnen seltener.
function live(L, bis) {
  const t0 = performance.now();
  L.stand = auswerten(L, bis, true);
  L.standBis = bis; L.standLetzter = letzterMesspunkt(L);
  const jetzt = performance.now(), dauer = jetzt - t0;
  L.kosten = L.kosten == null ? dauer : L.kosten * 0.7 + dauer * 0.3;
  L.takt = clamp(L.kosten * 6, 50, 500);
  L.lastEval = jetzt;
}

function auswerten(L, bis, live = false) {
  const lat = latenz(L), zuSong = (sec) => songZeit(L, sec, lat);
  // ohne Kopfhörer hört das Mikrofon das Metronom mit: seine Klicks sagen über eine Pause nichts
  const klicks = !kopfhoerer() && L.wirk && L.wirk.metro > 0 ? U.metronomSchlaege(V.song, L.from, L.to).map((c) => c.t) : [];
  const r = bewerte(V.part, L.frames, { from: L.from, to: bis, spw: L.spw, barLength: V.song.barLength, pickup: V.song.pickup || 0,
    beatLength: V.song.beatLength, laenge: V.song.length, klicks,
    // solange die Messpunkte bis ans Ende noch unterwegs sind, gilt die Aufnahme als laufend: nichts springt um
    laufend: bis < L.to - 1e-9 || (live && !bisZumEndeGehoert(L.stand, letzterMesspunkt(L, lat), L.to, L.spw)), zuSong });
  // Bereich dieser Aufnahme ersetzen, der Rest bleibt stehen
  const A = V.aufn;
  const inL = (t) => t >= L.from - 1e-6 && t < L.to - 1e-6;
  ersetzeBereich(A, V.part.notes, r, { from: L.from, to: L.to, bis });
  const env = L.frames.map((f) => ({ st: zuSong(f.tl), rms: f.rms })).filter((p) => p.st >= L.from && p.st < Math.min(bis, L.to));
  A.env = A.env.filter((p) => !inL(p.st)).concat(env).sort((a, b) => a.st - b.st);
  if (V.part.kind === "voice") {
    const neu = [];
    for (const f of L.frames) {
      if (f.m === null) continue;
      const st = zuSong(f.t);
      if (st < L.from || st >= bis) continue;
      const n = V.part.notes.find((x) => st >= x.t && st < x.t + x.d);
      if (n) neu.push({ st, d: ((((f.m - n.m + 6) % 12) + 12) % 12) - 6 });
    }
    // leicht glätten (Median aus 5 Messpunkten ohne Lücke): einzelne Ausreißer der Erkennung nicht als Zacken zeigen
    const roh = neu.map((p) => p.d);
    neu.forEach((p, i) => {
      const nb = [];
      for (let j = Math.max(0, i - 2); j <= Math.min(roh.length - 1, i + 2); j++) if (Math.abs(neu[j].st - p.st) < 0.03) nb.push(roh[j]);
      p.d = median(nb);
    });
    A.linie = A.linie.filter((p) => !inL(p.st)).concat(neu).sort((a, b) => a.st - b.st);
  }
  // live nur die Zeilen der Aufnahme bis jetzt neu zeichnen (beim ersten Mal alle: alter Stand im Bereich verschwindet)
  zeichneAlle(bis, live && L.gezeichnet ? { from: L.from, bis } : null);
  if (live) L.gezeichnet = true;
  return r;
}

// Eine Aufnahme ist zu Ende: die Abtastwerte sofort behalten (zum Anhören), gewertet wird, sobald alle ihre Blöcke erkannt
// sind (gleich, wenn nichts aussteht). `lage`: was jetzt gilt – bis dahin kann ein anderer Schritt gewählt oder neu gestartet sein.
function werten(L) {
  const lage = { schritt: V.schritt, anzahl: V.schritte.length, frei: V.frei, ort: V.schritt && amOrt(), sr: V.mik && V.mik.sr, ana: V.ana, neu: V.neuNr, loesch: V.loeschNr, part: V.part };
  const roh = behalten(L);
  let fertig = false;
  erkennung.danach(() => { fertig = true; wartetWeg(); abschliessen(L, lage, roh); }, L.bisBlock || 0);
  // am ausgelasteten Rechner kann das dauern: nach einer halben Sekunde steht das dort, wo das Ergebnis erscheint
  if (!fertig) setTimeout(() => {
    if (fertig || V.lauf || lage.neu !== V.neuNr || lage.loesch !== V.loeschNr) return;
    const z = $("zusammenfassung"); z.className = "zusammenfassung"; delete z.dataset.ergebnis; z.textContent = WARTET; z.hidden = false;
  }, 500);
}

const WARTET = "wird ausgewertet …";
function wartetWeg() {
  const z = $("zusammenfassung");
  if (z.textContent === WARTET) { z.hidden = true; z.textContent = ""; }
}

// Das Blatt zur zuletzt gespielten Zeile rücken – nach der Wertung, mit dem Stand beim Ende der Aufnahme
function gespieltZeigen(L) {
  const pos = V.pos, nr = startNr;
  erkennung.danach(() => zeigeGespielt(L, pos, nr), L.bisBlock || 0);
}

// Die Aufnahme zum Anhören behalten (nur im Arbeitsspeicher)
function behalten(L) {
  if (!(L.roh && L.roh.length && V.mik)) return null;
  const n = L.roh.reduce((a, c) => a + c.d.length, 0);
  const buf = SY.ctx.createBuffer(1, n, V.mik.sr);
  const ch = buf.getChannelData(0); let o = 0;
  for (const c of L.roh) { ch.set(c.d, o); o += c.d.length; }
  return (V.roh = { buf, part: V.part.id, t0: L.roh[0].t, T0: L.T0, from: L.from, to: L.to, spw: L.spw, lat: latenz(L), rechne: "", nach: 0 });
}

function abschliessen(L, lage, roh) {
  if (lage.loesch !== V.loeschNr) { nurZaehlen(L, lage); return; }
  if (lage.part !== V.part) { zusammenfassung(abseitsWerten(L, lage, true, roh), L, lage); return; }   // inzwischen eine andere Lage
  const r = auswerten(L, L.to);
  const rechne = aufnahmeProtokoll(L, r, lage);
  zeichneAlle();
  speichereAufnahme();
  rohErgaenzen(roh, L, rechne);
  const laeuft = V.lauf && V.lauf !== L && V.lauf.art === "rec" ? V.lauf : null;   // (beim Ende in frame() läuft L noch)
  if (laeuft) wiederAuswerten(laeuft);   // schon die nächste: ihr Streifen wird neu gewertet und gezeichnet
  else blasen(L);
  zusammenfassung(r, L, lage);
}

// Was die behaltene Aufnahme erst nach dem Werten weiß: die Zahlen zum Nachrechnen und was nach ihrem Ende noch kam
function rohErgaenzen(roh, L, rechne) {
  if (roh) { roh.rechne = rechne; roh.nach = L.nachlauf ? clamp((letzterMesspunkt(L) - L.to) * L.spw, 0, NACHLAUF) : 0; }
}

// Gewertet wird mit den Noten der Aufnahme: beim Lagenstück kann inzwischen eine andere Lage gewählt sein. `merken`: die
// Streifen kommen in den Stand ihrer Lage und sind beim nächsten Besuch da
function abseitsWerten(L, lage, merken, roh = null) {
  const gemerkt = [V.aufn, V.part];
  V.part = lage.part; V.aufn = leereAufnahme();
  if (merken) ladeAufnahme();
  const r = auswerten(L, L.to);
  rohErgaenzen(roh, L, aufnahmeProtokoll(L, r, lage));
  if (merken) speichereAufnahme();
  [V.aufn, V.part] = gemerkt;
  zeichneAlle();
  return r;
}

// Seit dem Ende der Aufnahme wurde „Streifen löschen“ gedrückt: Sterne und Abzeichen zählen, gezeigt und gemerkt wird nichts
function nurZaehlen(L, lage) {
  zusammenfassung(abseitsWerten(L, lage, false), L, lage);
}

// ------------------------------------------------------------------ Protokoll (nur mitschreiben)
const taktBez = (t) => (t < -1e-6 ? "Einzählen" : taktText(taktNr(t)));
const zahlDb = (x) => `${x.toPrecision(3)} (${dB(x)})`;
const gemerktRauschen = () => { const e = einstellungen.laden(); return e.noise ? zahlDb(e.noise) : "–"; };

function protokollStart(L, mitTon) {
  try { protokollStart2(L, mitTon); } catch { /* das Protokoll darf nichts abbrechen */ }
}
function protokollStart2(L, mitTon) {
  const e = einstellungen.laden(), ms = Math.round(latenz(L) * 1000), a = V.ana, mehr = Math.round(puffer.zusatz(L.ton) * 1000);
  erkennung.spitze(true);
  if (L.art === "rec" && a) L.ana0 = { noise: a.noise, tonGate: a.tonGate };
  const bez = (t) => taktText(taktNr(Math.max(0, t)));
  P.schreibe("uebung", `Start ${L.art === "rec" ? "Aufnehmen" : "Abspielen"}: Stück ${V.song.id}, Stimme ${V.part ? V.part.id : "–"}, ` +
    `${V.schritt && !V.frei ? `Schritt „${amOrt().kurz || amOrt().titel}“` : "frei"}, Bereich ${bez(L.from)}–${bez(L.to - 1e-3)}, Tempo ${V.tempo}, ` +
    `Kopfhörer ${e.headphones === true ? "ja" : e.headphones === false ? "nein" : "?"}, Anfangston ${mitTon ? "ja" : "nein"}, ` +
    `Einzählen ${L.vorlauf ? "ja" : "nein"}, Verzögerung ${ms} ms (${e.latencyGemessen ? "gemessen" : "geschätzt"}${L.ton.gross ? `, davon ${mehr} ms größerer Tonpuffer` : ""}), Schleife ${V.wiederholen ? "ja" : "nein"}`);
}

function endeLog(L, wie) {
  try { endeLog2(L, wie); } catch { /* das Protokoll darf nichts abbrechen */ }
  puffer.ende(L.ton);   // jeder Durchgang endet hier: hatte er Aussetzer?
}
function endeLog2(L, wie) {
  P.schreibe("uebung", `Ende ${L.art === "rec" ? "Aufnahme" : "Abspielen"}: ${wie}, bei ${taktBez(V.pos)}, Messpunkte ${L.frames.length} (erkannt bisher), Rohblöcke ${L.roh.length}, ` +
    `Kosten der Live-Auswertung ${L.kosten == null ? "–" : `${L.kosten.toFixed(1)} ms`}, Takt der Live-Auswertung ${Math.round(L.takt)} ms, ` +
    `Erkennung ${erkennung.weg}, größter Rückstand ${Math.round(erkennung.spitze() * 1000)} ms`);
  P.schreibe("uebung", wiedergabeZeile(L, SY.ctx, L.ausgabe0));
  P.schreibe("uebung", waechter.bericht());
}

// Am Ende einer Aufnahme: alles zum Nachrechnen, Messpunkte, fehlende Noten, Pegel-/Tonspur (Konzept: nur lesen, nichts ändern)
function aufnahmeProtokoll(L, r, lage) {
  try {
    const sr = lage.sr || 0, a = lage.ana, rs = rohStatistik(L.roh || [], sr || 48000), lat = latenz(L), ms = Math.round(lat * 1000);
    const rechne = `Stück ${V.song.id}, Stimme ${V.part.id}, from ${L.from.toFixed(4)}, to ${L.to.toFixed(4)}, spw ${L.spw.toFixed(5)}, T0 ${L.T0.toFixed(4)} s, ` +
      `Verzögerung ${ms} ms, Abtastrate ${sr}, erster Rohblock t=${rs.erster == null ? "–" : rs.erster.toFixed(4)} s, Rohblöcke ${rs.bloecke}, Abtastwerte ${rs.samples}, ` +
      `Lücken zwischen Rohblöcken ${rs.luecken} (Summe ${Math.round(rs.lueckenMs)} ms, größte ${Math.round(rs.maxMs)} ms), ` +
      `Rauschen zu Beginn ${L.ana0 ? zahlDb(L.ana0.noise) : "–"}, Schwelle zu Beginn ${L.ana0 ? zahlDb(L.ana0.tonGate) : "–"}, ` +
      `Rauschen am Ende ${a ? zahlDb(a.noise) : "–"}, Schwelle am Ende ${a ? zahlDb(a.tonGate) : "–"}, gemerktes Rauschen ${gemerktRauschen()}`;
    P.schreibe("aufn", `Nachrechnen: ${rechne}`);
    // die Schwelle wandert während der Aufnahme: je Messpunkt die zu seiner Zeit gültige (aus der Schwellenspur), sonst die vom Ende
    const gate = L.schwelle && L.schwelle.length ? (f) => schwelleBei(L.schwelle, f.t) : (a ? a.tonGate : 0.002);
    const zuSong = (sec) => songZeit(L, sec, lat);
    P.schreibe("aufn", messpunktStatistik(L.frames, gate).text);
    P.schreibe("aufn", urteilSumme(r.noten).text);
    P.schreibe("aufn", pausenZeile(r.pausen, taktBez));
    P.schreibe("aufn", versatzZeile(r.versatz, r.verschoben));
    for (const t of fehltZeilen(r.noten, L.frames, { zuSong, spw: L.spw, gate, takt: taktBez, name: noteName })) P.schreibe("aufn", t);
    for (const t of spurZeilen(L.frames, r.noten, { zuSong, takt: taktBez, gate })) P.schreibe("spur", t);
    for (const t of schwellenZeilen(L.schwelle || [])) P.schreibe("spur", t);
    return rechne;
  } catch (e) { P.schreibe("fehler", `Aufnahme-Protokoll: ${e && e.name}: ${e && e.message}`); return ""; }
}

function zeichneAlle(bis, nur = null) {
  if (!V.part) return;
  if (V.karte) karteZeichnen();
  if (!nur) zeichneWie();   // wo Streifen dazugekommen oder weg sind, weicht der Text „wie …“ aus
  const ziel = zielNoten(V.part).map((n) => ({ n, i: V.part.notes.indexOf(n) }));
  const d = { part: V.part, ziel, urteile: V.aufn.urteile, env: V.aufn.env, linie: V.aufn.linie, bereiche: V.aufn.bereiche, xAt, bis: typeof bis === "number" ? bis : null,
    pausen: V.aufn.pausen, luecken: luecken(V.part, V.song.length) };
  for (const s of V.systems) if (!nur || (s.t1 > nur.from && s.t0 <= nur.bis)) ST.zeichnen(s, d);
}

const ORDNUNG = { bad: 0, near: 1, ok: 2 };
// Eine Sprechblase je Zeile an der schlimmsten Stelle: erst Rot vor Orange, dann weniger Punkte (der Rhythmus wiegt doppelt), dann früher
function blasen(L) {
  ST.blasenWeg(V.systems);
  for (const s of V.systems) {
    if (!s.lane || s.t1 <= L.from || s.t0 >= L.to) continue;
    let worst = null;
    const nimm = (t, d, stufe, gewicht, text) => {
      if (t < s.t0 || t >= s.t1 || t < L.from - 1e-6 || t >= L.to || !stufe || stufe === "ok") return;
      const rang = [ORDNUNG[stufe], gewicht ?? 0, t], w = worst && worst.rang;
      if (!w || rang[0] < w[0] || (rang[0] === w[0] && (rang[1] < w[1] - 1e-9 || (rang[1] < w[1] + 1e-9 && rang[2] < w[2])))) worst = { t, d, stufe, text, rang };
    };
    for (const [i, r] of V.aufn.urteile) { const n = V.part.notes[i]; nimm(n.t, n.d, r.stufe, r.gewicht, r.hinweis); }
    for (const q of V.aufn.pausen) nimm(q.von, q.bis - q.von, q.stufe, 0, q.hinweis);
    if (worst) ST.blase(s, xAt(s, worst.t + Math.min(worst.d, s.t1 - worst.t) / 2), `${taktText(taktNr(worst.t))}: ${worst.text}`, worst.stufe);
  }
}

function tippStreifen(s, e) {
  const r = s.canvas.getBoundingClientRect();
  const t = tAt(s, s.lane.x0 + (e.clientX - r.left) / s.W);
  let hit = null;
  const trifft = (von, d, stufe, text) => { if (t >= von - 1e-6 && t < von + d && von >= s.t0 - 1e-6 && von < s.t1) hit = { von, d, stufe, text }; };
  for (const [i, u] of V.aufn.urteile) { const n = V.part.notes[i]; trifft(n.t, n.d, u.stufe, u.hinweis); }
  for (const q of V.aufn.pausen) trifft(q.von, q.bis - q.von, q.stufe || "leer", q.hinweis);
  if (!hit) { onPageClick(e, s.el); return; }   // kein Urteil an dieser Stelle (auch: noch nichts aufgenommen, der Streifen ist unsichtbar): der Tipp gilt dem Blatt
  ST.blase(s, xAt(s, hit.von + Math.min(hit.d, s.t1 - hit.von) / 2), `${taktText(taktNr(hit.von))}: ${hit.text}`, hit.stufe);
}

function zusammenfassung(r, L, lage) {
  // ist inzwischen neu aufgenommen oder ein anderer Schritt gewählt, werden Sterne und Abzeichen eingetragen, aber nichts gezeigt
  const sichtbar = lage.neu === V.neuNr && lage.loesch === V.loeschNr;
  const z = sichtbar ? $("zusammenfassung") : document.createElement("div");
  z.innerHTML = ""; z.className = "zusammenfassung"; z.hidden = false;
  z.dataset.ergebnis = ""; if (sichtbar) clearTimeout(hinweis.t);
  const sm = r.summary;
  if (!sm.total) { z.hidden = true; return; }
  const istSchritt = lage.schritt && !lage.frei && Math.abs(L.from - lage.ort.from) < 1e-6 && L.to >= lage.ort.to - 1e-6;
  let abz = [];
  if (istSchritt) {
    K.eintragen(V.song, V.pfad, lage.schritt, sm.pct, lage.anzahl);
    abz = abzeichenPruefen(sichtbar);
    const b = document.createElement("b"); b.className = "sterne"; b.textContent = K.sternText(sterne(sm.pct)); z.append(b, " ");
  }
  // bei Stimmen mit Tönen setzt sich der Gesamtwert aus zwei Werten zusammen, sonst ist er der Rhythmus
  z.append(sm.toene === null ? sm.text : `${sm.text} (gesamt ${sm.pct} %)`);
  P.schreibe("uebung", `Ergebnis: ${sm.pct} % – ${sm.werte} – ${sm.text}${sm.schwersterTakt != null ? `, schwierigste Stelle ${U.taktName(sm.schwersterTakt)}` : ""}`);
  if (sm.schwersterTakt != null) {
    z.append(` · schwierigste Stelle: ${U.taktName(sm.schwersterTakt)} `);
    const b = document.createElement("button"); b.textContent = "üben"; b.className = "klein";
    b.title = "Diesen Takt langsam in Schleife üben";
    b.onclick = () => { z.hidden = true; V.tempo = TP.langsamTempo(V.song); V.wiederholen = true; setzeBereich({ from: U.taktGrenze(V.song, sm.schwersterTakt), to: U.taktGrenze(V.song, sm.schwersterTakt + 1) }); };
    z.appendChild(b);
  }
  const werte = document.createElement("p"); werte.className = "werte"; werte.textContent = sm.werte; z.append(werte);
  const versatz = versatzText(r.versatz, V.part.kind, Math.round(latenz() * 1000), einstellungen.laden().latencyGemessen);
  if (versatz) {   // gleichmäßig zu spät oder zu früh: die wahrscheinliche Ursache und der Weg dorthin (gestellt wird nichts)
    const p = document.createElement("p"); p.className = "versatz-meldung";
    const b = document.createElement("button"); b.textContent = "Mikro-Check"; b.className = "klein";
    b.onclick = () => openCheck(4);
    p.append(versatz, " ", b);
    z.append(p);
  }
  if (abz.length) {   // neue Abzeichen: der Link zur Liste steht erst jetzt, nach dem Ende der Aufnahme (Konzept abzeichen.md 6.3)
    const p = document.createElement("p"); p.className = "abz-meldung";
    p.append(abz.join(" · "), " ");
    const a = document.createElement("a"); a.href = "../abzeichen/"; a.textContent = "alle Abzeichen ›"; p.append(a);
    z.append(p);
  }
  kopf();   // „nochmal“ / „weiter“ stehen in der Schrittzeile
}

// Abzeichen prüfen (Konzept abzeichen.md 6.3): nach jeder bewerteten Aufnahme und nach einem Durchgang ohne Mikrofon. `melden`: die Meldung in die Schrittzeile
// (V.abzMeldung bleibt stehen, bis ein anderer Schritt gewählt oder ein neuer Lauf gestartet wird – ein Ereignis ohne Neues leert sie nicht, A.meldungBehalten).
// Ohne `melden` nur abgleichen (beim Öffnen: Nachträgliches, 7.3). → die Meldungen dieses Ereignisses
function abzeichenPruefen(melden) {
  try {
    const r = A.abgleichen(localStorage, new Date(), V.stuecke), neu = r.neu.filter((n) => /^(stueck|langsam|mittel\d)\./.test(n.id));
    V.stuecke = r.ctx.stuecke;   // mit der Zahl der Tempi: für die Namen der Medaillen („mittel 1“)
    if (!melden) return [];
    V.abzMeldung = A.meldungBehalten(V.abzMeldung, neu, V.stuecke);
    return A.meldungen(neu, V.stuecke);
  } catch { return []; }   // ohne Speicher keine Abzeichen
}

const leereAufnahme = () => ({ urteile: new Map(), env: [], linie: [], bereiche: [], pausen: [] });
// Urteile (ohne Ton) je Stimme merken – beim nächsten Öffnen steht der Streifen wieder da
const aufnKey = () => `vk.aufn.${V.song.id}.${V.part.id}`;
function speichereAufnahme() {
  try { localStorage.setItem(aufnKey(), JSON.stringify(merkForm(V.aufn))); } catch { /* egal */ }
}
function ladeAufnahme() {
  if (!V.part) return;
  try {
    const x = JSON.parse(localStorage.getItem(aufnKey()));
    if (!x) return;
    for (const [i, [stufe, zeichen, hinweisText]] of Object.entries(x.u)) V.aufn.urteile.set(+i, { stufe, zeichen, hinweis: hinweisText });
    V.aufn.bereiche = echteBereiche(x.b);
    // Pausen gibt es erst seit dem zweiten Stand: ältere Einträge haben keine
    V.aufn.pausen = (x.p || []).map(([von, bis, stufe, zeichen, hinweisText]) => ({ von, bis, stufe, zeichen, hinweis: hinweisText }));
  } catch { /* egal */ }
}

// ------------------------------------------------------------------ Schüttelei-Karte
// Die Bildkarte (HTML) hat ein Ei je Schüttler, in der Reihenfolge der Noten. Beim Abspielen leuchtet das Ei,
// das gerade dran ist; nach dem Aufnehmen bekommt jedes Ei sein Zeichen (✓ grün, ⏱ orange, – rot).
// Die Karte ist eine eigene Seite im Rahmen und sieht die Variablen der Übungsseite nicht: die festen Töne (--*-fest, in
// beiden Schemata gleich, siehe viewer.css) werden beim Verbinden hineingereicht. Dunkel kehrt der Filter der Karte
// (viewer.css) Grund und Zeichen um: Weiß wird Schwarz, die dunklen Töne werden hell (Test: tests/kontrast.test.mjs).
const karteCss = () => {
  const f = getComputedStyle(document.documentElement), w = (n) => f.getPropertyValue(n).trim();
  return `:root { --vk-ok: ${w("--ok-fest")}; --vk-near: ${w("--near-fest")}; --vk-bad: ${w("--bad-fest")}; --vk-wie: ${w("--wie-fest")}; --vk-wie-grund: ${w("--wie-fest-grund")}; }${KARTE_CSS}`;
};
const KARTE_CSS = `
.egg { transition: transform .12s, filter .12s; transform-origin: 50% 70%; cursor: pointer; }
.egg.vk-jetzt { transform: scale(1.35); filter: drop-shadow(0 0 6px #ffb000) drop-shadow(0 0 2px #ffb000); }
.cell.vk-tipp { cursor: pointer; }
.top { position: relative; }
.vk-z { position: absolute; left: 50%; top: -14px; transform: translateX(-50%); font: 800 18px/1 system-ui, sans-serif; }
.vk-z.ok { color: var(--vk-ok); } .vk-z.near { color: var(--vk-near); } .vk-z.bad { color: var(--vk-bad); }
.egg.vk-bad { opacity: .45; }
.row.vk-wie-zeile { position: relative; z-index: 0; padding-bottom: 22px; }
.cell.vk-wie { position: relative; align-self: stretch; justify-content: flex-end; }
.cell.vk-wie::before { content: ""; position: absolute; z-index: -1; top: 0; bottom: -20px; left: -2.5mm; right: -2.5mm; background: var(--vk-wie-grund); pointer-events: none; }
.cell.vk-wie-anfang::after { content: attr(data-wie); position: absolute; left: 0; top: 100%; margin-top: 3px; font: 600 13px/1.2 system-ui, sans-serif;
  color: var(--vk-wie); white-space: nowrap; pointer-events: none; }`;

function karteVerbinden(fr) {
  if (!V.part || V.part.kind !== "shaker") return;
  let doc;
  try { doc = fr.contentDocument; } catch { return; }
  if (!doc) return;
  const eier = [...doc.querySelectorAll(".row .egg")];
  const ziel = zielNoten(V.part);
  if (!eier.length || eier.length !== ziel.length) return;   // Karte passt nicht zu den Noten: lieber nichts anzeigen
  const st = doc.createElement("style"); st.textContent = karteCss(); doc.head.appendChild(st);
  // Pausen der Noten, zu denen die Karte ein Feld „still“ hat (nach dem letzten Ei davor)
  const felder = [...doc.querySelectorAll(".row .cell")], pausenFelder = [];
  for (const l of luecken(V.part, V.song.length)) {
    const k = ziel.findLastIndex((n) => n.t < l.von - 1e-6);
    if (k < 0) continue;
    for (const c of felder.slice(felder.indexOf(eier[k].closest(".cell")) + 1)) {
      if (c.querySelector(".egg")) break;
      const still = c.querySelector(".psst");
      if (still) { pausenFelder.push({ ...l, el: still.parentElement }); break; }
    }
  }
  V.karte = { doc, eier, ziel: ziel.map((n) => ({ n, i: V.part.notes.indexOf(n) })), pausen: pausenFelder };
  // Tippfläche ist die ganze Zelle (Ei und Silbe): sie schrumpft am Handy nicht mit dem Ei
  eier.forEach((e, k) => { const zelle = e.closest(".cell"); zelle.classList.add("vk-tipp"); zelle.addEventListener("click", () => seek(V.karte.ziel[k].n.t)); });
  karteZeichnen(); karteJetzt(); zeichneWie();
}

// Dasselbe auf der Karte: die Zellen der gekennzeichneten Takte grau hinterlegt, je Liedzeile darunter „wie …“. Eine Zelle
// ohne Ei gehört zur Zeit des Eis davor.
function wieKarte(strecken) {
  const K2 = V.karte; if (!K2) return;
  let k = -1;
  for (const zelle of K2.doc.querySelectorAll(".row .cell")) {
    if (zelle.querySelector(".egg")) k++;
    zelle.classList.remove("vk-wie", "vk-wie-anfang"); delete zelle.dataset.wie;
    const t = K2.ziel[Math.max(k, 0)].n.t;
    zelle.vkStrecke = zelle.querySelector(".psst") ? undefined : strecken.find((s) => t >= s.from - 1e-6 && t < s.to - 1e-6);
    if (!zelle.vkStrecke) continue;
    zelle.classList.add("vk-wie");
    if (zelle.previousElementSibling?.vkStrecke !== zelle.vkStrecke) { zelle.classList.add("vk-wie-anfang"); zelle.dataset.wie = `wie ${zelle.vkStrecke.wie}`; }
  }
  for (const zeile of K2.doc.querySelectorAll(".row")) zeile.classList.toggle("vk-wie-zeile", !!zeile.querySelector(".vk-wie"));
}

// Schmale Darstellung der Karte (Handy): die Karte aus tools/karte.py ist für A4 gesetzt und braucht rund 580 px. Schmaler
// gilt dieser Stil, in Anteilen der Rahmenbreite (vw), so wird die Karte mit ± als Ganzes größer (blattZoom in uebung.js). Jede Liedzeile
// bleibt eine Zeile. Bei Handys ab 360 px Breite sind betonte Silben mindestens 16 px groß, unbetonte, Fuß- und Hinweistext
// mindestens 12 px (tests/uebung.test.mjs). Er steht hier und nicht in der Karte: so gilt er auch für geschützte Stücke, und
// die erzeugte Datei und das PDF bleiben, wie sie sind. Nach KARTE_CSS eingefügt, weil er die Zeichen mit verkleinert.
const KARTE_SCHMAL_CSS = `
@media (max-width: 590px) {
  body { zoom: 1; margin: 0 2vw 2vw; }
  h1, .sub { text-wrap: balance; }
  h1 { font-size: min(7vw, 36px); margin: 2vw 0 1vw; }
  .sub { font-size: min(3.8vw, 17px); margin-bottom: 3vw; }
  .rule { font-size: min(4.2vw, 20px); gap: 2.5vw; border-width: 2px; padding: 2vw; margin-bottom: 4vw; }
  .rule .egg { width: 6.5vw; height: 8.5vw; flex: none; }
  .row { gap: 1vw; margin-bottom: 3vw; padding-bottom: 1vw; }
  .num { font-size: min(3.8vw, 17px); width: 3.5vw; }
  .top { height: 10vw; }   /* etwas höher als das Ei: die Zeichen haben darüber Platz */
  .egg { width: 6.5vw; height: 8.5vw; }
  .syl { font-size: min(3.9vw, 19px); margin-top: 1vw; }
  .syl.big { font-size: min(5.1vw, 27px); }
  .stop { font-size: min(4.2vw, 20px); }
  .psst { font-size: min(7vw, 34px); }
  .end { font-size: min(3.9vw, 18px); margin-top: 1vw; }
  .adult { font-size: min(3.8vw, 16px); margin-top: 3vw; }
  .vk-z { font-size: min(4vw, 18px); top: -3vw; }
  .cell.vk-wie::before { left: -.5vw; right: -.5vw; }
}`;

// Stil für schmale Rahmen hineingeben und den Rahmen so hoch machen wie die Karte, damit in ihm nichts gescrollt wird. Das
// Seitenverhältnis A4 (viewer.css) bleibt die Untergrenze. Gemessen wird das Wurzelelement der Karte: seine Höhe hängt nur
// von der Breite ab, nie von der Höhe des Rahmens (keine Rückkopplung). Gilt auch ohne Stimme (?sheet=schuettelei).
function karteEinpassen(fr) {
  let doc;
  try { doc = fr.contentDocument; } catch { return; }
  if (!doc?.querySelector(".row")) return;
  const st = doc.createElement("style"); st.textContent = KARTE_SCHMAL_CSS; doc.head.appendChild(st);
  const hoehe = () => { fr.style.minHeight = `${Math.ceil(doc.documentElement.getBoundingClientRect().height)}px`; };
  hoehe();
  const Beobachter = fr.contentWindow.ResizeObserver;
  if (Beobachter) new Beobachter(hoehe).observe(doc.documentElement);
}

function karteJetzt() {
  const K2 = V.karte; if (!K2) return;
  // nur die Eier umschalten, bei denen sich etwas ändert (jede Klassenänderung im Rahmen kostet eine Stilberechnung)
  K2.an ||= [];
  K2.eier.forEach((e, k) => {
    const { n } = K2.ziel[k], next = K2.ziel[k + 1];
    const an = !!V.lauf && V.strich && V.pos >= n.t - 0.02 && V.pos < (next ? next.n.t : n.t + n.d) - 0.02 && V.pos - n.t < 0.2;
    if (K2.an[k] !== an) { K2.an[k] = an; e.classList.toggle("vk-jetzt", an); }
  });
}

function karteZeichnen() {
  const K2 = V.karte; if (!K2) return;
  K2.eier.forEach((e, k) => {
    const r = V.aufn.urteile.get(K2.ziel[k].i);
    const top = e.parentElement;
    let z = top.querySelector(".vk-z");
    if (!r) { if (z) z.remove(); e.classList.remove("vk-bad"); return; }
    if (!z) { z = K2.doc.createElement("span"); top.appendChild(z); }
    z.className = `vk-z ${r.stufe}`; z.textContent = r.zeichen; z.title = r.hinweis;
    e.classList.toggle("vk-bad", r.stufe === "bad");
  });
  for (const f of K2.pausen) {
    const q = V.aufn.pausen.find((x) => x.stufe && x.von >= f.von - 1e-6 && x.bis <= f.bis + 1e-6);
    let z = f.el.querySelector(".vk-z");
    if (!q) { if (z) z.remove(); continue; }
    if (!z) { z = K2.doc.createElement("span"); f.el.appendChild(z); }
    z.className = `vk-z ${q.stufe}`; z.textContent = q.zeichen; z.title = q.hinweis;
  }
}

// ------------------------------------------------------------------ Stimmgerät / Anfangston
async function stimmen() {
  popupZu();
  startNr++;   // wie beim Mikro-Check: ein wartender Start beginnt nicht hinter dem Stimmgerät
  startAbbrechen();
  if (!V.part || !(await micEin(false))) return;
  anhalten("Stopp (Stimmgerät)");
  const from = V.bereich ? V.bereich.from : V.pos;
  const n = V.part.notes.find((x) => x.t >= from - 1e-6) || V.part.notes[0];
  // Abzeichen „Gestimmt“ (Konzept Abzeichen 4.3a): das Instrument zu den Saiten dieser Stimme, falls das Stimmgerät es kennt
  const instrument = A.stimmInstrumentVon(V.part);
  try { if (instrument) A.stimmgeraetGewaehlt(localStorage, instrument); } catch { /* ohne Speicher keine Abzeichen */ }
  const beiAlle = () => { try { return instrument ? A.stimmgeraetGestimmt(localStorage, instrument).map((x) => A.meldungText(x.id, x.rang)).join(" · ") : ""; } catch { return ""; } };
  await stimmgeraet({ mikro: V.mik, part: V.part, synth: SY, ton: n.m, titelTon: from > 0 ? `Erster Ton ab ${U.taktName(taktNr(n.t))}` : "Erster Ton", beiAlle });
}

// ------------------------------------------------------------------ Popups
let popOffen = null;
function popup(btn, fill) {
  const p = $("pop");
  if (popOffen === btn) { popupZu(); return; }
  popOffen = btn;
  p.innerHTML = ""; fill(p); p.hidden = false;
  popupLegen();
}
// An den Knopf legen: am Rechner daneben, mit der Leiste unten darüber – auch neu, wenn sich die Höhe des offenen Popups ändert
function popupLegen() {
  const p = $("pop"), r = popOffen.getBoundingClientRect();
  if (LEISTE_UNTEN.matches) { Object.assign(p.style, { left: "8px", right: "8px", top: "auto", bottom: `${window.innerHeight - r.top + 8}px`, maxHeight: `${r.top - 16}px` }); }
  else Object.assign(p.style, { left: `${r.right + 10}px`, right: "auto", bottom: "auto", maxHeight: "", top: `${Math.max(8, Math.min(r.top, window.innerHeight - p.offsetHeight - 10))}px` });
}
function popupZu() {
  if (popOffen === $("mehrBtn")) { $("sheetSelect").hidden = true; document.body.appendChild($("sheetSelect")); }
  $("pop").hidden = true; popOffen = null;
}
function h(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }

function tempoPop(p) {
  const pk = V.pfad ? V.pfad.id : "-";
  const tb = U.tempoBereich(V.song.tempo);   // halbes bis 1,6-faches Originaltempo
  const box = h(`<div><h3>Tempo</h3><div class="zeile"><input type="range" min="${tb.min}" max="${tb.max}" step="1" value="${V.tempo}"><b>${V.tempo}</b></div>
    <p class="leise">Schläge pro Minute · Original ${V.song.tempo} <button class="klein">Original</button></p></div>`);
  const r = box.querySelector("input"), v = box.querySelector("b");
  const set = (x) => { if (V.lauf || wartend) anhalten("Stopp (Tempo geändert)"); V.tempo = x; v.textContent = x; r.value = x; store.set("tempo", x, pk); kopf(); };
  r.oninput = () => set(+r.value);
  box.querySelector("button").onclick = () => set(V.song.tempo);
  p.appendChild(box);
  // darunter: die Tempi des Lernpfads (oben bleibt: Tempo nur für jetzt)
  if (V.part) p.appendChild(tempoWahl({ song: V.song, geaendert: () => { tempiNeu(); v.textContent = V.tempo; r.value = V.tempo; }, groesser: popupLegen }));
}

function schleifePop(p) {
  const box = h(`<div><h3>Schleife</h3>
    <button class="breit" data-a="waehlen">Takte antippen …</button>
    <button class="breit" data-a="zeile">diese Notenzeile</button>
    <label class="chk"><input type="checkbox" ${V.wiederholen ? "checked" : ""}> immer wieder von vorn</label>
    <button class="breit" data-a="weg" ${V.bereich ? "" : "disabled"}>Bereich aufheben (ganzes Stück)</button></div>`);
  box.querySelector("[data-a=waehlen]").onclick = () => { V.wahl = 0; popupZu(); hinweis("Den ersten Takt im Blatt antippen."); };
  box.querySelector("[data-a=zeile]").onclick = () => { const s = systemAt(V.pos); if (s) setzeBereich({ from: s.t0, to: s.t1 }); popupZu(); };
  box.querySelector("input").onchange = (e) => { V.wiederholen = e.target.checked; };
  box.querySelector("[data-a=weg]").onclick = () => { setzeBereich(null); popupZu(); };
  p.appendChild(box);
}

function spurenPop(p) {
  const kh = kopfhoerer(), pk = V.pfad ? V.pfad.id : "-";
  // Name je Gruppe: die Stimmen des Stücks mit dieser Rolle („Klavier“, „E-Bass“); fehlt die Rolle, fehlt der Regler
  const namen = { leit: V.part ? `Leitstimme (${V.part.name})` : "", begleitung: [], bass: [], andere: [] };
  for (const { p: st, k } of spurTeile()) if (k !== "leit") namen[k].push(st.name);
  const name = { leit: namen.leit, begleitung: namen.begleitung.join(" + "), bass: namen.bass.join(" + "),
    andere: "übrige Stimmen" };
  const rows = Object.keys(name).filter((k) => (k === "leit" ? !!V.part : namen[k].length > 0));
  if (!V.part) name.andere = "alle übrigen Stimmen";
  const chk = (a, an, text) => `<label class="chk"><input type="checkbox" data-a="${a}" ${an ? "checked" : ""}> ${text}</label>`;
  const box = h(`<div><h3>Spuren – was mitklingt</h3>
    ${V.part ? `${chk("kh", kh, "🎧 Ich habe Kopfhörer auf")}<p class="leise">${kh ? "Beim Abspielen und beim Aufnehmen:" : "Beim Abspielen:"}</p>` : ""}
    ${rows.map((k) => `<div class="zeile"><label class="chk"><input type="checkbox" data-k="${k}" ${V.spuren[k] > 0 ? "checked" : ""}> ${name[k]}</label><input type="range" min="0" max="100" data-v="${k}" value="${Math.round((V.spuren[k] || 0.5) * 100)}"></div>`).join("")}
    <div class="zeile"><label class="chk"><input type="checkbox" data-k="metro" ${V.spuren.metro ? "checked" : ""}> Metronom</label></div>
    ${V.roh && V.roh.part === V.part.id ? `<div class="zeile"><label class="chk"><input type="checkbox" data-k="aufn" ${V.aufnSpur > 0 ? "checked" : ""}> meine letzte Aufnahme</label></div>` : ""}
    ${V.part ? `<h3 class="abst">Beim Aufnehmen</h3>
      ${kh ? "" : `<p class="leise">Ohne Kopfhörer klingt nichts mit – so hört das Mikrofon nur dich.</p>${chk("rmetro", V.aufnMetro, "Metronom trotzdem")}`}
      ${chk("ton", V.anfangston, "Anfangston vor dem Einzählen")}` : ""}</div>`);
  const save = () => { store.set("spuren2", V.spuren, pk); lautstaerken(V.lauf); };
  box.querySelectorAll("[data-k]").forEach((c) => {
    c.onchange = () => {
      const k = c.dataset.k;
      if (k === "metro") V.spuren.metro = c.checked;
      else if (k === "aufn") V.aufnSpur = c.checked ? 0.8 : 0;
      else { const r = box.querySelector(`[data-v=${k}]`); V.spuren[k] = c.checked ? (+r.value / 100 || 0.5) : 0; }
      save();
    };
  });
  box.querySelectorAll("[data-v]").forEach((r) => { r.oninput = () => { const k = r.dataset.v; box.querySelector(`[data-k=${k}]`).checked = +r.value > 0; V.spuren[k] = +r.value / 100; save(); }; });
  if (V.part) {
    box.querySelector("[data-a=kh]").onchange = (e) => {
      einstellungen.speichern({ headphones: e.target.checked }); lautstaerken(V.lauf);
      setTimeout(() => { p.innerHTML = ""; spurenPop(p); });   // Abschnitt „Beim Aufnehmen“ neu aufbauen (nach dem Klick)
    };
    const rm = box.querySelector("[data-a=rmetro]");
    if (rm) rm.onchange = (e) => { V.aufnMetro = e.target.checked; store.set("aufnMetro", V.aufnMetro, pk); lautstaerken(V.lauf); };
    box.querySelector("[data-a=ton]").onchange = (e) => { V.anfangston = e.target.checked; store.set("anfangston", V.anfangston, pk); };
  }
  p.appendChild(box);
}

function mehrPop(p) {
  const box = h(`<div><h3>Mehr</h3>
    ${V.lagen ? "" : `<label class="stapel">Blatt <span data-a="sel"></span></label>`}
    <div class="zeile">Größe <button class="klein" data-a="minus">−</button><b>${Math.round(V.zoom * 100)} %</b><button class="klein" data-a="plus">+</button></div>
    <div class="zeile" title="Stimmton für Klang, Stimmgerät und Tonerkennung">Kammerton a' ${KAMMERTOENE.map((k) => `<button class="klein ${k === kammerton ? "prim" : ""}" data-kt="${k}">${k} Hz</button>`).join("")}</div>
    <label class="chk"><input type="checkbox" data-a="folgen" ${V.folgen ? "checked" : ""}> beim Abspielen mitscrollen</label>
    ${V.part && V.part.kind === "voice" ? `<button class="breit" data-a="toene">🎯 Nur die Töne treffen (Gesangstrainer)</button>` : ""}
    ${V.part ? `<button class="breit" data-a="check">🎙️ Mikro-Check (Gerät, Kopfhörer, Verzögerung)</button>
    <button class="breit" data-a="protokoll">${KNOPF_TEXT}</button>
    ${V.roh ? `<button class="breit" data-a="wav">Aufnahme speichern (WAV)</button>` : ""}
    <button class="breit" data-a="loeschen">Streifen löschen</button>` : `<p class="leise">Zum Üben mit Rückmeldung auf der Startseite deine Stimme wählen.</p>`}
    <details><summary>Was die Zeichen bedeuten</summary><p class="leise"><span class="leg ok">✓</span> ganz richtig · <span class="leg near">⏱</span> knapp zu früh oder zu spät · <span class="leg bad">⏱</span> einen halben Schlag oder mehr daneben · <span class="leg near">↑ ↓</span> knapp zu hoch/zu tief · <span class="leg bad">↑ ↓</span> falscher Ton · <span class="leg bad">–</span> nicht gehört. Gestrichelte Felder sind Pausen: <span class="leg ok">✓</span> still, <span class="leg bad">✕</span> da war etwas zu hören. Einen Streifen antippen zeigt den Hinweis zu dieser Stelle. Tasten: Leertaste = Abspielen, R = Aufnehmen.</p></details>
    <a class="breit" href="../einstellungen/">Einstellungen</a>
    <a class="breit" href="../handbuch/ueben.html" target="_blank" rel="noopener">📖 Handbuch (neuer Tab)</a></div>`);
  const sel = $("sheetSelect"), platz = box.querySelector("[data-a=sel]");   // Lagenstück: das Blatt folgt dem Schritt
  if (platz) { sel.hidden = false; platz.appendChild(sel); }
  const zb = box.querySelector(".zeile b");
  box.querySelector("[data-a=minus]").onclick = () => { setZoom(V.zoom - 0.2); zb.textContent = `${Math.round(V.zoom * 100)} %`; };
  box.querySelector("[data-a=plus]").onclick = () => { setZoom(V.zoom + 0.2); zb.textContent = `${Math.round(V.zoom * 100)} %`; };
  box.querySelectorAll("[data-kt]").forEach((b) => { b.onclick = () => {
    setzeKammerton(+b.dataset.kt);
    box.querySelectorAll("[data-kt]").forEach((x) => x.classList.toggle("prim", +x.dataset.kt === kammerton));
    if (V.mik && V.mik.offen) verbinden();
  }; });
  box.querySelector("[data-a=folgen]").onchange = (e) => { V.folgen = e.target.checked; store.set("folgen", V.folgen); };
  if (V.part) {
    box.querySelector("[data-a=check]").onclick = () => { popupZu(); openCheck(); };
    knopfAnbinden(box.querySelector("[data-a=protokoll]"));
    const wb = box.querySelector("[data-a=wav]");
    if (wb) wb.onclick = () => aufnahmeSpeichern();
    const tb = box.querySelector("[data-a=toene]");
    // Töne der Stimme der Reihe nach, ohne Rhythmus – Lied und Stimme vorgewählt, Teil: ganzes Lied (dort änderbar)
    if (tb) tb.onclick = () => { location.href = `../gesang/?song=${V.song.id}&part=${V.part.id}`; };
    box.querySelector("[data-a=loeschen]").onclick = () => {
      V.aufn = leereAufnahme(); V.roh = null; V.loeschNr++;
      speichereAufnahme(); ST.blasenWeg(V.systems); zeichneAlle(); $("zusammenfassung").hidden = true; popupZu();
    };
  }
  p.appendChild(box);
}

// Die letzte Aufnahme (lückenlos aneinandergehängte Rohblöcke) als WAV-Datei, zum Nachrechnen außerhalb der Seite
function aufnahmeSpeichern() {
  if (!V.roh) return;
  const samples = V.roh.buf.getChannelData(0), name = `aufnahme-${V.song.id}-${V.roh.part}.wav`;
  const url = URL.createObjectURL(wav(samples, V.roh.buf.sampleRate));
  const link = document.createElement("a"); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  P.schreibe("aufn", `WAV gespeichert: ${name}, ${(samples.length / V.roh.buf.sampleRate).toFixed(2)} s, ${samples.length} Abtastwerte, ${V.roh.buf.sampleRate} Hz; Lücken zwischen Rohblöcken sind lückenlos aneinandergehängt (siehe Nachrechnen). ${V.roh.rechne || ""}`);
}

function hinweis(text, art = "") {
  P.schreibe("uebung", `Hinweis${art ? ` (${art})` : ""}: ${text}`);
  const z = $("zusammenfassung"); z.hidden = false; z.className = `zusammenfassung ${art}`; z.textContent = text;
  delete z.dataset.ergebnis;
  clearTimeout(hinweis.t);
  hinweis.t = setTimeout(() => { if (z.textContent === text) { z.hidden = true; z.className = "zusammenfassung"; } }, 6000);
}

init().catch((e) => {
  console.error(e);   // die Technik in die Konsole, auf der Seite steht ein Satz
  document.body.classList.add("gesperrt");   // ohne Stück sind die Werkzeugknöpfe nutzlos (viewer.css blendet sie aus)
  if (e instanceof S.Abgebrochen) {   // Passwortabfrage geschlossen: ein Hinweis (kein Fehler), ein Weg zurück und noch einmal
    document.body.insertAdjacentHTML("beforeend", `<div class="ladehinweis"><p>Dieses Stück ist nur für die Combo – ohne Passwort bleiben die Noten zu.</p>
      <p class="lh-knoepfe"><button class="lh-knopf prim" id="pwNochmal" type="button">Passwort eingeben</button> <a class="lh-knopf" href="../">Zur Startseite</a></p></div>`);
    $("pwNochmal").addEventListener("click", () => location.reload());
    return;
  }
  document.body.insertAdjacentHTML("beforeend", `<div class="ladefehler"><p>${S.verstaendlich(e)}</p>
    <p class="lh-knoepfe"><a class="lh-knopf" href="../">Zur Startseite</a></p></div>`);
});
