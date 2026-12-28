// Der Lastwächter (docs/js/lastwaechter.js): hinunter nach rund 1 s Rucklern, hinauf nach rund 10 ruhigen Sekunden, kein
// Hin und Her; einzelne Hänger, versteckter Tab und langsame Bildschirme lösen nichts aus. Dazu: was eine Laststufe spart,
// ändert an Urteilen und Ergebnis nichts – ein nachgestellter Aufnahme-Lauf mit den Regeln der Übungsseite, auch beim Stopp
// mittendrin (gemerkter Stand, js/aufnahme.js).
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Lastwaechter, GRENZEN, VOLL, SPARSAM, NOETIG, auswertenBis, rollen, wechselText, KURVE_MS, SPARSAM_TAKT } from "../docs/js/lastwaechter.js";
import { NACHLAUF, offen, nachholen } from "../docs/js/nachlauf.js";
import { echteBereiche, ersetzeBereich, merkForm, wiederAuswerten } from "../docs/js/aufnahme.js";
import { taktSchluss } from "../docs/js/uebung.js";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { bewerte, zielNoten, rauschdeckel, flussFuer, akkordeFuer, bisZumEndeGehoert } from "../docs/js/bewertung.js";
import { render, klangFuer, zufall } from "./klang.mjs";
import { stuecke } from "./stuecke.mjs";

/* Bilder ab der Zeit `t` über `sekunden`: Abstand `ms` (Zahl oder Funktion der Nummer), Rückstand `rueck`.
 * → { t: neue Zeit, wechsel: [{ bei, stufe }] } */
function laufen(w, t, sekunden, ms = 16.7, rueck = 0) {
  const ende = t + sekunden * 1000, wechsel = [];
  for (let i = 0; t < ende; i++) {
    t += typeof ms === "function" ? ms(i) : ms;
    const x = w.bild(t, typeof rueck === "function" ? rueck(i) : rueck);
    if (x) wechsel.push({ ...x, bei: t });
  }
  return { t, wechsel };
}
function neu(opt) {
  const w = new Lastwaechter(opt);
  w.neustart(0);
  const r = laufen(w, 0, 3);
  assert.equal(r.wechsel.length, 0);
  return { w, t: r.t };
}
const ruckeln = (i) => (i % 3 === 0 ? 90 : 16.7);   // rund jedes dritte Bild zu spät (rund 8 Ruckler je Sekunde)

test("Voll bleibt Voll, solange die Bilder kommen", () => {
  const { w, t } = neu();
  const r = laufen(w, t, 120, (i) => 16.7 + (i % 7) - 3);
  assert.deepEqual(r.wechsel, []);
  assert.equal(w.stufe, VOLL);
});

test("hinunter nach rund 1 s Rucklern, dann noch eine Stufe, wenn es weiter ruckelt", () => {
  const { w, t } = neu();
  const r = laufen(w, t, 10, ruckeln);
  assert.deepEqual(r.wechsel.map((x) => x.stufe), [SPARSAM, NOETIG]);
  const erst = (r.wechsel[0].bei - t) / 1000, zweit = (r.wechsel[1].bei - r.wechsel[0].bei) / 1000;
  assert.ok(erst > 0.8 && erst < 1.7, `erste Stufe nach ${erst.toFixed(2)} s`);
  assert.ok(zweit > 1.5 && zweit < 3.5, `zweite Stufe ${zweit.toFixed(2)} s später`);
  assert.equal(w.stufe, NOETIG);
  assert.match(wechselText(r.wechsel[0]), /^Laststufe „Sparsam“ \(davor „Voll“\): \d+ Ruckler in 1[\d,]* s, größter Abstand 90 ms \(Takt des Bildschirms 17 ms\)$/);
});

