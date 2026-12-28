// Takt und Zeit der Übungsseite, dazu die Namen der gemerkten Einstellungen – reine Funktionen ohne Browser
// (Tests: node --test tests/uebung.test.mjs). Konzept: konzept/erledigt/neues-stueck.md, Abschnitt 5.
//
// Zeiten in ganzen Noten wie im Lied-JSON; t = 0 ist der Anfang des Stücks – bei einem Auftakt der Anfang des
// Auftakts. `song` ist das Lied-JSON (oder ein Objekt mit denselben Feldern):
//   barLength    Länge eines Takts          beatLength   Länge eines Schlags
//   subdivision  Unterteilung des Schlags (3 bei zusammengesetzten Taktarten wie 6/8, sonst 2)
//   pickup       Länge des Auftakts (0 ohne)
// Takt 1 ist der erste volle Takt; der Auftakt davor heißt „Auftakt“ (Nummer 0, Entscheidung E-13).
// Metronom, Betonung und Einrasten zählen ab dem Ende des Auftakts.

const EPS = 1e-6;

// ------------------------------------------------------------------ Taktart
// Schlag aus \time (Konzept 5.2): 6/8, 9/8 und 12/8 zählen in punktierten Vierteln (zusammengesetzt, in drei
// unterteilt); sonst ist der Schlag die Note des Nenners (2/4, 3/4, 4/4 in Vierteln, 2/2 in Halben, 3/8 in Achteln,
// in zwei unterteilt). Andere Taktarten haben keine Regel: null.
export function schlagRegel(zaehler, nenner) {
  const nennerOk = [1, 2, 4, 8, 16].includes(nenner);
  if (!nennerOk || !Number.isInteger(zaehler)) return null;
  if ([6, 9, 12].includes(zaehler) && nenner >= 8) return { beatLength: 3 / nenner, subdivision: 3 };
  if ([2, 3, 4].includes(zaehler)) return { beatLength: 1 / nenner, subdivision: 2 };
  return null;
}

// Tempo-Regler: vom halben bis zum 1,6-fachen Originaltempo (Stille Nacht: 25 bis 80)
export const tempoBereich = (tempo) => ({ min: Math.round(tempo * 0.5), max: Math.round(tempo * 1.6) });

// ------------------------------------------------------------------ Taktgitter
export const auftakt = (song) => song.pickup || 0;
export const unterteilung = (song) => song.beatLength / (song.subdivision || 3);

// Anfang von Takt b (Takt 0 = der Auftakt beginnt bei 0)
export const taktGrenze = (song, b) => (b <= 0 ? 0 : auftakt(song) + (b - 1) * song.barLength);

// Anfang eines Bereichs, der bei Takt b beginnt: Takt 1 beginnt mit dem Auftakt davor (er gehört zu Teil 1 und
// zur ersten Notenzeile), alle späteren am Taktstrich.
export const bereichAnfang = (song, b) => (b <= 1 ? 0 : taktGrenze(song, b));

// Nummer des Takts, in dem t liegt; 0 für den Auftakt
export function taktNr(song, t) {
  const p = auftakt(song);
  if (t < p - EPS) return 0;
  return Math.floor((t - p) / song.barLength + EPS) + 1;
}

// Nummer für die Anzeige eines Bereichs, der bei t beginnt: ein Bereich ab dem Auftakt heißt „Takt 1“
export const bereichNr = (song, t) => Math.max(1, taktNr(song, t));

// Nummer des letzten Takts eines Bereichs, der bei `bis` endet (genau auf dem Taktstrich: der Takt davor)
export const letzterTakt = (song, bis) => taktNr(song, bis - 1e-4);

// Anzeige eines Bereichs („Takt 3–5“); nur der Auftakt heißt „Auftakt“
export function bereichText(song, from, to) {
  if (auftakt(song) > EPS && to <= auftakt(song) + EPS) return "Auftakt";
  return `Takt ${bereichNr(song, from)}–${Math.max(1, letzterTakt(song, to))}`;
}

export const taktName = (nr) => (nr === 0 ? "Auftakt" : `Takt ${nr}`);
export const taktKurz = (nr) => (nr === 0 ? "Auftakt" : `T${nr}`);

// Anfang des Takts, in dem t liegt (im Auftakt: 0)
export function taktBeginn(song, t) {
  const p = auftakt(song);
  if (t < p - EPS) return 0;
  return p + Math.floor((t - p) / song.barLength + EPS) * song.barLength;
}

// Ende des Takts, in dem t liegt (t genau auf einem Taktstrich: dieser)
export function taktSchluss(song, t) {
  const p = auftakt(song);
  if (p > EPS && t <= p + EPS) return p;
  return p + Math.ceil((t - p) / song.barLength - EPS) * song.barLength;
}

// ------------------------------------------------------------------ Einzählen und Metronom
// Einzählen (E-8): ein Takt, bei einem Auftakt ist der Auftakt sein Ende (4/4 mit Viertel-Auftakt: „1 2 3“, der
// Auftakt kommt auf 4). Beginnt die Aufnahme später im Stück, wird ein voller Takt eingezählt.
export function einzaehlStart(song, from) {
  const p = auftakt(song);
  return from <= EPS && p > EPS ? from - (song.barLength - p) : from - song.barLength;
}

// Klicks vor `from`: [{ t, betont }] – jeder Schlag unterteilt (in drei bei 6/8, sonst in zwei), die Schläge betont
export function einzaehlSchlaege(song, from) {
  const start = einzaehlStart(song, from), sub = unterteilung(song), out = [];
  for (let t = start; t < from - EPS; t += sub) out.push({ t, betont: istSchlag(song, t - start) });
  return out;
}

