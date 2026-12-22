// Notenlesetrainer, Stufe 5 (Konzept konzept/erledigt/notenlesen.md, Abschnitt 8): der Stand je Note (sitzt · geht · unsicher · neu), die Lernrunde zieht Unsicheres öfter
// (Gewichte, fester Zufall), die Challenge zählt für den Stand mit, „Meine Noten“ überlebt das Neuladen (Speicher Version 4, Version 1 bis 3 bleiben lesbar),
// „Stand zurücksetzen“ lässt Ränge, Medaillen und Freigeschaltetes stehen, gesperrter Speicher.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as N from "../docs/js/notenlesen.js";
import * as A from "../docs/js/abzeichen.js";

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), "..");
const lies = (p) => readFileSync(join(WURZEL, p), "utf8");
// ein fester Zufall (mulberry32), damit „zufällige“ Runden in jedem Lauf gleich sind
const zufallVon = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const satz = (bereich, vorzeichen = "ohne") => ({ vorzeichen, bereich });
function speicher(start = {}) {
  const m = new Map(Object.entries(start).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, m };
}
const Z0 = "2026-12-22T18:03:12", T0 = new Date(2026, 11, 22, 18, 3, 12);
const nach = (id) => N.karteNoten().flatMap((z) => z.noten).find((n) => n.id === id);

// ---------------------------------------------------------------- Stand aus den letzten drei Antworten
const r = (s) => [1, s], f = [0, null];
test("Stand je Note: sitzt = die letzten drei richtig im Schnitt unter 2 s; geht = die letzten zwei richtig (auch die erste, einzige); unsicher = alles andere; neu = nie gefragt", () => {
  assert.equal(N.standVon(undefined), "neu"); assert.equal(N.standVon([]), "neu");
  assert.equal(N.standVon([r(1.2), r(1.0), r(0.9)]), "sitzt");
  assert.equal(N.standVon([r(2.5), r(1.0), r(0.9)]), "sitzt", "der Schnitt zählt: 1,47 s");
  assert.equal(N.standVon([r(2.0), r(2.0), r(2.0)]), "geht", "genau 2 s ist nicht unter 2 s");
  assert.equal(N.standVon([r(1.9), r(1.9), r(1.9)]), "sitzt");
  assert.equal(N.standVon([r(3.0), r(2.0), r(2.0)]), "geht", "dreimal richtig, aber zu langsam");
  assert.equal(N.standVon([[1, null], r(1), r(1)]), "geht", "ohne Zeit kann es nicht sitzen");
  assert.equal(N.standVon([r(1.0), r(1.0)]), "geht", "erst zwei Antworten: noch nicht drei");
  assert.equal(N.standVon([r(1.0)]), "geht", "die erste und bisher einzige richtig = geht");
  assert.equal(N.standVon([f]), "unsicher", "die erste und einzige falsch");
  assert.equal(N.standVon([r(1), f]), "unsicher", "zuletzt falsch");
  assert.equal(N.standVon([f, r(1)]), "unsicher", "nur die letzte richtig: noch nicht zwei");
  assert.equal(N.standVon([f, r(1), r(1)]), "geht", "die letzten zwei richtig");
  assert.equal(N.standVon([f, f, r(1), r(1)]), "geht", "ältere Fehler verblassen: nur die letzten drei zählen");
  assert.equal(N.standVon([f, r(1), r(1), r(1)]), "sitzt", "der Fehler vor den letzten drei zählt nicht mehr");
});

test("Gewichte: neu 3, unsicher 4, geht 2, sitzt 1 – aus dem Stand je Note", () => {
  assert.deepEqual(N.GEWICHT, { neu: 3, unsicher: 4, geht: 2, sitzt: 1 });
  const stand = N.leerStand();
  N.lerne(stand, [{ note: nach("d'"), richtig: false }, { note: nach("e'"), richtig: true, sek: 1 }]);
  N.lerne(stand, [{ note: nach("g'"), richtig: true, sek: 1 }]); N.lerne(stand, [{ note: nach("g'"), richtig: true, sek: 1 }]); N.lerne(stand, [{ note: nach("g'"), richtig: true, sek: 1 }]);
  const g = N.gewichtAus(stand);
  assert.equal(g(nach("c'")), 3, "neu"); assert.equal(g(nach("d'")), 4, "unsicher"); assert.equal(g(nach("e'")), 2, "geht"); assert.equal(g(nach("g'")), 1, "sitzt");
});

