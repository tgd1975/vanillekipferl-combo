// Protokoll: Ringpuffer im Speicher, Format, Überstehen eines Neuladens, Seitenereignisse, Blockstatistik, Auswertung einer
// Aufnahme (fehlende Noten, Pegel-/Tonspur) und das Mitschreiben von Mikro und Wake Lock – alles ohne Browser.
// Aufruf: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  Protokoll, begrenze, zeile, MAX_ZEILEN, MAX_ZEICHEN, SCHLUESSEL, Blockstatistik, SPRUNG_S, protokoll, kopieren,
  messpunktStatistik, rohStatistik, urteilSumme, fehltZeilen, spurZeilen, schwellenZeilen, schwelleBei, tonGateAusNoise, pegelBuchstabe, SPUR_LEGENDE,
} from "../docs/js/protokoll.js";

const speicherNeu = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, m }; };
// Zeitgeber, den der Test von Hand weiterdreht
function zeitgeber() {
  const z = { aufgaben: [], takte: [], set(f, ms) { const t = { f, ms }; z.aufgaben.push(t); return t; }, clear(t) { z.aufgaben = z.aufgaben.filter((x) => x !== t); },
    wiederhole(f, ms) { const t = { f, ms }; z.takte.push(t); return t; }, beende() {},
    ablaufen() { const a = z.aufgaben; z.aufgaben = []; for (const t of a) t.f(); } };
  return z;
}
function protNeu(extra = {}) {
  const sp = extra.speicher || speicherNeu(), z = zeitgeber();
  let jetzt = 0; const uhr = () => jetzt;
  const p = new Protokoll({ speicher: sp, uhr, datum: () => Date.UTC(2026, 11, 21, 12, 3, 41) + jetzt, zeitgeber: z });
  return { p, sp, z, setze: (ms) => { jetzt = ms; } };
}

test("Zeile: Uhrzeit, Zeit seit Seitenstart, Bereich, Text – eine Zeile je Eintrag", () => {
  const z = zeile(new Date(2026, 11, 21, 12, 3, 41).getTime(), 83412, "mikro", "verloren: keine Blöcke seit 3120 ms\nzweite Zeile");
  assert.equal(z, "12:03:41 +083.412 mikro   verloren: keine Blöcke seit 3120 ms zweite Zeile");
  assert.match(zeile(0, 1234567, "seite", "x"), /^\d\d:\d\d:\d\d \+1234\.567 seite   x$/);
});

test("Ringpuffer: höchstens MAX_ZEILEN Zeilen und MAX_ZEICHEN Zeichen, das Älteste fällt hinaus", () => {
  const viele = Array.from({ length: MAX_ZEILEN + 50 }, (_, i) => `z${i}`);
  const b = begrenze(viele);
  assert.equal(b.length, MAX_ZEILEN); assert.equal(b[0], "z50"); assert.equal(b.at(-1), `z${MAX_ZEILEN + 49}`);
  const lang = Array.from({ length: 200 }, (_, i) => `${i}`.padEnd(400, "x"));
  const c = begrenze(lang);
  assert.ok(c.join("\n").length <= MAX_ZEICHEN, "Zeichenobergrenze");
  assert.equal(c.at(-1), lang.at(-1)); assert.ok(c.length < 200 && c.length > 90);
  assert.equal(begrenze(["a", "b"]).length, 2);
});

test("Schreiben ist gebündelt: erst nach SPEICHER_MS im Speicher, nicht je Eintrag", () => {
  const { p, sp, z } = protNeu();
  p.schreibe("test", "eins"); p.schreibe("test", "zwei"); p.schreibe("test", "drei");
  assert.equal(sp.m.size, 0, "noch nichts geschrieben");
  assert.equal(z.aufgaben.length, 1, "ein Zeitgeber für alle");
  z.ablaufen();
  assert.equal(JSON.parse(sp.m.get(SCHLUESSEL)).z.length, 3);
  assert.equal(p.zeilen().length, 3);
});

test("ein Neuladen übersteht das Protokoll: neuer Puffer über demselben Speicher, ältere Seitenstarts bleiben", () => {
  const sp = speicherNeu();
  const a = protNeu({ speicher: sp }); a.p.schreibe("seite", "Seitenstart alt"); a.p.schreibe("mikro", "offen"); a.p.speichern();
  const b = protNeu({ speicher: sp }); b.p.schreibe("seite", "Seitenstart neu");
  const t = b.p.text().split("\n");
  assert.equal(t.length, 3); assert.match(t[0], /Seitenstart alt/); assert.match(t[2], /Seitenstart neu/);
  b.p.speichern();
  assert.equal(JSON.parse(sp.m.get(SCHLUESSEL)).z.length, 3);
});

test("zwei Tabs überschreiben einander nicht (je Speichern wird neu gelesen)", () => {
  const sp = speicherNeu();
  const a = protNeu({ speicher: sp }), b = protNeu({ speicher: sp });
  a.p.schreibe("seite", "A1"); b.p.schreibe("seite", "B1"); a.p.speichern(); b.p.speichern(); a.p.schreibe("seite", "A2"); a.p.speichern();
  assert.deepEqual(a.p.zeilen().map((x) => x.split(/ +/).slice(3).join(" ")), ["A1", "B1", "A2"]);
});

