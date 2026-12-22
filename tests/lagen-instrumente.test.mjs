// Lagentrainer, Stufe 5 (E-Bass und Ukulele; Konzept konzept/erledigt/lagentrainer.md, Abschnitt 6a, E-13 bis E-15): die Logik in
// docs/js/griffbrett.js und docs/js/merkhilfe.js ohne Browser mit der Stimmung als Parameter – jede Stelle Bund 0–15 gegen besetzung.toml,
// hohes g und low G verlangen dieselben Stellen, der Stand je Instrument, ein Gitarrenstand aus Stufe 2–4 bleibt erhalten, die Merkhilfe
// sagt für Bass und Ukulele nur, was stimmt – und der Aufbau der Seite (Knöpfe je Instrument, Einstellungen, Adresse).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../docs/js/griffbrett.js";
import * as M from "../docs/js/merkhilfe.js";

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), "..");
const lies = (p) => readFileSync(join(WURZEL, p), "utf8");
const LAGEN = Array.from({ length: G.MAX_LAGE + 1 }, (_, i) => i);
const KETTE = ["C", "Cis", "D", "Dis", "E", "F", "Fis", "G", "Gis", "A", "B", "H"];

// fester Zufall (mulberry32)
function zufall(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// besetzung.toml: die Werte je Instrument (saiten, saitennamen, symbol), ohne TOML-Bibliothek
function besetzung(id) {
  const toml = lies("besetzung.toml");
  const m = new RegExp(`\\[instrument\\.${id}\\]([\\s\\S]*?)(?=\\n\\[|$)`).exec(toml);
  assert.ok(m, `instrument.${id} fehlt in besetzung.toml`);
  const liste = (k) => { const x = new RegExp(`^${k}\\s*=\\s*\\[([^\\]]+)\\]`, "m").exec(m[1]); assert.ok(x, `${id}.${k}`); return x[1].split(",").map((e) => e.trim()); };
  const symbol = /^symbol\s*=\s*"([^"]+)"/m.exec(m[1]);
  return { saiten: liste("saiten").map(Number), namen: liste("saitennamen").map((e) => e.replaceAll('"', "")), symbol: symbol && symbol[1] };
}
const STIMMUNGEN = { "gitarre": G.GITARRE, "e-bass": G.E_BASS, "uke-high": G.UKE_HOCH, "uke-low": G.UKE_TIEF };

// ---------------------------------------------------------------- Stimmungen gegen besetzung.toml
test("die Stimmungen in griffbrett.js stammen aus besetzung.toml: Saiten (MIDI) und Namen von Gitarre, E-Bass und beiden Ukulelen", () => {
  for (const [id, st] of Object.entries(STIMMUNGEN)) {
    const b = besetzung(id);
    assert.equal(st.id, id);
    assert.deepEqual(st.saiten, b.saiten, `${id}: saiten`);
    assert.deepEqual(st.namen, b.namen, `${id}: saitennamen`);
    assert.equal(st.saiten.length, st.namen.length);
  }
  assert.deepEqual(G.E_BASS.saiten, [43, 38, 33, 28]); assert.deepEqual(G.UKE_HOCH.saiten, [69, 64, 60, 67]); assert.deepEqual(G.UKE_TIEF.saiten, [69, 64, 60, 55]);
  assert.deepEqual(G.STIMMUNGEN, [G.GITARRE, G.E_BASS, G.UKE_HOCH, G.UKE_TIEF]);
  assert.deepEqual(G.SAITEN, G.GITARRE.saiten, "die alten Namen gelten weiter");
  assert.deepEqual(G.SAITENNAMEN, G.GITARRE.namen);
});

test("jede Stelle von Bund 0 bis 15 hat für E-Bass und beide Ukulelen den Ton aus besetzung.toml – unabhängig von der Logik abgezählt", () => {
  for (const [id, st] of Object.entries(STIMMUNGEN)) {
    const b = besetzung(id);
    assert.equal(G.alleStellen(st).length, b.saiten.length * (G.MAX_BUND + 1), id);
    for (let saite = 1; saite <= b.saiten.length; saite++) for (let bund = 0; bund <= G.MAX_BUND; bund++) {
      const stelle = { saite, bund };
      assert.equal(G.midiAn(stelle, st), b.saiten[saite - 1] + bund, `${id}: ${G.stellenText(stelle)} MIDI`);
      const leer = KETTE.indexOf(b.namen[saite - 1].toUpperCase());                // die Halbtonkette ab dem Namen der leeren Saite
      assert.equal(G.tonName(G.tonAn(stelle, st)), KETTE[(leer + bund) % 12], `${id}: ${G.stellenText(stelle)}`);
    }
    assert.deepEqual(G.alleStellen(st).map(G.stellenKey).slice(0, 2), ["1.0", "1.1"]);
  }
  // Zahl der Stellen und der Stammton-Stellen je Instrument (Gitarre 96 und 59, vier Saiten 64)
  const zahl = (st, vorrat) => G.alleStellen(st).filter((s) => vorrat.includes(G.tonAn(s, st))).length;
  assert.deepEqual([G.GITARRE, G.E_BASS, G.UKE_HOCH, G.UKE_TIEF].map((st) => [G.alleStellen(st).length, zahl(st, G.STAMMTOENE), zahl(st, G.ALLE_TOENE)]),
    [[96, 59, 96], [64, 39, 64], [64, 38, 64], [64, 38, 64]]);
});

test("Beispiele: E-Bass 3. Saite (A) Bund 7 = E, 4. Saite (E) Bund 5 = A; Ukulele 3. Saite (C) Bund 4 = E, 4. Saite hohes g Bund 0 = G", () => {
  assert.equal(G.tonName(G.tonAn({ saite: 3, bund: 7 }, G.E_BASS)), "E");
  assert.equal(G.tonName(G.tonAn({ saite: 4, bund: 5 }, G.E_BASS)), "A");
  assert.equal(G.tonName(G.tonAn({ saite: 3, bund: 4 }, G.UKE_HOCH)), "E");
  assert.equal(G.tonName(G.tonAn({ saite: 4, bund: 0 }, G.UKE_HOCH)), "G");
  assert.equal(G.frageText(5, { saite: 4, bund: 5 }), "V. Lage · 4. Saite · Bund 5");
  assert.equal(G.saiteName(1, G.E_BASS), "G"); assert.equal(G.saiteName(4, G.E_BASS), "E");
  assert.equal(G.saiteName(4, G.UKE_HOCH), "g"); assert.equal(G.saiteName(4, G.UKE_TIEF), "G");   // „4 · g“ bzw. „4 · G“
  assert.equal(G.saiteName(6), "E", "ohne Stimmung die Gitarre");
});

