// Gesangstrainer: Stimmlagen, Tonbereiche, Zufallstöne, Sequenzen (Anfänger bis Hobbychor), Tonfolge eines Lieds,
// „Ton halten, bis er sitzt“, Rat in Worten.
// Reine Funktionen, ohne Browser (Tests: node --test tests/).
import { abstandText } from "./bewertung.js?v=cff9a834";

// Bequemer Umfang je Stimmlage (MIDI): daraus werden die Zieltöne gewählt
export const LAGEN = {
  sopran: { name: "Sopran", lo: 60, hi: 76 },   // c' – e''
  alt:    { name: "Alt",    lo: 55, hi: 72 },   // g – c''
  tenor:  { name: "Tenor",  lo: 48, hi: 65 },   // c – f'
  bariton: { name: "Bariton", lo: 45, hi: 64 },  // A – e' (überbrückt Tenor und Bass)
  bass:   { name: "Bass",   lo: 41, hi: 60 },   // F – c'
};
/* „Meine“ (Konzept Stimmlage messen, Stufe 2): der bequeme Bereich der letzten Messung ({ lo, hi } des Umfangs, MIDI) – der Umfang
 * ohne die äußersten zwei Halbtöne je Seite. Gibt es nur, wenn er mindestens 14 Halbtöne breit ist (E-10); sonst und ohne Messung null. */
export const MEINE_MIN = 14, MEINE_RAND = 2;
export function meineLage(messung) {
  if (!messung || !Number.isInteger(messung.lo) || !Number.isInteger(messung.hi)) return null;
  const lo = messung.lo + MEINE_RAND, hi = messung.hi - MEINE_RAND;
  return hi - lo >= MEINE_MIN ? { name: "Meine", lo, hi, meine: true } : null;
}
// Die Lage, aus der geübt wird: „meine“ aus der gemerkten Messung, ohne sie (oder bei zu schmalem Bereich) und bei Unbekanntem „alt“
export function lageAus(id, messung) {
  if (id === "meine") return meineLage(messung) || LAGEN.alt;
  return LAGEN[id] || LAGEN.alt;
}
export const lageName = (id) => (id === "meine" ? "Meine" : (LAGEN[id] || LAGEN.alt).name);
// Teil des Schlüssels für den Bestwert: bei „Meine“ mit dem Bereich, damit Rekorde über verschiedene Bereiche nicht verglichen werden
export const lageSchluessel = (id, lage) => (id === "meine" && lage ? `meine:${lage.lo}-${lage.hi}` : id);

// größter Abstand zum vorigen Zielton (Halbtöne)
export const SPRUENGE = { klein: 4, mittel: 7, gross: 12 };
// Toleranz in Cent, ab der ein Ton als getroffen gilt
export const GENAU = { locker: 40, normal: 25, streng: 12 };

// Teil der Stimmlage, aus dem die Zufallstöne kommen (je mindestens eine Sext)
export const BEREICHE = { ganz: "ganzer Umfang", tief: "tief", mitte: "Mitte", hoch: "hoch" };

// Zeile über den eingeklappten Einstellungen des Gesangstrainers (Konzept Layout 4.4, E-1):
// Zufall · Alt · ganzer Umfang · Sprünge klein | Sequenz · Alt · <Name> | Lied · Stille Nacht · Sopran · <Teil> | Frei singen.
// `info`: sequenz = Name der Sequenz, lied = { titel, stimme } (Stück und Stimme wie im Lied-JSON), teil = Text der Teil-Wahl.
const SPRUNG_WORT = { klein: "klein", mittel: "mittel", gross: "groß" };
export function wahlZeile(cfg, info = {}) {
  if (cfg.uebung === "frei") return "Frei singen";
  if (cfg.uebung === "stimmlage") return "Stimmlage messen";
  if (cfg.uebung === "sequenz") return ["Sequenz", lageName(cfg.lage), info.sequenz].filter(Boolean).join(" · ");
  if (cfg.uebung === "lied") {
    const l = info.lied;
    if (!l) return "Lied";
    // „Stille Nacht, heilige Nacht“ → „Stille Nacht“, „Sopran (Melodie)“ → „Sopran“
    return ["Lied", l.titel.split(",")[0].trim(), l.stimme.replace(/\s*\(.*\)\s*$/, ""), info.teil].filter(Boolean).join(" · ");
  }
  return ["Zufall", lageName(cfg.lage), BEREICHE[cfg.bereich], `Sprünge ${SPRUNG_WORT[cfg.sprung] || cfg.sprung}`].join(" · ");
}
export function bereichVon(lage, name = "ganz") {
  const { lo, hi } = lage, halb = Math.max(9, Math.ceil((hi - lo) / 2)), v = Math.max(0, Math.round((hi - lo - halb) / 2));
  if (name === "tief") return { lo, hi: Math.min(hi, lo + halb) };
  if (name === "hoch") return { lo: Math.max(lo, hi - halb), hi };
  if (name === "mitte") return { lo: lo + v, hi: Math.min(hi, lo + v + halb) };
  return { lo, hi };
}

