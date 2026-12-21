// Lagentrainer Stufe 4 (Konzept konzept/erledigt/lagentrainer.md, Abschnitt 5, E-4, E-7, E-8): Blitzrunde mit Bestwert und Abzeichen –
// die Logik in docs/js/griffbrett.js ohne Browser, der Aufbau der Seite aus den Quelltexten.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../docs/js/griffbrett.js";

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), "..");
const lies = (p) => readFileSync(join(WURZEL, p), "utf8");
const speicher = (start = {}) => { const m = new Map(Object.entries(start)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, m }; };
function zufall(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const HEUTE = "2026-12-21";
// Stellen als „sitzt“ eintragen: drei richtige Antworten, im Schnitt unter 3 s
const sitzen = (stand, liste) => { for (const stelle of liste) for (let i = 0; i < 3; i++) G.lerne(stand, { antworten: [{ stelle, richtig: true, zeit: 1.2 }] }); return stand; };
const stellenAus = (lagen) => [...new Map(lagen.flatMap((l) => G.stellen(l)).map((s) => [G.stellenKey(s), s])).values()];
const imVorrat = (liste, vorrat) => liste.filter((s) => G.vorratVon(vorrat).includes(G.tonAn(s)));
const ids = (stand) => Object.keys(stand.abzeichen).sort();

// ---------------------------------------------------------------- Blitzrunde
test("Blitzrunde: 60 Sekunden, jeder Fehler kostet 3 Sekunden, die Restzeit wird nie negativ", () => {
  assert.deepEqual(G.BLITZ, { sekunden: 60, strafe: 3 });
  assert.equal(G.blitzRest(0, 0), 60);
  assert.equal(G.blitzRest(12.5, 0), 47.5);
  assert.equal(G.blitzRest(12.5, 2), 41.5);
  assert.equal(G.blitzRest(58, 1), 0);
  assert.equal(G.blitzRest(80, 0), 0);
  assert.equal(G.blitzRest(0, 30), 0);
});

test("Blitzrunde: die Uhr steht, wenn die Seite nicht sichtbar ist und während der Rückmeldung nach einem Fehler", () => {
  const u = new G.Uhr();
  u.start(0);
  assert.equal(G.blitzRest(u.sekunden(10000), 0), 50);
  u.halt(10000);                                   // Seite versteckt (oder Rückmeldung nach einem Fehler)
  assert.equal(G.blitzRest(u.sekunden(70000), 0), 50, "die Uhr steht");
  u.start(70000);
  assert.equal(G.blitzRest(u.sekunden(75000), 1), 60 - 15 - 3, "5 s weiter, ein Fehler");
});

test("Blitzrunde im Ablauf: Fragen nur „Benennen“ im gewählten Tonvorrat, Antworten zählen, bei Null ist Schluss", () => {
  const z = zufall(11), stand = G.leererStand(), uhr = new G.Uhr();
  const vorrat = G.vorratVon("stamm");
  let richtig = 0, fehler = 0, letzte = null, t = 0;
  uhr.start(0);
  for (let i = 0; i < 200 && G.blitzRest(uhr.sekunden(t), fehler) > 0; i++) {
    const frage = G.neueFrage({ lage: 5, lagen: [5], art: G.naechsteArt("benennen", i, z), vorrat, gewicht: G.gewichtAus(stand), zufall: z, letzte });
    assert.equal(frage.art, "benennen");
    assert.ok(vorrat.includes(frage.ton), "nur Töne des Vorrats");
    const st = G.starteFrage(frage, uhr.sekunden(t));
    t += 2000;                                           // jede Antwort dauert 2 s
    const falsch = i % 5 === 4;                          // jede fünfte ist falsch
    const r = G.antworte(st, falsch ? (frage.ton + 1) % 12 : frage.ton, uhr.sekunden(t));
    assert.equal(r.art, falsch ? "falsch" : "richtig");
    G.lerne(stand, G.ergebnis(st));
    letzte = frage;
    if (falsch) { fehler++; uhr.halt(t); t += 1200; uhr.start(t); } else richtig++;   // die Rückmeldung läuft nicht mit
  }
  // 2 s je Antwort, 3 s Strafe je Fehler, jede fünfte falsch: nach 24 Antworten (4 davon falsch) sind 24·2 + 4·3 = 60 s um
  assert.equal(G.blitzRest(uhr.sekunden(t), fehler), 0);
  assert.equal(richtig + fehler, 24, `${richtig} richtig, ${fehler} falsch`);
  assert.equal(fehler, 4); assert.equal(richtig, 20);
  // die Antworten sind im Stand angekommen (wie in jeder Runde)
  assert.ok(Object.keys(stand.stellen).length > 5);
});

test("Blitz-Bestwert je Lage und Tonvorrat: nur ein höherer zählt, 0 richtige zählen nicht, „davor“ nennt den alten", () => {
  const s = G.leererStand();
  assert.equal(G.blitzBest(s, 5, "stamm"), null);
  assert.deepEqual(G.merkeBlitz(s, 5, "stamm", 0), { best: null, rekord: false, davor: null });
  assert.deepEqual(G.merkeBlitz(s, 5, "stamm", 14), { best: 14, rekord: true, davor: null });
  assert.deepEqual(G.merkeBlitz(s, 5, "stamm", 11), { best: 14, rekord: false, davor: 14 });
  assert.deepEqual(G.merkeBlitz(s, 5, "stamm", 14), { best: 14, rekord: false, davor: 14 }, "gleich ist kein Rekord");
  assert.deepEqual(G.merkeBlitz(s, 5, "stamm", 23), { best: 23, rekord: true, davor: 14 });
  // je Lage und je Tonvorrat für sich
  assert.equal(G.blitzBest(s, 5, "alle"), null); assert.equal(G.blitzBest(s, 7, "stamm"), null);
  G.merkeBlitz(s, 5, "alle", 9); G.merkeBlitz(s, 0, "stamm", 31);
  assert.deepEqual(s.blitz, { "5.stamm": 23, "5.alle": 9, "0.stamm": 31 });
  assert.equal(G.blitzKey(5, "alle"), "5.alle");
});

test("Blitzrunde gibt es nur in einer Lage, nicht bei „gemischt“", () => {
  for (const l of G.ALLE_LAGEN) assert.ok(G.blitzMoeglich(l), String(l));
  assert.ok(!G.blitzMoeglich(G.GEMISCHT)); assert.ok(!G.blitzMoeglich(13)); assert.ok(!G.blitzMoeglich(null));
});

test("Blitz-Bestwerte überleben das Neuladen (unter vk.lagen.instrumente.gitarre.blitz); Unerlaubtes wird still verworfen", () => {
  const sp = speicher();
  const s = G.leseStand(sp);
  G.merkeBlitz(s, 5, "stamm", 23); G.merkeBlitz(s, 12, "alle", 7);
  assert.ok(G.schreibeStand(sp, s));
  assert.deepEqual(JSON.parse(sp.m.get("vk.lagen")).instrumente.gitarre.blitz, { "5.stamm": 23, "12.alle": 7 });
  assert.deepEqual(G.leseStand(sp).blitz, { "5.stamm": 23, "12.alle": 7 });
  const kaputt = speicher({ "vk.lagen": JSON.stringify({ v: 1, instrumente: { gitarre: { blitz: {
    "13.stamm": 5, "gemischt.stamm": 5, "5.viele": 5, "5.stamm": "viel", "6.stamm": -1, "7.stamm": 2.5, "8.stamm": 0, "9.stamm": 10000, "10.stamm": 12, "11.alle": 4 } } } }) });
  assert.deepEqual(G.leseStand(kaputt).blitz, { "10.stamm": 12, "11.alle": 4 });
  for (const roh of ['{"v":1,"instrumente":{"gitarre":{"blitz":[1,2]}}}', '{"v":1,"instrumente":{"gitarre":{"blitz":"x"}}}', '{"v":1,"instrumente":{"gitarre":{"blitz":null}}}'])
    assert.deepEqual(G.leseStand(speicher({ "vk.lagen": roh })).blitz, {}, roh);
});

// ---------------------------------------------------------------- Abzeichen
test("Abzeichen: die Meilensteine aus E-7, „0. Lage sitzt“ und „Vier Lagen“ je Tonvorrat, „Mit Vorzeichen“ und „Ganzes Griffbrett“ nur einmal", () => {
  assert.deepEqual(G.ABZEICHEN.map((a) => a.id), ["lage0.stamm", "lage0.alle", "vier.stamm", "vier.alle", "vorzeichen", "brett"]);
  assert.deepEqual(G.ABZEICHEN.map((a) => a.titel), ["0. Lage sitzt · Stammtöne", "0. Lage sitzt · alle zwölf", "Vier Lagen · Stammtöne", "Vier Lagen · alle zwölf", "Mit Vorzeichen", "Ganzes Griffbrett"]);
  assert.deepEqual(G.ABZEICHEN.find((a) => a.id === "vier.alle").lagen, [0, 2, 5, 7]);
  assert.equal(new Set(G.ABZEICHEN.map((a) => a.id)).size, G.ABZEICHEN.length);
  // ohne Antwort: nichts erreicht
  const s = G.leererStand();
  assert.deepEqual(G.pruefeAbzeichen(s, HEUTE), []);
  assert.equal(G.abzeichenZahl(s), 0);
});

test("„0. Lage sitzt“: je Tonvorrat – mit Stammtönen reichen deren 18 Stellen, mit allen zwölf müssen alle 30 sitzen", () => {
  const stamm = imVorrat(G.stellen(0), "stamm");
  assert.equal(stamm.length, 18); assert.equal(G.stellen(0).length, 30);
  const s = G.leererStand();
  sitzen(s, stamm.slice(0, 17));
  assert.deepEqual(G.pruefeAbzeichen(s, HEUTE), [], "17 von 18 reichen nicht");
  assert.equal(G.abzeichenLage(s, G.ABZEICHEN[0]).fortschritt, "17 von 18 sitzen");
  sitzen(s, stamm.slice(17));
  assert.deepEqual(G.pruefeAbzeichen(s, HEUTE), ["lage0.stamm"], "mit Stammtönen erreicht, die zwölf Töne noch nicht");
  assert.equal(G.abzeichenLage(s, G.ABZEICHEN[1]).fortschritt, "18 von 30 sitzen");
  sitzen(s, G.stellen(0));
  assert.deepEqual(G.pruefeAbzeichen(s, "2026-12-22"), ["lage0.alle"], "nun auch mit allen zwölf – das Stammton-Abzeichen ist schon da");
  assert.deepEqual(s.abzeichen, { "lage0.stamm": HEUTE, "lage0.alle": "2026-12-22" });
});

test("Beide Abzeichen einer Art kommen zugleich, wenn mit allen zwölf Tönen alles sitzt (die Stammtöne sitzen dann auch)", () => {
  const s = sitzen(G.leererStand(), G.stellen(0));
  assert.deepEqual(G.pruefeAbzeichen(s, HEUTE).sort(), ["lage0.alle", "lage0.stamm"]);
});

test("„Vier Lagen“: die 0., 2., 5. und 7. Lage sitzen – je Tonvorrat; eine Lage allein oder andere Lagen genügen nicht", () => {
  const vier = stellenAus([0, 2, 5, 7]);
  const stammVier = imVorrat(vier, "stamm");
  assert.equal(stammVier.length, 42, "die Lagen überlappen (Bund 2–4 u. a.), jede Stelle zählt einmal");
  // drei von vier Lagen
  const s = G.leererStand();
  sitzen(s, imVorrat(stellenAus([0, 2, 5]), "stamm"));
  assert.deepEqual(G.pruefeAbzeichen(s, HEUTE), ["lage0.stamm"], "ohne die 7. Lage kein „Vier Lagen“");
  // andere Lagen (3. und 12.) helfen nicht
  sitzen(s, imVorrat(stellenAus([3, 12]), "stamm"));
  assert.deepEqual(G.pruefeAbzeichen(s, HEUTE), []);
  sitzen(s, imVorrat(stellenAus([7]), "stamm"));
  assert.deepEqual(G.pruefeAbzeichen(s, HEUTE), ["vier.stamm"], "mit Stammtönen erreicht – mit allen zwölf noch nicht");
  assert.equal(G.abzeichenLage(s, G.ABZEICHEN[3]).fortschritt, `${G.zaehle(s, vier, G.ALLE_TOENE).sitzen} von ${vier.length} sitzen`);
  assert.ok(vier.length > 42 && vier.length < 4 * 30, `${vier.length} Stellen in den vier Lagen (mit Überlappung nur einmal gezählt)`);
  sitzen(s, vier);
  assert.deepEqual(G.pruefeAbzeichen(s, HEUTE).sort(), ["lage0.alle", "vier.alle"], "mit allen zwölf Tönen sitzt auch die 0. Lage ganz");
});

test("„Mit Vorzeichen“: eine Lage mit allen zwölf Tönen auf ★★★ – Stammtöne, ★★ und „gemischt“ zählen nicht, jede Aufgabe genügt", () => {
  const mit = (f) => { const s = G.leererStand(); f(s); return G.pruefeAbzeichen(s, HEUTE); };
  assert.deepEqual(mit((s) => G.merkeBeste(s, 9, "beides", "stamm", { sterne: 3, punkte: 150 })), [], "nur Stammtöne");
  assert.deepEqual(mit((s) => G.merkeBeste(s, 9, "beides", "alle", { sterne: 2, punkte: 140 })), [], "nur ★★");
  assert.deepEqual(mit((s) => G.merkeBeste(s, G.GEMISCHT, "beides", "alle", { sterne: 3, punkte: 150 })), [], "„gemischt“ ist keine Lage");
  for (const aufgabe of G.AUFGABEN) for (const lage of [0, 9, 12])
    assert.deepEqual(mit((s) => G.merkeBeste(s, lage, aufgabe, "alle", { sterne: 3, punkte: 150 })), ["vorzeichen"], `${lage} ${aufgabe}`);
  const s = G.leererStand();
  G.merkeBeste(s, 4, "finden", "alle", { sterne: 2, punkte: 120 });
  assert.equal(G.abzeichenLage(s, G.ABZEICHEN[4]).fortschritt, "bisher ★★☆");
  assert.equal(G.abzeichenLage(G.leererStand(), G.ABZEICHEN[4]).fortschritt, "noch keine Runde mit allen zwölf Tönen");
});

test("„Ganzes Griffbrett“: alle 96 Stellen sitzen – die 59 Stellen der Stammtöne genügen nicht", () => {
  const s = sitzen(G.leererStand(), imVorrat(G.alleStellen(), "stamm"));
  assert.equal(G.zaehle(s, G.alleStellen(), G.STAMMTOENE).sitzen, 59);
  assert.ok(!G.pruefeAbzeichen(s, HEUTE).includes("brett"));
  assert.equal(G.abzeichenLage(s, G.ABZEICHEN[5]).fortschritt, "59 von 96 sitzen");
  const rest = G.alleStellen().filter((x) => !G.STAMMTOENE.includes(G.tonAn(x)));
  sitzen(s, rest.slice(1));
  assert.ok(!G.pruefeAbzeichen(s, HEUTE).includes("brett"), "95 von 96");
  sitzen(s, rest.slice(0, 1));
  const neu = G.pruefeAbzeichen(s, HEUTE);
  assert.ok(neu.includes("brett"));
  // das ganze Griffbrett sitzt: auch die Lagen-Abzeichen beider Tonvorräte
  assert.deepEqual(ids(s), ["brett", "lage0.alle", "lage0.stamm", "vier.alle", "vier.stamm"]);
});

test("Abzeichen: nur „sitzt“ zählt – „geht“, „unsicher“ und langsame Antworten nicht", () => {
  const stamm = imVorrat(G.stellen(0), "stamm");
  const s = sitzen(G.leererStand(), stamm.slice(1));
  const x = stamm[0];
  G.lerne(s, { antworten: [{ stelle: x, richtig: true, zeit: 1 }] });
  assert.equal(G.standAn(s, x), "geht");
  assert.deepEqual(G.pruefeAbzeichen(s, HEUTE), [], "eine Stelle nur „geht“");
  for (let i = 0; i < 3; i++) G.lerne(s, { antworten: [{ stelle: x, richtig: true, zeit: 5 }] });   // drei richtige, aber langsam (Schnitt 5 s)
  assert.equal(G.standAn(s, x), "geht");
  assert.deepEqual(G.pruefeAbzeichen(s, HEUTE), []);
  G.lerne(s, { antworten: [{ stelle: x, richtig: false, zeit: null }] });
  assert.equal(G.standAn(s, x), "unsicher");
  assert.deepEqual(G.pruefeAbzeichen(s, HEUTE), []);
  for (let i = 0; i < 3; i++) G.lerne(s, { antworten: [{ stelle: x, richtig: true, zeit: 1 }] });
  assert.deepEqual(G.pruefeAbzeichen(s, HEUTE), ["lage0.stamm"]);
});

test("Ein Abzeichen kommt mitten in der Runde, genau mit der letzten Stelle – Fragen, Antworten und Stand wie auf der Seite", () => {
  const z = zufall(5), stand = G.leererStand(), stamm = imVorrat(G.stellen(0), "stamm");
  // alle Stellen außer einer sitzen schon; die letzte hat zwei schnelle richtige Antworten („geht“)
  const x = stamm[7];
  sitzen(stand, stamm.filter((s) => s !== x));
  for (let i = 0; i < 2; i++) G.lerne(stand, { antworten: [{ stelle: x, richtig: true, zeit: 1 }] });
  assert.deepEqual(G.pruefeAbzeichen(stand, HEUTE), []);
  let letzte = null, gefunden = null, fragen = 0;
  for (; fragen < 400 && !gefunden; fragen++) {
    const frage = G.neueFrage({ lage: 0, lagen: [0], art: "benennen", vorrat: G.STAMMTOENE, gewicht: G.gewichtAus(stand), zufall: z, letzte });
    const st = G.starteFrage(frage, 0);
    G.antworte(st, frage.ton, 1.1);
    G.lerne(stand, G.ergebnis(st));
    letzte = frage;
    const neu = G.pruefeAbzeichen(stand, HEUTE);
    if (neu.length) { gefunden = neu; assert.ok(G.gleich(frage.stelle, x), "die letzte Stelle bringt das Abzeichen"); }
  }
  assert.deepEqual(gefunden, ["lage0.stamm"]);
  assert.ok(fragen < 100, `nach ${fragen} Fragen (das Unfertige hat Gewicht 2 gegen 1)`);
});

test("Abzeichen mit Datum: einmal erreicht bleibt es (auch wenn eine Stelle später wieder unsicher wird), das Datum bleibt das erste", () => {
  const stamm = imVorrat(G.stellen(0), "stamm");
  const s = sitzen(G.leererStand(), stamm);
  assert.deepEqual(G.pruefeAbzeichen(s, "2026-12-14"), ["lage0.stamm"]);
  // später: ein Fehler macht eine Stelle wieder unsicher
  G.lerne(s, { antworten: [{ stelle: stamm[3], richtig: false, zeit: null }] });
  assert.equal(G.standAn(s, stamm[3]), "unsicher");
  assert.equal(G.abzeichenLage(s, G.ABZEICHEN[0]).erreicht, false, "jetzt nicht mehr erfüllt");
  assert.deepEqual(G.pruefeAbzeichen(s, "2026-12-21"), [], "kein neues Abzeichen, nichts wird zurückgenommen");
  assert.deepEqual(s.abzeichen, { "lage0.stamm": "2026-12-14" });
  assert.equal(G.abzeichenZahl(s), 1);
  // auch wieder sitzend: das Datum bleibt das erste
  sitzen(s, [stamm[3]]);
  assert.deepEqual(G.pruefeAbzeichen(s, "2027-01-02"), []);
  assert.deepEqual(s.abzeichen, { "lage0.stamm": "2026-12-14" });
  // Speicher: mit Neuladen noch da
  const sp = speicher();
  assert.ok(G.schreibeStand(sp, s));
  assert.deepEqual(JSON.parse(sp.m.get("vk.lagen")).instrumente.gitarre.abzeichen, { "lage0.stamm": "2026-12-14" });
  const neu = G.leseStand(sp);
  assert.deepEqual(neu.abzeichen, { "lage0.stamm": "2026-12-14" });
  assert.deepEqual(G.pruefeAbzeichen(neu, "2027-01-02"), [], "nach dem Neuladen nichts doppelt");
});

test("Abzeichen und Blitz-Bestwerte: Stand zurücksetzen löscht sie mit dem Stand, Einstellungen und andere Instrumente bleiben", () => {
  const sp = speicher({ "vk.lagen": JSON.stringify({ v: 1, lage: 7, aufgabe: "finden", klang: false, instrumente: { ebass: { stellen: {}, beste: {}, blitz: { "0.stamm": 9 }, abzeichen: { "lage0.stamm": "2026-12-14" } } } }) });
  const s = sitzen(G.leseStand(sp), imVorrat(G.stellen(0), "stamm"));
  G.pruefeAbzeichen(s, HEUTE); G.merkeBlitz(s, 0, "stamm", 20);
  G.schreibeStand(sp, s);
  assert.equal(G.abzeichenZahl(G.leseStand(sp)), 1);
  assert.ok(G.loescheStand(sp));
  const neu = G.leseStand(sp);
  assert.deepEqual(neu, G.leererStand());
  assert.deepEqual(neu.abzeichen, {}); assert.deepEqual(neu.blitz, {});
  const roh = JSON.parse(sp.m.get("vk.lagen"));
  assert.equal(roh.lage, 7); assert.equal(roh.aufgabe, "finden");
  assert.deepEqual(roh.instrumente.ebass.abzeichen, { "lage0.stamm": "2026-12-14" }, "Stufe 5: je Instrument getrennt");
});

test("Alter Stand aus Stufe 2 und 3 (ohne blitz und abzeichen) bleibt lesbar und geht beim Schreiben nicht verloren", () => {
  const alt = { v: 1, lage: 5, aufgabe: "beides", toene: "alle", klang: true,
    instrumente: { gitarre: { stellen: { "3.10": [[1, 1.8], [1, 2], [1, 1]], "1.1": [[0, null]] }, beste: { "5.beides.stamm": { sterne: 2, punkte: 130 }, "gemischt.finden.alle": { sterne: 1, punkte: 90 } } } } };
  const sp = speicher({ "vk.lagen": JSON.stringify(alt) });
  const s = G.leseStand(sp);
  assert.equal(G.standAn(s, { saite: 3, bund: 10 }), "sitzt"); assert.equal(G.standAn(s, { saite: 1, bund: 1 }), "unsicher");
  assert.deepEqual(G.besteAn(s, 5, "beides"), { sterne: 2, punkte: 130 });
  assert.deepEqual(s.blitz, {}); assert.deepEqual(s.abzeichen, {});
  assert.equal(G.abzeichenZahl(s), 0); assert.equal(G.blitzBest(s, 5, "stamm"), null);
  G.merkeBlitz(s, 5, "stamm", 12); G.pruefeAbzeichen(s, HEUTE);
  assert.ok(G.schreibeStand(sp, s));
  const roh = JSON.parse(sp.m.get("vk.lagen"));
  assert.deepEqual(roh.instrumente.gitarre.stellen, alt.instrumente.gitarre.stellen);
  assert.deepEqual(roh.instrumente.gitarre.beste, alt.instrumente.gitarre.beste);
  assert.deepEqual(roh.instrumente.gitarre.blitz, { "5.stamm": 12 });
  assert.deepEqual({ lage: roh.lage, aufgabe: roh.aufgabe, toene: roh.toene, klang: roh.klang }, { lage: 5, aufgabe: "beides", toene: "alle", klang: true });
});

test("Abzeichen im Speicher: Unerlaubtes (kein Datum, falsches Format, Müll) wird still verworfen", () => {
  const roh = (abz) => speicher({ "vk.lagen": JSON.stringify({ v: 1, instrumente: { gitarre: { abzeichen: abz } } }) });
  assert.deepEqual(G.leseStand(roh({ "lage0.stamm": "2026-12-14", "vier.alle": "gestern", "brett": 5, "Böse Id": "2026-12-14", "vorzeichen": "2026-1-4", "x": null })).abzeichen, { "lage0.stamm": "2026-12-14" });
  for (const x of ["[1]", '"x"', "null", "7"]) assert.deepEqual(G.leseStand(speicher({ "vk.lagen": `{"v":1,"instrumente":{"gitarre":{"abzeichen":${x}}}}` })).abzeichen, {}, x);
});

test("Datum: Tag als JJJJ-MM-TT im Speicher, auf der Seite „14.12.2026“", () => {
  assert.equal(G.heuteIso(new Date(2026, 11, 14, 23, 59)), "2026-12-14");
  assert.equal(G.heuteIso(new Date(2027, 0, 2)), "2027-01-02");
  assert.equal(G.datumText("2026-12-14"), "14.12.2026");
  assert.equal(G.datumText("2027-01-02"), "2.1.2027");
  assert.equal(G.datumText("kaputt"), ""); assert.equal(G.datumText(undefined), "");
});

// ---------------------------------------------------------------- Die Seite
test("Seite Stufe 4: Knopf „⚡ Blitzrunde“ im Startbild, Uhr-Balken, Abzeichen-Ansicht und neues Abzeichen am Rundenende", () => {
  const h = lies("docs/lagen/index.html"), js = lies("docs/lagen/lagen.js"), css = lies("docs/lagen/lagen.css");
  for (const id of ["blitzBtn", "blitzInfo", "blitzUhr", "eAbz", "zuAbzeichen", "abzeichenAnsicht", "abzeichenListe", "abzeichenZurueck"]) assert.match(h, new RegExp(`id="${id}"`), id);
  assert.match(h, /<button id="blitzBtn"[^>]*>⚡ Blitzrunde<\/button>/);
  assert.match(h, /id="abzeichenAnsicht"[^>]* hidden>/); assert.match(h, /id="blitzUhr"[^>]* hidden>/); assert.match(h, /id="eAbz"[^>]* hidden>/);
  assert.match(h, /Alle Sterne, Bestwerte, Abzeichen und der Stand aller Stellen werden gelöscht/);
  // die Blitzrunde fragt Benennen, ist bei „gemischt“ nicht da und nimmt die Zeit aus der Logik
  assert.match(js, /function blitzStarten\(\)/); assert.match(js, /R\.blitz = true; R\.aufgabe = "benennen"/);
  assert.match(js, /G\.blitzMoeglich\(cfg\.lage\)/); assert.match(js, /\$\("blitzBtn"\)\.hidden = !blitz/);
  assert.match(js, /G\.blitzRest\(sek\(\), R\.fehler\)/); assert.match(js, /G\.merkeBlitz\(stand, R\.lage, R\.toene, R\.richtig\)/);
  assert.match(js, /R\.fehler\+\+; R\.uhr\.halt\(jetzt\(\)\)/, "nach einem Fehler steht die Uhr");
  // Verdrahtung der Uhr: nach einem Fehler steht sie, blitzWeiter setzt die Phase auf „frage“, bevor uhrStarten sie wieder anwirft
  const weiter = js.slice(js.indexOf("function blitzWeiter"), js.indexOf("function blitzEnde"));
  assert.ok(weiter.indexOf('R.phase = "frage"') > 0 && weiter.indexOf('R.phase = "frage"') < weiter.indexOf("uhrStarten()"), "Phase vor dem Start der Uhr");
  assert.match(js, /if \(R\.blitz && \(R\.phase === "weiter" \|\| R\.phase === "ende"\)\) return;/);
  // eine Antwort nach Ablauf der Zeit zählt nicht
  assert.match(js.slice(js.indexOf("function blitzAbschliessen"), js.indexOf("function blitzAbschliessen") + 200), /if \(blitzRest\(\) <= 0\) return blitzEnde\(\);/);
  // Blitzantworten gehen in den Stand, nicht in die Sterne
  const blitz = js.slice(js.indexOf("function blitzAbschliessen"), js.indexOf("function blitzWeiter"));
  assert.match(blitz, /G\.lerne\(stand, e\)/); assert.ok(!/merkeBeste/.test(blitz));
  assert.ok(!/merkeBeste/.test(js.slice(js.indexOf("function blitzEnde"), js.indexOf("function blitzEnde") + 1500)), "die Blitzrunde gibt keine Sterne");
  // Abzeichen werden nach jeder Antwort und am Ende (nach den Sternen) geprüft; die Anzeige kommt aus G.ABZEICHEN
  for (const f of ["function abschliessen(", "function blitzAbschliessen(", "function ende(", "function blitzEnde("])
    assert.match(js.slice(js.indexOf(f), js.indexOf(f) + 1400), /abzeichenPruefen\(\)/, f);
  const ende = js.slice(js.indexOf("function ende("), js.indexOf("function endeRest"));
  assert.ok(ende.indexOf("merkeBeste") < ende.indexOf("abzeichenPruefen"), "„Mit Vorzeichen“ hängt an den eben gemerkten Sternen");
  assert.match(js, /G\.pruefeAbzeichen\(stand, G\.heuteIso\(\), stimmung\(\)\)/); assert.match(js, /G\.ABZEICHEN\.map/);
  assert.match(js, /zeigeAnsicht\("abzeichen"\)/);
  assert.ok(!/confirm\(|alert\(/.test(js) && !/fetch\(/.test(js));
  assert.match(css, /\.blitzuhr \{/); assert.match(css, /\.abz\.da \.abz-zeichen/);
  assert.match(css, /prefers-reduced-motion: no-preference\) \{ \.e-abz/, "die kleine Bewegung nur, wo sie erwünscht ist");
});

test("Seite Stufe 4: das Handbuch erklärt Blitzrunde und Abzeichen, README und Einstellungen nennen sie", () => {
  const hb = lies("docs/handbuch/lagen.html");
  assert.match(hb, /id="blitz"/); assert.match(hb, /id="abzeichen"/);
  for (const t of ["Blitzrunde", "60 Sekunden", "3 Sekunden", "Bestwert", "0. Lage sitzt", "Vier Lagen", "Mit Vorzeichen", "Ganzes Griffbrett"]) assert.ok(hb.includes(t), t);
  const einst = lies("docs/handbuch/einstellungen.html");
  assert.match(einst, /Blitz-Bestwerte/); assert.match(einst, /Abzeichen/);
  const readme = lies("README.md");
  assert.match(readme, /Blitzrunde/); assert.match(readme, /Abzeichen/);
});
