// Notenlesetrainer: die Logik ohne Browser (Konzept konzept/erledigt/notenlesen.md, Abschnitte 2, 4 und 9).
// Ein Ton ist hier eine Note mit ihrem Platz auf der Zeile: `platz` zählt in halben Linienabständen von der untersten Linie aus (im Violinschlüssel
// das e', im Bassschlüssel das große G) – Linie 0, 2, 4, 6, 8, Zwischenraum 1, 3, 5, 7, darüber und darunter Hilfslinien. Ein Set oder eine Note ohne
// `schluessel` gehört zum Violinschlüssel, mit `schluessel: "bass"` zum Bassschlüssel (Stufe 6). Zufall und Zeit kommen als Parameter herein,
// damit alles mit festen Werten und simulierter Uhr prüfbar ist. Die Seite (docs/lesen/lesen.js) zeichnet (zeile.js), tippt und führt
// den Ablauf; Notenzeichen aus LilyPond stehen in notenzeichen.js (erzeugt von tools/notenzeichen.py).

// ---------------------------------------------------------------- Töne und Plätze
export const BUCHSTABEN = ["C", "D", "E", "F", "G", "A", "H"];   // deutsche Namen: H ist das H, B das erniedrigte H
const STAMM_MIDI = [0, 2, 4, 5, 7, 9, 11];
const KREUZ_STAEMME = ["C", "D", "F", "G", "A"];                  // Cis Dis Fis Gis Ais (Eis und His kommen nicht vor, E-1)
const B_STAEMME = ["D", "E", "G", "A", "H"];                      // Des Es Ges As B (Ces und Fes kommen nicht vor)
const B_NAMEN = { D: "Des", E: "Es", G: "Ges", A: "As", H: "B" };

// ---------------------------------------------------------------- Schlüssel (Stufe 6)
export const SCHLUESSEL = ["violin", "bass"];
export const SCHLUESSEL_NAMEN = { violin: "Violinschlüssel", bass: "Bassschlüssel" };
export const SCHLUESSEL_KNOPF = { violin: "Violine", bass: "Bass" };
export const schluesselVon = (x) => (x?.schluessel === "bass" ? "bass" : "violin");
// Ein Set oder eine Note im Schlüssel `s`: beim Violinschlüssel ohne das Feld, damit alles Gemerkte und Verglichene bleibt, wie es war
export const mitSchluessel = ({ schluessel, ...rest }, s) => (s === "bass" ? { ...rest, schluessel: "bass" } : rest);
// Die Zählung der Stammtöne (7 je Oktave ab C0) auf Platz 0: die unterste Linie ist e' (Violinschlüssel) bzw. das große G (Bassschlüssel)
const NULL_NR = { violin: 4 * 7 + 2, bass: 2 * 7 + 4 };
export const PLATZ_GRENZEN = { violin: [-9, 12], bass: [-4, 17] };   // c … c''' bzw. das große C … c'': die tiefste und die höchste Note der „alle drei“
export const UNTERSTER_PLATZ = PLATZ_GRENZEN.violin[0], OBERSTER_PLATZ = PLATZ_GRENZEN.violin[1];

// Bereiche (E-3): aufbauend, jeder nimmt die Kernoktave mit; Töne als MIDI (c' = 60) von … bis …
export const BEREICHE = ["kern", "darueber", "darunter", "alle"];
export const BEREICH_MIDI = { kern: [60, 72], darueber: [60, 84], darunter: [48, 72], alle: [48, 84] };   // Violinschlüssel; im Bassschlüssel alles eine Oktave tiefer
export const bereichMidi = (bereich, schluessel = "violin") => BEREICH_MIDI[bereich].map((m) => (schluessel === "bass" ? m - 12 : m));
// Der Platz eines Stammtons (MIDI) auf der Zeile des Schlüssels
export function platzVonMidi(midi, schluessel = "violin") {
  const i = STAMM_MIDI.indexOf(((midi % 12) + 12) % 12);
  return (Math.floor(midi / 12) - 1) * 7 + i - NULL_NR[schluessel];
}
export const BEREICH_KURZ = { kern: "Kern", darueber: "Kern + darüber", darunter: "Kern + darunter", alle: "alle drei" };
export const BEREICH_LANG = { kern: "Kernoktave", darueber: "Kern + darüber", darunter: "Kern + darunter", alle: "alle drei Oktaven" };
export const BEREICH_KNOPF = { kern: "Kern", darueber: "+ darüber", darunter: "+ darunter", alle: "alle drei" };
export const VORZEICHEN = ["ohne", "kreuz", "b", "gemischt"];
export const VORZEICHEN_NAMEN = { ohne: "ohne", kreuz: "Kreuz", b: "B", gemischt: "gemischt" };
export const VORZEICHEN_KNOPF = { ohne: "ohne", kreuz: "♯ Kreuz", b: "♭ B", gemischt: "gemischt" };   // die Knöpfe der Einstellungen (3.4), sonst heißen sie „Kreuz“ und „B“ (E-16)
// Das Angebot der Seite: seit Stufe 2 alle vier (Stufe 1 bot nur „ohne“ an); die Vorzeichen sind von Anfang an offen, nur die Bereiche werden freigeschaltet (3.5)
export const VORZEICHEN_ANGEBOT = ["ohne", "kreuz", "b", "gemischt"];

export const hilfslinien = (platz) => (platz <= -2 ? { n: Math.floor(-platz / 2), richtung: -1 } : platz >= 10 ? { n: Math.floor((platz - 8) / 2), richtung: 1 } : { n: 0, richtung: 0 });

// Die Note auf `platz` (Platz des Notenkopfs) mit Vorzeichen vz (0 ohne, 1 Kreuz, -1 B). Der Platz hängt nur am Buchstaben, nicht am Vorzeichen.
const buchstabeAm = (platz, schluessel = "violin") => BUCHSTABEN[(((platz + NULL_NR[schluessel]) % 7) + 7) % 7];
export function note(platz, vz = 0, schluessel = "violin") {
  const nr = platz + NULL_NR[schluessel], i = ((nr % 7) + 7) % 7, buchstabe = BUCHSTABEN[i];
  if ((vz > 0 && !KREUZ_STAEMME.includes(buchstabe)) || (vz < 0 && !B_STAEMME.includes(buchstabe))) throw new Error(`keine Note mit ${vz > 0 ? "Kreuz" : "B"} auf ${buchstabe} (platz ${platz})`);
  const okt = Math.floor(nr / 7);                                    // wissenschaftlich: c' = C4, das kleine c = C3, das große C = C2
  const name = vz === 0 ? buchstabe : vz > 0 ? buchstabe + "is" : B_NAMEN[buchstabe];
  const klein = name.toLowerCase();
  const strich = okt >= 4 ? "'".repeat(okt - 3) : "";
  const id = okt < 3 ? name : klein + strich;                        // nach Helmholtz: große Oktave groß geschrieben („Cis“), sonst klein mit Strichen
  return mitSchluessel({ id, antwort: name, name, buchstabe, okt, platz, vz, midi: 12 * (okt + 1) + STAMM_MIDI[i] + vz, hilfslinien: hilfslinien(platz) }, schluessel);
}

// Alle Noten eines Bereichs mit Vorzeichen vz, von unten nach oben
export function bereichNoten(bereich, vz = 0, schluessel = "violin") {
  const [von, bis] = bereichMidi(bereich, schluessel), aus = [];
  for (let p = PLATZ_GRENZEN[schluessel][0]; p <= PLATZ_GRENZEN[schluessel][1]; p++) {
    if (vz > 0 && !KREUZ_STAEMME.includes(buchstabeAm(p, schluessel))) continue;
    if (vz < 0 && !B_STAEMME.includes(buchstabeAm(p, schluessel))) continue;
    const n = note(p, vz, schluessel);
    if (n.midi >= von && n.midi <= bis) aus.push(n);          // Cis über dem c'' gehört nicht mehr zur Kernoktave: der Bereich endet beim c'' (im Bassschlüssel beim c')
  }
  return aus;
}

