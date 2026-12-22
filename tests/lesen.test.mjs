// Notenlesetrainer (Konzept konzept/offen/notenlesen.md, Stufe 1): die Logik in docs/js/notenlesen.js ohne Browser –
// Plätze und Hilfslinien jeder Note, Punkte, Ränge, Ziehen, Freischalten, der Strom mit simulierter Uhr, Tasten, Merkhilfe, Speicher.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as N from "../docs/js/notenlesen.js";

// Ein fester Zufall (mulberry32), damit „zufällige“ Runden in jedem Lauf gleich sind
const zufallVon = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const satz = (bereich, vorzeichen = "ohne") => ({ vorzeichen, bereich });

// ---------------------------------------------------------------- Plätze und Hilfslinien
// Von Hand aufgeschrieben, nicht aus der Logik gerechnet: Name → Platz (halbe Linienabstände über der untersten Linie e')
const PLATZ = { "c": -9, "d": -8, "e": -7, "f": -6, "g": -5, "a": -4, "h": -3, "c'": -2, "d'": -1, "e'": 0, "f'": 1, "g'": 2, "a'": 3, "h'": 4,
  "c''": 5, "d''": 6, "e''": 7, "f''": 8, "g''": 9, "a''": 10, "h''": 11, "c'''": 12 };
const MIDI = { "c": 48, "d": 50, "e": 52, "f": 53, "g": 55, "a": 57, "h": 59, "c'": 60, "d'": 62, "e'": 64, "f'": 65, "g'": 67, "a'": 69, "h'": 71,
  "c''": 72, "d''": 74, "e''": 76, "f''": 77, "g''": 79, "a''": 81, "h''": 83, "c'''": 84 };

test("jede Note jedes Bereichs steht auf ihrem Platz, mit der richtigen Zahl Hilfslinien", () => {
  for (const bereich of N.BEREICHE) {
    const noten = N.bereichNoten(bereich);
    for (const n of noten) {
      assert.equal(n.platz, PLATZ[n.id], `${bereich}: ${n.id}`);
      assert.equal(n.midi, MIDI[n.id], `${bereich}: ${n.id} MIDI`);
      assert.equal(n.antwort, n.id[0].toUpperCase(), `${bereich}: ${n.id} Name`);
      const p = n.platz, erwartet = p <= -2 ? Math.floor(-p / 2) : p >= 10 ? Math.floor((p - 8) / 2) : 0;
      assert.equal(n.hilfslinien.n, erwartet, `${bereich}: ${n.id} Hilfslinien`);
      assert.equal(n.hilfslinien.richtung, p <= -2 ? -1 : p >= 10 ? 1 : 0);
    }
    // aufsteigend, jeder Platz einmal
    assert.deepEqual(noten.map((n) => n.platz), noten.map((n) => n.platz).sort((a, b) => a - b));
    assert.equal(new Set(noten.map((n) => n.platz)).size, noten.length);
  }
});

test("die vier Randfälle des Konzepts: c', g', c''' und das tiefe c", () => {
  const nach = (id) => N.bereichNoten("alle").find((n) => n.id === id);
  assert.deepEqual(nach("c'").hilfslinien, { n: 1, richtung: -1 });   // c' auf der ersten Hilfslinie unten
  assert.equal(nach("c'").platz, -2);
  assert.equal(nach("g'").platz, 2);                                  // g' auf der zweiten Linie von unten
  assert.deepEqual(nach("g'").hilfslinien, { n: 0, richtung: 0 });
  assert.equal(nach("c'''").platz, 12);                               // c''' auf der zweiten Hilfslinie oben
  assert.deepEqual(nach("c'''").hilfslinien, { n: 2, richtung: 1 });
  assert.equal(nach("c").platz, -9);                                  // c unter der vierten Hilfslinie unten
  assert.deepEqual(nach("c").hilfslinien, { n: 4, richtung: -1 });
  assert.equal(nach("c''").platz, 5);                                 // c'' im dritten Zwischenraum
});

test("Bereiche: Zahl der Noten, aufbauend, Kernoktave c' bis c''", () => {
  const ids = (b) => N.bereichNoten(b).map((n) => n.id);
  assert.deepEqual(ids("kern"), ["c'", "d'", "e'", "f'", "g'", "a'", "h'", "c''"]);
  assert.deepEqual([N.bereichNoten("kern").length, N.bereichNoten("darueber").length, N.bereichNoten("darunter").length, N.bereichNoten("alle").length], [8, 15, 15, 22]);
  for (const id of ids("kern")) { assert.ok(ids("darueber").includes(id)); assert.ok(ids("darunter").includes(id)); }
  for (const id of ids("darueber")) assert.ok(ids("alle").includes(id));
  for (const id of ids("darunter")) assert.ok(ids("alle").includes(id));
  assert.equal(ids("darueber").at(-1), "c'''"); assert.equal(ids("darunter")[0], "c");
});

test("Vorzeichen: Kreuz und B haben den Platz des Stammtons, Cis und Des sind verschiedene Antworten", () => {
  const cis = N.note(-2, 1), des = N.note(-1, -1), h = N.note(4, -1);
  assert.equal(cis.platz, -2); assert.equal(cis.antwort, "Cis"); assert.equal(cis.midi, 61);
  assert.equal(des.platz, -1); assert.equal(des.antwort, "Des"); assert.equal(des.midi, 61);
  assert.notEqual(cis.antwort, des.antwort);
  assert.equal(h.antwort, "B"); assert.equal(h.midi, 70);
  assert.throws(() => N.note(0, 1));    // Eis gibt es hier nicht
  assert.throws(() => N.note(-2, -1));  // Ces auch nicht
  assert.deepEqual([N.bereichNoten("kern", 1).length, N.bereichNoten("kern", -1).length], [5, 5]);   // Kreuz: C D F G A, B: D E G A H (im Kernbereich bis c'')
  assert.deepEqual([N.bereichNoten("alle", 1).length, N.bereichNoten("alle", -1).length], [15, 15]);
  assert.deepEqual(N.bereichNoten("kern", -1).map((n) => n.antwort), ["Des", "Es", "Ges", "As", "B"]);
});

