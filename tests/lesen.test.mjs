// Notenlesetrainer (Konzept konzept/erledigt/notenlesen.md, Stufe 1): die Logik in docs/js/notenlesen.js ohne Browser –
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
    assert.deepEqual(stand, { saetze: {}, noten: {} }, String(roh));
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

// ---------------------------------------------------------------- Stufe 3: Challenge (Konzept Abschnitt 5) mit simulierter Uhr
const richtigeAntworten = (z, k, s = satz("kern"), zufall = zufallVon(11)) => { let aus = { z, wechsel: false }; for (let i = 0; i < k; i++) aus = N.challengeRichtig(aus.z, s, zufall); return aus; };

test("Challenge: die benannten Tempi – Adagio 20/min bis Prestissimo 90, danach alle 10 Noten 15 mehr", () => {
  const erwartet = [["Adagio", 20, 3], ["Andante", 30, 2], ["Moderato", 40, 1.5], ["Allegro", 50, 1.2], ["Vivace", 60, 1], ["Presto", 75, 0.8], ["Prestissimo", 90, 2 / 3]];
  erwartet.forEach(([name, npm, takt], i) => {
    for (const richtig of [i * 10, i * 10 + 9]) {
      const t = N.tempoNach(richtig);
      assert.deepEqual([t.name, t.npm, t.stufe], [name, npm, i], `${richtig} richtig`);
      ungefaehr(t.takt, takt, `${name}: Sekunden je Takt`); ungefaehr(t.tempo, npm / 60, `${name}: Takte je Sekunde`);
    }
  });
  for (const [richtig, npm] of [[60, 90], [69, 90], [70, 105], [80, 120], [100, 150]]) assert.deepEqual([N.tempoNach(richtig).name, N.tempoNach(richtig).npm], ["Prestissimo", npm], `${richtig} richtig`);
  assert.equal(N.tempoName(20), "Adagio"); assert.equal(N.tempoName(74), "Vivace"); assert.equal(N.tempoName(75), "Presto"); assert.equal(N.tempoName(105), "Prestissimo");
  assert.equal(N.tempoAngabe(N.tempoNach(30)), "Allegro · 50/min");
});

test("Challenge: das Tempo wechselt nach je 10 richtig benannten Noten – nicht früher, nicht später (mit „accel.“)", () => {
  let z = N.neueChallenge({ satz: satz("kern"), zufall: zufallVon(2) });
  ungefaehr(z.tempo, 20 / 60, "Start im Adagio"); assert.equal(z.art, "challenge"); assert.equal(z.stufe, 0);
  const wechsel = [];
  for (let i = 1; i <= 75; i++) {
    const r = N.challengeRichtig(z, satz("kern"), zufallVon(i)); z = r.z;
    if (r.wechsel) wechsel.push(i);
    ungefaehr(z.tempo, N.tempoNach(i).tempo, `nach ${i} richtigen`); assert.equal(z.richtig, i);
  }
  assert.deepEqual(wechsel, [10, 20, 30, 40, 50, 60, 70], "genau nach 10, 20, … richtigen");
  ungefaehr(N.challengeRichtig(richtigeAntworten(N.neueChallenge({ satz: satz("kern"), zufall: zufallVon(2) }), 9).z, satz("kern")).z.tempo, 0.5, "die zehnte setzt das Andante");
  assert.equal(richtigeAntworten(N.neueChallenge({ satz: satz("kern"), zufall: zufallVon(2) }), 9).z.tempo, 20 / 60, "nach neun noch Adagio");
});

