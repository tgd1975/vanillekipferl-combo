// Mikro verliert das Gerät und holt es zurück: Track beendet oder stumm, Seite im Hintergrund, Gerät weg, eigener
// Kontext, Ampel währenddessen. Wartet in echter Zeit (Attrappen: mikro-attrappe.mjs). Wenn es nicht glatt geht:
// mikro-abbruch.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { umgebung, block, warte } from "./mikro-attrappe.mjs";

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