test("Der E-Bass hat an jeder Stelle denselben Ton wie die vier tiefen Gitarrensaiten, eine Oktave tiefer", () => {
  for (let saite = 1; saite <= 4; saite++) for (let bund = 0; bund <= G.MAX_BUND; bund++) {
    const bass = { saite, bund }, gitarre = { saite: saite + 2, bund };
    assert.equal(G.tonAn(bass, G.E_BASS), G.tonAn(gitarre), `Saite ${saite}, Bund ${bund}`);
    assert.equal(G.midiAn(bass, G.E_BASS), G.midiAn(gitarre) - 12, "eine Oktave tiefer");
  }
});

test("hohes g und low G: an jeder Stelle derselbe Ton – nur die 4. Saite klingt eine Oktave anders, die Stellen jedes Tons in jeder Lage sind dieselben", () => {
  for (let saite = 1; saite <= 4; saite++) for (let bund = 0; bund <= G.MAX_BUND; bund++) {
    const s = { saite, bund };
    assert.equal(G.tonAn(s, G.UKE_HOCH), G.tonAn(s, G.UKE_TIEF), `Saite ${saite}, Bund ${bund}`);
    assert.equal(G.midiAn(s, G.UKE_HOCH) - G.midiAn(s, G.UKE_TIEF), saite === 4 ? 12 : 0, `Klang Saite ${saite}`);
  }
  for (const lage of LAGEN) {
    assert.deepEqual(G.stellen(lage, G.UKE_HOCH), G.stellen(lage, G.UKE_TIEF));
    for (const k of G.ALLE_TOENE) assert.deepEqual(G.stellenVonTon(lage, k, G.UKE_HOCH), G.stellenVonTon(lage, k, G.UKE_TIEF), `${G.lageName(lage)}, Ton ${k}`);
  }
  // „Wo ist ein A?“ verlangt mit beiden Stimmungen dieselben Stellen (auch mit Vorzeichen, beide Namen)
  for (const aufgabe of ["finden"]) for (let seed = 1; seed <= 20; seed++) {
    const f1 = G.neueFrage({ lage: 5, art: aufgabe, vorrat: G.ALLE_TOENE, zufall: zufall(seed), stimmung: G.UKE_HOCH });
    const f2 = G.neueFrage({ lage: 5, art: aufgabe, vorrat: G.ALLE_TOENE, zufall: zufall(seed), stimmung: G.UKE_TIEF });
    assert.deepEqual(f1, f2, `Frage mit Zufall ${seed}`);
  }
  // die Beschriftung der 4. Saite ist der einzige Unterschied im Namen; der Klang geht über die MIDI-Zahl der Stimmung
  assert.deepEqual(G.UKE_HOCH.namen.slice(0, 3), G.UKE_TIEF.namen.slice(0, 3));
  assert.equal(G.stimmungVon("ukulele", "hoch"), G.UKE_HOCH); assert.equal(G.stimmungVon("ukulele", "tief"), G.UKE_TIEF);
  assert.equal(G.stimmungVon("e-bass"), G.E_BASS); assert.equal(G.stimmungVon("gitarre"), G.GITARRE);
  assert.equal(G.stimmungVon(), G.GITARRE); assert.equal(G.stimmungVon("quatsch", "tief"), G.GITARRE);
  assert.equal(G.stimmungVon("ukulele", "quatsch"), G.UKE_HOCH);
});

// ---------------------------------------------------------------- Lagen und Fragen mit vier Saiten
test("vier Saiten: die Lagen 0–12 haben 20 bzw. 16 Stellen, nur die Saiten 1 bis 4; die Gitarre bleibt bei 30 und 24", () => {
  for (const st of [G.E_BASS, G.UKE_HOCH, G.UKE_TIEF]) for (const lage of LAGEN) {
    const l = G.stellen(lage, st);
    assert.equal(l.length, lage === 0 ? 20 : 16, `${st.id} ${G.lageName(lage)}`);
    assert.ok(l.every((s) => s.saite >= 1 && s.saite <= 4));
    assert.ok(!G.inLage(lage, { saite: 5, bund: 3 }, st), "eine 5. Saite gibt es nicht");
  }
  assert.equal(G.stellen(0).length, 30); assert.equal(G.stellen(5).length, 24);
  assert.ok(G.inLage(0, { saite: 5, bund: 3 }), "ohne Stimmung die Gitarre");
});

test("Finden mit vier Saiten: mit vier Saiten fehlen in einer Lage manche Töne – die Frage „Wo ist überall ein X?“ zieht nur Töne, die dort vorkommen", () => {
  for (const st of [G.E_BASS, G.UKE_HOCH, G.UKE_TIEF]) for (const lage of LAGEN) {
    for (let seed = 1; seed <= 15; seed++) {
      const f = G.neueFrage({ lage, art: "finden", vorrat: G.ALLE_TOENE, zufall: zufall(seed), stimmung: st });
      assert.ok(f.stellen.length >= 1, `${st.id} ${G.lageName(lage)}: Frage ohne Stelle`);
      assert.ok(f.stellen.every((s) => G.tonAn(s, st) === f.ton && G.inLage(lage, s, st)));
      assert.deepEqual(f.stellen, G.stellenVonTon(lage, f.ton, st));
    }
  }
});