test("hinunter auch bei anhaltendem Rückstand der Erkennung, nicht bei einer Spitze", () => {
  const { w, t } = neu();
  const spitze = laufen(w, t, 10, 16.7, (i) => (i % 120 < 10 ? 0.4 : 0.03));
  assert.deepEqual(spitze.wechsel, []);
  const r = laufen(w, spitze.t, 2, 16.7, 0.3);
  assert.equal(r.wechsel[0].stufe, SPARSAM);
  assert.match(r.wechsel[0].grund, /Rückstand der Erkennung bis 300 ms/);
});

test("hinauf erst nach rund 10 ruhigen Sekunden, eine Stufe auf einmal", () => {
  const { w, t } = neu();
  const runter = laufen(w, t, 10, ruckeln);
  const r = laufen(w, runter.t, 40);
  assert.deepEqual(r.wechsel.map((x) => [x.von, x.stufe]), [[NOETIG, SPARSAM], [SPARSAM, VOLL]]);
  const erst = (r.wechsel[0].bei - runter.t) / 1000, zweit = (r.wechsel[1].bei - r.wechsel[0].bei) / 1000;
  assert.ok(erst >= 10 && erst < 13, `nach ${erst.toFixed(1)} s hinauf`);
  assert.ok(zweit >= 10 && zweit < 13, `nach weiteren ${zweit.toFixed(1)} s`);
  assert.match(r.wechsel[0].grund, /10 s ruhig/);
});

test("ein gelegentlicher Ruckler verzögert das Hinauf, hält es aber nicht auf", () => {
  const { w, t } = neu();
  const runter = laufen(w, t, 1.9, ruckeln);
  assert.equal(w.stufe, SPARSAM);
  const r = laufen(w, runter.t, 20, (i) => (i % 240 === 0 ? 80 : 16.7));   // alle 4 s einer (Zeilenwechsel)
  assert.equal(r.wechsel.at(-1).stufe, VOLL);
});

test("kein Hin und Her an der Grenze: ruckelt es nur bei Voll, wird die Wartezeit länger", () => {
  const { w } = neu();
  let t = 3000;
  const wechsel = [];
  for (let i = 0; t < 600000; i++) {
    t += w.stufe === VOLL && i % 3 === 0 ? 90 : 16.7;   // genau an der Grenze: nur die volle Anzeige ist zu viel
    const x = w.bild(t);
    if (x) wechsel.push({ ...x, bei: t });
  }
  assert.ok(wechsel.length <= 24, `${wechsel.length} Wechsel in 10 Minuten`);
  assert.ok(wechsel.every((x) => x.stufe !== NOETIG), "bis Nur das Nötigste geht es dabei nicht");
  const spaet = wechsel.filter((x) => x.bei > 300000 && x.stufe === VOLL);
  assert.ok(spaet.length <= 5, `in den letzten 5 Minuten ${spaet.length} Versuche zurück auf Voll`);
  // hält die höhere Stufe lange, gilt wieder die kurze Wartezeit
  const ruhig = laufen(w, t, 200);
  assert.equal(w.stufe, VOLL);
  const wieder = laufen(w, ruhig.t + 0, 20);
  const runter = laufen(w, wieder.t, 1.9, ruckeln);
  assert.equal(w.stufe, SPARSAM);
  const hinauf = laufen(w, runter.t, 14);
  assert.equal(hinauf.wechsel.length, 1, "nach ruhiger Zeit wieder schon nach rund 10 s hinauf");
});

test("ein einzelner Hänger löst nichts aus: Seitenaufbau, Zeilenwechsel, Garbage Collection", () => {
  const { w, t } = neu();
  const haenger = laufen(w, t, 1, (i) => (i === 3 ? 1500 : 16.7));
  const zeilen = laufen(w, haenger.t, 60, (i) => (i % 200 === 0 ? 120 : 16.7));
  const gc = laufen(w, zeilen.t, 60, (i) => (i % 400 === 17 ? 300 : 16.7), (i) => (i % 400 === 18 ? 0.3 : 0.02));
  assert.deepEqual([...haenger.wechsel, ...zeilen.wechsel, ...gc.wechsel], []);
  // auch der Anfang eines Laufs mit mehreren Hängern (Töne anlegen, Blatt rollt) zählt nicht
  const n = new Lastwaechter();
  n.neustart(0);
  assert.deepEqual(laufen(n, 0, 3, (i) => (i < 8 ? 150 : 16.7)).wechsel, []);
});

