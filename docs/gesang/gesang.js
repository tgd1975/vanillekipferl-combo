// Gesangstrainer: Ton anhören, nachsingen, an der Kurve sehen, ob zu hoch oder zu tief – bis er sitzt.
// Übungen: Zufall (einzelne Töne), Sequenz und Lied (Tonfolgen: getroffen → gleich der nächste), Frei singen, Stimmlage
// (Umfang messen, Ablauf in js/stimmlage.js, Konzept konzept/erledigt/stimmlage-messen.md).
// Nach einer Sequenz oder einem Lied: Punkte und Manöverkritik (Berechnung in ../js/kritik.js).
// Mikrofon, Mikro-Check und Tonhöhe wie auf der Übungsseite.
/* global SY */
import { Mikro, einstellungen, fehlerText, gemerkteKennung } from "../js/mikro.js?v=ca9e9312";
import { mikroCheck } from "../js/mikrocheck.js?v=ca9e9312";
import { wachHalter } from "../js/wach.js?v=ca9e9312";
import { protokoll as P, seitenStempel, knopfAnbinden, messpunktStatistik } from "../js/protokoll.js?v=ca9e9312";
import { midiToHz, median, kammerton, setzeKammerton } from "../js/erkennung.js?v=ca9e9312";
import { Erkennerdienst } from "../js/erkenner.js?v=ca9e9312";
import { Lastwaechter, wechselText, KURVE_MS, NOETIG } from "../js/lastwaechter.js?v=ca9e9312";
import { noteName } from "../js/bewertung.js?v=ca9e9312";
import { auswerten, punkteLesen, bestwertNehmen } from "../js/kritik.js?v=ca9e9312";
import * as A from "../js/abzeichen.js?v=ca9e9312";
import { mitKopfhoerern } from "../js/kurs.js?v=ca9e9312";
import { LAGEN, meineLage, lageAus, lageSchluessel, GENAU, BEREICHE, SEQUENZEN, bereichVon, naechsterTon, gesungenerTon, sequenzToene, liedToene, intervall, falte, Halten, rat, stufe, wahlZeile } from "../js/tonziel.js?v=ca9e9312";
import { bereichAnfang, taktGrenze, taktNr, taktName } from "../js/uebung.js?v=ca9e9312";
import { pedalAnbinden } from "../js/pedalanzeige.js?v=ca9e9312";
import { ladeListe, gesangsStuecke, liedTitel, liedOptionen } from "../js/liste.js?v=ca9e9312";
import { ladeJson, songUrl, Abgebrochen, verstaendlich } from "../js/schutz.js?v=ca9e9312";
import { abfrage, meldung } from "../js/schutzabfrage.js?v=ca9e9312";
import { Messung, MESS, SPRECH_HZ, TEXTE, CHORLAGEN, timbreFuer, ergebnisAus, messungLesen, messungText, datumText, STIMMLAGE_KEY } from "../js/stimmlage.js?v=ca9e9312";

const $ = (id) => document.getElementById(id);
const KEY = "vk.gesang";
const KEY_PUNKTE = "vk.gesang.punkte";   // Bestwerte: { "<Übung>": Punkte }
const FENSTER = 7;          // Sekunden Verlauf in der Kurve
const VOR = 1.2;            // Dauer des vorgespielten Tons
const NACHHALL = 0.35;      // danach kurz nicht zuhören (ohne Kopfhörer hört das Mikrofon den Ton noch)
const ZU_LANG = 12;         // nach so vielen Sekunden ohne Treffer: Tipp zum Anhören
const REIHE_WECHSEL = 0.45; // Sequenz/Lied: so bald nach dem Treffer kommt der nächste Ton
const REIHE_HALTEN = 0.5;   // Sequenz/Lied: so lange halten (Zufall: 0,8 s)

const cfg = { lage: "alt", uebung: "treffen", bereich: "ganz", sprung: "klein", seq: "ganzton", vorspielen: "alle",
  lied: "", teil: "ganz", genau: "normal", hilfston: false };
try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* egal */ }
// Die letzte Messung (E-6: nur die letzte) aus dem Speicher; fehlt sie oder ist sie kaputt, gilt „noch nicht gemessen“
let gemerkt = null;
const gemerktLesen = () => { try { gemerkt = messungLesen(localStorage.getItem(STIMMLAGE_KEY)); } catch { gemerkt = null; } };
gemerktLesen();
const lageAkt = () => lageAus(cfg.lage, gemerkt);   // die Lage, aus der geübt wird („Meine“ aus der Messung, sonst Alt)
if (!LAGEN[cfg.lage] && !(cfg.lage === "meine" && meineLage(gemerkt))) cfg.lage = "alt";
if (!["treffen", "sequenz", "lied", "frei", "stimmlage"].includes(cfg.uebung)) cfg.uebung = "treffen";
// Aufruf von der Übungsseite: ?song=…&part=…&von=Takt&bis=Takt → Lied-Übung mit diesem Teil
const URLQ = new URLSearchParams(location.search);
if (URLQ.get("uebung") === "stimmlage") cfg.uebung = "stimmlage";   // Kachel „Welche Stimmlage habe ich?“ auf der Startseite
if (URLQ.get("uebung") === "sequenz") cfg.uebung = "sequenz";       // Link „Zu den Sequenzen“ auf der Seite „Abzeichen“
// Abzeichen: was der vorhandene Stand schon hergibt, bekommt beim Öffnen sein Datum (Konzept Abzeichen 7.3)
try { A.abgleichen(localStorage); } catch { /* ohne Speicher keine Abzeichen */ }
const abzeichenText = (neu) => A.meldungen(neu, A.stueckeVon(G.liste));   // je Medaille nur der höchste neue Rang (Silber bringt Bronze mit, E-3)
if (URLQ.get("part")) {
  cfg.uebung = "lied"; cfg.lied = `${URLQ.get("song") || ""}:${URLQ.get("part")}`;   // ohne Stück: das erste der Liste (nach dem Laden)
  cfg.teil = URLQ.get("von") && URLQ.get("bis") ? `takt:${+URLQ.get("von")}-${+URLQ.get("bis")}` : "ganz";
}
const speichern = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* egal */ } };

// Die Tonerkennung rechnet im Worker (js/erkenner.js): die Messpunkte kommen etwas später, darum trägt jeder Block mit, wozu
// er gehört (blockLage), und was am Ende einer Übung zählt, wartet den Rückstand ab (erkennung.danach)
const erkennung = new Erkennerdienst({ log: (t) => P.schreibe("erkennung", t) });
// Am ausgelasteten Rechner spart die Seite bei der Kurve, nie an der Tonanzeige und nie an der Wertung (js/lastwaechter.js);
// ?laststufe=1|2 hält eine Stufe fest (zum Ausprobieren und Messen)
const lastFest = new URLSearchParams(location.search).get("laststufe");
const waechter = new Lastwaechter({ fest: ["0", "1", "2"].includes(lastFest) ? +lastFest : null });
document.addEventListener("visibilitychange", () => waechter.pause());
// Wer die Seite verlässt, während die Kritik noch auf die Erkennung wartet, soll Bestwert und Abzeichen nicht verlieren
addEventListener("pagehide", () => erkennung.sofort());
addEventListener("pageshow", (e) => { if (e.persisted && G.mik && G.mik.offen && !G.laeuft) verbinden(); });

