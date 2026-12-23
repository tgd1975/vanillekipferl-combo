// Mikrofon im Dauerbetrieb: wann neu geöffnet wird (reine Funktionen) und der Wake Lock (wach.js, mit nachgestelltem
// Browser). Das Wiederverbinden von Mikro selbst wartet in echter Zeit und steht in zwei eigenen Dateien, die
// gleichzeitig laufen: mikro-wiederverbinden.test.mjs und mikro-abbruch.test.mjs (Attrappen: mikro-attrappe.mjs).
// Der echte Ablauf mit gefälschtem Mikrofon im Browser: tools/mikro-pruefen.cjs.
// Aufruf: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { mikroDefekt, wiederPlan, WIEDER_PAUSEN_MS, MUTE_MS, BLOCK_STILL_MS } from "../docs/js/mikro.js";
import { sollWach, wachHalter } from "../docs/js/wach.js";
import { warte } from "./mikro-attrappe.mjs";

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