test("versteckter Tab und Rückkehr zählen nicht", () => {
  const { w, t } = neu();
  w.pause();
  let x = w.bild(t + 60000, 1.2);                       // erstes Bild nach der Rückkehr
  assert.equal(x, null);
  const r = laufen(w, t + 60000, 1, (i) => (i < 5 ? 100 : 16.7), (i) => (i < 5 ? 0.5 : 0));
  assert.deepEqual(r.wechsel, []);
  // und ohne pause(): eine Lücke über 2 s ist keine Last
  const s = laufen(w, r.t, 20, (i) => (i % 100 === 0 ? 3000 : 16.7));
  assert.deepEqual(s.wechsel, []);
  assert.equal(w.stufe, VOLL);
});

test("langsame Bildschirme (30 oder 50 Hz) und schnelle (144 Hz) sind keine Last", () => {
  const z = zufall(5);
  for (const hz of [30, 50, 60, 120, 144]) {
    const w = new Lastwaechter();
    w.neustart(0);
    const r = laufen(w, 0, 120, () => 1000 / hz + (z() - 0.5) * 6);
    assert.deepEqual(r.wechsel, [], `${hz} Hz`);
  }
  // auf dem 30-Hz-Bildschirm sind erst Abstände von mehreren Takten Ruckler
  const w = new Lastwaechter();
  w.neustart(0);
  const a = laufen(w, 0, 5, 33.3);
  assert.deepEqual(laufen(w, a.t, 10, (i) => (i % 4 === 0 ? 66.6 : 33.3)).wechsel, [], "ein ausgelassenes Bild: kein Ruckler");
  assert.equal(laufen(w, a.t + 10000, 3, (i) => (i % 3 === 0 ? 120 : 33.3)).wechsel[0].stufe, SPARSAM);
});

test("zwischen zwei Läufen bleibt die Stufe, nach langer Pause beginnt es wieder bei Voll; Zeit je Stufe je Lauf", () => {
  const { w, t } = neu();
  const r = laufen(w, t, 6, ruckeln);
  assert.equal(w.stufe, NOETIG);
  assert.match(w.bericht(), /^Laststufen: Voll [\d,]+ s, Sparsam [\d,]+ s, Nur das Nötigste [\d,]+ s$/);
  assert.ok(w.zeit[VOLL] > 3000 && w.zeit[SPARSAM] > 1000 && w.zeit[NOETIG] > 1000, w.bericht());
  w.neustart(r.t + 5000);
  assert.equal(w.stufe, NOETIG);
  assert.deepEqual(w.zeit, [0, 0, 0]);
  laufen(w, r.t + 5000, 2);
  assert.ok(Math.abs(w.zeit[NOETIG] - 2000) < 60);
  w.neustart(r.t + 60000);
  assert.equal(w.stufe, VOLL);
});

test("fest gehalten (?laststufe=): bleibt, zählt nur die Zeit", () => {
  const w = new Lastwaechter({ fest: NOETIG });
  w.neustart(0);
  const r = laufen(w, 0, 30);
  assert.equal(w.stufe, NOETIG);
  assert.deepEqual(r.wechsel, []);
  w.neustart(r.t + 100000);
  assert.equal(w.stufe, NOETIG);
});

test("gleichmäßige Langsamkeit wird nicht als Takt des Bildschirms gelernt: es bleibt unten", () => {
  for (const ms of [41, 50, 66, 74, 90, 250, 400, 520, 900]) {
    const { w, t } = neu();
    const r = laufen(w, t, 90, ms);
    assert.equal(w.stufe, NOETIG, `${ms} ms`);
    assert.ok(r.wechsel.every((x) => x.stufe > x.von), `${ms} ms: ${r.wechsel.map((x) => x.stufe)}`);
  }
  // Last schon vor dem ersten Lauf: auch dann wird sie nicht für den Takt gehalten
  for (const ms of [50, 90, (i) => (i % 3 ? 33.3 : 50)]) {
    const w = new Lastwaechter();
    w.neustart(0);
    laufen(w, 0, 60, ms);
    assert.equal(w.stufe, NOETIG);
  }
});

