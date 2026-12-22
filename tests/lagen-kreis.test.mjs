// Lagentrainer Stufe 7 (Konzept konzept/erledigt/lagentrainer.md, E-29 bis E-32): Zeitbonus-Balken und Aufschlüsselung der Punkte, Notenkreis als
// Vorgabe, keine Frage doppelt in einer Runde – die Logik in docs/js/griffbrett.js ohne Browser, der Aufbau der Seite aus den Quelltexten.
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

// ---------------------------------------------------------------- E-29: Zeitbonus-Balken
test("Zeitbonus-Balken: voll bis 2 s, dann linear bis leer bei 6 s – dieselbe Kurve wie die Tempo-Punkte", () => {
  assert.equal(G.tempoAnteil(0), 1);
  assert.equal(G.tempoAnteil(G.REGELN.tempoVoll), 1);
  assert.equal(G.tempoAnteil(4), 0.5);
  assert.equal(G.tempoAnteil(G.REGELN.tempoNull), 0);
  assert.equal(G.tempoAnteil(60), 0);
  for (let t = 0; t <= 8; t += 0.25) assert.ok(Math.abs(G.tempoAnteil(t) * G.REGELN.tempoMax - G.tempoPunkte(t)) < 1e-12, `bei ${t} s`);
  // die Grenzen sind die der Regeln (nicht geändert)
  assert.equal(G.REGELN.tempoVoll, 2); assert.equal(G.REGELN.tempoNull, 6); assert.equal(G.REGELN.tempoMax, 5);
});

test("Zeitbonus nach der Antwort: Benennen die Zeit der Antwort, Finden das Mittel über alle Stellen – genau der Tempo-Teil der Punkte", () => {
  const f = G.neueFrage({ lage: 2, art: "finden", zufall: () => 0, vorrat: [9] });   // A: mehrere Stellen
  const st = G.starteFrage(f, 0);
  let t = 0; f.stellen.forEach((s, i) => { t += i ? 4 : 0.5; G.tippe(st, s, t); });   // erste Stelle schnell (voll), die weiteren nach je 4 s (halb)
  const n = f.stellen.length, soll = (1 + 0.5 * (n - 1)) / n;
  assert.ok(n >= 2);
  const z = { art: "finden", fehler: st.fehler, aufgeloest: st.aufgeloest, zeiten: st.zeiten };
  assert.ok(Math.abs(G.tempoAnteilFrage(z) - soll) < 1e-9, "das Mittel, nicht die letzte Stelle");
  assert.notEqual(G.tempoAnteilFrage(z), G.tempoAnteil(st.zeiten[n - 1]));
  assert.equal(Math.round(G.tempoAnteilFrage(z) * G.REGELN.tempoMax), G.punkteAufgeteilt(G.ergebnis(st)).tempo, "stimmt mit den Punkten überein");
  // Benennen: die eine Zeit; mit Fehler und aufgelöst nichts
  assert.equal(G.tempoAnteilFrage({ art: "benennen", fehler: 0, aufgeloest: false, zeiten: [4] }), 0.5);
  assert.equal(G.tempoAnteilFrage({ art: "benennen", fehler: 1, aufgeloest: false, zeiten: [] }), 0);
  assert.equal(G.tempoAnteilFrage({ art: "finden", fehler: 0, aufgeloest: true, zeiten: [1, 1] }), 0);
  assert.equal(G.tempoAnteilFrage({ art: "finden", fehler: 0, aufgeloest: false, zeiten: [] }), 0);
});

// ---------------------------------------------------------------- E-29: Aufschlüsselung der Punkte
const frageBenennen = () => G.starteFrage(G.neueFrage({ lage: 2, art: "benennen", zufall: () => 0 }), 0);
const benennenErgebnis = (sek, richtig = true) => { const st = frageBenennen(); G.antworte(st, richtig ? st.frage.ton : (st.frage.ton + 1) % 12, sek); return G.ergebnis(st); };