test("Fragen mit der Stimmung: Benennen zieht nur Stellen der vier Saiten, Finden und Tippen kennen die Stimmung, ein Tipp auf eine 5. Saite zählt nicht", () => {
  const st = G.E_BASS;
  for (let seed = 1; seed <= 40; seed++) {
    const f = G.neueFrage({ lage: seed % 13, art: "benennen", vorrat: G.ALLE_TOENE, zufall: zufall(seed), stimmung: st });
    assert.ok(f.stelle.saite <= 4 && G.inLage(f.lage, f.stelle, st));
    assert.equal(f.ton, G.tonAn(f.stelle, st));
  }
  // eine Runde „Finden“ am Bass spielen: alle Stellen antippen = fertig; der Ton richtet sich nach der Stimmung des Basses, nicht der Gitarre
  const frage = G.neueFrage({ lage: 5, art: "finden", vorrat: G.STAMMTOENE, zufall: zufall(3), stimmung: st });
  const run = G.starteFrage(frage, 0, st);
  assert.deepEqual(G.tippe(run, { saite: 5, bund: 5 }, 1), { art: "nichts" });
  const falsch = G.stellen(5, st).find((s) => G.tonAn(s, st) !== frage.ton);
  assert.equal(G.tippe(run, falsch, 1).art, "falsch");
  for (const s of frage.stellen) G.tippe(run, s, 2);
  assert.ok(run.fertig);
  const e = G.ergebnis(run);
  assert.equal(e.antworten.filter((a) => a.richtig).length, frage.stellen.length);
  // dieselbe Stelle hat an der Gitarre einen anderen Ton – ohne Stimmung rechnet tippe wie bisher mit der Gitarre
  const gitarre = G.starteFrage({ art: "finden", lage: 5, ton: G.tonAn({ saite: 2, bund: 5 }), stellen: [{ saite: 2, bund: 5 }] }, 0);
  assert.equal(G.tippe(gitarre, { saite: 2, bund: 5 }, 1).art, "richtig");
  assert.equal(G.tonAn({ saite: 2, bund: 5 }, G.E_BASS) === G.tonAn({ saite: 2, bund: 5 }), false, "D-Saite des Basses: andere Stelle als H-Saite der Gitarre");
});

test("Runde und Sterne gelten unverändert für die vier Saiten: zehn fehlerfreie Antworten am Bass geben 150 Punkte und ★★★", () => {
  const rz = zufall(11), ergebnisse = [];
  for (let i = 0; i < 10; i++) {
    const f = G.neueFrage({ lage: 7, art: "benennen", vorrat: G.STAMMTOENE, zufall: rz, stimmung: G.E_BASS });
    const st = G.starteFrage(f, 0, G.E_BASS);
    G.antworte(st, f.ton, 1);
    ergebnisse.push(G.ergebnis(st));
  }
  const r = G.rundeAuswerten(ergebnisse);
  assert.equal(r.punkte, 150); assert.equal(r.sterne, 3);
});

// ---------------------------------------------------------------- Stand je Instrument, Zahlen nach Saitenzahl, Abzeichen
const speicher = (start = {}) => { const m = new Map(Object.entries(start)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, m }; };

// Ein echter Stand der Stufe 4, so geschrieben, wie ihn der Stand von main (83cbfaa) hinterlässt: Stellen, Bestwerte, Blitz-Bestwert, Abzeichen
const ALTER_STAND = '{"v":1,"lage":5,"aufgabe":"benennen","toene":"alle","klang":false,"instrumente":{"gitarre":{"stellen":{"3.10":[[1,1.2],[1,1.5],[1,1.1]],"6.5":[[1,2],[1,2.5]],"1.3":[[0,null],[1,4.2]],"5.7":[[0,null]]},"beste":{"5.benennen.alle":{"sterne":2,"punkte":131},"0.beides.stamm":{"sterne":3,"punkte":148}},"blitz":{"0.stamm":23},"abzeichen":{"lage0.stamm":"2026-12-19"}}}}';

test("ein Gitarrenstand aus Stufe 2–4 (mit Blitz-Bestwerten und Abzeichen) bleibt vollständig erhalten und lesbar", () => {
  const sp = speicher({ "vk.lagen": ALTER_STAND });
  // die Einstellungen: ohne Instrument wird es die Gitarre, ohne „uke“ hohes g; alles andere unverändert
  assert.deepEqual(G.leseEinstellung(sp, G.ALLE_LAGEN), { instrument: "gitarre", uke: "hoch", lage: 5, aufgabe: "benennen", toene: "alle", klang: false, antworten: "kreis" });
  const s = G.leseStand(sp, "gitarre");
  assert.deepEqual(s.stellen, { "3.10": [[1, 1.2], [1, 1.5], [1, 1.1]], "6.5": [[1, 2], [1, 2.5]], "1.3": [[0, null], [1, 4.2]], "5.7": [[0, null]] });
  assert.deepEqual(s.beste, { "5.benennen.alle": { sterne: 2, punkte: 131 }, "0.beides.stamm": { sterne: 3, punkte: 148 } });
  assert.deepEqual(s.blitz, { "0.stamm": 23 }); assert.deepEqual(s.abzeichen, { "lage0.stamm": "2026-12-19" });
  assert.deepEqual([G.standAn(s, { saite: 3, bund: 10 }), G.standAn(s, { saite: 6, bund: 5 }), G.standAn(s, { saite: 1, bund: 3 }), G.standAn(s, { saite: 5, bund: 7 })], ["sitzt", "geht", "unsicher", "unsicher"]);
  // ein Wechsel des Instruments und zurück verliert nichts: E-Bass und Ukulele beginnen leer, der Gitarrenstand liegt unberührt daneben
  G.schreibeEinstellung(sp, { instrument: "e-bass" });
  assert.deepEqual(G.leseStand(sp, "e-bass"), G.leererStand());
  assert.deepEqual(G.leseStand(sp, "ukulele"), G.leererStand());
  assert.deepEqual(G.leseStand(sp, "gitarre"), s);
  const bass = G.leseStand(sp, "e-bass");
  G.lerne(bass, { antworten: [{ stelle: { saite: 4, bund: 5 }, richtig: true, zeit: 1.4 }] });
  G.merkeBeste(bass, 0, "finden", "stamm", { sterne: 1, punkte: 70 }); G.merkeBlitz(bass, 0, "stamm", 9);
  G.schreibeStand(sp, bass, "e-bass");
  const roh = JSON.parse(sp.m.get("vk.lagen"));
  assert.deepEqual(roh.instrumente.gitarre, JSON.parse(ALTER_STAND).instrumente.gitarre, "der Gitarrenstand ist Byte für Byte derselbe");
  assert.equal(roh.instrument, "e-bass"); assert.equal(roh.lage, 5);
  assert.deepEqual(roh.instrumente["e-bass"].stellen, { "4.5": [[1, 1.4]] });
  // zurücksetzen löscht nur den Stand des gewählten Instruments
  G.loescheStand(sp, "e-bass");
  assert.deepEqual(G.leseStand(sp, "e-bass"), G.leererStand());
  assert.deepEqual(G.leseStand(sp, "gitarre"), s);
  G.loescheStand(sp, "gitarre");
  assert.deepEqual(G.leseStand(sp, "gitarre"), G.leererStand());
});

