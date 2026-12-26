// „Zu spät“ statt falscher Ton (Konzept trainer.md, Abschnitt 6.3): wer richtig, aber zu spät oder zu früh spielt, liest „zu spät“
// bzw. „zu früh“ – auch wenn schon die nächste Note dran wäre; bei gleichmäßigem Versatz nennt die Zusammenfassung die
// Verzögerung. Künstliche Aufnahmen (tests/klang.mjs) mit erfundenen Tonfolgen.
// Hier die erfundenen Tonfolgen; „Stille Nacht“ in zu-spaet-stille-nacht und zu-spaet-ausgelassen-1/-2, Gemeinsames in zu-spaet-helfer.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { versatzText } from "../docs/js/bewertung.js";
import { versatzZeile } from "../docs/js/protokoll.js";
import { SPW, FOLGE, stimme, aufnehmen, werten, lauf, urteile, alle } from "./zu-spaet-helfer.mjs";

for (const kind of ["fretted", "voice", "harmonica", "shaker", "keys"]) {
  test(`${kind}: ohne Versatz alles getroffen, kein Hinweis`, () => {
    const part = stimme(kind), r = lauf(part);
    assert.deepEqual(urteile(r), alle(part, "ok"));
    assert.equal(r.verschoben, 0);
    assert.equal(versatzText(r.versatz, kind, 80, true), null);
  });
}

for (const v of [0.35, 0.45, 0.6, 0.9]) {
  test(`Saiten, alles ${v} s zu spät: jede Note „zu spät“, mit dem gemessenen Versatz`, () => {
    const part = stimme("fretted"), r = lauf(part, { versatz: v });
    assert.deepEqual(urteile(r), alle(part, "spaet"), r.noten.map((x) => x.hinweis).join(" | "));
    assert.ok(Math.abs(r.versatz.median - v) < 0.04, `Median ${r.versatz.median}`);
    assert.equal(r.versatz.gleichmaessig, true);
    const satz = versatzText(r.versatz, "fretted", 60, true);
    assert.match(satz, /^Deine Töne kamen fast alle rund \d+0 ms zu spät – wahrscheinlich stimmt die eingestellte Verzögerung nicht \(60 ms, gemessen\)\.$/);
    assert.match(versatzZeile(r.versatz, r.verschoben), /^Versatz: Median \+\d+ ms, Streuung \d+ ms, \d+ Einsätze, gleichmäßig ja/);
  });
}

for (const [kind, v] of [["voice", 0.45], ["voice", 0.9], ["harmonica", 0.6], ["keys", 0.6], ["shaker", 0.6]]) {
  test(`${kind}, alles ${v} s zu spät: keine Note „falsch“ oder „fehlt“, Hinweis mit Versatz`, () => {
    // Gesang und Mundharmonika in Vierteln: dort ist der Ton länger als sein Einschwingen
    const part = stimme(kind, FOLGE, kind === "voice" || kind === "harmonica" ? 0.25 : 0.125), r = lauf(part, { versatz: v });
    assert.deepEqual(urteile(r), alle(part, "spaet"), r.noten.map((x) => x.hinweis).join(" | "));
    assert.ok(Math.abs(r.versatz.median - v) < 0.08, `Median ${r.versatz.median}`);
    assert.equal(r.versatz.gleichmaessig, true);
  });
}

test("alles 0,6 s zu früh: jede Note „zu früh“", () => {
  const part = stimme("fretted"), r = lauf(part, { versatz: -0.6 });
  assert.deepEqual(urteile(r), alle(part, "frueh"), r.noten.map((x) => x.hinweis).join(" | "));
  assert.match(versatzText(r.versatz, "fretted", 40, false), /zu früh .* \(40 ms, geschätzt\)\.$/);
});

test("lauter gleiche Töne, alles 0,6 s zu spät: „zu spät“, nicht „fehlt“ am Anfang", () => {
  const part = stimme("fretted", new Array(10).fill(60)), r = lauf(part, { versatz: 0.6 });
  assert.deepEqual(urteile(r), alle(part, "spaet"), r.noten.map((x) => x.hinweis).join(" | "));
});

