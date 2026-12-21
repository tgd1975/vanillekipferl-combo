// Lagentrainer (Konzept konzept/offen/lagentrainer.md, Stufe 1): die Logik in docs/js/griffbrett.js ohne Browser –
// Ton jeder Stelle, Stellen einer Lage, Fragen ziehen, Punkte, Sterne, Runde, Einstellungen – und der Aufbau der Seite.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../docs/js/griffbrett.js";
import { sterne as sterneLernpfad } from "../docs/js/bewertung.js";

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), "..");
const lies = (p) => readFileSync(join(WURZEL, p), "utf8");

// fester Zufall (mulberry32), damit „Zufall“ prüfbar ist
function zufall(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- Töne am Griffbrett
// Unabhängig von der Logik: die Tonleiter der Halbtöne ab dem Namen der leeren Saite abzählen
const KETTE = ["C", "Cis", "D", "Dis", "E", "F", "Fis", "G", "Gis", "A", "B", "H"];
const LEER = ["E", "H", "G", "D", "A", "E"];   // Saite 1 (hohes e) bis 6 (tiefes E)
const erwartet = (saite, bund) => KETTE[(KETTE.indexOf(LEER[saite - 1]) + bund) % 12];

test("die leeren Saiten stammen aus besetzung.toml (instrument.gitarre) und klingen E A D G H e", () => {
  const toml = lies("besetzung.toml");
  const m = /\[instrument\.gitarre\][\s\S]*?saiten\s*=\s*\[([^\]]+)\]/.exec(toml);
  assert.ok(m, "instrument.gitarre fehlt");
  assert.deepEqual(m[1].split(",").map((x) => +x), G.SAITEN);
  assert.deepEqual(G.SAITEN.map((s) => G.tonName(G.klasse(s))), ["E", "H", "G", "D", "A", "E"]);
});

test("jede Stelle von Bund 0 bis 15 hat den richtigen Ton", () => {
  for (let saite = 1; saite <= 6; saite++)
    for (let bund = 0; bund <= G.MAX_BUND; bund++)
      assert.equal(G.tonName(G.tonAn({ saite, bund })), erwartet(saite, bund), `Saite ${saite}, Bund ${bund}`);
});

test("jede Stelle der vier Lagen 0, 2, 5, 7 hat den richtigen Ton – Beispiel „VII · 3. Saite · Bund 10 = F“", () => {
  for (const lage of [0, 2, 5, 7]) {
    const st = G.stellen(lage);
    assert.equal(st.length, lage === 0 ? 30 : 24, `Lage ${lage}`);
    for (const s of st) assert.equal(G.tonName(G.tonAn(s)), erwartet(s.saite, s.bund), `Lage ${lage}: ${G.stellenText(s)}`);
  }
  const f = { saite: 3, bund: 10 };
  assert.equal(G.tonName(G.tonAn(f)), "F");
  assert.ok(G.inLage(7, f));
  assert.equal(G.frageText(7, f), "VII. Lage · 3. Saite · Bund 10");
  assert.equal(G.frageText(0, { saite: 5, bund: 0 }), "0. Lage · 5. Saite · leer");
  assert.equal(G.frageText(0, { saite: 6, bund: 3 }), "0. Lage · 6. Saite · Bund 3");
});

test("Bünde zählen vom Sattel (E-1) und die 0. Lage hat die leeren Saiten und die Bünde 1–4 (E-2)", () => {
  assert.deepEqual(G.lageBuende(0), { von: 1, bis: 4, leer: true });
  assert.deepEqual(G.lageBuende(1), { von: 1, bis: 4, leer: false });
  assert.deepEqual(G.lageBuende(5), { von: 5, bis: 8, leer: false });
  assert.deepEqual(G.lageBuende(7), { von: 7, bis: 10, leer: false });
  assert.deepEqual(G.lageBuende(12), { von: 12, bis: 15, leer: false });   // die 12. Lage reicht bis Bund 15 (E-11)
  assert.throws(() => G.lageBuende(13)); assert.throws(() => G.lageBuende(-1));
  assert.deepEqual(G.stellen(7).map((s) => s.bund).filter((b, i, a) => a.indexOf(b) === i), [7, 8, 9, 10]);
  assert.deepEqual(G.stellen(0).filter((s) => s.saite === 1).map((s) => s.bund), [0, 1, 2, 3, 4]);
  assert.equal(G.lageUeberschrift(5), "V. Lage · Bund 5–8");
  assert.equal(G.lageUeberschrift(0), "0. Lage · leere Saiten und Bund 1–4");
  assert.equal(G.lageName(12), "XII. Lage");
});

