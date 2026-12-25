// Lagentrainer: der aufklappbare Kasten „💡 Merkhilfe“ (Konzept konzept/erledigt/lagentrainer.md, Abschnitt 5a, E-16/E-17).
// Was gezeigt wird und wann, entscheidet ../js/merkhilfe.js (`kasten`); hier nur das Zeichnen. Der Kasten ist zugeklappt, wenn er
// erscheint, und während einer Frage nicht da (`hidden`: nicht sichtbar, nicht mit Tab oder Tippen erreichbar).
import * as M from "../js/merkhilfe.js?v=fb842167";
import * as G from "../js/griffbrett.js?v=fb842167";
import { brettSvg, key } from "./brett.js?v=fb842167";

// Das beschriftete Griffbrett der Lage (E-33): dieselbe Zeichenfunktion wie das Spielbrett (brett.js), an jeder Stelle der Tonname – alle zwölf Töne,
// die Stammtöne kräftig, die Töne mit Vorzeichen blass (mit dem Namen, den die Seite sonst zuerst zeigt: Kreuz und B). Das Brett steht nur im Kasten, und der
// ist während einer Frage nicht da – das Brett verrät also nie die Lösung.
const INSTRUMENT_TEXT = { gitarre: "Gitarre", "e-bass": "E-Bass", "uke-high": "Ukulele (hohes g)", "uke-low": "Ukulele (low G)" };
export function merkBrett(lage, stimmung, breite) {
  const marken = new Map();
  for (const s of G.stellen(lage, stimmung)) { const k = G.tonAn(s, stimmung); marken.set(key(s), { art: G.istStammton(k) ? "merk" : "merkvz", text: G.tonName(k) }); }
  return brettSvg({ lage, stimmung, breite, zeile: stimmung.saiten.length === 6 ? 28 : 34, zelleMax: 72, marken, beschreibung: INSTRUMENT_TEXT[stimmung.id] ?? "", zusatz: ", alle Töne beschriftet" });
}
// Die Töne mit Vorzeichen und ihre beiden Namen, aus der Logik (G.tonText), für die Zeile unter dem Brett
export const vorzeichenText = () => G.ALLE_TOENE.filter((k) => !G.istStammton(k)).map((k) => G.tonText(k)).join(", ");

function el(name, klasse, text) {
  const e = document.createElement(name);
  if (klasse) e.className = klasse;
  if (text != null) e.textContent = text;
  return e;
}

// Der Inhalt: Töne in <b>, alles per textContent (keine Zeichenfolge aus der Logik wird als HTML gelesen)
function zeichne(inhalt, mh, doppelt) {
  inhalt.replaceChildren();
  brett = null;
  if (mh.dieseLage) {   // bei „gemischt“ gibt es keine eigene Lage: nur die Regeln für jede Lage
    const dieses = el("p", "mh-kopf", `${mh.dieseLage.titel} · ${mh.name}`);
    dieses.append(" ", el("small", null, `(${mh.dieseLage.hinweis})`));
    const liste1 = el("ul", "mh-liste");
    for (const z of mh.dieseLage.zeilen) {
      const li = el("li");
      const teile = M.zeileTeile(z, doppelt);
      li.append(`${teile.vorsatz} `, el("b", "mh-toene", teile.toene), teile.schluss);
      liste1.append(li);
    }
    inhalt.append(dieses, liste1);
  }
  const jede = el("p", "mh-kopf", mh.jedeLage.titel);
  const liste2 = el("ul", "mh-liste");
  for (const r of mh.jedeLage.regeln) {
    const li = el("li");
    li.append(el("b", null, `${r.kopf}:`), ` ${r.text}`);
    liste2.append(li);
  }
  inhalt.append(jede, liste2);
  if (mh.dieseLage) {   // das beschriftete Brett dieser Lage zuletzt; gezeichnet wird, sobald der Kasten offen ist und seine Breite feststeht (zeichneBrett)
    const feld = el("div", "mh-brett griffbrett"), unter = el("p", "mh-unter", `Kräftig: die Stammtöne. Blass: die Töne mit Vorzeichen – ${vorzeichenText()}.`);
    brett = { feld, lage: mh.lage, breite: 0 };
    inhalt.append(el("p", "mh-kopf", `Das Griffbrett der ${mh.name}`), feld, unter);
  }
}
let brett = null;   // das Brett im Inhalt: { feld, lage, stimmung }
export function zeichneBrett(stimmung) {
  if (!brett) return;
  const breite = Math.floor(brett.feld.getBoundingClientRect().width);
  if (!breite || breite === brett.breite) return;   // zugeklappt (keine Breite) oder schon in dieser Breite gezeichnet
  brett.breite = breite;
  brett.feld.innerHTML = merkBrett(brett.lage, stimmung, breite);
}

export function merkhilfeKasten(box) {
  const inhalt = box.querySelector(".mh-inhalt"), pfeil = box.querySelector(".aendern");
  let gezeigt = null;     // für welche Lage, welche Namen und welche Stimmung der Inhalt gezeichnet ist
  let aktuell = G.GITARRE;   // die Stimmung des gezeichneten Inhalts (für das Brett)
  const beschrifte = () => { pfeil.textContent = box.open ? "schließen" : "zeigen"; };
  box.addEventListener("toggle", () => { beschrifte(); if (box.open) zeichneBrett(aktuell); });
  new ResizeObserver(() => { if (box.open) zeichneBrett(aktuell); }).observe(inhalt);
  return {
    // `phase`: die Phase der Runde (frage, pause, weiter, ende, bereit), `lage`: die gewählte Lage (oder „gemischt“),
    // `doppelt`: mit allen zwölf Tönen stehen die Töne mit Vorzeichen mit beiden Namen da; `stimmung`: die des gewählten Instruments (Vorgabe Gitarre)
    zeigen(phase, lage, doppelt = false, stimmung) {
      const z = M.kasten(phase, lage, stimmung);
      if (!z.sichtbar) { box.hidden = true; box.open = false; gezeigt = null; return; }
      const schluessel = `${lage}|${doppelt}|${stimmung ? stimmung.id : ""}`;
      if (gezeigt !== schluessel) { aktuell = stimmung ?? G.GITARRE; zeichne(inhalt, z.inhalt, doppelt); gezeigt = schluessel; box.open = z.offen; if (box.open) zeichneBrett(aktuell); }   // eine andere Lage: neuer Inhalt, zugeklappt
      if (box.hidden) { box.open = z.offen; box.hidden = false; }
      beschrifte();
    },
  };
}