test("einzelne lange Hänger halten das Hinauf nicht auf", () => {
  const { w, t } = neu();
  const runter = laufen(w, t, 1.9, ruckeln);
  assert.equal(w.stufe, SPARSAM);
  const r = laufen(w, runter.t, 30, (i) => (i % 300 === 100 ? 700 : 16.7));   // alle 5 s ein langer
  assert.deepEqual(r.wechsel.map((x) => x.stufe), [VOLL]);
});

test("kurze Schleife: die Durchgänge zählen zusammen, die Zeit je Stufe je Durchgang", () => {
  const { w, t } = neu();
  let jetzt = t;
  for (let durchgang = 0; durchgang < 6; durchgang++) {
    w.zeitNeu();
    jetzt = laufen(w, jetzt, 1.5, ruckeln).t;
    assert.ok(Math.abs(w.zeit.reduce((a, b) => a + b) - 1500) < 100, w.bericht());
  }
  assert.equal(w.stufe, NOETIG);
});

test("die verdoppelte Wartezeit bleibt auch beim zweiten Schritt hinunter, bis ein Hinauf gehalten hat", () => {
  const { w, t } = neu();
  let r = laufen(w, t, 1.9, ruckeln);
  r = laufen(w, r.t, 12);                              // 1 → 0
  assert.equal(w.stufe, VOLL);
  r = laufen(w, r.t, 6, ruckeln);                      // gleich wieder 0 → 1 → 2: zu früh hinauf
  assert.equal(w.stufe, NOETIG);
  const hinauf = laufen(w, r.t, 25);
  assert.equal(hinauf.wechsel[0].stufe, SPARSAM);
  assert.ok((hinauf.wechsel[0].bei - r.t) / 1000 >= 20, `schon nach ${((hinauf.wechsel[0].bei - r.t) / 1000).toFixed(1)} s`);
  // das Hinauf hält (länger als 15 s): danach gilt wieder die kurze Wartezeit
  r = laufen(w, hinauf.t, 60);
  r = laufen(w, r.t, 1.9, ruckeln);
  const wieder = laufen(w, r.t, 14);
  assert.equal(wieder.wechsel.length, 1);
});

// ---------------------------------------------------------------- was die Stufen sparen
test("Sparsam gleitet nicht und wertet seltener, Nur das Nötigste erst am Zeilenende – ab dem Ende alle gleich", () => {
  assert.deepEqual([VOLL, SPARSAM, NOETIG].map(rollen), ["smooth", "auto", "auto"]);
  assert.equal(KURVE_MS[VOLL], 0);
  assert.ok(KURVE_MS[SPARSAM] < KURVE_MS[NOETIG]);
  const a = { vorbei: false, seit: 200, takt: 80, bis: 3, zeileBis: null, gezeigtBis: 0 };
  // noch nie ausgewertet: in jeder Stufe gleich
  for (const stufe of [VOLL, SPARSAM, NOETIG]) assert.equal(auswertenBis({ ...a, stufe, seit: 0, gezeigtBis: undefined }), 3);
  assert.equal(auswertenBis({ ...a, stufe: VOLL }), 3);
  assert.equal(auswertenBis({ ...a, stufe: SPARSAM }), null);
  assert.equal(auswertenBis({ ...a, stufe: SPARSAM, seit: SPARSAM_TAKT + 1 }), 3);
  assert.equal(auswertenBis({ ...a, stufe: NOETIG, seit: 9999 }), null);
  assert.equal(auswertenBis({ ...a, stufe: NOETIG, zeileBis: 2 }), 2);
  assert.equal(auswertenBis({ ...a, stufe: NOETIG, zeileBis: 2, gezeigtBis: 2 }), null);
  for (const stufe of [VOLL, SPARSAM, NOETIG]) assert.equal(auswertenBis({ ...a, stufe, vorbei: true }), 3);
});