test("Stammtöne je Lage: 18 von 30, 15, 16 und 17 von 24; Bund 0–15 sind 96 Stellen, 59 mit Stammton", () => {
  const zahl = (lage) => G.stellenImVorrat(lage, G.STAMMTOENE).length;
  assert.equal(zahl(0), 18); assert.equal(zahl(2), 15); assert.equal(zahl(5), 16); assert.equal(zahl(7), 17);
  const alle = [];
  for (let saite = 1; saite <= 6; saite++) for (let bund = 0; bund <= G.MAX_BUND; bund++) alle.push({ saite, bund });
  assert.equal(alle.length, 96);
  assert.equal(alle.filter((s) => G.istStammton(G.tonAn(s))).length, 59);
});

test("in jeder Lage kommen alle zwölf Töne vor, die Stammtöne ein- bis dreimal; 2. Lage: A liegt dreimal", () => {
  for (let lage = 0; lage <= G.MAX_LAGE; lage++) {
    for (const k of G.ALLE_TOENE) assert.ok(G.stellenVonTon(lage, k).length >= 1, `Lage ${lage}: ${G.tonName(k)} fehlt`);
    for (const k of G.STAMMTOENE) { const n = G.stellenVonTon(lage, k).length; assert.ok(n >= 1 && n <= 3, `Lage ${lage}: ${G.tonName(k)} ${n}-mal`); }
  }
  const a = G.stellenVonTon(2, 9).map((s) => `${s.saite}/${s.bund}`).sort();
  assert.deepEqual(a, ["1/5", "3/2", "6/5"]);
});

test("Tonnamen deutsch: H statt B, B ist das erniedrigte H, beide Namen für die Töne mit Vorzeichen", () => {
  assert.deepEqual(G.STAMMTOENE.map(G.tonName), ["C", "D", "E", "F", "G", "A", "H"]);
  assert.equal(G.tonName(10), "B"); assert.equal(G.tonText(10), "B = Ais");
  assert.equal(G.tonText(6), "Fis = Ges"); assert.equal(G.tonKnopf(6), "Fis / Ges"); assert.equal(G.tonText(0), "C");
  assert.equal(G.klasse(-1), 11); assert.equal(G.klasse(69), 9);
  assert.ok(G.STAMMTOENE.every(G.istStammton)); assert.ok(!G.istStammton(1));
});

// ---------------------------------------------------------------- Fragen ziehen
test("ziehe: nach Gewicht, mit festem Zufall; „nicht“ schließt aus, bleibt nichts, gilt es nicht", () => {
  const l = ["a", "b", "c"], w = { a: 1, b: 0, c: 3 };
  const gw = (e) => w[e];
  assert.equal(G.ziehe(l, { gewicht: gw, zufall: () => 0 }), "a");
  assert.equal(G.ziehe(l, { gewicht: gw, zufall: () => 0.24 }), "a");
  assert.equal(G.ziehe(l, { gewicht: gw, zufall: () => 0.26 }), "c");
  assert.equal(G.ziehe(l, { gewicht: gw, zufall: () => 0.999 }), "c");
  assert.equal(G.ziehe(l, { zufall: () => 0.5, nicht: (e) => e === "b" }), "c");
  assert.equal(G.ziehe(["x"], { nicht: () => true }), "x");
  const zaehl = { a: 0, c: 0 }, z = zufall(1);
  for (let i = 0; i < 4000; i++) zaehl[G.ziehe(l, { gewicht: gw, zufall: z })]++;
  assert.ok(zaehl.c > 2.5 * zaehl.a && zaehl.c < 3.5 * zaehl.a, `Verhältnis ${zaehl.c / zaehl.a}`);
});

