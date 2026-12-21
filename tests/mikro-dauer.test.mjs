// Mikrofon im Dauerbetrieb: wann neu geöffnet wird (reine Funktionen), der Wake Lock (wach.js, mit nachgestelltem
// Browser) und das Wiederverbinden von Mikro selbst (mit nachgestelltem getUserMedia und AudioContext, ohne Browser).
// Der echte Ablauf mit gefälschtem Mikrofon im Browser: tools/mikro-pruefen.cjs.
// Aufruf: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { mikroDefekt, wiederPlan, WIEDER_PAUSEN_MS, MUTE_MS, BLOCK_STILL_MS } from "../docs/js/mikro.js";
import { sollWach, wachHalter } from "../docs/js/wach.js";

const tn = (o = {}) => ({ gewollt: true, sichtbar: true, trackLebt: true, mutedSeit: 0, blockAlter: 0, versuche: 0, letzterVersuch: 0, ...o });

test("heiler Track: nichts tun", () => {
  assert.equal(wiederPlan(tn(), 10000), "nein");
  assert.equal(mikroDefekt(tn({ blockAlter: BLOCK_STILL_MS - 1 }), 10000), false);
});

test("Track beendet: sofort neu öffnen; Wiederholungen mit wachsender Pause; dann aufgeben", () => {
  const s = tn({ trackLebt: false });
  assert.equal(wiederPlan(s, 10000), "jetzt");
  // 1. Versuch gerade gemacht: der 2. kommt erst nach seiner Pause
  assert.equal(wiederPlan({ ...s, versuche: 1, letzterVersuch: 10000 }, 10000 + WIEDER_PAUSEN_MS[1] - 1), "warten");
  assert.equal(wiederPlan({ ...s, versuche: 1, letzterVersuch: 10000 }, 10000 + WIEDER_PAUSEN_MS[1]), "jetzt");
  assert.equal(wiederPlan({ ...s, versuche: 2, letzterVersuch: 10000 }, 10000 + WIEDER_PAUSEN_MS[2] - 1), "warten");
  assert.equal(wiederPlan({ ...s, versuche: 2, letzterVersuch: 10000 }, 10000 + WIEDER_PAUSEN_MS[2]), "jetzt");
  assert.equal(wiederPlan({ ...s, versuche: WIEDER_PAUSEN_MS.length, letzterVersuch: 10000 }, 99999), "aufgeben");
  assert.ok(WIEDER_PAUSEN_MS.every((p, i, a) => !i || p > a[i - 1]), "Pausen wachsen");
});

test("Firefox stellt den Track nur stumm: erst nach MUTE_MS gilt er als verloren, ein kurzes Stummsein nicht", () => {
  assert.equal(wiederPlan(tn({ mutedSeit: 5000 }), 5000 + MUTE_MS - 1), "nein");
  assert.equal(wiederPlan(tn({ mutedSeit: 5000 }), 5000 + MUTE_MS), "jetzt");
});

test("Track lebt, aber seit Sekunden kommen keine Blöcke (Kontext läuft, Seite sichtbar): neu öffnen", () => {
  assert.equal(wiederPlan(tn({ blockAlter: BLOCK_STILL_MS + 1 }), 20000), "jetzt");
});

test("Seite im Hintergrund oder nicht gewollt: nie neu öffnen (kaputt bleibt kaputt, bis sie zurück ist)", () => {
  assert.equal(wiederPlan(tn({ trackLebt: false, sichtbar: false }), 10000), "nein");
  assert.equal(wiederPlan(tn({ trackLebt: false, gewollt: false }), 10000), "nein");
  assert.equal(mikroDefekt(tn({ trackLebt: false, sichtbar: false }), 10000), true);
});

// ---------------------------------------------------------------- Wake Lock
function wakeNachgestellt() {
  const log = { anfragen: 0, frei: 0 };
  const nav = { wakeLock: { request: async () => {
    log.anfragen++;
    const l = new EventTarget(); l.release = async () => { log.frei++; l.dispatchEvent(new Event("release")); };
    log.letzte = l; return l;
  } } };
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  return { nav, doc, log };
}
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