// ---------------------------------------------------------------- gleiche Wertung in jeder Laststufe
const SR = 48000, VORNE = 0.5;   // s Stille vor dem ersten Ton
const song = stuecke.find((s) => s.id === "stille-nacht");

// Die Aufnahme einer Stimme (bis `to`), die letzte Note `spaet` s zu spät, `alle`: so viel zu spät ist jede (falsche
// Verzögerung: dann arbeitet der Nachlauf); dazu ein paar kleine Fehler
function aufnahme(part, { spw, to, spaet = 0, alle = 0 }) {
  const rnd = zufall(3), ziel = zielNoten(part).filter((n) => n.t < to - 1e-6);
  const ev = ziel.map((n, i) => ({ t: n.t * spw + VORNE + alle + (rnd() - 0.5) * 0.05 + (i === ziel.length - 1 ? spaet : i === 2 ? 0.2 : 0),
    d: Math.max(0.08, n.d * spw * 0.9), m: n.m + (i === 4 ? 2 : 0), klang: klangFuer(part) })).filter((_, i) => i !== 6);
  const x = render(ev, { sr: SR, dauer: to * spw + VORNE + NACHLAUF + 1 });
  const a = new Analysator({ sr: SR, range: rangeFor(part) });
  a.setNoise(0.0008); a.deckel = rauschdeckel(part, 0.0008); a.fluss = flussFuer(part); a.akkorde = akkordeFuer(part);
  const punkte = [];
  for (let i = 0; i < x.length; i += 1024) punkte.push(...a.feed(x.subarray(i, i + 1024), i / SR));
  return punkte;
}

/* Der Lauf der Übungsseite (viewer.js, frame und live) ohne Browser: Messpunkte kommen `verzug` s nach ihrer Zeit, die
 * Anzeige zeichnet alle `bild` s, gewertet wird nach den Regeln der Laststufe `stufe`; am Ende wie abschliessen. `aufn`: der
 * Stand der Streifen, den die Auswertungen ändern. Stopp mittendrin bei `stopp` (Song-Zeit): wie stop() bis zum angefangenen
 * Takt werten, mit `abbruch` gar nicht (Pedal, „Aufnahme zu kurz“). `spaeter`: bei dieser Song-Zeit kommt erst die Wertung
 * der vorigen Aufnahme und überschreibt den Stand (abschliessen mit laufendem nächsten Lauf). */
