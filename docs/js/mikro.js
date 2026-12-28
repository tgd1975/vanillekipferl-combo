// Mikrofon: Gerät öffnen (Rohsignal, gewähltes Gerät), Abtastwerte per Audio-Worklet mit Zeitstempel,
// Fehler in Worten, gemerkte Einstellungen aus dem Mikro-Check. Konzept Abschnitt 6.2.
import { rms, peak, isDigitalSilence, Uhrabgleich, KLICK } from "./erkennung.js?v=80a4e581";
import { protokoll as P, Blockstatistik, LUECKE_MS, SAMMEL_MS } from "./protokoll.js?v=80a4e581";
import { darfMerken, oeffnenKennung } from "./mikroinfo.js?v=80a4e581";

const KEY = "vk.mikro";
export const einstellungen = {
  // Ein „gemessener“ Wert unter der kleinsten messbaren Verzögerung (0 ms) ist keine Messung: er zählt nicht, es gilt die Schätzung
  laden() {
    try {
      const e = JSON.parse(localStorage.getItem(KEY)) || {};
      if (e.latencyGemessen && !(e.latency >= KLICK.kleinste)) { delete e.latency; e.latencyGemessen = false; }
      return e;
    } catch { return {}; }
  },
  speichern(v) { try { localStorage.setItem(KEY, JSON.stringify({ ...einstellungen.laden(), ...v })); } catch { /* egal */ } },
};

// Fehler beim Öffnen -> Grund in Worten (M-4)
export function fehlerText(e) {
  const name = e && e.name || "Error", msg = e && e.message || String(e);
  const ff = /firefox/i.test(navigator.userAgent), ios = /iphone|ipad/i.test(navigator.userAgent);
  const erlauben = ios ? "Einstellungen → Safari → Mikrofon → „Erlauben“, dann die Seite neu laden."
    : ff ? "Links in der Adresszeile auf das durchgestrichene Mikrofon-Symbol tippen, die Sperre aufheben und die Seite neu laden."
      : "Links in der Adresszeile auf das Symbol neben der Adresse tippen → Website-Einstellungen → Mikrofon „Zulassen“, dann neu laden.";
  if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError")
    return { code: "erlaubt", titel: "Der Browser erlaubt das Mikrofon nicht.", text: erlauben };
  if (name === "NotFoundError" || name === "DevicesNotFoundError")
    return { code: "keines", titel: "Kein Mikrofon gefunden.", text: "Ist eines angesteckt? Bei Kopfhörern mit Mikrofon: einmal ab- und wieder anstecken." };
  if (name === "OverconstrainedError")
    return { code: "weg", titel: "Das gewählte Mikrofon ist nicht mehr da.", text: "Bitte ein anderes auswählen." };
  if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError")
    return { code: "belegt", titel: "Das Mikrofon ist gerade belegt.", text: "Ein anderes Programm (Videokonferenz, Aufnahme) benutzt es. Dort beenden und nochmal versuchen." };
  if (!navigator.mediaDevices)
    return { code: "unsicher", titel: "Mikrofon nur über https.", text: "Die Seite bitte über die https-Adresse öffnen." };
  return { code: "technisch", titel: "Technischer Fehler beim Einschalten.", text: `Zum Melden: ${name}: ${msg}` };
}

export async function geraete() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
  const all = await navigator.mediaDevices.enumerateDevices();
  // „Monitor of …“ (Linux/PipeWire) ist der Rückkanal der Lautsprecher, kein Mikrofon
  return all.filter((d) => d.kind === "audioinput" && d.deviceId !== "communications" && !/^Monitor of /i.test(d.label))
    .map((d, i) => ({ deviceId: d.deviceId, label: d.label || `Mikrofon ${i + 1}`, benannt: !!d.label }));   // ohne Erlaubnis: keine Namen
}

// Womit „Mikrofon an“ öffnet: das gemerkte Gerät, auch wenn der Browser ihm eine neue Kennung gegeben hat
export const gemerkteKennung = async () => oeffnenKennung(await geraete(), einstellungen.laden());

// Ein Gerät, das jemand selbst nimmt (Liste, „nehmen“): gleich beim Tippen merken – auch wenn es dann belegt ist oder jemand
// währenddessen ausschaltet oder die Seite verlässt
export const merkeWahl = (deviceId, label) => { if (deviceId) einstellungen.speichern({ deviceId, label }); };

// Wie lange nur digitale Stille nach echtem Signal als „leise“ gilt, bevor die Ampel „stumm“ sagt. Handys und Headsets
// haben oft eine Rauschsperre, die leise Eingänge auf echte Nullen setzt; das ist kein stummes Mikrofon.
export const STUMM_ANFANG_MS = 1500;     // seit dem Öffnen nie etwas außer digitaler Stille
export const STUMM_NACH_SIGNAL_MS = 10000;   // nach echtem Signal so lange nur digitale Stille