test("kaputter, fremder oder voller Speicher stört nicht: still verworfen bzw. mit der halben Menge versucht", () => {
  const sp = speicherNeu(); sp.setItem(SCHLUESSEL, "{kein json");
  const { p } = protNeu({ speicher: sp });
  p.schreibe("seite", "neu"); assert.equal(p.zeilen().length, 1); assert.ok(p.speichern());
  sp.setItem(SCHLUESSEL, JSON.stringify([1, 2, 3])); assert.deepEqual(protNeu({ speicher: sp }).p.zeilen(), []);
  let n = 0; const knapp = { getItem: () => null, setItem: () => { if (n++ === 0) throw new Error("QuotaExceededError"); } };
  const k = protNeu({ speicher: knapp }); k.p.schreibe("a", "1"); assert.ok(k.p.speichern(), "zweiter Versuch gelingt");
  const nie = { getItem: () => null, setItem: () => { throw new Error("voll"); } };
  const v = protNeu({ speicher: nie }); v.p.schreibe("a", "1"); assert.equal(v.p.speichern(), false); assert.equal(v.p.zeilen().length, 1, "bleibt im Arbeitsspeicher");
});

test("Drossel: höchstens eine Zeile je Zeitraum und Schlüssel", () => {
  const { p, setze } = protNeu();
  assert.equal(p.drossel("x", 1000), true); setze(500); assert.equal(p.drossel("x", 1000), false);
  assert.equal(p.drossel("y", 1000), true); setze(1100); assert.equal(p.drossel("x", 1000), true);
});

// ---------------------------------------------------------------- Seitenereignisse
function seiteNachgestellt() {
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const md = Object.assign(new EventTarget(), { enumerateDevices: async () => [
    { kind: "audioinput", label: "Eingebaut" }, { kind: "audioinput", label: "Headset" }, { kind: "audiooutput", label: "Lautsprecher" }] });
  const win = Object.assign(new EventTarget(), { location: { pathname: "/viewer/", search: "?song=x&part=sopran" }, innerWidth: 412, innerHeight: 800, devicePixelRatio: 2.6 });
  const nav = { userAgent: "Mozilla/5.0 (Android 16; Mobile; rv:160.0) Gecko/160.0 Firefox/160.0", mediaDevices: md };
  return { doc, win, nav, md };
}
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

test("Seite: Kopfzeile, Sichtbarkeit (versteckt schreibt sofort), pagehide/pageshow, freeze, Fehler, Geräteliste", async () => {
  const { p, sp, z } = protNeu(), s = seiteNachgestellt();
  p.anbinden({ win: s.win, doc: s.doc, nav: s.nav, stempel: "abcd1234" });
  p.anbinden({ win: s.win, doc: s.doc, nav: s.nav });   // zweimal ist einmal
  s.doc.visibilityState = "hidden"; s.doc.dispatchEvent(new Event("visibilitychange"));
  assert.ok(sp.m.get(SCHLUESSEL), "beim Verstecken sofort gespeichert");
  s.doc.visibilityState = "visible"; s.doc.dispatchEvent(new Event("visibilitychange"));
  s.win.dispatchEvent(Object.assign(new Event("pagehide"), { persisted: true }));
  s.win.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: false }));
  s.doc.dispatchEvent(new Event("freeze")); s.doc.dispatchEvent(new Event("resume"));
  s.win.dispatchEvent(new Event("focus")); s.win.dispatchEvent(new Event("blur"));
  s.win.dispatchEvent(Object.assign(new Event("error"), { message: "boom", filename: "a.js", lineno: 3, colno: 7 }));
  s.win.dispatchEvent(Object.assign(new Event("unhandledrejection"), { reason: { name: "TypeError", message: "x ist null" } }));
  s.md.dispatchEvent(new Event("devicechange")); await warte(5);
  const t = p.text();
  assert.match(t, /Seitenstart \/viewer\/\?song=x&part=sopran · Stempel abcd1234 · Mozilla.*Firefox\/160\.0 · 2026-12-21T.* · Fenster 412x800 \(Pixel 2\.6\) · visible/);
  for (const w of [/visibilitychange: hidden/, /visibilitychange: visible/, /pagehide \(persisted true\)/, /pageshow \(persisted false/, /freeze/, /resume/, /Fenster focus/, /Fenster blur/,
    /boom \(a\.js:3:7\)/, /unhandledrejection: TypeError: x ist null/, /devicechange: Eingänge 2 \[Eingebaut; Headset\], Ausgänge 1 \[Lautsprecher\]/]) assert.match(t, w);
  assert.equal(t.match(/Seitenstart/g).length, 1);
});