test("Challenge: aus genau beim Ankommen – Mitte der vordersten Note auf der Ziellinie", () => {
  const z0 = { ...N.neueChallenge({ satz: satz("kern"), zufall: zufallVon(3) }), vorn: 1 };      // eine Takt vor der Ziellinie, Adagio: 3 s
  const fast = N.schritt(z0, 2.99); assert.equal(fast.aus, false); ungefaehr(fast.vorn, 1 - 2.99 / 3, "noch nicht angekommen");
  const da = N.schritt(fast, 0.02); assert.equal(da.aus, true); assert.equal(da.vorn, 0); assert.equal(da.angekommen, false, "kein Warten wie in der Lernrunde");
  assert.equal(N.schritt(z0, 100).aus, true); assert.equal(N.schritt(N.schritt(z0, 100), 5).vorn, 0, "danach steht alles");
  // kleine Schritte: aus im ersten Schritt, der die Ziellinie erreicht (3 s = 300 Schritte zu 10 ms)
  let k = z0, schritte = 0; while (!k.aus && schritte < 1000) { k = N.schritt(k, 0.01); schritte++; }
  assert.ok(schritte >= 300 && schritte <= 301, `nach ${schritte} Schritten`);
  // aus dem schnellen Teil: von 4,5 Takten bis zur Linie – 2,5 Takte schnell (viermal Adagio), 2 Takte im Grundtempo
  const start = N.neueChallenge({ satz: satz("kern"), zufall: zufallVon(3) });
  const zeit = 2.5 / (4 * 20 / 60) + 2 * 3;
  assert.equal(N.schritt(start, zeit - 0.01).aus, false); assert.equal(N.schritt(start, zeit + 0.01).aus, true);
  // in der Lernrunde wartet die Note dagegen
  assert.equal(N.schritt(neu(), 100).aus, false);
});

test("Challenge: Vorsprung – wer mithält, hat für jede Note einen Takt und zwei Takte Vorsprung; ein Hänger kostet Vorsprung", () => {
  const s = satz("kern");
  const spiel = (dauer, noten) => {   // der Spieler benennt jede Note `dauer` Sekunden, nachdem sie ganz in der Bahn ist
    let z = N.neueChallenge({ satz: s, zufall: zufallVon(4) }), n = 0;
    while (n < noten && !z.aus) {
      while (z.vorn > N.STROM.takte && !z.aus) z = N.schritt(z, 0.01);              // die vorderste rückt herein
      for (let t = 0; t < dauer - 1e-9 && !z.aus; t += 0.01) z = N.schritt(z, 0.01);
      if (z.aus) break;
      z = N.challengeRichtig(z, s, zufallVon(n + 50)).z; n++;
    }
    return { n, aus: z.aus };
  };
  // Im Adagio dauert ein Takt 3 s: wer eine Note in 2 s oder genau in 3 s benennt, hält ewig mit
  assert.deepEqual(spiel(2, 12), { n: 12, aus: false });
  assert.deepEqual(spiel(3, 12), { n: 12, aus: false }, "genau ein Takt je Note: der Vorsprung bleibt");
  // wer 4 s je Note braucht (einen Takt und ein Drittel), verliert je Note ein Drittel Takt: die zwei Takte sind nach etwa sechs Noten aufgebraucht, dann ist aus
  const lahm = spiel(4, 30); assert.equal(lahm.aus, true); assert.ok(lahm.n >= 4 && lahm.n <= 9, `aus nach ${lahm.n} Noten`);
});

test("Challenge: im Gleichschritt – ein Takt je Note – bleibt der Vorsprung bei zwei Takten stehen", () => {
  let z = N.neueChallenge({ satz: satz("kern"), zufall: zufallVon(5) });
  z = N.schritt(z, 2.5 / (4 * 20 / 60));                                             // die erste Note rückt schnell herein (4,5 → 2 Takte) und steht dann im Grundtempo
  ungefaehr(z.vorn, 2, "zwei Takte Vorsprung nach dem schnellen Nachrücken");
  for (let i = 0; i < 8; i++) {                                                       // immer genau einen Takt (3 s) nach dem Erscheinen benannt
    z = N.schritt(z, 3); ungefaehr(z.vorn, 1, `Note ${i}: ein Takt weniger`);
    z = N.challengeRichtig(z, satz("kern"), zufallVon(i)).z; ungefaehr(z.vorn, 2, `Note ${i}: die nächste steht wieder zwei Takte davor`);
    assert.equal(z.aus, false);
  }
});

