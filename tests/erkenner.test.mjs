// Die Tonerkennung im Worker (docs/js/erkenner.js, erkenner-kern.js): dieselben Messpunkte wie Analysator.feed() direkt, der
// Rückstand vor der Wertung, und ohne Worker rechnet die Seite weiter. Der Worker ist nachgestellt: er bekommt die
// Nachrichten wie der echte (kopiert) und arbeitet sie erst auf Zuruf ab (pumpe) – so lässt sich jeder Rückstand stellen.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Analysator, rangeFor, setzeKammerton } from "../docs/js/erkennung.js";
import { Erkennerdienst, GRENZEN } from "../docs/js/erkenner.js";
import { kern } from "../docs/js/erkenner-kern.js";
import { rauschdeckel, flussFuer, akkordeFuer } from "../docs/js/bewertung.js";
import { nachholen } from "../docs/js/nachlauf.js";
import { render } from "./klang.mjs";

const SR = 48000, BLOCK = 1024;
const saiten = [[1, "e", 64], [2, "h", 59], [3, "G", 55], [4, "D", 50], [5, "A", 45], [6, "E", 40]].map(([n, name, m]) => ({ n, name, m }));

// eine Gitarrenstimme mit Zweiklängen und Sechzehnteln (fluss und akkorde sind an), dazu eine gehaltene Gesangsphrase
const SAITE = (() => {
  const toene = [40, 64, 67, 64, 71, 64, 67, 64, 45, 69, 72, 69, 76, 72, 69, 64];
  const notes = toene.map((m, i) => ({ t: i / 16, d: 1 / 16, m, s: 1, f: 0 }));
  for (const [i, m] of [[0, 59], [8, 64]]) { notes[i].alt = [m]; notes.push({ t: i / 16, d: 1 / 16, m, s: 2, f: 0, x: true }); }
  notes[0].d = 1 / 4;   // eine klingende Basshalbe unter Sechzehnteln: flussFuer
  notes.sort((a, b) => a.t - b.t);
  return { id: "g", kind: "fretted", role: "melodie", strings: saiten, notes };
})();
const spielen = () => render([
  ...SAITE.notes.map((n, i) => ({ t: 0.5 + n.t * 2.4, d: n.d * 2.4, m: n.m, klang: "saite", amp: 0.2 + (i % 3) * 0.03 })),
  { t: 3.2, d: 1.2, m: 60, klang: "stimme" }, { t: 4.5, d: 1.5, m: 64, klang: "stimme" },
], { sr: SR, dauer: 6.5, rauschen: 0.0008 });
const OPT = { sr: SR, range: rangeFor(SAITE), noise: 0.0008, deckel: rauschdeckel(SAITE, 0.0008), fluss: flussFuer(SAITE), akkorde: akkordeFuer(SAITE) };
const NEUER_BEREICH = { fmin: 180, fmax: 700 };
const SIGNAL = spielen();
const bloecke = [];
for (let i = 0; i < SIGNAL.length; i += BLOCK) bloecke.push({ d: SIGNAL.subarray(i, Math.min(i + BLOCK, SIGNAL.length)), t0: 5 + i / SR });
const WECHSEL = 140;   // vor diesem Block wechselt der Erkennungsbereich (≈ 3 s)

// der Weg ohne alles: Analysator.feed() direkt
function analysator() {
  const a = new Analysator({ sr: SR, range: OPT.range });
  a.setNoise(OPT.noise); a.deckel = OPT.deckel; a.fluss = OPT.fluss; a.akkorde = OPT.akkorde;
  return a;
}
const hoeren = (a, liste) => liste.flatMap((b) => a.feed(b.d, b.t0));
function direkt() {
  const a = analysator(), punkte = [...hoeren(a, bloecke.slice(0, WECHSEL))];
  a.setRange(NEUER_BEREICH);
  punkte.push(...hoeren(a, bloecke.slice(WECHSEL)));
  return { punkte, a };
}

class Attrappe {
  constructor() {
    this.post = []; this.beendet = false; this.onmessage = this.onerror = this.onmessageerror = null;
    this.verarbeite = kern((m) => this.ausgang.push(structuredClone(m)));
    this.ausgang = [];
  }
  postMessage(m) { this.post.push(structuredClone(m)); }
  terminate() { this.beendet = true; }
  pumpe(n = Infinity) {   // n Nachrichten abarbeiten, die Antworten zustellen
    while (this.post.length && n-- > 0 && !this.beendet) {
      this.verarbeite(this.post.shift());
      while (this.ausgang.length) this.onmessage?.({ data: this.ausgang.shift() });
    }
  }
}