test("Hauptthread-Takt: mehr als 700 ms zu spät = eine Zeile (höchstens eine je Sekunde), nicht im Hintergrund", () => {
  const { p, z, setze } = protNeu(), s = seiteNachgestellt();
  p.anbinden({ win: s.win, doc: s.doc, nav: s.nav });
  const takt = z.takte[0]; assert.equal(takt.ms, 250);
  setze(250); takt.f();                       // pünktlich: nichts
  setze(250 + 900); takt.f();                 // 650 ms zu spät: noch nichts
  setze(250 + 900 + 1240); takt.f();          // 1240 ms: Zeile
  setze(250 + 900 + 1240 + 1240); takt.f();   // gleich nochmal: gedrosselt, falls < 1 s – hier 1240 ms später, also erlaubt
  s.doc.visibilityState = "hidden"; setze(20000); takt.f();   // versteckt: nichts
  const t = p.text();
  assert.equal((t.match(/Hauptthread stand/g) || []).length, 2); assert.match(t, /Hauptthread stand 1240 ms/);
  assert.doesNotMatch(t, /Hauptthread stand 650|Hauptthread stand 1[0-9]{4} ms/);
});

// ---------------------------------------------------------------- Blockstatistik
const SR = 48000;
test("Blockstatistik: Anzahl, größte Lücke am Hauptthread, Sprünge in der Abtastwert-Nummer, stille Blöcke, Pegel", () => {
  const b = new Blockstatistik();
  let jetzt = 1000, t0 = 0;
  const n = 1024, dauer = n / SR;
  const block = (p, r, still, dazu = 0, sprung = 0) => { jetzt += 21.3 + dazu; t0 += dauer + sprung; return b.block(jetzt, t0, n, SR, p, r, still); };
  block(0.2, 0.1, false);
  block(0.25, 0.1, false);
  assert.equal(block(0.3, 0.1, false, 700), 721.3, "gibt die Lücke zurück");
  block(0.2, 0.1, false, 0, 0.100);     // 100 ms Abtastwerte fehlen
  block(0, 0, true);
  const z = b.zeileUndNeu(jetzt + 50);
  assert.match(z, /Blöcke 5, größte Lücke 721 ms, Sprünge 1 \(100 ms fehlen\), digital still 20 %, Spitze -10\.5 dBFS, Ø RMS -21\.9 dBFS, leere Worklet-Schritte 0, letzter Block vor 50 ms/);
  assert.match(b.zeileUndNeu(jetzt + 5000), /^Blöcke 0, leere Worklet-Schritte 0, letzter Block vor 5000 ms/, "neues Fenster beginnt leer");
  // kleine Abweichungen (Rundung der Zeitstempel) zählen nicht als Sprung
  const c = new Blockstatistik(); c.block(1, 0, n, SR, 0.1, 0.1, false); c.block(2, dauer + SPRUNG_S / 2, n, SR, 0.1, 0.1, false);
  assert.equal(c.spruenge, 0);
});

test("Blockstatistik: Uhren – Audio-Uhr gegen Wanduhr und Uhrabgleich", () => {
  const b = new Blockstatistik();
  assert.match(b.uhrText(0, 0), /Rückstand \+0 ms seit Beginn \(\+0 ms in 10 s\)/);
  assert.match(b.uhrText(10000, 10300), /Rückstand \+300 ms seit Beginn \(\+300 ms in 10 s\)/, "Audio-Uhr blieb 300 ms zurück");
  assert.match(b.uhrText(20000, 20300), /\+300 ms seit Beginn \(\+0 ms in 10 s\)/);
  b.abgleichBasis = 0.0120;
  assert.match(b.abgleichText(0.0126, [0.0120, 0.0131, 0.0126]), /Median \+12\.6 ms \(Δ \+0\.6 ms seit Beginn, Streuung 1\.1 ms über 3 Werte\)/);
  assert.match(new Blockstatistik().abgleichText(0.01, [0.01]), /Basis noch offen/);
});

// ---------------------------------------------------------------- Aufnahme auswerten
// Künstliche Messpunkte alle 20 ms: 0–2 s laut mit Ton, 2–4 s digital still, 4–6 s leise unter der Schwelle, 6–8 s Pegel da ohne Ton, 8–9 s Lücke, 9–10 s Ton
function messpunkte() {
  const f = [];
  const dazu = (a, b, rms, m) => { for (let t = a; t < b - 1e-9; t += 0.02) f.push({ t, tl: t, rms, m, onset: false }); };
  dazu(0, 2, 0.05, 60); dazu(2, 4, 0, null); dazu(4, 6, 0.0006, null); dazu(6, 8, 0.01, null); dazu(9, 10, 0.05, 62);
  return f;
}
const GATE = 0.002;
const songZeit = (sec) => sec / 2;   // spw = 2 s je ganzer Note
test("Messpunkt-Statistik: Anteile mit Tonhöhe, unter der Schwelle, digital still, Median und Maximum", () => {
  const s = messpunktStatistik(messpunkte(), GATE);
  assert.equal(s.n, 450);
  assert.equal(s.mitTon, 150); assert.equal(s.still, 100); assert.equal(s.unter, 200);
  assert.match(s.text, /Messpunkte 450: mit Tonhöhe 33 %, unter der Schwelle 44 % \(Schwelle -54\.0 dBFS\), digital still 22 %, RMS-Median -?\d+\.\d dBFS, RMS-Maximum -26\.0 dBFS/);
  assert.equal(messpunktStatistik([], GATE).text, "Messpunkte 0");
});