test("Wake Lock: gehalten, solange ein Grund besteht und die Seite sichtbar ist", async () => {
  assert.equal(sollWach(new Set(["mikro"]), true), true);
  assert.equal(sollWach(new Set(["mikro"]), false), false);
  assert.equal(sollWach(new Set(), true), false);
  const { nav, doc, log } = wakeNachgestellt();
  const w = wachHalter(nav, doc);
  await w.setze("mikro", true);
  await w.setze("lauf", true);
  assert.equal(log.anfragen, 1, "zwei Gründe, eine Sperre");
  await w.setze("lauf", false);
  assert.equal(w.aktiv, true, "das Mikrofon hält sie weiter");
  await w.setze("mikro", false);
  assert.equal(w.aktiv, false); assert.equal(log.frei, 1);
});

test("Wake Lock: der Browser gibt sie im Hintergrund frei, beim Zurückkommen wird neu angefordert", async () => {
  const { nav, doc, log } = wakeNachgestellt();
  const w = wachHalter(nav, doc);
  await w.setze("mikro", true);
  doc.visibilityState = "hidden"; log.letzte.dispatchEvent(new Event("release")); doc.dispatchEvent(new Event("visibilitychange"));
  await warte(5);
  assert.equal(w.aktiv, false);
  doc.visibilityState = "visible"; doc.dispatchEvent(new Event("visibilitychange"));
  await warte(5);
  assert.equal(w.aktiv, true); assert.equal(log.anfragen, 2);
});

test("Wake Lock: ohne Unterstützung (Firefox vor 126) oder bei Ablehnung läuft alles ohne Fehler weiter", async () => {
  const w1 = wachHalter({}, Object.assign(new EventTarget(), { visibilityState: "visible" }));
  await w1.setze("mikro", true); assert.equal(w1.aktiv, false);
  const nav = { wakeLock: { request: async () => { throw new Error("NotAllowedError"); } } };
  const w2 = wachHalter(nav, Object.assign(new EventTarget(), { visibilityState: "visible" }));
  await w2.setze("lauf", true); assert.equal(w2.aktiv, false);
});

