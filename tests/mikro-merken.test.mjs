// Welches Mikrofon gemerkt bleibt (docs/js/mikro.js, `vk.mikro`): fehlt das gewählte und läuft ein Ersatzgerät, bleibt die
// Wahl stehen; neu gemerkt wird nur beim ersten Mal, bei eigener Wahl und bei neuer Kennung unter gleichem Namen – auch wenn
// der Browser die Namen erst mit offenem Mikrofon nennt. Chromes „default“ folgt dem Standard des Systems.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mitGeraeten, warte } from "./mikro-attrappe.mjs";

const { Mikro, oeffner, gemerkteKennung, merkeWahl } = await import("../docs/js/mikro.js");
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

test("Eigene Wahl (Liste, „nehmen“): gleich gemerkt und geöffnet", async () => {
  const u = mitGeraeten([STD, USB], GEMERKT);
  const m = new Mikro(u.ctx), o = oeffner(m);
  await o.oeffne(await gemerkteKennung());
  merkeWahl("std", STD.label);
  assert.deepEqual(u.gemerkt(), { ...GEMERKT, ...STD }, "schon beim Tippen");
  await o.oeffne("std");
  assert.equal(m.label, "Eingebaut");
  assert.deepEqual(u.gemerkt(), { ...GEMERKT, ...STD });
  merkeWahl("", "ohne Kennung");
  assert.deepEqual(u.gemerkt(), { ...GEMERKT, ...STD }, "ein Eintrag ohne Kennung wird nicht gemerkt");
  m.close();
});

test("Eigene Wahl bleibt, auch wenn das Gerät belegt ist, weg ist oder jemand währenddessen ausschaltet", async () => {
  const u = mitGeraeten([STD, USB], GEMERKT);
  const m = new Mikro(u.ctx), o = oeffner(m);
  merkeWahl("std", STD.label);
  u.fehler = "NotReadableError";
  await assert.rejects(o.oeffne("std"));
  u.fehler = null;
  assert.deepEqual(u.gemerkt(), { ...GEMERKT, ...STD }, "belegt");
  merkeWahl(USB.deviceId, USB.label);
  const lauf = o.oeffne(USB.deviceId); o.aus();
  assert.equal(await lauf, false);
  assert.deepEqual(u.gemerkt(), GEMERKT, "ausgeschaltet");
  merkeWahl("z", "Gerade abgesteckt");
  await o.oeffne("z");
  assert.equal(m.label, "Eingebaut");
  assert.deepEqual(u.gemerkt(), { ...GEMERKT, deviceId: "z", label: "Gerade abgesteckt" }, "weg: das Ersatzgerät überschreibt sie nicht");
  m.close();
});

test("Noch nie etwas gemerkt: das erste geöffnete wird gemerkt, auch Chromes „default“", async () => {
  const u = mitGeraeten([{ deviceId: "default", label: "Default - USB Mikrofon" }, USB]);
  const m = await einschalten(u);
  assert.deepEqual(u.gemerkt(), { deviceId: "default", label: "Default - USB Mikrofon" });
  m.close();
});

test("Gemerkt ist „default“: es läuft der Standard des Systems, auch wenn der jetzt ein anderer ist; der Name zieht mit", async () => {
  const wahl = { deviceId: "default", label: "Default - USB Mikrofon" };
  const u = mitGeraeten([{ deviceId: "default", label: "Default - Eingebaut" }, STD, USB], wahl);
  const m = await einschalten(u);
  assert.equal(m.label, "Default - Eingebaut");
  assert.deepEqual(u.gemerkt(), { deviceId: "default", label: "Default - Eingebaut" });
  assert.deepEqual(u.aufrufe, ["default"]);
  m.close();
});

test("Gemerkt ist „default“, der Browser hat keinen solchen Eintrag: dann gilt der Name", async () => {
  const u = mitGeraeten([STD, USB], { deviceId: "default", label: "Default - USB Mikrofon" });
  const m = await einschalten(u);
  assert.equal(m.label, "USB Mikrofon");
  assert.deepEqual(u.gemerkt(), USB);
  m.close();
});