for (const v of [0.45, 0.9]) {
  test(`neben ${v} s Versatz bleibt der falsche Ton falsch und der ausgelassene fehlt`, () => {
    const part = stimme("fretted"), r = lauf(part, { versatz: v, fehler: { 6: { halbtoene: 2 }, 11: { weg: true } } });
    const soll = alle(part, "spaet"); soll[6] = "falsch"; soll[11] = "fehlt";
    assert.deepEqual(urteile(r), soll, r.noten.map((x) => x.hinweis).join(" | "));
  });
}

test("ohne Versatz: falscher und ausgelassener Ton wie bisher, kein Hinweis", () => {
  const part = stimme("fretted"), r = lauf(part, { fehler: { 6: { halbtoene: 2 }, 11: { weg: true } } });
  const soll = alle(part, "ok"); soll[6] = "falsch"; soll[11] = "fehlt";
  assert.deepEqual(urteile(r), soll, r.noten.map((x) => x.hinweis).join(" | "));
  assert.equal(r.verschoben, 0);
});

// Achtel: bis 0,36 s (danach folgt der nächste Ton zu dicht, um zwei Töne zu hören); Viertel: weit über das Fenster der Note hinaus
for (const [i, spaet, d] of [[8, 0.36, 0.125], [8, 0.45, 0.25], [9, 0.6, 0.25], [3, 0.7, 0.25]]) {
  test(`ein einzelner Ton (Note ${i + 1}) ${spaet} s zu spät: nur er heißt „zu spät“`, () => {
    const part = stimme("fretted", FOLGE, d), r = lauf(part, { fehler: { [i]: { spaet } } });
    const soll = alle(part, "ok"); soll[i] = "spaet";
    assert.deepEqual(urteile(r), soll, r.noten.map((x) => x.hinweis).join(" | "));
    assert.equal(r.verschoben, 0);
    assert.equal(r.versatz.gleichmaessig, false);
  });
}

test("zwei Töne hintereinander zu spät (der erste erst zur Zeit des zweiten): beide „zu spät“", () => {
  const part = stimme("fretted"), r = lauf(part, { fehler: { 9: { spaet: 0.45 }, 10: { spaet: 0.25 } } });
  const soll = alle(part, "ok"); soll[9] = "spaet"; soll[10] = "spaet";
  assert.deepEqual(urteile(r), soll, r.noten.map((x) => x.hinweis).join(" | "));
});

test("schwankendes Spiel: kein Hinweis auf die Verzögerung", () => {
  const part = stimme("fretted");
  const fehler = Object.fromEntries(part.notes.map((n, i) => [i, { spaet: [0, 0.22, -0.1, 0.05, 0.25, -0.08, 0.15, 0][i % 8] }]));
  const r = lauf(part, { fehler });
  assert.equal(r.versatz.gleichmaessig, false);
  assert.equal(versatzText(r.versatz, "fretted", 80, true), null);
});

test("zu wenige Töne: kein Hinweis", () => {
  const part = stimme("fretted", [60, 62, 64, 65, 67], 0.25), r = lauf(part, { versatz: 0.2 });
  assert.equal(r.versatz.gleichmaessig, false);
});

// Live-Auswertung: die Aufnahme wächst, bewertet wird bis zur aktuellen Stelle. Ein Urteil, das einmal feststeht (die Note ist
// seit 1,5 s vorbei), darf nicht hin und her springen.
for (const v of [0, 0.45, 0.9]) {
  test(`live mit ${v} s Versatz: kein Flackern`, () => {
    const part = stimme("fretted"), { frames, ende } = aufnehmen(part, { versatz: v });
    const wechsel = part.notes.map(() => []);
    for (let jetzt = 0.2; jetzt <= ende + 1; jetzt += 0.1) {
      const r = werten(part, frames.filter((f) => f.t <= 1 + jetzt), Math.min(jetzt, ende) / SPW);
      r.noten.forEach((x, i) => {
        if (jetzt < part.notes[i].t * SPW + v + 0.5) return;
        if (wechsel[i][wechsel[i].length - 1] !== x.urteil) wechsel[i].push(x.urteil);
      });
    }
    wechsel.forEach((w, i) => assert.ok(w.length <= 2 && w[w.length - 1] === (v ? "spaet" : "ok"), `Note ${i + 1}: ${w.join(" → ")}`));
  });
}
