// Stimmgerät als eigene Seite: Gitarre, Ukulele (hohes g / low G) und E-Bass, ohne Stück.
// Instrumente, Saitenwahl, Urteil und Texte stehen ohne Browser in ../js/stimmgeraet.js (Test tests/stimmen.test.mjs);
// hier nur Mikrofon, Erkennung und Anzeige. Die Wahl liegt unter „vk.stimmen“, der Kammerton gilt wie überall für alle Seiten.
import { Mikro, oeffner, einstellungen, fehlerText, geraete } from "../js/mikro.js?v=692f972e";
import { mikroCheck, mcStil, skala, skalaHtml } from "../js/mikrocheck.js?v=692f972e";
import { wachHalter } from "../js/wach.js?v=692f972e";
import { protokoll as P, seitenStempel } from "../js/protokoll.js?v=692f972e";
import { Analysator, median, kammerton, setzeKammerton, KAMMERTOENE } from "../js/erkennung.js?v=692f972e";
import { noteName } from "../js/bewertung.js?v=692f972e";
import { STIMM_INSTRUMENTE, STIMM_TOL, STIMM_HALTEN, stimmInstrument, stimmPart, saitenReihe, stimmBereich, stimmUrteil,
  stimmWahlLesen, stimmWahlText, gestimmtText, STIMMEN_KEY } from "../js/stimmgeraet.js?v=692f972e";
import * as A from "../js/abzeichen.js?v=692f972e";
import { mikroName, mikroHinweis, geraeteAuswahl, oeffnenKennung } from "../js/mikroinfo.js?v=692f972e";

const $ = (id) => document.getElementById(id);
const STILLE_FRAMES = 75;   // 1,5 s ohne Ton: Anzeige zurück auf „–“
const TAUB_MS = 2200;       // so lange nach einem vorgespielten Ton nicht zuhören (sonst stimmt das Mikrofon den Lautsprecher)

let gespeichert = null;
try { gespeichert = localStorage.getItem(STIMMEN_KEY); } catch { /* ohne Speicher */ }
const G = {
  instrument: stimmWahlLesen(gespeichert, new URLSearchParams(location.search).get("instrument")).instrument,
  part: null, saiten: [], wahl: null, gestimmt: new Set(), kammer: null,
  mik: null, oeffnung: null, ana: null, off: null, last: [], stabil: 0, stille: 0, taubBis: 0,
  liste: [], gewaehlt: einstellungen.laden().label || "",   // das gewählte Gerät vor dem Öffnen merken: open() überschreibt `vk.mikro`
};
const wach = wachHalter();

// ------------------------------------------------------------------ Anzeige
mcStil();
$("skala").innerHTML = skalaHtml();
const nadel = skala($("skala"), { bereich: 50, tol: STIMM_TOL });
const rat = (text, ok = false) => { $("rat").textContent = text; $("rat").classList.toggle("ok", ok); };

// Meldung unter dem Knopf: „🏅 Neues Abzeichen: Gestimmt – Gold“ (leer: weg)
// Sie bleibt stehen, auch wenn jeder weitere Messpunkt nichts Neues meldet; nur `abzeichenMeldung(null)` (Instrumentwechsel) löscht sie
function abzeichenMeldung(neu) {
  const t = neu ? A.meldungBehalten($("abzMeldung").textContent, neu) : "";
  $("abzMeldung").textContent = t; $("abzMeldung").hidden = !t;
}
function wahlZeile() { $("wahlZeile").textContent = stimmWahlText(G.instrument, kammerton); }

function instrumentKnoepfe() {
  $("instrument").innerHTML = STIMM_INSTRUMENTE.map((i) => `<button type="button" data-v="${i.id}">${i.symbol} ${i.wahl}</button>`).join("");
  $("instrument").querySelectorAll("button").forEach((b) => { b.onclick = () => instrumentWaehlen(b.dataset.v); });
}

function saitenKnoepfe() {
  $("saiten").innerHTML = G.saiten.map((s) => `<button type="button" data-n="${s.n}" aria-pressed="false" title="${s.n}. Saite · ${noteName(s.m)}">${s.name}</button>`).join("");
  $("saiten").querySelectorAll("button").forEach((b) => { b.onclick = () => saiteTippen(+b.dataset.n); });
  markieren(null);
}