// Wie lange vor dem Anfang `from` eingezählt wird (Sekunden; `spw`: Sekunden je Zeiteinheit). Beim Aufnehmen immer ein
// Takt, beim Abspielen nur, wenn `einzaehlen` es verlangt (Pedal C: die Hände sind am Instrument), sonst 0.
export const vorlaufDauer = (song, art, from, spw, einzaehlen = false) =>
  art === "rec" || einzaehlen ? (from - einzaehlStart(song, from)) * spw : 0;

// Zahl, die beim Einzählen groß erscheint, wenn die Zeit p (vor `from`) läuft: 1, 2, …
export const einzaehlZahl = (song, from, p) => Math.floor((p - einzaehlStart(song, from)) / song.beatLength + EPS) + 1;

const istSchlag = (song, abstand) => Math.abs(abstand / song.beatLength - Math.round(abstand / song.beatLength)) < EPS;

// Metronom-Klicks im Bereich [from, to): [{ t, betont }]; das Gitter beginnt am Ende des Auftakts
export function metronomSchlaege(song, from, to) {
  const o = auftakt(song), sub = unterteilung(song), out = [];
  for (let k = Math.ceil((from - o) / sub - EPS); o + k * sub < to - EPS; k++) {
    out.push({ t: o + k * sub, betont: istSchlag(song, k * sub) });
  }
  return out;
}

// Tippen aufs Blatt rastet auf die Unterteilung des Schlags (nach unten), nie vor den Anfang des Stücks
export function einrasten(song, t) {
  const o = auftakt(song), sub = unterteilung(song);
  return Math.max(0, o + Math.floor((t - o) / sub + EPS) * sub);
}

// Größe des Blatts auf der Übungsseite: die Lochzeile (`pagesNarrow`) und die Schüttelei-Karte (`html`) haben eine schmale
// Ansicht. Dort heißt die Vorgabe am Handy (160 %) „ganze Breite“, ± ändert von dort. Die Karte wird dabei nie kleiner als
// ganze Breite: die gemerkte Größe gilt für alle Blätter, und verkleinert wäre die Karte nicht mehr lesbar.
export const schmaleAnsicht = (blatt) => !!(blatt?.pagesNarrow?.length || blatt?.html);
export const blattZoom = (zoom, schmal, karte = false) => (!schmal ? zoom : karte ? Math.max(1, zoom / 1.6) : zoom / 1.6);

// Welches Blatt die Übungsseite einer Stimme öffnet: ihr Übungsblatt (`ueb-…`), sonst ein Blatt nur für sie (auch wenn davor
// eines zum Ausdrucken steht), sonst das erste, auf dem sie vorkommt
export function eigenesBlatt(blaetter, stimme) {
  const nur = blaetter.filter((b) => b.parts?.length === 1 && b.parts[0] === stimme);
  return nur.find((b) => b.id.startsWith("ueb-")) || nur[0] || blaetter.find((b) => b.parts?.includes(stimme)) || null;
}

// ------------------------------------------------------------------ gemerkte Einstellungen
// Je Stück und Stimme: Tempo, Schleife, freies Üben, Spuren, Metronom beim Aufnehmen, Anfangston (auch für den
// Noten-Viewer ohne Stimme: Stimme „-“). Je Stück: das gewählte Blatt. Für alle Stücke gleich: Zoom, „Strich folgen“.
export const PRAEFIX = "vk.ueben.";
export const JE_STIMME = ["tempo", "spuren2", "aufnMetro", "anfangston", "frei", "bereich", "lage"];   // lage: Lagenstück (Stimme „lagen“), die zuletzt geübte
export const JE_STUECK = ["sheet"];
export const FUER_ALLE = ["zoom", "folgen"];
export const ALTES_STUECK = "stille-nacht";   // wohin die einmalige Übernahme der alten Schlüssel geht

// Schlüssel im Speicher; `stimme` ist die Kennung der Stimme oder „-“ (ohne Stimme)
export function schluessel(name, songId, stimme = "-") {
  if (FUER_ALLE.includes(name)) return PRAEFIX + name;
  if (JE_STUECK.includes(name)) return `${PRAEFIX}${songId}.${name}`;
  if (JE_STIMME.includes(name)) return `${PRAEFIX}${songId}.${name}.${stimme}`;
  throw new Error(`unbekannte Einstellung: ${name}`);
}

// Einmalige Übernahme: alle alten Schlüssel `vk.ueben.<name>[.<stimme>]` (aus der Zeit, als nur Stille Nacht auf
// der Seite war) wandern zu Stille Nacht, die alten werden gelöscht. Es gibt keinen Rückgriff auf alte Schlüssel –
// ein neues Stück erbt nichts. Ein schon vorhandener neuer Wert gewinnt. `speicher` ist localStorage oder ein
// Nachbau mit getItem, setItem, removeItem, key und length. Liefert die Zahl der übernommenen Einträge.
export function uebernehmeAlte(speicher) {
  const alte = [];
  for (let i = 0; i < speicher.length; i++) {
    const k = speicher.key(i);
    if (k === null || !k.startsWith(PRAEFIX)) continue;
    const rest = k.slice(PRAEFIX.length), punkt = rest.indexOf(".");
    const name = punkt < 0 ? rest : rest.slice(0, punkt), stimme = punkt < 0 ? null : rest.slice(punkt + 1);
    if (JE_STIMME.includes(name) && stimme) alte.push({ k, neu: schluessel(name, ALTES_STUECK, stimme) });
    else if (JE_STUECK.includes(name) && stimme === null) alte.push({ k, neu: schluessel(name, ALTES_STUECK) });
  }
  for (const { k, neu } of alte) {
    if (speicher.getItem(neu) === null) speicher.setItem(neu, speicher.getItem(k));
    speicher.removeItem(k);
  }
  return alte.length;
}
