// Lernpfad: Voreinstellung ohne Kopfhörer, Teile mit Überlappung, alter Stand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mitKopfhoerern, schritte, stand, eintragen, TEILE_STAND } from "../docs/js/kurs.js";

const song = JSON.parse(readFileSync(new URL("../docs/songs/stille-nacht.json", import.meta.url)));
const part = (id) => song.parts.find((p) => p.id === id);

test("Kopfhörer: nur ein ausdrückliches Ja zählt, unbekannt heißt ohne", () => {
  assert.equal(mitKopfhoerern({ headphones: true }), true);
  assert.equal(mitKopfhoerern({ headphones: false }), false);
  assert.equal(mitKopfhoerern({}), false);                    // kein Mikro-Check, nichts angehakt
  assert.equal(mitKopfhoerern({ latency: 0.1 }), false);
  assert.equal(mitKopfhoerern(null), false);
  assert.equal(mitKopfhoerern(undefined), false);
  assert.equal(mitKopfhoerern({ headphones: "ja" }), false);  // beschädigter Eintrag
});

test("Teile: drei Takte mit einem Takt Überlappung, der letzte endet mit dem Stück", () => {
  assert.deepEqual(song.phrases.map((p) => [p.from, p.to]), [[1, 3], [3, 5], [5, 7], [7, 9], [9, 11], [11, 12]]);
  // der Name ist der Text der Zeile, die im Teil beginnt (zwei Takte), nicht der überlappende Takt
  assert.equal(song.phrases[0].name, "Stille Nacht, heilige Nacht");
  assert.equal(song.phrases[1].name, "Alles schläft, einsam wacht");
  assert.ok(song.phrases.every((p) => p.name && !/\s$/.test(p.name)));
  assert.equal(song.phrases.at(-1).to * song.barLength, song.length);
});

test("Lernpfad: jede Stimme hat Teile mit Aufnahme, Bereiche liegen im Stück und überlappen", () => {
  for (const p of song.parts) {
    const s = schritte(song, p, []);
    const teile = s.filter((x) => /^teil\d+-langsam$/.test(x.id));
    assert.ok(teile.length >= 1, p.id);
    for (const t of teile) {
      assert.ok(t.from >= 0 && t.to <= song.length + 1e-6 && t.to > t.from, `${p.id} ${t.id}`);
      assert.ok(t.aufnahme);
    }
  }
  // ohne zusammengelegte Teile (Sopran) schließen die Teile lückenlos aneinander und überlappen um einen Takt
  const t = schritte(song, part("sopran"), []).filter((x) => /^teil\d+-langsam$/.test(x.id));
  assert.equal(t.length, 6);
  for (let i = 1; i < t.length; i++) assert.ok(Math.abs(t[i].from - (t[i - 1].to - song.barLength)) < 1e-6, t[i].id);
  const sop = schritte(song, part("sopran"), []).find((x) => x.id === "teil1-langsam");
  assert.match(sop.titel, /\(T1–3\)/);
  assert.equal(sop.to - sop.from, 3 * song.barLength);
});

test("Alter Stand: Teile der Zweitakter-Zeit verfallen, der Rest bleibt, nichts stürzt ab", () => {
  const speicher = new Map();
  globalThis.localStorage = { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, v) };
  const p = part("sopran"), key = `vk.kurs.${song.id}.${p.id}`;
  speicher.set(key, JSON.stringify({ n: 15, schritte: {
    anhoeren: { geuebt: true }, "teil1-langsam": { geuebt: true, mitMikro: true, best: 90, sterne: 3 },
    "teil6-tempo": { geuebt: true, mitMikro: true, best: 80, sterne: 2 }, auftritt: { geuebt: true, mitMikro: true, best: 70, sterne: 2 },
  } }));
  const st = stand(song, p);
  assert.deepEqual(Object.keys(st.schritte).sort(), ["anhoeren", "auftritt"]);
  assert.equal(st.teile, TEILE_STAND);
  // neu eintragen schreibt die Kennung mit, danach bleibt ein neues Ergebnis erhalten
  eintragen(song, p, { id: "teil1-langsam", aufnahme: true }, 85, 15);
  assert.ok(stand(song, p).schritte["teil1-langsam"].sterne >= 2);
  // kaputte Einträge
  for (const kaputt of ["{", "null", "[]", "42", '{"schritte":5}']) {
    speicher.set(key, kaputt);
    const s = stand(song, p);
    assert.equal(typeof s.schritte, "object", kaputt);
  }
  delete globalThis.localStorage;
});