// Ampelzustand aus dem Stand eines Mikrofons (reine Funktion, Zeiten in ms):
// s = { offen, beendet, since, letzteNichtStille (0 = nie), level, lautZuletzt }
export function ampelZustand(s, now, gate = 0.002) {
  if (!s.offen) return s.beendet ? "weg" : "aus";
  const stille = s.letzteNichtStille ? now - s.letzteNichtStille : Infinity;
  if (!s.letzteNichtStille ? now - s.since > STUMM_ANFANG_MS : stille > STUMM_NACH_SIGNAL_MS) return "stumm";
  if (s.level > gate) return "hoert";
  return now - s.lautZuletzt < 1500 ? "hoert" : "leise";
}

// Wiederverbinden von selbst (Dauerbetrieb): Handys sperren, wechseln die App oder holen sich das Mikrofon für einen
// Anruf – der Browser beendet („ended“) oder stellt den Track dann stumm („mute“; Firefox oft nur das). Die Entscheidung,
// ob neu geöffnet wird, ist eine reine Funktion (Zeiten in ms), damit sie ohne Browser testbar ist.
export const WIEDER_PAUSEN_MS = [0, 1000, 3000];   // Pause vor dem 1., 2., 3. Versuch (vom letzten Versuch an); danach Aufgeben
export const MUTE_MS = 1000;           // so lange darf der Track „muted“ sein, bevor er als verloren gilt
export const GESUND_MS = 5000;         // so lange muss ein wiederverbundenes Mikrofon heil laufen, bis die Versuche neu zählen
export const BLOCK_STILL_MS = 3000;    // so lange dürfen bei laufendem Kontext und sichtbarer Seite keine Blöcke kommen

// s = { gewollt, sichtbar, trackLebt, mutedSeit (0 = nicht stumm), blockAlter (ms seit dem letzten Block, 0 = unbekannt),
//       versuche, letzterVersuch }
export function mikroDefekt(s, now) {
  if (!s.trackLebt) return true;
  if (s.mutedSeit && now - s.mutedSeit >= MUTE_MS) return true;
  return s.blockAlter > BLOCK_STILL_MS;
}

// Welches der drei Kriterien von mikroDefekt zugeschlagen hat (nur fürs Protokoll; leer, wenn keines)
export function defektGrund(s, now) {
  if (!s.trackLebt) return "Track nicht live";
  if (s.mutedSeit && now - s.mutedSeit >= MUTE_MS) return `muted seit ${Math.round(now - s.mutedSeit)} ms`;
  if (s.blockAlter > BLOCK_STILL_MS) return `keine Blöcke seit ${Math.round(s.blockAlter)} ms`;
  return "";
}

// „nein“ (nichts zu tun), „warten“ (kaputt, nächster Versuch noch nicht fällig), „jetzt“ (neu öffnen), „aufgeben“
export function wiederPlan(s, now, pausen = WIEDER_PAUSEN_MS) {
  if (!s.gewollt || !s.sichtbar || !mikroDefekt(s, now)) return "nein";
  if (s.versuche >= pausen.length) return "aufgeben";
  return now - s.letzterVersuch >= pausen[s.versuche] ? "jetzt" : "warten";
}

