// „Ton für Ton“ auf der Übungsseite (Lagenstücke, TD-140): Üben ohne Tempo und ohne Einzählen. Wann ein Ton richtig war, sagt der
// Kern (../js/tonfuerton.js); hier stehen das Umschalten der Erkennung, der Zähler über dem Blatt, die Zusammenfassung und die
// Zeilen fürs Protokoll. viewer.js reicht nur durch: Messpunkte hinein, Strich und Blatt, „geschafft“ eintragen.
// Zugehört wird nur in einem Schritt mit `tonfuerton` (kurs.js) und nie, während der Trainer aus dem Lautsprecher klingt.
import { neuesTonFuerTon, anschlaege, erkennerOptionen } from "../js/tonfuerton.js?v=40144484";
import { noteName } from "../js/bewertung.js?v=40144484";
import { protokoll as P } from "../js/protokoll.js?v=40144484";
import * as U from "../js/uebung.js?v=40144484";

const NACHHALL = 0.6;   // s: so lange nach dem letzten Ton aus dem Lautsprecher zählt nichts
export const AUSFALL = "Das Mikrofon ist ausgefallen und verbindet sich neu – Stelle und Zähler bleiben.";
export const AUFGEGEBEN = "Das Mikrofon ist ausgefallen – „Ton für Ton“ ist beendet, nichts eingetragen. Mit ⏺ oder Pedal C neu anfangen.";

const falsche = (n) => (n === 1 ? "falscher Ton" : "falsche Töne");
const tonName = (toene) => toene.map(noteName).join(" + ");

/**
 * `zaehler`, `ergebnis`: die beiden Kästen im Kopfbereich. lage(): { song, part, schritt, frei }. jetzt(): Audio-Uhr (s).
 * stumm(): klingt gerade der Trainer, oder ist ein Dialog offen? springe(t, neu): Strich auf die Zeit t, das Blatt rückt bei
 * einer neuen Zeile mit (`neu`: auf jeden Fall). stelle(t): Strich dorthin, ohne zu rollen. verbinden(): die Erkennung neu
 * anschließen. angeschlossen(): läuft sie? geaendert(): Zuhören begonnen oder zu Ende, der Kopf ist anders hoch.
 * geschafft(): den Schritt als geschafft eintragen.
 */
