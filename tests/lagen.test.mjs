// Lagentrainer (Konzept konzept/erledigt/lagentrainer.md, Stufe 1): die Logik in docs/js/griffbrett.js ohne Browser –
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
  assert.deepEqual(G.rundeAuswerten([]), { n: 0, punkte: 0, hoechstens: 0, antwortPunkte: 0, antwortHoechstens: 0, tempoPunkte: 0, tempoHoechstens: 0, fehlerfrei: 0, prozent: 0, sterne: 0, serie: 0, sass: [], nochNicht: [] });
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
  const vorgabe = { instrument: "gitarre", uke: "hoch", lage: 0, aufgabe: "beides", toene: "stamm", klang: true, antworten: "kreis" };
  const s = speicher();
  assert.deepEqual(G.leseEinstellung(s, [0, 2, 5, 7]), vorgabe);
  assert.ok(G.schreibeEinstellung(s, { lage: 5, klang: false }));
  assert.deepEqual(JSON.parse(s.m.get("vk.lagen")), { v: 1, lage: 5, klang: false });
  assert.deepEqual(G.leseEinstellung(s, [0, 2, 5, 7]), { instrument: "gitarre", uke: "hoch", lage: 5, aufgabe: "beides", toene: "stamm", klang: false, antworten: "kreis" });
  assert.equal(G.leseEinstellung(s, [0, 2]).lage, 0);                                  // Lage, die nicht angeboten wird
  for (const kaputt of ["{", "null", "[]", "5", '{"v":"x"}', '{"v":1,"lage":"drei","aufgabe":7,"toene":"viele","klang":"ja"}'])
    assert.deepEqual(G.leseEinstellung(speicher({ "vk.lagen": kaputt }), [0, 2, 5, 7]), vorgabe, kaputt);
});

test("Einstellungen: unbekannte Felder (spätere Stufen) und die Versionsnummer bleiben beim Schreiben erhalten", () => {
  const s = speicher({ "vk.lagen": JSON.stringify({ v: 1, stand: { "3-2": [1, 0, 1] }, lage: 2 }) });
  G.schreibeEinstellung(s, { aufgabe: "finden" });
  assert.deepEqual(JSON.parse(s.m.get("vk.lagen")), { v: 1, stand: { "3-2": [1, 0, 1] }, lage: 2, aufgabe: "finden" });
});

test("Einstellungen: ein gesperrter Speicher stört nichts – es wird weder gelesen noch geworfen", () => {
  const gesperrt = { getItem() { throw new Error("gesperrt"); }, setItem() { throw new Error("gesperrt"); } };
  assert.deepEqual(G.leseEinstellung(gesperrt, [0]), { instrument: "gitarre", uke: "hoch", lage: 0, aufgabe: "beides", toene: "stamm", klang: true, antworten: "kreis" });
  assert.equal(G.schreibeEinstellung(gesperrt, { klang: false }), false);
});

test("Zeile der Einstellungen", () => {
  assert.equal(G.wahlZeile({ lage: 0, aufgabe: "beides", klang: true }), "0. Lage · beides · Klang an");
  assert.equal(G.wahlZeile({ lage: 7, aufgabe: "finden", klang: false }), "VII. Lage · Finden · Klang aus");
});

// ---------------------------------------------------------------- Stand je Stelle, Gewicht, Bestwerte (Stufe 2)
const a = (r, t = null) => [r ? 1 : 0, r ? t : null];

test("Stand je Stelle aus den letzten drei Antworten: sitzt, geht, unsicher, neu (Abschnitt 4)", () => {
  assert.equal(G.standVon(undefined), "neu"); assert.equal(G.standVon([]), "neu");
  assert.equal(G.standVon([a(1, 1), a(1, 2), a(1, 2.9)]), "sitzt");           // alle drei richtig, Schnitt 2,0 s
  assert.equal(G.standVon([a(1, 3), a(1, 3), a(1, 3)]), "geht");              // Schnitt genau 3 s: nicht unter 3
  assert.equal(G.standVon([a(1, 5), a(1, 4), a(1, 1)]), "geht");              // alle richtig, aber langsam
  assert.equal(G.standVon([a(0), a(1, 1), a(1, 1)]), "geht");                 // die letzten zwei richtig
  assert.equal(G.standVon([a(1, 1), a(1, 1)]), "geht");                       // erst zwei Antworten: sitzt braucht drei
  assert.equal(G.standVon([a(1, 1)]), "geht");                                // eine richtige Antwort: die letzten (zwei) richtig
  assert.equal(G.standVon([a(0)]), "unsicher");
  assert.equal(G.standVon([a(1, 1), a(0)]), "unsicher");
  assert.equal(G.standVon([a(0), a(1, 1)]), "unsicher");
  assert.equal(G.standVon([a(1, 1), a(0), a(1, 1)]), "unsicher");
  assert.equal(G.standVon([a(1, 1), a(1, 1), a(1, 1), a(0), a(1, 1)]), "unsicher");   // nur die letzten drei zählen
  assert.equal(G.standVon([a(0), a(0), a(0), a(1, 1), a(1, 1), a(1, 1)]), "sitzt");
  assert.deepEqual(G.GEWICHT, { neu: 3, unsicher: 4, geht: 2, sitzt: 1 });
  const s = G.leererStand();
  assert.equal(G.gewichtAus(s)({ saite: 3, bund: 2 }), 3);
  G.lerne(s, { antworten: [{ stelle: { saite: 3, bund: 2 }, richtig: false, zeit: null }] });
  assert.equal(G.gewichtAus(s)({ saite: 3, bund: 2 }), 4);
});

test("Antworten einer Frage: Benennen die gefragte Stelle, Finden jede gefundene (mit Zeit), falsch angetippte und aufgelöste Stelle", () => {
  const b = G.starteFrage({ art: "benennen", lage: 7, stelle: { saite: 3, bund: 10 }, ton: 5 }, 2);
  G.antworte(b, 5, 3.04);
  assert.deepEqual(G.ergebnis(b).antworten, [{ stelle: { saite: 3, bund: 10 }, richtig: true, zeit: 1.04 }]);
  const bf = G.starteFrage({ art: "benennen", lage: 7, stelle: { saite: 3, bund: 10 }, ton: 5 }, 0);
  G.antworte(bf, 4, 2);
  assert.deepEqual(G.ergebnis(bf).antworten, [{ stelle: { saite: 3, bund: 10 }, richtig: false, zeit: null }]);
  const f = G.starteFrage(G.neueFrage({ lage: 2, art: "finden", zufall: () => 0, vorrat: [9] }), 0);   // A: 6/5, 3/2, 1/5
  G.tippe(f, { saite: 3, bund: 2 }, 1.5);
  G.tippe(f, { saite: 2, bund: 3 }, 2);                                         // D auf der H-Saite: falsch
  G.tippe(f, { saite: 6, bund: 5 }, 4);
  G.loese(f);                                                                    // 1/5 bleibt offen
  assert.deepEqual(G.ergebnis(f).antworten, [
    { stelle: { saite: 3, bund: 2 }, richtig: true, zeit: 1.5 }, { stelle: { saite: 6, bund: 5 }, richtig: true, zeit: 2.5 },
    { stelle: { saite: 2, bund: 3 }, richtig: false, zeit: null }, { stelle: { saite: 1, bund: 5 }, richtig: false, zeit: null }]);
});