test("Punkte aufgeteilt: Antwort + Tempo ist genau die Punkte der Frage", () => {
  for (const sek of [0, 1.9, 2, 2.4, 3.1, 3.5, 4.5, 5.99, 6, 9]) {
    const e = benennenErgebnis(sek), t = G.punkteAufgeteilt(e);
    assert.equal(t.antwort, 10, `${sek} s`);
    assert.equal(t.antwort + t.tempo, e.punkte, `${sek} s`);
    assert.equal(t.tempo, Math.round(G.tempoPunkte(sek)), `${sek} s`);
  }
  const falsch = benennenErgebnis(1, false), tf = G.punkteAufgeteilt(falsch);
  assert.deepEqual(tf, { antwort: 6, tempo: 0 }, "Benennen mit Fehler: 6 Punkte, kein Tempo");
});

test("Punkte aufgeteilt: Finden mit Fehltipps und aufgelöst", () => {
  const frage = G.neueFrage({ lage: 2, art: "finden", zufall: () => 0, vorrat: [9] });   // A: drei Stellen in der 2. Lage
  const st = G.starteFrage(frage, 0);
  const falsch = G.stellen(2).find((s) => G.tonAn(s) !== 9);
  G.tippe(st, falsch, 1);                                  // ein Fehltipp
  let t = 1;
  for (const s of frage.stellen) { t += 3; G.tippe(st, s, t); }   // jede Stelle nach 3 s
  const e = G.ergebnis(st), a = G.punkteAufgeteilt(e);
  assert.equal(a.antwort, 6);
  assert.equal(a.antwort + a.tempo, e.punkte);
  assert.ok(a.tempo > 0 && a.tempo <= 5);
  const st2 = G.starteFrage(frage, 0); G.loese(st2);
  assert.deepEqual(G.punkteAufgeteilt(G.ergebnis(st2)), { antwort: 0, tempo: 0 });
});

test("Auswertung der Runde: Antworten und Tempo getrennt, zusammen genau `punkte` – auch mit krummen Zeiten (Rundung)", () => {
  const z = zufall(5);
  for (let lauf = 0; lauf < 200; lauf++) {
    const ergebnisse = [];
    for (let i = 0; i < 10; i++) {
      const art = z() < 0.5 ? "finden" : "benennen", st = G.starteFrage(G.neueFrage({ lage: 5, art, zufall: z }), 0);
      let t = 0;
      if (art === "benennen") { t = z() * 8; G.antworte(st, z() < 0.3 ? (st.frage.ton + 1) % 12 : st.frage.ton, t); }
      else {
        if (z() < 0.3) G.tippe(st, G.stellen(5).find((s) => G.tonAn(s) !== st.frage.ton), 0.5);
        if (z() < 0.15) G.loese(st); else for (const s of st.frage.stellen) { t += z() * 4; G.tippe(st, s, t); }
      }
      ergebnisse.push(G.ergebnis(st));
    }
    const a = G.rundeAuswerten(ergebnisse);
    assert.equal(a.antwortPunkte + a.tempoPunkte, a.punkte, `Lauf ${lauf}`);
    assert.equal(a.antwortHoechstens, 100); assert.equal(a.tempoHoechstens, 50); assert.equal(a.antwortHoechstens + a.tempoHoechstens, a.hoechstens);
    assert.ok(a.tempoPunkte >= 0 && a.tempoPunkte <= 50 && a.antwortPunkte <= 100);
  }
  // das Beispiel des Besitzers: alles richtig, aber nur die Hälfte schnell – 125 von 150
  const langsam = [...Array.from({ length: 5 }, () => benennenErgebnis(1)), ...Array.from({ length: 5 }, () => benennenErgebnis(7))];
  const a = G.rundeAuswerten(langsam);
  assert.equal(a.punkte, 125); assert.equal(a.antwortPunkte, 100); assert.equal(a.tempoPunkte, 25);
});