// ---------------------------------------------------------------- Eintragen: die Antworten einer Runde
test("lerne: je Note die Antwort, höchstens die letzten drei, die Zeit nur bei richtig und auf 0,1 s gerundet", () => {
  const stand = N.leerStand(), d = nach("d'");
  N.lerne(stand, [{ note: d, richtig: true, sek: 1.234 }, { note: d, richtig: false, sek: 5 }]);
  assert.deepEqual(stand.noten["d'"], [[1, 1.2], [0, null]]);
  N.lerne(stand, [{ note: d, richtig: true, sek: 0.8 }, { note: d, richtig: true, sek: 1.4 }]);
  assert.deepEqual(stand.noten["d'"], [[0, null], [1, 0.8], [1, 1.4]], "die letzten drei");
  // eine Note, an der ein Fehler war, zählt einmal als falsch – und die Runde fasst nur eine Antwort je Note (die erste) zusammen
  assert.equal(N.standAn(stand, d), "geht");
  assert.equal(N.standAn(N.leerStand(), d), "neu");
});

test("Gleiche Note, gemeinsamer Stand: Cis' zählt in „Kreuz“ wie in „gemischt“, c' in „ohne“ wie in „alle drei“; Cis und Des sind zwei Noten", () => {
  const stand = N.leerStand();
  const ausKreuz = N.bereichNoten("kern", 1).find((n) => n.id === "cis'"), ausGemischt = N.bereichNoten("alle", 1).find((n) => n.id === "cis'");
  N.lerne(stand, [{ note: ausKreuz, richtig: false }]);
  assert.equal(N.standAn(stand, ausGemischt), "unsicher", "dieselbe Note in einem anderen Set");
  assert.equal(N.standAn(stand, N.bereichNoten("kern", -1).find((n) => n.id === "des'")), "neu", "Des' ist eine andere Note als Cis'");
  assert.equal(N.standAn(stand, N.bereichNoten("kern", 0).find((n) => n.id === "c'")), "neu", "und das c' eine andere als cis'");
  assert.equal(N.standAn(stand, nach("c''")), "neu", "andere Höhe, anderer Stand");
});

// ---------------------------------------------------------------- Unsicheres kommt öfter
// Eine Runde: der Spieler antwortet richtig (1 s), nur die Noten in `fehler` falsch – wie die Seite am Ende einer Lernrunde
function spieleRunde(stand, s, zufall, runde, fehler) {
  const noten = N.ziehen({ satz: s, zufall, runde, gewicht: N.gewichtAus(stand) });
  const e = noten.map((n) => ({ note: n, richtig: !fehler.includes(n.id), sek: 1 }));
  N.lerne(stand, e);
  return e;
}
function anteil(stand, s, id, seed, runden = 400) {
  const zufall = zufallVon(seed); let n = 0, alle = 0;
  for (let i = 0; i < runden; i++) for (const x of N.ziehen({ satz: s, zufall, runde: i, gewicht: N.gewichtAus(stand) })) { alle++; if (x.id === id) n++; }
  return n / alle;
}
test("Nach zwei Runden mit absichtlichen Fehlern auf einer Note kommt sie nachweislich öfter (fester Zufall)", () => {
  const s = satz("kern"), stand = N.leerStand(), D = "d'";
  const davor = anteil(stand, s, D, 1);
  const e = [...spieleRunde(stand, s, zufallVon(11), 0, [D]), ...spieleRunde(stand, s, zufallVon(12), 1, [D])];
  const fehlerAmD = e.filter((x) => x.note.id === D && !x.richtig).length;
  assert.ok(fehlerAmD >= 2, `Voraussetzung: das d' wurde mindestens zweimal falsch beantwortet (${fehlerAmD})`);
  assert.ok(e.filter((x) => x.note.id !== D).every((x) => x.richtig), "alle anderen Noten richtig");
  assert.equal(N.standAn(stand, nach(D)), "unsicher");
  const danach = anteil(stand, s, D, 1);
  assert.ok(Math.abs(davor - 1 / 8) < 0.02, `vorher ohne Stand: jede der acht Noten gleich oft (${davor})`);
  assert.ok(danach > davor * 1.5, `d' kommt öfter: ${davor.toFixed(3)} → ${danach.toFixed(3)}`);
  // jede andere Note der Runde hat danach weniger Gewicht als die unsichere
  for (const n of N.bereichNoten("kern")) if (n.id !== D) assert.ok(N.gewichtAus(stand)(n) < N.gewichtAus(stand)(nach(D)), n.id);
  // und sie kommt in einer einzelnen nächsten Runde im Mittel öfter als eine sichere Note
  const zufall = zufallVon(77), zaehl = {};
  for (let i = 0; i < 300; i++) for (const x of N.ziehen({ satz: s, zufall, runde: i, gewicht: N.gewichtAus(stand) })) zaehl[x.id] = (zaehl[x.id] || 0) + 1;
  assert.ok(zaehl[D] === Math.max(...Object.values(zaehl)), `das Unsichere ist die häufigste Note: ${JSON.stringify(zaehl)}`);
});