// Ein Set (E-2) = Vorzeichen × Bereich. Sein Tonvorrat in Gruppen: „ohne“ die Stammtöne, „Kreuz“ nur Noten mit Kreuz, „B“ nur Noten mit B,
// „gemischt“ alle drei Gruppen zu je einem Drittel (Ziehen unten). Im Bassschlüssel trägt der Schlüssel des Sets „bass.“ davor, so hat jeder Schlüssel seinen Stand.
export const satzKey = (s) => `${s.schluessel === "bass" ? "bass." : ""}${s.vorzeichen}.${s.bereich}`;
export function gruppen(satz) {
  const v = satz.vorzeichen, von = (vz) => bereichNoten(satz.bereich, vz, schluesselVon(satz));
  return v === "ohne" ? [von(0)] : v === "kreuz" ? [von(1)] : v === "b" ? [von(-1)] : [von(0), von(1), von(-1)];
}
export const tonvorrat = (satz) => gruppen(satz).flat();
export const satzName = (satz) => `${satz.vorzeichen === "ohne" ? "ohne Vorzeichen" : VORZEICHEN_NAMEN[satz.vorzeichen]} · ${BEREICH_LANG[satz.bereich]}`;
export const satzKurz = (satz) => `${VORZEICHEN_NAMEN[satz.vorzeichen]} · ${BEREICH_KURZ[satz.bereich]}`;
export const alleSaetze = (schluessel = "violin") => BEREICHE.flatMap((bereich) => VORZEICHEN.map((vorzeichen) => mitSchluessel({ vorzeichen, bereich }, schluessel)));
export const alleSaetzeBeider = () => SCHLUESSEL.flatMap((s) => alleSaetze(s));

// ---------------------------------------------------------------- Antworten und Tasten (E-6)
// Drei Reihen, jede Spalte ein Stammton: oben Kreuz, in der Mitte die Stammtöne, unten B; ein Set zeigt nur seine Reihen
export const REIHEN = {
  kreuz: ["Cis", "Dis", null, "Fis", "Gis", "Ais", null],
  ohne: ["C", "D", "E", "F", "G", "A", "H"],
  b: [null, "Des", "Es", null, "Ges", "As", "B"],
};
export const reihenFuer = (satz) => (satz.vorzeichen === "gemischt" ? ["kreuz", "ohne", "b"] : [satz.vorzeichen]);

// Tasten am Rechner (3.3): Buchstabe = Stammton; in „Kreuz“ und „B“ genügt der Buchstabe (C heißt dort Cis, H heißt B); bei „gemischt“ kommt das
// Vorzeichen zuerst, wie in den Noten: „#“ oder „+“ (oder Umschalt + Buchstabe) für Kreuz, „-“ für B, die Taste B allein ist das B. Eine Taste für einen
// Namen, den das Set nicht hat, zählt nicht. → { antwort: Name | null, vorgemerkt: "kreuz" | "b" | null }
export function tasteAntwort(satz, taste, umschalt = false, vorgemerkt = null) {
  const t = String(taste), kleinbuchst = t.toLowerCase(), erlaubt = new Set(reihenFuer(satz).flatMap((r) => REIHEN[r]).filter(Boolean));
  const zu = (name) => ({ antwort: erlaubt.has(name) ? name : null, vorgemerkt: null });
  const buchstabe = /^[a-h]$/.test(kleinbuchst) ? kleinbuchst.toUpperCase() : null;
  const kreuzName = (b) => (KREUZ_STAEMME.includes(b) ? b + "is" : null);
  const beName = (b) => B_NAMEN[b] ?? null;
  const v = satz.vorzeichen;
  if (v === "gemischt") {
    if (t === "#" || t === "+") return { antwort: null, vorgemerkt: "kreuz" };
    if (t === "-") return { antwort: null, vorgemerkt: "b" };
    if (!buchstabe) return { antwort: null, vorgemerkt };
    if (umschalt) return zu(kreuzName(buchstabe));
    if (vorgemerkt === "kreuz") return zu(kreuzName(buchstabe));
    if (vorgemerkt === "b") return zu(kleinbuchst === "b" ? "B" : beName(buchstabe));
    return zu(kleinbuchst === "b" ? "B" : buchstabe);
  }
  if (!buchstabe) return { antwort: null, vorgemerkt: null };
  if (v === "kreuz") return zu(kreuzName(buchstabe));
  if (v === "b") return zu(kleinbuchst === "b" ? "B" : beName(buchstabe));   // C heißt dort Cis, H und die Taste B heißen B
  return zu(kleinbuchst === "b" ? null : buchstabe);   // ohne: nur C D E F G A H
}

// ---------------------------------------------------------------- Regeln (Startwerte, Abschnitt 4)
export const REGELN = {
  noten: 20,            // Noten je Lernrunde
  basis: 10,            // Punkte für richtig
  tempoMax: 5,          // dazu bis zu so viele fürs Tempo
  tempoVoll: 1.5,       // Sekunden: bis hierher alle Tempo-Punkte
  tempoNull: 4,         // Sekunden: ab hier keine; dazwischen linear
  serieAb: 3,           // so viele richtige in Folge, bis die Serie angezeigt wird
  bronze: 60, silber: 80, gold: 95,   // Prozent richtig; Gold dazu Tempo
  goldTempo: 75,        // von 100 Tempo-Punkten einer Runde
};
export const MAX_PUNKTE_NOTE = REGELN.basis + REGELN.tempoMax;
export const RAENGE = ["bronze", "silber", "gold"];
export const RANG_NAMEN = { bronze: "Bronze", silber: "Silber", gold: "Gold" };

export function tempoPunkte(sek) {
  if (!(sek > REGELN.tempoVoll)) return REGELN.tempoMax;
  if (sek >= REGELN.tempoNull) return 0;
  return REGELN.tempoMax * (REGELN.tempoNull - sek) / (REGELN.tempoNull - REGELN.tempoVoll);
}
// Der Zeitbonus-Balken als Anteil 0 … 1: dieselbe Kurve wie die Tempo-Punkte (voll bis 1,5 s, leer bei 4 s; kein Zeitlimit)
export const tempoAnteil = (sek) => tempoPunkte(sek) / REGELN.tempoMax;
// Punkte einer Note, ganzzahlig, 0 bis 15: falsch 0 (kein Tempo), richtig 10 plus Tempo nach der Zeit, die sie die vorderste und ganz zu sehen war
export const punkteNote = ({ richtig, sek }) => (richtig ? Math.round(REGELN.basis + tempoPunkte(sek)) : 0);
// Antwort und Tempo getrennt (Aufschlüsselung): die Basis ist ganzzahlig, die ganze Rundung steckt im Tempo-Anteil
export const punkteAufgeteilt = (e) => ({ antwort: e.richtig ? REGELN.basis : 0, tempo: e.punkte - (e.richtig ? REGELN.basis : 0) });

// Rang einer Runde: Bronze 60 %, Silber 80 %, Gold 95 % richtig und dazu mindestens 75 von 100 Tempo-Punkten
export function rangDerRunde({ richtig, n = REGELN.noten, tempo = 0 }) {
  const pct = n ? (100 * richtig) / n : 0;
  if (pct >= REGELN.gold && tempo >= REGELN.goldTempo) return "gold";
  if (pct >= REGELN.silber) return "silber";
  if (pct >= REGELN.bronze) return "bronze";
  return null;
}
// Wie viele richtige für einen Rang gebraucht werden (bei 20 Noten 12, 16, 19)
export const richtigFuer = (rang, n = REGELN.noten) => Math.ceil((REGELN[rang] * n) / 100 - 1e-9);

// Serie: ab drei richtigen in Folge angezeigt; ein Fehler setzt sie zurück
export const serieNach = (serie, richtig) => (richtig ? serie + 1 : 0);
export function laengsteSerie(ergebnisse) {
  let s = 0, max = 0;
  for (const e of ergebnisse) { s = serieNach(s, e.richtig); max = Math.max(max, s); }
  return max;
}

