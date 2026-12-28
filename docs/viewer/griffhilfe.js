// Übungsseite einer Lagenübung (Stimme `lage<n>`): der aufklappbare Kasten „💡 Griffhilfe“ – das Griffbrett der Lage mit den
// Tönen dieses Lieds und darunter bzw. daneben die Tabelle Ton / Saite / Bund / Finger, wie Seite 2 des PDFs. Die Griffe
// stehen in den Trainer-Daten (`grips` je Stimme: tools/lied.py liest sie aus den Griffzeilen von notensatz.ly); ohne sie
// (Daten von früher) gibt es keinen Kasten. Aussehen und Bedienung wie die Merkhilfe im Lagentrainer (../lagen/merkhilfe.css),
// dazu lagenhilfe.css. Gezeichnet wird das Brett wie dort mit brett.js, erst wenn der Kasten offen ist.
import { brettSvg, key } from "../lagen/brett.js?v=ca9e9312";
import * as G from "../js/griffbrett.js?v=ca9e9312";
import { noteName } from "../js/bewertung.js?v=ca9e9312";
import { lageAus } from "../js/hals.js?v=ca9e9312";

export const ERKLAERUNG = "Die 1. Saite ist die hohe E-Saite. Finger 1 ist der Zeigefinger, Finger 4 der kleine Finger.";
// flaches Fenster (Handy quer): die Saiten rücken zusammen
const FLACH = () => matchMedia("(max-height: 500px)").matches;

function el(name, klasse, text) {
  const e = document.createElement(name);
  if (klasse) e.className = klasse;
  if (text != null) e.textContent = text;
  return e;
}

function tabelle(griffe) {
  const t = el("table", "gh-tab"), koerper = el("tbody");
  for (const [kopf, wert] of [["Ton", (g) => noteName(g.m)], ["Saite", (g) => g.s], ["Bund", (g) => g.f], ["Finger", (g) => g.finger]]) {
    const zeile = el("tr"), th = el("th", null, kopf);
    th.scope = "row";
    zeile.append(th, ...griffe.map((g) => el("td", null, String(wert(g)))));
    koerper.append(zeile);
  }
  t.append(koerper);
  return t;
}

/** Den Kasten in `platz` (die Zeile unter der Kopfleiste) setzen; `part`: die Stimme aus den Trainer-Daten. */
export function griffhilfe(platz, part) {
  const lage = lageAus(part.id), griffe = part.grips;
  if (lage === null || !griffe || !griffe.length) return;
  const box = el("details", "merkhilfe griffhilfe"), kopf = el("summary"), pfeil = el("span", "aendern"), wort = el("span", "wort", "zeigen");
  pfeil.setAttribute("aria-hidden", "true");
  pfeil.append(wort);
  kopf.append(el("span", "mh-titel", "💡 Griffhilfe"), pfeil);
  const inhalt = el("div", "mh-inhalt"), teile = el("div", "gh-teile"), brett = el("div", "gh-brett griffbrett");
  teile.append(brett, tabelle(griffe));
  inhalt.append(el("p", "mh-kopf", `Das Griffbrett der ${G.lageName(lage)}`), teile, el("p", "mh-unter", ERKLAERUNG));
  box.append(kopf, inhalt);
  platz.append(box);

  const marken = new Map(griffe.map((g) => [key({ saite: g.s, bund: g.f }), { art: "merk", text: noteName(g.m) }]));
  const weit = griffe.map((g) => g.f);   // eine Streckung über die Lage hinaus bleibt sichtbar
  let gezeichnet = "";
  const zeichne = () => {
    if (!box.open) return;
    const breite = Math.floor(brett.getBoundingClientRect().width), zeile = FLACH() ? 22 : 28;
    if (!breite || gezeichnet === `${breite}|${zeile}`) return;
    gezeichnet = `${breite}|${zeile}`;
    brett.innerHTML = brettSvg({ lage, breite, zeile, marken, weit, zelleMax: 72, beschreibung: "Gitarre", zusatz: ", die Töne dieses Lieds beschriftet" });
  };
  box.addEventListener("toggle", () => { wort.textContent = box.open ? "schließen" : "zeigen"; zeichne(); });
  new ResizeObserver(zeichne).observe(brett);
}
