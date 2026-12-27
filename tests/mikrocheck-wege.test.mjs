// Mikro-Check Schritt 4: die drei Wege (Kopfhörer, Lautsprecher, Instrument am Kabel), durchgespielt am Dialog selbst mit
// nachgestelltem DOM und gezupften Aufnahmen. Gemessen wird wie auf der Seite (Analysator, verzoegerungMessen).
import { test } from "node:test";
import assert from "node:assert/strict";
import { render } from "./klang.mjs";
import { mikroCheck } from "../docs/js/mikrocheck.js";

// Ein Element, das nur behält, was der Test braucht: innerHTML, Text, onclick; querySelector liefert je Auswahl dasselbe
function knoten(html = "") {
  const kinder = new Map();
  const k = {
    html, textContent: "", className: "", disabled: false, style: {}, angehaengt: [], classList: { add() {}, toggle() {} },
    get innerHTML() { return this.html; },
    set innerHTML(h) { this.html = h; this.textContent = ""; kinder.clear(); this.angehaengt = []; },
    querySelector(auswahl) { if (!kinder.has(auswahl)) kinder.set(auswahl, knoten()); return kinder.get(auswahl); },
    querySelectorAll(auswahl) {
      return auswahl === ".mc-dots b" ? Array.from({ length: 8 }, (_, i) => this.querySelector(`b${i}`)) : auswahl.split(",").map((a) => this.querySelector(a));
    },
    appendChild(c) { this.angehaengt.push(c); }, addEventListener() {}, remove() {}, showModal() {}, close() {},
  };
  return k;
}

// Den Dialog gleich in Schritt 4 öffnen
function dialog(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const speicher = new Map();
  let dlg = null;
  globalThis.localStorage = { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, String(v)) };
  globalThis.requestAnimationFrame = () => 0;
  globalThis.document = {
    getElementById: () => knoten(),
    createElement: () => { let h = ""; return { set innerHTML(x) { h = x; }, content: { get firstElementChild() { return knoten(h); } } }; },
    body: { appendChild: (d) => { dlg = d; } },
  };
  t.after(() => { delete globalThis.localStorage; delete globalThis.document; delete globalThis.requestAnimationFrame; });
  const klicks = [];
  const synth = { master: {}, ensure() {}, click: (g, zeit) => klicks.push(zeit), ctx: { currentTime: 0, createGain: () => ({ gain: {}, connect() {} }) } };
  const mikro = { offen: true, sr: 48000, level: 0, ctx: {}, hoerer: null, onBlock(fn) { this.hoerer = fn; return () => { this.hoerer = null; }; } };
  mikroCheck({ mikro, part: { id: "einstellungen", kind: "clap" }, synth, start: 4 });
  const b = dlg.querySelector(".mc-body"), box = b.querySelector("[data-a=mess]");
  const d = {
    b, box, klicks,
    msg: () => box.querySelector("[data-a=msg]"),
    gemerkt: () => JSON.parse(speicher.get("vk.mikro") || "{}"),
    tipp(wo, auswahl) { klicks.length = 0; wo.querySelector(auswahl).onclick(); },
    nochmal() { const reihe = box.angehaengt.at(-1); klicks.length = 0; reihe.querySelector("[data-a=nochmal]").onclick(); },
    // Zu jedem Messklick (den letzten acht) ein gezupfter Ton, um versatz[i] Sekunden verschoben; null = keiner (ganz ohne versatz: nichts zu hören)
    hoere(versatz, klang = "saite") {
      const mess = klicks.slice(-8), ende = klicks.at(-1) + 1.8;
      const toene = mess.flatMap((zeit, i) => (versatz && versatz[i] !== null ? [{ t: zeit + versatz[i], d: 1.1, m: 45, klang, ausklingen: 1.5, ring: 1.5 }] : []));
      const aufnahme = render(toene, { dauer: ende });
      for (let i = 0; i < aufnahme.length; i += 1024) mikro.hoerer(aufnahme.subarray(i, i + 1024), i / mikro.sr);
      t.mock.timers.tick(20000);
    },
  };
  return d;
}

const GENAU = Array(8).fill(0.2);
// wie jemand mitspielt: bis zu 0,12 s um den Schnitt – fürs Mitspielen (0,15 s) gut, für den Lautsprecher (0,08 s) zu weit
const GESPIELT = [0.2, 0.32, 0.08, 0.31, 0.09, 0.32, 0.08, 0.2];
const KNOPF = { kopfhoerer: "[data-a=kh]", lautsprecher: "[data-a=ls]", kabel: "[data-a=kabel]" };