test("Stand merken: je Stelle die letzten drei Antworten, Zeiten auf Zehntel", () => {
  const s = G.leererStand(), st = { saite: 4, bund: 7 };
  for (const [r, t] of [[1, 1.26], [1, 2], [0, null], [1, 4.04]]) G.lerne(s, { antworten: [{ stelle: st, richtig: !!r, zeit: t }] });
  assert.deepEqual(s.stellen["4.7"], [[1, 2], [0, null], [1, 4]]);
  assert.equal(G.standAn(s, st), "unsicher");
  assert.equal(G.standAn(s, { saite: 1, bund: 1 }), "neu");
});

// Eine Runde mit festem Zufall spielen: bei jedem Ton in `fehlerToene` absichtlich falsch antworten (Benennen: anderer Tonname,
// Finden: „Zeig’s mir“, der Ton ist nicht bekannt), sonst richtig und schnell. Die Fragen werden nach dem Stand gezogen – wie auf der Seite.
function spieleRunde(stand, { lage, art, z, fehlerToene = [], vorrat }) {
  const ergebnisse = [];
  let letzte = null;
  for (let nr = 0; nr < G.REGELN.runde; nr++) {
    const frage = G.neueFrage({ lage, art, vorrat, gewicht: G.gewichtAus(stand), zufall: z, letzte });
    const st = G.starteFrage(frage, 0);
    const falsch = fehlerToene.includes(frage.ton);
    if (frage.art === "benennen") G.antworte(st, falsch ? G.STAMMTOENE.find((k) => k !== frage.ton) : frage.ton, 1);
    else {
      if (falsch) G.loese(st);
      else for (const s of frage.stellen) G.tippe(st, s, 1);
    }
    const e = G.ergebnis(st); G.lerne(stand, e); ergebnisse.push(e); letzte = frage;
  }
  return ergebnisse;
}
// Wie oft ein Ton bei 4000 Fragen kommt (ohne „nicht zweimal hintereinander“ zu stören: jede Frage für sich gezogen)
function anteil(stand, { lage, art, ton, seed, vorrat }) {
  const z = zufall(seed); let n = 0;
  for (let i = 0; i < 4000; i++) if (G.neueFrage({ lage, art, vorrat, gewicht: G.gewichtAus(stand), zufall: z }).ton === ton) n++;
  return n / 4000;
}

test("Nach zwei Runden mit absichtlichen Fehlern auf einem Ton kommt dieser Ton nachweislich öfter (Benennen, fester Zufall)", () => {
  const A = 9, stand = G.leererStand();
  const davor = anteil(stand, { lage: 5, art: "benennen", ton: A, seed: 1 });
  const e = [...spieleRunde(stand, { lage: 5, art: "benennen", z: zufall(11), fehlerToene: [A] }), ...spieleRunde(stand, { lage: 5, art: "benennen", z: zufall(12), fehlerToene: [A] })];
  const fehlerAmA = e.filter((x) => x.ton === A && x.fehler > 0).length;
  assert.ok(fehlerAmA >= 2, `Voraussetzung: A wurde mindestens zweimal falsch beantwortet (${fehlerAmA})`);
  for (const x of e.filter((x) => x.ton !== A)) assert.equal(x.fehler, 0);
  const danach = anteil(stand, { lage: 5, art: "benennen", ton: A, seed: 1 });
  assert.ok(danach > davor * 1.5, `A kommt öfter: ${davor} → ${danach}`);
  // Jede Stelle mit A in Lage 5 (6/5, 4/7, 1/5), die falsch beantwortet wurde, hat mehr Gewicht als eine, die richtig beantwortet wurde
  const falschGefragt = G.stellenVonTon(5, A).filter((s) => G.standAn(stand, s) === "unsicher");
  assert.ok(falschGefragt.length >= 1);
  const richtigGefragt = G.stellenImVorrat(5).filter((s) => G.tonAn(s) !== A && G.standAn(stand, s) === "geht");
  assert.ok(richtigGefragt.length >= 1);
  assert.ok(G.gewichtAus(stand)(falschGefragt[0]) > G.gewichtAus(stand)(richtigGefragt[0]));
});

test("Dasselbe bei „Finden“: der nicht gewusste Ton wird öfter gezogen (Gewicht = höchstes seiner Stellen)", () => {
  const D = 2, stand = G.leererStand();
  const davor = anteil(stand, { lage: 2, art: "finden", ton: D, seed: 3 });
  const e = [...spieleRunde(stand, { lage: 2, art: "finden", z: zufall(21), fehlerToene: [D] }), ...spieleRunde(stand, { lage: 2, art: "finden", z: zufall(22), fehlerToene: [D] })];
  assert.ok(e.filter((x) => x.ton === D && x.aufgeloest).length >= 1, "Voraussetzung: D wurde mindestens einmal nicht gewusst");
  const danach = anteil(stand, { lage: 2, art: "finden", ton: D, seed: 3 });
  assert.ok(danach > davor * 1.5, `D kommt öfter: ${davor} → ${danach}`);
});

test("Finden: ein Fehltipp macht die angetippte Stelle unsicher – ihr Ton (der verwechselte) kommt öfter", () => {
  const stand = G.leererStand(), G7 = 7;
  const davor = anteil(stand, { lage: 2, art: "finden", ton: G7, seed: 4 });
  for (let i = 0; i < 2; i++) {   // „Wo ist ein A?“ – getippt wird ein G (3. Saite, Bund 0 liegt nicht in Lage 2; 1. Saite Bund 3 ist G)
    const st = G.starteFrage(G.neueFrage({ lage: 2, art: "finden", zufall: () => 0, vorrat: [9] }), 0);
    assert.equal(G.tippe(st, { saite: 1, bund: 3 }, 1).art, "falsch");
    for (const s of st.frage.stellen) G.tippe(st, s, 1.5);
    G.lerne(stand, G.ergebnis(st));
  }
  assert.equal(G.standAn(stand, { saite: 1, bund: 3 }), "unsicher");
  assert.equal(G.standAn(stand, { saite: 3, bund: 2 }), "geht");           // die gefundenen A: richtig
  assert.ok(anteil(stand, { lage: 2, art: "finden", ton: G7, seed: 4 }) > davor * 1.2);
});