// Die Auswertung einer Runde. `ergebnisse`: je Note { note, richtig, punkte, sek } in der Reihenfolge der Runde.
// `sass`: Noten ohne Fehler (je Tonhöhe einmal); `sassNamen`: die Namen dazu, je Name einmal und nur, wenn keine Note dieses Namens in einer anderen Oktave
// danebenging (wie im Lagentrainer: wer verwechselt wurde, „saß“ nicht) – so steht kein Name zweimal und keiner in „saß“ und „noch nicht“ zugleich;
// `nochNicht`: Noten mit Fehler (je Tonhöhe einmal, in der Reihenfolge des ersten Fehlers).
export function rundeAuswerten(ergebnisse) {
  const n = ergebnisse.length, richtig = ergebnisse.filter((e) => e.richtig).length;
  const teile = ergebnisse.map(punkteAufgeteilt);
  const tempo = teile.reduce((a, t) => a + t.tempo, 0);
  const falsch = new Map();
  for (const e of ergebnisse) if (!e.richtig && !falsch.has(e.note.id)) falsch.set(e.note.id, e.note);
  const sass = [];
  for (const e of ergebnisse) if (e.richtig && !falsch.has(e.note.id) && !sass.some((x) => x.id === e.note.id)) sass.push(e.note);
  const schlecht = new Set([...falsch.values()].map((x) => x.name)), sassNamen = [...new Set(sass.map((x) => x.name))].filter((x) => !schlecht.has(x));
  const hoechstens = n * MAX_PUNKTE_NOTE;
  return {
    n, richtig, prozent: n ? Math.round((100 * richtig) / n) : 0, punkte: ergebnisse.reduce((a, e) => a + e.punkte, 0), hoechstens,
    antwortPunkte: teile.reduce((a, t) => a + t.antwort, 0), antwortHoechstens: n * REGELN.basis,
    tempoPunkte: tempo, tempoHoechstens: n * REGELN.tempoMax,
    rang: rangDerRunde({ richtig, n, tempo: n ? Math.round((100 * tempo) / (n * REGELN.tempoMax)) : 0 }),   // Tempo auf 100 umgerechnet (bei 20 Noten gleich)
    serie: laengsteSerie(ergebnisse), sass, sassNamen, nochNicht: [...falsch.values()],
  };
}

// ---------------------------------------------------------------- Ziehen (Abschnitt 4, „Auswahl“)
export function mischen(liste, zufall = Math.random) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.min(i, Math.floor(zufall() * (i + 1))); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Anteile je Gruppe bei `g` Gruppen und `n` Noten: gleichmäßig, die Rundung geht an die Gruppen, die der Reihe nach nach der kleinen kommen –
// bei „gemischt“ in 20 Noten 7 ohne, 7 mit Kreuz, 6 mit B, in der nächsten Runde 7 · 6 · 7 … (`runde` zählt die Runden dieses Sets)
export function anteile(n, g, runde = 0) {
  const basis = Math.floor(n / g), mehr = n - basis * g, a = Array(g).fill(basis), klein = g - 1 - (((runde % g) + g) % g);   // Runde 0 mit 3 Gruppen: 7 · 7 · 6, dann 7 · 6 · 7, dann 6 · 7 · 7
  for (let j = 0; j < mehr; j++) a[(klein + 1 + j) % g] += 1;
  return a;
}
// Die Noten einer Runde: erst stehen die Anteile fest und ihre Plätze in der Reihenfolge (gemischt), dann zieht jede Gruppe wie aus einem
// gemischten Kartenstapel – jede Note einmal, bevor eine zum zweiten Mal kommt –, nie zweimal hintereinander dieselbe Note.
// `gewicht(note)` (Stufe 5): statt des Stapels nach Gewicht ziehen; Anteile und „nicht hintereinander“ bleiben.
export function ziehen({ satz, n = REGELN.noten, zufall = Math.random, runde = 0, gewicht = null }) {
  const gr = gruppen(satz), zahl = anteile(n, gr.length, runde);
  const plaetze = mischen(zahl.flatMap((k, g) => Array(k).fill(g)), zufall);
  const stapel = gr.map(() => []);
  const aus = [];
  const nimm = (g) => {
    const letzte = aus.length ? aus[aus.length - 1] : null;
    if (gewicht) {
      const wahl = gr[g].filter((x) => !letzte || x.id !== letzte.id), w = wahl.map((x) => Math.max(0, gewicht(x))), summe = w.reduce((a, b) => a + b, 0);
      let r = zufall() * summe;
      for (let i = 0; i < wahl.length; i++) { r -= w[i]; if (r < 0) return wahl[i]; }
      return wahl[wahl.length - 1];
    }
    if (!stapel[g].length) {
      stapel[g] = mischen(gr[g], zufall);
      if (letzte && stapel[g].length > 1 && stapel[g][stapel[g].length - 1].id === letzte.id) {   // wird von hinten gezogen: die letzte zuerst – nie dieselbe wie davor
        [stapel[g][0], stapel[g][stapel[g].length - 1]] = [stapel[g][stapel[g].length - 1], stapel[g][0]];
      }
    }
    return stapel[g].pop();
  };
  for (const g of plaetze) aus.push(nimm(g));
  return aus;
}

// ---------------------------------------------------------------- Der Strom (Abschnitt 4): reine Schrittfunktion
// Die Noten stehen immer einen Takt auseinander; `vorn` ist der Abstand der vordersten Note von der Ziellinie in Takten (die Bahn ist überall vier Takte lang).
// Steht die vorderste noch in der rechten Hälfte (mehr als zwei Takte vor der Ziellinie), rücken alle viermal so schnell wie im Grundtempo; in der
// Lernrunde bleibt der Strom beim Ankommen (Mitte der Note auf der Ziellinie) stehen und wartet, in der Challenge ist dann das Spiel aus.
// Alles in Takten und Sekunden; `tempo` ist das Grundtempo in Takten je Sekunde (Lernrunde: 1 Takt alle 4 s).
export const STROM = {
  takte: 4,             // Länge der Bahn
  start: 4.5,           // so weit vor der Ziellinie steht die erste Note, wenn die Runde beginnt (außerhalb der Bahn)
  grundSekunden: 4,     // ein Takt je … Sekunden in der Lernrunde
  schnell: 4,           // so viel schneller rücken die Noten nach
  schnellAb: 2,         // Takte vor der Ziellinie: weiter vorn rückt der Strom schnell
  ganzSichtbar: 4.05,   // ab hier (Abstand der Mitte) steht die vorderste ganz in der Bahn – dann läuft die Uhr der Note
};
export const lernTempo = () => 1 / STROM.grundSekunden;
// Was die Bahn zeigt: die vorderste trägt Band und ▲ erst, wenn ihre Mitte höchstens 4 Takte vor der Ziellinie steht (weiter rechts ist sie noch außerhalb der Bahn und rückt
// zügig herein); `sichtbareNoten` zählt die Noten, deren Mitte auf der Bahn liegt (die Bahn ist 4 Takte und ein Viertel lang gezeichnet)
export const bandSichtbar = (z) => !fertig(z) && z.vorn <= STROM.takte;
export const sichtbareNoten = (z) => z.noten.filter((_, k) => z.vorn + k <= STROM.takte + 0.25).length;