// ---------------------------------------------------------------- E-30, E-31: Notenkreis
test("Notenkreis: zwölf Plätze wie eine Uhr, C oben, im Uhrzeigersinn Halbton für Halbton", () => {
  assert.deepEqual(G.kreisPlatz(0), { x: 0, y: -1 });      // C oben
  assert.deepEqual(G.kreisPlatz(3), { x: 1, y: 0 });       // Dis/Es rechts (3 Uhr)
  assert.deepEqual(G.kreisPlatz(6), { x: 0, y: 1 });       // Fis/Ges unten
  assert.deepEqual(G.kreisPlatz(9), { x: -1, y: 0 });      // A links
  // E (4) und F (5) liegen als Nachbarn rechts unten, H (11) und C (0) oben links neben dem C
  assert.ok(G.kreisPlatz(4).x > 0 && G.kreisPlatz(5).x > 0 && G.kreisPlatz(11).x < 0);
  // gleiche Abstände: jeder Platz liegt auf dem Einheitskreis und der Winkel wächst um 30° je Halbton
  for (let k = 0; k < 12; k++) {
    const p = G.kreisPlatz(k), q = G.kreisPlatz((k + 1) % 12);
    assert.ok(Math.abs(Math.hypot(p.x, p.y) - 1) < 1e-5);
    assert.ok(Math.abs(Math.hypot(q.x - p.x, q.y - p.y) - 2 * Math.sin(Math.PI / 12)) < 1e-4, `Abstand ${k} → ${k + 1}`);
  }
  // im Uhrzeigersinn: das Kreuzprodukt aufeinanderfolgender Plätze (Bild mit y nach unten) ist positiv
  for (let k = 0; k < 12; k++) { const p = G.kreisPlatz(k), q = G.kreisPlatz((k + 1) % 12); assert.ok(p.x * q.y - p.y * q.x > 0); }
});

test("Einstellung „Antworten“: Kreis ist die Vorgabe, Tasten wählbar, gemerkt; alter Stand ohne das Feld liest sich als Kreis; Unbekanntes wird ersetzt", () => {
  assert.deepEqual(G.ANTWORTEN, ["kreis", "tasten"]);
  assert.equal(G.VORGABE.antworten, "kreis");
  assert.equal(G.leseEinstellung(speicher(), [0]).antworten, "kreis");
  const alt = speicher({ "vk.lagen": JSON.stringify({ v: 1, instrument: "e-bass", lage: 5, aufgabe: "finden", toene: "alle", klang: false, instrumente: { "e-bass": { stellen: { "1.1": [[1, 1]] }, beste: {} } } }) });
  assert.equal(G.leseEinstellung(alt, G.ALLE_LAGEN).antworten, "kreis", "alter Stand ohne Feld");
  assert.equal(G.leseEinstellung(alt, G.ALLE_LAGEN).toene, "alle");
  assert.ok(G.schreibeEinstellung(alt, { antworten: "tasten" }));
  assert.equal(G.leseEinstellung(alt, G.ALLE_LAGEN).antworten, "tasten");
  assert.deepEqual(Object.keys(G.leseStand(alt, "e-bass").stellen), ["1.1"], "der Stand bleibt");
  assert.equal(JSON.parse(alt.m.get("vk.lagen")).instrumente["e-bass"].stellen["1.1"][0][0], 1);
  for (const kaputt of ["rund", 3, null, "", ["kreis"], { a: 1 }]) assert.equal(G.leseEinstellung(speicher({ "vk.lagen": JSON.stringify({ v: 1, antworten: kaputt }) }), [0]).antworten, "kreis");
  // Stand zurücksetzen lässt die Wahl der Antworten in Ruhe
  G.loescheStand(alt, "e-bass");
  assert.equal(G.leseEinstellung(alt, G.ALLE_LAGEN).antworten, "tasten");
  // die Zeile der Einstellungen bleibt, wie sie war (die Wahl der Antworten steht dort nicht)
  assert.equal(G.wahlZeile({ instrument: "gitarre", uke: "hoch", lage: 0, aufgabe: "beides", toene: "stamm", klang: true, antworten: "tasten" }), "Gitarre · 0. Lage · beides · Klang an");
});

// ---------------------------------------------------------------- E-32: keine Frage doppelt
// Eine Runde spielen: n Fragen nacheinander, `schon` wächst mit
function runde({ n = 10, art = "benennen", lage = 5, vorrat = G.STAMMTOENE, lagen = [], seed = 1, stimmung = G.GITARRE, gewicht }) {
  const z = zufall(seed), fragen = [];
  for (let i = 0; i < n; i++) {
    const a = art === "beides" ? (i % 2 ? "benennen" : "finden") : art;
    fragen.push(G.neueFrage({ lage, lagen, art: a, vorrat, zufall: z, schon: fragen, stimmung, gewicht }));
  }
  return fragen;
}
const doppelte = (fragen) => { const n = new Map(); for (const f of fragen) n.set(G.frageKey(f), (n.get(G.frageKey(f)) || 0) + 1); return [...n.values()].filter((c) => c > 1).length; };
const hintereinander = (fragen) => fragen.some((f, i) => i && G.frageKey(f) === G.frageKey(fragen[i - 1]));

