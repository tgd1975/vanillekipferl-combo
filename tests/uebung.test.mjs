// Takt und Zeit der Übungsseite und die gemerkten Einstellungen (docs/js/uebung.js), dazu ihre Anwendung in
// Lernpfad, Bewertung und Gesangskritik – mit drei Taktarten: 6/8 ohne Auftakt (Stille Nacht, wie bisher),
// 4/4 mit Viertel-Auftakt und 6/8 mit Achtel-Auftakt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as U from "../docs/js/uebung.js";
import { schritte } from "../docs/js/kurs.js";
import { zusammenfassung } from "../docs/js/bewertung.js";
import { befunde, merkmaleAlle } from "../docs/js/kritik.js";

// Stücke wie das Lied-JSON sie beschreibt (Zeiten in ganzen Noten)
const SECHSACHTEL = { barLength: 0.75, beatLength: 0.375, subdivision: 3, pickup: 0, tempo: 50 };
const VIERVIERTEL = { barLength: 1, beatLength: 0.25, subdivision: 2, pickup: 0.25, tempo: 96 };   // Viertel-Auftakt
const ACHTEL_AUFTAKT = { barLength: 0.75, beatLength: 0.375, subdivision: 3, pickup: 0.125, tempo: 60 };

const nah = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-9, `${text || ""} ${a} ≠ ${b}`);
const zeiten = (liste) => liste.map((c) => +c.t.toFixed(6));
const betont = (liste) => liste.filter((c) => c.betont).map((c) => +c.t.toFixed(6));

// ------------------------------------------------------------------ Taktart und Tempo
test("Schlag aus der Taktart: 6/8 zusammengesetzt, sonst der Nenner, alles andere hat keine Regel", () => {
  assert.deepEqual(U.schlagRegel(6, 8), { beatLength: 0.375, subdivision: 3 });
  assert.deepEqual(U.schlagRegel(9, 8), { beatLength: 0.375, subdivision: 3 });
  assert.deepEqual(U.schlagRegel(12, 8), { beatLength: 0.375, subdivision: 3 });
  assert.deepEqual(U.schlagRegel(4, 4), { beatLength: 0.25, subdivision: 2 });
  assert.deepEqual(U.schlagRegel(3, 4), { beatLength: 0.25, subdivision: 2 });
  assert.deepEqual(U.schlagRegel(2, 4), { beatLength: 0.25, subdivision: 2 });
  assert.deepEqual(U.schlagRegel(2, 2), { beatLength: 0.5, subdivision: 2 });
  assert.deepEqual(U.schlagRegel(3, 8), { beatLength: 0.125, subdivision: 2 });
  for (const [z, n] of [[5, 4], [7, 8], [5, 8], [6, 4], [4, 3], [1, 4]]) assert.equal(U.schlagRegel(z, n), null, `${z}/${n}`);
});

test("Tempo-Regler: halbes bis 1,6-faches Originaltempo, bei Stille Nacht 25 bis 80", () => {
  assert.deepEqual(U.tempoBereich(50), { min: 25, max: 80 });
  assert.deepEqual(U.tempoBereich(96), { min: 48, max: 154 });
  assert.deepEqual(U.tempoBereich(60), { min: 30, max: 96 });
});