test("Wer die Note danach kann, bekommt sie wieder seltener: drei richtige in Folge, schnell – sitzt, Gewicht 1", () => {
  const s = satz("kern"), stand = N.leerStand(), D = "d'";
  spieleRunde(stand, s, zufallVon(3), 0, [D]); spieleRunde(stand, s, zufallVon(4), 1, [D]);
  const unsicher = anteil(stand, s, D, 2);
  for (let i = 0; i < 3; i++) N.lerne(stand, [{ note: nach(D), richtig: true, sek: 1 }]);
  assert.equal(N.standAn(stand, nach(D)), "sitzt");
  assert.ok(anteil(stand, s, D, 2) < unsicher * 0.6, "nach dem Üben kommt sie wieder seltener");
});

test("Mit Gewichten gelten Anteile und „nie dieselbe hintereinander“ weiter: „gemischt“ zieht 7/7/6 und wechselt die kleine Gruppe", () => {
  const stand = N.leerStand();
  N.lerne(stand, [{ note: nach("cis'"), richtig: false }, { note: nach("des'"), richtig: false }, { note: nach("d'"), richtig: false }]);
  for (let runde = 0; runde < 6; runde++) {
    const aus = N.ziehen({ satz: satz("kern", "gemischt"), zufall: zufallVon(30 + runde), runde, gewicht: N.gewichtAus(stand) });
    assert.equal(aus.length, 20);
    const zahl = (vz) => aus.filter((n) => n.vz === vz).length;
    assert.deepEqual([zahl(0), zahl(1), zahl(-1)], N.anteile(20, 3, runde), `Runde ${runde}`);
    for (let i = 1; i < aus.length; i++) assert.notEqual(aus[i].id, aus[i - 1].id, `Runde ${runde}, Platz ${i}`);
  }
  // ohne Gewicht (Stufe 1 bis 4) bleibt der Kartenstapel: jede Note einmal, bevor eine zum zweiten Mal kommt
  const ohne = N.ziehen({ satz: satz("kern"), zufall: zufallVon(9) });
  assert.equal(new Set(ohne.slice(0, 8).map((n) => n.id)).size, 8);
});

test("Die Challenge bleibt reiner Zufall: der Stand ändert ihre Noten nicht", () => {
  const stand = N.leerStand(); N.lerne(stand, [{ note: nach("d'"), richtig: false }]);
  const a = N.neueChallenge({ satz: satz("kern"), zufall: zufallVon(5) }), b = N.neueChallenge({ satz: satz("kern"), zufall: zufallVon(5) });
  assert.deepEqual(a.noten.map((n) => n.id), b.noten.map((n) => n.id));
  assert.match(lies("docs/js/notenlesen.js"), /export function zufallsNote\(\{ satz, zufall = Math\.random, letzte = null \}\)/, "zufallsNote kennt kein Gewicht");
});