/* Nächster Zielton: der erste aus dem mittleren Drittel der Stimmlage, danach höchstens `sprung` entfernt,
 * nie derselbe Ton zweimal hintereinander. rnd: Zufallszahl 0…1 (für Tests austauschbar). */
export function naechsterTon(lage, prev, sprung = "klein", rnd = Math.random) {
  const { lo, hi } = lage;
  if (prev == null || prev < lo || prev > hi) {
    const drittel = Math.round((hi - lo) / 3), a = lo + drittel, b = hi - drittel;
    return a + Math.min(b - a, Math.floor(rnd() * (b - a + 1)));
  }
  const max = SPRUENGE[sprung] || SPRUENGE.klein, moegl = [];
  for (let m = Math.max(lo, prev - max); m <= Math.min(hi, prev + max); m++) if (m !== prev) moegl.push(m);
  return moegl[Math.min(moegl.length - 1, Math.floor(rnd() * moegl.length))];
}

/* Oktave egal: wer etwa eine Oktave (±3 Halbtöne) neben dem Ziel singt – Männer- und Frauenstimmen –, wird in die
 * Oktave des Ziels geholt. Liefert die gefaltete Tonhöhe und um wie viele Oktaven verschoben wurde (−1 = tiefer). */
export function falte(m, ziel) {
  const k = Math.round((m - ziel) / 12);
  if (k === 0 || Math.abs(m - 12 * k - ziel) > 3) return { m, oktaven: 0 };
  return { m: m - 12 * k, oktaven: k };
}

/* Ton halten: getroffen, wenn er `dauer` Sekunden lang innerhalb ±tol Cent bleibt. Kurze Aussetzer (Atem,
 * Wackler bis `luecke` Sekunden) setzen nicht zurück. feed(t, cents) mit cents = null, wenn nichts klingt. */
export class Halten {
  constructor({ tol = GENAU.normal, dauer = 0.8, luecke = 0.2 } = {}) {
    Object.assign(this, { tol, dauer, luecke });
    this.seit = null; this.letzt = null; this.fertig = false;
  }

  feed(t, cents) {
    if (this.fertig) return { zustand: "getroffen", anteil: 1 };
    if (cents != null && Math.abs(cents) <= this.tol) {
      if (this.seit == null || t - this.letzt > this.luecke) this.seit = t;
      this.letzt = t;
      const anteil = Math.min(1, (t - this.seit) / this.dauer);
      if (anteil >= 1) this.fertig = true;
      return { zustand: this.fertig ? "getroffen" : "halten", anteil };
    }
    if (this.seit != null && t - this.letzt <= this.luecke)
      return { zustand: "halten", anteil: Math.min(1, (this.letzt - this.seit) / this.dauer) };
    this.seit = null;
    return { zustand: cents == null ? "still" : "daneben", anteil: 0 };
  }
}

// Nächster Halbton zum gesungenen Ton (Messpunkt `ist` aus dem Mikrofon: `roh` = Tonhöhe in Halbtönen). Hängt nur an `roh`: ein Messpunkt
// aus der Zeit mit Zielton hat kein `naechste`, und das Ziel kann leer werden, solange er noch angezeigt wird.
export const gesungenerTon = (ist) => Math.round(ist.roh);

// Rat in Worten zum Abstand (Cent, + = zu hoch)
export function rat(cents, tol = GENAU.normal) {
  if (cents == null) return "";
  const a = Math.abs(cents);
  if (a <= tol) return "passt – halten …";
  if (a < 60) return cents < 0 ? "etwas höher" : "etwas tiefer";
  return `${abstandText(cents / 100)} – ${cents < 0 ? "höher" : "tiefer"} singen`;
}

// Farbstufe eines Messpunkts: ok (getroffen), near (bis einen Halbton daneben), bad
export const stufe = (cents, tol = GENAU.normal) =>
  cents == null ? null : Math.abs(cents) <= tol ? "ok" : Math.abs(cents) <= 100 ? "near" : "bad";