test("Rohblöcke: Zahl, Abtastwerte, Zeit des ersten, Lücken aus Blockzeit und Länge", () => {
  const blk = (t) => ({ t, d: new Float32Array(1024) }), d = 1024 / SR;
  const r = rohStatistik([blk(5), blk(5 + d), blk(5 + 2 * d + 0.5), blk(5 + 3 * d + 0.5 + 0.001)], SR);
  assert.equal(r.bloecke, 4); assert.equal(r.samples, 4096); assert.equal(r.erster, 5);
  assert.equal(r.luecken, 1); assert.ok(Math.abs(r.lueckenMs - 500) < 1e-6); assert.ok(Math.abs(r.maxMs - 500) < 1e-6);
  assert.equal(rohStatistik([], SR).bloecke, 0);
});

const notenListe = () => [
  { t: 0.5, d: 0.5, m: 60, urteil: "ok" },        // 0–2 s: ok
  { t: 1.0, d: 0.5, m: 61, urteil: "fehlt" },     // 2–3 s: digital still
  { t: 2.0, d: 0.5, m: 62, urteil: "fehlt" },     // 4–5 s: unter der Schwelle
  { t: 3.0, d: 0.5, m: 63, urteil: "fehlt" },     // 6–7 s: Pegel da, keine Tonhöhe
  { t: 4.25, d: 0.25, m: 64, urteil: "fehlt" },   // 8.5–9 s: keine Messpunkte
  { t: 4.5, d: 0.5, m: 65, urteil: "spaet" },
].map((n) => ({ n: { t: n.t, d: n.d, m: n.m }, urteil: n.urteil }));
// Noten in ganzen Noten, spw = 2: t=0.5 ist Sekunde 1.0 – darum Sekunden = t * 2

test("fehlende Noten: je Note Messpunkte, Tonhöhe, Schwelle, Stille – und was dahintersteckt", () => {
  const z = fehltZeilen(notenListe(), messpunkte(), { zuSong: songZeit, spw: 2, gate: GATE, takt: (t) => `T${Math.floor(t) + 1}`, name: (m) => `n${m}` });
  assert.equal(z.length, 4);
  assert.match(z[0], /^fehlt T2 n61: 1\.00 s, Messpunkte \d+, mit Tonhöhe 0, unter der Schwelle \d+, digital still \d+, RMS-Median –∞ dBFS \(Schwelle während der Note -54\.0 dBFS\) → digital still$/);
  assert.match(z[1], /→ Pegel unter der Schwelle$/);
  assert.match(z[2], /→ Pegel da, keine Tonhöhe gefunden$/);
  assert.match(z[3], /Messpunkte 0, .* → keine Messpunkte \(keine Blöcke\?\)$/);
  const viele = Array.from({ length: 50 }, (_, i) => ({ n: { t: 100 + i, d: 1, m: 60 }, urteil: "fehlt" }));
  const k = fehltZeilen(viele, [], { zuSong: songZeit, spw: 2, gate: GATE });
  assert.equal(k.length, 41); assert.equal(k.at(-1), "… und 10 weitere fehlende Noten");
  assert.match(urteilSumme(notenListe()).text, /Urteile: ok 1, früh 0, spät 1, knapp 0, falsch 0, fehlt 4/);
});

test("Pegelbuchstaben: _ digital still, a unter −75 dBFS, z ab −3 dBFS, 3-dB-Schritte", () => {
  const rmsAus = (db) => 10 ** (db / 20);
  assert.equal(pegelBuchstabe(0), "_"); assert.equal(pegelBuchstabe(5e-7), "_");
  assert.equal(pegelBuchstabe(rmsAus(-80)), "a"); assert.equal(pegelBuchstabe(rmsAus(-74)), "b");
  assert.equal(pegelBuchstabe(rmsAus(-3)), "z"); assert.equal(pegelBuchstabe(rmsAus(-4)), "y"); assert.equal(pegelBuchstabe(1), "z");
  assert.ok(SPUR_LEGENDE.includes("a = unter −75 dBFS") && SPUR_LEGENDE.includes("z = ab −3 dBFS"));
});