// ------------------------------------------------------------------ 6/8 ohne Auftakt (wie bisher)
test("6/8 ohne Auftakt: Takte, Grenzen, Namen", () => {
  const s = SECHSACHTEL;
  assert.equal(U.taktNr(s, 0), 1);
  assert.equal(U.taktNr(s, 0.75 - 1e-4), 1);
  assert.equal(U.taktNr(s, 0.75), 2);
  assert.equal(U.taktNr(s, 8.9), 12);
  assert.equal(U.taktGrenze(s, 1), 0);
  assert.equal(U.taktGrenze(s, 2), 0.75);
  assert.equal(U.taktGrenze(s, 13), 9);
  assert.equal(U.bereichAnfang(s, 1), 0);
  assert.equal(U.bereichAnfang(s, 5), 3);
  assert.equal(U.taktBeginn(s, 1.0), 0.75);
  assert.equal(U.taktBeginn(s, 0.75), 0.75);
  assert.equal(U.taktSchluss(s, 1.0), 1.5);
  assert.equal(U.taktSchluss(s, 1.5), 1.5, "genau auf dem Taktstrich: dieser");
  assert.equal(U.taktSchluss(s, 0.1), 0.75);
  assert.equal(U.taktName(1), "Takt 1");
  assert.equal(U.taktKurz(5), "T5");
  assert.equal(U.bereichText(s, 3, 4.5), "Takt 5–6");
  assert.equal(U.bereichText(s, 0, 9), "Takt 1–12");
});

test("6/8 ohne Auftakt: Einzählen ist ein Takt in Achteln, die Schläge betont", () => {
  const s = SECHSACHTEL;
  for (const from of [0, 3]) {
    const e = U.einzaehlSchlaege(s, from);
    assert.equal(e.length, 6);
    nah(U.einzaehlStart(s, from), from - 0.75);
    assert.deepEqual(zeiten(e), [-0.75, -0.625, -0.5, -0.375, -0.25, -0.125].map((x) => +(x + from).toFixed(6)));
    assert.deepEqual(betont(e), [from - 0.75, from - 0.375]);
  }
  // die Zahlen, die groß erscheinen: 1 im ersten, 2 im zweiten Schlag
  assert.equal(U.einzaehlZahl(s, 0, -0.7), 1);
  assert.equal(U.einzaehlZahl(s, 0, -0.3), 2);
});

test("6/8 ohne Auftakt: Metronom betont die Schläge, Tippen rastet auf Achtel", () => {
  const s = SECHSACHTEL;
  const m = U.metronomSchlaege(s, 0, 0.75);
  assert.deepEqual(zeiten(m), [0, 0.125, 0.25, 0.375, 0.5, 0.625]);
  assert.deepEqual(betont(m), [0, 0.375]);
  assert.deepEqual(zeiten(U.metronomSchlaege(s, 0.75, 1.0)), [0.75, 0.875]);
  assert.deepEqual(U.metronomSchlaege(s, 0.3, 0.3), []);
  nah(U.einrasten(s, 0.3), 0.25);
  nah(U.einrasten(s, 0.375), 0.375);
  nah(U.einrasten(s, 0.4999), 0.375);
  nah(U.einrasten(s, 0), 0);
});

// ------------------------------------------------------------------ 4/4 mit Viertel-Auftakt
test("4/4 mit Viertel-Auftakt: Takt 1 ist der erste volle Takt, davor der Auftakt", () => {
  const s = VIERVIERTEL;
  assert.equal(U.taktNr(s, 0), 0);
  assert.equal(U.taktNr(s, 0.2), 0);
  assert.equal(U.taktNr(s, 0.25), 1);
  assert.equal(U.taktNr(s, 1.2499), 1);
  assert.equal(U.taktNr(s, 1.25), 2);
  assert.equal(U.taktGrenze(s, 0), 0);
  assert.equal(U.taktGrenze(s, 1), 0.25);
  assert.equal(U.taktGrenze(s, 2), 1.25);
  assert.equal(U.taktGrenze(s, 3), 2.25);
  assert.equal(U.taktName(0), "Auftakt");
  assert.equal(U.taktKurz(0), "Auftakt");
  assert.equal(U.taktName(U.taktNr(s, 0)), "Auftakt");
  // Teil 1 und Schleifen ab Takt 1 beginnen mit dem Auftakt, spätere am Taktstrich
  assert.equal(U.bereichAnfang(s, 1), 0);
  assert.equal(U.bereichAnfang(s, 2), 1.25);
  assert.equal(U.bereichText(s, 0, 3.25), "Takt 1–3");
  assert.equal(U.bereichText(s, 1.25, 3.25), "Takt 2–3");
  assert.equal(U.bereichText(s, 0, 0.25), "Auftakt");
  assert.equal(U.taktBeginn(s, 0.1), 0);
  assert.equal(U.taktBeginn(s, 0.5), 0.25);
  assert.equal(U.taktBeginn(s, 1.25), 1.25);
  assert.equal(U.taktSchluss(s, 0.1), 0.25);
  assert.equal(U.taktSchluss(s, 0.5), 1.25);
  assert.equal(U.taktSchluss(s, 1.3), 2.25);
});

