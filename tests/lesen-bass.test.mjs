// Notenlesetrainer, Stufe 6 (Konzept konzept/erledigt/notenlesen.md, Abschnitt 10): der Bassschlüssel – Plätze, Bereiche, je Schlüssel eigener Stand,
// Speicher (Version 1 bis 3 bleiben lesbar, Version 4), Medaillen, Adresse „?schluessel=bass“ und Merkhilfe
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as N from "../docs/js/notenlesen.js";
import * as A from "../docs/js/abzeichen.js";

function speicher(start = {}) {
  const m = new Map(Object.entries(start).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, m };
}
const T0 = new Date(2026, 11, 22, 18, 3, 12), Z0 = "2026-12-22T18:03:12";
const bass = (vorzeichen, bereich) => ({ vorzeichen, bereich, schluessel: "bass" });
const violin = (vorzeichen, bereich) => ({ vorzeichen, bereich });
const lesen = (sp) => JSON.parse(sp.getItem("vk.lesen"));
const antworten = (n, richtig = 20, sek = 1) => Array.from({ length: 20 }, (_, i) => ({ note: n, richtig: i < richtig, punkte: i < richtig ? 15 : 0, sek }));
function runde(stand, satz, richtig = 20) {
  const a = N.rundeAuswerten(antworten(N.tonvorrat(satz)[0], richtig));
  return { a, m: N.merkeRunde(stand, satz, a, Z0) };
}

// ---------------------------------------------------------------- Plätze (Handtabelle)
// [Platz, Name in der Zählung nach Helmholtz, MIDI, Hilfslinien: Zahl und Richtung]; Platz 0 = unterste Linie (großes G), 8 = oberste Linie (a)
const BASS_TABELLE = [
  [-4, "C", 36, 2, -1], [-3, "D", 38, 1, -1], [-2, "E", 40, 1, -1], [-1, "F", 41, 0, 0], [0, "G", 43, 0, 0], [1, "A", 45, 0, 0], [2, "H", 47, 0, 0],
  [3, "c", 48, 0, 0], [4, "d", 50, 0, 0], [5, "e", 52, 0, 0], [6, "f", 53, 0, 0], [7, "g", 55, 0, 0], [8, "a", 57, 0, 0], [9, "h", 59, 0, 0],
  [10, "c'", 60, 1, 1], [11, "d'", 62, 1, 1], [12, "e'", 64, 2, 1], [13, "f'", 65, 2, 1], [14, "g'", 67, 3, 1], [15, "a'", 69, 3, 1], [16, "h'", 71, 4, 1], [17, "c''", 72, 4, 1],
];
const KREUZ_ID = { C: "Cis", D: "Dis", F: "Fis", G: "Gis", A: "Ais" }, B_ID = { D: "Des", E: "Es", G: "Ges", A: "As", H: "B" };
const mitVz = (id, namen, vz) => { const n = namen[id[0].toUpperCase()]; if (!n) return null; return id[0] === id[0].toUpperCase() ? n : n.toLowerCase() + id.slice(1); };

test("Bass: Handtabelle – C auf der zweiten Hilfslinie unten, G H d f a auf den Linien, c' auf der ersten Hilfslinie oben, c'' über der vierten; jede Note auch mit Kreuz und B", () => {
  for (const [platz, id, midi, hl, richtung] of BASS_TABELLE) {
    const n = N.note(platz, 0, "bass");
    assert.equal(n.id, id); assert.equal(n.midi, midi, id); assert.equal(n.platz, platz); assert.equal(n.schluessel, "bass");
    assert.deepEqual(n.hilfslinien, { n: hl, richtung }, id);
    assert.equal(N.platzVonMidi(midi, "bass"), platz, id);
    for (const [vz, namen] of [[1, KREUZ_ID], [-1, B_ID]]) {
      const soll = mitVz(id, namen, vz);
      if (soll === null) { assert.throws(() => N.note(platz, vz, "bass"), undefined, `${id} ${vz}`); continue; }
      const v = N.note(platz, vz, "bass");
      assert.equal(v.id, soll); assert.equal(v.midi, midi + vz, soll); assert.equal(v.platz, platz, soll); assert.equal(v.schluessel, "bass");
      assert.deepEqual(v.hilfslinien, { n: hl, richtung }, soll);
    }
  }
  assert.deepEqual(N.LINIEN_PLAETZE.map((p) => N.note(p, 0, "bass").name), ["G", "H", "D", "F", "A"]);
  assert.deepEqual(N.ZWISCHENRAUM_PLAETZE.map((p) => N.note(p, 0, "bass").name), ["A", "C", "E", "G"]);
  // der Violinschlüssel bleibt, wie er war: ohne Feld
  assert.equal("schluessel" in N.note(0), false);
});