test("keine Frage doppelt: Benennen, über viele Zufallsläufe, in jeder Lage und mit beiden Tonvorräten", () => {
  for (const lage of G.ALLE_LAGEN) for (const vorrat of [G.STAMMTOENE, G.ALLE_TOENE]) for (let seed = 1; seed <= 25; seed++) {
    const fragen = runde({ lage, vorrat, seed });
    assert.equal(doppelte(fragen), 0, `Lage ${lage}, Seed ${seed}`);
    assert.equal(fragen.length, 10);
  }
});

test("keine Frage doppelt: auch mit den Gewichten nach Stand (Unsicheres kommt öfter, aber nur einmal)", () => {
  const stand = G.leererStand();
  for (const s of G.stellen(2)) if (G.tonAn(s) === 9) G.lerne(stand, { antworten: [{ stelle: s, richtig: false, zeit: null }] });   // alle A unsicher
  for (let seed = 1; seed <= 40; seed++) {
    assert.equal(doppelte(runde({ lage: 2, seed, gewicht: G.gewichtAus(stand) })), 0, `Seed ${seed}`);
    assert.equal(doppelte(runde({ lage: 2, seed, n: 7, art: "finden", gewicht: G.gewichtAus(stand) })), 0, `Finden (7 Töne), Seed ${seed}`);
  }
});

test("keine Frage doppelt: Finden mit den sieben Stammtönen – die ersten sieben alle verschieden, danach jeder höchstens zweimal, nie zweimal hintereinander", () => {
  for (const lage of G.ALLE_LAGEN) for (let seed = 1; seed <= 25; seed++) {
    const fragen = runde({ lage, art: "finden", seed });
    const toene = G.STAMMTOENE.filter((k) => G.stellenVonTon(lage, k).length > 0);
    const erste = fragen.slice(0, toene.length).map((f) => f.ton);
    assert.equal(new Set(erste).size, erste.length, `Lage ${lage}, Seed ${seed}: ${erste}`);
    assert.ok(!hintereinander(fragen), `Lage ${lage}, Seed ${seed}`);
    const n = new Map(); for (const f of fragen) n.set(f.ton, (n.get(f.ton) || 0) + 1);
    // erst jeder einmal, dann von vorn: die Zahlen weichen um höchstens 1 voneinander ab
    const zahlen = toene.map((k) => n.get(k) || 0);
    assert.ok(Math.max(...zahlen) - Math.min(...zahlen) <= 1, `Lage ${lage}, Seed ${seed}: ${zahlen}`);
  }
});

test("keine Frage doppelt: Finden mit allen zwölf Tönen reicht für 10 Fragen ohne Wiederholung", () => {
  for (const lage of G.ALLE_LAGEN) for (let seed = 1; seed <= 20; seed++) assert.equal(doppelte(runde({ lage, art: "finden", vorrat: G.ALLE_TOENE, seed })), 0, `Lage ${lage}`);
});

test("keine Frage doppelt: Fragen mit dem Namen „Fis“ und „Ges“ sind dieselbe Frage (derselbe Ton in derselben Lage)", () => {
  const a = { art: "finden", lage: 5, ton: 6, name: 0, stellen: G.stellenVonTon(5, 6) }, b = { ...a, name: 1 };
  assert.equal(G.frageKey(a), G.frageKey(b));
  for (let seed = 1; seed <= 30; seed++) {
    const f = G.neueFrage({ lage: 5, art: "finden", vorrat: [6, 7], zufall: zufall(seed), schon: [a] });
    assert.equal(f.ton, 7, "Fis/Ges ist schon dran gewesen, bleibt G");
  }
});