test("neueFrage: Benennen zieht eine Stelle der Lage mit Ton im Vorrat, Finden einen Ton mit allen seinen Stellen", () => {
  const z = zufall(7);
  for (const lage of [0, 2, 5, 7]) for (let i = 0; i < 60; i++) {
    const b = G.neueFrage({ lage, art: "benennen", zufall: z });
    assert.ok(G.inLage(lage, b.stelle)); assert.ok(G.STAMMTOENE.includes(b.ton)); assert.equal(b.ton, G.tonAn(b.stelle));
    const f = G.neueFrage({ lage, art: "finden", zufall: z });
    assert.ok(G.STAMMTOENE.includes(f.ton));
    assert.deepEqual(f.stellen, G.stellenVonTon(lage, f.ton));
    assert.ok(f.stellen.length >= 1 && f.stellen.length <= 3);
  }
});

test("neueFrage: nie zweimal dieselbe Stelle bzw. derselbe Ton hintereinander, auch nicht zwischen den Aufgaben", () => {
  const z = zufall(99);
  for (const lage of [0, 2, 5, 7]) {
    let letzte = null;
    for (let i = 0; i < 300; i++) {
      const art = i % 3 === 0 ? "benennen" : i % 3 === 1 ? "benennen" : "finden";
      const f = G.neueFrage({ lage, art, zufall: z, letzte });
      if (letzte) {
        if (art === "benennen" && letzte.art === "benennen") assert.ok(!G.gleich(f.stelle, letzte.stelle), "dieselbe Stelle");
        else assert.notEqual(f.ton, letzte.ton, "derselbe Ton");
      }
      letzte = f;
    }
  }
});

test("neueFrage: mit Gewichten kommt das Unsichere öfter (Gewicht je Stelle, Finden nimmt das höchste seiner Stellen)", () => {
  const z = zufall(5), schwer = { saite: 3, bund: 2 };   // A in der 2. Lage
  const gewicht = (s) => (G.gleich(s, schwer) ? 40 : 1);
  let treffer = 0;
  for (let i = 0; i < 600; i++) if (G.gleich(G.neueFrage({ lage: 2, art: "benennen", zufall: z, gewicht }).stelle, schwer)) treffer++;
  assert.ok(treffer > 600 * 0.5, `${treffer} von 600`);
  let a = 0;
  for (let i = 0; i < 600; i++) if (G.neueFrage({ lage: 2, art: "finden", zufall: z, gewicht }).ton === 9) a++;
  assert.ok(a > 600 * 0.4, `A ${a} von 600`);
});

test("naechsteArt: „beides“ wechselt ab, die einzelnen Aufgaben bleiben", () => {
  assert.equal(G.naechsteArt("finden", 3), "finden"); assert.equal(G.naechsteArt("benennen", 4), "benennen");
  const folge = [0, 1, 2, 3, 4, 5].map((n) => G.naechsteArt("beides", n, () => 0.1, "finden"));
  assert.deepEqual(folge, ["finden", "benennen", "finden", "benennen", "finden", "benennen"]);
  assert.equal(G.naechsteArt("beides", 0, () => 0.9), "benennen");
});

// ---------------------------------------------------------------- Zeit und Punkte
test("Uhr: zählt nur, solange sie läuft (Seite sichtbar); steht sie, steht die Zeit", () => {
  const u = new G.Uhr();
  assert.equal(u.sekunden(5000), 0);
  u.start(1000); assert.equal(u.sekunden(3500), 2.5);
  u.halt(4000); assert.equal(u.sekunden(60000), 3);      // anderer Tab: die Uhr steht
  u.start(70000); u.start(71000);                        // doppeltes Start ändert nichts
  assert.equal(u.sekunden(72000), 5);
  assert.ok(u.laeuft()); u.halt(72000); u.halt(99999); assert.equal(u.sekunden(99999), 5);
});

test("Tempo-Punkte: unter 2 s voll 5, bis 6 s linear auf 0", () => {
  assert.equal(G.tempoPunkte(0), 5); assert.equal(G.tempoPunkte(2), 5);
  assert.equal(G.tempoPunkte(4), 2.5); assert.equal(G.tempoPunkte(6), 0); assert.equal(G.tempoPunkte(30), 0);
  assert.ok(Math.abs(G.tempoPunkte(3) - 3.75) < 1e-9);
});

