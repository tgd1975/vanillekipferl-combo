// „Ton für Ton“: Üben ohne Tempo. Die Seite wartet auf der nächsten Note, bis der richtige Ton gespielt wird, und zählt, wie oft
// davor ein falscher angeschlagen wurde. Reine Funktionen ohne Browser (tests/tonfuerton.test.mjs): hinein kommen die Noten
// einer Stimme und die Messpunkte der Erkennung (erkennung.js, einer alle 20 ms), heraus der Stand je Messpunkt. Erkennung und
// Bewertung bleiben unverändert.
//
// Gedacht für gezupfte Saiten. Die Erkennung dafür mit range: rangeFor(part) und erkennerOptionen(rauschen) anlegen.
//
// Regeln: Richtig ist nur der Ton in der richtigen Oktave (die Lage lässt sich nicht hören). Jeder Anschlag zählt höchstens
// einmal. Im Zweifel wird kein Fehler gezählt: was noch klingen kann, gilt nur bei deutlich gestiegenem Pegel als neu gespielt,
// und ohne erkannten Anschlag gibt es nie einen Fehler.

export const TONFUERTON = {
  klarheit: 0.8,         // darunter zählt ein Messpunkt nicht für „richtig“ …
  klarheitFalsch: 0.85,  // … und darunter nicht für „falsch“
  klarheitSofort: 0.9,   // ab hier gilt ein neuer Zielton sofort, ohne auf die Töne je Anschlag zu warten
  toleranz: 0.5,         // Halbtöne: so nah am Ziel gilt der Ton (näher an keinem anderen)
  richtig: 4,            // so viele Messpunkte hintereinander mit dem Zielton (80 ms; ein Metronomklick gibt höchstens 3)
  falsch: 9,             // … mit einem anderen Ton, bis er als Fehler zählt (180 ms)
  ohneAnschlag: 12,      // … mit dem Zielton, wenn kein Anschlag erkannt wurde (leise gezupft, gebunden)
  gilt: 30,              // so viele Messpunkte lang gehört ein Ton noch zum Anschlag (600 ms)
  aufAkkord: 18,         // so lange wartet ein Fehler auf die Töne je Anschlag (sie kommen nach rund 250 ms)
  laerm: 1,              // so viele Töne je Anschlag mehr als erwartet: mehr ist ein Geräusch oder Klick, kein gezupfter Ton
  kraft: 400,            // … und so stark muss das Neue gegen den Pegel sein (akkord.kraft je RMS): darunter ist es Schwebung, nichts Neues
                         // (im Test gezupft ab rund 1000, Schwebungen unter 100)
  abstand: 0.15,         // s: frühestens so lange nach dem gezählten Anschlag gibt es den nächsten
  dazu: 14,              // so viele Messpunkte lang gehört ein weiterer Einsatz noch zum selben Anschlag (280 ms)
  // Pegel jetzt gegen den kurz vor dem Anschlag – so viel muss er gestiegen sein:
  anstiegSofort: 2.5,    // für den Zielton, der noch klingen kann: so viel heißt ohne Zweifel neu gezupft
  anstiegRichtig: 1.15,  // … sonst so viel, wenn die neu angeschlagenen Töne nichts anderes nennen (dieselbe Note noch einmal)
  anstiegNeu: 1.1,       // für den sofort gezählten neuen Zielton und für einen neuen falschen Ton
  anstiegAlt: 1.5,       // für einen falschen Ton, der noch klingen kann (voriger Ton, Oberton)
  klingt: 6,             // s: so lange kann ein gezählter Ton noch klingen, nachdem er zuletzt gehört wurde
};

const OBERTOENE = [12, 19, 24];   // Halbtöne: Oktave, Duodezime, zwei Oktaven