test("Kabel: eigener Knopf mit Hinweis; kein Rat, die Kopfhörer ans Mikrofon zu halten", (t) => {
  const d = dialog(t);
  assert.match(d.b.innerHTML, /Instrument per Kabel angesteckt\? Dann hört es die Klicks nicht – zupf stattdessen bei jedem Klick mit\./);
  assert.match(d.b.innerHTML, /data-a="kabel">🔌 nein, per Kabel</);
  assert.doesNotMatch(d.b.innerHTML, /ans Mikrofon/);
});

test("Kabel: misst mit Mitspiel-Toleranz, merkt „ohne Kopfhörer“, nochmal bleibt auf dem Weg", (t) => {
  const d = dialog(t);
  d.tipp(d.b, KNOPF.kabel);
  for (const lauf of [1, 2]) {
    assert.equal(d.klicks.length, 12, `Lauf ${lauf}: vier Klicks Einzählen und acht zum Mitspielen`);
    assert.match(d.box.innerHTML, /Zupf bei jedem Klick mit – nach vier Klicks Einzählen geht's los\.<\/div>/);
    assert.match(d.box.innerHTML, /✓ gehört/);
    assert.doesNotMatch(d.box.innerHTML, /Kopfhörer|Klatsch/);
    assert.equal(d.gemerkt().headphones, false);
    d.hoere(GESPIELT);
    assert.match(d.msg().textContent, /^✓ Verzögerung gemessen: (19\d|20\d|21\d) ms/, `Lauf ${lauf}: ${d.msg().innerHTML}`);
    assert.equal(d.gemerkt().headphones, false);
    assert.equal(d.gemerkt().latencyGemessen, true);
    if (lauf === 1) d.nochmal();
  }
});

test("Kopfhörer und Lautsprecher messen und merken wie bisher", (t) => {
  const d = dialog(t);
  d.tipp(d.b, KNOPF.kopfhoerer);
  assert.equal(d.klicks.length, 12);
  assert.match(d.box.innerHTML, /Klatsch oder zupf bei jedem Klick mit – nach vier Klicks Einzählen geht's los\. Oder halte den Kopfhörer ans Mikrofon, das ist genauer\./);
  d.hoere(GESPIELT);
  assert.match(d.msg().textContent, /^✓ Verzögerung gemessen/);
  assert.equal(d.gemerkt().headphones, true);

  d.tipp(d.b, KNOPF.lautsprecher);
  assert.equal(d.klicks.length, 8, "ohne Einzählen");
  assert.match(d.box.innerHTML, /Bitte still sein[\s\S]*🔊 Klick gehört/);
  d.hoere(GESPIELT);
  assert.match(d.msg().innerHTML, /Zu ungleichmäßig[\s\S]*Still sein, während die Klicks spielen\./, "die engere Toleranz des Lautsprechers");
  assert.equal(d.gemerkt().headphones, false);
  d.nochmal();
  assert.equal(d.klicks.length, 8);
  d.hoere(GENAU);
  assert.match(d.msg().textContent, /^✓ Verzögerung gemessen/);
});

for (const [name, versatz, meldung] of [
  ["nichts gehört", null, /Nichts gehört[\s\S]*Lautstärke am Instrument aufdrehen/],
  ["vor dem Klick", Array(8).fill(-0.1), /Das kann nicht stimmen[\s\S]*Zupf mit dem Klick, nicht davor\./],
  ["ungleichmäßig", [0, 0.5, 0.9, 0.2, 0.7, 0.35, 0.05, 0.6], /Zupf gleichmäßig mit jedem Klick\./],
  ["zu wenige", [0.2, 0.2, 0.2, null, null, null, null, null], /Nur 3 von 8 Klicks gehört[\s\S]*\d Geräusche erkannt[\s\S]*Zupf genau bei jedem Klick\./],
]) {
  test(`Kabel, Fehlermeldung „${name}“: passt zum Zupfen, nochmal bleibt auf dem Weg`, (t) => {
    const d = dialog(t);
    d.tipp(d.b, KNOPF.kabel);
    d.hoere(versatz);
    assert.match(d.msg().innerHTML, meldung);
    assert.doesNotMatch(d.msg().innerHTML, /Kopfhörer|[Kk]latsch/);
    d.nochmal();
    assert.equal(d.klicks.length, 12);
    assert.match(d.box.innerHTML, /Zupf bei jedem Klick mit/);
    assert.equal(d.gemerkt().headphones, false);
  });
}

test("genau ein Einsatz heißt „1 Geräusch“, auf allen drei Wegen", (t) => {
  const d = dialog(t);
  for (const [weg, knopf] of Object.entries(KNOPF)) {
    d.tipp(d.b, knopf);
    d.hoere([0.2, null, null, null, null, null, null, null], "schuettel");   // ein kurzer Stoß: genau ein Einsatz
    assert.match(d.msg().innerHTML, /Nur 1 von 8 Klicks gehört<\/b> – 1 Geräusch erkannt,/, weg);
  }
});