test("Pegel-, Ton- und Sollspur: ein Zeichen je 100 ms, Zeilen gleicher Länge, Lücke als Leerzeichen", () => {
  const z = spurZeilen(messpunkte(), notenListe(), { zuSong: songZeit, takt: (t) => `T${Math.floor(t) + 1}`, gate: GATE });
  assert.equal(z.length, 3);
  const [pegel, ton, soll] = z.map((x) => x.slice(x.search(/Pegel |Ton   |Soll  /) + 6));
  assert.equal(pegel.length, 100); assert.equal(ton.length, 100); assert.equal(soll.length, 100);
  assert.match(z[0], /^\[T1, 0\.0 s\] +Pegel /);
  assert.equal(ton.slice(0, 20), "#".repeat(20), "0–2 s Ton");
  assert.equal(pegel.slice(20, 40), "_".repeat(20), "2–4 s digital still");
  assert.equal(ton.slice(20, 40), ".".repeat(20), "digital still liegt unter der Schwelle");
  assert.equal(ton.slice(40, 60), ".".repeat(20), "4–6 s unter der Schwelle");
  assert.equal(ton.slice(60, 80), "-".repeat(20), "6–8 s Pegel da, keine Tonhöhe");
  assert.equal(ton.slice(80, 90), " ".repeat(10), "8–9 s keine Messpunkte");
  assert.equal(ton.slice(90, 100), "#".repeat(10));
  assert.equal(pegel.slice(0, 20), "r".repeat(20), "−26 dBFS = r");
  assert.equal(pegel.slice(80, 90), " ".repeat(10));
  // Soll: Note bei t=0.5 ganze Noten = 1.0 s (spw 2): Beginn in Zelle 10, klingt bis Zelle 15
  assert.equal(soll[10], "|"); assert.equal(soll.slice(11, 15), "====");
  assert.equal(soll[0], " ");
  // lange Aufnahme: nach 100 Zeichen eine neue Zeilengruppe mit eigenem Beginn
  const lang = [...messpunkte(), ...messpunkte().map((f) => ({ ...f, t: f.t + 10 }))];
  const zl = spurZeilen(lang, notenListe(), { zuSong: songZeit, takt: (t) => `T${Math.floor(t) + 1}`, gate: GATE });
  assert.equal(zl.length, 6); assert.match(zl[3], /^\[T6, 10\.0 s\]/);
  assert.deepEqual(spurZeilen([], [], { zuSong: songZeit, gate: GATE }), ["Spuren: keine Messpunkte"]);
});

