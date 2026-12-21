// Lagentrainer: die Logik ohne Browser (Konzept konzept/offen/lagentrainer.md, Abschnitte 2, 4 und 6).
// Stelle = { saite, bund }: Saite 1 = hohes e … 6 = tiefes E, Bund vom Sattel gezählt (0 = leere Saite, E-1).
// Töne sind Tonklassen 0–11 (0 = C): die Oktave spielt keine Rolle. Zufall und Zeit kommen als Parameter herein,
// damit alles mit festen Werten prüfbar ist. Die Seite (docs/lagen/lagen.js) zeichnet, tippt und stellt den Ablauf.

// ---------------------------------------------------------------- Griffbrett
// Leere Saiten der Gitarre in Normalstimmung als MIDI-Töne, Saite 1 bis 6 (besetzung.toml, instrument.gitarre – der Test vergleicht)
export const SAITEN = [64, 59, 55, 50, 45, 40];
export const SAITENNAMEN = ["e", "H", "G", "D", "A", "E"];
export const MAX_BUND = 15;      // Lage 12 reicht bis Bund 15 (E-11)
export const MAX_LAGE = 12;
export const EINLAGEN = [3, 5, 7, 9, 12, 15];   // Punkteinlagen am Griffbrett; 12 ist die Doppelte

// Tonnamen deutsch, der erste Name ist der auf der Seite übliche (Kreuz und B), der zweite der andere (E-3)
export const NAMEN = [["C"], ["Cis", "Des"], ["D"], ["Dis", "Es"], ["E"], ["F"], ["Fis", "Ges"], ["G"], ["Gis", "As"], ["A"], ["B", "Ais"], ["H"]];
export const STAMMTOENE = [0, 2, 4, 5, 7, 9, 11];   // C D E F G A H
export const ALLE_TOENE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
export const VORRAT = { stamm: STAMMTOENE, alle: ALLE_TOENE };

export const klasse = (midi) => ((midi % 12) + 12) % 12;
export const istStammton = (k) => NAMEN[k].length === 1;
export const tonName = (k) => NAMEN[k][0];
// Für die Rückmeldung: beide Namen, wo es zwei gibt („Fis = Ges“, E-3)
export const tonText = (k) => NAMEN[k].join(" = ");
export const tonKnopf = (k) => NAMEN[k].join(" / ");

export const saiteName = (saite) => SAITENNAMEN[saite - 1];
export const midiAn = (stelle) => SAITEN[stelle.saite - 1] + stelle.bund;
export const tonAn = (stelle) => klasse(midiAn(stelle));
export const gleich = (a, b) => a.saite === b.saite && a.bund === b.bund;

const ROEM = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
export const roemisch = (n) => ROEM[n] ?? String(n);
export const lageName = (lage) => (lage === 0 ? "0. Lage" : `${roemisch(lage)}. Lage`);

// Die Bünde einer Lage: n bis n + 3; die 0. Lage sind die leeren Saiten und die Bünde 1–4 (E-2)
export function lageBuende(lage) {
  if (!Number.isInteger(lage) || lage < 0 || lage > MAX_LAGE) throw new RangeError(`Lage ${lage}`);
  const von = Math.max(1, lage);
  return { von, bis: von + 3, leer: lage === 0 };
}
// „V. Lage · Bund 5–8“, die 0. Lage „0. Lage · leere Saiten und Bund 1–4“
export function lageUeberschrift(lage) {
  const { von, bis, leer } = lageBuende(lage);
  return `${lageName(lage)} · ${leer ? "leere Saiten und " : ""}Bund ${von}–${bis}`;
}
export function stellenText(stelle) {
  return stelle.bund === 0 ? `${stelle.saite}. Saite · leer` : `${stelle.saite}. Saite · Bund ${stelle.bund}`;
}
// „VII. Lage · 3. Saite · Bund 10“, „0. Lage · 5. Saite · leer“
export const frageText = (lage, stelle) => `${lageName(lage)} · ${stellenText(stelle)}`;

// Alle Stellen einer Lage, Saite 1 bis 6, je Saite von links nach rechts (die 0. Lage: 30, sonst 24)
export function stellen(lage) {
  const { von, bis, leer } = lageBuende(lage);
  const liste = [];
  for (let saite = 1; saite <= 6; saite++)
    for (let bund = leer ? 0 : von; bund <= bis; bund++) liste.push({ saite, bund });
  return liste;
}
export const inLage = (lage, stelle) => stellen(lage).some((s) => gleich(s, stelle));
export const stellenVonTon = (lage, k) => stellen(lage).filter((s) => tonAn(s) === k);
export const stellenImVorrat = (lage, vorrat = STAMMTOENE) => stellen(lage).filter((s) => vorrat.includes(tonAn(s)));
export const bundText = (b) => (b === 0 ? "leer" : String(b));