test("Einstellungen: Instrument und „hohes g / low G“ werden gemerkt; Unbekanntes wird still durch die Vorgabe ersetzt", () => {
  assert.deepEqual(G.INSTRUMENTE, ["gitarre", "e-bass", "ukulele"]);
  const sp = speicher();
  assert.deepEqual(G.leseEinstellung(sp, G.ALLE_LAGEN), G.leseEinstellung(speicher(), G.ALLE_LAGEN));
  assert.equal(G.leseEinstellung(sp, G.ALLE_LAGEN).instrument, "gitarre"); assert.equal(G.leseEinstellung(sp, G.ALLE_LAGEN).uke, "hoch");
  G.schreibeEinstellung(sp, { instrument: "ukulele", uke: "tief" });
  assert.deepEqual([G.leseEinstellung(sp, G.ALLE_LAGEN).instrument, G.leseEinstellung(sp, G.ALLE_LAGEN).uke], ["ukulele", "tief"]);
  for (const kaputt of ['{"v":1,"instrument":"cello","uke":"mittel"}', '{"v":1,"instrument":7,"uke":null}', '{"v":1,"instrument":"uke-high"}'])
    assert.deepEqual([G.leseEinstellung(speicher({ "vk.lagen": kaputt }), G.ALLE_LAGEN).instrument, G.leseEinstellung(speicher({ "vk.lagen": kaputt }), G.ALLE_LAGEN).uke], ["gitarre", "hoch"], kaputt);
  // der Stand der Ukulele ist ein einziger – hohes g oder low G ändern ihn nicht
  const s = G.leseStand(sp, "ukulele");
  G.lerne(s, { antworten: [{ stelle: { saite: 4, bund: 2 }, richtig: true, zeit: 1.1 }] });
  G.schreibeStand(sp, s, "ukulele");
  G.schreibeEinstellung(sp, { uke: "hoch" });
  assert.deepEqual(G.leseStand(sp, "ukulele").stellen, { "4.2": [[1, 1.1]] });
  assert.equal(Object.keys(JSON.parse(sp.m.get("vk.lagen")).instrumente).join(), "ukulele", "kein eigener Eintrag für hohes g oder low G");
});

test("Zeile der Einstellungen mit dem Instrument: „E-Bass · V. Lage · beides …“, die Ukulele nennt hohes g oder low G", () => {
  const w = { lage: 5, aufgabe: "beides", toene: "stamm", klang: true };
  assert.equal(G.wahlZeile({ ...w, instrument: "e-bass", uke: "hoch" }), "E-Bass · V. Lage · beides · Klang an");
  assert.equal(G.wahlZeile({ ...w, instrument: "gitarre", uke: "hoch" }), "Gitarre · V. Lage · beides · Klang an");
  assert.equal(G.wahlZeile({ ...w, instrument: "ukulele", uke: "hoch" }), "Ukulele (g) · V. Lage · beides · Klang an");
  assert.equal(G.wahlZeile({ ...w, instrument: "ukulele", uke: "tief", toene: "alle" }), "Ukulele (G) · V. Lage · beides · alle zwölf Töne · Klang an");
  assert.equal(G.wahlZeile(w), "V. Lage · beides · Klang an", "ohne Instrument wie bisher");
  assert.equal(G.instrumentText("e-bass", "tief"), "E-Bass", "hohes g / low G nur bei der Ukulele");
});

test("Zahlen nach Saitenzahl: Karte und Kacheln zählen 96 bzw. 64 Stellen (Stammtöne 59, 39 und 38), Abzeichen je Instrument", () => {
  const leer = G.leererStand();
  for (const [st, alle, stamm] of [[G.GITARRE, 96, 59], [G.E_BASS, 64, 39], [G.UKE_HOCH, 64, 38], [G.UKE_TIEF, 64, 38]]) {
    assert.deepEqual(G.zaehle(leer, undefined, G.ALLE_TOENE, st).gesamt, alle, st.id);
    assert.equal(G.zaehle(leer, undefined, G.STAMMTOENE, st).gesamt, stamm, st.id);
    assert.equal(G.sitzenText(G.zaehle(leer, G.alleStellen(st), G.STAMMTOENE, st)), `0 von ${stamm} Stellen sitzen`);
    // „Ganzes Griffbrett“ nennt die Zahl des Instruments, „Vier Lagen“ zählt die überlappenden Stellen einmal
    const brett = G.abzeichenLage(leer, G.ABZEICHEN.find((a) => a.id === "brett"), st);
    assert.equal(brett.was, `Das ganze Griffbrett: alle ${alle} Stellen sitzen.`);
    const vier = (v) => { const gesehen = new Set(); for (const l of G.FOKUS_LAGEN) for (const s of G.stellen(l, st)) if (G.vorratVon(v).includes(G.tonAn(s, st))) gesehen.add(G.stellenKey(s)); return gesehen.size; };
    assert.equal(G.abzeichenLage(leer, G.ABZEICHEN.find((a) => a.id === "vier.stamm"), st).fortschritt, `0 von ${vier("stamm")} sitzen`);
    assert.equal(G.abzeichenLage(leer, G.ABZEICHEN.find((a) => a.id === "vier.alle"), st).fortschritt, `0 von ${vier("alle")} sitzen`);
  }
  assert.deepEqual([42, 66], ["stamm", "alle"].map((v) => G.abzeichenLage(leer, G.ABZEICHEN.find((a) => a.id === `vier.${v}`)).fortschritt.match(/von (\d+)/)[1]).map(Number), "Gitarre wie bisher");
  assert.equal(G.abzeichenLage(leer, G.ABZEICHEN.find((a) => a.id === "vier.stamm"), G.E_BASS).fortschritt, "0 von 28 sitzen");
  assert.equal(G.abzeichenLage(leer, G.ABZEICHEN.find((a) => a.id === "vier.alle"), G.UKE_TIEF).fortschritt, "0 von 44 sitzen");
});