// ---------------------------------------------------------------- Die Challenge zählt mit
test("Challenge: eine Antwort je Note – richtig, wenn der erste Tipp stimmte; der erste Fehler zählt einmal, danach nichts mehr", () => {
  const z = N.neueChallenge({ satz: satz("kern"), zufall: zufallVon(2) });
  const e1 = N.antwortEintrag({ ...z, lesezeit: 1.3 }, true);
  assert.deepEqual([e1.note.id, e1.richtig, e1.sek], [N.vorderste(z).id, true, 1.3]);
  const e2 = N.antwortEintrag({ ...z, lesezeit: 2.2 }, false);
  assert.deepEqual([e2.note.id, e2.richtig], [N.vorderste(z).id, false]);
  const gefehlt = N.challengeFalsch(z);
  assert.equal(gefehlt.notefalsch, true);
  assert.equal(N.antwortEintrag(gefehlt, false), null, "ein zweiter Fehler an derselben Note zählt nicht doppelt");
  assert.equal(N.antwortEintrag(gefehlt, true), null, "und die richtige Antwort danach auch nicht (die Note zählt als falsch)");
  // nach dem Nachrücken gilt die nächste Note wieder
  const weiter = N.challengeRichtig(z, satz("kern"), zufallVon(3)).z;
  assert.notEqual(N.antwortEintrag(weiter, true), null);
});
test("Challenge im Stand: ein Lauf mit Fehlern macht die Note unsicher, richtig benannte werden „geht“; ein Spiel ohne Tipp schreibt nichts", () => {
  const stand = N.leerStand(), s = satz("kern");
  let z = N.neueChallenge({ satz: s, zufall: zufallVon(8) }); const antworten = [];
  const zuerst = N.vorderste(z);
  let eintrag = N.antwortEintrag(z, false); antworten.push(eintrag); z = N.challengeFalsch(z);   // Fehler an der ersten Note
  for (let i = 0; i < 4; i++) { eintrag = N.antwortEintrag(z, true); if (eintrag) antworten.push(eintrag); z = N.challengeRichtig(z, s, zufallVon(9 + i)).z; }
  N.lerne(stand, antworten);
  assert.equal(N.standAn(stand, zuerst), "unsicher");
  assert.equal(antworten.length, 4, "vier Noten, die erste mit dem Fehler – nicht fünf Einträge");
  for (const a of antworten.slice(1)) if (a.note.id !== zuerst.id) assert.equal(N.standAn(stand, a.note), "geht", `${a.note.id}: einmal richtig benannt`);
  const leer = N.leerStand(); N.lerne(leer, []); assert.deepEqual(leer.noten, {});
});

// ---------------------------------------------------------------- Die Karte
test("Meine Noten: 52 Noten in drei Zeilen (22 ohne, je 15 mit Kreuz und mit B), von c bis c''' und von unten nach oben", () => {
  const k = N.karteNoten();
  assert.deepEqual(k.map((z) => [z.vorzeichen, z.noten.length]), [["ohne", 22], ["kreuz", 15], ["b", 15]]);
  const ids = k.flatMap((z) => z.noten.map((n) => n.id));
  assert.equal(new Set(ids).size, 52, "jede Note einmal");
  assert.equal(k[0].noten[0].id, "c"); assert.equal(k[0].noten[21].id, "c'''");
  for (const z of k) assert.deepEqual(z.noten.map((n) => n.platz), z.noten.map((n) => n.platz).sort((a, b) => a - b));
  assert.equal(k[1].noten[0].id, "cis"); assert.equal(k[1].noten[14].id, "ais''"); assert.equal(k[2].noten[0].id, "des"); assert.equal(k[2].noten[14].id, "b''");
  // jede Note jedes Sets der Seite steht auf der Karte
  for (const s of N.alleSaetze()) for (const n of N.tonvorrat(s)) assert.ok(ids.includes(n.id), `${N.satzKey(s)} ${n.id}`);
});
test("Meine Noten: „31 von 52 Noten sitzen“ – gezählt über alle 52 und je Zustand", () => {
  const stand = N.leerStand(), alle = N.karteNoten().flatMap((z) => z.noten);
  assert.deepEqual(N.zaehleStand(stand), { gesamt: 52, sitzen: 0, je: { neu: 52, unsicher: 0, geht: 0, sitzt: 0 } });
  alle.slice(0, 31).forEach((n) => { for (let i = 0; i < 3; i++) N.lerne(stand, [{ note: n, richtig: true, sek: 1 }]); });
  alle.slice(31, 35).forEach((n) => N.lerne(stand, [{ note: n, richtig: false }]));
  alle.slice(35, 40).forEach((n) => N.lerne(stand, [{ note: n, richtig: true, sek: 1 }]));
  const z = N.zaehleStand(stand);
  assert.deepEqual(z, { gesamt: 52, sitzen: 31, je: { neu: 12, unsicher: 4, geht: 5, sitzt: 31 } });
  assert.equal(N.sitzenText(z), "31 von 52 Noten sitzen");
  assert.equal(N.zaehleStand(stand, alle.slice(0, 10)).gesamt, 10);
});

