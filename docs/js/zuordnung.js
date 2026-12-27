// Zuordnung gespielter Töne zu Soll-Noten über die Zeit hinweg (Konzept trainer.md, Abschnitt 6.3): wer richtig, aber zu spät
// (oder zu früh) spielt, soll „zu spät“ lesen – auch wenn er so spät kommt, dass schon die nächste Note dran wäre. Die Bewertung
// (bewertung.js) sucht jede Note in ihrem eigenen Zeitfenster; hier stehen die zwei Schritte, die darüber hinaus schauen:
//   versatzSuche  – kommt die ganze Aufnahme um denselben Betrag zu spät? Dann wird sie um diesen Betrag verschoben bewertet.
//   nachholen     – einzelne Noten, die „fehlt“ oder „falsch“ wären: liegt ihr Ton, von keiner anderen Note gebraucht, daneben?
// Beide ändern nichts, solange nichts dafür spricht: eine Aufnahme ohne Versatz bekommt dieselben Urteile wie ohne sie.
// Reine Funktionen, ohne Browser.
//
// Zeiten: Noten und Messpunkte in ganzen Noten (wie in bewertung.js), Schranken und Ergebnisse in Sekunden.

import { median } from "./erkennung.js?v=aad12c2f";

const HOP = 0.02;                     // Sekunden zwischen zwei Messpunkten (Analysator)
// Gesamtversatz: in diesem Bereich wird gesucht (spät mindestens bis 0,9 s), in diesen Schritten
const VON = -0.9, BIS = 1.2, RASTER = 0.02;
const MIN_TREFFER = 3;                // so viele Noten muss ein Versatz erklären …
const MEHRWERT = 2;                   // … und um so viele mehr als die Aufnahme ohne Versatz (Ausnahme: siehe versatzSuche)
const ANTEIL = 0.6;                   // … und mindestens diesen Anteil von dem, was gespielt wurde
const DECKUNG = 0.7;                  // Gesang: Anteil der gehaltenen Zeit, der den Ton treffen muss
// Einzelne Noten: so weit vor bzw. nach der Note darf ihr Ton liegen
const EINZEL_VOR = 0.45, EINZEL_NACH = 0.95;
const SEGMENT_MIN = 0.1;              // Sekunden: kürzere Stücke der Tonhöhe sind kein gesungener Ton
const EINIG = 0.12, ANTEIL_EINIG = 0.75;   // Gesang: so nah beieinander liegen die Beginne bei einem echten Versatz (Anteil)
const NACHHALL = 0.25;                // Sekunden: so lange nach seinem Zeitpunkt ist ein Ton sicher erkannt
const DOPPELT = 0.15;                 // Sekunden: so dicht sind zwei erkannte Anschläge ein einziger
const ANSATZ = 0.15;                  // Sekunden: so lange nach seinem Beginn gehört ein Anschlag noch zum selben Ton

const gesang = (part) => part.kind === "voice" || part.kind === "harmonica";

// erstes Element von a (aufsteigend), das >= x ist
function ab(a, x) {
  let lo = 0, hi = a.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (a[mid] < x) lo = mid + 1; else hi = mid; }
  return lo;
}

/* Gespielte Töne: {st (Einsatz), ende, m (MIDI | null), ton}. Gesang und Mundharmonika: zusammenhängende Stücke gleicher
 * Tonhöhe (gebunden gesungen gibt es keinen Anschlag); alles andere: die Einsätze, ihre Tonhöhe aus den ersten 0,3 s. */
