// Der Einführungsfilm (Konzept einfuehrungsfilm.md, Abschnitt 6): gemerkt wird nur, dass Teil 1 („die drei Tipps“)
// gesehen oder die Karte auf der Startseite weggetippt ist – unter `vk.film`, je Gerät und Browser.
export const FILM = "vk.film";

/** Karte weg? Teil 1 gesehen oder mit ✕ weggetippt. Ist der Speicher gesperrt, bleibt sie stehen. */
export function filmGesehen() {
  try { return localStorage.getItem(FILM) !== null; } catch { return false; }
}

export function filmMerken() {
  try { localStorage.setItem(FILM, "1"); } catch { /* Speicher gesperrt: dann eben nicht gemerkt */ }
}

/* Ist Teil 1 gesehen? `gespielt` sind die wirklich abgespielten Abschnitte (video.played), `ende` das Ende von Teil 1 und
 * `jetzt` die Stelle im Film (alles in Sekunden). Ja, sobald der Film dort angekommen ist und davor mindestens die Hälfte
 * lief – wer nur nach hinten spult, hat ihn nicht gesehen. */
export function teil1Gesehen(gespielt, ende, jetzt) {
  if (!(ende > 0) || jetzt < ende) return false;
  let sekunden = 0;
  for (let i = 0; i < gespielt.length; i++) sekunden += Math.max(0, Math.min(gespielt.end(i), ende) - gespielt.start(i));
  return sekunden >= ende / 2;
}
