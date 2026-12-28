// Abspielen im Viewer: welche Spuren wirklich klingen und welche Töne angelegt werden – reine Funktionen ohne Browser.
// Jeder Ton kostet im Synthesizer (synth.js) zwei bis drei Oszillatoren, Gains und ein Filter; auf einem Mittelklasse-Handy
// stotterte „Alt 1“, weil auch die stummen Stimmen (Lautstärke 0) voll gerechnet wurden. Darum legt `anlegen` Töne einer
// Gruppe, die gerade nicht zu hören ist, gar nicht erst an.

export const GRUPPEN = ["leit", "begleitung", "bass", "andere"];

// Ohne Kopfhörer klingt beim Aufnehmen nichts mit (höchstens das Metronom): sonst hört das Mikrofon die Begleitung statt des
// Spielers. Ohne gewählte Stimme (Noten-Viewer, Gesamtpartitur) gibt es keine Leitstimme.
const STILL = { leit: 0, begleitung: 0, bass: 0, andere: 0 };
export const METRO_LAUTSTAERKE = 0.7;

// Die Lautstärke je Gruppe, wie sie gerade am Ausgang steht: { leit, begleitung, bass, andere, metro, aufn }
export function wirksameSpuren({ art, kopfhoerer, spuren, aufnMetro, hatStimme, aufnSpur }) {
  const s = art === "rec" && !kopfhoerer ? { ...STILL, metro: aufnMetro } : spuren;
  const w = {};
  for (const k of GRUPPEN) w[k] = hatStimme || k !== "leit" ? s[k] : 0;
  w.metro = s.metro ? METRO_LAUTSTAERKE : 0;
  w.aufn = art === "play" ? aufnSpur : 0;
  return w;
}

// Wie lange ein Ton nach seinem Beginn und seiner Dauer noch Knoten im Graphen hält (Ausklang, Stopp der Oszillatoren)
export const AUSKLANG = 0.3;

// Legt alle gesammelten Ereignisse an, die vor `bis` beginnen (Sekunden der Audio-Uhr). Ein Ereignis ist
// { w, f, k?, d? }: Beginn, Anlegen, Gruppe (nur bei Tönen und Metronom; ohne `k` wird immer angelegt, so die Einzählklicks)
// und Dauer. Ist die Gruppe in `L.wirk` gerade stumm, wird nichts angelegt. Mitgeführt in L: ei (nächstes Ereignis),
// angelegt, uebersprungen, offen (Beginn und Ende der angelegten Töne, bis sie ausgeklungen sind), spitze (höchste Zahl gleichzeitig
// klingender Töne: angelegt, schon begonnen – `jetzt` ≥ Beginn – und noch nicht ausgeklungen; die bis zu 2 s im Voraus angelegten zählen nicht).
export function anlegen(L, bis, jetzt) {
  while (L.ei < L.ev.length && L.ev[L.ei].w < bis) {
    const e = L.ev[L.ei++];
    if (e.k && !(L.wirk && L.wirk[e.k] > 0)) { L.uebersprungen = (L.uebersprungen || 0) + 1; continue; }
    e.f();
    if (e.d !== undefined) { (L.offen ||= []).push({ w: e.w, ende: e.w + e.d + AUSKLANG }); L.angelegt = (L.angelegt || 0) + 1; }
  }
  if (L.offen) {
    L.offen = L.offen.filter((o) => o.ende > jetzt);
    L.spitze = Math.max(L.spitze || 0, L.offen.filter((o) => o.w <= jetzt).length);
  }
  return L.ei >= L.ev.length;
}

// Ein Bild der Anzeige (requestAnimationFrame): lange Lücken zwischen zwei Bildern zählen. `versteckt`: im Hintergrund ruht
// die Anzeige, die Lücke danach ist kein Ruckeln.
export const LANGES_BILD_MS = 50;
export function bildGezaehlt(L, jetztMs, versteckt = false) {
  if (versteckt) { L.bildZeit = 0; return; }
  if (L.bildZeit) {
    const d = jetztMs - L.bildZeit;
    L.bilder = (L.bilder || 0) + 1;
    if (d > LANGES_BILD_MS) { L.langeBilder = (L.langeBilder || 0) + 1; L.groessteLuecke = Math.max(L.groessteLuecke || 0, d); }
  }
  L.bildZeit = jetztMs;
}

// Zähler der Audio-Ausgabe (AudioContext.playbackStats, nur wo der Browser sie kennt): Stand beim Start merken …
export function ausgabeStand(ctx) {
  const s = ctx && ctx.playbackStats;
  if (!s || typeof s.underrunEvents !== "number") return null;
  return { ereignisse: s.underrunEvents, dauer: +s.underrunDuration || 0 };
}