export function gespielteToene(part, frames, onsets, spw) {
  if (part.kind === "shaker" || part.kind === "keys") return onsets.map((o) => ({ st: o.st, ende: o.st, m: null, ton: !!o.ton }));
  const stimmhaft = frames.filter((f) => f.m !== null);
  if (!gesang(part)) {
    const zeiten = stimmhaft.map((f) => f.st);
    return onsets.map((o, j) => {
      const weiter = onsets.slice(j + 1).find((x) => x.st > o.st + 0.05 / spw);
      const bis = Math.min(o.st + 0.3 / spw, weiter ? weiter.st : Infinity);
      const ms = [];
      for (let k = ab(zeiten, o.st + 0.03 / spw); k < zeiten.length && zeiten[k] < bis; k++) ms.push(stimmhaft[k].m);
      return { st: o.st, ende: bis, m: median(ms), ton: !!o.ton, ...(o.akkord && { akkord: o.akkord }) };
    });
  }
  const out = [];
  let seg = null;
  const schliessen = () => {
    if (seg && (seg.ende - seg.st) * spw >= SEGMENT_MIN) out.push({ st: seg.st, ende: seg.ende, m: median(seg.ms), ton: false });
    seg = null;
  };
  let a = 0;                                          // nächster Anschlag (ohne reine Tonwechsel)
  const anschlaege = onsets.filter((o) => !o.ton);
  for (let k = 0; k < stimmhaft.length; k++) {
    const f = stimmhaft[k];
    let neu = !seg || (f.st - seg.ende) * spw > 0.1;
    let st = f.st;
    while (a < anschlaege.length && anschlaege[a].st <= f.st) {
      // der Anschlag zum eben begonnenen selben Ton (er wird erst beim vollen Pegel erkannt) teilt ihn nicht
      if (neu || Math.abs(f.m - seg.mitte) > 0.6 || (anschlaege[a].st - seg.st) * spw > ANSATZ) { neu = true; st = anschlaege[a].st; }
      a++;
    }
    // Tonwechsel: zwei Messpunkte in Folge mehr als 0,6 Halbtöne neben dem bisherigen Ton (ein Ausreißer zählt nicht)
    if (!neu && Math.abs(f.m - seg.mitte) > 0.6 && stimmhaft[k + 1] && Math.abs(stimmhaft[k + 1].m - f.m) < 0.6) neu = true;
    if (neu) { schliessen(); seg = { st, ende: f.st, ms: [], mitte: f.m }; }
    seg.ende = f.st + HOP / spw;
    if (Math.abs(f.m - seg.mitte) <= 0.6) { seg.ms.push(f.m); if (seg.ms.length <= 15) seg.mitte = median(seg.ms); }
  }
  schliessen();
  return out;
}

/* Passt der gespielte Ton zur Note? passt(m, n) kommt aus der Bewertung (Toleranz je Art, Zweiklang, Oktave). Ohne Tonhöhe
 * (Schüttelei, Klavier) und bei Noten, bei denen nur der Einsatz zählt (nurEinsatz), zählt jeder Anschlag. */
const passtTon = (part, e, n, passt, nurEinsatz) => {
  if (part.kind === "shaker" || part.kind === "keys") return true;
  if (nurEinsatz(n)) return !e.ton;
  const zweiklang = n.alt && e.zweiklang ? e.zweiklang(n) : null;   // Zweiklang: die Töne des Anschlags (bewertung.js)
  if (zweiklang !== null) return zweiklang;
  return e.m !== null && passt(e.m, n);
};

/* Gesamtversatz der Aufnahme in Sekunden (> 0: zu spät); 0, wenn nichts eindeutig dafür spricht. Er gilt nur für die ganze
 * Aufnahme: Liegt irgendwo ein richtiger Ton mit eigenem Beginn „im Takt“, den die verschobene Lesart keiner Note zuordnen
 * kann, ist nur ein Teil verschoben (halb/halb, allmählich langsamer, Fehler) und es wird nicht verschoben. Unter den übrigen
 * Beträgen gewinnt der, bei dem die meisten Noten ihren Ton bekommen; er muss größer sein als „im Takt“ und deutlich mehr
 * erklären als die Aufnahme, wie sie ist. Gesang und Mundharmonika zählen dafür zuerst, wo die Töne beginnen (bei lauter
 * langen Noten deckt ein um 0,4 s verschobener Ton seine Note noch zum größten Teil), sonst die gehaltene Zeit. Ausnahme für
 * lauter gleiche Töne (dort bringt das Verschieben nur eine Note mehr): zur Zeit der ersten Note wurde gar nicht angeschlagen,
 * und verschoben hat jede Note ihren Ton. */