test("Punkte je Frage: höchstens 15, je Fehltipp 4 weniger (nie unter 0), aufgelöst = 0", () => {
  assert.equal(G.MAX_PUNKTE, 15);
  assert.equal(G.punkteFrage({ art: "benennen", fehler: 0, aufgeloest: false, zeiten: [1] }), 15);
  assert.equal(G.punkteFrage({ art: "benennen", fehler: 0, aufgeloest: false, zeiten: [4] }), 13);   // 10 + 2,5 → 13 (gerundet)
  assert.equal(G.punkteFrage({ art: "benennen", fehler: 0, aufgeloest: false, zeiten: [9] }), 10);
  assert.equal(G.punkteFrage({ art: "benennen", fehler: 1, aufgeloest: false, zeiten: [] }), 6);
  assert.equal(G.punkteFrage({ art: "finden", fehler: 0, aufgeloest: false, zeiten: [1, 2, 6] }), 13);   // Schnitt 3,33 → 13
  assert.equal(G.punkteFrage({ art: "finden", fehler: 2, aufgeloest: false, zeiten: [1, 1] }), 7);
  assert.equal(G.punkteFrage({ art: "finden", fehler: 3, aufgeloest: false, zeiten: [8] }), 0);
  assert.equal(G.punkteFrage({ art: "finden", fehler: 9, aufgeloest: false, zeiten: [1] }), 5);       // Basis 0, Tempo bleibt
  assert.equal(G.punkteFrage({ art: "finden", fehler: 0, aufgeloest: true, zeiten: [1] }), 0);
});

// ---------------------------------------------------------------- Eine Frage im Ablauf
test("Finden: richtige Stellen füllen die Kästchen, ein Fehltipp zeigt den wirklichen Ton, die Zeit läuft ab dem letzten richtigen Tipp", () => {
  const frage = G.neueFrage({ lage: 2, art: "finden", zufall: () => 0, vorrat: [9] });   // A, 2. Lage
  assert.equal(frage.ton, 9); assert.equal(frage.stellen.length, 3);
  const st = G.starteFrage(frage, 0);
  assert.deepEqual(G.tippe(st, { saite: 3, bund: 2 }, 1.5), { art: "richtig", ton: 9, fertig: false });
  assert.deepEqual(G.tippe(st, { saite: 3, bund: 3 }, 2), { art: "falsch", ton: 10 });           // B
  assert.equal(G.tippe(st, { saite: 3, bund: 3 }, 2.5).art, "doppelt");                            // zweimal dieselbe falsche Stelle zählt nicht
  assert.equal(G.tippe(st, { saite: 3, bund: 2 }, 3).art, "doppelt");
  assert.equal(G.tippe(st, { saite: 3, bund: 9 }, 3).art, "nichts");                               // außerhalb der Lage
  assert.equal(G.tippe(st, { saite: 6, bund: 5 }, 4).art, "richtig");
  const fertig = G.tippe(st, { saite: 1, bund: 5 }, 9);
  assert.deepEqual(fertig, { art: "richtig", ton: 9, fertig: true });
  assert.deepEqual(st.zeiten, [1.5, 2.5, 5]);
  assert.equal(G.tippe(st, { saite: 4, bund: 4 }, 10).art, "nichts");
  const e = G.ergebnis(st);
  assert.equal(e.fehler, 1); assert.ok(!e.aufgeloest); assert.ok(!G.fehlerfrei(e));
  assert.deepEqual(e.fehlerStellen, [{ stelle: { saite: 3, bund: 3 }, ton: 10 }]);
  assert.equal(e.punkte, 10);   // Basis 6, Tempo im Schnitt über die Stellen (5 + 4,375 + 1,25) / 3 = 3,54
});