function dienst(mehr = {}) {
  const w = new Attrappe(), log = [];
  const d = new Erkennerdienst({ erzeuge: () => w, log: (t) => log.push(t), ...mehr });
  return { d, w, log };
}

// alle Blöcke durch die Erkennung, unterwegs je Block tun(i)
function fuettern(e, tun = () => {}, von = 0, bis = bloecke.length) {
  for (let i = von; i < bis; i++) {
    if (i === WECHSEL) e.setRange(NEUER_BEREICH);
    e.feed(bloecke[i].d, bloecke[i].t0, i);
    tun(i);
  }
}

function sinnvoll(punkte) {
  assert.ok(punkte.filter((f) => f.m !== null).length > 100, "Tonhöhen");
  assert.ok(punkte.filter((f) => f.onset).length > 10, "Einsätze");
  assert.ok(punkte.some((f) => f.akkord && f.akkord.grund.length > 1), "ein Zweiklang");
  assert.ok(OPT.fluss && OPT.akkorde, "fluss und akkorde sind an");
}

test("Worker-Weg: dieselben Messpunkte wie Analysator.feed, mit fluss, akkorde und neuem Bereich im Betrieb", () => {
  const soll = direkt();
  sinnvoll(soll.punkte);
  const { d, w, log } = dienst(), ist = [];
  const e = d.neu(OPT, (f, zu) => { ist.push(f); assert.ok(zu >= 0); });
  // unregelmäßig abgearbeitet: mal sofort, mal mit einigen Blöcken Rückstand
  fuettern(e, (i) => { if (i % 7 === 0) w.pumpe(3); if (i % 31 === 0) w.pumpe(); });
  w.pumpe();
  assert.deepStrictEqual(ist, soll.punkte);
  assert.equal(d.weg, "Worker");
  assert.equal(d.rueckstand, 0);
  assert.deepStrictEqual(log, ["läuft im Worker"]);
  for (const k of ["noise", "gate", "tonGate", "hoerGate"]) assert.equal(e[k], soll.a[k], k);
});

test("Worker-Weg: jeder Messpunkt kommt mit dem, was beim Übergeben seines Blocks dazugehört hat", () => {
  const { d, w } = dienst(), zu = [];
  const e = d.neu(OPT, (f, x) => zu.push([f.tl, x]));
  fuettern(e);
  w.pumpe();
  // die Zeit des Messpunkts liegt in seinem Block (oder knapp davor: tl ist die Mitte der letzten 20 ms)
  for (const [t, i] of zu) assert.ok(t > bloecke[i].t0 - 0.02 && t < bloecke[i].t0 + BLOCK / SR, `${t} in Block ${i}`);
});

test("Kammerton: der Worker rechnet mit dem der Seite (dort gibt es keinen localStorage)", () => {
  const antworten = [];
  const k = kern((m) => antworten.push(...m.punkte));
  k({ art: "neu", id: 1, opt: OPT, kammerton: 443 });
  bloecke.slice(0, 60).forEach((b, i) => k({ art: "block", id: 1, nr: i + 1, t0: b.t0, daten: b.d, kammerton: 443 }));
  const bei440 = hoeren(analysator(), bloecke.slice(0, 60));
  setzeKammerton(443);
  try {
    assert.deepStrictEqual(antworten, hoeren(analysator(), bloecke.slice(0, 60)));
    assert.notDeepStrictEqual(antworten, bei440, "443 rechnet andere Tonhöhen als 440");
  } finally {
    setzeKammerton(440);
    k({ art: "weg", id: 1, kammerton: 440 });
  }
});

