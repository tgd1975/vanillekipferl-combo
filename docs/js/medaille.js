// Medaille und Sprechblase im Browser (Konzept Abzeichen 5.1 und 5.2); die Rechnung steht in abzeichen.js, das Aussehen in ../medaille.css.
// Eine Medaille ist ein Knopf mit `aria-describedby` auf ihre Sprechblase. Die Blase öffnet bei Maus (Darüberfahren), Antippen und Tastaturfokus;
// ein zweites Tippen oder ein Tippen daneben schließt sie; es ist immer nur eine offen. Kein `title`-Tooltip.
import { abgleichen, medaillen, medailleText, istNeu, reihe, RANG_NAME, mitRang } from "./abzeichen.js?v=8cca7171";
import { ladeListe } from "./liste.js?v=8cca7171";
import { NOTENZEICHEN } from "./notenzeichen.js?v=8cca7171";
const VER = new URL(import.meta.url).search;   // der Stempel dieser Fassung, für die Liederliste

const neu = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };

/** Der Speicher des Geräts; ist er gesperrt, gibt es einen leeren (nichts geht kaputt). */
export function speicher() {
  try { localStorage.getItem("vk.abzeichen"); return localStorage; } catch { return { getItem: () => null, setItem: () => { throw new Error("gesperrt"); } }; }
}
/** Liederliste holen (Titel, Stimmen und Motive der Stücke); `basis`: Weg zu docs/ („“, „../“). Ohne Liste gibt es keine Medaillen für Stücke, der Rest bleibt. */
async function stueckListe(basis) {
  try { return await ladeListe(basis, VER); } catch { return { stuecke: [] }; }
}
/** Stand abgleichen (Nachträgliches, 7.3) und alle Medaillen holen. → { liste, stand, neu: [{ id, rang }] } */
export async function holeMedaillen(basis = "") {
  const sp = speicher(), { neu: n, ctx } = abgleichen(sp, new Date(), await stueckListe(basis));
  return { liste: medaillen(ctx), stand: ctx.stand, neu: n };
}

// ---------------------------------------------------------------- Sprechblase
let offen = null, angeheftet = false, zuTimer = 0;
export function schliesseBlase() {
  clearTimeout(zuTimer);
  if (offen) { offen.blase.hidden = true; offen = null; }
  angeheftet = false;
}
function zeige(w, anheften) {
  clearTimeout(zuTimer);
  if (offen && offen.w !== w) schliesseBlase();
  offen = { w, blase: w.querySelector(".blase") };
  angeheftet = anheften;
  const b = offen.blase;
  b.hidden = false; b.classList.remove("oben"); b.style.setProperty("--dx", "0px");
  // in den Bildschirm schieben (8px Rand) und über die Medaille, wenn unten kein Platz ist. Breite und Höhe vom Dokument, nicht `innerWidth`/`innerHeight`:
  // am Handy wachsen die mit, solange die noch nicht verschobene Blase rechts übersteht – dann stimmt weder die Breite noch die Höhe
  const breite = document.documentElement.clientWidth, hoehe = document.documentElement.clientHeight;
  let r = b.getBoundingClientRect();
  const dx = r.left < 8 ? 8 - r.left : r.right > breite - 8 ? breite - 8 - r.right : 0;
  if (dx) b.style.setProperty("--dx", `${Math.round(dx)}px`);
  if (r.bottom > hoehe - 8 && w.getBoundingClientRect().top > r.height + 20) b.classList.add("oben");
}

// Der Bassschlüssel als kleines SVG aus den Pfaden der Notenzeichen (Schrift: y nach oben, darum gespiegelt)
function bassZeichen() {
  const { d, box } = NOTENZEICHEN.bassschluessel, ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg"), pfad = document.createElementNS(ns, "path");
  svg.setAttribute("viewBox", `${box[0]} ${-box[3]} ${box[2] - box[0]} ${box[3] - box[1]}`); svg.setAttribute("class", "m-schluessel"); svg.setAttribute("focusable", "false");
  pfad.setAttribute("d", d); pfad.setAttribute("transform", "scale(1 -1)");
  svg.append(pfad);
  return svg;
}

let gezaehlt = 0;
/**
 * Die Medaille als Element: `<span class="mw">` mit Knopf und Blase. `neu`: Rang seit dem letzten Blick. `basis`: Weg zu docs/ („“, „../“) für den Link in der Blase.
 * `bild`: nur das Bild, ohne Knopf und Blase (für ein Feld, das selbst ein Knopf ist – die Übersicht der Sets im Notenlesetrainer); der Text steht dann am Feld.
 */