test("4/4 mit Viertel-Auftakt: Einzählen „1 2 3“, der Auftakt kommt auf 4", () => {
  const s = VIERVIERTEL;
  nah(U.einzaehlStart(s, 0), -0.75);
  const e = U.einzaehlSchlaege(s, 0);
  assert.deepEqual(zeiten(e), [-0.75, -0.625, -0.5, -0.375, -0.25, -0.125]);   // je Schlag in zwei unterteilt
  assert.deepEqual(betont(e), [-0.75, -0.5, -0.25]);                            // die Schläge 1, 2, 3
  assert.equal(U.einzaehlZahl(s, 0, -0.7), 1);
  assert.equal(U.einzaehlZahl(s, 0, -0.45), 2);
  assert.equal(U.einzaehlZahl(s, 0, -0.2), 3);
  // später im Stück: wie bisher ein voller Takt (Takt 2 beginnt bei 1,25)
  const v = U.einzaehlSchlaege(s, 1.25);
  assert.equal(v.length, 8);
  nah(U.einzaehlStart(s, 1.25), 0.25);
  assert.deepEqual(betont(v), [0.25, 0.5, 0.75, 1.0]);
});

test("Vorlauf: Aufnehmen zählt immer ein, Abspielen nur auf Verlangen (Pedal C)", () => {
  const s = VIERVIERTEL, spw = 2;
  nah(U.vorlaufDauer(s, "rec", 0, spw), 0.75 * spw, "vor dem Auftakt: drei Schläge");
  nah(U.vorlaufDauer(s, "rec", 1.25, spw), spw, "später im Stück: ein Takt");
  assert.equal(U.vorlaufDauer(s, "play", 0, spw), 0, "▶ beginnt sofort");
  assert.equal(U.vorlaufDauer(s, "play", 1.25, spw, false), 0);
  nah(U.vorlaufDauer(s, "play", 0, spw, true), 0.75 * spw, "Pedal: wie beim Aufnehmen");
  nah(U.vorlaufDauer(s, "play", 1.25, spw, true), spw);
});

test("viewer.js: nur Pedal C verlangt das Einzählen beim Abspielen – weder ▶ noch Sprung noch die nächste Runde einer Schleife", () => {
  const v = readFileSync(new URL("../docs/viewer/viewer.js", import.meta.url), "utf8");
  const neustart = v.slice(v.indexOf("  function neustart()"), v.indexOf("  // Ohne Stimme gibt es keinen Lernpfad"));
  assert.match(neustart, /starten\(art, \{ einzaehlen: true \}\)/);
  assert.equal(v.match(/einzaehlen: true/g).length, 1, "sonst verlangt es niemand");
  assert.match(v, /planen\(L\.art, V\.bereich\.from, V\.bereich\.to\);/, "die nächste Runde einer Schleife: ohne");
  assert.match(v, /U\.vorlaufDauer\(V\.song, art, from, spw, einzaehlen\)/);
});

test("4/4 mit Viertel-Auftakt: Metronom zählt ab dem Ende des Auftakts, der Auftakt liegt auf einem Schlag", () => {
  const s = VIERVIERTEL;
  const m = U.metronomSchlaege(s, 0, 1.25);
  assert.deepEqual(zeiten(m), [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1.0, 1.125]);
  assert.deepEqual(betont(m), [0, 0.25, 0.5, 0.75, 1.0], "der Auftakt (0) ist der vierte Schlag, Takt 1 beginnt bei 0,25");
  assert.deepEqual(zeiten(U.metronomSchlaege(s, 1.25, 1.5)), [1.25, 1.375]);
  nah(U.einrasten(s, 0.05), 0);
  nah(U.einrasten(s, 0.2), 0.125);
  nah(U.einrasten(s, 0.3), 0.25);
  nah(U.einrasten(s, 0.45), 0.375);
});