/**
 * Wie die Erkennung (Erkennerdienst.neu bzw. Analysator) für „Ton für Ton“ eingestellt wird, dazu noch sr und range; `rauschen`
 * ist das Grundrauschen aus dem Mikro-Check. fluss: ohne Tempo zählt jeder Anschlag, auch der über einem noch klingenden Ton.
 * akkorde auch bei einstimmigen Stimmen: klingen Töne ineinander, hört die Periodensuche oft nur einen Unterton, die Töne je
 * Anschlag (akkord) nennen trotzdem, was neu angeschlagen wurde. deckel: wer nie abdämpft, hätte sonst nach 20 s sein eigenes
 * Spiel als Grundrauschen, und die Erkennung meldete keinen Anschlag mehr.
 */
export const erkennerOptionen = (rauschen = 0.002) =>
  ({ noise: rauschen, deckel: Math.max(0.004, rauschen * 4), fluss: true, akkorde: true });

/**
 * Die Anschläge einer Stimme von `from` bis `to` (ganze Noten): → [{ t, d, toene: [MIDI], note }]. Was zugleich beginnt
 * (Zweiklang, Akkord) ist ein Anschlag, `toene` der tiefste zuerst. Haltebögen sind in part.notes schon eine Note.
 */
export function anschlaege(part, from = 0, to = Infinity) {
  const je = new Map();
  for (const n of part.notes) {
    if (n.t < from - 1e-6 || n.t >= to - 1e-6) continue;
    const key = n.t.toFixed(5);
    let a = je.get(key);
    if (!a) je.set(key, a = { t: n.t, d: n.d, toene: [], note: n });
    if (!n.x) { a.note = n; a.d = n.d; }
    for (const m of [n.m, ...(n.alt || [])]) if (!a.toene.includes(m)) a.toene.push(m);
  }
  const out = [...je.values()].sort((a, b) => a.t - b.t);
  for (const a of out) a.toene.sort((x, y) => x - y);
  return out;
}

/**
 * Ein Durchgang durch `folge` (anschlaege()) → { hoere(messpunkt), stand(), zuruecksetzen() }.
 *
 * Stand (von allen dreien): {
 *   stelle      Nummer der Note, auf die gewartet wird (= Zahl der erreichten)
 *   anzahl      Zahl der Anschläge in der Folge
 *   note        der erwartete Anschlag (folge[stelle]) oder null am Ende
 *   erreicht    true, wenn mit diesem Messpunkt die Note folge[stelle - 1] erreicht wurde
 *   neuFalsch   true, wenn mit diesem Messpunkt ein Fehler dazukam
 *   falsch      Fehler an der erwarteten Note
 *   falschGesamt Fehler im ganzen Durchgang
 *   falscherTon zuletzt gehörter falscher Ton an dieser Note (MIDI) oder null
 *   fertig      true, wenn alle erreicht sind
 *   zusammenfassung  am Ende { noten, gleichRichtig, falschGesamt, falsch: [Fehler je Note] }, sonst null
 * }
 */
