// Griffhilfe der Lagenübungen: tools/lied.py liest die Griffzeilen aus notensatz.ly, prüft sie und gibt je Lage die Spalte ins
// JSON; docs/lagen/brett.js zeigt auch eine Streckung über die Lage hinaus. Die Griffzeilen hier sind erfunden.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { brettSvg, geometrie } from "../docs/lagen/brett.js";

const WURZEL = new URL("..", import.meta.url).pathname;
const GITARRE = [64, 59, 55, 50, 45, 40];
const zeile = (ton, werte) => `  \\griffzeile \\score { \\new Staff { \\clef "treble_8" c4 } \\griffLayout } "${ton}" ${werte.split(" ").map((w) => `"${w}"`).join(" ")}\n`;
// Ton, dann Saite Bund Finger je Lage: 0., II., V., VII.
const FIS = "4 4 4 4 4 3 5 9 4 5 9 3", H = "2 0 0 3 4 3 4 9 4 4 9 3", CIS = "2 2 2 2 2 1 3 6 2 4 11 4";
const SATZ = "#(define-markup-command (griffzeile layout props note ton) (markup? string?) #f)\n% \\griffzeile im Kommentar\n" +
  zeile("fis", FIS) + zeile("h", H) + zeile("cis′", CIS);

function py(code, ...angaben) {
  const r = spawnSync("python3", ["-c", `import json, sys; sys.path.insert(0, 'tools'); import lied\n${code}`, ...angaben], { cwd: WURZEL, encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  return { ok: r.status === 0, wert: r.status === 0 ? JSON.parse(r.stdout) : null, fehler: r.stderr };
}
const lesen = (satz) => py("print(json.dumps(lied.griffzeilen(sys.argv[1])))", satz);
const bauen = (satz, kennung, toene) => py("print(json.dumps(lied.griffe_fuer(lied.griffzeilen(sys.argv[1]), json.loads(sys.argv[2]), [{'m': m} for m in json.loads(sys.argv[3])])))",
  satz, JSON.stringify({ kennung, name: `Gitarre ${kennung}`, saiten: GITARRE }), JSON.stringify(toene));

test("Griffzeilen lesen: Ton klingend und je Lage Saite, Bund, Finger; Kommentare und die Definition zählen nicht", () => {
  const r = lesen(SATZ);
  assert.ok(r.ok, r.fehler);
  assert.deepEqual(r.wert.map((z) => [z.name, z.m]), [["fis", 54], ["h", 59], ["cis′", 61]]);
  assert.deepEqual(r.wert[1].griffe, [[2, 0, 0], [3, 4, 3], [4, 9, 4], [4, 9, 3]]);
  assert.deepEqual(lesen("\\bookpart { \\score { c' } }").wert, [], "ohne Griffzeilen bleibt die Liste leer");
});

test("je Lage die eigene Spalte, tiefster Ton zuerst; die Reihenfolge der Töne in den Noten ist egal", () => {
  const r = bauen(SATZ, "lage2", [61, 54, 59, 54]);
  assert.ok(r.ok, r.fehler);
  assert.deepEqual(r.wert, [{ m: 54, s: 4, f: 4, finger: 3 }, { m: 59, s: 3, f: 4, finger: 3 }, { m: 61, s: 2, f: 2, finger: 1 }]);
});

test("der Bau bricht ab, wo Saite und Bund nicht den Ton samt Oktave ergeben oder die Töne nicht die der Stimme sind", () => {
  const falsch = (satz, toene, muster) => { const r = bauen(satz, "lage0", toene); assert.equal(r.ok, false); assert.match(r.fehler, muster); };
  falsch(SATZ.replace('"h" "2" "0"', '"h" "2" "1"'), [54, 59, 61], /Ton h: Saite 2 Bund 1 ergibt c′, nicht h/);
  falsch(SATZ.replace('"cis′"', '"cis"'), [54, 59, 61], /Ton cis: Saite 2 Bund 2 ergibt cis′, nicht cis/);
  falsch(SATZ, [54, 59], /nicht in den Noten: cis′/);
  falsch(SATZ, [54, 57, 59, 61], /es fehlt: a/);
  falsch(SATZ + zeile("h", H), [54, 59, 61], /doppelt: h/);
  falsch(SATZ.replace('"h" "2" "0" "0"', '"h" "7" "0" "0"'), [54, 59, 61], /Saite 7 gibt es nicht/);
  falsch(SATZ.replace('"h" "2" "0" "0"', '"h" "2" "0" "5"'), [54, 59, 61], /Finger 5 gibt es nicht/);
});

test("außer in der 0. Lage wird jeder Ton gegriffen: Bund 0 in der Griffhilfe oder in den Noten bricht den Bau ab", () => {
  const leer = SATZ.replace('"3" "4" "3"', '"2" "0" "0"');   // h in der II. Lage auf die leere H-Saite
  assert.equal(bauen(leer, "lage0", [54, 59, 61]).ok, true, "in der 0. Lage darf sie sein");
  const r = bauen(leer, "lage2", [54, 59, 61]);
  assert.equal(r.ok, false);
  assert.match(r.fehler, /Ton h: Saite 2 Bund 0 ist eine leere Saite/);
  // ohne Griffhilfe (höchste mögliche Saite) und aus den Angaben in noten.ly
  const frets = (kennung, griffe) => py("st = {'kennung': sys.argv[1], 'name': 'Gitarre ' + sys.argv[1], 'saiten': [64, 59, 55, 50, 45, 40], 'bund_in_noten': False}\n" +
    "noten = [{'m': 59, 't': 0.0}]\nlied.assign_frets(st, noten, '', {'pickup': 0.0, 'barLength': 1.0}, json.loads(sys.argv[2]))\nprint(json.dumps(noten[0]))", kennung, JSON.stringify(griffe));
  assert.deepEqual(frets("lage0", null).wert, { m: 59, t: 0, s: 2, f: 0 });
  const o = frets("lage5", null);
  assert.equal(o.ok, false);
  assert.match(o.fehler, /leere Saite \(2\. Saite, Bund 0\)/);
  assert.deepEqual(frets("lage5", [{ m: 59, s: 3, f: 4, finger: 3 }]).wert, { m: 59, t: 0, s: 3, f: 4 }, "Saite und Bund aus der Griffhilfe der Lage");
});

test("eine unlesbare Griffzeile wird gemeldet, nicht übergangen", () => {
  for (const satz of [zeile("h", "2 0 0 3 4 3 4 9 4"), zeile("h", `${H} 1`), '  \\griffzeile "h" "1"\n', zeile("h", H.replace("9", "x")), zeile("hh", H)]) {
    const r = lesen(SATZ + satz);
    assert.equal(r.ok, false, satz);
    assert.match(r.fehler, /Griffzeile 4/);
  }
});

test("Griffbrett: ohne `weit` bleibt der Ausschnitt der Lage, mit einer Streckung kommt die Spalte dazu", () => {
  const spalten = (lage, weit) => geometrie({ breite: 400, lage, zeile: 28, saiten: 6, weit }).spalten;
  assert.equal(spalten(0, []), 5);
  assert.equal(spalten(2, []), 4);
  assert.equal(spalten(0, [0, 3, 5]), 6, "0. Lage mit Bund 5");
  assert.equal(spalten(2, [0, 3]), 6, "leere Saite in der II. Lage: ab dem Sattel");
  assert.equal(spalten(5, [5, 8]), 4);
  const marken = new Map([["1.5", { art: "merk", text: "x" }]]);
  const ohne = brettSvg({ lage: 0, breite: 400, zeile: 28, marken }), mit = brettSvg({ lage: 0, breite: 400, zeile: 28, marken, weit: [5] });
  assert.doesNotMatch(ohne, /data-bund="5"/);
  assert.match(mit, /data-saite="1" data-bund="5"/);
  assert.match(mit, />x<\/text>/);
});

test("die Farben des Griffbretts auf der Übungsseite sind die des Lagentrainers", () => {
  const farben = (datei) => [...readFileSync(new URL(datei, import.meta.url), "utf8").matchAll(/--(saite|bund|nut|einlage): *(#[0-9a-f]{6})/g)].map((m) => `${m[1]} ${m[2]}`).sort();
  assert.deepEqual(farben("../docs/viewer/lagenhilfe.css"), farben("../docs/lagen/lagen.css"));
});
