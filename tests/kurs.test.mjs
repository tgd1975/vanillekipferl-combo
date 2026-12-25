// Lernpfad: Voreinstellung ohne Kopfhörer, Teile mit Überlappung, alter Stand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stuecke } from "./stuecke.mjs";
import { mitKopfhoerern, schritte, stand, standText, eintragen, geschafft, naechster, nachSchritt, zuerstLangsamText, TEILE_STAND,
  eintraege, verweisText, davorText, anStelle, anzahlTeile } from "../docs/js/kurs.js";
import { bereichAnfang, taktGrenze } from "../docs/js/uebung.js";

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
      const teile = schritte(s, p, []).filter((x) => /^teil\d+-langsam$/.test(x.id));
      assert.ok(teile.length >= 1, p.id);
      for (const t of teile) {
        assert.ok(t.from >= 0 && t.to <= s.length + 1e-6 && t.to > t.from, `${p.id} ${t.id}`);
        assert.ok(t.aufnahme);
      }
    }
  });
}

test("Stille Nacht: Teile überlappen um einen Takt und schließen lückenlos aneinander", () => {
  // ohne zusammengelegte Teile (Sopran) schließen die Teile lückenlos aneinander und überlappen um einen Takt
  const t = schritte(song, part("sopran"), []).filter((x) => /^teil\d+-langsam$/.test(x.id));
  assert.equal(t.length, 6);
  for (let i = 1; i < t.length; i++) assert.ok(Math.abs(t[i].from - (t[i - 1].to - song.barLength)) < 1e-6, t[i].id);
  const sop = schritte(song, part("sopran"), []).find((x) => x.id === "teil1-langsam");
  assert.match(sop.titel, /\(T1–3\)/);
  assert.equal(sop.to - sop.from, 3 * song.barLength);
});