test("Was sitzt, kommt seltener: nach drei schnellen richtigen Antworten sinkt das Gewicht einer Stelle auf 1", () => {
  const stand = G.leererStand(), st = { saite: 6, bund: 5 };   // A
  const vorher = G.gewichtAus(stand)(st);
  for (let i = 0; i < 3; i++) G.lerne(stand, { antworten: [{ stelle: st, richtig: true, zeit: 1.2 }] });
  assert.equal(G.standAn(stand, st), "sitzt"); assert.equal(G.gewichtAus(stand)(st), 1); assert.equal(vorher, 3);
  const z = zufall(5); let n = 0;
  for (let i = 0; i < 3000; i++) { const f = G.neueFrage({ lage: 5, art: "benennen", gewicht: G.gewichtAus(stand), zufall: z }); if (G.gleich(f.stelle, st)) n++; }
  const erwartet = 3000 * 1 / (1 + 3 * (G.stellenImVorrat(5).length - 1));   // Gewicht 1 gegen 3 bei allen anderen
  assert.ok(Math.abs(n - erwartet) < 0.3 * erwartet + 5, `${n} statt etwa ${Math.round(erwartet)}`);
});

test("Bestwerte: je Lage, Aufgabe und Tonvorrat die meisten Sterne und die meisten Punkte, je für sich", () => {
  const s = G.leererStand();
  let r = G.merkeBeste(s, 5, "beides", "stamm", { sterne: 2, punkte: 120 });
  assert.deepEqual(r, { sterne: 2, punkte: 120, rekord: true, davor: null });
  r = G.merkeBeste(s, 5, "beides", "stamm", { sterne: 1, punkte: 140 });
  assert.deepEqual(G.besteAn(s, 5, "beides"), { sterne: 2, punkte: 140 }); assert.ok(r.rekord);
  r = G.merkeBeste(s, 5, "beides", "stamm", { sterne: 1, punkte: 90 });
  assert.ok(!r.rekord); assert.deepEqual(r.davor, { sterne: 2, punkte: 140 });
  assert.equal(G.besteAn(s, 5, "finden"), null); assert.equal(G.besteAn(s, 7, "beides"), null);
  assert.equal(G.besteKey(5, "beides"), "5.beides.stamm");
});

test("Karte „Mein Griffbrett“: 96 Stellen, 59 mit Stammton; gezählt je Tonvorrat (E-4), je Lage dieselbe Rechnung", () => {
  assert.equal(G.alleStellen().length, 96);
  const s = G.leererStand();
  assert.deepEqual(G.zaehle(s), { gesamt: 59, sitzen: 0, je: { neu: 59, unsicher: 0, geht: 0, sitzt: 0 } });
  assert.equal(G.zaehle(s, G.alleStellen(), G.ALLE_TOENE).gesamt, 96);
  assert.equal(G.zaehle(s, G.stellen(0)).gesamt, 18); assert.equal(G.zaehle(s, G.stellen(2)).gesamt, 15);
  assert.equal(G.zaehle(s, G.stellen(5)).gesamt, 16); assert.equal(G.zaehle(s, G.stellen(7)).gesamt, 17);
  // 47 Stellen sitzen, zwei gehen, ein Ton mit Vorzeichen (außerhalb des Vorrats) sitzt auch und zählt nicht mit
  const stammStellen = G.alleStellen().filter((x) => G.istStammton(G.tonAn(x)));
  stammStellen.slice(0, 47).forEach((x) => { for (let i = 0; i < 3; i++) G.lerne(s, { antworten: [{ stelle: x, richtig: true, zeit: 1 }] }); });
  stammStellen.slice(47, 49).forEach((x) => G.lerne(s, { antworten: [{ stelle: x, richtig: true, zeit: 1 }] }));
  const mit = G.alleStellen().find((x) => !G.istStammton(G.tonAn(x)));
  for (let i = 0; i < 3; i++) G.lerne(s, { antworten: [{ stelle: mit, richtig: true, zeit: 1 }] });
  const z = G.zaehle(s);
  assert.deepEqual(z, { gesamt: 59, sitzen: 47, je: { neu: 10, unsicher: 0, geht: 2, sitzt: 47 } });
  assert.equal(G.sitzenText(z), "47 von 59 Stellen sitzen");
  assert.equal(G.zaehle(s, G.alleStellen(), G.ALLE_TOENE).sitzen, 48);
  assert.equal(G.sitzenText(G.zaehle(s, G.alleStellen(), G.ALLE_TOENE)), "48 von 96 Stellen sitzen");
});

// ---------------------------------------------------------------- Stand im Speicher (vk.lagen, überlebt das Neuladen)
test("Stand und Bestwerte überleben das Neuladen: schreiben, mit neuem Lesen wieder da; Einstellungen daneben bleiben", () => {
  const sp = speicher();
  G.schreibeEinstellung(sp, { lage: 5, aufgabe: "finden", klang: false });
  const s = G.leseStand(sp);
  assert.deepEqual(s, { stellen: {}, beste: {}, blitz: {}, abzeichen: {} });
  const st = { saite: 3, bund: 10 };
  for (let i = 0; i < 3; i++) G.lerne(s, { antworten: [{ stelle: st, richtig: true, zeit: 1.5 }] });
  G.lerne(s, { antworten: [{ stelle: { saite: 1, bund: 1 }, richtig: false, zeit: null }] });
  G.merkeBeste(s, 5, "beides", "stamm", { sterne: 3, punkte: 148 });
  assert.ok(G.schreibeStand(sp, s));
  const roh = JSON.parse(sp.m.get("vk.lagen"));
  assert.deepEqual(roh, { v: 1, lage: 5, aufgabe: "finden", klang: false,
    instrumente: { gitarre: { stellen: { "3.10": [[1, 1.5], [1, 1.5], [1, 1.5]], "1.1": [[0, null]] }, beste: { "5.beides.stamm": { sterne: 3, punkte: 148 } }, blitz: {}, abzeichen: {} } } });
  const neu = G.leseStand(sp);                                         // „Neuladen“: alles frisch aus dem Speicher gelesen
  assert.equal(G.standAn(neu, st), "sitzt"); assert.equal(G.standAn(neu, { saite: 1, bund: 1 }), "unsicher");
  assert.deepEqual(G.besteAn(neu, 5, "beides"), { sterne: 3, punkte: 148 });
  assert.deepEqual(G.leseEinstellung(sp, [0, 2, 5, 7]), { instrument: "gitarre", uke: "hoch", lage: 5, aufgabe: "finden", toene: "stamm", klang: false, antworten: "kreis" });
  // eine Einstellung ändern lässt den Stand stehen, und umgekehrt
  G.schreibeEinstellung(sp, { klang: true });
  assert.deepEqual(JSON.parse(sp.m.get("vk.lagen")).instrumente, roh.instrumente);
  G.schreibeStand(sp, neu);
  assert.equal(JSON.parse(sp.m.get("vk.lagen")).klang, true);
});

