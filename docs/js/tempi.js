// Die Tempi des Lernpfads je Stück (einstellbar im Popup „Tempo“ der Übungsseite, viewer/tempowahl.js): lesen, prüfen, Namen, Kennungen, Vorgabe.
// Ein bis fünf Geschwindigkeiten in Schlägen pro Minute, aufsteigend und verschieden, gültig für alle Stimmen des Stücks. Ohne Eintrag (oder mit
// kaputtem) gilt die Vorgabe: zwei Tempi, 70 % und das Original. PDF und Noten bleiben beim gedruckten Tempo. Reine Funktionen ohne Browser
// (Test tests/tempi.test.mjs); der Speicher kommt als Parameter (wie abzeichen.js), ohne Angabe der des Geräts.
//
// Speicher `vk.tempi.<stück>`: { v: 1, tempi: [35, 43, 50] }
//
// Jedes Tempo hat eine Kennung, an der Schritte (`teil2-mittel1`) und Medaillen (`mittel1.<stück>.<stimme>`) hängen: das langsamste „langsam“, das
// schnellste „tempo“ (beide wie vor der Einstellung – gespeicherte Sterne gelten weiter), die dazwischen „mittel1“ bis „mittel3“. Bei nur einem
// Tempo gibt es nur „tempo“. Wird die Zahl kleiner, bleiben die Ergebnisse der übrigen gespeichert und sind ausgeblendet.

import { tempoBereich } from "./uebung.js?v=f369a737";

export const MAX = 5;
export const KEY = "vk.tempi.";
export const LANGSAM = 0.7;   // die Vorgabe für „langsam“: Anteil am Originaltempo
const MITTEL = ["mittel1", "mittel2", "mittel3"];
export const ARTEN = ["langsam", ...MITTEL, "tempo"];   // alle Kennungen, vom langsamsten zum schnellsten

/** Die Kennungen bei `n` Tempi, vom langsamsten zum schnellsten */
export const arten = (n) => (n === 1 ? ["tempo"] : ["langsam", ...MITTEL.slice(0, n - 2), "tempo"]);
/** Der Name eines Tempos, wenn `n` eingestellt sind: „langsam“, „mittel“ (bei dreien), „mittel 1“ … „mittel 3“, „im Tempo“ */
export function artName(art, n = 2) {
  if (art === "tempo") return "im Tempo";
  if (art === "langsam") return "langsam";
  const k = MITTEL.indexOf(art) + 1;
  return n > 3 || k > 1 ? `mittel ${k}` : "mittel";
}

/** Die Vorgabe zu einem Originaltempo */
export const vorgabe = (original) => [Math.round(original * LANGSAM), original];

const geraet = () => globalThis.localStorage;
const wohlgeformt = (l) => Array.isArray(l) && l.length >= 1 && l.length <= MAX && l.every((x, i) => Number.isInteger(x) && x > 0 && (i === 0 || x > l[i - 1]));
/** Der Eintrag eines Stücks, der Form nach geprüft (ohne die Grenzen: die hängen am Originaltempo); sonst null */
export function gemerkt(songId, speicher) {
  try {
    const o = JSON.parse((speicher || geraet()).getItem(KEY + songId));
    return o && o.v === 1 && wohlgeformt(o.tempi) ? o.tempi : null;
  } catch { return null; }
}
/** Wie viele Tempi für das Stück eingestellt sind (Startseite und Abzeichen: dort ist das Originaltempo nicht bekannt) */
export const anzahl = (songId, speicher) => gemerkt(songId, speicher)?.length ?? 2;

/** Die eingestellten Tempi oder null (Vorgabe). Ein Eintrag, der nicht zum Stück passt (kaputt, außerhalb des Reglers), wird verworfen –
 *  sonst zählten Startseite und Abzeichen mit einer anderen Zahl als die Übungsseite. */
export function lade(song, speicher) {
  try {
    const sp = speicher || geraet();
    if (sp.getItem(KEY + song.id) === null) return null;
    const t = gemerkt(song.id, sp), { min, max } = tempoBereich(song.tempo);
    if (t && t[0] >= min && t.at(-1) <= max) return t;
    sp.removeItem(KEY + song.id);
  } catch { /* gesperrter Speicher: die Vorgabe */ }
  return null;
}
/** Die Tempi, die für das Stück gelten */
export const tempiVon = (song, speicher) => lade(song, speicher) ?? vorgabe(song.tempo);
export const istVorgabe = (tempi, original) => tempi.length === 2 && vorgabe(original).every((x, i) => x === tempi[i]);
/** Merken; `null` oder die Vorgabe löschen den Eintrag */
export function speichere(song, tempi, speicher) {
  try {
    const sp = speicher || geraet();
    if (!tempi || istVorgabe(tempi, song.tempo)) sp.removeItem(KEY + song.id);
    else sp.setItem(KEY + song.id, JSON.stringify({ v: 1, tempi }));
  } catch { /* egal */ }
}

/** Die Tempi mit anderer Anzahl: das langsamste und das schnellste bleiben, dazwischen gleich verteilt. Bei einem Tempo bleibt das schnellste;
 *  von einem aus kommt als langsamstes die Vorgabe (70 % des Originals) dazu – liegt das eine Tempo nicht darüber, 70 % von ihm. Nie unter den
 *  Regler; reicht der Platz nicht für `n` verschiedene, rückt das schnellste hinauf. */
export function mitAnzahl(tempi, n, song) {
  n = Math.max(1, Math.min(MAX, n));
  if (n === tempi.length) return tempi;
  let hoch = tempi.at(-1);
  if (n === 1) return [hoch];
  const { min, max } = tempoBereich(song.tempo);
  let tief = tempi.length > 1 ? tempi[0] : Math.round(song.tempo * LANGSAM);
  if (tempi.length === 1 && hoch <= tief) tief = Math.round(hoch * LANGSAM);
  tief = Math.max(min, Math.min(tief, hoch - (n - 1)));
  hoch = Math.min(max, Math.max(hoch, tief + n - 1));
  return Array.from({ length: n }, (_, i) => Math.round(tief + ((hoch - tief) * i) / (n - 1)));
}
/** Die Tempi mit dem `i`-ten auf `bpm`: nie über die Grenzen des Reglers und nie bis an die Nachbarn (aufsteigend und verschieden) */
export function mitTempo(tempi, i, bpm, song) {
  const { min, max } = tempoBereich(song.tempo);
  const unten = i > 0 ? tempi[i - 1] + 1 : min, oben = i < tempi.length - 1 ? tempi[i + 1] - 1 : max;
  const neu = [...tempi];
  neu[i] = Math.max(unten, Math.min(oben, Math.round(bpm)));
  return neu;
}
/** Das Tempo für „diesen Takt langsam üben“: das langsamste eingestellte, bei nur einem Tempo 70 % des Originals */
export function langsamTempo(song, speicher) {
  const t = lade(song, speicher);
  return t && t.length > 1 ? t[0] : Math.round(song.tempo * LANGSAM);
}
