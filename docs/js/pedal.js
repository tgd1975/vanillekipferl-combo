// Fußpedal: welche Taste welche Aktion auslöst und wann sie nicht gilt (Konzept konzept/offen/pedal.md, Abschnitt 3).
// Das Pedal (AwesomeStudioPedal) ist für die Seite eine gewöhnliche Tastatur; hier steht nur die Zuordnung Taste → Aktion,
// reine Funktionen ohne Browser (Test: tests/pedal.test.mjs). Was eine Aktion auf der Seite tut, geben die Seiten selbst
// an (Übungsseite, Gesangstrainer); das Anzeigen des Hinweises und die Ereignisse stehen in pedalanzeige.js.

// Die Tasten. `knopf` und `pedal` stehen bei den vier Tasten des Pedals: `pedal` ist der Name in der Konfigurationsdatei
// docs/pedal/vanillekipferl-combo.json (SendCharAction, Schlüsselwörter der Pedal-Firmware); der Test prüft, dass die Datei
// genau diese Tasten enthält. Nur Tasten, die auf jedem System gleich ankommen (Bild auf/ab, Pos1, Ende), keine Buchstaben,
// Medien- oder F-Tasten. Die Leertaste sendet das Pedal nicht – sie bleibt an der Tastatur Start/Stopp.
// Belegung nach E-8 (Besitzer 2026-12-21): A zurück, B weiter, C Aufnehmen/Neustart (bzw. Abspielen), D „fertig“.
export const TASTEN = [
  { knopf: "A", taste: "PageUp",   pedal: "KEY_PAGE_UP",   aktion: "zurueck" },
  { knopf: "B", taste: "PageDown", pedal: "KEY_PAGE_DOWN", aktion: "weiter" },
  { knopf: "C", taste: "Home",     pedal: "KEY_HOME",      aktion: "neustart" },
  { knopf: "D", taste: "End",      pedal: "KEY_END",       aktion: "fertig" },
  { taste: " ", aktion: "startstopp" },   // nur Tastatur
];

// Was der Hinweis zeigt: Symbol und Wort je Ergebnis. „start“ und „stopp“ sind zwei Gesichter von „startstopp“,
// „unfertig“ das zweite von „fertig“, „nochmal“ das Gesicht von „zurueck“ im Gesangstrainer.
export const ANZEIGE = {
  zurueck:  { symbol: "⏮", wort: "zurück" },
  nochmal:  { symbol: "🔊", wort: "Ton nochmal" },
  neustart: { symbol: "↻", wort: "Neustart" },
  start:    { symbol: "▶", wort: "Start" },
  stopp:    { symbol: "■", wort: "Stopp" },
  weiter:   { symbol: "⏭", wort: "weiter" },
  fertig:   { symbol: "✓", wort: "fertig" },
  unfertig: { symbol: "☐", wort: "nicht fertig" },
};
// Das zeigt der Hinweis, wenn die Aktion gerade nicht geht (die Seite hat „false“ geantwortet)
const STANDARD = { zurueck: "zurueck", neustart: "neustart", startstopp: "start", weiter: "weiter", fertig: "fertig" };
export const NICHT_MOEGLICH = "geht gerade nicht";

const TAG_FELD = /^(INPUT|SELECT|TEXTAREA)$/;

// Die Taste eines Tastaturereignisses (`key`, `code`, Umschalttasten, `repeat`) → ihr Eintrag in TASTEN, sonst null.
// Mit Strg, Alt oder Meta gehört die Taste dem Browser (Strg+Pos1 …); Umschalt ebenso, dann ist es eine Auswahl.
// Gedrückthalten (`repeat`) zählt nicht – das Pedal sendet nie wiederholt, eine Tastatur wohl.
export function tasteVon(e) {
  if (!e || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.repeat) return null;
  const key = e.code === "Space" ? " " : e.key;
  return TASTEN.find((t) => t.taste === key) || null;
}

// Wann die Pedaltasten nicht gelten und die Taste ihre gewohnte Wirkung behält: in Eingabefeldern, Auswahllisten und Texten,
// solange ein Popup oder ein Dialog (Mikro-Check, Stimmgerät) offen ist.
// `ziel`: { tag, bearbeitbar } des Elements mit dem Fokus; `popupOffen`, `dialogOffen`: Wahrheitswerte.
export function gesperrt({ ziel = {}, popupOffen = false, dialogOffen = false } = {}) {
  return !!(popupOffen || dialogOffen || ziel.bearbeitbar || TAG_FELD.test(ziel.tag || ""));
}

// Eine Taste verarbeiten. `seite` hat je Aktion eine Funktion (zurueck, neustart, startstopp, weiter, fertig), die tut, was die
// Aktion auf dieser Seite bedeutet, und antwortet:
//   false                                  – geht gerade nicht (nichts geschehen),
//   true oder { aktion?, knopf? }          – geschehen; `aktion` benennt das Gesicht für den Hinweis (ANZEIGE), wenn es von der
//                                            Standardaktion abweicht (z. B. „stopp“), `knopf` ist die Id des Knopfs, der aufleuchtet.
// Fehlt die Funktion, geht die Aktion auf der Seite nicht. Steht dort `null`, gehört die Taste auf dieser Seite dem Browser
// (Bild auf/ab scrollen das Notenblatt ohne Stimme). Rückgabe null: die Taste ist nicht für uns (der Browser macht
// damit, was er will); sonst { taste, aktion, geht, anzeige, knopf } – und die Seite muss die Taste mit preventDefault
// abfangen (kein Scrollen, kein Auslösen des fokussierten Knopfs).
export function verarbeite(e, kontext, seite) {
  const taste = tasteVon(e);
  if (!taste || gesperrt(kontext)) return null;
  if (seite && seite[taste.aktion] === null) return null;
  const f = seite && seite[taste.aktion];
  const antwort = f ? f() : false;
  const geht = !!antwort;
  const gesicht = (geht && antwort.aktion) || STANDARD[taste.aktion];
  return { taste, aktion: taste.aktion, geht, anzeige: ANZEIGE[gesicht], knopf: geht && antwort.knopf ? antwort.knopf : null };
}

// Der Text des Hinweises ohne Gestaltung (für Vorleser und Tests): „▶ Start“, bei „geht nicht“ „⏮ zurück – geht gerade nicht“.
export function hinweisText(r) {
  const t = `${r.anzeige.symbol} ${r.anzeige.wort}`;
  return r.geht ? t : `${t} – ${NICHT_MOEGLICH}`;
}