test("Lernpfad: „Ganzes Stück“ langsam (letzter langsamer Schritt) und im Tempo (letzter Schritt), mit Aufnahme über das ganze Stück; kein „Auftritt“", () => {
  for (const p of song.parts) {
    const liste = schritte(song, p, [{ t0: 0, t1: 2 }, { t0: 2, t1: song.length }]);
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

// Reihenfolge (2026-12-25): „zuerst muss das ganze Stück in langsam sitzen, bevor wir es auf schneller probieren“
const drei = (s) => [0, 1, 2].map((i) => ({ t0: i * s.length / 3, t1: (i + 1) * s.length / 3 }));

for (const s of stuecke) {
  test(`${s.id}: Lernpfad – erst alles langsam, dann alles im Tempo; Kennungen und Anzahl wie bisher`, () => {
    for (const p of s.parts) for (const zeilen of [[], drei(s)]) {
      const liste = schritte(s, p, zeilen), ids = liste.map((x) => x.id);
      const n = liste.filter((x) => /^teil\d+-langsam$/.test(x.id)).length, nr = Array.from({ length: n }, (_, i) => i + 1);
      assert.deepEqual(ids, ["anhoeren", ...nr.map((i) => `teil${i}-langsam`), "ganz-langsam",
        ...nr.map((i) => `teil${i}-tempo`), ...zeilen.map((_, i) => `zeile${i + 1}`), "ganz-tempo"], p.id);
      assert.equal(ids.length, 3 + 2 * n + zeilen.length, p.id);
      assert.deepEqual(liste.map((x) => x.abschnitt), ["Kennenlernen", ...Array(n + 1).fill("Langsam"), ...Array(n + zeilen.length + 1).fill("Im Tempo")], p.id);
      for (const x of liste.slice(1)) assert.equal(x.tempo, x.abschnitt === "Langsam" ? 0.7 : 1, `${p.id} ${x.id}`);
    }
  });
}

const sopran = () => schritte(song, part("sopran"), drei(song));
const OK = { geuebt: true, mitMikro: true, best: 85, sterne: 2 }, SCHWACH = { geuebt: true, mitMikro: true, best: 70, sterne: 1 };
const fertig = (...ids) => ({ schritte: Object.fromEntries(ids.map((id) => [id, OK])) });
const LANGSAM = ["teil1-langsam", "teil2-langsam", "teil3-langsam", "teil4-langsam", "teil5-langsam", "teil6-langsam", "ganz-langsam"];
const weiter = (st, von) => { const l = sopran(); return nachSchritt(l, st, l.find((x) => x.id === von)).id; };

test("weiter ▶: solange ein langsamer Schritt offen ist, nur zu langsamen – danach, sonst davor, auch aus dem Tempo", () => {
  assert.equal(sopran().length, 18);
  assert.equal(weiter(fertig(), "anhoeren"), "teil1-langsam");
  assert.equal(weiter(fertig(), "teil1-langsam"), "teil2-langsam", "auch ohne den aktuellen geschafft zu haben");
  assert.equal(weiter(fertig("teil3-langsam", "teil4-langsam"), "teil2-langsam"), "teil5-langsam", "geschaffte werden übersprungen");
  assert.equal(weiter(fertig("teil3-langsam"), "ganz-langsam"), "teil1-langsam", "nach dem letzten: der erste offene davor");
  assert.equal(weiter(fertig("teil1-langsam"), "teil1-tempo"), "teil2-langsam", "aus einem Tempo-Schritt");
  assert.equal(weiter(fertig("teil1-langsam"), "zeile2"), "teil2-langsam");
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
  assert.equal(weiter(fertig(...LANGSAM), "teil6-tempo"), "zeile1");
});

test("Vorhandener Stand in der alten Reihenfolge: Einstieg beim ersten offenen langsamen, die Sterne im Tempo bleiben", () => {
  const speicher = new Map();
  globalThis.localStorage = { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, v) };
  const p = part("sopran"), l = sopran();
  speicher.set(`vk.kurs.${song.id}.sopran`, JSON.stringify({ n: 18, nTeile: 6, teile: TEILE_STAND,
    schritte: { anhoeren: { geuebt: true }, "teil1-langsam": OK, "teil1-tempo": OK } }));
  const st = stand(song, p);
  assert.equal(naechster(l, st).id, "teil2-langsam");
  assert.equal(st.schritte["teil1-tempo"].sterne, 2);
  assert.equal(standText(song, p), "3 von 18 Schritten");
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
  const st = { n: 15, teile: TEILE_STAND, schritte: {} };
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

// ---------------------------------------------------------------- Verweise auf zusammengelegte Teile (2026-12-25)
// Meldung: „es fehlen zwischen teil 12 und teil 13 noch die takte 50, 51, 52“ – wo ein notengleicher Teil zusammengelegt ist,
// muss in der Schrittliste an seiner Stelle ein Verweis stehen.
const ART = { Langsam: "langsam", "Im Tempo": "tempo" };
const stelleDerTeile = (s) => s.phrases.map((ph) => [bereichAnfang(s, ph.from), taktGrenze(s, ph.to + 1)]);
// Was in einem Abschnitt der Liste an Teilen steht, in deren Reihenfolge: { from, to, ziel, stelle: true bei einem Verweis }
const teileDerListe = (liste, abschnitt) => eintraege(liste).filter((e) => e.abschnitt === abschnitt).flatMap((e) =>
  e.verweis ? e.verweis.stellen.map((x) => ({ from: x.from, to: x.to, ziel: e.verweis.ziel, verweis: true }))
    : /^teil\d+-/.test(e.schritt.id) ? [{ from: e.schritt.from, to: e.schritt.to, ziel: e.schritt.id }] : []);
// Tonhöhe, Dauer und Lage im Bereich
const tonfolge = (p, x) => p.notes.filter((n) => n.t >= x.from - 1e-6 && n.t < x.to - 1e-6)
  .map((n) => [n.m, +n.d.toFixed(5), +(n.t - x.from).toFixed(5)]);

for (const s of stuecke) {
  test(`${s.id}: Teile decken jeden Takt ab; jede Stimme hat jeden Teil in „Langsam“ und „Im Tempo“ genau einmal – als Schritt oder Verweis`, () => {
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
      const liste = schritte(s, p, []);
      for (const [abschnitt, art] of Object.entries(ART)) {
        const teile = teileDerListe(liste, abschnitt);
        assert.deepEqual(teile.map((x) => [x.from, x.to]), stelleDerTeile(s), `${p.id} ${abschnitt}: jeder Teil genau einmal an seiner Stelle`);
        for (const x of teile.filter((x) => x.verweis)) {
          const ziel = liste.find((l) => l.id === x.ziel);
          assert.ok(ziel && ziel.id.endsWith(`-${art}`), `${p.id}: ${x.ziel}`);
          assert.deepEqual(tonfolge(p, x), tonfolge(p, ziel), `${p.id} ${abschnitt}: Verweis bei ${x.from} zeigt auf andere Noten (${x.ziel})`);
        }
      }
    }
  });
}

// Künstliches Stück nach dem Muster des Canon, 13 Takte zu je einer ganzen Note, sechs Teile zu drei Takten mit Überlappung.
// „eins“: T9–11 = T3–5 (ein gleicher Teil mittendrin); „zwei“: Ostinato, T3–5 bis T9–11 = T1–3 (eine Reihe);
// „drei“: Ostinato bis zum Schluss (die Reihe steht nach dem letzten eigenen Teil).
const kunst = (() => {
  const stimme = (id, toene) => ({ id, name: id, kind: "fretted", notes: toene.map((m, i) => ({ t: i, d: 1, m })) });
  return { id: "kunst", length: 13, barLength: 1, beatLength: 0.25, pickup: 0, tempo: 60,
    phrases: [1, 3, 5, 7, 9, 11].map((a) => ({ from: a, to: a + 2, name: `Takt ${a}–${a + 2}` })),
    parts: [
      stimme("eins", [60, 61, 62, 63, 64, 65, 66, 67, 62, 63, 64, 70, 71]),
      stimme("zwei", [50, 52, 50, 52, 50, 52, 50, 52, 50, 52, 50, 55, 57]),
      stimme("drei", [40, 43, 40, 43, 40, 43, 40, 43, 40, 43, 40, 43, 40]),
    ] };
})();
const kurzfassung = (liste, abschnitt) => eintraege(liste).filter((e) => e.abschnitt === abschnitt)
  .map((e) => (e.verweis ? verweisText(e.verweis) : e.schritt.id));

test("Notengleiche Teile: Verweis an ihrer Stelle, eine Reihe in einer Zeile; Kennungen und Anzahl der Schritte wie bisher", () => {
  const [eins, zwei, drei] = kunst.parts.map((p) => schritte(kunst, p, []));
  assert.deepEqual(kurzfassung(eins, "Langsam"), ["teil1-langsam", "teil2-langsam", "teil3-langsam", "teil4-langsam",
    "T9–11: dieselben Noten wie Teil 2 (T3–5)", "teil5-langsam", "ganz-langsam"]);
  assert.deepEqual(kurzfassung(zwei, "Im Tempo"), ["teil1-tempo", "T3–11: dieselben Noten wie Teil 1 (T1–3)", "teil2-tempo", "ganz-tempo"]);
  assert.deepEqual(kurzfassung(drei, "Langsam"), ["teil1-langsam", "T3–13: dieselben Noten wie Teil 1 (T1–3)", "ganz-langsam"]);
  assert.equal(eins.length, 3 + 2 * 5); assert.equal(zwei.length, 3 + 2 * 2); assert.equal(drei.length, 3 + 2 * 1);
  assert.deepEqual([eins, zwei, drei].map(anzahlTeile), [5, 2, 1]);
  const v = eintraege(zwei).filter((e) => e.verweis);
  assert.deepEqual(v.map((e) => e.verweis.ziel), ["teil1-langsam", "teil1-tempo"]);
  assert.deepEqual(v[0].verweis.stellen.map((x) => x.von), [3, 5, 7, 9]);
});

test("Notengleiche Teile: der Schritt danach sagt, was davor übersprungen ist", () => {
  const [eins, zwei, drei] = kunst.parts.map((p) => schritte(kunst, p, []));
  const davor = (l, id) => davorText(l.find((x) => x.id === id).davor);
  for (const art of ["langsam", "tempo"]) {
    assert.equal(davor(eins, `teil5-${art}`), "T9–11 davor: dieselben Noten wie Teil 2");
    assert.equal(davor(eins, `teil4-${art}`), "");
    assert.equal(davor(zwei, `teil2-${art}`), "T3–11 davor: dieselben Noten wie Teil 1");
    assert.equal(davor(drei, `teil1-${art}`), "");   // nach der Reihe kommt das ganze Stück: nichts übersprungen
  }
  assert.equal(davorText([{ nr: 1, stellen: [{ von: 5, bis: 7 }] }, { nr: 2, stellen: [{ von: 7, bis: 9 }] }]),
    "Davor: T5–7 wie Teil 1, T7–9 wie Teil 2");
});

test("Notengleiche Teile: an der Stelle geübt bleibt es derselbe Schritt (Kennung, Stand), mit Bereich und Name von dort", () => {
  const liste = schritte(kunst, kunst.parts[0], []);
  const v = eintraege(liste).find((e) => e.verweis && e.abschnitt === "Langsam").verweis;
  const ziel = liste.find((x) => x.id === v.ziel), dort = anStelle(ziel, v.stellen[0]);
  assert.equal(dort.id, "teil2-langsam");
  assert.deepEqual([dort.from, dort.to], [8, 11]);
  assert.deepEqual([ziel.from, ziel.to], [2, 5], "der Eintrag der Liste bleibt, wie er ist");
  assert.equal(dort.kurz, "Teil 2 langsam · T9–11");
  assert.equal(dort.titel, "Takt 9–11 (T9–11, dieselben Noten wie Teil 2) – langsam");
  assert.deepEqual([dort.tempo, dort.spuren, dort.aufnahme], [ziel.tempo, ziel.spuren, ziel.aufnahme]);
  // „weiter ▶“ zählt vom Eintrag der Liste aus
  assert.equal(nachSchritt(liste, fertig(), ziel).id, "teil3-langsam");
});
