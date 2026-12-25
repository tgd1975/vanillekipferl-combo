// Zuordnung gespielter Töne zu Soll-Noten über die Zeit hinweg (Konzept trainer.md, Abschnitt 6.3): wer richtig, aber zu spät
// (oder zu früh) spielt, soll „zu spät“ lesen – auch wenn er so spät kommt, dass schon die nächste Note dran wäre. Die Bewertung
// (bewertung.js) sucht jede Note in ihrem eigenen Zeitfenster; hier stehen die zwei Schritte, die darüber hinaus schauen:
//   versatzSuche  – kommt die ganze Aufnahme um denselben Betrag zu spät? Dann wird sie um diesen Betrag verschoben bewertet.
//   nachholen     – einzelne Noten, die „fehlt“ oder „falsch“ wären: liegt ihr Ton, von keiner anderen Note gebraucht, daneben?
// Beide ändern nichts, solange nichts dafür spricht: eine Aufnahme ohne Versatz bekommt dieselben Urteile wie ohne sie.
// Reine Funktionen, ohne Browser.
//
// Zeiten: Noten und Messpunkte in ganzen Noten (wie in bewertung.js), Schranken und Ergebnisse in Sekunden.

import { median } from "./erkennung.js?v=9f9c8975";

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
      return { st: o.st, ende: bis, m: median(ms), ton: !!o.ton };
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
    while (a < anschlaege.length && anschlaege[a].st <= f.st) { neu = true; st = anschlaege[a].st; a++; }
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
  return e.m !== null && passt(e.m, n);
};

/* Gesamtversatz der Aufnahme in Sekunden (> 0: zu spät); 0, wenn nichts eindeutig dafür spricht. Gesucht wird der Betrag, um
 * den verschoben die meisten Noten ihren Ton bekommen. Er gilt nur, wenn er größer ist als „im Takt“ und deutlich mehr erklärt
 * als die Aufnahme, wie sie ist. Ausnahme für lauter gleiche Töne (dort bringt das Verschieben nur eine Note mehr): zur Zeit
 * der ersten Note wurde gar nicht angeschlagen, und verschoben hat jede Note ihren Ton. */
export function versatzSuche(part, ziel, frames, toene, { R, spw, passt, nurEinsatz }) {
  if (ziel.length < MIN_TREFFER) return 0;
  const offs = [];
  for (let k = Math.round(VON / RASTER); k <= Math.round(BIS / RASTER); k++) offs.push(k * RASTER);
  const treffer = gesang(part) ? gehaltenTreffer(ziel, frames, { spw, passt }) : einsatzTreffer(part, ziel, toene, { R, spw, passt, nurEinsatz });
  const ohne = treffer(null);
  let best = null;
  for (const off of offs) {
    if (Math.abs(off) <= R.inTime) continue;
    const t = treffer(off);
    if (!best || t.n > best.t.n || (t.n === best.t.n && (t.guete > best.t.guete + 1e-9 || (Math.abs(t.guete - best.t.guete) <= 1e-9 && Math.abs(off) < Math.abs(best.off))))) best = { off, t };
  }
  if (!best) return 0;
  const { t } = best;
  if (t.n < MIN_TREFFER || t.n < ANTEIL * Math.min(ziel.length, toene.length)) return 0;
  const deutlich = t.n >= ohne.n + MEHRWERT;
  const alles = !gesang(part) && t.n === ohne.n + 1 && t.n >= MIN_TREFFER + 1 && t.n === ziel.length && !ohne.ersteGespielt;
  if (!deutlich && !alles) return 0;
  // genauer als das Raster: der Median der Abstände (Gesang: wo der Ton jeweils beginnt, sonst liegt ein ganzer Bereich gleichauf)
  const abstand = gesang(part) ? wechselAbstaende(ziel, toene, best.off, { spw, passt }) : t.abstand;
  const fein = abstand.length ? median(abstand) : best.off;
  return Math.abs(fein) > R.inTime ? fein : 0;
}

// Saiten, Klavier, Schüttelei: je Note ein Anschlag mit passendem Ton nahe t + off. off = null: die Aufnahme, wie sie ist, mit
// den Fenstern der Bewertung.
function einsatzTreffer(part, ziel, toene, { R, spw, passt, nurEinsatz }) {
  const paare = ziel.map((n, i) => {
    const prev = ziel[i - 1], next = ziel[i + 1];
    const davor = prev ? (n.t - prev.t) * spw : Infinity, danach = next ? (next.t - n.t) * spw : Infinity;
    const out = [];
    for (const e of toene) {
      const d = (e.st - n.t) * spw;
      if (d >= VON - 0.2 && d <= BIS + 0.2 && passtTon(part, e, n, passt, nurEinsatz)) out.push(d);
    }
    return { out, frueh: Math.min(R.early, davor * 0.35), spaet: Math.min(R.early, danach * 0.65), halb: Math.max(0.05, Math.min(0.15, 0.4 * Math.min(davor, danach))) };
  });
  const erste = ziel[0];
  const ersteGespielt = toene.some((e) => { const d = (e.st - erste.t) * spw; return d >= -paare[0].frueh && d < paare[0].spaet; });
  return (off) => {
    let n = 0, guete = 0;
    const abstand = [];
    for (const p of paare) {
      let best = null;
      for (const d of p.out) {
        if (off === null ? d < -p.frueh || d >= p.spaet : Math.abs(d - off) > p.halb) continue;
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
export function nachholen(part, noten, toene, { R, spw, passt, nurEinsatz, onsetArt }) {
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
  const frei = toene.map((e, j) => j).filter((j) => !fest.has(j));
  if (!frei.length) return [];
  const davor = [], danach = [];
  for (let i = 0, t = -Infinity; i < noten.length; i++) { davor[i] = t; if (anker[i] !== undefined) t = anker[i]; }
  for (let i = noten.length - 1, t = Infinity; i >= 0; i--) { danach[i] = t; if (anker[i] !== undefined) t = anker[i]; }
  const wert = (i, j) => {
    const n = noten[i].n, e = toene[j], d = (e.st - n.t) * spw;
    if (e.ton || d < -EINZEL_VOR || d > EINZEL_NACH || e.st <= davor[i] || e.st >= danach[i] || !passtTon(part, e, n, passt, nurEinsatz)) return 0;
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
      return noten.every((r, k) => k === i || r.u !== e || (vergeben.has(k) && vergeben.get(k) !== e));
    });
    if (rest.length === gut.length) break;
    gut = rest;
  }
  return gut.map(({ i, e }) => ({ i, e, dt: (toene[e].st - noten[i].n.t) * spw }));
}