const sichtbar = () => typeof document === "undefined" || document.visibilityState !== "hidden";
const kurz = (id) => (id ? `${String(id).slice(0, 8)}…` : "Standard");
const gekuerzt = (o) => JSON.stringify(o, (k, v) => (typeof v === "string" && v.length > 16 && /id$/i.test(k) ? kurz(v) : v));
// Den Worklet-Knoten anweisen aufzuhören (er gibt dann in process() false zurück) und seine Nachrichten nicht mehr annehmen:
// ein getrennter Knoten liefe sonst weiter und schickte (in Firefox nachweislich) Stille
const aufhoeren = (node) => { if (node.port) { try { node.port.postMessage({ ende: true }); } catch { /* */ } node.port.onmessage = null; } };
const geloggt = new WeakSet();   // Fehler, die open() schon ins Protokoll geschrieben hat
async function worklet(ctx) {
  if (ctx._vkWorklet || !(ctx.audioWorklet && window.AudioWorkletNode)) return;
  await ctx.audioWorklet.addModule(new URL("./mikro-worklet.js?v=80a4e581", import.meta.url)); ctx._vkWorklet = true;
}
// resume() wartet ohne Fingertipp in manchen Browsern ewig: nach 1,5 s nicht mehr warten
const fortsetzenKurz = (c) => Promise.race([c.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);

/* Ein geöffnetes Mikrofon. ctx = gemeinsamer AudioContext der Seite (für die Zeitzuordnung zur Begleitung).
 * Abnehmer melden sich mit onBlock(fn) an: fn(samples, t0) mit t0 = Zeit des ersten Werts in ctx-Sekunden.
 */
export class Mikro {
  constructor(ctx) {
    this.ctx = ctx;
    this.hoerer = new Set();
    this.ereignisse = new Set();
    this.stream = null;
    this.level = 0; this.peak = 0;
    this.stumm = false;
    this.offen = false;
    this.gewollt = false;       // soll offen bleiben und sich bei Verlust selbst wieder verbinden
    this.versuche = 0; this.letzterVersuch = 0;
    this.mutedSeit = 0; this.letzterBlock = 0; this.ruheSeit = 0;
    this._gen = 0; this._busy = 0; this._verloren = false; this._aufgegeben = false;
    this._ctxMit = new Set();   // Kontexte, auf deren statechange gehört wird
    this._stat = new Blockstatistik();   // nur fürs Protokoll
    this._ctxAenderung = (ev) => {
      if (ev && ev.target) P.schreibe("mikro", `Kontext ${ev.target === this.ctx ? "Haupt" : "eigener"} statechange: ${ev.target.state}`);
      this.ruheSeit = performance.now(); if (this.ctxLaeuftNicht()) this.fortsetzen();
    };
  }

  onBlock(fn) { this.hoerer.add(fn); return () => this.hoerer.delete(fn); }

  // Ereignisse für die Seite: fn({ art }) mit art = „offen“ (geöffnet), „zu“ (geschlossen oder aufgegeben),
  // „verloren“ (Track beendet oder zu lange stumm; es wird neu verbunden), „wieder“ (wieder da; die Seite verdrahtet
  // ihre Erkennung neu), „aufgegeben“ (alle Versuche gescheitert, Ampel „getrennt“).
  onEreignis(fn) { this.ereignisse.add(fn); return () => this.ereignisse.delete(fn); }
  _melden(art, grund = "") {
    P.schreibe("mikro", `${art}${grund ? `: ${grund}` : ""}`);
    for (const fn of [...this.ereignisse]) { try { fn({ art, mikro: this }); } catch (e) { console.error(e); } } }

  // Offen, aber gerade ohne Signal und im Wiederverbinden: Aufnahme oder Übung jetzt nicht starten
  get verbindet() { return this.offen && this._verloren && !this._aufgegeben; }

  // merken: nie bei false; sonst nur, wenn noch nichts gemerkt ist oder das gemerkte läuft (darfMerken) – ein Ersatzgerät
  // überschreibt die Wahl nicht (die Wahl selbst merkt die Seite mit merkeWahl). statt: nach dem Ausweichen die Kennung,
  // die nicht zu haben war
  async open(deviceId, { merken = true, wieder = false, statt = null } = {}) {
    const gen = ++this._gen;
    this._busy++;
    const warOffen = this.offen;
    P.schreibe("mikro", `open(${kurz(deviceId)}) wieder=${wieder ? "ja" : "nein"}`);
    // Was dieser Aufruf selbst gebaut hat: wird er überholt (close() oder ein zweites open() während eines Awaits),
    // baut er genau das wieder ab und lässt `this` in Ruhe
    const mein = { stream: null, eigen: null, src: null, node: null, sink: null };
    const abbauen = () => {
      if (mein.node) { try { mein.node.disconnect(); } catch { /* */ } aufhoeren(mein.node); mein.node.onaudioprocess = null; }
      if (mein.src) try { mein.src.disconnect(); } catch { /* */ }
      if (mein.sink) try { mein.sink.disconnect(); } catch { /* */ }
      if (mein.stream) mein.stream.getTracks().forEach((t) => t.stop());
      if (mein.eigen) { try { mein.eigen.close(); } catch { /* */ } }
    };
    try {
      this._schliessen();
      if (!wieder) { this.offen = false; this.gewollt = false; }
      const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 1 } };
      if (deviceId) audio.deviceId = { exact: deviceId };
      try {
        mein.stream = await navigator.mediaDevices.getUserMedia({ audio });
      } catch (e) {
        if (deviceId && e.name === "OverconstrainedError") {   // Gerät weg: Standard nehmen, die Wahl bleibt
          P.schreibe("mikro", "open: gewünschtes Gerät nicht mehr da (OverconstrainedError), nehme das Standardgerät");
          return await this.open(null, { merken, wieder, statt: merken && !wieder ? deviceId : null });
        }
        throw e;
      }
      if (gen !== this._gen) { P.schreibe("mikro", "open überholt (nach getUserMedia), baut das Eigene wieder ab"); abbauen(); return this; }
      // Ausgewichen, und erst jetzt, mit Erlaubnis, nennt der Browser die Namen (Firefox, Safari): ist das gemerkte unter
      // neuer Kennung da, dieses nehmen. Ein Versuch; scheitert er, läuft der Standard weiter.
      if (statt) {
        try {
          const id = await gemerkteKennung(), standard = mein.stream.getAudioTracks()[0];
          if (gen === this._gen && id && id !== statt && id !== (standard.getSettings ? standard.getSettings().deviceId : "")) {
            P.schreibe("mikro", `open: gemerktes Gerät unter neuer Kennung (${kurz(id)}), nehme es statt des Standardgeräts`);
            const neu = await navigator.mediaDevices.getUserMedia({ audio: { ...audio, deviceId: { exact: id } } });
            mein.stream.getTracks().forEach((t) => t.stop());
            mein.stream = neu; deviceId = id;
          }
        } catch (e) { P.schreibe("mikro", `open: gemerktes Gerät nicht zu öffnen (${e && e.name}), das Standardgerät läuft`); }
        if (gen !== this._gen) { abbauen(); return this; }
      }
      const track = mein.stream.getAudioTracks()[0];
      const st = track.getSettings ? track.getSettings() : {};
      const micRate = st.sampleRate || null;
      await this._laufen(this.ctx);
      if (gen !== this._gen) { abbauen(); return this; }
      // Quelle anlegen; Firefox lehnt ab, wenn Mikrofon und Ausgabe verschiedene Abtastraten haben (M-5):
      // dann eigener Audio-Kontext nur fürs Mikrofon, Zeiten werden auf den Haupt-Kontext umgerechnet.
      let ctx = this.ctx;
      try { mein.src = ctx.createMediaStreamSource(mein.stream); } catch (e) {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = mein.eigen = new AC(micRate ? { sampleRate: micRate } : {});
        mein.src = ctx.createMediaStreamSource(mein.stream);
        await this._laufen(ctx);
        if (gen !== this._gen) { abbauen(); return this; }
      }
      const ab = await this.abgriff(ctx, mein.src, !!mein.eigen);
      mein.node = ab.node; mein.sink = ab.sink; mein.abgleich = ab.abgleich;
      // überholt – oder inzwischen umgezogen (umziehen), dann hinge der Abgriff im alten Kontext
      if (gen !== this._gen || (!mein.eigen && ctx !== this.ctx)) { abbauen(); return this; }
      // ab hier gehört alles `this`
      this.stream = mein.stream; this.track = track; this.src = mein.src; this.node = mein.node; this.sink = mein.sink;
      this.eigenerKontext = mein.eigen; this.inCtx = ctx; this.sr = ctx.sampleRate; this.micRate = micRate;   // src festhalten, sonst darf der Browser die Quelle wegräumen (M-6)
      this.deviceId = st.deviceId || deviceId || "";
      this.label = track.label || "Mikrofon";
      const jetzt = performance.now();
      const warVerloren = this._verloren;
      this.offen = true; this.beendet = false;
      this.since = jetzt;
      this.lautZuletzt = 0;
      this.letzteNichtStille = wieder && this.letzteNichtStille ? jetzt : 0;   // nach dem Wiederverbinden gilt der Stand von eben weiter
      this.letzterBlock = this.ruheSeit = jetzt;
      this.mutedSeit = track.muted ? jetzt : 0;
      this.seit = jetzt;
      this._abgleich = mein.abgleich; this._stat.reset(!wieder);
      if (!wieder) this.versuche = 0;   // nach dem Wiederverbinden zählt weiter, bis es 5 s gesund lief (sonst Dauerschleife)
      this._aufgegeben = false;
      this._verloren = false;
      for (const art of ["ended", "mute", "unmute"]) {   // nur fürs Protokoll; vor den eigentlichen Hörern, damit die Zeile zuerst steht
        track.addEventListener(art, () => P.schreibe("mikro", `Track ${art}${track === this.track ? "" : " (alter Track)"}: readyState ${track.readyState}, muted ${track.muted}, ${this._ctxText()}`));
      }
      track.addEventListener("ended", () => { if (track === this.track) this._wacht(); });
      track.addEventListener("mute", () => { if (track === this.track && !this.mutedSeit) { this.mutedSeit = performance.now(); setTimeout(() => this._wacht(), MUTE_MS + 50); } });
      track.addEventListener("unmute", () => { if (track === this.track) { this.mutedSeit = 0; this.ruheSeit = performance.now(); this._wacht(); } });
      if (merken && darfMerken(einstellungen.laden(), this)) einstellungen.speichern({ deviceId: this.deviceId, label: this.label });
      this._ueberwachen();
      try { this._offenProtokoll(track, st, ctx); } catch { /* das Protokoll darf das Öffnen nie abbrechen */ }
      this._melden(wieder && warVerloren ? "wieder" : "offen", wieder ? `Neuöffnen, Versuch ${this.versuche}` : "");
      return this;
    } catch (e) {
      if (!geloggt.has(e)) { if (e && typeof e === "object") geloggt.add(e); P.schreibe("mikro", `open Fehler: ${e && e.name}: ${e && e.message}`); }
      abbauen();
      // Gerätewechsel gescheitert: das Mikrofon war offen und ist es nicht mehr – die Seite lässt den Bildschirm los
      if (!wieder && warOffen && gen === this._gen) this._melden("zu", "Gerätewechsel gescheitert");
      throw e;
    } finally {
      this._busy--;
    }
  }

  /* Den laufenden Strom in einen anderen AudioContext hängen (größerer Tonpuffer, tonpuffer.js): kein neues getUserMedia, also
   * auch keine Rückfrage. Die Abnehmer bleiben; die Zeiten ihrer Blöcke zählen ab jetzt auf der Uhr des neuen Kontexts. Liefert
   * false, wenn es gerade nicht geht (Öffnen unterwegs, eigener Kontext fürs Mikrofon, der Browser nimmt den Strom nicht) –
   * dann bleibt alles, wie es war. */
  async umziehen(ctx) {
    // Verbindet es sich gerade neu, genügt meist kurzes Warten. Ein erstes Öffnen (nicht offen) hält nicht auf: es nimmt
    // den Kontext, der gilt, wenn es so weit ist
    for (let i = 0; i < 40 && this._busy && this.offen; i++) await new Promise((r) => setTimeout(r, 100));
    if ((this._busy && this.offen) || this.eigenerKontext) return false;
    if (!this.offen || !this.stream) { this.ctx = ctx; return true; }
    const gen = this._gen;
    this._busy++;
    try {
      const src = ctx.createMediaStreamSource(this.stream);
      await worklet(ctx);
      if (gen !== this._gen) return false;   // inzwischen geschlossen oder neu geöffnet
      // erst der neue Abgriff, dann weg mit dem alten: scheitert der neue, läuft alles weiter wie vorher
      const ab = await this.abgriff(ctx, src, false);   // das Modul ist geladen: wartet nicht mehr
      if (gen !== this._gen) { try { ab.node.disconnect(); ab.sink.disconnect(); src.disconnect(); } catch { /* */ } aufhoeren(ab.node); ab.node.onaudioprocess = null; return false; }
      for (const c of this._ctxMit) c.removeEventListener("statechange", this._ctxAenderung);
      this._ctxMit.clear();
      if (this.node) { try { this.node.disconnect(); } catch { /* */ } aufhoeren(this.node); this.node.onaudioprocess = null; }
      if (this.src) try { this.src.disconnect(); } catch { /* */ }
      if (this.sink) try { this.sink.disconnect(); } catch { /* */ }
      this.ctx = ctx;
      this.src = src; this.node = ab.node; this.sink = ab.sink; this._abgleich = ab.abgleich;
      this.inCtx = ctx; this.sr = ctx.sampleRate;
      this.letzterBlock = this.ruheSeit = performance.now();   // die Wache zählt ab hier
      this._stat.reset(true);                                  // die Audio-Uhr beginnt von vorn
      this._ueberwachen();
      P.schreibe("mikro", `umgezogen in einen neuen AudioContext (${ctx.sampleRate} Hz, baseLatency ${ctx.baseLatency ?? "?"} s)`);
      return true;
    } catch (e) {
      P.schreibe("mikro", `umziehen gescheitert: ${e && e.name}: ${e && e.message}`);
      return false;
    } finally {
      this._busy--;
    }
  }

  // ---- Dauerbetrieb: überwachen, fortsetzen, neu verbinden
  _ueberwachen() {
    this.gewollt = true;
    if (!this._uhr) {
      this._uhr = setInterval(() => this._wacht(), 500);
      this._sicht = () => {
        if (!sichtbar()) return;
        // zurück im Vordergrund: Wartezeiten neu beginnen, Kontexte fortsetzen, bei Bedarf neu verbinden
        const jetzt = performance.now();
        this.versuche = 0; this._aufgegeben = false; this.ruheSeit = jetzt; this.letzterBlock = jetzt;
        if (this.mutedSeit) this.mutedSeit = jetzt;   // Firefox hebt die Stummschaltung kurz nach der Rückkehr auf
        this.fortsetzen().then(() => this._wacht());
      };
      document.addEventListener("visibilitychange", this._sicht);
    }
    if (!this._statUhr) this._statUhr = setInterval(() => this._sammelzeile(), SAMMEL_MS);
    for (const c of [this.ctx, this.eigenerKontext]) {
      if (c && c.addEventListener && !this._ctxMit.has(c)) { this._ctxMit.add(c); c.addEventListener("statechange", this._ctxAenderung); }
    }
  }

  // ---- Protokoll (nur Zeilen schreiben, nichts am Verhalten ändern)
  _ctxText() {
    const t = this.track;
    return `ctx ${this.ctx ? this.ctx.state : "–"}${this.eigenerKontext ? `, eigener ${this.eigenerKontext.state}` : ""}, ${sichtbar() ? "sichtbar" : "versteckt"}, Track ${t ? t.readyState : "–"}, ${t && t.muted ? "muted" : "nicht muted"}`;
  }

  _offenProtokoll(track, st, ctx) {
    const c = this.ctx;
    P.schreibe("mikro", `open ok: „${this.label}“ (Gerät ${kurz(this.deviceId)})`);
    P.schreibe("mikro", `Einstellungen ${gekuerzt(st)}`);
    let cap = "nicht vorhanden"; try { if (track.getCapabilities) cap = gekuerzt(track.getCapabilities()); } catch (e) { cap = `Fehler ${e && e.name}`; }
    P.schreibe("mikro", `Fähigkeiten ${cap}`);
    P.schreibe("mikro", `micRate ${this.micRate || "?"} Hz, Hauptkontext ${c.sampleRate} Hz, ${c.state}, baseLatency ${c.baseLatency ?? "?"} s, outputLatency ${c.outputLatency ?? "?"} s, ` +
      `eigener Kontext ${this.eigenerKontext ? `ja (${ctx.sampleRate} Hz, baseLatency ${ctx.baseLatency ?? "?"} s)` : "nein"}, Abgriff ${ctx.audioWorklet && window.AudioWorkletNode ? "Worklet" : "ScriptProcessor"}`);
  }

  _sammelzeile() {
    try { this._sammelzeile2(); } catch { /* nur Protokoll */ }
  }
  _sammelzeile2() {
    if (!this.offen) return;
    const j = performance.now(), extra = [];
    const c = this.ctx;
    if (c && typeof c.currentTime === "number") extra.push(this._stat.uhrText(c.currentTime * 1000, j));
    if (this.eigenerKontext && this._abgleich && this._abgleich.werte.length) {
      const w = this._abgleich.werte, m = [...w].sort((a, b) => a - b), mid = m.length >> 1;
      extra.push(this._stat.abgleichText(m.length % 2 ? m[mid] : (m[mid - 1] + m[mid]) / 2, w));
    }
    P.schreibe("block", `${this._stat.zeileUndNeu(j, extra.join("; "))}; ${this._ctxText()}`);
  }

  ctxLaeuftNicht() { return [this.ctx, this.eigenerKontext].some((c) => c && c.state !== "running" && c.state !== "closed"); }

  // AudioContext(s) fortsetzen (suspended, bei iOS „interrupted“); ohne Fingertipp nicht erlaubt: beim nächsten Tipp
  async fortsetzen() {
    for (const c of [this.ctx, this.eigenerKontext]) {
      if (c && c.state !== "running" && c.state !== "closed") {
        const vor = c.state; await fortsetzenKurz(c);
        P.schreibe("mikro", `fortsetzen ${c === this.ctx ? "Haupt" : "eigener"} Kontext: ${vor} → ${c.state}${c.state !== "running" ? ", wartet auf einen Fingertipp" : ""}`);
        if (c.state !== "running") this._aufGeste();
      }
    }
  }
  async _laufen(c) {
    if (c.state !== "running") {
      const vor = c.state; await fortsetzenKurz(c);
      P.schreibe("mikro", `fortsetzen beim Öffnen (${c === this.ctx ? "Haupt" : "eigener"} Kontext): ${vor} → ${c.state}${c.state !== "running" ? ", wartet auf einen Fingertipp" : ""}`);
      if (c.state !== "running") this._aufGeste();
    }
  }

  _aufGeste() {
    if (this._geste || typeof document === "undefined") return;
    const ab = () => {
      for (const n of ["pointerdown", "keydown", "touchend", "click"]) document.removeEventListener(n, ab, true);
      this._geste = null;
      this.fortsetzen();
    };
    this._geste = ab;
    P.schreibe("mikro", "wartet auf einen Fingertipp, um die Kontexte fortzusetzen");
    for (const n of ["pointerdown", "keydown", "touchend", "click"]) document.addEventListener(n, ab, true);
  }

  // Stand für wiederPlan
  _stand(jetzt) {
    const t = this.track, vis = sichtbar();
    return { gewollt: this.gewollt, sichtbar: vis, trackLebt: !!t && t.readyState === "live", mutedSeit: this.mutedSeit,
      blockAlter: vis && this.inCtx && this.inCtx.state === "running" ? jetzt - Math.max(this.letzterBlock, this.ruheSeit) : 0,
      versuche: this.versuche, letzterVersuch: this.letzterVersuch };
  }

  _wacht() {
    if (!this.gewollt || this._busy) return;
    const jetzt = performance.now(), s = this._stand(jetzt);
    const defekt = mikroDefekt(s, jetzt);
    if (defekt && !this._verloren) {
      this._verloren = true;
      this.level = 0; this.lautZuletzt = 0;   // kein altes Grün: die Ampel sagt gelb („nichts zu hören“), bis wieder Blöcke kommen
      this._melden("verloren", `${defektGrund(s, jetzt)} (${this._ctxText()})`);
    }
    if (!defekt && this._verloren) { this._verloren = false; this._melden("wieder", "Stummschaltung vorbei, ohne Neuöffnen"); }   // Stummschaltung ohne Neuöffnen vorbei
    if (!defekt && this.versuche && jetzt - this.seit > GESUND_MS) this.versuche = 0;
    const plan = wiederPlan(s, jetzt);
    if (plan === "jetzt") this._neuOeffnen();
    else if (plan === "aufgeben" && !this._aufgegeben) {
      this._aufgegeben = true;
      // Track lebt, ist aber stumm (System-Stummschaltung): offen lassen, die Ampel sagt dann „stumm“; sonst „getrennt“
      if (!s.trackLebt) { this._schliessen(); this.offen = false; this.beendet = true; this._melden("aufgegeben", `${this.versuche} Versuche erfolglos`); this._melden("zu", "aufgegeben"); }
      else P.schreibe("mikro", `aufgeben: Track lebt (muted ${!!this.mutedSeit}), bleibt offen`);
    }
  }

  async _neuOeffnen() {
    this.versuche++; this.letzterVersuch = performance.now();
    const nr = this.versuche;
    P.schreibe("mikro", `Neuöffnen Versuch ${nr} von ${WIEDER_PAUSEN_MS.length} (${this._ctxText()})`);
    try { await this.open(this.deviceId, { merken: false, wieder: true }); P.schreibe("mikro", `Neuöffnen Versuch ${nr}: ${this.offen ? "geglückt" : "kein Mikrofon offen"}`); } catch (e) {
      P.schreibe("mikro", `Neuöffnen Versuch ${nr}: gescheitert (${e && e.name}: ${e && e.message})`);
      // verweigert (Berechtigung weg): weitere Versuche sind sinnlos
      if (e && (e.name === "NotAllowedError" || e.name === "SecurityError")) this.versuche = WIEDER_PAUSEN_MS.length;
    }
  }

  // baut Worklet (oder ScriptProcessor) und stumme Senke; gibt sie zurück, `open` hängt sie an `this`
  async abgriff(ctx, src, eigen) {
    const sink = ctx.createGain(); sink.gain.value = 0; sink.connect(ctx.destination);
    // Eigener Kontext: Zeiten der Mikro-Uhr auf die Uhr der Begleitung (this.ctx) umrechnen. Einzelmessungen
    // schwanken, deshalb der Median der letzten (Uhrabgleich).
    const abgleich = new Uhrabgleich();
    const zuHaupt = () => {
      if (!eigen) return 0;
      const m = abgleich.add(this.ctx.currentTime - ctx.currentTime);
      if (this._stat.abgleichBasis === null && abgleich.werte.length >= 10) this._stat.abgleichBasis = m;   // fürs Protokoll
      return m;
    };
    const weiter = (data, t0) => {
      this.level = rms(data); const p = peak(data);
      this.letzterBlock = performance.now();
      this.peak = Math.max(p, this.peak * 0.9);
      const still = isDigitalSilence(p);
      if (!still) { this.letzteNichtStille = performance.now(); }
      // Protokoll: ein paar Zahlen hochzählen, sonst nichts
      const luecke = this._stat.block(this.letzterBlock, t0, data.length, ctx.sampleRate, p, this.level, still);
      if (luecke > LUECKE_MS && P.drossel("luecke", 1000)) P.schreibe("block", `Lücke: ${Math.round(luecke)} ms zwischen zwei Blöcken am Hauptthread (${this._ctxText()})`);
      const t = t0 + zuHaupt();
      for (const fn of this.hoerer) fn(data, t);
    };
    if (ctx.audioWorklet && window.AudioWorkletNode) {
      await worklet(ctx);
      const node = new AudioWorkletNode(ctx, "vk-abgriff", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: "explicit" });
      node.port.onmessage = (ev) => {
        const m = ev.data;
        if (m.leer) { this._stat.leer += m.leer; this._leerStille(m.leer); }   // Schritte ohne Kanäle: als Stille im Block, hier nur Protokoll
        if (m.data) weiter(m.data, m.frame / ctx.sampleRate);
      };
      src.connect(node); node.connect(sink);
      return { node, sink, abgleich };
    } else {
      // ältere Browser: ScriptProcessor
      const node = ctx.createScriptProcessor(2048, 1, 1);
      node.onaudioprocess = (ev) => {
        const d = new Float32Array(ev.inputBuffer.getChannelData(0));
        weiter(d, ev.playbackTime - d.length / ctx.sampleRate);
      };
      src.connect(node); node.connect(sink);
      return { node, sink, abgleich };
    }
  }

  // Der Worklet hat Schritte ohne Eingangskanäle als Stille weitergereicht (nur Protokoll, höchstens eine Zeile je Sekunde)
  _leerStille(n) {
    this._leerOffen = (this._leerOffen || 0) + n;
    if (P.drossel("leer", 1000)) { P.schreibe("worklet", `Eingang ohne Kanäle – als Stille weitergereicht, ${this._leerOffen} Schritte (${this._ctxText()})`); this._leerOffen = 0; }
  }

  // Zustand für die Ampel: aus, weg, stumm (nie Ton seit dem Öffnen oder sehr lange nur digitale Stille), leise, hoert
  zustand(gate = 0.002) {
    const z = ampelZustand(this, performance.now(), gate);
    if (z === "hoert" && this.level > gate) this.lautZuletzt = performance.now();
    return z;
  }

  // Alles Gebaute abbauen (Stream, Knoten, eigener Kontext); Abnehmer und Ereignis-Anmelder bleiben.
  _schliessen() {
    for (const c of this._ctxMit) c.removeEventListener("statechange", this._ctxAenderung);
    this._ctxMit.clear();
    if (this.node) { try { this.node.disconnect(); } catch { /* */ } aufhoeren(this.node); }
    if (this.src) try { this.src.disconnect(); } catch { /* */ }
    if (this.sink) try { this.sink.disconnect(); } catch { /* */ }
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    if (this.eigenerKontext) { try { this.eigenerKontext.close(); } catch { /* */ } }
    this.node = this.src = this.sink = this.stream = this.track = this.eigenerKontext = this.inCtx = null;
  }

  // Absichtlich zu: kein Wiederverbinden mehr
  close() {
    this._gen++;
    this.gewollt = false; this._verloren = false;
    if (this._uhr) { clearInterval(this._uhr); this._uhr = null; document.removeEventListener("visibilitychange", this._sicht); }
    if (this._statUhr) { clearInterval(this._statUhr); this._statUhr = null; }
    this._schliessen();
    const warOffen = this.offen;
    this.offen = false;
    if (warOffen) this._melden("zu", "close()");
  }
}