export function versatzSuche(part, ziel, frames, toene, { R, spw, passt, nurEinsatz }) {
  if (ziel.length < MIN_TREFFER) return 0;
  const einsatz = einsatzTreffer(part, ziel, toene, { R, spw, passt, nurEinsatz });
  // bis wohin gehört wurde: was nach dem verschobenen Zeitpunkt erst kommt, kann während der Aufnahme noch nicht fehlen
  const gehoert = frames.length ? frames[frames.length - 1].st : 0;
  // wie viele der ersten Noten um off verschoben schon zu hören sein müssten (fällig)
  const faellig = (off) => {
    let n = 0;
    while (n < ziel.length && ziel[n].t + (off + naehe(ziel, n, spw) + NACHHALL) / spw <= gehoert) n++;
    return n;
  };
  const fuerAlle = gueltigFuerAlle(part, ziel, toene, { R, spw, passt, nurEinsatz, faellig });
  const offs = [];
  for (let k = Math.round(VON / RASTER); k <= Math.round(BIS / RASTER); k++) {
    const off = k * RASTER;
    if (Math.abs(off) > R.inTime && fuerAlle(off)) offs.push(off);
  }
  if (!offs.length) return 0;
  const bester = (treffer) => {
    let best = null;
    for (const off of offs) {
      const t = treffer(off);
      if (!best || t.n > best.t.n || (t.n === best.t.n && (t.guete > best.t.guete + 1e-9 || (Math.abs(t.guete - best.t.guete) <= 1e-9 && Math.abs(off) < Math.abs(best.off))))) best = { off, t };
    }
    return best;
  };
  const genug = (t, noten = ziel.length) => t.n >= MIN_TREFFER && t.n >= ANTEIL * Math.min(noten, toene.length);
  // genauer als das Raster: der Median der Abstände
  const fein = (abstand, off) => {
    const d = abstand.length ? median(abstand) : off;
    return Math.abs(d) > R.inTime ? d : 0;
  };
  if (!gesang(part)) {
    // verglichen wird nur über die fälligen Noten: sonst sähe jede noch nicht gespielte während der Aufnahme nach „passt nicht“ aus
    const best = bester(einsatz), bis = faellig(best.off), t = einsatz(best.off, null, bis), ohne = einsatz(null, null, bis);
    if (!genug(t, bis)) return 0;
    const deutlich = t.n >= ohne.n + MEHRWERT;
    const alles = t.n === ohne.n + 1 && t.n >= MIN_TREFFER + 1 && t.n === bis && !ohne.ersteGespielt;
    return deutlich || alles ? fein(t.abstand, best.off) : 0;
  }
  const beginn = bester(einsatz), bis = faellig(beginn.off), b = einsatz(beginn.off, null, bis);
  if (genug(b, bis) && b.n >= einsatz(0, R.inTime, bis).n + MEHRWERT) return fein(b.abstand, beginn.off);
  const gehalten = gehaltenTreffer(ziel, frames, { spw, passt });
  const best = bester(gehalten);
  if (!genug(best.t) || best.t.n < gehalten(null).n + MEHRWERT) return 0;
  // wo der Ton jeweils beginnt, sonst liegt ein ganzer Bereich gleichauf; und diese Stellen müssen übereinstimmen (bei
  // allmählichem Nachhinken deckt ein Betrag die langen Noten auch, die Beginne streuen aber)
  const wechsel = wechselAbstaende(ziel, toene, best.off, { spw, passt }), mitte = median(wechsel);
  if (wechsel.filter((d) => Math.abs(d - mitte) <= EINIG).length < ANTEIL_EINIG * wechsel.length) return 0;
  return fein(wechsel, best.off);
}