test("Finden: „Zeig’s mir“ löst auf, zählt als nicht gewusst und nennt die offenen Stellen als Fehler des Tons", () => {
  const st = G.starteFrage(G.neueFrage({ lage: 2, art: "finden", zufall: () => 0, vorrat: [9] }), 0);
  G.tippe(st, { saite: 3, bund: 2 }, 1);
  const offen = G.loese(st);
  assert.deepEqual(offen.map((s) => `${s.saite}/${s.bund}`).sort(), ["1/5", "6/5"]);
  const e = G.ergebnis(st);
  assert.ok(e.aufgeloest && !G.fehlerfrei(e)); assert.equal(e.punkte, 0);
  assert.equal(e.fehlerStellen.length, 2); assert.ok(e.fehlerStellen.every((x) => x.ton === 9));
  assert.equal(G.tippe(st, { saite: 1, bund: 5 }, 3).art, "nichts");
});

test("Benennen: richtig mit Zeit, falsch zeigt die richtige Antwort und zählt den Fehler an der Stelle", () => {
  const frage = { art: "benennen", lage: 7, stelle: { saite: 3, bund: 10 }, ton: 5 };   // F
  const a = G.starteFrage(frage, 2);
  assert.deepEqual(G.antworte(a, 5, 3), { art: "richtig", ton: 5 });
  assert.deepEqual(a.zeiten, [1]); assert.equal(G.antworte(a, 0, 4).art, "nichts");
  const ea = G.ergebnis(a); assert.ok(G.fehlerfrei(ea)); assert.equal(ea.punkte, 15);
  const b = G.starteFrage(frage, 0);
  assert.deepEqual(G.antworte(b, 4, 1.2), { art: "falsch", ton: 5 });
  const eb = G.ergebnis(b);
  assert.equal(eb.fehler, 1); assert.equal(eb.punkte, 6);
  assert.deepEqual(eb.fehlerStellen, [{ stelle: { saite: 3, bund: 10 }, ton: 5 }]);
  assert.equal(G.antworte(G.starteFrage({ ...frage, art: "finden", stellen: [] }, 0), 5, 1).art, "nichts");
});

// ---------------------------------------------------------------- Serie, Sterne, Runde
const erg = (art, ton, fehler, punkte, extra = {}) => ({ art, lage: 2, ton, fehler, aufgeloest: false, zeiten: [], punkte, fehlerStellen: [], ...extra });

test("Serie: ein Fehler setzt sie zurück; die längste steht im Ergebnis", () => {
  assert.equal(G.serieNach(2, true), 3); assert.equal(G.serieNach(5, false), 0);
  const l = [erg("benennen", 0, 0, 15), erg("benennen", 2, 0, 15), erg("benennen", 4, 0, 15), erg("benennen", 5, 1, 6), erg("benennen", 7, 0, 15), erg("finden", 9, 0, 15, { aufgeloest: true })];
  assert.equal(G.laengsteSerie(l), 3);
  assert.equal(G.laengsteSerie([]), 0);
});

test("Sterne: ab 60 % ★, ab 80 % ★★, ab 95 % ★★★ – dieselben Grenzen wie im Lernpfad; bei 10 Fragen ist ★★★ fehlerfrei (E-12)", () => {
  for (let p = 0; p <= 100; p++) assert.equal(G.sterne(p), sterneLernpfad(p), `${p} %`);
  assert.equal(G.sterne(59), 0); assert.equal(G.sterne(60), 1); assert.equal(G.sterne(80), 2); assert.equal(G.sterne(95), 3);
  assert.equal(G.sterneText(2), "★★☆"); assert.equal(G.sterneText(0), "☆☆☆");
  for (const [fehlerfrei, sterne] of [[10, 3], [9, 2], [8, 2], [7, 1], [6, 1], [5, 0]]) {
    const l = Array.from({ length: 10 }, (_, i) => erg("benennen", 0, i < fehlerfrei ? 0 : 1, 10));
    assert.equal(G.rundeAuswerten(l).sterne, sterne, `${fehlerfrei} von 10`);
  }
});

