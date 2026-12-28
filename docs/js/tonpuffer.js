// Größerer Tonpuffer nach Aussetzern (konzept/erledigt/auslastung.md, Stufe 3). Hatte ein Durchgang der Übungsseite Unterläufe,
// läuft der nächste mit größerem Puffer. Ein AudioContext nimmt `latencyHint` nur beim Anlegen: umgestellt wird darum mit
// einem neuen Kontext, nur zwischen zwei Durchgängen, und das Mikrofon zieht mit seinem Strom um (mikro.js: umziehen).
//
// Nur wo der Browser Unterläufe zählt (AudioContext.playbackStats, Chrome), passiert überhaupt etwas. Firefox zählt sie nicht
// und lässt `latencyHint` ohne Wirkung (gemessen, Konzept) – dort bleibt alles, wie es ist.
//
// Die gemerkte oder geschätzte Verzögerung gilt für den normalen Puffer und bleibt unberührt. Was der größere dazulegt, ist
// der Unterschied der Ausgabe-Verzögerung (outputLatency + baseLatency, Median) zwischen beiden; er wird je Durchgang
// dazugerechnet. Damit stimmen Strich und Wertung bei beiden.
import { median } from "./erkennung.js?v=2afdf495";
import { ausgabeStand } from "./wiedergabe.js?v=2afdf495";

export const PUFFER = {
  normal: "interactive",
  gross: 0.1,       // s: bei Chrome unter Volllast keine Unterläufe mehr
  ruhig: 3,         // so viele ruhige Durchgänge, bis es zurückgeht …
  hoechstens: 12,   // … nach jedem Rückfall doppelt so viele, höchstens so viele
  kurz: 3,          // s: ein kürzerer Durchgang ohne Aussetzer sagt nichts
  anlauf: 0.3,      // s: so lange nach dem Anlegen eines Kontexts schwankt seine Angabe noch zu sehr
  einschwingen: 600,// ms: so lange wartet der erste Durchgang mit neuem größerem Puffer, bis es Proben gibt
  ausklang: 0.2,    // s: so lange über die Ausgabe-Verzögerung hinaus klingt ein beendeter Durchgang aus dem größeren Puffer nach
  takt: 100,        // ms zwischen zwei Proben der Ausgabe-Verzögerung während eines Durchgangs
  proben: 300,      // so viele Proben zählen (die letzten)
};

export const anfang = () => ({ gross: false, ruhig: 0, noetig: PUFFER.ruhig, war: false });

/* Die Regel: der Stand nach einem Durchgang. stand = { gross: soll der nächste den größeren Puffer haben, ruhig, noetig, war:
 * schon einmal umgestellt }, lauf = { aussetzer: Unterläufe in ihm (null: nicht messbar), sek: Dauer, gross: womit er lief }.
 * Ein Durchgang mit Aussetzern stellt um. Zurück geht es erst nach `noetig` ruhigen Durchgängen mit dem größeren Puffer – eine
 * einzelne Spitze stellt also nicht dauerhaft um. Kommen danach wieder Aussetzer, braucht es doppelt so viele; waren es auch
 * ohne ihn so viele ruhige, ist die Vorgeschichte vergessen. */
export function pufferRegel(stand, { aussetzer, sek, gross }, r = PUFFER) {
  if (aussetzer === null) return stand;
  if (aussetzer > 0) {
    if (stand.gross) return { ...stand, ruhig: 0 };
    return { gross: true, ruhig: 0, noetig: stand.war ? Math.min(stand.noetig * 2, r.hoechstens) : r.ruhig, war: true };
  }
  // ruhig: es zählt nur, was lang genug war und schon mit dem Puffer lief, um den es geht
  if (sek < r.kurz || !!gross !== stand.gross) return stand;
  const ruhig = stand.ruhig + 1;
  if (ruhig < stand.noetig) return { ...stand, ruhig };
  return stand.gross ? { ...stand, gross: false, ruhig: 0 } : anfang();
}

// Um so viel (s) kommt der Ton beim größeren Puffer später heraus. Proben: outputLatency + baseLatency in s
export function zusatzLatenz(gross, normal, mitte = median) {
  if (!gross.length || !normal.length) return 0;
  return Math.max(0, mitte(gross) - mitte(normal));
}