test("Challenge: ein Fehler rückt den Strom einen halben Takt vor, die Note bleibt und zählt nicht; weniger als ein halber Takt übrig – aus", () => {
  const z0 = { ...N.neueChallenge({ satz: satz("kern"), zufall: zufallVon(6) }), vorn: 1.2 }, erste = N.vorderste(z0);
  let z = N.challengeFalsch(z0);
  ungefaehr(z.vorn, 0.7, "ein halber Takt nach vorn"); assert.equal(z.aus, false); assert.equal(N.vorderste(z).id, erste.id, "die Note bleibt"); assert.equal(z.beantwortet, 0);
  assert.equal(z.halt, false, "der Strom läuft weiter (kein Halt wie in der Lernrunde)"); assert.equal(z.fehler, 1);
  z = N.schritt(z, 1); assert.ok(z.vorn < 0.7, "der Strom bewegt sich danach weiter");
  z = N.challengeFalsch({ ...z, vorn: 0.7 });
  ungefaehr(z.vorn, 0.2, "noch ein halber Takt"); assert.equal(z.aus, false, "0,2 Takte sind noch nicht angekommen");
  const aus = N.challengeFalsch(z); assert.equal(aus.aus, true, "weniger als ein halber Takt übrig: aus"); assert.equal(aus.vorn, 0);
  assert.equal(N.challengeFalsch({ ...z0, vorn: 0.5 }).aus, true, "genau ein halber Takt: nach dem Satz an der Ziellinie");
  assert.equal(N.challengeFalsch({ ...z0, vorn: 0.51 }).aus, false); ungefaehr(N.challengeFalsch({ ...z0, vorn: 0.51 }).vorn, 0.01, "ein Hauch bleibt");
  assert.equal(N.challengeFalsch({ ...z0, vorn: 0.49 }).aus, true);
  assert.equal(N.challengeFalsch({ ...z0, vorn: 4 }).aus, false); ungefaehr(N.challengeFalsch({ ...z0, vorn: 4 }).vorn, 3.5, "auch weit vorn ein Satz von einem halben Takt");
  // die Note nach einem Fehler benannt: zählt nicht, das Tempo wechselt nicht früher
  let k = richtigeAntworten(N.neueChallenge({ satz: satz("kern"), zufall: zufallVon(6) }), 9).z;
  k = N.challengeFalsch({ ...k, vorn: 3 });
  const r = N.challengeRichtig(k, satz("kern"), zufallVon(7));
  assert.equal(r.z.richtig, 9, "nach einem Fehler an dieser Note zählt sie nicht"); assert.equal(r.wechsel, false); assert.equal(r.z.notefalsch, false, "die nächste Note beginnt neu");
  const nochmal = N.challengeRichtig(r.z, satz("kern"), zufallVon(8)); assert.equal(nochmal.z.richtig, 10); assert.equal(nochmal.wechsel, true);
});

test("Challenge: Pause und unsichtbare Seite halten die Uhr", () => {
  const z = N.schritt(N.neueChallenge({ satz: satz("kern"), zufall: zufallVon(7) }), 1);   // noch im schnellen Teil
  const p = N.pausiere(z, true);
  assert.equal(N.schritt(p, 600).vorn, z.vorn, "in der Pause steht der Strom"); assert.equal(N.schritt(p, 600).aus, false);
  ungefaehr(z.vorn - N.schritt(N.pausiere(p, false), 1).vorn, z.vorn - N.schritt(z, 1).vorn, "nach der Pause geht es weiter, wo es stand")
  // die Uhr der Seite: Bilder alle 16 ms; die Seite ist 5 Minuten unsichtbar – danach geht es genau dort weiter
  let letzte = null, a = z, t = 1000;
  for (let i = 0; i < 10; i++) { const u = N.uhrSchritt(a, letzte, t, { sichtbar: true }); a = u.z; letzte = u.letzte; t += 16; }
  const davor = a.vorn;
  for (let i = 0; i < 100; i++) { const u = N.uhrSchritt(a, letzte, t, { sichtbar: false }); a = u.z; letzte = u.letzte; t += 3000; }   // 300 s unsichtbar
  assert.equal(a.vorn, davor, "unsichtbar: keine Zeit vergeht"); assert.equal(letzte, null);
  const zurueck = N.uhrSchritt(a, letzte, t, { sichtbar: true });
  assert.equal(zurueck.z.vorn, davor, "das erste Bild danach zählt keine Zeit"); assert.equal(zurueck.letzte, t);
  const weiter = N.uhrSchritt(zurueck.z, zurueck.letzte, t + 100, { sichtbar: true });
  ungefaehr(davor - weiter.z.vorn, 0.1 * 4 * (20 / 60), "danach läuft die Uhr wie vorher (hier noch im schnellen Teil)");
  // ein Bild nach langem Schlaf des Rechners zählt höchstens eine halbe Sekunde
  const lang = N.uhrSchritt(a, 1000, 1000 + 60000, { sichtbar: true }); ungefaehr(a.vorn - lang.z.vorn, 0.5 * 4 * (20 / 60), "höchstens 0,5 s");
});