// ---------------------------------------------------------------- Fragen ziehen
// Eine Stelle bzw. einen Ton nach Gewicht ziehen. `nicht(e)`: nie diesen (es sei denn, es bliebe nichts übrig).
export function ziehe(liste, { gewicht = () => 1, zufall = Math.random, nicht = () => false } = {}) {
  let wahl = liste.filter((e) => !nicht(e));
  if (!wahl.length) wahl = liste;
  const w = wahl.map((e) => Math.max(0, gewicht(e)));
  const summe = w.reduce((a, b) => a + b, 0);
  if (!(summe > 0)) return wahl[Math.min(wahl.length - 1, Math.floor(zufall() * wahl.length))];
  let r = zufall() * summe;
  for (let i = 0; i < wahl.length; i++) { r -= w[i]; if (r < 0) return wahl[i]; }
  return wahl[wahl.length - 1];
}

// Die nächste Frage. art: "finden" (Wo ist überall ein A?) oder "benennen" (Welcher Ton ist das?). `gewicht(stelle)` ist
// ab Stufe 2 der Stand je Stelle; „Finden“ nimmt das höchste Gewicht der Stellen eines Tons. `letzte`: die Frage davor –
// nie zweimal dieselbe Stelle bzw. derselbe Ton hintereinander.
export function neueFrage({ lage, art, vorrat = STAMMTOENE, gewicht, zufall = Math.random, letzte = null }) {
  if (art === "benennen") {
    const s = ziehe(stellenImVorrat(lage, vorrat), {
      zufall, gewicht,
      nicht: (st) => !!letzte && ((letzte.art === "benennen" && gleich(letzte.stelle, st)) || (letzte.art === "finden" && tonAn(st) === letzte.ton)),
    });
    return { art, lage, stelle: s, ton: tonAn(s) };
  }
  const toene = vorrat.filter((k) => stellenVonTon(lage, k).length > 0);
  const ton = ziehe(toene, {
    zufall,
    gewicht: gewicht ? (k) => Math.max(...stellenVonTon(lage, k).map(gewicht)) : undefined,
    nicht: (k) => !!letzte && letzte.ton === k,
  });
  return { art: "finden", lage, ton, stellen: stellenVonTon(lage, ton) };
}

// Welche Aufgabe als Nächste kommt: „finden“ und „benennen“ gelten für sich, „beides“ wechselt ab (der Anfang nach Zufall)
export function naechsteArt(aufgabe, nr, zufall = Math.random, ersteArt = null) {
  if (aufgabe === "finden" || aufgabe === "benennen") return aufgabe;
  const erste = ersteArt || (zufall() < 0.5 ? "finden" : "benennen");
  const andere = erste === "finden" ? "benennen" : "finden";
  return nr % 2 === 0 ? erste : andere;
}

// ---------------------------------------------------------------- Zeit
// Stoppuhr, die steht, solange die Seite nicht sichtbar ist (anderer Tab, Bildschirm aus). Zeiten in Millisekunden von außen.
export class Uhr {
  constructor() { this.summe = 0; this.seit = null; }
  start(jetzt) { if (this.seit === null) this.seit = jetzt; }
  halt(jetzt) { if (this.seit !== null) { this.summe += Math.max(0, jetzt - this.seit); this.seit = null; } }
  laeuft() { return this.seit !== null; }
  sekunden(jetzt) { return (this.summe + (this.seit === null ? 0 : Math.max(0, jetzt - this.seit))) / 1000; }
}

// ---------------------------------------------------------------- Punkte (Startwerte, Abschnitt 4)
export const REGELN = {
  basis: 10,          // eine Antwort ohne Fehler
  abzug: 4,           // je Fehltipp
  tempoMax: 5,        // bis zu so viele Punkte fürs Tempo
  tempoVoll: 2,       // Sekunden: bis hierher die vollen Tempo-Punkte
  tempoNull: 6,       // Sekunden: ab hier keine; dazwischen linear
  runde: 10,          // Fragen je Runde
  serieAb: 3,         // so viele Antworten fehlerfrei in Folge, bis die Serie angezeigt wird
};
export const MAX_PUNKTE = REGELN.basis + REGELN.tempoMax;

