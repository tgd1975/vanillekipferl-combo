// „Ton für Ton“ auf der Übungsseite (docs/viewer/tonfuerton-seite.js): Zähler, Zurücksetzen (Pedal C), Stopp, Zusammenfassung,
// Umschalten der Erkennung. Ohne Browser: die Kästen sind nachgestellt, die Töne künstlich (klang.mjs), die Erkennung ist die der Seite.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { tonFuerTonSeite, AUSFALL, AUFGEGEBEN } from "../docs/viewer/tonfuerton-seite.js";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { render } from "./klang.mjs";

const SR = 48000;
const kasten = () => ({
  hidden: true, textContent: "", className: "", dataset: {}, kinder: [], daneben: false,
  classList: { toggle(_, an) { this.zu.daneben = an; } },
  append(...k) { this.kinder.push(...k); },
});
globalThis.document = { createElement: () => ({ className: "", textContent: "" }) };

const NOTEN = [48, 52, 55, 50].map((m, i) => ({ t: i / 4, d: 1 / 4, m }));
const PART = { id: "lage0", kind: "fretted", strings: [64, 59, 55, 50, 45, 40].map((m) => ({ m })), notes: NOTEN };
const SCHRITT = { id: "lage0-tonfuerton", tonfuerton: true, from: 0, to: 1 };

function seite({ schritt = SCHRITT, stumm = () => false } = {}) {
  const teile = { ".tz-zahl": kasten(), ".tz-wort": kasten(), ".tz-note": kasten() };
  const zaehler = Object.assign(kasten(), { querySelector: (s) => teile[s] });
  zaehler.classList.zu = zaehler;
  const ergebnis = kasten();
  const was = { lage: { song: { id: "probe", pickup: 0, barLength: 0.5 }, part: PART, schritt, frei: false }, uhr: 0, strich: [], geschafft: 0, verbunden: 0, da: true };
  const tft = tonFuerTonSeite({
    zaehler, ergebnis, lage: () => was.lage, jetzt: () => was.uhr, stumm,
    springe: (t) => was.strich.push(t), stelle: (t) => was.strich.push(t),
    verbinden: () => { was.verbunden++; tft.optionen(0.0008); }, angeschlossen: () => was.da,
    geaendert: () => {}, geschafft: () => was.geschafft++,
  });
  const zaehlerText = () => `${teile[".tz-zahl"].textContent} ${teile[".tz-wort"].textContent}, ${teile[".tz-note"].textContent}`;
  return { tft, was, zaehler, ergebnis, zaehlerText };
}

// gezupfte Töne im Abstand von 0,6 s ab `ab`, durch die Erkennung in die Seite
function spiele(s, toene, ab = 0) {
  const { deckel, fluss, akkorde, noise } = s.tft.optionen(0.0008);
  const ana = Object.assign(new Analysator({ sr: SR, range: rangeFor(PART) }), { noise, deckel, fluss, akkorde });
  const samples = render(toene.map((m, i) => ({ t: 0.3 + i * 0.6, d: 0.57, m, klang: "saite" })), { sr: SR, dauer: toene.length * 0.6 + 0.6 });
  for (let i = 0; i < samples.length; i += 1024) for (const f of ana.feed(samples.subarray(i, i + 1024), ab + i / SR)) s.tft.hoere(f);
  return ab + samples.length / SR;
}

test("Zähler: 0 beim Beginnen, zählt die falschen Töne der erwarteten Note, beginnt bei der nächsten wieder bei 0", () => {
  const s = seite();
  s.tft.beginnen();
  assert.equal(s.tft.hoert(), true);
  assert.equal(s.zaehler.hidden, false);
  assert.equal(s.zaehlerText(), "0 falsche Töne, Note 1 von 4");
  assert.deepEqual(s.was.strich, [0]);
  let t = spiele(s, [53]);
  assert.equal(s.zaehlerText(), "1 falscher Ton, Note 1 von 4");
  assert.equal(s.zaehler.daneben, true);
  t = spiele(s, [57], t);
  assert.equal(s.zaehlerText(), "2 falsche Töne, Note 1 von 4");
  spiele(s, [48], t);
  assert.equal(s.zaehlerText(), "0 falsche Töne, Note 2 von 4");
  assert.equal(s.zaehler.daneben, false);
  assert.equal(s.was.strich.at(-1), 0.25);
});

test("Pedal C: zurück zur ersten Note, alle Zähler auf 0; danach bis zum Ende: Zusammenfassung und geschafft, einmal", () => {
  const s = seite();
  s.tft.beginnen();
  let t = spiele(s, [53, 48, 52]);
  assert.equal(s.zaehlerText(), "0 falsche Töne, Note 3 von 4");
  s.tft.zuruecksetzen();
  assert.equal(s.zaehlerText(), "0 falsche Töne, Note 1 von 4");
  assert.equal(s.was.strich.at(-1), 0);
  t = spiele(s, [48, 52, 57, 55], t + 0.5);
  assert.equal(s.was.geschafft, 0);
  spiele(s, [50], t);
  assert.equal(s.was.geschafft, 1);
  assert.equal(s.tft.hoert(), false);
  assert.equal(s.zaehler.hidden, true);
  assert.equal(s.ergebnis.hidden, false);
  assert.equal(s.ergebnis.textContent, "✓ Ton für Ton geschafft: 4 Noten, 3 gleich richtig, 1 falscher Ton.");
  assert.equal(s.ergebnis.kinder[0].textContent, "Schwierigste Note: g in Takt 2 (1 falscher Ton)", "die Zähler von vor dem Zurücksetzen sind weg");
  assert.equal(s.was.strich.at(-1), 0, "▶ und ein neuer Versuch beginnen vorn");
  spiele(s, [50], t + 3);
  assert.equal(s.was.geschafft, 1);
});