// Kurz in ein Gerät hineinhören (für „andere Geräte durchprobieren“): liefert Spitzenpegel oder Fehler
export async function probeGeraet(ctx, deviceId, ms = 900) {
  const m = new Mikro(ctx);
  try {
    await m.open(deviceId, { merken: false });
    let p = 0, r = 0;
    const off = m.onBlock((d) => { p = Math.max(p, peak(d)); r = Math.max(r, rms(d)); });
    await new Promise((res) => setTimeout(res, ms));
    off();
    return { ok: true, peak: p, rms: r, label: m.label };
  } catch (e) {
    return { ok: false, fehler: fehlerText(e) };
  } finally {
    m.close();
  }
}

/* Öffnen und Wechseln für eine Seite mit Knopf „Mikrofon an/aus“. Solange open() läuft, ist `offen` false, das Mikrofon aber
 * schon verlangt: ein Tipp in dieser Zeit (oder das Verlassen der Seite) muss ausschalten, sonst überschreibt er den Wechsel
 * mit dem alten Gerät. `oeffne(kennung)` nimmt die Kennung oder eine async Funktion, die sie liefert, und gibt true, wenn
 * danach das Mikrofon läuft – false, wenn inzwischen abgeschaltet oder neu gewählt wurde: dann darf die Seite nichts
 * verbinden und nichts als laufend zeigen. `aus()` schließt auch, was noch gar nicht offen ist. */
