// „Zu spät“ statt falscher Ton (Konzept trainer.md, Abschnitt 6.3): wer richtig, aber zu spät oder zu früh spielt, liest „zu spät“
// bzw. „zu früh“ – auch wenn schon die nächste Note dran wäre; bei gleichmäßigem Versatz nennt die Zusammenfassung die
// Verzögerung. Künstliche Aufnahmen (tests/klang.mjs) mit erfundenen Tonfolgen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { bewerte, versatzText, rauschdeckel, flussFuer } from "../docs/js/bewertung.js";
import { versatzZeile } from "../docs/js/protokoll.js";
import { readFileSync } from "node:fs";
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
function aufnehmen(part, { versatz = 0, fehler = {}, jitter = 0.015, seed = 3, spw = SPW } = {}) {
  const rnd = zufall(seed), ev = [], ende = Math.max(...part.notes.map((n) => n.t + n.d)) * spw;
  part.notes.forEach((n, i) => {
    const f = fehler[i] || {};
    if (f.weg) return;
    const t = 1 + n.t * spw + versatz + (f.spaet || 0) + (rnd() * 2 - 1) * jitter;
    ev.push({ t, d: n.d * spw * 0.9 - (f.spaet || 0) * 0.5, m: n.m + (f.halbtoene || 0), klang: klangFuer(part) });
  });
  const s = render(ev, { sr: SR, dauer: 1 + ende + 1 });
  const a = new Analysator({ sr: SR, range: rangeFor(part) });
  a.setNoise(0.0008); a.deckel = rauschdeckel(part, 0.0008); a.fluss = flussFuer(part);
  for (let i = 0; i < s.length; i += 1024) a.feed(s.subarray(i, i + 1024), i / SR);
  return { frames: a.frames, ende };
}
const werten = (part, frames, to, spw = SPW) => bewerte(part, frames, { spw, zuSong: (t) => (t - 1) / spw, ...(to === undefined ? {} : { to }) });
const lauf = (part, opt) => werten(part, aufnehmen(part, opt).frames, undefined, opt?.spw);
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

// ---------------------------------------------------------------- echte Stimmen von „Stille Nacht“ (frei): lange Noten, viele gleiche Töne
const SN = JSON.parse(readFileSync(new URL("../docs/songs/stille-nacht.json", import.meta.url)));
// die ersten drei Takte einer Stimme, bei Tempo 35 bzw. `tempo`
const snStimme = (id) => { const p = SN.parts.find((x) => x.id === id); return { ...p, notes: p.notes.filter((n) => n.t < 3) }; };
const snSpw = (tempo = 35) => 60 / tempo / SN.beatLength;
const snLauf = (part, fehler = {}, opt = {}) => lauf(part, { fehler, spw: snSpw(), jitter: 0, ...opt });
const sagt = (r) => r.noten.map((x, i) => `${i + 1}:${x.urteil}`).join(" ");

for (const [id, tempo, v] of [["bass", 35, 0.35], ["bass", 35, 0.45], ["alt2", 35, 0.35], ["alt2", 35, 0.45], ["bass", 50, 0.35], ["sopran", 35, 0.45]]) {
  test(`Stille Nacht ${id}, Tempo ${tempo}, alles ${v} s zu spät: jede Note „zu spät“, mit Hinweis`, () => {
    const part = snStimme(id), r = snLauf(part, {}, { versatz: v, spw: snSpw(tempo) });
    assert.deepEqual(urteile(r), alle(part, "spaet"), sagt(r));
    assert.ok(Math.abs(r.versatz.median - v) < 0.08, `Median ${r.versatz.median}`);
    assert.equal(r.versatz.gleichmaessig, true);
  });
}

// Nur ein Teil ist verspätet: kein Gesamtversatz, die pünktlichen Töne bleiben grün, kein Hinweis auf die Verzögerung. Die
// späten heißen „zu spät“, soweit sie einzeln zuzuordnen sind (nicht jeder: in kurzen oder gleichen Tönen geht es nicht)
const nurTeil = {
  "erste sechs im Takt, dann 0,55 s zu spät": (i) => (i < 6 ? 0 : 0.55),
  "erste drei im Takt, dann 0,5 s zu spät": (i) => (i < 3 ? 0 : 0.5),
  "allmählich bis 0,8 s zu spät": (i, n) => (0.8 * i) / (n - 1),
};
for (const id of ["bass", "sopran", "gitarre", "schuettelei"]) {
  for (const [name, wann] of Object.entries(nurTeil)) {
    test(`Stille Nacht ${id}, ${name}: pünktliche Töne bleiben richtig, späte „zu spät“, kein Hinweis`, () => {
      const part = snStimme(id), lag = part.notes.map((n, i) => wann(i, part.notes.length));
      const r = snLauf(part, Object.fromEntries(lag.map((spaet, i) => [i, { spaet }])));
      assert.equal(r.verschoben, 0, sagt(r));
      r.noten.forEach((x, i) => { if (lag[i] < 0.09) assert.equal(x.urteil, "ok", sagt(r)); });
      const spaete = r.noten.filter((x, i) => lag[i] > 0.35);
      assert.ok(spaete.filter((x) => x.urteil === "spaet").length >= 0.5 * spaete.length, sagt(r));
      assert.equal(versatzText(r.versatz, part.kind, 80, true), null);
    });
  }
}

