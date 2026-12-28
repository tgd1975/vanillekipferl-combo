// Stimmlage messen (Konzept konzept/erledigt/stimmlage-messen.md): die sechs Chorlagen, der Vorschlag nach Übereinstimmung,
// das Ergebnis und der Ablauf der Messung (Sprechlage, hinunter, hinauf). Reine Funktionen und eine Zustandsmaschine
// ohne Browser: Ton vorspielen und Erkennungsbereich setzen erledigt der Aufrufer über `io` (Tests: node --test tests/).
import { median, midiToHz } from "./erkennung.js?v=c237b930";
import { Halten } from "./tonziel.js?v=c237b930";
import { noteName } from "./bewertung.js?v=c237b930";

// Weite Chorlagen für das Ergebnis (E-4, Startwerte; MIDI). Die Übungslagen im Trainer (`LAGEN` in tonziel.js) sind
// schmaler: bequeme Bereiche zum Üben, keine Grenzen einer Stimme.
export const CHORLAGEN = [
  { id: "sopran",  name: "Sopran",      lo: 60, hi: 81 },   // c'  – a''
  { id: "mezzo",   name: "Mezzosopran", lo: 57, hi: 77 },   // a   – f''
  { id: "alt",     name: "Alt",         lo: 53, hi: 74 },   // f   – d''
  { id: "tenor",   name: "Tenor",       lo: 48, hi: 69 },   // c   – a'
  { id: "bariton", name: "Bariton",     lo: 45, hi: 65 },   // A   – f'
  { id: "bass",    name: "Bass",        lo: 40, hi: 62 },   // E   – d'
];

// Startwerte der Messung (Konzept Abschnitt 3 und 4)
export const MESS = {
  tol: 50,            // Cent: so nah am Zielton gilt er als getroffen
  halten: 1,          // Sekunden gehalten bis „gehalten“
  luecke: 0.2,        // Aussetzer (Atem), die nicht zurücksetzen
  versuchZeit: 8,     // Sekunden ohne Treffer = Fehlversuch (E-7)
  fehlversuche: 2,    // so viele Fehlversuche am selben Ton beenden die Richtung
  vorlauf: 0.05, vor: 1.2, nachhall: 0.35,   // Vorspielen wie in den anderen Übungen
  wechsel: 0.45,      // Pause nach „gehalten“ bis zum nächsten Ton
  sprechMin: 2,       // Sekunden stimmhaft, damit die Sprechlage zählt
  hop: 0.02,          // Sekunden je Messpunkt der Erkennung
  tief: 28, hoch: 96, // so weit überhaupt gemessen wird (MIDI)
  bequemRand: 2,      // Halbtöne, die „bequem“ an jedem Ende weniger ist als der Umfang
  minUmfang: 12,      // unter einer Oktave gibt es keinen Vorschlag
  zwischen: 0.05,     // so nah beieinander: „zwischen X und Y“
  bassUnter: 50,      // Vorspielton unter d: Timbre „bass“ (E-9)
  oktaven: 1.5,       // Erkennungsbereich je Zielton: ±1,5 Oktaven
};
export const SPRECH_HZ = { fmin: 62, fmax: 400 };   // Erkennungsbereich beim Zählen (Sprechlage)

export const TEXTE = {
  sprech: "Zähl in normaler Lautstärke langsam von 1 bis 10.",
  singen: "Sing den Ton auf „a“ oder „o“ nach – in deiner eigenen Lage, ohne Kopfstimme.",
  hinauf: "Jetzt hinauf: wieder nachsingen, ohne Kopfstimme – die Töne werden höher.",
  zuLeise: "Ich höre dich nicht – näher ans Mikrofon und noch einmal zählen.",
  zuWenig: "Zu wenig Töne für einen Vorschlag – noch einmal messen.",
  hinweis: "Gemessen wird, welche Töne du heute schaffst – nicht, wie deine Stimme klingt. Tiefe Töne gehen am Morgen und ohne Einsingen oft schlechter; miss an zwei, drei Tagen.",
};

