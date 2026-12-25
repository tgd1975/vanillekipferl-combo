// Gesangstrainer: Punkte und Manöverkritik nach einem Durchgang (Sequenz, Lied). Konzept: konzept/erledigt/gesang-kritik.md
// Aus den Messpunkten je Ton werden Merkmale (Abschnitt 4), Punkte (5) und die Kritik (6) berechnet.
// Reine Funktionen, ohne Browser (Tests: node --test tests/).
//
// Eingabe je Ton (so zeichnet gesang.js ihn auf):
//   { nr, ziel (MIDI), vorher (MIDI | null), vorherGetroffen, vorgespielt,
//     punkte: [{ t (s seit „jetzt du“), c (Cent zum Ziel, + = zu hoch, oktavgefaltet) | null (still) }],
//     zeit (s bis zum Treffer, bei „ausgelassen“ egal), ausgelassen, nochmal, silbe, takt }

import { noteName, abstandText } from "./bewertung.js?v=00000000";
import { intervall } from "./tonziel.js?v=00000000";
import { median } from "./erkennung.js?v=00000000";
import { taktName } from "./uebung.js?v=00000000";

// ------------------------------------------------------------------ Grenzwerte
// Alle Zahlen aus den Abschnitten 4 bis 6 des Konzepts an einer Stelle. Startwerte: sie werden nach den ersten
// echten Durchgängen nachgestellt.
export const GRENZEN = {
  // --- 4 Merkmale je Ton
  STELLE_MIN: 0.12,            // s: so lange muss ein Ton gehalten werden, damit es eine „gehaltene Stelle“ ist
  STELLE_LUECKE: 0.12,         // s: größte Lücke zwischen stimmhaften Messpunkten innerhalb einer Stelle
  STELLE_BAND: 60,             // Cent: eine Stelle bleibt innerhalb von 60 Cent (größter minus kleinster Wert)
  NACHKLANG_BAND: 60,          // Cent um den vorigen Ton: dort gilt eine Stelle als Nachklang
  NACHKLANG_BEGINN: 0.3,       // s: der Nachklang beginnt spätestens so bald nach „jetzt du“
  GEBLIEBEN: 1.5,              // s: länger als so lange auf dem vorigen Ton = geblieben
  ANSCHLEIFEN_ABSTAND: 80,     // Cent: so weit liegen die ersten zwei Messpunkte neben der ersten Stelle
  ANSCHLEIFEN_ZIEL: 100,       // Cent: die erste Stelle liegt höchstens so weit neben dem Ziel
  ANSCHLEIFEN_FENSTER: 0.4,    // s: zwischen dem ersten Messpunkt und der ersten Stelle (gleicher Ansatz, nicht zwei Anläufe)
  ANLAUF_ABSTAND: 50,          // Cent: so weit muss sich eine Stelle von der vorigen unterscheiden, um ein Anlauf zu sein
  RICHTUNG_SCHRITT: 2,         // Halbtöne: ab einem Ganzton zählt „falsche Richtung“
  RICHTUNG_UEBER: 100,         // Cent: der Einstieg liegt so weit auf der anderen Seite des vorigen Tons
  // --- 5 Punkte je Ton
  P_EINSTIEG: 50, P_ZEIT: 30, P_RUHE: 20,        // Gewichtung Einstieg 50 / Zeit 30 / Ruhe 20 (E-3)
  EINSTIEG_NULL: 200,          // Cent: ab hier 0 Punkte für den Einstieg (voll bei ≤ tol)
  ZEIT_VOLL: 1.5, ZEIT_NULL: 9, // s über der Haltezeit: voll bis +1,5 s, null ab +9 s
  RUHE_VOLL_MIN: 6, RUHE_VOLL_TOL: 0.25,   // Ruhe voll bei Streuung ≤ max(6, 0,25·tol)
  RUHE_NULL_MIN: 18, RUHE_NULL_TOL: 0.75,  // Ruhe null bei Streuung ≥ max(18, 0,75·tol)
  NOCHMAL_ABZUG: 10, NOCHMAL_MAX: 20,      // je „Ton nochmal“ 10 Punkte Abzug, höchstens 20
  // --- 6.1 Niveau (Punkte des Durchgangs)
  NIVEAU_AUFBAU: 40, NIVEAU_FEINSCHLIFF: 80,
  // --- 6.2 Auswahl
  MAX_GUT: 2, MAX_ARBEITEN: 3, MAX_ARBEITEN_FAST: 1, AB_FAST_MAKELLOS: 95, MAKELLOS: 100,
  MIN_EINZELTON: 0.2,          // ein einzelner betroffener Ton zählt mindestens so viel
  MIN_MUSTER: 2,               // Muster brauchen mindestens 2 betroffene Töne …
  ANTEIL_MUSTER: 0.5,          // … und mindestens die Hälfte der in Frage kommenden
  // --- 6.3 Daran arbeiten
  WEIT_DANEBEN: 150,           // K-4 Cent
  ANLAEUFE_VIELE: 3,           // K-5
  SPRUNG_AB: 3,                // K-6 bis K-9: Schritte ab einer kleinen Terz (Halbtöne)
  SPRUNG_FEHLER: 40,           // K-6 bis K-11: Einstieg im Median mehr als so weit daneben (Cent)
  LAGE_UMFANG: 5,              // K-10, K-11: Umfang mindestens eine Quart (Halbtöne)
  HALBTON_VON: 70, HALBTON_BIS: 130,   // K-12 Cent
  UEBERS_ZIEL_TOENE: 2,        // K-13
  SCHWER_PUNKTE: 50,           // K-14: der schwierigste Ton hat weniger Punkte als das
  ZUG_FEHLER: 15, ZUG_MAX: 70, ZUG_ANTEIL: 0.7,   // K-15: Zug über 15 bis höchstens 70 Cent (darüber K-12/K-4), Anteil auf derselben Seite
  SITZ_ANTEIL: 0.7,            // K-16 (Cent: mehr als die halbe Toleranz)
  ANSCHLEIFEN_TOENE: 2, ANSCHLEIFEN_ANTEIL: 1 / 3,   // K-17
  UNRUHIG_ANTEIL: 0.5, UNRUHIG_NULL: 2 / 3,          // K-18: Ruhe über zwei Drittel der Null-Grenze
  ZOEGERN: 3,                  // K-19: Zeit im Median über Haltezeit + 3 s
  // --- 6.4 Das war gut
  L1_MIN_TOENE: 3, L2_ANTEIL: 1 / 3, L3_SPRUNG: 5, L3_MIN: 2, L6_MIN_PUNKTE: 70, BIS_ZU: 3,
  SPRUNG_GROSS: 3,             // L-2: „der größte Sprung darunter“ zählt ab einer kleinen Terz
};