// akt: die Saite, die gerade gemeint ist (gewählt oder gehört); gewählt hält aria-pressed
function markieren(akt) {
  $("saiten").querySelectorAll("button").forEach((b) => {
    const n = +b.dataset.n;
    b.classList.toggle("akt", !!akt && akt.n === n);
    b.classList.toggle("ok", G.gestimmt.has(n));
    b.setAttribute("aria-pressed", String(!!G.wahl && G.wahl.n === n));
  });
  $("gestimmt").textContent = gestimmtText(G.gestimmt.size, G.saiten.length);
  $("saitenHinweis").textContent = G.wahl ? `${G.wahl.name}-Saite festgelegt – noch einmal antippen hebt es auf`
    : "Saite antippen: Ton anhören und festlegen";
}

function anzeigeLeer() {
  $("ton").textContent = "–"; nadel.setze(null); G.last.length = 0; G.stabil = 0;
  markieren(G.wahl);
}

function instrumentWaehlen(id, { merken = true } = {}) {
  G.instrument = stimmInstrument(id).id;
  G.part = stimmPart(G.instrument);
  G.saiten = saitenReihe(G.part.strings);
  G.wahl = null; G.gestimmt.clear();
  abzeichenMeldung(null);
  try { A.stimmgeraetGewaehlt(localStorage, G.instrument); } catch { /* ohne Speicher keine Abzeichen */ }   // ab jetzt erscheint seine Medaille (Konzept Abzeichen 4.3a)
  $("instrument").querySelectorAll("button").forEach((b) => b.classList.toggle("an", b.dataset.v === G.instrument));
  saitenKnoepfe(); anzeigeLeer(); wahlZeile();
  if (merken) {
    try { localStorage.setItem(STIMMEN_KEY, JSON.stringify({ v: 1, instrument: G.instrument })); } catch { /* egal */ }
    const u = new URL(location.href); u.searchParams.set("instrument", G.instrument); history.replaceState(null, "", u);
  }
  if (G.mik && G.mik.offen) verbinden();
  if (!G.mik || !G.mik.offen) rat("Mikrofon einschalten – dann eine Saite anzupfen.");
}

// Neuer Kammerton: was gestimmt war, stimmt nicht mehr – Haken weg, Erkennung neu
function kammertonWaehlen(hz) {
  const neu = setzeKammerton(hz) !== G.kammer; G.kammer = kammerton;
  $("kammer").querySelectorAll("button").forEach((b) => b.classList.toggle("an", +b.dataset.v === kammerton));
  if (neu) G.gestimmt.clear();
  wahlZeile(); anzeigeLeer();
  if (neu && G.mik && G.mik.offen) verbinden();
}

// Saite antippen: festlegen und ihren Ton vorspielen; dieselbe noch einmal: wieder automatisch
function saiteTippen(n) {
  const s = G.saiten.find((x) => x.n === n);
  G.wahl = G.wahl && G.wahl.n === n ? null : s;
  markieren(G.wahl);
  if (!G.wahl) return;
  SY.ensure();
  if (SY.ctx.state === "suspended") SY.ctx.resume();
  SY.tone(SY.master, SY.ctx.currentTime + 0.05, s.m, 1.6, SY.timbreFor(G.part), 0.9);
  if (G.mik && G.mik.offen) { G.taubBis = performance.now() + TAUB_MS; anzeigeLeer(); rat("Hör zu …"); }
}

// ------------------------------------------------------------------ Mikrofon
// Während open() läuft, ist `offen` false: beim Wechsel bleibt der Knopf auf „aus“, und ein Tipp schaltet ab
const wechselt = () => !!(G.oeffnung && G.oeffnung.wechselt);
const unterwegs = () => !!(G.oeffnung && G.oeffnung.laeuft);

function mikroAnlegen() {
  if (G.mik) return;
  G.mik = new Mikro(SY.ctx);
  G.oeffnung = oeffner(G.mik);
  G.mik.onEreignis(({ art }) => {
    wach.setze("mikro", G.mik.offen);
    if (art === "offen" || art === "wieder") listeLaden();
    if (art === "wieder") { fehler(""); verbinden(); rat("Mikrofon wieder da – zupf eine Saite an."); }
    else if (art === "verloren") rat("Mikrofon verbindet sich neu …");
    else if (art === "aufgegeben") fehler("Das Mikrofon ist weg und lässt sich nicht wieder öffnen. „🎤 Mikrofon an“ versucht es noch einmal, der Mikro-Check (oben unter „ändern“) wählt ein anderes.");
    knopf();
  });
}

