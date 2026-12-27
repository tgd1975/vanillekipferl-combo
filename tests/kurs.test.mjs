// Lernpfad: Voreinstellung ohne Kopfhörer, Teile mit Überlappung, alter Stand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stuecke } from "./stuecke.mjs";
import { bereichAnfang, taktGrenze } from "../docs/js/uebung.js";
import { mitKopfhoerern, schritte, stand, standText, eintragen, geschafft, naechster, nachSchritt, zuerstLangsamText, gruppen, TEILE_STAND, AUFBAU, merkeAnzahl,
  eintraege, verweisText, stelleLabel, stellenName, davorText, anStelle, anzahlTeile, platz, vorSchritt, einTeil, uebernimmEinTeil,
  gleichText, blattVerweise, uebernimmVerweise, setzeFertig } from "../docs/js/kurs.js";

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

for (const s of stuecke) {
  test(`${s.id}: Lernpfad – jede Stimme hat Teile mit Aufnahme, Bereiche liegen im Stück`, () => {
    for (const p of s.parts) {
      const teile = schritte(s, p).filter((x) => /^teil\d+-langsam$/.test(x.id));
      assert.ok(einTeil(s) ? teile.length === 0 : teile.length >= 1, p.id);
      for (const t of teile) {
        assert.ok(t.from >= 0 && t.to <= s.length + 1e-6 && t.to > t.from, `${p.id} ${t.id}`);
        assert.ok(t.aufnahme);
      }
    }
  });
}

test("Stille Nacht: Teile überlappen um einen Takt und schließen lückenlos aneinander", () => {
  // ohne zusammengelegte Teile (Sopran) schließen die Teile lückenlos aneinander und überlappen um einen Takt
  const t = schritte(song, part("sopran")).filter((x) => /^teil\d+-langsam$/.test(x.id));
  assert.equal(t.length, 6);
  for (let i = 1; i < t.length; i++) assert.ok(Math.abs(t[i].from - (t[i - 1].to - song.barLength)) < 1e-6, t[i].id);
  const sop = schritte(song, part("sopran")).find((x) => x.id === "teil1-langsam");
  assert.match(sop.titel, /\(T1–3\)/);
  assert.equal(sop.to - sop.from, 3 * song.barLength);
});

test("Lernpfad: „Ganzes Stück“ langsam (letzter langsamer Schritt) und im Tempo (letzter Schritt), mit Aufnahme über das ganze Stück; kein „Auftritt“", () => {
  for (const p of song.parts) {
    const liste = schritte(song, p);
    assert.ok(!liste.some((x) => x.id === "auftritt" || x.abschnitt === "Auftritt"), p.id);
    const a = liste.filter((x) => x.abschnitt === "Langsam").at(-1), b = liste.at(-1);
    assert.deepEqual([a.id, b.id], ["ganz-langsam", "ganz-tempo"], p.id);
    for (const s of [a, b]) {
      assert.ok(s.aufnahme && s.from === 0 && Math.abs(s.to - song.length) < 1e-9, `${p.id} ${s.id}`);
    }
    assert.equal(a.tempo, 0.7); assert.equal(a.spuren, "langsam");
    assert.equal(b.tempo, 1); assert.equal(b.spuren, "zusammen");
  }
});

// Reihenfolge (2026-12-25): „zuerst muss das ganze Stück in langsam sitzen, bevor wir es auf schneller probieren“ –
// beide Durchgänge haben denselben Aufbau: Teile, Zusammensetz-Gruppen, ganzes Stück
const nummern = (n) => Array.from({ length: n }, (_, i) => i + 1);

for (const s of stuecke) {
  test(`${s.id}: Lernpfad – erst alles langsam, dann alles im Tempo, beide Male Teile, Gruppen, ganzes Stück`, () => {
    for (const p of s.parts) {
      const liste = schritte(s, p), ids = liste.map((x) => x.id);
      const n = ids.filter((x) => /^teil\d+-langsam$/.test(x)).length, g = ids.filter((x) => /^zusammen\d+-langsam$/.test(x)).length;
      const durchgang = (art) => [...nummern(n).map((i) => `teil${i}-${art}`), ...nummern(g).map((i) => `zusammen${i}-${art}`), `ganz-${art}`];
      assert.deepEqual(ids, ["anhoeren", ...durchgang("langsam"), ...durchgang("tempo")], p.id);
      assert.deepEqual(liste.map((x) => x.abschnitt), ["Kennenlernen", ...Array(n + g + 1).fill("Langsam"), ...Array(n + g + 1).fill("Im Tempo")], p.id);
      for (const x of liste.slice(1)) {
        assert.equal(x.tempo, x.abschnitt === "Langsam" ? 0.7 : 1, `${p.id} ${x.id}`);
        assert.ok(x.aufnahme, `${p.id} ${x.id}`);
      }
      // beide Durchgänge: dieselben Bereiche in derselben Reihenfolge
      const bereiche = (art) => liste.filter((x) => x.id.endsWith(`-${art}`)).map((x) => [x.from, x.to]);
      assert.deepEqual(bereiche("tempo"), bereiche("langsam"), p.id);
      assert.equal(g > 0, s.phrases.length > 3, `${p.id}: Gruppen ab vier Teilen`);
    }
  });

  test(`${s.id}: Lernpfad – jede Zusammensetz-Gruppe liegt im Stück, ist länger als jeder ihrer Teile und nicht das ganze Stück`, () => {
    for (const p of s.parts) {
      const liste = schritte(s, p), teile = liste.filter((x) => /^teil\d+-langsam$/.test(x.id));
      for (const g of liste.filter((x) => /^zusammen\d+-/.test(x.id))) {
        assert.ok(g.from >= 0 && g.to <= s.length + 1e-6, `${p.id} ${g.id}`);
        assert.ok(g.from > 1e-6 || g.to < s.length - 1e-6, `${p.id} ${g.id}: ganzes Stück`);
        // ihre Teile: die aus der Liste, die ganz in der Gruppe liegen; dazu alle Teile des Lieds in ihrem Bereich
        const innen = s.phrases.filter((ph) => bereichAnfang(s, ph.from) >= g.from - 1e-6 && taktGrenze(s, ph.to + 1) <= g.to + 1e-6);
        assert.equal(innen.length, 3, `${p.id} ${g.id}: drei Teile`);
        for (const ph of innen) assert.ok(g.to - g.from > taktGrenze(s, ph.to + 1) - bereichAnfang(s, ph.from) + 1e-6, `${p.id} ${g.id} länger als T${ph.from}–${ph.to}`);
        for (const t of teile.filter((t) => t.from >= g.from - 1e-6 && t.to <= g.to + 1e-6)) assert.ok(g.to - g.from > t.to - t.from, `${p.id} ${g.id} > ${t.id}`);
      }
    }
  });
}

test("Zusammensetzen: je drei Teile, die nächste Gruppe beginnt mit dem letzten der vorigen; ein Rest ergibt die letzten drei", () => {
  const eins = (n) => gruppen(n).map(([a, b]) => `${a + 1}–${b + 1}`);
  assert.deepEqual([1, 2, 3].map(eins), [[], [], []]);
  assert.deepEqual(eins(4), ["1–3", "2–4"]);
  assert.deepEqual(eins(5), ["1–3", "3–5"]);
  assert.deepEqual(eins(6), ["1–3", "3–5", "4–6"]);
  assert.deepEqual(eins(7), ["1–3", "3–5", "5–7"]);
  assert.deepEqual(eins(8), ["1–3", "3–5", "5–7", "6–8"]);
  for (let n = 4; n <= 12; n++) {
    const g = gruppen(n);
    assert.ok(g.every(([a, b]) => b - a === 2 && a >= 0 && b < n), String(n));
    assert.equal(g.at(-1)[1], n - 1, `${n}: endet beim letzten Teil`);
    for (let i = 1; i < g.length; i++) assert.ok(g[i][0] > g[i - 1][0] && g[i][0] <= g[i - 1][1], `${n}: ohne Lücke`);
  }
});