test("Stand: Einstellungen aus Stufe 1 ohne Stand lesen sich als leerer Stand; fremde Instrumente und unbekannte Felder bleiben beim Schreiben", () => {
  const sp = speicher({ "vk.lagen": JSON.stringify({ v: 1, lage: 2, aufgabe: "benennen", klang: true, spaeter: { x: 1 }, instrumente: { ebass: { stellen: { "1.1": [[1, 1]] }, beste: {} } } }) });
  const s = G.leseStand(sp);
  assert.deepEqual(s, G.leererStand());
  G.lerne(s, { antworten: [{ stelle: { saite: 2, bund: 3 }, richtig: true, zeit: 2 }] });
  G.schreibeStand(sp, s);
  const roh = JSON.parse(sp.m.get("vk.lagen"));
  assert.deepEqual(roh.spaeter, { x: 1 });
  assert.deepEqual(roh.instrumente.ebass, { stellen: { "1.1": [[1, 1]] }, beste: {} });
  assert.deepEqual(roh.instrumente.gitarre.stellen, { "2.3": [[1, 2]] });
  assert.equal(G.leseStand(sp, "ebass").stellen["1.1"].length, 1);       // Stufe 5: je Instrument getrennt
  assert.deepEqual(G.leseEinstellung(sp, [0, 2]), { instrument: "gitarre", uke: "hoch", lage: 2, aufgabe: "benennen", toene: "stamm", klang: true, antworten: "kreis" });
});

test("Stand: Kaputtes und Gesperrtes wird still ersetzt, nie geworfen", () => {
  for (const kaputt of ["{", "null", "[]", "5", '{"v":1,"instrumente":5}', '{"v":1,"instrumente":[]}', '{"v":1,"instrumente":{"gitarre":7}}',
    '{"v":1,"instrumente":{"gitarre":{"stellen":"x","beste":[1]}}}'])
    assert.deepEqual(G.leseStand(speicher({ "vk.lagen": kaputt })), G.leererStand(), kaputt);
  // einzelne schlechte Einträge fallen weg, gute bleiben
  const gemischt = { v: 1, instrumente: { gitarre: {
    stellen: { "3.10": [[1, 2], [1, 2], [1, 2], [0, null]], "7.1": [[1, 1]], "3.16": [[1, 1]], "2.2": "x", "1.1": [[2, 1]], "4.4": [[1, "schnell"]], "5.5": [[1, 1], null] },
    beste: { "5.beides.stamm": { sterne: 3, punkte: 99.6 }, "13.beides.stamm": { sterne: 1, punkte: 1 }, "5.beides.stamm2": { sterne: 1, punkte: 1 }, "0.finden.alle": { sterne: 4, punkte: 1 }, "2.finden.stamm": { sterne: 1, punkte: -3 } } } } };
  const s = G.leseStand(speicher({ "vk.lagen": JSON.stringify(gemischt) }));
  assert.deepEqual(s.stellen, { "3.10": [[1, 2], [1, 2], [0, null]], "5.5": [[1, 1]] });
  assert.deepEqual(s.beste, { "5.beides.stamm": { sterne: 3, punkte: 100 } });
  const gesperrt = { getItem() { throw new Error("gesperrt"); }, setItem() { throw new Error("gesperrt"); } };
  assert.deepEqual(G.leseStand(gesperrt), G.leererStand());
  assert.equal(G.schreibeStand(gesperrt, s), false); assert.equal(G.loescheStand(gesperrt), false);
  // ein kaputter Eintrag wird beim nächsten Schreiben ersetzt, ohne dass etwas hängen bleibt
  const sp = speicher({ "vk.lagen": "{" });
  assert.ok(G.schreibeStand(sp, G.leererStand()));
  assert.deepEqual(JSON.parse(sp.m.get("vk.lagen")), { v: 1, instrumente: { gitarre: { stellen: {}, beste: {}, blitz: {}, abzeichen: {} } } });
});

test("Stand zurücksetzen: Stellen und Bestwerte des Instruments weg, Lage, Aufgabe, Klang und andere Instrumente bleiben", () => {
  const sp = speicher({ "vk.lagen": JSON.stringify({ v: 1, lage: 7, aufgabe: "finden", klang: false,
    instrumente: { gitarre: { stellen: { "3.10": [[1, 1]] }, beste: { "7.finden.stamm": { sterne: 1, punkte: 80 } } }, bass: { stellen: { "1.1": [[1, 1]] }, beste: {} } } }) });
  assert.ok(G.loescheStand(sp));
  const roh = JSON.parse(sp.m.get("vk.lagen"));
  assert.deepEqual(roh, { v: 1, lage: 7, aufgabe: "finden", klang: false, instrumente: { bass: { stellen: { "1.1": [[1, 1]] }, beste: {} } } });
  assert.deepEqual(G.leseStand(sp), G.leererStand());
});

// ---------------------------------------------------------------- Stufe 3: alle Töne, alle Lagen (E-3, E-5, E-11, Abschnitt 3.4)
// Die Namen der zwölf Töne, unabhängig von der Logik hingeschrieben (Halbtonkette ab C): beide Schreibweisen, B = Ais, H
const PAARE = [["C"], ["Cis", "Des"], ["D"], ["Dis", "Es"], ["E"], ["F"], ["Fis", "Ges"], ["G"], ["Gis", "As"], ["A"], ["B", "Ais"], ["H"]];
const namenAn = (saite, bund) => PAARE[(PAARE.findIndex((n) => n.includes(LEER[saite - 1])) + bund) % 12];

test("jede Stelle von Bund 0 bis 15 hat ihren Ton mit beiden Namen (96 Stellen, 37 davon mit Vorzeichen)", () => {
  let mit = 0, n = 0;
  for (const st of G.alleStellen()) {
    n++;
    const erw = namenAn(st.saite, st.bund), k = G.tonAn(st);
    assert.deepEqual(G.NAMEN[k], erw, `${G.stellenText(st)}`);
    assert.equal(G.tonText(k), erw.join(" = ")); assert.equal(G.tonKnopf(k), erw.join(" / ")); assert.equal(G.tonPaar(k), erw.join("/"));
    assert.ok(erw.includes(G.tonName(k)), "der Name auf der Seite ist einer der beiden");
    if (erw.length === 2) mit++;
  }
  assert.equal(n, 96);
  assert.equal(mit, 96 - G.zaehle(G.leererStand(), G.alleStellen(), G.STAMMTOENE).gesamt);   // 96 − 59 Stellen
  assert.equal(G.zaehle(G.leererStand(), G.alleStellen(), G.ALLE_TOENE).gesamt, 96);
  // jede der zwölf Tonklassen hat entweder einen oder zwei Namen, die Töne mit Vorzeichen genau zwei
  assert.deepEqual(G.NAMEN.map((x) => x.length), [1, 2, 1, 2, 1, 1, 2, 1, 2, 1, 2, 1]);
  assert.deepEqual(G.NAMEN, PAARE);
});

