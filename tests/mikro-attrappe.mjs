// Nachgestellter Browser für die Tests zu Mikro (docs/js/mikro.js): getUserMedia, Track und AudioContext ohne Browser.
// Kein eigener Test; benutzt von mikro-dauer.test.mjs, mikro-wiederverbinden.test.mjs und mikro-abbruch.test.mjs.
// Jede dieser Dateien läuft in einem eigenen Prozess, umgebung() und zaehlend() legen je Fall alles frisch an.
// mikro.js wird hier schon geladen: bevor umgebung() window, document und navigator setzt.
import "../docs/js/mikro.js";

export const warte = (ms) => new Promise((r) => setTimeout(r, ms));

class FakeTrack extends EventTarget {
  constructor(id) { super(); this.readyState = "live"; this.muted = false; this.label = "Fake"; this.id = id; }
  getSettings() { return { deviceId: this.id, sampleRate: 48000 }; }
  stop() { this.readyState = "ended"; }
  beenden() { this.readyState = "ended"; this.dispatchEvent(new Event("ended")); }
  stumm(an) { this.muted = an; this.dispatchEvent(new Event(an ? "mute" : "unmute")); }
}
export function umgebung() {
  const u = { aufrufe: [], tracks: [], knoten: [], fehler: null };
  globalThis.window = globalThis;
  globalThis.document = Object.assign(new EventTarget(), { visibilityState: "visible" });
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { userAgent: "node", mediaDevices: {
    getUserMedia: async ({ audio }) => {
      u.aufrufe.push(audio.deviceId && audio.deviceId.exact);
      if (u.fehler) { const e = new Error("x"); e.name = u.fehler; throw e; }
      const t = new FakeTrack(audio.deviceId ? audio.deviceId.exact : "std"); u.tracks.push(t);
      return { getAudioTracks: () => [t], getTracks: () => [t] };
    } } } });
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  const node = () => ({ connect() {}, disconnect() {} });
  u.ctx = Object.assign(new EventTarget(), {
    state: "running", sampleRate: 48000, currentTime: 0, destination: {}, resumed: 0,
    resume() { this.resumed++; this.state = "running"; this.dispatchEvent(new Event("statechange")); return Promise.resolve(); },
    createMediaStreamSource: node, createGain: () => ({ ...node(), gain: {} }),
    createScriptProcessor() { const n = node(); u.knoten.push(n); return n; },
  });
  return u;
}
export const block = (u) => { const n = u.knoten[u.knoten.length - 1]; n.onaudioprocess({ inputBuffer: { getChannelData: () => new Float32Array(1024).fill(0.1) }, playbackTime: 1 }); };

// Wie umgebung(), aber mit Zählern für alles, was aufgebaut und wieder abgebaut wird
export function zaehlend() {
  const u = umgebung();
  u.offeneKnoten = 0; u.offeneStreams = 0; u.hoerer = 0;
  const alt = navigator.mediaDevices.getUserMedia;
  navigator.mediaDevices.getUserMedia = async (c) => {
    const s = await alt(c); u.offeneStreams++;
    const t = u.tracks.at(-1), stop = t.stop.bind(t); let zu = false;
    t.stop = () => { if (!zu) { zu = true; u.offeneStreams--; } stop(); };
    return s;
  };
  u.ctx.createScriptProcessor = () => {
    u.offeneKnoten++; let zu = false;
    const n = { connect() {}, disconnect() { if (!zu) { zu = true; u.offeneKnoten--; } } };
    u.knoten.push(n); return n;
  };
  const ad = u.ctx.addEventListener.bind(u.ctx), rm = u.ctx.removeEventListener.bind(u.ctx);
  u.ctx.addEventListener = (t, f, o) => { if (t === "statechange") u.hoerer++; return ad(t, f, o); };
  u.ctx.removeEventListener = (t, f, o) => { if (t === "statechange") u.hoerer--; return rm(t, f, o); };
  return u;
}