test("Auswertung der Runde: Punkte, Anteil, Sterne, „das saß“ und „das noch nicht“ mit ihren Stellen", () => {
  const l = [
    erg("benennen", 0, 0, 15), erg("benennen", 0, 0, 14), erg("benennen", 2, 0, 13),
    erg("benennen", 9, 1, 6, { fehlerStellen: [{ stelle: { saite: 3, bund: 2 }, ton: 9 }] }),
    erg("finden", 4, 2, 7, { fehlerStellen: [{ stelle: { saite: 2, bund: 1 }, ton: 0 }, { stelle: { saite: 1, bund: 1 }, ton: 5 }] }),
    erg("finden", 9, 0, 15),
    erg("finden", 7, 0, 0, { aufgeloest: true, fehlerStellen: [{ stelle: { saite: 6, bund: 3 }, ton: 7 }, { stelle: { saite: 1, bund: 3 }, ton: 7 }] }),
  ];
  const r = G.rundeAuswerten(l);
  assert.equal(r.n, 7); assert.equal(r.punkte, 70); assert.equal(r.hoechstens, 105);
  assert.equal(r.fehlerfrei, 4); assert.equal(r.prozent, 57); assert.equal(r.sterne, 0); assert.equal(r.serie, 3);
  assert.deepEqual(r.sass, [2]);                 // nur D: C wurde einmal verwechselt, A hatte einen Fehler – beide „saßen“ nicht
  assert.deepEqual(r.nochNicht.map((x) => x.ton), [0, 5, 7, 9]);
  assert.deepEqual(r.nochNicht.find((x) => x.ton === 7).stellen, [{ saite: 1, bund: 3 }, { saite: 6, bund: 3 }]);
  assert.deepEqual(G.rundeAuswerten([]), { n: 0, punkte: 0, hoechstens: 0, fehlerfrei: 0, prozent: 0, sterne: 0, serie: 0, sass: [], nochNicht: [] });
});

test("eine ganze Runde mit festem Zufall: 10 Fragen, alle fehlerfrei und schnell geben 150 Punkte und ★★★", () => {
  const z = zufall(2026), ergebnisse = [];
  let letzte = null;
  for (let nr = 0; nr < G.REGELN.runde; nr++) {
    const frage = G.neueFrage({ lage: 5, art: G.naechsteArt("beides", nr, z, "benennen"), zufall: z, letzte });
    const st = G.starteFrage(frage, 0);
    if (frage.art === "benennen") G.antworte(st, frage.ton, 1);
    else for (const s of frage.stellen) G.tippe(st, s, 1);
    assert.ok(st.fertig);
    ergebnisse.push(G.ergebnis(st)); letzte = frage;
  }
  const r = G.rundeAuswerten(ergebnisse);
  assert.equal(r.n, 10); assert.equal(r.punkte, 150); assert.equal(r.sterne, 3); assert.equal(r.serie, 10);
  assert.deepEqual(r.nochNicht, []);
});

// ---------------------------------------------------------------- Einstellungen
const speicher = (start = {}) => { const m = new Map(Object.entries(start)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, m }; };

test("Einstellungen: Vorgabe, Wahl wird gemerkt, Unbekanntes und Unerlaubtes wird still durch die Vorgabe ersetzt", () => {
  const vorgabe = { lage: 0, aufgabe: "beides", klang: true };
  const s = speicher();
  assert.deepEqual(G.leseEinstellung(s, [0, 2, 5, 7]), vorgabe);
  assert.ok(G.schreibeEinstellung(s, { lage: 5, klang: false }));
  assert.deepEqual(JSON.parse(s.m.get("vk.lagen")), { v: 1, lage: 5, klang: false });
  assert.deepEqual(G.leseEinstellung(s, [0, 2, 5, 7]), { lage: 5, aufgabe: "beides", klang: false });
  assert.equal(G.leseEinstellung(s, [0, 2]).lage, 0);                                  // Lage, die nicht angeboten wird
  for (const kaputt of ["{", "null", "[]", "5", '{"v":"x"}', '{"v":1,"lage":"drei","aufgabe":7,"klang":"ja"}'])
    assert.deepEqual(G.leseEinstellung(speicher({ "vk.lagen": kaputt }), [0, 2, 5, 7]), vorgabe, kaputt);
});

test("Einstellungen: unbekannte Felder (spätere Stufen) und die Versionsnummer bleiben beim Schreiben erhalten", () => {
  const s = speicher({ "vk.lagen": JSON.stringify({ v: 1, stand: { "3-2": [1, 0, 1] }, lage: 2 }) });
  G.schreibeEinstellung(s, { aufgabe: "finden" });
  assert.deepEqual(JSON.parse(s.m.get("vk.lagen")), { v: 1, stand: { "3-2": [1, 0, 1] }, lage: 2, aufgabe: "finden" });
});