test("Abzeichen am Bass: „0. Lage sitzt“ kommt, wenn alle 12 Stammton-Stellen der 0. Lage des Basses sitzen – und nicht schon mit der Gitarrenliste", () => {
  const stand = G.leererStand(), st = G.E_BASS;
  const sitzt = [[1, 1], [1, 1.2], [1, 1]];
  const stamm0 = G.stellen(0, st).filter((s) => G.STAMMTOENE.includes(G.tonAn(s, st)));
  assert.equal(stamm0.length, 12);
  for (const s of stamm0.slice(0, 11)) stand.stellen[G.stellenKey(s)] = sitzt;
  assert.deepEqual(G.pruefeAbzeichen(stand, "2026-12-21", st), []);
  stand.stellen[G.stellenKey(stamm0[11])] = sitzt;
  assert.deepEqual(G.pruefeAbzeichen(stand, "2026-12-21", st), ["lage0.stamm"]);
  // mit den 18 Stammton-Stellen der Gitarre in der 0. Lage hätte der Bass sie nie erreicht: die Gitarre zählt mit ihrer eigenen Stimmung
  assert.equal(G.zaehle(G.leererStand(), G.stellen(0), G.STAMMTOENE).gesamt, 18);
});

// ---------------------------------------------------------------- Merkhilfe aus der Stimmung gerechnet
test("Merkhilfe: jeder Tonname jeder Zeile ist der Ton an dieser Stelle – für E-Bass und beide Ukulelen in den Lagen 0–12, vier Töne von der 4. zur 1. Saite", () => {
  for (const st of [G.E_BASS, G.UKE_HOCH, G.UKE_TIEF]) for (const lage of LAGEN) {
    const mh = M.merkhilfe(lage, st);
    assert.equal(mh.dieseLage.hinweis, "Töne von der 4. zur 1. Saite");
    assert.ok(mh.dieseLage.zeilen.length >= 1);
    for (const z of mh.dieseLage.zeilen) {
      assert.equal(z.toene.length, 4, `${st.id} ${G.lageName(lage)} Bund ${z.bund}`);
      z.toene.forEach((t, i) => {
        const stelle = { saite: 4 - i, bund: z.bund };
        assert.equal(t.ton, G.tonAn(stelle, st));
        assert.equal(t.name, KETTE[(KETTE.indexOf(st.namen[stelle.saite - 1].toUpperCase()) + stelle.bund) % 12], `${st.id} ${G.stellenText(stelle)}`);
      });
    }
    const { von, bis, leer } = G.lageBuende(lage);
    for (const z of mh.dieseLage.zeilen) assert.ok(z.bund >= (leer ? 0 : von) && z.bund <= bis);
  }
});

test("Merkhilfe, leere Saiten (E-28): je Instrument sein Merksatz – Gitarre „Eine Alte Dame …“, Bass „Eddie Ate Dynamite, Good-Bye“, Ukulele „My Dog Has Fleas“", () => {
  const text = (st) => M.zeileText(M.merkhilfe(0, st).dieseLage.zeilen[0]);
  assert.equal(text(G.E_BASS), "Leere Saiten (4. → 1.): E · A · D · G – „Eddie Ate Dynamite, Good-Bye“.");
  assert.equal(text(G.UKE_HOCH), "Leere Saiten (4. → 1.): G · C · E · A – „My Dog Has Fleas“ (die Stimm-Melodie: g C E A).");
  assert.equal(text(G.UKE_TIEF), "Leere Saiten (4. → 1.): G · C · E · A – „My Dog Has Fleas“ (die Stimm-Melodie: G C E A).");
  assert.ok(text(G.GITARRE).includes(`„${M.MERKSATZ}“`)); assert.ok(M.zeileText(M.merkhilfe(0).dieseLage.zeilen[0]).includes(M.MERKSATZ));
  // Bass: die Anfangsbuchstaben der Wörter (mit Bindestrich als Wortteil) sind die leeren Saiten, 4. → 1. Saite
  const woerter = M.MERKSATZ_BASS.split(/[ -]/);
  assert.deepEqual([woerter[0], woerter[1], woerter[2], woerter[3]].map((w) => w[0]), M.merkhilfe(0, G.E_BASS).dieseLage.zeilen[0].toene.map((t) => t.name));
  // Ukulele: die Melodie g C E A – die leeren Saiten 4. → 1. in dieser Reihenfolge; die Anfangsbuchstaben des Satzes (M D H F) sind es nicht
  assert.deepEqual(M.merkhilfe(0, G.UKE_HOCH).dieseLage.zeilen[0].toene.map((t) => t.name), ["G", "C", "E", "A"]);
  // der Merksatz der Gitarre steht nirgends bei Bass und Ukulele, und die Sätze von Bass und Ukulele nirgends bei der Gitarre
  for (const st of [G.E_BASS, G.UKE_HOCH, G.UKE_TIEF]) for (const lage of [...LAGEN, G.GEMISCHT]) {
    const alles = JSON.stringify(M.merkhilfe(lage, st));
    assert.ok(!alles.includes("Alte Dame") && !alles.includes("Einkaufen"), `${st.id} ${G.lageName(lage)}: kein Merksatz der Gitarre`);
  }
  for (const lage of [...LAGEN, G.GEMISCHT]) { const alles = JSON.stringify(M.merkhilfe(lage, G.GITARRE)); assert.ok(!alles.includes("Eddie") && !alles.includes("Fleas")); }
});