// ---------------------------------------------------------------- Stufe 2: Noten mit Kreuz und B, Sets, Antworten
// Von Hand aufgeschrieben (Name → Platz, MIDI-Ton, Antwort): eine Note mit Vorzeichen steht auf dem Platz ihres Stammtons, nur MIDI-Ton und Name ändern sich
const KREUZ_NOTEN = { "cis'": [-2, 61, "Cis"], "dis'": [-1, 63, "Dis"], "fis'": [1, 66, "Fis"], "gis'": [2, 68, "Gis"], "ais'": [3, 70, "Ais"],
  "cis''": [5, 73, "Cis"], "dis''": [6, 75, "Dis"], "fis''": [8, 78, "Fis"], "gis''": [9, 80, "Gis"], "ais''": [10, 82, "Ais"],
  "cis": [-9, 49, "Cis"], "dis": [-8, 51, "Dis"], "fis": [-6, 54, "Fis"], "gis": [-5, 56, "Gis"], "ais": [-4, 58, "Ais"] };
const B_NOTEN = { "des'": [-1, 61, "Des"], "es'": [0, 63, "Es"], "ges'": [2, 66, "Ges"], "as'": [3, 68, "As"], "b'": [4, 70, "B"],
  "des''": [6, 73, "Des"], "es''": [7, 75, "Es"], "ges''": [9, 78, "Ges"], "as''": [10, 80, "As"], "b''": [11, 82, "B"],
  "des": [-8, 49, "Des"], "es": [-7, 51, "Es"], "ges": [-5, 54, "Ges"], "as": [-4, 56, "As"], "b": [-3, 58, "B"] };

test("Stufe 2: jede Note mit Kreuz und mit B steht auf dem Platz ihres Stammtons, mit dem richtigen Vorzeichen und Namen", () => {
  for (const [vz, tabelle] of [[1, KREUZ_NOTEN], [-1, B_NOTEN]]) {
    const gefunden = N.bereichNoten("alle", vz);
    for (const [id, [platz, midi, name]] of Object.entries(tabelle)) {
      const n = gefunden.find((x) => x.id === id);
      assert.ok(n, `${id} fehlt`);
      assert.equal(n.platz, platz, `${id} Platz`); assert.equal(n.midi, midi, `${id} MIDI`); assert.equal(n.antwort, name, `${id} Name`);
      assert.equal(n.vz, vz, `${id} Vorzeichen`);
      assert.deepEqual(n.hilfslinien, N.note(platz, 0).hilfslinien, `${id}: dieselben Hilfslinien wie der Stammton`);
    }
    assert.equal(gefunden.length, Object.keys(tabelle).length, "nichts dazu, nichts weniger (Cis über dem c''' gehört nicht mehr dazu)");
  }
});

test("Stufe 2: die Zahl der Noten je Set – ohne, Kreuz, B, gemischt mal vier Bereiche (Tabelle des Konzepts, Abschnitt 2)", () => {
  const zahl = (vorzeichen) => N.BEREICHE.map((bereich) => N.tonvorrat(satz(bereich, vorzeichen)).length);
  assert.deepEqual(zahl("ohne"), [8, 15, 15, 22]);
  assert.deepEqual(zahl("kreuz"), [5, 10, 10, 15]);
  assert.deepEqual(zahl("b"), [5, 10, 10, 15]);
  assert.deepEqual(zahl("gemischt"), [18, 35, 35, 52]);
  // Kreuz-Set nur Noten mit Kreuz, B-Set nur mit B (E-2); Stammtöne nur in „gemischt“ und „ohne“
  for (const bereich of N.BEREICHE) {
    assert.ok(N.tonvorrat(satz(bereich, "kreuz")).every((n) => n.vz === 1));
    assert.ok(N.tonvorrat(satz(bereich, "b")).every((n) => n.vz === -1));
    assert.ok(N.tonvorrat(satz(bereich, "ohne")).every((n) => n.vz === 0));
    assert.deepEqual(N.gruppen(satz(bereich, "gemischt")).map((g) => (g.every((n) => n.vz === g[0].vz) ? g[0].vz : "gemengt")), [0, 1, -1]);
  }
  assert.equal(N.alleSaetze().length, 16); assert.deepEqual(N.VORZEICHEN_ANGEBOT, ["ohne", "kreuz", "b", "gemischt"]);
});

test("Stufe 2: Cis und Des sind verschiedene Antworten – im Set „gemischt“ und bei den Knöpfen", () => {
  const vorrat = N.tonvorrat(satz("kern", "gemischt")), cis = vorrat.find((n) => n.id === "cis'"), des = vorrat.find((n) => n.id === "des'");
  assert.ok(cis && des); assert.notEqual(cis.antwort, des.antwort); assert.equal(cis.midi, des.midi, "gleich im Klang, verschieden geschrieben");
  assert.notEqual(cis.platz, des.platz, "und an verschiedener Stelle auf der Zeile");
  // jeder Name des Vorrats ist ein Knopf des Sets
  for (const v of N.VORZEICHEN) for (const bereich of N.BEREICHE) {
    const knoepfe = new Set(N.reihenFuer(satz(bereich, v)).flatMap((r) => N.REIHEN[r]).filter(Boolean));
    for (const n of N.tonvorrat(satz(bereich, v))) assert.ok(knoepfe.has(n.antwort), `${v} ${bereich}: Knopf für ${n.antwort}`);
  }
  assert.ok(N.REIHEN.kreuz.includes("Cis") && !N.REIHEN.kreuz.includes("Des") && N.REIHEN.b.includes("Des") && !N.REIHEN.b.includes("Cis"));
  assert.equal(N.reihenFuer(satz("kern", "gemischt")).flatMap((r) => N.REIHEN[r]).filter(Boolean).length, 17, "17 Knöpfe in drei Reihen");
});

