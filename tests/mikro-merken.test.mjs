// Welches Mikrofon gemerkt bleibt (docs/js/mikro.js, `vk.mikro`): fehlt das gewählte und läuft ein Ersatzgerät, bleibt die
// Wahl stehen; neu gemerkt wird nur beim ersten Mal, bei ausdrücklicher Wahl und bei neuer Kennung unter gleichem Namen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mitGeraeten, warte } from "./mikro-attrappe.mjs";

const { Mikro, oeffner, gemerkteKennung } = await import("../docs/js/mikro.js");
const STD = { deviceId: "std", label: "Eingebaut" }, USB = { deviceId: "usb", label: "USB Mikrofon" };
const GEMERKT = { ...USB, noise: 0.002, latency: 0.08, latencyGemessen: true, headphones: true, geprueft: "2026-01-05" };
// „Mikrofon an“, wie die Seiten es tun; jedes Mal ein neues Mikro = neu geladene Seite
async function einschalten(u) {
  const m = new Mikro(u.ctx);
  await m.open(await gemerkteKennung());
  return m;
}

test("Fehlt das gemerkte, läuft der Standard – und vk.mikro bleibt, auch beim zweiten und dritten Mal", async () => {
  const u = mitGeraeten([STD], GEMERKT);
  for (let i = 1; i <= 3; i++) {
    const m = await einschalten(u);
    assert.equal(m.label, "Eingebaut");
    assert.deepEqual(u.gemerkt(), GEMERKT, `${i}. Einschalten`);
    m.close();
  }
  assert.deepEqual(u.aufrufe, ["usb", undefined, "usb", undefined, "usb", undefined], "jedes Mal zuerst das gewählte verlangt");
});

test("Wieder angesteckt: das nächste Einschalten nimmt es; vorher wird nicht von selbst umgeschaltet", async () => {
  const u = mitGeraeten([STD], GEMERKT);
  const m = await einschalten(u);
  u.geraete = [STD, USB];
  await warte(1200);
  assert.equal(m.label, "Eingebaut");
  assert.equal(u.aufrufe.length, 2);
  m.close();
  const n = await einschalten(u);
  assert.equal(n.label, "USB Mikrofon");
  assert.deepEqual(u.gemerkt(), GEMERKT);
  n.close();
});

test("Neue Kennung, gleicher Name: das Gerät läuft, die neue Kennung wird gemerkt", async () => {
  const u = mitGeraeten([STD, { deviceId: "usb-neu", label: USB.label }], GEMERKT);
  const m = await einschalten(u);
  assert.equal(m.deviceId, "usb-neu");
  assert.deepEqual(u.gemerkt(), { ...GEMERKT, deviceId: "usb-neu" });
  m.close();
});

test("Ausdrückliche Wahl (Liste, „nehmen“) merkt das gewählte, auch über den oeffner der Seiten", async () => {
  const u = mitGeraeten([STD, USB], GEMERKT);
  const m = new Mikro(u.ctx), o = oeffner(m);
  await o.oeffne(await gemerkteKennung());
  await o.oeffne("std", { merken: true });
  assert.deepEqual(u.gemerkt(), { ...GEMERKT, ...STD });
  m.close();
});

test("Ausdrücklich gewählt, aber inzwischen weg: das Ersatzgerät wird nicht gemerkt", async () => {
  const u = mitGeraeten([STD], GEMERKT);
  const m = new Mikro(u.ctx);
  await m.open("gerade-abgesteckt", { merken: true });
  assert.equal(m.label, "Eingebaut");
  assert.deepEqual(u.gemerkt(), GEMERKT);
  m.close();
});

test("Noch nie etwas gemerkt: das erste geöffnete wird gemerkt, auch Chromes „default“", async () => {
  const u = mitGeraeten([{ deviceId: "default", label: "Default - USB Mikrofon" }, USB]);
  const m = await einschalten(u);
  assert.deepEqual(u.gemerkt(), { deviceId: "default", label: "Default - USB Mikrofon" });
  m.close();
});

test("Gemerkt ist „default“, der Standard des Systems inzwischen ein anderer: die Wahl bleibt, das namensgleiche läuft", async () => {
  const wahl = { deviceId: "default", label: "Default - USB Mikrofon" };
  const u = mitGeraeten([{ deviceId: "default", label: "Default - Eingebaut" }, STD], wahl);
  const m = await einschalten(u);
  assert.equal(m.label, "Default - Eingebaut");
  assert.deepEqual(u.gemerkt(), wahl);
  m.close();
  u.geraete.push(USB);
  const n = await einschalten(u);
  assert.equal(n.label, "USB Mikrofon");
  n.close();
});

test("merken: false (andere durchprobieren) merkt nie, auch nicht beim ersten Mal", async () => {
  const u = mitGeraeten([STD]);
  const m = new Mikro(u.ctx);
  await m.open("weg", { merken: false });
  assert.deepEqual(u.gemerkt(), {});
  m.close();
});

test("Wiederverbinden: fällt das gewählte im Betrieb weg und wieder an das Ersatzgerät, ändert sich an der Wahl nichts", async () => {
  const u = mitGeraeten([STD, USB], GEMERKT);
  const m = await einschalten(u);
  assert.equal(m.label, "USB Mikrofon");
  u.geraete = [STD];
  u.tracks.at(-1).beenden();
  await warte(900);
  assert.equal(m.label, "Eingebaut");
  assert.deepEqual(u.gemerkt(), GEMERKT);
  u.tracks.at(-1).beenden();   // und noch einmal, während das Ersatzgerät läuft
  await warte(2400);
  assert.equal(m.offen, true);
  assert.equal(m.label, "Eingebaut");
  assert.deepEqual(u.gemerkt(), GEMERKT);
  m.close();
});