test("Bass: alle Saiten fünf Bünde auseinander – „Bund 5 = die nächste leere Saite“ gilt an jeder Saite, keine Ausnahme im Text", () => {
  assert.deepEqual(M.verschobeneSaiten(G.E_BASS), []);
  const z = M.merkhilfe(5, G.E_BASS).dieseLage.zeilen[0];
  for (const t of z.toene) if (t.saite > 1) assert.equal(t.ton, G.tonAn({ saite: t.saite - 1, bund: 0 }, G.E_BASS), `${t.saite}. Saite`);
  const text = M.zeileText(z);
  assert.ok(!/schon auf Bund/.test(text), "keine Ausnahme");
  // die dünnste Saite hat keine nächste: der Text sagt es, statt ein C als leere Saite auszugeben
  assert.equal(text, "Bund 5 = die nächste leere Saite: A · D · G · C. Auf der G-Saite gibt es keine dünnere – dort liegt auf Bund 5 das C.");
  assert.ok(!G.E_BASS.saiten.some((m) => G.klasse(m) === G.tonAn({ saite: 1, bund: 5 }, G.E_BASS)), "C ist keine leere Saite des Basses");
  assert.deepEqual(M.merkhilfe(2, G.E_BASS).dieseLage.zeilen.map(M.zeileText), [
    "Bund 2 = ein Ganzton über der leeren Saite: Fis · H · E · A.",
    "Bund 5 = die nächste leere Saite: A · D · G · C. Auf der G-Saite gibt es keine dünnere – dort liegt auf Bund 5 das C.",
  ]);
});

test("Ukulele: zwischen C- und E-Saite ist Bund 4 die Ausnahme, bei hohem g wie bei low G; „Bund 5 = die nächste leere Saite“ an den übrigen", () => {
  for (const st of [G.UKE_HOCH, G.UKE_TIEF]) {
    assert.deepEqual(M.verschobeneSaiten(st), [{ tief: 3, duenn: 2, bund: 4 }], st.id);
    const z = M.merkhilfe(5, st).dieseLage.zeilen[0];
    for (const t of z.toene) {
      if (t.saite === 1) continue;                                    // die dünnste Saite hat keine nächste
      const naechste = G.tonAn({ saite: t.saite - 1, bund: 0 }, st);
      if (t.saite === 3) { assert.notEqual(t.ton, naechste); assert.equal(G.tonAn({ saite: 3, bund: 4 }, st), naechste, "C-Saite: das E liegt auf Bund 4"); }
      else assert.equal(t.ton, naechste, `${st.id} ${t.saite}. Saite`);
    }
    assert.equal(M.zeileText(z), "Bund 5 = die nächste leere Saite: C · F · A · D. Auf der C-Saite liegt das E schon auf Bund 4 – außerhalb der Lage. Auf der A-Saite gibt es keine dünnere – dort liegt auf Bund 5 das D.", st.id);
    // II. Lage: Bund 4 liegt in der Lage – kein „außerhalb“
    assert.equal(M.zeileText(M.merkhilfe(2, st).dieseLage.zeilen[1]), "Bund 5 = die nächste leere Saite: C · F · A · D. Auf der C-Saite liegt das E schon auf Bund 4. Auf der A-Saite gibt es keine dünnere – dort liegt auf Bund 5 das D.");
  }
});

test("Oktav-Regel: bei Bass und low G in jeder Lage 0–12 nur Stellen mit demselben Ton eine Oktave höher; bei hohem g gilt sie nur von der C-Saite aus", () => {
  const pruefe = (st, erwartung) => {
    const schritte = M.oktavSchritte(st);
    assert.deepEqual(schritte, erwartung, st.id);
    let geprueft = 0;
    for (const lage of LAGEN) for (const s of G.stellen(lage, st)) for (const r of schritte) {
      if (s.saite === r.von) {
        const ziel = { saite: r.nach, bund: s.bund + r.bunde };
        assert.equal(G.tonAn(ziel, st), G.tonAn(s, st), `${st.id} ${G.lageName(lage)} ${G.stellenText(s)} → ${G.stellenText(ziel)}`);
        assert.equal(G.midiAn(ziel, st), G.midiAn(s, st) + 12, "wirklich eine Oktave höher");
        assert.ok(ziel.bund - s.bund <= 3, "passt in den Ausschnitt einer Lage");
        geprueft++;
      }
    }
    assert.ok(geprueft > 20, `${st.id}: nur ${geprueft} Stellen geprüft`);
  };
  pruefe(G.E_BASS, [{ von: 4, nach: 2, bunde: 2 }, { von: 3, nach: 1, bunde: 2 }]);
  pruefe(G.UKE_TIEF, [{ von: 4, nach: 2, bunde: 3 }, { von: 3, nach: 1, bunde: 3 }]);
  pruefe(G.UKE_HOCH, [{ von: 3, nach: 1, bunde: 3 }]);
  // warum bei hohem g die g-Saite fehlt: von ihr aus läge die Zielstelle 15 Bünde weiter, und sie klänge nicht eine Oktave höher, sondern gleich hoch
  assert.deepEqual(M.alleOktavSchritte(G.UKE_HOCH)[0], { von: 4, nach: 2, bunde: 15 });
  assert.equal(G.midiAn({ saite: 2, bund: 3 }, G.UKE_HOCH), G.midiAn({ saite: 4, bund: 0 }, G.UKE_HOCH), "die 4. Saite des hohen g klingt wie Bund 3 der 2. Saite");
  // Text
  const regel = (st) => M.regelnJedeLage(st).find((r) => r.kopf === "Oktave").text;
  assert.equal(regel(G.E_BASS), "zwei Saiten dünner, zwei Bünde weiter.");
  assert.equal(regel(G.UKE_TIEF), "zwei Saiten dünner, drei Bünde weiter.");
  assert.equal(regel(G.UKE_HOCH), "von der C-Saite aus zwei Saiten dünner, drei Bünde weiter.");
  assert.equal(regel(G.GITARRE), "zwei Saiten dünner, zwei Bünde weiter – von der D- und G-Saite aus drei Bünde (die H-Saite ist einen Halbton „verschoben“).", "die Gitarre wie bisher");
});