test("Bass: je Bereich so viele Noten wie im Violinschlüssel, Kernoktave c bis c', dann darüber c'', darunter C", () => {
  const GRENZEN = { kern: [48, 60], darueber: [48, 72], darunter: [36, 60], alle: [36, 72] };
  const ZAHL = { ohne: [8, 15, 15, 22], kreuz: [5, 10, 10, 15], b: [5, 10, 10, 15], gemischt: [18, 35, 35, 52] };
  N.BEREICHE.forEach((bereich, i) => {
    assert.deepEqual(N.bereichMidi(bereich, "bass"), GRENZEN[bereich], bereich);
    for (const vorzeichen of N.VORZEICHEN) {
      const v = N.tonvorrat(bass(vorzeichen, bereich));
      assert.equal(v.length, ZAHL[vorzeichen][i], `${vorzeichen} ${bereich}`);
      assert.equal(v.length, N.tonvorrat(violin(vorzeichen, bereich)).length, `wie im Violinschlüssel: ${vorzeichen} ${bereich}`);
      for (const n of v) { assert.equal(n.schluessel, "bass"); assert.ok(n.midi >= GRENZEN[bereich][0] && n.midi <= GRENZEN[bereich][1], n.id); }
    }
  });
  assert.equal(N.karteNoten("bass").reduce((a, z) => a + z.noten.length, 0), 52);
});

test("Bass: Lernrunde und Challenge ziehen Bassnoten", () => {
  let x = 7;
  const zufall = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
  const satz = bass("gemischt", "alle");
  for (const n of N.ziehen({ satz, zufall })) { assert.equal(n.schluessel, "bass"); assert.ok(n.midi >= 36 && n.midi <= 72, n.id); }
  const z = N.neueChallenge({ satz, zufall });
  for (const n of z.noten) assert.equal(n.schluessel, "bass");
});

// ---------------------------------------------------------------- je Schlüssel eigener Stand
test("Bass: Freischalten, Ränge, Bestwert und Stand je Note gelten je Schlüssel für sich", () => {
  const stand = N.leerStand();
  for (const vz of N.VORZEICHEN) assert.ok(N.offen(stand, bass(vz, "kern")) && !N.offen(stand, bass(vz, "darueber")), vz);
  const { m } = runde(stand, bass("ohne", "kern"), 13);
  assert.deepEqual(m.geoeffnet, bass("ohne", "darueber"));
  assert.ok(N.offen(stand, bass("ohne", "darueber")));
  assert.ok(!N.offen(stand, violin("ohne", "darueber")), "Bronze im Bass öffnet im Violinschlüssel nichts");
  assert.ok(!N.offen(stand, bass("kreuz", "darueber")));
  assert.equal(N.rangVon(stand, bass("ohne", "kern")), "bronze"); assert.equal(N.rangVon(stand, violin("ohne", "kern")), null);
  runde(stand, violin("kreuz", "kern"), 20);
  assert.equal(N.rangVon(stand, bass("kreuz", "kern")), null);
  N.merkeChallenge(stand, bass("ohne", "kern"), { noten: 12, npm: 40 }, Z0);
  assert.equal(N.satzStand(stand, bass("ohne", "kern")).challenge.noten, 12);
  assert.equal(N.satzStand(stand, violin("ohne", "kern")).challenge, undefined);
  // c' im Bassschlüssel ist eine andere Leseaufgabe als c' im Violinschlüssel
  const cb = N.note(10, 0, "bass"), cv = N.note(-2);
  assert.equal(cb.id, cv.id);
  N.lerne(stand, [{ note: cb, richtig: false, sek: 1 }]);
  assert.equal(N.standAn(stand, cb), "unsicher"); assert.equal(N.standAn(stand, cv), "neu");
  assert.equal(N.zaehleStand(stand).je.unsicher, 0);
  assert.equal(N.zaehleStand(stand, N.karteNoten("bass").flatMap((z) => z.noten)).je.unsicher, 1);
  // „Nächstes Set“ bleibt im gewählten Schlüssel
  assert.deepEqual(N.naechstesSatz(stand, bass("ohne", "kern")), bass("kreuz", "kern"));
  assert.equal(N.naechstesSatz(stand, violin("ohne", "kern")).schluessel, undefined);
});

