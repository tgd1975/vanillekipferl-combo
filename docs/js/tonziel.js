// Gesangstrainer (ohne Lied): Stimmlagen, nächster Zielton, „Ton halten, bis er sitzt“, Rat in Worten.
// Reine Funktionen, ohne Browser (Tests: node --test tests/).
import { abstandText } from "./bewertung.js?v=c2540b3b";

// Bequemer Umfang je Stimmlage (MIDI): daraus werden die Zieltöne gewählt
export const LAGEN = {
  sopran: { name: "Sopran", lo: 60, hi: 76 },   // c' – e''
  alt:    { name: "Alt",    lo: 55, hi: 72 },   // g – c''
  tenor:  { name: "Tenor",  lo: 48, hi: 65 },   // c – f'
  bass:   { name: "Bass",   lo: 41, hi: 60 },   // F – c'
};
// größter Abstand zum vorigen Zielton (Halbtöne)
export const SPRUENGE = { klein: 4, mittel: 7, gross: 12 };
// Toleranz in Cent, ab der ein Ton als getroffen gilt
export const GENAU = { locker: 40, normal: 25, streng: 12 };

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