test("„1. und 6. Saite heißen gleich“ entfällt bei Bass und Ukulele (die Regel stimmt dort nicht); die Halbton-Regel bleibt", () => {
  for (const st of [G.E_BASS, G.UKE_HOCH, G.UKE_TIEF]) {
    assert.ok(!M.ersteLetzteGleich(st), st.id);
    assert.deepEqual(M.regelnJedeLage(st).map((r) => r.kopf), ["Oktave", "Halbtöne"], st.id);
    for (const lage of LAGEN) assert.deepEqual(M.merkhilfe(lage, st).jedeLage.regeln, M.regelnJedeLage(st));
    assert.deepEqual(M.merkhilfe(G.GEMISCHT, st).jedeLage.regeln, M.regelnJedeLage(st));
    assert.equal(M.regelnJedeLage(st).at(-1).text, "Nur E–F und H–C liegen einen Bund auseinander, alle anderen benachbarten Stammtöne zwei.");
  }
  assert.deepEqual(M.regelnJedeLage().map((r) => r.kopf), ["Oktave", "1. und 6. Saite", "Halbtöne"], "die Gitarre wie bisher");
});

test("Anker je Lage: dieselbe Regel wie bei der Gitarre, mit den Tönen des Instruments – ein Bund mit lauter Stammtönen, sonst der mit den meisten", () => {
  for (const st of [G.E_BASS, G.UKE_HOCH, G.UKE_TIEF]) for (const lage of LAGEN) {
    const { von, bis, leer } = G.lageBuende(lage), a = M.ankerBund(lage, st);
    assert.ok(a >= (leer ? 0 : von) && a <= bis, `${st.id} ${G.lageName(lage)}`);
    const stamm = (b) => M.toeneAmBund(b, st).filter((t) => G.istStammton(t.ton)).length;
    const vollBuende = [0, 5, 10, 12].filter((b) => b >= (leer ? 0 : von) && b <= bis && stamm(b) === 4);
    if (vollBuende.length) assert.equal(a, vollBuende[0], `${st.id} ${G.lageName(lage)}: ein Bund mit lauter Stammtönen ist der Anker`);
    else for (let b = leer ? 0 : von; b <= bis; b++) assert.ok(stamm(b) <= stamm(a), `${st.id} ${G.lageName(lage)}: Bund ${b} hat mehr Stammtöne als der Anker ${a}`);
  }
  assert.equal(M.zeileText(M.merkhilfe(12, G.E_BASS).dieseLage.zeilen[0]), "Wie die 0. Lage, eine Oktave höher – Bund 12 = leere Saite: E · A · D · G.");
  assert.equal(M.zeileText(M.merkhilfe(7, G.UKE_HOCH).dieseLage.zeilen[0]), "Bund 7: D · G · H · E.");   // g + 7 = D, C + 7 = G, E + 7 = H, A + 7 = E
  assert.equal(M.zeileText(M.merkhilfe(7, G.E_BASS).dieseLage.zeilen[0]), "Bund 7: H · E · A · D.");
});

// ---------------------------------------------------------------- Aufbau der Seite
test("Startseite (E-13): der Block „Lagentrainer“ hat je Instrument einen Knopf, Symbole wie in besetzung.toml, die Seite öffnet mit diesem Instrument", () => {
  const h = lies("docs/index.html").replace(/<!--[\s\S]*?-->/g, "");
  const b = /<section class="song lagentrainer"[^>]*>([\s\S]*?)<\/section>/.exec(h)[1];
  const knoepfe = [...b.matchAll(/<a class="btn primary" href="lagen\/\?instrument=([a-z-]+)">(\S+) ([^<]+)<\/a>/g)].map((m) => ({ instrument: m[1], symbol: m[2], text: m[3] }));
  assert.deepEqual(knoepfe.map((k) => k.instrument), G.INSTRUMENTE, "Gitarre · E-Bass · Ukulele");
  assert.deepEqual(knoepfe.map((k) => k.text), G.INSTRUMENTE.map((i) => G.INSTRUMENT_NAMEN[i]));
  assert.deepEqual(knoepfe.map((k) => k.symbol), [besetzung("gitarre").symbol, besetzung("e-bass").symbol, besetzung("uke-high").symbol]);
  assert.equal(besetzung("uke-high").symbol, besetzung("uke-low").symbol, "eine Ukulele, ein Symbol");
  assert.match(b, /Gitarre, E-Bass und Ukulele/);
});