// Erkennungsbereich je Zielton: ±1,5 Oktaven (Rechenzeit: über die ganze Spanne wäre es zu langsam)
export function bereichFuer(ziel) {
  const o = 12 * MESS.oktaven;
  return { fmin: Math.max(30, midiToHz(ziel - o) * 0.95), fmax: midiToHz(ziel + o) * 1.05 };
}
// Vorspielton: unter d mit Obertönen, damit er auch aus kleinen Lautsprechern zu hören ist
export const timbreFuer = (m) => (m < MESS.bassUnter ? "bass" : "voice");

// Übereinstimmung zweier Bereiche: gemeinsame Halbtonschritte durch die Halbtonschritte beider zusammen (0…1)
export function uebereinstimmung(a, b) {
  const gem = Math.max(0, Math.min(a.hi, b.hi) - Math.max(a.lo, b.lo)), alle = Math.max(a.hi, b.hi) - Math.min(a.lo, b.lo);
  return alle > 0 ? gem / alle : 0;
}

/* Vorschlag aus dem bequemen Bereich {lo, hi}: alle Lagen nach Übereinstimmung, die beste zuerst (bei Gleichstand die höhere).
 * art: „danach“ (Am ehesten X, danach Y) | „zwischen“ (höchstens 0,05 auseinander) | „allein“ | „keine“. */
export function vorschlag(bequem) {
  const rang = CHORLAGEN.map((l, i) => ({ ...l, i, wert: uebereinstimmung(bequem, l) })).sort((x, y) => y.wert - x.wert || x.i - y.i);
  const [a, b] = rang;
  if (!(a.wert > 0)) return { rang, art: "keine", erste: null, zweite: null, text: "" };
  if (!(b.wert > 0)) return { rang, art: "allein", erste: a, zweite: null, text: `Am ehesten ${a.name}.` };
  if (a.wert - b.wert <= MESS.zwischen + 1e-9) {
    const [h, t] = a.i < b.i ? [a, b] : [b, a];   // die höhere Lage zuerst
    return { rang, art: "zwischen", erste: h, zweite: t, text: `Am ehesten zwischen ${h.name} und ${t.name}.` };
  }
  return { rang, art: "danach", erste: a, zweite: b, text: `Am ehesten ${a.name}, danach ${b.name}.` };
}

/* Ergebnis aus Umfang und Sprechlage (MIDI): bequem, Vorschlag und die Zeilen der Anzeige. hinweise: Sätze zu Richtungen ohne Ton. */
export function ergebnisAus({ lo, hi, sprech, hinweise = [], datum = null }) {
  const zuWenig = hi - lo < MESS.minUmfang;
  const bequem = zuWenig ? null : { lo: lo + MESS.bequemRand, hi: hi - MESS.bequemRand };
  const sp = Math.round(sprech);
  return {
    sprech: sp, lo, hi, bequem, zuWenig, hinweise, datum,
    vorschlag: bequem ? vorschlag(bequem) : null,
    // die Zeile: „Dein Umfang: c – a'“ fett, der Rest gewöhnlich
    umfangText: `Dein Umfang: ${noteName(lo)} – ${noteName(hi)}`,
    restText: `${bequem ? ` · bequem: ${noteName(bequem.lo)} – ${noteName(bequem.hi)}` : ""} · Sprechlage: ${noteName(sp)}`,
  };
}

/* Ergebnis der Messung. unten/oben: die gehaltenen Töne (MIDI) je Richtung; startUnten/startOben: wo die Richtung begann.
 * Hat eine Richtung nichts gebracht, gilt ihr Startton als Grenze und ein Satz sagt es. */
