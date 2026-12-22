// Lagentrainer: die Logik ohne Browser (Konzept konzept/erledigt/lagentrainer.md, Abschnitte 2, 4 und 6).
// Stelle = { saite, bund }: Saite 1 = die dünnste (Gitarre hohes e … 6 = tiefes E), Bund vom Sattel gezählt (0 = leere Saite, E-1).
// Die Stimmung (Stufe 5, Abschnitt 6a) kommt als letzter Parameter mit: Vorgabe die Gitarre, damit alle Aufrufe der Stufen 1 bis 4 gelten;
// E-Bass und Ukulele haben vier Saiten.
// Töne sind Tonklassen 0–11 (0 = C): die Oktave spielt keine Rolle. Zufall und Zeit kommen als Parameter herein,
// damit alles mit festen Werten prüfbar ist. Die Seite (docs/lagen/lagen.js) zeichnet, tippt und stellt den Ablauf.

// ---------------------------------------------------------------- Griffbrett
// Die Stimmungen: leere Saiten als MIDI-Töne, Saite 1 zuerst, und ihre Namen – wie in besetzung.toml (instrument.<id>.saiten und
// .saitennamen; tests/lagen-instrumente.test.mjs vergleicht jeden Wert). `id` ist die Kennung dort.
export const GITARRE = { id: "gitarre", saiten: [64, 59, 55, 50, 45, 40], namen: ["e", "H", "G", "D", "A", "E"] };
export const E_BASS = { id: "e-bass", saiten: [43, 38, 33, 28], namen: ["G", "D", "A", "E"] };
export const UKE_HOCH = { id: "uke-high", saiten: [69, 64, 60, 67], namen: ["A", "E", "C", "g"] };   // die 4. Saite ist reentrant: höher als die 3.
export const UKE_TIEF = { id: "uke-low", saiten: [69, 64, 60, 55], namen: ["A", "E", "C", "G"] };
export const STIMMUNGEN = [GITARRE, E_BASS, UKE_HOCH, UKE_TIEF];
export const SAITEN = GITARRE.saiten;           // wie bisher: die Gitarre
export const SAITENNAMEN = GITARRE.namen;
// Die Instrumente des Trainers (E-13, E-14): die Ukulele ist eines, „hohes g / low G“ (`uke`, „hoch“ | „tief“) wählt nur ihre Stimmung
export const INSTRUMENTE = ["gitarre", "e-bass", "ukulele"];
export const INSTRUMENT_NAMEN = { gitarre: "Gitarre", "e-bass": "E-Bass", ukulele: "Ukulele" };
export const UKE = ["hoch", "tief"];
export const UKE_NAMEN = { hoch: "hohes g", tief: "low G" };
export const stimmungVon = (instrument = "gitarre", uke = "hoch") =>
  instrument === "e-bass" ? E_BASS : instrument === "ukulele" ? (uke === "tief" ? UKE_TIEF : UKE_HOCH) : GITARRE;
// „Ukulele hohes g“ – der Name in der Zeile der Einstellungen und im Stand
export const instrumentText = (instrument = "gitarre", uke = "hoch") =>
  `${INSTRUMENT_NAMEN[instrument] ?? INSTRUMENT_NAMEN.gitarre}${instrument === "ukulele" ? " " + UKE_NAMEN[uke === "tief" ? "tief" : "hoch"] : ""}`;
export const MAX_BUND = 15;      // Lage 12 reicht bis Bund 15 (E-11)
export const MAX_LAGE = 12;
export const GEMISCHT = "gemischt";   // „Lage“ gemischt: Fragen aus allen Lagen, in denen schon ein Stern erreicht ist (Abschnitt 3.4)
export const FOKUS_LAGEN = [0, 2, 5, 7];
export const WEITERE_LAGEN = [1, 3, 4, 6, 8, 9, 10, 11, 12];
export const ALLE_LAGEN = Array.from({ length: MAX_LAGE + 1 }, (_, i) => i);
// „Nächste Lage ▶“ (E-24): erst die Fokus-Lagen 0 → 2 → 5 → 7, dann I., III., IV., VI., VIII. … XII.; nach der XII. wieder die 0. Lage
export const LAGEN_FOLGE = [...FOKUS_LAGEN, ...WEITERE_LAGEN];
export const naechsteLageNach = (lage) => LAGEN_FOLGE[(LAGEN_FOLGE.indexOf(lage) + 1) % LAGEN_FOLGE.length];
export const EINLAGEN = [3, 5, 7, 9, 12, 15];   // Punkteinlagen am Griffbrett; 12 ist die Doppelte