// Liefert off -> boolean: Wird jeder richtige Ton, der „im Takt“ begonnen hat, auch um off verschoben von einer Note erklärt?
// Ein Ton, der vom vorigen gleichen nur herüberklingt, beginnt nicht neu und zählt darum nicht.
function gueltigFuerAlle(part, ziel, toene, { R, spw, passt, nurEinsatz, faellig }) {
  const halb = ziel.map((n, i) => naehe(ziel, i, spw));
  // je Note die Abstände aller Töne, die zu ihr passen; je pünktlichem Ton (ton: Index) die Noten, zu denen er passt
  const abst = ziel.map(() => []), puenktlich = [];
  for (const e of toene) {
    const moeglich = [];
    ziel.forEach((n, i) => {
      const d = (e.st - n.t) * spw;
      if (d < VON - 0.2 || d > BIS + 0.2 || !passtTon(part, e, n, passt, nurEinsatz)) return;
      abst[i].push(d);
      moeglich.push({ i, d });
    });
    if (!e.ton && moeglich.some((m) => Math.abs(m.d) <= R.inTime)) puenktlich.push(moeglich);
  }
  const bei = (i, d, off) => Math.abs(d - off) <= halb[i];
  // und er muss Anfang, Mitte und Ende treffen: ein Betrag, der nur ein Stück der Aufnahme erklärt, gilt nicht
  const hat = (i, off) => abst[i].some((d) => bei(i, d, off));
  const ueberall = (off) => {
    const n = faellig(off);
    if (n < 3) return true;
    return [0, 1, 2].every((k) => {
      for (let i = Math.floor(k * n / 3); i < Math.floor((k + 1) * n / 3); i++) if (hat(i, off)) return true;
      return false;
    });
  };
  // Jeder pünktliche Ton muss seiner Note bleiben – oder zu einer anderen wandern, und sie bekommt an der verschobenen Stelle
  // einen eigenen. Wandert er und sie geht leer aus, ist das mehrdeutig (Versatz ungefähr ein Notenabstand, Ton ausgelassen):
  // hingenommen wird das höchstens einmal je acht Noten, die der Versatz erklärt.
  return (off) => {
    if (!ueberall(off)) return false;
    const bis = faellig(off);
    let leer = 0;
    for (const moeglich of puenktlich) {
      for (const m of moeglich) {
        if (Math.abs(m.d) > R.inTime || bei(m.i, m.d, off)) continue;
        if (!moeglich.some((o) => o !== m && bei(o.i, o.d, off))) return false;
        if (!hat(m.i, off) && m.i < bis) leer++;
      }
    }
    if (!leer) return true;
    let erklaert = 0;
    for (let i = 0; i < ziel.length; i++) if (hat(i, off)) erklaert++;
    return leer <= Math.floor(erklaert / 8);
  };
}

// wie nah am verschobenen Zeitpunkt ein Anschlag liegen muss: bei dichten Noten enger
function naehe(ziel, i, spw) {
  const prev = ziel[i - 1], next = ziel[i + 1];
  const davor = prev ? (ziel[i].t - prev.t) * spw : Infinity, danach = next ? (next.t - ziel[i].t) * spw : Infinity;
  return Math.max(0.05, Math.min(0.15, 0.4 * Math.min(davor, danach)));
}

// Je Note ein Anschlag (Gesang: ein beginnender Ton) mit passender Höhe nahe t + off. off = null: die Aufnahme, wie sie ist,
// mit den Fenstern der Bewertung. weite ersetzt die Nähe (für „wie viele sind im Takt“).
function einsatzTreffer(part, ziel, toene, { R, spw, passt, nurEinsatz }) {
  const paare = ziel.map((n, i) => {
    const prev = ziel[i - 1], next = ziel[i + 1];
    const davor = prev ? (n.t - prev.t) * spw : Infinity, danach = next ? (next.t - n.t) * spw : Infinity;
    const out = [];
    for (const e of toene) {
      const d = (e.st - n.t) * spw;
      if (d >= VON - 0.2 && d <= BIS + 0.2 && passtTon(part, e, n, passt, nurEinsatz)) out.push(d);
    }
    return { out, frueh: Math.min(R.early, davor * 0.35), spaet: Math.min(R.early, danach * 0.65), halb: naehe(ziel, i, spw) };
  });
  const erste = ziel[0];
  const ersteGespielt = toene.some((e) => { const d = (e.st - erste.t) * spw; return d >= -paare[0].frueh && d < paare[0].spaet; });
  return (off, weite = null, bis = paare.length) => {
    let n = 0, guete = 0;
    const abstand = [];
    for (const p of paare.slice(0, bis)) {
      let best = null;
      for (const d of p.out) {
        if (off === null ? d < -p.frueh || d >= p.spaet : Math.abs(d - off) > (weite ?? p.halb)) continue;
        if (best === null || Math.abs(d - (off ?? 0)) < Math.abs(best - (off ?? 0))) best = d;
      }
      if (best === null) continue;
      n++; abstand.push(best); guete -= Math.abs(best - (off ?? 0));
    }
    return { n, guete: n ? guete / n : -Infinity, abstand, ersteGespielt };
  };
}