export function medailleEl(m, { neu: istNeuer = false, basis = "", ohneLink = false, bild = false } = {}) {
  const id = `blase-${++gezaehlt}`;
  const w = neu("span", `mw ${m.rang ? "r-" + m.rang : "offen"}`);
  const b = neu(bild ? "span" : "button", `medaille ${m.rang ? "" : "offen"}${istNeuer ? " neu" : ""}`.trim());
  if (!bild) {
    b.type = "button";
    b.setAttribute("aria-label", `${medailleText(m)}${istNeuer ? ", neu" : ""}`);
    b.setAttribute("aria-describedby", id);
  }
  const motiv = neu("span", "m-motiv", m.motiv); motiv.setAttribute("aria-hidden", "true");
  b.append(motiv);
  w.append(b);
  const bass = m.schluessel === "bass";   // eine Medaille im Bassschlüssel trägt vor dem Zeichen einen kleinen Bassschlüssel (kein Unicode-Zeichen: das fehlt auf vielen Handys)
  if (m.zeichen || bass) {
    const z = neu("span", `m-zeichen${bass ? " m-bass" : ""}`); z.setAttribute("aria-hidden", "true");
    if (bass) z.append(bassZeichen());
    if (m.zeichen) z.append(m.zeichen);
    w.append(z);
  }
  if (m.rang) {
    const p = neu("span", "m-punkte"); p.setAttribute("aria-hidden", "true");
    for (let i = 0; i < ({ bronze: 1, silber: 2, gold: 3 })[m.rang]; i++) p.append(neu("i"));
    w.append(p);
  }
  if (istNeuer) { const n = neu("span", "m-neu", "neu"); n.setAttribute("aria-hidden", "true"); w.append(n); }
  if (bild) { w.setAttribute("aria-hidden", "true"); return w; }
  const blase = neu("div", "blase"); blase.id = id; blase.hidden = true;
  blase.append(neu("b", null, m.blase.titel));
  for (const z of m.blase.zeilen) blase.append(neu("p", null, z));
  if (!m.blase.zeilen.length) blase.append(neu("p", null, "Noch kein Rang."));
  if (m.blase.link && !ohneLink) { const a = neu("a", null, `${m.blase.link.text} ›`); a.href = basis + m.blase.link.href; blase.append(a); }
  w.append(blase);
  // Maus: Darüberfahren öffnet, Wegfahren schließt (mit kurzer Frist, damit der Link in der Blase erreichbar bleibt); Antippen und Tastatur: Fokus öffnet, Tippen heftet an
  const mausZu = (e) => { if (e.pointerType === "mouse" && !angeheftet) { clearTimeout(zuTimer); zuTimer = setTimeout(schliesseBlase, 160); } };
  const mausAuf = (e) => { if (e.pointerType === "mouse") { clearTimeout(zuTimer); if (!offen || offen.w !== w) zeige(w, false); } };
  b.addEventListener("pointerenter", mausAuf); blase.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") clearTimeout(zuTimer); });
  b.addEventListener("pointerleave", mausZu); blase.addEventListener("pointerleave", mausZu);
  b.addEventListener("focus", () => { if (b.matches(":focus-visible") && (!offen || offen.w !== w)) zeige(w, false); });
  w.addEventListener("focusout", (e) => { if (offen && offen.w === w && !w.contains(e.relatedTarget)) schliesseBlase(); });
  b.addEventListener("click", () => { if (offen && offen.w === w && angeheftet) schliesseBlase(); else zeige(w, true); });
  return w;
}
// Ein Tippen daneben, Escape und eine Drehung des Geräts schließen die Blase (einmal für die Seite)
if (typeof document !== "undefined") {
  document.addEventListener("click", (e) => { if (offen && !offen.w.contains(e.target)) schliesseBlase(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && offen) schliesseBlase(); });
  addEventListener("resize", schliesseBlase);
}

/** Ein Feld der Liste: Name über der Medaille, darunter Rang mit Datum bzw. Fortschritt (E-6) */
export function feldEl(m, { neu: istNeuer = false, basis = "", name = true, ohneLink = false } = {}) {
  const li = neu("li", "abz-feld");
  li.append(medailleEl(m, { neu: istNeuer, basis, ohneLink }));
  if (name) li.append(neu("span", "abz-name", m.kurz));
  li.append(neu("span", `abz-unter${m.rang ? " da" : ""}`, m.unter));
  return li;
}

/**
 * Die Reihe der Startseite (6.1): Medaillen ohne Text, die zuletzt gestiegene links, so viele wie in eine Zeile passen, dahinter „alle ›“.
 * `host`: der Abschnitt (versteckt, bis ein Rang da ist) mit `.abz-reihe-liste`; `eintrag`: der Link in der Inhaltsangabe.
 */
export function reiheZeigen(host, eintrag, { liste, stand }) {
  const mit = reihe(liste), ziel = host.querySelector(".abz-reihe-liste");
  if (!mit.length) { host.hidden = true; if (eintrag) eintrag.hidden = true; return; }
  ziel.textContent = "";
  for (const m of mit) ziel.append(medailleEl(m, { neu: istNeu(m, stand.gesehen), basis: "" }));
  host.hidden = false; if (eintrag) eintrag.hidden = false;
  const passen = () => {
    const alle = [...ziel.children]; alle.forEach((x) => { x.hidden = false; });
    const oben = alle[0].offsetTop;
    alle.forEach((x) => { x.hidden = x.offsetTop > oben + 2; });
  };
  passen();
  addEventListener("resize", passen);
}
export { RANG_NAME, mitRang };