test("Challenge: zufällige Noten – gleich verteilt über den Tonvorrat, nie dieselbe zweimal hintereinander, nur aus dem Set", () => {
  for (const s of N.alleSaetze()) {
    const vorrat = new Set(N.tonvorrat(s).map((n) => n.id)), zufall = zufallVon(9 + vorrat.size);
    let z = N.neueChallenge({ satz: s, zufall }), zaehler = new Map(), davor = null;
    assert.equal(z.noten.length, N.CHALLENGE.vorrat, "der Strom hat Noten bereit");
    for (let i = 0; i < 3000; i++) {
      const n = N.vorderste(z);
      assert.ok(vorrat.has(n.id), `${N.satzKey(s)}: ${n.id} gehört zum Set`);
      if (davor) assert.notEqual(n.id, davor, `${N.satzKey(s)}: nie dieselbe zweimal hintereinander`);
      davor = n.id; zaehler.set(n.id, (zaehler.get(n.id) ?? 0) + 1);
      z = N.challengeRichtig(z, s, zufall).z;
      assert.equal(z.noten.length, N.CHALLENGE.vorrat);
    }
    if (s.vorzeichen !== "gemischt") {
      const soll = 3000 / vorrat.size;
      for (const [id, k] of zaehler) assert.ok(k > soll * 0.7 && k < soll * 1.3, `${N.satzKey(s)}: ${id} ${k}× statt rund ${Math.round(soll)}×`);
      assert.equal(zaehler.size, vorrat.size, "jede Note kommt vor");
    } else {   // gemischt: erst die Gruppe, je ein Drittel – dann die Note in der Gruppe
      const je = [0, 0, 0];
      for (const [id, k] of zaehler) { const n = N.tonvorrat(s).find((x) => x.id === id); je[n.vz === 0 ? 0 : n.vz > 0 ? 1 : 2] += k; }
      for (const k of je) assert.ok(k > 3000 / 3 * 0.9 && k < 3000 / 3 * 1.1, `${N.satzKey(s)}: Gruppen ${je}`);
    }
  }
});

test("Challenge: in allen Sets möglich, in denen die Lernrunde offen ist – und nicht in gesperrten wählbar", () => {
  const stand = N.leerStand();
  const offenAnfang = N.alleSaetze().filter((s) => N.offen(stand, s));
  assert.equal(offenAnfang.length, 4, "zuerst die vier Kernoktaven");
  for (const s of offenAnfang) assert.doesNotThrow(() => N.neueChallenge({ satz: s, zufall: zufallVon(1) }));
  N.merkeRunde(stand, satz("kern", "kreuz"), runde(12));
  assert.equal(N.alleSaetze().filter((s) => N.offen(stand, s)).length, 5, "Bronze in „Kreuz · Kern“ öffnet „Kreuz · + darüber“ – und mit ihm seine Challenge");
});

test("Challenge: Bestwert je Set – nur wer ihn übertrifft, ersetzt ihn; Noten, Tempo und Datum", () => {
  const stand = N.leerStand(), k = satz("kern", "kreuz"), g = satz("kern", "b");
  assert.deepEqual(N.merkeChallenge(stand, k, { noten: 0, npm: 20 }, "2026-12-22T10:00:00"), { neu: false, bisher: null }, "ohne richtige Note kein Bestwert");
  assert.equal(N.satzStand(stand, k).challenge, undefined);
  assert.deepEqual(N.merkeChallenge(stand, k, { noten: 37, npm: 50 }, "2026-12-22T10:00:00"), { neu: true, bisher: null });
  assert.deepEqual(N.satzStand(stand, k).challenge, { noten: 37, npm: 50, datum: "2026-12-22T10:00:00" });
  assert.equal(N.merkeChallenge(stand, k, { noten: 30, npm: 40 }, "2026-12-23T10:00:00").neu, false, "schlechter: bleibt");
  assert.equal(N.merkeChallenge(stand, k, { noten: 37, npm: 50 }, "2026-12-23T10:00:00").neu, false, "gleich: bleibt, mit dem alten Datum");
  assert.equal(N.satzStand(stand, k).challenge.datum, "2026-12-22T10:00:00");
  const r = N.merkeChallenge(stand, k, { noten: 61, npm: 90 }, "2026-12-24T09:00:00");
  assert.equal(r.neu, true); assert.equal(r.bisher.noten, 37); assert.deepEqual(N.satzStand(stand, k).challenge, { noten: 61, npm: 90, datum: "2026-12-24T09:00:00" });
  assert.equal(N.satzStand(stand, g).challenge, undefined, "je Set für sich");
  // Texte
  assert.equal(N.challengeText({ noten: 37, npm: 50 }), "37 Noten – bis ins Allegro"); assert.equal(N.challengeText({ noten: 1, npm: 20 }), "1 Note – bis ins Adagio");
  assert.equal(N.challengeText({ noten: 88, npm: 105 }), "88 Noten – bis ins Prestissimo (105/min)");
  assert.equal(N.bestwertText(stand, k), "Bestwert: 61 Noten – bis ins Prestissimo · 24.12.2026"); assert.equal(N.bestwertText(stand, g), "Challenge: noch kein Bestwert");
  assert.equal(N.datumKurz("2026-12-22T10:00:00"), "22.12.2026"); assert.equal(N.datumKurz("gestern"), "");
});