test("Rückstand: danach wartet, bis die Blöcke bis dahin erkannt sind; ein neuer Lauf wartet nicht auf den alten", () => {
  const { d, w } = dienst(), lauf = { alt: [], neu: [] }, ablauf = [];
  const e = d.neu(OPT, (f, L) => lauf[L].push(f));
  let bisAlt = 0;
  for (let i = 0; i < 40; i++) bisAlt = e.feed(bloecke[i].d, bloecke[i].t0, "alt");
  assert.ok(Math.abs(d.rueckstand - 40 * BLOCK / SR) < 1e-9);
  assert.equal(d.danach(() => ablauf.push(["alt", lauf.alt.length, lauf.neu.length]), bisAlt), false);
  for (let i = 40; i < 60; i++) e.feed(bloecke[i].d, bloecke[i].t0, "neu");   // der neue Lauf beginnt, ohne zu warten
  d.danach(() => ablauf.push(["danach", lauf.neu.length]), 0);                 // was auf der Wertung aufbaut, kommt nach ihr
  assert.deepEqual(ablauf, []);
  w.pumpe(40);   // „neu“ und 39 Blöcke
  assert.deepEqual(ablauf, []);
  w.pumpe(1);
  const punkte = hoeren(analysator(), bloecke.slice(0, 40));
  assert.deepEqual(ablauf, [["alt", punkte.length, 0], ["danach", 0]]);
  assert.deepStrictEqual(lauf.alt, punkte);
  w.pumpe();
  assert.equal(d.rueckstand, 0);
  assert.ok(lauf.neu.length > 0);
  assert.equal(lauf.alt.length, punkte.length, "nichts vom neuen Lauf im alten");
  assert.ok(Math.abs(d.spitze(true) - 60 * BLOCK / SR) < 1e-9, "größter Rückstand");
  assert.equal(d.spitze(), 0, "neu gezählt");
  let gleich = false;
  assert.equal(d.danach(() => { gleich = true; }), true);   // nichts aussteht: sofort
  assert.ok(gleich);
});