function knopf() {
  const an = !!(G.mik && G.mik.offen) || wechselt();
  $("startBtn").textContent = an ? "■ Mikrofon aus" : "🎤 Mikrofon an";
  $("startBtn").classList.toggle("an", an);
  if (!an) { $("pegel").style.width = "0"; }
  mikroAnzeige();
}

// Welches Mikrofon läuft oder genommen wird, der Hinweis, wenn das gewählte fehlt, und die Auswahlliste unter „ändern“
function mikroAnzeige() {
  const an = !!(G.mik && G.mik.offen), e = einstellungen.laden();
  $("mikName").textContent = mikroName({ an, laufend: an ? G.mik.label : "", gemerkt: e.label });
  const hinweis = an ? mikroHinweis({ gewaehlt: G.gewaehlt, laufend: G.mik.label, liste: G.liste }) : "";
  $("mikHinweis").textContent = hinweis; $("mikHinweis").hidden = !hinweis;
  const a = geraeteAuswahl({ liste: G.liste, an, deviceId: an ? G.mik.deviceId : "", label: an ? G.mik.label : "", gemerkt: e });
  $("geraet").hidden = !a;
  if (!a) return;
  $("geraet").replaceChildren(...a.optionen.map((o) => { const x = new Option(o.text, o.wert); x.disabled = !!o.gesperrt; return x; }));
  $("geraet").value = a.gewaehlt;
}

async function listeLaden() {
  G.liste = await geraete();
  mikroAnzeige();
}

// Anderes Gerät aus der Liste: läuft das Mikrofon, gleich öffnen und die Erkennung neu verbinden; sonst nur merken
async function geraetWaehlen() {
  const o = $("geraet").selectedOptions[0];
  if (!o || !o.value) return;
  fehler("");
  G.gewaehlt = o.textContent;
  if (G.mik && (G.mik.offen || unterwegs())) {
    try { if (await G.oeffnung.oeffne(o.value)) verbinden(); } catch (e) { const f = fehlerText(e); fehler(`${f.titel} ${f.text}`); }
    knopf();
  } else einstellungen.speichern({ deviceId: o.value, label: o.textContent });
  await listeLaden();
}

function fehler(text) { $("fehler").textContent = text; $("fehler").hidden = !text; }

async function mikEin() {
  fehler("");
  SY.ensure();
  mikroAnlegen();
  let laeuft = false;
  try {
    laeuft = await G.oeffnung.oeffne(async () => {
      if (SY.ctx.state === "suspended") await SY.ctx.resume();
      return oeffnenKennung(await geraete(), einstellungen.laden());
    });
  } catch (e) {
    const f = fehlerText(e); fehler(`${f.titel} ${f.text}`); knopf(); return;
  }
  if (!laeuft) { knopf(); return; }   // inzwischen wieder ausgeschaltet
  P.schreibe("stimmen", `Start: ${stimmInstrument(G.instrument).name}, a' = ${kammerton} Hz, Mikrofon ${G.mik.label}`);
  verbinden(); knopf();
}

function mikAus() {
  if (G.off) { G.off(); G.off = null; }
  if (G.oeffnung) G.oeffnung.aus();
  wach.setze("mikro", false);
  anzeigeLeer(); knopf();
  rat("Mikrofon ist aus. Saiten antippen spielt ihren Ton trotzdem vor.");
}

async function pruefen() {
  SY.ensure();
  mikroAnlegen();
  await mikroCheck({ mikro: G.mik, part: G.part, synth: SY, start: G.mik.offen ? 2 : 1 });
  if (G.mik.offen) { fehler(""); verbinden(); }
  G.gewaehlt = einstellungen.laden().label || "";   // im Mikro-Check hast du gesehen, welches läuft
  knopf();
  await listeLaden();
}