test("keine Frage doppelt: „beides“ (Finden und Benennen im Wechsel), Bass und Ukulele", () => {
  for (const stimmung of [G.GITARRE, G.E_BASS, G.UKE_HOCH, G.UKE_TIEF]) for (let seed = 1; seed <= 25; seed++) {
    const fragen = runde({ art: "beides", lage: 7, seed, stimmung, vorrat: G.ALLE_TOENE });
    assert.equal(doppelte(fragen), 0, `${stimmung.id}, Seed ${seed}`);
    for (let i = 1; i < fragen.length; i++) {   // die alte Regel bleibt: Benennen nicht direkt nach Finden mit demselben Ton und umgekehrt
      if (fragen[i].art !== fragen[i - 1].art) assert.notEqual(fragen[i].ton, fragen[i - 1].ton, `${stimmung.id}, Seed ${seed}, Frage ${i}`);
    }
  }
});

test("keine Frage doppelt: „gemischt“ – dieselbe Stelle in derselben Lage nie zweimal, Wiederholungen erst, wenn alles dran war", () => {
  const lagen = [0, 2, 5, 7];
  for (let seed = 1; seed <= 40; seed++) {
    const fragen = runde({ lage: G.GEMISCHT, lagen, seed, n: 10 });
    assert.equal(doppelte(fragen), 0, `Seed ${seed}`);
    assert.ok(fragen.every((f) => lagen.includes(f.lage)));
  }
  // zwei Lagen mit wenigen Fragen: erst jede Frage einmal (Finden: Töne × Lagen), dann von vorn
  const zwei = [2, 5], moegliche = zwei.reduce((a, l) => a + G.STAMMTOENE.filter((k) => G.stellenVonTon(l, k).length > 0).length, 0);
  for (let seed = 1; seed <= 25; seed++) {
    const fragen = runde({ lage: G.GEMISCHT, lagen: zwei, art: "finden", seed, n: moegliche + 4 });
    assert.equal(doppelte(fragen.slice(0, moegliche)), 0, `Seed ${seed}: die ersten ${moegliche} alle verschieden`);
    assert.ok(!hintereinander(fragen), `Seed ${seed}`);
  }
});

// Die Fragen, die es in einer Wahl überhaupt gibt (Schlüssel), je Aufgabe
const moegliche = (art, lagen, vorrat, stimmung) => lagen.flatMap((l) => (art === "benennen"
  ? G.stellenImVorrat(l, vorrat, stimmung).map((s) => G.frageKey({ art, lage: l, stelle: s }))
  : vorrat.filter((k) => G.stellenVonTon(l, k, stimmung).length > 0).map((k) => G.frageKey({ art, lage: l, ton: k }))));

test("E-32, alle Wahlen: jede Kombination aus Instrument, Lage (0–12, gemischt), Tonvorrat und Aufgabe hat genug verschiedene Fragen – keine Frage doppelt, solange ungefragte da sind, keine öfter als zweimal, nie direkt hintereinander", () => {
  const vorraete = [["stamm", G.STAMMTOENE], ["alle", G.ALLE_TOENE]];
  const lagenWahl = [...G.ALLE_LAGEN.map((l) => [l, [l]]), [G.GEMISCHT, [0, 2, 5, 7]], [G.GEMISCHT, [3]], [G.GEMISCHT, G.ALLE_LAGEN]];
  let kleinste = Infinity, kombinationen = 0;
  for (const stimmung of G.STIMMUNGEN) for (const [lage, lagen] of lagenWahl) for (const [, vorrat] of vorraete) for (const aufgabe of ["finden", "benennen", "beides"]) {
    const arten = aufgabe === "beides" ? ["finden", "benennen"] : [aufgabe];
    // verschiedene Fragen je Aufgabe: bei „beides“ gehören fünf der zehn Fragen zu jeder
    for (const a of arten) {
      const n = new Set(moegliche(a, lagen, vorrat, stimmung)).size, noetig = Math.ceil((aufgabe === "beides" ? 5 : 10) / 2);
      kleinste = Math.min(kleinste, n);
      assert.ok(n >= 5 && n >= noetig, `${stimmung.id}, Lage ${lage}${lagen.length > 1 ? " " + lagen : ""}, ${a}: nur ${n} verschiedene Fragen`);
    }
    kombinationen++;
    for (let seed = 1; seed <= 6; seed++) {
      const z = zufall(seed * 7919 + kombinationen), fragen = [];
      for (let i = 0; i < 10; i++) {
        const art = aufgabe === "beides" ? (i % 2 ? "benennen" : "finden") : aufgabe;
        const alle = new Set(moegliche(art, lagen, vorrat, stimmung));
        const f = G.neueFrage({ lage, lagen: lage === G.GEMISCHT ? lagen : [], art, vorrat, zufall: z, schon: fragen, stimmung });
        const k = G.frageKey(f), davor = fragen.filter((x) => G.frageKey(x) === k).length;
        const ungefragt = [...alle].filter((x) => !fragen.some((y) => G.frageKey(y) === x));
        const wo = `${stimmung.id}, Lage ${lage}, ${aufgabe}, Seed ${seed}, Frage ${i + 1}`;
        assert.ok(alle.has(k), wo);
        if (davor) assert.equal(ungefragt.length, 0, `${wo}: ${k} doppelt, obwohl ${ungefragt.length} noch nicht dran waren`);
        assert.ok(davor <= 1, `${wo}: öfter als zweimal`);
        if (i) assert.notEqual(k, G.frageKey(fragen[i - 1]), `${wo}: direkt hintereinander`);
        fragen.push(f);
      }
    }
  }
  assert.ok(kleinste >= 5, `die wenigsten verschiedenen Fragen einer Wahl: ${kleinste}`);
  assert.equal(kleinste, 6, "am wenigsten haben „Finden“ mit Stammtönen am E-Bass in einigen Lagen: sechs verschiedene Töne (der siebte liegt dort nicht in der Lage)");
});