test("alles gleich richtig: keine schwierigste Note", () => {
  const s = seite();
  s.tft.beginnen();
  spiele(s, [48, 52, 55, 50]);
  assert.equal(s.ergebnis.textContent, "✓ Ton für Ton geschafft: 4 Noten, alle gleich richtig.");
  assert.equal(s.ergebnis.kinder.length, 0);
});

test("Stopp vorher trägt nichts ein; klingt der Trainer, zählt nichts", () => {
  const s = seite();
  s.tft.beginnen();
  spiele(s, [48, 52]);
  s.tft.beenden("Knopf");
  assert.deepEqual([s.tft.hoert(), s.was.geschafft, s.zaehler.hidden, s.ergebnis.hidden], [false, 0, true, true]);
  assert.equal(s.was.strich.at(-1), 0);
  let klingt = true;
  const still = seite({ stumm: () => klingt });
  still.tft.beginnen();
  const t = spiele(still, [53, 48]);
  assert.equal(still.zaehlerText(), "0 falsche Töne, Note 1 von 4");
  klingt = false;
  spiele(still, [48], t);
  assert.equal(still.zaehlerText(), "0 falsche Töne, Note 2 von 4");
  // Nachklang nach dem Abspielen: kurz nichts, dann wieder
  const nach = seite();
  nach.was.uhr = 10;
  nach.tft.klang();
  nach.tft.beginnen();
  spiele(nach, [53], 10.5);   // angeschlagen nach dem Nachklang (ab 10,6 s)
  assert.equal(nach.zaehlerText(), "1 falscher Ton, Note 1 von 4", "der Ton kommt nach dem Nachklang");
});

test("die Erkennung hört nur in diesem Schritt anders und wird beim Verlassen zurückgestellt", () => {
  const s = seite();
  assert.equal(s.tft.aktiv(), true);
  s.tft.angleichen();
  assert.equal(s.was.verbunden, 1);
  assert.deepEqual(s.tft.optionen(0.002), { noise: 0.002, deckel: 0.008, fluss: true, akkorde: true });
  s.tft.angleichen();
  assert.equal(s.was.verbunden, 1, "schon passend angeschlossen");
  for (const lage of [{ frei: true }, { frei: false, schritt: { id: "lage0-langsam", aufnahme: true } }]) {
    Object.assign(s.was.lage, lage);
    assert.equal(s.tft.aktiv(), false);
    assert.equal(s.tft.optionen(0.002), null);
    Object.assign(s.was.lage, { frei: false, schritt: SCHRITT });
    s.tft.angleichen();
  }
  s.was.da = false;
  s.was.lage.frei = true;
  const vorher = s.was.verbunden;
  s.tft.angleichen();
  assert.equal(s.was.verbunden, vorher, "ohne offenes Mikrofon gibt es nichts anzuschließen");
});

test("Mikrofonausfall: Hinweis, Stelle und Zähler bleiben; wieder da: Hinweis weg, es geht dort weiter", () => {
  const s = seite();
  s.tft.beginnen();
  let t = spiele(s, [48, 53]);
  assert.equal(s.zaehlerText(), "1 falscher Ton, Note 2 von 4");
  s.tft.mikro("verloren");
  assert.deepEqual([s.ergebnis.hidden, s.ergebnis.textContent, s.ergebnis.className], [false, AUSFALL, "zusammenfassung bad"]);
  assert.equal(s.tft.hoert(), true);
  assert.equal(s.zaehlerText(), "1 falscher Ton, Note 2 von 4");
  s.tft.mikro("wieder");
  assert.equal(s.ergebnis.hidden, true);
  spiele(s, [52], t + 2);
  assert.equal(s.zaehlerText(), "0 falsche Töne, Note 3 von 4");
});

test("Mikrofon aufgegeben: das Zuhören endet mit Hinweis, nichts wird eingetragen; danach fängt man neu an", () => {
  const s = seite();
  s.tft.beginnen();
  spiele(s, [48]);
  s.tft.mikro("verloren");
  s.tft.mikro("aufgegeben");
  s.tft.mikro("zu");
  assert.deepEqual([s.tft.hoert(), s.was.geschafft, s.zaehler.hidden, s.ergebnis.hidden, s.ergebnis.textContent], [false, 0, true, false, AUFGEGEBEN]);
  s.tft.beginnen();
  assert.equal(s.ergebnis.hidden, true);
  assert.equal(s.zaehlerText(), "0 falsche Töne, Note 1 von 4");
});

test("wer während des Ausfalls aufhört, behält keinen Hinweis; ohne Zuhören melden sich die Ereignisse nicht", () => {
  const s = seite();
  s.tft.mikro("verloren");
  s.tft.mikro("aufgegeben");
  assert.equal(s.ergebnis.hidden, true);
  s.tft.beginnen();
  s.tft.mikro("verloren");
  s.tft.beenden("Taste");
  assert.equal(s.ergebnis.hidden, true);
});

test("viewer.js: Mikrofonereignisse gehen an „Ton für Ton“; Pedal C setzt nur bei offenem Mikrofon zurück, sonst startet es neu", () => {
  const v = fs.readFileSync(new URL("../docs/viewer/viewer.js", import.meta.url), "utf8");
  const teil = (von, bis) => v.slice(v.indexOf(von), v.indexOf(bis));
  assert.match(teil("function mikroAnlegen", "async function mikroWarten"), /tft\.mikro\(art\)/);
  assert.match(teil("function neustart", "// Ohne Stimme gibt es keinen Lernpfad"), /if \(tft\.hoert\(\) && V\.mik && V\.mik\.offen\) \{ tft\.zuruecksetzen\(\)/);
});
