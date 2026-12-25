// Einstellungsseite: welches Mikrofon, was gemessen ist, Kopfhörer, Kammerton und was der Browser wirklich eingestellt hat.
// Texte und Werte-Aufbereitung stehen ohne Browser in ../js/mikroinfo.js (Test tests/mikroinfo.test.mjs); hier nur Mikrofon
// und Anzeige. Das Mikrofon geht nur auf einen Tipp an und beim Verlassen der Seite zu.
import { Mikro, oeffner, einstellungen, fehlerText, geraete } from "../js/mikro.js?v=423f104a";
import { mikroCheck } from "../js/mikrocheck.js?v=423f104a";
import { wachHalter } from "../js/wach.js?v=423f104a";
import { protokoll as P, seitenStempel, knopfAnbinden } from "../js/protokoll.js?v=423f104a";
import { kammerton, setzeKammerton, KAMMERTOENE } from "../js/erkennung.js?v=423f104a";
import * as I from "../js/mikroinfo.js?v=423f104a";

const $ = (id) => document.getElementById(id);
const wach = wachHalter();
// Das gewählte Gerät vor dem Öffnen merken: open() überschreibt `vk.mikro` mit dem, was wirklich läuft
const G = { mik: null, oeffnung: null, liste: [], gewaehlt: einstellungen.laden().label || "", uhr: null };

const an = () => !!(G.mik && G.mik.offen);
// Während open() läuft, ist `offen` false: beim Wechsel bleibt der Knopf auf „aus“, und ein Tipp schaltet ab
const wechselt = () => !!(G.oeffnung && G.oeffnung.wechselt);
const unterwegs = () => !!(G.oeffnung && G.oeffnung.laeuft);
const fehler = (text) => { $("fehler").textContent = text; $("fehler").hidden = !text; };

function mikroAnlegen() {
  SY.ensure();
  if (G.mik) return;
  G.mik = new Mikro(SY.ctx);
  G.oeffnung = oeffner(G.mik);
  G.mik.onEreignis(({ art }) => {
    wach.setze("mikro", G.mik.offen);
    if (art === "wieder") fehler("");
    if (art === "aufgegeben") fehler("Das Mikrofon ist weg und lässt sich nicht wieder öffnen. „🎤 Mikrofon an“ versucht es noch einmal.");
    zeichne();
    if (art === "offen" || art === "wieder") listeLaden();
  });
}

// ------------------------------------------------------------------ Anzeige
function zeile(name, wert, erklaerung = "", warnen = false) {
  const d = document.createElement("div");
  const dt = document.createElement("dt"); dt.textContent = name;
  const dd = document.createElement("dd"); dd.textContent = wert; dd.classList.toggle("warnung", warnen);
  d.append(dt, dd);
  if (erklaerung) { const e = document.createElement("dd"); e.className = "erklaerung"; e.textContent = erklaerung; d.append(e); }
  return d;
}

const technikJetzt = () => (an() && G.mik.track && !G.mik.verbindet ? I.technikZeilen({
  settings: G.mik.track.getSettings ? G.mik.track.getSettings() : {}, ausgabeRate: G.mik.ctx.sampleRate, eigenerKontext: !!G.mik.eigenerKontext }) : null);

function zeichne() {
  const e = einstellungen.laden();
  $("startBtn").textContent = an() || wechselt() ? "■ Mikrofon aus" : "🎤 Mikrofon an";
  $("startBtn").classList.toggle("an", an() || wechselt());
  $("mikName").textContent = I.mikroName({ an: an(), laufend: an() ? G.mik.label : "", gemerkt: e.label });
  const hinweis = an() ? I.mikroHinweis({ gewaehlt: G.gewaehlt, laufend: G.mik.label, liste: G.liste }) : "";
  $("mikHinweis").textContent = hinweis; $("mikHinweis").hidden = !hinweis;
  $("mikLauf").hidden = !an();
  auswahlZeichnen(e);

  $("messwerte").replaceChildren(...I.messZeilen(e).map((z) => zeile(z.name, z.wert, z.erklaerung)));
  $("kopfhoerer").querySelectorAll("button").forEach((b) => {
    const gewaehlt = e.headphones === (b.dataset.v === "ja");
    b.classList.toggle("an", gewaehlt); b.setAttribute("aria-pressed", String(gewaehlt));
  });
  $("kopfhoererText").textContent = e.headphones === true ? "Beim Aufnehmen klingt die Begleitung mit."
    : e.headphones === false ? "Beim Aufnehmen klingen nur Einzählen und Metronom, sonst hört das Mikrofon die Begleitung mit."
      : "Noch nicht angegeben – bis dahin rechnet der Trainer ohne Kopfhörer.";
  $("kammer").querySelectorAll("button").forEach((b) => b.classList.toggle("an", +b.dataset.v === kammerton));

  const t = technikJetzt();
  $("technikHinweis").hidden = !!t;
  $("technikHinweis").textContent = an() || wechselt() ? I.VERBINDET_NEU : I.ERST_EINSCHALTEN;
  $("filterWarnung").textContent = t ? t.warnung : ""; $("filterWarnung").hidden = !(t && t.warnung);
  $("technikWerte").replaceChildren(...(t ? t.zeilen.map((z) => zeile(z.name, z.wert, "", z.warnen)) : []),
    zeile("Browser", `${I.browserText(navigator.userAgent)} · ${I.systemText(navigator.userAgent)}`),
    zeile("Stand der Seite", seitenStempel() || "?"));
  pegelZeichnen();
}