// ------------------------------------------------------------------ 6/8 mit Achtel-Auftakt
test("6/8 mit Achtel-Auftakt: Takte, Einzählen in fünf Achteln, Metronom und Einrasten", () => {
  const s = ACHTEL_AUFTAKT;
  assert.equal(U.taktNr(s, 0), 0);
  assert.equal(U.taktNr(s, 0.125), 1);
  assert.equal(U.taktNr(s, 0.875 - 1e-4), 1);
  assert.equal(U.taktNr(s, 0.875), 2);
  assert.equal(U.taktGrenze(s, 1), 0.125);
  assert.equal(U.taktGrenze(s, 2), 0.875);
  assert.equal(U.bereichAnfang(s, 1), 0);
  assert.equal(U.bereichAnfang(s, 2), 0.875);
  // Einzählen: fünf Achtel, der Auftakt auf dem sechsten; betont sind die Schläge 1 und 2 der Einzähl-Takts
  const e = U.einzaehlSchlaege(s, 0);
  assert.deepEqual(zeiten(e), [-0.625, -0.5, -0.375, -0.25, -0.125]);
  assert.deepEqual(betont(e), [-0.625, -0.25]);
  assert.equal(U.einzaehlZahl(s, 0, -0.6), 1);
  assert.equal(U.einzaehlZahl(s, 0, -0.2), 2);
  // Metronom: der Auftakt (0) ist das letzte Achtel des zweiten Schlags – unbetont; der Schlag fällt auf 0,125
  const m = U.metronomSchlaege(s, 0, 0.875);
  assert.deepEqual(zeiten(m), [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75]);
  assert.deepEqual(betont(m), [0.125, 0.5]);
  nah(U.einrasten(s, 0.1), 0);
  nah(U.einrasten(s, 0.2), 0.125);
  nah(U.einrasten(s, 0.3), 0.25);
  assert.equal(U.taktSchluss(s, 0.05), 0.125);
  assert.equal(U.taktBeginn(s, 0.5), 0.125);
});

// ------------------------------------------------------------------ Auftakt in Lernpfad, Bewertung, Kritik
const stueck = (s, takte) => {
  // eine Melodie mit je einer Viertelnote pro Schlag, mit Auftakt
  const notes = [];
  for (let t = 0; t < s.pickup + takte * s.barLength - 1e-9; t += s.beatLength) notes.push({ t, d: s.beatLength, m: 50 + (notes.length * 7) % 23 });
  const length = s.pickup + takte * s.barLength;
  const phrases = []; for (let a = 1; a <= takte; a += 2) phrases.push({ from: a, to: Math.min(a + 2, takte), name: `Teil ab ${a}` });
  return { id: "probe", ...s, length, phrases, parts: [{ id: "x", kind: "voice", notes }] };
};

test("Lernpfad: Teil 1 beginnt mit dem Auftakt und heißt weiter T1–3, spätere am Taktstrich", () => {
  const song = stueck(VIERVIERTEL, 8);
  const p = song.parts[0];
  const teile = schritte(song, p).filter((x) => /^teil\d+-langsam$/.test(x.id));
  assert.equal(teile[0].from, 0);
  assert.match(teile[0].titel, /\(T1–3\)/);
  nah(teile[0].to, U.taktGrenze(song, 4));
  nah(teile[1].from, U.taktGrenze(song, 3));
  assert.match(teile[1].titel, /\(T3–5\)/);
  // ohne Auftakt wie bisher
  const alt = stueck(SECHSACHTEL, 8);
  const a = schritte(alt, alt.parts[0]).filter((x) => /^teil\d+-langsam$/.test(x.id));
  assert.equal(a[0].from, 0);
  nah(a[1].from, 1.5);
  // Zusammensetzen: die erste Gruppe beginnt im Auftakt und heißt T1–…, die zweite am Taktstrich
  const z = schritte(song, p).filter((x) => /^zusammen\d+-langsam$/.test(x.id));
  assert.equal(z[0].from, 0);
  assert.match(z[0].titel, /T1–7/);
  nah(z[1].from, U.taktGrenze(song, 3));
});

