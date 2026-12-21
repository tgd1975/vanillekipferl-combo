// Was mitklingt (Konzept „Neues Stück“, Abschnitt 5.4): die Gruppen kommen aus der Rolle je Stimme im JSON, nicht aus
// den Kennungen `klavier` und `e-bass`; ein Stück ohne Begleitung und Bass lässt bei „im Tempo“ und „Zusammensetzen“
// das Metronom den Takt geben.
import test from "node:test";
import assert from "node:assert/strict";
import { spurenFuer } from "../docs/js/kurs.js";

const stimme = (id, role, extra = {}) => ({ id, name: id, kind: "voice", role, notes: [], ...extra });
const ohneBegleitung = { parts: [stimme("gesang", "uebrige"), stimme("gitarre", "uebrige", { kind: "fretted", alone: true }), stimme("ei", "uebrige", { kind: "shaker" })] };
const mitBegleitung = { parts: [stimme("gesang", "uebrige"), stimme("orgel", "begleitung"), stimme("tuba", "bass")] };

test("Sänger in einem Stück ohne Begleitung und Bass: im Tempo und Zusammensetzen gibt das Metronom den Takt", () => {
  const sing = ohneBegleitung.parts[0];
  for (const name of ["imTempo", "zusammen"]) assert.equal(spurenFuer(sing, name, ohneBegleitung).metro, true, name);
  // wo die eigene Stimme klingt oder der Auftritt läuft, bleibt das Metronom aus
  for (const name of ["anhoeren", "langsam", "frei", "auftritt"]) assert.equal(spurenFuer(sing, name, ohneBegleitung).metro, false, name);
});

test("Mit Begleitung oder Bass (egal, wie die Stimmen heißen) bleibt das Metronom für Sänger aus", () => {
  const sing = mitBegleitung.parts[0];
  const s = spurenFuer(sing, "imTempo", mitBegleitung);
  assert.equal(s.metro, false);
  assert.ok(s.begleitung > 0 && s.bass > 0);
});

test("Für sich übende Stimmen (`alone`) hören nur sich selbst, auch wenn das Stück Begleitung hat", () => {
  const solo = { ...mitBegleitung.parts[0], alone: true };
  const song = { parts: [solo, ...mitBegleitung.parts.slice(1)] };
  const s = spurenFuer(solo, "imTempo", song);
  assert.equal(s.begleitung + s.bass + s.andere, 0);
  assert.equal(s.metro, true);
});

test("Der Noten-Viewer ohne Stimme bekommt die Voreinstellung unverändert", () => {
  assert.deepEqual(spurenFuer(null, "frei", mitBegleitung), spurenFuer(null, "frei"));
});