test("Stufe 2: jede Note jedes Sets lässt sich mit den Tasten des Sets benennen (Buchstabe, #, +, Umschalt, -)", () => {
  for (const v of N.VORZEICHEN) for (const bereich of N.BEREICHE) {
    const s = satz(bereich, v);
    for (const n of N.tonvorrat(s)) {
      const stamm = n.buchstabe.toLowerCase(), wege = [];
      if (v === "ohne" || v === "kreuz") wege.push([[stamm]]);
      else if (v === "b") wege.push([[stamm]]);
      else if (n.vz > 0) wege.push([["#"], [stamm]], [["+"], [stamm]], [[stamm.toUpperCase(), true]]);
      else if (n.vz < 0) wege.push([["-"], [stamm]]);
      else wege.push([[stamm]]);
      if (n.antwort === "B") wege.push([["b"]]);                // die Taste B allein ist das B (im Set „B“ und in „gemischt“)
      if (n.antwort === "H") assert.equal(N.tasteAntwort(s, "h", false, null).antwort, "H");
      for (const weg of wege) {
        let vorgemerkt = null, antwort = null;
        for (const [taste, umschalt] of weg) { const t = N.tasteAntwort(s, taste, !!umschalt, vorgemerkt); vorgemerkt = t.vorgemerkt; antwort = t.antwort; }
        assert.equal(antwort, n.antwort, `${v} ${bereich}: ${n.id} mit ${JSON.stringify(weg)}`);
      }
    }
  }
  // in „gemischt“ ist ein Vorzeichen allein keine Antwort, und das zuletzt gedrückte gilt
  const g = satz("kern", "gemischt");
  assert.deepEqual(N.tasteAntwort(g, "#", false, null), { antwort: null, vorgemerkt: "kreuz" });
  assert.deepEqual(N.tasteAntwort(g, "-", false, "kreuz"), { antwort: null, vorgemerkt: "b" }, "das letzte Vorzeichen gilt");
  assert.deepEqual(N.tasteAntwort(g, "d", false, "kreuz"), { antwort: "Dis", vorgemerkt: null });
  assert.equal(N.tasteAntwort(g, "d", false, null).antwort, "D");
  // Eis, His, Ces und Fes gibt es nicht: die Taste zählt nicht
  assert.equal(N.tasteAntwort(g, "e", false, "kreuz").antwort, null); assert.equal(N.tasteAntwort(g, "h", false, "kreuz").antwort, null);
  assert.equal(N.tasteAntwort(g, "c", false, "b").antwort, null); assert.equal(N.tasteAntwort(g, "f", false, "b").antwort, null);
});

test("Stufe 2: „gemischt“ zieht in jedem Bereich 7 ohne, 7 mit Kreuz, 6 mit B – die kleine Gruppe wechselt, jede Gruppe wie ein Kartenstapel", () => {
  for (const bereich of N.BEREICHE) for (let runde = 0; runde < 6; runde++) for (let seed = 1; seed <= 15; seed++) {
    const s = satz(bereich, "gemischt"), aus = N.ziehen({ satz: s, zufall: zufallVon(seed * 31 + runde), runde });
    assert.equal(aus.length, 20);
    const zahl = (vz) => aus.filter((n) => n.vz === vz).length;
    assert.deepEqual([zahl(0), zahl(1), zahl(-1)], [[7, 7, 6], [7, 6, 7], [6, 7, 7]][runde % 3], `${bereich} Runde ${runde} seed ${seed}`);
    for (let i = 1; i < aus.length; i++) assert.notEqual(aus[i].id, aus[i - 1].id);
    // Kartenstapel je Gruppe: keine Note kommt zweimal, bevor der Stapel der Gruppe durch ist
    N.gruppen(s).forEach((vorrat, g) => {
      const vz = [0, 1, -1][g], gr = aus.filter((n) => n.vz === vz);
      for (let von = 0; von + vorrat.length <= gr.length; von += vorrat.length) assert.equal(new Set(gr.slice(von, von + vorrat.length).map((n) => n.id)).size, vorrat.length, `${bereich} vz ${vz}: Stapel ab ${von}`);
    });
  }
  // fester Zufall, feste Runde: dieselbe Auswahl
  const a = N.ziehen({ satz: satz("kern", "gemischt"), zufall: zufallVon(9), runde: 4 }).map((n) => n.id).join();
  assert.equal(N.ziehen({ satz: satz("kern", "gemischt"), zufall: zufallVon(9), runde: 4 }).map((n) => n.id).join(), a);
  // Kreuz-Set und B-Set ziehen nur ihre Gruppe
  for (const v of ["kreuz", "b"]) for (const bereich of N.BEREICHE) for (let seed = 1; seed <= 10; seed++) {
    const aus = N.ziehen({ satz: satz(bereich, v), zufall: zufallVon(seed) });
    assert.ok(aus.every((n) => n.vz === (v === "kreuz" ? 1 : -1)), `${v} ${bereich}`);
    for (let i = 1; i < aus.length; i++) assert.notEqual(aus[i].id, aus[i - 1].id);
  }
});

test("Stufe 2: Freischalten je Vorzeichen – Bronze in „Kreuz · Kern“ öffnet nur „Kreuz · + darüber“", () => {
  const stand = N.leerStand();
  for (const v of N.VORZEICHEN) assert.deepEqual(N.BEREICHE.map((b) => N.offen(stand, satz(b, v))), [true, false, false, false], `${v}: zuerst nur die Kernoktave`);
  assert.equal(N.sperrText(satz("darueber", "kreuz")), "öffnet sich mit Bronze in Kreuz · Kern");
  assert.equal(N.sperrText(satz("alle", "gemischt")), "öffnet sich mit Bronze in gemischt · Kern + darunter");
  const m = N.merkeRunde(stand, satz("kern", "kreuz"), runde(12));
  assert.deepEqual(m.geoeffnet, satz("darueber", "kreuz"));
  assert.equal(N.offen(stand, satz("darueber", "kreuz")), true);
  for (const v of ["ohne", "b", "gemischt"]) assert.equal(N.offen(stand, satz("darueber", v)), false, `${v} bleibt gesperrt`);
  // die Wahl aus dem Speicher: ein offener Bereich bleibt gewählt, ein dort gesperrter fällt auf die Kernoktave zurück
  const sp = (o) => ({ getItem: () => JSON.stringify(o), setItem() {} });
  const roh = { v: 1, vorzeichen: "kreuz", bereich: "darueber", klang: true, saetze: { "kreuz.kern": { beste: 14, tempo: null, runden: 1, raenge: { bronze: "2026-12-01T10:00:00" } } } };
  assert.deepEqual(N.leseEinstellung(sp(roh), N.leseStand(sp(roh))), { vorzeichen: "kreuz", bereich: "darueber", klang: true });
  const roh2 = { ...roh, vorzeichen: "b" };
  assert.deepEqual(N.leseEinstellung(sp(roh2), N.leseStand(sp(roh2))), { vorzeichen: "b", bereich: "kern", klang: true }, "in „B“ ist + darüber noch gesperrt");
  // Schlüssel der Sätze im Speicher: „b.alle“ wird gelesen, Unbekanntes verworfen
  const st = N.leseStand(sp({ v: 1, saetze: { "b.alle": { beste: 3, tempo: null, runden: 1, raenge: {} }, "violett.kern": { beste: 3 } } }));
  assert.deepEqual(Object.keys(st.saetze), ["b.alle"]);
});

