// Fußpedal auf der Seite: hört auf die Tasten (js/pedal.js sagt, welche und wann), fängt sie ab und zeigt je Druck
// kurz, was ausgelöst wurde – der Knopf leuchtet auf, unten in der Mitte steht etwa eine Sekunde ein kleiner Hinweis
// („▶ Start“, „⏮ zurück – geht gerade nicht“). Stil in ../pedal.css. Konzept konzept/offen/pedal.md, Abschnitt 4.
import { verarbeite } from "./pedal.js?v=c1818d1e";

const HINWEIS_MS = 1000, LEUCHT_MS = 450;

// `seite`: je Aktion eine Funktion (siehe verarbeite in pedal.js); jede Seite ruft das genau einmal.
export function pedalAnbinden(seite) {
  const hin = document.createElement("div");
  hin.className = "pedal-hinweis"; hin.setAttribute("role", "status");
  document.body.appendChild(hin);
  let weg = 0, aus = 0, knopf = null, leerGefangen = false;

  const kontext = () => {
    const a = document.activeElement;
    return {
      ziel: { tag: a && a.tagName, bearbeitbar: !!(a && a.isContentEditable) },
      popupOffen: !!document.querySelector(".pop:not([hidden])"),
      dialogOffen: !!document.querySelector("dialog[open]"),
    };
  };

  function zeigen(r) {
    const teile = [["p-sym", r.anzeige.symbol, true], ["p-wort", r.anzeige.wort]];
    if (!r.geht) teile.push(["p-nein", "– geht gerade nicht"]);
    hin.replaceChildren(...teile.map(([klasse, text, still]) => {
      const s = document.createElement("span"); s.className = klasse; s.textContent = `${text} `;   // Leerraum für Vorleser
      if (still) s.setAttribute("aria-hidden", "true");
      return s;
    }));
    hin.className = `pedal-hinweis sichtbar${r.geht ? "" : " nein"}`;
    clearTimeout(weg); weg = setTimeout(() => { hin.className = "pedal-hinweis"; }, HINWEIS_MS);
    if (knopf) knopf.classList.remove("pedal-an");
    knopf = r.knopf ? document.getElementById(r.knopf) : null;
    if (knopf) {
      knopf.classList.add("pedal-an");
      clearTimeout(aus); aus = setTimeout(() => { knopf.classList.remove("pedal-an"); }, LEUCHT_MS);
    }
  }

  document.addEventListener("keydown", (e) => {
    const r = verarbeite(e, kontext(), seite);
    if (!r) return;
    // Kein Scrollen (Bild auf/ab, Pos1, Ende) und kein Auslösen des Knopfs oder Links mit dem Fokus (Leertaste)
    e.preventDefault();
    if (r.taste.taste === " ") leerGefangen = true;
    zeigen(r);
  });
  // Ein fokussierter Knopf klickt bei der Leertaste erst beim Loslassen: auch das verhindern
  document.addEventListener("keyup", (e) => {
    if (leerGefangen && (e.key === " " || e.code === "Space")) { e.preventDefault(); leerGefangen = false; }
  });
  return { zeigen };
}