export function tempoPunkte(sek) {
  if (!(sek > REGELN.tempoVoll)) return REGELN.tempoMax;
  if (sek >= REGELN.tempoNull) return 0;
  return REGELN.tempoMax * (REGELN.tempoNull - sek) / (REGELN.tempoNull - REGELN.tempoVoll);
}

// Punkte einer Frage, ganzzahlig, 0 bis 15. `zeiten`: Benennen die Zeit bis zur Antwort (eine Zahl), Finden die Zeit je Stelle.
// Benennen mit Fehler: die Antwort endet die Frage, es gibt kein Tempo. Aufgelöst („Zeig’s mir“) gibt nichts.
export function punkteFrage({ art, fehler, aufgeloest, zeiten }) {
  if (aufgeloest) return 0;
  const basis = Math.max(0, REGELN.basis - REGELN.abzug * fehler);
  let tempo = 0;
  if (art === "finden") tempo = zeiten.length ? zeiten.reduce((a, t) => a + tempoPunkte(t), 0) / zeiten.length : 0;
  else if (fehler === 0 && zeiten.length) tempo = tempoPunkte(zeiten[0]);
  return Math.round(basis + tempo);
}

// ---------------------------------------------------------------- Eine Frage im Ablauf
// `sek`: die laufende Zeit der Runde in Sekunden (Uhr.sekunden). Die Funktionen ändern den Stand und melden, was geschah.
export function starteFrage(frage, sek = 0) {
  return { frage, fehler: 0, fehlerStellen: [], gefunden: [], zeiten: [], marke: sek, aufgeloest: false, fertig: false, antwort: null };
}

// Finden: eine Stelle angetippt. → { art: "richtig" | "falsch" | "doppelt" | "nichts", ton }
export function tippe(st, stelle, sek) {
  if (st.frage.art !== "finden" || st.fertig || !inLage(st.frage.lage, stelle)) return { art: "nichts" };
  if (st.gefunden.some((s) => gleich(s, stelle)) || st.fehlerStellen.some((f) => gleich(f.stelle, stelle))) return { art: "doppelt", ton: tonAn(stelle) };
  const ton = tonAn(stelle);
  if (ton === st.frage.ton) {
    st.gefunden.push({ saite: stelle.saite, bund: stelle.bund });
    st.zeiten.push(Math.max(0, sek - st.marke));
    st.marke = sek;
    if (st.gefunden.length === st.frage.stellen.length) st.fertig = true;
    return { art: "richtig", ton, fertig: st.fertig };
  }
  st.fehler++;
  st.fehlerStellen.push({ stelle: { saite: stelle.saite, bund: stelle.bund }, ton });
  return { art: "falsch", ton };
}

// Finden: „Zeig’s mir“ – die noch nicht gefundenen Stellen werden gezeigt und zählen als nicht gewusst. → die gezeigten Stellen
export function loese(st) {
  if (st.frage.art !== "finden" || st.fertig) return [];
  const offen = st.frage.stellen.filter((s) => !st.gefunden.some((g) => gleich(g, s)));
  for (const s of offen) st.fehlerStellen.push({ stelle: { saite: s.saite, bund: s.bund }, ton: st.frage.ton });
  st.aufgeloest = true; st.fertig = true;
  return offen;
}

// Benennen: ein Tonname gewählt (Tonklasse 0–11). → { art: "richtig" | "falsch" | "nichts", ton } (ton: die richtige Antwort)
export function antworte(st, k, sek) {
  if (st.frage.art !== "benennen" || st.fertig) return { art: "nichts" };
  st.fertig = true; st.antwort = k;
  if (k === st.frage.ton) { st.zeiten = [Math.max(0, sek - st.marke)]; return { art: "richtig", ton: st.frage.ton }; }
  st.fehler = 1;
  st.fehlerStellen = [{ stelle: { saite: st.frage.stelle.saite, bund: st.frage.stelle.bund }, ton: st.frage.ton }];
  return { art: "falsch", ton: st.frage.ton };
}

// Das Ergebnis einer fertigen Frage
export function ergebnis(st) {
  const f = st.frage;
  return {
    art: f.art, lage: f.lage, ton: f.ton,
    fehler: st.fehler, aufgeloest: st.aufgeloest, zeiten: [...st.zeiten],
    fehlerStellen: st.fehlerStellen.map((x) => ({ stelle: { ...x.stelle }, ton: x.ton })),
    punkte: punkteFrage({ art: f.art, fehler: st.fehler, aufgeloest: st.aufgeloest, zeiten: st.zeiten }),
  };
}
export const fehlerfrei = (e) => e.fehler === 0 && !e.aufgeloest;

