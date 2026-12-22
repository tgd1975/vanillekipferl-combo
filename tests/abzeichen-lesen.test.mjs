// Medaillen des Notenlesetrainers (Konzept konzept/erledigt/notenlesen.md, Stufe 4, Abschnitt 6): je Set eine Medaille mit der Kennung `lesen.violin.<vorzeichen>.<bereich>` –
// Kennung mit vier Teilen, Ränge, Fortschritt, Titel, Meldung, das Nachträgliche aus `vk.lesen`, „ein Rang verschwindet nie“, Freischalten aus `vk.abzeichen`, Liste, Reihe, Übersicht.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as A from "../docs/js/abzeichen.js";
import * as N from "../docs/js/notenlesen.js";

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), "..");
const lies = (p) => readFileSync(join(WURZEL, p), "utf8");
function speicher(start = {}) {
  const m = new Map(Object.entries(start).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  const s = { schreibt: [], getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { s.schreibt.push(k); m.set(k, String(v)); }, m };
  return s;
}
const T0 = new Date(2026, 11, 22, 18, 3, 12), Z0 = "2026-12-22T18:03:12";
const T1 = new Date(2026, 11, 23, 9, 0, 0), Z1 = "2026-12-23T09:00:00";
const satz = (vorzeichen, bereich) => ({ vorzeichen, bereich });
const id = (vz, b) => N.medailleId(satz(vz, b));
const abz = (sp) => JSON.parse(sp.getItem(A.KEY));
const ctxVon = (sp, liste = []) => A.lies(sp, A.leseStand(sp), liste);
const lesenMed = (sp) => A.lesenMedaillen(ctxVon(sp));
const finde = (sp, kennung) => A.medaillen(ctxVon(sp)).find((m) => m.id === kennung);
// ein Satz in `vk.lesen` (Stufe 1 bis 3): Zahlen und Ränge mit Datum
const lesenSatz = (beste, raenge = {}, extra = {}) => ({ beste, tempo: null, runden: 1, raenge, ...extra });
const vkLesen = (saetze, v = 2) => ({ "vk.lesen": { v, vorzeichen: "ohne", bereich: "kern", klang: false, saetze } });
// wie die Seite am Ende einer Lernrunde: der Stand merkt die Runde, die Medaille bekommt den Rang
function runde(sp, s, richtig, tempo, jetzt = T0) {
  const stand = A.lesenOeffnen(sp);
  const ergebnisse = Array.from({ length: 20 }, (_, i) => ({ note: N.note(0), richtig: i < richtig, punkte: i < richtig ? 10 + Math.round(tempo * 5 / 100) : 0, sek: 1 }));
  const a = N.rundeAuswerten(ergebnisse);
  N.merkeRunde(stand, s, { ...a, rang: N.rangDerRunde({ richtig, n: 20, tempo }) }, N.datumZeit(jetzt));
  N.schreibeStand(sp, stand);
  return A.lesenGespielt(sp, { ...s, rang: N.rangDerRunde({ richtig, n: 20, tempo }) }, jetzt);
}

// ---------------------------------------------------------------- Kennung mit vier Teilen
test("Kennung: lesen.violin.<vorzeichen>.<bereich> für alle 16 Sets, in beide Richtungen", () => {
  const alle = N.alleSaetze();
  assert.equal(alle.length, 16);
  for (const s of alle) {
    const k = N.medailleId(s);
    assert.match(k, /^lesen\.violin\.(ohne|kreuz|b|gemischt)\.(kern|darueber|darunter|alle)$/);
    assert.equal(k.split(".").length, 4);
    assert.deepEqual(N.medailleSatz(k), s, k);
  }
  assert.equal(id("kreuz", "kern"), "lesen.violin.kreuz.kern");
  assert.equal(new Set(alle.map((s) => N.medailleId(s))).size, 16, "keine Kennung doppelt");
});

test("Kennung: was keine Kennung des Notenlesetrainers ist, ist keine – zu wenige oder zu viele Teile, unbekannter Schlüssel, Vorzeichen oder Bereich", () => {
  for (const k of ["lesen.violin.kreuz", "lesen.violin.kreuz.kern.x", "lesen.alt.kreuz.kern", "lesen.violin.doppel.kern", "lesen.violin.kreuz.mitte", "gesang.sequenzen", "stueck.stille-nacht.sopran", "lagen.gitarre.stamm", "", "lesen"])
    assert.equal(N.medailleSatz(k), null, k);
});

test("rangDef, meldungText und Titel kennen vier Teile; die Kennungen mit zwei oder drei Teilen sind unverändert", () => {
  const k = id("kreuz", "kern");
  assert.deepEqual(A.rangDef(k, "silber"), { titel: "Notenlesen · Kreuz · Kernoktave", name: null, einzeln: true });
  assert.equal(A.meldungText(k, "silber"), "🏅 Neues Abzeichen: Notenlesen · Kreuz · Kernoktave – Silber");   // der Wortlaut des Konzepts (6.1)
  assert.equal(A.meldungText(id("ohne", "darueber"), "bronze"), "🏅 Neues Abzeichen: Notenlesen · ohne Vorzeichen · Kern + darüber – Bronze");
  assert.equal(A.meldungText(id("gemischt", "alle"), "gold"), "🏅 Neues Abzeichen: Notenlesen · gemischt · alle drei Oktaven – Gold");
  assert.deepEqual(A.meldungen([{ id: k, rang: "bronze" }, { id: k, rang: "silber" }]), ["🏅 Neues Abzeichen: Notenlesen · Kreuz · Kernoktave – Silber"], "je Medaille nur der höchste neue Rang");
  // zwei und drei Teile wie bisher
  assert.deepEqual(A.rangDef("gesang.sequenzen", "bronze"), { titel: "Sequenzen", name: "Anfänger", einzeln: false });
  assert.deepEqual(A.rangDef("gesang.stimmlage", "gold"), { titel: "Stimmlage", name: null, einzeln: true });
  assert.equal(A.meldungText("stimmen.gitarre", "gold"), "🏅 Neues Abzeichen: Gestimmt – Gold");
  const stuecke = A.stueckeVon([{ id: "stille-nacht", title: "Stille Nacht", kurztitel: "Stille Nacht", year: 2026, abzeichen: "⭐", parts: [{ id: "sopran", kind: "voice", tile: { title: "Sopran", icon: "🎤" } }] }]);
  assert.equal(A.meldungText("stueck.stille-nacht.sopran", "silber", stuecke), "🏅 Sopran · Stille Nacht ist jetzt Silber: Ganzes Stück");
  assert.equal(A.meldungText("lied.stille-nacht.sopran", "bronze", stuecke), "🏅 Lied gesungen · Sopran · Stille Nacht ist jetzt Bronze");
  // eine Kennung mit vier Teilen gehört nie zu einem Stück: der vierte Teil wird nicht stillschweigend abgeschnitten
  assert.equal(A.rangDef("stueck.stille-nacht.sopran.kern", "silber", stuecke), null);
  assert.equal(A.rangDef("lied.stille-nacht.sopran.x", "silber", stuecke), null);
  assert.equal(A.rangDef("lesen.alt.kreuz.kern", "silber"), null, "unbekannter Schlüssel");
  assert.equal(A.meldungText("lesen.violin.kreuz.mitte", "silber"), "");
});

test("Kennung: vk.abzeichen merkt und liest Kennungen mit vier Teilen (der Stand wird nicht verworfen)", () => {
  const sp = speicher({ [A.KEY]: { v: 1, erreicht: { [id("kreuz", "kern")]: { bronze: Z0 }, "lesen.violin.kreuz.kern.x": { bronze: Z0 } } } });
  const st = A.leseStand(sp);
  assert.deepEqual(st.erreicht[id("kreuz", "kern")], { bronze: Z0 });
  A.lesenGespielt(sp, { ...satz("kreuz", "kern"), rang: "silber" }, T1);
  assert.deepEqual(abz(sp).erreicht[id("kreuz", "kern")], { bronze: Z0, silber: Z1 }, "Bronze behält ihr Datum, Silber kommt dazu");
  assert.ok(abz(sp).erreicht["lesen.violin.kreuz.kern.x"], "Fremdes im Stand bleibt stehen");
});

// ---------------------------------------------------------------- Zeichen, Titel, Motiv (E-17)
test("Zeichen der Medaille: Vorzeichen und Bereich (E-17) – ♯ ♭ ♯♭ oder nichts, nichts ↑ ↓ ↕", () => {
  const soll = { ohne: { kern: "", darueber: "↑", darunter: "↓", alle: "↕" }, kreuz: { kern: "♯", darueber: "♯↑", darunter: "♯↓", alle: "♯↕" },
    b: { kern: "♭", darueber: "♭↑", darunter: "♭↓", alle: "♭↕" }, gemischt: { kern: "♯♭", darueber: "♯♭↑", darunter: "♯♭↓", alle: "♯♭↕" } };
  for (const [v, zeile] of Object.entries(soll)) for (const [b, z] of Object.entries(zeile)) assert.equal(N.medailleZeichen(satz(v, b)), z, `${v} ${b}`);
  assert.equal(new Set(N.alleSaetze().map((s) => N.medailleZeichen(s))).size, 16, "16 Medaillen, 16 verschiedene Zeichen: in der Reihe der Startseite unterscheidbar");
  const sp = speicher(vkLesen({ "kreuz.kern": lesenSatz(13, { bronze: Z0 }) }));
  const m = finde(sp, id("kreuz", "kern"));
  assert.equal(m.motiv, "👀");
  assert.equal(m.zeichen, "♯");
  assert.equal(m.titel, "Notenlesen · Kreuz · Kernoktave");
  const gesperrt = A.lesenAlle(ctxVon(sp)).find((x) => x.satz.vorzeichen === "ohne" && x.satz.bereich === "darueber");   // gesperrt: nicht in der Liste, die Übersicht kennt es
  assert.equal(gesperrt.offen, false);
  assert.equal(gesperrt.m.titel, "Notenlesen · ohne Vorzeichen · Kern + darüber");
  assert.equal(gesperrt.m.zeichen, "↑");
  assert.equal(m.gruppe.id, "lesen"); assert.equal(m.gruppe.titel, "Notenlesetrainer"); assert.equal(m.gruppe.link, "lesen/");
  assert.equal(m.untergruppe, "Violinschlüssel");
  assert.equal(A.medailleText(m), "Notenlesen · Kreuz · Kernoktave, Bronze");
});

// ---------------------------------------------------------------- Ränge
test("Ränge: eine Runde trägt ihren Rang mit allen niedrigeren ein, mit Datum und Uhrzeit; höher schließt niedriger ein", () => {
  for (const [rang, soll] of [["bronze", ["bronze"]], ["silber", ["bronze", "silber"]], ["gold", ["bronze", "silber", "gold"]]]) {
    const sp = speicher();
    const neu = A.lesenGespielt(sp, { ...satz("kreuz", "kern"), rang }, T0);
    assert.deepEqual(neu, soll.map((r) => ({ id: id("kreuz", "kern"), rang: r })), rang);
    assert.deepEqual(abz(sp).erreicht[id("kreuz", "kern")], Object.fromEntries(soll.map((r) => [r, Z0])), rang);
    const m = finde(sp, id("kreuz", "kern"));
    assert.equal(m.rang, rang);
    assert.deepEqual(m.erreicht.map((e) => e.rang), soll);
    assert.equal(m.zeit, Z0);
    assert.equal(m.datumFehlt, false);
  }
});

test("Ränge aus echten Runden: 12 von 20 Bronze, 16 Silber, 19 mit Tempo 75 Gold, 19 ohne Tempo nur Silber, 11 nichts", () => {
  const s = satz("ohne", "kern");
  const falle = [[11, 90, null], [12, 0, "bronze"], [15, 0, "bronze"], [16, 0, "silber"], [18, 99, "silber"], [19, 74, "silber"], [19, 75, "gold"], [20, 100, "gold"]];
  for (const [richtig, tempo, soll] of falle) {
    const sp = speicher();
    const neu = runde(sp, s, richtig, tempo);
    assert.equal(finde(sp, id("ohne", "kern"))?.rang ?? null, soll, `${richtig} richtig, Tempo ${tempo}`);
    assert.equal(neu.length, soll ? ["bronze", "silber", "gold"].indexOf(soll) + 1 : 0);
  }
});

test("Ränge: ein Rang kommt nur einmal – dieselbe Runde noch einmal meldet nichts Neues, die Daten bleiben die ersten", () => {
  const sp = speicher();
  assert.equal(A.lesenGespielt(sp, { ...satz("b", "kern"), rang: "silber" }, T0).length, 2);
  assert.deepEqual(A.lesenGespielt(sp, { ...satz("b", "kern"), rang: "silber" }, T1), []);
  assert.deepEqual(A.lesenGespielt(sp, { ...satz("b", "kern"), rang: "gold" }, T1), [{ id: id("b", "kern"), rang: "gold" }], "nur Gold ist neu");
  assert.deepEqual(abz(sp).erreicht[id("b", "kern")], { bronze: Z0, silber: Z0, gold: Z1 });
});

test("Ränge: eine Runde ohne Rang, ein unbekannter Rang oder ein unbekanntes Set tragen nichts ein", () => {
  const sp = speicher();
  assert.deepEqual(A.lesenGespielt(sp, { ...satz("kreuz", "kern"), rang: null }, T0), []);
  assert.deepEqual(A.lesenGespielt(sp, { ...satz("kreuz", "kern"), rang: "platin" }, T0), []);
  assert.deepEqual(A.lesenGespielt(sp, { ...satz("doppel", "kern"), rang: "bronze" }, T0), []);
  assert.deepEqual(A.lesenGespielt(sp, {}, T0), []);
  assert.deepEqual(sp.schreibt, [], "nichts geschrieben");
});

// ---------------------------------------------------------------- Fortschritt je Rang (Abschnitt 4)
test("Fortschrittstexte: jeder Rang, mit und ohne Runden, Gold mit und ohne Tempo", () => {
  const f = (sp, vz, b) => finde(sp, id(vz, b)).blase.zeilen;
  // noch keine Runde, aber ein Rang im Stand (nach dem Zurücksetzen): die Texte nennen, was gebraucht wird
  const leer = speicher({ [A.KEY]: { v: 1, erreicht: { [id("ohne", "kern")]: { bronze: Z0 } } } });
  assert.deepEqual(f(leer, "ohne", "kern"), ["Bronze seit 22.12.2026", "Silber: noch keine Runde, gebraucht 16 von 20"]);
  // gespielt, noch nichts erreicht
  const a = speicher(vkLesen({ "kreuz.kern": lesenSatz(9) }));
  assert.deepEqual(f(a, "kreuz", "kern"), ["Bronze: bisher 9 von 20, gebraucht 12"]);
  assert.equal(finde(a, id("kreuz", "kern")).unter, "offen");
  assert.equal(finde(a, id("kreuz", "kern")).naechster.rang, "bronze");
  // Bronze: Silber ist der nächste
  const b = speicher(vkLesen({ "kreuz.kern": lesenSatz(14, { bronze: Z0 }) }));
  assert.deepEqual(f(b, "kreuz", "kern"), ["Bronze seit 22.12.2026", "Silber: bisher 14 von 20, gebraucht 16"]);
  assert.equal(finde(b, id("kreuz", "kern")).unter, "Bronze 22.12.");
  // Silber ohne Runde mit 19 richtigen: Gold braucht 19 richtige und Tempo
  const c = speicher(vkLesen({ "kreuz.kern": lesenSatz(17, { bronze: Z0, silber: Z0 }) }));
  assert.deepEqual(f(c, "kreuz", "kern"), ["Silber seit 22.12.2026", "Gold: bisher 17 von 20, gebraucht 19 und Tempo 75"]);
  // Silber, es gab eine Runde mit 19 richtigen: nur das Tempo fehlt
  const d = speicher(vkLesen({ "kreuz.kern": lesenSatz(19, { bronze: Z0, silber: Z0 }, { tempo: 72 }) }));
  assert.deepEqual(f(d, "kreuz", "kern"), ["Silber seit 22.12.2026", "Gold: Tempo bisher 72, gebraucht 75"]);
  // Gold: nichts fehlt
  const e = speicher(vkLesen({ "kreuz.kern": lesenSatz(20, { bronze: Z0, silber: Z0, gold: Z0 }, { tempo: 90 }) }));
  assert.deepEqual(f(e, "kreuz", "kern"), ["Gold seit 22.12.2026"]);
  assert.equal(finde(e, id("kreuz", "kern")).naechster, null);
  // dieselben Texte wie im Startbild des Trainers (N.fortschritt)
  for (const [sp, vz] of [[a, "kreuz"], [b, "kreuz"], [c, "kreuz"], [d, "kreuz"]]) {
    const stand = A.lesenOeffnen(sp), m = finde(sp, id(vz, "kern"));
    assert.equal(m.naechster.text, N.fortschritt(stand, satz(vz, "kern")));
  }
});

test("Fortschritt: fortschrittFuer nennt jeden Rang für sich, fortschritt den nächsten – gleiche Wörter wie bisher", () => {
  const stand = N.leerStand(); stand.saetze["ohne.kern"] = lesenSatz(14, { bronze: Z0 });
  const s = satz("ohne", "kern");
  assert.equal(N.fortschrittFuer(stand, s, "bronze"), "Bronze: bisher 14 von 20, gebraucht 12");
  assert.equal(N.fortschrittFuer(stand, s, "silber"), "Silber: bisher 14 von 20, gebraucht 16");
  assert.equal(N.fortschrittFuer(stand, s, "gold"), "Gold: bisher 14 von 20, gebraucht 19 und Tempo 75");
  assert.equal(N.fortschritt(stand, s), "Silber: bisher 14 von 20, gebraucht 16");
  assert.equal(N.fortschritt(N.leerStand(), s), "Bronze: noch keine Runde, gebraucht 12 von 20");
});

// ---------------------------------------------------------------- Welche Sets zählen (E-4, Leitlinie 6)
test("Liste und Reihe zeigen nur offene Sets – am Anfang die Kernoktaven, mit jedem Bronze eine Medaille mehr; „n von m“ zählt nur die gezeigten", () => {
  const sp = speicher(vkLesen({ "ohne.kern": lesenSatz(9) }));   // eine Lernrunde gespielt, kein Rang
  let l = lesenMed(sp);
  assert.deepEqual(l.map((m) => m.id), ["ohne", "kreuz", "b", "gemischt"].map((v) => id(v, "kern")), "die vier Kernoktaven");
  assert.deepEqual(A.zaehlen(l), { n: 0, von: 4 });
  // Bronze in „ohne · Kern“ öffnet „ohne · + darüber“ – und nur das
  A.lesenGespielt(sp, { ...satz("ohne", "kern"), rang: "bronze" }, T0);
  l = lesenMed(sp);
  assert.equal(l.length, 5);
  assert.ok(l.some((m) => m.id === id("ohne", "darueber")));
  assert.ok(!l.some((m) => m.id === id("kreuz", "darueber")), "Kreuz bleibt zu: die Vorzeichen öffnen je für sich");
  assert.deepEqual(A.zaehlen(l), { n: 1, von: 5 });
  // Bronze in „+ darüber“ öffnet „+ darunter“, dort Bronze „alle drei“
  A.lesenGespielt(sp, { ...satz("ohne", "darueber"), rang: "bronze" }, T0);
  assert.ok(lesenMed(sp).some((m) => m.id === id("ohne", "darunter")));
  assert.ok(!lesenMed(sp).some((m) => m.id === id("ohne", "alle")));
  A.lesenGespielt(sp, { ...satz("ohne", "darunter"), rang: "bronze" }, T0);
  assert.ok(lesenMed(sp).some((m) => m.id === id("ohne", "alle")));
  assert.equal(lesenMed(sp).length, 7);
  // Gruppe und Reihenfolge: nach dem Lagentrainer, vor dem Stimmgerät
  const namen = A.KATALOG.map((f) => f.name);
  assert.ok(A.KATALOG.indexOf(A.lesenMedaillen) > A.KATALOG.indexOf(A.lagenMedaillen) && A.KATALOG.indexOf(A.lesenMedaillen) < A.KATALOG.indexOf(A.stimmenMedaillen), namen.join());
});

test("Die Gruppe erscheint erst, wenn eine Lernrunde zu Ende gespielt ist (oder ein Rang da ist) – die Challenge allein genügt nicht", () => {
  assert.deepEqual(lesenMed(speicher()), []);
  assert.deepEqual(lesenMed(speicher(vkLesen({}))), []);
  assert.deepEqual(lesenMed(speicher(vkLesen({ "ohne.kern": { beste: 0, tempo: null, runden: 0, raenge: {}, challenge: { noten: 12, npm: 30, datum: Z0 } } }))), [], "nur die Challenge gespielt");
  assert.equal(lesenMed(speicher(vkLesen({ "ohne.kern": lesenSatz(3) }))).length, 4, "eine Lernrunde");
  assert.equal(lesenMed(speicher({ [A.KEY]: { v: 1, erreicht: { [id("b", "kern")]: { bronze: Z0 } } } })).length >= 4, true, "ein Rang ohne Stand des Trainers");
  // andere Gruppen bleiben, wie sie waren
  assert.deepEqual(A.medaillen(ctxVon(speicher())), []);
  const gr = A.gruppen(A.medaillen(ctxVon(speicher(vkLesen({ "ohne.kern": lesenSatz(3) })))));
  assert.deepEqual(gr.map((g) => g.gruppe.id), ["lesen"]);
  assert.equal(gr[0].untergruppen.length, 1);
  assert.equal(gr[0].untergruppen[0].titel, "Violinschlüssel");
});

// ---------------------------------------------------------------- Nachträgliches (Stufe 1 bis 3 → vk.abzeichen)
test("Nachträglich: die Ränge aus vk.lesen kommen mit ihrem Datum nach vk.abzeichen – beim Öffnen des Trainers und im allgemeinen Abgleich", () => {
  const roh = vkLesen({ "ohne.kern": lesenSatz(19, { bronze: "2026-12-20T10:00:00", silber: "2026-12-21T10:00:00" }), "kreuz.kern": lesenSatz(13, { bronze: "2026-12-22T09:00:00" }), "b.kern": lesenSatz(5) });
  for (const weg of ["trainer", "abgleich"]) {
    const sp = speicher(roh);
    const stand = weg === "trainer" ? A.lesenOeffnen(sp) : (A.abgleichen(sp, T1), null);
    assert.deepEqual(abz(sp).erreicht[id("ohne", "kern")], { bronze: "2026-12-20T10:00:00", silber: "2026-12-21T10:00:00" }, weg);
    assert.deepEqual(abz(sp).erreicht[id("kreuz", "kern")], { bronze: "2026-12-22T09:00:00" }, weg);
    assert.equal(abz(sp).erreicht[id("b", "kern")], undefined, "ohne Rang nichts nachzutragen");
    if (stand) assert.equal(N.rangVon(stand, satz("ohne", "kern")), "silber");
    // die Medaille trägt das Datum des Rangs, nicht das des Nachtragens
    const m = finde(sp, id("ohne", "kern"));
    assert.equal(m.zeit, "2026-12-21T10:00:00");
    assert.equal(m.unter, "Silber 21.12.");
    assert.equal(m.datumFehlt, false);
    // zweimal: nichts Neues, nichts geschrieben
    const n = sp.schreibt.length;
    A.lesenOeffnen(sp); A.abgleichen(sp, T1);
    assert.equal(sp.schreibt.length, n, weg);
  }
});

test("Nachträglich: Stand der Version 1 (Stufe 1, 2) wird genauso übernommen; ein Gold ohne Bronze und Silber bekommt sie mit demselben Datum (höher schließt niedriger ein)", () => {
  const sp = speicher(vkLesen({ "ohne.kern": { beste: 20, tempo: 90, runden: 2, raenge: { gold: "2026-12-22T09:00:00" } } }, 1));
  A.lesenOeffnen(sp);
  assert.deepEqual(abz(sp).erreicht[id("ohne", "kern")], { bronze: "2026-12-22T09:00:00", silber: "2026-12-22T09:00:00", gold: "2026-12-22T09:00:00" });
});

test("Nachträglich: ein Rang, den vk.abzeichen schon hat, behält sein Datum; vk.lesen überschreibt nichts", () => {
  const sp = speicher({ ...vkLesen({ "ohne.kern": lesenSatz(17, { bronze: "2026-12-20T10:00:00", silber: "2026-12-21T10:00:00" }) }), [A.KEY]: { v: 1, erreicht: { [id("ohne", "kern")]: { bronze: "2026-12-19T08:00:00" } } } });
  A.lesenOeffnen(sp);
  assert.deepEqual(abz(sp).erreicht[id("ohne", "kern")], { bronze: "2026-12-19T08:00:00", silber: "2026-12-21T10:00:00" });
});

test("Nachträglich: kaputte oder unvollständige Einträge in vk.lesen bringen nichts durcheinander", () => {
  for (const roh of ["{kaputt", "null", '{"v":2,"saetze":5}', JSON.stringify({ v: 2, saetze: { "ohne.kern": { raenge: { bronze: "gestern" } }, "unbekannt.kern": { raenge: { bronze: Z0 } } } })]) {
    const sp = speicher({ "vk.lesen": roh });
    assert.doesNotThrow(() => A.lesenOeffnen(sp), roh);
    assert.doesNotThrow(() => A.abgleichen(sp, T0), roh);
    assert.deepEqual(abz(sp)?.erreicht ?? {}, {}, roh);
    assert.deepEqual(lesenMed(sp), [], roh);
  }
  // gesperrter Speicher
  const gesperrt = { getItem() { throw new Error("gesperrt"); }, setItem() { throw new Error("gesperrt"); } };
  assert.doesNotThrow(() => A.lesenOeffnen(gesperrt));
  assert.doesNotThrow(() => A.lesenGespielt(gesperrt, { ...satz("ohne", "kern"), rang: "bronze" }, T0));
});

// ---------------------------------------------------------------- Ein Rang verschwindet nie
test("Ein Rang verschwindet nie: schlechtere Runde, fehlender oder zurückgesetzter Stand des Trainers, kaputtes vk.lesen", () => {
  const s = satz("ohne", "kern"), k = id("ohne", "kern");
  const sp = speicher();
  runde(sp, s, 17, 50, T0);   // Silber
  assert.equal(finde(sp, k).rang, "silber");
  runde(sp, s, 2, 0, T1);     // eine schlechte Runde danach
  assert.equal(finde(sp, k).rang, "silber");
  assert.deepEqual(abz(sp).erreicht[k], { bronze: Z0, silber: Z0 });
  // vk.lesen weg (Zurücksetzen, Gerät aufgeräumt): Medaille, Rang und Freigeschaltetes bleiben
  sp.m.delete("vk.lesen");
  assert.equal(finde(sp, k).rang, "silber");
  assert.equal(finde(sp, k).zeit, Z0);
  assert.ok(lesenMed(sp).some((m) => m.id === id("ohne", "darueber")), "„+ darüber“ bleibt offen");
  assert.equal(N.offen(A.lesenOeffnen(sp), satz("ohne", "darueber")), true);
  // vk.lesen kaputt
  sp.m.set("vk.lesen", "{kaputt");
  assert.equal(finde(sp, k).rang, "silber");
  assert.equal(N.rangVon(A.lesenOeffnen(sp), s), "silber");
  // der Abgleich entfernt nichts
  A.abgleichen(sp, T1);
  assert.deepEqual(abz(sp).erreicht[k], { bronze: Z0, silber: Z0 });
  // vk.lesen mit leerem Satz, derselbe Fortschritt von vorn: der Rang bleibt, der Fortschritt zählt neu
  sp.m.set("vk.lesen", JSON.stringify({ v: 2, saetze: { "ohne.kern": { beste: 0, tempo: null, runden: 0, raenge: {} } } }));
  const m = finde(sp, k);
  assert.equal(m.rang, "silber");
  assert.equal(m.naechster.text, "Gold: bisher 0 von 20, gebraucht 19 und Tempo 75");
  // und die Runde schreibt den Rang nach vk.lesen zurück, ohne vk.abzeichen zu verkleinern
  runde(sp, s, 13, 0, T1);
  assert.deepEqual(abz(sp).erreicht[k], { bronze: Z0, silber: Z0 });
});

test("Freischalten liest vk.abzeichen: ein Rang dort öffnet den nächsten Bereich, auch wenn vk.lesen nichts davon weiß", () => {
  const sp = speicher({ [A.KEY]: { v: 1, erreicht: { [id("kreuz", "kern")]: { bronze: Z0 }, [id("b", "kern")]: { bronze: Z0 }, [id("b", "darueber")]: { bronze: Z0 } } } });
  const stand = A.lesenOeffnen(sp);
  assert.equal(N.offen(stand, satz("kreuz", "darueber")), true);
  assert.equal(N.offen(stand, satz("b", "darunter")), true);
  assert.equal(N.offen(stand, satz("kreuz", "darunter")), false);
  assert.equal(N.offen(stand, satz("ohne", "darueber")), false, "ohne hat keinen Rang");
  assert.equal(N.offen(stand, satz("gemischt", "darueber")), false);
  // dieselbe Rechnung beim Lesen des Stands der Seite, und die Wahl fällt nicht auf die Kernoktave zurück
  const sp2 = speicher({ [A.KEY]: { v: 1, erreicht: { [id("kreuz", "kern")]: { bronze: Z0 } } }, "vk.lesen": { v: 2, vorzeichen: "kreuz", bereich: "darueber" } });
  const stand2 = A.lesenOeffnen(sp2);
  assert.deepEqual(N.leseEinstellung(sp2, stand2), { vorzeichen: "kreuz", bereich: "darueber", klang: true });
  assert.deepEqual(N.leseEinstellung(sp2, N.leseStand(sp2)), { vorzeichen: "kreuz", bereich: "kern", klang: true }, "ohne die Ränge aus vk.abzeichen wäre das Set noch gesperrt");
  // „Nächstes Set“ überspringt gesperrte, nimmt aber die aus vk.abzeichen geöffneten
  assert.deepEqual(N.naechstesSatz(stand2, satz("kreuz", "kern")), satz("b", "kern"));
  assert.ok(N.alleSaetze().filter((x) => N.offen(stand2, x)).some((x) => N.satzKey(x) === "kreuz.darueber"));
  // mitMedaillen verändert den Stand nicht, den es bekommt
  const roh = N.leerStand(); const mit = N.mitMedaillen(roh, { [id("ohne", "kern")]: { bronze: Z0 } });
  assert.deepEqual(roh, { saetze: {}, noten: {} });
  assert.equal(N.rangVon(mit, satz("ohne", "kern")), "bronze");
});

// ---------------------------------------------------------------- Liste, Reihe, Übersicht
test("Startseiten-Reihe: Medaillen mit Rang, die zuletzt gestiegene zuerst – neben allen anderen Gruppen", () => {
  const sp = speicher({ ...vkLesen({ "ohne.kern": lesenSatz(19, { bronze: "2026-12-20T10:00:00", silber: "2026-12-21T10:00:00" }), "kreuz.kern": lesenSatz(13, { bronze: "2026-12-22T09:00:00" }), "b.kern": lesenSatz(3) }),
    [A.KEY]: { v: 1, erreicht: { "stimmen.gitarre": { gold: "2026-12-21T12:00:00" } }, stimmen: { gitarre: "2026-12-21T12:00:00" } } });
  A.abgleichen(sp, T1);
  const r = A.reihe(A.medaillen(ctxVon(sp)));
  assert.deepEqual(r.map((m) => m.id), [id("kreuz", "kern"), "stimmen.gitarre", id("ohne", "kern")]);
  assert.deepEqual(r.map((m) => m.motiv), ["👀", "🎚", "👀"]);
  // „neu“ nach dem letzten Blick in die Liste
  assert.equal(A.istNeu(r[0], "2026-12-22T08:00:00"), true);
  assert.equal(A.istNeu(r[0], "2026-12-22T10:00:00"), false);
  assert.equal(A.istNeu(r[2], null), true);
});

test("Übersicht der Sets: 4 × 4, Zeilen ohne · Kreuz · B · gemischt, Spalten Kern · + darüber · + darunter · alle drei; Medaille, Bestwert, was ein gesperrtes Feld öffnet", () => {
  const sp = speicher(vkLesen({ "ohne.kern": lesenSatz(17, { bronze: Z0, silber: Z0 }, { challenge: { noten: 37, npm: 50, datum: Z0 } }), "kreuz.kern": lesenSatz(9) }));
  const u = A.lesenUebersicht(ctxVon(sp));
  assert.deepEqual(u.map((z) => z.vorzeichen), ["ohne", "kreuz", "b", "gemischt"]);
  for (const z of u) assert.deepEqual(z.felder.map((f) => f.satz.bereich), ["kern", "darueber", "darunter", "alle"]);
  assert.equal(u.flatMap((z) => z.felder).length, 16);
  const feld = (v, b) => u.find((z) => z.vorzeichen === v).felder.find((f) => f.satz.bereich === b);
  assert.equal(feld("ohne", "kern").m.rang, "silber");
  assert.deepEqual(feld("ohne", "kern").challenge, { noten: 37, npm: 50, datum: Z0 });
  assert.equal(feld("ohne", "kern").offen, true);
  assert.equal(feld("kreuz", "kern").m.rang, null);
  assert.equal(feld("kreuz", "kern").challenge, null);
  assert.equal(feld("ohne", "darueber").offen, true, "Bronze in Kern öffnet + darüber");
  assert.equal(feld("ohne", "darueber").sperr, "");
  assert.equal(feld("kreuz", "darueber").offen, false);
  assert.equal(feld("kreuz", "darueber").sperr, "öffnet sich mit Bronze in Kreuz · Kern");
  assert.equal(feld("gemischt", "alle").sperr, "öffnet sich mit Bronze in gemischt · Kern + darunter");
  assert.equal(feld("b", "kern").sperr, "");
  // auch gesperrte Felder tragen eine Medaille (die Übersicht zeigt sie blass)
  assert.equal(feld("gemischt", "alle").m.id, id("gemischt", "alle"));
  // ohne jeden Stand: die vier Kernoktaven offen, sonst nichts
  const leer = A.lesenUebersicht(ctxVon(speicher()));
  assert.deepEqual(leer.flatMap((z) => z.felder).filter((f) => f.offen).map((f) => N.satzKey(f.satz)), ["ohne.kern", "kreuz.kern", "b.kern", "gemischt.kern"]);
});

test("Liste: die Medaillen jeder Gruppe haben, was Liste und Sprechblase brauchen (Titel, Zeichen, Link, Zeilen, unter)", () => {
  const sp = speicher(vkLesen({ "ohne.kern": lesenSatz(13, { bronze: Z0 }), "kreuz.kern": lesenSatz(2) }));
  for (const m of lesenMed(sp)) {
    assert.equal(m.bereich, "lesen");
    assert.match(m.titel, /^Notenlesen · /);
    assert.equal(m.link, "lesen/?schluessel=violin");
    assert.ok(m.blase.zeilen.length >= 1, m.id);
    assert.equal(m.blase.link.href, "lesen/?schluessel=violin");
    assert.equal(m.blase.link.text, "Zum Notenlesetrainer");
    assert.equal(m.raenge.length, 3);
    assert.ok(m.unter, m.id);
    assert.deepEqual(m.satz, N.medailleSatz(m.id));
  }
  assert.equal(finde(sp, id("kreuz", "kern")).unter, "offen");
  assert.equal(finde(sp, id("ohne", "kern")).unter, "Bronze 22.12.");
});

// ---------------------------------------------------------------- Ablauf wie die Seite
test("Ablauf: Runde um Runde bis Gold – Meldung nur beim neuen Rang, Bereiche öffnen sich, vk.lesen und vk.abzeichen bleiben gleich", () => {
  const sp = speicher();
  const s = satz("kreuz", "kern");
  assert.deepEqual(A.meldungen(runde(sp, s, 10, 0, T0)), [], "unter 60 %: keine Medaille, keine Meldung");
  assert.deepEqual(A.meldungen(runde(sp, s, 13, 0, T0)), ["🏅 Neues Abzeichen: Notenlesen · Kreuz · Kernoktave – Bronze"]);
  assert.deepEqual(A.meldungen(runde(sp, s, 14, 0, T1)), [], "wieder Bronze: nichts Neues");
  assert.ok(N.offen(A.lesenOeffnen(sp), satz("kreuz", "darueber")));
  assert.deepEqual(A.meldungen(runde(sp, s, 17, 0, T1)), ["🏅 Neues Abzeichen: Notenlesen · Kreuz · Kernoktave – Silber"]);
  assert.deepEqual(A.meldungen(runde(sp, s, 20, 100, T1)), ["🏅 Neues Abzeichen: Notenlesen · Kreuz · Kernoktave – Gold"]);
  assert.deepEqual(abz(sp).erreicht[id("kreuz", "kern")], { bronze: Z0, silber: Z1, gold: Z1 });
  // vk.lesen trägt dieselben Ränge (Stufe 1 bis 3 bleiben lesbar und geschrieben)
  assert.deepEqual(Object.keys(N.leseStand(sp).saetze["kreuz.kern"].raenge), ["bronze", "silber", "gold"]);
  assert.equal(JSON.parse(sp.getItem("vk.lesen")).v, 4);   // seit Stufe 6 Version 4 (der Bass unter `bass`); Version 1 bis 3 bleiben lesbar
});

// ---------------------------------------------------------------- Seiten (Quelltexte)
test("Seiten: Trainer hat Übersicht und Medaillen-Platz, lädt medaille.css; Liste kennt Gruppe und Raster; Startseite braucht nichts Neues", () => {
  const html = lies("docs/lesen/index.html");
  assert.match(html, /id="uebersicht"/);
  assert.match(html, /id="uebersichtInhalt"/);
  assert.match(html, /id="startMedaille"/);
  assert.match(html, /id="eMedaille"/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/medaille\.css/);
  const js = lies("docs/lesen/lesen.js");
  assert.match(js, /A\.lesenGespielt\(/, "die Runde trägt ihren Rang in die Medaille ein");
  assert.match(js, /A\.lesenOeffnen\(/, "Nachträgliches und Freischalten aus vk.abzeichen");
  assert.match(js, /A\.meldungen\(/);
  const liste = lies("docs/abzeichen/abzeichen.js");
  assert.match(liste, /lesen: "👀"/);
  assert.match(liste, /lesenRaster/);
  assert.match(lies("docs/index.html"), /holeMedaillen/, "die Reihe der Startseite holt alle Medaillen über den Katalog");
});
