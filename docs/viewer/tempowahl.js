// Popup „Tempo“ der Übungsseite, unterer Abschnitt: die Tempi des Lernpfads für dieses Stück einstellen (Rechnung und Speicher:
// ../js/tempi.js). Anzahl 1 bis 5, je Tempo eine Geschwindigkeit in Schlägen pro Minute, zurück zur Vorgabe. `geaendert` kommt nach
// jeder Änderung (die Übungsseite baut ihre Schritte neu), `groesser` danach, wenn sich die Zahl der Zeilen geändert hat.
import * as TP from "../js/tempi.js?v=2afdf495";
import { tempoBereich } from "../js/uebung.js?v=2afdf495";
import { lagenVon } from "../js/kurs.js?v=2afdf495";

const neu = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };

export function tempoWahl({ song, geaendert, groesser }) {
  const box = neu("div", "tempi-wahl"), bereich = tempoBereich(song.tempo);
  const kopf = neu("h3", "abst", "Tempi im Lernpfad");
  const info = neu("p", "leise", `Für alle ${lagenVon(song.parts) ? "Lagen" : "Stimmen"} dieses Stücks. Noten und PDF bleiben beim gedruckten Tempo.`);
  const zahl = neu("div", "zeile anzahl"), seg = neu("div", "seg"), wort = neu("span", null, "Anzahl");
  seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Anzahl der Tempi");
  const liste = neu("div", "tempi-liste"), vorgabe = neu("button", "klein tempi-vorgabe", "Zurück zur Vorgabe");
  vorgabe.type = "button";
  let tempi = TP.tempiVon(song), felder = [];

  const anzeigen = () => {
    for (const b of seg.children) { const an = +b.dataset.n === tempi.length; b.classList.toggle("an", an); b.setAttribute("aria-pressed", String(an)); }
    felder.forEach(({ regler, wert }, i) => { regler.value = tempi[i]; wert.textContent = tempi[i]; });
    vorgabe.disabled = TP.istVorgabe(tempi, song.tempo);
  };
  // eine Zeile je Tempo, vom langsamsten zum schnellsten
  const zeilen = () => {
    liste.textContent = "";
    felder = TP.arten(tempi.length).map((art, i) => {
      const name = TP.artName(art, tempi.length), zeile = neu("label", "zeile");
      const regler = neu("input"), wert = neu("b");
      Object.assign(regler, { type: "range", min: bereich.min, max: bereich.max, step: 1 });
      regler.setAttribute("aria-label", `Tempo „${name}“ in Schlägen pro Minute`);
      regler.addEventListener("input", () => setze(TP.mitTempo(tempi, i, +regler.value, song)));
      zeile.append(neu("span", "tname", name), regler, wert);
      liste.append(zeile);
      return { regler, wert };
    });
    anzeigen();
  };
  // Neue Tempi (null: Vorgabe): merken, anzeigen und – nur wenn sich wirklich etwas geändert hat – der Übungsseite sagen
  const setze = (t) => {
    const vorher = tempi;
    TP.speichere(song, t);
    tempi = t ?? TP.vorgabe(song.tempo);
    const andere = tempi.length !== vorher.length;
    if (andere) zeilen(); else anzeigen();
    if (andere || tempi.some((x, i) => x !== vorher[i])) { geaendert(); if (andere) groesser(); }
  };
  for (let n = 1; n <= TP.MAX; n++) {
    const b = neu("button", null, String(n));
    b.type = "button"; b.dataset.n = n;
    b.addEventListener("click", () => setze(TP.mitAnzahl(tempi, n, song)));
    seg.append(b);
  }
  vorgabe.addEventListener("click", () => setze(null));
  zahl.append(wort, seg);
  box.append(kopf, info, zahl, liste, vorgabe);
  zeilen();
  return box;
}