// Gesang: für Noten mit anderem Ton als die vorige der Beginn des passenden Stücks Tonhöhe nahe der verschobenen Note
function wechselAbstaende(ziel, toene, off, { spw, passt }) {
  const out = [];
  ziel.forEach((n, i) => {
    if (i && passt(ziel[i - 1].m, n)) return;
    let best = null;
    for (const e of toene) {
      const d = (e.st - n.t) * spw;
      if (Math.abs(d - off) <= 0.3 && e.m !== null && passt(e.m, n) && (best === null || Math.abs(d - off) < Math.abs(best - off))) best = d;
    }
    if (best !== null) out.push(best);
  });
  return out;
}

// Gesang und Mundharmonika: je Note der Anteil der gehaltenen Zeit, um off verschoben, mit dem richtigen Ton
function gehaltenTreffer(ziel, frames, { spw, passt }) {
  const stimmhaft = frames.filter((f) => f.m !== null);
  const zeiten = stimmhaft.map((f) => f.st);
  const je = ziel.map((n) => {
    const settle = Math.min(0.1 / spw, n.d / 4);
    const a = ab(zeiten, n.t + VON / spw), b = ab(zeiten, n.t + n.d + BIS / spw);
    const t = zeiten.slice(a, b), summe = [0];
    for (let k = a; k < b; k++) summe.push(summe[summe.length - 1] + (passt(stimmhaft[k].m, n) ? 1 : 0));
    return { t, summe, von: n.t + settle, bis: n.t + n.d, erwartet: (n.d - settle) * spw / HOP };
  });
  return (off) => {
    let n = 0, guete = 0;
    for (const p of je) {
      const a = ab(p.t, p.von + (off ?? 0) / spw), b = ab(p.t, p.bis + (off ?? 0) / spw);
      if (b - a < 0.3 * p.erwartet) continue;
      const anteil = (p.summe[b] - p.summe[a]) / (b - a);
      guete += anteil;
      if (anteil >= DECKUNG) n++;
    }
    return { n, guete, abstand: [] };
  };
}

/* Einzelne verspätete (oder verfrühte) Töne. `noten` sind die Ergebnisse der Bewertung mit `u` (Nummer des gespielten Tons,
 * den die Note verwendet hat, oder null). Noten mit richtigem Ton und eigenem Anschlag stehen fest; die übrigen („fehlt“,
 * „falsch“, ohne eigenen Anschlag gehört) suchen der Reihe nach unter den Tönen, die keine Note braucht, und nur zwischen
 * ihren feststehenden Nachbarn. So viele wie möglich, bei Gleichstand die nächsten. Liefert [{i, e, dt}] in Sekunden (dt
 * gegenüber der Note, in der Zeit von `toene`).
 * Nur was wirklich außerhalb von „im Takt“ liegt und eindeutig ist: wurde zur Zeit der Note selbst angeschlagen (und braucht
 * keine andere Note diesen Anschlag), bleibt es beim bisherigen Urteil; ein Ton, den eine andere Note an ihrer Stelle (falsch) gespielt hat, bleibt bei ihr, außer sie
 * bekommt selbst einen anderen; wer an seiner Stelle selbst etwas anderes gespielt hat, behält es. Gesang: ein Stück Tonhöhe,
 * das überwiegend in der Zeit einer richtig gesungenen Note mit diesem Ton liegt, ist deren Ton. Ein Einsatz, der nur am Wechsel
 * der Tonhöhe erkannt wurde (ton), sagt nichts Genaues über die Zeit (bei nachklingenden Saiten kommt er spät) und zählt nicht. */