// ---------------------------------------------------------------- Mikro: Wiederverbinden
class FakeTrack extends EventTarget {
  constructor(id) { super(); this.readyState = "live"; this.muted = false; this.label = "Fake"; this.id = id; }
  getSettings() { return { deviceId: this.id, sampleRate: 48000 }; }
  stop() { this.readyState = "ended"; }
  beenden() { this.readyState = "ended"; this.dispatchEvent(new Event("ended")); }
  stumm(an) { this.muted = an; this.dispatchEvent(new Event(an ? "mute" : "unmute")); }
}
function umgebung() {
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
const block = (u) => { const n = u.knoten[u.knoten.length - 1]; n.onaudioprocess({ inputBuffer: { getChannelData: () => new Float32Array(1024).fill(0.1) }, playbackTime: 1 }); };

test("Mikro: Track endet -> dasselbe Gerät wird ohne Nachfrage neu geöffnet, Abnehmer bleiben, Blöcke kommen wieder", async () => {
  const u = umgebung();
  const { Mikro } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  const ev = []; m.onEreignis((e) => ev.push(e.art));
  let blöcke = 0; m.onBlock(() => blöcke++);
  await m.open("gerät-1");
  block(u); assert.equal(blöcke, 1);
  u.tracks[0].beenden();
  await warte(900);
  assert.equal(m.offen, true);
  assert.deepEqual(u.aufrufe, ["gerät-1", "gerät-1"]);
  assert.equal(m.deviceId, "gerät-1");
  block(u); assert.equal(blöcke, 2, "derselbe Abnehmer bekommt wieder Blöcke");
  assert.deepEqual(ev, ["offen", "verloren", "wieder"]);
  m.close();
});

test("Mikro: nur stumm gestellt (Firefox im Hintergrund): kurz = nichts, länger als eine Sekunde = neu öffnen", async () => {
  const u = umgebung();
  const { Mikro } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  await m.open("gerät-1");
  u.tracks[0].stumm(true); await warte(300); u.tracks[0].stumm(false); await warte(1200);
  assert.equal(u.aufrufe.length, 1, "kurzes Stummsein löst nichts aus");
  u.tracks[0].stumm(true); await warte(1900);
  assert.equal(u.aufrufe.length, 2, "nach mehr als einer Sekunde neu geöffnet");
  assert.equal(m.offen, true);
  m.close();
});

test("Mikro: Seite im Hintergrund -> kein Neuöffnen; zurück im Vordergrund -> Kontext fortgesetzt und neu verbunden", async () => {
  const u = umgebung();
  const { Mikro } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  await m.open("gerät-1");
  document.visibilityState = "hidden"; document.dispatchEvent(new Event("visibilitychange"));
  u.ctx.state = "suspended"; u.tracks[0].beenden();
  await warte(1300);
  assert.equal(u.aufrufe.length, 1, "im Hintergrund wird nicht neu geöffnet");
  document.visibilityState = "visible"; document.dispatchEvent(new Event("visibilitychange"));
  await warte(900);
  assert.ok(u.ctx.resumed >= 1, "AudioContext fortgesetzt");
  assert.equal(u.aufrufe.length, 2);
  assert.equal(m.offen, true);
  m.close();
});

test("Mikro: alle Versuche scheitern -> aufgegeben, Ampel „weg“; nach dem Zurückkehren wird es nochmal versucht", async () => {
  const u = umgebung();
  const { Mikro, ampelZustand } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  const ev = []; m.onEreignis((e) => ev.push(e.art));
  await m.open("gerät-1");
  u.fehler = "NotReadableError";
  u.tracks[0].beenden();
  await warte(5200);
  assert.equal(u.aufrufe.length, 1 + WIEDER_PAUSEN_MS.length);
  assert.equal(m.offen, false); assert.equal(m.beendet, true);
  assert.equal(ampelZustand(m, performance.now()), "weg");
  assert.deepEqual(ev, ["offen", "verloren", "aufgegeben", "zu"]);
  u.fehler = null;
  document.dispatchEvent(new Event("visibilitychange"));
  await warte(900);
  assert.equal(m.offen, true, "nach dem Zurückkommen verbunden");
  m.close();
});

test("Mikro: Gerät nicht mehr da (Overconstrained) fällt auf das Standardgerät zurück, absichtlich zu bleibt zu", async () => {
  const u = umgebung();
  const { Mikro } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  await m.open("gerät-1");
  u.fehler = "OverconstrainedError"; u.tracks[0].beenden();
  await warte(300);
  u.fehler = null;
  await warte(900);
  assert.equal(m.offen, true);
  m.close();
  const n = u.aufrufe.length;
  u.tracks.at(-1).beenden(); await warte(1300);
  assert.equal(u.aufrufe.length, n, "nach close() wird nicht neu geöffnet");
  assert.equal(m.offen, false);
});

test("Mikro: eigener Kontext fürs Mikrofon (Firefox, andere Abtastrate) wird beim Wiederöffnen geschlossen und neu angelegt", async () => {
  const u = umgebung();
  const { Mikro } = await import("../docs/js/mikro.js");
  const eigene = [];
  u.ctx.createMediaStreamSource = () => { throw new Error("Sample-rate mismatch"); };
  globalThis.AudioContext = class extends EventTarget {
    constructor() {
      super(); this.state = "suspended"; this.sampleRate = 44100; this.destination = {}; this.closed = false; eigene.push(this);
    }
    resume() { this.state = "running"; this.dispatchEvent(new Event("statechange")); return Promise.resolve(); }
    close() { this.closed = true; this.state = "closed"; return Promise.resolve(); }
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createGain() { return { connect() {}, disconnect() {}, gain: {} }; }
    createScriptProcessor() { const n = { connect() {}, disconnect() {} }; u.knoten.push(n); return n; }
  };
  const m = new Mikro(u.ctx);
  let blöcke = 0; m.onBlock(() => blöcke++);
  await m.open("gerät-1");
  assert.equal(eigene.length, 1); assert.equal(eigene[0].state, "running", "eigener Kontext läuft");
  u.tracks[0].beenden();
  await warte(900);
  assert.equal(eigene.length, 2, "neuer eigener Kontext");
  assert.equal(eigene[0].closed, true, "alter geschlossen");
  assert.equal(m.sr, 44100); assert.equal(m.offen, true);
  block(u); assert.equal(blöcke, 1);
  // zurück im Vordergrund mit angehaltenem Kontext: wird fortgesetzt
  eigene[1].state = "suspended"; eigene[1].dispatchEvent(new Event("statechange"));
  await warte(50);
  assert.equal(eigene[1].state, "running");
  m.close();
  assert.equal(eigene[1].closed, true);
  delete globalThis.AudioContext;
});

// ---------------------------------------------------------------- Aufräumen und Ereignisse bei überholtem oder gescheitertem open()
// Wie umgebung(), aber mit Zählern für alles, was aufgebaut und wieder abgebaut wird
function zaehlend() {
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

test("Mikro: close() während eines Wiederöffnens lässt nichts zurück (Knoten, Stream, Hörer)", async () => {
  const u = zaehlend();
  const { Mikro } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  await m.open("gerät-1");
  u.ctx.state = "suspended"; u.ctx.resume = () => new Promise(() => {});   // das Wiederöffnen hängt in resume()
  u.tracks[0].beenden();
  await warte(700);
  assert.equal(u.aufrufe.length, 2, "Wiederöffnen läuft");
  m.close();
  await warte(2200);
  assert.equal(u.offeneStreams, 0, "kein Stream offen");
  assert.equal(u.offeneKnoten, 0, "kein Knoten verbunden");
  assert.equal(m.offen, false); assert.equal(m.node, null); assert.equal(m.stream, null);
  assert.equal(u.hoerer, 0, "statechange-Hörer entfernt");
});

test("Mikro: ein zweites open() während eines Wiederöffnens überholt es sauber", async () => {
  const u = zaehlend();
  const { Mikro } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  await m.open("gerät-1");
  const echt = u.ctx.resume; u.ctx.state = "suspended"; u.ctx.resume = () => new Promise(() => {});
  u.tracks[0].beenden();
  await warte(700);
  u.ctx.resume = echt; u.ctx.state = "running";
  await m.open("gerät-2");
  await warte(2200);
  assert.equal(u.offeneStreams, 1, "genau ein Stream offen");
  assert.equal(u.offeneKnoten, 1, "genau ein Knoten verbunden");
  assert.equal(m.deviceId, "gerät-2");
  m.close();
  assert.equal(u.offeneStreams, 0); assert.equal(u.offeneKnoten, 0); assert.equal(u.hoerer, 0);
});

test("Mikro: scheitert ein Gerätewechsel, kommt „zu“ (Wake Lock lässt los); ein frisches open() meldet nichts", async () => {
  const u = umgebung();
  const { Mikro } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  const ev = []; m.onEreignis((e) => ev.push(e.art));
  await m.open("gerät-1");
  u.fehler = "NotReadableError";
  await assert.rejects(m.open("gerät-2"));
  assert.deepEqual(ev, ["offen", "zu"]);
  assert.equal(m.offen, false);
  await assert.rejects(m.open("gerät-2"));
  assert.deepEqual(ev, ["offen", "zu"], "war nicht offen: kein zweites „zu“");
  m.close();
});

test("Mikro: im Wiederverbinden gilt es als „verbindet“, die Ampel zeigt gelb statt altem Grün; danach nicht mehr", async () => {
  const u = umgebung();
  const { Mikro } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  await m.open("gerät-1");
  block(u); m.zustand();
  assert.equal(m.zustand(), "hoert");
  assert.equal(m.verbindet, false);
  u.fehler = "NotReadableError";
  u.tracks[0].beenden();
  await warte(700);
  assert.equal(m.verbindet, true);
  assert.equal(m.zustand(), "leise", "kein altes Grün");
  u.fehler = null;
  await warte(2200);
  assert.equal(m.verbindet, false); assert.equal(m.offen, true);
  m.close();
});
