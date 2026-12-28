// Tonerkennung der Übungsseite und des Gesangstrainers: sie rechnet in einem Modul-Worker (erkenner-worker.js), damit die
// Seite auch am ausgelasteten Rechner flüssig zeichnet (konzept/erledigt/auslastung.md, Stufe 1). Ohne Worker – der Browser
// kann keinen Modul-Worker, er lädt nicht, stirbt oder antwortet nicht mehr – rechnet sie wie früher auf der Seite, ohne
// Lücke. Ohne Worker von Anfang an sind es dieselben Messpunkte; nach einem Rückfall mitten im Lauf können einzelne leicht
// abweichen, wenn das Rauschen im Raum lauter ist als beim Mikro-Check (_bauen).
//
// Die Messpunkte kommen darum etwas später: onFrame(punkt, zu) bekommt mit jedem, was beim Übergeben seines Blocks dazugehört
// hat (`zu`, etwa der Lauf), und wer werten will, wartet mit danach() den Rückstand ab. Schrittweite, Fenster und Zeitstempel
// (aus der Audio-Uhr, sie kommen mit dem Block) sind auf beiden Wegen gleich.
import { Analysator, kammerton } from "./erkennung.js?v=78411ab5";
import { anlegen } from "./erkenner-kern.js?v=78411ab5";

export const GRENZEN = {
  rueckstand: 3,     // s Ton ohne Antwort …
  stille: 3000,      // … und so viele ms kam nichts: der Worker ist tot (gilt auch beim Warten in danach())
  start: 8000,       // ms bis zur ersten Antwort (Laden des Moduls am ausgelasteten Rechner)
  vorlauf: 0.7,      // s Ton, die beim Rückfall die Erkennung auf der Seite zuerst nachhört (Fenster bis 0,34 s, Akkorde 0,6 s)
};
// s: so alt darf der letzte Messpunkt für die Anzeige „jetzt“ sein – dazu kommt, was noch nicht erkannt ist (frisch())
export const FRISCH = 0.35;
const neuerWorker = () => new Worker(new URL("./erkenner-worker.js?v=78411ab5", import.meta.url), { type: "module" });

// Ein Worker für die ganze Seite; neu() legt darin je Mikrofon-Anschluss eine Erkennung an, abgearbeitet wird der Reihe nach.
export class Erkennerdienst {
  constructor({ erzeuge = neuerWorker, log = () => {}, jetzt = () => performance.now(), grenzen = GRENZEN } = {}) {
    Object.assign(this, { erzeuge, log, jetzt, g: grenzen });
    this.worker = undefined;    // undefined: noch nicht versucht; null: es rechnet die Seite
    this.offen = [];            // was beim Worker liegt, in der Reihenfolge der Übergabe
    this.warten = [];           // was auf den Rückstand wartet (danach)
    this.nr = 0; this.fertigNr = 0; this.ids = 0;
    this.anlauf = 0;            // zählt sofort(): Anschlüsse von davor rechnen auf der Seite weiter
    this.sek = 0; this.hoechstens = 0;
    this.antwortZeit = -Infinity; this.beantwortet = false;
  }

  get weg() { return this.worker ? "Worker" : "Seite"; }
  // Rückstand der Erkennung in Sekunden Ton, die noch nicht erkannt sind (auf der Seite immer 0)
  get rueckstand() { return this.sek; }
  // Gilt ein Messpunkt von der Zeit t (Audio-Uhr) jetzt noch als „gerade“? Unter Rückstand kommt jeder entsprechend später.
  frisch(t, jetzt) { return jetzt - t < FRISCH + this.sek; }
  // größter Rückstand seit dem letzten Aufruf mit neu = true
  spitze(neu = false) { const s = this.hoechstens; if (neu) this.hoechstens = this.sek; return s; }

  neu(opt, onFrame) {
    if (this.worker === undefined) this._starten();
    const e = new Erkenner(this, ++this.ids, opt, onFrame);
    if (this.worker) this._senden({ art: "neu", id: e.id, opt: e.opt });
    return e;
  }