function lauf(part, punkte, { stufe, spw, to, bild = 0.0167, verzug = 0.05, aufn = null, stopp = null, abbruch = false, spaeter = null }) {
  const from = 0, songZeit = (sec) => (sec - VORNE) / spw;
  const werte = (bis, live, stand, letzter, ende = to) => bewerte(part, frames, { from, to: bis, spw, barLength: song.barLength, pickup: song.pickup || 0,
    beatLength: song.beatLength, laenge: song.length, klicks: [], zuSong: songZeit,
    laufend: bis < ende - 1e-9 || (live && !bisZumEndeGehoert(stand, letzter, ende, spw)) });
  const frames = [], L = { lastEval: -Infinity, standBis: undefined };
  let ix = 0, stand, standLetzter, auswertungen = 0;
  const merke = (r, bis, ende = to) => { if (aufn) ersetzeBereich(aufn, part.notes, r, { from, to: ende, bis }); };
  const letzter = () => (frames.length ? songZeit(frames.at(-1).tl) : -Infinity);
  const live = (jetzt, bis) => { stand = werte(bis, true, stand, letzter()); merke(stand, bis); L.standBis = bis; standLetzter = letzter(); L.lastEval = jetzt * 1000; auswertungen++; };
  for (let jetzt = VORNE - 1; ; jetzt += bild) {   // eine Sekunde Einzählen
    while (ix < punkte.length && punkte[ix].t + verzug <= jetzt) frames.push(punkte[ix++]);
    const p = from + (jetzt - VORNE) / spw;
    // Zeilen zu je zwei Takten
    const da = Math.min(letzter(), to), zeile = 2 * song.barLength, n = Math.floor(da / zeile + 1e-9);
    const zeileBis = stufe === NOETIG && p < to && n > 0 ? n * zeile : null;
    const bis = auswertenBis({ stufe, vorbei: p >= to, seit: jetzt * 1000 - L.lastEval, takt: 80, bis: Math.min(p, to), zeileBis, gezeigtBis: L.standBis });
    if (bis !== null) live(jetzt, bis);
    if (spaeter !== null && p >= spaeter) { spaeter = null; Object.assign(aufn, alterStand(part)); wiederAuswerten(L); }
    if (stopp !== null && p >= stopp) {
      if (abbruch) return { auswertungen };
      // zum selben Zeitpunkt gestoppt, wie oft die Stufe auch zeichnet; der Rückstand wird abgewartet
      frames.length = 0; frames.push(...punkte.filter((f) => songZeit(f.t) <= stopp));
      const ende = Math.min(to, taktSchluss(song, stopp)), r = werte(ende, false, stand, letzter(), ende);
      merke(r, ende, ende);
      return { ergebnis: r, auswertungen };
    }
    const vorbei = p >= to + 0.01;
    if (vorbei && nachholen(stand, L.standBis, standLetzter, letzter(), to, spw)) live(jetzt, to);
    const wartet = vorbei && p < to + NACHLAUF / spw && offen(stand, letzter(), to, spw);
    if (vorbei && !wartet) { const r = werte(to, false, stand, letzter()); merke(r, to); return { ergebnis: r, ende: jetzt, auswertungen, frames: frames.length }; }
  }
}

// Eine frühere Aufnahme: jede Note grün, bis zum Ende des Stücks, dazu ein Eintrag aus dem Einzählen, wie ihn ältere Stände haben
const alterStand = (part) => ({ urteile: new Map(part.notes.map((n, i) => [i, { stufe: "ok", zeichen: "✓", hinweis: "alt" }])),
  env: [], linie: [], pausen: [{ von: song.length - 1, bis: song.length, stufe: "ok", zeichen: "✓", hinweis: "alt" }],
  bereiche: echteBereiche([[0, song.length], [0, -1.17]]) });

const urteile = (r) => ({
  noten: r.noten.map((x) => [x.n.t, x.urteil, x.stufe, x.zeichen, x.ton, x.hinweis]),
  pausen: r.pausen.map((q) => [q.von, q.bis, q.stufe, q.zeichen]),
  pct: r.summary.pct, text: r.summary.text, werte: r.summary.werte,
});

for (const id of ["sopran", "gitarre"]) {
  test(`Stille Nacht ${id}: gleiche Urteile und gleiches Ergebnis in jeder Laststufe, auch mit Nachlauf`, () => {
    const part = song.parts.find((p) => p.id === id), spw = 60 / song.tempo / song.beatLength, to = 8 * song.barLength;
    for (const fall of [{}, { spaet: 0.45 }, { alle: 0.4 }]) {
      const punkte = aufnahme(part, { spw, to, ...fall });
      // Voll zeichnet flüssig; die sparenden Stufen am ausgelasteten Rechner seltener, mit mehr Verzug
      const voll = lauf(part, punkte, { stufe: VOLL, spw, to });
      for (const opt of [{ stufe: SPARSAM, bild: 0.05, verzug: 0.2 }, { stufe: NOETIG, bild: 0.12, verzug: 0.35 }, { stufe: SPARSAM }, { stufe: NOETIG }]) {
        const r = lauf(part, punkte, { spw, to, ...opt });
        assert.deepEqual(urteile(r.ergebnis), urteile(voll.ergebnis), `${id} ${JSON.stringify(fall)} ${JSON.stringify(opt)}`);
        assert.ok(r.auswertungen < voll.auswertungen / 2, `${r.auswertungen} statt ${voll.auswertungen} Auswertungen`);
        if (!opt.bild) assert.ok(Math.abs(r.ende - voll.ende) <= 0.1, `Nachlauf endet bei ${r.ende.toFixed(2)} statt ${voll.ende.toFixed(2)}`);
      }
      assert.ok(voll.ergebnis.noten.at(-1).urteil !== "fehlt", "die letzte Note ist gehört, auch wenn sie zu spät kommt");
      if (fall.alle) assert.ok(voll.ende > VORNE + to * spw + 0.3, "hier läuft der Nachlauf wirklich");
    }
  });
}