const ausgabe = (ctx) => (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

/* Die Übungsseite hält eine davon. `synth` ist SY (synth.js): bauen(), nimm(), ctx, master. */
export class Tonpuffer {
  // `darf`: darf gerade umgestellt werden? Nie, solange ein Durchgang läuft
  constructor(synth, { log = () => {}, darf = () => true, regeln = PUFFER, jetzt = () => performance.now() } = {}) {
    Object.assign(this, { synth, log, darf, r: regeln, jetzt });
    this.neueProben = 0;      // zählt die Proben mit: erst eine neue lässt den Median neu rechnen
    this.mitten = new WeakMap();
    this.stand = anfang();
    this.gross = false;       // womit der jetzige Kontext läuft
    this.normal = [];         // Proben der Ausgabe-Verzögerung beim normalen Puffer (bleiben beim Umstellen erhalten)
    this.proben = this.normal; // Proben des jetzigen Kontexts
    this.umbau = null;        // läuft gerade ein Umstellen?
    this.uhr = null;
    this.zuletzt = -Infinity; // wann der letzte Durchgang geendet hat (jetzt())
  }

  _probe() {
    const c = this.synth.ctx;
    if (!c || c.state !== "running" || c.currentTime < this.r.anlauf) return;
    this.proben.push(ausgabe(c));
    if (this.proben.length > this.r.proben) this.proben.shift();
    this.neueProben++;
  }

  // Median der Proben, gemerkt bis zur nächsten: die Übungsseite fragt bei jedem Bild und jeder Auswertung, Sortieren ist teuer
  _mitte(proben) {
    let z = this.mitten.get(proben);
    if (!z || z.stand !== this.neueProben || z.n !== proben.length) this.mitten.set(proben, (z = { stand: this.neueProben, n: proben.length, wert: median(proben) }));
    return z.wert;
  }

  // Ein Durchgang beginnt: was zu ihm gehört (L.ton der Übungsseite), für latenz(), ausgabe() und ende()
  beginne() {
    this._stopp();
    this.uhr = setInterval(() => this._probe(), this.r.takt);
    return { gross: this.gross, proben: this.proben, stand0: ausgabeStand(this.synth.ctx), seit: this.jetzt(), fertig: false };
  }

  _stopp() { if (this.uhr) clearInterval(this.uhr); this.uhr = null; }

  // Was der Durchgang ergeben hat (für die Regel)
  _ergebnis(ton) {
    const s = ton.stand0 && ausgabeStand(this.synth.ctx);
    return { aussetzer: s ? Math.max(0, s.ereignisse - ton.stand0.ereignisse) : null, sek: (this.jetzt() - ton.seit) / 1000, gross: ton.gross };
  }

  // Ein Durchgang ist zu Ende (auch jede Runde einer Schleife): die Regel anwenden. Umgestellt wird erst beim nächsten Start.
  ende(ton) {
    if (!ton || ton.fertig) return;
    ton.fertig = true;
    this.zuletzt = this.jetzt();
    this._stopp();
    const lauf = this._ergebnis(ton), alt = this.stand;
    this.stand = pufferRegel(alt, lauf, this.r);
    if (this.stand.gross === alt.gross) return;
    this.log(this.stand.gross
      ? `Tonpuffer: ${lauf.aussetzer} Aussetzer im Durchgang – der nächste bekommt den größeren Puffer`
      : `Tonpuffer: ${alt.noetig} ruhige Durchgänge – der nächste läuft wieder mit dem normalen Puffer`);
  }

  // Braucht der nächste Durchgang einen anderen Puffer? `ton`: der gerade laufende, der dafür gleich enden würde
  faellig(ton = null) {
    if (this.umbau) return true;   // wer jetzt starten will, wartet das Umstellen ab
    const s = ton && !ton.fertig ? pufferRegel(this.stand, this._ergebnis(ton), this.r) : this.stand;
    return s.gross !== this.gross;
  }

  /* Auf den Puffer `gross` umstellen (ohne Angabe: auf den, den die Regel will). Nur rufen, wenn nichts läuft. Liefert true,
   * wenn jetzt ein neuer Kontext gilt – dann muss die Seite ihre Erkennung neu verdrahten (die Audio-Uhr beginnt von vorn).
   * Geht etwas schief (Kontext läuft nicht, das Mikrofon zieht nicht mit), bleibt alles beim Alten. */
  angleichen(mikro, gross = this.stand.gross) {
    if (this.umbau) return this.umbau.then(() => this.angleichen(mikro, gross));
    if (gross === this.gross || !this.synth.ctx || !this.darf()) return Promise.resolve(false);
    this.umbau = this._umbauen(mikro, gross).finally(() => { this.umbau = null; });
    return this.umbau;
  }

  async _umbauen(mikro, gross) {
    const alt = this.synth.ctx;
    let neu = null;
    // Zurück zum normalen Puffer erst, wenn der eben beendete Durchgang aus dem größeren heraus ist: ein zweiter Kontext mit
    // kleinem Puffer stört sonst dessen Ausklang (gemessen: Knacks). In die andere Richtung passiert das nicht.
    if (this.gross) {
      const rest = this.zuletzt + (ausgabe(alt) + this.r.ausklang) * 1000 - this.jetzt();
      if (rest > 0) await warte(rest);
    }
    try {
      neu = this.synth.bauen({ latencyHint: gross ? this.r.gross : this.r.normal }, this.synth.master.gain.value);
      if (neu.ctx.state !== "running") await Promise.race([neu.ctx.resume(), warte(1500)]);
      if (neu.ctx.state !== "running") throw new Error(`der neue Kontext läuft nicht (${neu.ctx.state})`);
      const laeuft = "inzwischen läuft ein Durchgang";
      if (!this.darf()) throw new Error(laeuft);
      if (mikro && !(await mikro.umziehen(neu.ctx))) throw new Error("das Mikrofon zieht nicht mit");
      if (!this.darf()) { if (mikro) await mikro.umziehen(alt); throw new Error(laeuft); }
    } catch (e) {
      if (neu) neu.ctx.close().catch(() => {});
      this.log(`Tonpuffer: bleibt, wie er ist – ${e && e.message}`);
      return false;
    }
    if (!this.gross && !this.normal.length) { this.normal.push(ausgabe(alt)); this.neueProben++; }   // noch keine Probe: die Angabe von jetzt
    this.synth.nimm(neu);
    this.gross = gross;
    this.proben = gross ? [] : this.normal;
    // der alte Kontext darf ausklingen (ein eben gestoppter Durchgang ist noch im Puffer): kein Knacks
    setTimeout(() => alt.close().catch(() => {}), 1000);
    if (gross) {
      const bis = this.jetzt() + this.r.einschwingen;
      do { await warte(this.r.takt); this._probe(); } while (this.jetzt() < bis);
    }
    const c = neu.ctx, ms = (x) => `${Math.round((x || 0) * 1000)} ms`;
    this.log(`Tonpuffer: jetzt ${gross ? "größer" : "normal"} (base ${ms(c.baseLatency)}, output ${ms(c.outputLatency)})`);
    return true;
  }

  // Um so viel (s) liegt der Durchgang hinter dem normalen Puffer; ohne Angabe: der jetzige Kontext
  zusatz(ton = this) { return ton && ton.gross ? zusatzLatenz(ton.proben, this.normal, (p) => this._mitte(p)) : 0; }

  // Die Ausgabe-Verzögerung für den Strich (s). Beim größeren Puffer der Median: die Angabe des Browsers springt dort um ±60 ms
  ausgabe(ton) {
    return ton && ton.gross && ton.proben.length ? this._mitte(ton.proben) : ausgabe(this.synth.ctx);
  }

  /* Die Verzögerung eines Durchgangs (s), mit der gewertet wird: die gemerkte (`gemerkt`, sonst die Schätzung `schaetze(ctx)`
   * für den normalen Puffer) plus der Zusatz. Ohne `ton`: die Angabe für den normalen Puffer. */
  latenz(ton, gemerkt, schaetze) {
    const basis = gemerkt ?? schaetze(this.gross && this.normal.length ? { outputLatency: this._mitte(this.normal), baseLatency: 0 } : this.synth.ctx);
    return basis + (ton ? this.zusatz(ton) : 0);
  }
}
