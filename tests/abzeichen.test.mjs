// Abzeichen (Konzept konzept/erledigt/abzeichen.md, Stufe 1: Liste, Gesang, Lagen, Stimmgerät): der Katalog, Ränge, Fortschritt, der Speicher `vk.abzeichen`,
// das Nachträgliche – alles in docs/js/abzeichen.js ohne Browser –, dazu der Aufbau der Seiten aus den Quelltexten.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as A from "../docs/js/abzeichen.js";
import * as G from "../docs/js/griffbrett.js";
import { SEQUENZEN } from "../docs/js/tonziel.js";
import { STIMM_INSTRUMENTE } from "../docs/js/stimmgeraet.js";
const leucht = ([r, g, b]) => { const l = [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
const kontrast = (a, b) => { const [x, y] = [leucht(a), leucht(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), "..");
const lies = (p) => readFileSync(join(WURZEL, p), "utf8");
// Speicher wie localStorage; `schreibt` hält fest, welche Schlüssel beschrieben wurden
function speicher(start = {}) {
  const m = new Map(Object.entries(start).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  const s = { schreibt: [], getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { s.schreibt.push(k); m.set(k, String(v)); }, m };
  return s;
}
const T0 = new Date(2026, 11, 22, 18, 3, 12);   // 22.12.2026 18:03:12 (lokal)
const Z0 = "2026-12-22T18:03:12";
const SPAETER = new Date(2026, 11, 23, 9, 0, 0);
const seqIds = (niveau) => SEQUENZEN.filter((s) => s.niveau === niveau).map((s) => s.id);
const punkteFuer = (ids, p = 90, lage = "alt") => Object.fromEntries(ids.map((id) => [`sequenz:${id}:${lage}`, p]));
const abz = (sp) => JSON.parse(sp.getItem(A.KEY));
const katalog = (sp) => A.medaillen(A.lies(sp));
const finde = (sp, id) => katalog(sp).find((m) => m.id === id);
// Lagentrainer-Stand: alle Stammton-Stellen der Lagen sitzen
const stellenSitzen = (lagen, vorrat = "stamm", stimmung = G.GITARRE) => {
  const st = {};
  for (const l of lagen) for (const s of G.stellen(l, stimmung)) if (G.vorratVon(vorrat).includes(G.tonAn(s, stimmung))) st[G.stellenKey(s)] = [[1, 1], [1, 1.2], [1, 1]];
  return st;
};
const lagenStand = (instrumente, extra = {}) => ({ "vk.lagen": { v: 1, instrument: "gitarre", uke: "hoch", lage: 0, aufgabe: "benennen", toene: "stamm", klang: false, instrumente, ...extra } });

// ---------------------------------------------------------------- Leerer, kaputter, alter Stand
test("leerer Speicher: keine Medaillen, nichts geschrieben", () => {
  const sp = speicher();
  assert.deepEqual(katalog(sp), []);
  const r = A.abgleichen(sp, T0);
  assert.deepEqual(r.neu, []);
  assert.deepEqual(sp.schreibt, [], "ohne Stand schreibt der Abgleich nichts");
});

test("kaputter Speicher wird still ersetzt: Müll, falsche Typen, unbekannte Ränge und Zeitpunkte", () => {
  for (const roh of ["{kaputt", "null", "[1,2]", '"text"', '{"v":"x"}', '{"v":1,"erreicht":[1],"sequenzen":"x","stimmen":5,"gesehen":3}',
    JSON.stringify({ v: 1, erreicht: { "gesang.sequenzen": { platin: Z0, bronze: "gestern" }, "../x": { gold: Z0 } }, sequenzen: { "A B": Z0, ganzton: "x" } })]) {
    const sp = speicher({ [A.KEY]: roh });
    const st = A.leseStand(sp);
    assert.deepEqual(st.erreicht, {}, roh);
    assert.ok(st.sequenzen === null || Object.keys(st.sequenzen).length === 0, roh);
    assert.deepEqual(st.stimmen, {});
    assert.equal(st.gesehen, null);
    assert.doesNotThrow(() => katalog(sp));
    assert.deepEqual(katalog(sp), []);
  }
  // gesperrter Speicher
  const gesperrt = { getItem: () => { throw new Error("gesperrt"); }, setItem: () => { throw new Error("gesperrt"); } };
  assert.doesNotThrow(() => A.lies(gesperrt));
  assert.deepEqual(A.medaillen(A.lies(gesperrt)), []);
  assert.equal(A.schreibeStand(gesperrt, A.leseStand(gesperrt)), false);
});

test("Speicher: der ganze Stand wird geschrieben, Unbekanntes bleibt, einmal Gesagtes bleibt lesbar", () => {
  const sp = speicher({ [A.KEY]: { v: 1, fremd: { a: 1 }, erreicht: { "gesang.stimmlage": { gold: Z0 } }, gesehen: Z0 } });
  const st = A.leseStand(sp);
  st.stimmen.gitarre = Z0;
  assert.ok(A.schreibeStand(sp, st));
  const neu = abz(sp);
  assert.deepEqual(neu.fremd, { a: 1 });
  assert.equal(neu.v, 1);
  assert.equal(neu.erreicht["gesang.stimmlage"].gold, Z0);
  assert.equal(neu.stimmen.gitarre, Z0);
  assert.equal(neu.gesehen, Z0);
});

// ---------------------------------------------------------------- Gesang: Sequenzen
test("Sequenzen: 3 Anfänger, 4 Fortgeschrittene, 4 Hobbychor – Bronze, Silber, Gold", () => {
  assert.deepEqual([seqIds("Anfänger").length, seqIds("Fortgeschritten").length, seqIds("Hobbychor").length], [3, 4, 4]);
  assert.deepEqual(A.sequenzFortschritt({}), { bronze: [0, 3], silber: [0, 4], gold: [0, 4] });
});

test("Sequenzen: ab 80 Punkten, in jeder Lage, eine Sequenz zählt einmal; Bronze erst mit allen drei", () => {
  const sp = speicher({ "vk.gesang.punkte": punkteFuer(["ganzton", "drei"], 80, "alt") });
  A.abgleichen(sp, T0);
  let m = finde(sp, "gesang.sequenzen");
  assert.equal(m.rang, null);
  assert.equal(m.naechster.text, "Bronze: 2 von 3 Sequenzen");
  assert.equal(m.unter, "Bronze: 2 von 3");
  // die dritte in einer anderen Lage, genau 80 Punkte
  const neu = A.sequenzGesungen(sp, { seq: "fuenf", punkte: 80, genau: "normal" }, SPAETER);
  assert.deepEqual(neu, [{ id: "gesang.sequenzen", rang: "bronze" }]);
  m = finde(sp, "gesang.sequenzen");
  assert.equal(m.rang, "bronze");
  assert.equal(m.rangName, "Anfänger");
  assert.equal(m.unter, "Bronze 23.12.");
  assert.equal(m.naechster.text, "Silber: 0 von 4 Sequenzen");
  // zweimal dieselbe Sequenz zählt nicht doppelt, 79 Punkte zählen nicht
  assert.deepEqual(A.sequenzGesungen(sp, { seq: "fuenf", punkte: 95, genau: "streng" }, SPAETER), []);
  assert.deepEqual(A.sequenzGesungen(sp, { seq: "dreiklang", punkte: 79, genau: "normal" }, SPAETER), []);
  assert.deepEqual(A.sequenzFortschritt(abz(sp).sequenzen).silber, [0, 4]);
});

test("Sequenzen: jeder Rang ist eine andere Übung – Silber setzt Bronze nicht voraus, die Medaille zeigt den höchsten Rang", () => {
  const sp = speicher({ "vk.gesang.punkte": punkteFuer(seqIds("Fortgeschritten"), 85) });
  const r = A.abgleichen(sp, T0);
  assert.deepEqual(r.neu, [{ id: "gesang.sequenzen", rang: "silber" }]);
  const m = finde(sp, "gesang.sequenzen");
  assert.equal(m.rang, "silber");
  assert.equal(m.rangName, "Fortgeschritten");
  assert.deepEqual(m.erreicht.map((e) => e.rang), ["silber"]);
  assert.equal(m.naechster.rang, "gold");
  assert.deepEqual(m.luecken, ["Bronze: 0 von 3 Sequenzen"], "Bronze fehlt noch und steht in der Blase");
  assert.ok(m.blase.zeilen.some((z) => z.startsWith("Noch offen: Bronze")));
  assert.equal(m.blase.zeilen[0], "Silber „Fortgeschritten“ seit 22.12.2026");
});

test("Sequenzen: alle elf = Gold, danach gibt es keinen nächsten Rang; ein Rang verschwindet nie, auch wenn die Bestwerte weg sind", () => {
  const alle = SEQUENZEN.map((s) => s.id);
  const sp = speicher({ "vk.gesang.punkte": punkteFuer(alle, 99) });
  const r = A.abgleichen(sp, T0);
  assert.deepEqual(r.neu.map((n) => n.rang), ["bronze", "silber", "gold"]);
  let m = finde(sp, "gesang.sequenzen");
  assert.equal(m.rang, "gold");
  assert.equal(m.naechster, null);
  assert.equal(m.unter, "Gold 22.12.");
  sp.m.delete("vk.gesang.punkte");                      // Bestwerte weg (etwa Website-Daten teilweise gelöscht)
  m = finde(sp, "gesang.sequenzen");
  assert.equal(m.rang, "gold");
  assert.deepEqual(A.abgleichen(sp, SPAETER).neu, [], "nichts wird neu vergeben");
});

test("Sequenzen, E-10: nur „normal“ und „streng“ zählen, geprüft im Moment der Kritik; „locker“ nie – auch nicht beim nächsten Abgleich", () => {
  const sp = speicher();
  for (const genau of ["locker", "unbekannt", undefined]) assert.deepEqual(A.sequenzGesungen(sp, { seq: "ganzton", punkte: 100, genau }, T0), []);
  assert.deepEqual(abz(sp).sequenzen, {}, "nichts zählt, aber ab jetzt gilt nur noch, was hier geprüft wird");
  // die Seite schreibt danach den Bestwert (auch „locker“); der Abgleich beim Öffnen darf ihn nicht nachträglich zählen lassen
  sp.setItem("vk.gesang.punkte", JSON.stringify(punkteFuer(["ganzton", "drei", "fuenf"], 100)));
  A.abgleichen(sp, SPAETER);
  assert.equal(finde(sp, "gesang.sequenzen").rang, null);
  assert.deepEqual(abz(sp).sequenzen, {});
  // normal und streng zählen
  assert.equal(A.sequenzGesungen(sp, { seq: "ganzton", punkte: 80, genau: "normal" }, T0).length, 0);
  A.sequenzGesungen(sp, { seq: "drei", punkte: 81, genau: "streng" }, T0);
  assert.deepEqual(Object.keys(abz(sp).sequenzen).sort(), ["drei", "ganzton"]);
  assert.deepEqual(A.sequenzGesungen(sp, { seq: "fuenf", punkte: 90, genau: "normal" }, T0), [{ id: "gesang.sequenzen", rang: "bronze" }]);
});

test("Sequenzen, 7.3: alte Bestwerte zählen, wie sie sind (einmal übernommen, mit dem Zeitpunkt des Erkennens); eine unbekannte Sequenz zählt nie", () => {
  const sp = speicher({ "vk.gesang.punkte": { ...punkteFuer(seqIds("Anfänger"), 82, "bass"), "sequenz:gibtsnicht:alt": 100, "lied:stille-nacht:sopran:ganz": 99 } });
  const r = A.abgleichen(sp, T0);
  assert.deepEqual(r.neu, [{ id: "gesang.sequenzen", rang: "bronze" }]);
  assert.equal(abz(sp).erreicht["gesang.sequenzen"].bronze, Z0);
  assert.ok(!("gibtsnicht" in abz(sp).sequenzen));
  assert.deepEqual(A.abgleichen(sp, SPAETER).neu, []);
});

test("Gesangstrainer-Aufruf: ein Lied ohne Stück in der Liste gleicht den Bestand ab (die Sequenzen aus den Bestwerten)", () => {
  const sp = speicher({ "vk.gesang.punkte": punkteFuer(seqIds("Anfänger"), 90) });
  assert.deepEqual(A.liedGesungen(sp, { stueck: "x", stimme: "y", punkte: 70, genau: "normal" }, [], T0).map((n) => n.rang), ["bronze"]);
});

// ---------------------------------------------------------------- Gesang: Stimmlage
test("Stimmlage: offen „Miss einmal deine Stimmlage (etwa 3 Minuten)“, nur ein Rang – Gold", () => {
  const sp = speicher({ "vk.gesang.punkte": { "sequenz:ganzton:alt": 10 } });
  const m = finde(sp, "gesang.stimmlage");
  assert.equal(m.rang, null);
  assert.deepEqual(m.raenge, [{ rang: "gold", name: null }]);
  assert.equal(m.motiv, "📏");
  assert.equal(m.zeichen, "");
  assert.equal(m.blase.zeilen[0], "Miss einmal deine Stimmlage (etwa 3 Minuten)");
  assert.deepEqual(m.blase.link, { text: "Zur Messung", href: "gesang/?uebung=stimmlage" });
  assert.equal(m.unter, "noch nicht gemessen");
});

test("Stimmlage: eine vollständige Messung gibt Gold mit dem Zeitpunkt jetzt, nur beim ersten Mal; eine schon gespeicherte Messung gibt es nachträglich mit ihrem Datum", () => {
  const sp = speicher();
  assert.deepEqual(A.stimmlageGemessen(sp, T0), [{ id: "gesang.stimmlage", rang: "gold" }]);
  assert.equal(abz(sp).erreicht["gesang.stimmlage"].gold, Z0);
  assert.deepEqual(A.stimmlageGemessen(sp, SPAETER), [], "ein zweites Mal gibt es nichts Neues");
  assert.equal(abz(sp).erreicht["gesang.stimmlage"].gold, Z0);
  assert.equal(A.meldungText("gesang.stimmlage", "gold"), "🏅 Neues Abzeichen: Stimmlage – Gold");
  // nachträglich
  const alt = speicher({ "vk.gesang.stimmlage": { lo: 41, hi: 64, sprech: 47, datum: "2026-12-20" } });
  assert.deepEqual(A.abgleichen(alt, T0).neu, [{ id: "gesang.stimmlage", rang: "gold" }]);
  const m = finde(alt, "gesang.stimmlage");
  assert.equal(m.rang, "gold");
  assert.equal(m.zeit, "2026-12-20T00:00:00");
  assert.equal(m.unter, "Gold 20.12.");
  assert.equal(m.blase.zeilen[0], "Gold seit 20.12.2026");
  assert.equal(m.blase.link, null, "erreicht: kein Link nötig");
  // eine kaputte gespeicherte Messung zählt nicht
  assert.deepEqual(A.abgleichen(speicher({ "vk.gesang.stimmlage": { lo: 60, hi: 41, sprech: 47, datum: "2026-12-20" } }), T0).neu, []);
});

test("Gesang: die Medaillen erscheinen erst, wenn es im Gesangstrainer einen Stand gibt, und in der Reihenfolge Sequenzen, Stimmlage", () => {
  assert.deepEqual(katalog(speicher()).filter((m) => m.bereich === "gesang"), []);
  const sp = speicher({ "vk.gesang.punkte": { "lied:stille-nacht:sopran:ganz": 60 } });
  assert.deepEqual(katalog(sp).filter((m) => m.bereich === "gesang").map((m) => m.id), ["gesang.sequenzen", "gesang.stimmlage"]);
});

test("Meldungen: „Sequenzen ist jetzt Bronze: Anfänger“", () => {
  assert.equal(A.meldungText("gesang.sequenzen", "bronze"), "🏅 Sequenzen ist jetzt Bronze: Anfänger");
  assert.equal(A.meldungText("gesang.sequenzen", "silber"), "🏅 Sequenzen ist jetzt Silber: Fortgeschritten");
  assert.equal(A.meldungText("gesang.sequenzen", "gold"), "🏅 Sequenzen ist jetzt Gold: Hobbychor");
  assert.equal(A.meldungText("lagen.gitarre.stamm", "bronze"), "");
  assert.equal(A.meldungText("stimmen.nix", "gold"), "");
});

// ---------------------------------------------------------------- Lagentrainer
test("Lagen: je Instrument mit Stand drei Medaillen; Instrumente ohne Stand fehlen", () => {
  const sp = speicher(lagenStand({ gitarre: { stellen: { "1.0": [[1, 1]] }, beste: {}, blitz: {}, abzeichen: {} } }));
  const lagen = katalog(sp).filter((m) => m.bereich === "lagen");
  assert.deepEqual(lagen.map((m) => m.id), ["lagen.gitarre.stamm", "lagen.gitarre.alle", "lagen.gitarre.vorzeichen"]);
  assert.deepEqual(lagen.map((m) => m.kurz), ["Griffbrett · Stammtöne", "Griffbrett · alle zwölf", "Mit Vorzeichen"]);
  assert.deepEqual(lagen.map((m) => m.zeichen), ["7", "12", "♯"]);
  assert.ok(lagen.every((m) => m.motiv === "🎸" && m.rang === null));
  assert.deepEqual(lagen.map((m) => m.raenge.map((r) => r.rang)), [["bronze", "silber"], ["bronze", "silber", "gold"], ["silber"]]);
  assert.equal(lagen[0].naechster.text, "Bronze „0. Lage sitzt“: 0 von 18 sitzen");
  assert.equal(lagen[2].naechster.text, "Silber „Mit Vorzeichen“: noch keine Runde mit allen zwölf Tönen");
  // ein leerer Stand zählt nicht
  assert.deepEqual(katalog(speicher(lagenStand({ gitarre: { stellen: {}, beste: {}, blitz: {}, abzeichen: {} } }))), []);
});

test("Lagen: Rang und Datum kommen aus den Abzeichen in vk.lagen; Ukulele 🪕, E-Bass 🎸; die Stimmung der Ukulele aus vk.lagen", () => {
  const sp = speicher(lagenStand({
    gitarre: { stellen: stellenSitzen([0]), beste: {}, blitz: {}, abzeichen: { "lage0.stamm": "2026-12-21" } },
    "e-bass": { stellen: { "1.0": [[1, 1]] }, beste: {}, blitz: {}, abzeichen: {} },
    ukulele: { stellen: stellenSitzen([0], "stamm", G.UKE_TIEF), beste: {}, blitz: {}, abzeichen: { "lage0.stamm": "2026-12-20" } },
  }, { uke: "tief" }));
  const k = katalog(sp).filter((m) => m.bereich === "lagen");
  assert.deepEqual([...new Set(k.map((m) => m.instrument))], ["gitarre", "e-bass", "ukulele"]);
  const git = k.find((m) => m.id === "lagen.gitarre.stamm");
  assert.equal(git.rang, "bronze");
  assert.equal(git.unter, "Bronze 21.12.");
  assert.equal(git.blase.zeilen[0], "Bronze „0. Lage sitzt“ seit 21.12.2026");
  assert.equal(git.blase.titel, "Gitarre · Griffbrett · Stammtöne");
  assert.equal(git.naechster.text.startsWith("Silber „Vier Lagen“: "), true);
  const uke = k.find((m) => m.id === "lagen.ukulele.stamm");
  assert.equal(uke.motiv, "🪕");
  assert.equal(uke.rang, "bronze", "mit low G gerechnet: alle 12 Stammton-Stellen sitzen");
  assert.equal(k.find((m) => m.id === "lagen.e-bass.stamm").motiv, "🎸");
});

test("Lagen: ein Rang, den der Stand schon hergibt, aber ohne Datum, zeigt „Datum folgt beim nächsten Lagentraining“ – und die Seite schreibt nichts in vk.lagen", () => {
  const sp = speicher(lagenStand({ gitarre: { stellen: stellenSitzen([0]), beste: {}, blitz: {}, abzeichen: {} } }));
  const vorher = sp.getItem("vk.lagen");
  const m = finde(sp, "lagen.gitarre.stamm");
  assert.equal(m.rang, "bronze");
  assert.equal(m.datumFehlt, true);
  assert.equal(m.zeit, "");
  assert.equal(m.blase.zeilen[0], "Bronze „0. Lage sitzt“ · Datum folgt beim nächsten Lagentraining");
  assert.equal(m.unter, "Bronze · Datum folgt");
  A.abgleichen(sp, T0); A.gesehenSetzen(sp, T0); A.stimmgeraetGewaehlt(sp, "gitarre", T0);
  assert.equal(sp.getItem("vk.lagen"), vorher, "vk.lagen ist unverändert");
  assert.ok(sp.schreibt.every((k) => k === A.KEY), `nur ${A.KEY} wurde beschrieben: ${sp.schreibt}`);
  assert.ok(!("lagen.gitarre.stamm" in (abz(sp).erreicht || {})), "Lagen-Ränge stehen nicht in vk.abzeichen");
});

test("Lagen, E-11: alle zwölf bis Gold (Ganzes Griffbrett), Mit Vorzeichen nur Silber; höher schließt niedriger ein", () => {
  const alle = G.ALLE_LAGEN;
  const sp = speicher(lagenStand({ gitarre: {
    stellen: stellenSitzen(alle, "alle"), beste: { "5.beides.alle": { sterne: 3, punkte: 140 } }, blitz: {},
    abzeichen: { "lage0.alle": "2026-12-19", "vier.alle": "2026-12-20", brett: "2026-12-21", "lage0.stamm": "2026-12-19", "vier.stamm": "2026-12-20", vorzeichen: "2026-12-18" } } }));
  const k = Object.fromEntries(katalog(sp).map((m) => [m.id, m]));
  assert.equal(k["lagen.gitarre.alle"].rang, "gold");
  assert.deepEqual(k["lagen.gitarre.alle"].erreicht.map((e) => [e.rang, e.name]), [["bronze", "0. Lage sitzt"], ["silber", "Vier Lagen"], ["gold", "Ganzes Griffbrett"]]);
  assert.equal(k["lagen.gitarre.alle"].naechster, null);
  assert.equal(k["lagen.gitarre.stamm"].rang, "silber");
  assert.equal(k["lagen.gitarre.stamm"].naechster, null, "Stammtöne haben kein Gold");
  assert.equal(k["lagen.gitarre.vorzeichen"].rang, "silber");
  assert.equal(k["lagen.gitarre.vorzeichen"].rangName, "Mit Vorzeichen");
  assert.equal(k["lagen.gitarre.vorzeichen"].naechster, null);
  // „Stand zurücksetzen“ löscht die Abzeichen – die Ränge in der Liste fallen mit
  G.loescheStand(sp, "gitarre");
  assert.deepEqual(katalog(sp).filter((m) => m.bereich === "lagen"), []);
});

// ---------------------------------------------------------------- Stimmgerät
test("Stimmgerät: je Instrument eine Medaille „Gestimmt“, erst nachdem es einmal gewählt war; nur Gold; kein Nachträgliches", () => {
  const sp = speicher();
  assert.deepEqual(katalog(sp), []);
  assert.equal(A.stimmgeraetGewaehlt(sp, "uke-low", T0), true);
  assert.equal(A.stimmgeraetGewaehlt(sp, "uke-low", SPAETER), false, "ein zweites Mal gibt es nichts zu schreiben");
  assert.equal(A.stimmgeraetGewaehlt(sp, "klavier", T0), false);
  const m = finde(sp, "stimmen.uke-low");
  assert.ok(m && m.rang === null);
  assert.equal(m.titel, "Gestimmt · Ukulele (low G)");
  assert.equal(m.motiv, "🎚");
  assert.equal(m.zeichen, "🪕G");
  assert.deepEqual(m.raenge, [{ rang: "gold", name: null }]);
  assert.equal(m.blase.zeilen[0], "Stimme einmal alle Saiten");
  assert.deepEqual(m.blase.link, { text: "Zum Stimmgerät", href: "stimmen/?instrument=uke-low" });
  assert.equal(katalog(sp).length, 1, "nur das gewählte Instrument erscheint");
  // alle Saiten grün: Gold, einmal
  assert.deepEqual(A.stimmgeraetGestimmt(sp, "uke-low", T0), [{ id: "stimmen.uke-low", rang: "gold" }]);
  assert.deepEqual(A.stimmgeraetGestimmt(sp, "uke-low", SPAETER), []);
  assert.equal(finde(sp, "stimmen.uke-low").rang, "gold");
  assert.equal(finde(sp, "stimmen.uke-low").unter, "Gold 22.12.");
  assert.equal(A.meldungText("stimmen.uke-low", "gold"), "🏅 Neues Abzeichen: Gestimmt – Gold");
  // gestimmt ohne vorherige Wahl (Übungsseite): erscheint trotzdem
  assert.deepEqual(A.stimmgeraetGestimmt(sp, "e-bass", T0).length, 1);
  assert.equal(finde(sp, "stimmen.e-bass").zeichen, "🎸");
  assert.deepEqual(A.stimmgeraetGestimmt(sp, "unbekannt", T0), []);
  assert.equal(finde(sp, "stimmen.uke-high"), undefined);
});

test("Stimmgerät: die Zeichen der Ukulelen tragen g bzw. G; Instrument zu den Saiten einer Stimme (Übungsseite)", () => {
  assert.deepEqual(STIMM_INSTRUMENTE.map((i) => i.id), ["gitarre", "uke-high", "uke-low", "e-bass"]);
  const sn = JSON.parse(lies("docs/songs/stille-nacht.json"));
  const erwartet = { gitarre: "gitarre", "uke-high": "uke-high", "uke-low": "uke-low", "e-bass": "e-bass", sopran: null, klavier: null, schuettelei: null };
  for (const [part, id] of Object.entries(erwartet)) assert.equal(A.stimmInstrumentVon(sn.parts.find((p) => p.id === part)), id, part);
  assert.equal(A.stimmInstrumentVon(null), null);
  const sp = speicher();
  for (const i of STIMM_INSTRUMENTE) A.stimmgeraetGewaehlt(sp, i.id, T0);
  assert.deepEqual(katalog(sp).map((m) => m.zeichen), ["🎸", "🪕g", "🪕G", "🎸"]);
  assert.deepEqual(katalog(sp).map((m) => m.gruppe.id), ["stimmen", "stimmen", "stimmen", "stimmen"]);
});

// ---------------------------------------------------------------- Zeit, Reihe, „neu“, Gruppen
test("Datum: „21.12.2026“ wie im Lagentrainer (kein Monatsname), „21.12.“ unter der Medaille", () => {
  assert.equal(A.datumVoll("2026-12-21T18:03:12"), "21.12.2026");
  assert.equal(A.datumVoll("2026-01-05"), "5.1.2026");
  assert.equal(A.datumKurz("2026-12-21T18:03:12"), "21.12.");
  assert.equal(A.datumKurz("2026-01-05T00:00:00"), "5.1.");
  assert.equal(A.datumVoll(""), "");
  assert.equal(A.datumVoll(undefined), "");
  assert.equal(A.zeitIso(T0), Z0);
});

test("Reihe der Startseite: nur Medaillen mit Rang, die zuletzt gestiegene links; ohne Datum zuletzt", () => {
  const sp = speicher({
    ...lagenStand({ gitarre: { stellen: stellenSitzen([0]), beste: {}, blitz: {}, abzeichen: { "lage0.stamm": "2026-12-19" } },
      "e-bass": { stellen: stellenSitzen([0], "stamm", G.E_BASS), beste: {}, blitz: {}, abzeichen: {} } }),
    [A.KEY]: { v: 1, erreicht: { "gesang.stimmlage": { gold: "2026-12-22T08:00:00" }, "stimmen.gitarre": { gold: "2026-12-22T09:30:00" } }, stimmen: { gitarre: "2026-12-22T09:00:00" } },
  });
  const r = A.reihe(katalog(sp));
  assert.deepEqual(r.map((m) => m.id), ["stimmen.gitarre", "gesang.stimmlage", "lagen.gitarre.stamm", "lagen.e-bass.stamm"]);
  assert.ok(r.every((m) => m.rang));
  assert.deepEqual(A.reihe([]), []);
});

test("neu: ein Rang seit dem letzten Blick in die Liste; Lagen-Ränge zählen nach Tag", () => {
  const m = (zeit, rang = "bronze") => ({ rang, zeit });
  assert.equal(A.istNeu(m("2026-12-22T10:00:00"), null), true, "noch nie hineingesehen");
  assert.equal(A.istNeu(m("2026-12-22T10:00:00"), "2026-12-22T09:00:00"), true);
  assert.equal(A.istNeu(m("2026-12-22T10:00:00"), "2026-12-22T11:00:00"), false);
  assert.equal(A.istNeu(m("2026-12-22T00:00:00"), "2026-12-21T23:00:00"), true, "Lagen-Rang vom nächsten Tag");
  assert.equal(A.istNeu(m("2026-12-22T00:00:00"), "2026-12-22T08:00:00"), false, "nur ein Datum: am selben Tag nicht neu");
  assert.equal(A.istNeu(m(""), null), false, "ohne Datum nie");
  assert.equal(A.istNeu({ rang: null, zeit: "" }, null), false, "offen nie");
  const sp = speicher();
  assert.equal(A.gesehenSetzen(sp, T0), true);
  assert.equal(A.leseStand(sp).gesehen, Z0);
});

test("Gruppen und „n von m“: Gesang, Lagentrainer (je Instrument eine Zeile), Stimmgerät in dieser Reihenfolge", () => {
  const sp = speicher({
    ...lagenStand({ gitarre: { stellen: stellenSitzen([0]), beste: {}, blitz: {}, abzeichen: { "lage0.stamm": "2026-12-19" } } }),
    "vk.gesang.punkte": punkteFuer(seqIds("Anfänger")),
    [A.KEY]: { v: 1, stimmen: { gitarre: Z0 } },
  });
  A.abgleichen(sp, T0);
  const g = A.gruppen(katalog(sp));
  assert.deepEqual(g.map((x) => x.gruppe.id), ["gesang", "lagen", "stimmen"]);
  assert.deepEqual(A.zaehlen(g[0].medaillen), { n: 1, von: 2 });
  assert.deepEqual(A.zaehlen(g[1].medaillen), { n: 1, von: 3 });
  assert.deepEqual(A.zaehlen(g[2].medaillen), { n: 0, von: 1 });
  assert.deepEqual(g[1].untergruppen.map((u) => u.titel), ["Gitarre"]);
  assert.equal(g[1].untergruppen[0].medaillen.length, 3);
});

test("Katalog ist erweiterbar: Stufe 2 trägt eine Funktion in KATALOG ein", () => {
  assert.ok(Array.isArray(A.KATALOG) && A.KATALOG.every((f) => typeof f === "function"));
  assert.deepEqual(A.RAENGE, ["bronze", "silber", "gold"]);
});

test("Sprechblase: Platz nach der Breite und Höhe des Dokuments – `innerWidth` wächst am Handy mit der überstehenden Blase, dann schöbe sich nichts", () => {
  const code = lies("docs/js/medaille.js").replace(/\/\/.*$/gm, "");
  const zeige = code.slice(code.indexOf("function zeige("), code.indexOf("function bassZeichen("));
  assert.match(zeige, /document\.documentElement\.clientWidth/);
  assert.match(zeige, /document\.documentElement\.clientHeight/);
  assert.doesNotMatch(zeige, /\binner(Width|Height)\b/);
});

test("Texte für Vorleser: Titel, Rang oder „noch offen“", () => {
  const sp = speicher({ "vk.gesang.punkte": punkteFuer(seqIds("Anfänger")) });
  A.abgleichen(sp, T0);
  assert.equal(A.medailleText(finde(sp, "gesang.sequenzen")), "Sequenzen, Bronze Anfänger");
  assert.equal(A.medailleText(finde(sp, "gesang.stimmlage")), "Stimmlage, noch offen");
});

// ---------------------------------------------------------------- Aufbau der Seiten aus den Quelltexten
const startseite = lies("docs/index.html").replace(/<!--[\s\S]*?-->/g, "");
test("Startseite: Reihe der Medaillen zwischen „Weiter üben“ und Inhaltsangabe, versteckt; Eintrag „🏅 Abzeichen“ unter „Trainer“, versteckt", () => {
  assert.match(startseite, /<section class="abz-reihe" id="abzReihe" aria-label="Abzeichen" hidden>\s*<span class="abz-reihe-titel" aria-hidden="true">🏅<\/span>\s*<div class="abz-reihe-liste"><\/div>\s*<a class="abz-alle" href="abzeichen\/">alle ›<\/a>/);
  const p = (s) => { const i = startseite.indexOf(s); assert.ok(i > 0, s); return i; };
  assert.ok(p('id="weiter"') < p('id="abzReihe"') && p('id="abzReihe"') < p('class="inhalt"'), "weiter üben → Reihe → Inhaltsangabe");
  const trainer = startseite.match(/<div class="inh-gruppe gr-trainer">([\s\S]*?)<\/div>/)[1];
  assert.match(trainer, /<span class="inh-liste">[\s\S]*<a href="abzeichen\/" id="inhaltAbzeichen" hidden>🏅 Abzeichen<\/a><\/span>/);
  assert.match(startseite, /medaille\.css/);
  assert.match(lies("docs/style.css"), /\.abz-reihe\[hidden\], \.inh-liste a\[hidden\] \{ display: none; \}/);
});

test("Seite „Abzeichen“: Kopfleiste, ?-Link zum Kapitel, Satz „Weitere Abzeichen erscheinen …“, Stylesheets", () => {
  const h = lies("docs/abzeichen/index.html");
  assert.match(h, /<h1 class="kopf-titel"[^>]*>Abzeichen<small>/);
  assert.match(h, /<a href="\.\.\/handbuch\/abzeichen\.html" class="hilfe" target="_blank" rel="noopener"/);
  assert.match(h, /Weitere Abzeichen erscheinen, sobald du eine Stimme, ein Lied oder ein Instrument übst\./);
  for (const c of ["style.css", "kopf.css", "medaille.css", "abzeichen.css"]) assert.match(h, new RegExp(`href="\\.?\\.?/?${c.replace(".", "\\.")}`));
  assert.match(lies("docs/abzeichen/abzeichen.js"), /feldEl/);
});

test("Lagentrainer: die Ansicht „Abzeichen“ hat die Medaillen und „alle Abzeichen“ (versteckt, nur außerhalb einer Runde)", () => {
  const h = lies("docs/lagen/index.html");
  assert.match(h, /id="abzeichenMedaillen"/);
  assert.match(h, /<p class="abz-alle-lagen" id="alleAbzeichen" hidden><a href="\.\.\/abzeichen\/">alle Abzeichen ›<\/a><\/p>/);
  const js = lies("docs/lagen/lagen.js");
  assert.match(js, /\$\("alleAbzeichen"\)\.hidden = !ohneRunde/);
  assert.match(js, /ohneRunde = ohneTippen\(\) \|\| !R/);
});

test("Gesangstrainer, Stimmgerät und Übungsseite melden das Abzeichen dort, wo es erreicht wird", () => {
  const g = lies("docs/gesang/gesang.js");
  assert.match(g, /A\.sequenzGesungen\(localStorage, \{ seq: wahl\.seq, punkte: erg\.punkte, genau: wahl\.genau \}/);   // die Wahl beim Ende der Übung
  assert.ok(g.indexOf("A.sequenzGesungen") < g.indexOf("bestwertNehmen(punkteLesen"), "geprüft vor dem Schreiben des Bestwerts");
  assert.ok(g.indexOf("A.liedGesungen") < g.indexOf("bestwertNehmen(punkteLesen"), "ein Lied ebenso");
  assert.match(g, /A\.stimmlageGemessen\(localStorage\)/);
  assert.match(g, /class="k-abz"|"k-abz"/);
  assert.match(lies("docs/stimmen/stimmen.js"), /A\.stimmgeraetGestimmt\(localStorage, G\.instrument\)/);
  assert.match(lies("docs/stimmen/index.html"), /id="abzMeldung" role="status"/);
  assert.match(lies("docs/js/stimmgeraet.js"), /gestimmt\.size === saiten\.length && beiAlle/);
  assert.match(lies("docs/viewer/viewer.js"), /A\.stimmgeraetGestimmt\(localStorage, instrument\)/);
});

test("Handbuch: Kapitel „Abzeichen“ in jeder Navigation, im Überblick, bei „Lagen“ und „Mikrofon“; vk.abzeichen bei „Was sich die Seite merkt“ und „Alle Einstellungen“", () => {
  assert.ok(readdirSync(join(WURZEL, "docs/handbuch")).includes("abzeichen.html"));
  for (const f of readdirSync(join(WURZEL, "docs/handbuch")).filter((f) => f.endsWith(".html")))
    assert.match(lies(`docs/handbuch/${f}`), /<a href="abzeichen\.html"( aria-current="page")?>Abzeichen<\/a>/, `${f}: Navigation`);
  assert.match(lies("docs/handbuch/index.html"), /<a href="abzeichen\.html"><b>Die Abzeichen<\/b>/);
  assert.match(lies("docs/handbuch/lagen.html"), /href="abzeichen\.html"/);
  assert.match(lies("docs/handbuch/mikrofon.html"), /href="abzeichen\.html/);
  assert.match(lies("docs/handbuch/index.html"), /Abzeichen/);
  assert.match(lies("docs/handbuch/einstellungen.html"), /id="abzeichen"/);
  assert.match(lies("docs/handbuch/rechtliches.html"), /Abzeichen/);
});

// ---------------------------------------------------------------- Farben der Ringe (5.1): gleiche Werte wie im Konzept, alle über 3:1
test("Farben der Ringe: Werte wie in Konzept 5.1, hell und dunkel über 3:1 gegen Karte und Seitengrund", () => {
  const css = lies("docs/medaille.css");
  const hell = css.match(/^:root \{([^}]*)\}/m)[1], dunkel = css.match(/:root\[data-thema="dunkel"\] \{([^}]*)\}/)[1];
  const w = (b, n) => b.match(new RegExp(`--${n}: (#[0-9a-f]{6})`))[1];
  assert.deepEqual(["bronze", "silber", "gold"].map((r) => w(hell, `rang-${r}`)), ["#b0703a", "#6f7b88", "#94741a"]);
  assert.deepEqual(["bronze", "silber", "gold"].map((r) => w(dunkel, `rang-${r}`)), ["#d08a4e", "#b6c0cb", "#e6c24a"]);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const gruende = { hell: ["#ffffff", "#fbf7ef"], dunkel: ["#15110d"] };
  for (const [schema, block] of [["hell", hell], ["dunkel", dunkel]])
    for (const r of ["bronze", "silber", "gold"]) for (const g of gruende[schema])
      assert.ok(kontrast(rgb(w(block, `rang-${r}`)), rgb(g)) >= 3, `${schema} ${r} auf ${g}: ${kontrast(rgb(w(block, `rang-${r}`)), rgb(g)).toFixed(2)}`);
  // die offene Medaille: gestrichelter Ring, Motiv grau und halb durchsichtig
  assert.match(css, /\.medaille\.offen \{ border-width: 2px; border-style: dashed; \}/);
  assert.match(css, /\.medaille\.offen \.m-motiv[^{]*\{ filter: grayscale\(1\); opacity: \.5; \}/);
});

test("Stimmgerät: die Meldung bleibt über weitere Messpunkte stehen, nur ein Instrumentwechsel löscht sie", () => {
  const sp = speicher();
  const neu = A.stimmgeraetGestimmt(sp, "gitarre", T0);
  let text = A.meldungBehalten("", neu);
  assert.match(text, /Gestimmt – Gold/);
  for (let i = 0; i < 5; i++) text = A.meldungBehalten(text, A.stimmgeraetGestimmt(sp, "gitarre", SPAETER));   // jeder weitere Messpunkt meldet []
  assert.match(text, /Gestimmt – Gold/);
  const src = lies("docs/stimmen/stimmen.js");
  assert.match(src, /A\.meldungBehalten\(/, "stimmen.js lässt die Meldung nicht über meldungBehalten stehen");
  assert.match(src, /abzeichenMeldung\(null\)/, "der Instrumentwechsel löscht die Meldung nicht");
});

test("Stimmgerät: der Name der Ukulele bricht nicht mitten in „hohes g“ um", () => {
  const sp = speicher(); A.stimmgeraetGewaehlt(sp, "uke-high", T0);
  const m = A.stimmenMedaillen(A.lies(sp)).find((x) => x.id === "stimmen.uke-high");
  assert.ok(m, "Medaille fehlt");
  assert.ok(m.kurz.includes("hohes\u00a0g"), m.kurz);
});