export function nachholen(part, noten, toene, { R, spw, passt, nurEinsatz, onsetArt, gehoert }) {
  const fest = new Set(), anker = [];
  noten.forEach((r, i) => {
    if (r.urteil !== "fehlt" && r.urteil !== "falsch" && r.u !== null) { fest.add(r.u); anker[i] = toene[r.u].st; }
  });
  const offen = [];
  noten.forEach((r, i) => { if (r.urteil === "fehlt" || r.urteil === "falsch" || (onsetArt && r.u === null)) offen.push(i); });
  if (!offen.length) return [];
  if (gesang(part)) {
    toene.forEach((e, j) => {
      const gehoert = noten.some((r, k) => anker[k] !== undefined && passt(e.m, r.n) && Math.min(e.ende, r.n.t + r.n.d) - Math.max(e.st, r.n.t) >= (e.ende - e.st) / 2);
      if (gehoert) fest.add(j);
    });
  }
  // ein zweiter Anschlag dicht neben einem vergebenen gehört zu diesem (Doppelanschlag, Akkord) und ist kein weiterer Ton
  if (onsetArt) {
    const benutzt = noten.map((r) => r.u).filter((u) => u !== null);
    const gleich = (a, b) => a.m === null || b.m === null || Math.abs(a.m - b.m) < 0.6;
    toene.forEach((e, j) => { if (benutzt.some((u) => u !== j && Math.abs(e.st - toene[u].st) * spw < DOPPELT && gleich(e, toene[u]))) fest.add(j); });
  }
  const frei = toene.map((e, j) => j).filter((j) => !fest.has(j));
  if (!frei.length) return [];
  const davor = [], danach = [];
  for (let i = 0, t = -Infinity; i < noten.length; i++) { davor[i] = t; if (anker[i] !== undefined) t = anker[i]; }
  for (let i = noten.length - 1, t = Infinity; i >= 0; i--) { danach[i] = t; if (anker[i] !== undefined) t = anker[i]; }
  const wert = (i, j) => {
    const n = noten[i].n, e = toene[j], d = (e.st - n.t) * spw;
    // ohne Tonhöhe (Schüttelei, Klavier) ist ein Anschlag davor nicht vom Nachbarn zu unterscheiden: nur verspätete
    const vor = part.kind === "shaker" || part.kind === "keys" ? 0 : EINZEL_VOR;
    if (e.ton || d < -vor || d > EINZEL_NACH || e.st <= davor[i] || e.st >= danach[i] || !passtTon(part, e, n, passt, nurEinsatz)) return 0;
    return 1000 - Math.abs(d);                         // zuerst die Anzahl, dann die Nähe
  };
  // Zuordnung in Reihenfolge (größte Summe): tab[a][b] = beste Summe aus den ersten a offenen Noten und b freien Tönen
  const tab = Array.from({ length: offen.length + 1 }, () => new Float64Array(frei.length + 1));
  for (let a = 1; a <= offen.length; a++) {
    for (let b = 1; b <= frei.length; b++) {
      const w = wert(offen[a - 1], frei[b - 1]);
      tab[a][b] = Math.max(tab[a - 1][b], tab[a][b - 1], w ? tab[a - 1][b - 1] + w : 0);
    }
  }
  const paare = [];
  for (let a = offen.length, b = frei.length; a > 0 && b > 0;) {
    if (tab[a][b] === tab[a - 1][b]) a--;
    else if (tab[a][b] === tab[a][b - 1]) b--;
    else { paare.push({ i: offen[a - 1], e: frei[b - 1] }); a--; b--; }
  }
  // was nicht eindeutig ist, fällt weg – und damit vielleicht auch ein Paar, das darauf gebaut hat
  let gut = paare;
  for (;;) {
    const vergeben = new Map(gut.map((p) => [p.i, p.e]));
    const genommen = new Set([...fest, ...vergeben.values()]);
    const rest = gut.filter(({ i, e }) => {
      const u = noten[i].u, t = noten[i].n.t;
      if (Math.abs(toene[e].st - t) * spw <= R.inTime) return false;
      if (u !== null && (u === e || !genommen.has(u))) return false;
      if (onsetArt && toene.some((f, j) => !f.ton && !genommen.has(j) && Math.abs(f.st - t) * spw <= R.inTime)) return false;
      // wessen eigener Ton (ebenso viel später) noch gar nicht zu hören sein konnte, dem fehlt er während der Aufnahme noch nicht
      const spaeter = (toene[e].st - t) * spw + NACHHALL;
      return noten.every((r, k) => k === i || r.u !== e || (vergeben.has(k) && vergeben.get(k) !== e) || r.n.t + spaeter / spw > gehoert);
    });
    if (rest.length === gut.length) break;
    gut = rest;
  }
  return gut.map(({ i, e }) => ({ i, e, dt: (toene[e].st - noten[i].n.t) * spw }));
}