export function neuerStrom({ noten, tempo = lernTempo(), art = "lern", start = STROM.start }) {
  return { art, noten: [...noten], beantwortet: 0, vorn: start, lesezeit: 0, angekommen: false, aus: false, pause: false, halt: false, tempo };
}
export const geschwindigkeit = (z) => z.tempo * (z.vorn > STROM.schnellAb ? STROM.schnell : 1);
// Lage der k-ten Note der Runde (ab 0, auch schon beantwortete) vor der Ziellinie: so bleibt eine Note beim Beantworten der vorderen an ihrem Platz
export const lageVon = (z, k) => z.vorn - z.beantwortet + k;
export const vorderste = (z) => (z.noten.length ? z.noten[0] : null);
export const fertig = (z) => z.noten.length === 0;
// Zeit vergeht um `dt` Sekunden; steht der Strom (Pause, Halt nach einem Fehler, angekommen, aus), bewegt sich nichts. Die Uhr der Note (`lesezeit`) läuft,
// solange die vorderste ganz zu sehen ist – auch wenn sie angekommen ist und auf die Antwort wartet –, aber nicht in der Pause und nicht nach einem Fehler.
export function schritt(z, dt) {
  if (z.pause || z.halt || z.aus || fertig(z) || !(dt > 0)) return z;
  let rest = dt, vorn = z.vorn, les = z.lesezeit, an = z.angekommen, aus = z.aus;
  const EPS = 1e-9;
  while (rest > EPS) {
    if (an) { les += rest; rest = 0; break; }       // wartet auf die Antwort: die Uhr der Note läuft weiter
    const v = z.tempo * (vorn > STROM.schnellAb + EPS ? STROM.schnell : 1);
    const grenzen = [STROM.ganzSichtbar, STROM.schnellAb, 0].filter((g) => g < vorn - EPS);
    const ziel = grenzen[0];
    const gesehen = vorn <= STROM.ganzSichtbar + EPS;
    const t = (vorn - ziel) / v;
    if (t <= rest + EPS) {
      if (gesehen) les += t;
      vorn = ziel; rest -= t;
      if (ziel === 0) { if (z.art === "lern") an = true; else aus = true; }
    } else {
      vorn -= v * rest;
      if (gesehen) les += rest;
      rest = 0;
    }
    if (aus) break;
  }
  return { ...z, vorn, lesezeit: les, angekommen: an, aus };
}
// Die vorderste ist beantwortet: sie verschwindet, die nächste steht einen Takt dahinter und ihre Uhr beginnt von vorn
export function weiter(z) {
  if (fertig(z)) return z;
  return { ...z, noten: z.noten.slice(1), beantwortet: z.beantwortet + 1, vorn: z.vorn + 1, lesezeit: 0, angekommen: false, halt: false };
}
export const pausiere = (z, an) => ({ ...z, pause: !!an });
export const halte = (z, an) => ({ ...z, halt: !!an });

// ---------------------------------------------------------------- Challenge (Abschnitt 5)
// Die Noten kommen zufällig, der Strom wird nach je 10 richtig benannten Noten schneller – in benannten Tempi (E-9). Kommt die vorderste an der Ziellinie
// an, ist das Spiel aus („Fine.“). Ein Fehler (E-7) lässt die Note stehen und rückt den Strom einen halben Takt vor; ist weniger als ein halber Takt übrig,
// ist das Spiel aus. Alles bleibt reine Schrittfunktion: dieselbe `schritt`-Funktion wie in der Lernrunde, nur mit `art: "challenge"`.
export const CHALLENGE = {
  jeTempo: 10,          // richtig benannte Noten je Tempo
  satz: 0.5,            // ein Fehler rückt den Strom um so viele Takte vor
  vorrat: 7,            // so viele Noten stehen im Strom bereit (die Bahn zeigt höchstens fünf)
  nachProMinute: 15,    // ab dem Prestissimo kommen alle 10 Noten so viele Noten je Minute dazu
};
export const TEMPI = [
  { name: "Adagio", npm: 20 }, { name: "Andante", npm: 30 }, { name: "Moderato", npm: 40 }, { name: "Allegro", npm: 50 },
  { name: "Vivace", npm: 60 }, { name: "Presto", npm: 75 }, { name: "Prestissimo", npm: 90 },
];
// Das Tempo nach `richtig` richtig benannten Noten: Name, Noten je Minute, Sekunden je Takt und das Grundtempo des Stroms in Takten je Sekunde;
// `stufe` zählt die Wechsel (0 = Adagio), auch über das Prestissimo hinaus (dort 15 mehr je 10 Noten)
export function tempoNach(richtig) {
  const stufe = Math.max(0, Math.floor(richtig / CHALLENGE.jeTempo));
  const letzte = TEMPI.length - 1;
  const npm = stufe <= letzte ? TEMPI[stufe].npm : TEMPI[letzte].npm + (stufe - letzte) * CHALLENGE.nachProMinute;
  return { stufe, name: TEMPI[Math.min(stufe, letzte)].name, npm, takt: 60 / npm, tempo: npm / 60 };
}
// Der Name zu einer Zahl Noten je Minute (für den gemerkten Bestwert): das schnellste Tempo, das nicht über ihr liegt
export const tempoName = (npm) => [...TEMPI].reverse().find((t) => npm >= t.npm)?.name ?? TEMPI[0].name;
export const tempoAngabe = (t) => `${t.name} · ${t.npm}/min`;

// Eine Note der Challenge: gleich verteilt über den Tonvorrat, nie dieselbe wie davor; bei „gemischt“ zuerst die Gruppe (ohne, Kreuz, B je ein Drittel), dann die Note in der Gruppe
export function zufallsNote({ satz, zufall = Math.random, letzte = null }) {
  const gr = gruppen(satz), g = gr[Math.min(gr.length - 1, Math.floor(zufall() * gr.length))];
  const wahl = letzte ? g.filter((x) => x.id !== letzte.id) : g;
  return wahl[Math.min(wahl.length - 1, Math.floor(zufall() * wahl.length))];
}
// Der Strom hat immer `vorrat` Noten bereit; die fehlenden werden gezogen (die Zeile des Zufalls steht außen: fester Zufall im Test)
export function auffuellen(z, satz, zufall = Math.random) {
  if (z.noten.length >= CHALLENGE.vorrat) return z;
  const noten = [...z.noten];
  while (noten.length < CHALLENGE.vorrat) noten.push(zufallsNote({ satz, zufall, letzte: noten.length ? noten[noten.length - 1] : null }));
  return { ...z, noten };
}
export function neueChallenge({ satz, zufall = Math.random }) {
  const z = neuerStrom({ noten: [], art: "challenge", tempo: tempoNach(0).tempo });
  return auffuellen({ ...z, richtig: 0, fehler: 0, notefalsch: false, stufe: 0 }, satz, zufall);
}
// Die vorderste ist richtig benannt: sie verschwindet, die nächste rückt einen Takt dahinter nach. Zählt nur, wenn an dieser Note noch kein Fehler war (wie in der
// Lernrunde: wer erst falsch tippt, hat die Note nicht benannt); nach je 10 gezählten wechselt das Tempo („accel.“, `wechsel` = true).
export function challengeRichtig(z, satz, zufall = Math.random) {
  const richtig = z.richtig + (z.notefalsch ? 0 : 1), t = tempoNach(richtig), w = weiter(z);
  const aus = auffuellen({ ...w, richtig, notefalsch: false, stufe: t.stufe, tempo: t.tempo }, satz, zufall);
  return { z: aus, wechsel: t.stufe !== z.stufe, tempo: t };
}
// Ein Fehler: die Note bleibt, der Strom macht einen Satz um einen halben Takt nach vorn. Steht sie einen halben Takt oder weniger vor der Ziellinie (bei genau einem halben
// ist sie nach dem Satz angekommen), ist das Spiel aus.
export function challengeFalsch(z) {
  const vorn = z.vorn - CHALLENGE.satz, EPS = 1e-9;
  const aus = vorn <= EPS;
  return { ...z, vorn: aus ? 0 : vorn, aus: z.aus || aus, fehler: z.fehler + 1, notefalsch: true };
}
// Die Uhr der Seite, rein: `letzte` ist die Zeit des vorigen Bildes (ms) oder null. Eine unsichtbare Seite hält die Uhr an (kein Zeitsprung beim Zurückkommen),
// ein sehr langes Bild (Rechner schlief) zählt höchstens `maxDt` Sekunden. → { z, letzte }
export function uhrSchritt(z, letzte, jetzt, { sichtbar = true, maxDt = 0.5 } = {}) {
  if (!sichtbar) return { z, letzte: null };
  if (letzte === null) return { z, letzte: jetzt };
  return { z: schritt(z, Math.max(0, Math.min((jetzt - letzte) / 1000, maxDt))), letzte: jetzt };
}
// Das Ergebnis: „37 Noten – bis ins Allegro“ (ab dem Prestissimo mit der Zahl dazu: „bis ins Prestissimo (105/min)“)
export const tempoEnde = (npm) => tempoName(npm) + (npm > TEMPI[TEMPI.length - 1].npm ? ` (${npm}/min)` : "");
export const challengeText = ({ noten, npm }) => `${noten} ${noten === 1 ? "Note" : "Noten"} – bis ins ${tempoEnde(npm)}`;
export const datumKurz = (wann) => (DATUM.test(String(wann)) ? `${wann.slice(8, 10)}.${wann.slice(5, 7)}.${wann.slice(0, 4)}` : "");
export function bestwertText(stand, satz) {
  const c = satzStand(stand, satz).challenge;
  return c ? `Bestwert: ${challengeText(c)} · ${datumKurz(c.datum)}` : "Challenge: noch kein Bestwert";
}
// Eine fertige Challenge ins Gemerkte eintragen (nur mit mindestens einer richtigen Note; eine abgebrochene kommt nie hierher). → { neu: Bestwert verbessert, bisher }
export function merkeChallenge(stand, satz, { noten, npm }, wann = datumZeit()) {
  const key = satzKey(satz), alt = stand.saetze[key], bisher = alt?.challenge ?? null;
  if (!(noten > 0) || (bisher && noten <= bisher.noten)) return { neu: false, bisher };
  stand.saetze[key] = { ...(alt || leerSatz()), challenge: { noten, npm, datum: wann } };
  return { neu: true, bisher };
}