test("Bass: „Stand zurücksetzen“ löscht nur den gewählten Schlüssel", () => {
  const stand = N.leerStand();
  for (const s of [violin("ohne", "kern"), bass("ohne", "kern")]) { runde(stand, s); N.merkeChallenge(stand, s, { noten: 5, npm: 40 }, Z0); N.lerne(stand, antworten(N.tonvorrat(s)[0])); }
  const v = JSON.stringify([stand.saetze["ohne.kern"], stand.noten["c'"]]);
  assert.deepEqual(N.setzeZurueck(stand, "bass"), { noten: 1, bestwerte: 1 });
  assert.equal(JSON.stringify([stand.saetze["ohne.kern"], stand.noten["c'"]]), v, "der Violinschlüssel bleibt");
  assert.equal(stand.saetze["bass.ohne.kern"].challenge, undefined);
  assert.ok(stand.saetze["bass.ohne.kern"].raenge.gold, "Ränge bleiben");
  assert.deepEqual(N.setzeZurueck(stand), { noten: 1, bestwerte: 1 });
});

// ---------------------------------------------------------------- Speicher
const ALT = {
  1: { v: 1, vorzeichen: "kreuz", bereich: "darueber", klang: false, saetze: { "kreuz.kern": { beste: 17, tempo: null, runden: 2, raenge: { bronze: Z0, silber: Z0 } } } },
  2: { v: 2, vorzeichen: "ohne", bereich: "kern", klang: true, saetze: { "ohne.kern": { beste: 20, tempo: 90, runden: 4, raenge: { bronze: Z0, silber: Z0, gold: Z0 }, challenge: { noten: 33, npm: 60, datum: Z0 } } } },
  3: { v: 3, vorzeichen: "b", bereich: "kern", klang: true, saetze: { "b.kern": { beste: 13, tempo: null, runden: 1, raenge: { bronze: Z0 } } }, noten: { "des'": [[1, 1.2], [0, null]], "c": [[1, 2]] } },
};
test("Speicher: ein Stand aus Version 1, 2 und 3 bleibt beim Lesen und Schreiben vollständig; der Bass kommt unter `bass` dazu", () => {
  for (const [v, alt] of Object.entries(ALT)) {
    const sp = speicher({ "vk.lesen": alt });
    const stand = N.leseStand(sp);
    assert.ok(N.schreibeStand(sp, stand));
    let neu = lesen(sp);
    assert.equal(neu.v, 4); assert.equal(neu.bass, undefined, "ohne Bass nichts Neues");
    for (const [k, s] of Object.entries(alt.saetze)) assert.deepEqual(neu.saetze[k], s, `Version ${v}: ${k}`);
    assert.deepEqual(neu.noten, alt.noten || {}, `Version ${v}`);
    for (const k of ["vorzeichen", "bereich", "klang"]) assert.equal(neu[k], alt[k]);
    assert.deepEqual(N.leseEinstellung(sp, stand), { vorzeichen: alt.vorzeichen, bereich: alt.bereich, klang: alt.klang });
    // dann eine Runde im Bass: der Violin-Stand bleibt unverändert, der Bass steht daneben
    const davor = JSON.stringify([neu.saetze, neu.noten]);
    runde(stand, bass("ohne", "kern"), 13); N.lerne(stand, antworten(N.note(10, 0, "bass"), 1));
    N.schreibeStand(sp, stand);
    neu = lesen(sp);
    assert.equal(JSON.stringify([neu.saetze, neu.noten]), davor, `Version ${v}: Violine unverändert`);
    assert.deepEqual(Object.keys(neu.bass.saetze), ["ohne.kern"]); assert.ok(neu.bass.noten["c'"]);
    const wieder = N.leseStand(sp);
    assert.equal(N.rangVon(wieder, bass("ohne", "kern")), "bronze");
    assert.equal(N.standAn(wieder, N.note(10, 0, "bass")), N.standAn(stand, N.note(10, 0, "bass")));
    assert.equal(JSON.stringify(wieder), JSON.stringify(N.leseStand(sp)));
  }
});