// Im Takt gespielt, aber mit ausgelassenen und falschen Tönen: richtige bleiben richtig, ausgelassene fehlen, nichts wird verschoben
for (const id of ["bass", "alt2", "sopran", "gitarre", "klavier", "e-bass"]) {
  test(`Stille Nacht ${id}, im Takt mit je einem ausgelassenen Ton: nur er „fehlt“`, () => {
    const part = snStimme(id);
    for (let k = 0; k < part.notes.length; k += id === "klavier" || id === "e-bass" ? 2 : 1) {
      const r = snLauf(part, { [k]: { weg: true } });
      const soll = r.noten.map((x) => (x.n === part.notes[k] ? "fehlt" : "ok"));
      // Zweiklänge des Klaviers: dort kann der Nachbar denselben Anschlag liefern – nur „nicht zu spät“ ist gefragt
      if (id === "klavier") assert.ok(!urteile(r).includes("spaet") && !urteile(r).includes("frueh"), `ohne ${k + 1}: ${sagt(r)}`);
      else assert.deepEqual(urteile(r), soll, `ohne ${k + 1}: ${sagt(r)}`);
      assert.equal(r.verschoben, 0);
    }
  });
}

test("Stille Nacht Bass, Anfang mit ausgelassenen und falschen Tönen, Rest zu spät: kein Gesamtversatz", () => {
  const part = snStimme("bass"), fehler = { 0: { weg: true }, 1: { halbtoene: 2 }, 3: { weg: true }, 4: { halbtoene: -5 }, 5: { weg: true }, 12: { weg: true } };
  for (let i = 7; i < 12; i++) fehler[i] = { spaet: 0.5 };
  const r = snLauf(part, fehler);
  assert.equal(r.verschoben, 0, sagt(r));
  for (const i of [2, 6]) assert.equal(urteile(r)[i], "ok", sagt(r));
  for (const i of [0, 3, 5, 12]) assert.equal(urteile(r)[i], "fehlt", sagt(r));
  assert.ok([7, 8, 9, 10].every((i) => urteile(r)[i] === "spaet"), sagt(r));
});

// Ausgelassen bleibt „fehlt“, auch wenn daneben derselbe Ton erklingt (der Einschwinger des nächsten, ein Doppelanschlag)
for (const [id, weg, falsch] of [["bass", [5], [11]], ["sopran", [1, 5, 7, 11, 12], [2, 6]], ["klavier", [2, 3, 7, 17, 20], []],
  ["e-bass", [1, 9, 13, 17, 20], [18, 21]]]) {
  test(`Stille Nacht ${id}, im Takt, ${weg.length} Töne ausgelassen: keiner heißt „zu spät“ oder „zu früh“`, () => {
    const part = snStimme(id);
    const fehler = Object.fromEntries([...weg.map((i) => [i, { weg: true }]), ...falsch.map((i) => [i, { halbtoene: 3 }])]);
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = snLauf(part, fehler, { jitter: 0.07, seed });
      assert.equal(r.verschoben, 0, sagt(r));
      assert.ok(!urteile(r).includes("spaet") && !urteile(r).includes("frueh"), `Aufnahme ${seed}: ${sagt(r)}`);
    }
  });
}

// Live: nach dem Ende einer Note (samt einer Sekunde Nachlauf) ändert sich ihr Urteil nicht mehr
for (const [id, name, wann] of [
  ["bass", "halb im Takt, halb 0,55 s zu spät", (i) => (i < 6 ? 0 : 0.55)],
  ["bass", "allmählich zu spät", (i, n) => (0.8 * i) / (n - 1)],
  ["bass", "alles 0,45 s zu spät", () => 0.45],
  ["klavier", "alles 0,45 s zu spät", () => 0.45],
  ["e-bass", "allmählich zu spät", (i, n) => (0.8 * i) / (n - 1)],
  ["gitarre", "halb im Takt, halb 0,55 s zu spät", (i) => (i < 6 ? 0 : 0.55)],
]) {
  test(`live, Stille Nacht ${id}, ${name}: kein Flackern`, () => {
    const part = snStimme(id), spw = snSpw();
    const fehler = Object.fromEntries(part.notes.map((n, i) => [i, { spaet: wann(i, part.notes.length) }]));
    const { frames, ende } = aufnehmen(part, { fehler, spw, jitter: 0 });
    const wechsel = new Map();
    for (let jetzt = 0.5; jetzt <= ende + 1; jetzt += 0.2) {
      const r = werten(part, frames.filter((f) => f.t <= 1 + jetzt), Math.min(jetzt, ende) / spw, spw);
      r.noten.forEach((x, i) => {
        if ((x.n.t + x.n.d) * spw + 1.1 > jetzt) return;
        const w = wechsel.get(i) || [];
        if (w[w.length - 1] !== x.urteil) w.push(x.urteil);
        wechsel.set(i, w);
      });
    }
    for (const [i, w] of wechsel) assert.equal(w.length, 1, `Note ${i + 1}: ${w.join(" → ")}`);
  });
}