// ---------------------------------------------------------------- Stand je Note (Stufe 5, Abschnitt 8)
// Je Note – je Schreibweise und Höhe („cis'“), gemeinsam für alle Sets ihres Schlüssels, in denen sie vorkommt – die letzten drei Antworten, [richtig 1/0, Sekunden oder null], die jüngste
// zuletzt. Daraus der Stand:
//   sitzt    = die letzten drei richtig, im Schnitt unter 2 s;
//   geht     = die letzten zwei richtig (auch wenn erst eine Antwort da ist und sie richtig war);
//   unsicher = alles andere; neu = noch nie gefragt.
// Die Lernrunde zieht nach Gewicht (neu 3, unsicher 4, geht 2, sitzt 1), die Challenge zählt mit (wie die Blitzrunde im Lagentrainer, dort E-26), bleibt aber reiner Zufall.
export const STAND_NAMEN = ["neu", "unsicher", "geht", "sitzt"];
export const GEWICHT = { neu: 3, unsicher: 4, geht: 2, sitzt: 1 };
export const STAND_TEXT = { neu: "noch nie gefragt", unsicher: "unsicher", geht: "geht", sitzt: "sitzt" };
export const SITZT_SCHNITT = 2;   // Sekunden: kürzer als in den Lagen (3 s), weil eine Note zu lesen schneller geht, als eine Stelle am Griffbrett auszurechnen
export const ANTWORTEN_JE_NOTE = 3;

export function standVon(antworten) {
  if (!Array.isArray(antworten) || !antworten.length) return "neu";
  const drei = antworten.slice(-ANTWORTEN_JE_NOTE), zwei = antworten.slice(-2);
  if (drei.length === ANTWORTEN_JE_NOTE && drei.every((a) => a[0] === 1)) {
    const zeiten = drei.map((a) => a[1]).filter((t) => typeof t === "number");
    if (zeiten.length === ANTWORTEN_JE_NOTE && zeiten.reduce((a, b) => a + b, 0) / ANTWORTEN_JE_NOTE < SITZT_SCHNITT) return "sitzt";
  }
  return zwei.every((a) => a[0] === 1) ? "geht" : "unsicher";
}
// Unter diesem Namen steht eine Note im Stand: dasselbe c' ist im Bassschlüssel eine andere Leseaufgabe als im Violinschlüssel („bass:c'“)
export const notenKey = (note) => (note.schluessel === "bass" ? `bass:${note.id}` : note.id);
export const standAn = (stand, note) => standVon(stand.noten?.[notenKey(note)]);
// Das Gewicht einer Note für `ziehen`: neu 3, unsicher 4, geht 2, sitzt 1
export const gewichtAus = (stand) => (note) => GEWICHT[standAn(stand, note)];

// Die Antworten einer fertigen Runde in den Stand eintragen: je Note die Antwort, richtig oder falsch (`e.richtig`), mit der Zeit der richtigen (`e.sek`); behalten werden die letzten drei.
// Eine Note, an der ein Fehler war, zählt einmal als falsch (auch wenn sie danach richtig benannt wurde). Ändert den Stand an Ort und Stelle: der Aufrufer schreibt ihn danach.
export function lerne(stand, antworten) {
  stand.noten = stand.noten || {};
  for (const e of antworten || []) {
    const k = notenKey(e.note), eintrag = [e.richtig ? 1 : 0, e.richtig && typeof e.sek === "number" ? Math.round(e.sek * 10) / 10 : null];
    stand.noten[k] = [...(stand.noten[k] || []), eintrag].slice(-ANTWORTEN_JE_NOTE);
  }
  return stand;
}
// Die Challenge schreibt keine Runde auf, sondern je Antwort: eine Note zählt einmal – richtig, wenn der erste Tipp stimmte; war schon ein Fehler da (`notefalsch`), steht sie bereits als
// falsch und es kommt nichts mehr dazu. Endet das Spiel, weil eine Note ankommt, ohne dass sie angetippt wurde, schreibt das nichts (kein Tipp, keine Antwort).
export function antwortEintrag(z, richtig) {
  if (z.notefalsch) return null;
  return { note: vorderste(z), richtig: !!richtig, sek: z.lesezeit };
}

// Alle Noten für „Meine Noten“: je Vorzeichen alle drei Oktaven (Violinschlüssel c bis c''', Bassschlüssel C bis c''; 22 ohne, je 15 mit Kreuz und mit B), von unten nach oben – 52 Noten je Schlüssel
export const KARTE_ZEILEN = [{ vorzeichen: "ohne", vz: 0 }, { vorzeichen: "kreuz", vz: 1 }, { vorzeichen: "b", vz: -1 }];
export const karteNoten = (schluessel = "violin") => KARTE_ZEILEN.map((z) => ({ ...z, noten: bereichNoten("alle", z.vz, schluessel) }));
// Wie viele Noten sitzen, gehen, unsicher oder neu sind: { gesamt, sitzen, je: { neu, unsicher, geht, sitzt } } – über alle 52 des Violinschlüssels oder über `noten`
export function zaehleStand(stand, noten = karteNoten().flatMap((z) => z.noten)) {
  const je = { neu: 0, unsicher: 0, geht: 0, sitzt: 0 };
  for (const n of noten) je[standAn(stand, n)]++;
  return { gesamt: noten.length, sitzen: je.sitzt, je };
}
export const sitzenText = ({ sitzen, gesamt }) => `${sitzen} von ${gesamt} Noten sitzen`;