// Ein künstliches Lied aus `n` Teilen zu drei Takten (Überlappung ein Takt); `ton(takt)` ist die Note am Taktanfang
const kunst = (n, ton = (takt) => 60 + takt) => {
  const takte = 2 * n + 1;
  return {
    song: { id: "kunst", barLength: 1, beatLength: 0.25, pickup: 0, length: takte, parts: [],
      phrases: Array.from({ length: n }, (_, i) => ({ from: 2 * i + 1, to: 2 * i + 3, name: `Phrase ${i + 1}` })) },
    part: { id: "p", notes: Array.from({ length: takte }, (_, i) => ({ t: i, d: 1, m: ton(i + 1) })) },
  };
};

test("Zusammensetzen für 1 bis 8 Teile: Kennungen, Namen und Takte; bis drei Teile keine Gruppen", () => {
  const erwartet = { 1: [], 2: [], 3: [], 4: ["T1–7", "T3–9"], 5: ["T1–7", "T5–11"], 6: ["T1–7", "T5–11", "T7–13"],
    7: ["T1–7", "T5–11", "T9–15"], 8: ["T1–7", "T5–11", "T9–15", "T11–17"] };
  for (const [n, takte] of Object.entries(erwartet)) {
    const { song: k, part: p } = kunst(Number(n));
    const g = schritte(k, p).filter((x) => /^zusammen\d+-langsam$/.test(x.id));
    assert.deepEqual(g.map((x) => x.titel.match(/\((T\d+–\d+)\)/)[1]), takte, `${n} Teile`);
    assert.deepEqual(g.map((x) => x.id), takte.map((_, i) => `zusammen${i + 1}-langsam`), `${n} Teile`);
    const teilSchritte = Number(n) === 1 ? 0 : Number(n);   // ein einziger Teil ist das ganze Stück (einTeil): kein „Teil 1“
    assert.equal(schritte(k, p).length, 1 + 2 * (teilSchritte + takte.length + 1), `${n} Teile`);
  }
  const { song: k, part: p } = kunst(5), l = schritte(k, p);
  const a = l.find((x) => x.id === "zusammen1-langsam"), b = l.find((x) => x.id === "zusammen2-tempo");
  assert.deepEqual([a.titel, a.kurz, a.tempo, a.spuren, a.from, a.to], ["Zusammensetzen: Teile 1–3 (T1–7) – langsam", "Teile 1–3 langsam", 0.7, "langsam", 0, 7]);
  assert.deepEqual([b.titel, b.kurz, b.tempo, b.spuren, b.from, b.to], ["Zusammensetzen: Teile 3–5 (T5–11) – im Tempo", "Teile 3–5 im Tempo", 1, "zusammen", 4, 11]);
});

test("Zusammensetzen: eine Gruppe, die das ganze Stück abdeckt, entfällt", () => {
  const { song: k, part: p } = kunst(4);
  k.phrases[2] = { ...k.phrases[2], to: k.length };   // künstlich: Teil 3 reicht bis zum Schluss, die Gruppe 1–3 wäre alles
  const g = schritte(k, p).filter((x) => /^zusammen\d+-langsam$/.test(x.id));
  assert.deepEqual(g.map((x) => [x.id, x.kurz, x.from, x.to]), [["zusammen1-langsam", "Teile 2–4 langsam", 2, 9]]);
});

test("Zusammensetzen: notengleiche Gruppen werden zusammengelegt („gilt auch für“); sind Teile zusammengelegt, stehen die Takte da", () => {
  // Takte 1–7 und 5–11 gleich, die einzelnen Teile verschieden
  const { song: k, part: p } = kunst(5, (takt) => [60, 61, 62, 63, 60, 61, 62, 63, 60, 61, 62][takt - 1]);
  const l = schritte(k, p);
  const g = l.filter((x) => /^zusammen\d+-langsam$/.test(x.id));
  assert.equal(l.filter((x) => /^teil\d+-langsam$/.test(x.id)).length, 2, "hier sind auch Teile gleich");
  assert.deepEqual(g.map((x) => x.kurz), ["Takt 1–7 langsam"]);
  assert.equal(g[0].titel, "Zusammensetzen: Takt 1–7 (gilt auch für T5–11) – langsam");
  // verschiedene Gruppen, aber drei von fünf Teilen gleich: trotzdem Takte, denn „Teil 2“ der Liste ist nicht der zweite im Lied
  const toene = [60, 61, 60, 61, 60, 61, 60, 61, 60, 61, 70];
  const x = kunst(5, (takt) => toene[takt - 1]);
  const gx = schritte(x.song, x.part).filter((s) => /^zusammen\d+-langsam$/.test(s.id));
  assert.deepEqual(gx.map((s) => s.kurz), ["Takt 1–7 langsam", "Takt 5–11 langsam"], "Takte statt Nummern");
});

test("Stille Nacht: Sopran 21 Schritte, zusammengesetzt wird T1–7, T5–11, T7–12", () => {
  const l = schritte(song, part("sopran"));
  assert.equal(l.length, 21);
  assert.deepEqual(l.filter((x) => /^zusammen\d+-langsam$/.test(x.id)).map((x) => x.titel), [
    "Zusammensetzen: Teile 1–3 (T1–7) – langsam", "Zusammensetzen: Teile 3–5 (T5–11) – langsam", "Zusammensetzen: Teile 4–6 (T7–12) – langsam"]);
  assert.deepEqual(l.filter((x) => /^zusammen\d+-tempo$/.test(x.id)).map((x) => [x.from, x.to]),
    [[0, taktGrenze(song, 8)], [taktGrenze(song, 5), taktGrenze(song, 12)], [taktGrenze(song, 7), song.length]]);
});

test("Zusammengelegte Teile (Schüttelei): Takte statt falscher Teil-Nummern; Teile von Klavier und Sopran tragen Nummern", () => {
  const egg = schritte(song, part("schuettelei"));
  assert.deepEqual(egg.filter((x) => /^zusammen\d+-langsam$/.test(x.id)).map((x) => x.titel), [
    "Zusammensetzen: Takt 1–7 (gilt auch für T5–11) – langsam", "Zusammensetzen: Takt 7–12 – langsam"]);
  assert.deepEqual(egg.filter((x) => /^zusammen\d+-tempo$/.test(x.id)).map((x) => x.kurz), ["Takt 1–7 im Tempo", "Takt 7–12 im Tempo"]);
  assert.ok(egg.every((x) => !/Teile \d/.test(`${x.titel} ${x.kurz}`)));
  for (const id of ["klavier", "sopran"]) assert.equal(schritte(song, part(id)).find((x) => x.id === "zusammen1-langsam").kurz, "Teile 1–3 langsam", id);
});

const sopran = () => schritte(song, part("sopran"));
const OK = { geuebt: true, mitMikro: true, best: 85, sterne: 2 }, SCHWACH = { geuebt: true, mitMikro: true, best: 70, sterne: 1 };
const fertig = (...ids) => ({ schritte: Object.fromEntries(ids.map((id) => [id, OK])) });
const LANGSAM = ["teil1-langsam", "teil2-langsam", "teil3-langsam", "teil4-langsam", "teil5-langsam", "teil6-langsam",
  "zusammen1-langsam", "zusammen2-langsam", "zusammen3-langsam", "ganz-langsam"];
const weiter = (st, von) => { const l = sopran(); return nachSchritt(l, st, l.find((x) => x.id === von)).id; };

