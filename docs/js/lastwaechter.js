// Der Lastwächter der Übungsseite und des Gesangstrainers (konzept/offen/auslastung.md, Abschnitt 4): merkt an den eigenen
// Symptomen, dass es eng wird – Abstand zwischen zwei Bildern, Rückstand der Erkennung (erkenner.js) –, und schaltet zwischen
// drei Laststufen. Gespart wird nur bei Anzeige und Zeitpunkt, nie bei Erkennung und Wertung. Reine Funktionen ohne Browser
// (Test tests/lastwaechter.test.mjs).

export const VOLL = 0, SPARSAM = 1, NOETIG = 2;
export const STUFEN = ["Voll", "Sparsam", "Nur das Nötigste"];

// Zeiten in Millisekunden, wo nichts anderes steht; an Messungen unter Volllast eingestellt (Konzept, „Umgesetzt am“)
export const GRENZEN = {
  // Ein Abstand zwischen zwei Bildern ist ein Ruckler, wenn er über `ruckler` UND über dem `vielfach`-Fachen des Takts des
  // Bildschirms liegt. Der Takt kommt aus den kürzeren Abständen (zehntes Perzentil), höchstens `takt[1]`: ein Bildschirm mit
  // 30 oder 50 Hz ist nicht ausgelastet.
  ruckler: 40, vielfach: 2.2, takt: [8, 34],
  fenster: 500,          // so lang wird gesammelt, dann ist das Fenster eng, ruhig oder dazwischen
  engRuckler: 2,         // eng: so viele Ruckler im Fenster (ein einzelner Hänger ist einer, gleich wie lang)
  rueckstand: 0.15,      // … oder in der Hälfte seiner Bilder ist der Rückstand der Erkennung (s) größer
  hinunter: 2,           // so viele enge Fenster in Folge (rund 1 s) → eine Stufe hinunter
  setzen: 1500,          // nach einem Wechsel zählt so lange nichts: das Gesparte muss erst wirken
  hinauf: 10000,         // so lange ruhig → eine Stufe hinauf
  hinaufHoechstens: 60000,
  wiederEng: 15000,      // geht es so bald nach einem Hinauf wieder hinunter, war es zu früh: die Wartezeit verdoppelt sich
  pause: 2000,           // eine größere Lücke ist keine Last (Tab im Hintergrund, Gerät schlief)
  anlauf: 1500,          // nach Start und Rückkehr zählt so lange nichts (Seitenaufbau, Blatt rollt an die Stelle)
  vergessen: 30000,      // so lange nichts gemessen (zwischen zwei Läufen): wieder „Voll“
  proben: 120,           // so viele Abstände merkt sich die Schätzung des Takts
};

const sekunden = (ms) => (ms / 1000).toLocaleString("de-AT", { maximumFractionDigits: 1 });

export class Lastwaechter {
  // `fest`: eine Stufe, die bleibt (zum Ausprobieren und Messen, ?laststufe=2)
  constructor({ grenzen = GRENZEN, fest = null } = {}) {
    this.g = grenzen;
    this.fest = fest;
    this.stufe = fest ?? VOLL;
    this.zeit = [0, 0, 0];             // ms je Stufe seit neustart()
    this.abstaende = [];
    this.takt = 1000 / 60;
    this.wartezeit = grenzen.hinauf;
    this.hinaufSeit = null;            // ms Messzeit seit dem letzten Hinauf (null: keines, oder schon lange her)
    this.letzt = null;                 // Zeit des letzten Bildes
    this.zuletzt = null;               // … auch über pause() hinweg, für `vergessen`
    this.ruhe = 0;
    this._leeren();
    this.sperre = grenzen.anlauf;
  }

  _leeren() { this.fenster = { ms: 0, bilder: 0, ruckler: 0, hinten: 0, groesster: 0, rueck: 0 }; this.eng = []; }

  /* Ein neuer Lauf: die Zeit je Stufe beginnt neu, der Anlauf zählt nicht. Die Stufe bleibt (es ist wohl noch dieselbe Last),
   * außer seit dem letzten Bild ist `vergessen` vorbei. */
  neustart(jetzt) {
    this.zeit = [0, 0, 0];
    if (this.zuletzt !== null && jetzt - this.zuletzt > this.g.vergessen) {
      this.stufe = this.fest ?? VOLL; this.wartezeit = this.g.hinauf; this.hinaufSeit = null; this.ruhe = 0;
    }
    this.pause();
  }

  // Die Seite ist versteckt (oder zeichnet gerade nicht): die Lücke danach ist keine Last
  pause() {
    this.letzt = null;
    this.sperre = this.g.anlauf;
    this._leeren();
  }

  /* Ein Bild der Anzeige: `jetzt` in ms, `rueckstand` der Erkennung in Sekunden. → null oder der Wechsel
   * { stufe, von, grund }. */
  bild(jetzt, rueckstand = 0) {
    const g = this.g, davor = this.letzt;
    this.letzt = this.zuletzt = jetzt;
    if (davor === null) return null;
    const d = jetzt - davor;
    if (d > g.pause) { this.pause(); this.letzt = jetzt; return null; }
    this.zeit[this.stufe] += d;
    if (this.fest !== null) return null;
    this._takt(d);
    if (this.hinaufSeit !== null && (this.hinaufSeit += d) > g.wiederEng) {
      this.hinaufSeit = null;
    }
    if (this.sperre > 0) { this.sperre -= d; return null; }
    const f = this.fenster;
    f.ms += d; f.bilder++;
    if (d > Math.max(g.ruckler, g.vielfach * this.takt)) { f.ruckler++; f.groesster = Math.max(f.groesster, d); }
    if (rueckstand > g.rueckstand) { f.hinten++; f.rueck = Math.max(f.rueck, rueckstand); }
    return f.ms >= g.fenster ? this._fensterVoll() : null;
  }