// Erkennung an das (neu) geöffnete Mikrofon hängen – auch nach Instrumentwechsel und Neuverbinden
function verbinden() {
  if (G.off) G.off();
  G.ana = new Analysator({ sr: G.mik.sr, range: stimmBereich(G.saiten) });
  const rauschen = einstellungen.laden().noise || 0.002;
  G.ana.setNoise(rauschen);
  G.ana.deckel = Math.max(0.004, rauschen * 4);   // ein lang klingender Ton wird nicht zum „Grundrauschen“
  anzeigeLeer(); G.stille = STILLE_FRAMES;
  rat("Zupf eine Saite an – das Stimmgerät erkennt, welche es ist.");
  G.off = G.mik.onBlock((d, t) => { for (const f of G.ana.feed(d, t)) messpunkt(f); });
}

const pegelProzent = (x) => Math.max(0, Math.min(100, (Math.log10(Math.max(x, 1e-5)) + 4) / 4 * 100));

function messpunkt(f) {
  $("pegel").style.width = `${pegelProzent(f.rms)}%`;
  $("pegel").classList.toggle("an", f.rms > G.ana.hoerGate);
  if (G.taubBis) {
    if (performance.now() < G.taubBis) return;
    G.taubBis = 0; rat(`Jetzt du – zupf die ${G.wahl ? `${G.wahl.name}-Saite` : "Saite"} an.`);
  }
  if (f.m === null) {
    G.last.length = 0; G.stabil = 0;
    if (++G.stille === STILLE_FRAMES) { anzeigeLeer(); rat(G.wahl ? `Zupf die ${G.wahl.name}-Saite an.` : "Zupf eine Saite an – das Stimmgerät erkennt, welche es ist."); }
    return;
  }
  G.stille = 0;
  G.last.push(f.m); if (G.last.length > 6) G.last.shift();
  if (G.last.length < 3) return;
  const m = median(G.last);
  const u = stimmUrteil(m, G.saiten, G.wahl);
  $("ton").textContent = noteName(Math.round(m));
  nadel.setze(u.cent, u.beschriftung);
  G.stabil = u.zustand === "ok" ? G.stabil + 1 : 0;
  if (G.stabil > STIMM_HALTEN) {
    if (!G.gestimmt.has(u.saite.n)) G.gestimmt.add(u.saite.n);
    if (G.gestimmt.size === G.saiten.length) {   // „✓ alle n Saiten“: Gold „Gestimmt“ für dieses Instrument (einmal)
      try { abzeichenMeldung(A.stimmgeraetGestimmt(localStorage, G.instrument)); } catch { /* ohne Speicher keine Abzeichen */ }
    }
    rat(G.gestimmt.size === G.saiten.length ? "✓ passt – alle Saiten gestimmt" : `✓ ${u.saite.name}-Saite passt`, true);
  } else rat(u.rat, u.zustand === "ok");
  markieren(u.saite);
}

// ------------------------------------------------------------------ Start
instrumentKnoepfe();
$("kammer").querySelectorAll("button").forEach((b) => { if (KAMMERTOENE.includes(+b.dataset.v)) b.onclick = () => kammertonWaehlen(+b.dataset.v); });
kammertonWaehlen(kammerton);
instrumentWaehlen(G.instrument, { merken: false });
$("startBtn").onclick = () => ((G.mik && G.mik.offen) || unterwegs() ? mikAus() : mikEin());
$("pruefBtn").onclick = () => pruefen();
$("geraet").onchange = () => geraetWaehlen();
$("mikAendern").onclick = () => {
  $("wahl").open = true;
  $("wahl").scrollIntoView({ block: "nearest" });
  ($("geraet").hidden ? $("pruefBtn") : $("geraet")).focus({ preventScroll: true });
};
if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener("devicechange", () => listeLaden());
// Auf der Einstellungsseite oder in einem anderen Tab geändert: neu lesen
const neuLesen = () => {
  if (!(G.mik && G.mik.offen)) G.gewaehlt = einstellungen.laden().label || "";
  let hz = null; try { hz = localStorage.getItem("vk.kammerton"); } catch { /* ohne Speicher bleibt er */ }
  if (hz && +hz !== kammerton) kammertonWaehlen(hz);   // nur bei Änderung: sonst leert jedes „storage“ die Anzeige
  listeLaden();
};
addEventListener("storage", neuLesen);
addEventListener("pageshow", (e) => { if (e.persisted) neuLesen(); });
addEventListener("pagehide", () => { if (G.mik) mikAus(); });   // auch, was erst geöffnet wird
mikroAnzeige();
listeLaden();
P.anbinden({ stempel: seitenStempel() });
