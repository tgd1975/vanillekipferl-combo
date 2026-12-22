// Mikro, wenn das Wiederverbinden oder ein Gerätewechsel nicht glatt geht: alle Versuche scheitern, close() oder ein
// zweites open() überholt ein Wiederöffnen – dabei bleibt nichts offen. Wartet in echter Zeit (Attrappen:
// mikro-attrappe.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { WIEDER_PAUSEN_MS } from "../docs/js/mikro.js";
import { umgebung, zaehlend, warte } from "./mikro-attrappe.mjs";

// ---------------------------------------------------------------- Aufgeben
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

// ---------------------------------------------------------------- Aufräumen bei überholtem open()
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