// ---------------------------------------------------------------- Speicher: versioniert, rückwärtsverträglich
test("Die Karte überlebt das Neuladen: der Stand je Note steht in vk.lesen (Version 4) und wird beim Öffnen wieder gelesen", () => {
  const sp = speicher(), stand = N.leseStand(sp);
  N.lerne(stand, [{ note: nach("d'"), richtig: false }, { note: nach("cis'"), richtig: true, sek: 1.46 }]);
  N.lerne(stand, [{ note: nach("d'"), richtig: true, sek: 1 }]);
  assert.equal(N.schreibeStand(sp, stand), true);
  const roh = JSON.parse(sp.getItem("vk.lesen"));
  assert.equal(roh.v, 4);
  assert.deepEqual(roh.noten, { "d'": [[0, null], [1, 1]], "cis'": [[1, 1.5]] });
  const neu = N.leseStand(sp);                         // „Neuladen“: alles frisch aus dem Speicher
  assert.deepEqual(neu.noten, stand.noten);
  assert.equal(N.standAn(neu, nach("d'")), "unsicher"); assert.equal(N.standAn(neu, nach("cis'")), "geht"); assert.equal(N.standAn(neu, nach("e'")), "neu");
  assert.deepEqual(N.zaehleStand(neu), N.zaehleStand(stand));
  // dieselbe Karte, wenn die Seite über abzeichen.js öffnet (trägt Ränge nach, liefert den Stand mit)
  const ueber = A.lesenOeffnen(sp); assert.deepEqual(ueber.noten, stand.noten);
});
test("Version 1 und 2 (Stufe 1 bis 4, ohne `noten`) werden weiter gelesen, beim Schreiben bleibt alles Alte erhalten und die Version steigt", () => {
  for (const v of [1, 2]) {
    const alt = { v, vorzeichen: "kreuz", bereich: "darueber", klang: false, saetze: {
      "ohne.kern": { beste: 18, tempo: 80, runden: 4, raenge: { bronze: "2026-12-20T10:00:00", silber: "2026-12-21T10:00:00" } },
      "kreuz.kern": { beste: 13, tempo: null, runden: 2, raenge: { bronze: "2026-12-22T09:00:00" }, ...(v === 2 ? { challenge: { noten: 17, npm: 40, datum: "2026-12-21T18:30:00" } } : {}) } } };
    const sp = speicher({ "vk.lesen": alt }), stand = N.leseStand(sp);
    assert.deepEqual(stand.noten, {}, `Version ${v}: noch kein Stand je Note`);
    assert.equal(N.rangVon(stand, satz("kern")), "silber"); assert.equal(N.offen(stand, satz("darueber", "kreuz")), true);
    assert.deepEqual(N.zaehleStand(stand).je, { neu: 52, unsicher: 0, geht: 0, sitzt: 0 });
    assert.deepEqual(N.leseEinstellung(sp, stand), { vorzeichen: "kreuz", bereich: "darueber", klang: false });
    N.lerne(stand, [{ note: nach("g'"), richtig: true, sek: 1 }]); N.schreibeStand(sp, stand);
    const neu = JSON.parse(sp.getItem("vk.lesen"));
    assert.equal(neu.v, 4); assert.deepEqual(neu.noten, { "g'": [[1, 1]] });
    assert.equal(neu.vorzeichen, "kreuz", "die Wahl bleibt"); assert.deepEqual(neu.saetze["ohne.kern"].raenge, alt.saetze["ohne.kern"].raenge);
    assert.equal(neu.saetze["kreuz.kern"].challenge?.noten, v === 2 ? 17 : undefined);
  }
  // ein späterer Stand mit Fremdfeldern wird nicht beschädigt gelesen
  const sp = speicher({ "vk.lesen": { v: 4, noten: { "e'": [[1, 1.1]] }, zukunft: { a: 1 }, saetze: {} } });
  assert.equal(N.standAn(N.leseStand(sp), nach("e'")), "geht");
  const st = N.leseStand(sp); N.schreibeStand(sp, st); assert.deepEqual(JSON.parse(sp.getItem("vk.lesen")).zukunft, { a: 1 });
});
test("Beschädigter Stand je Note wird still verworfen, der Rest bleibt", () => {
  const gut = { "d'": [[0, null], [1, 1.4]] };
  for (const [roh, erwartet] of [
    [null, {}], ["x", {}], [5, {}], [[], {}], [{ "gibt.es.nicht": [[1, 1]], "d'": "x", "e'": 5, "f'": [], "g'": [[2, 1]], "a'": [["1", 1]], "h'": [[1, -1]], "c''": [[1, "schnell"]], "d''": [[1]] }, {}],
    [{ ...gut, "x": [[1, 1]] }, gut], [{ "d'": [[1, 9], [1, 8], [1, 7], [1, 6], [0, null]] }, { "d'": [[1, 7], [1, 6], [0, null]] }],   // höchstens die letzten drei
    [{ "d'": [[0, null], "kaputt", [1, 1.4]] }, gut], [{ "d'": [[1, 99999], [1, 1.4]] }, { "d'": [[1, 1.4]] }],
    [{ "Des'": [[1, 1]], "des'": [[1, 1]] }, { "des'": [[1, 1]] }],   // nur die Schreibweisen, die es gibt
  ]) {
    const sp = speicher({ "vk.lesen": { v: 3, saetze: { "ohne.kern": { beste: 14, tempo: null, runden: 2, raenge: { bronze: Z0 } } }, noten: roh } });
    const st = N.leseStand(sp);
    assert.deepEqual(st.noten, erwartet, JSON.stringify(roh));
    assert.equal(N.satzStand(st, satz("kern")).beste, 14, "der Rest bleibt");
  }
  for (const kaputt of ["{kaputt", "[]", "null", '{"v":"x"}']) assert.deepEqual(N.leseStand(speicher({ "vk.lesen": kaputt })).noten, {});
});