test("Challenge: der Bestwert überlebt Speichern und Laden, eine Lernrunde lässt ihn stehen, Ränge bleiben", () => {
  const m = new Map(), sp = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
  const stand = N.leseStand(sp), s = satz("kern");
  N.merkeChallenge(stand, s, { noten: 22, npm: 40 }, "2026-12-22T10:00:00");
  N.merkeRunde(stand, s, runde(16), "2026-12-22T11:00:00");
  assert.equal(N.schreibeStand(sp, stand), true);
  const roh = JSON.parse(m.get("vk.lesen")); assert.equal(roh.v, 4);
  const neuGeladen = N.leseStand(sp), st = N.satzStand(neuGeladen, s);
  assert.deepEqual(st.challenge, { noten: 22, npm: 40, datum: "2026-12-22T10:00:00" }); assert.equal(st.beste, 16); assert.equal(N.rangVon(neuGeladen, s), "silber");
  assert.equal(N.merkeChallenge(neuGeladen, s, { noten: 5, npm: 20 }).neu, false);
});

test("Challenge: der Stand aus Stufe 1 und 2 (Version 1, ohne Challenge) wird weiter gelesen und beim Schreiben nicht beschädigt", () => {
  const alt = { v: 1, vorzeichen: "kreuz", bereich: "darueber", klang: false, saetze: {
    "ohne.kern": { beste: 18, tempo: 80, runden: 4, raenge: { bronze: "2026-12-20T10:00:00", silber: "2026-12-21T10:00:00" } },
    "kreuz.kern": { beste: 13, tempo: null, runden: 2, raenge: { bronze: "2026-12-22T09:00:00" } } } };
  const m = new Map([["vk.lesen", JSON.stringify(alt)]]), sp = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const stand = N.leseStand(sp);
  assert.deepEqual(N.satzStand(stand, satz("kern")), { beste: 18, tempo: 80, runden: 4, raenge: alt.saetze["ohne.kern"].raenge }, "genau wie vorher, ohne neues Feld");
  assert.equal(N.rangVon(stand, satz("kern", "kreuz")), "bronze"); assert.equal(N.offen(stand, satz("darueber", "kreuz")), true);
  assert.deepEqual(N.leseEinstellung(sp, stand), { vorzeichen: "kreuz", bereich: "darueber", klang: false });
  assert.equal(N.bestwertText(stand, satz("kern")), "Challenge: noch kein Bestwert");
  N.merkeChallenge(stand, satz("kern"), { noten: 12, npm: 30 }, "2026-12-23T08:00:00"); N.schreibeStand(sp, stand);
  const neu2 = JSON.parse(m.get("vk.lesen"));
  assert.equal(neu2.v, 4); assert.equal(neu2.vorzeichen, "kreuz", "die Wahl bleibt beim Schreiben des Stands"); assert.equal(neu2.saetze["ohne.kern"].raenge.silber, "2026-12-21T10:00:00");
  assert.deepEqual(neu2.saetze["ohne.kern"].challenge, { noten: 12, npm: 30, datum: "2026-12-23T08:00:00" }); assert.equal(neu2.saetze["kreuz.kern"].challenge, undefined);
  // eine spätere, unbekannte Version wird nicht beschädigt gelesen
  m.set("vk.lesen", JSON.stringify({ ...neu2, v: 4, zukunft: { a: 1 } }));
  assert.equal(N.satzStand(N.leseStand(sp), satz("kern")).challenge.noten, 12);
});