test("Schwellenspur: Rauschschätzung und Schwelle je Sekunde – steigt sie bei durchgehendem Klang, sieht man es", () => {
  const proben = Array.from({ length: 130 }, (_, i) => { const noise = i < 5 ? 0.002 : 0.002 * 1.05 ** (i - 4); return { noise, tonGate: Math.max(noise * 1.6, 0.0005) }; });
  const z = schwellenZeilen(proben);
  assert.match(z[0], /^Schwellenspur \(ein Zeichen = 1 s.*noise Anfang -54\.0 dBFS, kleinster\/größter -54\.0 dBFS \/ -\d+\.\d dBFS, Ende -\d+\.\d dBFS; Schwelle tonGate Anfang -49\.9 dBFS/);
  assert.equal(z.length, 1 + 4, "zwei Blöcke (100 s und 30 s) zu je Rauschen und Schwelle");
  const r = z[1].slice(z[1].indexOf("Rauschen ") + 9);
  assert.equal(r.length, 100); assert.equal(r.slice(0, 5), "iiiii"); assert.ok(r.at(-1) > r[0], "die Buchstaben steigen");
  assert.match(z[3], /^\[100 s\]/);
  assert.deepEqual(schwellenZeilen([]), ["Schwellenspur: keine Proben"]);
});

test("Schwelle zum jeweiligen Zeitpunkt: tonGate wie im Analysator, nächster Wert in der Zeit", async () => {
  const { Analysator } = await import("../docs/js/erkennung.js");
  for (const n of [0.0001, 0.002, 0.0063, 0.05]) { const a = new Analysator({ sr: SR }); a.setNoise(n); assert.equal(tonGateAusNoise(a.noise), a.tonGate); }
  const v = [{ t: 0, noise: 0.002 }, { t: 1, noise: 0.004 }, { t: 2, noise: 0.008 }];
  assert.equal(schwelleBei(v, -5), tonGateAusNoise(0.002), "vor dem ersten Wert: der erste");
  assert.equal(schwelleBei(v, 0.4), tonGateAusNoise(0.002));
  assert.equal(schwelleBei(v, 0.6), tonGateAusNoise(0.004));
  assert.equal(schwelleBei(v, 0.5), tonGateAusNoise(0.002), "bei Gleichstand der frühere");
  assert.equal(schwelleBei(v, 1.6), tonGateAusNoise(0.008));
  assert.equal(schwelleBei(v, 99), tonGateAusNoise(0.008), "nach dem letzten: der letzte");
  assert.equal(schwelleBei([], 1), null);
});

test("steigende Schwelle: gleicher Pegel zählt früh als „über“, spät als „unter der Schwelle“ – in Statistik, fehlt-Zeilen und Tonspur", () => {
  // 10 s gleichmäßiger Pegel 0,01 ohne Tonhöhe; die Rauschschätzung steigt von 0,0016 (Schwelle der Tonhöhensuche 0,0025) auf 0,0109 (Schwelle 0,0175)
  const frames = []; for (let t = 0; t < 10; t += 0.02) frames.push({ t, tl: t, rms: 0.01, m: null, onset: false });
  const verlauf = Array.from({ length: 11 }, (_, i) => ({ t: i, noise: 0.0015625 + 0.0009375 * i }));
  const gate = (f) => schwelleBei(verlauf, f.t);
  const s = messpunktStatistik(frames, gate);
  assert.ok(s.unter > 150 && s.unter < 350, `etwa die Hälfte unter der Schwelle, nicht alle oder keine (${s.unter} von ${s.n})`);
  assert.match(s.text, /unter der Schwelle \d+ % \(Schwelle zum jeweiligen Zeitpunkt: Median -\d+\.\d dBFS, -52\.0 dBFS bis -3[45]\.\d dBFS\)/);
  assert.equal(messpunktStatistik(frames, 0.0025).unter, 0, "mit fester Schwelle vom Anfang wäre nichts unter der Schwelle");
  assert.equal(messpunktStatistik(frames, 0.0175).unter, frames.length, "mit der Schwelle vom Ende wäre alles darunter – das wäre irreführend");
  const noten = [{ n: { t: 0.5, d: 1, m: 60 }, urteil: "fehlt" }, { n: { t: 4.5, d: 1, m: 62 }, urteil: "fehlt" }];   // spw 2: Sekunden 1–3 und 9–11
  const z = fehltZeilen(noten, frames, { zuSong: songZeit, spw: 2, gate, takt: () => "T", name: (m) => `n${m}` });
  assert.match(z[0], /→ Pegel da, keine Tonhöhe gefunden$/, "früh: Schwelle um −48 dBFS, Pegel −40 dBFS darüber");
  assert.match(z[0], /Schwelle während der Note -4[0-9]\.\d dBFS/);
  assert.match(z[1], /→ Pegel unter der Schwelle$/, "spät: dieselbe Pegelhöhe liegt unter der gewanderten Schwelle");
  assert.match(z[1], /Schwelle während der Note -3\d\.\d dBFS/);
  const sp = spurZeilen(frames, [], { zuSong: songZeit, takt: () => "T", gate });
  const ton = sp[1].slice(sp[1].indexOf("Ton   ") + 6);
  assert.equal(ton.slice(0, 10), "-".repeat(10), "früh: Pegel über der Schwelle");
  assert.equal(ton.slice(90, 100), ".".repeat(10), "spät: alle unter der Schwelle");
});

test("das Protokoll bricht nie etwas ab: Speicher, der bei jedem Zugriff wirft, Einträge, deren Text sich nicht bilden lässt, Fenster ohne addEventListener", () => {
  const wirft = { getItem() { throw new Error("SecurityError"); }, setItem() { throw new Error("SecurityError"); } };
  const { p, z } = protNeu({ speicher: wirft });
  p.schreibe("a", "eins");
  assert.doesNotThrow(() => p.schreibe("a", { toString() { throw new Error("kein Text"); } }), "Umwandlung in Text wirft");
  assert.doesNotThrow(() => p.schreibe(Symbol("x"), "y"));
  assert.doesNotThrow(() => z.ablaufen(), "gebündeltes Speichern wirft nicht");
  assert.equal(p.speichern(), false);
  assert.doesNotThrow(() => { p.zeilen(); p.text(); });
  assert.equal(p.zeilen().length, 2, "die brauchbaren Einträge bleiben im Arbeitsspeicher");
  // Uhr und Datum werfen
  const q = new Protokoll({ speicher: speicherNeu(), uhr: () => { throw new Error("Uhr"); }, zeitgeber: zeitgeber() });
  assert.doesNotThrow(() => q.schreibe("a", "b"));
  // anbinden mit kaputter Umgebung
  const r = protNeu().p;
  assert.doesNotThrow(() => r.anbinden({ win: { addEventListener() { throw new Error("x"); }, get location() { throw new Error("y"); } }, doc: { addEventListener() { throw new Error("z"); } }, nav: null }));
  assert.doesNotThrow(() => protNeu().p.anbinden({ win: null, doc: null }));
  // ein werfender Hörer stört das Ereignis nicht
  const s = seiteNachgestellt(), t = protNeu();
  t.p.anbinden({ win: s.win, doc: s.doc, nav: s.nav });
  t.p.schreibe = () => { throw new Error("kaputt"); };
  assert.doesNotThrow(() => { s.doc.dispatchEvent(new Event("visibilitychange")); });
});

test("Zwischenablage: kopiert das ganze Protokoll und zählt die Zeilen; ohne Erlaubnis kommt der Text zurück", async () => {
  const { p } = protNeu(); p.schreibe("a", "1"); p.schreibe("a", "2");
  let kopiert = null;
  const ok = await kopieren(p, { clipboard: { writeText: async (t) => { kopiert = t; } } });
  assert.equal(ok.ok, true); assert.equal(ok.zeilen, 2); assert.equal(kopiert.split("\n").length, 2);
  const nein = await kopieren(p, { clipboard: { writeText: async () => { throw new Error("NotAllowedError"); } } });
  assert.equal(nein.ok, false); assert.equal(nein.text, kopiert);
  assert.equal((await kopieren(p, {})).ok, false, "ganz ohne clipboard");
});

// ---------------------------------------------------------------- Mikro und Wake Lock schreiben mit
class FakeTrack extends EventTarget {
  constructor(id) { super(); this.readyState = "live"; this.muted = false; this.label = "Eingebaut"; this.id = id; }
  getSettings() { return { deviceId: this.id + "x".repeat(40), sampleRate: 48000, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }; }
  getCapabilities() { return { sampleRate: { min: 8000, max: 96000 }, echoCancellation: [false] }; }
  stop() { this.readyState = "ended"; }
  beenden() { this.readyState = "ended"; this.dispatchEvent(new Event("ended")); }
  stumm(an) { this.muted = an; this.dispatchEvent(new Event(an ? "mute" : "unmute")); }
}
function umgebung({ worklet = false } = {}) {
  const u = { tracks: [], knoten: [], gum: 0 };
  globalThis.window = globalThis;
  globalThis.document = Object.assign(new EventTarget(), { visibilityState: "visible" });
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { userAgent: "node", mediaDevices: {
    getUserMedia: async ({ audio }) => { u.gum++; const t = new FakeTrack(audio.deviceId ? audio.deviceId.exact : "std"); u.tracks.push(t); return { getAudioTracks: () => [t], getTracks: () => [t] }; } } } });
  const sp = speicherNeu(); globalThis.localStorage = sp;
  const node = () => ({ connect() {}, disconnect() {} });
  u.ctx = Object.assign(new EventTarget(), { state: "running", sampleRate: 48000, currentTime: 0, baseLatency: 0.01, outputLatency: 0.02, destination: {},
    resume() { this.state = "running"; return Promise.resolve(); }, createMediaStreamSource: node, createGain: () => ({ ...node(), gain: {} }),
    createScriptProcessor() { const n = node(); u.knoten.push(n); return n; } });
  if (worklet) {
    u.ctx.audioWorklet = { addModule: async () => {} };
    globalThis.AudioWorkletNode = class { constructor() { this.port = {}; u.knoten.push(this); } connect() {} disconnect() {} };
  } else delete globalThis.AudioWorkletNode;
  return u;
}
const protText = () => protokoll.text();

