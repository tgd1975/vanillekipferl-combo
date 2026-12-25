// „Zu spät“ statt falscher Ton (Konzept trainer.md, Abschnitt 6.3): wer richtig, aber zu spät oder zu früh spielt, liest „zu spät“
// bzw. „zu früh“ – auch wenn schon die nächste Note dran wäre; bei gleichmäßigem Versatz nennt die Zusammenfassung die
// Verzögerung. Künstliche Aufnahmen (tests/klang.mjs) mit erfundenen Tonfolgen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { bewerte, versatzText, rauschdeckel, flussFuer } from "../docs/js/bewertung.js";
import { versatzZeile } from "../docs/js/protokoll.js";
import { render, klangFuer, zufall } from "./klang.mjs";

const SR = 48000, SPW = 3.76;          // Achtel dauern 0,47 s
const saiten = [[1, "e", 64], [2, "h", 59], [3, "G", 55], [4, "D", 50], [5, "A", 45], [6, "E", 40]].map(([n, name, m]) => ({ n, name, m }));
// Folge mit gleichen Tönen hintereinander (dort ist die Zuordnung am schwersten) und Sprüngen; 16 Achtel
const FOLGE = [60, 60, 60, 62, 60, 59, 64, 64, 62, 65, 67, 67, 62, 60, 59, 57];

function stimme(kind, ms = FOLGE, d = 0.125) {
  const notes = ms.map((m, i) => (kind === "shaker" ? { t: i * d, d, m: 60 } : { t: i * d, d, m, s: 2, f: 1, hole: 4 }));
  return { id: "x", name: "X", kind, role: "melodie", notes, strings: kind === "fretted" ? saiten : undefined,
    holes: kind === "harmonica" ? [] : undefined };
}

/* Spielen: versatz (s) für alle Töne, je Note: weg, spaet (s zusätzlich), halbtoene. Aufgenommen wird wie im Viewer bis eine
 * Sekunde nach dem Ende; `bis` schneidet die Aufnahme früher ab (Live-Auswertung). */
function aufnehmen(part, { versatz = 0, fehler = {}, jitter = 0.015, seed = 3 } = {}) {
  const rnd = zufall(seed), ev = [], ende = Math.max(...part.notes.map((n) => n.t + n.d)) * SPW;
  part.notes.forEach((n, i) => {
    const f = fehler[i] || {};
    if (f.weg) return;
    const t = 1 + n.t * SPW + versatz + (f.spaet || 0) + (rnd() * 2 - 1) * jitter;
    ev.push({ t, d: n.d * SPW * 0.9 - (f.spaet || 0) * 0.5, m: n.m + (f.halbtoene || 0), klang: klangFuer(part) });
  });
  const s = render(ev, { sr: SR, dauer: 1 + ende + 1 });
  const a = new Analysator({ sr: SR, range: rangeFor(part) });
  a.setNoise(0.0008); a.deckel = rauschdeckel(part, 0.0008); a.fluss = flussFuer(part);
  for (let i = 0; i < s.length; i += 1024) a.feed(s.subarray(i, i + 1024), i / SR);
  return { frames: a.frames, ende };
}
const werten = (part, frames, to) => bewerte(part, frames, { spw: SPW, zuSong: (t) => (t - 1) / SPW, ...(to === undefined ? {} : { to }) });
const lauf = (part, opt) => werten(part, aufnehmen(part, opt).frames);
const urteile = (r) => r.noten.map((x) => x.urteil);
const alle = (part, u) => part.notes.map(() => u);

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
    const satz = versatzText(r.versatz, "fretted", 0, true);
    assert.match(satz, /^Deine Töne kamen fast alle rund \d+0 ms zu spät – wahrscheinlich stimmt die eingestellte Verzögerung nicht \(0 ms, gemessen\)\.$/);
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