export function oeffner(mik) {
  let wunsch = 0, soll = false, laufen = 0, warOffen = false;
  return {
    get laeuft() { return soll && laufen > 0; },                // ein Öffnen ist unterwegs und nicht abgebrochen
    get wechselt() { return this.laeuft && warOffen; },         // und davor lief schon ein Mikrofon
    async oeffne(kennung) {
      const meins = ++wunsch;
      warOffen = mik.offen || this.wechselt;
      soll = true; laufen++;
      const ueberholt = () => meins !== wunsch;
      try {
        const id = typeof kennung === "function" ? await kennung() : kennung;
        if (!ueberholt()) await mik.open(id);
      } catch (e) {
        if (!ueberholt()) throw e;
      } finally {
        laufen--;
      }
      if (!ueberholt()) return mik.offen;
      // abgeschaltet, während open() auf das Standardgerät auswich: das doch noch Geöffnete wieder schließen
      if (!soll) mik.close();
      return false;
    },
    aus() { wunsch++; soll = false; mik.close(); },
  };
}

// WAV (16 Bit mono) aus Abtastwerten – für „Probe aufnehmen“
export function wav(samples, sr) {
  const n = samples.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return new Blob([buf], { type: "audio/wav" });
}

// Verzögerung, solange nicht gemessen: Ausgabe-Latenz des Browsers + typische Eingabe-Latenz
export function standardVerzoegerung(ctx) {
  return (ctx.outputLatency || 0) + (ctx.baseLatency || 0) + 0.04;
}