test("Einstellungen: ein gesperrter Speicher stört nichts – es wird weder gelesen noch geworfen", () => {
  const gesperrt = { getItem() { throw new Error("gesperrt"); }, setItem() { throw new Error("gesperrt"); } };
  assert.deepEqual(G.leseEinstellung(gesperrt, [0]), { lage: 0, aufgabe: "beides", klang: true });
  assert.equal(G.schreibeEinstellung(gesperrt, { klang: false }), false);
});

test("Zeile der Einstellungen", () => {
  assert.equal(G.wahlZeile({ lage: 0, aufgabe: "beides", klang: true }), "0. Lage · beides · Klang an");
  assert.equal(G.wahlZeile({ lage: 7, aufgabe: "finden", klang: false }), "VII. Lage · Finden · Klang aus");
});

// ---------------------------------------------------------------- Die Seite
test("Seite: Kopfleiste, Handbuch-Kapitel, Stempel, nur 0, 2, 5, 7 und Stammtöne in der Oberfläche", () => {
  const h = lies("docs/lagen/index.html");
  assert.match(h, /<a href="\.\.\/handbuch\/lagen\.html" class="hilfe" target="_blank"/);
  assert.match(h, /<script src="\.\.\/js\/thema\.js\?v=[0-9a-f]{8}"><\/script>/);
  assert.match(h, /<link rel="stylesheet" href="lagen\.css\?v=[0-9a-f]{8}">/);
  assert.match(h, /<script type="module" src="lagen\.js\?v=[0-9a-f]{8}"><\/script>/);
  assert.match(h, /<script src="\.\.\/js\/synth\.js\?v=[0-9a-f]{8}"><\/script>/);
  assert.deepEqual([...h.matchAll(/<button data-v="(\d+)"[^>]*>(\d+)\. Lage<\/button>/g)].map((m) => +m[1]), [0, 2, 5, 7]);
  assert.ok(!/<a [^>]*gesang\/|Mikrofon|mikro/i.test(h), "kein Mikrofon, keine Verweise zum Gesangstrainer");
  const js = lies("docs/lagen/lagen.js");
  assert.match(js, /const LAGEN_ANGEBOT = \[0, 2, 5, 7\]/);
  assert.match(js, /const VORRAT = G\.STAMMTOENE/);
  assert.ok(!/confirm\(|alert\(/.test(js), "kein Browser-Dialog");
  assert.ok(!/fetch\(|https?:\/\//.test(js.replace('xmlns="http://www.w3.org/2000/svg"', "")), "nichts von fremden Servern (der SVG-Namensraum ist keine Adresse)");
});

test("Seite: das Handbuch-Kapitel gibt es und jede Handbuch-Seite verweist darauf", () => {
  assert.match(lies("docs/handbuch/lagen.html"), /<h1>Der Lagentrainer<\/h1>/);
  for (const f of ["index", "ueben", "lernpfad", "rueckmeldung", "mikrofon", "gesang", "pedal", "einstellungen", "lagen"])
    assert.match(lies(`docs/handbuch/${f}.html`), /<a href="lagen\.html"( aria-current="page")?>Lagentrainer<\/a>/, f);
});

test("Startseite: der Block „Lagentrainer“ hat eine eigene Klasse und einen Knopf; der Gesangstrainer bleibt der einzige seiner Klasse", () => {
  const h = lies("docs/index.html").replace(/<!--[\s\S]*?-->/g, "");
  const b = h.match(/<section class="song lagentrainer">([\s\S]*?)<\/section>/);
  assert.ok(b, "Block fehlt");
  assert.match(b[1], /<h2>🎸 Lagentrainer<\/h2>/);
  assert.match(b[1], /<a class="btn primary" href="lagen\/">Lagentrainer öffnen<\/a>/);
  assert.equal((h.match(/class="song gesangstrainer"/g) || []).length, 1);
  assert.ok(h.indexOf("song lagentrainer") > h.indexOf("song gesangstrainer"), "nach dem Gesangstrainer");
});