export function ergebnisRechnen({ sprech, unten = [], oben = [], startUnten, startOben, datum = null }) {
  const hinweise = [], grenzen = [];
  if (!unten.length) { grenzen.push(startUnten); hinweise.push(`Nach unten habe ich keinen Ton gehört – die Grenze ist der Startton ${noteName(startUnten)}.`); }
  if (!oben.length) { grenzen.push(startOben); hinweise.push(`Nach oben habe ich keinen Ton gehört – die Grenze ist der Startton ${noteName(startOben)}.`); }
  const alle = [...unten, ...oben, ...grenzen];
  return ergebnisAus({ lo: Math.min(...alle), hi: Math.max(...alle), sprech, hinweise, datum });
}

// ------------------------------------------------------------------ Gemerkte Messung (Stufe 2, E-6: nur die letzte)
export const STIMMLAGE_KEY = "vk.gesang.stimmlage";
const ganz = (x) => Number.isInteger(x);
// Text aus dem Speicher → { lo, hi, sprech, datum } oder null (fehlt, kaputt, unsinnig = „noch nicht gemessen“)
export function messungLesen(text) {
  let d; try { d = JSON.parse(text); } catch { return null; }
  if (!d || typeof d !== "object") return null;
  const { lo, hi, sprech, datum } = d;
  if (!ganz(lo) || !ganz(hi) || !ganz(sprech) || lo < 0 || hi > 127 || lo >= hi) return null;
  if (typeof datum !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(datum) || Number.isNaN(Date.parse(datum))) return null;
  return { lo, hi, sprech, datum };
}
// Ergebnis → Text für den Speicher: tiefster und höchster Ton, Sprechlage (alles MIDI) und Datum (lokal, JJJJ-MM-TT)
export function messungText(e, jetzt = new Date()) {
  const z = (n) => String(n).padStart(2, "0");
  return JSON.stringify({ lo: e.lo, hi: e.hi, sprech: e.sprech, datum: `${jetzt.getFullYear()}-${z(jetzt.getMonth() + 1)}-${z(jetzt.getDate())}` });
}
// Datum für die Anzeige: „21.12.2026“
export const datumText = (iso) => { const [j, m, t] = iso.split("-"); return `${+t}.${+m}.${j}`; };

/* Der Ablauf. io: { spiele(m) – Ton vorspielen; bereich({fmin, fmax}) – Erkennungsbereich setzen }.
 * Zeiten in Sekunden der Audio-Uhr: starten/knopf/nochmal/tick mit `now`, frame mit der Zeit des Messpunkts.
 * Phasen: aus · sprech (zählen, „Weiter“) · intro (Anleitung, „Weiter“) · hoeren · singen · getroffen · fertig. */
export class Messung {
  constructor(io = {}) {
    this.io = { spiele() {}, bereich() {}, ...io };
    this.phase = "aus"; this.ergebnis = null;
  }

  starten() {
    Object.assign(this, { phase: "sprech", schritt: 1, richtung: null, ziel: null, proben: [], hinweis: "", sprech: null, startUnten: null,
      startOben: null, gehalten: { unten: [], oben: [] }, versuch: 0, anteil: 0, singenAb: 0, tStart: 0, weiterAb: 0, halten: null, ergebnis: null });
    this.io.bereich(SPRECH_HZ);
  }

  // Stimmhafte Zeit beim Zählen (Sekunden)
  get stimmhaft() { return (this.proben || []).length * MESS.hop; }
  // Erkennungsbereich, der jetzt gilt (nach einem Wiederverbinden des Mikrofons neu zu setzen)
  bereichAkt() { return this.ziel != null && this.phase !== "intro" ? bereichFuer(this.ziel) : SPRECH_HZ; }
  get knopfText() { return this.phase === "hoeren" || this.phase === "singen" ? "Schaff ich nicht" : "Weiter"; }
  get laeuft() { return this.phase !== "aus" && this.phase !== "fertig"; }