test("Speicher: Unsinn unter `bass` stört nicht; ein `bass`, das eine ältere Fassung stehen ließ, bleibt", () => {
  for (const unsinn of ["x", 3, [], null, { saetze: "x", noten: [] }, { saetze: { "ohne.kern": null, "quatsch": {} }, noten: { "c'": "x" } }]) {
    const sp = speicher({ "vk.lesen": { ...ALT[3], v: 4, bass: unsinn } });
    const stand = N.leseStand(sp);
    assert.deepEqual(Object.keys(stand.saetze), ["b.kern"]);
    assert.ok(N.schreibeStand(sp, stand));
  }
  const sp = speicher({ "vk.lesen": { ...ALT[3], v: 4, bass: { saetze: { "ohne.kern": ALT[2].saetze["ohne.kern"] }, noten: {} } } });
  N.schreibeEinstellung(sp, { klang: false });
  assert.ok(lesen(sp).bass.saetze["ohne.kern"]);
});

test("Einstellungen: der Schlüssel wird gemerkt, Violinschlüssel ist die Vorgabe, gesperrt wird je Schlüssel", () => {
  const sp = speicher();
  assert.deepEqual(N.leseEinstellung(sp), { vorzeichen: "ohne", bereich: "kern", klang: true });
  const stand = N.leerStand();
  runde(stand, violin("ohne", "kern"));
  N.schreibeStand(sp, stand);
  N.schreibeEinstellung(sp, { bereich: "darueber", schluessel: "violin" });
  assert.deepEqual(N.leseEinstellung(sp, N.leseStand(sp)), { vorzeichen: "ohne", bereich: "darueber", klang: true });
  N.schreibeEinstellung(sp, { schluessel: "bass" });
  assert.deepEqual(N.leseEinstellung(sp, N.leseStand(sp)), { vorzeichen: "ohne", bereich: "kern", klang: true, schluessel: "bass" }, "+ darüber ist im Bass noch zu");
  N.schreibeEinstellung(sp, { schluessel: "alt" });
  assert.equal(N.leseEinstellung(sp).schluessel, undefined);
  assert.equal(N.wahlZeile({ vorzeichen: "ohne", bereich: "kern", klang: true }), "ohne · Kern · Klang an");
  assert.equal(N.wahlZeile({ vorzeichen: "kreuz", bereich: "kern", klang: false, schluessel: "bass" }), "Bass · Kreuz · Kern · Klang aus");
});

