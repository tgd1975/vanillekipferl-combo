// Lagentrainer: der aufklappbare Kasten „💡 Merkhilfe“ (Konzept konzept/offen/lagentrainer.md, Abschnitt 5a, E-16/E-17).
// Was gezeigt wird und wann, entscheidet ../js/merkhilfe.js (`kasten`); hier nur das Zeichnen. Der Kasten ist zugeklappt, wenn er
// erscheint, und während einer Frage nicht da (`hidden`: nicht sichtbar, nicht mit Tab oder Tippen erreichbar).
import * as M from "../js/merkhilfe.js?v=0ed0da91";

function el(name, klasse, text) {
  const e = document.createElement(name);
  if (klasse) e.className = klasse;
  if (text != null) e.textContent = text;
  return e;
}

// Der Inhalt: Töne in <b>, alles per textContent (keine Zeichenfolge aus der Logik wird als HTML gelesen)
function zeichne(inhalt, mh) {
  inhalt.replaceChildren();
  const dieses = el("p", "mh-kopf", `${mh.dieseLage.titel} · ${mh.name}`);
  dieses.append(" ", el("small", null, `(${mh.dieseLage.hinweis})`));
  const liste1 = el("ul", "mh-liste");
  for (const z of mh.dieseLage.zeilen) {
    const li = el("li");
    const teile = M.zeileTeile(z);
    li.append(`${teile.vorsatz} `, el("b", "mh-toene", teile.toene), teile.schluss);
    liste1.append(li);
  }
  const jede = el("p", "mh-kopf", mh.jedeLage.titel);
  const liste2 = el("ul", "mh-liste");
  for (const r of mh.jedeLage.regeln) {
    const li = el("li");
    li.append(el("b", null, `${r.kopf}:`), ` ${r.text}`);
    liste2.append(li);
  }
  inhalt.append(dieses, liste1, jede, liste2);
}

export function merkhilfeKasten(box) {
  const inhalt = box.querySelector(".mh-inhalt"), pfeil = box.querySelector(".aendern");
  let gezeigt = null;     // für welche Lage der Inhalt gezeichnet ist
  const beschrifte = () => { pfeil.textContent = box.open ? "schließen" : "zeigen"; };
  box.addEventListener("toggle", beschrifte);
  return {
    // `phase`: die Phase der Runde (frage, pause, weiter, ende, bereit), `lage`: die gewählte Lage
    zeigen(phase, lage) {
      const z = M.kasten(phase, lage);
      if (!z.sichtbar) { box.hidden = true; box.open = false; gezeigt = null; return; }
      if (gezeigt !== lage) { zeichne(inhalt, z.inhalt); gezeigt = lage; box.open = z.offen; }   // eine andere Lage: neuer Inhalt, zugeklappt
      if (box.hidden) { box.open = z.offen; box.hidden = false; }
      beschrifte();
    },
  };
}