test("Stufe 2: „Nächstes Set“ geht ohne → Kreuz → B → gemischt, dann der nächste offene Bereich", () => {
  const stand = N.leerStand();
  let s = satz("kern", "ohne"); const reihe = [];
  for (let i = 0; i < 5; i++) { reihe.push(N.satzKey(s)); s = N.naechstesSatz(stand, s); }
  assert.deepEqual(reihe, ["ohne.kern", "kreuz.kern", "b.kern", "gemischt.kern", "ohne.kern"], "nur die vier Kernoktaven offen: von „gemischt“ zurück zu „ohne“");
  N.merkeRunde(stand, satz("kern", "b"), runde(12));
  assert.deepEqual(N.naechstesSatz(stand, satz("kern", "gemischt")), satz("darueber", "b"), "erst nach allen Kernoktaven kommt der neu geöffnete Bereich");
});

// ---------------------------------------------------------------- Punkte
test("Tempo-Punkte: voll bis 1,5 s, linear bis 0 bei 4 s", () => {
  assert.equal(N.tempoPunkte(0), 5); assert.equal(N.tempoPunkte(1.5), 5);
  assert.ok(Math.abs(N.tempoPunkte(2.75) - 2.5) < 1e-9);
  assert.equal(N.tempoPunkte(4), 0); assert.equal(N.tempoPunkte(30), 0);
  assert.equal(N.tempoAnteil(1.5), 1); assert.equal(N.tempoAnteil(4), 0);
});

test("Punkte je Note: richtig 10 plus Tempo (höchstens 15), falsch 0; Aufteilung ergibt die Summe", () => {
  assert.equal(N.punkteNote({ richtig: true, sek: 1 }), 15);
  assert.equal(N.punkteNote({ richtig: true, sek: 5 }), 10);
  assert.equal(N.punkteNote({ richtig: false, sek: 0.5 }), 0);
  for (let sek = 0; sek <= 6; sek += 0.37) for (const richtig of [true, false]) {
    const e = { richtig, sek, punkte: N.punkteNote({ richtig, sek }) }, t = N.punkteAufgeteilt(e);
    assert.equal(t.antwort + t.tempo, e.punkte, `sek ${sek}`);
    assert.ok(t.tempo >= 0 && t.tempo <= 5); assert.equal(t.antwort, richtig ? 10 : 0);
  }
});

test("Runde auswerten: Punkte = Antworten + Tempo, höchstens 300, Serie, Das saß und Das noch nicht", () => {
  const noten = N.bereichNoten("kern");
  const mach = (muster, sek) => muster.map((richtig, i) => ({ note: noten[i % noten.length], richtig, sek, punkte: N.punkteNote({ richtig, sek }) }));
  const volle = N.rundeAuswerten(mach(Array(20).fill(true), 1));
  assert.equal(volle.punkte, 300); assert.equal(volle.antwortPunkte, 200); assert.equal(volle.tempoPunkte, 100); assert.equal(volle.hoechstens, 300);
  assert.equal(volle.rang, "gold"); assert.equal(volle.serie, 20); assert.equal(volle.nochNicht.length, 0);
  const muster = [...Array(7).fill(true), false, ...Array(12).fill(true)];
  const a = N.rundeAuswerten(mach(muster, 2.75));
  assert.equal(a.richtig, 19); assert.equal(a.punkte, a.antwortPunkte + a.tempoPunkte);
  assert.equal(a.antwortPunkte, 190); assert.equal(a.serie, 12);
  assert.equal(a.nochNicht.length, 1); assert.equal(a.nochNicht[0].id, noten[7].id);
  assert.ok(!a.sass.some((x) => x.id === noten[7].id), "eine Note mit Fehler „saß“ nicht");
  assert.equal(N.rundeAuswerten(mach(Array(20).fill(false), 1)).punkte, 0);
});

test("Runde auswerten: „saß“ nennt jeden Namen einmal und keinen, der in einer anderen Oktave danebenging", () => {
  const nach = (id) => N.bereichNoten("alle").find((n) => n.id === id);
  const e = (id, richtig) => ({ note: nach(id), richtig, sek: 1, punkte: N.punkteNote({ richtig, sek: 1 }) });
  // c' und c'' beide richtig, g' richtig und g'' falsch, d' zweimal richtig
  const a = N.rundeAuswerten([e("c'", true), e("c''", true), e("g'", true), e("g''", false), e("d'", true), e("d'", true)]);
  assert.deepEqual(a.sass.map((x) => x.id), ["c'", "c''", "g'", "d'"], "je Tonhöhe einmal");
  assert.deepEqual(a.sassNamen, ["C", "D"], "C nur einmal, G nicht (g'' ging daneben)");
  assert.deepEqual(a.nochNicht.map((x) => x.id), ["g''"]);
  for (const x of a.sassNamen) assert.ok(!a.nochNicht.some((y) => y.name === x), "kein Name in „saß“ und „noch nicht“");
});

test("Eine Runde im Kern zieht nur Töne von c' bis c'', und die Karte „noch nicht“ zeigt genau die Töne mit Fehler", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const aus = N.ziehen({ satz: satz("kern"), zufall: zufallVon(seed) });
    for (const x of aus) assert.ok(x.midi >= 60 && x.midi <= 72, `seed ${seed}: ${x.id} (${x.midi}) liegt außerhalb c'–c''`);
    const erg = aus.map((note, i) => ({ note, richtig: i % 3 !== 1, sek: 1, punkte: 0 })), a = N.rundeAuswerten(erg);
    const falsch = new Set(erg.filter((x) => !x.richtig).map((x) => x.note.id));
    assert.deepEqual(new Set(a.nochNicht.map((x) => x.id)), falsch, "nochNicht = die Töne mit Fehler, nichts anderes");
    for (const x of a.nochNicht) assert.ok(x.midi >= 60 && x.midi <= 72);
  }
});

// ---------------------------------------------------------------- Ränge an ihren Grenzen
test("Ränge: Bronze 60 %, Silber 80 %, Gold 95 % und 75 von 100 Tempo-Punkten", () => {
  const r = (richtig, tempo = 0) => N.rangDerRunde({ richtig, n: 20, tempo });
  assert.equal(r(11), null); assert.equal(r(12), "bronze"); assert.equal(r(15), "bronze");
  assert.equal(r(16), "silber"); assert.equal(r(18), "silber");
  assert.equal(r(19, 74), "silber"); assert.equal(r(19, 75), "gold"); assert.equal(r(20, 100), "gold"); assert.equal(r(20, 74), "silber");
  assert.deepEqual(["bronze", "silber", "gold"].map((x) => N.richtigFuer(x)), [12, 16, 19]);
  assert.equal(N.rangDerRunde({ richtig: 0, n: 0 }), null);
});