test("Adresse: „?schluessel=bass“ und „violin“ wählen den Schlüssel, Unsinn wird ignoriert, der Rest der Adresse bleibt", () => {
  const u = (q) => N.adresseSchluessel(`https://example.org/vk/lesen/${q}`);
  assert.deepEqual(u("?schluessel=bass"), { schluessel: "bass", adresse: "/vk/lesen/" });
  assert.deepEqual(u("?schluessel=violin"), { schluessel: "violin", adresse: "/vk/lesen/" });
  assert.deepEqual(u("?schluessel=alt&x=1#y"), { schluessel: null, adresse: "/vk/lesen/?x=1#y" });
  assert.deepEqual(u("?schluessel="), { schluessel: null, adresse: "/vk/lesen/" });
  assert.equal(u(""), null); assert.equal(u("?x=1"), null);
});

// ---------------------------------------------------------------- Medaillen
test("Medaillen: lesen.bass.<vorzeichen>.<bereich> (16 weitere), Titel mit „Bassschlüssel“, die Violin-Kennungen und -Titel unverändert", () => {
  const ids = N.alleSaetze("bass").map((s) => N.medailleId(s));
  assert.equal(new Set(ids).size, 16);
  for (const id of ids) { assert.match(id, /^lesen\.bass\.(ohne|kreuz|b|gemischt)\.(kern|darueber|darunter|alle)$/); assert.equal(N.medailleSatz(id).schluessel, "bass"); }
  assert.equal(N.alleSaetzeBeider().length, 32);
  assert.deepEqual(A.rangDef("lesen.bass.kreuz.kern", "silber"), { titel: "Notenlesen · Bassschlüssel · Kreuz · Kernoktave", name: null, einzeln: true });
  assert.equal(A.rangDef("lesen.violin.kreuz.kern", "silber").titel, "Notenlesen · Kreuz · Kernoktave");
});

test("Medaillen: eine Runde im Bass vergibt nur die Bass-Medaille; das Raster „Bassschlüssel“ erscheint erst nach einer Lernrunde im Bass", () => {
  const sp = speicher();
  const ohne = () => A.lesenMedaillen(A.lies(sp, A.leseStand(sp), []));
  const stand = N.leerStand();
  runde(stand, violin("ohne", "kern"), 13); N.schreibeStand(sp, stand);
  A.lesenGespielt(sp, { ...violin("ohne", "kern"), rang: "bronze" }, T0);
  assert.deepEqual([...new Set(ohne().map((m) => m.schluessel))], ["violin"]);
  assert.equal(ohne().length, 5, "die vier Kernoktaven und, mit Bronze, ohne · + darüber");
  runde(stand, bass("kreuz", "kern"), 17); N.schreibeStand(sp, stand);
  const neu = A.lesenGespielt(sp, { ...bass("kreuz", "kern"), rang: "silber" }, T0);
  assert.deepEqual(neu.map((x) => x.id), ["lesen.bass.kreuz.kern", "lesen.bass.kreuz.kern"]);
  assert.deepEqual(A.meldungen(neu), ["🏅 Neues Abzeichen: Notenlesen · Bassschlüssel · Kreuz · Kernoktave – Silber"]);
  const alle = ohne();
  assert.equal(alle.length, 10);
  assert.deepEqual([...new Set(alle.map((m) => m.schluessel))], ["violin", "bass"]);
  const m = alle.find((x) => x.id === "lesen.bass.kreuz.kern");
  assert.equal(m.rang, "silber"); assert.equal(m.untergruppe, "Bassschlüssel"); assert.equal(m.link, "lesen/?schluessel=bass");
  assert.equal(alle.find((x) => x.id === "lesen.violin.kreuz.kern").untergruppe, "Violinschlüssel");
  assert.equal(alle.find((x) => x.id === "lesen.violin.kreuz.kern").rang, null, "die Bass-Medaille zählt nicht im Violinschlüssel");
  // vk.abzeichen allein (vk.lesen verloren) stellt den Stand im richtigen Schlüssel wieder her
  sp.m.delete("vk.lesen");
  assert.equal(N.rangVon(A.lesenOeffnen(sp), bass("kreuz", "kern")), "silber");
  assert.equal(N.rangVon(A.lesenOeffnen(sp), violin("kreuz", "kern")), null);
});

