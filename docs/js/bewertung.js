// Bewertung: Soll-Noten + Messpunkte des Mikrofons -> Urteil und Hinweistext je Note.
// Reine Funktionen, ohne Browser (Tests: node --test tests/).
//
// Zeiten: Noten in ganzen Noten (wie im Lied-JSON), Messpunkte mit `st` ebenfalls in ganzen Noten
// (vom Aufrufer schon um Verzögerung und Startzeit bereinigt). spw = Sekunden pro ganzer Note.

import { median } from "./erkennung.js?v=c1c0000d";
import { taktNr } from "./uebung.js?v=c1c0000d";
import { gespielteToene, versatzSuche, nachholen } from "./zuordnung.js?v=c1c0000d";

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

// Farbstufe je Urteil: ok = grün, near = orange, bad = rot
export const STUFE = { ok: "ok", frueh: "near", spaet: "near", knapp: "near", falsch: "bad", fehlt: "bad" };
export const ZEICHEN = { ok: "✓", frueh: "⏱", spaet: "⏱", fehlt: "–" };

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

function hinweis(part, n, r) {
  const k = part.kind;
  if (r.urteil === "ok") return "passt ✓";
  if (r.urteil === "fehlt") {
    if (k === "fretted") return `Ton fehlt – ${griff(part, n)}`;
    if (k === "voice") return "hier warst du nicht zu hören";
    if (k === "harmonica") return `Ton fehlt – Loch ${lochText(n.hole)}`;
    if (k === "shaker") return "Schüttler fehlt";
    return "Anschlag fehlt";
  }
  if (r.urteil === "frueh" || r.urteil === "spaet") {
    const w = r.urteil === "frueh" ? "zu früh" : "zu spät";
    if (k === "voice" || k === "harmonica") return `Einsatz ${w}`;
    if (k === "fretted" && r.urteil === "frueh") return "zu früh – warte auf den Schlag";
    return w;
  }
  // Tonhöhe
  if (r.urteil === "knapp") {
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
export function bewerte(part, frames, { from = 0, to = Infinity, spw, barLength = 0.75, pickup = 0, zuSong = null, regeln = REGELN } = {}) {
  // Keine stille Ersatzregel für eine Art, die hier fehlt: sonst gälte etwa bei einer neuen Stimmenart jeder falsche Ton als richtig
  // (die Regel der Tasten prüft nur das Timing). Eine neue Art braucht ihre Zeile in REGELN und ihren Zweig unten.
  const R0 = regeln[part.kind];
  if (!R0) throw new Error(`bewerte: keine Bewertungsregel für die Art „${part.kind}“ (REGELN in bewertung.js)`);
  // Stimmen mit dichten Sechzehnteln über klingendem Ton (flussFuer) bekommen die engere Zeitregel; alle anderen bleiben bei R0
  const R = flussFuer(part) ? { ...R0, anteil: TAKT_ANTEIL } : R0;
  if (zuSong) frames = frames.map((f) => ({ ...f, st: zuSong(f.t), sot: f.onset ? zuSong(f.ot) : null }));
  const ziel = zielNoten(part, from, to);
  const singt = part.kind === "voice" || part.kind === "harmonica";
  const einsaetze = (fr) => fr.filter((f) => f.onset).map((f) => ({ ...f, st: f.sot ?? f.st })).sort((a, b) => a.st - b.st);
  const nurEinsatz = (n) => part.kind === "fretted" && klingtNoch(part, n);
  const daneben = (m, n) => Math.abs(nearest(m, n, R.octaveFree).d) * 100;
  const passt = (m, n) => daneben(m, n) <= (R.knapp ?? 2 * R.tol);   // „knapp“ zählt als der Ton der Note
  // für die Suche nach einem Versatz strenger: sonst gälte der Nachbarton einen Halbton daneben, und jeder Versatz passte halb
  const hilfen = { R, spw, passt, nurEinsatz, genau: (m, n) => daneben(m, n) <= R.tol };

  let onsets = einsaetze(frames);
  let toene = gespielteToene(part, frames, onsets, spw);
  const versch = versatzSuche(part, ziel, frames, toene, { ...hilfen, passt: hilfen.genau });
  if (versch) {
    const d = versch / spw;
    frames = frames.map((f) => ({ ...f, st: f.st - d, sot: f.sot == null ? null : f.sot - d }));
    onsets = einsaetze(frames);
    toene = toene.map((e) => ({ ...e, st: e.st - d, ende: e.ende - d }));
  }
  onsets.forEach((f, j) => { f.j = j; });
  const inRange = (a, b) => frames.filter((f) => f.st >= a && f.st < b);
  const noten = ziel.map((n, i) => {
    const prev = ziel[i - 1], next = ziel[i + 1];
    let r;
    if (singt) r = bewerteGesang(n, prev, R, inRange, spw);
    // Saitenstimme mit klingendem Nachbarton in der Stimme (Arpeggio über Basshalben): die Tonhöhe eines Anschlags über
    // einem noch klingenden Ton ist aus dem Mikrofon nicht herauszuhören (ein Ton je Messpunkt) – dort zählt nur der Einsatz
    else if (part.kind === "fretted") r = klingtNoch(part, n) ? bewerteEinsatz(n, prev, next, R, onsets, spw, true) : bewerteGezupft(n, prev, next, R, inRange, onsets, spw);
    else r = bewerteEinsatz(n, prev, next, R, onsets, spw);
    r.n = n;
    // welcher gespielte Ton gehört dieser Note? Gesang: das Stück Tonhöhe, das die meiste gehaltene Zeit deckt
    if (singt) r.u = r.urteil === "fehlt" ? null : ueberdeckt(toene, n.t + Math.min(0.1 / spw, n.d / 4), n.t + n.d);
    else r.u = r.on ? r.on.j : null;
    delete r.on;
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
    const hoerbar = ton.m !== null && !nurEinsatz(n) && part.kind !== "shaker" && part.kind !== "keys";
    const nah = hoerbar ? nearest(ton.m, n, R.octaveFree) : null;
    const tu = nah ? tonUrteil(Math.round(nah.d * 100), R) : "ok";
    if (tu !== "ok" && r.urteil !== "fehlt" && r.urteil !== "falsch") continue;   // ein gehörter Ton wird dadurch nie schlechter
    Object.assign(r, {
      urteil: tu === "ok" ? zeitUrteil(echt, R, n, singt ? null : ziel[i - 1], singt ? null : ziel[i + 1], spw) : tu,
      dt: echt, cents: nah ? Math.round(nah.d * 100) : null, heard: nah ? ton.m : null, gemessen: true, u: e,
    });
  }
  for (const r of noten) {
    delete r.u;
    r.stufe = STUFE[r.urteil];
    r.zeichen = ZEICHEN[r.urteil] || (r.cents > 0 ? "↑" : "↓");
    r.hinweis = hinweis(part, r.n, r);
  }
  return { noten, summary: zusammenfassung(noten, part, barLength, pickup), versatz: versatzMass(noten, R), verschoben: versch };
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
  const match = (f) => f.m !== null && Math.abs(nearest(f.m, n, R.octaveFree).d) < 1;
  let dt = null, bestD = Infinity;
  zone.forEach((f, i) => {
    if (!match(f)) return;
    const start = i === 0 ? !inRange(zFrom - 0.1 / spw, zFrom).some(match) : !match(zone[i - 1]) || f.onset;
    if (!start) return;
    const ts = f.onset ? (f.sot ?? f.st) : f.st;
    if (Math.abs(ts - n.t) < bestD) { bestD = Math.abs(ts - n.t); dt = (ts - n.t) * spw; }
  });
  const gemessen = dt !== null;
  // durchgehend auf dem Ton (gleicher Ton wie davor, gebunden gesungen): kein eigener Einsatz messbar
  if (dt === null && zone.some(match)) dt = 0;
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

// schwersterTakt: Taktnummer, 0 = Auftakt (Takt 1 ist der erste volle Takt)
export function zusammenfassung(noten, part, barLength = 0.75, pickup = 0) {
  const total = noten.length, ok = noten.filter((r) => r.stufe === "ok").length;
  const byBar = new Map();
  for (const r of noten) {
    const b = taktNr({ barLength, pickup }, r.n.t);
    if (!byBar.has(b)) byBar.set(b, { bar: b, ok: 0, n: 0, bad: 0 });
    const x = byBar.get(b); x.n++; if (r.stufe === "ok") x.ok++; if (r.stufe === "bad") x.bad++;
  }
  let worst = null;
  for (const x of byBar.values()) {
    if (x.ok === x.n) continue;
    if (!worst || x.ok / x.n < worst.ok / worst.n || (x.ok / x.n === worst.ok / worst.n && x.bad > worst.bad)) worst = x;
  }
  const einheit = part.kind === "shaker" ? "Schüttlern" : part.kind === "keys" ? "Anschlägen" : "Tönen";
  return {
    ok, total, pct: total ? Math.round(100 * ok / total) : 0,
    schwersterTakt: worst ? worst.bar : null,
    text: `${ok} von ${total} ${einheit} getroffen`,
  };
}

// Sterne aus dem Anteil getroffener Töne (Konzept 4.5)
export const sterne = (pct) => (pct >= 95 ? 3 : pct >= 80 ? 2 : pct >= 60 ? 1 : 0);