// Früher zur nächsten Notenzeile weiterblättern: der Strich steht am Zeilenende, bis das Blatt verschoben ist und die Augen die
// neue Zeile erfasst haben, ist schon der halbe Takt vorbei. Darum wird VORBLAETTERN Sekunden (Echtzeit, tempounabhängig)
// vor dem Ende der Zeile zur nächsten gescrollt. `systeme` sind die Notenzeilen nach Beginn sortiert ({ t0, t1 }, Zeit in
// Song-Einheiten), `s` die Zeile des Strichs, `pos` seine Zeit, `spw` Sekunden je Song-Einheit, `to` das Ende des Laufs.
// Ergebnis: die Zeile, zu der jetzt gescrollt werden soll, sonst null (letzte Zeile, Lauf endet vorher, noch zu früh).
export const VORBLAETTERN = 0.7;
export function naechsteZeile(systeme, s, pos, spw, to, vorSek = VORBLAETTERN) {
  if (!s || !(spw > 0)) return null;
  const next = systeme[systeme.indexOf(s) + 1];
  if (!next || next.t0 >= to - 1e-6) return null;
  return pos >= s.t1 - vorSek / spw - 1e-9 && pos < s.t1 ? next : null;
}

// Wohin das Blatt rollt – beim Vorblättern wie beim Start und beim Zurücksetzen der Stelle. Senkrecht: die Oberkante der Zeile
// (`zeileOben`, vom oberen Rand des Fensters) rückt `rand` Pixel unter den Kopfbereich (`kopfUnten`). Seitlich (breites Blatt): die
// Stelle (`cx`, vom linken Rand des Blatt-Fensters) rückt auf BLATT_LINKS seiner `breite`. Über die Enden hinaus kappt der Browser.
export const BLATT_LINKS = 0.3;
export const blattOben = (scrollY, zeileOben, kopfUnten, rand) => scrollY + zeileOben - kopfUnten - rand;
// Reicht der Platz zwischen Kopf (`kopfUnten`) und unterer Leiste (`leisteOben`) nicht für die Zeile (Handy quer mit offener
// Griffhilfe), rollt das Blatt weiter, bis die Noten unten ganz zu sehen sind: was darüber steht (Tempo, Leerraum), darf unter
// den Kopf, die Oberkante der Noten (`notenOben`; nach einer Aufnahme die des Rückmelde-Streifens) nicht. Passt die Zeile,
// oder ist schon das Notensystem selbst höher als der Platz, bleibt es beim oberen Rand (blattOben). Alle Maße vom oberen
// Rand des Fensters.
export const BLATT_UNTEN_LUFT = 4;
export function blattZeile(scrollY, { zeileOben, notenOben, notenUnten }, { kopfUnten, leisteOben }, rand) {
  const oben = blattOben(scrollY, zeileOben, kopfUnten, rand), frei = leisteOben - kopfUnten;
  if (notenUnten - zeileOben + rand <= frei || notenUnten - notenOben > frei) return oben;
  const unten = scrollY + notenUnten - leisteOben + BLATT_UNTEN_LUFT, hoechstens = scrollY + notenOben - kopfUnten;
  return Math.max(oben, Math.min(unten, hoechstens));
}
export const blattSeitlich = (scrollLeft, cx, breite) => scrollLeft + cx - breite * BLATT_LINKS;

// Zeigt der Rückmelde-Streifen über einer Notenzeile gerade etwas? Nur dann zählt er beim Blättern zur Oberkante der Zeile;
// sonst (reines Abspielen, leerer Streifen) steht die Zeile ganz oben. Er zeigt etwas, solange eine Aufnahme läuft, solange eine
// Blase dort steht oder wenn für Noten dieser Zeile Urteile oder gewertete Bereiche einer Aufnahme da sind (wie streifen.js: zeichnen).
// s: { t0, t1, lane }, ctx: { aufnehmen, blase, ziel: [{ n, i }], urteile: Map, bereiche: [[von, bis]] }
export function streifenZeigt(s, { aufnehmen = false, blase = false, ziel = [], urteile = new Map(), bereiche = [] } = {}) {
  if (!s || !s.lane) return false;
  if (aufnehmen || blase) return true;
  const hat = (t) => bereiche.some(([a, b]) => t >= a - 1e-6 && t < b - 1e-6);
  return ziel.some(({ n, i }) => n.t >= s.t0 - 1e-6 && n.t < s.t1 - 1e-6 && (urteile.has(i) || hat(n.t)));
}