// ---------------------------------------------------------------- Serie, Sterne, Runde
export const serieNach = (serie, ohneFehler) => (ohneFehler ? serie + 1 : 0);
export function laengsteSerie(ergebnisse) {
  let s = 0, max = 0;
  for (const e of ergebnisse) { s = serieNach(s, fehlerfrei(e)); max = Math.max(max, s); }
  return max;
}

// Sterne nach dem Anteil fehlerfrei beantworteter Fragen, dieselben Grenzen wie `sterne` in bewertung.js (E-12): 60 / 80 / 95 %
export const sterne = (pct) => (pct >= 95 ? 3 : pct >= 80 ? 2 : pct >= 60 ? 1 : 0);
export const sterneText = (n) => "★".repeat(n) + "☆".repeat(3 - n);

// Die Auswertung einer Runde. `sass`: Töne, die ohne Fehler gefragt wurden; `nochNicht`: Töne mit Fehlern samt den Stellen,
// an denen sie geschahen (je Ton einmal, nach Tonklasse sortiert).
export function rundeAuswerten(ergebnisse) {
  const n = ergebnisse.length;
  const ohne = ergebnisse.filter(fehlerfrei).length;
  const pct = n ? Math.round((100 * ohne) / n) : 0;
  const fehlerTon = new Map();
  for (const e of ergebnisse) for (const x of e.fehlerStellen) {
    const l = fehlerTon.get(x.ton) || [];
    if (!l.some((s) => gleich(s, x.stelle))) l.push(x.stelle);
    fehlerTon.set(x.ton, l);
  }
  const sass = [...new Set(ergebnisse.filter((e) => fehlerfrei(e) && !fehlerTon.has(e.ton)).map((e) => e.ton))].sort((a, b) => a - b);
  const nochNicht = [...fehlerTon.entries()].sort((a, b) => a[0] - b[0])
    .map(([ton, st]) => ({ ton, stellen: st.sort((a, b) => a.saite - b.saite || a.bund - b.bund) }));
  return {
    n, punkte: ergebnisse.reduce((a, e) => a + e.punkte, 0), hoechstens: n * MAX_PUNKTE,
    fehlerfrei: ohne, prozent: pct, sterne: sterne(pct), serie: laengsteSerie(ergebnisse), sass, nochNicht,
  };
}

// ---------------------------------------------------------------- Einstellungen (localStorage `vk.lagen`, { v: 1, … })
// Der Speicher kommt als Parameter (wie kurs.js): ohne Browser prüfbar; ist er gesperrt, gilt die Wahl bis zum Neuladen.
// Spätere Stufen hängen weitere Felder an dasselbe Objekt; geschrieben wird immer der ganze Stand, nie ein Teil davon.
export const KEY = "vk.lagen";
export const AUFGABEN = ["finden", "benennen", "beides"];
export const VORGABE = { lage: 0, aufgabe: "beides", klang: true };

function stand(speicher) {
  try {
    const o = JSON.parse(speicher.getItem(KEY));
    return o && typeof o === "object" && !Array.isArray(o) && Number.isInteger(o.v) && o.v >= 1 ? o : { v: 1 };
  } catch { return { v: 1 }; }
}
// Die Wahl, geprüft: unbekannte oder unerlaubte Werte werden still durch die Vorgabe ersetzt. `lagen`: die angebotenen Lagen.
export function leseEinstellung(speicher, lagen = [0]) {
  const o = stand(speicher);
  return {
    lage: lagen.includes(o.lage) ? o.lage : VORGABE.lage,
    aufgabe: AUFGABEN.includes(o.aufgabe) ? o.aufgabe : VORGABE.aufgabe,
    klang: typeof o.klang === "boolean" ? o.klang : VORGABE.klang,
  };
}
export function schreibeEinstellung(speicher, teil) {
  try { speicher.setItem(KEY, JSON.stringify({ ...stand(speicher), ...teil })); return true; } catch { return false; }
}

// Die Zeile der Einstellungen: „0. Lage · beides · Klang an“
export const AUFGABEN_NAMEN = { finden: "Finden", benennen: "Benennen", beides: "beides" };
export const wahlZeile = ({ lage, aufgabe, klang }) => `${lageName(lage)} · ${AUFGABEN_NAMEN[aufgabe]} · Klang ${klang ? "an" : "aus"}`;