const G = {
  mik: null, ana: null, off: null,
  bereichNr: 0,         // zählt jeden Wechsel des Erkennungsbereichs: Messpunkte von davor gelten nicht mehr
  laeuft: false, phase: "aus",          // aus | hoeren | singen | getroffen | frei
  ziel: null, halten: null, reihe: null, songs: {}, liste: null, lieder: [], singenAb: 0, weiterAb: 0, tStart: 0, anteil: 0, dauer: 0,
  letzte: [], ist: null, verlauf: [],
  messung: null, lagen: null,           // Stimmlage: laufende Messung (js/stimmlage.js) und das Ergebnis darunter
  hilf: null, kritik: null, marke: [], meldung: { text: "Auf „Start“ tippen: du hörst einen Ton, dann singst du ihn nach.", art: "" },
  stat: { treffer: 0, ausgelassen: 0, zeiten: [] },
  protFrames: [],        // nur fürs Protokoll: Pegel und Tonhöhe der Messpunkte einer Übung
};
globalThis.VKG = G;        // zum Nachsehen in der Browser-Konsole (und für die Bildschirmfotos: VKG.lagenZeigen)
Object.assign(G, { erkennung, waechter });
const stimm = () => cfg.uebung === "stimmlage";
const tol = () => (stimm() ? MESS.tol : GENAU[cfg.genau] || GENAU.normal);
const zahl = (x) => x.toLocaleString("de-AT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// ------------------------------------------------------------------ Einstellungen
function knoepfeSetzen() {
  lageKnoepfe();
  $("bereich").innerHTML = Object.entries(BEREICHE).map(([k, n]) => `<button data-v="${k}">${n}</button>`).join("");
  for (const id of ["lage", "uebung", "bereich", "sprung", "vorspielen", "genau"]) {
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
  // Sequenzen nach Niveau gruppiert, durchnummeriert = Schwierigkeit
  let html = "", gr = null;
  SEQUENZEN.forEach((q, i) => {
    if (q.niveau !== gr) { html += `${gr ? "</optgroup>" : ""}<optgroup label="${q.niveau}">`; gr = q.niveau; }
    html += `<option value="${q.id}">Stufe ${i + 1} · ${q.name}</option>`;
  });
  $("seq").innerHTML = html + "</optgroup>";
  if (!SEQUENZEN.some((q) => q.id === cfg.seq)) cfg.seq = SEQUENZEN[0].id;
  $("seq").value = cfg.seq;
  $("seq").onchange = (e) => {
    cfg.seq = e.target.value;
    cfg.vorspielen = seqAkt().alle ? "alle" : "erster";   // Voreinstellung der Stufe, danach frei änderbar
    $("vorspielen").querySelectorAll("button").forEach((b) => b.classList.toggle("an", b.dataset.v === cfg.vorspielen));
    speichern(); geaendert("seq"); e.target.blur();
  };
  $("lied").onchange = async (e) => {
    const wert = e.target.value;
    if (!(await liedBereit(wert.split(":")[0]))) { e.target.value = cfg.lied; return; }   // Passwort abgebrochen: beim bisherigen Lied bleiben
    cfg.lied = wert; cfg.teil = "ganz"; speichern(); liedListen(); geaendert("lied");
  };
  $("teil").onchange = (e) => { cfg.teil = e.target.value; speichern(); geaendert("teil"); };
  uebungKlasse(); wahlZeigen();
}

// Die Wahl der Stimmlage: die Übungslagen, dazu „Meine“, wenn eine Messung gemerkt ist und ihr bequemer Bereich breit genug ist (E-10)
function lageKnoepfe() {
  const m = meineLage(gemerkt);
  $("lage").innerHTML = Object.entries(LAGEN).map(([k, l]) => `<button data-v="${k}" title="${noteName(l.lo)} – ${noteName(l.hi)}">${l.name}</button>`).join("")
    + (m ? `<button data-v="meine" title="dein bequemer Bereich aus der letzten Messung: ${noteName(m.lo)} – ${noteName(m.hi)}">Meine</button>` : "");
  if (cfg.lage === "meine" && !m) { cfg.lage = "alt"; speichern(); }
  $("lage").querySelectorAll("button").forEach((b) => b.classList.toggle("an", b.dataset.v === cfg.lage));
}

// Zusammenfassung der Wahl über den eingeklappten Einstellungen (Konzept Layout 4.4, E-1; Text in tonziel.js)
function wahlText() {
  const w = cfg.uebung === "lied" && liedWahl(), o = $("teil").selectedOptions[0];
  return wahlZeile(cfg, { sequenz: seqAkt().name, lied: w ? { titel: liedTitel(G.lieder.find((s) => s.id === w.song.id) || w.song, G.liste), stimme: w.part.name } : null, teil: o ? o.textContent : "" });
}
function wahlZeigen() {
  const t = wahlText();
  if ($("wahlZeile").textContent !== t) { $("wahlZeile").textContent = t; $("wahlKopf").title = t; }
}

function uebungKlasse() {
  for (const u of ["treffen", "sequenz", "lied", "frei", "stimmlage"]) document.body.classList.toggle(`u-${u}`, cfg.uebung === u);
}

const seqAkt = () => SEQUENZEN.find((q) => q.id === cfg.seq) || SEQUENZEN[0];
const reiheArt = () => cfg.uebung === "sequenz" || cfg.uebung === "lied";

// ------------------------------------------------------------------ Lieder
// Welche Lieder es gibt, steht in der Liederliste (docs/songs/index.json): alle Stücke mit Gesangsstimmen, neuestes Jahr zuerst.
// Ein geschütztes Stück (🔒, verschlüsselt) steht mit in der Auswahl; seine Daten lädt die Seite still, wenn das Passwort schon
// gemerkt ist, sonst beim Auswählen mit der Passwortabfrage (liedBereit).
const VER_Q = new URL(import.meta.url).search.replace("?", "&");
const songLaden = (s, optionen) => ladeJson(songUrl("../", s, s.id, `?x=1${VER_Q}`), optionen);

/** Sind die Daten des Stücks da? Ein geschütztes holt sie mit Passwortabfrage; false, wenn die Person abbricht oder es nicht geht. */
async function liedBereit(kennung) {
  if (G.songs[kennung]) return true;
  const s = G.lieder.find((x) => x.id === kennung);
  if (!s || !s.protected) return false;
  try {
    G.songs[kennung] = await songLaden(s, { abfrage });
    return true;
  } catch (e) {
    if (!(e instanceof Abgebrochen)) { console.error(e); await meldung(verstaendlich(e)); }
    return false;
  }
}

async function liederLaden() {
  try { G.liste = await ladeListe("../", VER_Q ? `?x=1${VER_Q}` : ""); } catch { G.liste = { stuecke: [] }; }
  G.lieder = gesangsStuecke(G.liste);
  try { A.abgleichen(localStorage, new Date(), G.liste); } catch { /* ohne Speicher keine Abzeichen */ }   // jetzt mit den Stücken: „Lied gesungen“ aus dem vorhandenen Stand (7.3)
  await Promise.all(G.lieder.map(async (s) => {
    // ein geschütztes Stück nur still mit dem schon gemerkten Passwort; ohne es kommt die Abfrage erst beim Auswählen
    try { G.songs[s.id] = await songLaden(s, {}); } catch { /* offen: dann ohne dieses Lied; geschützt: beim Auswählen */ }
  }));
  if (cfg.lied.startsWith(":") && G.lieder[0]) cfg.lied = G.lieder[0].id + cfg.lied;   // Aufruf mit Stimme, aber ohne Stück
  const [sid] = cfg.lied.split(":");
  if (URLQ.get("part") && !(await liedBereit(sid))) cfg.lied = "";   // Aufruf von der Übungsseite: dort ist das Passwort meist gemerkt, sonst fragen
  liedListen();
}

function liedListen() {
  const opts = liedOptionen(G.liste, (k) => !!G.songs[k]);
  $("lied").innerHTML = opts.map((o) => `<option value="${o.wert}">${o.text}</option>`).join("") || `<option value="">(Lied nicht geladen)</option>`;
  // Gemerktes Lied, dessen Daten (geschützt, ohne Passwort) nicht da sind: das erste Lied, das da ist
  if (![...$("lied").options].some((o) => o.value === cfg.lied) || !G.songs[cfg.lied.split(":")[0]]) {
    const da = opts.find((o) => G.songs[o.stueck]);
    cfg.lied = da ? da.wert : $("lied").options[0].value;
  }
  $("lied").value = cfg.lied;
  const w = liedWahl(), teile = [`<option value="ganz">ganzes Lied</option>`];
  if (w) {
    (w.song.phrases || []).forEach((ph, i) => teile.push(`<option value="${i}">T${ph.from}–${ph.to} · ${ph.name}</option>`));
    const m = /^takt:(\d+)-(\d+)$/.exec(cfg.teil);
    if (m) {
      const i = (w.song.phrases || []).findIndex((ph) => ph.from === +m[1] && ph.to === +m[2]);
      if (i >= 0) cfg.teil = String(i); else teile.push(`<option value="${cfg.teil}">Takt ${m[1]}–${m[2]}</option>`);
    }
  }
  $("teil").innerHTML = teile.join("");
  if (![...$("teil").options].some((o) => o.value === cfg.teil)) cfg.teil = "ganz";
  $("teil").value = cfg.teil;
  wahlZeigen();
}

// gewähltes Lied, Stimme und Bereich (Song-Zeit in ganzen Noten)
function liedWahl() {
  const [sid, pid] = (cfg.lied || "").split(":"), song = G.songs[sid];
  const part = song && song.parts.find((p) => p.id === pid);
  if (!part) return null;
  let from = 0, to = Infinity;
  const ph = /^\d+$/.test(cfg.teil) && (song.phrases || [])[+cfg.teil], m = /^takt:(\d+)-(\d+)$/.exec(cfg.teil);
  // Takt 1 beginnt mit dem Auftakt davor (er gehört zu Teil 1)
  if (ph) { from = bereichAnfang(song, ph.from); to = taktGrenze(song, ph.to + 1); } else if (m) { from = bereichAnfang(song, +m[1]); to = taktGrenze(song, +m[2] + 1); }
  return { song, part, from, to };
}

// Tonumfang für Kurve und Erkennung: im Lied der Umfang der Stimme, sonst die Stimmlage
function umfang() {
  if (cfg.uebung === "lied") {
    const w = liedWahl();
    if (w) { const ms = w.part.notes.map((n) => n.m); return { lo: Math.min(...ms), hi: Math.max(...ms) }; }
  }
  return lageAkt();
}
// woraus die Zielton-Zeilen kommen (für die Beschriftung der Kurve)
const zielUmfang = () => (stimm() ? { lo: -Infinity, hi: Infinity } : cfg.uebung === "treffen" ? bereichVon(lageAkt(), cfg.bereich) : umfang());

function hilfWarn() {
  const w = $("hilfWarn"), e = einstellungen.laden(), ohne = !mitKopfhoerern(e);
  w.className = cfg.hilfston && ohne ? "warn" : "";
  w.textContent = cfg.hilfston && ohne
    ? (e.headphones === false ? "(laut Mikro-Check ohne Kopfhörer – der Hilfston bleibt aus, sonst zählt er selbst als Treffer)"
      : "(der Hilfston bleibt aus, bis du im Mikro-Check Kopfhörer angibst – sonst zählt er selbst als Treffer)")
    : "(nur mit Kopfhörern – sonst hört das Mikrofon ihn mit)";
}

function geaendert(was) {
  wahlZeigen();
  const neuAufbau = ["lage", "uebung", "bereich", "seq", "lied", "teil"].includes(was);
  if (was === "uebung") uebungKlasse();
  if (["lage", "uebung", "lied"].includes(was)) { if (G.mik && G.mik.offen) verbinden(); G.verlauf = []; }
  if (neuAufbau) { G.ziel = null; G.reihe = null; kritikWeg(); reiheZeichnen(); }
  if (neuAufbau && G.laeuft) { stoppen(); starten(); return; }
  if (neuAufbau) stoppen();   // passenden Starttext zeigen
  if (was === "genau" && G.halten) G.halten.tol = tol();
}

// ------------------------------------------------------------------ Mikrofon
function stimme() {   // für den Mikro-Check: eine „Stimme“ im aktuellen Umfang
  const l = umfang(), mitte = Math.round((l.lo + l.hi) / 2), w = cfg.uebung === "lied" && liedWahl();
  return { id: w ? `gesang-${w.part.id}` : `gesang-${cfg.lage}`, name: `Gesangstrainer (${w ? w.part.name : lageAkt().name})`,
    kind: "voice", notes: [{ m: mitte }, { m: l.lo }, { m: l.hi }] };
}

// Das Mikrofon der Seite: Dauerbetrieb (verbindet sich nach Sperre und App-Wechsel selbst neu, js/mikro.js) und
// Bildschirm wach, solange es offen ist (js/wach.js).
const wach = wachHalter();
function mikroAnlegen() {
  if (G.mik) return;
  G.mik = new Mikro(SY.ctx);
  G.mik.onEreignis(({ art }) => {
    wach.setze("mikro", G.mik.offen);
    if (art === "wieder") verbinden();   // neuer Strom, neue Abtastrate möglich: Erkennung neu verdrahten
  });
}

async function mikEin() {
  SY.ensure();
  if (SY.ctx.state === "suspended") await SY.ctx.resume();
  mikroAnlegen();
  // offen, aber gerade ohne Signal (Wiederverbinden nach Sperre oder Ausfall): nichts starten, das ins Leere hört
  // – erst kurz warten statt ablehnen, sonst braucht der Start mehrere Tritte oder Klicks
  const bis = performance.now() + 4000;
  while (G.mik.verbindet && performance.now() < bis) await new Promise((r) => setTimeout(r, 100));
  if (G.mik.verbindet) { melden("Mikrofon verbindet sich gerade neu – gleich nochmal.", "bad"); return false; }
  if (!G.mik.offen) {
    const e = einstellungen.laden();
    if (!e.geprueft) { await pruefen(); return G.mik.offen; }
    try { await G.mik.open(await gemerkteKennung()); } catch (err) {
      const f = fehlerText(err); melden(`${f.titel} ${f.text}`, "bad"); return false;
    }
  }
  verbinden();
  return true;
}

async function pruefen() {
  SY.ensure();
  mikroAnlegen();
  const lief = G.laeuft; stoppen();
  await mikroCheck({ mikro: G.mik, part: stimme(), synth: SY, start: G.mik.offen ? 2 : 1 });
  hilfWarn();
  if (G.mik.offen) { verbinden(); if (lief) starten(); }
}

function verbinden() {
  const l = umfang();
  // Stimmlage ±1 Oktave (Oktave tiefer/höher gesungen bleibt erkennbar); beim Messen der Bereich des Schritts (js/stimmlage.js)
  const range = stimm() ? (G.messung ? G.messung.bereichAkt() : SPRECH_HZ)
    : { fmin: Math.max(30, midiToHz(l.lo - 14) * 0.95), fmax: midiToHz(l.hi + 14) * 1.05 };
  const rauschen = einstellungen.laden().noise || 0.002;
  if (G.ana) G.ana.schliessen();
  // deckel: ein lange gehaltener Ton ohne Pause soll nicht als „Grundrauschen“ gelten und verschwinden
  G.ana = erkennung.neu({ sr: G.mik.sr, range, noise: rauschen, deckel: Math.max(0.004, rauschen * 4) }, messpunkt);
  G.letzte = []; G.bereichNr++;
  if (G.off) G.off();
  G.off = G.mik.onBlock((d, t) => G.ana.feed(d, t, blockLage()));
}

// Wozu ein Block gehört, wenn er ankommt: danach richtet sich, wofür seine Messpunkte zählen
function blockLage() {
  const singt = G.phase === "singen", rec = singt ? aufnahme() : null, M = G.laeuft ? G.messung : null;
  return { nr: G.bereichNr, halten: singt ? G.halten : null, ziel: G.ziel, tStart: G.tStart, basis: rec ? rec.basis : 0, rec: rec && !rec.fertig ? rec : null,
    prot: G.laeuft ? G.protFrames : null, messung: M, mphase: M && M.phase };
}

// ------------------------------------------------------------------ Ablauf
async function starten() {
  if (cfg.uebung === "lied" && !liedWahl()) {   // nur geschützte Lieder, noch ohne Passwort: erst fragen
    const w = $("lied").value;
    if (!w || !(await liedBereit(w.split(":")[0]))) return;
    cfg.lied = w; speichern(); liedListen(); geaendert("lied");
  }
  if (!(await mikEin())) return;
  kritikWeg();
  G.laeuft = true;
  G.protFrames = [];
  erkennung.spitze(true);
  P.schreibe("gesang", `Start: Übung ${cfg.uebung}, ${wahlText()}, Genauigkeit ${cfg.genau}, Hilfston ${cfg.hilfston ? "ja" : "nein"}, Mikrofon ${G.mik.label}, ` +
    `Rauschen ${(G.ana.noise).toPrecision(3)}, Schwelle ${(G.ana.tonGate).toPrecision(3)}`);
  if (stimm()) messungStarten();
  else if (cfg.uebung === "frei") { G.phase = "frei"; G.ziel = null; }
  else if (reiheArt()) neueReihe();
  else neuerTon(G.ziel);
  knoepfe();
}

const STARTTEXT = {
  treffen: "Auf „Start“ tippen: du hörst einen Ton, dann singst du ihn nach.",
  sequenz: "Auf „Start“ tippen: eine Tonfolge, Ton für Ton – getroffen, dann gleich der nächste.",
  lied: "Auf „Start“ tippen: die Töne deiner Stimme der Reihe nach, jeder einmal.",
  frei: "Auf „Start“ tippen und einfach singen.",
  stimmlage: "Auf „Start“ tippen: in drei Schritten messe ich, welche Töne du schaffst – etwa drei Minuten.",
};

function stoppen(text) {
  if (G.laeuft) {
    P.schreibe("gesang", `Ende: ${text ? `„${text}“` : "Stopp"}, Treffer ${G.stat.treffer}, ausgelassen ${G.stat.ausgelassen}, ` +
      `Erkennung ${erkennung.weg}, größter Rückstand ${Math.round(erkennung.spitze() * 1000)} ms`);
    const punkte = G.protFrames, ana = G.ana;
    erkennung.danach(() => { if (punkte.length) P.schreibe("gesang", messpunktStatistik(punkte, ana ? ana.tonGate : 0.002).text); });
    P.schreibe("gesang", waechter.bericht());
  }
  G.laeuft = false; G.phase = "aus"; G.anteil = 0; G.gemessen = false;
  if (G.messung) { G.messung = null; G.ziel = null; }   // eine abgebrochene Messung ist verworfen, nichts wird gemerkt
  hilfAus();
  melden(text || STARTTEXT[cfg.uebung], text ? "ok" : "");
  knoepfe();
  if (stimm() && !G.lagen && gemerkt) { G.lagen = ergebnisAus(gemerkt); lagenZeigen(); }   // die letzte Messung steht gleich unter der Kurve
}

function neuerTon(m) {
  G.ziel = m != null ? m : naechsterTon(bereichVon(lageAkt(), cfg.bereich), G.ziel, cfg.sprung);
  anspielen();
}

// ------------------------------------------------------------------ Tonfolgen (Sequenz, Lied)
function neueReihe() {
  let toene;
  if (cfg.uebung === "sequenz") toene = sequenzToene(seqAkt(), lageAkt()).map((m) => ({ m }));
  else { const w = liedWahl(); toene = w ? liedToene(w.part, w.from, w.to) : []; }
  if (!toene.length) { stoppen(); melden("Kein Lied geladen – Seite neu laden?", "bad"); return; }
  G.reihe = { toene, i: 0, ok: new Set(), aus: new Set(), aufn: [], rec: null, fertig: false, nr: (G.reihe ? G.reihe.nr : 0) + 1 };
  zielSetzen(0);
}

function zielSetzen(i) {
  const R = G.reihe; R.i = i; G.ziel = R.toene[i].m; R.fertig = false;
  // Aufzeichnung für die Kritik: Messpunkte von „jetzt du“ bis Treffer oder „auslassen“ (ein neuer Anlauf ersetzt die alte)
  R.rec = R.aufn[i] = { punkte: [], zeit: null, nochmal: 0, gesamt: 0, basis: 0, fertig: false, ausgelassen: false, vorgespielt: cfg.vorspielen === "alle" || i === 0 };
  reiheZeichnen();
  if (cfg.vorspielen === "alle" || i === 0) anspielen();
  else { G.phase = "hoeren"; G.singenAb = SY.ctx.currentTime; G.anteil = 0; hilfAus(); }   // gleich singen, ohne Vorspielen
}

function weiter() {
  if (!reiheArt()) { neuerTon(); return; }
  const R = G.reihe;
  if (R.i + 1 < R.toene.length) { zielSetzen(R.i + 1); return; }
  // Ende des Durchgangs: Sequenz und Lied bleiben stehen und zeigen die Kritik; „Start“ beginnt den nächsten
  const text = `✓ ${cfg.uebung === "lied" ? "Bis zum Ende" : "Sequenz"} – ${R.ok.size} von ${R.toene.length} Tönen getroffen${R.aus.size ? `, ${R.aus.size} ausgelassen` : ""}`;
  R.fertig = true;
  stoppen(`${text}. „Start“ für ${cfg.uebung === "lied" ? "noch einmal" : "die nächste Sequenz"}.`);
  // die Wahl von jetzt: bis der Rückstand da ist, kann schon neu gestartet oder umgestellt sein
  const lied = cfg.uebung === "lied";
  const wahl = { lied, w: lied ? liedWahl() : null, seq: cfg.seq, stueckStimme: cfg.lied, teil: cfg.teil, genau: cfg.genau, tol: tol(), schluessel: bestwertSchluessel() };
  let fertig = false;
  erkennung.danach(() => { fertig = true; wartetWeg(); kritikBerechnen(R, wahl); });
  // am ausgelasteten Rechner kann das dauern: nach einer halben Sekunde steht das dort, wo die Manöverkritik erscheint
  if (!fertig) setTimeout(() => {
    if (fertig || G.reihe !== R || G.laeuft) return;
    const p = document.createElement("p"); p.className = "k-wartet"; p.textContent = "wird ausgewertet …";
    $("kritik").textContent = ""; $("kritik").append(p); $("kritik").hidden = false;
  }, 500);
}

// den Hinweis wegnehmen, wenn er steht: die Kritik (oder nichts) kommt an seine Stelle
function wartetWeg() {
  if ($("kritik").querySelector(".k-wartet")) kritikZeigen();
}

function reiheZeichnen() {
  const el = $("reihe"), R = G.reihe, K = G.kritik;
  if (!R) { el.innerHTML = ""; return; }
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const lied = cfg.uebung === "lied", liedSong = lied && liedWahl() ? liedWahl().song : null;
  el.innerHTML = R.toene.map((x, j) => {
    const z = j === R.i && !R.fertig ? "akt" : R.ok.has(j) ? "ok" : R.aus.has(j) ? "aus" : "";
    const m = K && K.nr.get(j), pk = m ? ` · ${m.status === "ausgelassen" ? "ausgelassen, " : ""}${m.punkte} Punkte` : "";
    return `<button data-i="${j}" class="${z}${G.marke.includes(j) ? " marke" : ""}" title="${lied ? (liedSong ? taktName(taktNr(liedSong, x.t)) : "") : `Ton ${j + 1}`}${pk}"><b>${noteName(x.m)}</b>${lied ? `<small>${esc(x.syl) || "&nbsp;"}</small>` : ""}</button>`;
  }).join("");
  // aktuellen Ton in die Mitte rollen (nur waagrecht, die Seite bleibt stehen)
  const akt = el.children[G.marke.length ? G.marke[0] : R.i];
  if (akt) el.scrollTo({ left: akt.offsetLeft - el.offsetLeft - (el.clientWidth - akt.offsetWidth) / 2, behavior: "smooth" });
}

// ------------------------------------------------------------------ Punkte und Manöverkritik
// Die Aufzeichnung des aktuellen Tons (nur in Sequenz und Lied, nur solange gesungen wird)
const aufnahme = () => (G.laeuft && reiheArt() && G.reihe ? G.reihe.rec : null);

// „Ton nochmal“: zählt für die Punkte, die Zeit bis zum Treffer läuft weiter
function nochmal() {
  if (stimm()) { if (G.laeuft && G.messung) G.messung.nochmal(SY.ctx.currentTime); return; }
  const rec = aufnahme();
  if (rec && !rec.fertig && (G.phase === "hoeren" || G.phase === "singen")) {
    rec.nochmal++;
    if (G.phase === "singen") rec.gesamt += Math.max(0, SY.ctx.currentTime - G.tStart);
  }
  anspielen();
}

const bestwertSchluessel = () => (cfg.uebung === "sequenz" ? `sequenz:${cfg.seq}:${lageSchluessel(cfg.lage, lageAkt())}` : `lied:${cfg.lied}:${cfg.teil}`);

function kritikBerechnen(R, wahl) {
  const { lied, w } = wahl;
  const toene = [];
  R.toene.forEach((x, i) => {
    const r = R.aufn[i]; if (!r || !r.fertig) return;      // übersprungene Töne zählen nicht
    toene.push({ nr: i, ziel: x.m, vorher: i > 0 ? R.toene[i - 1].m : null, vorherGetroffen: i > 0 && R.ok.has(i - 1), vorgespielt: r.vorgespielt,
      // nach „Ton nochmal“ kann ein Punkt von davor spät kommen: nach der Zeit geordnet
      punkte: [...r.punkte].sort((a, b) => a.t - b.t), zeit: r.zeit, ausgelassen: r.ausgelassen, nochmal: r.nochmal, silbe: x.syl || "", takt: lied && w ? taktNr(w.song, x.t) : null });
  });
  const erg = auswerten(toene, { tol: wahl.tol, halt: REIHE_HALTEN, lied });
  if (!erg) return;
  // Abzeichen prüfen – vor dem Bestwert (der enthält auch „locker“), mit der Genauigkeit von jetzt (E-10)
  let abz = [];
  try {
    const [stueck, stimme] = wahl.stueckStimme.split(":");
    abz = abzeichenText(lied ? A.liedGesungen(localStorage, { stueck, stimme, punkte: erg.punkte, genau: wahl.genau, teil: wahl.teil }, G.liste)
      : A.sequenzGesungen(localStorage, { seq: wahl.seq, punkte: erg.punkte, genau: wahl.genau }, new Date(), G.liste));
  } catch { /* ohne Speicher keine Abzeichen */ }
  // Bestwert je Übung (Sequenz: Stufe und Stimmlage; Lied: Stimme und Teil)
  let best = { bisher: null, neu: false, bestwert: erg.punkte };
  try {
    best = bestwertNehmen(punkteLesen(localStorage.getItem(KEY_PUNKTE)), wahl.schluessel, erg.punkte);
    localStorage.setItem(KEY_PUNKTE, JSON.stringify(best.stand));
  } catch { /* ohne Speicher: kein Bestwert, die Kritik gibt es trotzdem */ }
  if (G.reihe !== R || G.laeuft) return;   // inzwischen läuft Neues: gemerkt ist sie, gezeigt wird sie nicht
  G.kritik = { erg, abz, bestwert: best.bestwert, neu: best.neu, nr: new Map(erg.toene.map((m) => [m.nr, m])) };
  G.marke = [];
  kritikZeigen(); reiheZeichnen();
}

function kritikWeg() {
  wartetWeg();
  if (G.lagen) { G.lagen = null; lagenZeigen(); }
  if (!G.kritik && !G.marke.length) return;
  G.kritik = null; G.marke = [];
  kritikZeigen(); reiheZeichnen();
}

function kritikZeigen() {
  const el = $("kritik"), K = G.kritik;
  el.textContent = "";
  el.hidden = !K;
  if (!K) return;
  const neu = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
  const E = K.erg, kopf = neu("div", "k-kopf");
  kopf.append(neu("b", "k-punkte", String(E.punkte)), neu("span", "k-einheit", "Punkte"), neu("span", "k-titel", E.ueberschrift),
    neu("span", `k-best${K.neu ? " neu" : ""}`, K.neu ? "Neuer Bestwert!" : `Bestwert: ${K.bestwert}`));
  el.append(neu("h2", "k-ueber", "Manöverkritik"), kopf);
  for (const t of K.abz || []) el.append(neu("p", "k-abz", t));
  const block = (titel, liste, zeichen, klasse) => {
    if (!liste.length) return;
    el.append(neu("h3", klasse, titel));
    const ul = neu("ul", klasse);
    for (const x of liste) {
      const li = neu("li"), tipp = x.toene.length > 0;
      li.append(neu("span", "k-zeichen", zeichen));
      if (tipp) {   // nennt einen Ton: antippen markiert ihn in der Tonfolge
        const b = neu("button", "k-zeile", x.text); b.type = "button"; b.dataset.toene = x.toene.join(",");
        b.title = "Zeigt die Töne in der Tonfolge";
        li.append(b);
      } else li.append(neu("span", null, x.text));
      ul.append(li);
    }
    el.append(ul);
  };
  block("Das war gut", E.gut, "✓", "gut");
  block("Daran arbeiten", E.arbeiten, "→", "arbeiten");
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
  if (stimm()) {   // „Weiter“ bzw. „Schaff ich nicht“
    const M = G.laeuft ? G.messung : null; if (!M) return;
    // nach dem Zählen zählt auch, was noch unterwegs ist
    if (M.phase === "sprech") erkennung.danach(() => { if (G.messung === M && M.phase === "sprech") M.knopf(SY.ctx.currentTime); });
    else M.knopf(SY.ctx.currentTime);
    return;
  }
  if (!G.laeuft || cfg.uebung === "frei") return;
  if (G.phase === "singen" || G.phase === "hoeren") {
    G.stat.ausgelassen++;
    if (G.reihe && reiheArt()) {
      G.reihe.aus.add(G.reihe.i);
      const rec = G.reihe.rec; if (rec && !rec.fertig) { rec.ausgelassen = true; rec.fertig = true; }
    }
  }
  weiter();
}

function getroffen(t, basis) {
  G.phase = "getroffen"; hilfAus();
  G.dauer = Math.max(0, t - G.tStart);
  G.stat.treffer++; G.stat.zeiten.push(G.dauer);
  if (G.reihe && reiheArt()) {
    G.reihe.ok.add(G.reihe.i); reiheZeichnen();
    const rec = G.reihe.rec; if (rec && !rec.fertig) { rec.zeit = basis + Math.max(0, t - G.tStart); rec.fertig = true; }
  }
  G.weiterAb = SY.ctx.currentTime + (reiheArt() ? REIHE_WECHSEL : 1.4);
}

// Zustandswechsel nach Uhrzeit (im Bild-Takt geprüft)
function takt(now) {
  if (stimm()) { stimmlageTakt(now); return; }
  if (G.phase === "hoeren" && now >= G.singenAb) {
    G.phase = "singen"; G.tStart = now; G.halten = new Halten({ tol: tol(), dauer: reiheArt() ? REIHE_HALTEN : 0.8 });
    const rec = aufnahme();
    if (rec && !rec.fertig) { rec.basis = rec.gesamt; if (rec.punkte.length) rec.punkte.push({ t: rec.basis, c: null }); }   // nach „Ton nochmal“: neue Strecke, Zeit läuft weiter
    if (cfg.hilfston && mitKopfhoerern(einstellungen.laden())) hilfAn();
  } else if (G.phase === "getroffen" && now >= G.weiterAb && G.laeuft) weiter();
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

// ------------------------------------------------------------------ Stimmlage messen
// Der Ablauf selbst (Zustandsmaschine, Ergebnis, Vorschlag) steht in js/stimmlage.js; hier hängt er an Ton, Erkennung und Anzeige.
function messungStarten() {
  G.phase = "sprech"; G.ziel = null; G.anteil = 0;
  G.messung = new Messung({
    spiele: (m) => { SY.ensure(); SY.tone(SY.master, SY.ctx.currentTime + MESS.vorlauf, m, MESS.vor, timbreFuer(m), 0.9); },
    bereich: (b) => { if (G.ana) { G.ana.setRange(b); G.letzte.length = 0; G.bereichNr++; } },
  });
  G.messung.starten();
}

function stimmlageTakt(now) {
  const M = G.messung; if (!M || !G.laeuft) return;
  M.tick(now, erkennung.rueckstand);
  G.phase = M.phase; G.ziel = M.ziel;
  G.anteil = M.phase === "sprech" ? Math.min(1, M.stimmhaft / MESS.sprechMin) : M.anteil;   // beim Zählen füllt sich der Balken mit den 2 s Stimme
  if (M.phase === "fertig") {
    G.lagen = M.ergebnis;
    // nur die letzte Messung bleibt: sie ersetzt die alte (E-6); „Meine“ erscheint in der Wahl, wenn der bequeme Bereich breit genug ist
    const text = messungText(M.ergebnis);
    try { localStorage.setItem(STIMMLAGE_KEY, text); } catch { /* ohne Speicher: das Ergebnis gibt es trotzdem, gemerkt wird nichts */ }
    gemerktLesen(); G.lagen.datum = JSON.parse(text).datum;
    try { G.lagen.abz = abzeichenText(A.stimmlageGemessen(localStorage)); } catch { /* ohne Speicher keine Abzeichen */ }   // Gold „Stimmlage“ beim ersten vollständigen Durchlauf
    lageKnoepfe(); wahlZeigen();
    stoppen("✓ Messung fertig – das Ergebnis steht unter der Kurve. „Start“ misst noch einmal.");
    lagenZeigen();
  }
}

// kleine Zeile unter „Zielton“: wo in der Messung wir sind
function stimmInfo() {
  const M = G.messung; if (!M) return "";
  const rt = M.richtung === "unten" ? "hinunter" : "hinauf";
  if (M.phase === "sprech") return "Schritt 1/3 · zählen";
  if (M.phase === "intro") return `Schritt ${M.schritt}/3 · ${rt}`;
  return `${M.versuch ? "2. Versuch" : `Schritt ${M.schritt}/3`} · ${rt}`;
}

// Text unter der Anzeige (der „Rat“) je Phase der Messung
function stimmText(ist) {
  const M = G.messung;
  if (!M) return { text: "", art: "" };
  if (M.phase === "sprech") return M.hinweis ? { text: M.hinweis, art: "bad" } : { text: TEXTE.sprech, art: "" };
  if (M.phase === "intro") return { text: M.schritt === 2 ? TEXTE.singen : TEXTE.hinauf, art: "" };
  if (M.phase === "hoeren") return { text: "Hör zu …", art: "" };
  if (M.phase === "getroffen") return { text: `✓ ${noteName(M.gehalten[M.richtung].at(-1))} gehalten`, art: "ok" };
  return ist ? { text: rat(ist.cents, MESS.tol), art: ist.z === "ok" ? "ok" : "" } : { text: "Jetzt du – sing den Ton nach.", art: "" };
}

// Ergebnis unter der Kurve: Zeile mit Umfang, bequem und Sprechlage, Vorschlag, die sechs Lagen als Balken neben dem eigenen
// Umfang, die Hinweise zu fehlenden Richtungen und immer der Hinweis (Wortlaut: Konzept Abschnitt 4)
function lagenZeigen() {
  const el = $("lagen"), E = G.lagen;
  el.textContent = ""; el.hidden = !E;
  if (!E) return;
  const neu = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
  el.append(neu("h2", "k-ueber", "Stimmlage"));
  for (const t of E.abz || []) el.append(neu("p", "k-abz", t));
  if (E.datum) el.append(neu("p", "sl-datum", `Letzte Messung: ${datumText(E.datum)}`));
  const zeile = neu("p", "sl-umfang"); zeile.append(neu("b", null, E.umfangText), E.restText);
  el.append(zeile);
  const V = E.vorschlag, p = neu("p", "sl-vorschlag");
  if (!V || V.art === "keine") p.textContent = TEXTE.zuWenig;
  else if (V.art === "zwischen") p.append("Am ehesten zwischen ", neu("b", null, V.erste.name), " und ", neu("b", null, V.zweite.name), ".");
  else if (V.art === "danach") p.append("Am ehesten ", neu("b", null, V.erste.name), `, danach ${V.zweite.name}.`);
  else p.append("Am ehesten ", neu("b", null, V.erste.name), ".");
  el.append(p);
  for (const h of E.hinweise) el.append(neu("p", "sl-hinweis-richtung", h));
  // Balken: Skala von mindestens c (MIDI 36) bis c''' (84), weiter, wenn der Umfang darüber hinausgeht
  const lo = Math.min(36, E.lo), hi = Math.max(84, E.hi), pos = (m) => (m - lo) / (hi - lo);
  const bahn = (name, a, b, klasse, titel, innen) => {
    const z = neu("div", `sl-zeile ${klasse}`), n = neu("span", "sl-name"), bh = neu("span", "sl-bahn"), bar = neu("i", "sl-bar");
    n.append(neu("b", null, name), ` ${noteName(a)} – ${noteName(b)}`);
    bar.style.left = `${(pos(a) * 100).toFixed(2)}%`; bar.style.width = `${((pos(b) - pos(a)) * 100).toFixed(2)}%`; bar.title = titel;
    if (innen) {   // der bequeme Bereich als kräftiger Teil im Balken des eigenen Umfangs
      const i = neu("i", "sl-bequem");
      i.style.left = `${(((innen.lo - a) / (b - a)) * 100).toFixed(2)}%`; i.style.width = `${(((innen.hi - innen.lo) / (b - a)) * 100).toFixed(2)}%`;
      bar.append(i);
    }
    bh.append(bar); z.append(n, bh);
    return z;
  };
  const chart = neu("div", "sl-chart");
  chart.setAttribute("role", "img");
  chart.setAttribute("aria-label", `Deine Stimmlage und die Chorlagen im Vergleich: ${E.umfangText}`);
  chart.append(bahn("Du", E.lo, E.hi, "du", `Dein Umfang ${noteName(E.lo)} – ${noteName(E.hi)}`, E.bequem));
  for (const l of CHORLAGEN) {
    const art = V && V.erste && l.id === V.erste.id ? "erste" : V && V.zweite && l.id === V.zweite.id ? "zweite" : "";
    chart.append(bahn(l.name, l.lo, l.hi, art, `${l.name} ${noteName(l.lo)} – ${noteName(l.hi)}`));
  }
  for (const m of [E.lo, E.hi]) { const li = neu("i", "sl-linie"); li.style.left = `calc(var(--lw) + (100% - var(--lw)) * ${pos(m).toFixed(4)})`; chart.append(li); }
  el.append(chart, neu("p", "sl-legende", "Hell: dein Umfang · kräftig darin: bequem · gestrichelt: dein Umfang in den Lagen"));
  el.append(neu("p", "sl-hinweis", TEXTE.hinweis));
}

// ------------------------------------------------------------------ Messpunkte
// `L`: wozu der Block beim Ankommen gehört hat (blockLage) – seither kann das Ziel gewechselt oder die Übung geendet haben
function messpunkt(f, L) {
  if (L.prot && L.prot.length < 6000) L.prot.push({ rms: f.rms, m: f.m });
  if (L.nr !== G.bereichNr) return;                             // aus einem früheren Erkennungsbereich
  if (f.m == null) G.letzte.length = 0;
  else { G.letzte.push(f.m); if (G.letzte.length > 5) G.letzte.shift(); }
  const m = G.letzte.length >= 3 ? median(G.letzte) : null;
  let ist = null;
  if (m != null) {
    if (cfg.uebung !== "frei" && G.ziel != null) {
      const fz = stimm() ? { m, oktaven: 0 } : falte(m, G.ziel);   // beim Messen keine Oktavfaltung: eine Oktave tiefer gilt nicht
      ist = { m: fz.m, roh: m, oktaven: fz.oktaven, cents: Math.round((fz.m - G.ziel) * 100), t: f.t };
      ist.z = G.phase === "singen" || G.phase === "getroffen" ? stufe(ist.cents, tol()) : "leise";
    } else {
      const n = Math.round(m), c = Math.round((m - n) * 100);
      ist = { m, roh: m, oktaven: 0, cents: c, t: f.t, z: Math.abs(c) <= 15 ? "ok" : "near" };
    }
  }
  G.ist = ist;
  G.verlauf.push({ t: f.t, m: ist ? ist.m : null, z: ist ? ist.z : null });
  while (G.verlauf.length && G.verlauf[0].t < f.t - FENSTER - 1) G.verlauf.shift();
  if (stimm()) { const M = G.messung; if (G.laeuft && M && L.messung === M && L.mphase === M.phase && L.ziel === M.ziel) M.frame(f.t, m); return; }
  // Aufzeichnung für die Kritik: auch was erst nach „auslassen“ erkannt ist, aber nichts nach dem Treffer
  const rec = L.rec;
  if (rec && (!rec.fertig || rec.ausgelassen)) rec.punkte.push({ t: L.basis + Math.max(0, f.t - L.tStart), c: m != null ? Math.round((falte(m, L.ziel).m - L.ziel) * 100) : null });
  if (G.phase === "singen" && L.halten === G.halten) {
    const r = G.halten.feed(f.t, ist ? ist.cents : null);
    G.anteil = r.anteil;
    if (r.zustand === "getroffen") getroffen(f.t, L.basis);
  }
}

// ------------------------------------------------------------------ Anzeige
function melden(text, art = "") {
  if (!G.meldung || G.meldung.text !== text) P.schreibe("gesang", `Meldung${art ? ` (${art})` : ""}: ${text}`);   // wird auch im Bildtakt gesetzt: nur bei Änderung
  G.meldung = { text, art };
}

function knoepfe() {
  zeigeLast();
  $("startBtn").textContent = G.laeuft ? "■ Stopp" : "▶ Start";
  $("weiterBtn").disabled = !G.laeuft;
  $("weiterBtn").textContent = stimm() ? (G.messung ? G.messung.knopfText : "Weiter") : reiheArt() ? "⏭ auslassen" : "⏭ nächster Ton";
  $("nochBtn").disabled = G.ziel == null;
}

function texte(now) {
  const ist = G.ist && erkennung.frisch(G.ist.t, now) ? G.ist : null;
  $("zielName").textContent = G.ziel != null ? noteName(G.ziel) : "–";
  const R = reiheArt() && G.reihe, zx = R && R.toene[R.i];
  $("zielInfo").textContent = stimm() ? stimmInfo() : !zx ? "" : cfg.uebung === "lied" ? (zx.syl ? `„${zx.syl}“` : `Ton ${R.i + 1} von ${R.toene.length}`)
    : `Ton ${R.i + 1} von ${R.toene.length}`;
  const istEl = $("istName"), cent = $("istCent"), box = istEl.parentElement;
  if (ist) {
    istEl.textContent = noteName(gesungenerTon(ist));
    const c = ist.cents;
    cent.textContent = cfg.uebung === "frei" || G.ziel == null ? `${c > 0 ? "+" : ""}${c} Cent` :
      `${c > 0 ? "+" : ""}${c} Cent zum Ziel${ist.oktaven ? ` · eine Oktave ${ist.oktaven < 0 ? "tiefer" : "höher"}` : ""}`;
  } else { istEl.textContent = "–"; cent.textContent = ""; }
  box.className = `ist ${ist && ist.z !== "leise" ? ist.z || "" : ""}`;
  $("haltenBalken").style.width = `${Math.round((G.phase === "getroffen" ? 1 : G.anteil) * 100)}%`;
  $("nochBtn").disabled = G.ziel == null;
  $("nochBtn").classList.toggle("blink", G.phase === "singen" && now - G.tStart > ZU_LANG);

  let text = G.meldung.text, art = G.meldung.art;
  if (stimm()) {
    const w = G.messung ? G.messung.knopfText : "Weiter";
    if ($("weiterBtn").textContent !== w) $("weiterBtn").textContent = w;
  }
  if (G.laeuft && stimm()) ({ text, art } = stimmText(ist));
  else if (G.laeuft) {
    art = "";
    if (G.phase === "hoeren") text = "Hör zu …";
    else if (G.phase === "singen") {
      const ohneVor = R && R.i > 0 && cfg.vorspielen !== "alle";
      if (!ist) text = now - G.tStart > ZU_LANG ? `Schwierig? 🔊 Ton nochmal anhören – oder ⏭ ${R ? "auslassen" : "nächster Ton"}.`
        : ohneVor ? `Jetzt: ${intervall(R.toene[R.i - 1].m, G.ziel)} – auf ${noteName(G.ziel)}` : "Jetzt du – sing den Ton nach.";
      else { text = rat(ist.cents, tol()); if (ist.z === "ok") art = "ok"; }
    } else if (G.phase === "getroffen") {
      const nx = R && R.toene[R.i + 1];
      text = R ? `✓ getroffen${nx ? ` – weiter: ${intervall(G.ziel, nx.m)}` : ""}` : `✓ getroffen – nach ${zahl(G.dauer)} s`; art = "ok";
    } else if (G.phase === "frei") {
      text = !ist ? "Sing einen Ton – die Kurve zeigt, welcher es ist." : ist.z === "ok" ? `sauber auf ${noteName(gesungenerTon(ist))}`
        : `zwischen zwei Tönen – ${ist.cents < 0 ? "etwas höher" : "etwas tiefer"} für ${noteName(gesungenerTon(ist))}`;
      if (ist && ist.z === "ok") art = "ok";
    }
  }
  const r = $("rat"); if (r.textContent !== text) r.textContent = text; r.className = `rat ${art}`;

  const s = G.stat, n = s.zeiten.length;
  $("statistik").textContent = cfg.uebung !== "frei" && !stimm() && (s.treffer || s.ausgelassen)
    ? `${s.treffer} getroffen${s.ausgelassen ? ` · ${s.ausgelassen} ausgelassen` : ""}${n ? ` · im Schnitt ${zahl(s.zeiten.reduce((a, b) => a + b, 0) / n)} s bis zum Treffer` : ""}` : "";
}

let farben = null;
function leseFarben() {
  const cs = getComputedStyle(document.documentElement), v = (k) => cs.getPropertyValue(k).trim();
  farben = { weiss: v("--k-weiss"), schwarz: v("--k-schwarz"), linie: v("--k-linie"), c: v("--k-c"), leise: v("--k-leise"),
    ink: v("--ink"), muted: v("--muted"), acc: v("--acc"), band: v("--band"), ok: v("--ok"), near: v("--near"), bad: v("--bad") };
}
document.addEventListener("vk-thema", leseFarben);

// Kurve: beim Messen ein Fenster von ±12 Halbtönen um den Zielton (vor dem ersten Ton um die Sprechlage)
function bereich() {
  if (stimm()) { const c = G.ziel != null ? G.ziel : 53; return { unten: c - 12, oben: c + 12 }; }
  const l = umfang(); return { unten: l.lo - 3, oben: l.hi + 3 };
}

function kurve(now) {
  const cv = $("kurve"), dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext("2d"), F = farben;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const { unten, oben } = bereich(), l = zielUmfang();
  const zh = H / (oben - unten + 1), y = (m) => H - (m - unten + 0.5) * zh;
  const LX = 46, RX = W - 18, pps = (RX - LX) / FENSTER, x = (t) => RX - (now - t) * pps;
  // Notenzeilen wie eine liegende Klaviatur
  for (let m = unten; m <= oben; m++) {
    const pc = ((m % 12) + 12) % 12, schwarz = [1, 3, 6, 8, 10].includes(pc);
    c.fillStyle = schwarz ? F.schwarz : F.weiss; c.fillRect(0, y(m) - zh / 2, W, zh);
    c.fillStyle = pc === 0 ? F.c : F.linie; c.fillRect(0, y(m) + zh / 2 - (pc === 0 ? 1.5 : 1), W, pc === 0 ? 1.5 : 1);
  }
  // Zielton: Zeile hervorheben, grünes Band = Toleranz
  const zielDa = cfg.uebung !== "frei" && G.ziel != null;
  // nächster Ton der Folge: gestrichelte Linie – wohin der Wechsel geht
  const R = reiheArt() && G.reihe, nx = R && R.toene[R.i + 1];
  if (nx && nx.m !== G.ziel) {
    c.strokeStyle = F.acc; c.globalAlpha = 0.7; c.lineWidth = 2; c.setLineDash([8, 6]);
    c.beginPath(); c.moveTo(LX, y(nx.m)); c.lineTo(W, y(nx.m)); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  }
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
  const ist = G.ist && erkennung.frisch(G.ist.t, now) ? G.ist : null;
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
    const s = G.mik.zustand(G.ana ? G.ana.hoerGate : 0.002);
    if (s === "stumm") { z = "rot"; text = "stumm?"; if (G.laeuft) melden(`„${G.mik.label}“ liefert nur Stille – oben auf „stumm?“ tippen für den Mikro-Check.`, "bad"); }
    else if (s === "hoert") { z = "gruen"; text = "Mikrofon"; }
    else { z = "gelb"; text = "Mikrofon"; }
  } else if (G.mik && G.mik.beendet) { z = "rot"; text = "Mikrofon weg"; }
  if (mikAnzeige.zuletzt !== z) { mikAnzeige.zuletzt = z; P.schreibe("gesang", `Ampel ${z}`); }
  b.className = `ampel ${z}`; t.textContent = text;
  b.title = G.mik && G.mik.offen ? `${G.mik.label} – antippen für den Mikro-Check` : "Mikrofon einrichten";
}

// Eine Ausnahme in einem Teil darf die Bildschleife nicht beenden (sonst friert die Seite ein): die nächste Runde ist zuerst
// geplant, jeder Teil läuft für sich, der Fehler kommt gedrosselt (je Teil höchstens alle 5 s) ins Protokoll.
function sicher(name, f, now) {
  try { f(now); } catch (e) {
    if (P.drossel(`bild-${name}`, 5000)) P.schreibe("fehler", `Bildtakt ${name}: ${e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : e && e.message || e}`);
  }
}

// Laststufe: solange geübt wird, je Bild den Abstand zum vorigen und den Rückstand melden
function lastMessen() {
  if (!G.laeuft) return;
  const jetzt = performance.now();
  if (!G.gemessen) { G.gemessen = true; waechter.neustart(jetzt); }
  if (document.hidden) { waechter.pause(); return; }
  const w = waechter.bild(jetzt, erkennung.rueckstand);
  if (w) P.schreibe("last", wechselText(w));
  zeigeLast();
}

// Der Hinweis „Rechner ausgelastet“ in der Kopfleiste: nur bei „Nur das Nötigste“, nur solange geübt wird
function zeigeLast() {
  const an = waechter.stufe === NOETIG && (G.laeuft || waechter.fest !== null), el = $("lastHinweis");
  if (el.hidden !== an) return;
  el.hidden = !an;
  el.parentElement.classList.toggle("last", an);
}

// Die Kurve ist am ausgelasteten Rechner seltener dran
let kurveZuletzt = 0;
function kurveFaellig() {
  const jetzt = performance.now();
  if (G.laeuft && jetzt - kurveZuletzt < KURVE_MS[waechter.stufe]) return false;
  kurveZuletzt = jetzt;
  return true;
}

function bild() {
  requestAnimationFrame(bild);
  const now = SY.ctx ? SY.ctx.currentTime : performance.now() / 1000;
  sicher("last", lastMessen, now);
  sicher("takt", takt, now);
  sicher("texte", texte, now);
  if (kurveFaellig()) sicher("kurve", kurve, now);
  sicher("mikAnzeige", mikAnzeige, now);
}

// ------------------------------------------------------------------ Fußpedal
// Was die Pedaltasten hier tun (Belegung und Regeln: js/pedal.js, Konzept konzept/offen/pedal.md, Abschnitt 3). Jede Funktion
// antwortet false (geht gerade nicht) oder mit dem Knopf, der aufleuchten soll, und ggf. dem Gesicht des Hinweises.
function pedalSeite() {
  const nochmalGeht = () => G.ziel != null && cfg.uebung !== "frei";
  return {
    // A (Bild auf): den Ton nochmal anhören (wie „🔊 Ton nochmal“)
    zurueck() {
      if (!nochmalGeht()) return false;
      nochmal();
      return { aktion: "nochmal", knopf: "nochBtn" };
    },
    // C (Pos1): die Übung von vorn – Zufall, Sequenz, Lied und Frei singen; läuft nichts, Start
    neustart() {
      const lief = G.laeuft;
      if (lief) stoppen();
      starten();
      return { aktion: lief ? "neustart" : "start", knopf: "startBtn" };
    },
    // Leertaste (nur Tastatur): Start/Stopp
    startstopp() {
      if (G.laeuft) { stoppen(); return { aktion: "stopp", knopf: "startBtn" }; }
      starten();
      return { aktion: "start", knopf: "startBtn" };
    },
    // B (Bild ab): nächster Ton (wie „⏭ nächster Ton“ bzw. „auslassen“), nur während geübt wird
    weiter() {
      if (!G.laeuft || cfg.uebung === "frei") return false;
      auslassen();
      return { knopf: "weiterBtn" };
    },
    // „fertig“ gibt es nur auf der Übungsseite
  };
}

// ------------------------------------------------------------------ Bedienung
function init() {
  P.anbinden({ stempel: seitenStempel() });
  knopfAnbinden($("protBtn"));
  knoepfeSetzen(); leseFarben(); knoepfe();
  // mit Maus oder Finger angetippt: Fokus lösen (wie bei den Segmenten), damit die Leertaste weiter Start/Stopp bleibt
  $("wahlKopf").addEventListener("click", (e) => { if (e.detail > 0) e.currentTarget.blur(); });
  $("startBtn").onclick = () => (G.laeuft ? stoppen() : starten());
  $("nochBtn").onclick = () => nochmal();
  $("weiterBtn").onclick = () => auslassen();
  $("mikBtn").onclick = () => pruefen();
  // in der Tonfolge auf einen Ton tippen: dorthin springen
  $("reihe").addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-i]"); if (!b || !G.reihe) return;
    if (!G.laeuft) { if (!(await mikEin())) return; kritikWeg(); G.laeuft = true; knoepfe(); }
    zielSetzen(+b.dataset.i);
  });
  // Punkt der Kritik antippen: die genannten Töne in der Tonfolge markieren (nochmal antippen: Markierung weg)
  $("kritik").addEventListener("click", (e) => {
    const b = e.target.closest("button.k-zeile"); if (!b) return;
    const nr = b.dataset.toene.split(",").map(Number), schon = G.marke.join() === nr.join();
    G.marke = schon ? [] : nr;
    $("kritik").querySelectorAll("button.k-zeile").forEach((x) => x.classList.toggle("an", !schon && x === b));
    reiheZeichnen();
  });
  // Auf eine Notenzeile tippen: dieser Ton wird das Ziel (bei „Frei singen“: nur anhören)
  $("kurve").addEventListener("click", async (e) => {
    const r = e.currentTarget.getBoundingClientRect(), { unten, oben } = bereich();
    const zh = r.height / (oben - unten + 1);
    const m = Math.max(unten, Math.min(oben, Math.round(unten + (r.bottom - e.clientY) / zh - 0.5)));
    SY.ensure(); if (SY.ctx.state === "suspended") await SY.ctx.resume();
    if (stimm() && G.laeuft) return;   // mitten in der Messung hört das Mikrofon den Ton sonst mit
    if (cfg.uebung !== "treffen") { SY.tone(SY.master, SY.ctx.currentTime + 0.05, m, VOR, stimm() ? timbreFuer(m) : "voice", 0.9); return; }
    if (!G.laeuft) { G.ziel = m; await starten(); } else neuerTon(m);
  });
  // Tasten: n = nächster Ton, t = Ton nochmal. Die Leertaste und die übrigen Tasten des Fußpedals (Bild auf/ab, Pos1, Ende)
  // laufen über js/pedal.js (nicht in Feldern, nicht bei offenem Mikro-Check)
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, select, textarea, dialog")) return;
    if (e.key === "n" || e.key === "N") auslassen();
    else if (e.key === "t" || e.key === "T") nochmal();
  });
  pedalAnbinden(pedalSeite());
  stoppen();
  requestAnimationFrame(bild);
  liederLaden();
}

G.lagenZeigen = (e) => { G.lagen = e; lagenZeigen(); };
init();
