// Der Block zum Einführungsfilm auf der Startseite (Konzept einfuehrungsfilm.md, Abschnitt 6): gemerkt wird nur, dass
// jemand „Nicht mehr anzeigen“ angekreuzt hat – unter `vk.film`, je Gerät und Browser. Der frühere Wert „1“ (Film gesehen
// oder mit ✕ weggetippt) zählt nicht mehr: damit erscheint der Block wieder.
export const FILM = "vk.film";
const AUS = "aus";

/** Block ausgeblendet? Ist der Speicher gesperrt, bleibt er stehen. */
export function filmAusgeblendet() {
  try { return localStorage.getItem(FILM) === AUS; } catch { return false; }
}

/** `aus`: merken bzw. vergessen. Gibt zurück, ob es geklappt hat (false bei gesperrtem Speicher). */
export function filmAusblenden(aus) {
  try {
    if (aus) localStorage.setItem(FILM, AUS); else localStorage.removeItem(FILM);
    return true;
  } catch { return false; }
}
