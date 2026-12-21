// Lagentrainer: der aufklappbare Kasten „💡 Merkhilfe“ (Konzept konzept/erledigt/lagentrainer.md, Abschnitt 5a, E-16/E-17).
// Was gezeigt wird und wann, entscheidet ../js/merkhilfe.js (`kasten`); hier nur das Zeichnen. Der Kasten ist zugeklappt, wenn er
// erscheint, und während einer Frage nicht da (`hidden`: nicht sichtbar, nicht mit Tab oder Tippen erreichbar).
import * as M from "../js/merkhilfe.js?v=8b1cbedd";

function el(name, klasse, text) {
  const e = document.createElement(name);
  if (klasse) e.className = klasse;
  if (text != null) e.textContent = text;
  return e;
}

// Der Inhalt: Töne in <b>, alles per textContent (keine Zeichenfolge aus der Logik wird als HTML gelesen)
function zeichne(inhalt, mh, doppelt) {
  inhalt.replaceChildren();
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
}

export function merkhilfeKasten(box) {
  const inhalt = box.querySelector(".mh-inhalt"), pfeil = box.querySelector(".aendern");
  let gezeigt = null;     // für welche Lage, welche Namen und welche Stimmung der Inhalt gezeichnet ist
  const beschrifte = () => { pfeil.textContent = box.open ? "schließen" : "zeigen"; };
  box.addEventListener("toggle", beschrifte);
  return {
    // `phase`: die Phase der Runde (frage, pause, weiter, ende, bereit), `lage`: die gewählte Lage (oder „gemischt“),
    // `doppelt`: mit allen zwölf Tönen stehen die Töne mit Vorzeichen mit beiden Namen da; `stimmung`: die des gewählten Instruments (Vorgabe Gitarre)
    zeigen(phase, lage, doppelt = false, stimmung) {
      const z = M.kasten(phase, lage, stimmung);
      if (!z.sichtbar) { box.hidden = true; box.open = false; gezeigt = null; return; }
      const schluessel = `${lage}|${doppelt}|${stimmung ? stimmung.id : ""}`;
      if (gezeigt !== schluessel) { zeichne(inhalt, z.inhalt, doppelt); gezeigt = schluessel; box.open = z.offen; }   // eine andere Lage: neuer Inhalt, zugeklappt
      if (box.hidden) { box.open = z.offen; box.hidden = false; }
      beschrifte();
    },
  };
}