  // Ein Messpunkt: m = geglättete Tonhöhe (MIDI, Kommazahl) oder null
  frame(t, m) {
    if (this.phase === "sprech") { if (m != null) this.proben.push(m); return; }
    if (this.phase !== "singen") return;
    const r = this.halten.feed(t, m == null ? null : (m - this.ziel) * 100);
    this.anteil = r.anteil;
    if (r.zustand === "getroffen") this.treffer(t);
  }

  // Zeitablauf: Vorspielen vorbei → singen; 8 s ohne Treffer → Fehlversuch; Pause nach dem Treffer → nächster Ton
  // `spaet`: s Ton, die noch nicht erkannt sind (Erkennung im Worker) – Versuch und Pause enden erst, wenn so weit gehört ist
  tick(now, spaet = 0) {
    if (this.phase === "hoeren" && now >= this.singenAb) {
      this.phase = "singen"; this.tStart = now;
      this.halten = new Halten({ tol: MESS.tol, dauer: MESS.halten, luecke: MESS.luecke });
    } else if (this.phase === "singen" && now - spaet - this.tStart >= MESS.versuchZeit) this.fehlversuch(now);
    else if (this.phase === "getroffen" && now - spaet >= this.weiterAb) this.naechster(now);
  }

  // Der Knopf „Weiter“ bzw. „Schaff ich nicht“ (auch Pedaltaste D)
  knopf(now) {
    if (this.phase === "sprech") this.sprechAuswerten();
    else if (this.phase === "intro") this.richtungStarten(now);
    else if (this.phase === "hoeren" || this.phase === "singen") this.fehlversuch(now);
  }

  // „Ton nochmal“: noch einmal vorspielen, zählt nicht als Fehlversuch
  nochmal(now) { if (this.phase === "hoeren" || this.phase === "singen") this.ton(now); }

  sprechAuswerten() {
    if (this.stimmhaft < MESS.sprechMin) { this.proben = []; this.hinweis = TEXTE.zuLeise; return; }
    this.sprech = median(this.proben); this.hinweis = "";
    this.startUnten = Math.round(this.sprech) + 2;   // zwei Halbtöne über der Sprechlage, dann abwärts
    this.startOben = Math.round(this.sprech);        // ab der Sprechlage aufwärts
    this.richtung = "unten"; this.schritt = 2; this.phase = "intro";
  }

  richtungStarten(now) {
    this.ziel = this.richtung === "unten" ? this.startUnten : this.startOben;
    this.versuch = 0;
    this.ton(now);
  }

  ton(now) {
    this.phase = "hoeren"; this.anteil = 0; this.singenAb = now + MESS.vorlauf + MESS.vor + MESS.nachhall;
    this.io.bereich(bereichFuer(this.ziel));
    this.io.spiele(this.ziel);
  }

  treffer(t) {
    this.gehalten[this.richtung].push(this.ziel);
    this.phase = "getroffen"; this.anteil = 1; this.versuch = 0; this.weiterAb = t + MESS.wechsel;
  }

  naechster(now) {
    const z = this.ziel + (this.richtung === "unten" ? -1 : 1);
    if (z < MESS.tief || z > MESS.hoch) { this.richtungEnde(); return; }
    this.ziel = z; this.versuch = 0; this.ton(now);
  }

  fehlversuch(now) {
    if (++this.versuch >= MESS.fehlversuche) { this.richtungEnde(); return; }
    this.ton(now);    // zweiter Versuch am selben Ton
  }

  richtungEnde() {
    this.ziel = null; this.versuch = 0; this.anteil = 0;
    if (this.richtung === "unten") { this.richtung = "oben"; this.schritt = 3; this.phase = "intro"; this.io.bereich(SPRECH_HZ); return; }
    this.phase = "fertig";
    this.ergebnis = ergebnisRechnen({ sprech: this.sprech, unten: this.gehalten.unten, oben: this.gehalten.oben, startUnten: this.startUnten, startOben: this.startOben });
  }
}
