// Abzeichen Stufe 2 (Konzept konzept/erledigt/abzeichen.md 4.1, 4.2, 5.3, 6.2, 6.3, 7.2, 7.3, E-2, E-3, E-9, E-10, E-12): die Stücke – Medaille je Stück und Stimme
// (Alle Teile, Ganzes Stück, Auftrittsreif) und daneben die für „langsam“ (Alle Teile, Ganzes Stück, Sitzt sicher), „Lied gesungen“, „Zweite Stimme“, das Motiv je Stück, `nTeile` im Lernpfad und der Aufbau der Seiten aus den Quelltexten.
// Alles Rechnen steht in docs/js/abzeichen.js ohne Browser; der Stand der Übungsseite kommt über kurs.js (mit einem Speicher als `localStorage`).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as A from "../docs/js/abzeichen.js";
import * as K from "../docs/js/kurs.js";
import { sterne } from "../docs/js/bewertung.js";
import { DOCS, WURZEL } from "./stuecke.mjs";

const lies = (p) => readFileSync(join(WURZEL, p), "utf8");
function speicher(start = {}) {
  const m = new Map(Object.entries(start).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  const s = { schreibt: [], getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { s.schreibt.push(k); m.set(k, String(v)); }, removeItem: (k) => m.delete(k), m };
  return s;
}
const T0 = new Date(2026, 11, 22, 18, 3, 12), Z0 = "2026-12-22T18:03:12";
const T1 = new Date(2026, 11, 23, 9, 0, 0), Z1 = "2026-12-23T09:00:00";
const abz = (sp) => JSON.parse(sp.getItem(A.KEY));
const kachel = (icon, titel, sub = "") => ({ icon, title: titel, sub });
const LISTE = { stuecke: [
  { id: "stille-nacht", title: "Stille Nacht, heilige Nacht", kurztitel: "Stille Nacht", year: 2026, order: 1, abzeichen: "⭐", parts: [
    { id: "sopran", name: "Sopran (Melodie)", kind: "voice", tile: kachel("🎤", "Sopran", "Melodie") },
    { id: "alt1", name: "Alt 1", kind: "voice", tile: kachel("🎤", "Alt 1", "Gesang") },
    { id: "gitarre", name: "Gitarre", kind: "fretted", tile: kachel("🎸", "Gitarre", "Noten mit Bund") },
    { id: "uke-high", name: "Ukulele (hohes g)", kind: "fretted", tile: kachel("🪕", "Ukulele", "hohes g") },
    { id: "uke-low", name: "Ukulele (low G)", kind: "fretted", tile: kachel("🪕", "Ukulele", "low G") },
    { id: "klavier", name: "Klavier", kind: "keys", tile: kachel("🎹", "Klavier", "Timing") } ] },
  { id: "canon", title: "Canon in D", kurztitel: "Canon in D", year: 2026, order: 2, protected: true, parts: [   // ohne Motiv: das Feld kommt erst mit der Action des privaten Repos
    { id: "gitarre1", name: "Gitarre 1", kind: "fretted", tile: kachel("🎸", "Gitarre 1", "Melodie") },
    { id: "gitarre2", name: "Gitarre 2", kind: "fretted", tile: kachel("🎸", "Gitarre 2", "Begleitung") } ] },
  { id: "stille-nacht-2025", title: "Stille Nacht, heilige Nacht", kurztitel: "Stille Nacht", year: 2025, order: 1, abzeichen: "🌟", parts: [
    { id: "sopran", name: "Sopran", kind: "voice", tile: kachel("🎤", "Sopran", "Melodie") } ] },
] };
const ST = A.stueckeVon(LISTE);
const SN = (id) => `stueck.stille-nacht.${id}`;
const LN = (id) => `langsam.stille-nacht.${id}`;

// Stand der Übungsseite: Teile (alle im Tempo), „Ganzes Stück im Tempo“ mit best %, aufgebaut über kurs.js-Format
const R = (best) => ({ geuebt: true, mitMikro: true, best, sterne: sterne(best), letzt: best });
const OHNE = { geuebt: true };   // ohne Mikrofon bis zum Ende gelaufen
function kurs(schritte, extra = {}) { return { teile: K.TEILE_STAND, schritte, n: 15, ...extra }; }
const teileAlle = (n, wert, art = "tempo") => Object.fromEntries(Array.from({ length: n }, (_, i) => [`teil${i + 1}-${art}`, wert]));
const kursKey = (s, p) => `vk.kurs.${s}.${p}`;
const ctxVon = (sp, liste = LISTE) => A.lies(sp, A.leseStand(sp), liste);
const medaillen = (sp, liste = LISTE) => A.medaillen(ctxVon(sp, liste));
const finde = (sp, id, liste = LISTE) => medaillen(sp, liste).find((m) => m.id === id);

// ---------------------------------------------------------------- Liste und Motiv
test("Liederliste: Stücke bereinigt, Motiv aus `abzeichen`, ohne Motiv 🎵, kaputte Einträge fallen weg", () => {
  assert.equal(ST.find((s) => s.id === "stille-nacht").motiv, "⭐");
  assert.equal(ST.find((s) => s.id === "canon").motiv, "🎵", "ein geschütztes Stück ohne Motiv in der Liste (bis die Action läuft)");
  assert.deepEqual(A.stueckeVon(null), []);
  assert.deepEqual(A.stueckeVon({ stuecke: [null, 3, { id: "A B", parts: [] }, { id: "x" }, { id: "gut", parts: [null, { id: "../x" }, { id: "p" }] }] }).map((s) => [s.id, s.parts.length]), [["gut", 1]]);
  assert.deepEqual(A.stueckeVon(ST), ST, "ein zweites Bereinigen ändert nichts");
});

test("Titel: Kurztitel des Stücks, Kacheltitel der Stimme; gleicher Kacheltitel → Untertitel; derselbe Kurztitel in zwei Jahren → Jahr", () => {
  const sp = speicher({ [kursKey("stille-nacht", "sopran")]: kurs({}), [kursKey("stille-nacht", "uke-high")]: kurs({}), [kursKey("stille-nacht", "uke-low")]: kurs({}), [kursKey("stille-nacht-2025", "sopran")]: kurs({}) });
  assert.equal(finde(sp, SN("sopran")).titel, "Sopran · Stille Nacht (2026)");
  assert.equal(finde(sp, "stueck.stille-nacht-2025.sopran").titel, "Sopran · Stille Nacht (2025)");
  assert.equal(finde(sp, SN("uke-high")).titel, "Ukulele · hohes g · Stille Nacht (2026)");
  assert.equal(finde(sp, SN("uke-low")).kurz, "Ukulele · low G");
  const einzeln = speicher({ [kursKey("canon", "gitarre1")]: kurs({}) });
  assert.equal(finde(einzeln, "stueck.canon.gitarre1").titel, "Gitarre 1 · Canon in D");
});

// ---------------------------------------------------------------- Ränge der Stimme (4.1, E-2, E-3)
test("Eine Medaille je Stimme mit Stand, offen mit Fortschritt – nur für Stimmen, deren vk.kurs-Stand es gibt (Leitlinie 6)", () => {
  assert.deepEqual(medaillen(speicher()).filter((m) => m.bereich === "stuecke"), [], "nichts geübt: keine Medaille");
  const sp = speicher({ [kursKey("stille-nacht", "sopran")]: kurs({}, { nTeile: 6 }) });
  const ms = medaillen(sp).filter((m) => m.bereich === "stuecke");
  assert.deepEqual(ms.map((m) => m.id), [LN("sopran"), SN("sopran")], "die Gitarre wurde nie geöffnet: keine offene Medaille; „langsam“ steht vor „im Tempo“");
  const m = ms[1];
  assert.equal(m.rang, null);
  assert.equal(m.motiv, "⭐");
  assert.equal(m.zeichen, "🎤");
  assert.deepEqual(m.raenge, [{ rang: "bronze", name: "Alle Teile" }, { rang: "silber", name: "Ganzes Stück" }, { rang: "gold", name: "Auftrittsreif" }]);
  assert.equal(m.unter, "Bronze: 0 von 6");
  assert.equal(m.blase.zeilen[0], "Bronze „Alle Teile“: 0 von 6 Teilen im Tempo");
  assert.deepEqual(m.blase.link, { text: "Zur Übungsseite", href: "viewer/?song=stille-nacht&part=sopran" });
});

test("Bronze „Alle Teile“: jeder Teil im Tempo geschafft; „geübt“ ohne Mikrofon zählt hier (E-2), ein Teil mit Mikrofon unter ★★ nicht", () => {
  const sp = speicher({ [kursKey("stille-nacht", "sopran")]: kurs({ ...teileAlle(6, OHNE), "teil3-tempo": R(70) }, { nTeile: 6 }) });
  assert.equal(finde(sp, SN("sopran")).rang, null);
  assert.equal(finde(sp, SN("sopran")).unter, "Bronze: 5 von 6");
  sp.setItem(kursKey("stille-nacht", "sopran"), JSON.stringify(kurs({ ...teileAlle(6, OHNE), "teil3-tempo": R(82) }, { nTeile: 6 })));
  const m = finde(sp, SN("sopran"));
  assert.equal(m.rang, "bronze");
  assert.equal(m.rangName, "Alle Teile");
  assert.equal(m.naechster.rang, "silber");
  assert.equal(m.naechster.text, "Silber „Ganzes Stück“: braucht eine Aufnahme mit Mikrofon („Das ganze Stück – im Tempo“)");
  // auch die langsamen Teile und das ganze Stück ohne Mikrofon geben nichts darüber hinaus
  sp.setItem(kursKey("stille-nacht", "sopran"), JSON.stringify(kurs({ ...teileAlle(6, OHNE), "ganz-tempo": OHNE, "ganz-langsam": OHNE, "teil1-langsam": R(99) }, { nTeile: 6 })));
  assert.equal(finde(sp, SN("sopran")).rang, "bronze", "ohne Mikrofon nur Bronze (E-2)");
});

test("Silber „Ganzes Stück“ ab 80 %, Gold „Auftrittsreif“ ab 95 % – nur „Ganzes Stück im Tempo“ mit Mikrofon; höher schließt niedriger ein (E-3)", () => {
  const nur = (best) => speicher({ [kursKey("stille-nacht", "gitarre")]: kurs({ "ganz-tempo": R(best), "ganz-langsam": R(99) }, { nTeile: 6 }) });
  assert.equal(finde(nur(79), SN("gitarre")).rang, null);
  const mitTeilen = speicher({ [kursKey("stille-nacht", "gitarre")]: kurs({ ...teileAlle(6, OHNE), "ganz-tempo": R(79) }, { nTeile: 6 }) });
  assert.equal(finde(mitTeilen, SN("gitarre")).rang, "bronze");
  assert.equal(finde(mitTeilen, SN("gitarre")).blase.zeilen.at(-1), "Silber „Ganzes Stück“: bisher 79 %, gebraucht 80 %");
  assert.equal(finde(mitTeilen, SN("gitarre")).unter, "Bronze · Datum folgt", "ohne Abgleich noch ohne Datum");
  assert.equal(finde(nur(79), SN("gitarre")).unter, "Bronze: 0 von 6");
  const s = finde(nur(80), SN("gitarre"));
  assert.equal(s.rang, "silber");
  assert.deepEqual(s.erreicht.map((e) => e.rang), ["bronze", "silber"], "Silber bringt Bronze mit, auch ohne alle Teile");
  assert.equal(s.naechster.text, "Gold „Auftrittsreif“: bisher 80 %, gebraucht 95 %");
  assert.equal(s.unter, "Silber · Datum folgt", "ohne Abgleich noch ohne Datum");
  const g = finde(nur(95), SN("gitarre"));
  assert.equal(g.rang, "gold");
  assert.deepEqual(g.erreicht.map((e) => e.rang), ["bronze", "silber", "gold"]);
  assert.equal(g.naechster, null);
  // ein anderer Schritt zählt nicht
  const andere = speicher({ [kursKey("stille-nacht", "gitarre")]: kurs({ "zeile1": R(99), "ganz-langsam": R(99), "teil2-langsam": R(99) }, { nTeile: 6 }) });
  assert.equal(finde(andere, SN("gitarre")).rang, null);
});

test("Grenzen: 80 und 95 Prozent sind ★★ und ★★★ der Übungsseite (Sterne-Grenzen unverändert)", () => {
  assert.equal(sterne(A.STUECK_PROZENT.silber), 2);
  assert.equal(sterne(A.STUECK_PROZENT.silber - 1), 1);
  assert.equal(sterne(A.STUECK_PROZENT.gold), 3);
  assert.equal(sterne(A.STUECK_PROZENT.gold - 1), 2);
  assert.deepEqual(A.LIED_GRENZE, { bronze: 60, silber: 80, gold: 95 });
});

test("Ohne `nTeile` ist die Zahl der Teile unbekannt: Bronze erst mit nTeile (7.3), die Sprechblase sagt „Teile: Übungsseite einmal öffnen“", () => {
  const sp = speicher({ [kursKey("stille-nacht", "sopran")]: kurs({ ...teileAlle(6, OHNE) }) });
  const m = finde(sp, SN("sopran"));
  assert.equal(m.rang, null);
  assert.equal(m.blase.zeilen[0], "Teile: Übungsseite einmal öffnen");
  assert.equal(m.unter, "Bronze: Seite öffnen");
  assert.deepEqual(A.abgleichen(sp, T0, LISTE).neu, [], "ohne nTeile gibt es auch nachträglich kein Bronze");
  // die Übungsseite trägt nTeile ein → Bronze, mit dem Zeitpunkt des Erkennens
  const o = JSON.parse(sp.getItem(kursKey("stille-nacht", "sopran"))); o.nTeile = 6;
  sp.setItem(kursKey("stille-nacht", "sopran"), JSON.stringify(o));
  assert.deepEqual(A.abgleichen(sp, T1, LISTE).neu, [{ id: SN("sopran"), rang: "bronze" }]);
  assert.equal(abz(sp).erreicht[SN("sopran")].bronze, Z1);
  // Silber aus vorhandenem Stand gibt es auch ohne nTeile – und Bronze kommt mit (E-3)
  const sp2 = speicher({ [kursKey("stille-nacht", "sopran")]: kurs({ "ganz-tempo": R(88) }) });
  assert.deepEqual(A.abgleichen(sp2, T0, LISTE).neu, [{ id: SN("sopran"), rang: "bronze" }, { id: SN("sopran"), rang: "silber" }]);
  assert.deepEqual(abz(sp2).erreicht[SN("sopran")], { bronze: Z0, silber: Z0 });
});

test("TEILE_STAND alt: Ergebnisse der Teile und nTeile gelten nicht (wie der Lernpfad); Ganzes Stück bleibt", () => {
  const alt = { teile: K.TEILE_STAND - 1, schritte: { ...teileAlle(6, OHNE), "ganz-tempo": R(96) }, nTeile: 6, n: 15 };
  const sp = speicher({ [kursKey("stille-nacht", "sopran")]: alt });
  const k = A.kursLesen(sp, "stille-nacht", "sopran");
  assert.equal(k.nTeile, null);
  assert.deepEqual(Object.keys(k.schritte), ["ganz-tempo"]);
  assert.equal(finde(sp, SN("sopran")).rang, "gold");
  const ohneFeld = speicher({ [kursKey("stille-nacht", "sopran")]: { schritte: teileAlle(6, OHNE), nTeile: 6 } });
  assert.equal(A.kursLesen(ohneFeld, "stille-nacht", "sopran").nTeile, null, "ohne `teile` im Stand: alt");
  // kurs.js selbst verwirft nTeile beim Lesen eines alten Stands
  globalThis.localStorage = speicher({ [kursKey("stille-nacht", "sopran")]: alt });
  try {
    const st = K.stand({ id: "stille-nacht" }, { id: "sopran" });
    assert.equal(st.nTeile, undefined);
    assert.deepEqual(Object.keys(st.schritte), ["ganz-tempo"]);
  } finally { delete globalThis.localStorage; }
});

test("Kaputter Stand der Übungsseite: Müll, falsche Typen – keine Medaille, kein Fehler", () => {
  for (const roh of ["{kaputt", "null", "[1]", '"x"', "5", '{"schritte":5}', '{"teile":2,"schritte":{"ganz-tempo":5,"teil1-tempo":null},"nTeile":"6"}', '{"teile":2,"schritte":{"ganz-tempo":{"mitMikro":true,"best":"viel"},"ganz-langsam":{"mitMikro":true,"best":"viel"},"teil1-langsam":7},"nTeile":-3}']) {
    const sp = speicher({ [kursKey("stille-nacht", "sopran")]: roh });
    assert.doesNotThrow(() => medaillen(sp), roh);
    for (const id of [SN("sopran"), LN("sopran")]) {
      const m = finde(sp, id);
      assert.ok(!m || m.rang === null, roh);
    }
  }
  assert.doesNotThrow(() => A.lies({ getItem: () => { throw new Error("gesperrt"); } }, A.leseStand({ getItem: () => null }), LISTE));
  assert.deepEqual(medaillen(speicher(), { stuecke: "kaputt" }), []);
});

// ---------------------------------------------------------------- Rang bleibt, Datum, Nachträgliches
test("Ein erreichter Rang bleibt, auch wenn der Stand später nicht mehr hergibt (Leitlinie 2)", () => {
  const sp = speicher({ [kursKey("stille-nacht", "sopran")]: kurs({ "ganz-tempo": R(97) }, { nTeile: 6 }) });
  A.abgleichen(sp, T0, LISTE);
  assert.equal(finde(sp, SN("sopran")).rang, "gold");
  sp.setItem(kursKey("stille-nacht", "sopran"), JSON.stringify(kurs({}, { nTeile: 6 })));   // der Stand wurde zurückgesetzt
  const m = finde(sp, SN("sopran"));
  assert.equal(m.rang, "gold");
  assert.equal(m.zeit, Z0);
  assert.equal(m.blase.zeilen[0], "Gold „Auftrittsreif“ seit 22.12.2026");
  assert.deepEqual(A.abgleichen(sp, T1, LISTE).neu, []);
  sp.removeItem(kursKey("stille-nacht", "sopran"));   // nicht einmal der Stand der Stimme ist mehr da: die Medaille bleibt
  assert.equal(finde(sp, SN("sopran")).rang, "gold");
});

test("Nachträglich (7.3): Silber, Gold und Lied aus dem vorhandenen Stand beim nächsten Öffnen, mit dem Zeitpunkt des Erkennens – einmal", () => {
  const sp = speicher({
    [kursKey("stille-nacht", "gitarre")]: kurs({ "ganz-tempo": R(83) }, { nTeile: 6 }),
    [kursKey("stille-nacht", "sopran")]: kurs({ "ganz-tempo": R(96) }, { nTeile: 6 }),
    "vk.gesang.punkte": { "lied:stille-nacht:sopran:ganz": 85 },
  });
  const neu = A.abgleichen(sp, T0, LISTE).neu;
  assert.deepEqual(neu.map((n) => `${n.id}:${n.rang}`).sort(), [
    "lied.stille-nacht.sopran:bronze", "lied.stille-nacht.sopran:silber",
    "stueck.stille-nacht.gitarre:bronze", "stueck.stille-nacht.gitarre:silber",
    "stueck.stille-nacht.sopran:bronze", "stueck.stille-nacht.sopran:gold", "stueck.stille-nacht.sopran:silber",
    "stueck.stille-nacht.zweite:silber"].sort());
  assert.equal(abz(sp).erreicht[SN("gitarre")].silber, Z0);
  assert.deepEqual(A.abgleichen(sp, T1, LISTE).neu, [], "beim zweiten Öffnen ist nichts mehr nachzutragen");
  assert.equal(abz(sp).erreicht[SN("gitarre")].silber, Z0, "das Datum bleibt");
});

// ---------------------------------------------------------------- Lernpfad: nTeile (7.2)
test("kurs.js: `nTeile` neben `n` in vk.kurs.<stück>.<stimme> (merkeAnzahl), nur bei Änderung geschrieben; Zahl der Teile = Schritte `teil<k>-tempo`", () => {
  const song = JSON.parse(readFileSync(join(WURZEL, "docs/songs/stille-nacht.json"), "utf8"));
  const part = song.parts.find((p) => p.id === "sopran");
  const liste = K.schritte(song, part);
  assert.equal(K.anzahlTeile(liste), 6);
  assert.equal(K.anzahlTeile(K.schritte(song, song.parts.find((p) => p.id === "klavier"))) > 0, true);
  globalThis.localStorage = speicher();
  try {
    K.merkeAnzahl(song, part, liste.length, K.anzahlTeile(liste));
    const st = JSON.parse(localStorage.getItem("vk.kurs.stille-nacht.sopran"));
    assert.equal(st.n, liste.length);
    assert.equal(st.nTeile, 6);
    assert.equal(st.teile, K.TEILE_STAND);
    const n = localStorage.schreibt.length;
    K.merkeAnzahl(song, part, liste.length, 6);
    assert.equal(localStorage.schreibt.length, n, "gleiche Zahlen: nichts geschrieben");
    K.merkeAnzahl(song, part, liste.length);   // ohne nTeile (alter Aufruf): lässt nTeile stehen
    assert.equal(JSON.parse(localStorage.getItem("vk.kurs.stille-nacht.sopran")).nTeile, 6);
    // das ganze Zusammenspiel: Teile im Tempo ohne Mikrofon → Bronze nach dem nächsten Abgleich
    for (let i = 1; i <= 6; i++) K.eintragen(song, part, liste.find((s) => s.id === `teil${i}-tempo`), null, liste.length);
    const neu = A.abgleichen(localStorage, T0, LISTE).neu;
    assert.deepEqual(neu, [{ id: SN("sopran"), rang: "bronze" }]);
    K.eintragen(song, part, liste.find((s) => s.id === "ganz-tempo"), 82, liste.length);
    assert.deepEqual(A.abgleichen(localStorage, T1, LISTE).neu, [{ id: SN("sopran"), rang: "silber" }]);
    assert.equal(JSON.parse(localStorage.getItem("vk.kurs.stille-nacht.sopran")).nTeile, 6, "eintragen() lässt nTeile stehen");
  } finally { delete globalThis.localStorage; }
});

test("Lernpfad unverändert: `geschafft()` zählt weiter wie bisher (Sterne ≥ 2 oder ohne Mikrofon durchgelaufen)", () => {
  const schritt = { id: "teil1-tempo", aufnahme: true };
  assert.equal(K.geschafft(schritt, { schritte: { "teil1-tempo": OHNE } }), true);
  assert.equal(K.geschafft(schritt, { schritte: { "teil1-tempo": R(79) } }), false);
  assert.equal(K.geschafft(schritt, { schritte: { "teil1-tempo": R(80) } }), true);
});

// ---------------------------------------------------------------- Lied gesungen (4.2, E-10, E-12)
const lied = (sp, punkte, genau = "normal", teil = "ganz", stimme = "sopran") => A.liedGesungen(sp, { stueck: "stille-nacht", stimme, punkte, genau, teil }, LISTE, T0);
const LIED = "lied.stille-nacht.sopran";

test("Lied gesungen: erscheint erst, wenn das Lied im Gesangstrainer gesungen wurde; Bronze 60, Silber 80, Gold 95; höher schließt niedriger ein", () => {
  assert.equal(finde(speicher(), LIED), undefined);
  const sp = speicher();
  assert.deepEqual(lied(sp, 59), []);
  let m = finde(sp, LIED);
  assert.equal(m.rang, null, "59 Punkte: noch kein Rang, aber die Medaille ist da (offen)");
  assert.equal(m.motiv, "⭐");
  assert.equal(m.zeichen, "🎶");
  assert.equal(m.titel, "Lied gesungen · Sopran · Stille Nacht (2026)");
  assert.equal(m.blase.zeilen[0], "Bronze: bisher 59 Punkte, gebraucht 60 (Genauigkeit „normal“ oder „streng“)");
  assert.deepEqual(lied(sp, 60), [{ id: LIED, rang: "bronze" }]);
  assert.deepEqual(lied(sp, 82, "streng"), [{ id: LIED, rang: "silber" }]);
  assert.deepEqual(lied(sp, 70), [], "ein schlechterer Durchgang ändert nichts");
  assert.deepEqual(lied(sp, 100), [{ id: LIED, rang: "gold" }]);
  m = finde(sp, LIED);
  assert.deepEqual(m.erreicht.map((e) => e.rang), ["bronze", "silber", "gold"]);
  const sp2 = speicher();
  assert.deepEqual(lied(sp2, 96).map((n) => n.rang), ["bronze", "silber", "gold"], "ein Durchgang auf einmal: alle drei Ränge, gemeldet wird Gold");
  assert.deepEqual(A.meldungen(lied(speicher(), 96), ST), ["🏅 Lied gesungen · Sopran · Stille Nacht (2026) ist jetzt Gold"]);
});

test("Lied gesungen: nur Genauigkeit normal und streng (E-10) – „locker“ zählt nicht, auch nicht später beim Übernehmen der alten Bestwerte", () => {
  const sp = speicher({ "vk.gesang.punkte": { "lied:stille-nacht:sopran:ganz": 50 } });
  assert.deepEqual(lied(sp, 90, "locker"), []);
  sp.setItem("vk.gesang.punkte", JSON.stringify({ "lied:stille-nacht:sopran:ganz": 90 }));   // der Bestwert (enthält auch „locker“) wird danach geschrieben
  assert.deepEqual(A.abgleichen(sp, T1, LISTE).neu, [], "die alten Bestwerte wurden schon vor dieser Runde übernommen (50)");
  const m = finde(sp, LIED);
  assert.equal(m.rang, null);
  assert.match(m.blase.zeilen[0], /bisher 50 Punkte/);
  assert.deepEqual(lied(sp, 85, "normal").map((n) => n.rang), ["bronze", "silber"]);
  assert.deepEqual(abz(sp).lieder, { "stille-nacht.sopran": 85 });
});

test("Lied gesungen: alte Bestwerte zählen, wie sie sind (einmal übernommen); Teile und Takt-Bereiche zählen nicht, nur das ganze Lied", () => {
  const sp = speicher({ "vk.gesang.punkte": { "lied:stille-nacht:sopran:ganz": 87, "lied:stille-nacht:sopran:2": 99, "lied:stille-nacht:alt1:takt:1-4": 99 } });
  assert.equal(finde(sp, LIED).rang, "silber", "vor dem Übernehmen zählt der Bestwert, wie er ist");
  assert.equal(finde(sp, "lied.stille-nacht.alt1").rang, null, "Teile zählen nicht");
  const neu = A.abgleichen(sp, T0, LISTE).neu.filter((n) => n.id.startsWith("lied."));
  assert.deepEqual(neu, [{ id: LIED, rang: "bronze" }, { id: LIED, rang: "silber" }]);
  assert.deepEqual(abz(sp).lieder, { "stille-nacht.sopran": 87 });
  assert.deepEqual(lied(sp, 99, "normal", "2"), [], "ein Teil gibt keinen Rang");
  assert.deepEqual(lied(sp, 99, "normal", "takt:1-4"), []);
  assert.equal(abz(sp).lieder["stille-nacht.sopran"], 87);
  // nur Gesangsstimmen: für die Gitarre gibt es kein „Lied gesungen“
  assert.equal(finde(sp, "lied.stille-nacht.gitarre"), undefined);
  assert.deepEqual(lied(sp, 99, "normal", "ganz", "gitarre"), [], "eine Stimme ohne Gesang ergibt keinen Rang");
});

test("Lied gesungen: ein Lied eines unbekannten Stücks oder ohne Liste bricht nichts; der beste Wert wird trotzdem gemerkt", () => {
  const sp = speicher();
  assert.deepEqual(A.liedGesungen(sp, { stueck: "gibtsnicht", stimme: "x", punkte: 90, genau: "normal" }, LISTE, T0), []);
  assert.deepEqual(A.liedGesungen(sp, { stueck: "stille-nacht", stimme: "sopran", punkte: 90, genau: "normal" }, null, T0), [], "ohne Liste kein Rang …");
  assert.deepEqual(A.abgleichen(sp, T1, LISTE).neu.map((n) => n.rang), ["bronze", "silber"], "… aber beim nächsten Öffnen mit Liste (nachträglich)");
  assert.deepEqual(A.liedGesungen(sp, undefined, LISTE, T1), []);
});

// ---------------------------------------------------------------- Zweite Stimme (E-9)
test("Zweite Stimme: zwei Stimmen verschiedener Art auf Silber; Alt 1 + Alt 2 oder zwei Ukulelen zählen nicht; ein Rang, Zeichen „2“", () => {
  const stand = (...paare) => speicher(Object.fromEntries(paare.map(([p, best]) => [kursKey("stille-nacht", p), kurs({ "ganz-tempo": R(best) }, { nTeile: 6 })])));
  const gleichart = stand(["sopran", 90], ["alt1", 90]);
  assert.equal(finde(gleichart, "stueck.stille-nacht.zweite"), undefined, "zwei Stimmen derselben Art geöffnet: noch keine Medaille");
  A.abgleichen(gleichart, T0, LISTE);
  assert.equal(abz(gleichart).erreicht["stueck.stille-nacht.zweite"], undefined);
  const ukulelen = stand(["uke-high", 90], ["uke-low", 90], ["gitarre", 90]);
  assert.equal(finde(ukulelen, "stueck.stille-nacht.zweite"), undefined, "Gitarre und beide Ukulelen sind alle „Saiten“");
  const offen = stand(["sopran", 90], ["gitarre", 70]);
  let z = finde(offen, "stueck.stille-nacht.zweite");
  assert.equal(z.rang, null, "zwei Arten geöffnet, aber nur eine auf Silber: offen");
  assert.equal(z.zeichen, "2");
  assert.equal(z.motiv, "⭐");
  assert.deepEqual(z.raenge, [{ rang: "silber", name: null }]);
  assert.equal(z.unter, "Silber: 1 von 2");
  assert.match(z.blase.zeilen[0], /^Silber: 1 von 2 Stimmen verschiedener Art auf Silber „Ganzes Stück“/);
  const sp = stand(["sopran", 90], ["gitarre", 85]);
  z = finde(sp, "stueck.stille-nacht.zweite");
  assert.equal(z.rang, "silber");
  assert.deepEqual(A.abgleichen(sp, T0, LISTE).neu.filter((n) => n.id.endsWith("zweite")), [{ id: "stueck.stille-nacht.zweite", rang: "silber" }]);
  assert.equal(abz(sp).erreicht["stueck.stille-nacht.zweite"].silber, Z0);
  assert.equal(A.meldungText("stueck.stille-nacht.zweite", "silber", ST), "🏅 Neues Abzeichen: Zweite Stimme · Stille Nacht (2026) – Silber");
  // Gold einer Stimme zählt als Silber
  assert.equal(finde(stand(["klavier", 97], ["alt1", 96]), "stueck.stille-nacht.zweite").rang, "silber");
  // der Rang bleibt
  sp.setItem(kursKey("stille-nacht", "gitarre"), JSON.stringify(kurs({}, { nTeile: 6 })));
  assert.equal(finde(sp, "stueck.stille-nacht.zweite").rang, "silber");
});

// ---------------------------------------------------------------- Die Medaille „langsam“ (4.1)
const L = (schritte, extra = { nTeile: 6 }, stimme = "sopran") => speicher({ [kursKey("stille-nacht", stimme)]: kurs(schritte, extra) });

test("Langsam: eigene Medaille je Stimme mit 🐢, Motiv des Stücks, Link zur Übungsseite; offen mit Fortschritt", () => {
  const m = finde(L({ ...teileAlle(4, OHNE, "langsam") }), LN("sopran"));
  assert.equal(m.rang, null);
  assert.equal(m.titel, "Sopran · Stille Nacht (2026) · langsam");
  assert.equal(m.kurz, "Sopran · langsam", "der Name unter der Medaille unterscheidet sie von der Tempo-Medaille");
  assert.equal(finde(L({}), SN("sopran")).kurz, "Sopran");
  assert.equal(m.motiv, "⭐");
  assert.equal(m.zeichen, "🐢");
  assert.deepEqual(m.raenge, [{ rang: "bronze", name: "Alle Teile" }, { rang: "silber", name: "Ganzes Stück" }, { rang: "gold", name: "Sitzt sicher" }]);
  assert.equal(m.blase.zeilen[0], "Bronze „Alle Teile“: 4 von 6 Teilen langsam");
  assert.equal(m.unter, "Bronze: 4 von 6");
  assert.deepEqual(m.blase.link, { text: "Zur Übungsseite", href: "viewer/?song=stille-nacht&part=sopran" });
  assert.equal(finde(L({}, { nTeile: 6 }, "uke-low"), LN("uke-low")).kurz, "Ukulele · low G · langsam");
});

test("Langsam, Bronze: jeder Teil langsam geschafft (★★ mit Mikrofon oder „geübt“ ohne); Silber und Gold brauchen „Das ganze Stück – langsam“ mit Mikrofon", () => {
  assert.equal(finde(L({ ...teileAlle(6, OHNE, "langsam"), "teil3-langsam": R(79) }), LN("sopran")).rang, null);
  const m = finde(L({ ...teileAlle(6, OHNE, "langsam"), "teil3-langsam": R(80), "ganz-langsam": OHNE }), LN("sopran"));
  assert.equal(m.rang, "bronze");
  assert.equal(m.rangName, "Alle Teile");
  assert.equal(m.naechster.text, "Silber „Ganzes Stück“: braucht eine Aufnahme mit Mikrofon („Das ganze Stück – langsam“)");
  assert.equal(m.naechster.kurz, "Silber: Aufnahme nötig");
});

test("Langsam, Silber ab 80 %, Gold „Sitzt sicher“ ab 95 %; höher schließt niedriger ein", () => {
  const nur = (best) => finde(L({ "ganz-langsam": R(best) }), LN("sopran"));
  assert.equal(nur(79).rang, null);
  assert.equal(finde(L({ ...teileAlle(6, OHNE, "langsam"), "ganz-langsam": R(79) }), LN("sopran")).blase.zeilen.at(-1), "Silber „Ganzes Stück“: bisher 79 %, gebraucht 80 %");
  const s = nur(80);
  assert.equal(s.rang, "silber");
  assert.equal(s.rangName, "Ganzes Stück");
  assert.deepEqual(s.erreicht.map((e) => e.rang), ["bronze", "silber"]);
  assert.equal(s.naechster.text, "Gold „Sitzt sicher“: bisher 80 %, gebraucht 95 %");
  assert.equal(nur(94).rang, "silber");
  const g = nur(95);
  assert.equal(g.rang, "gold");
  assert.equal(g.rangName, "Sitzt sicher");
  assert.deepEqual(g.erreicht.map((e) => e.rang), ["bronze", "silber", "gold"]);
  assert.equal(g.naechster, null);
});

test("Langsam und im Tempo sind unabhängig: ein Rang im einen gibt keinen im anderen, weder gerechnet noch gespeichert", () => {
  const tempo = L({ ...teileAlle(6, OHNE), "ganz-tempo": R(99) });
  assert.equal(finde(tempo, LN("sopran")).rang, null);
  assert.equal(finde(tempo, LN("sopran")).unter, "Bronze: 0 von 6");
  assert.deepEqual([...new Set(A.abgleichen(tempo, T0, LISTE).neu.map((n) => n.id))], [SN("sopran")]);
  const langsam = L({ ...teileAlle(6, OHNE, "langsam"), "ganz-langsam": R(99) });
  assert.equal(finde(langsam, SN("sopran")).rang, null);
  assert.equal(finde(langsam, SN("sopran")).unter, "Bronze: 0 von 6");
  assert.deepEqual([...new Set(A.abgleichen(langsam, T0, LISTE).neu.map((n) => n.id))], [LN("sopran")]);
});

test("Langsam zählt nicht für „Zweite Stimme“: nur die Tempo-Medaille", () => {
  const stand = (schritte) => speicher(Object.fromEntries(["sopran", "gitarre"].map((p) => [kursKey("stille-nacht", p), kurs(schritte, { nTeile: 6 })])));
  const sp = stand({ "ganz-langsam": R(99) });
  A.abgleichen(sp, T0, LISTE);
  const z = finde(sp, "stueck.stille-nacht.zweite");
  assert.equal(z.rang, null);
  assert.equal(z.unter, "Silber: 0 von 2");
  assert.equal(abz(sp).erreicht["stueck.stille-nacht.zweite"], undefined);
  assert.equal(finde(sp, "langsam.stille-nacht.zweite"), undefined, "eine zweite „Zweite Stimme“ gibt es nicht");
  assert.equal(finde(stand({ "ganz-tempo": R(85) }), "stueck.stille-nacht.zweite").rang, "silber");
});

test("Langsam nachträglich aus dem vorhandenen Stand, einmal, mit dem Zeitpunkt des Erkennens; der Rang bleibt, gespeicherte Tempo-Ränge bleiben unangetastet", () => {
  const sp = speicher({
    [kursKey("stille-nacht", "sopran")]: kurs({ ...teileAlle(6, OHNE, "langsam"), "ganz-langsam": R(83) }, { nTeile: 6 }),
    [A.KEY]: { v: 1, erreicht: { [SN("sopran")]: { bronze: "2026-12-20T10:00:00" } } },
  });
  assert.deepEqual(A.abgleichen(sp, T0, LISTE).neu, [{ id: LN("sopran"), rang: "bronze" }, { id: LN("sopran"), rang: "silber" }]);
  assert.deepEqual(abz(sp).erreicht, { [SN("sopran")]: { bronze: "2026-12-20T10:00:00" }, [LN("sopran")]: { bronze: Z0, silber: Z0 } });
  assert.deepEqual(A.abgleichen(sp, T1, LISTE).neu, []);
  sp.removeItem(kursKey("stille-nacht", "sopran"));
  const m = finde(sp, LN("sopran"));
  assert.equal(m.rang, "silber");
  assert.equal(m.blase.zeilen[0], "Silber „Ganzes Stück“ seit 22.12.2026");
  assert.equal(m.unter, "Silber 22.12.");
});

test("Langsam ohne `nTeile` und mit altem TEILE_STAND: Teile zählen nicht, „Ganzes Stück“ schon", () => {
  const ohne = speicher({ [kursKey("stille-nacht", "sopran")]: kurs(teileAlle(6, OHNE, "langsam")) });
  assert.equal(finde(ohne, LN("sopran")).rang, null);
  assert.equal(finde(ohne, LN("sopran")).blase.zeilen[0], "Teile: Übungsseite einmal öffnen");
  assert.equal(finde(ohne, LN("sopran")).unter, "Bronze: Seite öffnen");
  const alt = { teile: K.TEILE_STAND - 1, schritte: { ...teileAlle(6, OHNE, "langsam"), "ganz-langsam": R(96) }, nTeile: 6 };
  const sp = speicher({ [kursKey("stille-nacht", "sopran")]: alt });
  assert.equal(finde(sp, LN("sopran")).rang, "gold", "Das ganze Stück bleibt, wie im Lernpfad");
  const nurTeile = speicher({ [kursKey("stille-nacht", "sopran")]: { ...alt, schritte: teileAlle(6, OHNE, "langsam") } });
  assert.equal(finde(nurTeile, LN("sopran")).rang, null);
});

test("Langsam mit den Schritten aus kurs.js: Teile und ganzes Stück langsam geben Bronze und Silber, die Meldung nennt „langsam“", () => {
  const song = JSON.parse(readFileSync(join(WURZEL, "docs/songs/stille-nacht.json"), "utf8"));
  const part = song.parts.find((p) => p.id === "sopran"), liste = K.schritte(song, part);
  assert.equal(liste.find((s) => s.id === "ganz-langsam").titel, "Das ganze Stück – langsam", "der Name in der Sprechblase ist der des Schritts");
  globalThis.localStorage = speicher();
  try {
    K.merkeAnzahl(song, part, liste.length, K.anzahlTeile(liste));
    for (let i = 1; i <= K.anzahlTeile(liste); i++) K.eintragen(song, part, liste.find((s) => s.id === `teil${i}-langsam`), null, liste.length);
    assert.deepEqual(A.abgleichen(localStorage, T0, LISTE).neu, [{ id: LN("sopran"), rang: "bronze" }]);
    K.eintragen(song, part, liste.find((s) => s.id === "ganz-langsam"), 97, liste.length);
    assert.deepEqual(A.abgleichen(localStorage, T1, LISTE).neu, [{ id: LN("sopran"), rang: "silber" }, { id: LN("sopran"), rang: "gold" }]);
  } finally { delete globalThis.localStorage; }
});

test("Abzeichen und Zusammensetzen: nur `teil<k>-…` zählt für „Alle Teile“, Gruppen und alte „Zeile n“ nicht; das Verwerfen von `n` und `zeile<n>` ändert keine Medaille", () => {
  const song = JSON.parse(readFileSync(join(WURZEL, "docs/songs/stille-nacht.json"), "utf8"));
  const part = song.parts.find((p) => p.id === "sopran"), liste = K.schritte(song, part);
  assert.equal(K.anzahlTeile(liste), 6, "die Gruppen zählen nicht als Teile");
  assert.equal(liste.filter((s) => /^teil\d+-langsam$/.test(s.id)).length, K.anzahlTeile(liste), "langsam so viele Teile wie im Tempo");
  // alles außer den Teilen geschafft (ohne Mikrofon): keine Medaille, 0 von 6
  const ohneTeile = Object.fromEntries([...liste.filter((s) => /^zusammen\d+-/.test(s.id)).map((s) => s.id), "zeile1", "zeile2"].map((id) => [id, OHNE]));
  assert.equal(Object.keys(ohneTeile).length, 8);
  const sp = speicher({ [kursKey("stille-nacht", "sopran")]: kurs(ohneTeile, { n: 18, nTeile: 6 }) });
  for (const id of [LN("sopran"), SN("sopran")]) {
    assert.equal(finde(sp, id).rang, null, id);
    assert.equal(finde(sp, id).unter, "Bronze: 0 von 6", id);
  }
  // ein alter Stand mit „Zeile n“ und Teilen: Übungsseite öffnen (stand() verwirft `n` und `zeile<n>`), die Medaillen bleiben gleich
  const alt = speicher({ [kursKey("stille-nacht", "sopran")]: kurs({ ...teileAlle(6, OHNE, "langsam"), "ganz-langsam": R(83), zeile1: R(99) }, { n: 18, nTeile: 6 }) });
  const bild = () => [LN("sopran"), SN("sopran")].map((id) => [finde(alt, id).rang, finde(alt, id).unter]);
  const vorher = bild();
  assert.deepEqual(vorher.map(([rang]) => rang), ["silber", null]);
  assert.equal(vorher[1][1], "Bronze: 0 von 6");
  globalThis.localStorage = alt;
  try { K.merkeAnzahl(song, part, liste.length, K.anzahlTeile(liste)); } finally { delete globalThis.localStorage; }
  const gemerkt = JSON.parse(alt.getItem(kursKey("stille-nacht", "sopran")));
  assert.deepEqual([gemerkt.n, gemerkt.nTeile, gemerkt.schritte.zeile1], [21, 6, undefined]);
  assert.deepEqual(bild(), vorher);
});

test("Langsam, Meldungen: „🏅 Sopran · Stille Nacht · langsam ist jetzt Silber: Ganzes Stück“", () => {
  const st = ST.filter((s) => s.id !== "stille-nacht-2025");
  assert.equal(A.meldungText(LN("sopran"), "bronze", st), "🏅 Sopran · Stille Nacht · langsam ist jetzt Bronze: Alle Teile");
  assert.equal(A.meldungText(LN("sopran"), "silber", st), "🏅 Sopran · Stille Nacht · langsam ist jetzt Silber: Ganzes Stück");
  assert.equal(A.meldungText(LN("sopran"), "gold", st), "🏅 Sopran · Stille Nacht · langsam ist jetzt Gold: Sitzt sicher");
  assert.equal(A.meldungText("langsam.stille-nacht.zweite", "silber", st), "");
  assert.equal(A.meldungText("langsam.gibts.nicht", "silber", st), "");
  assert.deepEqual(A.meldungen([{ id: LN("sopran"), rang: "bronze" }, { id: LN("sopran"), rang: "silber" }], st), ["🏅 Sopran · Stille Nacht · langsam ist jetzt Silber: Ganzes Stück"]);
});

// ---------------------------------------------------------------- Meldungen (6.3)
test("Meldungen: „🏅 Sopran · Stille Nacht ist jetzt Silber: Ganzes Stück“ – je Medaille nur der höchste neue Rang", () => {
  const st = ST.map((s) => (s.id === "stille-nacht" ? { ...s, year: 2026 } : s)).filter((s) => s.id !== "stille-nacht-2025");   // ohne den Namensvetter aus 2025
  assert.equal(A.meldungText(SN("sopran"), "silber", st), "🏅 Sopran · Stille Nacht ist jetzt Silber: Ganzes Stück");
  assert.equal(A.meldungText(SN("sopran"), "bronze", st), "🏅 Sopran · Stille Nacht ist jetzt Bronze: Alle Teile");
  assert.equal(A.meldungText(SN("sopran"), "gold", st), "🏅 Sopran · Stille Nacht ist jetzt Gold: Auftrittsreif");
  assert.equal(A.meldungText(SN("uke-low"), "silber", st), "🏅 Ukulele · low G · Stille Nacht ist jetzt Silber: Ganzes Stück");
  assert.equal(A.meldungText("stueck.gibts.nicht", "silber", st), "");
  assert.equal(A.meldungText(SN("sopran"), "silber", []), "", "ohne Liste kein Titel, keine Meldung");
  assert.deepEqual(A.meldungen([{ id: SN("sopran"), rang: "bronze" }, { id: SN("sopran"), rang: "silber" }, { id: SN("gitarre"), rang: "bronze" }], st),
    ["🏅 Sopran · Stille Nacht ist jetzt Silber: Ganzes Stück", "🏅 Gitarre · Stille Nacht ist jetzt Bronze: Alle Teile"]);
});

test("Meldung bleibt stehen: ein Ereignis ohne Neues leert sie nicht, ein anderer Schritt (leerer Text) schon", () => {
  const sp = speicher({ [kursKey("stille-nacht", "sopran")]: kurs({ "ganz-tempo": R(85) }, { nTeile: 6 }) });
  let text = A.meldungBehalten("", A.abgleichen(sp, T0, LISTE).neu, ST);
  assert.match(text, /Silber: Ganzes Stück$/);
  for (let i = 0; i < 4; i++) text = A.meldungBehalten(text, A.abgleichen(sp, T1, LISTE).neu, ST);   // jedes weitere Ereignis findet nichts Neues
  assert.match(text, /Silber: Ganzes Stück$/);
  assert.equal(A.meldungBehalten("", [], ST), "");
});

// ---------------------------------------------------------------- Gruppen und Reihenfolge (6.2)
test("Gruppen: die Stücke des aktuellen Jahres zuerst, je Stück ein Block, die früheren Jahre zuletzt; „n von m“ je Gruppe", () => {
  const sp = speicher({
    [kursKey("stille-nacht", "sopran")]: kurs({ "ganz-tempo": R(90) }, { nTeile: 6 }), [kursKey("stille-nacht", "gitarre")]: kurs({}, { nTeile: 6 }),
    [kursKey("canon", "gitarre1")]: kurs({}, { nTeile: 14 }), [kursKey("stille-nacht-2025", "sopran")]: kurs({ "ganz-tempo": R(99) }, { nTeile: 6 }),
    "vk.gesang.punkte": { "lied:stille-nacht:sopran:ganz": 70, "sequenz:ganzton:alt": 90 },
    [A.KEY]: { v: 1, stimmen: { gitarre: Z0 } },
  });
  A.abgleichen(sp, T0, LISTE);
  const g = A.gruppen(medaillen(sp));
  assert.deepEqual(g.map((x) => x.gruppe.id), ["stuecke", "gesang", "stimmen", "frueher"]);
  assert.equal(g[0].gruppe.titel, "Stücke 2026");
  assert.equal(g.at(-1).gruppe.titel, "Frühere Jahre");
  assert.deepEqual(g[0].untergruppen.map((u) => u.titel), ["Stille Nacht (2026)", "Canon in D"]);
  assert.deepEqual(g[0].untergruppen[0].medaillen.map((m) => m.id), [LN("sopran"), SN("sopran"), LN("gitarre"), SN("gitarre"), "lied.stille-nacht.sopran", "stueck.stille-nacht.zweite"], "Stimmen (je langsam, dann im Tempo), dann Lieder, dann Zweite Stimme");
  assert.equal(g[0].untergruppen[0].stueck, "stille-nacht");
  assert.deepEqual(A.zaehlen(g[0].medaillen), { n: 2, von: 8 }, "Sopran im Tempo (Silber) und Lied (Bronze); Sopran langsam, Gitarre, Zweite Stimme und die Gitarre im Canon sind offen");
  assert.deepEqual(g.at(-1).untergruppen.map((u) => u.titel), ["Stille Nacht (2025)"]);
  assert.deepEqual(A.zaehlen(g.at(-1).medaillen), { n: 1, von: 2 });
});

test("Die Reihe der Startseite zeigt die Stück-Medaillen mit, die zuletzt gestiegene zuerst", () => {
  const sp = speicher({ [kursKey("stille-nacht", "sopran")]: kurs({ "ganz-tempo": R(90) }, { nTeile: 6 }), "vk.gesang.stimmlage": { lo: 41, hi: 64, sprech: 47, datum: "2026-12-20" } });
  A.abgleichen(sp, T0, LISTE);
  const r = A.reihe(medaillen(sp));
  assert.equal(r[0].id, SN("sopran"));
  assert.ok(r.some((m) => m.id === "gesang.stimmlage"));
  assert.ok(A.istNeu(r[0], null));
});

// ---------------------------------------------------------------- Quelltexte: Motiv, Übungsseite, Gesangstrainer, Seiten
test("Motiv je Stück: Feld `abzeichen` in lied.toml und in der Liederliste; jedes offene Stück hat eins, in einem Jahr nie zwei gleiche", () => {
  const liste = JSON.parse(readFileSync(join(DOCS, "songs/index.json"), "utf8")).stuecke;
  for (const s of liste) {
    if (s.protected) { assert.ok(s.abzeichen === undefined || typeof s.abzeichen === "string", s.id); continue; }   // geschützt: das Feld schreibt die Action des privaten Repos
    assert.equal(typeof s.abzeichen, "string", `${s.id}: Motiv fehlt`);
    assert.ok([...s.abzeichen.replace(/[\ufe0f\u200d]/gu, "")].length <= 3 && s.abzeichen.length > 0, s.id);
  }
  const je = new Map();
  for (const s of liste.filter((x) => x.abzeichen)) {
    const k = `${s.year}:${s.abzeichen}`;
    assert.ok(!je.has(k), `${s.id} und ${je.get(k)} haben im Jahr ${s.year} dasselbe Motiv`);
    je.set(k, s.id);
  }
  assert.equal(liste.find((s) => s.id === "stille-nacht")?.abzeichen ?? "⭐", "⭐");
  assert.match(lies("stille-nacht-heilige-nacht-2026/lied.toml"), /^abzeichen = "⭐"/m);
  assert.match(lies("tools/vorlage/lied.toml"), /^abzeichen = "/m, "die Vorlage hat das Feld");
  assert.match(lies("tools/lied.py"), /"abzeichen": s\["abzeichen"\]/, "lied.py übernimmt das Motiv in die Liste");
});

test("Übungsseite: prüft nach jeder bewerteten Aufnahme und nach einem Durchgang ohne Mikrofon; die Meldung steht in der Schrittzeile und bleibt; der Link erst nach der Aufnahme", () => {
  const v = lies("docs/viewer/viewer.js");
  assert.match(v, /K\.merkeAnzahl\(V\.song, V\.pfad, V\.schritte\.length, K\.anzahlTeile\(V\.schritte\)\)/);
  assert.match(v, /K\.eintragen\(V\.song, V\.pfad, V\.schritt, null, V\.schritte\.length\); abzeichenPruefen\(true\)/, "ohne Mikrofon");
  assert.match(v, /K\.eintragen\(V\.song, V\.pfad, lage\.schritt, sm\.pct, lage\.anzahl\);\s*abz = abzeichenPruefen\(sichtbar\)/, "nach der Aufnahme (mit Schritt und Länge der Liste von ihrem Ende)");
  assert.match(v, /\$\("schrittHinweis"\)\.textContent = V\.abzMeldung \|\|/);
  assert.match(v, /A\.meldungBehalten\(V\.abzMeldung, neu, V\.stuecke\)/, "ein Ereignis ohne Neues leert die Meldung nicht");
  assert.match(v, /V\.stuecke = A\.stueckeVon\(liste\)/);
  assert.match(v, /a\.href = "\.\.\/abzeichen\/"/, "Link zur Liste in der Zusammenfassung");
  assert.match(v, /\.neu\.filter\(\(n\) => \/\^\(stueck\|langsam\|mittel\\d\)\\\.\/\.test\(n\.id\)\)/, "meldet alle Medaillen der Stimme: je Tempo eine");
  // der Link steht nur in der Zusammenfassung (nach der Aufnahme), nicht in der Schrittzeile
  assert.ok(!/schrittHinweis[^\n]*abzeichen\//.test(v));
  // die Meldung wird bei einem anderen Schritt und bei einem neuen Lauf geleert
  assert.match(v, /V\.schritt = s; V\.frei = false;[^\n]*\n\s*V\.abzMeldung = "";/);
  assert.match(v, /stop\("Stopp \(neuer Start\)"\);\s*if \(V\.abzMeldung\)/);
});

test("Gesangstrainer: das Lied wird vor dem Bestwert geprüft, mit Stück, Stimme, Punkten, Genauigkeit und Teil; die Meldung steht in der Manöverkritik", () => {
  const g = lies("docs/gesang/gesang.js");
  assert.match(g, /A\.liedGesungen\(localStorage, \{ stueck, stimme, punkte: erg\.punkte, genau: wahl\.genau, teil: wahl\.teil \}, G\.liste\)/);
  assert.match(g, /A\.abgleichen\(localStorage, new Date\(\), G\.liste\)/, "mit der Liste abgleichen, sobald sie da ist");
  assert.match(g, /A\.meldungen\(neu, A\.stueckeVon\(G\.liste\)\)/);
  assert.match(g, /for \(const t of K\.abz \|\| \[\]\) el\.append\(neu\("p", "k-abz", t\)\)/);
});

test("Startseite und Seite „Abzeichen“: holen die Liste (async), Stücke des Jahres zuerst, Frühere Jahre eingeklappt", () => {
  assert.match(lies("docs/js/medaille.js"), /export async function holeMedaillen\(basis = ""\)/);
  assert.match(lies("docs/js/medaille.js"), /ladeListe\(basis, VER\)/);
  assert.match(lies("docs/index.html"), /holeMedaillen\(""\)\.then\(/);
  const s = lies("docs/abzeichen/abzeichen.js");
  assert.match(s, /await holeMedaillen\("\.\.\/"\)/);
  assert.match(s, /neu\("details", "abz-gruppe abz-frueher"\)/, "Frühere Jahre als eingeklapptes <details> (ohne `open`)");
  assert.ok(!/abz-frueher[^\n]*\.open\s*=/.test(s) && !/setAttribute\("open"/.test(s));
  assert.match(lies("docs/abzeichen/abzeichen.css"), /\.abz-frueher/);
});

test("Skill neues-stueck und Vorlage: das Motiv wird im Formular zur Besetzung erfragt, mit Vorschlag aus Titel und Stimmung", () => {
  const sk = lies(".claude/skills/neues-stueck/SKILL.md");
  assert.match(sk, /\*\*Motiv der Abzeichen\.\*\*/);
  assert.match(sk, /`abzeichen`/);
  assert.match(sk, /Titel und\s+Stimmung/);
  assert.match(lies("tools/vorlage/README.md"), /Motiv der Abzeichen/);
});

// ---------------------------------------------------------------- ein Teil, so lang wie das Stück (die Lagenübungen): „Das ganze Stück“ ist der eine Teil
const PROBE = { id: "probe-lage", barLength: 4, pickup: 0, length: 32, phrases: [{ name: "Takt 1–8", from: 1, to: 8 }],
  parts: [{ id: "lage0", kind: "fretted", notes: Array.from({ length: 32 }, (_, i) => ({ t: i, d: 1, m: 60 + i })) }] };
const PROBE_LISTE = { stuecke: [{ id: "probe-lage", title: "Probeübung", year: 2026, order: 1, abzeichen: "🧪", parts: [{ id: "lage0", name: "0. Lage", kind: "fretted", tile: kachel("🎸", "0. Lage") }] }] };
const PL = "langsam.probe-lage.lage0", PT = "stueck.probe-lage.lage0";
// wie die Übungsseite beim Öffnen: alte Ergebnisse übernehmen, Zahlen eintragen
function oeffnen() {
  const part = PROBE.parts[0], liste = K.schritte(PROBE, part);
  K.uebernimmEinTeil(PROBE, part);
  K.merkeAnzahl(PROBE, part, liste.length, K.anzahlTeile(liste));
  return { part, liste, ueben: (id, pct) => K.eintragen(PROBE, part, liste.find((s) => s.id === id), pct, liste.length) };
}
function mitProbe(start, f) {
  const sp = speicher(start);
  globalThis.localStorage = sp;
  try { f(sp); } finally { delete globalThis.localStorage; }
}
const raenge = (sp, id) => Object.keys(abz(sp)?.erreicht?.[id] || {}).sort();

test("Ohne Teil-Schritte: Bronze ohne Mikrofon mit „Das ganze Stück“, je Art für sich und nicht früher", () => {
  mitProbe({}, (sp) => {
    const { ueben } = oeffnen();
    const medaille = (id) => finde(sp, id, PROBE_LISTE);
    assert.equal(JSON.parse(sp.getItem(kursKey("probe-lage", "lage0"))).nTeile, 0);
    for (const [id, wie] of [[PL, "langsam"], [PT, "im Tempo"]]) {
      assert.equal(medaille(id).rang, null);
      assert.equal(medaille(id).naechster.text, `Bronze „Alle Teile“: „Das ganze Stück – ${wie}“ schaffen, auch ohne Mikrofon`);
      assert.equal(medaille(id).naechster.kurz, "Bronze: ganzes Stück");
    }
    ueben("anhoeren", null);
    assert.deepEqual(A.abgleichen(sp, T0, PROBE_LISTE).neu, [], "Anhören allein gibt nichts");
    ueben("ganz-langsam", null);
    assert.deepEqual(A.abgleichen(sp, T0, PROBE_LISTE).neu, [{ id: PL, rang: "bronze" }], "nur langsam, nicht im Tempo");
    ueben("ganz-tempo", 70);
    assert.deepEqual(A.abgleichen(sp, T1, PROBE_LISTE).neu, [], "★ reicht nicht");
    ueben("ganz-tempo", 82);
    assert.deepEqual(A.abgleichen(sp, T1, PROBE_LISTE).neu.map((n) => `${n.id}:${n.rang}`).sort(), [`${PT}:bronze`, `${PT}:silber`]);
  });
});

test("Ohne Teil-Schritte: ein alter Stand (nTeile 1) behält seine Medaillen, und „Teil 1“ allein zählt nach dem Öffnen als das ganze Stück", () => {
  const alt = { teile: K.TEILE_STAND, aufbau: K.AUFBAU, n: 5, nTeile: 1, schritte: { "teil1-langsam": OHNE, "teil1-tempo": R(83) } };
  mitProbe({ [kursKey("probe-lage", "lage0")]: alt }, (sp) => {
    A.abgleichen(sp, T0, PROBE_LISTE);   // Startseite, noch vor dem Öffnen der Übungsseite
    assert.deepEqual([raenge(sp, PL), raenge(sp, PT)], [["bronze"], ["bronze"]]);
    oeffnen();
    assert.deepEqual(A.abgleichen(sp, T1, PROBE_LISTE).neu, [{ id: PT, rang: "silber" }], "„Teil 1 im Tempo“ mit 83 % war das ganze Stück");
    assert.deepEqual([raenge(sp, PL), raenge(sp, PT)], [["bronze"], ["bronze", "silber"]]);
    assert.equal(abz(sp).erreicht[PL].bronze, Z0, "das Datum bleibt");
    assert.equal(finde(sp, PL, PROBE_LISTE).naechster.rang, "silber");
  });
});

test("Ohne Teil-Schritte: nie geübt, aber geöffnet – kein Rang und kein „Seite öffnen“; `nTeile` fehlt – unbekannt wie bisher", () => {
  mitProbe({}, (sp) => {
    oeffnen();
    for (const m of medaillen(sp, PROBE_LISTE).filter((x) => x.bereich === "stuecke")) {
      assert.equal(m.rang, null, m.id);
      assert.doesNotMatch(m.naechster.text, /Übungsseite|0 von/, m.id);
    }
    assert.deepEqual(A.stueckStand(A.kursLesen(sp, "probe-lage", "lage0")), { bronze: false, silber: false, gold: false, teile: [0, 1], best: null });
  });
  const ohne = speicher({ [kursKey("probe-lage", "lage0")]: kurs({ "ganz-tempo": OHNE }) });
  assert.equal(A.stueckStand(A.kursLesen(ohne, "probe-lage", "lage0")).teile, null);
});