test("weiter ▶: solange ein langsamer Schritt offen ist, nur zu langsamen – danach, sonst davor, auch aus dem Tempo", () => {
  assert.equal(sopran().length, 21);
  assert.equal(weiter(fertig(), "anhoeren"), "teil1-langsam");
  assert.equal(weiter(fertig(), "teil1-langsam"), "teil2-langsam", "auch ohne den aktuellen geschafft zu haben");
  assert.equal(weiter(fertig("teil3-langsam", "teil4-langsam"), "teil2-langsam"), "teil5-langsam", "geschaffte werden übersprungen");
  assert.equal(weiter(fertig("teil3-langsam"), "ganz-langsam"), "teil1-langsam", "nach dem letzten: der erste offene davor");
  assert.equal(weiter(fertig("teil1-langsam"), "teil1-tempo"), "teil2-langsam", "aus einem Tempo-Schritt");
  assert.equal(weiter(fertig("teil1-langsam"), "zusammen2-tempo"), "teil2-langsam");
  assert.equal(weiter(fertig(...LANGSAM.slice(0, 6)), "teil6-langsam"), "zusammen1-langsam", "die Gruppen gehören zu „Langsam“");
  assert.equal(weiter(fertig(...LANGSAM.filter((x) => x !== "zusammen2-langsam")), "teil1-tempo"), "zusammen2-langsam");
  assert.equal(weiter(fertig(...LANGSAM.filter((x) => x !== "teil2-langsam")), "ganz-tempo"), "teil2-langsam", "auch vom letzten Schritt");
  // zu wenig Sterne: nicht geschafft
  assert.equal(weiter({ schritte: { ...fertig(...LANGSAM.slice(1)).schritte, "teil1-langsam": SCHWACH } }, "ganz-langsam"), "teil1-langsam");
});

test("weiter ▶: im einzigen noch offenen langsamen Schritt bleibt man; der Hinweis passt mit und ohne Mikrofon", () => {
  const alleBis = fertig(...LANGSAM.filter((x) => x !== "ganz-langsam"));
  const l = sopran(), a = l.find((x) => x.id === "ganz-langsam");
  assert.equal(nachSchritt(l, alleBis, a), a);
  assert.equal(nachSchritt(l, { schritte: { ...alleBis.schritte, "ganz-langsam": SCHWACH } }, a), a);
  assert.match(zuerstLangsamText(true), /^Zuerst langsam: Mit ★★ in diesem Schritt geht es im Tempo weiter\.$/);
  assert.match(zuerstLangsamText(false), /^Zuerst langsam: .*einmal ganz .*ab/);
  assert.ok(!zuerstLangsamText(false).includes("★"));
  // ohne Mikrofon zählt „geübt“ wie bisher: dann geht es ins Tempo
  const geuebt = { schritte: { ...alleBis.schritte, "ganz-langsam": { geuebt: true } } };
  assert.ok(geschafft(a, geuebt));
  assert.equal(nachSchritt(l, geuebt, a).id, "teil1-tempo");
});

test("weiter ▶: sind alle langsamen geschafft, wie bisher – nächster offener danach, sonst der folgende", () => {
  assert.equal(weiter(fertig(...LANGSAM), "ganz-langsam"), "teil1-tempo");
  assert.equal(weiter(fertig(...LANGSAM, "teil1-tempo", "teil2-tempo"), "teil3-langsam"), "teil3-tempo");
  assert.equal(weiter(fertig(...LANGSAM, "teil2-tempo"), "teil1-tempo"), "teil3-tempo");
  const alle = fertig(...sopran().map((x) => x.id));
  assert.equal(weiter(alle, "teil1-tempo"), "teil2-tempo");
  assert.equal(weiter(alle, "ganz-tempo"), "anhoeren", "nach dem letzten von vorn (nur der Knopf, nicht das Pedal)");
  assert.equal(weiter(fertig(...LANGSAM), "ganz-tempo"), "anhoeren");
  // ein offenes „Anhören“ sperrt nichts
  assert.equal(weiter(fertig(...LANGSAM), "teil6-tempo"), "zusammen1-tempo");
});

test("Vorhandener Stand mit „Zeile n“: Sterne bleiben, Zeilen verfallen, die alte Zahl der Schritte steht nicht mehr da", () => {
  const speicher = new Map();
  globalThis.localStorage = { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, v) };
  const p = part("sopran"), l = sopran(), key = `vk.kurs.${song.id}.sopran`;
  speicher.set(key, JSON.stringify({ n: 18, nTeile: 6, teile: TEILE_STAND,
    schritte: { anhoeren: { geuebt: true }, "teil1-langsam": OK, "teil1-tempo": OK, zeile1: OK, zeile2: OK, zeile12: OK, "ganz-tempo": OK } }));
  const st = stand(song, p);
  assert.equal(naechster(l, st).id, "teil2-langsam");
  assert.equal(st.schritte["teil1-tempo"].sterne, 2);
  assert.deepEqual(Object.keys(st.schritte).sort(), ["anhoeren", "ganz-tempo", "teil1-langsam", "teil1-tempo"]);
  assert.equal(st.nTeile, 6, "Abzeichen: die Zahl der Teile bleibt");
  // auf der Startseite kein „von 18“: die Zahl kommt wieder, sobald die Übungsseite offen war
  assert.equal(standText(song, p), "");
  merkeAnzahl(song, p, l.length, 6);
  assert.equal(JSON.parse(speicher.get(key)).n, 21);
  assert.equal(JSON.parse(speicher.get(key)).aufbau, AUFBAU);
  assert.equal(standText(song, p), "4 von 21 Schritten");
  // auch ein Eintrag aus einer Aufnahme schreibt Zahl und Stand mit
  speicher.set(key, JSON.stringify({ n: 18, teile: TEILE_STAND, schritte: { zeile1: OK } }));
  eintragen(song, p, l[1], 90, l.length);
  assert.equal(standText(song, p), "1 von 21 Schritten");
  delete globalThis.localStorage;
});

test("Von „Anhören“ mit „weiter ▶“ durch den ganzen Pfad: jeder Schritt einmal, der Reihe nach (so auch der Film, Szene 7)", () => {
  const l = sopran(), st = fertig("teil1-langsam", "anhoeren"), besucht = [];
  let s = l[0];
  for (;;) {
    s = nachSchritt(l, st, s);
    if (s.id === "ganz-tempo") break;
    assert.ok(!st.schritte[s.id], `${s.id} zweimal`);
    st.schritte[s.id] = OK; besucht.push(s.id);
  }
  assert.deepEqual(besucht, l.map((x) => x.id).slice(2, -1));
  assert.deepEqual(l.filter((x) => !geschafft(x, st)).map((x) => x.id), ["ganz-tempo"]);
});