test("„Wo ist überall ein Ges?“ und „… ein Fis?“ verlangen dieselben Stellen – in jeder Lage 0–12, auch beim Antippen", () => {
  for (const lage of G.ALLE_LAGEN) {
    const ges = G.neueFrage({ lage, art: "finden", vorrat: [6], zufall: () => 0.1 });   // 0,1 < 0,5: der zweite Name
    const fis = G.neueFrage({ lage, art: "finden", vorrat: [6], zufall: () => 0.9 });   // der erste Name
    assert.equal(G.frageName(ges), "Ges"); assert.equal(G.frageName(fis), "Fis");
    assert.equal(ges.ton, fis.ton); assert.equal(ges.ton, 6);
    assert.deepEqual(ges.stellen, fis.stellen);
    // unabhängig nachgezählt: alle Stellen der Lage, deren Ton Fis/Ges heißt
    const soll = G.stellen(lage).filter((st) => namenAn(st.saite, st.bund).includes("Fis")).map(G.stellenKey).sort();
    assert.deepEqual(ges.stellen.map(G.stellenKey).sort(), soll, G.lageName(lage));
    assert.ok(soll.length >= 1, "in jeder Lage liegt der Ton mindestens einmal");
    // antippen: beide Fragen sind mit denselben Tipps gelöst, eine falsche Stelle ist in beiden falsch
    const falsch = G.stellen(lage).find((st) => G.tonAn(st) !== 6);
    for (const frage of [ges, fis]) {
      const st = G.starteFrage(frage, 0);
      assert.equal(G.tippe(st, falsch, 1).art, "falsch");
      for (const stelle of frage.stellen) G.tippe(st, stelle, 2);
      assert.ok(st.fertig); assert.equal(G.ergebnis(st).fehler, 1);
    }
  }
});

test("Finden mit Vorzeichen wechselt den Namen nach Zufall; Stammtöne bleiben bei ihrem einen Namen und brauchen den Zufall dafür nicht", () => {
  const z = zufall(11), gezaehlt = { n: 0 }, zaehler = () => { gezaehlt.n++; return z(); };
  const namen = { 1: new Set(), 6: new Set() };
  for (let i = 0; i < 400; i++) {
    const f = G.neueFrage({ lage: 5, art: "finden", vorrat: G.ALLE_TOENE, zufall: z });
    assert.ok(f.name === 0 || f.name === 1);
    if (G.istStammton(f.ton)) assert.equal(f.name, 0, "ein Stammton hat nur einen Namen");
    else { assert.ok(G.NAMEN[f.ton].includes(G.frageName(f))); (namen[f.ton] ||= new Set()).add(G.frageName(f)); }
  }
  for (const [k, set] of Object.entries(namen)) if (set.size) assert.equal(set.size, 2, `${G.tonText(+k)}: beide Namen kommen vor`);
  // ein Stammton nimmt dem Zufall nichts weg: dieselbe Folge wie vor Stufe 3
  G.neueFrage({ lage: 5, art: "finden", vorrat: G.STAMMTOENE, zufall: zaehler });
  assert.equal(gezaehlt.n, 1);
  // die Hälfte etwa je Name
  const ges = Array.from({ length: 600 }, () => G.neueFrage({ lage: 5, art: "finden", vorrat: [6], zufall: z })).filter((f) => f.name === 1).length;
  assert.ok(ges > 240 && ges < 360, `Ges ${ges} von 600`);
});

test("Benennen mit Vorzeichen: ein Knopf je Ton mit beiden Namen, jede der beiden Schreibweisen ist richtig (derselbe Ton)", () => {
  const stelle = { saite: 4, bund: 4 };   // D-Saite, Bund 4 = Fis / Ges
  assert.equal(G.tonKnopf(G.tonAn(stelle)), "Fis / Ges");
  const f = { art: "benennen", lage: 2, stelle, ton: G.tonAn(stelle) };
  const st = G.starteFrage(f, 0);
  assert.equal(G.antworte(st, 6, 2).art, "richtig");   // der Knopf „Fis / Ges“ ist ein Knopf: eine Tonklasse
  assert.equal(G.antworte(G.starteFrage(f, 0), 7, 2).art, "falsch");
  // jede Stelle: die Frage hat genau eine richtige Antwort, der Knopf des Tons
  for (const s of G.alleStellen()) assert.equal(G.antworte(G.starteFrage({ art: "benennen", lage: 0, stelle: s, ton: G.tonAn(s) }, 0), G.tonAn(s), 1).art, "richtig");
});

test("Benennen mit allen zwölf Tönen zieht Stellen aus dem ganzen Griffbrett der Lage, auch mit Vorzeichen", () => {
  const z = zufall(3), gesehen = new Set();
  for (let i = 0; i < 400; i++) {
    const f = G.neueFrage({ lage: 12, art: "benennen", vorrat: G.ALLE_TOENE, zufall: z });
    assert.ok(G.inLage(12, f.stelle)); gesehen.add(f.ton);
  }
  assert.equal(gesehen.size, 12, "alle zwölf Töne kommen dran");
  assert.deepEqual(G.lageBuende(12), { von: 12, bis: 15, leer: false });   // E-11: die 12. Lage reicht bis Bund 15
  assert.equal(G.stellen(12).length, 24);
});

test("Tasten am Rechner: C D E F G A H, B ist B (Ais), Umschalt + C D F G A sind die Töne mit Kreuz – nur im Vorrat", () => {
  const stamm = G.STAMMTOENE, alle = G.ALLE_TOENE;
  assert.deepEqual("cdefgah".split("").map((t) => G.tonVonTaste(t, false, stamm)), [0, 2, 4, 5, 7, 9, 11]);
  assert.deepEqual("CDEFGAH".split("").map((t) => G.tonVonTaste(t, false, stamm)), [0, 2, 4, 5, 7, 9, 11], "Großbuchstabe (Caps Lock) wie klein");
  assert.equal(G.tonVonTaste("b", false, stamm), null, "mit Stammtönen gibt es kein B");
  assert.equal(G.tonVonTaste("b", false, alle), 10); assert.equal(G.tonName(10), "B");
  assert.deepEqual("cdfga".split("").map((t) => G.tonVonTaste(t, true, alle)), [1, 3, 6, 8, 10]);   // Cis Dis Fis Gis Ais
  for (const k of [1, 3, 6, 8, 10]) assert.ok(!G.istStammton(k));
  assert.equal(G.tonVonTaste("e", true, alle), 4, "Umschalt + E: es gibt kein Eis, der Buchstabe gilt");
  assert.equal(G.tonVonTaste("f", true, stamm), 5, "mit Stammtönen gilt Umschalt + F wie bisher als F");
  for (const taste of ["Enter", " ", "x", "1", "#", "Shift"]) assert.equal(G.tonVonTaste(taste, false, alle), null, taste);
  // jede Tonklasse ist mit den Tasten erreichbar
  const erreicht = new Set();
  for (const t of "abcdefgh") for (const u of [false, true]) { const k = G.tonVonTaste(t, u, alle); if (k !== null) erreicht.add(k); }
  assert.equal(erreicht.size, 12);
});