// ---------------------------------------------------------------- Stand zurücksetzen
// ein Gerät mit Rängen, Medaille, Challenge-Bestwert und Stand je Note
function gerät() {
  const sp = speicher(), stand = A.lesenOeffnen(sp), s = satz("kern");
  const e = Array.from({ length: 20 }, (_, i) => ({ note: N.bereichNoten("kern")[i % 8], richtig: i < 17, punkte: i < 17 ? 14 : 0, sek: 1 }));
  const a = N.rundeAuswerten(e);
  N.merkeRunde(stand, s, a, Z0); N.lerne(stand, e);
  N.merkeChallenge(stand, s, { noten: 23, npm: 40 }, Z0);
  N.merkeChallenge(stand, satz("kern", "kreuz"), { noten: 9, npm: 30 }, Z0);
  N.schreibeStand(sp, stand);
  A.lesenGespielt(sp, { ...s, rang: a.rang }, T0);
  return { sp, s, a };
}
test("Stand zurücksetzen: löscht den Stand je Note und die Bestwerte der Challenge – Ränge, Medaillen und Freigeschaltetes bleiben", () => {
  const { sp, s, a } = gerät();
  assert.equal(a.rang, "silber");
  const stand = A.lesenOeffnen(sp);
  assert.ok(Object.keys(stand.noten).length > 0); assert.equal(N.satzStand(stand, s).challenge.noten, 23);
  assert.equal(N.offen(stand, satz("darueber")), true, "Bronze hat + darüber geöffnet");
  const medaille = JSON.parse(sp.getItem(A.KEY)).erreicht[N.medailleId(s)];
  const weg = N.setzeZurueck(stand);
  assert.deepEqual(weg, { noten: Object.keys(JSON.parse(sp.getItem("vk.lesen")).noten).length, bestwerte: 2 });
  assert.equal(N.schreibeStand(sp, stand), true);
  const neu = A.lesenOeffnen(sp), roh = JSON.parse(sp.getItem("vk.lesen"));            // „Neuladen“
  assert.deepEqual(neu.noten, {}); assert.deepEqual(roh.noten, {});
  assert.deepEqual(N.zaehleStand(neu).je, { neu: 52, unsicher: 0, geht: 0, sitzt: 0 });
  assert.equal(N.satzStand(neu, s).challenge, undefined, "Bestwert weg"); assert.equal(N.satzStand(neu, satz("kern", "kreuz")).challenge, undefined);
  assert.equal(N.bestwertText(neu, s), "Challenge: noch kein Bestwert");
  // Ränge, Medaillen, Freigeschaltetes
  assert.equal(N.rangVon(neu, s), "silber"); assert.deepEqual(neu.saetze["ohne.kern"].raenge, stand.saetze["ohne.kern"].raenge);
  assert.equal(N.offen(neu, satz("darueber")), true, "einmal offen, bleibt offen");
  assert.equal(N.satzStand(neu, s).beste, 17, "beste Runde und Fortschritt gehören zum Rang");
  assert.deepEqual(JSON.parse(sp.getItem(A.KEY)).erreicht[N.medailleId(s)], medaille, "die Medaille in vk.abzeichen ist unberührt");
  assert.equal(A.lesenMedaillen(A.lies(sp, A.leseStand(sp), [])).length > 0, true, "die Medaille steht weiter in der Liste");
  assert.deepEqual(N.leseEinstellung(sp, neu), { vorzeichen: "ohne", bereich: "kern", klang: true });
});
test("Stand zurücksetzen: ohne Stand und ohne Bestwerte ist es harmlos; die Wahl und der Klang bleiben; ein zweites Mal ändert nichts", () => {
  const sp = speicher({ "vk.lesen": { v: 3, vorzeichen: "b", bereich: "kern", klang: false, saetze: {}, noten: {} } }), stand = N.leseStand(sp);
  assert.deepEqual(N.setzeZurueck(stand), { noten: 0, bestwerte: 0 });
  N.schreibeStand(sp, stand);
  assert.deepEqual(N.leseEinstellung(sp, N.leseStand(sp)), { vorzeichen: "b", bereich: "kern", klang: false });
  const { sp: s2 } = gerät(), st2 = A.lesenOeffnen(s2);
  N.setzeZurueck(st2); const einmal = JSON.stringify(st2);
  assert.deepEqual(N.setzeZurueck(st2), { noten: 0, bestwerte: 0 }); assert.equal(JSON.stringify(st2), einmal);
});
test("Nach dem Zurücksetzen fängt der Stand von vorn an: alle Noten neu (gleiches Gewicht), der Kartenstapel-Zufall ändert sich nicht durch alte Fehler", () => {
  const stand = N.leerStand(); N.lerne(stand, [{ note: nach("d'"), richtig: false }]);
  assert.equal(N.gewichtAus(stand)(nach("d'")), 4);
  N.setzeZurueck(stand);
  for (const n of N.bereichNoten("kern")) assert.equal(N.gewichtAus(stand)(n), 3, n.id);
  const a = anteil(stand, satz("kern"), "d'", 5, 200);
  assert.ok(Math.abs(a - 1 / 8) < 0.025, `wieder gleich verteilt (${a})`);
});

