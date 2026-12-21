// Mikrofon-Ampel: wann „stumm“ (rot) gilt und wann nur „leise“ (gelb). Zeiten und Pegel nachgestellt, ohne Browser.
// Handys und Headsets setzen leise Eingänge oft auf echte Nullen (Rauschsperre) – das ist kein stummes Mikrofon.
// Aufruf: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { ampelZustand, STUMM_ANFANG_MS, STUMM_NACH_SIGNAL_MS } from "../docs/js/mikro.js";

const GATE = 0.002;
// Mikrofon seit t=1000 ms offen; letzteNichtStille = ms-Zeit des letzten Blocks mit echtem Signal (0 = nie)
const mik = (o = {}) => ({ offen: true, beendet: false, since: 1000, letzteNichtStille: 0, level: 0, lautZuletzt: 0, ...o });

test("Stille ab dem Öffnen: nach 1,5 s „stumm“, davor noch nicht", () => {
  assert.equal(ampelZustand(mik(), 1000 + STUMM_ANFANG_MS - 100, GATE), "leise");
  assert.equal(ampelZustand(mik(), 1000 + STUMM_ANFANG_MS + 100, GATE), "stumm");
});

test("leise nach Signal (Rauschsperre setzt Nullen): „leise“, nicht „stumm“", () => {
  const letzte = 5000;                                    // vor 3 s noch gesungen
  assert.equal(ampelZustand(mik({ letzteNichtStille: letzte, lautZuletzt: letzte }), letzte + 3000, GATE), "leise");
  assert.equal(ampelZustand(mik({ letzteNichtStille: letzte, lautZuletzt: letzte }), letzte + STUMM_NACH_SIGNAL_MS - 100, GATE), "leise");
});

test("lange Stille nach Signal: „stumm“", () => {
  const letzte = 5000;
  assert.equal(ampelZustand(mik({ letzteNichtStille: letzte, lautZuletzt: letzte }), letzte + STUMM_NACH_SIGNAL_MS + 100, GATE), "stumm");
});

test("echtes, aber leises Signal (Pegel unter dem Gate): „leise“; über dem Gate: „hoert“; danach 1,5 s Nachhall „hoert“", () => {
  const jetzt = 8000;
  assert.equal(ampelZustand(mik({ letzteNichtStille: jetzt, level: 0.0005 }), jetzt, GATE), "leise");
  assert.equal(ampelZustand(mik({ letzteNichtStille: jetzt, level: 0.05 }), jetzt, GATE), "hoert");
  assert.equal(ampelZustand(mik({ letzteNichtStille: jetzt, lautZuletzt: jetzt - 1000 }), jetzt, GATE), "hoert");
  assert.equal(ampelZustand(mik({ letzteNichtStille: jetzt, lautZuletzt: jetzt - 2000 }), jetzt, GATE), "leise");
});

test("zu oder getrennt: „aus“ und „weg“", () => {
  assert.equal(ampelZustand(mik({ offen: false }), 9000, GATE), "aus");
  assert.equal(ampelZustand(mik({ offen: false, beendet: true }), 9000, GATE), "weg");
});