test("Einstellung „Töne“: Stammtöne · alle zwölf, Vorgabe Stammtöne, gemerkt in vk.lagen; Unbekanntes wird still ersetzt; alter Stand bleibt", () => {
  assert.deepEqual(G.TOENE, ["stamm", "alle"]);
  assert.equal(G.vorratVon("stamm"), G.STAMMTOENE); assert.equal(G.vorratVon("alle"), G.ALLE_TOENE); assert.equal(G.vorratVon("x"), G.STAMMTOENE);
  const sp = speicher({ "vk.lagen": JSON.stringify({ v: 1, lage: 2, aufgabe: "finden", klang: true, instrumente: { gitarre: { stellen: { "1.1": [[1, 1]] }, beste: { "2.finden.stamm": { sterne: 2, punkte: 120 } } } } }) });
  assert.equal(G.leseEinstellung(sp, G.ALLE_LAGEN).toene, "stamm", "ein Speicher aus Stufe 1 und 2 ohne „toene“");
  assert.ok(G.schreibeEinstellung(sp, { toene: "alle" }));
  assert.equal(G.leseEinstellung(sp, G.ALLE_LAGEN).toene, "alle");
  const roh = JSON.parse(sp.m.get("vk.lagen"));
  assert.equal(roh.toene, "alle"); assert.deepEqual(roh.instrumente.gitarre.beste, { "2.finden.stamm": { sterne: 2, punkte: 120 } }, "der Stand bleibt");
  assert.equal(G.leseEinstellung(speicher({ "vk.lagen": '{"v":1,"toene":"viele"}' }), [0]).toene, "stamm");
  assert.equal(G.wahlZeile({ lage: 0, aufgabe: "beides", toene: "alle", klang: true }), "0. Lage · beides · alle zwölf Töne · Klang an");
  assert.equal(G.wahlZeile({ lage: "gemischt", aufgabe: "benennen", toene: "stamm", klang: false }), "gemischt · Benennen · Klang aus");
  assert.equal(G.wahlZeile({ lage: 12, aufgabe: "finden", klang: true }), "XII. Lage · Finden · Klang an");
});

