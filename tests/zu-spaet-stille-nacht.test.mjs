// „Zu spät“ an den echten Stimmen von „Stille Nacht“ (siehe zu-spaet.test.mjs): alles oder ein Teil verspätet, ausgelassene
// Töne daneben, live kein Flackern.
import { test } from "node:test";
import assert from "node:assert/strict";
import { versatzText } from "../docs/js/bewertung.js";
import { aufnehmen, werten, urteile, alle, snStimme, snSpw, snLauf, sagt } from "./zu-spaet-helfer.mjs";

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