// ---------------------------------------------------------------- Gesperrter Speicher
test("Gesperrter Speicher: der Stand je Note gilt im Speicher der Seite bis zum Neuladen – Lernen, Karte und Zurücksetzen gehen weiter, nichts wirft", () => {
  const gesperrt = { get localStorage() { throw new Error("gesperrt"); } };
  const sp = N.speicherOeffnen(gesperrt), stand = N.leseStand(sp);
  N.lerne(stand, [{ note: nach("d'"), richtig: false }]);
  assert.equal(N.schreibeStand(sp, stand), true, "schreibt in den Speicher der Seite");
  assert.equal(N.standAn(N.leseStand(sp), nach("d'")), "unsicher");
  N.setzeZurueck(stand); N.schreibeStand(sp, stand);
  assert.equal(N.standAn(N.leseStand(sp), nach("d'")), "neu");
  // ein Speicher, der beim Schreiben wirft: Lernen im Gedächtnis geht, Schreiben meldet false
  const voll = { getItem: () => null, setItem() { throw new Error("voll"); } }, st = N.leseStand(voll);
  assert.doesNotThrow(() => N.lerne(st, [{ note: nach("e'"), richtig: true, sek: 1 }]));
  assert.equal(N.schreibeStand(voll, st), false);
  assert.equal(N.standAn(st, nach("e'")), "geht");
  assert.doesNotThrow(() => N.setzeZurueck(st));
});