test("Bewertung: schwierigste Stelle zählt ab dem Ende des Auftakts, im Auftakt heißt sie Auftakt (0)", () => {
  const r = (t, stufe) => ({ n: { t, d: 0.25 }, stufe, punkte: { zeit: { ok: 1, near: 0.5, bad: 0 }[stufe], ton: null } });
  const s = VIERVIERTEL;
  let z = zusammenfassung([r(0, "bad"), r(0.25, "ok"), r(0.5, "ok"), r(1.25, "ok")], { kind: "voice" }, s.barLength, s.pickup);
  assert.equal(z.schwersterTakt, 0);
  z = zusammenfassung([r(0, "ok"), r(0.25, "ok"), r(1.25, "bad"), r(1.5, "ok")], { kind: "voice" }, s.barLength, s.pickup);
  assert.equal(z.schwersterTakt, 2);
  z = zusammenfassung([r(0, "ok"), r(0.25, "bad"), r(1.25, "ok")], { kind: "voice" }, s.barLength, s.pickup);
  assert.equal(z.schwersterTakt, 1);
  // ohne Auftakt wie bisher
  z = zusammenfassung([r(0, "ok"), r(0.75, "bad")], { kind: "voice" }, 0.75);
  assert.equal(z.schwersterTakt, 2);
  z = zusammenfassung([r(0, "ok"), r(0.75, "ok")], { kind: "voice" }, 0.75);
  assert.equal(z.schwersterTakt, null);
});

