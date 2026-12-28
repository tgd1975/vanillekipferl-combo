// „Gehörter Ton“ der Lagenübungen: aus den Messpunkten der Erkennung (erkennung.js, einer alle 20 ms) wird ein ruhig stehender
// Ton. Reine Funktionen ohne Browser (tests/tonanzeige.test.mjs). Sie zeigen nur, was gehört wurde: mit Erkennung und
// Bewertung haben sie nichts zu tun, beide bleiben unverändert.

export const ANZEIGE = {
  klarheit: 0.8,     // darunter zählt ein Messpunkt nicht (Anschlagsgeräusch, Rauschen)
  gleich: 5,         // so viele Messpunkte hintereinander mit demselben Ton, bis er erscheint (100 ms; ein Metronomklick gibt höchstens 3)
  ohneAnschlag: 10,  // ohne neuen Anschlag (Binden, Rutschen, eine mitschwingende Saite) so viele
  oktave: 25,        // Oktave oder Duodezime zum stehenden Ton ohne neuen Anschlag: beim Ausklingen meist nur ein Oberton
  frisch: 30,        // so viele Messpunkte lang gilt ein Anschlag als neu (600 ms)
  verklungen: 8,     // so viele Messpunkte ohne den stehenden Ton: er ist verklungen und bleibt blasser stehen
};

const OBERTOENE = [12, 19, 24];   // Halbtöne: Oktave, Duodezime, zwei Oktaven

/** → { hoere(messpunkt), verklinge(), leere() }; alle geben den Stand { m: MIDI-Zahl | null, klingt: bool }. */
export function neueAnzeige(regeln = ANZEIGE) {
  let m, klingt, kandidat, folge, ohne, anschlag;
  const stand = () => ({ m, klingt });
  const leere = () => { m = null; klingt = false; kandidat = null; folge = 0; ohne = 0; anschlag = Infinity; return stand(); };
  leere();
  return {
    leere,
    // es kommen keine Messpunkte mehr (das Mikrofon verbindet sich neu): der Ton bleibt blass stehen
    verklinge() { klingt = false; kandidat = null; folge = 0; return stand(); },
    hoere(f) {
      // nur ein Sprung im Pegel ist ein Anschlag; `ton` heißt: bloß am Wechsel der Tonhöhe erkannt
      if (f.onset && !f.ton) anschlag = 0; else anschlag++;
      const k = f.m !== null && f.clarity >= regeln.klarheit ? Math.round(f.m) : null;
      folge = k === null ? 0 : k === kandidat ? folge + 1 : 1;
      kandidat = k;
      if (k !== null && k !== m) {
        const noetig = m === null || anschlag < regeln.frisch ? regeln.gleich
          : OBERTOENE.includes(Math.abs(k - m)) ? regeln.oktave : regeln.ohneAnschlag;
        if (folge >= noetig) { m = k; klingt = true; }
      }
      // ein verklungener Ton wird erst wieder kräftig, wenn er so sicher ist wie ein neuer (kein Flackern beim Ausklingen)
      if (k !== null && k === m && (klingt || folge >= regeln.gleich)) { klingt = true; ohne = 0; }
      else if (++ohne >= regeln.verklungen) klingt = false;
      return stand();
    },
  };
}

/**
 * Klingt gerade der Trainer aus dem Lautsprecher? Dann zeigt die Anzeige nichts – sonst zeigte sie dessen Töne.
 * lauf: das laufende Abspielen oder Aufnehmen der Übungsseite (oder null), jetzt: Zeit der Tonausgabe in Sekunden.
 * Das Metronom zählt nicht: seine Klicks sind zu kurz für einen Ton.
 */
export function trainerKlingt(lauf, kopfhoerer, jetzt) {
  if (!lauf || kopfhoerer) return false;
  if (lauf.vorTon && jetzt < lauf.T0 - lauf.vorlauf - 0.1) return true;   // der Anfangston vor dem Einzählen
  return lauf.art === "play" && Object.entries(lauf.wirk || {}).some(([gruppe, laut]) => gruppe !== "metro" && laut > 0);
}
