// Mikrofon: Gerät öffnen (Rohsignal, gewähltes Gerät), Abtastwerte per Audio-Worklet mit Zeitstempel,
// Fehler in Worten, gemerkte Einstellungen aus dem Mikro-Check. Konzept Abschnitt 6.2.
import { rms, peak, isDigitalSilence, Uhrabgleich } from "./erkennung.js?v=0ad00ae5";

const KEY = "vk.mikro";
export const einstellungen = {
  laden() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } },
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
    .map((d, i) => ({ deviceId: d.deviceId, label: d.label || `Mikrofon ${i + 1}` }));
}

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

/* Ein geöffnetes Mikrofon. ctx = gemeinsamer AudioContext der Seite (für die Zeitzuordnung zur Begleitung).
 * Abnehmer melden sich mit onBlock(fn) an: fn(samples, t0) mit t0 = Zeit des ersten Werts in ctx-Sekunden.
 */
export class Mikro {
  constructor(ctx) {
    this.ctx = ctx;
    this.hoerer = new Set();
    this.stream = null;
    this.level = 0; this.peak = 0;
    this.stumm = false;
    this.offen = false;
  }

  onBlock(fn) { this.hoerer.add(fn); return () => this.hoerer.delete(fn); }

  async open(deviceId, { merken = true } = {}) {
    this.close();
    const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 1 } };
    if (deviceId) audio.deviceId = { exact: deviceId };
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio });
    } catch (e) {
      if (deviceId && e.name === "OverconstrainedError") return this.open(null, { merken });   // Gerät weg: Standard nehmen
      throw e;
    }
    this.stream = stream;
    const track = stream.getAudioTracks()[0];
    const st = track.getSettings ? track.getSettings() : {};
    this.deviceId = st.deviceId || deviceId || "";
    this.label = track.label || "Mikrofon";
    this.micRate = st.sampleRate || null;
    if (this.ctx.state === "suspended") await this.ctx.resume();
    // Quelle anlegen; Firefox lehnt ab, wenn Mikrofon und Ausgabe verschiedene Abtastraten haben (M-5):
    // dann eigener Audio-Kontext nur fürs Mikrofon, Zeiten werden auf den Haupt-Kontext umgerechnet.
    let ctx = this.ctx, src;
    try { src = ctx.createMediaStreamSource(stream); } catch (e) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC(this.micRate ? { sampleRate: this.micRate } : {});
      src = ctx.createMediaStreamSource(stream);
      this.eigenerKontext = ctx;
    }
    this.src = src;           // festhalten, sonst darf der Browser die Quelle wegräumen (M-6)
    this.inCtx = ctx;
    this.sr = ctx.sampleRate;
    await this.abgriff(ctx, src);
    this.offen = true;
    this.since = performance.now();
    this.lautZuletzt = 0;
    this.letzteNichtStille = 0;
    track.addEventListener("ended", () => { this.offen = false; this.beendet = true; });
    if (merken) einstellungen.speichern({ deviceId: this.deviceId, label: this.label });
    return this;
  }

  async abgriff(ctx, src) {
    const sink = ctx.createGain(); sink.gain.value = 0; sink.connect(ctx.destination);
    this.sink = sink;
    // Eigener Kontext: Zeiten der Mikro-Uhr auf die Uhr der Begleitung (this.ctx) umrechnen. Einzelmessungen
    // schwanken, deshalb der Median der letzten (Uhrabgleich).
    const abgleich = new Uhrabgleich();
    const zuHaupt = () => (this.eigenerKontext ? abgleich.add(this.ctx.currentTime - ctx.currentTime) : 0);
    const weiter = (data, t0) => {
      this.level = rms(data); const p = peak(data);
      this.peak = Math.max(p, this.peak * 0.9);
      if (!isDigitalSilence(p)) { this.letzteNichtStille = performance.now(); }
      const t = t0 + zuHaupt();
      for (const fn of this.hoerer) fn(data, t);
    };
    if (ctx.audioWorklet && window.AudioWorkletNode) {
      if (!ctx._vkWorklet) { await ctx.audioWorklet.addModule(new URL("./mikro-worklet.js?v=0ad00ae5", import.meta.url)); ctx._vkWorklet = true; }
      const node = new AudioWorkletNode(ctx, "vk-abgriff", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: "explicit" });
      node.port.onmessage = (ev) => weiter(ev.data.data, ev.data.frame / ctx.sampleRate);
      src.connect(node); node.connect(sink);
      this.node = node;
    } else {
      // ältere Browser: ScriptProcessor
      const node = ctx.createScriptProcessor(2048, 1, 1);
      node.onaudioprocess = (ev) => {
        const d = new Float32Array(ev.inputBuffer.getChannelData(0));
        weiter(d, ev.playbackTime - d.length / ctx.sampleRate);
      };
      src.connect(node); node.connect(sink);
      this.node = node;
    }
  }

  // Zustand für die Ampel: aus, weg, stumm (nie Ton seit dem Öffnen oder sehr lange nur digitale Stille), leise, hoert
  zustand(gate = 0.002) {
    const z = ampelZustand(this, performance.now(), gate);
    if (z === "hoert" && this.level > gate) this.lautZuletzt = performance.now();
    return z;
  }

  close() {
    if (this.node) { try { this.node.disconnect(); } catch { /* */ } if (this.node.port) this.node.port.onmessage = null; }
    if (this.src) try { this.src.disconnect(); } catch { /* */ }
    if (this.sink) try { this.sink.disconnect(); } catch { /* */ }
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    if (this.eigenerKontext) this.eigenerKontext.close();
    this.node = this.src = this.sink = this.stream = this.eigenerKontext = null;
    this.offen = false;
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