// ---------------------------------------------------------------- Freischalten, Stand, Fortschritt (E-4)
const KEY = "vk.lesen";
const VERSION = 4;   // 1: Wahl und Sätze mit Rängen (Stufe 1, 2); 2: je Satz dazu der Bestwert der Challenge (Stufe 3); 3: daneben der Stand je Note, `noten` (Stufe 5); 4: daneben der Bassschlüssel (Stufe 6). Alles Ältere bleibt lesbar: jede Version ab 1 wird gelesen, fehlende Felder gelten als leer
// Der Stand des Violinschlüssels steht wie bisher in `saetze` und `noten`, der des Bassschlüssels in `bass: { saetze, noten }` – eine ältere Fassung der Seite (ein noch offener Tab) kennt `bass` nicht,
// lässt es beim Schreiben aber stehen. Im Speicher der Seite (`stand`) liegt beides zusammen, die Schlüssel des Bassschlüssels mit „bass.“ (Sätze) bzw. „bass:“ (Noten) davor.
const BASS_SATZ = "bass.", BASS_NOTE = "bass:";
const objekt = (o) => (o && typeof o === "object" && !Array.isArray(o) ? o : {});
export const VORGABE = { vorzeichen: "ohne", bereich: "kern", klang: true };
const DATUM = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;
export const datumZeit = (d = new Date()) => { const z = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; };

export const leerStand = () => ({ saetze: {}, noten: {} });
const leerSatz = () => ({ beste: 0, tempo: null, runden: 0, raenge: {} });
export const satzStand = (stand, satz) => stand.saetze[satzKey(satz)] || leerSatz();

// Der beste Rang, den dieses Set je erreicht hat (einmal erreicht, bleibt er: höher schließt niedriger ein)
export function rangVon(stand, satz) {
  const r = satzStand(stand, satz).raenge;
  return [...RAENGE].reverse().find((x) => r[x]) ?? null;
}
// „Es gibt zuerst nur die Kernoktave“: in jedem Vorzeichen ist die Kernoktave offen, Bronze in einem Bereich öffnet den nächsten
export const bereichDavor = (bereich) => BEREICHE[BEREICHE.indexOf(bereich) - 1] ?? null;
export function offen(stand, satz) {
  const davor = bereichDavor(satz.bereich);
  return davor === null || rangVon(stand, { ...satz, bereich: davor }) !== null;   // je Schlüssel und Vorzeichen für sich
}
export const sperrText = (satz) => {
  const davor = bereichDavor(satz.bereich);
  return davor ? `öffnet sich mit Bronze in ${satzKurz({ ...satz, bereich: davor })}` : "";
};
// „Nächstes Set ▶“: in der Kernoktave ohne → Kreuz → B → gemischt, dann dasselbe in „+ darüber“, „+ darunter“, „alle drei“; gesperrte werden übersprungen
export function naechstesSatz(stand, satz, angebot = VORZEICHEN_ANGEBOT) {
  const reihe = alleSaetze(schluesselVon(satz)).filter((s) => angebot.includes(s.vorzeichen) && offen(stand, s));
  const i = reihe.findIndex((s) => satzKey(s) === satzKey(satz));
  return reihe[(i + 1) % reihe.length] ?? satz;
}

// Eine fertige Runde ins Gemerkte eintragen. Eine abgebrochene Runde kommt hierher nie. → { rang (dieser Runde), neu (neu erreichte Ränge), geoeffnet (Set, das sich dadurch öffnet) }
export function merkeRunde(stand, satz, auswertung, wann = datumZeit()) {
  const key = satzKey(satz), s = stand.saetze[key] ? { ...stand.saetze[key], raenge: { ...stand.saetze[key].raenge } } : leerSatz();
  const vorher = rangVon(stand, satz);
  s.runden += 1;
  s.beste = Math.max(s.beste, auswertung.richtig);
  if (auswertung.richtig >= richtigFuer("gold", auswertung.n)) s.tempo = Math.max(s.tempo ?? 0, Math.round((100 * auswertung.tempoPunkte) / auswertung.tempoHoechstens));
  const neu = [];
  const stufe = auswertung.rang ? RAENGE.indexOf(auswertung.rang) : -1;
  for (let i = 0; i <= stufe; i++) if (!s.raenge[RAENGE[i]]) { s.raenge[RAENGE[i]] = wann; neu.push(RAENGE[i]); }
  stand.saetze[key] = s;
  const dahinter = BEREICHE[BEREICHE.indexOf(satz.bereich) + 1];
  const geoeffnet = vorher === null && stufe >= 0 && dahinter ? mitSchluessel({ vorzeichen: satz.vorzeichen, bereich: dahinter }, schluesselVon(satz)) : null;
  return { rang: auswertung.rang, neu, geoeffnet };
}

// Der Fortschritt zu einem Rang, aus dem Gemerkten: „Silber: bisher 14 von 20, gebraucht 16“; für Gold zählt das Tempo nur aus Runden
// mit mindestens 19 richtigen: „Gold: Tempo bisher 72, gebraucht 75“ – gab es noch keine solche Runde: „Gold: bisher 17 von 20, gebraucht 19 und Tempo 75“.
// Jeder Rang hat seinen Text (die Medaille zeigt ihn in der Sprechblase, Stufe 4); `fortschritt` nimmt den nächsten.
export function fortschrittFuer(stand, satz, rang) {
  const s = satzStand(stand, satz), n = REGELN.noten, name = RANG_NAMEN[rang], noetig = richtigFuer(rang, n);
  if (rang !== "gold") return s.runden ? `${name}: bisher ${s.beste} von ${n}, gebraucht ${noetig}` : `${name}: noch keine Runde, gebraucht ${noetig} von ${n}`;
  if (s.tempo !== null) return `Gold: Tempo bisher ${s.tempo}, gebraucht ${REGELN.goldTempo}`;
  return `Gold: bisher ${s.beste} von ${n}, gebraucht ${noetig} und Tempo ${REGELN.goldTempo}`;
}
export function fortschritt(stand, satz) {
  const rang = rangVon(stand, satz);
  if (rang === "gold") return "Gold erreicht";
  return fortschrittFuer(stand, satz, rang === null ? "bronze" : rang === "bronze" ? "silber" : "gold");
}
export const rangText = (stand, satz) => { const r = rangVon(stand, satz); return r ? `Rang: ${RANG_NAMEN[r]}` : "Noch kein Rang"; };

// ---------------------------------------------------------------- Medaillen (Stufe 4, Abschnitt 6): je Set eine, Kennung mit vier Teilen
// `lesen.<schlüssel>.<vorzeichen>.<bereich>` (etwa `lesen.violin.kreuz.kern`, `lesen.bass.ohne.kern`); die Ränge stehen mit Datum und Uhrzeit in `vk.abzeichen`,
// gerechnet und gemeldet wird dort (abzeichen.js).
export const medailleId = (satz) => `lesen.${schluesselVon(satz)}.${satz.vorzeichen}.${satz.bereich}`;
// Das Set zu einer Kennung – oder null, wenn die Kennung keine Medaille des Notenlesetrainers ist (genau vier Teile, bekannter Schlüssel, Vorzeichen und Bereich)
export function medailleSatz(id) {
  const t = String(id).split(".");
  if (t.length !== 4 || t[0] !== "lesen" || !SCHLUESSEL.includes(t[1]) || !VORZEICHEN.includes(t[2]) || !BEREICHE.includes(t[3])) return null;
  return mitSchluessel({ vorzeichen: t[2], bereich: t[3] }, t[1]);
}
// Das Zeichen unten rechts an der Medaille (E-17): Vorzeichen (♯, ♭, ♯♭, bei „ohne“ nichts) und Bereich (nichts für die Kernoktave, ↑, ↓, ↕) – „♯↑“ ist Kreuz · Kern + darüber
export const VORZEICHEN_ZEICHEN = { ohne: "", kreuz: "♯", b: "♭", gemischt: "♯♭" };
export const BEREICH_ZEICHEN = { kern: "", darueber: "↑", darunter: "↓", alle: "↕" };
export const medailleZeichen = (satz) => VORZEICHEN_ZEICHEN[satz.vorzeichen] + BEREICH_ZEICHEN[satz.bereich];
// Der Stand mit den Rängen beider Seiten: `erreicht` (aus `vk.abzeichen`) führt, was nur in `vk.lesen` steht, bleibt (es wird beim Öffnen nachgetragen); ein Rang geht so nie verloren,
// auch wenn der Stand des Trainers fehlt oder zurückgesetzt wird. Rein: gibt einen neuen Stand zurück.
export function mitMedaillen(stand, erreicht) {
  const saetze = { ...stand.saetze };
  for (const satz of alleSaetzeBeider()) {
    const e = erreicht && erreicht[medailleId(satz)];
    if (!e || typeof e !== "object") continue;
    const key = satzKey(satz), alt = saetze[key] || leerSatz(), raenge = { ...alt.raenge };
    for (const rang of RAENGE) if (typeof e[rang] === "string" && DATUM.test(e[rang])) raenge[rang] = e[rang];
    saetze[key] = schliesseEin({ ...alt, raenge });
  }
  return { ...stand, saetze };
}