// Sequenzen: Halbtöne ab einem Startton, der zufällig so gewählt wird, dass die ganze Folge in die Stimmlage passt.
// Reihenfolge = Schwierigkeit. `alle`: Voreinstellung, ob jeder Ton vorgespielt wird (sonst nur der erste).
export const SEQUENZEN = [
  { id: "ganzton",   niveau: "Anfänger",       name: "Ganzton hinauf und zurück", toene: [0, 2, 0], alle: true },
  { id: "drei",      niveau: "Anfänger",       name: "Drei Töne auf und ab",      toene: [0, 2, 4, 2, 0], alle: true },
  { id: "fuenf",     niveau: "Anfänger",       name: "Fünf Töne (Dur)",           toene: [0, 2, 4, 5, 7, 5, 4, 2, 0], alle: true },
  { id: "dreiklang", niveau: "Fortgeschritten", name: "Dur-Dreiklang",            toene: [0, 4, 7, 12, 7, 4, 0], alle: false },
  { id: "terzen",    niveau: "Fortgeschritten", name: "Terzen in Dur",            toene: [0, 4, 2, 5, 4, 7, 5, 9, 7, 4, 0], alle: false },
  { id: "tonleiter", niveau: "Fortgeschritten", name: "Dur-Tonleiter",            toene: [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0], alle: false },
  { id: "moll",      niveau: "Fortgeschritten", name: "Moll: fünf Töne und Dreiklang", toene: [0, 2, 3, 5, 7, 3, 0], alle: false },
  { id: "spruenge",  niveau: "Hobbychor",      name: "Quart, Quint, Oktave",      toene: [0, 5, 0, 7, 0, 12, 7, 0], alle: false },
  { id: "halbtoene", niveau: "Hobbychor",      name: "Halbtonschritte",           toene: [0, 1, 2, 1, 0, -1, 0], alle: false },
  { id: "septakkord", niveau: "Hobbychor",     name: "Septakkord",                toene: [0, 4, 7, 10, 7, 4, 0], alle: false },
  { id: "intervalle", niveau: "Hobbychor",     name: "Zufällige Intervalle bis zur Oktave", zufall: 6, alle: false },
];

/* Töne einer Sequenz (MIDI) in der Stimmlage. rnd: Zufallszahl 0…1 (für Tests austauschbar). */
export function sequenzToene(seq, lage, rnd = Math.random) {
  if (seq.zufall) {
    const out = [naechsterTon(lage, null, "klein", rnd)];
    while (out.length < seq.zufall) out.push(naechsterTon(lage, out[out.length - 1], "gross", rnd));
    return out;
  }
  const min = Math.min(...seq.toene), max = Math.max(...seq.toene);
  const a = lage.lo - min, b = lage.hi - max;
  const start = b >= a ? a + Math.min(b - a, Math.floor(rnd() * (b - a + 1))) : Math.round((lage.lo + lage.hi - min - max) / 2);
  return seq.toene.map((d) => start + d);
}

/* Tonfolge einer Liedstimme zum Treffen: jede Tonhöhe einmal, auch wenn sie mehrmals hintereinander kommt.
 * from/to in Song-Zeit (ganze Noten). Liefert [{m, t, syl}] – syl: die Silben, die auf diesem Ton gesungen werden. */
export function liedToene(part, from = 0, to = Infinity) {
  const out = [];
  for (const n of [...part.notes].sort((a, b) => a.t - b.t)) {
    if (n.t < from - 1e-6 || n.t >= to - 1e-6) continue;
    const syl = n.syl || "";
    const last = out[out.length - 1];
    if (last && last.m === n.m) { if (syl) last.syl = !last.syl ? syl : last.syl.endsWith("-") ? last.syl + syl : `${last.syl} ${syl}`; continue; }
    out.push({ m: n.m, t: n.t, syl });
  }
  return out;
}

const INTERVALLE = ["gleicher Ton", "Halbton", "Ganzton", "kleine Terz", "große Terz", "Quart", "Tritonus", "Quint",
  "kleine Sext", "große Sext", "kleine Septim", "große Septim", "Oktave"];
// Schritt vom vorigen zum nächsten Ton in Worten: „große Terz hinauf“
export function intervall(von, nach) {
  const d = nach - von, a = Math.abs(d);
  if (d === 0) return "gleicher Ton";
  const name = a <= 12 ? INTERVALLE[a] : `${a} Halbtöne`;
  return `${name} ${d > 0 ? "hinauf" : "hinunter"}`;
}