// ---------------------------------------------------------------- Merkhilfe
test("Merkhilfe Bass: F-Schlüssel, die Merksätze des Besitzers wörtlich, Anker je Bereich mit Namen aus der Logik", () => {
  const text = (satz) => N.merkhilfe(satz).map((a) => `${a.titel}: ${a.text}`).join("\n");
  const kern = text(bass("ohne", "kern"));
  assert.match(kern, /F-Schlüssel: Seine zwei Punkte stehen um die Linie des F \(zweite Linie von oben\)/);
  assert.match(kern, /Linien von unten: G · H · D · F · A – „Geh Heim Du Fauler Affe“/);
  assert.match(kern, /Zwischenräume von unten: A · C · E · G – „Alle Cowboys Essen Gras“/);
  assert.match(kern, /Das C sitzt im zweiten Zwischenraum, das C eine Oktave höher/);
  assert.doesNotMatch(kern, /\+ darüber|\+ darunter|Mit Vorzeichen|G-Schlüssel/);
  const alle = text(bass("gemischt", "alle"));
  assert.match(alle, /\+ darüber: Über der Notenzeile: das H gleich über der obersten Linie, das C auf der ersten Hilfslinie, das E auf der zweiten, das G auf der dritten, das H auf der vierten – und das hohe C gleich darüber\./);
  assert.match(alle, /\+ darunter: Unter der Notenzeile: das F gleich unter der untersten Linie, das E auf der ersten Hilfslinie, das tiefe C auf der zweiten – dazwischen hängt das D\./);
  assert.match(alle, /Mit Vorzeichen: Kreuz/);
  assert.deepEqual(N.merkhilfe(violin("gemischt", "alle")).map((a) => a.titel), N.merkhilfe(bass("gemischt", "alle")).map((a) => a.titel));
});

test("Schlüsselwechsel: der gewählte Bereich bleibt gemerkt; die Kernoktave ist im anderen Schlüssel nur die Anzeige", () => {
  const sp = speicher();
  const stand = N.leerStand();
  for (const b of ["kern", "darueber", "darunter"]) runde(stand, violin("ohne", b), 20);
  N.schreibeStand(sp, stand);
  N.schreibeEinstellung(sp, { bereich: "alle" });
  const lies = () => N.leseEinstellung(sp, N.leseStand(sp));
  assert.equal(lies().bereich, "alle");
  N.schreibeEinstellung(sp, { schluessel: "bass" });   // so merkt die Seite den Wechsel: nur den Schlüssel
  assert.equal(lies().bereich, "kern", "im Bass noch zu");
  assert.equal(N.leseBereichWunsch(sp), "alle", "auch nach dem Neuladen");
  assert.equal(N.mitWunschBereich(stand, bass("ohne", "kern"), N.leseBereichWunsch(sp)).bereich, "kern");
  assert.equal(N.mitWunschBereich(stand, violin("ohne", "kern"), N.leseBereichWunsch(sp)).bereich, "alle");
  N.schreibeEinstellung(sp, { schluessel: "violin" });
  assert.equal(lies().bereich, "alle");
  assert.equal(N.leseBereichWunsch(speicher()), "kern");
  // die Seite: der Wechsel merkt nur den Schlüssel und zeigt den Wunsch, soweit er offen ist
  const js = readFileSync(new URL("../docs/lesen/lesen.js", import.meta.url), "utf8"), wechsel = /function waehleSchluessel\(s\) \{[\s\S]*?\n\}/.exec(js)[0];
  assert.match(wechsel, /merke\(\{ schluessel: s \}\)/);
  assert.doesNotMatch(wechsel, /merke\([^)]*bereich|wunsch =/);
  assert.match(wechsel, /N\.mitWunschBereich\(stand, N\.mitSchluessel\(R\.satz, s\), wunsch\)/);
});