// ---------------------------------------------------------------- Speicher: ein Schlüssel `vk.lesen` mit Versionsnummer
// Ist der Speicher gesperrt (privates Fenster, strenger Browser), gilt der Stand im Speicher der Seite bis zum Neuladen
export function speicherOeffnen(fenster = globalThis.window) {
  try { const s = fenster.localStorage; s.getItem(KEY); return s; }
  catch { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; }
}
function rohstand(speicher) {
  try {
    const o = JSON.parse(speicher.getItem(KEY));
    return o && typeof o === "object" && !Array.isArray(o) && Number.isInteger(o.v) && o.v >= 1 ? o : { v: 1 };
  } catch { return { v: 1 }; }
}
// Der Stand, geprüft: nur wohlgeformte Einträge bleiben (Schlüssel „vorzeichen.bereich“, Zahlen im Bereich, Ränge mit Datum)
// `erreicht`: die Ränge aus `vk.abzeichen` (`erreicht` dort, Kennung → Rang → Zeitpunkt); sie gehen mit in den Stand (`mitMedaillen`) – ab Stufe 4 führen sie
function leseSatz(s) {
  const r = leerSatz();
  if (Number.isInteger(s.beste) && s.beste >= 0 && s.beste <= REGELN.noten) r.beste = s.beste;
  if (Number.isInteger(s.tempo) && s.tempo >= 0 && s.tempo <= 100) r.tempo = s.tempo;
  if (Number.isInteger(s.runden) && s.runden >= 0 && s.runden < 100000) r.runden = s.runden;
  for (const rang of RAENGE) if (s.raenge && typeof s.raenge[rang] === "string" && DATUM.test(s.raenge[rang])) r.raenge[rang] = s.raenge[rang];
  const c = s.challenge;   // Bestwert der Challenge (Stufe 3, seit Version 2 des Eintrags): Noten, Noten je Minute am Ende, Datum – alles oder nichts
  if (c && typeof c === "object" && Number.isInteger(c.noten) && c.noten > 0 && c.noten < 100000 && Number.isInteger(c.npm) && c.npm >= TEMPI[0].npm && c.npm < 10000 && typeof c.datum === "string" && DATUM.test(c.datum)) r.challenge = { noten: c.noten, npm: c.npm, datum: c.datum };
  return schliesseEin(r);
}
export function leseStand(speicher, erreicht = null) {
  const aus = leerStand(), o = rohstand(speicher);
  for (const schluessel of SCHLUESSEL) {
    const bass = schluessel === "bass", q = bass ? objekt(o.bass) : o;
    const vorSatz = bass ? BASS_SATZ : "", vorNote = bass ? BASS_NOTE : "";
    const alle = new Set(alleSaetze(schluessel).map(satzKey));
    for (const [k, s] of Object.entries(objekt(q.saetze))) {
      if (!alle.has(vorSatz + k) || !s || typeof s !== "object") continue;
      aus.saetze[vorSatz + k] = leseSatz(s);
    }
    // Der Stand je Note (Stufe 5, seit Version 3): Schlüssel = Note („cis'“), je Note höchstens die letzten drei Antworten [0 | 1, Sekunden | null]; was nicht passt, fällt still weg
    const alleNoten = new Set(karteNoten(schluessel).flatMap((z) => z.noten.map((n) => n.id)));
    for (const [k, l] of Object.entries(objekt(q.noten))) {
      if (!alleNoten.has(k) || !Array.isArray(l)) continue;
      const gut = l.filter((a) => Array.isArray(a) && (a[0] === 0 || a[0] === 1) && (a[1] === null || (typeof a[1] === "number" && a[1] >= 0 && a[1] < 3600)))
        .slice(-ANTWORTEN_JE_NOTE).map((a) => [a[0], a[1]]);
      if (gut.length) aus.noten[vorNote + k] = gut;
    }
  }
  return erreicht ? mitMedaillen(aus, erreicht) : aus;
}
// Höher schließt niedriger ein: ein Gold ohne Bronze und Silber bekommt sie mit demselben Datum
function schliesseEin(r) {
  let hoechst = -1;
  RAENGE.forEach((x, i) => { if (r.raenge[x]) hoechst = i; });
  for (let i = 0; i < hoechst; i++) if (!r.raenge[RAENGE[i]]) r.raenge[RAENGE[i]] = r.raenge[RAENGE[hoechst]];
  return r;
}
// Die Einträge eines Schlüssels aus dem Stand: `bass` die mit dem Zusatz (ohne ihn zurückgegeben), sonst alle anderen
const teil = (o, vor, bass) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => k.startsWith(vor) === bass).map(([k, v]) => [bass ? k.slice(vor.length) : k, v]));
export function schreibeStand(speicher, stand) {
  try {
    const roh = rohstand(speicher), saetze = teil(stand.saetze, BASS_SATZ, true), noten = teil(stand.noten, BASS_NOTE, true);
    const aus = { ...roh, v: VERSION, saetze: teil(stand.saetze, BASS_SATZ, false), noten: teil(stand.noten, BASS_NOTE, false) };
    if (roh.bass || Object.keys(saetze).length || Object.keys(noten).length) aus.bass = { ...objekt(roh.bass), saetze, noten };
    speicher.setItem(KEY, JSON.stringify(aus));
    return true;
  } catch { return false; }
}
// „Stand zurücksetzen“ (Stufe 5, 3.4; seit Stufe 6 je Schlüssel): löscht den Stand je Note und die Bestwerte der Challenge des Schlüssels `schluessel` – der andere bleibt, wie er ist.
// Ränge, Medaillen und alles Freigeschaltete bleiben (ebenso beste Runde, bestes Tempo und Zahl der Runden – sie gehören zum Rang und zum Fortschritt –, die Wahl und der Klang).
// Ändert den Stand an Ort und Stelle und sagt, was gelöscht wurde.
export function setzeZurueck(stand, schluessel = "violin") {
  const bass = schluessel === "bass";
  let noten = 0, bestwerte = 0;
  for (const k of Object.keys(stand.noten || {})) if (k.startsWith(BASS_NOTE) === bass) { delete stand.noten[k]; noten++; }
  stand.noten = stand.noten || {};
  for (const [k, s] of Object.entries(stand.saetze)) {
    if (k.startsWith(BASS_SATZ) !== bass || !s.challenge) continue;
    bestwerte++;
    const { challenge, ...rest } = s;
    stand.saetze[k] = rest;
  }
  return { noten, bestwerte };
}
// Die Wahl (Vorzeichen, Bereich, Klang, Schlüssel), geprüft; ein gesperrter Bereich fällt auf die Kernoktave zurück, ein nicht angebotenes Vorzeichen auf „ohne“, alles außer „bass“ auf den
// Violinschlüssel (dann steht `schluessel` nicht im Ergebnis). Vorzeichen und Bereich gelten für beide Schlüssel, freigeschaltet wird je Schlüssel.
// Der gemerkte Bereich ist der Wunsch: der zuletzt selbst gewählte. Ist er in einem Set noch zu (jeder Schlüssel schaltet für sich frei), zeigt die Seite dort die Kernoktave – gemerkt bleibt der Wunsch
export function leseBereichWunsch(speicher) { const b = rohstand(speicher).bereich; return BEREICHE.includes(b) ? b : VORGABE.bereich; }
export const mitWunschBereich = (stand, satz, wunsch) => ({ ...satz, bereich: BEREICHE.includes(wunsch) && offen(stand, { ...satz, bereich: wunsch }) ? wunsch : VORGABE.bereich });
export function leseEinstellung(speicher, stand = leerStand(), angebot = VORZEICHEN_ANGEBOT) {
  const o = rohstand(speicher);
  const vorzeichen = angebot.includes(o.vorzeichen) ? o.vorzeichen : VORGABE.vorzeichen, schluessel = schluesselVon(o);
  const { bereich } = mitWunschBereich(stand, mitSchluessel({ vorzeichen }, schluessel), o.bereich);
  return mitSchluessel({ vorzeichen, bereich, klang: typeof o.klang === "boolean" ? o.klang : VORGABE.klang }, schluessel);
}
export function schreibeEinstellung(speicher, teil) {
  try { speicher.setItem(KEY, JSON.stringify({ ...rohstand(speicher), v: VERSION, ...teil })); return true; } catch { return false; }
}
// Die Zeile der eingeklappten Einstellungen: „ohne · Kern + darüber · Klang an“; der Bassschlüssel wird immer genannt („Bass · ohne · Kern · Klang an“)
export const wahlZeile = ({ vorzeichen, bereich, klang, schluessel }) => `${schluessel === "bass" ? `${SCHLUESSEL_KNOPF.bass} · ` : ""}${satzKurz({ vorzeichen, bereich })} · Klang ${klang ? "an" : "aus"}`;