test("Lagen: alle 13 sind wählbar (0 · 2 · 5 · 7 groß, die übrigen unter „weitere Lagen“), dazu „gemischt“; jede ist frei (E-5)", () => {
  assert.deepEqual(G.ALLE_LAGEN, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(G.FOKUS_LAGEN, [0, 2, 5, 7]); assert.deepEqual(G.WEITERE_LAGEN, [1, 3, 4, 6, 8, 9, 10, 11, 12]);
  assert.deepEqual([...G.FOKUS_LAGEN, ...G.WEITERE_LAGEN].sort((a, b) => a - b), G.ALLE_LAGEN);
  const angebot = [...G.ALLE_LAGEN, G.GEMISCHT];
  for (const lage of angebot) assert.equal(G.leseEinstellung(speicher({ "vk.lagen": JSON.stringify({ v: 1, lage }) }), angebot).lage, lage, String(lage));
  assert.equal(G.leseEinstellung(speicher({ "vk.lagen": '{"v":1,"lage":13}' }), angebot).lage, 0);
  assert.equal(G.lageName("gemischt"), "gemischt");
  for (const lage of G.ALLE_LAGEN) {
    assert.equal(G.stellen(lage).length, lage === 0 ? 30 : 24);
    for (const k of G.ALLE_TOENE) assert.ok(G.stellenVonTon(lage, k).length >= 1, `${G.lageName(lage)}: ${G.tonText(k)} fehlt`);
  }
});

test("„Nächste Lage“ (E-24): erst 0 → 2 → 5 → 7, dann I., III., IV., VI., VIII. … XII., nach der XII. wieder die 0. Lage", () => {
  assert.deepEqual(G.LAGEN_FOLGE, [0, 2, 5, 7, 1, 3, 4, 6, 8, 9, 10, 11, 12]);
  assert.deepEqual([...G.LAGEN_FOLGE].sort((a, b) => a - b), G.ALLE_LAGEN, "jede Lage genau einmal");
  const gang = []; let l = 0;
  for (let i = 0; i < 14; i++) { gang.push(l); l = G.naechsteLageNach(l); }
  assert.deepEqual(gang, [0, 2, 5, 7, 1, 3, 4, 6, 8, 9, 10, 11, 12, 0]);
});

test("„gemischt“: Fragen aus den Lagen mit einem Stern (irgendeine Aufgabe, irgendein Tonvorrat); ohne Stern gibt es keine Lage", () => {
  const s = G.leererStand();
  assert.deepEqual(G.lagenMitStern(s), []);
  G.merkeBeste(s, 5, "beides", "stamm", { sterne: 0, punkte: 40 });      // gespielt, aber noch kein Stern
  assert.deepEqual(G.lagenMitStern(s), []);
  G.merkeBeste(s, 3, "finden", "alle", { sterne: 1, punkte: 90 });
  G.merkeBeste(s, 9, "benennen", "stamm", { sterne: 3, punkte: 148 });
  G.merkeBeste(s, "gemischt", "beides", "stamm", { sterne: 3, punkte: 148 });   // ein Stern in „gemischt“ macht keine Lage
  assert.deepEqual(G.lagenMitStern(s), [3, 9]);
  assert.equal(G.besteSterne(s, 3, "alle"), 1); assert.equal(G.besteSterne(s, 3, "stamm"), 0); assert.equal(G.besteSterne(s, 9, "stamm"), 3);
  assert.throws(() => G.neueFrage({ lage: G.GEMISCHT, lagen: [], art: "benennen" }), RangeError);
});

test("„gemischt“ zieht die Lage zuerst, dann wie sonst; die Frage trägt die gezogene Lage; Unsicheres einer Lage zieht diese öfter", () => {
  const z = zufall(21), lagen = [0, 5, 9], je = { 0: 0, 5: 0, 9: 0 };
  for (const art of ["benennen", "finden"]) for (let i = 0; i < 300; i++) {
    const f = G.neueFrage({ lage: G.GEMISCHT, lagen, art, vorrat: G.ALLE_TOENE, zufall: z });
    assert.ok(lagen.includes(f.lage)); je[f.lage]++;
    if (art === "benennen") assert.ok(G.inLage(f.lage, f.stelle)); else assert.deepEqual(f.stellen, G.stellenVonTon(f.lage, f.ton));
  }
  for (const l of lagen) assert.ok(je[l] > 120, `Lage ${l}: ${je[l]} von 600`);
  // mit Gewichten: lauter Unsicheres in der 9. Lage – sie kommt viel öfter
  const gewicht = (st) => (G.inLage(9, st) && !G.inLage(5, st) && !G.inLage(0, st) ? 40 : 1);
  const mal = { 0: 0, 5: 0, 9: 0 };
  for (let i = 0; i < 600; i++) mal[G.neueFrage({ lage: G.GEMISCHT, lagen, art: "benennen", zufall: z, gewicht }).lage]++;
  assert.ok(mal[9] > mal[0] * 3 && mal[9] > mal[5] * 3, JSON.stringify(mal));
  // nur eine Lage: immer sie
  assert.equal(G.neueFrage({ lage: G.GEMISCHT, lagen: [7], art: "benennen", zufall: z }).lage, 7);
});

test("Bestwerte für „gemischt“ (eigener Schlüssel) und für beide Tonvorräte überleben das Neuladen; alter Stand geht nicht verloren", () => {
  const sp = speicher({ "vk.lagen": JSON.stringify({ v: 1, instrumente: { gitarre: { stellen: { "3.10": [[1, 1]] }, beste: { "5.beides.stamm": { sterne: 2, punkte: 130 }, "0.finden.alle": { sterne: 1, punkte: 90 } } } } }) });
  const s = G.leseStand(sp);
  assert.deepEqual(G.besteAn(s, 5, "beides"), { sterne: 2, punkte: 130 }); assert.deepEqual(G.besteAn(s, 0, "finden", "alle"), { sterne: 1, punkte: 90 });
  assert.equal(G.besteKey(G.GEMISCHT, "beides", "alle"), "gemischt.beides.alle");
  G.merkeBeste(s, G.GEMISCHT, "beides", "alle", { sterne: 2, punkte: 120 });
  G.merkeBeste(s, 12, "benennen", "alle", { sterne: 3, punkte: 150 });
  assert.ok(G.schreibeStand(sp, s));
  const neu = G.leseStand(sp);
  assert.deepEqual(G.besteAn(neu, G.GEMISCHT, "beides", "alle"), { sterne: 2, punkte: 120 });
  assert.deepEqual(G.besteAn(neu, 12, "benennen", "alle"), { sterne: 3, punkte: 150 });
  assert.deepEqual(G.besteAn(neu, 5, "beides"), { sterne: 2, punkte: 130 }, "der alte Stand bleibt");
  assert.deepEqual(neu.stellen, { "3.10": [[1, 1]] });
  // Unerlaubtes wird still verworfen
  const kaputt = speicher({ "vk.lagen": JSON.stringify({ v: 1, instrumente: { gitarre: { stellen: {}, beste: { "13.finden.stamm": { sterne: 1, punkte: 1 }, "gemischt.viele.stamm": { sterne: 1, punkte: 1 }, "gemischt.beides.alle": { sterne: 1, punkte: 5 } } } } }) });
  assert.deepEqual(Object.keys(G.leseStand(kaputt).beste), ["gemischt.beides.alle"]);
});

test("Stand je Tonvorrat: die Zählung „n von 59“ bzw. „n von 96“ folgt dem Vorrat, jede Lage zählt ihre Stellen im Vorrat", () => {
  const s = G.leererStand();
  for (const st of G.alleStellen()) G.lerne(s, { antworten: [{ stelle: st, richtig: false, zeit: null }] });
  assert.equal(G.sitzenText(G.zaehle(s, G.alleStellen(), G.vorratVon("stamm"))), "0 von 59 Stellen sitzen");
  assert.equal(G.sitzenText(G.zaehle(s, G.alleStellen(), G.vorratVon("alle"))), "0 von 96 Stellen sitzen");
  for (const lage of G.ALLE_LAGEN) assert.equal(G.zaehle(s, G.stellen(lage), G.ALLE_TOENE).gesamt, G.stellen(lage).length);
});

// ---------------------------------------------------------------- Die Seite
test("Seite: Kopfleiste, Handbuch-Kapitel, Stempel, alle Lagen und beide Tonvorräte in der Oberfläche", () => {
  const h = lies("docs/lagen/index.html");
  assert.match(h, /<a href="\.\.\/handbuch\/lagen\.html" class="hilfe" target="_blank"/);
  assert.match(h, /<script src="\.\.\/js\/thema\.js\?v=[0-9a-f]{8}"><\/script>/);
  assert.match(h, /<link rel="stylesheet" href="lagen\.css\?v=[0-9a-f]{8}">/);
  assert.match(h, /<script type="module" src="lagen\.js\?v=[0-9a-f]{8}"><\/script>/);
  assert.match(h, /<script src="\.\.\/js\/synth\.js\?v=[0-9a-f]{8}"><\/script>/);
  // Stufe 3: 0 · 2 · 5 · 7 groß, „weitere Lagen“ klappt 1, 3, 4, 6, 8–12 auf, dazu „gemischt“ (E-5: alles frei wählbar)
  assert.deepEqual([...h.matchAll(/<button data-v="(\d+)"[^>]*>(\d+)\. Lage<\/button>/g)].map((m) => +m[1]), [0, 2, 5, 7]);
  const mehr = h.match(/id="lageMehr"[^>]*>([\s\S]*?)<\/div>/)[1];
  assert.deepEqual([...mehr.matchAll(/<button data-v="(\d+)"/g)].map((m) => +m[1]), [1, 3, 4, 6, 8, 9, 10, 11, 12]);
  assert.match(h, /id="lageMehr"[^>]* hidden>/, "die weiteren Lagen sind zu Beginn zugeklappt");
  assert.match(h, /id="mehrBtn"[^>]*aria-expanded="false"/); assert.match(h, /<button data-v="gemischt"/);
  assert.deepEqual([...h.match(/id="toene"[^>]*>([\s\S]*?)<\/div>/)[1].matchAll(/<button data-v="(\w+)"/g)].map((m) => m[1]), ["stamm", "alle"]);
  assert.ok(!/<a [^>]*gesang\/|Mikrofon|mikro/i.test(h), "kein Mikrofon, keine Verweise zum Gesangstrainer");
  const js = lies("docs/lagen/lagen.js");
  assert.match(js, /const LAGEN_ANGEBOT = \[\.\.\.G\.ALLE_LAGEN, G\.GEMISCHT\]/);
  assert.match(js, /const vorrat = \(\) => G\.vorratVon\(cfg\.toene\)/);
  assert.ok(!/confirm\(|alert\(/.test(js), "kein Browser-Dialog");
  assert.ok(!/fetch\(|https?:\/\//.test(js.replaceAll('xmlns="http://www.w3.org/2000/svg"', "")), "nichts von fremden Servern (der SVG-Namensraum ist keine Adresse)");
});

test("Seite Stufe 2: drei Ansichten, Zurücksetzen mit Rückfrage im Seitentext, Stand aus dem gemerkten Speicher, Fragen nach Gewicht", () => {
  const h = lies("docs/lagen/index.html"), js = lies("docs/lagen/lagen.js");
  for (const id of ["zuLagen", "zuKarte", "lagenAnsicht", "karteAnsicht", "kacheln", "karte", "karteZeile", "legende", "lagenZurueck", "karteZurueck", "resetBtn", "rueckfrage", "loeschBtn", "abbrBtn", "eBest"])
    assert.match(h, new RegExp(`id="${id}"`), id);
  assert.match(h, /<button id="loeschBtn"[^>]*>Wirklich löschen<\/button>/);
  assert.match(h, /id="rueckfrage"[^>]* hidden>/, "die Rückfrage ist zu Beginn zu");
  assert.match(h, /id="lagenAnsicht"[^>]* hidden>/); assert.match(h, /id="karteAnsicht"[^>]* hidden>/);
  assert.match(js, /G\.leseStand\(speicher, cfg\.instrument\)/); assert.match(js, /G\.schreibeStand\(speicher, stand, cfg\.instrument\)/); assert.match(js, /G\.loescheStand\(speicher, cfg\.instrument\)/);
  assert.match(js, /gewicht: G\.gewichtAus\(stand\)/, "die Fragen werden nach dem Stand gezogen");
  assert.match(js, /G\.lerne\(stand, e\)/); assert.match(js, /G\.merkeBeste\(stand, R\.lage, R\.aufgabe, R\.toene, a\)/);
  // E-6: die Karte ist nur zum Ansehen – kein Klick, keine Tippfläche
  const karte = js.slice(js.indexOf("function zeichneKarte"), js.indexOf("function zeichneLegende"));
  assert.ok(karte.length > 200 && !/tabindex|role="button"|addEventListener|class="stelle/.test(karte), "Karte: nichts zum Tippen");
  assert.ok(!/data-saite/.test(karte));
});

test("Seite: das Handbuch-Kapitel gibt es und jede Handbuch-Seite verweist darauf", () => {
  assert.match(lies("docs/handbuch/lagen.html"), /<h1>Der Lagentrainer<\/h1>/);
  for (const f of ["index", "ueben", "lernpfad", "rueckmeldung", "mikrofon", "gesang", "pedal", "einstellungen", "lagen"])
    assert.match(lies(`docs/handbuch/${f}.html`), /<a href="lagen\.html"( aria-current="page")?>Lagentrainer<\/a>/, f);
});

test("Startseite: der Block „Lagentrainer“ hat eine eigene Klasse und einen Knopf; der Gesangstrainer bleibt der einzige seiner Klasse", () => {
  const h = lies("docs/index.html").replace(/<!--[\s\S]*?-->/g, "");
  const b = h.match(/<section class="song lagentrainer"[^>]*>([\s\S]*?)<\/section>/);
  assert.ok(b, "Block fehlt");
  assert.match(b[1], /<h2>🎸 Lagentrainer<\/h2>/);
  // E-13: je Instrument ein Knopf, die Seite öffnet mit diesem Instrument (Symbole wie in besetzung.toml)
  assert.deepEqual([...b[1].matchAll(/<a class="btn primary" href="lagen\/\?instrument=([a-z-]+)">([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]),
    [["gitarre", "🎸 Gitarre"], ["e-bass", "🎸 E-Bass"], ["ukulele", "🪕 Ukulele"]]);
  assert.equal((h.match(/class="song gesangstrainer"/g) || []).length, 1);
  assert.ok(h.indexOf("song lagentrainer") > h.indexOf("song gesangstrainer"), "nach dem Gesangstrainer");
});

test("Seite Stufe 3: Töne und Lagen in den Einstellungen, 12 Knöpfe bei „Benennen“, Startbild ohne doppelte „10 Fragen“, Kacheln für alle Lagen", () => {
  const h = lies("docs/lagen/index.html"), js = lies("docs/lagen/lagen.js"), css = lies("docs/lagen/lagen.css");
  for (const id of ["toene", "mehrBtn", "lageMehr", "lage2", "kachelnMehr", "kachelGemischt"]) assert.match(h, new RegExp(`id="${id}"`), id);
  assert.match(js, /function baueTasten\(\)/); assert.match(js, /G\.tonVonTaste\(e\.key, e\.shiftKey, G\.vorratVon\(R\.toene\)\)/);
  assert.match(css, /\.tasten\.alle \{ display: grid; grid-template-columns: repeat\(14, 1fr\)/);
  // zwei Reihen wie ein Klavier: Töne mit Vorzeichen oben (Zeile 1), Stammtöne unten (Zeile 2), jeder Knopf zwei von 14 Spalten breit
  assert.match(js, /grid-row:\$\{schwarz \? 1 : 2\}/); assert.match(js, /span 2/);
  // das Startbild sagt „10 Fragen“ nur einmal (die Leiste), nicht noch einmal im Satz darunter
  const bereit = /function bereitStellen\(\) \{[\s\S]*?\n\}\n/.exec(js)[0];
  assert.equal((bereit.match(/REGELN\.runde/g) || []).length, 1);
  assert.ok(!/\$\{G\.REGELN\.runde\} Fragen –/.test(bereit));
  // „gemischt“ ohne Stern erklärt sich im Startbild und lässt „Runde starten“ nicht zu
  assert.match(bereit, /noch keine/); assert.match(bereit, /startRundeBtn"\)\.disabled = !R\.lagen\.length/);
  // „Nächste Lage“: nach der 12. und bei „gemischt“ gibt es keine
  assert.match(js, /naechsteBtn"\)\.hidden = R\.lage === G\.GEMISCHT/); assert.match(js, /G\.naechsteLageNach\(R\.lage\)/);
  // das Startbild „gemischt“: bei einer Lage „in der II. Lage“, bei mehreren „in den Lagen II. · XI.“
  assert.match(js, /lagen\.length === 1 \? `in der \$\{G\.lageName\(lagen\[0\]\)\}` : `in den Lagen /);
  assert.ok(!/confirm\(|alert\(/.test(js));
});

test("nach einer falschen Antwort bei „Benennen“ geht es von selbst weiter, länger als nach einer richtigen; „Zeig’s mir“ wartet auf „Weiter“", () => {
  const js = lies("docs/lagen/lagen.js");
  const pause = +js.match(/const PAUSE = (\d+);/)[1], falsch = +js.match(/const PAUSE_FALSCH = (\d+);/)[1];
  assert.ok(falsch > pause, "nach einem Fehler länger warten");
  assert.match(js, /R\.timer = setTimeout\(naechsteFrage, vonSelbst \? PAUSE : PAUSE_FALSCH\)/);
  assert.match(js, /knopf\.className = "falsch";[\s\S]*?abschliessen\(false, true\);/);
  assert.match(js, /function zeigsMir\(\)[\s\S]*?abschliessen\(false\);/);
});