export function neuesTonFuerTon(folge, regeln = TONFUERTON) {
  const R = regeln;
  let stelle, falsch, falscherTon;
  let anschlag;               // der offene (noch nicht gezählte) Anschlag: { ot, ots, vorher, alter, neu, laerm } oder null
  let kandidat, lauf, klar;   // Ton der letzten Messpunkte, so viele hintereinander, davon am Ende so viele klar genug für „falsch“
  let pegel = [], zuletztTl = -Infinity;
  let gezaehltOt = -Infinity, gezaehltTl = -Infinity;
  const gehoert = new Map();  // gezählte Töne → Zeit, zu der sie zuletzt zu hören waren

  const stand = (erreicht = false, neuFalsch = false) => {
    const fertig = stelle >= folge.length;
    return {
      stelle, anzahl: folge.length, note: fertig ? null : folge[stelle], erreicht, neuFalsch,
      falsch: falsch[stelle] || 0, falschGesamt: falsch.reduce((a, b) => a + b, 0), falscherTon, fertig,
      zusammenfassung: fertig ? {
        noten: folge.length, gleichRichtig: falsch.filter((x) => !x).length,
        falschGesamt: falsch.reduce((a, b) => a + b, 0), falsch: [...falsch],
      } : null,
    };
  };
  const vergiss = () => { anschlag = null; kandidat = null; lauf = 0; klar = 0; };
  const zuruecksetzen = () => {
    stelle = 0; falsch = folge.map(() => 0); falscherTon = null; vergiss();
    return stand();
  };
  zuruecksetzen();

  // Kann der Ton m noch von früher klingen (oder ein Oberton davon sein)?
  const kannKlingen = (m, tl) => [...gehoert].some(([g, t]) => tl - t < R.klingt && (g === m || OBERTOENE.includes(Math.abs(m - g))));
  const zielTon = (toene, m) => toene.find((z) => Math.abs(m - z) <= R.toleranz);

  function zaehlen(toene, f) {
    gezaehltOt = anschlag ? anschlag.ots[anschlag.ots.length - 1] : f.akkord ? f.akkord.ot : f.tl; gezaehltTl = f.tl;
    for (const m of toene) gehoert.set(m, f.tl);
    vergiss();
  }

  // Der falsche Ton, der mit diesem Messpunkt sicher ist, oder null. Ohne Anschlag gibt es keinen.
  function falschGehoert(f, toene, m, gestiegen) {
    if (!anschlag || (anschlag.laerm && !anschlag.neu)) return null;
    if (m !== null && !toene.includes(m) && klar >= R.falsch && f.clarity >= R.klarheitFalsch &&
        // beide Wege müssen sich einig sein: was die Periodensuche hört, muss auch neu angeschlagen sein (sonst ein Unterton)
        (anschlag.neu ? anschlag.neu.some((g) => Math.abs(g - m) <= R.toleranz) : anschlag.alter >= R.aufAkkord) &&
        gestiegen(kannKlingen(m, f.tl) ? R.anstiegAlt : R.anstiegNeu)) return m;
    // klingt Älteres noch, hört die Periodensuche oft nichts Brauchbares: dann genügt genau ein neu angeschlagener Ton, der nicht
    // von früher klingen kann
    if (toene.length === 1 && anschlag.alter >= R.falsch && anschlag.neu?.length && !anschlag.laerm) {
      const neu = [...new Set(anschlag.neu.map(Math.round))];
      if (neu.length === 1 && !toene.includes(neu[0]) && !kannKlingen(neu[0], f.tl) && gestiegen(R.anstiegNeu)) return neu[0];
    }
    // ein falscher Zweiklang hat keine gemeinsame Periode: dort genügen die neu angeschlagenen Töne
    if (toene.length > 1 && anschlag.alter >= R.falsch && anschlag.neu?.length > 1 &&
        !anschlag.neu.some((g) => zielTon(toene, g) !== undefined) && gestiegen(R.anstiegNeu)) return Math.round(Math.min(...anschlag.neu));
    return null;
  }

  function hoere(f) {
    // Lücke in den Messpunkten (Mikrofon neu verbunden, Seite war weg): nichts davon gehört zusammen. Springt die Uhr zurück
    // (neue Audio-Uhr), gelten auch die gemerkten Zeiten nicht mehr
    if (f.tl < zuletztTl) { gezaehltOt = gezaehltTl = -Infinity; gehoert.clear(); }
    if (f.tl < zuletztTl || f.tl - zuletztTl > 0.25) { vergiss(); pegel = []; }
    zuletztTl = f.tl;
    // nur ein Sprung im Pegel oder im Spektrum ist ein Anschlag; `ton` heißt: bloß am Wechsel der Tonhöhe erkannt
    if (anschlag && ++anschlag.alter > R.gilt) anschlag = null;
    if (f.onset && !f.ton && f.ot - gezaehltOt >= R.abstand) {
      const davor = pegel.filter((p) => p.tl >= Math.max(f.ot - 0.08, gezaehltTl) && p.tl <= f.ot - 0.005);
      const vorher = davor.length ? Math.min(...davor.map((p) => p.rms)) : pegel.length ? pegel[pegel.length - 1].rms : 0;
      if (anschlag && anschlag.alter < R.dazu) {
        // kurz hintereinander (Nachzügler beim Schweben, Greifgeräusch vor dem Ton): ein Anschlag – sonst gingen die neuen
        // Töne des ersten verloren, die erst nach rund 250 ms da sind
        anschlag.ots.push(f.ot);
        anschlag.vorher = Math.min(anschlag.vorher, vorher);
      } else {
        anschlag = { ot: f.ot, ots: [f.ot], vorher, alter: 0, neu: null, laerm: false };   // neu: die neu angeschlagenen Töne, sobald sie da sind
        kandidat = null; lauf = 0; klar = 0;
      }
    }
    pegel.push({ tl: f.tl, rms: f.rms }); if (pegel.length > 12) pegel.shift();

    if (stelle >= folge.length) return stand();
    const toene = folge[stelle].toene;
    const gestiegen = (um) => !!anschlag && f.rms > anschlag.vorher * um;

    // der Ton dieses Messpunkts; ein Zielton zählt unter seiner eigenen Nummer
    const m = f.m !== null && f.clarity >= R.klarheit ? zielTon(toene, f.m) ?? Math.round(f.m) : null;
    if (m === null) { kandidat = null; lauf = 0; klar = 0; }
    else {
      lauf = m === kandidat ? lauf + 1 : 1;
      klar = f.clarity < R.klarheitFalsch ? 0 : m === kandidat ? klar + 1 : 1;
      kandidat = m;
      if (lauf >= R.richtig && gehoert.has(m)) gehoert.set(m, f.tl);
    }
    // Messpunkte, deren Fenster noch vor dem Anschlag liegt, gehören nicht zu ihm
    if (anschlag && f.m !== null && f.t < anschlag.ot) { lauf = 0; klar = 0; }

    // die neu angeschlagenen Töne dieses Anschlags: ein Zielton darunter genügt, auch wenn Älteres noch klingt
    let ausAkkord;
    if (f.akkord && f.akkord.ot - gezaehltOt >= R.abstand) {
      const grund = f.akkord.kraft < R.kraft * f.rms ? [] : f.akkord.grund;
      const laerm = grund.length > toene.length + R.laerm;
      if (!laerm) for (const g of grund) ausAkkord ??= zielTon(toene, g);
      if (anschlag && anschlag.ots.some((t) => Math.abs(f.akkord.ot - t) < 0.005)) {
        if (laerm) anschlag.laerm = true; else anschlag.neu = [...(anschlag.neu || []), ...grund];
      }
    }

    // was die Periodensuche hört: ein neuer, klarer Ton bei gestiegenem Pegel genügt für sich, deutlich gestiegener Pegel auch.
    // Sonst hört sie vielleicht nur den Nachklang oder eine Mischung (etwa unter der falschen Oktave) – dann entscheiden die neu
    // angeschlagenen Töne: nennen sie etwas anderes, ist es nicht richtig; nennen sie nichts, braucht es ein wenig mehr Pegel
    const gehoertRichtig = () => {
      if (m === null || !toene.includes(m)) return false;
      if (!anschlag) return lauf >= R.ohneAnschlag && f.clarity >= R.klarheitFalsch && !kannKlingen(m, f.tl);
      if (lauf < R.richtig) return false;
      if (gestiegen(R.anstiegSofort) || (!kannKlingen(m, f.tl) && f.clarity >= R.klarheitSofort && gestiegen(R.anstiegNeu))) return true;
      return (anschlag.neu ? !anschlag.neu.length : !anschlag.laerm && anschlag.alter >= R.aufAkkord) && gestiegen(R.anstiegRichtig);
    };
    const richtig = ausAkkord !== undefined || gehoertRichtig();
    if (richtig) {
      zaehlen(toene, f);
      stelle++; falscherTon = null;
      return stand(true);
    }

    const fehlTon = falschGehoert(f, toene, m, gestiegen);
    if (fehlTon !== null) {
      zaehlen([fehlTon], f);
      falsch[stelle]++; falscherTon = fehlTon;
      return stand(false, true);
    }
    return stand();
  }

  return { hoere, zuruecksetzen, stand: () => stand() };
}