  /* fn läuft, sobald alle Blöcke bis Nummer `bis` erkannt sind (ohne Angabe: alle bis jetzt übergebenen) – gleich, wenn nichts
   * aussteht (dann true), sonst später, in der Reihenfolge der Aufrufe. Solange Antworten kommen, wird gewartet, auch lange:
   * fn läuft nie ohne den Rest. Sagt der Worker GRENZEN.stille lang nichts mehr, rechnet die Seite den Rest selbst. */
  danach(fn, bis = this.nr) {
    if (!this.warten.length && (!this.worker || bis <= this.fertigNr)) { fn(); return true; }
    const w = { bis, fn, seit: this.jetzt() };
    this.warten.push(w);
    w.uhr = setTimeout(() => this._zuLang(w), this.g.stille);
    return false;
  }

  /* Die Seite geht (pagehide): was noch beim Worker liegt, rechnet sofort die Seite – wie beim Rückfall –, damit wartende
   * Wertungen noch laufen. Kommt sie aus dem Zwischenspeicher des Browsers zurück, rechnen die alten Anschlüsse auf der Seite
   * weiter, der nächste neu() bekommt wieder einen Worker. */
  sofort() {
    if (!this.worker) return;
    this._rueckfall("die Seite wird verlassen");
    this.worker = undefined; this.anlauf++;
    this.beantwortet = false; this.antwortZeit = -Infinity;
  }

  _starten() {
    try {
      const w = this.erzeuge();
      w.onmessage = (ev) => this._antwort(ev.data);
      w.onerror = (ev) => this._rueckfall(`Fehler im Worker: ${(ev && ev.message) || "lädt nicht"}`);
      w.onmessageerror = () => this._rueckfall("Nachricht vom Worker unlesbar");
      this.worker = w;
    } catch (e) {
      this.worker = null;
      this.log(`rechnet auf der Seite (kein Worker: ${e && e.name}: ${e && e.message})`);
    }
  }

  _senden(m) {
    try { this.worker.postMessage({ ...m, kammerton }); } catch (e) { this._rueckfall(`Übergabe an den Worker: ${e && e.name}`); }
  }

  _antwort(m) {
    if (m.art === "fehler") { this._rueckfall(`Fehler im Worker: ${m.text}`); return; }
    if (!this.beantwortet) { this.beantwortet = true; this.log("läuft im Worker"); }
    this.antwortZeit = this.jetzt();
    while (this.offen.length && this.offen[0].art === "bereich") { const x = this.offen.shift(); x.e._bereichErledigt(x.range); }
    const x = this.offen.shift();
    this.sek = this.offen.length ? this.sek - x.sek : 0;
    this.fertigNr = x.nr;
    x.e._erledigt(x, m.noise);
    for (const f of m.punkte) x.e._liefern(f, x.zu);
    this._abarbeiten();
  }

  _abarbeiten() {
    while (this.warten.length && (!this.worker || this.warten[0].bis <= this.fertigNr)) {
      const w = this.warten.shift();
      clearTimeout(w.uhr);
      try { w.fn(); } catch (e) { console.error(e); }
    }
  }

  // Schweigt der Worker, seit gewartet wird? Die Frist zählt ab seiner letzten Antwort – vor der ersten gilt die zum Laden.
  _zuLang(w) {
    if (!this.warten.includes(w)) return;
    const rest = (this.beantwortet ? this.g.stille : this.g.start) - (this.jetzt() - Math.max(this.antwortZeit, w.seit));
    if (rest > 0) { w.uhr = setTimeout(() => this._zuLang(w), rest); return; }
    this._rueckfall("keine Antwort beim Warten auf den Rückstand");
  }

  // Antwortet der Worker nicht mehr (etwa vom Browser beendet: dafür gibt es kein Ereignis)?
  _ueberwachen() {
    if (!this.worker || this.sek <= this.g.rueckstand) return;
    const seit = this.jetzt() - Math.max(this.antwortZeit, this.offen.find((x) => x.art === "block").zeit);
    if (seit > (this.beantwortet ? this.g.stille : this.g.start)) this._rueckfall("der Worker antwortet nicht mehr");
  }

  // Von hier an rechnet die Seite: zuerst, was noch beim Worker lag (die Seite hat die Blöcke behalten), dann wie früher
  _rueckfall(grund) {
    const w = this.worker;
    if (!w) return;
    this.worker = null;
    w.onmessage = w.onerror = w.onmessageerror = null;
    try { w.terminate(); } catch { /* schon weg */ }
    this.log(`rechnet auf der Seite weiter (${grund})`);
    const rest = this.offen;
    this.offen = []; this.sek = 0;
    for (const x of rest) { if (x.art === "bereich") x.e._bereichHier(x.range); else x.e._hier(x.daten, x.t0, x.zu); }
    this.fertigNr = this.nr;
    this._abarbeiten();
  }
}