// Zustand und Pegel laufen mit, solange das Mikrofon offen ist
function pegelZeichnen() {
  if (an() && !G.uhr) G.uhr = setInterval(pegelZeichnen, 100);
  if (!an() && G.uhr) { clearInterval(G.uhr); G.uhr = null; }
  if (!an()) return;
  const noise = einstellungen.laden().noise || 0.002, schwelle = I.hoerSchwelle(noise);
  const z = I.zustandText(G.mik.verbindet ? "verbindet" : G.mik.zustand(schwelle));
  if ($("zustand").textContent !== z.wort) $("zustand").textContent = z.wort;   // Vorleser nur bei Änderung
  $("zustandWas").textContent = z.was ? `– ${z.was}` : "";
  $("pegel").style.width = `${Math.max(0, Math.min(100, (Math.log10(Math.max(G.mik.level, 1e-5)) + 4) / 4 * 100))}%`;
  $("pegel").classList.toggle("an", G.mik.level > schwelle);
}

function auswahlZeichnen(e) {
  if (!an()) return;
  const a = I.geraeteAuswahl({ liste: G.liste, an: true, deviceId: G.mik.deviceId, label: G.mik.label, gemerkt: e });
  $("geraet").replaceChildren(...a.optionen.map((o) => new Option(o.text, o.wert)));
  $("geraet").value = a.gewaehlt;
}

async function listeLaden() {
  G.liste = await geraete();
  zeichne();
}

// ------------------------------------------------------------------ Mikrofon
async function mikEin() {
  fehler("");
  mikroAnlegen();
  let laeuft = false;
  try {
    laeuft = await G.oeffnung.oeffne(async () => {
      if (SY.ctx.state === "suspended") await SY.ctx.resume();
      return I.oeffnenKennung(await geraete(), einstellungen.laden());
    });
  } catch (e) {
    const f = fehlerText(e); fehler(`${f.titel} ${f.text}`); zeichne(); return;
  }
  if (!laeuft) { zeichne(); return; }   // inzwischen wieder ausgeschaltet
  P.schreibe("einstell", `Mikrofon an: ${G.mik.label}`);
  await listeLaden();
}

function mikAus() {
  if (G.oeffnung) G.oeffnung.aus();
  wach.setze("mikro", false);
  zeichne();
}

// Anderes Gerät: sofort öffnen (open() merkt es sich)
async function wechseln() {
  const o = $("geraet").selectedOptions[0];
  if (!o || !(an() || unterwegs())) return;
  fehler("");
  G.gewaehlt = o.textContent;
  try { await G.oeffnung.oeffne(o.value); } catch (e) { const f = fehlerText(e); fehler(`${f.titel} ${f.text}`); }
  await listeLaden();
}

// Der Mikro-Check misst alles neu; „Klatsch dreimal“ passt für Gesang und Instrument
async function pruefen() {
  fehler("");
  mikroAnlegen();
  await mikroCheck({ mikro: G.mik, part: { id: "einstellungen", kind: "clap" }, synth: SY, start: G.mik.offen ? 2 : 1 });
  G.gewaehlt = einstellungen.laden().label || "";   // im Mikro-Check hast du gesehen, welches läuft
  await listeLaden();
}

// ------------------------------------------------------------------ Kopieren
function textZeile() {
  const e = einstellungen.laden(), m = G.mik;
  const geraet = an() ? m.label : `${e.label || I.KEINS_GEMERKT} (Mikrofon aus)`;
  const diagnose = I.diagnoseZeile({ ua: navigator.userAgent, geraet, micRate: an() ? m.micRate : null, ausgabeRate: SY.ctx ? SY.ctx.sampleRate : null,
    eigenerKontext: an() && !!m.eigenerKontext, latenzS: e.latency ?? null, latenzGemessen: e.latencyGemessen, noise: e.noise, headphones: e.headphones });
  return I.alleZeile({ diagnose, e, technik: technikJetzt(), kammerton, stempel: seitenStempel() });
}

// ------------------------------------------------------------------ Start
$("startBtn").onclick = () => (an() || unterwegs() ? mikAus() : mikEin());
$("pruefBtn").onclick = () => pruefen();
$("geraet").onchange = () => wechseln();
$("kopfhoerer").querySelectorAll("button").forEach((b) => { b.onclick = () => { einstellungen.speichern({ headphones: b.dataset.v === "ja" }); zeichne(); }; });
$("kammer").querySelectorAll("button").forEach((b) => { if (KAMMERTOENE.includes(+b.dataset.v)) b.onclick = () => { setzeKammerton(+b.dataset.v); zeichne(); }; });
$("kopierBtn").onclick = async () => {
  const b = $("kopierBtn"), text = textZeile();
  P.schreibe("einstell", `kopiert: ${text}`);
  try { await navigator.clipboard.writeText(text); b.textContent = "kopiert ✓"; } catch { window.prompt("Zum Kopieren markieren:", text); }
  setTimeout(() => { b.textContent = "Kopieren"; }, 2000);
};
knopfAnbinden($("protBtn"));
if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener("devicechange", () => listeLaden());
// Von einer anderen Seite oder einem anderen Tab geändert: neu lesen
const neuLesen = () => {
  if (!an()) G.gewaehlt = einstellungen.laden().label || "";
  let hz = null; try { hz = localStorage.getItem("vk.kammerton"); } catch { /* ohne Speicher bleibt er */ }
  if (hz && +hz !== kammerton) setzeKammerton(hz);
  zeichne();
};
addEventListener("storage", neuLesen);
addEventListener("pageshow", (e) => { if (e.persisted) neuLesen(); });
addEventListener("pagehide", () => { if (G.mik) mikAus(); });   // auch, was erst geöffnet wird
listeLaden();
P.anbinden({ stempel: seitenStempel() });