export function tonFuerTonSeite({ zaehler, ergebnis, lage, jetzt, stumm, springe, stelle, verbinden, angeschlossen, geaendert, geschafft }) {
  const [zahl, wort, wo] = [".tz-zahl", ".tz-wort", ".tz-note"].map((s) => zaehler.querySelector(s));
  let lauf = null;              // während des Zuhörens: { song, folge, kern, from, seit (ms), gehoert: falsche Töne der Note }
  let mitTon = false;           // ist die Erkennung gerade so angeschlossen, wie „Ton für Ton“ sie braucht?
  let stumBis = 0;              // Messpunkte davor (Audio-Uhr) zählen nicht

  const aktiv = () => { const { schritt, frei } = lage(); return !frei && !!schritt?.tonfuerton; };
  const takt = (t) => U.taktName(U.taktNr(lauf.song, t));

  function zeigen(s) {
    zahl.textContent = s.falsch;
    wort.textContent = falsche(s.falsch);
    wo.textContent = `Note ${s.stelle + 1} von ${s.anzahl}`;
    zaehler.classList.toggle("daneben", s.falsch > 0);
  }
  function vonVorn() {
    lauf.seit = performance.now(); lauf.gehoert = [];
    zeigen(lauf.kern.zuruecksetzen());
    springe(lauf.folge[0].t, true);
  }
  function schluss() {
    lauf = null;
    zaehler.hidden = true;
    meldungWeg();
  }
  // Hinweis in der Ergebniszeile; er bleibt stehen (auch vom Spielplatz aus lesbar), bis er überholt ist
  function melde(text) {
    ergebnis.className = "zusammenfassung bad"; delete ergebnis.dataset.ergebnis;
    ergebnis.textContent = text; ergebnis.hidden = false;
    P.schreibe("ton", `Hinweis: ${text}`);
    geaendert();
  }
  function meldungWeg() {
    if (ergebnis.textContent !== AUSFALL) return false;
    ergebnis.hidden = true; ergebnis.textContent = ""; ergebnis.className = "zusammenfassung";
    return true;
  }
  function fertig(z) {
    const { song, folge, from } = lauf, ende = folge[folge.length - 1].t;
    const schwer = z.falsch.indexOf(Math.max(...z.falsch));
    const kurz = `${z.noten} Noten, ${z.gleichRichtig === z.noten ? "alle gleich richtig" : `${z.gleichRichtig} gleich richtig, ${z.falschGesamt} ${falsche(z.falschGesamt)}`}`;
    const schwerste = z.falschGesamt
      ? `Schwierigste Note: ${tonName(folge[schwer].toene)} in ${U.taktName(U.taktNr(song, folge[schwer].t))} (${z.falsch[schwer]} ${falsche(z.falsch[schwer])})` : "";
    schluss();
    geschafft();
    ergebnis.className = "zusammenfassung"; ergebnis.dataset.ergebnis = "";
    ergebnis.textContent = `✓ Ton für Ton geschafft: ${kurz}.`;
    if (schwerste) { const p = document.createElement("p"); p.className = "werte"; p.textContent = schwerste; ergebnis.append(p); }
    ergebnis.hidden = false;
    P.schreibe("ton", `Ton für Ton fertig: ${kurz}${schwerste ? `. ${schwerste}` : ""}`);
    springe(ende, false);
    geaendert();
    stelle(from);   // ▶ und ein neuer Versuch beginnen wieder vorn; das Blatt bleibt, wo es ist
  }

  return {
    aktiv,
    hoert: () => !!lauf,
    /** Zusätze für die Erkennung (erkennung.neu), in einem anderen Schritt null. */
    optionen(rauschen) {
      mitTon = aktiv();
      return mitTon ? erkennerOptionen(rauschen) : null;
    },
    /** Nach jedem Wechsel des Schritts: passt die angeschlossene Erkennung noch? */
    angleichen() {
      if (angeschlossen() && aktiv() !== mitTon) verbinden();
    },
    beginnen() {
      const { song, part, schritt } = lage();
      const folge = anschlaege(part, schritt.from, schritt.to);
      if (!folge.length) return;
      lauf = { song, folge, kern: neuesTonFuerTon(folge), from: schritt.from, seit: 0, gehoert: [] };
      if (stumBis > jetzt() + NACHHALL) stumBis = 0;   // eine neue Audio-Uhr (größerer Tonpuffer)
      ergebnis.hidden = true; zaehler.hidden = false;
      P.schreibe("ton", `Ton für Ton: Start, Stück ${song.id}, Stimme ${part.id}, ${folge.length} Noten`);
      zeigen(lauf.kern.stand());
      geaendert();
      vonVorn();
    },
    /** Pedal C während des Zuhörens: zurück zur ersten Note, alle Zähler auf 0. */
    zuruecksetzen() {
      if (!lauf) return;
      P.schreibe("ton", "Ton für Ton: von vorn");
      vonVorn();
    },
    /** Vorzeitig aufhören: nichts wird eingetragen. */
    beenden(wie) {
      if (!lauf) return;
      const { from, kern, folge } = lauf;
      P.schreibe("ton", `Ton für Ton: beendet bei Note ${kern.stand().stelle + 1}/${folge.length} (${wie}), nichts eingetragen`);
      schluss();
      stelle(from);
      geaendert();
    },
    /** Ereignisse des Mikrofons (js/mikro.js, onEreignis): Stelle und Zähler bleiben, solange es sich neu verbindet. */
    mikro(art) {
      if (!lauf) return;
      if (art === "verloren") melde(AUSFALL);
      else if (art === "wieder") { if (meldungWeg()) geaendert(); }
      else if (art === "aufgegeben") { this.beenden("Mikrofon ausgefallen"); melde(AUFGEGEBEN); }
    },
    /** Strich und Blatt wieder auf die erwartete Note (nach dem Mikro-Check). */
    zeigen() {
      if (lauf) springe(lauf.kern.stand().note.t, true);
    },
    /** Der Trainer hat gerade etwas abgespielt: sein Nachklang zählt nicht. */
    klang() {
      stumBis = jetzt() + NACHHALL;
    },
    hoere(f) {
      if (!lauf) return;
      if (stumm()) stumBis = f.t + NACHHALL;
      if (f.t < stumBis && stumBis - f.t < 2) return;
      const s = lauf.kern.hoere(f);
      if (s.neuFalsch) { lauf.gehoert.push(s.falscherTon); zeigen(s); }
      if (!s.erreicht) return;
      const note = lauf.folge[s.stelle - 1];
      P.schreibe("ton", `Note ${s.stelle}/${s.anzahl} (${takt(note.t)}): erwartet ${tonName(note.toene)}, ` +
        `falsch gehört ${lauf.gehoert.length ? lauf.gehoert.map(noteName).join(" ") : "–"}, Wartezeit ${((performance.now() - lauf.seit) / 1000).toFixed(1)} s`);
      lauf.gehoert = []; lauf.seit = performance.now();
      if (s.fertig) { fertig(s.zusammenfassung); return; }
      springe(s.note.t, false);
      zeigen(s);
    },
  };
}
