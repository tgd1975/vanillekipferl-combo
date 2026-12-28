// Bewertung: Soll-Noten + Messpunkte des Mikrofons -> Urteil und Hinweistext je Note.
// Reine Funktionen, ohne Browser (Tests: node --test tests/).
//
// Zeiten: Noten in ganzen Noten (wie im Lied-JSON), Messpunkte mit `st` ebenfalls in ganzen Noten
// (vom Aufrufer schon um Verzögerung und Startzeit bereinigt). spw = Sekunden pro ganzer Note.

import { median, noiseFloor } from "./erkennung.js?v=8a0cf5a0";
import { taktNr } from "./uebung.js?v=8a0cf5a0";
import { gespielteToene, versatzSuche, nachholen, weitNachholen } from "./zuordnung.js?v=8a0cf5a0";

const NAMES = ["C", "Cis", "D", "Dis", "E", "F", "Fis", "G", "Gis", "A", "B", "H"];
export function noteName(m) {
  const pc = ((m % 12) + 12) % 12, oct = Math.floor(m / 12) - 1, n = NAMES[pc];
  if (oct <= 1) return n + "₁";
  if (oct === 2) return n;
  const low = n.toLowerCase();
  return oct === 3 ? low : low + "'".repeat(oct - 3);
}

// Fenster je Art der Stimme (Sekunden bzw. Cent) – Startwerte aus dem Konzept, Abschnitt 6.3. Die Mundharmonika (Konzept
// mundharmonika-stimme.md, Abschnitt 5) wird wie ein Gesang nach der gehaltenen Tonhöhe bewertet, aber Oktaven zählen: das Loch
// ist der Ton, ein anderer Ton – auch der eine Oktave daneben – ist falsch. Die Zungen sind fest gestimmt, es gibt kein „ein
// bisschen daneben“ wie beim Gesang: „knapp“ (orange) endet schon bei 75 Cent (`knapp`, sonst das Doppelte von `tol`), ein
// Halbton daneben (100 Cent) ist ein falsches Loch.
export const REGELN = {
  voice:   { inTime: 0.2,  early: 0.4, tol: 50, octaveFree: true },
  harmonica: { inTime: 0.2, early: 0.4, tol: 50, knapp: 75, octaveFree: false },
  fretted: { inTime: 0.12, early: 0.3, tol: 40, octaveFree: false, attack: 0.3 },
  shaker:  { inTime: 0.12, early: 0.3 },
  keys:    { inTime: 0.12, early: 0.3 },
};

/* Je Note zwei Urteile, keines verdeckt das andere (Konzept trainer.md, 6.3; E-7 bis E-9):
 *   zeit: "takt" | "frueh" | "spaet" (null, wenn nicht gehört) mit zeitStufe ok/near/bad
 *   ton:  "ok" | "knapp" | "falsch" | "fehlt" (null, wenn die Note kein Tonhöhenurteil hat)
 * Farbe (stufe) = das schlechtere der beiden: ok = grün, near = orange, bad = rot. `urteil` nennt das schwerere (bei Gleichstand
 * die Zeit). */
const RANG = { ok: 0, near: 1, bad: 2 };
export const TON_STUFE = { ok: "ok", knapp: "near", falsch: "bad", fehlt: "bad" };
// Punkte: Rhythmus im Takt 1, knapp daneben 0,5, ab einem halben Schlag oder nicht gehört 0; Ton ebenso (falsch 0)
export const PUNKTE = { ok: 1, near: 0.5, bad: 0 };
// ab diesem Anteil eines Schlags daneben ist ein Einsatz rot (nie enger als „im Takt“); HOP: eine Messpunkt-Länge Spielraum
export const ROT_SCHLAG = 0.5, ROT_SPIEL = 0.02;