test("Challenge: beschädigter Bestwert wird still verworfen, der Rest des Satzes bleibt", () => {
  for (const c of [null, "x", 5, [], {}, { noten: 0, npm: 20, datum: "2026-12-22T10:00:00" }, { noten: 1.5, npm: 20, datum: "2026-12-22T10:00:00" }, { noten: 5, npm: 7, datum: "2026-12-22T10:00:00" },
    { noten: 5, npm: 20, datum: "gestern" }, { noten: 5, npm: 20 }, { noten: -3, npm: 20, datum: "2026-12-22T10:00:00" }, { noten: 1e9, npm: 20, datum: "2026-12-22T10:00:00" }]) {
    const sp = { getItem: () => JSON.stringify({ v: 2, saetze: { "ohne.kern": { beste: 14, tempo: null, runden: 2, raenge: { bronze: "2026-12-01T10:00:00" }, challenge: c } } }), setItem() {} };
    const st = N.satzStand(N.leseStand(sp), satz("kern"));
    assert.equal(st.challenge, undefined, JSON.stringify(c)); assert.equal(st.beste, 14, "der Rest bleibt");
  }
});

// ---------------------------------------------------------------- Gleich nach einer richtigen Antwort (Lernrunde und Challenge, auch beim Tempo-Wechsel)
test("Gleich nach einer richtigen Antwort: ✓ an der Stelle der beantworteten Note, Band an der neuen vordersten (sobald sie in der Bahn steht), die Noten rücken zügig nach", () => {
  const anfang = (modus, wechsel) => (modus === "lern" ? neu() : richtigeAntworten(N.neueChallenge({ satz: satz("kern"), zufall: zufallVon(2) }), wechsel ? 9 : 3).z);
  const nachAntwort = (modus, z) => (modus === "lern" ? N.weiter(z) : N.challengeRichtig(z, satz("kern"), zufallVon(3)).z);
  for (const modus of ["lern", "challenge"]) for (const wechsel of [false, true]) {
    if (modus === "lern" && wechsel) continue;
    for (const vor of [4, 3, 2, 1, 0.6]) {
      const z = { ...anfang(modus, wechsel), vorn: vor }, n = nachAntwort(modus, z), msg = `${modus}${wechsel ? " mit Tempo-Wechsel" : ""}, beantwortet bei ${vor} Takten`;
      if (modus === "challenge" && wechsel) ungefaehr(n.tempo, N.tempoNach(10).tempo, `${msg}: das neue Tempo gilt sofort`);
      ungefaehr(N.lageVon(n, n.beantwortet - 1), vor, `${msg}: das ✓ steht an der Stelle der beantworteten Note (sie bleibt an ihrem Platz)`);
      ungefaehr(n.vorn, vor + 1, `${msg}: die neue vorderste steht einen Takt dahinter`);
      assert.equal(N.bandSichtbar(n), vor + 1 <= N.STROM.takte, `${msg}: Band und ▲ an der neuen vordersten, sobald sie in der Bahn steht`);
      assert.equal(N.sichtbareNoten(n), n.vorn > N.STROM.takte + 0.25 ? 0 : Math.floor(N.STROM.takte + 0.25 - n.vorn) + 1, `${msg}: Noten auf der Bahn`);
      assert.ok(N.sichtbareNoten(n) >= 1 || vor + 1 > N.STROM.takte + 0.25, msg);
      // zügig nachrücken: solange die vorderste mehr als zwei Takte vor der Linie steht, viermal so schnell wie das Grundtempo
      if (n.vorn > N.STROM.schnellAb + 0.2) ungefaehr(n.vorn - N.schritt(n, 0.1).vorn, 0.1 * 4 * n.tempo, `${msg}: viermal so schnell`);
    }
    // im Gleichschritt (die vorderste stand bei zwei Takten): nach dem Nachrücken stehen drei Noten auf der Bahn – bei 2, 3 und 4 Takten
    const z = { ...anfang(modus, wechsel), vorn: 2 }, n = nachAntwort(modus, z);
    assert.equal(N.sichtbareNoten(n), 2, "gleich nach der Antwort: 3 und 4 Takte");
    const spaeter = N.schritt(n, 1 / (4 * n.tempo));
    ungefaehr(spaeter.vorn, 2, "bis zwei Takte schnell nachgerückt"); assert.equal(N.sichtbareNoten(spaeter), 3, `${modus}: danach ist die Bahn gefüllt (2, 3, 4 Takte)`); assert.equal(N.bandSichtbar(spaeter), true);
  }
});