// Weiter weg: Töne, die auch „nachholen“ nicht findet – bis zu einer halben Note vor oder nach ihrer Note (Konzept trainer.md, 6.3)
const WEIT_PLUS = 0.25;       // Sekunden über die halbe Note hinaus
const WEIT_NACH_ENDE = 0.8;   // Sekunden: so lange nach dem Ende der Note darf ihr Ton spätestens beginnen (danach steht ihr Urteil fest)

/* Für Noten, die „fehlt“ heißen, ein richtiger Ton weit daneben – nur wenn eindeutig: Er wird von keiner Note gebraucht, liegt
 * zwischen den feststehenden Nachbarn, keine andere Note ohne eigenen Ton (auch keine, die erst noch kommt) könnte ihn meinen,
 * und es ist der einzige für diese Note; wo direkt davor oder danach schon Falsches zu hören ist, stimmt mehr nicht als diese
 * eine Note. Ohne Tonhöhe ist jeder Anschlag „richtig“; Noten, bei denen nur der Einsatz zählt,
 * bleiben, wie sie sind. Liefert [{i, e, dt}] wie nachholen. */
export function weitNachholen(part, noten, toene, { R, spw, passt, nurEinsatz, onsetArt, gehoert }) {
  const offen = noten.map((r, i) => i).filter((i) => noten[i].urteil === "fehlt" && !nurEinsatz(noten[i].n));
  if (!offen.length) return [];
  const benutzt = noten.map((r) => r.u).filter((u) => u !== null);
  const vergeben = new Set(benutzt);
  const gleich = (a, b) => a.m === null || b.m === null || Math.abs(a.m - b.m) < 0.6;
  toene.forEach((e, j) => {
    // Doppelanschlag bzw. (Gesang) ein Stück Ton, das in einer richtig gesungenen Note liegt
    if (onsetArt ? benutzt.some((u) => Math.abs(e.st - toene[u].st) * spw < DOPPELT && gleich(e, toene[u]))
      : noten.some((r) => r.u !== null && r.urteil !== "falsch" && passt(e.m, r.n) && Math.min(e.ende, r.n.t + r.n.d) - Math.max(e.st, r.n.t) >= (e.ende - e.st) / 2)) vergeben.add(j);
  });
  const anker = noten.map((r) => (r.urteil !== "fehlt" && r.urteil !== "falsch" && r.u !== null ? toene[r.u].st : undefined));
  const versorgt = new Set(noten.filter((r) => r.urteil !== "fehlt" && r.u !== null).map((r) => r.n));
  const weit = 0.5 * spw + WEIT_PLUS;
  const meint = (n, e) => {
    const d = (e.st - n.t) * spw;
    return Math.abs(d) <= weit && d <= n.d * spw + WEIT_NACH_ENDE && passtTon(part, e, n, passt, nurEinsatz);
  };
  const paare = [];
  for (const i of offen) {
    const n = noten[i].n;
    if (noten[i - 1]?.urteil === "falsch" || noten[i + 1]?.urteil === "falsch") continue;
    // wurde zur Zeit der Note selbst angeschlagen, bleibt es beim bisherigen Urteil
    if (onsetArt && toene.some((e, j) => !e.ton && !vergeben.has(j) && Math.abs(e.st - n.t) * spw <= R.inTime)) continue;
    const davor = Math.max(-Infinity, ...anker.slice(0, i).filter((t) => t !== undefined));
    const danach = Math.min(Infinity, ...anker.slice(i + 1).filter((t) => t !== undefined));
    const kandidaten = toene.map((e, j) => j).filter((j) => {
      const e = toene[j];
      return !e.ton && !vergeben.has(j) && e.st > davor && e.st < danach && e.st + NACHHALL / spw <= gehoert &&
        Math.abs(e.st - n.t) * spw > R.inTime && meint(n, e);
    });
    if (kandidaten.length !== 1) continue;
    const e = toene[kandidaten[0]];
    if (part.notes.some((o) => !o.x && o !== n && Math.abs(o.t - n.t) > 1e-6 && !versorgt.has(o) && meint(o, e))) continue;
    paare.push({ i, e: kandidaten[0], dt: (e.st - n.t) * spw });
  }
  return paare.filter((p) => paare.filter((q) => q.e === p.e).length === 1);
}