test("Mikro: open, Einstellungen, Fähigkeiten, Kontext, Track-Ereignisse und „verloren“ mit Grund stehen im Protokoll", async () => {
  const u = umgebung();
  const { Mikro } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  protokoll.ausstehend = [];
  await m.open("geraet-1234567890abcdef");
  let t = protText();
  assert.match(t, /mikro +open\(geraet-1…\) wieder=nein/);
  assert.match(t, /open ok: „Eingebaut“ \(Gerät geraet-1…\)/);
  assert.match(t, /Einstellungen \{"deviceId":"geraet-1…","sampleRate":48000,"echoCancellation":false,"noiseSuppression":false,"autoGainControl":false,"channelCount":1\}/);
  assert.match(t, /Fähigkeiten \{"sampleRate":\{"min":8000,"max":96000\},"echoCancellation":\[false\]\}/);
  assert.match(t, /micRate 48000 Hz, Hauptkontext 48000 Hz, running, baseLatency 0\.01 s, outputLatency 0\.02 s, eigener Kontext nein, Abgriff ScriptProcessor/);
  assert.match(t, / offen$/m);
  u.tracks[0].beenden();
  await warte(900);
  t = protText();
  assert.match(t, /Track ended: readyState ended, muted false, ctx running, sichtbar/);
  assert.match(t, /verloren: Track nicht live \(ctx running, sichtbar, Track ended, nicht muted\)/);
  assert.match(t, /Neuöffnen Versuch 1 von 3/); assert.match(t, /Neuöffnen Versuch 1: geglückt/);
  assert.match(t, /wieder: Neuöffnen, Versuch 1/);
  // nur stumm: „muted seit“ als Grund
  protokoll.ausstehend = [];
  u.tracks[1].stumm(true); await warte(1900);
  t = protText();
  assert.match(t, /Track mute: readyState live, muted true/);
  assert.match(t, /verloren: muted seit 1\d\d\d ms \(ctx running, sichtbar, Track live, muted\)/);
  m.close();
  assert.match(protText(), /zu: close\(\)/);
});

test("Mikro: statechange der Kontexte und fortsetzen() nur, wenn ein Kontext wirklich nicht lief", async () => {
  const u = umgebung();
  const { Mikro } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  await m.open("g");
  protokoll.ausstehend = [];
  await m.fortsetzen();
  assert.doesNotMatch(protText(), /fortsetzen/, "alles lief: keine Zeile");
  u.ctx.state = "suspended"; u.ctx.dispatchEvent(new Event("statechange")); await warte(30);
  const t = protText();
  assert.match(t, /Kontext Haupt statechange: suspended/);
  assert.match(t, /fortsetzen Haupt Kontext: suspended → running/);
  m.close();
});

test("Mikro: Blöcke zählen in die Sammelzeile, eine Lücke über 500 ms schreibt sofort (höchstens eine je Sekunde)", async () => {
  const u = umgebung();
  const { Mikro } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  await m.open("g");
  // close() im finally: scheitert eine Prüfung, hielte der offene Wach-Zeitgeber die Testdatei sonst ewig am Leben (CI lief 30 min in den Abbruch)
  try {
    protokoll.ausstehend = [];
    const block = (wert) => u.knoten.at(-1).onaudioprocess({ inputBuffer: { getChannelData: () => new Float32Array(1024).fill(wert) }, playbackTime: 1 });
    block(0.1); block(0.1);
    await warte(610); block(0.1);                  // gut 600 ms Lücke (ein Timer kann 1 ms früher auslösen, 599 ms wären nicht „6xx“)
    await warte(600); block(0.1);                  // gleich wieder: gedrosselt (weniger als 1 s)
    m._sammelzeile();
    const t = protText();
    assert.equal((t.match(/Lücke: \d+ ms zwischen zwei Blöcken/g) || []).length, 1, t);
    assert.match(t, /Lücke: 6\d\d ms zwischen zwei Blöcken am Hauptthread/);
    assert.match(t, /block +Blöcke 4, größte Lücke 6\d\d ms, Sprünge \d+ \(.* ms fehlen\), digital still 0 %, Spitze -20\.0 dBFS, Ø RMS -20\.0 dBFS, leere Worklet-Schritte 0, letzter Block vor \d+ ms; Audio-Uhr Rückstand/);
  } finally { m.close(); }
});

