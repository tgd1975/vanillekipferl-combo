// Wann eine Aufnahme der Übungsseite wirklich zu Ende ist. Nach dem Ende hört das Mikrofon bis zu NACHLAUF Sekunden weiter,
// solange noch etwas offen ist: wer zu spät kommt (oder wessen Verzögerung nicht stimmt), soll auch beim letzten Ton „zu
// spät“ lesen, nicht „fehlt“. Reine Funktionen: `stand` ist das Ergebnis der letzten Auswertung (bewerte), `letzter` die
// Song-Zeit des letzten Messpunkts, `to` das Ende des Laufs, `spw` Sekunden je Song-Einheit.
import { bisZumEndeGehoert } from "./bewertung.js?v=f369a737";

export const NACHLAUF = 1;   // Sekunden

export const endeGehoert = (stand, letzter, to, spw) => bisZumEndeGehoert(stand, letzter, to, spw);

// Offen ist nichts mehr, wenn die Messpunkte bis ans Ende da sind (sie hinken um die Verzögerung nach, sonst bliebe eine
// Pause am Ende „nicht gewertet“), die Aufnahme nicht verschoben bewertet wird und jede Note der letzten Sekunde ihren Ton hat.
export const offen = (stand, letzter, to, spw) => !endeGehoert(stand, letzter, to, spw) || stand.verschoben !== 0 ||
  stand.noten.some((x) => x.n.t + x.n.d > to - 1 / spw && (x.urteil === "fehlt" || x.ton === "falsch"));

/* Am Ende noch einmal auswerten? Einmal bis ganz ans Ende (`standBis`: bis dahin ging die letzte Auswertung) – und noch
 * einmal, wenn seither die Messpunkte bis ans Ende gekommen sind (aus dem Worker kommen sie stoßweise): sonst schlösse der
 * Nachlauf nach einem Stand, der den Schluss noch nicht kennt. */
export const nachholen = (stand, standBis, standLetzter, letzter, to, spw) =>
  !(standBis >= to - 1e-9) || (endeGehoert(stand, letzter, to, spw) && !bisZumEndeGehoert(stand, standLetzter, to, spw));