// ---------------------------------------------------------------- Ziehen
test("Ziehen: 20 Noten, nie dieselbe zweimal hintereinander, jede Note einmal, bevor eine zum zweiten Mal kommt", () => {
  for (const bereich of N.BEREICHE) for (let seed = 1; seed <= 40; seed++) {
    const vorrat = N.tonvorrat(satz(bereich)), aus = N.ziehen({ satz: satz(bereich), zufall: zufallVon(seed) });
    assert.equal(aus.length, 20);
    for (let i = 1; i < aus.length; i++) assert.notEqual(aus[i].id, aus[i - 1].id, `${bereich} seed ${seed} Platz ${i}`);
    for (const x of aus) assert.ok(vorrat.some((v) => v.id === x.id), "nur Noten des Sets");
    // Kartenstapel: in jedem Stück von vorrat.length Karten kommt keine Note zweimal vor (jeweils ab Stapelbeginn)
    const n = vorrat.length;
    for (let von = 0; von + n <= aus.length; von += n) assert.equal(new Set(aus.slice(von, von + n).map((x) => x.id)).size, n, `${bereich} Stapel ab ${von}`);
  }
});

test("Ziehen: dieselbe Runde bei gleichem Zufall; verschiedene Runden verschieden", () => {
  const a = N.ziehen({ satz: satz("alle"), zufall: zufallVon(7) }).map((n) => n.id).join();
  assert.equal(N.ziehen({ satz: satz("alle"), zufall: zufallVon(7) }).map((n) => n.id).join(), a);
  assert.notEqual(N.ziehen({ satz: satz("alle"), zufall: zufallVon(8) }).map((n) => n.id).join(), a);
});

test("gemischt: 7 ohne, 7 mit Kreuz, 6 mit B – die kleine Gruppe wechselt von Runde zu Runde", () => {
  assert.deepEqual([0, 1, 2, 3].map((r) => N.anteile(20, 3, r)), [[7, 7, 6], [7, 6, 7], [6, 7, 7], [7, 7, 6]]);
  assert.deepEqual(N.anteile(20, 1, 5), [20]);
  assert.equal(N.anteile(20, 3, 4).reduce((a, b) => a + b), 20);
  for (let runde = 0; runde < 3; runde++) {
    const aus = N.ziehen({ satz: satz("kern", "gemischt"), zufall: zufallVon(3 + runde), runde });
    const zahl = (vz) => aus.filter((n) => n.vz === vz).length;
    assert.deepEqual([zahl(0), zahl(1), zahl(-1)], N.anteile(20, 3, runde), `Runde ${runde}`);
    for (let i = 1; i < aus.length; i++) assert.notEqual(aus[i].id, aus[i - 1].id);
  }
});

test("Ziehen nach Gewicht (Stufe 5): schwere Noten kommen öfter, nie hintereinander", () => {
  const aus = N.ziehen({ satz: satz("kern"), zufall: zufallVon(5), gewicht: (n) => (n.id === "d'" ? 20 : 1) });
  assert.ok(aus.filter((n) => n.id === "d'").length >= 5);
  for (let i = 1; i < aus.length; i++) assert.notEqual(aus[i].id, aus[i - 1].id);
});