// Die Knöpfe der Startseite öffnen mit ihrem Schlüssel („?schluessel=bass“); der Parameter wird danach aus der Adresse genommen. → null, wenn die Adresse keinen nennt, sonst
// { schluessel: "violin" | "bass" | null (ungültiger Wert: wird ignoriert), adresse: die Adresse ohne den Parameter }
export function adresseSchluessel(href) {
  const u = new URL(href), wunsch = u.searchParams.get("schluessel");
  if (wunsch === null) return null;
  u.searchParams.delete("schluessel");
  return { schluessel: SCHLUESSEL.includes(wunsch) ? wunsch : null, adresse: u.pathname + u.search + u.hash };
}

// ---------------------------------------------------------------- Merkhilfe (Abschnitt 7): alle Namen und Plätze aus der Logik
// Der Wortlaut ist der des Konzepts (E-12); die Namen stehen nie von Hand im Seitentext, sondern kommen aus `note`, damit Merkhilfe und Bahn nie auseinanderlaufen
const nameAm = (platz) => note(platz).name;
const liste = (plaetze) => plaetze.map(nameAm).join(" · ");
export const LINIEN_PLAETZE = [0, 2, 4, 6, 8], ZWISCHENRAUM_PLAETZE = [1, 3, 5, 7];
export const MERKSATZ = ["Es", "Geht", "Hurtig", "Durch", "Fleiß"];
// Merksätze für den Bassschlüssel, Wortlaut des Besitzers: Linien G H D F A, Zwischenräume A C E G
export const MERKSATZ_BASS = ["Geh", "Heim", "Du", "Fauler", "Affe"], MERKSATZ_BASS_ZWISCHEN = ["Alle", "Cowboys", "Essen", "Gras"];
// Die Namensregel ist in beiden Schlüsseln dieselbe (die Namen hängen nicht am Schlüssel)
const vorzeichenAbschnitt = () => ({
  titel: "Mit Vorzeichen",
  text: `Kreuz: Name und „is“ – ${nameAm(-2)} wird ${note(-2, 1).name}, ${nameAm(-6)} wird ${note(-6, 1).name}. B: Name und „es“ – ${nameAm(-8)} wird ${note(-8, -1).name}, ${nameAm(2)} wird ${note(2, -1).name}; Ausnahmen: ${nameAm(0)} wird ${note(0, -1).name}, ${nameAm(3)} wird ${note(3, -1).name}, ${nameAm(4)} wird ${note(4, -1).name}. (Eis, His, Ces und Fes kommen hier nicht vor.)`,
});
function merkhilfeBass(satz) {
  const bereich = satz.bereich, mitOben = bereich === "darueber" || bereich === "alle", mitUnten = bereich === "darunter" || bereich === "alle";
  const am = (platz) => note(platz, 0, "bass").name, reihe = (plaetze) => plaetze.map(am).join(" · ");
  const abschnitte = [{
    titel: "In jedem Bereich",
    text: `Der Bassschlüssel heißt auch F-Schlüssel: Seine zwei Punkte stehen um die Linie des ${am(6)} (zweite Linie von oben). Linien von unten: ${reihe(LINIEN_PLAETZE)} – „${MERKSATZ_BASS.join(" ")}“. Zwischenräume von unten: ${reihe(ZWISCHENRAUM_PLAETZE)} – „${MERKSATZ_BASS_ZWISCHEN.join(" ")}“.`,
  }, {
    titel: "Kernoktave",
    text: `Das ${am(3)} sitzt im zweiten Zwischenraum, das ${am(10)} eine Oktave höher über der Notenzeile auf einer eigenen Hilfslinie.`,
  }];
  if (mitOben) abschnitte.push({
    titel: "+ darüber",
    text: `Über der Notenzeile: das ${am(9)} gleich über der obersten Linie, das ${am(10)} auf der ersten Hilfslinie, das ${am(12)} auf der zweiten, das ${am(14)} auf der dritten, das ${am(16)} auf der vierten – und das hohe ${am(17)} gleich darüber.`,
  });
  if (mitUnten) abschnitte.push({
    titel: "+ darunter",
    text: `Unter der Notenzeile: das ${am(-1)} gleich unter der untersten Linie, das ${am(-2)} auf der ersten Hilfslinie, das tiefe ${am(-4)} auf der zweiten – dazwischen hängt das ${am(-3)}.`,
  });
  if (satz.vorzeichen !== "ohne") abschnitte.push(vorzeichenAbschnitt());
  return abschnitte;
}
export function merkhilfe(satz) {
  if (satz.schluessel === "bass") return merkhilfeBass(satz);
  const bereich = satz.bereich, mitOben = bereich === "darueber" || bereich === "alle", mitUnten = bereich === "darunter" || bereich === "alle";
  const abschnitte = [{
    titel: "In jedem Bereich",
    text: `Der Violinschlüssel heißt auch G-Schlüssel: Er kringelt sich um die Linie des ${nameAm(2)} (zweite Linie von unten). Linien von unten: ${liste(LINIEN_PLAETZE)} – „${MERKSATZ.join(" ")}“. Zwischenräume von unten: ${liste(ZWISCHENRAUM_PLAETZE)} – wie das englische „face“ (Gesicht).`,
  }, {
    titel: "Kernoktave",
    text: `Das ${nameAm(-2)} unter der Notenzeile sitzt auf einer eigenen Hilfslinie, das ${nameAm(5)} eine Oktave höher im dritten Zwischenraum.`,
  }];
  if (mitOben) abschnitte.push({
    titel: "+ darüber",
    text: `Über der Notenzeile: das ${nameAm(9)} gleich über der obersten Linie, das ${nameAm(10)} auf der ersten Hilfslinie, das ${nameAm(12)} auf der zweiten.`,
  });
  if (mitUnten) abschnitte.push({
    titel: "+ darunter",
    text: `Unter der Notenzeile: das ${nameAm(-2)} auf der ersten Hilfslinie, das ${nameAm(-4)} auf der zweiten, das ${nameAm(-6)} auf der dritten, das ${nameAm(-8)} auf der vierten – dazwischen hängen ${[-3, -5, -7].map(nameAm).join(", ")} und das tiefe ${nameAm(-9)}.`,
  });
  if (satz.vorzeichen !== "ohne") abschnitte.push(vorzeichenAbschnitt());
  return abschnitte;
}