// Tonnamen deutsch, der erste Name ist der auf der Seite übliche (Kreuz und B), der zweite der andere (E-3)
export const NAMEN = [["C"], ["Cis", "Des"], ["D"], ["Dis", "Es"], ["E"], ["F"], ["Fis", "Ges"], ["G"], ["Gis", "As"], ["A"], ["B", "Ais"], ["H"]];
export const STAMMTOENE = [0, 2, 4, 5, 7, 9, 11];   // C D E F G A H
export const ALLE_TOENE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
export const VORRAT = { stamm: STAMMTOENE, alle: ALLE_TOENE };
export const TOENE = ["stamm", "alle"];                         // die Einstellung „Töne“: Stammtöne · alle zwölf
export const TOENE_NAMEN = { stamm: "Stammtöne", alle: "alle zwölf" };
export const vorratVon = (toene) => VORRAT[toene] || STAMMTOENE;
// Tasten am Rechner (E-3): die Buchstaben C D E F G A H nennen den Ton, B ist B (Ais); Umschalt + C D F G A ist der Ton mit Kreuz
// (Cis Dis Fis Gis Ais – gleich Des Es Ges As B, beide Namen gelten). → die Tonklasse oder null (auch wenn der Ton nicht im Vorrat ist)
const TASTEN = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, h: 11, b: 10 };
const TASTEN_KREUZ = { c: 1, d: 3, f: 6, g: 8, a: 10 };
export function tonVonTaste(taste, umschalt = false, vorrat = STAMMTOENE) {
  const t = String(taste).toLowerCase();
  if (t.length !== 1) return null;
  const kreuz = umschalt ? TASTEN_KREUZ[t] : undefined;
  const k = kreuz !== undefined && vorrat.includes(kreuz) ? kreuz : TASTEN[t];   // Umschalt + E: kein Eis, der Buchstabe gilt; mit Stammtönen gilt Umschalt + F wie bisher als F
  return k !== undefined && vorrat.includes(k) ? k : null;
}

// Der Notenkreis (E-30): die zwölf Töne chromatisch wie eine Uhr, C oben, im Uhrzeigersinn Halbton für Halbton; ein Platz gehört der Tonklasse
// (0–11), auch wenn der Ton nicht im Vorrat ist (mit Stammtönen bleiben die Plätze der Töne mit Vorzeichen leer). → { x, y } auf dem Einheitskreis,
// x nach rechts, y nach unten: C (0) = (0, −1), Fis (6) = (0, 1)
export const kreisPlatz = (k) => ({ x: Math.round(Math.sin((k * Math.PI) / 6) * 1e6) / 1e6 + 0, y: 0 - Math.round(Math.cos((k * Math.PI) / 6) * 1e6) / 1e6 });

export const klasse = (midi) => ((midi % 12) + 12) % 12;
export const istStammton = (k) => NAMEN[k].length === 1;
export const tonName = (k) => NAMEN[k][0];
// Für die Rückmeldung: beide Namen, wo es zwei gibt („Fis = Ges“, E-3)
export const tonText = (k) => NAMEN[k].join(" = ");
export const tonKnopf = (k) => NAMEN[k].join(" / ");
// Für Listen: beide Namen eng („Fis/Ges“), und der Name, nach dem gefragt wird: `name` ist 0 oder 1 (E-3, „Wo ist überall ein Ges?“)
export const tonPaar = (k) => NAMEN[k].join("/");
export const tonAls = (k, name = 0) => NAMEN[k][name] ?? NAMEN[k][0];
export const frageName = (frage) => tonAls(frage.ton, frage.name || 0);

export const saiteName = (saite, stimmung = GITARRE) => stimmung.namen[saite - 1];
export const midiAn = (stelle, stimmung = GITARRE) => stimmung.saiten[stelle.saite - 1] + stelle.bund;
export const tonAn = (stelle, stimmung = GITARRE) => klasse(midiAn(stelle, stimmung));
export const gleich = (a, b) => a.saite === b.saite && a.bund === b.bund;

const ROEM = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
export const roemisch = (n) => ROEM[n] ?? String(n);
export const lageName = (lage) => (lage === GEMISCHT ? "gemischt" : lage === 0 ? "0. Lage" : `${roemisch(lage)}. Lage`);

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