const GZ = GRENZEN;

// 6.2 Faktor je Niveau und Stufe
export const FAKTOREN = {
  Grundlagen: { grob: 3, mittel: 1, fein: 0 },
  Aufbau: { grob: 2, mittel: 2, fein: 1 },
  Feinschliff: { grob: 1, mittel: 1, fein: 1 },
};
// 6.4 Reihenfolge der Gewichte bei „Das war gut“
const GUT_REIHE = ["L-3", "L-2", "L-1", "L-4", "L-5", "L-6"];
const GUT_GRUNDLAGEN = ["L-6", "L-3", "L-2", "L-1", "L-4", "L-5"];

// 6.5 Überschrift zur Punktezahl (ab … Punkten)
const UEBERSCHRIFTEN = [
  [100, "Makellos."], [95, "Fast makellos."], [80, "Sehr sauber – jetzt geht es um Feinheiten."], [60, "Gut unterwegs."],
  [40, "Die Richtung stimmt."], [20, "Da ist noch Luft nach oben – ein Punkt nach dem anderen."],
  [0, "Aller Anfang ist schwer – nimm dir nur den ersten Punkt vor."],
];
export const ueberschrift = (punkte) => UEBERSCHRIFTEN.find(([ab]) => punkte >= ab)[1];
export const niveauVon = (punkte) => (punkte < GZ.NIVEAU_AUFBAU ? "Grundlagen" : punkte < GZ.NIVEAU_FEINSCHLIFF ? "Aufbau" : "Feinschliff");