  _takt(d) {
    const a = this.abstaende;
    a.push(d);
    if (a.length > this.g.proben) a.shift();
    if (a.length % 15 !== 0 && a.length !== this.g.proben) return;
    const s = [...a].sort((x, y) => x - y), p = s[Math.floor(s.length * 0.1)];
    this.takt = Math.max(this.g.takt[0], Math.min(this.g.takt[1], p));
  }

  _fensterVoll() {
    const g = this.g, f = this.fenster;
    this.fenster = { ms: 0, bilder: 0, ruckler: 0, hinten: 0, groesster: 0, rueck: 0 };
    const hinten = f.hinten * 2 >= f.bilder && f.hinten > 0;
    if (f.ruckler >= g.engRuckler || hinten) {
      this.ruhe = 0;
      this.eng.push({ ...f, hinten });
      if (this.eng.length < g.hinunter || this.stufe === NOETIG) return null;
      return this._hinunter();
    }
    this.eng = [];
    if (f.ruckler || f.hinten) return null;                       // dazwischen: zählt weder so noch so
    if (this.stufe === VOLL) return null;
    this.ruhe += f.ms;
    return this.ruhe >= this.wartezeit ? this._hinauf() : null;
  }

  _hinunter() {
    const eng = this.eng, von = this.stufe;
    const ruckler = eng.reduce((n, f) => n + f.ruckler, 0), ms = eng.reduce((n, f) => n + f.ms, 0);
    const teile = [];
    if (ruckler) teile.push(`${ruckler} Ruckler in ${sekunden(ms)} s, größter Abstand ${Math.round(Math.max(...eng.map((f) => f.groesster)))} ms`);
    if (eng.some((f) => f.hinten)) teile.push(`Rückstand der Erkennung bis ${Math.round(Math.max(...eng.map((f) => f.rueck)) * 1000)} ms`);
    if (this.hinaufSeit !== null) this.wartezeit = Math.min(this.g.hinaufHoechstens, this.wartezeit * 2);
    else this.wartezeit = this.g.hinauf;
    this.hinaufSeit = null;
    this.stufe = von + 1;
    this._nachWechsel();
    return { von, stufe: this.stufe, grund: `${teile.join("; ")} (Takt des Bildschirms ${Math.round(this.takt)} ms)` };
  }

  _hinauf() {
    const von = this.stufe, grund = `${sekunden(this.ruhe)} s ruhig`;
    this.stufe = von - 1;
    this.hinaufSeit = 0;
    this._nachWechsel();
    return { von, stufe: this.stufe, grund };
  }

  _nachWechsel() { this.ruhe = 0; this._leeren(); this.sperre = this.g.setzen; }

  // Fürs Protokoll am Ende eines Laufs
  bericht() {
    return `Laststufen: ${STUFEN.map((n, i) => `${n} ${sekunden(this.zeit[i])} s`).join(", ")}`;
  }
}

export const wechselText = (w) => `Laststufe „${STUFEN[w.stufe]}“ (davor „${STUFEN[w.von]}“): ${w.grund}`;

// ------------------------------------------------------------------ Was eine Stufe spart

// Sparsam: höchstens so oft wird während der Aufnahme ausgewertet und gezeichnet (ms)
export const SPARSAM_TAKT = 1000;

/* Bis wohin wertet die Übungsseite beim Aufnehmen jetzt aus (null: gerade nicht)? `vorbei`: der Lauf ist am Ende, auch im
 * Nachlauf – dann immer wie bei „Voll“, denn davon hängt ab, wann er schließt. `seit`: ms seit der letzten Auswertung,
 * `takt`: ihr Abstand bei „Voll“, `bis`: wo der Lauf gerade steht, `zeileBis`: Ende der letzten Notenzeile, deren Töne ganz
 * gehört sind, `gezeigtBis`: bis dahin ist schon ausgewertet. Die Wertung am Ende hängt nicht davon ab. */
export function auswertenBis({ stufe, vorbei, seit, takt, bis, zeileBis, gezeigtBis }) {
  if (vorbei || stufe === VOLL) return seit > takt ? bis : null;
  if (stufe === SPARSAM) return seit > Math.max(takt, SPARSAM_TAKT) ? bis : null;
  return zeileBis !== null && zeileBis > (gezeigtBis ?? -Infinity) + 1e-9 ? zeileBis : null;
}

// Blättern: nur bei „Voll“ gleitet das Blatt
export const rollen = (stufe) => (stufe === VOLL ? "smooth" : "auto");

// Gesangstrainer: so oft wird die Kurve höchstens gezeichnet (ms; 0: in jedem Bild). Tonanzeige und Rückmeldung bleiben.
export const KURVE_MS = [0, 50, 160];