// Alle Stellen einer Lage, Saite 1 bis zur letzten, je Saite von links nach rechts (Gitarre: die 0. Lage 30, sonst 24; vier Saiten: 20 bzw. 16)
export function stellen(lage, stimmung = GITARRE) {
  const { von, bis, leer } = lageBuende(lage);
  const liste = [];
  for (let saite = 1; saite <= stimmung.saiten.length; saite++)
    for (let bund = leer ? 0 : von; bund <= bis; bund++) liste.push({ saite, bund });
  return liste;
}
export const inLage = (lage, stelle, stimmung = GITARRE) => stellen(lage, stimmung).some((s) => gleich(s, stelle));
export const stellenVonTon = (lage, k, stimmung = GITARRE) => stellen(lage, stimmung).filter((s) => tonAn(s, stimmung) === k);
export const stellenImVorrat = (lage, vorrat = STAMMTOENE, stimmung = GITARRE) => stellen(lage, stimmung).filter((s) => vorrat.includes(tonAn(s, stimmung)));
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
// Keine Frage doppelt (E-32): `schon` sind alle Fragen dieser Runde bisher (die letzte darf auch allein als `letzte` kommen). Ausgeschlossen ist,
// was schon gefragt wurde – Benennen dieselbe Stelle (bei „gemischt“ samt Lage), Finden derselbe Ton in derselben Lage. Reicht der Vorrat nicht
// mehr, kommt jede Frage ein weiteres Mal, die am seltensten gefragten zuerst (und nie dieselbe direkt nach sich selbst); die Gewichte nach
// Stand gelten innerhalb der noch erlaubten Auswahl.
// Mit Vorzeichen (E-3): „Finden“ fragt im Wechsel mit einem der beiden Namen (`frage.name`, 0 oder 1 nach Zufall; „Fis“ und „Ges“
// verlangen dieselben Stellen). Lage `GEMISCHT`: erst eine der Lagen aus `lagen` ziehen (Gewicht = Mittel der Gewichte ihrer Stellen),
// dann wie sonst – die Frage trägt die gezogene Lage.
export const frageKey = (f) => (f.art === "benennen" ? `b|${f.lage}|${stellenKey(f.stelle)}` : `f|${f.lage}|${f.ton}`);
export function neueFrage({ lage, lagen = [], art, vorrat = STAMMTOENE, gewicht, zufall = Math.random, letzte = null, schon = [], stimmung = GITARRE }) {
  if (!letzte && schon.length) letzte = schon[schon.length - 1];
  const gefragt = new Map();
  for (const f of schon) gefragt.set(frageKey(f), (gefragt.get(frageKey(f)) || 0) + 1);
  // Alle möglichen Fragen der Lage(n), in der Reihenfolge wie bisher; `gew` = Gewicht der Frage (Finden: das höchste seiner Stellen)
  const moegliche = (l) => (art === "benennen"
    ? stellenImVorrat(l, vorrat, stimmung).map((s) => ({ lage: l, art, stelle: s, ton: tonAn(s, stimmung) }))
    : vorrat.filter((k) => stellenVonTon(l, k, stimmung).length > 0).map((k) => ({ lage: l, art, ton: k, stellen: stellenVonTon(l, k, stimmung) })));
  const gew = gewicht ? (q) => (art === "benennen" ? gewicht(q.stelle) : Math.max(...q.stellen.map(gewicht))) : undefined;
  const nicht = (q) => !!letzte && (art === "benennen"
    ? (letzte.art === "benennen" && gleich(letzte.stelle, q.stelle)) || (letzte.art === "finden" && q.ton === letzte.ton)
    : letzte.ton === q.ton);
  const alle = (lagen_) => lagen_.flatMap(moegliche);
  const einzeln = lage === GEMISCHT ? lagen : [lage];
  if (lage === GEMISCHT && !lagen.length) throw new RangeError("gemischt ohne Lagen");
  // Die erlaubte Auswahl: die Fragen mit der kleinsten Zahl bisheriger Stellungen, darunter die, die nicht direkt auf sich selbst folgen
  const pool = alle(einzeln), zahl = (q) => gefragt.get(frageKey(q)) || 0;
  let erlaubt = [];
  for (const n of [...new Set(pool.map(zahl))].sort((x, y) => x - y)) { erlaubt = pool.filter((q) => zahl(q) === n && !nicht(q)); if (erlaubt.length) break; }
  if (!erlaubt.length) erlaubt = pool;   // nur die eine Frage von eben ist möglich: besser sie noch einmal als keine
  let q;
  if (lage === GEMISCHT) {
    const lagenOk = einzeln.filter((l) => erlaubt.some((x) => x.lage === l));
    const mittel = (l) => { const st = stellenImVorrat(l, vorrat, stimmung); return st.reduce((a, s) => a + gewicht(s), 0) / (st.length || 1); };
    const gezogen = ziehe(lagenOk, { zufall, gewicht: gewicht ? mittel : undefined });
    q = ziehe(erlaubt.filter((x) => x.lage === gezogen), { zufall, gewicht: gew });
  } else q = ziehe(erlaubt, { zufall, gewicht: gew });
  if (art === "benennen") return { art, lage: q.lage, stelle: q.stelle, ton: q.ton };
  const name = NAMEN[q.ton].length > 1 && zufall() < 0.5 ? 1 : 0;   // nur Töne mit Vorzeichen brauchen den Zufall
  return { art: "finden", lage: q.lage, ton: q.ton, name, stellen: q.stellen };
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

// Der Zeitbonus als Anteil 0 … 1 nach `sek` Sekunden seit Frage bzw. seit der letzten gefundenen Stelle: voll bis tempoVoll, dann linear bis leer bei
// tempoNull – genau die Kurve von tempoPunkte, für den Balken der Seite (E-29)
export const tempoAnteil = (sek) => tempoPunkte(sek) / REGELN.tempoMax;

// Der Zeitbonus einer beantworteten Frage als Anteil 0 … 1 – genau der Tempo-Teil von punkteFrage: Benennen die Zeit der Antwort (ohne Fehler),
// Finden das Mittel über alle Stellen; aufgelöst („Zeig’s mir“) oder Benennen mit Fehler: nichts
export function tempoAnteilFrage({ art, fehler, aufgeloest, zeiten }) {
  if (aufgeloest || !zeiten.length) return 0;
  if (art === "finden") return zeiten.reduce((a, t) => a + tempoAnteil(t), 0) / zeiten.length;
  return fehler === 0 ? tempoAnteil(zeiten[0]) : 0;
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
export function starteFrage(frage, sek = 0, stimmung = GITARRE) {
  return { frage, stimmung, fehler: 0, fehlerStellen: [], gefunden: [], zeiten: [], marke: sek, aufgeloest: false, fertig: false, antwort: null };
}

// Finden: eine Stelle angetippt. → { art: "richtig" | "falsch" | "doppelt" | "nichts", ton }
export function tippe(st, stelle, sek) {
  const stimmung = st.stimmung || GITARRE;
  if (st.frage.art !== "finden" || st.fertig || !inLage(st.frage.lage, stelle, stimmung)) return { art: "nichts" };
  if (st.gefunden.some((s) => gleich(s, stelle)) || st.fehlerStellen.some((f) => gleich(f.stelle, stelle))) return { art: "doppelt", ton: tonAn(stelle, stimmung) };
  const ton = tonAn(stelle, stimmung);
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

// Das Ergebnis einer fertigen Frage. `antworten`: je Stelle, die dabei geprüft wurde, richtig oder falsch (mit Zeit in Sekunden) –
// daraus entsteht der Stand je Stelle. Benennen: die gefragte Stelle. Finden: jede gefundene Stelle (richtig, mit ihrer Zeit), jede
// falsch angetippte und jede aufgelöste (falsch; dort wurde der Ton verwechselt bzw. nicht gewusst).
export function ergebnis(st) {
  const f = st.frage;
  const antworten = f.art === "finden"
    ? [...st.gefunden.map((s, i) => ({ stelle: { saite: s.saite, bund: s.bund }, richtig: true, zeit: st.zeiten[i] ?? null })),
       ...st.fehlerStellen.map((x) => ({ stelle: { ...x.stelle }, richtig: false, zeit: null }))]
    : [{ stelle: { saite: f.stelle.saite, bund: f.stelle.bund }, richtig: st.fehler === 0, zeit: st.fehler === 0 ? (st.zeiten[0] ?? null) : null }];
  return {
    art: f.art, lage: f.lage, ton: f.ton,
    fehler: st.fehler, aufgeloest: st.aufgeloest, zeiten: [...st.zeiten],
    fehlerStellen: st.fehlerStellen.map((x) => ({ stelle: { ...x.stelle }, ton: x.ton })),
    antworten,
    punkte: punkteFrage({ art: f.art, fehler: st.fehler, aufgeloest: st.aufgeloest, zeiten: st.zeiten }),
  };
}
export const fehlerfrei = (e) => e.fehler === 0 && !e.aufgeloest;
// Die Punkte einer Frage in Antwort und Tempo geteilt (E-29): Antwort = 10 minus 4 je Fehler (nie unter 0, aufgelöst 0), Tempo = der Rest.
// Die Basis ist ganzzahlig, darum steckt die ganze Rundung im Tempo-Anteil, und Antwort + Tempo ist genau `e.punkte`.
export function punkteAufgeteilt(e) {
  const antwort = e.aufgeloest ? 0 : Math.max(0, REGELN.basis - REGELN.abzug * e.fehler);
  return { antwort, tempo: e.punkte - antwort };
}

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
  const teile = ergebnisse.map(punkteAufgeteilt);
  return {
    n, punkte: ergebnisse.reduce((a, e) => a + e.punkte, 0), hoechstens: n * MAX_PUNKTE,
    antwortPunkte: teile.reduce((a, t) => a + t.antwort, 0), antwortHoechstens: n * REGELN.basis,   // E-29: Antworten und Tempo getrennt, zusammen `punkte`
    tempoPunkte: teile.reduce((a, t) => a + t.tempo, 0), tempoHoechstens: n * REGELN.tempoMax,
    fehlerfrei: ohne, prozent: pct, sterne: sterne(pct), serie: laengsteSerie(ergebnisse), sass, nochNicht,
  };
}

// ---------------------------------------------------------------- Stand je Stelle (Abschnitt 4)
// Je Stelle die letzten drei Antworten, [richtig 1/0, Sekunden oder null], die jüngste zuletzt. Daraus der Stand:
//   sitzt   = die letzten drei richtig, im Schnitt unter 3 s;
//   geht    = die letzten zwei richtig (auch wenn erst eine Antwort da ist und sie richtig war);
//   unsicher = alles andere; neu = noch nie gefragt.
export const GEWICHT = { neu: 3, unsicher: 4, geht: 2, sitzt: 1 };
export const STAND_NAMEN = ["neu", "unsicher", "geht", "sitzt"];
export const STAND_TEXT = { neu: "noch nie gefragt", unsicher: "unsicher", geht: "geht", sitzt: "sitzt" };
export const SITZT_SCHNITT = 3;   // Sekunden
export const stellenKey = (s) => `${s.saite}.${s.bund}`;

export function standVon(antworten) {
  if (!Array.isArray(antworten) || !antworten.length) return "neu";
  const drei = antworten.slice(-3), zwei = antworten.slice(-2);
  if (drei.length === 3 && drei.every((a) => a[0] === 1)) {
    const zeiten = drei.map((a) => a[1]).filter((t) => typeof t === "number");
    if (zeiten.length === 3 && zeiten.reduce((a, b) => a + b, 0) / 3 < SITZT_SCHNITT) return "sitzt";
  }
  return zwei.every((a) => a[0] === 1) ? "geht" : "unsicher";
}

export const leererStand = () => ({ stellen: {}, beste: {}, blitz: {}, abzeichen: {} });
export const standAn = (stand, stelle) => standVon(stand.stellen[stellenKey(stelle)]);
// Das Gewicht einer Stelle für `neueFrage`: neu 3, unsicher 4, geht 2, sitzt 1
export const gewichtAus = (stand) => (stelle) => GEWICHT[standAn(stand, stelle)];

// Die Antworten einer fertigen Frage (`ergebnis(st).antworten`) in den Stand eintragen; behalten werden die letzten drei je Stelle
export function lerne(stand, e) {
  for (const a of e.antworten || []) {
    const k = stellenKey(a.stelle);
    const neu = [a.richtig ? 1 : 0, a.richtig && typeof a.zeit === "number" ? Math.round(a.zeit * 10) / 10 : null];
    stand.stellen[k] = [...(stand.stellen[k] || []), neu].slice(-3);
  }
  return stand;
}

// Bestes Ergebnis je Lage, Aufgabe und Tonvorrat: die meisten Sterne und die meisten Punkte, je für sich (so zeigt die Lagen-Übersicht
// die Sterne, auch wenn eine spätere Runde mehr Punkte, aber weniger Sterne brachte). → { sterne, punkte, rekord, davor }
export const besteKey = (lage, aufgabe, vorrat = "stamm") => `${lage}.${aufgabe}.${vorrat}`;
export function merkeBeste(stand, lage, aufgabe, vorrat, a) {
  const k = besteKey(lage, aufgabe, vorrat), davor = stand.beste[k] ? { ...stand.beste[k] } : null;
  const neu = { sterne: Math.max(a.sterne, davor?.sterne ?? 0), punkte: Math.max(a.punkte, davor?.punkte ?? 0) };
  stand.beste[k] = neu;
  return { ...neu, rekord: !davor || a.sterne > davor.sterne || a.punkte > davor.punkte, davor };
}
export const besteAn = (stand, lage, aufgabe, vorrat = "stamm") => stand.beste[besteKey(lage, aufgabe, vorrat)] || null;
// Die meisten Sterne einer Lage über alle Aufgaben (für die kleinen Kacheln) – im gewählten Tonvorrat
export const besteSterne = (stand, lage, vorrat = "stamm") => Math.max(0, ...AUFGABEN.map((a) => besteAn(stand, lage, a, vorrat)?.sterne ?? 0));
// „gemischt“ (Abschnitt 3.4): die Lagen, in denen irgendwo ein Stern erreicht ist – in irgendeiner Aufgabe und mit irgendeinem Tonvorrat
export const lagenMitStern = (stand) => ALLE_LAGEN.filter((l) => TOENE.some((v) => besteSterne(stand, l, v) >= 1));

// Alle Stellen des Griffbretts, Bund 0 bis 15 (für „Mein Griffbrett“): Gitarre 96, E-Bass und Ukulele je 64; gezählt wird je Tonvorrat (E-4)
export function alleStellen(stimmung = GITARRE) {
  const l = [];
  for (let saite = 1; saite <= stimmung.saiten.length; saite++) for (let bund = 0; bund <= MAX_BUND; bund++) l.push({ saite, bund });
  return l;
}
// Wie viele der Stellen im Tonvorrat sitzen, geht, unsicher oder neu sind: { gesamt, sitzen, je: { neu, unsicher, geht, sitzt } }
export function zaehle(stand, liste, vorrat = STAMMTOENE, stimmung = GITARRE) {
  const je = { neu: 0, unsicher: 0, geht: 0, sitzt: 0 };
  let gesamt = 0;
  for (const s of liste ?? alleStellen(stimmung)) { if (!vorrat.includes(tonAn(s, stimmung))) continue; gesamt++; je[standAn(stand, s)]++; }
  return { gesamt, sitzen: je.sitzt, je };
}
export const sitzenText = ({ sitzen, gesamt }) => `${sitzen} von ${gesamt} Stellen sitzen`;

// ---------------------------------------------------------------- Blitzrunde (Abschnitt 5, E-4)
// 60 Sekunden, so viele „Benennen“-Fragen wie möglich in einer Lage; ein Fehler kostet 3 Sekunden. Gezählt werden die richtigen Antworten;
// der Bestwert gilt je Lage und Tonvorrat („5.stamm“) und liegt im Stand des Instruments unter `blitz`. Die Uhr ist die `Uhr` oben (sie steht,
// wenn die Seite nicht sichtbar ist) – die Zeit der Rückmeldung nach einem Fehler läuft nicht mit.
export const BLITZ = { sekunden: 60, strafe: 3 };
// Wie viele Sekunden noch bleiben: die Uhr der Runde in Sekunden und die Zahl der Fehler
export const blitzRest = (uhrSek, fehler) => Math.max(0, BLITZ.sekunden - uhrSek - BLITZ.strafe * fehler);
export const blitzKey = (lage, vorrat = "stamm") => `${lage}.${vorrat}`;
export const blitzBest = (stand, lage, vorrat = "stamm") => stand.blitz?.[blitzKey(lage, vorrat)] ?? null;
// Den Bestwert merken (nur, wenn er höher ist; 0 richtige zählen nicht). → { best, rekord, davor }: rekord heißt „über dem alten“, auch beim ersten
export function merkeBlitz(stand, lage, vorrat, richtig) {
  if (!stand.blitz) stand.blitz = {};
  const k = blitzKey(lage, vorrat), davor = stand.blitz[k] ?? null;
  const rekord = richtig > 0 && (davor === null || richtig > davor);
  if (rekord) stand.blitz[k] = richtig;
  return { best: stand.blitz[k] ?? null, rekord, davor };
}
// Ist eine Blitzrunde für diese Wahl möglich? „gemischt“ hat keine (der Bestwert gilt je Lage)
export const blitzMoeglich = (lage) => Number.isInteger(lage) && lage >= 0 && lage <= MAX_LAGE;

// ---------------------------------------------------------------- Abzeichen (Abschnitt 5, E-4, E-7)
// Nur Meilensteine, jedes mit Datum; einmal erreicht bleibt es, auch wenn eine Stelle später wieder unsicher wird (es liegt im Stand unter
// `abzeichen`, „id“ → „JJJJ-MM-TT“, und wird nur durch „Stand zurücksetzen“ gelöscht). „sitzt“ ist der Stand je Stelle aus Abschnitt 4.
//   „0. Lage sitzt“ und „Vier Lagen“ zählen je Tonvorrat getrennt (Stammtöne bzw. alle zwölf; mit allen zwölf sitzen auch die Stammtöne,
//   beide Abzeichen kommen dann zusammen); „Mit Vorzeichen“ und „Ganzes Griffbrett“ sind ihrem Wesen nach „alle zwölf“.
export const ABZEICHEN = [
  ...TOENE.map((v) => ({ id: `lage0.${v}`, art: "lagen", lagen: [0], vorrat: v, titel: `0. Lage sitzt · ${TOENE_NAMEN[v]}` })),
  ...TOENE.map((v) => ({ id: `vier.${v}`, art: "lagen", lagen: FOKUS_LAGEN, vorrat: v, titel: `Vier Lagen · ${TOENE_NAMEN[v]}` })),
  { id: "vorzeichen", art: "sterne", titel: "Mit Vorzeichen" },
  { id: "brett", art: "brett", titel: "Ganzes Griffbrett" },
];
const stellenVon = (lagen, stimmung = GITARRE) => {
  const gesehen = new Set(), liste = [];
  for (const l of lagen) for (const s of stellen(l, stimmung)) if (!gesehen.has(stellenKey(s))) { gesehen.add(stellenKey(s)); liste.push(s); }
  return liste;
};
// Wie weit ein Abzeichen ist: { erreicht (jetzt), zahl: "n von m" bzw. null, was: die Bedingung in Worten, fortschritt: kurzer Text }
export function abzeichenLage(stand, a, stimmung = GITARRE) {
  if (a.art === "sterne") {
    const best = Math.max(0, ...ALLE_LAGEN.flatMap((l) => AUFGABEN.map((aufg) => besteAn(stand, l, aufg, "alle")?.sterne ?? 0)));
    return { erreicht: best >= 3, was: "Eine Lage, alle zwölf Töne auf ★★★.", fortschritt: best ? `bisher ${sterneText(best)}` : "noch keine Runde mit allen zwölf Tönen" };
  }
  const liste = a.art === "brett" ? alleStellen(stimmung) : stellenVon(a.lagen, stimmung);
  const z = zaehle(stand, liste, vorratVon(a.art === "brett" ? "alle" : a.vorrat), stimmung);
  const wo = a.art === "brett" ? "Das ganze Griffbrett" : a.lagen.length === 1 ? lageName(a.lagen[0]) : "0., 2., 5., 7. Lage";
  return { erreicht: z.gesamt > 0 && z.sitzen === z.gesamt, was: `${wo}: alle ${z.gesamt} Stellen sitzen.`, fortschritt: `${z.sitzen} von ${z.gesamt} sitzen` };
}
// Nach jeder Antwort und am Rundenende: neu erreichte Abzeichen mit dem Datum `heute` („JJJJ-MM-TT“) eintragen. → die Kennungen der neuen
export function pruefeAbzeichen(stand, heute, stimmung = GITARRE) {
  if (!stand.abzeichen) stand.abzeichen = {};
  const neu = [];
  for (const a of ABZEICHEN) if (!stand.abzeichen[a.id] && abzeichenLage(stand, a, stimmung).erreicht) { stand.abzeichen[a.id] = heute; neu.push(a.id); }
  return neu;
}
export const abzeichenZahl = (stand) => ABZEICHEN.filter((a) => stand.abzeichen?.[a.id]).length;
export const heuteIso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const datumText = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? `${+m[3]}.${+m[2]}.${m[1]}` : ""; };

// ---------------------------------------------------------------- Einstellungen und Stand (localStorage `vk.lagen`, { v: 1, … })
// Der Speicher kommt als Parameter (wie kurs.js): ohne Browser prüfbar; ist er gesperrt, gilt die Wahl bis zum Neuladen.
// Ein Schlüssel für alles: Einstellungen (instrument, uke, lage, aufgabe, töne, klang, antworten) und je Instrument der Stand unter `instrumente` –
//   { v: 1, instrument, uke, lage, aufgabe, toene, klang, instrumente: { gitarre: { stellen: { "3.10": [[1, 1.8], [0, null], …] }, beste: { "5.beides.stamm": { sterne, punkte } },
//     blitz: { "5.stamm": 23 }, abzeichen: { "lage0.stamm": "2026-12-21" } } } }
// – E-Bass und Ukulele (Stufe 5) legen ihren Stand daneben („e-bass“, „ukulele“; die Ukulele gemeinsam für hohes g und low G, E-14); `instrument`
// und `uke` („hoch“ | „tief“) fehlen in Einträgen der Stufen 1 bis 4 und werden dann zu „gitarre“ und „hoch“. Der Stand aus Stufe 2 und 3 (ohne `blitz` und `abzeichen`) bleibt lesbar. Geschrieben wird immer der ganze Stand
// samt allem Unbekannten, nie ein Teil davon; Kaputtes wird still durch die Vorgabe ersetzt.
export const KEY = "vk.lagen";
export const INSTRUMENT = "gitarre";
export const AUFGABEN = ["finden", "benennen", "beides"];
// Die Antwortknöpfe bei „Benennen“ (E-30, E-31): im Kreis wie eine Uhr (Vorgabe) oder als Klaviertasten
export const ANTWORTEN = ["kreis", "tasten"];
export const ANTWORTEN_NAMEN = { kreis: "Kreis", tasten: "Tasten" };
export const VORGABE = { instrument: "gitarre", uke: "hoch", lage: 0, aufgabe: "beides", toene: "stamm", klang: true, antworten: "kreis" };

function rohstand(speicher) {
  try {
    const o = JSON.parse(speicher.getItem(KEY));
    return o && typeof o === "object" && !Array.isArray(o) && Number.isInteger(o.v) && o.v >= 1 ? o : { v: 1 };
  } catch { return { v: 1 }; }
}
// Die Wahl, geprüft: unbekannte oder unerlaubte Werte werden still durch die Vorgabe ersetzt. `lagen`: die angebotenen Lagen.
export function leseEinstellung(speicher, lagen = [0]) {
  const o = rohstand(speicher);
  return {
    instrument: INSTRUMENTE.includes(o.instrument) ? o.instrument : VORGABE.instrument,
    uke: UKE.includes(o.uke) ? o.uke : VORGABE.uke,
    lage: lagen.includes(o.lage) ? o.lage : VORGABE.lage,
    aufgabe: AUFGABEN.includes(o.aufgabe) ? o.aufgabe : VORGABE.aufgabe,
    toene: TOENE.includes(o.toene) ? o.toene : VORGABE.toene,
    klang: typeof o.klang === "boolean" ? o.klang : VORGABE.klang,
    antworten: ANTWORTEN.includes(o.antworten) ? o.antworten : VORGABE.antworten,   // fehlt in Ständen bis Stufe 6: dann der Kreis
  };
}
export function schreibeEinstellung(speicher, teil) {
  try { speicher.setItem(KEY, JSON.stringify({ ...rohstand(speicher), ...teil })); return true; } catch { return false; }
}

// Der Stand eines Instruments, geprüft: nur wohlgeformte Einträge bleiben (Stelle „saite.bund“ im Bereich, höchstens drei Antworten)
const STELLE_KEY = /^([1-6])\.(\d|1[0-5])$/, BESTE_KEY = /^(\d|1[0-2]|gemischt)\.(finden|benennen|beides)\.(stamm|alle)$/;
const BLITZ_KEY = /^(\d|1[0-2])\.(stamm|alle)$/, ABZEICHEN_KEY = /^[a-z0-9]+(\.[a-z]+)?$/, DATUM = /^\d{4}-\d{2}-\d{2}$/;
function bereinige(o) {
  const aus = leererStand();
  if (!o || typeof o !== "object" || Array.isArray(o)) return aus;
  for (const [k, l] of Object.entries(o.stellen && typeof o.stellen === "object" ? o.stellen : {})) {
    if (!STELLE_KEY.test(k) || !Array.isArray(l)) continue;
    const gut = l.filter((a) => Array.isArray(a) && (a[0] === 0 || a[0] === 1) && (a[1] === null || (typeof a[1] === "number" && a[1] >= 0 && a[1] < 3600)))
      .slice(-3).map((a) => [a[0], a[1]]);
    if (gut.length) aus.stellen[k] = gut;
  }
  for (const [k, b] of Object.entries(o.beste && typeof o.beste === "object" ? o.beste : {})) {
    if (!BESTE_KEY.test(k) || !b || !Number.isInteger(b.sterne) || b.sterne < 0 || b.sterne > 3 || !Number.isFinite(b.punkte) || b.punkte < 0) continue;
    aus.beste[k] = { sterne: b.sterne, punkte: Math.round(b.punkte) };
  }
  for (const [k, n] of Object.entries(o.blitz && typeof o.blitz === "object" && !Array.isArray(o.blitz) ? o.blitz : {}))
    if (BLITZ_KEY.test(k) && Number.isInteger(n) && n >= 1 && n <= 9999) aus.blitz[k] = n;
  for (const [k, d] of Object.entries(o.abzeichen && typeof o.abzeichen === "object" && !Array.isArray(o.abzeichen) ? o.abzeichen : {}))
    if (ABZEICHEN_KEY.test(k) && typeof d === "string" && DATUM.test(d)) aus.abzeichen[k] = d;
  return aus;
}
export function leseStand(speicher, instrument = INSTRUMENT) {
  const i = rohstand(speicher).instrumente;
  return bereinige(i && typeof i === "object" && !Array.isArray(i) ? i[instrument] : null);
}
export function schreibeStand(speicher, st, instrument = INSTRUMENT) {
  const o = rohstand(speicher), i = o.instrumente && typeof o.instrumente === "object" && !Array.isArray(o.instrumente) ? o.instrumente : {};
  try { speicher.setItem(KEY, JSON.stringify({ ...o, instrumente: { ...i, [instrument]: { ...(i[instrument] || {}), stellen: st.stellen, beste: st.beste, blitz: st.blitz || {}, abzeichen: st.abzeichen || {} } } })); return true; } catch { return false; }
}
// „Stand zurücksetzen“: Stellen, Bestwerte, Blitz-Bestwerte und Abzeichen des Instruments weg; Lage, Aufgabe und Klang bleiben
export function loescheStand(speicher, instrument = INSTRUMENT) {
  const o = rohstand(speicher), i = o.instrumente && typeof o.instrumente === "object" && !Array.isArray(o.instrumente) ? { ...o.instrumente } : {};
  delete i[instrument];
  try { speicher.setItem(KEY, JSON.stringify({ ...o, instrumente: i })); return true; } catch { return false; }
}

// Der kurze Name in der Zeile der Einstellungen (E-27): „Ukulele (g)“ bei hohem g, „Ukulele (G)“ bei low G
export const instrumentKurz = (instrument = "gitarre", uke = "hoch") =>
  instrument === "ukulele" ? `Ukulele (${uke === "tief" ? "G" : "g"})` : (INSTRUMENT_NAMEN[instrument] ?? INSTRUMENT_NAMEN.gitarre);

// Die Zeile der Einstellungen: „Gitarre · 0. Lage · beides · Klang an“, mit allen zwölf Tönen „… · alle zwölf Töne · Klang an“; ohne `instrument` (Aufrufe
// aus den Stufen 1 bis 4) beginnt sie mit der Lage. Die Ukulele nennt auch hohes g oder low G, kurz („Ukulele (G) · V. Lage · …“, E-27).
export const AUFGABEN_NAMEN = { finden: "Finden", benennen: "Benennen", beides: "beides" };
export const wahlZeile = ({ instrument, uke, lage, aufgabe, toene, klang }) =>
  `${instrument ? instrumentKurz(instrument, uke) + " · " : ""}${lageName(lage)} · ${AUFGABEN_NAMEN[aufgabe]}${toene === "alle" ? " · alle zwölf Töne" : ""} · Klang ${klang ? "an" : "aus"}`;