test("Gesangskritik: Töne im Auftakt heißen Auftakt", () => {
  const O = { tol: 25, halt: 0.5 };
  const t = [62, 74].map((ziel, i) => ({ nr: i, ziel, vorher: i ? 62 : null, vorherGetroffen: false, vorgespielt: true, punkte: [], zeit: null,
    ausgelassen: i === 0, nochmal: 0, silbe: "Stil-", takt: i === 0 ? 0 : 1 }));
  t[1].punkte = [{ t: 0.4, c: 0 }, { t: 0.6, c: 0 }, { t: 0.8, c: 0 }, { t: 1.0, c: 0 }, { t: 1.2, c: 0 }]; t[1].zeit = 0.8;
  const b = befunde(merkmaleAlle(t, O), { ...O, lied: true });
  const k1 = [...b.arbeiten, ...b.gut].find((x) => x.nr === "K-1");
  assert.match(k1.text, /^Ein Ton ausgelassen: Auftakt, „Stil-“ \(d'\)\./);
});

// ------------------------------------------------------------------ gemerkte Einstellungen
// Nachbau von localStorage
const speicher = (start = {}) => {
  const m = new Map(Object.entries(start));
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    alle: () => Object.fromEntries(m),
  };
};

test("Schlüssel: je Stück und Stimme, je Stück, für alle Stücke", () => {
  assert.equal(U.schluessel("tempo", "stille-nacht", "sopran"), "vk.ueben.stille-nacht.tempo.sopran");
  assert.equal(U.schluessel("tempo", "o-tannenbaum", "sopran"), "vk.ueben.o-tannenbaum.tempo.sopran");
  assert.equal(U.schluessel("bereich", "stille-nacht"), "vk.ueben.stille-nacht.bereich.-", "ohne Stimme: Noten-Viewer");
  assert.equal(U.schluessel("sheet", "stille-nacht"), "vk.ueben.stille-nacht.sheet");
  assert.equal(U.schluessel("zoom", "stille-nacht"), "vk.ueben.zoom");
  assert.equal(U.schluessel("folgen", "o-tannenbaum", "gitarre"), "vk.ueben.folgen");
  for (const n of ["tempo", "spuren2", "aufnMetro", "anfangston", "frei", "bereich"]) {
    assert.notEqual(U.schluessel(n, "a", "x"), U.schluessel(n, "b", "x"), n);
    assert.notEqual(U.schluessel(n, "a", "x"), U.schluessel(n, "a", "y"), n);
  }
  assert.throws(() => U.schluessel("unbekannt", "a"));
});

test("Übernahme: alte Werte landen bei Stille Nacht, die alten Schlüssel sind weg", () => {
  const alt = {
    "vk.ueben.tempo.sopran": "35", "vk.ueben.spuren2.sopran": '{"leit":0.5}', "vk.ueben.aufnMetro.gitarre": "true",
    "vk.ueben.anfangston.alt1": "false", "vk.ueben.frei.sopran": "true", "vk.ueben.bereich.sopran": '{"from":0.75,"to":1.5}',
    "vk.ueben.tempo.-": "45", "vk.ueben.bereich.-": "null", "vk.ueben.sheet": '"gesang"',
    "vk.ueben.zoom": "1.4", "vk.ueben.folgen": "false",
    "vk.kurs.stille-nacht.sopran": '{"schritte":{}}', "vk.aufn.stille-nacht.sopran": "{}", "vk.kammerton": "443",
  };
  const sp = speicher(alt);
  assert.equal(U.uebernehmeAlte(sp), 9);
  const jetzt = sp.alle();
  assert.equal(jetzt["vk.ueben.stille-nacht.tempo.sopran"], "35");
  assert.equal(jetzt["vk.ueben.stille-nacht.spuren2.sopran"], '{"leit":0.5}');
  assert.equal(jetzt["vk.ueben.stille-nacht.aufnMetro.gitarre"], "true");
  assert.equal(jetzt["vk.ueben.stille-nacht.anfangston.alt1"], "false");
  assert.equal(jetzt["vk.ueben.stille-nacht.frei.sopran"], "true");
  assert.equal(jetzt["vk.ueben.stille-nacht.bereich.sopran"], '{"from":0.75,"to":1.5}');
  assert.equal(jetzt["vk.ueben.stille-nacht.tempo.-"], "45", "auch ohne Stimme");
  assert.equal(jetzt["vk.ueben.stille-nacht.bereich.-"], "null");
  assert.equal(jetzt["vk.ueben.stille-nacht.sheet"], '"gesang"');
  // die alten Schlüssel sind weg
  for (const k of ["vk.ueben.tempo.sopran", "vk.ueben.spuren2.sopran", "vk.ueben.aufnMetro.gitarre", "vk.ueben.anfangston.alt1",
    "vk.ueben.frei.sopran", "vk.ueben.bereich.sopran", "vk.ueben.tempo.-", "vk.ueben.bereich.-", "vk.ueben.sheet"]) assert.ok(!(k in jetzt), k);
  // was für alle Stücke gilt oder anderen gehört, bleibt unberührt
  assert.equal(jetzt["vk.ueben.zoom"], "1.4");
  assert.equal(jetzt["vk.ueben.folgen"], "false");
  assert.equal(jetzt["vk.kurs.stille-nacht.sopran"], '{"schritte":{}}');
  assert.equal(jetzt["vk.aufn.stille-nacht.sopran"], "{}");
  assert.equal(jetzt["vk.kammerton"], "443");
  // ein zweites Mal geschieht nichts mehr
  assert.equal(U.uebernehmeAlte(sp), 0);
  assert.deepEqual(sp.alle(), jetzt);
});

test("Übernahme: ein zweites Stück erbt nichts", () => {
  const sp = speicher({ "vk.ueben.tempo.sopran": "35", "vk.ueben.sheet": '"gesang"', "vk.ueben.frei.-": "true" });
  U.uebernehmeAlte(sp);
  for (const n of ["tempo", "spuren2", "aufnMetro", "anfangston", "frei", "bereich"]) {
    assert.equal(sp.getItem(U.schluessel(n, "o-tannenbaum", "sopran")), null, n);
    assert.equal(sp.getItem(U.schluessel(n, "o-tannenbaum")), null, n);
  }
  assert.equal(sp.getItem(U.schluessel("sheet", "o-tannenbaum")), null);
  assert.equal(sp.getItem(U.schluessel("tempo", "stille-nacht", "sopran")), "35");
  assert.equal(sp.getItem(U.schluessel("frei", "stille-nacht")), "true");
});

test("Übernahme: ein schon vorhandener neuer Wert gewinnt, leerer Speicher und fremde Schlüssel stören nicht", () => {
  const sp = speicher({ "vk.ueben.tempo.sopran": "35", "vk.ueben.stille-nacht.tempo.sopran": "40" });
  assert.equal(U.uebernehmeAlte(sp), 1);
  assert.deepEqual(sp.alle(), { "vk.ueben.stille-nacht.tempo.sopran": "40" });
  assert.equal(U.uebernehmeAlte(speicher()), 0);
  // Schlüssel eines anderen Stücks (neues Format) werden nie angefasst
  const neu = { "vk.ueben.o-tannenbaum.tempo.sopran": "90", "vk.ueben.o-tannenbaum.sheet": '"partitur"' };
  const s2 = speicher(neu);
  assert.equal(U.uebernehmeAlte(s2), 0);
  assert.deepEqual(s2.alle(), neu);
  // beschädigter Eintrag ohne Stimme (kein Punkt hinter dem Namen): ignoriert
  const s3 = speicher({ "vk.ueben.tempo": "35", "vk.ueben.": "x" });
  assert.equal(U.uebernehmeAlte(s3), 0);
});

test("Stille Nacht: das Lied-JSON trägt Taktart, Schlag, Unterteilung und Länge des Auftakts wie vorher", () => {
  const song = JSON.parse(readFileSync(new URL("../docs/songs/stille-nacht.json", import.meta.url)));
  assert.deepEqual(song.time, [6, 8]);
  assert.equal(song.barLength, 0.75);
  assert.equal(song.beatLength, 0.375);
  assert.equal(song.subdivision, 3);
  assert.equal(song.pickup, 0);
  assert.equal(song.tempo, 50);
  const r = U.schlagRegel(...song.time);
  assert.equal(r.beatLength, song.beatLength);
  assert.equal(r.subdivision, song.subdivision);
  assert.deepEqual(U.tempoBereich(song.tempo), { min: 25, max: 80 });
  assert.equal(song.sheets.find((s) => s.id === "schuettelei").html, "stille-nacht-schuettelei.html");
});

// ------------------------------------------------------------------ vorgewähltes Blatt
test("Vorgewähltes Blatt: das Übungsblatt, auch wenn ein Druckblatt derselben Stimme davor steht", () => {
  const blaetter = [
    { id: "partitur" }, { id: "gesang", parts: ["sopran", "alt1"] }, { id: "sopran", parts: ["sopran"] },
    { id: "uke-high", parts: ["uke-high"] }, { id: "gitarre", parts: ["gitarre", "bass"] }, { id: "ueb-sopran", parts: ["sopran"] },
  ];
  assert.equal(U.eigenesBlatt(blaetter, "sopran").id, "ueb-sopran");
  assert.equal(U.eigenesBlatt(blaetter, "uke-high").id, "uke-high", "ohne Übungsblatt das eigene Blatt");
  assert.equal(U.eigenesBlatt(blaetter, "alt1").id, "gesang", "sonst das erste, auf dem die Stimme steht");
  assert.equal(U.eigenesBlatt(blaetter, "klavier"), null);
});

test("Vorgewähltes Blatt in Stille Nacht: jede Gesangsstimme übt auf ihrem Übungsblatt", () => {
  const song = JSON.parse(readFileSync(new URL("../docs/songs/stille-nacht.json", import.meta.url), "utf8"));
  for (const stimme of ["sopran", "alt1", "alt2", "bass"]) {
    assert.ok(song.sheets.some((b) => b.id === stimme), `${stimme}: Blatt zum Ausdrucken`);
    assert.equal(U.eigenesBlatt(song.sheets, stimme).id, `ueb-${stimme}`);
  }
});

// ------------------------------------------------------------------ Blatt am Handy: Größe, Schüttelei-Karte
test("Blatt am Handy: bei Lochzeile und Schüttelei-Karte heißt die Vorgabe 160 % „ganze Breite“", () => {
  assert.equal(U.schmaleAnsicht({ pages: ["a.svg"], pagesNarrow: ["b.svg"] }), true);
  assert.equal(U.schmaleAnsicht({ html: "karte.html" }), true);
  assert.equal(U.schmaleAnsicht({ pages: ["a.svg"] }), false);
  assert.equal(U.schmaleAnsicht({ pages: ["a.svg"], pagesNarrow: [] }), false);
  assert.equal(U.schmaleAnsicht(undefined), false);
  nah(U.blattZoom(1.6, true), 1);
  nah(U.blattZoom(1.8, true), 1.125, "± wirkt weiter");
  nah(U.blattZoom(1.6, false), 1.6);
});

test("Blatt am Handy: eine gemerkte kleine Größe macht die Karte nie schmäler als den Bildschirm, die Lochzeile folgt ihr", () => {
  for (const [gemerkt, karte, lochzeile] of [[1.0, 1, 0.625], [1.2, 1, 0.75], [1.6, 1, 1], [2.2, 1.375, 1.375]]) {
    nah(U.blattZoom(gemerkt, true, true), karte, `Karte bei ${gemerkt}`);
    nah(U.blattZoom(gemerkt, true, false), lochzeile, `Lochzeile bei ${gemerkt}`);
    nah(U.blattZoom(gemerkt, false, true), gemerkt, `Karte am Rechner bei ${gemerkt}`);
  }
  const js = readFileSync(new URL("../docs/viewer/viewer.js", import.meta.url), "utf8");
  assert.match(js, /U\.blattZoom\(V\.zoom, V\.schmal, !!V\.sheet\?\.html\)/, "die Übungsseite sagt, ob es die Karte ist");
});

test("Schüttelei-Karte schmal: Schriften bei einem 360 px breiten Handy groß genug, Zeilen brechen nicht um", () => {
  const js = readFileSync(new URL("../docs/viewer/viewer.js", import.meta.url), "utf8");
  const css = js.match(/const KARTE_SCHMAL_CSS = `([^`]*)`/)[1];
  assert.match(css, /body \{ zoom: 1;/, "die angegebenen Größen sind die wirklichen (die Karte selbst setzt zoom 0.9)");
  assert.doesNotMatch(css, /flex-wrap|white-space/, "jede Liedzeile bleibt eine Zeile");
  // Rahmenbreite bei 360 px Bildschirmbreite, gemessen; die Schriften stehen als min(<Anteil>vw, <Obergrenze>px)
  const RAHMEN = 327;
  const groesse = (auswahl) => {
    const m = css.match(new RegExp(`\\n  ${auswahl.replaceAll(".", "\\.")} \\{[^}]*font-size: min\\(([\\d.]+)vw, ([\\d.]+)px\\)`));
    assert.ok(m, auswahl);
    return Math.min(+m[1] * RAHMEN / 100, +m[2]);
  };
  assert.ok(groesse(".syl.big") >= 16, "betonte Silben");
  for (const a of [".syl", ".sub", ".rule", ".end", ".adult", ".stop", ".vk-z"]) assert.ok(groesse(a) >= 12, `${a}: ${groesse(a)}px`);
  assert.match(js, /karteVerbinden\(fr\); karteEinpassen\(fr\);/, "Stil und Höhe auch ohne Stimme (?sheet=schuettelei)");
});