/* Eine Erkennung, wie sie die Seite sieht: feed() wie beim Analysator, die Messpunkte kommen über onFrame; noise, gate, tonGate
 * und hoerGate sind der Stand des zuletzt erkannten Blocks. */
class Erkenner {
  constructor(dienst, id, opt, onFrame) {
    this.d = dienst; this.id = id; this.opt = opt; this.onFrame = onFrame;
    this.anlauf = dienst.anlauf;
    this.sr = opt.sr;
    this.range = opt.range ?? null;
    this.noise = opt.noise != null ? Math.max(1e-5, opt.noise) : 0.002;
    this.a = null;                  // Analysator auf der Seite (ohne Worker)
    // Was der Worker schon erkannt hat – damit die Seite beim Rückfall dort weitermacht: Bereich, die letzten Blöcke, Zahl
    // der Abtastwerte seit dem letzten Bereichswechsel
    this.rangeErledigt = this.range;
    this.verlauf = []; this.verlaufLaenge = 0; this.gesamt = 0;
  }

  get beimWorker() { return !!this.d.worker && this.anlauf === this.d.anlauf; }

  // Liefert die Nummer des Blocks für danach() (0: gleich erkannt). `daten` bleibt beim Aufrufer.
  feed(daten, t0, zu = null) {
    const d = this.d;
    if (!this.beimWorker) { this._hier(daten, t0, zu); return 0; }
    const x = { art: "block", e: this, nr: ++d.nr, daten: daten.slice(), t0, zu, sek: daten.length / this.sr, zeit: d.jetzt() };
    d.offen.push(x);
    d.sek += x.sek;
    if (d.sek > d.hoechstens) d.hoechstens = d.sek;
    d._senden({ art: "block", id: this.id, nr: x.nr, t0, daten: x.daten });
    d._ueberwachen();
    return x.nr;
  }

  setRange(range) {
    this.range = range;
    if (!this.beimWorker) { this._bereichHier(range); return; }
    this.d.offen.push({ art: "bereich", e: this, range });
    this.d._senden({ art: "bereich", id: this.id, range });
  }

  schliessen() { if (this.beimWorker) this.d._senden({ art: "weg", id: this.id }); }

  _liefern(f, zu) { try { this.onFrame(f, zu); } catch (e) { console.error(e); } }

  _erledigt(x, noise) {
    this.noise = noise;
    this.verlauf.push(x); this.verlaufLaenge += x.daten.length; this.gesamt += x.daten.length;
    while (this.verlaufLaenge - this.verlauf[0].daten.length >= this.d.g.vorlauf * this.sr) this.verlaufLaenge -= this.verlauf.shift().daten.length;
  }
  _bereichErledigt(range) { this.rangeErledigt = range; this.verlauf = []; this.verlaufLaenge = 0; this.gesamt = 0; }

  // Analysator auf der Seite auf den Stand des Workers bringen: die letzten Blöcke nachhören (ohne ihre Messpunkte), im selben
  // Raster der Messpunkte, mit seinem Grundrauschen. Die Rauschgeschichte (5 s und 20 s) fehlt ihm: liegt das Rauschen im Raum
  // über dem gemerkten, können die Messpunkte danach leicht abweichen.
  _bauen() {
    const a = anlegen({ ...this.opt, range: this.rangeErledigt, noise: this.noise });
    a.sinceHop = (this.gesamt - this.verlaufLaenge) % a.hopN;
    for (const x of this.verlauf) a.feed(x.daten, x.t0);
    a.frames.length = 0;
    a.noise = this.noise;
    this.verlauf = [];
    return a;
  }
  _hier(daten, t0, zu) {
    if (!this.a) this.a = this._bauen();
    const punkte = this.a.feed(daten, t0);
    this.a.frames.length = 0;
    this.noise = this.a.noise;
    for (const f of punkte) this._liefern(f, zu);
  }
  _bereichHier(range) {
    if (!this.a) this.a = this._bauen();
    this.a.setRange(range);
  }
}
// die Schwellen rechnet der Analysator aus noise und range – dieselben Formeln, nicht abgeschrieben
for (const k of ["gate", "tonGate", "hoerGate"]) Object.defineProperty(Erkenner.prototype, k, Object.getOwnPropertyDescriptor(Analysator.prototype, k));