test("Ende: antwortet der Worker gar nicht, rechnet die Seite den Rest – vollständig, dann wird gewertet", async () => {
  let laeuft = false;   // die Uhr steht beim Füttern: sonst merkt es auf einem langsamen Rechner schon der Wächter beim Übergeben
  const { d, w, log } = dienst({ grenzen: { ...GRENZEN, stille: 20, start: 20 }, jetzt: () => (laeuft ? performance.now() : 0) }), ist = [];
  const e = d.neu(OPT, (f) => ist.push(f));
  fuettern(e);
  laeuft = true;
  const laenge = await new Promise((r) => d.danach(() => r(ist.length)));
  assert.equal(laenge, direkt().punkte.length);
  assert.deepStrictEqual(ist, direkt().punkte);
  assert.ok(w.beendet);
  assert.equal(d.weg, "Seite");
  assert.match(log.at(-1), /rechnet auf der Seite weiter \(keine Antwort/);
});

test("Ende: ist der Worker nur langsam, wird gewartet, bis alles erkannt ist – auch mit über 3 s Rückstand und weit über die Frist", async () => {
  let uhr = 0;   // eigene Uhr: die Frist von 30 zählt ab der letzten Antwort, zwischen zwei Antworten vergehen nur 20
  const { d, w, log } = dienst({ grenzen: { ...GRENZEN, stille: 30, start: 30 }, jetzt: () => uhr }), ist = [];
  const e = d.neu(OPT, (f) => ist.push(f));
  fuettern(e);
  assert.ok(d.rueckstand > GRENZEN.rueckstand, `nur ${d.rueckstand} s Rückstand`);
  let gewertet = null;
  d.danach(() => { gewertet = ist.length; });
  while (w.post.length) {
    uhr += 20;
    w.pumpe(8);
    await new Promise((r) => setTimeout(r, 12));
    if (w.post.length) assert.equal(gewertet, null, "noch nicht gewertet, solange etwas aussteht");
  }
  assert.ok(uhr > 10 * 30, "die Frist wäre längst vorbei");
  assert.equal(gewertet, direkt().punkte.length);
  assert.deepStrictEqual(ist, direkt().punkte);
  assert.ok(!w.beendet);
  assert.equal(d.weg, "Worker");
  assert.deepStrictEqual(log, ["läuft im Worker"]);
});

test("Ohne Worker (der Browser kann keinen): die Seite rechnet wie früher, gleich beim Übergeben", () => {
  const log = [], ist = [];
  const d = new Erkennerdienst({ erzeuge: () => { throw new TypeError("kein Modul-Worker"); }, log: (t) => log.push(t) });
  const e = d.neu(OPT, (f) => ist.push(f));
  fuettern(e);
  assert.deepStrictEqual(ist, direkt().punkte);
  assert.equal(d.weg, "Seite");
  assert.equal(d.rueckstand, 0);
  assert.match(log[0], /kein Worker/);
});

test("Rückfall: das Modul lädt nicht (Fehler vor der ersten Antwort) – nichts geht verloren", () => {
  const { d, w, log } = dienst(), ist = [];
  const e = d.neu(OPT, (f) => ist.push(f));
  fuettern(e, () => {}, 0, 50);
  w.onerror({ message: "" });
  fuettern(e, () => {}, 50);
  assert.deepStrictEqual(ist, direkt().punkte);
  assert.ok(w.beendet);
  assert.match(log.at(-1), /lädt nicht/);
});

test("Rückfall: der Worker stirbt mitten im Lauf – die Seite macht mit denselben Messpunkten weiter", () => {
  for (const [erkannt, gefuettert] of [[90, 100], [137, 150], [200, 230]]) {   // davor, über den und nach dem Bereichswechsel
    const { d, w } = dienst(), ist = [];
    const e = d.neu(OPT, (f) => ist.push(f));
    fuettern(e, () => {}, 0, gefuettert);
    w.pumpe(erkannt + 1);
    w.onmessage({ data: { art: "fehler", text: "RangeError: x" } });
    fuettern(e, () => {}, gefuettert);
    assert.deepStrictEqual(ist, direkt().punkte, `${erkannt}/${gefuettert}`);
    assert.equal(d.weg, "Seite");
  }
});

test("Rückfall: antwortet der Worker still nicht mehr, merkt es die Seite am Rückstand", () => {
  let jetzt = 0;
  const { d, w, log } = dienst({ jetzt: () => jetzt }), ist = [];
  const e = d.neu(OPT, (f) => ist.push(f));
  fuettern(e, (i) => { jetzt += 1000 * BLOCK / SR; if (i <= 30) w.pumpe(); });
  assert.ok(w.beendet);
  assert.match(log.at(-1), /antwortet nicht mehr/);
  assert.deepStrictEqual(ist, direkt().punkte);
});

test("Solange der Worker antwortet, bleibt er – auch mit großem Rückstand", () => {
  let jetzt = 0;
  const { d, w } = dienst({ jetzt: () => jetzt });
  const e = d.neu(OPT, () => {});
  fuettern(e, (i) => { jetzt += 1000 * BLOCK / SR; if (i % 3 === 0) w.pumpe(1); });
  assert.ok(d.rueckstand > GRENZEN.rueckstand);
  assert.ok(!w.beendet);
});

test("Anzeige unter Rückstand: ein Messpunkt gilt so lange als „gerade“, wie er unterwegs war", () => {
  const { d, w } = dienst(), ist = [];
  const e = d.neu(OPT, (f) => ist.push(f));
  fuettern(e, (i) => { if (i < 200) w.pumpe(); }, 0, 222);   // die letzten 22 Blöcke (rund 0,47 s) liegen noch beim Worker
  const jetzt = bloecke[221].t0 + BLOCK / SR, t = ist.at(-1).t;
  assert.ok(d.rueckstand > 0.4 && jetzt - t >= 0.35, `Rückstand ${d.rueckstand}, Alter ${jetzt - t}`);
  assert.ok(d.frisch(t, jetzt), "mit dem Rückstand noch gerade");
  w.pumpe();
  assert.equal(d.rueckstand, 0);
  assert.ok(!d.frisch(t, jetzt), "ohne Rückstand ist derselbe Punkt alt");
  assert.ok(d.frisch(ist.at(-1).t, jetzt));
});

test("Seite verlassen (sofort): die wartende Wertung läuft gleich, mit allen Messpunkten; zurück aus dem Zwischenspeicher hört es weiter", () => {
  const worker = [], log = [];
  const d = new Erkennerdienst({ erzeuge: () => { worker.push(new Attrappe()); return worker.at(-1); }, log: (t) => log.push(t) });
  const ist = [];
  const e = d.neu(OPT, (f) => ist.push(f));
  fuettern(e, (i) => { if (i < 100) worker[0].pumpe(); }, 0, WECHSEL + 40);
  let gewertet = null;
  d.danach(() => { gewertet = ist.length; });
  assert.equal(gewertet, null);
  d.sofort();
  const soll = direkt();
  const bisher = gewertet;
  assert.ok(bisher > 0, "gewertet, noch während pagehide läuft");
  assert.equal(d.rueckstand, 0);
  assert.ok(worker[0].beendet);
  // zurück: der alte Anschluss rechnet auf der Seite weiter, dieselben Messpunkte wie in einem durch
  fuettern(e, () => {}, WECHSEL + 40);
  assert.deepStrictEqual(ist, soll.punkte);
  assert.equal(worker.length, 1);
  // ein neuer Anschluss (Mikrofon neu verbunden) bekommt wieder einen Worker, der alte bleibt auf der Seite
  const neu = [], n = d.neu(OPT, (f) => neu.push(f));
  assert.equal(worker.length, 2);
  assert.equal(d.weg, "Worker");
  const vorher = ist.length;
  e.feed(bloecke[0].d, 100); n.feed(bloecke[0].d, bloecke[0].t0);
  assert.ok(ist.length >= vorher, "der alte liefert gleich");
  assert.equal(worker[1].post.filter((m) => m.art === "block").length, 1, "nur der neue geht zum Worker");
  d.sofort(); d.sofort();   // nichts aussteht, zweimal: ohne Folgen
  assert.equal(d.rueckstand, 0);
});

test("die Seiten: pagehide rechnet sofort, die Anzeige des Gesangstrainers zählt den Rückstand mit, der Nachlauf prüft einen frischen Stand", () => {
  const lies = (p) => readFileSync(new URL(`../docs/${p}`, import.meta.url), "utf8");
  const g = lies("gesang/gesang.js"), v = lies("viewer/viewer.js");
  for (const src of [g, v]) execFileSync(process.execPath, ["--input-type=module", "--check"], { input: src });   // lesbar als Modul
  for (const src of [g, v]) assert.match(src, /addEventListener\("pagehide", \(\) => erkennung\.sofort\(\)\);/);
  assert.equal(g.match(/erkennung\.frisch\(G\.ist\.t, now\)/g).length, 2, "Anzeige und Kurve");
  assert.doesNotMatch(g, /now - G\.ist\.t/);
  assert.match(g, /M\.tick\(now, erkennung\.rueckstand\)/);
  // „Ton nochmal“: der spät erkannte Punkt nimmt die Strecke, zu der sein Block gehört hat
  assert.match(g, /basis: rec \? rec\.basis : 0/);
  assert.match(g, /t: L\.basis \+ Math\.max\(0, f\.t - L\.tStart\)/);
  assert.match(v, /nachholen\(L\.stand, L\.standBis, L\.standLetzter, letzterMesspunkt\(L\), L\.to, L\.spw\)\) live\(L, L\.to\)/);
  // … ein Stand bis ans Ende, der den Schluss noch nicht gehört hat, wird nachgeholt, sobald die Messpunkte da sind (js/nachlauf.js)
  const stand = { verschoben: 0, noten: [] };
  assert.equal(nachholen(stand, 4, 3.5, 4.1, 4, 1), true);
  assert.equal(nachholen(stand, 4, 4.1, 4.2, 4, 1), false);
  assert.equal(nachholen(stand, 4, 3.5, 3.9, 4, 1), false, "noch nicht da");
  assert.equal(nachholen(stand, 3, 3, 3, 4, 1), true, "noch nie bis ganz ans Ende gewertet");
  // „Gehörter Ton“ (Lagenübungen): ob der Trainer selbst klang, gilt für die Zeit des Blocks, nicht für die seines Messpunkts
  assert.match(v, /V\.ana\.feed\(d, t, \{ L: mit \? L : null, stumm: V\.gehoert\?\.stumm\(\) \}\)/);
  assert.match(v, /V\.gehoert\?\.hoere\(f, stumm\); if \(L\) L\.frames\.push\(f\);/);
  assert.match(lies("viewer/gehoert.js"), /hoere\(f, stumm\) \{[^}]*stand = stumm \?/);
  // „Streifen löschen“ während einer ausstehenden Wertung: Sterne zählen, gezeigt und gemerkt wird nichts
  assert.match(v, /if \(lage\.loesch !== V\.loeschNr\) \{ nurZaehlen\(L, lage\); return; \}/);
  assert.match(v, /V\.roh = null; V\.loeschNr\+\+;/);
  assert.doesNotMatch(v.slice(v.indexOf("function nurZaehlen"), v.indexOf("function nurZaehlen") + 600), /speichereAufnahme|blasen\(/);
});