const ZAHL = ["null", "einen", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf"];
export function abstandText(semis) {
  const a = Math.round(Math.abs(semis)), dir = semis > 0 ? "zu hoch" : "zu tief";
  if (a === 0) return `etwas ${dir}`;
  if (a === 1) return `einen Halbton ${dir}`;
  if (a === 2) return `einen Ganzton ${dir}`;
  if (a === 12) return `eine Oktave ${dir}`;
  return `${a < 12 ? ZAHL[a] : a} Halbtöne ${dir}`;
}

// Lochangabe der Mundharmonika: positive Zahl = pusten, negative = ziehen; im Text das echte Minuszeichen (U+2212)
export const MINUS = "\u2212";
export const lochText = (loch) => (loch < 0 ? MINUS : "") + Math.abs(loch);
// Welches Loch (oder welche Löcher – g' gibt es zweimal) spielt den Ton `m` (MIDI, gerundet)? Leer, wenn keins.
export function lochZuTon(part, m) {
  const k = Math.round(m), out = [];
  for (const h of part.holes || []) { if (h.blow === k) out.push(h.n); if (h.draw === k) out.push(-h.n); }
  return out;
}

function griff(part, n) {
  // `noGrip` (lied.toml: griff_nennen = false): die Noten nennen Lage und Finger, nicht Saite und Bund – der Hinweis nennt den Ton
  const st = part.noGrip ? null : (part.strings || []).find((s) => s.n === n.s);
  if (!st) return noteName(n.m);
  return n.f === 0 ? `${st.name}-Saite leer` : `${st.name}-Saite, Bund ${n.f}`;
}

// Bester Zielton (bei Zweiklängen zählt jeder Ton) und Abstand in Halbtönen.
// Bei Zweiklängen findet die Periodensuche oft den gemeinsamen Unterton (z. B. Quinte -> Oktave
// unter dem tieferen Ton); ein solcher Unterton eines Zieltons zählt deshalb als dieser Ton.
const UNTERTON = [0, 12, 12 * Math.log2(3), 24];
function nearest(m, n, octaveFree) {
  let best = null;
  const shifts = n.alt && n.alt.length ? UNTERTON : [0];
  for (const tm of [n.m, ...(n.alt || [])]) {
    for (const sh of shifts) {
      let d = m + sh - tm;
      if (octaveFree) d = ((((d + 6) % 12) + 12) % 12) - 6;
      if (best === null || Math.abs(d) < Math.abs(best.d)) best = { d, tm };
    }
  }
  return best;
}

/* Zweiklang oder Akkord aus den Tönen des Anschlags (erkennung.js, anschlagToene): welcher Ton der Note ist zu hören? Jeder der
 * zugleich klingenden zählt (Konzept trainer.md, 6.3). Liefert {d (Halbtöne), tm (gemeinter Ton), heard (gehörter)} zum besten
 * Paar – bei Gleichstand gewinnt der tiefste Ton der Note – oder null, wenn nichts Neues zu hören war. */
export function akkordTon(akkord, n) {
  if (!akkord || !akkord.grund.length) return null;
  let best = null;
  for (const tm of [n.m, ...(n.alt || [])]) {
    for (const h of akkord.grund) if (!best || Math.abs(h - tm) < Math.abs(best.d) - GLEICHAUF) best = { d: h - tm, tm, heard: h };
  }
  return best;
}
const GLEICHAUF = 0.3;   // Halbtöne

// Soll der Analysator die Töne je Anschlag mitschreiben (Analysator.akkorde)? Für Saitenstimmen mit Zweiklängen oder Akkorden,
// nicht für den E-Bass: dessen Grundtöne liefert ein kleines Mikrofon kaum, dort bleibt es bei der Periodensuche (samt Untertönen).
export const akkordeFuer = (part) => !!part && part.kind === "fretted" && part.role !== "bass" && part.notes.some((n) => n.alt && n.alt.length);

/* Zugleich gezupfte Töne sind EIN Anschlag (Konzept trainer.md, 6.3): sie schweben gegeneinander, und die Erkennung meldet in den
 * Zehntelsekunden danach weitere Einsätze. Die fallen weg, wenn laut Noten beim Einsatz ein Zweiklang steht und mindestens zwei
 * seiner Töne angeschlagen wurden – und nur dann: in einem schnellen Arpeggio liegen Töne eines anderswo stehenden Zweiklangs
 * auch in einem Anschlag (der nächste Ton steckt schon im Abschnitt). Die Sperre zählt ab diesem ersten Einsatz, höchstens SPERRE
 * lang und nie weiter als 0,6 des kleinsten Abstands zweier Noten der Stimme. Bringt ein Einsatz in dieser Zeit mehr Neues
 * (`akkord.kraft`), war er der Anschlag und tritt an die Stelle des bisherigen; die Sperre endet trotzdem wie begonnen.
 * `onsets` nach der Zeit geordnet, mit `st` (ganze Noten), `ot` (Sekunden) und `akkord`. */
const SPERRE = 0.28;   // Sekunden
function einAnschlag(part, onsets, spw, R) {
  const mehr = part.notes.filter((n) => n.alt);
  if (!mehr.length || !onsets.some((f) => f.akkord)) return onsets;
  const zeiten = [...new Set(part.notes.map((n) => n.t))].sort((a, b) => a - b);
  const sperre = Math.min(SPERRE, ...zeiten.slice(1).map((t, i) => 0.6 * (t - zeiten[i]) * spw));
  const zweiklang = (f) => !!f.akkord && mehr.some((n) => Math.abs(f.st - n.t) * spw <= R.early &&
    f.akkord.grund.filter((h) => [n.m, ...n.alt].some((m) => Math.abs(h - m) * 100 <= R.tol)).length >= 2);
  const out = [];
  let erster = null, bis = -Infinity;   // der Anschlag des laufenden Zweiklangs und das Ende seiner Sperre
  for (const f of onsets) {
    if (f.ot < bis) {
      if (!(f.akkord?.kraft > erster.akkord.kraft)) continue;
      out.splice(out.indexOf(erster), 1);
      erster = f;
    } else if (zweiklang(f)) {
      erster = f;
      bis = f.ot + sperre;
    }
    out.push(f);
  }
  return out;
}

// Zu bewertende Noten: Zweiklang-Nebentöne (x) und bei Klavier gleichzeitige Töne nur einmal
export function zielNoten(part, from = 0, to = Infinity) {
  const out = [], seen = new Set();
  for (const n of part.notes) {
    if (n.x || n.t < from - 1e-6 || n.t >= to - 1e-6) continue;
    if (part.kind === "keys") { const k = n.t.toFixed(5); if (seen.has(k)) continue; seen.add(k); }
    out.push(n);
  }
  return out;
}

// Klingt zum Anschlag von `n` noch eine andere Note derselben Stimme (laut Noten: früher begonnen, noch nicht zu Ende)?
// Zweiklänge zählen nicht (gleicher Anfang), Noten, die genau aneinander anschließen, auch nicht. Rein aus den Notendaten.
const ZU_ENDE = 1e-4;   // ganze Noten: Rundung der Notenlängen, keine Überlappung
export function klingtNoch(part, n) {
  return part.notes.some((o) => o !== n && o.t < n.t - ZU_ENDE && o.t + o.d > n.t + ZU_ENDE);
}

// Obergrenze, bis zu der das Grundrauschen nachgeführt werden darf (Analysator.deckel). Wer ohne Pause zweistimmig spielt
// (Arpeggio über klingendem Bass), würde die Schwelle sonst bis auf den eigenen Pegel anheben, und neue Anschläge fielen
// darunter: für Saitenstimmen mit überlappenden Noten höchstens das Vierfache des gemessenen Rauschens (mindestens 0,004),
// sonst keine Grenze (Dauerbrummen nach dem Mikro-Check wird so weiter als Rauschen nachgeführt).
export function rauschdeckel(part, rauschen) {
  if (part && part.kind === "fretted" && part.notes.some((n) => klingtNoch(part, n))) return Math.max(0.004, rauschen * 4);
  return Infinity;
}

// Soll der Analysator Einsätze auch aus dem spektralen Fluss nehmen (Analysator.fluss)? Für Saitenstimmen mit dichten Anschlägen
// über einem noch klingenden Ton – Sechzehntel (oder schneller) über einer Basshalben: dort springt der Pegel beim Anschlag
// kaum, und die Bewertung zählt über klingenden Tönen nur den Einsatz (klingtNoch). Alles andere (Gesang, einzelne Töne, Achtel
// über Bass wie im Canon) bleibt bei den Pegelsprüngen. Wie rauschdeckel rein aus den Noten der Stimme: wer hier „ja“ sagt,
// hat auch zu bewerten, was die Erkennung liefern muss.
const DICHT = 1 / 16 + 1e-4;   // ganze Noten: Abstand zweier Anschläge höchstens ein Sechzehntel
export function flussFuer(part) {
  if (!part || part.kind !== "fretted") return false;
  const ns = part.notes.filter((n) => !n.x).sort((a, b) => a.t - b.t);
  return ns.some((n, i) => i > 0 && n.t - ns[i - 1].t > ZU_ENDE && n.t - ns[i - 1].t <= DICHT && klingtNoch(part, n));
}

// Abstand in Notenwerten (ganze Noten), der nächstliegende Wert
const NOTENWERTE = [[1 / 16, "eine Sechzehntel"], [1 / 8, "eine Achtel"], [3 / 16, "eine punktierte Achtel"], [1 / 4, "eine Viertel"],
  [3 / 8, "eine punktierte Viertel"], [1 / 2, "eine halbe Note"], [3 / 4, "eine punktierte halbe Note"], [1, "eine ganze Note"]];
export function notenwertText(ganze) {
  if (ganze > 1.25) return "mehr als eine ganze Note";
  const g = Math.max(ganze, 1 / 32);
  return NOTENWERTE.reduce((b, w) => (Math.abs(Math.log(g / w[0])) < Math.abs(Math.log(g / b[0])) ? w : b))[1];
}

function hinweis(part, n, r) {
  const k = part.kind;
  if (r.zeit === null) {
    if (k === "fretted") return `Ton fehlt – ${griff(part, n)}`;
    if (k === "voice") return "hier warst du nicht zu hören";
    if (k === "harmonica") return `Ton fehlt – Loch ${lochText(n.hole)}`;
    if (k === "shaker") return "Schüttler fehlt";
    return "Anschlag fehlt";
  }
  // zuerst das Timing, dann der Ton
  const zeit = r.zeit === "takt" ? null : zeitText(k, r), ton = r.ton === "knapp" || r.ton === "falsch" ? tonText(part, n, r) : null;
  if (!zeit && !ton) return "passt ✓";
  return [zeit && ton && k === "fretted" ? zeit.replace(" – warte auf den Schlag", "") : zeit, ton].filter(Boolean).join(", ");
}

// ab Rot nennt der Hinweis den Abstand in Notenwerten (r.abstand, ganze Noten)
function zeitText(k, r) {
  if (r.zeit === "ohne") return "kein neuer Einsatz zu hören";
  const w = r.zeit === "frueh" ? "zu früh" : "zu spät";
  if (r.zeitStufe === "bad") return `${notenwertText(r.abstand)} ${w}`;
  if (k === "voice" || k === "harmonica") return `Einsatz ${w}`;
  if (k === "fretted" && r.zeit === "frueh") return "zu früh – warte auf den Schlag";
  return w;
}

function tonText(part, n, r) {
  const k = part.kind;
  // Zweiklang: gemeint ist der Ton der Note, dem der gehörte am nächsten liegt
  if (r.tm != null && r.tm !== n.m) n = part.notes.find((o) => o.m === r.tm && Math.abs(o.t - n.t) < 1e-6) || n;
  if (r.ton === "knapp") {
    const dir = r.cents > 0 ? "zu hoch" : "zu tief";
    return k === "fretted" ? `etwas ${dir} – Saite nachstimmen?` : `etwas ${dir}`;
  }
  if (k === "fretted" && r.heard != null) {
    const st = part.noGrip ? null : (part.strings || []).find((s) => s.n === n.s);
    const f = st ? Math.round(r.heard) - st.m : -1;
    if (st && f >= 0 && f <= 15 && f !== n.f) {
      return `${st.name}-Saite Bund ${f} gehört – gemeint ist ${n.f === 0 ? "leer" : "Bund " + n.f}`;
    }
    return `${noteName(Math.round(r.heard))} gehört – gemeint ist ${griff(part, n)}`;
  }
  if (k === "harmonica" && r.heard != null) {
    const gehoert = lochZuTon(part, r.heard);
    if (gehoert.length) return `Loch ${gehoert.map(lochText).join(" oder ")} gehört – gemeint ist Loch ${lochText(n.hole)}`;
  }
  return abstandText(r.cents / 100);
}

/* bewerte(part, frames, {from, to, spw, zuSong}) -> {noten: [{n, urteil, stufe, dt, cents, heard, hinweis, zeichen, gemessen}],
 * summary, versatz, verschoben}
 * frames: Messpunkte des Analysators {t, tl, ot, rms, m, onset} in Sekunden; zuSong(sec) rechnet in Song-Zeit
 * (ganze Noten) um – bereinigt um Startzeit und Verzögerung. Ohne zuSong müssen st/sot schon gesetzt sein.
 * Kommt die ganze Aufnahme um denselben Betrag zu spät oder zu früh (`verschoben`, Sekunden), wird jede Note an der
 * verschobenen Stelle gesucht; `dt` bleibt der Abstand zur Note, die Töne heißen „zu spät“ (zuordnung.js).
 * gemessen: `dt` stammt von einem Einsatz, nicht angenommen. versatz: siehe versatzMass.
 */
export function bewerte(part, frames, { from = 0, to = Infinity, spw, barLength = 0.75, pickup = 0, beatLength = 0.25, laenge = null,
  klicks = [], laufend = false, zuSong = null, regeln = REGELN } = {}) {
  // Keine stille Ersatzregel für eine Art, die hier fehlt: sonst gälte etwa bei einer neuen Stimmenart jeder falsche Ton als richtig
  // (die Regel der Tasten prüft nur das Timing). Eine neue Art braucht ihre Zeile in REGELN und ihren Zweig unten.
  const R0 = regeln[part.kind];
  if (!R0) throw new Error(`bewerte: keine Bewertungsregel für die Art „${part.kind}“ (REGELN in bewertung.js)`);
  // Stimmen mit dichten Sechzehnteln über klingendem Ton (flussFuer) bekommen die engere Zeitregel; alle anderen bleiben bei R0
  const R = flussFuer(part) ? { ...R0, anteil: TAKT_ANTEIL } : R0;
  if (zuSong) frames = frames.map((f) => ({ ...f, st: zuSong(f.t), sot: f.onset ? zuSong(f.ot) : null, stl: zuSong(f.tl ?? f.t) }));
  // Metronom ohne Kopfhörer: seine Klicks hört das Mikrofon mit, dort sagt eine Pause nichts
  if (klicks.length) {
    const mit = (t) => klicks.some((c) => (t - c) * spw > -KLICK_VOR && (t - c) * spw < KLICK_NACH);
    frames = frames.map((f) => ({ ...f, klick: mit(f.stl ?? f.st) }));
  }
  const ziel = zielNoten(part, from, to);
  const singt = part.kind === "voice" || part.kind === "harmonica";
  // die Töne je Anschlag (Zweiklänge): jedem Einsatz seine
  const akkorde = new Map(frames.filter((f) => f.akkord).map((f) => [f.akkord.ot, f.akkord]));
  const einsaetze = (fr) => einAnschlag(part, fr.filter((f) => f.onset).map((f) => ({ ...f, st: f.sot ?? f.st, akkord: akkorde.get(f.ot) }))
    .sort((a, b) => a.st - b.st), spw, R);
  const nurEinsatz = (n) => part.kind === "fretted" && klingtNoch(part, n);
  const daneben = (m, n) => Math.abs(nearest(m, n, R.octaveFree).d) * 100;
  const passt = (m, n) => daneben(m, n) <= (R.knapp ?? 2 * R.tol);   // „knapp“ zählt als der Ton der Note
  // für die Suche nach einem Versatz strenger: sonst gälte der Nachbarton einen Halbton daneben, und jeder Versatz passte halb
  const hilfen = { R, spw, passt, nurEinsatz, genau: (m, n) => daneben(m, n) <= R.tol };

  let onsets = einsaetze(frames);
  let toene = gespielteToene(part, frames, onsets, spw);
  // Zweiklänge: ob ein Anschlag zur Note passt, sagen seine Töne (null: keine vorhanden, dann wie sonst die Periodensuche)
  for (const e of toene) {
    if (e.akkord) e.zweiklang = (n) => { const t = zweiklangTon(e.akkord, e.m, n, R); return t && Math.abs(t.d) * 100 <= R.tol; };
  }
  const versch = versatzSuche(part, ziel, frames, toene, { ...hilfen, passt: hilfen.genau });
  if (versch) {
    const d = versch / spw;
    frames = frames.map((f) => ({ ...f, st: f.st - d, sot: f.sot == null ? null : f.sot - d, stl: f.stl == null ? undefined : f.stl - d }));
    onsets = einsaetze(frames);
    toene = toene.map((e) => ({ ...e, st: e.st - d, ende: e.ende - d }));
  }
  onsets.forEach((f, j) => { f.j = j; });
  const inRange = (a, b) => frames.filter((f) => f.st >= a && f.st < b);
  let vorher = null;   // Gesang: das Ergebnis der Note davor
  const noten = ziel.map((n, i) => {
    const prev = ziel[i - 1], next = ziel[i + 1];
    let r;
    if (singt) r = bewerteGesang(n, prev, R, inRange, spw);
    // Saitenstimme mit klingendem Nachbarton in der Stimme (Arpeggio über Basshalben): die Tonhöhe eines Anschlags über
    // einem noch klingenden Ton ist aus dem Mikrofon nicht herauszuhören (ein Ton je Messpunkt) – dort zählt nur der Einsatz
    else if (part.kind === "fretted") r = klingtNoch(part, n) ? bewerteEinsatz(n, prev, next, R, onsets, spw, true)
      : bewerteZweiklang(bewerteGezupft(n, prev, next, R, inRange, onsets, spw), n, prev, next, R, onsets, spw);
    else r = bewerteEinsatz(n, prev, next, R, onsets, spw);
    r.n = n;
    // welcher gespielte Ton gehört dieser Note? Gesang: das Stück Tonhöhe, das die meiste gehaltene Zeit deckt
    if (singt) r.u = r.urteil === "fehlt" ? null : ueberdeckt(toene, n.t + Math.min(0.1 / spw, n.d / 4), n.t + n.d);
    else r.u = r.on ? r.on.j : null;
    delete r.on;
    // Gesang ohne gemessenen Einsatz (oder falscher Ton): gebunden weitergesungen ist der gleiche Soll-Ton nach einer richtigen
    // Note im Takt; sonst zählt, wo der Ton beginnt, der die Note trägt – beginnt keiner, fehlt der Einsatz (ohne)
    if (singt && r.urteil !== "fehlt" && (r.urteil === "falsch" || !r.gemessen)) {
      const gebunden = r.urteil !== "falsch" && !neuerTon(n, prev, R) && vorher && vorher.urteil !== "fehlt" && vorher.urteil !== "falsch" && !vorher.ohne;
      Object.assign(r, gebunden ? { dt: 0 } : einsatzDesTons(n, R, toene, r.u, vorher ? vorher.u : null, spw));
      if (r.ohne) r.u = null;
    }
    vorher = { urteil: r.urteil, ohne: r.ohne, u: r.u };
    // verschoben bewertet: der Abstand zur Note ist der gemessene, und so wird er benannt
    if (versch && r.dt !== null) {
      r.dt += versch;
      if (r.urteil === "ok" || r.urteil === "frueh" || r.urteil === "spaet") r.urteil = zeitUrteil(r.dt, R, n, singt ? null : prev, singt ? null : next, spw);
    }
    return r;
  });
  // einzelne verspätete Töne: statt „fehlt“ oder „falsch“ heißt es „zu spät“, wenn der richtige Ton daneben liegt
  // (Gesang: nur der genaue Ton – dort liegt die Nachbarnote oft nur einen Halbton daneben)
  const gehoert = frames.length ? frames[frames.length - 1].st : 0;
  for (const { i, e, dt } of nachholen(part, noten, toene, { ...hilfen, passt: singt ? hilfen.genau : passt, onsetArt: !singt, gehoert })) {
    const r = noten[i], n = r.n, ton = toene[e], echt = dt + versch;
    const z = zweiklangTon(ton.akkord, ton.m, n, R), m = z ? z.heard : ton.m;
    const hoerbar = m !== null && !nurEinsatz(n) && part.kind !== "shaker" && part.kind !== "keys";
    const nah = hoerbar ? z || nearest(m, n, R.octaveFree) : null;
    const tu = nah ? tonUrteil(Math.round(nah.d * 100), R) : "ok";
    if (tu !== "ok" && r.urteil !== "fehlt" && r.urteil !== "falsch") continue;   // ein gehörter Ton wird dadurch nie schlechter
    Object.assign(r, {
      urteil: tu === "ok" ? zeitUrteil(echt, R, n, singt ? null : ziel[i - 1], singt ? null : ziel[i + 1], spw) : tu,
      dt: echt, cents: nah ? Math.round(nah.d * 100) : null, heard: nah ? m : null, tm: z?.tm, gemessen: true, u: e,
    });
  }
  // weiter weg (bis zu einer halben Note), nur wenn eindeutig
  for (const { i, e, dt } of weitNachholen(part, noten, toene, { ...hilfen, passt: hilfen.genau, onsetArt: !singt, gehoert })) {
    const r = noten[i], ton = toene[e], z = zweiklangTon(ton.akkord, ton.m, r.n, R), m = z ? z.heard : ton.m;
    const hoerbar = m !== null && part.kind !== "shaker" && part.kind !== "keys";
    const nah = hoerbar ? z || nearest(m, r.n, R.octaveFree) : null;
    Object.assign(r, { urteil: "spaet", dt: dt + versch, cents: nah ? Math.round(nah.d * 100) : null, heard: nah ? m : null,
      tm: z?.tm, gemessen: true, u: e, weit: true });
  }

  const versatz = versatzMass(noten.filter((r) => !r.weit), R);
  // gleichmäßig versetzt (falsch eingestellte Verzögerung, kein Rhythmusfehler): gemessen wird Rot dann an der verschobenen Stelle
  const lage = versch || (versatz.gleichmaessig ? versatz.median : 0);
  const rot = Math.max(R.inTime, ROT_SCHLAG * beatLength * spw) - ROT_SPIEL;
  noten.forEach((r, i) => {
    const n = r.n, tonbewertet = (singt || part.kind === "fretted") && !nurEinsatz(n);
    const fehlt = r.urteil === "fehlt";
    r.ton = !tonbewertet ? null : fehlt ? "fehlt" : r.cents === null ? "ok" : tonUrteil(r.cents, R);
    const z = fehlt ? null : r.ohne ? "ohne" : r.dt === null ? "ok" : zeitUrteil(r.dt, R, n, singt ? null : ziel[i - 1], singt ? null : ziel[i + 1], spw);
    r.zeit = z === null ? null : z === "ok" ? "takt" : z;
    r.zeitStufe = z === "ok" ? "ok" : z !== null && z !== "ohne" && Math.abs(r.dt - lage) < rot ? "near" : "bad";
    // der Abstand in ganzen Noten, ab Rot im Hinweis
    r.abstand = r.zeit === null || r.zeit === "takt" || r.zeit === "ohne" ? 0 : Math.abs(r.dt - lage) / spw;
    const ts = TON_STUFE[r.ton] || "ok";
    r.stufe = fehlt ? "bad" : RANG[ts] > RANG[r.zeitStufe] ? ts : r.zeitStufe;
    r.urteil = fehlt ? "fehlt" : r.zeitStufe !== "ok" && RANG[r.zeitStufe] >= RANG[ts] ? r.zeit : ts !== "ok" ? r.ton : "ok";
    r.punkte = { zeit: PUNKTE[r.zeitStufe], ton: r.ton === null ? null : PUNKTE[ts] };
    r.zeichen = fehlt ? "–" : (r.zeit === "takt" ? "" : "⏱") + (r.ton === "knapp" || r.ton === "falsch" ? (r.cents > 0 ? "↑" : "↓") : "") || "✓";
    r.hinweis = hinweis(part, n, r);
    delete r.u;
  });
  const pausen = bewertePausen(part, noten, frames, { from, to, spw, laenge, laufend, R, versch, lage, klang: part.kind });
  return { noten, pausen, summary: zusammenfassung(noten, part, barLength, pickup, pausen), versatz, verschoben: versch };
}

/* Pausen (E-9): jede Lücke in den Noten der Stimme (keine Note klingt) im aufgenommenen Bereich. Still heißt: nach dem
 * Ausklingen bis zum frühesten Einsatz, der noch „im Takt“ wäre, kein gehaltener Ton (Atem und Rauschen haben keine Tonhöhe,
 * dauern auch nicht) und kein Klang, der ohne Einbruch aus der Note davor weiterläuft; beim Klavier kein neuer Anschlag und
 * kein weiterklingender Akkord, bei der Schüttelei gar kein Klang. Kommt der Nachbarton zu spät (davor) oder zu früh (danach), wandert das Fenster mit – das ist schon bei
 * ihm gezählt. Gewertet wird ohne Zwischenstufe: still 1, sonst 0. */
export const AUSKLINGEN = { voice: 0.2, harmonica: 0.2, fretted: 0.15, keys: 0.2, shaker: 0.15 };   // Sekunden nach dem Ende der Note davor
export const AUSKLINGEN_KURZ = 0.1;   // Sekunden: in kurzen Pausen schrumpft die Toleranz bis hierher
export const PAUSE_MIN = 0.06;        // Sekunden: kürzer ist kein Fenster, um etwas sicher zu sagen (PAUSE_LAUF Messpunkte)
const PAUSE_EINBRUCH = 0.6;           // fällt der Pegel in 40 ms unter diesen Anteil, wurde abgesetzt bzw. abgedämpft
export const PAUSE_REL = 0.3;         // Klang zählt ab diesem Anteil des Pegels, mit dem die Note davor geendet hat (−10 dB)
const PAUSE_ENDE = 0.15;              // Sekunden: so lange vor dem Notenende wird dieser Pegel gemessen
const PAUSE_REST = 0.03;              // Sekunden vor dem nächsten Einsatz, die nicht mehr zählen
const PAUSE_ANLAUF = 0.12;            // Sekunden: bei Stimme und Mundharmonika klingt ein Ton so lange vor dem gemessenen Einsatz schon
const PAUSE_LAUF = 3;                 // so viele Messpunkte in Folge (60 ms) sind ein Ton
const PAUSE_WARTEN = 0.3;             // Sekunden: während der Aufnahme erst so lange nach der Pause urteilen
const KLICK_VOR = 0.03, KLICK_NACH = 0.15;   // Sekunden um einen Metronom-Klick, die nichts sagen

/* Reicht die Aufnahme schon bis ans Ende `to`? Die Messpunkte hinken um die Verzögerung nach – ohne sie wäre eine Pause am
 * Ende „nicht gewertet“. `letzter`: Songzeit des letzten Messpunkts, `stand`: die letzte Auswertung. */
export function bisZumEndeGehoert(stand, letzter, to, spw) {
  const lage = stand && stand.versatz && stand.versatz.gleichmaessig ? Math.max(0, stand.versatz.median) : 0;
  return letzter >= to + lage / spw;
}

// Lücken in den Noten der Stimme: [{von, bis}] in ganzen Noten; laenge: Ende des Stücks (ohne: keine Pause nach der letzten Note)
export function luecken(part, laenge = null) {
  const out = [];
  let ende = 0;
  for (const n of [...part.notes].sort((a, b) => a.t - b.t)) {
    if (n.t > ende + ZU_ENDE * 10) out.push({ von: ende, bis: n.t });
    ende = Math.max(ende, n.t + n.d);
  }
  if (laenge !== null && laenge > ende + ZU_ENDE * 10) out.push({ von: ende, bis: laenge });
  return out;
}

export function pausenHinweis(part, stufe, grund) {
  if (stufe === "ok") return "Pause: still ✓";
  if (stufe === "bad") return part.kind === "fretted" ? "Pause – hier still sein: Saiten abdämpfen" : "Pause – hier still sein";
  if (grund === "kurz") return "Pause – zu kurz, um sie zu prüfen";
  if (grund === "metronom") return "Pause – nicht gewertet, das Metronom klingt mit";
  if (grund === "davor") return "Pause – nicht gewertet: der Ton davor kam zu spät";
  if (grund === "danach") return "Pause – nicht gewertet: der Ton danach kam zu früh";
  return "Pause – nicht gewertet";
}

function bewertePausen(part, noten, frames, { from, to, spw, laenge, laufend, R, versch, lage }) {
  const out = [], gehoert = frames.length ? frames[frames.length - 1].stl ?? frames[frames.length - 1].st : -Infinity;
  const gespielt = (r) => !!r && r.zeit !== null;
  const zeit = (f) => f.stl ?? f.st;
  const ton = part.kind === "voice" || part.kind === "harmonica" || part.kind === "fretted";
  // Grundrauschen für Klavier und Schüttelei: aus dem Einzählen, sofern aufgenommen – wird durchgespielt, gibt es später keine Stille mehr
  const davorRms = frames.filter((f) => zeit(f) < from - 0.05 / spw).map((f) => f.rms);
  const boden = Math.min(noiseFloor(frames.map((f) => f.rms)), davorRms.length >= 10 ? noiseFloor(davorRms) : Infinity);
  // die verschobene Lesart steckt schon in den Messpunkten; ist die Aufnahme nur gleichmäßig versetzt, wandert die Pause mit
  const off = versch ? 0 : lage / spw;
  // Abstand eines Nachbartons von seiner Note (Sekunden), ohne den Versatz der ganzen Aufnahme
  const abstand = (r) => (r && r.gemessen && r.dt !== null ? r.dt - (versch || lage) : 0);
  const still = frames.filter((f) => !f.klick);
  for (const l of luecken(part, laenge)) {
    const von = Math.max(l.von, from), bis = Math.min(l.bis, to);
    if (bis - von <= ZU_ENDE * 10) continue;
    if (laufend && to < l.bis + PAUSE_WARTEN / spw) continue;
    const davor = [...noten].reverse().find((r) => r.n.t < von - ZU_ENDE), danach = noten.find((r) => r.n.t >= bis - ZU_ENDE);
    const p = (stufe, grund = null) => out.push({ von, bis, stufe, grund, zeichen: stufe === "ok" ? "✓" : stufe === "bad" ? "✕" : "",
      hinweis: pausenHinweis(part, stufe, grund) });
    /* Fenster [a, b): nach dem Ausklingen bis zum frühesten Einsatz, der für die Note danach noch „im Takt“ wäre (folgt keine,
     * bis zum Ende). Die Toleranz fürs Ausklingen schrumpft in kurzen Pausen, damit ein Fenster bleibt. */
    const folgt = part.notes.some((n) => Math.abs(n.t - bis) < 100 * ZU_ENDE);
    const dauer = (bis - von) * spw, vorne = folgt ? R.inTime : 0;
    const toleranz = (platz) => Math.min(AUSKLINGEN[part.kind], Math.max(AUSKLINGEN_KURZ, platz - PAUSE_MIN));
    if (dauer - vorne - toleranz(dauer - vorne) < PAUSE_MIN - 1e-9) { p(null, "kurz"); continue; }
    // der Nachbarton kam zu spät bzw. zu früh: Fenster um seinen Abstand verschieben – dort ist er schon gezählt
    const spaet = abstand(davor) > R.inTime ? abstand(davor) : 0;
    // der Ton danach kam früher: das Fenster endet vor seinem Klang, nicht nur vor dem gemessenen Einsatz
    const anlauf = part.kind === "voice" || part.kind === "harmonica" ? PAUSE_ANLAUF : PAUSE_REST, frueh = Math.min(0, abstand(danach));
    const platz = Math.min(dauer - vorne, dauer + (frueh < 0 ? frueh - anlauf : 0)) - spaet, ab = toleranz(platz);
    if (platz - ab < PAUSE_MIN - 1e-9) { p(null, spaet > 0 ? "davor" : "danach"); continue; }
    const a = von + off + (spaet + ab) / spw, b = a + (platz - ab) / spw;
    if (laufend && gehoert < b - 0.04 / spw) continue;   // die Messpunkte sind noch nicht da: erst dann zeigen
    // ein Messpunkt Spielraum vorne, damit im kürzesten Fenster sicher PAUSE_LAUF liegen
    const imFenster = (f) => zeit(f) >= a - 0.01 / spw && zeit(f) < b;
    const alle = frames.filter(imFenster), win = alle.filter((f) => !f.klick);
    /* Womit verglichen wird: mit dem Pegel, mit dem die Note davor geendet hat – wer nicht abdämpft bzw. weitersingt, bleibt knapp
     * darunter, auch nach einem langen, schon leise gewordenen Ton. Die Schüttelei klingt nicht so lange: dort zählt die Spitze.
     * Ohne diese Note: die Note danach, sonst irgendeine gehörte, im Mittel. */
    const pegel = (r, amEnde = false, um = 0) => {
      if (!gespielt(r)) return null;
      const von_ = r.n.t + off + um / spw, bis_ = r.n.t + r.n.d + off + um / spw;
      const alles = still.filter((f) => zeit(f) >= von_ && zeit(f) < bis_);
      const s = ton ? alles.filter((f) => f.m !== null) : alles;
      if (!s.length) return null;
      if (part.kind === "shaker") return { ref: Math.max(...s.map((f) => f.rms)), mittel: Math.max(...s.map((f) => f.rms)) };
      const mittel = median(s.map((f) => f.rms));
      // am Ende zählt der Pegel auch ohne Tonhöhe (die Schwelle der Tonhöhensuche kann über dem Ausklang liegen)
      const ende = amEnde ? median(alles.filter((f) => zeit(f) >= bis_ - PAUSE_ENDE / spw && zeit(f) < bis_ - 0.02 / spw).map((f) => f.rms)) : null;
      return { ref: ende === null ? mittel : Math.min(ende, mittel), mittel };
    };
    const vor = pegel(davor, true, spaet);
    const ref = vor?.ref ?? pegel(danach)?.ref ?? noten.reduce((x, r) => x ?? pegel(r)?.ref, null) ??
      (ton ? median(frames.filter((f) => f.m !== null).map((f) => f.rms)) : null);
    // ohne Tonhöhe (Klavier, Schüttelei) muss der Klang zusätzlich klar über dem Rauschen liegen
    const laut = ref === null || ref === undefined ? Infinity : Math.max(PAUSE_REL * ref, ton ? 0 : 3 * boden);
    /* Gehaltener Klang: mit Tonhöhe, bei der Schüttelei ohne. Das Klavier hat keine Messpunkte mit Tonhöhe: dort zählen nur
     * ein neuer Anschlag und der Akkord davor, der weiterklingt – Geräusch allein nicht. */
    let lauf = 0, vorher = null, klang = false;
    for (const f of part.kind === "keys" ? [] : win) {
      if (f.rms >= laut && (!ton || f.m !== null)) {
        lauf = !ton || vorher === null || Math.abs(f.m - vorher) < 1 ? lauf + 1 : 1;
        vorher = f.m;
      } else { lauf = 0; vorher = null; }
      if (lauf >= PAUSE_LAUF) { klang = true; break; }
    }
    // Schüttler und Anschläge sind kurz: dort zählt auch ein Einsatz
    if (!ton && !klang) {
      klang = frames.some((f) => f.onset && !f.klick && f.sot >= a && f.sot < b &&
        frames.some((g) => zeit(g) >= f.sot - 0.02 / spw && zeit(g) < f.sot + 0.08 / spw && g.rms >= laut));
    }
    // läuft die Note davor ohne Einbruch weiter? Dann klingt sie, auch ohne erkannte Tonhöhe
    const zuletzt = vor || (part.kind === "keys" && ref ? { mittel: ref, ref } : null);
    if (!klang && zuletzt) klang = laeuftWeiter(still, zeit, { ende: von + off + spaet / spw - 0.05 / spw, a: a - 0.01 / spw, b,
      voll: PAUSE_REL * zuletzt.mittel, leise: PAUSE_REL * zuletzt.ref });
    if (klang) p("bad");
    else if (win.length < PAUSE_LAUF && alle.length > win.length) p(null, "metronom");
    // still sagt nur etwas, wenn bis hierher aufgenommen wurde und rundherum gespielt
    else if (win.length < PAUSE_LAUF || gehoert < b - 0.04 / spw || !(gespielt(davor) || gespielt(danach))) p(null, "leer");
    else p("ok");
  }
  return out;
}

/* Klingt am Ende der Note (`ende`) noch mindestens `voll` und fällt der Pegel danach nie ein (nie unter `leise`, in 40 ms nie
 * unter PAUSE_EINBRUCH), bis PAUSE_LAUF Messpunkte im Fenster [a, b) erreicht sind? */
function laeuftWeiter(frames, zeit, { ende, a, b, voll, leise }) {
  let k = frames.length - 1;
  while (k >= 0 && zeit(frames[k]) >= ende) k--;
  if (k < 1 || !(frames[k].rms >= voll)) return false;
  let lauf = 0;
  for (let j = k + 1; j < frames.length && zeit(frames[j]) < b; j++) {
    if (frames[j].rms < leise || frames[j].rms < PAUSE_EINBRUCH * frames[j - 2].rms) return false;
    if (zeit(frames[j]) >= a && ++lauf >= PAUSE_LAUF) return true;
  }
  return false;
}

// Gesang: der Beginn des gespielten Tons Nummer u (gleich welcher Höhe), der die Note überwiegend trägt. Läuft er schon von der
// Note davor weiter (uDavor) oder begann er viel früher, hat hier nichts neu angesetzt – ein beliebiger Beginn irgendwo zählt nicht.
function einsatzDesTons(n, R, toene, u, uDavor, spw) {
  const e = u === null || u === uDavor ? null : toene[u];
  if (e && e.st >= n.t - R.early / spw && e.st < n.t + n.d) return { dt: (e.st - n.t) * spw, gemessen: true };
  return { dt: null, gemessen: false, ohne: true };
}

// Nummer des gespielten Tons, der sich am längsten mit [a, b) deckt, sonst null
function ueberdeckt(toene, a, b) {
  let best = null, lang = 0;
  toene.forEach((e, j) => {
    const l = Math.min(b, e.ende) - Math.max(a, e.st);
    if (l > lang) { lang = l; best = j; }
  });
  return best;
}

/* Gleichmäßiger Versatz: kommen die Töne einer Aufnahme alle ungefähr gleich viel zu spät (oder zu früh)? Gemessen an den
 * Noten mit richtigem Ton und erkanntem Einsatz. Gleichmäßig heißt: mindestens sechs davon (und die Hälfte aller richtigen
 * Töne), ihr Median außerhalb von „im Takt“, und drei Viertel liegen höchstens 0,12 s um den Median. Liefert
 * {n, median, streuung (Median der Abweichungen vom Median), gleichmaessig} in Sekunden, ohne Messung median = null. */
export const VERSATZ = { mindestens: 6, nahe: 0.12, anteil: 0.75 };
export function versatzMass(noten, R) {
  const richtig = noten.filter((r) => r.urteil === "ok" || r.urteil === "frueh" || r.urteil === "spaet");
  const dts = richtig.filter((r) => r.gemessen).map((r) => r.dt);
  const n = dts.length;
  if (!n) return { n, median: null, streuung: null, gleichmaessig: false };
  const m = median(dts), streuung = median(dts.map((d) => Math.abs(d - m)));
  // und zwar von Anfang an: Anfang, Mitte und Ende liegen gleich weit daneben (sonst ist nur ein Teil verschoben oder es
  // wird allmählich später, und die Verzögerung ist nicht schuld)
  const gleich = (teil) => Math.abs(median(teil) - m) <= VERSATZ.nahe;
  const gleichmaessig = n >= VERSATZ.mindestens && n >= richtig.length / 2 && Math.abs(m) > R.inTime &&
    dts.filter((d) => Math.abs(d - m) <= VERSATZ.nahe).length >= VERSATZ.anteil * n &&
    [0, 1, 2].every((k) => gleich(dts.slice(Math.floor(k * n / 3), Math.floor((k + 1) * n / 3))));
  return { n, median: m, streuung, gleichmaessig };
}

// Der Satz unter dem Ergebnis bei gleichmäßigem Versatz. ms = eingestellte Verzögerung, gemessen = aus dem Mikro-Check
export function versatzText(versatz, kind, ms, gemessen) {
  if (!versatz || !versatz.gleichmaessig) return null;
  const was = kind === "shaker" ? "Schüttler" : kind === "keys" ? "Anschläge" : "Töne";
  const betrag = Math.round(Math.abs(versatz.median) * 100) * 10;
  return `Deine ${was} kamen fast alle rund ${betrag} ms ${versatz.median > 0 ? "zu spät" : "zu früh"} – wahrscheinlich stimmt ` +
    `die eingestellte Verzögerung nicht (${ms} ms, ${gemessen ? "gemessen" : "geschätzt"}).`;
}

// Suchfenster für den Anschlag: nach vorne 35 %, nach hinten 65 % des Abstands zur Nachbarnote
// (zu spät kommt öfter vor als zu früh), höchstens R.early; die Fenster zweier Noten überlappen nie.
function fenster(n, prev, next, R, spw) {
  const e = R.early / spw;
  return [n.t - Math.min(e, prev ? (n.t - prev.t) * 0.35 : Infinity),
          n.t + Math.min(e, next ? (next.t - n.t) * 0.65 : Infinity)];
}

// „Im Takt“ gilt bis R.inTime. Bei Stimmen mit dichten Sechzehnteln über klingendem Ton (flussFuer; R.anteil) aber höchstens bis zu
// einem Anteil des Abstands zur nächsten oder vorigen Note: Sechzehntel bei ♩ = 100 liegen 0,15 s auseinander, ±0,12 s wären dort
// mehr als eine halbe Note daneben, und eine um die Hälfte verspätete Note (das Suchfenster reicht nur bis 65 % des Abstands) könnte
// nie „zu spät“ heißen. Alle anderen Stimmen (Stille Nacht, Canon, Gesang, Klavier, Schüttelei) bleiben bei jedem Tempo bei R.inTime.
export const TAKT_ANTEIL = 0.4;
function zeitUrteil(dt, R, n, prev, next, spw) {
  const abstand = Math.min(prev ? (n.t - prev.t) * spw : Infinity, next ? (next.t - n.t) * spw : Infinity);
  if (Math.abs(dt) <= Math.min(R.inTime, (R.anteil ?? Infinity) * abstand)) return "ok";
  return dt < 0 ? "frueh" : "spaet";
}

function tonUrteil(cents, R) {
  const a = Math.abs(cents);
  if (a <= R.tol) return "ok";
  if (a <= (R.knapp ?? 2 * R.tol)) return "knapp";
  return "falsch";
}

// Muss für `n` hörbar neu angesetzt werden? Ja – außer sie führt den Soll-Ton der Note davor ohne Pause weiter (gebunden).
const neuerTon = (n, prev, R) => !prev || n.t > prev.t + prev.d + 10 * ZU_ENDE || Math.abs(nearest(prev.m, n, R.octaveFree).d) >= 0.5;

function bewerteGesang(n, prev, R, inRange, spw) {
  const early = R.early / spw, settle = Math.min(0.1 / spw, n.d / 4);
  const held = inRange(n.t + settle, n.t + n.d);
  const voiced = held.filter((f) => f.m !== null);
  if (!held.length || voiced.length / held.length < 0.3) return { urteil: "fehlt", dt: null, cents: null, heard: null };
  const diffs = voiced.map((f) => nearest(f.m, n, R.octaveFree).d);
  const cents = Math.round(median(diffs) * 100);
  const heard = median(voiced.map((f) => f.m));
  // Einsatz: Übergang in den richtigen Ton (±1 Halbton) oder neuer Anschlag auf ihm, am nächsten bei der Note.
  // Gesucht wird höchstens bis zur Mitte der vorigen Note zurück.
  const zFrom = Math.max(n.t - early, prev ? prev.t + prev.d / 2 : -Infinity);
  const zone = inRange(zFrom, n.t + n.d);
  // die Messpunkte rundherum einmal holen: je Messpunkt die ganze Aufnahme zu durchsuchen, dauert beim Aufnehmen zu lange
  const nah = inRange(zFrom - 0.07 / spw, n.t + n.d + 0.1 / spw);
  const zwischen = (a, b) => nah.filter((g) => g.st >= a && g.st < b);
  const match = (f) => f.m !== null && Math.abs(nearest(f.m, n, R.octaveFree).d) < 1;
  // derselbe Klang wie f (keine halbe Stufe davon weg): ein Halbtonschritt ist ein neuer Ton, auch wenn der vorige noch passt
  const gleich = (f) => (g) => match(g) && Math.abs(nearest(g.m, { m: f.m }, R.octaveFree).d) < 0.6;
  let dt = null, bestD = Infinity;
  zone.forEach((f) => {
    const ts = f.onset ? (f.sot ?? f.st) : f.st;
    if (!(Math.abs(ts - n.t) < bestD)) return;   // näher als der beste Beginn muss er sein
    // ein Beginn: neu angeschlagen (der Messpunkt selbst hat oft noch keine Tonhöhe), oder kurz davor war der Ton noch nicht
    // da (ein einzelner Aussetzer zählt nicht)
    if (f.onset ? !zwischen(f.st, f.st + 0.1 / spw).some(match) : !match(f) || zwischen(f.st - 0.07 / spw, f.st - 1e-9).some(gleich(f))) return;
    bestD = Math.abs(ts - n.t); dt = (ts - n.t) * spw;
  });
  const gemessen = dt !== null;
  const tu = tonUrteil(cents, R);
  let urteil = tu;
  if (tu === "ok" && dt !== null) urteil = zeitUrteil(dt, R, n, null, null, spw);
  return { urteil, dt, cents, heard, gemessen };
}

const HALBFENSTER = 0.03;   // Sekunden: halbe Länge des Tonhöhen-Fensters; bis dahin vor dem nächsten Einsatz reicht das Fenster in dessen Anschlag
function bewerteGezupft(n, prev, next, R, inRange, onsets, spw) {
  const [lo, hi] = fenster(n, prev, next, R, spw);
  const cand = onsets.filter((f) => f.st >= lo && f.st < hi);
  let on = null;
  for (const f of cand) if (!on || Math.abs(f.st - n.t) < Math.abs(on.st - n.t)) on = f;
  const attack = R.attack / spw;
  const nextOn = (t) => { const o = onsets.find((f) => f.st > t + 0.05 / spw); return o ? o.st : Infinity; };
  let a, b, dt, voiced;
  if (on) { a = on.st + 0.03 / spw; b = Math.min(on.st + attack, nextOn(on.st), n.t + n.d + attack); dt = (on.st - n.t) * spw; }
  else { a = n.t + 0.03 / spw; b = Math.min(n.t + attack, hi); dt = 0; }
  // Das Tonhöhen-Fenster eines Messpunkts reicht eine halbe Fensterlänge über seine Zeit hinaus: bei dichten Anschlägen (nur Stimmen
  // mit R.anteil: Sechzehntel bei ♩ = 130, 0,115 s) steckt in den letzten Punkten vor dem nächsten Einsatz schon dessen Anschlag.
  // Die zählen dann nicht – bleibt davon nichts übrig, gilt wie bisher alles bis zum nächsten Einsatz.
  voiced = [];
  if (R.anteil && on && b === nextOn(on.st)) voiced = inRange(a, b - HALBFENSTER / spw).filter((f) => f.m !== null);
  if (!voiced.length) voiced = inRange(a, b).filter((f) => f.m !== null);
  if (!voiced.length) return { urteil: "fehlt", dt: null, cents: null, heard: null };
  if (!on) {
    // kein Anschlag erkannt: der erste Messpunkt mit dem richtigen Ton gilt als Einsatz
    const first = voiced.find((f) => Math.abs(nearest(f.m, n, R.octaveFree).d) * 100 <= 2 * R.tol);
    if (first) { dt = Math.max(0, (first.st - n.t) * spw - 0.05); voiced = voiced.filter((f) => f.st >= first.st); }
  }
  const heard = median(voiced.map((f) => f.m));
  const near = nearest(heard, n, R.octaveFree);
  const cents = Math.round(near.d * 100);
  // ohne erkannten Anschlag nur werten, wenn der richtige Ton klingt (sonst klingt nur der vorige nach)
  if (!on && Math.abs(cents) > 2 * R.tol) return { urteil: "fehlt", dt: null, cents: null, heard: null };
  const tu = tonUrteil(cents, R);
  return { urteil: tu === "ok" ? zeitUrteil(dt, R, n, prev, next, spw) : tu, dt, cents, heard, gemessen: !!on, on };
}

/* Zugleich gezupfte Töne: ein Anschlag (Konzept trainer.md, 6.3). Die Periodensuche (bewerteGezupft, `r`) liefert dafür oft
 * nichts oder einen Unterton – und dessen Umrechnung (UNTERTON) passt auch auf manchen ganz falschen Akkord. Wo Töne zum
 * Anschlag vorliegen (zweiklangTon), zählen darum sie: ein Ton der Note darunter ist richtig, sonst sagen sie, was daneben
 * war. Liegen mehrere Einsätze im Fenster (die Töne eines Akkords schweben gegeneinander), ist der Anschlag der, bei dem am
 * meisten dazukommt. Ohne Anschlag bzw. ohne neue Töne bleibt das Urteil `r`. */
function bewerteZweiklang(r, n, prev, next, R, onsets, spw) {
  if (!n.alt) return r;
  const [lo, hi] = fenster(n, prev, next, R, spw);
  let on = null;
  for (const f of onsets) if (f.st >= lo && f.st < hi && f.akkord?.grund.length && (!on || f.akkord.kraft > on.akkord.kraft)) on = f;
  const t = on && zweiklangTon(on.akkord, r.heard, n, R);
  if (!t) return r;
  const dt = (on.st - n.t) * spw, cents = Math.round(t.d * 100), tu = tonUrteil(cents, R);
  return { urteil: tu === "ok" ? zeitUrteil(dt, R, n, prev, next, spw) : tu, dt, cents, heard: t.heard, tm: t.tm, gemessen: true, on };
}

/* Der gehörte Ton eines Anschlags zu einem Zweiklang, aus den Tönen des Anschlags (`akkord`). Ausnahme für den Grundton, den ein
 * kleines Mikrofon kaum liefert: ist keiner der Töne einer der Note, hört die Periodensuche (`m`) aber ohne Umrechnung einen Ton
 * der Note und sind dessen zweiter und dritter Teilton angeschlagen, zählt er. (Ohne die Teiltöne ist es nur ein gemeinsamer
 * Unterton der anderen Töne.) null, wenn zum Anschlag keine neuen Töne vorliegen. */
function zweiklangTon(akkord, m, n, R) {
  const t = n.alt ? akkordTon(akkord, n) : null;
  if (!t || m == null || Math.abs(t.d) * 100 <= R.tol) return t;
  const da = (x) => akkord.grund.some((h) => Math.abs(h - x) * 100 <= R.tol);
  const tm = [n.m, ...n.alt].find((x) => Math.abs(m - x) * 100 <= R.tol && da(x + 12) && da(x + 12 * Math.log2(3)));
  return tm === undefined ? t : { d: m - tm, tm, heard: m };
}

// ohneTon: Einsätze, die nur am Wechsel der Tonhöhe erkannt wurden, zählen nicht (über einem klingenden Ton wechselt die
// Erkennung zwischen Bass und Melodie, ohne dass jemand anschlägt)
function bewerteEinsatz(n, prev, next, R, onsets, spw, ohneTon = false) {
  const [lo, hi] = fenster(n, prev, next, R, spw);
  let on = null;
  for (const f of onsets) if (!(ohneTon && f.ton) && f.st >= lo && f.st < hi && (!on || Math.abs(f.st - n.t) < Math.abs(on.st - n.t))) on = f;
  if (!on) return { urteil: "fehlt", dt: null, cents: null, heard: null };
  const dt = (on.st - n.t) * spw;
  return { urteil: zeitUrteil(dt, R, n, prev, next, spw), dt, cents: null, heard: null, gemessen: true, on };
}

// Punkte eines Ergebnisses: je Note Zeit und (falls bewertet) Ton, der Rhythmus zählt doppelt
const gewicht = (r) => (r.punkte.ton === null ? r.punkte.zeit : (2 * r.punkte.zeit + r.punkte.ton) / 3);

/* Zwei Werte (E-7): Rhythmus (Einsätze und gewertete Pausen) und Töne (nur Noten mit Tonhöhenurteil); gesamt = (2 × Rhythmus +
 * Töne) / 3, ohne Töne zählt der Rhythmus allein. Daraus die Sterne (pct). ok/total: Noten, bei denen beides passt.
 * schwersterTakt: Taktnummer, 0 = Auftakt (Takt 1 ist der erste volle Takt) */
export function zusammenfassung(noten, part, barLength = 0.75, pickup = 0, pausen = []) {
  const total = noten.length, ok = noten.filter((r) => r.stufe === "ok").length;
  const mittel = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const gezaehlt = pausen.filter((p) => p.stufe);
  const rh = mittel([...noten.map((r) => r.punkte.zeit), ...gezaehlt.map((p) => PUNKTE[p.stufe])]) ?? 0;
  const tn = mittel(noten.filter((r) => r.punkte.ton !== null).map((r) => r.punkte.ton));
  const byBar = new Map();
  const dazu = (t, punkte, bad) => {
    const b = taktNr({ barLength, pickup }, t);
    if (!byBar.has(b)) byBar.set(b, { bar: b, sum: 0, n: 0, bad: 0 });
    const x = byBar.get(b); x.n++; x.sum += punkte; if (bad) x.bad++;
  };
  for (const r of noten) dazu(r.n.t, gewicht(r), r.stufe === "bad");
  for (const p of gezaehlt) dazu(p.von, PUNKTE[p.stufe], p.stufe === "bad");
  let worst = null;
  for (const x of byBar.values()) {
    x.wert = x.sum / x.n;
    if (x.wert > 1 - 1e-9) continue;
    if (!worst || x.wert < worst.wert - 1e-9 || (x.wert < worst.wert + 1e-9 && x.bad > worst.bad)) worst = x;
  }
  const einheit = part.kind === "shaker" ? "Schüttlern" : part.kind === "keys" ? "Anschlägen" : "Tönen";
  const rhythmus = Math.round(100 * rh), toene = tn === null ? null : Math.round(100 * tn);
  return {
    ok, total, pct: total ? Math.round(100 * (tn === null ? rh : (2 * rh + tn) / 3)) : 0, rhythmus, toene,
    schwersterTakt: worst ? worst.bar : null,
    text: `${ok} von ${total} ${einheit} ganz richtig`,
    werte: `Rhythmus ${rhythmus} %` + (toene === null ? "" : ` · Töne ${toene} %`),
  };
}

// Sterne aus dem Gesamtwert (Konzept 4.5, E-7)
export const sterne = (pct) => (pct >= 95 ? 3 : pct >= 80 ? 2 : pct >= 60 ? 1 : 0);