test("Worklet: Blöcke mit Schritten ohne Kanäle sind Stille für alle Abnehmer; das Protokoll schreibt höchstens eine Zeile je Sekunde und zählt weiter", async () => {
  const u = umgebung({ worklet: true });
  const { Mikro } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  let blöcke = 0; m.onBlock(() => blöcke++);
  await m.open("g");
  const node = u.knoten.at(-1);
  node.port.onmessage({ data: { frame: 0, data: new Float32Array(1024).fill(0.1), leer: 0 } });
  assert.equal(blöcke, 1);
  protokoll.ausstehend = []; await warte(20);
  node.port.onmessage({ data: { frame: 1024, data: new Float32Array(1024), leer: 8 } });
  node.port.onmessage({ data: { frame: 2048, data: new Float32Array(1024), leer: 8 } });   // innerhalb einer Sekunde: gedrosselt
  assert.equal(blöcke, 3, "die Stille erreicht die Abnehmer wie jeder Block, die Wache sieht Blöcke");
  assert.ok(performance.now() - m.letzterBlock < 100);
  assert.equal(m.level, 0);
  let t = protText();
  assert.equal((t.match(/Eingang ohne Kanäle/g) || []).length, 1);
  assert.match(t, /Eingang ohne Kanäle – als Stille weitergereicht, 8 Schritte \(ctx running/);
  await warte(1050);
  node.port.onmessage({ data: { frame: 3072, data: new Float32Array(1024), leer: 8 } });
  t = protText();
  assert.equal((t.match(/Eingang ohne Kanäle/g) || []).length, 2);
  assert.match(t, /als Stille weitergereicht, 16 Schritte/, "die gedrosselten Schritte werden in der nächsten Zeile nachgetragen");
  m._sammelzeile();
  assert.match(protText(), /leere Worklet-Schritte 24,/, "3 × 8 Schritte gezählt");
  m.close();
});

test("Mikro: close() und ein überholtes open() sagen dem Worklet-Knoten, dass er aufhören soll", async () => {
  const u = umgebung({ worklet: true });
  const gesendet = [];
  globalThis.AudioWorkletNode = class { constructor() { this.port = { postMessage: (x) => gesendet.push(x) }; u.knoten.push(this); } connect() {} disconnect() {} };
  const { Mikro } = await import("../docs/js/mikro.js");
  const m = new Mikro(u.ctx);
  await m.open("g");
  const knoten = u.knoten.at(-1);
  m.close();
  assert.deepEqual(gesendet, [{ ende: true }]);
  assert.equal(knoten.port.onmessage, null);
  // neu öffnen schließt den alten Knoten ebenfalls
  const m2 = new Mikro(u.ctx);
  await m2.open("g"); await m2.open("g");
  assert.equal(gesendet.length, 2);
  m2.close();
  assert.equal(gesendet.length, 3);
});

test("Wake Lock: nicht unterstützt, angefordert, erhalten, abgelehnt, vom Browser freigegeben – mit Gründen", async () => {
  const { wachHalter } = await import("../docs/js/wach.js");
  const zeilen = []; const log = (t) => zeilen.push(t);
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  await wachHalter({}, doc, log).setze("mikro", true);
  assert.deepEqual(zeilen, ["Wake Lock nicht unterstützt (Gründe: mikro)"]);
  zeilen.length = 0;
  let lock;
  const nav = { wakeLock: { request: async () => { lock = new EventTarget(); lock.release = async () => lock.dispatchEvent(new Event("release")); return lock; } } };
  const w = wachHalter(nav, doc, log);
  await w.setze("mikro", true); await w.setze("lauf", true);
  doc.visibilityState = "hidden"; lock.dispatchEvent(new Event("release")); await warte(5);
  assert.deepEqual(zeilen, ["Wake Lock angefordert (Gründe: mikro)", "Wake Lock erhalten (Gründe: mikro)", "Wake Lock vom Browser freigegeben (Gründe: mikro, lauf, versteckt)"]);
  zeilen.length = 0;
  const w2 = wachHalter({ wakeLock: { request: async () => { const e = new Error("x"); e.name = "NotAllowedError"; throw e; } } }, doc, log);
  doc.visibilityState = "visible"; await w2.setze("lauf", true);
  assert.deepEqual(zeilen, ["Wake Lock angefordert (Gründe: lauf)", "Wake Lock abgelehnt: NotAllowedError (Gründe: lauf)"]);
  zeilen.length = 0;
  const w3 = wachHalter(nav, doc, log); await w3.setze("lauf", true); await w3.setze("lauf", false);
  assert.match(zeilen.at(-1), /freigegeben \(von uns\)/);
});