test("Derselbe Ton darf in der Runde mehrfach vorkommen – es geht nur um die identische Frage: Benennen am anderen Ort, Finden und Benennen, Finden in einer anderen Lage", () => {
  const stelle = G.stellen(5).find((s) => G.tonAn(s) === 9), andere = G.stellen(5).filter((s) => G.tonAn(s) === 9 && !G.gleich(s, stelle))[0];
  const schon = [{ art: "benennen", lage: 5, stelle, ton: 9 }];
  assert.notEqual(G.frageKey(schon[0]), G.frageKey({ art: "benennen", lage: 5, stelle: andere, ton: 9 }), "dasselbe A an einer anderen Stelle ist eine andere Frage");
  assert.notEqual(G.frageKey({ art: "finden", lage: 5, ton: 9 }), G.frageKey({ art: "benennen", lage: 5, stelle, ton: 9 }), "Finden und Benennen sind verschiedene Fragen");
  assert.notEqual(G.frageKey({ art: "finden", lage: 5, ton: 9 }), G.frageKey({ art: "finden", lage: 7, ton: 9 }), "dieselbe Lage gehört zur Frage");
  // mit „A“ als einzigem Ton und einer Stelle schon gefragt: eine andere A-Stelle kommt, solange es sie gibt
  for (let seed = 1; seed <= 20; seed++) {
    const f = G.neueFrage({ lage: 5, art: "benennen", vorrat: [9], zufall: zufall(seed), schon });
    assert.ok(!G.gleich(f.stelle, stelle));
  }
});

test("keine Frage doppelt, solange der Vorrat reicht – danach von vorn, die am seltensten gefragten zuerst (lange Runde, Blitzrunde)", () => {
  // Blitzrunde in der 0. Lage am Bass: 16 Stellen mit Stammton, 40 Fragen
  const vorrat = G.STAMMTOENE, stellen = G.stellenImVorrat(0, vorrat, G.E_BASS);
  for (let seed = 1; seed <= 20; seed++) {
    const fragen = runde({ lage: 0, n: stellen.length * 2 + 3, vorrat, seed, stimmung: G.E_BASS });
    assert.equal(doppelte(fragen.slice(0, stellen.length)), 0, `Seed ${seed}: erst jede Stelle einmal`);
    const n = new Map(); for (const f of fragen) n.set(G.frageKey(f), (n.get(G.frageKey(f)) || 0) + 1);
    assert.ok(Math.max(...n.values()) - Math.min(...n.values()) <= 1, `Seed ${seed}: gleichmäßig verteilt`);
    const zwei = new Map(); for (const f of fragen.slice(0, stellen.length * 2)) zwei.set(G.frageKey(f), (zwei.get(G.frageKey(f)) || 0) + 1);
    assert.equal(zwei.size, stellen.length); assert.ok([...zwei.values()].every((c) => c === 2), `Seed ${seed}: erst alle zweimal, dann die dritte Runde durch den Vorrat`);
    assert.ok(!hintereinander(fragen), `Seed ${seed}: nie dieselbe Frage direkt hintereinander`);
  }
  // nur eine einzige Frage möglich: sie kommt (Wiederholung ist unvermeidbar), die Runde bleibt nicht stehen
  const f1 = G.neueFrage({ lage: 2, art: "finden", vorrat: [9], zufall: () => 0 });
  assert.equal(G.neueFrage({ lage: 2, art: "finden", vorrat: [9], zufall: () => 0, schon: [f1] }).ton, 9);
});