const STUFENWEISE = [{ stufe: VOLL }, { stufe: SPARSAM }, { stufe: NOETIG }, { stufe: NOETIG, bild: 0.12, verzug: 0.35 }];

for (const id of ["sopran", "gitarre"]) {
  test(`Stille Nacht ${id}: nach dem Stopp mittendrin ist in jeder Laststufe dasselbe gemerkt, nichts von der alten Aufnahme`, () => {
    const part = song.parts.find((p) => p.id === id), spw = 60 / song.tempo / song.beatLength, to = 8 * song.barLength;
    const punkte = aufnahme(part, { spw, to });
    const merken = (opt) => { const aufn = alterStand(part); lauf(part, punkte, { spw, to, aufn, ...opt }); return merkForm(aufn); };
    const alt = (m) => Object.entries(m.u).filter(([i, v]) => v[2] === "alt" && part.notes[i].t < to - 1e-6).length;
    // gestoppt vor und nach der ersten Zeile; abgebrochen (nicht gewertet); die vorige Wertung kommt erst mitten im Lauf
    for (const fall of [{ stopp: 1.2 * song.barLength }, { stopp: 3.5 * song.barLength }, { stopp: 0.1, abbruch: true },
      { stopp: 1.2 * song.barLength, abbruch: true }, { stopp: 3.5 * song.barLength, spaeter: 2.6 * song.barLength }]) {
      const voll = merken({ ...fall, stufe: VOLL });
      for (const opt of STUFENWEISE) {
        const m = merken({ ...fall, ...opt }), wer = `${id} ${JSON.stringify(fall)} ${JSON.stringify(opt)}`;
        assert.equal(alt(m), 0, `${wer}: alte Urteile`);
        assert.ok(m.b.every(([a, b]) => b > a), `${wer}: ${JSON.stringify(m.b)}`);
        if (!fall.abbruch) assert.deepEqual(m, voll, wer);
      }
      assert.ok(Object.values(voll.u).some((v) => v[2] === "alt"), "hinter dem Bereich der Aufnahme bleibt der alte Stand");
    }
  });
}

test("gemerkte Bereiche aus dem Einzählen werden verworfen", () => {
  assert.deepEqual(echteBereiche([[0, -1.17], [0, 3], [4, 4], null, [5, 6]]), [[0, 3], [5, 6]]);
  assert.deepEqual(echteBereiche(undefined), []);
});

test("die Übungsseite benutzt diese Regeln", () => {
  const v = readFileSync(new URL("../docs/viewer/viewer.js", import.meta.url), "utf8");
  assert.match(v, /gezeigtBis: L\.standBis \}\)/);
  assert.match(v, /ersetzeBereich\(A, V\.part\.notes, r, \{ from: L\.from, to: L\.to, bis \}\)/);
  assert.match(v, /JSON\.stringify\(merkForm\(V\.aufn\)\)/);
  assert.match(v, /V\.aufn\.bereiche = echteBereiche\(x\.b\)/);
  assert.match(v, /if \(laeuft\) wiederAuswerten\(laeuft\)/);
  assert.match(v, /V\.lauf\.weiter = true;/);
  assert.match(v, /if \(L\.weiter\) waechter\.zeitNeu\(\); else waechter\.neustart\(jetzt\);/);
});

test("Grenzen: eine Stufe kostet rund 1 s, ein Hinauf rund 10 s", () => {
  assert.equal(GRENZEN.fenster * GRENZEN.hinunter, 1000);
  assert.equal(GRENZEN.hinauf, 10000);
});