test("Ein bestimmtes Gerät gewählt: „default“ mit demselben Namen ersetzt seine Kennung nie", async () => {
  const u = mitGeraeten([{ deviceId: "default", label: "Default - USB Mikrofon" }, USB], GEMERKT);
  const m = new Mikro(u.ctx);
  await m.open("default");
  assert.deepEqual(u.gemerkt(), GEMERKT);
  m.close();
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

// ------------------------------------------------------------------ Namen erst mit offenem Mikrofon (Firefox, Safari)
const NEU = { deviceId: "usb-neu", label: USB.label };
function verborgen(geraete, gemerkt = GEMERKT) {
  const u = mitGeraeten(geraete, gemerkt);
  u.verborgen = true;
  return u;
}
// hält getUserMedia bzw. die Geräteliste an, bis los() kommt
function bremse(obj, name, wann = () => true) {
  const alt = obj[name];
  let los; const offen = new Promise((r) => { los = r; });
  let erreicht; const da = new Promise((r) => { erreicht = r; });
  obj[name] = async (...a) => { if (wann(...a)) { erreicht(); await offen; } return alt(...a); };
  return { da, los };
}
const neuGefragt = (c) => c.audio.deviceId && c.audio.deviceId.exact === "usb-neu";
const lebend = (u) => u.tracks.filter((t) => t.readyState === "live").map((t) => t.label);

test("Verborgene Namen, neue Kennung: erst der Standard, dann im selben Einschalten das gemerkte – Kennung gemerkt", async () => {
  const u = verborgen([STD, NEU]);
  const m = new Mikro(u.ctx), ereignisse = [];
  m.onEreignis((e) => ereignisse.push(e.art));
  await m.open(await gemerkteKennung());
  assert.deepEqual(u.aufrufe, ["usb", undefined, "usb-neu"]);
  assert.equal(m.label, "USB Mikrofon");
  assert.equal(m.deviceId, "usb-neu");
  assert.deepEqual(u.gemerkt(), { ...GEMERKT, deviceId: "usb-neu" });
  assert.deepEqual(lebend(u), ["USB Mikrofon"], "der Track des Standards ist zu");
  assert.deepEqual(ereignisse, ["offen"]);
  m.close();
  assert.deepEqual(lebend(u), []);
});

test("Verborgene Namen, das gemerkte steckt nicht: kein weiterer Versuch, die Wahl bleibt", async () => {
  const u = verborgen([STD]);
  const m = await einschalten(u);
  assert.equal(m.label, "Eingebaut");
  assert.deepEqual(u.aufrufe, ["usb", undefined]);
  assert.deepEqual(u.gemerkt(), GEMERKT);
  m.close();
});

test("Verborgene Namen, das gefundene ist belegt: genau ein Versuch, der Standard läuft weiter, die Wahl bleibt", async () => {
  const u = verborgen([STD, NEU]);
  const gum = navigator.mediaDevices.getUserMedia;
  navigator.mediaDevices.getUserMedia = async (c) => {
    if (neuGefragt(c)) { u.aufrufe.push("usb-neu"); const e = new Error("x"); e.name = "NotReadableError"; throw e; }
    return gum(c);
  };
  const m = await einschalten(u);
  assert.equal(m.offen, true);
  assert.equal(m.label, "Eingebaut");
  assert.deepEqual(u.aufrufe, ["usb", undefined, "usb-neu"]);
  assert.deepEqual(u.gemerkt(), GEMERKT);
  assert.deepEqual(lebend(u), ["Eingebaut"]);
  m.close();
});

for (const [wo, was] of [["beim zweiten Öffnen", (u) => bremse(navigator.mediaDevices, "getUserMedia", neuGefragt)],
  ["beim Suchen nach den Namen", (u) => bremse(navigator.mediaDevices, "enumerateDevices", () => u.tracks.length > 0)]]) {
  test(`Verborgene Namen: ausschalten mitten ${wo} – nichts bleibt offen, die Wahl bleibt`, async () => {
    const u = verborgen([STD, NEU]);
    const b = was(u);
    const m = new Mikro(u.ctx), o = oeffner(m);
    const lauf = o.oeffne(() => gemerkteKennung());
    await b.da; o.aus(); b.los();
    assert.equal(await lauf, false);
    assert.equal(m.offen, false);
    assert.deepEqual(lebend(u), []);
    assert.deepEqual(u.gemerkt(), GEMERKT);
  });
}

test("Verborgene Namen: eine neue Wahl mitten im zweiten Öffnen gewinnt", async () => {
  const u = verborgen([STD, NEU]);
  const b = bremse(navigator.mediaDevices, "getUserMedia", neuGefragt);
  const m = new Mikro(u.ctx), o = oeffner(m);
  const erst = o.oeffne(() => gemerkteKennung());
  await b.da;
  assert.equal(await o.oeffne("std"), true);
  b.los();
  assert.equal(await erst, false);
  assert.equal(m.label, "Eingebaut");
  assert.deepEqual(lebend(u), ["Eingebaut"]);
  m.close();
});

test("Gesucht wird weder beim Wiederverbinden noch mit merken: false", async () => {
  const u = verborgen([STD, USB]);
  const m = await einschalten(u);
  u.geraete = [STD, NEU];
  u.tracks.at(-1).beenden();
  await warte(900);
  assert.equal(m.label, "Eingebaut");
  assert.deepEqual(u.aufrufe, ["usb", "usb", undefined]);
  m.close();
  const p = new Mikro(u.ctx);
  await p.open("usb", { merken: false });
  assert.equal(p.label, "Eingebaut");
  assert.deepEqual(u.aufrufe.slice(3), ["usb", undefined]);
  assert.deepEqual(u.gemerkt(), GEMERKT);
  p.close();
});