// ---------------------------------------------------------------- Strom mit simulierter Uhr
const neu = (teil = {}) => N.neuerStrom({ noten: N.ziehen({ satz: satz("kern"), zufall: zufallVon(1) }), ...teil });
const ungefaehr = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} ≠ ${b}`);

test("Strom: weit vorn rücken die Noten viermal so schnell nach wie im Grundtempo", () => {
  const z = neu();
  ungefaehr(N.geschwindigkeit(z), 4 * N.lernTempo(), "Anfang");
  ungefaehr(N.schritt(z, 0.5).vorn, N.STROM.start - 0.5, "ein halber Takt weniger nach 0,5 s im schnellen Teil");
  const nah = { ...z, vorn: 1 };
  ungefaehr(1 - N.schritt(nah, 1).vorn, N.lernTempo(), "im Grundtempo ein Takt je 4 s");
  assert.equal(N.geschwindigkeit({ ...z, vorn: 2 }), N.lernTempo());      // genau zwei Takte vor der Ziellinie: schon Grundtempo
  assert.equal(N.geschwindigkeit({ ...z, vorn: 2.01 }), 4 * N.lernTempo());
});

test("Strom: Nachrücken, Ankommen und Warten – Mitte der Note auf der Ziellinie", () => {
  let z = neu();
  z = N.schritt(z, 2.5); ungefaehr(z.vorn, 2, "nach 2,5 s ist der schnelle Teil zu Ende"); assert.equal(z.angekommen, false);
  z = N.schritt(z, 4); ungefaehr(z.vorn, 1, "danach ein Takt in 4 s");
  z = N.schritt(z, 4); ungefaehr(z.vorn, 0, "angekommen nach 10,5 s"); assert.equal(z.angekommen, true); assert.equal(z.aus, false);
  const wartet = N.schritt(z, 30); ungefaehr(wartet.vorn, 0, "in der Lernrunde bleibt der Strom stehen"); assert.equal(wartet.aus, false);
  // dieselbe Zeit in kleinen Schritten ergibt dasselbe wie ein großer Schritt
  let k = neu(); for (let i = 0; i < 1050; i++) k = N.schritt(k, 0.01);
  ungefaehr(k.vorn, 0, "kleine Schritte"); assert.equal(k.angekommen, true);
  ungefaehr(k.lesezeit, N.schritt(neu(), 10.5).lesezeit, "Lesezeit gleich");
  // in der Challenge ist angekommen = aus
  const c = N.schritt(neu({ art: "challenge" }), 11); assert.equal(c.aus, true);
});

test("Strom: die Uhr der Note läuft, sobald sie ganz zu sehen ist – auch beim Warten", () => {
  let z = neu();
  z = N.schritt(z, 0.4); assert.equal(z.lesezeit, 0, "noch nicht ganz in der Bahn");
  z = N.schritt(z, 0.5); ungefaehr(z.lesezeit, 0.45, "0,45 s ab vorn = 4,05");
  z = N.schritt(z, 20); assert.equal(z.angekommen, true); ungefaehr(z.lesezeit, 20.9 - 0.45, "läuft beim Warten weiter (10,5 s bis zum Ankommen, dann weiter)");
});

test("Strom: Pause und Fehler-Halt halten Strom und Uhr an", () => {
  let z = N.schritt(neu(), 3);
  const vorher = { vorn: z.vorn, les: z.lesezeit };
  const p = N.schritt(N.pausiere(z, true), 5);
  assert.equal(p.vorn, vorher.vorn); assert.equal(p.lesezeit, vorher.les);
  const h = N.schritt(N.halte(z, true), 5);
  assert.equal(h.vorn, vorher.vorn); assert.equal(h.lesezeit, vorher.les);
  const weiterwie = N.schritt(N.pausiere(N.pausiere(z, true), false), 1);
  ungefaehr(weiterwie.vorn, z.vorn - N.lernTempo(), "nach der Pause geht es weiter, wo es stand");
  assert.equal(N.schritt(z, 0), z); assert.equal(N.schritt(z, -1), z);
});

test("Strom: beantwortet – die nächste Note steht einen Takt dahinter, ihre Uhr beginnt von vorn", () => {
  let z = N.schritt(neu(), 11);
  assert.equal(z.angekommen, true);
  const ersten = N.vorderste(z), zweite = z.noten[1];
  const w = N.weiter(z);
  assert.equal(w.noten.length, 19); assert.equal(N.vorderste(w).id, zweite.id); assert.equal(w.beantwortet, 1);
  ungefaehr(w.vorn, 1, "einen Takt vor der Ziellinie"); assert.equal(w.lesezeit, 0); assert.equal(w.angekommen, false);
  ungefaehr(N.lageVon(w, 0), 0, "die beantwortete bleibt an ihrem Platz"); ungefaehr(N.lageVon(w, 1), 1, "die nächste einen Takt dahinter");
  assert.equal(ersten.id, N.bereichNoten("kern").find((n) => n.id === ersten.id).id);
  // 20 mal beantwortet: fertig
  let f = neu(); for (let i = 0; i < 20; i++) f = N.weiter(f);
  assert.equal(N.fertig(f), true); assert.equal(N.schritt(f, 5), f);
  // schnell beantwortet (noch weit vorn): die Abstände bleiben einen Takt
  const frueh = N.weiter(N.schritt(neu(), 1)); ungefaehr(frueh.vorn, N.STROM.start - 1 + 1, "Abstand bleibt");
});

// ---------------------------------------------------------------- Freischalten, Stand, Speicher
const runde = (richtig, tempo = 0) => N.rundeAuswerten(Array.from({ length: 20 }, (_, i) => {
  const note = N.bereichNoten("kern")[i % 8], ok = i < richtig, sek = tempo ? 1 : 10;
  return { note, richtig: ok, sek, punkte: N.punkteNote({ richtig: ok, sek }) };
}));

test("Freischalten: zuerst nur die Kernoktave; Bronze in einem Bereich öffnet den nächsten", () => {
  const stand = N.leerStand();
  assert.deepEqual(N.BEREICHE.map((b) => N.offen(stand, satz(b))), [true, false, false, false]);
  assert.equal(N.sperrText(satz("darueber")), "öffnet sich mit Bronze in ohne · Kern");
  assert.equal(N.sperrText(satz("alle")), "öffnet sich mit Bronze in ohne · Kern + darunter");
  assert.equal(N.sperrText(satz("kern")), "");
  let m = N.merkeRunde(stand, satz("kern"), runde(11));
  assert.equal(m.rang, null); assert.deepEqual(m.neu, []); assert.equal(m.geoeffnet, null); assert.equal(N.offen(stand, satz("darueber")), false);
  m = N.merkeRunde(stand, satz("kern"), runde(12));
  assert.equal(m.rang, "bronze"); assert.deepEqual(m.neu, ["bronze"]); assert.deepEqual(m.geoeffnet, satz("darueber"));
  assert.equal(N.offen(stand, satz("darueber")), true); assert.equal(N.offen(stand, satz("darunter")), false);
  m = N.merkeRunde(stand, satz("darueber"), runde(16));   // Silber schließt Bronze ein
  assert.deepEqual(m.neu, ["bronze", "silber"]); assert.deepEqual(m.geoeffnet, satz("darunter"));
  assert.equal(N.offen(stand, satz("darunter")), true);
  assert.equal(N.offen(stand, satz("alle")), false);
  N.merkeRunde(stand, satz("darunter"), runde(12));
  assert.equal(N.offen(stand, satz("alle")), true);
});

test("Freischalten: einmal offen, bleibt offen; ein schlechtere Runde nimmt keinen Rang", () => {
  const stand = N.leerStand();
  N.merkeRunde(stand, satz("kern"), runde(17));
  N.merkeRunde(stand, satz("kern"), runde(3));
  assert.equal(N.rangVon(stand, satz("kern")), "silber"); assert.equal(N.satzStand(stand, satz("kern")).beste, 17);
  assert.equal(N.satzStand(stand, satz("kern")).runden, 2); assert.equal(N.offen(stand, satz("darueber")), true);
  const zweite = N.merkeRunde(stand, satz("kern"), runde(17));
  assert.deepEqual(zweite.neu, []); assert.equal(zweite.geoeffnet, null, "nur beim ersten Bronze öffnet sich etwas „neu“");
});

test("Freischalten mit Speicher: schreiben, neu laden, lesen; Gold ohne Bronze und Silber bekommt sie nachgetragen", () => {
  const m = new Map(), speicher = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
  const stand = N.leseStand(speicher);
  N.merkeRunde(stand, satz("kern"), runde(12), "2026-12-22T10:00:00");
  assert.equal(N.schreibeStand(speicher, stand), true);
  const neuGeladen = N.leseStand(speicher);
  assert.equal(N.offen(neuGeladen, satz("darueber")), true);
  assert.equal(N.satzStand(neuGeladen, satz("kern")).raenge.bronze, "2026-12-22T10:00:00");
  m.set("vk.lesen", JSON.stringify({ v: 1, saetze: { "ohne.kern": { beste: 20, tempo: 90, runden: 3, raenge: { gold: "2026-12-23T09:30:00" } } } }));
  const g = N.leseStand(speicher);
  assert.deepEqual(Object.keys(N.satzStand(g, satz("kern")).raenge).sort(), ["bronze", "gold", "silber"]);
  assert.equal(N.rangVon(g, satz("kern")), "gold");
});

test("Freischalten mit gesperrtem Speicher: der Stand gilt im Speicher der Seite bis zum Neuladen", () => {
  const gesperrt = { get localStorage() { throw new Error("SecurityError"); } };
  const s1 = N.speicherOeffnen(gesperrt);
  assert.equal(s1.getItem("vk.lesen"), null);
  const stand = N.leseStand(s1);
  N.merkeRunde(stand, satz("kern"), runde(12));
  assert.equal(N.schreibeStand(s1, stand), true, "schreibt in den Speicher der Seite");
  assert.equal(N.offen(N.leseStand(s1), satz("darueber")), true, "ohne dies käme niemand über die Kernoktave hinaus");
  assert.deepEqual(N.leseEinstellung(s1, N.leseStand(s1)).bereich, "kern");
  N.schreibeEinstellung(s1, { bereich: "darueber" });
  assert.equal(N.leseEinstellung(s1, N.leseStand(s1)).bereich, "darueber");
  // getItem wirft (Safari im privaten Fenster, Speicher voll): ebenfalls der Ersatz
  const wirft = { localStorage: { getItem() { throw new Error("gesperrt"); }, setItem() { throw new Error("voll"); } } };
  const s2 = N.speicherOeffnen(wirft); s2.setItem("a", "1"); assert.equal(s2.getItem("a"), "1");
  // ein Speicher, der beim Schreiben wirft: schreibeStand meldet false statt zu werfen
  assert.equal(N.schreibeStand({ getItem: () => null, setItem() { throw new Error("voll"); } }, N.leerStand()), false);
});

test("Wahl und Stand aus beschädigten oder fremden Einträgen: still verworfen, die Vorgabe gilt", () => {
  const mit = (wert) => ({ getItem: () => wert, setItem() {} });
  for (const roh of [null, "", "kein json", "[]", "5", '{"v":"x"}', '{"v":1,"saetze":[]}', '{"v":1,"saetze":{"gibt.es.nicht":{"beste":5},"ohne.kern":"x"}}']) {
    const s = mit(roh), stand = N.leseStand(s);
    assert.deepEqual(stand, { saetze: {} }, String(roh));
    assert.deepEqual(N.leseEinstellung(s, stand), N.VORGABE, String(roh));
  }
  const falsch = mit(JSON.stringify({ v: 1, bereich: "alle", vorzeichen: "kreuz", klang: "ja", saetze: { "ohne.kern": { beste: 99, tempo: -4, runden: 1.5, raenge: { bronze: "gestern" } } } }));
  const stand = N.leseStand(falsch), e = N.leseEinstellung(falsch, stand);
  assert.deepEqual(e, { ...N.VORGABE, vorzeichen: "kreuz" }, "Kreuz wird angeboten und bleibt gewählt, „alle drei“ ist noch gesperrt (Kernoktave), „ja“ ist kein Wahrheitswert");
  assert.deepEqual(N.leseEinstellung(mit(JSON.stringify({ v: 1, vorzeichen: "gibt-es-nicht", bereich: "kern" })), N.leerStand()), N.VORGABE, "ein unbekanntes Vorzeichen fällt auf „ohne“");
  assert.deepEqual(N.satzStand(stand, satz("kern")), { beste: 0, tempo: null, runden: 0, raenge: {} });
  // ein offener Bereich bleibt gewählt, ein gesperrter fällt auf die Kernoktave zurück
  const offenS = mit(JSON.stringify({ v: 1, bereich: "darueber", klang: false, saetze: { "ohne.kern": { beste: 14, tempo: null, runden: 2, raenge: { bronze: "2026-12-01T10:00:00" } } } }));
  assert.deepEqual(N.leseEinstellung(offenS, N.leseStand(offenS)), { vorzeichen: "ohne", bereich: "darueber", klang: false });
  // fremde Schlüssel im Eintrag (spätere Stufen) bleiben beim Schreiben der Wahl erhalten
  const m = new Map([["vk.lesen", JSON.stringify({ v: 1, challenge: { a: 1 } })]]), sp = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  N.schreibeEinstellung(sp, { klang: false });
  assert.deepEqual(JSON.parse(m.get("vk.lesen")).challenge, { a: 1 });
});

test("Nächstes Set: nur „ohne“ angeboten: Kern → + darüber → + darunter → alle drei, gesperrte übersprungen", () => {
  const nurOhne = ["ohne"], stand = N.leerStand();
  assert.deepEqual(N.naechstesSatz(stand, satz("kern"), nurOhne), satz("kern"), "nur die Kernoktave offen: dasselbe Set");
  N.merkeRunde(stand, satz("kern"), runde(12));
  assert.deepEqual(N.naechstesSatz(stand, satz("kern"), nurOhne), satz("darueber"));
  assert.deepEqual(N.naechstesSatz(stand, satz("darueber"), nurOhne), satz("kern"));
  N.merkeRunde(stand, satz("darueber"), runde(12)); N.merkeRunde(stand, satz("darunter"), runde(12));
  assert.deepEqual([satz("kern"), satz("darueber"), satz("darunter"), satz("alle")].map((s) => N.naechstesSatz(stand, s, nurOhne).bereich), ["darueber", "darunter", "alle", "kern"]);
  // mit allen vier Vorzeichen (Stufe 2, das Angebot der Seite): Reihenfolge ohne → Kreuz → B → gemischt, dann der nächste Bereich
  assert.deepEqual(N.naechstesSatz(stand, satz("kern", "ohne")), satz("kern", "kreuz"));
  assert.deepEqual(N.naechstesSatz(stand, satz("kern", "gemischt")), satz("darueber", "ohne"), "gesperrte (Kreuz · + darüber …) werden übersprungen");
});

test("Fortschritt und Rang als Text, wie im Konzept", () => {
  const stand = N.leerStand();
  assert.equal(N.rangText(stand, satz("kern")), "Noch kein Rang");
  assert.equal(N.fortschritt(stand, satz("kern")), "Bronze: noch keine Runde, gebraucht 12 von 20");
  N.merkeRunde(stand, satz("kern"), runde(9));
  assert.equal(N.fortschritt(stand, satz("kern")), "Bronze: bisher 9 von 20, gebraucht 12");
  N.merkeRunde(stand, satz("kern"), runde(14));
  assert.equal(N.rangText(stand, satz("kern")), "Rang: Bronze");
  assert.equal(N.fortschritt(stand, satz("kern")), "Silber: bisher 14 von 20, gebraucht 16");
  N.merkeRunde(stand, satz("kern"), runde(17));
  assert.equal(N.fortschritt(stand, satz("kern")), "Gold: bisher 17 von 20, gebraucht 19 und Tempo 75");
  N.merkeRunde(stand, satz("kern"), runde(19, 0));   // 19 richtig, aber langsam: kein Gold, das Tempo wird gemerkt
  assert.match(N.fortschritt(stand, satz("kern")), /^Gold: Tempo bisher \d+, gebraucht 75$/);
  N.merkeRunde(stand, satz("kern"), runde(20, 1));
  assert.equal(N.rangText(stand, satz("kern")), "Rang: Gold"); assert.equal(N.fortschritt(stand, satz("kern")), "Gold erreicht");
});

test("Zeile der Einstellungen", () => {
  assert.equal(N.wahlZeile({ vorzeichen: "ohne", bereich: "darueber", klang: true }), "ohne · Kern + darüber · Klang an");
  assert.equal(N.wahlZeile({ vorzeichen: "kreuz", bereich: "kern", klang: false }), "Kreuz · Kern · Klang aus");
  assert.equal(N.satzName(satz("kern")), "ohne Vorzeichen · Kernoktave");
});

// ---------------------------------------------------------------- Tasten
test("Tasten: Buchstabe = Stammton; im Set „ohne“ zählt nur C D E F G A H", () => {
  const t = (taste, s = satz("kern"), umschalt = false, vor = null) => N.tasteAntwort(s, taste, umschalt, vor);
  for (const b of "cdefgah") assert.equal(t(b).antwort, b.toUpperCase());
  assert.equal(t("H").antwort, "H"); assert.equal(t("b").antwort, null); assert.equal(t("x").antwort, null); assert.equal(t("Enter").antwort, null); assert.equal(t("#").antwort, null);
  // Kreuz und B: der Buchstabe genügt
  assert.equal(t("c", satz("kern", "kreuz")).antwort, "Cis"); assert.equal(t("e", satz("kern", "kreuz")).antwort, null, "Eis gibt es nicht");
  assert.equal(t("h", satz("kern", "b")).antwort, "B"); assert.equal(t("b", satz("kern", "b")).antwort, "B"); assert.equal(t("c", satz("kern", "b")).antwort, null);
  assert.equal(t("e", satz("kern", "b")).antwort, "Es"); assert.equal(t("a", satz("kern", "b")).antwort, "As"); assert.equal(t("d", satz("kern", "b")).antwort, "Des");
  // gemischt: das Vorzeichen zuerst
  const g = satz("kern", "gemischt");
  let r = t("#", g); assert.deepEqual(r, { antwort: null, vorgemerkt: "kreuz" });
  assert.equal(t("f", g, false, r.vorgemerkt).antwort, "Fis");
  assert.equal(t("+", g).vorgemerkt, "kreuz");
  r = t("-", g); assert.equal(r.vorgemerkt, "b"); assert.equal(t("a", g, false, "b").antwort, "As"); assert.equal(t("h", g, false, "b").antwort, "B");
  assert.equal(t("F", g, true).antwort, "Fis", "Umschalt + Buchstabe: Kreuz"); assert.equal(t("b", g).antwort, "B", "die Taste B allein ist das B");
  assert.equal(t("g", g).antwort, "G"); assert.equal(t("e", g, false, "kreuz").antwort, null);
});

test("Antwortreihen: ein Set zeigt nur seine Reihen, jeder Knopf bleibt in seiner Spalte", () => {
  assert.deepEqual(N.reihenFuer(satz("kern")), ["ohne"]); assert.deepEqual(N.reihenFuer(satz("kern", "kreuz")), ["kreuz"]);
  assert.deepEqual(N.reihenFuer(satz("kern", "b")), ["b"]); assert.deepEqual(N.reihenFuer(satz("kern", "gemischt")), ["kreuz", "ohne", "b"]);
  for (const r of Object.values(N.REIHEN)) assert.equal(r.length, 7);
  N.REIHEN.ohne.forEach((stamm, i) => {
    if (N.REIHEN.kreuz[i]) assert.equal(N.REIHEN.kreuz[i], stamm + "is");
    if (N.REIHEN.b[i]) assert.ok(["Des", "Es", "Ges", "As", "B"].includes(N.REIHEN.b[i]));
  });
});

// ---------------------------------------------------------------- Merkhilfe (Wortlaut des Konzepts, Abschnitt 7)
test("Merkhilfe: der Wortlaut des Konzepts, alle Namen aus der Logik", () => {
  const text = (s) => Object.fromEntries(N.merkhilfe(s).map((a) => [a.titel, a.text]));
  const kern = text(satz("kern"));
  assert.equal(kern["In jedem Bereich"], "Der Violinschlüssel heißt auch G-Schlüssel: Er kringelt sich um die Linie des G (zweite Linie von unten). Linien von unten: E · G · H · D · F – „Es Geht Hurtig Durch Fleiß“. Zwischenräume von unten: F · A · C · E – wie das englische „face“ (Gesicht).");
  assert.equal(kern["Kernoktave"], "Das C unter der Notenzeile sitzt auf einer eigenen Hilfslinie, das C eine Oktave höher im dritten Zwischenraum.");
  assert.deepEqual(Object.keys(kern), ["In jedem Bereich", "Kernoktave"]);
  assert.equal(text(satz("darueber"))["+ darüber"], "Über der Notenzeile: das G gleich über der obersten Linie, das A auf der ersten Hilfslinie, das C auf der zweiten.");
  assert.equal(text(satz("darunter"))["+ darunter"], "Unter der Notenzeile: das C auf der ersten Hilfslinie, das A auf der zweiten, das F auf der dritten, das D auf der vierten – dazwischen hängen H, G, E und das tiefe C.");
  assert.deepEqual(Object.keys(text(satz("alle"))), ["In jedem Bereich", "Kernoktave", "+ darüber", "+ darunter"]);
  assert.equal(text(satz("kern", "gemischt"))["Mit Vorzeichen"], "Kreuz: Name und „is“ – C wird Cis, F wird Fis. B: Name und „es“ – D wird Des, G wird Ges; Ausnahmen: E wird Es, A wird As, H wird B. (Eis, His, Ces und Fes kommen hier nicht vor.)");
});

test("Reihenfolge der Bereiche und Namen der Sets", () => {
  assert.deepEqual(N.BEREICHE, ["kern", "darueber", "darunter", "alle"]);
  assert.equal(N.satzKurz(satz("alle")), "ohne · alle drei"); assert.equal(N.satzName(satz("darueber")), "ohne Vorzeichen · Kern + darüber");
  assert.equal(N.alleSaetze().length, 16); assert.equal(N.satzKey(satz("kern", "kreuz")), "kreuz.kern");
});