// ---------------------------------------------------------------- Die Seite (Quelltext): alles verdrahtet, nichts gefärbt
test("Seite: die Lernrunde zieht nach Gewicht, beide Runden schreiben in den Stand, die Karte und „Stand zurücksetzen“ sind verdrahtet", () => {
  const js = lies("docs/lesen/lesen.js"), html = lies("docs/lesen/index.html");
  assert.match(js, /N\.ziehen\(\{ satz: R\.satz, zufall: R\.zufall, runde: [^}]*gewicht: N\.gewichtAus\(stand\) \}\)/, "die Lernrunde zieht nach Gewicht");
  assert.match(js, /neueChallenge\(\{ satz: R\.satz, zufall: R\.zufall \}\)/, "die Challenge zieht reinen Zufall");
  assert.equal((js.match(/N\.lerne\(stand, R\.ergebnisse\)/g) || []).length, 2, "Lernrunde und Challenge tragen ihre Antworten ein");
  assert.match(js, /N\.antwortEintrag\(z, true\)/); assert.match(js, /N\.antwortEintrag\(z, false\)/);
  assert.match(js, /N\.setzeZurueck\(stand, s\);\s*\/\/[^\n]*\n\s*N\.schreibeStand\(speicher, stand\)/, "Zurücksetzen (im gewählten Schlüssel) schreibt den Stand");
  assert.match(js, /zeigeKarte\(true\)/); assert.match(js, /karteGruppenSvg/);
  // abgebrochene Runde schreibt nichts: die Abbruch-Funktion ruft weder lerne noch schreibeStand
  const zurueck = /function zurueckZumStart\(\) \{[\s\S]*?\n\}/.exec(js)[0];
  assert.doesNotMatch(zurueck, /lerne|schreibeStand|merke/);
  for (const idn of ["resetBtn", "rueckfrage", "loeschBtn", "resetAbbrBtn", "karteBtn", "karteAnsicht", "karte", "legende", "karteZeile", "karteZurueck"]) assert.match(html, new RegExp(`id="${idn}"`), idn);
  assert.match(html, /Ränge, Medaillen und freigeschaltete Bereiche[^<]*bleiben/, "die Rückfrage sagt, was bleibt");
  assert.doesNotMatch(html + js, /🔒/, "kein Schloss: das steht für geschützte Stücke");
});
test("Karte: die Noten sind nie gefärbt – der Stand steht nur in den Zeichen darunter (Scheibe mit ✓ ~ !, leerer Ring)", () => {
  const css = lies("docs/lesen/lesen.css").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const regel of css.match(/[^{}]*\{[^}]*\}/g)) {
    const [sel, rumpf] = [regel.slice(0, regel.indexOf("{")), regel.slice(regel.indexOf("{"))];
    if (/\.(nkopf|vz|schluessel|linie|hl|note|karte-svg(?![\w-]))/.test(sel) && /\.(nkopf|vz|schluessel|linie|hl|note)\b/.test(sel) && /karte|k-blatt|k-gruppe/.test(sel))
      assert.doesNotMatch(rumpf, /(fill|stroke|color)\s*:\s*(?!currentColor\b|none\b)[^;\s]/, `Noten auf der Karte gefärbt: ${sel.trim()}`);
    if (/\.k-(sitzt|geht|unsicher|neu)\b/.test(sel)) assert.doesNotMatch(sel, /\.(nkopf|vz|note|schluessel)/, "die Farben des Stands hängen an den Marken, nie an Noten");
  }
  assert.match(css, /\.k-sitzt circle \{ fill: var\(--ok-fest\); \}/); assert.match(css, /\.k-geht circle \{ fill: var\(--near-fest\); \}/);
  assert.match(css, /\.k-unsicher circle \{ fill: var\(--bad-fest\); \}/); assert.match(css, /\.k-neu circle \{ fill: none;/);
});