test("Alter Stand: Teile der Zweitakter-Zeit und der entfallene Auftritt verfallen, der Rest bleibt, nichts stürzt ab", () => {
  const speicher = new Map();
  globalThis.localStorage = { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, v) };
  const p = part("sopran"), key = `vk.kurs.${song.id}.${p.id}`;
  speicher.set(key, JSON.stringify({ n: 15, schritte: {
    anhoeren: { geuebt: true }, "teil1-langsam": { geuebt: true, mitMikro: true, best: 90, sterne: 3 },
    "teil6-tempo": { geuebt: true, mitMikro: true, best: 80, sterne: 2 }, auftritt: { geuebt: true, mitMikro: true, best: 70, sterne: 2 },
  } }));
  const st = stand(song, p);
  assert.deepEqual(Object.keys(st.schritte).sort(), ["anhoeren"]);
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

// ---------------------------------------------------------------- „weiter üben“ (Konzept Layout, Stufe 4, E-2)
import { ZULETZT, merkeZuletzt, zuletzt, weiterKarte } from "../docs/js/kurs.js";

const speicherNeu = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test("vk.zuletzt: Stück, Stimme und Zeit werden gemerkt und wieder gelesen", () => {
  const sp = speicherNeu();
  assert.equal(zuletzt(sp), null, "ohne Eintrag keine Karte");
  merkeZuletzt(song, part("sopran"), sp, 1234);
  assert.deepEqual(JSON.parse(sp.m.get(ZULETZT)), { song: "stille-nacht", part: "sopran", t: 1234 });
  assert.deepEqual(zuletzt(sp), { song: "stille-nacht", part: "sopran", t: 1234 });
  merkeZuletzt(song, part("gitarre"), sp, 2000);                       // der letzte gewinnt
  assert.equal(zuletzt(sp).part, "gitarre");
  merkeZuletzt(song, null, sp, 3000);                                   // Übungsseite ohne Stimme merkt nichts
  assert.equal(zuletzt(sp).t, 2000);
  assert.equal(ZULETZT, "vk.zuletzt");
});

test("vk.zuletzt: beschädigter oder fremder Eintrag zählt als keiner, nichts stürzt ab", () => {
  for (const kaputt of ["{", "null", "[]", "42", '"x"', "{}", '{"song":"a"}', '{"song":"","part":"b"}', '{"song":1,"part":"b"}']) {
    const sp = speicherNeu(); sp.m.set(ZULETZT, kaputt);
    assert.equal(zuletzt(sp), null, kaputt);
  }
  const sp = speicherNeu(); sp.m.set(ZULETZT, '{"song":"a","part":"b"}');   // ohne Zeit: gilt, Zeit 0
  assert.deepEqual(zuletzt(sp), { song: "a", part: "b", t: 0 });
  assert.doesNotThrow(() => merkeZuletzt(song, part("sopran"), { setItem() { throw new Error("voll"); } }));
  assert.equal(zuletzt({ getItem() { throw new Error("gesperrt"); } }), null);
});

test("Karte „weiter üben“: Text aus Stimme, Stück und Stand wie auf den Kacheln; ohne Stück oder Stimme auf der Seite keine Karte", () => {
  const sp = speicherNeu();
  globalThis.localStorage = sp;
  const suche = (s, p) => (s === "stille-nacht" && p === "sopran" ? { stimme: "Sopran", stueck: "Stille Nacht" } : null);
  const z = { song: "stille-nacht", part: "sopran", t: 1 };
  // noch ohne Stand: nur Stimme und Stück
  let k = weiterKarte(z, suche);
  assert.equal(k.text, "Sopran · Stille Nacht");
  assert.equal(k.href, "viewer/?song=stille-nacht&part=sopran");
  // sieben von fünfzehn Schritten
  const st = { n: 15, aufbau: AUFBAU, teile: TEILE_STAND, schritte: {} };
  for (let i = 0; i < 7; i++) st.schritte["x" + i] = { geuebt: true };
  sp.setItem(`vk.kurs.stille-nacht.sopran`, JSON.stringify(st));
  assert.equal(weiterKarte(z, suche).text, "Sopran · Stille Nacht · 7 von 15 Schritten");
  assert.ok(weiterKarte(z, suche).text.endsWith(standText({ id: "stille-nacht" }, { id: "sopran" })));   // derselbe Text wie auf der Kachel
  st.fertig = true; sp.setItem(`vk.kurs.stille-nacht.sopran`, JSON.stringify(st));
  assert.equal(weiterKarte(z, suche).text, "Sopran · Stille Nacht · ✓ fertig");
  // Stück oder Stimme gibt es nicht mehr, kein Eintrag
  assert.equal(weiterKarte({ song: "weg", part: "sopran" }, suche), null);
  assert.equal(weiterKarte({ song: "stille-nacht", part: "weg" }, suche), null);
  assert.equal(weiterKarte(null, suche), null);
  // Kennungen mit Sonderzeichen landen sicher in der Adresse
  assert.equal(weiterKarte({ song: "a&b", part: "c d" }, () => ({ stimme: "X", stueck: "Y" })).href, "viewer/?song=a%26b&part=c%20d");
  delete globalThis.localStorage;
});

// ---------------------------------------------------------------- Verweise auf zusammengelegte Teile und Gruppen (2026-12-25)
// Meldung: „es fehlen zwischen teil 12 und teil 13 noch die takte 50, 51, 52“ – wo ein notengleicher Teil (oder eine
// notengleiche Zusammensetz-Gruppe) zusammengelegt ist, muss in der Schrittliste an seiner Stelle ein Verweis stehen.
const ART = { Langsam: "langsam", "Im Tempo": "tempo" };
const stelleDerTeile = (s) => (einTeil(s) ? [] : s.phrases.map((ph) => [bereichAnfang(s, ph.from), taktGrenze(s, ph.to + 1)]));   // einTeil: nur das ganze Stück
// die Zusammensetz-Gruppen des Lieds (ohne eine über das ganze Stück)
const stelleDerGruppen = (s) => gruppen(s.phrases.length).map(([a, b]) => [bereichAnfang(s, s.phrases[a].from), taktGrenze(s, s.phrases[b].to + 1)])
  .filter(([from, to]) => from > 1e-6 || to < s.length - 1e-6);
// Was in einem Abschnitt der Liste an Teilen bzw. Gruppen (`kennung`) steht, in deren Reihenfolge: { from, to, ziel, verweis }
const inDerListe = (liste, abschnitt, kennung) => {
  const passt = new RegExp(`^${kennung}\\d+-`);
  return eintraege(liste).filter((e) => e.abschnitt === abschnitt && passt.test(e.verweis ? e.verweis.ziel : e.schritt.id)).flatMap((e) =>
    e.verweis ? e.verweis.stellen.map((x) => ({ from: x.from, to: x.to, ziel: e.verweis.ziel, verweis: true }))
      : [{ from: e.schritt.from, to: e.schritt.to, ziel: e.schritt.id }]);
};
// Tonhöhe, Dauer und Lage im Bereich
const tonfolge = (p, x) => p.notes.filter((n) => n.t >= x.from - 1e-6 && n.t < x.to - 1e-6)
  .map((n) => [n.m, +n.d.toFixed(5), +(n.t - x.from).toFixed(5)]);

for (const s of stuecke) {
  test(`${s.id}: Teile decken jeden Takt ab; jede Stimme hat jeden Teil und jede Gruppe in „Langsam“ und „Im Tempo“ genau einmal – als Schritt oder Verweis`, () => {
    const takte = Math.ceil((s.length - s.pickup) / s.barLength - 1e-6);
    let bis = 0, von = 0;
    for (const ph of s.phrases) {
      assert.ok(ph.from <= bis + 1, `Takt ${bis + 1}–${ph.from - 1} liegt in keinem Teil`);
      assert.ok(ph.from > von, `Teil T${ph.from}–${ph.to} steht nicht in der Reihenfolge des Stücks`);
      von = ph.from; bis = Math.max(bis, ph.to);
    }
    assert.equal(s.phrases[0].from, 1);
    assert.equal(bis, takte, "der letzte Teil reicht bis zum letzten Takt");
    for (const p of s.parts) {
      const liste = schritte(s, p);
      for (const [abschnitt, art] of Object.entries(ART)) {
        for (const [kennung, erwartet] of [["teil", stelleDerTeile(s)], ["zusammen", stelleDerGruppen(s)]]) {
          const da = inDerListe(liste, abschnitt, kennung);
          assert.deepEqual(da.map((x) => [x.from, x.to]), erwartet, `${p.id} ${abschnitt}: ${kennung} genau einmal an seiner Stelle`);
          for (const x of da.filter((x) => x.verweis)) {
            const ziel = liste.find((l) => l.id === x.ziel);
            assert.ok(ziel && ziel.id.endsWith(`-${art}`), `${p.id}: ${x.ziel}`);
            assert.deepEqual(tonfolge(p, x), tonfolge(p, ziel), `${p.id} ${abschnitt}: Verweis bei ${x.from} zeigt auf andere Noten (${x.ziel})`);
          }
        }
        // erst alle Teile (samt Verweisen nach dem letzten), dann die Gruppen, dann das ganze Stück
        const reihe = eintraege(liste).filter((e) => e.abschnitt === abschnitt).map((e) => (e.verweis ? e.verweis.ziel : e.schritt.id).replace(/\d*-.*/, ""));
        assert.deepEqual(reihe, [...reihe].sort((a, b) => ["teil", "zusammen", "ganz"].indexOf(a) - ["teil", "zusammen", "ganz"].indexOf(b)), `${p.id} ${abschnitt}`);
      }
    }
  });
}

// Künstliches Stück nach dem Muster des Canon, 13 Takte zu je einer ganzen Note, sechs Teile zu drei Takten mit Überlappung
// (Gruppen: Teile 1–3 = T1–7, 3–5 = T5–11, 4–6 = T7–13).
// „eins“: nur T9–11 = T3–5 (höchstens die Hälfte gleich: nichts wird zusammengelegt); „zwei“: Ostinato bis T11, T3–5 bis
// T9–11 = T1–3 (eine Reihe) und die Gruppe T5–11 = T1–7; „drei“: Ostinato bis zum Schluss (die Reihen stehen nach dem letzten
// eigenen Teil bzw. der letzten Gruppe); „vier“: alles wie T1–3, nur T3–5 nicht (die Reihe steht nach dem zweiten eigenen Teil).
const canonartig = (() => {
  const stimme = (id, toene) => ({ id, name: id, kind: "fretted", notes: toene.map((m, i) => ({ t: i, d: 1, m })) });
  return { id: "canonartig", length: 13, barLength: 1, beatLength: 0.25, pickup: 0, tempo: 60,
    phrases: [1, 3, 5, 7, 9, 11].map((a) => ({ from: a, to: a + 2, name: `Takt ${a}–${a + 2}` })),
    parts: [
      stimme("eins", [60, 61, 62, 63, 64, 65, 66, 67, 62, 63, 64, 70, 71]),
      stimme("zwei", [50, 52, 50, 52, 50, 52, 50, 52, 50, 52, 50, 55, 57]),
      stimme("drei", [40, 43, 40, 43, 40, 43, 40, 43, 40, 43, 40, 43, 40]),
      stimme("vier", [45, 47, 45, 48, 45, 47, 45, 47, 45, 47, 45, 47, 45]),
    ] };
})();
const stimmen = () => canonartig.parts.map((p) => schritte(canonartig, p));
const kurzfassung = (liste, abschnitt) => eintraege(liste).filter((e) => e.abschnitt === abschnitt)
  .map((e) => (e.verweis ? verweisText(e.verweis) : e.schritt.id.replace(/-(langsam|tempo)$/, "")));

test("Höchstens die Hälfte der Teile gleich: jeder Teil und jede Gruppe ist ein eigener Schritt an seiner Stelle", () => {
  const [eins] = stimmen();
  for (const abschnitt of ["Langsam", "Im Tempo"]) {
    assert.deepEqual(kurzfassung(eins, abschnitt), ["teil1", "teil2", "teil3", "teil4", "teil5", "teil6",
      "zusammen1", "zusammen2", "zusammen3", "ganz"]);
  }
  assert.equal(eins.length, 1 + 2 * (6 + 3 + 1));
  assert.equal(anzahlTeile(eins), 6, "Abzeichen: alle Teile zählen");
  assert.ok(eins.every((x) => !/gilt auch/.test(x.titel) && !x.davor?.length && !x.danach?.length));
  assert.equal(eins.find((x) => x.id === "teil5-langsam").titel, "Takt 9–11 (T9–11) – langsam");
  // genau die Hälfte: auch dann bleibt jeder Teil ein eigener Schritt
  const toene = [60, 61, 62, 63, 60, 61, 62, 64, 60, 61, 62, 65, 66];   // T1–3 = T5–7 = T9–11, dazu drei andere
  const { song: k, part: p } = kunst(6, (takt) => toene[takt - 1]);
  assert.equal(anzahlTeile(schritte(k, p)), 6);
});

test("Eigener Schritt mit schon dagewesenen Noten: eine Zeile sagt es, gezählt wird wie bei jedem anderen", () => {
  const [eins, zwei] = stimmen();
  for (const art of ["langsam", "tempo"]) {
    assert.equal(gleichText(eins.find((x) => x.id === `teil5-${art}`)), "Dieselben Noten wie Teil 2 (T3–5)");
    for (const id of ["teil1", "teil2", "teil4", "teil6", "zusammen1", "zusammen2", "ganz"]) {
      assert.equal(gleichText(eins.find((x) => x.id === `${id}-${art}`)), "", id);
    }
  }
  assert.equal(gleichText(eins[0]), "");
  assert.ok(zwei.every((x) => gleichText(x) === ""), "zusammengelegte Stimmen haben nur Verweise");
  // „weiter ▶“ führt auch in den Schritt mit den bekannten Noten, sein Stand ist ein eigener
  assert.equal(nachSchritt(eins, fertig("teil2-langsam"), eins.find((x) => x.id === "teil4-langsam")).id, "teil5-langsam");
  // notengleiche Gruppen: T9–15 = T1–7 (Teile 5–7 = 1–3, das sind drei von acht Teilen)
  const { song: k, part: p } = achtTeile(), l = schritte(k, p);
  assert.equal(gleichText(l.find((x) => x.id === "zusammen3-langsam")), "Dieselben Noten wie Teile 1–3 (T1–7)");
  assert.equal(gleichText(l.find((x) => x.id === "teil6-tempo")), "Dieselben Noten wie Teil 2 (T3–5)");
  assert.equal(anzahlTeile(l), 8);
});

// Acht Teile, Teile 5–7 = Teile 1–3 (also die Gruppe T9–15 = T1–7), sonst alles verschieden
function achtTeile() {
  const ton = (t) => (t <= 8 ? 60 + t : t <= 15 ? ton(t - 8) : 80 + t);
  return kunst(8, ton);
}

test("Alter Stand: wo nicht mehr zusammengelegt wird, wandern die Sterne mit den Nummern – einmal, der neu eigene Schritt ist leer", () => {
  const { song: k, part: p } = achtTeile(), key = `vk.kurs.${k.id}.${p.id}`;
  const neu = schritte(k, p), alt = schritte(k, p, { immerZusammen: true });
  assert.deepEqual([alt.length, neu.length], [1 + 2 * (5 + 3 + 1), 1 + 2 * (8 + 4 + 1)]);
  // bisher: teil5 = T15–17 (der achte Teil), zusammen3 = T11–17 (die vierte Gruppe)
  const vorher = { teile: TEILE_STAND, aufbau: AUFBAU, n: alt.length, nTeile: 5, fertig: true, schritte: { anhoeren: OHNE, "ganz-tempo": R(61) } };
  alt.filter((x) => /^(teil|zusammen)\d/.test(x.id)).forEach((x, i) => { vorher.schritte[x.id] = R(40 + i); });
  mitSpeicher((sp) => {
    sp.set(key, JSON.stringify(vorher));
    uebernimmVerweise(k, p);
    const st = stand(k, p), s = st.schritte, o = vorher.schritte;
    for (const art of ["langsam", "tempo"]) {
      for (const i of [1, 2, 3, 4]) assert.deepEqual(s[`teil${i}-${art}`], o[`teil${i}-${art}`], `teil${i}`);
      assert.deepEqual(s[`teil8-${art}`], o[`teil5-${art}`]);
      for (const i of [5, 6, 7]) assert.equal(s[`teil${i}-${art}`], undefined, `teil${i} beginnt leer`);
      assert.deepEqual(s[`zusammen1-${art}`], o[`zusammen1-${art}`]);
      assert.deepEqual(s[`zusammen2-${art}`], o[`zusammen2-${art}`]);
      assert.deepEqual(s[`zusammen4-${art}`], o[`zusammen3-${art}`]);
      assert.equal(s[`zusammen3-${art}`], undefined);
    }
    assert.equal(Object.keys(s).length, Object.keys(o).length, "nichts geht verloren, nichts kommt dazu");
    assert.deepEqual([s.anhoeren, s["ganz-tempo"], st.fertig, st.n, st.nTeile, st.aufbau], [OHNE, R(61), true, neu.length, 8, AUFBAU]);
    // ein zweites Öffnen ändert nichts – auch nachdem der neue Schritt geübt ist
    eintragen(k, p, neu.find((x) => x.id === "teil5-langsam"), 88, neu.length);
    const roh = sp.get(key);
    uebernimmVerweise(k, p);
    assert.equal(sp.get(key), roh);
  });
  // wer mit der neuen Seite beginnt, wird nie verschoben
  mitSpeicher((sp) => {
    uebernimmVerweise(k, p);
    merkeAnzahl(k, p, neu.length, anzahlTeile(neu));
    eintragen(k, p, neu.find((x) => x.id === "teil5-tempo"), 90, neu.length);
    uebernimmVerweise(k, p);
    assert.deepEqual(Object.keys(stand(k, p).schritte), ["teil5-tempo"]);
  });
  // Canon-Muster: was als „Teil 5“ gemerkt war (T11–13), ist jetzt Teil 6
  mitSpeicher((sp) => {
    const e = canonartig.parts[0];
    sp.set(`vk.kurs.${canonartig.id}.${e.id}`, JSON.stringify({ teile: TEILE_STAND, schritte: { "teil2-langsam": R(81), "teil5-langsam": R(96) } }));
    uebernimmVerweise(canonartig, e);
    const s = stand(canonartig, e).schritte;
    assert.deepEqual([s["teil2-langsam"].best, s["teil5-langsam"], s["teil6-langsam"].best], [81, undefined, 96]);
  });
});

test("Alter Stand: was vor dem Wandern schreibt („fertig“ per Knopf oder Pedal), schaltet es nicht ab", () => {
  const { song: k, part: p } = achtTeile(), key = `vk.kurs.${k.id}.${p.id}`;
  mitSpeicher((sp) => {
    sp.set(key, JSON.stringify({ teile: TEILE_STAND, schritte: { "teil5-langsam": R(96) } }));
    setzeFertig(k, p, true);
    assert.equal(stand(k, p).jeTeil, undefined);
    uebernimmVerweise(k, p);
    const st = stand(k, p);
    assert.deepEqual([st.schritte["teil5-langsam"], st.schritte["teil8-langsam"].best, st.fertig], [undefined, 96, true]);
    const roh = sp.get(key);
    uebernimmVerweise(k, p);
    assert.equal(sp.get(key), roh);
  });
});

test("Alter Stand anderer Stimmen bleibt unberührt, samt der Zahl auf der Kachel", () => {
  const [, zwei, drei] = canonartig.parts;
  for (const [s, p] of [[canonartig, zwei], [canonartig, drei], [song, part("sopran")], [song, part("schuettelei")]]) mitSpeicher((sp) => {
    const key = `vk.kurs.${s.id}.${p.id}`, vorher = alterStand({ "teil1-langsam": R(90), "teil2-tempo": R(85) });
    sp.set(key, vorher);
    uebernimmVerweise(s, p);
    assert.equal(sp.get(key), vorher, p.id);
  });
});

test("Notengleiche Teile und Gruppen: Verweis an ihrer Stelle, eine Reihe in einer Zeile", () => {
  const [eins, zwei, drei, vier] = stimmen();
  for (const abschnitt of ["Langsam", "Im Tempo"]) {
    assert.deepEqual(kurzfassung(zwei, abschnitt), ["teil1", "T3–11: dieselben Noten wie Teil 1 (T1–3)", "teil2",
      "zusammen1", "T5–11: dieselben Noten wie Takt 1–7", "zusammen2", "ganz"]);
    assert.deepEqual(kurzfassung(drei, abschnitt), ["teil1", "T3–13: dieselben Noten wie Teil 1 (T1–3)",
      "zusammen1", "T5–13: dieselben Noten wie Takt 1–7", "ganz"]);
    assert.deepEqual(kurzfassung(vier, abschnitt).slice(0, 3), ["teil1", "teil2", "T5–13: dieselben Noten wie Teil 1 (T1–3)"]);
  }
  assert.deepEqual([zwei.length, drei.length], [1 + 2 * (2 + 2 + 1), 1 + 2 * (1 + 1 + 1)]);
  assert.deepEqual([zwei, drei, vier].map(anzahlTeile), [2, 1, 2]);
  const v = eintraege(zwei).filter((e) => e.verweis);
  assert.deepEqual(v.map((e) => e.verweis.ziel), ["teil1-langsam", "zusammen1-langsam", "teil1-tempo", "zusammen1-tempo"]);
  assert.deepEqual(v[0].verweis.stellen.map((x) => x.von), [3, 5, 7, 9]);
  assert.deepEqual(v[1].verweis.stellen.map((x) => [x.von, x.bis]), [[5, 11]]);
  assert.ok(eins.every((x) => !x.davor?.length));
});

test("„gilt auch für …“: zusammenhängende Bereiche stehen als einer da, getrennte einzeln", () => {
  const [, zwei, drei] = stimmen();
  const titel = (l, id) => l.find((x) => x.id === id).titel;
  assert.equal(titel(zwei, "teil1-langsam"), "Takt 1–3 (T1–3, gilt auch für T3–11) – langsam");
  assert.equal(titel(drei, "zusammen1-langsam"), "Zusammensetzen: Takt 1–7 (gilt auch für T5–13) – langsam");
  // zwei Reihen mit anderen Teilen dazwischen: T1–3 = T5–7 = T9–11 und T3–5 = T7–9 = T11–13
  const { song: k, part: p } = kunst(6, (takt) => [60, 61, 62, 63][(takt - 1) % 4]);
  assert.match(titel(schritte(k, p), "teil1-langsam"), /\(T1–3, gilt auch für T5–7, T9–11\)/);
});

test("Verweiszeilen: Text der Zeile und Namen der Knöpfe nennen Takte und Vorbild, nirgends „undefined“", () => {
  for (const s of [...stuecke, canonartig, achtTeile().song]) {
    for (const p of s.parts.length ? s.parts : [achtTeile().part]) {
      const liste = schritte(s, p);
      const texte = [...liste.flatMap((x) => [x.titel, x.kurz || x.titel, davorText(x.davor), gleichText(x)]),   // „Anhören“ hat kein kurz
        ...eintraege(liste).filter((e) => e.verweis).flatMap((e) => [verweisText(e.verweis), ...e.verweis.stellen.flatMap((x) => {
          const dort = anStelle(liste.find((l) => l.id === e.verweis.ziel), x);
          return [stellenName(x), stelleLabel(e.verweis, x), dort.titel, dort.kurz];
        })])];
      for (const t of texte) assert.doesNotMatch(String(t), /undefined|NaN|null|\[object/, `${s.id} ${p.id}: ${t}`);
    }
  }
  const zwei = schritte(canonartig, canonartig.parts[1]);
  const [teile, gruppe] = eintraege(zwei).filter((e) => e.verweis).map((e) => e.verweis);
  assert.equal(stelleLabel(teile, teile.stellen[0]), "T3–5 üben: dieselben Noten wie Teil 1 (T1–3)");
  assert.equal(stelleLabel(gruppe, gruppe.stellen[0]), "T5–11 üben: dieselben Noten wie Takt 1–7");
});

test("Notengleiche Teile und Gruppen: der Schritt danach sagt, was davor übersprungen ist und was dieselben Noten hat", () => {
  const [, zwei, drei] = stimmen();
  const davor = (l, id) => davorText(l.find((x) => x.id === id).davor);
  for (const art of ["langsam", "tempo"]) {
    assert.equal(davor(zwei, `teil2-${art}`), "T3–11 davor: dieselben Noten wie Teil 1 (T1–3)");
    assert.equal(davor(zwei, `zusammen2-${art}`), "T5–11 davor: dieselben Noten wie Takt 1–7");
    assert.equal(davor(drei, `teil1-${art}`), "");   // nach der Reihe kommt das ganze Stück: nichts übersprungen
  }
  assert.equal(davorText([{ wie: "Teil 1 (T1–3)", stellen: [{ von: 5, bis: 7 }] }, { wie: "Teil 2 (T3–5)", stellen: [{ von: 7, bis: 9 }] }]),
    "Davor: T5–7 wie Teil 1 (T1–3), T7–9 wie Teil 2 (T3–5)");
});

test("Kennzeichnung im Blatt: die Verweise des Schritts als Strecken, ohne den Bereich, der gerade geübt wird", () => {
  const [eins, zwei] = stimmen();
  const strecken = (l, id, ohne) => blattVerweise(l, l.find((x) => x.id === id), ohne || l.find((x) => x.id === id))
    .map((x) => [x.from, x.to, x.wie]);
  for (const art of ["langsam", "tempo"]) {
    // zwei: T3–11 (Zeiten 2–11) wie Teil 1; beim Teil 1 (0–3) bleibt der gemeinsame Takt 3 der Bereichsmarkierung
    assert.deepEqual(strecken(zwei, `teil1-${art}`), [[3, 11, "Teil 1 (T1–3)"]]);
    assert.deepEqual(strecken(zwei, `teil2-${art}`), [[2, 10, "Teil 1 (T1–3)"]]);
    assert.deepEqual(strecken(zwei, `zusammen1-${art}`), [[7, 11, "Takt 1–7"]], "beim Zusammensetzen die der Gruppen");
    assert.deepEqual(strecken(zwei, `ganz-${art}`), []);
  }
  assert.deepEqual(blattVerweise(zwei, zwei[0], zwei[0]), [], "Anhören");
  assert.deepEqual(blattVerweise(zwei, null), []);
  // an der Stelle geübt: dort die Bereichsmarkierung, davor und danach die Kennzeichnung
  assert.deepEqual(strecken(zwei, "teil1-langsam", { from: 4, to: 7 }), [[2, 4, "Teil 1 (T1–3)"], [7, 11, "Teil 1 (T1–3)"]]);
  for (const x of eins) assert.deepEqual(blattVerweise(eins, x, x), [], x.id);
  // zwei Vorbilder, die sich einen Takt teilen: die zweite Strecke beginnt, wo die erste endet
  const v = (ziel, wie, from, to) => ({ ziel, wie, stellen: [{ from, to }] });
  const l = [{ id: "teil1-langsam", abschnitt: "Langsam", davor: [v("teil1-langsam", "A", 2, 5), v("teil2-langsam", "B", 4, 7)] }];
  assert.deepEqual(blattVerweise(l, l[0]).map((x) => [x.from, x.to, x.wie]), [[2, 5, "A"], [5, 7, "B"]]);
});

// der Schritt `id` der Liste, an der n-ten Stelle seines Verweises
const amVerweis = (liste, id, n = 0) => {
  const v = eintraege(liste).find((e) => e.verweis && e.verweis.ziel === id).verweis;
  return { schritt: liste.find((x) => x.id === id), stelle: v.stellen[n] };
};

test("Notengleiche Teile und Gruppen: an der Stelle geübt bleibt es derselbe Schritt (Kennung, Stand), mit Bereich und Name von dort", () => {
  const [, zwei, , vier] = stimmen();
  const a = amVerweis(vier, "teil1-langsam"), dort = anStelle(a.schritt, a.stelle);
  assert.equal(dort.id, "teil1-langsam");
  assert.deepEqual([dort.from, dort.to], [4, 7]);
  assert.deepEqual([a.schritt.from, a.schritt.to], [0, 3], "der Eintrag der Liste bleibt, wie er ist");
  assert.equal(dort.kurz, "Teil 1 langsam · T5–7");
  assert.equal(dort.titel, "Takt 5–7 (T5–7, dieselben Noten wie Teil 1) – langsam");
  assert.deepEqual([dort.tempo, dort.spuren, dort.aufnahme], [a.schritt.tempo, a.schritt.spuren, a.schritt.aufnahme]);
  const g = amVerweis(zwei, "zusammen1-tempo"), gruppe = anStelle(g.schritt, g.stelle);
  assert.deepEqual([gruppe.id, gruppe.from, gruppe.to], ["zusammen1-tempo", 4, 11]);
  assert.equal(gruppe.kurz, "Takt 1–7 im Tempo · T5–11");
  assert.equal(gruppe.titel, "Zusammensetzen: Takt 5–11 (dieselben Noten wie Takt 1–7) – im Tempo");
});

test("„weiter ▶“ und „zurück“ an einer Verweis-Stelle zählen von der Stelle im Stück, nicht vom gemeinsamen Schritt", () => {
  const [, zwei, drei, vier] = stimmen();
  const ab = (liste, a, st = fertig()) => nachSchritt(liste, st, a.schritt, a.stelle).id;
  const zur = (liste, a) => vorSchritt(liste, a.schritt, a.stelle).id;
  const langsam = vier.filter((x) => x.abschnitt === "Langsam").map((x) => x.id);
  // T5–7 (wie Teil 1) steht nach Teil 2 der Liste
  const a = amVerweis(vier, "teil1-langsam");
  assert.equal(ab(vier, a), "zusammen1-langsam", "nicht Teil 2");
  assert.equal(zur(vier, a), "teil2-langsam");
  assert.equal(nachSchritt(vier, fertig(), a.schritt).id, "teil2-langsam", "ohne Stelle: vom Schritt selbst");
  assert.equal(vorSchritt(vier, a.schritt).id, "anhoeren");
  assert.equal(platz(vier, a.schritt, a.stelle), platz(vier, vier.find((x) => x.id === "teil2-langsam")) + 0.5);
  assert.equal(ab(vier, a, fertig("zusammen1-langsam")), "zusammen2-langsam");
  // „zuerst alles langsam“: danach nichts mehr offen → der erste offene davor; ist nur der gemeinsame Schritt offen, bleibt man
  assert.equal(ab(vier, a, fertig(...langsam.filter((x) => x !== "teil1-langsam" && x !== "teil2-langsam"))), "teil2-langsam");
  assert.equal(nachSchritt(vier, fertig(...langsam.filter((x) => x !== "teil1-langsam")), a.schritt, a.stelle), a.schritt);
  // im Tempo, alles Langsame geschafft: der nächste nach der Stelle
  assert.equal(ab(vier, amVerweis(vier, "teil1-tempo"), fertig(...langsam)), "zusammen1-tempo");
  // Verweis nach dem letzten eigenen Teil bzw. der letzten Gruppe (`danach`): weiter dahinter, zurück zum Schritt davor
  const d = amVerweis(drei, "teil1-langsam", 2);
  assert.equal(ab(drei, d), "zusammen1-langsam");
  assert.equal(zur(drei, d), "teil1-langsam");
  const g = amVerweis(drei, "zusammen1-langsam");
  assert.equal(ab(drei, g), "ganz-langsam");
  assert.equal(zur(drei, g), "zusammen1-langsam");
  // Gruppe mittendrin
  const m = amVerweis(zwei, "zusammen1-langsam");
  assert.equal(ab(zwei, m), "zusammen2-langsam");
  assert.equal(zur(zwei, m), "zusammen1-langsam");
  // ganz vorn gibt es kein Zurück
  assert.equal(vorSchritt(vier, vier[0]), null);
});

// ---------------------------------------------------------------- ein einziger Teil über das ganze Stück (die Lagenübungen, 2026-12-26)
// Künstliches Stück: acht Takte zu vier Vierteln, je Takt ein Ton; `teile` als [von, bis]
function uebung(teile, { pickup = 0, toene = (i) => 60 + i } = {}) {
  const notes = Array.from({ length: 32 }, (_, i) => ({ t: pickup + i, d: 1, m: toene(i) }));
  return { id: "probe-lage", barLength: 4, pickup, length: pickup + 32, tempo: 72,
    phrases: teile.map(([from, to]) => ({ name: `Takt ${from}–${to}`, from, to })), parts: [{ id: "lage0", kind: "fretted", notes }] };
}
const ids = (s) => schritte(s, s.parts[0]).map((x) => x.id);
const NUR_GANZ = ["anhoeren", "ganz-langsam", "ganz-tempo"];
const MIT_TEIL = ["anhoeren", "teil1-langsam", "ganz-langsam", "teil1-tempo", "ganz-tempo"];

test("Ein Teil, so lang wie das Stück: kein „Teil 1“, nur Anhören und das ganze Stück langsam und im Tempo (auch mit Auftakt)", () => {
  for (const s of [uebung([[1, 8]]), uebung([[1, 8]], { pickup: 1 })]) {
    assert.equal(einTeil(s), true);
    assert.deepEqual(ids(s), NUR_GANZ);
    const l = schritte(s, s.parts[0]);
    assert.equal(anzahlTeile(l), 0);
    assert.ok(l.every((x) => !x.davor && !x.danach));
    // „weiter ▶“ und das Pedal: erst langsam, dann im Tempo
    const st = { schritte: { anhoeren: { geuebt: true } } };
    assert.equal(naechster(l, st).id, "ganz-langsam");
    assert.equal(nachSchritt(l, st, l[0]).id, "ganz-langsam");
    assert.equal(nachSchritt(l, st, l[1]).id, "ganz-langsam", "der einzige offene langsame: man bleibt");
    st.schritte["ganz-langsam"] = OK;
    assert.equal(nachSchritt(l, st, l[1]).id, "ganz-tempo");
    assert.equal(vorSchritt(l, l[2]).id, "ganz-langsam");
  }
});

test("Deckt der eine Teil nicht alles ab oder hat das Stück mehrere Teile, bleiben die Teil-Schritte", () => {
  for (const s of [uebung([[1, 7]]), uebung([[2, 8]]), uebung([[1, 4]])]) {
    assert.equal(einTeil(s), false);
    assert.deepEqual(ids(s), MIT_TEIL);
  }
  const zwei = uebung([[1, 4], [5, 8]], { toene: (i) => 60 + (i % 16) });   // einer von zwei notengleich: beide bleiben
  assert.equal(einTeil(zwei), false);
  assert.deepEqual(ids(zwei), ["anhoeren", "teil1-langsam", "teil2-langsam", "ganz-langsam", "teil1-tempo", "teil2-tempo", "ganz-tempo"]);
  assert.equal(einTeil(song), false);
  assert.equal(ids({ ...song, parts: [part("sopran")] }).length, 21);
});

function mitSpeicher(f) {
  const sp = new Map();
  globalThis.localStorage = { getItem: (k) => sp.get(k) ?? null, setItem: (k, v) => sp.set(k, v) };
  try { f(sp); } finally { delete globalThis.localStorage; }
}
const alterStand = (schritte) => JSON.stringify({ teile: TEILE_STAND, aufbau: AUFBAU, n: 5, nTeile: 1, fertig: true, schritte });
const R = (best, datum = "2026-12-20") => ({ geuebt: true, mitMikro: true, best, letzt: best, sterne: best >= 95 ? 3 : best >= 80 ? 2 : best >= 60 ? 1 : 0, datum });
const OHNE = { geuebt: true, datum: "2026-12-21" };

test("Alte Ergebnisse von „Teil 1“ gehen an „Das ganze Stück“: das bessere gewinnt, in beide Richtungen", () => {
  const s = uebung([[1, 8]]), p = s.parts[0], key = `vk.kurs.${s.id}.${p.id}`;
  const faelle = [
    ["Teil 1 besser", R(96, "2026-12-20"), R(70, "2026-12-22"), { best: 96, sterne: 3, letzt: 70, datum: "2026-12-22", mitMikro: true }],
    ["Ganzes Stück besser", R(62), R(88), { best: 88, sterne: 2, mitMikro: true }],
    ["nur Teil 1", R(85), undefined, { best: 85, sterne: 2, mitMikro: true }],
    ["nur ohne Mikrofon", OHNE, undefined, { mitMikro: undefined }],
    ["ohne Mikrofon geschafft, Aufnahme darunter: bleibt geschafft", OHNE, R(50), { best: 50, sterne: 0, mitMikro: false }],
    ["umgekehrt", R(50), OHNE, { best: 50, sterne: 0, mitMikro: false }],
    ["ohne Mikrofon und ★★", OHNE, R(81), { best: 81, sterne: 2, mitMikro: true }],
  ];
  for (const [name, teil, ganz, soll] of faelle) mitSpeicher((sp) => {
    sp.set(key, alterStand({ anhoeren: OHNE, "teil1-langsam": teil, ...(ganz && { "ganz-langsam": ganz }), "teil1-tempo": R(90) }));
    uebernimmEinTeil(s, p);
    const st = stand(s, p);
    assert.deepEqual(Object.keys(st.schritte).sort(), ["anhoeren", "ganz-langsam", "ganz-tempo"], name);
    for (const [feld, wert] of Object.entries(soll)) assert.equal(st.schritte["ganz-langsam"][feld], wert, `${name}: ${feld}`);
    assert.equal(st.schritte["ganz-tempo"].best, 90, name);
    assert.equal(st.schritte["ganz-langsam"].geuebt, true, name);
    const l = schritte(s, p);
    // was vorher in einem der beiden geschafft war, ist es noch
    if ([teil, ganz].some((r) => r && geschafft({ id: "x", aufnahme: true }, { schritte: { x: r } }))) assert.ok(geschafft(l[1], st), name);
    assert.equal(st.fertig, true, name);
    // die Kachel zählt keinen Schritt doppelt
    merkeAnzahl(s, p, l.length, anzahlTeile(l));
    const danach = stand(s, p);
    assert.equal(danach.n, 3, name);
    assert.equal(danach.nTeile, 0, name);
    uebernimmEinTeil(s, p);
    assert.deepEqual(stand(s, p), danach, `${name}: ein zweites Öffnen ändert nichts`);
  });
});

test("Kachel: nach der Übernahme „3 von 3 Schritten“ statt der alten fünf", () => {
  mitSpeicher((sp) => {
    const s = uebung([[1, 8]]), p = s.parts[0];
    sp.set(`vk.kurs.${s.id}.${p.id}`, JSON.stringify({ teile: TEILE_STAND, aufbau: AUFBAU, n: 5, schritte: { anhoeren: OHNE, "teil1-langsam": R(90), "ganz-langsam": R(90), "teil1-tempo": R(90), "ganz-tempo": R(90) } }));
    assert.equal(standText(s, p), "5 von 5 Schritten");
    uebernimmEinTeil(s, p);
    merkeAnzahl(s, p, 3, 0);
    assert.equal(standText(s, p), "3 von 3 Schritten");
  });
});

test("Mit Teil-Schritten wird nichts übernommen", () => {
  for (const s of [uebung([[1, 4]]), song]) mitSpeicher((sp) => {
    const p = s.parts[0], vorher = alterStand({ "teil1-langsam": R(90) });
    sp.set(`vk.kurs.${s.id}.${p.id}`, vorher);
    uebernimmEinTeil(s, p);
    assert.equal(sp.get(`vk.kurs.${s.id}.${p.id}`), vorher);
  });
});