test("Seite: das Instrument ist in den Einstellungen wählbar, „hohes g / low G“ nur bei der Ukulele; die Adresse (?instrument=) wählt das Instrument", () => {
  const h = lies("docs/lagen/index.html"), js = lies("docs/lagen/lagen.js");
  assert.match(h, /<div class="feld"><span>Instrument<\/span><div class="seg" id="instrument"[^>]*>\s*<button data-v="gitarre"[^>]*>Gitarre<\/button><button data-v="e-bass"[^>]*>E-Bass<\/button><button data-v="ukulele"[^>]*>Ukulele<\/button>/);
  assert.match(h, /id="ukeFeld" hidden>.*<button data-v="hoch"[^>]*>hohes g<\/button><button data-v="tief"[^>]*>low G<\/button>/s);
  assert.ok(h.indexOf('id="instrument"') < h.indexOf('id="lage"'), "das Instrument steht vor der Lage");
  assert.match(h, /<p id="rueckfrageText">/);
  // die Wahl steht in der Zeile, kommt aus der Adresse und wird gemerkt
  assert.match(js, /adresse\.searchParams\.get\("instrument"\)/);
  // der Parameter wird nach dem Auswerten aus der Adresse genommen: ein Neuladen gilt dem gemerkten Instrument
  assert.match(js, /adresse\.searchParams\.delete\("instrument"\);\s*try \{ history\.replaceState\(/);
  assert.match(js, /G\.INSTRUMENTE\.includes\(wunsch\) && wunsch !== cfg\.instrument\) merke\(\{ instrument: wunsch \}\)/);
  assert.match(js, /G\.stimmungVon\(cfg\.instrument, cfg\.uke\)/);
  assert.match(js, /\$\("ukeFeld"\)\.hidden = cfg\.instrument !== "ukulele"/);
  assert.match(js, /function waehleInstrument\(/);
  assert.match(js, /\$\("instrument"\)\.addEventListener\("click"/); assert.match(js, /\$\("uke"\)\.addEventListener\("click"/);
  // der Wechsel liest den Stand des neuen Instruments und fängt mit dem Startbild an; hohes g / low G lässt den Stand stehen
  const w = js.slice(js.indexOf("function waehleInstrument"), js.indexOf("// Eine andere Wahl der Lage"));
  assert.match(w, /anderes = instrument !== cfg\.instrument/); assert.match(w, /if \(anderes\) \{ stand = G\.leseStand\(speicher, cfg\.instrument\)/); assert.match(w, /bereitStellen\(\)/);
});

test("Seite: Stimmung in jedem Aufruf der Logik – Fragen, Stellen, Abzeichen, Karte, Beschriftung der Saiten, Klang in der Lage des Instruments", () => {
  const js = lies("docs/lagen/lagen.js");
  assert.match(js, /stimmung: R\.stimmung \}\);\n  R\.gefragt\.push\(frage\);[^\n]*\n  R\.st = G\.starteFrage\(frage, sek\(\), R\.stimmung\)/);
  assert.match(js, /G\.midiAn\(stelle, stimmung\(\)\)/, "der Klang kommt aus der Stimmung des Instruments");
  assert.match(js, /cfg\.instrument === "e-bass" \? "bass" : "pluck"/);
  assert.match(js, /G\.saiteName\(saite, stim\)/, "„4 · g“ bzw. „4 · G“");
  assert.match(js, /G\.zaehle\(stand, G\.stellen\(lage, stim\), toene, stim\)/); assert.match(js, /G\.zaehle\(stand, G\.alleStellen\(stim\), toene, stim\)/);
  assert.match(js, /G\.abzeichenLage\(stand, a, stimmung\(\)\)/);
  assert.ok(!/\b6 \* ZEILE|\b6 \* zeile|saite <= 6/.test(js), "die Zahl der Saiten steht nirgends fest im Seitentext");
  assert.ok(!/G\.tonAn\([^,()]*\)/.test(js.replace(/G\.tonAn\(s, R\.stimmung\)/g, "")), "kein Ton ohne Stimmung");
  assert.ok(!/G\.stellen\([a-z]+\)/.test(js) && !/G\.alleStellen\(\)/.test(js), "keine Stellen ohne Stimmung");
});

test("Merkhilfe: der Kasten bekommt die Stimmung des Instruments und zeichnet bei einem Wechsel neu", () => {
  const k = lies("docs/lagen/merkhilfe-kasten.js");
  assert.match(k, /zeigen\(phase, lage, doppelt = false, stimmung\)/);
  assert.match(k, /M\.kasten\(phase, lage, stimmung\)/);
  assert.match(k, /\$\{lage\}\|\$\{doppelt\}\|\$\{stimmung \? stimmung\.id : ""\}/);
});

test("Wechselt jemand in „Lagen“, „Griffbrett“ oder „Abzeichen“ in den Einstellungen das Instrument oder die Lage, bleibt der Kasten dort versteckt", () => {
  const js = lies("docs/lagen/lagen.js");
  const bereit = /function bereitStellen\(\) \{[\s\S]*?\n\}\n/.exec(js)[0];
  assert.match(bereit, /if \(ansicht !== "ueben"\) merkhilfe\.zeigen\("ansicht", R\.lage, doppelt\(\), R\.stimmung\);/);
  assert.equal(M.erreichbar("ansicht"), false);
});

test("Griffbrett: aufgeklappte Einstellungen und Merkhilfe zählen bei der Zeilenhöhe nicht – bei offenem Kasten darf die Seite scrollen, das Brett bleibt hoch", () => {
  const js = lies("docs/lagen/lagen.js");
  const f = js.slice(js.indexOf("const zeilenHoehe"), js.indexOf("const ohneTippen"));
  assert.match(f, /\[\$\("wahl"\), \$\("merkhilfe"\)\]\.reduce\(/);
  assert.match(f, /d\.open && !d\.hidden/);
  assert.match(f, /const oben = \$\("brett"\)\.getBoundingClientRect\(\)\.top - offen;/);
});

test("Adresse: ?instrument= wird gemerkt und danach aus der Adresse genommen; ein ungültiger Wert ändert nichts", () => {
  const js = lies("docs/lagen/lagen.js");
  const b = js.slice(js.indexOf("// Die Knöpfe der Startseite öffnen"), js.indexOf("// Die Stimmung des gewählten Instruments"));
  assert.match(b, /if \(G\.INSTRUMENTE\.includes\(wunsch\) && wunsch !== cfg\.instrument\) merke\(\{ instrument: wunsch \}\);\s*adresse\.searchParams\.delete\("instrument"\);/);
  assert.match(b, /history\.replaceState\(/);
  // nachgespielt: gültig → gemerkt, ungültig → bleibt, in beiden Fällen ist der Parameter weg
  for (const [wunsch, vorher, nachher] of [["e-bass", "gitarre", "e-bass"], ["banjo", "ukulele", "ukulele"], ["ukulele", "ukulele", "ukulele"]]) {
    const cfg = { instrument: vorher };
    const url = new URL(`https://x.test/lagen/?instrument=${wunsch}&a=1`);
    if (G.INSTRUMENTE.includes(wunsch) && wunsch !== cfg.instrument) cfg.instrument = wunsch;
    url.searchParams.delete("instrument");
    assert.equal(cfg.instrument, nachher); assert.equal(url.search, "?a=1");
  }
});