// ------------------------------------------------------------------ Hilfen
const mittel = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const streuung = (a) => { const m = mittel(a); return Math.sqrt(mittel(a.map((x) => (x - m) ** 2))); };
const zahlText = (x) => { const r = Math.round(x * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1).replace(".", ","); };
const liste = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} und ${a[a.length - 1]}`);
const lin = (x, voll, null0) => (x <= voll ? 1 : x >= null0 ? 0 : (null0 - x) / (null0 - voll));
const ruheVoll = (tol) => Math.max(GZ.RUHE_VOLL_MIN, GZ.RUHE_VOLL_TOL * tol);
const ruheNull = (tol) => Math.max(GZ.RUHE_NULL_MIN, GZ.RUHE_NULL_TOL * tol);
const seite = (c) => (c < 0 ? "tief" : "hoch");
// „einen Ganzton zu tief“ / ohne Richtung: „einen Ganzton“
const abstandOhne = (cents) => abstandText(Math.max(1, Math.round(Math.abs(cents) / 100))).replace(/ zu (hoch|tief)$/, "");
// Abstand im Schnitt über mehrere Töne (Cent mit Vorzeichen): mit Richtung, wenn mindestens 70 % auf derselben Seite
function abstandSchnitt(werte) {
  const betrag = mittel(werte.map(Math.abs)), pos = werte.filter((c) => c > 0).length, neg = werte.filter((c) => c < 0).length;
  if (Math.max(pos, neg) / werte.length >= GZ.ZUG_ANTEIL) return abstandText((pos >= neg ? 1 : -1) * Math.max(betrag, 100) / 100);
  return abstandOhne(betrag);
}

// ------------------------------------------------------------------ 4 Merkmale je Ton
/* Gehaltene Stellen: Folgen stimmhafter Messpunkte (Lücke ≤ STELLE_LUECKE), die mindestens STELLE_MIN lang innerhalb
 * von STELLE_BAND Cent bleiben (größter minus kleinster Wert). Liefert [{von, bis, c (Median), n}]. */
export function haltestellen(punkte) {
  const v = punkte.filter((p) => p.c != null).sort((a, b) => a.t - b.t), out = [];
  let i = 0;
  while (i < v.length) {
    let j = i, lo = v[i].c, hi = v[i].c;
    while (j + 1 < v.length && v[j + 1].t - v[j].t <= GZ.STELLE_LUECKE &&
      Math.max(hi, v[j + 1].c) - Math.min(lo, v[j + 1].c) <= GZ.STELLE_BAND) {
      j++; lo = Math.min(lo, v[j].c); hi = Math.max(hi, v[j].c);
    }
    if (v[j].t - v[i].t >= GZ.STELLE_MIN - 1e-9) {
      const werte = v.slice(i, j + 1).map((p) => p.c);
      out.push({ von: v[i].t, bis: v[j].t, c: median(werte), n: werte.length });
    }
    i = j + 1;
  }
  return out;
}

export function merkmale(ton, { tol = 25, halt = 0.5 } = {}) {
  const pts = [...(ton.punkte || [])].sort((a, b) => a.t - b.t);
  const ausgelassen = !!ton.ausgelassen;
  let stellen = haltestellen(pts);
  const d = ton.vorher != null ? ton.ziel - ton.vorher : null;

  // Nachklang des vorigen Tons: gebunden gesungen ist kein Fehler; über 1,5 s ist es „geblieben“.
  // Nur wenn die Stimme ohne Pause weiterklingt – wer aus der Stille ansetzt, singt nicht mehr den vorigen Ton.
  let nachklang = false, geblieben = false;
  if (ton.vorher != null && ton.vorherGetroffen && stellen.length && stellen[0].von <= GZ.NACHKLANG_BEGINN && pts[0].c != null) {
    const pos = (ton.vorher - ton.ziel) * 100;
    let k = 0;
    while (k < stellen.length && Math.abs(stellen[k].c - pos) <= GZ.NACHKLANG_BAND) k++;
    if (k > 0) {
      nachklang = true;
      geblieben = stellen[k - 1].bis - stellen[0].von > GZ.GEBLIEBEN;
      stellen = stellen.slice(k);
    }
  }

  // Ruhe und Sitz: über die Haltezeit vor dem Treffer
  let ruhe = null, sitz = null;
  if (!ausgelassen && ton.zeit != null) {
    const w = pts.filter((p) => p.c != null && p.t > ton.zeit - halt - 1e-9 && p.t <= ton.zeit + 1e-9).map((p) => p.c);
    if (w.length >= 3) { ruhe = streuung(w); sitz = median(w); }
  }

  let einstieg = stellen.length ? stellen[0].c : null;
  if (einstieg == null && !ausgelassen && sitz != null) einstieg = sitz;   // Notlösung: Treffer ohne erkennbare Stelle

  let anlaeufe = 0;
  if (stellen.length) {
    anlaeufe = 1;
    for (let i = 1; i < stellen.length; i++) if (Math.abs(stellen[i].c - stellen[i - 1].c) >= GZ.ANLAUF_ABSTAND) anlaeufe++;
  }
  const uebers = stellen.some((s) => s.c > tol) && stellen.some((s) => s.c < -tol);
  let falsche = false;
  if (d != null && Math.abs(d) >= GZ.RICHTUNG_SCHRITT && stellen.length) {
    const ueberVorher = d * 100 + stellen[0].c;     // Cent über dem vorigen Ton
    falsche = d > 0 ? ueberVorher <= -GZ.RICHTUNG_UEBER : ueberVorher >= GZ.RICHTUNG_UEBER;
  }

  // Anschleifen: nur aus der Stille, die ersten zwei Messpunkte weit unter (über) der ersten Stelle
  const ausStille = pts.length > 0 && pts[0].c == null;
  let anschleifen = 0, anschleifenCent = null;
  if (ausStille && !nachklang && stellen.length && Math.abs(stellen[0].c) <= GZ.ANSCHLEIFEN_ZIEL) {
    const v = pts.filter((p) => p.c != null);
    if (v.length >= 2 && stellen[0].von - v[0].t <= GZ.ANSCHLEIFEN_FENSTER) {
      const e = stellen[0].c;
      if (v[0].c <= e - GZ.ANSCHLEIFEN_ABSTAND && v[1].c <= e - GZ.ANSCHLEIFEN_ABSTAND) { anschleifen = -1; anschleifenCent = Math.min(v[0].c, v[1].c) - e; }
      else if (v[0].c >= e + GZ.ANSCHLEIFEN_ABSTAND && v[1].c >= e + GZ.ANSCHLEIFEN_ABSTAND) { anschleifen = 1; anschleifenCent = Math.max(v[0].c, v[1].c) - e; }
    }
  }

  return {
    nr: ton.nr, ziel: ton.ziel, vorher: ton.vorher ?? null, d, vorgespielt: ton.vorgespielt !== false, silbe: ton.silbe || "", takt: ton.takt ?? null,
    status: ausgelassen ? "ausgelassen" : "getroffen", zeit: ausgelassen ? null : ton.zeit ?? null, nochmal: ton.nochmal || 0,
    einstieg, sitz, ruhe, anlaeufe, uebers, falsche, geblieben, nachklang, ausStille, anschleifen, anschleifenCent, stellen,
  };
}

// ------------------------------------------------------------------ 5 Punkte
/* Punkte eines Tons (ganze Zahl 0 bis 100): Einstieg 50, Zeit 30, Ruhe 20; ausgelassen 0; je „Ton nochmal“ −10 (höchstens −20). */
export function tonPunkte(m, { tol = 25, halt = 0.5 } = {}) {
  if (m.status === "ausgelassen") return 0;
  const ein = m.einstieg == null ? 0 : GZ.P_EINSTIEG * lin(Math.abs(m.einstieg), tol, GZ.EINSTIEG_NULL);
  const zeit = m.zeit == null ? 0 : GZ.P_ZEIT * lin(m.zeit, halt + GZ.ZEIT_VOLL, halt + GZ.ZEIT_NULL);
  const ruhe = m.ruhe == null ? GZ.P_RUHE : GZ.P_RUHE * lin(m.ruhe, ruheVoll(tol), ruheNull(tol));   // nicht messbar: nicht abziehen
  const abzug = Math.min(GZ.NOCHMAL_MAX, GZ.NOCHMAL_ABZUG * (m.nochmal || 0));
  return Math.max(0, Math.round(ein + zeit + ruhe - abzug));
}

// ------------------------------------------------------------------ 6.3 und 6.4: alle zutreffenden Befunde
/* ms: Merkmale (mit .punkte). Liefert { arbeiten: [{nr, stufe, betroffen, text, toene, vorzeichen, art}], gut: [{nr, text, toene}] }.
 * toene = Nummern (nr) der genannten Töne; vorzeichen −1 = zu tief, +1 = zu hoch; art "muster" | "zug". */
export function befunde(ms, { tol = 25, halt = 0.5, lied = false } = {}) {
  const arbeiten = [], gut = [];
  const nT = ms.length;
  const name = (m) => (lied && m.takt != null ? (m.silbe ? `${taktName(m.takt)}, „${m.silbe}“ (${noteName(m.ziel)})` : `${taktName(m.takt)} (${noteName(m.ziel)})`) : noteName(m.ziel));
  const schlechtester = (a) => a.reduce((x, y) => (y.punkte < x.punkte ? y : x));
  const add = (nr, stufe, betroffen, text, toene, extra = {}) => arbeiten.push({ nr, stufe, betroffen, text, toene, vorzeichen: 0, art: "einzel", ...extra });
  const einstiege = (liste_) => liste_.map((m) => m.einstieg);
  const mitE = ms.filter((m) => m.einstieg != null);
  const muster = (betroffen, moegl) => betroffen.length >= GZ.MIN_MUSTER && betroffen.length >= moegl * GZ.ANTEIL_MUSTER - 1e-9;

  // K-1 Ausgelassen
  const aus = ms.filter((m) => m.status === "ausgelassen");
  if (aus.length) {
    const gezeigt = aus.slice(0, GZ.BIS_ZU);
    add("K-1", "grob", aus.length, aus.length === 1
      ? `Ein Ton ausgelassen: ${name(aus[0])}. Nimm dir den Ton einzeln vor, bis er sitzt.`
      : `${aus.length} Töne ausgelassen: ${liste(gezeigt.map(name))}. Nimm dir einen davon einzeln vor, bis er sitzt.`, gezeigt.map((m) => m.nr));
  }
  // K-2 Falsche Richtung
  const fr = ms.filter((m) => m.falsche);
  if (fr.length) {
    const m = schlechtester(fr);
    add("K-2", "grob", fr.length, `${name(m)}: Hier geht es ${intervall(m.vorher, m.ziel)}, du bist ${m.d > 0 ? "hinunter" : "hinauf"} gegangen.`, [m.nr]);
  }
  // K-3 Geblieben
  const gb = ms.filter((m) => m.geblieben);
  if (gb.length) {
    const m = schlechtester(gb);
    add("K-3", "grob", gb.length, `${name(m)}: Du bist auf dem vorigen Ton (${noteName(m.vorher)}) geblieben – der neue liegt ${intervall(m.vorher, m.ziel)}.`, [m.nr]);
  }
  // K-4 Weit daneben
  const weit = mitE.filter((m) => Math.abs(m.einstieg) >= GZ.WEIT_DANEBEN);
  if (muster(weit, mitE.length)) {
    add("K-4", "grob", weit.length, `Du steigst meist weit neben dem Ton ein (im Schnitt ${abstandSchnitt(einstiege(weit))}). Hör den Ton zu Ende, summ ihn innerlich nach und setz erst dann an.`, []);
  }
  // K-5 Suchen
  const mitA = ms.filter((m) => m.anlaeufe > 0), viele = mitA.filter((m) => m.anlaeufe >= GZ.ANLAEUFE_VIELE);
  if (muster(viele, mitA.length)) {
    add("K-5", "grob", viele.length, `Du tastest dich an die Töne heran (im Schnitt ${zahlText(mittel(viele.map((m) => m.anlaeufe)))} Anläufe). Einmal ansetzen und dann langsam schieben, bis die Linie im grünen Band liegt.`, []);
  }
  // K-6 bis K-9: Sprünge hinauf und hinunter
  const ohneFehlgriff = mitE.filter((m) => !m.falsche && !m.geblieben);
  const sprungBefund = (nr, hinauf, tief, vorspann) => {
    const moegl = ohneFehlgriff.filter((m) => m.d != null && (hinauf ? m.d >= GZ.SPRUNG_AB : m.d <= -GZ.SPRUNG_AB));
    if (!moegl.length) return;
    const bet = moegl.filter((m) => (tief ? m.einstieg < -GZ.SPRUNG_FEHLER : m.einstieg > GZ.SPRUNG_FEHLER));
    const med = median(einstiege(moegl));
    if (!muster(bet, moegl.length) || !(tief ? med < -GZ.SPRUNG_FEHLER : med > GZ.SPRUNG_FEHLER)) return;
    const m = bet.reduce((x, y) => (Math.abs(y.einstieg) > Math.abs(x.einstieg) ? y : x));
    add(nr, "mittel", bet.length, `${vorspann}: bei ${intervall(m.vorher, m.ziel).replace(/^(klein|groß)e /, "$1er ")} auf ${name(m)} bist du ${abstandText(m.einstieg / 100)} gelandet.`, [m.nr],
      { vorzeichen: tief ? -1 : 1, art: "muster" });
  };
  sprungBefund("K-6", true, true, "Sprünge hinauf singst du zu klein");
  sprungBefund("K-7", true, false, "Sprünge hinauf singst du zu groß");
  sprungBefund("K-8", false, true, "Hinunter fällst du zu weit");
  sprungBefund("K-9", false, false, "Hinunter gehst du nicht weit genug");
  // K-10, K-11: Höhe und Tiefe
  const lo = Math.min(...ms.map((m) => m.ziel)), hi = Math.max(...ms.map((m) => m.ziel)), umfang = hi - lo;
  if (umfang >= GZ.LAGE_UMFANG) {
    const lageBefund = (nr, oben) => {
      const drin = (m) => (oben ? m.ziel >= lo + (2 * umfang) / 3 - 1e-9 : m.ziel <= lo + umfang / 3 + 1e-9);
      const bereich = ohneFehlgriff.filter(drin), rest = ohneFehlgriff.filter((m) => !drin(m));
      if (!bereich.length) return;
      const fehl = (m) => (oben ? m.einstieg < -GZ.SPRUNG_FEHLER : m.einstieg > GZ.SPRUNG_FEHLER);
      const bet = bereich.filter(fehl);
      const medB = median(einstiege(bereich)), medR = rest.length ? median(einstiege(rest)) : 0;
      const bereichSchlecht = oben ? medB < -GZ.SPRUNG_FEHLER : medB > GZ.SPRUNG_FEHLER;
      const restSchlecht = oben ? medR < -GZ.SPRUNG_FEHLER : medR > GZ.SPRUNG_FEHLER;
      if (!muster(bet, bereich.length) || !bereichSchlecht || restSchlecht) return;
      const grenze = oben ? Math.min(...bereich.map((m) => m.ziel)) : Math.max(...bereich.map((m) => m.ziel));
      add(nr, "mittel", bet.length, oben
        ? `In der Höhe (ab ${noteName(grenze)}) steigst du zu tief ein – weiter unten sitzen die Töne.`
        : `In der Tiefe (bis ${noteName(grenze)}) steigst du zu hoch ein – weiter oben sitzen die Töne.`, [], { vorzeichen: oben ? -1 : 1, art: "muster" });
    };
    lageBefund("K-10", true);
    lageBefund("K-11", false);
  }
  // K-12 Halbton daneben
  const halb = mitE.filter((m) => Math.abs(m.einstieg) >= GZ.HALBTON_VON && Math.abs(m.einstieg) <= GZ.HALBTON_BIS);
  if (halb.length) {
    const m = schlechtester(halb);
    const sung = m.d != null ? intervall(m.vorher, m.vorher + m.d + Math.round(m.einstieg / 100)) : null;
    add("K-12", "mittel", halb.length, !m.vorgespielt && sung
      ? `${name(m)}: ${sung} statt ${intervall(m.vorher, m.ziel)} gesungen.`
      : `${name(m)}: einen Halbton zu ${m.einstieg > 0 ? "hoch" : "tief"} eingestiegen.`, [m.nr]);
  }
  // K-13 Übers Ziel
  const ue = ms.filter((m) => m.uebers);
  if (ue.length >= GZ.UEBERS_ZIEL_TOENE) {
    const gezeigt = ue.slice(0, GZ.BIS_ZU);
    add("K-13", "mittel", ue.length, `Bei ${liste(gezeigt.map(name))} bist du über das Ziel hinaus und wieder zurück – beim Annähern langsamer werden.`, gezeigt.map((m) => m.nr));
  }
  // K-14 Schwierigster Ton (unter den getroffenen)
  const getr = ms.filter((m) => m.status === "getroffen");
  if (getr.length) {
    const m = schlechtester(getr);
    if (m.punkte < GZ.SCHWER_PUNKTE) {
      const ein = m.einstieg != null && Math.abs(m.einstieg) > tol ? `, eingestiegen ${abstandText(m.einstieg / 100)}` : "";
      add("K-14", "mittel", 1, `Am meisten Mühe: ${name(m)} – ${zahlText(m.zeit)} s${ein}.`, [m.nr]);
    }
  }
  // K-15 Genereller Zug
  if (mitE.length) {
    const med = median(einstiege(mitE)), v = Math.sign(med);
    const gleich = mitE.filter((m) => Math.sign(m.einstieg) === v);
    if (Math.abs(med) > GZ.ZUG_FEHLER && Math.abs(med) <= GZ.ZUG_MAX && gleich.length >= GZ.MIN_MUSTER && gleich.length / mitE.length >= GZ.ZUG_ANTEIL - 1e-9) {
      add("K-15", "fein", gleich.length, `Du steigst fast immer etwas zu ${seite(med)} ein (im Schnitt ${Math.round(Math.abs(med))} Cent).`, [], { vorzeichen: v, art: "zug" });
    }
  }
  // K-16 Sitz
  const mitS = ms.filter((m) => m.sitz != null);
  if (mitS.length) {
    const med = median(mitS.map((m) => m.sitz)), v = Math.sign(med), halbe = tol / 2;
    const gleich = mitS.filter((m) => Math.sign(m.sitz) === v && Math.abs(m.sitz) > halbe);
    if (Math.abs(med) > halbe && gleich.length >= GZ.MIN_MUSTER && gleich.length / mitS.length >= GZ.SITZ_ANTEIL - 1e-9) {
      add("K-16", "fein", gleich.length, `Du hältst die Töne am ${v < 0 ? "unteren" : "oberen"} Rand des grünen Bands (im Schnitt ${Math.round(Math.abs(med))} Cent zu ${seite(med)}) – eine Spur ${v < 0 ? "höher" : "tiefer"} denken.`, [], { vorzeichen: v });
    }
  }
  // K-17 Anschleifen
  const stille = ms.filter((m) => m.ausStille);
  for (const richtung of [-1, 1]) {
    const an = ms.filter((m) => m.anschleifen === richtung);
    if (an.length >= GZ.ANSCHLEIFEN_TOENE && an.length >= stille.length * GZ.ANSCHLEIFEN_ANTEIL - 1e-9) {
      const m = an.reduce((x, y) => (Math.abs(y.anschleifenCent) > Math.abs(x.anschleifenCent) ? y : x));
      add("K-17", "fein", an.length, `${an.length} Töne von ${richtung < 0 ? "unten" : "oben"} angeschliffen, z. B. ${name(m)} um ${abstandText(m.anschleifenCent / 100)}. Den Ton vorher denken und direkt ansetzen.`, [m.nr]);
      break;
    }
  }
  // K-18 Unruhig
  const mitR = ms.filter((m) => m.ruhe != null), grenzeR = GZ.UNRUHIG_NULL * ruheNull(tol);
  const wackel = mitR.filter((m) => m.ruhe > grenzeR);
  if (wackel.length >= GZ.MIN_MUSTER && wackel.length >= mitR.length * GZ.UNRUHIG_ANTEIL - 1e-9) {
    const m = wackel.reduce((x, y) => (y.ruhe > x.ruhe ? y : x));
    add("K-18", "fein", wackel.length, `Die gehaltenen Töne wackeln (um ±${Math.round(median(wackel.map((x) => x.ruhe)))} Cent, am stärksten ${name(m)}) – gleichmäßiger Luftstrom.`, [m.nr]);
  }
  // K-19 Zögern
  const zeiten = getr.filter((m) => m.zeit != null).map((m) => m.zeit);
  if (zeiten.length >= GZ.MIN_MUSTER && median(zeiten) > halt + GZ.ZOEGERN &&
    mitE.filter((m) => Math.abs(m.einstieg) <= tol).length >= mitE.length * GZ.ANTEIL_MUSTER - 1e-9) {
    add("K-19", "fein", zeiten.filter((z) => z > halt + GZ.ZOEGERN).length, `Die Töne stimmen, aber du brauchst im Schnitt ${zahlText(median(zeiten))} s. Trau dich, gleich nach dem Hören anzusetzen.`, []);
  }

  // ---- 6.4 Das war gut
  const auf = getr.filter((m) => m.einstieg != null && Math.abs(m.einstieg) <= tol);
  const ruhigeM = getr.filter((m) => m.ruhe != null), zeitM = getr.filter((m) => m.zeit != null);
  const grosse = ms.filter((m) => m.d != null && Math.abs(m.d) >= GZ.L3_SPRUNG);
  if (nT >= GZ.L1_MIN_TOENE && !aus.length) gut.push({ nr: "L-1", text: `Alle ${nT} Töne getroffen, keinen ausgelassen.`, toene: [] });
  if (auf.length && auf.length >= nT * GZ.L2_ANTEIL - 1e-9) {
    const sprung = auf.filter((m) => m.d != null && Math.abs(m.d) >= GZ.SPRUNG_GROSS).reduce((x, y) => (!x || Math.abs(y.d) > Math.abs(x.d) ? y : x), null);
    gut.push({ nr: "L-2", text: `${auf.length} von ${nT} Tönen auf Anhieb getroffen${sprung ? `, auch ${intervall(sprung.vorher, sprung.ziel)} auf ${name(sprung)}` : ""}.`, toene: sprung ? [sprung.nr] : [] });
  }
  if (grosse.length >= GZ.L3_MIN && grosse.every((m) => m.status === "getroffen" && m.einstieg != null && Math.abs(m.einstieg) <= tol)) {
    const namen = [...new Set([...grosse].sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).map((m) => intervall(m.vorher, m.ziel)))].slice(0, GZ.BIS_ZU);
    gut.push({ nr: "L-3", text: `Die großen Sprünge sitzen (${liste(namen)}).`, toene: [] });
  }
  if (ruhigeM.length >= GZ.MIN_MUSTER && median(ruhigeM.map((m) => m.ruhe)) <= ruheVoll(tol)) {
    gut.push({ nr: "L-4", text: `Die gehaltenen Töne stehen ruhig (±${Math.round(median(ruhigeM.map((m) => m.ruhe)))} Cent).`, toene: [] });
  }
  if (zeitM.length >= GZ.MIN_MUSTER && median(zeitM.map((m) => m.zeit)) <= halt + GZ.ZEIT_VOLL) {
    gut.push({ nr: "L-5", text: `Flott: im Schnitt nach ${zahlText(median(zeitM.map((m) => m.zeit)))} s getroffen.`, toene: [] });
  }
  if (getr.length) {
    const b = getr.reduce((x, y) => (y.punkte > x.punkte ? y : x));
    if (b.punkte >= GZ.L6_MIN_PUNKTE) {
      const teile = [];
      if (b.einstieg != null && Math.abs(b.einstieg) <= tol) teile.push("auf Anhieb");
      if (b.ruhe != null && b.ruhe <= ruheVoll(tol)) teile.push("ruhig gehalten");
      if (teile.length) gut.push({ nr: "L-6", text: `Am besten: ${name(b)} – ${teile.join(" und ")}.`, toene: [b.nr] });
    }
  }
  // L-7 gilt nur, wenn sonst nichts zutrifft (entscheidet waehle(), das das Niveau kennt)
  if (getr.length) gut.push({ nr: "L-7", text: `Du bist drangeblieben: ${getr.length === 1 ? "1 Ton" : `${getr.length} Töne`} getroffen.`, toene: [] });
  return { arbeiten, gut };
}

/* Merkmale und Punkte aller Töne eines Durchgangs. */
export function merkmaleAlle(toene, { tol = 25, halt = 0.5 } = {}) {
  const ms = toene.map((t) => merkmale(t, { tol, halt }));
  ms.forEach((m) => { m.punkte = tonPunkte(m, { tol, halt }); });
  return ms;
}

// ------------------------------------------------------------------ 6.2 Auswahl
/* Aus allen zutreffenden Befunden die gezeigten: bis zu zwei „gut“, dann bis zu drei „daran arbeiten“ nach Gewicht
 * (Anteil der betroffenen Töne × Faktor des Niveaus). Kein Ton in zwei Punkten; ein genereller Zug fällt weg,
 * wenn ein Muster mit gleichem Vorzeichen mehr Gewicht hat. Es wird nichts aufgefüllt. */
export function waehle(alle, { niveau, punkte, n }) {
  const F = FAKTOREN[niveau];
  const reihe = niveau === "Grundlagen" ? GUT_GRUNDLAGEN : GUT_REIHE;
  let gut = reihe.filter((nr) => nr !== "L-6" || niveau !== "Feinschliff")      // L-6 nur in Grundlagen und Aufbau
    .map((nr) => alle.gut.find((g) => g.nr === nr)).filter(Boolean).slice(0, GZ.MAX_GUT);
  if (!gut.length) gut = alle.gut.filter((g) => g.nr === "L-7");
  const genannt = new Set(gut.flatMap((g) => g.toene));
  const maxArbeiten = punkte >= GZ.MAKELLOS ? 0 : punkte >= GZ.AB_FAST_MAKELLOS ? GZ.MAX_ARBEITEN_FAST : GZ.MAX_ARBEITEN;

  const mitGewicht = alle.arbeiten.map((b, i) => {
    const anteil = b.betroffen === 1 ? Math.max(1 / n, GZ.MIN_EINZELTON) : b.betroffen / n;
    return { ...b, gewicht: anteil * F[b.stufe], reihenfolge: i };
  }).filter((b) => b.gewicht > 0).sort((a, b) => b.gewicht - a.gewicht || a.reihenfolge - b.reihenfolge);

  const arbeiten = [];
  for (const b of mitGewicht) {
    if (arbeiten.length >= maxArbeiten) break;
    if (b.toene.some((t) => genannt.has(t))) continue;
    // dasselbe zweimal: genereller Zug neben einem Muster mit gleichem Vorzeichen – der mit mehr Gewicht bleibt
    if (arbeiten.some((c) => c.vorzeichen !== 0 && c.vorzeichen === b.vorzeichen && (c.art === "zug") !== (b.art === "zug") && c.art !== "einzel" && b.art !== "einzel")) continue;
    arbeiten.push(b); b.toene.forEach((t) => genannt.add(t));
  }
  const kurz = ({ nr, text, toene }) => ({ nr, text, toene });
  return { gut: gut.map(kurz), arbeiten: arbeiten.map((b) => ({ ...kurz(b), gewicht: b.gewicht })) };
}

// ------------------------------------------------------------------ Durchgang
/* Der ganze Durchgang. toene: Eingabe je Ton (siehe oben, Reihenfolge des Durchgangs).
 * Liefert { punkte, niveau, ueberschrift, toene: Merkmale mit .punkte, gut, arbeiten } oder null ohne Töne. */
export function auswerten(toene, { tol = 25, halt = 0.5, lied = false } = {}) {
  if (!toene.length) return null;
  const ms = merkmaleAlle(toene, { tol, halt });
  const punkte = Math.round(mittel(ms.map((m) => m.punkte)));
  const niveau = niveauVon(punkte);
  const { gut, arbeiten } = waehle(befunde(ms, { tol, halt, lied }), { niveau, punkte, n: ms.length });
  return { punkte, niveau, ueberschrift: ueberschrift(punkte), toene: ms, gut, arbeiten };
}

// ------------------------------------------------------------------ Bestwert (localStorage „vk.gesang.punkte“)
/* Gemerkter Stand: { "<Übung>": Punkte }. Alles, was nicht so aussieht, wird still verworfen. */
export function punkteLesen(roh) {
  let o = null;
  try { o = JSON.parse(roh); } catch { /* egal */ }
  const out = {};
  if (o && typeof o === "object" && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) if (Number.isFinite(v) && v >= 0 && v <= 100) out[k] = Math.round(v);
  return out;
}
/* Neuer Stand und was angezeigt wird: bisher = der Bestwert davor (null beim ersten Mal), neu = Bestwert übertroffen. */
export function bestwertNehmen(stand, schluessel, punkte) {
  const bisher = Object.hasOwn(stand, schluessel) ? stand[schluessel] : null;
  const neu = bisher != null && punkte > bisher;
  return { bisher, neu, bestwert: bisher == null || neu ? punkte : bisher, stand: { ...stand, [schluessel]: bisher == null || neu ? punkte : bisher } };
}