test("neueFrage ohne `schon` verhält sich wie bisher: `letzte` genügt weiter für „nicht direkt hintereinander“", () => {
  const f1 = G.neueFrage({ lage: 2, art: "benennen", zufall: () => 0 });
  for (let seed = 1; seed <= 30; seed++) assert.ok(!G.gleich(G.neueFrage({ lage: 2, art: "benennen", zufall: zufall(seed), letzte: f1 }).stelle, f1.stelle));
});

// ---------------------------------------------------------------- Der Aufbau der Seite aus den Quelltexten
test("Seite Stufe 7: Zeitbonus-Balken, Aufschlüsselung am Ende, Kreis und Tasten in den Einstellungen", () => {
  const h = lies("docs/lagen/index.html"), js = lies("docs/lagen/lagen.js"), css = lies("docs/lagen/lagen.css");
  // Balken mit Beschriftung, nicht in der Blitzrunde, mit title/aria
  assert.match(h, /id="tempo"/); assert.match(h, /Zeitbonus/);
  assert.match(js, /tempoAnteil/);
  assert.match(css, /\.tempo\b/);
  // Aufschlüsselung und Link zum Handbuch (#runde)
  assert.match(h, /id="eTempo"/);
  assert.match(js, /antwortPunkte/); assert.match(js, /tempoPunkte/); assert.match(h, /handbuch\/lagen\.html#runde/);
  assert.match(lies("docs/handbuch/lagen.html"), /id="runde"/);
  // Einstellung „Antworten“: Kreis | Tasten, Kreis zuerst
  assert.match(h, /id="antworten"[^>]*>\s*<button data-v="kreis"[^>]*>Kreis<\/button><button data-v="tasten"[^>]*>Tasten<\/button>/);
  assert.match(js, /cfg\.antworten/); assert.match(js, /kreisPlatz/);
  assert.match(css, /\.tasten\.kreis/);
  // nach der Antwort zeigt der Balken, was die Punkte rechnen (Finden: das Mittel aller Stellen)
  assert.match(js, /G\.tempoAnteilFrage\(/);
  // Handy quer: der Kreis hat eine eigene Spalte ganz im Bild; wo das Bild zu klein ist, zeichnet die Seite die Tasten
  assert.match(css, /\.buehne\.kreis-an\s*\{\s*grid-template-columns/);
  assert.match(js, /const kreisDa = /); assert.match(js, /min-width: 800px\) and \(min-height: 360px/);
});

test("Merkhilfe (E-33): das beschriftete Brett der Lage mit der Zeichenfunktion des Spielbretts, nur im Kasten, nie bei „gemischt“", () => {
  const k = lies("docs/lagen/merkhilfe-kasten.js"), b = lies("docs/lagen/brett.js"), l = lies("docs/lagen/lagen.js");
  assert.match(k, /from "\.\/brett\.js/); assert.match(l, /from "\.\/brett\.js/);   // eine Zeichenfunktion für beide
  assert.match(k, /if \(mh\.dieseLage\)[^]*mh-brett/);                                 // „gemischt“ hat keine dieseLage: kein Brett
  assert.match(b, /merkvz/); assert.match(lies("docs/lagen/lagen.css"), /marke\.merkvz/);
  assert.ok(!/function zeichneBrett[^]*brettSvg/.test(k), "kein zweites Zeichnen im Kasten");
});
