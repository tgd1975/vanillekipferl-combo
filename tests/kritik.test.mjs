// Gesangstrainer: Punkte und Manöverkritik (docs/js/kritik.js) mit künstlichen Messreihen.
// Je Befund eine Reihe, die ihn auslöst, und eine knapp daneben, die ihn nicht auslöst.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GRENZEN, haltestellen, merkmale, merkmaleAlle, tonPunkte, befunde, waehle, auswerten, ueberschrift, niveauVon,
  punkteLesen, bestwertNehmen,
} from "../docs/js/kritik.js";

// ------------------------------------------------------------------ künstliche Messreihen
// Segmente [von, bis, Cent | null, Schwankung?] → Messpunkte alle 20 ms (null = still)
const pkt = (segs) => {
  const out = [];
  for (const [a, b, c, w = 0] of segs) {
    for (let k = Math.round(a / 0.02); k < Math.round(b / 0.02); k++) {
      const t = +(k * 0.02).toFixed(3);
      out.push({ t, c: c == null ? null : Math.round(c + w * Math.sin(t * 2 * Math.PI * 5)) });
    }
  }
  return out;
};
// ein Ton; das letzte Segment ist die gehaltene Haltezeit (0,5 s) – dort endet die Zeit bis zum Treffer
function ton(i, ziele, segs, extra = {}) {
  return { nr: i, ziel: ziele[i], vorher: i ? ziele[i - 1] : null, vorherGetroffen: false, vorgespielt: true, punkte: pkt(segs),
    zeit: segs[segs.length - 1][1], ausgelassen: false, nochmal: 0, silbe: "", takt: null, ...extra };
}
const perfekt = (i, ziele, c = 0) => ton(i, ziele, [[0, 0.3, null], [0.3, 0.8, c]]);
// ab: Nummer → Segmente oder { segs, extra }
const reihe = (ziele, ab = {}) => ziele.map((_, i) => {
  const a = ab[i];
  if (!a) return perfekt(i, ziele);
  return Array.isArray(a) ? ton(i, ziele, a) : ton(i, ziele, a.segs, a.extra);
});
const Z5 = [60, 62, 64, 65, 67, 65, 64, 62, 60];               // fünf Töne (Dur), 9 Töne
const DREI = [60, 64, 67, 72, 67, 64, 60];                      // Dur-Dreiklang
const viele = (idx, segs) => Object.fromEntries(idx.map((i) => [i, segs]));
const nrs = (b) => new Set([...b.arbeiten, ...b.gut].map((x) => x.nr));
const O = { tol: 25, halt: 0.5 };
const pruefe = (toene, o = O) => befunde(merkmaleAlle(toene, o), o);
const finde = (b, nr) => [...b.arbeiten, ...b.gut].find((x) => x.nr === nr);
// Einstieg `e` (Cent), dann der Treffer bei 0
const erst = (e, bis = 0.7) => [[0.3, bis, e], [bis, bis + 0.5, 0]];

// ------------------------------------------------------------------ 4 Merkmale
test("Gehaltene Stellen: mindestens 0,12 s innerhalb von 60 Cent, Lücken ≤ 0,12 s", () => {
  assert.equal(haltestellen(pkt([[0, 0.5, 0]])).length, 1);
  assert.equal(haltestellen(pkt([[0, 0.12, 0]])).length, 0, "0,10 s zwischen erstem und letztem Punkt: zu kurz");
  assert.equal(haltestellen(pkt([[0, 0.14, 0]])).length, 1, "0,12 s reichen");
  // 60 Cent Spielraum: 60 noch eine Stelle, 61 zwei (je 0,3 s)
  assert.equal(haltestellen(pkt([[0, 0.3, 0], [0.3, 0.6, 60]])).length, 1);
  assert.equal(haltestellen(pkt([[0, 0.3, 0], [0.3, 0.6, 61]])).length, 2);
  // Lücke bis 0,12 s hält die Stelle zusammen, mehr trennt (ohne Messpunkte in der Lücke)
  const p = (luecke) => [...pkt([[0, 0.3, 0]]), ...pkt([[0.28 + luecke, 0.6, 0]])];
  assert.equal(haltestellen(p(0.12)).length, 1);
  assert.equal(haltestellen(p(0.14)).length, 2);
  const s = haltestellen(pkt([[0, 0.4, -30], [0.4, 0.5, null], [0.5, 1.0, 45]]));
  assert.deepEqual(s.map((x) => x.c), [-30, 45]);
});

test("Einstieg, Sitz, Ruhe, Zeit eines sauber getroffenen Tons", () => {
  const m = merkmale(ton(1, Z5, [[0, 0.3, null], [0.3, 0.8, 10]]), O);
  assert.equal(m.einstieg, 10); assert.equal(m.sitz, 10); assert.equal(m.ruhe, 0);
  assert.equal(m.zeit, 0.8); assert.equal(m.anlaeufe, 1); assert.equal(m.status, "getroffen");
  assert.equal(m.uebers, false); assert.equal(m.falsche, false); assert.equal(m.geblieben, false);
  // Ruhe = Standardabweichung der Haltezeit: ±10 Cent im Wechsel
  const w = merkmale(ton(1, Z5, [[0, 0.3, null], [0.3, 0.8, 0, 10]]), O);
  assert.ok(w.ruhe > 6 && w.ruhe < 8, `Ruhe ${w.ruhe}`);
});

test("Nachklang des vorigen Tons wird übergangen, über 1,5 s ist es „geblieben“", () => {
  const z = [62, 64];
  const mit = (segs, extra) => merkmale({ ...ton(1, z, segs), vorherGetroffen: true, ...extra }, O);
  const a = mit([[0, 0.4, -200], [0.4, 0.55, null], [0.55, 1.05, 0]]);
  assert.equal(a.nachklang, true); assert.equal(a.einstieg, 0); assert.equal(a.geblieben, false); assert.equal(a.anlaeufe, 1);
  assert.equal(mit([[0, 1.5, -200], [1.5, 1.6, null], [1.6, 2.1, 0]]).geblieben, false, "1,48 s: noch gebunden");
  const g = mit([[0, 1.7, -200], [1.7, 1.8, null], [1.8, 2.3, 0]]);
  assert.equal(g.geblieben, true); assert.equal(g.einstieg, 0);
  // nur nach einem getroffenen Ton und nur, wenn er gleich am Anfang klingt
  assert.equal(mit([[0, 0.4, -200], [0.4, 0.55, null], [0.55, 1.05, 0]], { vorherGetroffen: false }).einstieg, -200);
  assert.equal(mit([[0, 0.5, null], [0.5, 0.9, -200], [0.9, 1.0, null], [1.0, 1.5, 0]]).nachklang, false);
  // wer aus der Stille ansetzt (erster Messpunkt still), singt nicht mehr den vorigen Ton – auch wenn er ihm nahe liegt
  const still = mit([[0, 0.06, null], [0.06, 0.5, -170], [0.5, 0.6, null], [0.6, 1.1, 0]]);
  assert.equal(still.nachklang, false); assert.equal(still.einstieg, -170);
});

test("Anschleifen: nur aus der Stille, ab 80 Cent unter der ersten Stelle, Stelle höchstens 100 Cent neben dem Ziel", () => {
  const scoop = (c0, e = 0, vorn = null) => merkmale(ton(1, Z5, [[0, 0.1, vorn], [0.1, 0.16, c0], [0.16, 0.7, e]]), O);
  const a = scoop(-120);
  assert.equal(a.anschleifen, -1); assert.equal(a.anschleifenCent, -120);
  assert.equal(scoop(130).anschleifen, 1);
  assert.equal(scoop(-79).anschleifen, 0, "79 Cent: knapp daneben");
  assert.equal(scoop(-80).anschleifen, -1);
  assert.equal(scoop(-120, 0, -30).anschleifen, 0, "kommt nicht aus der Stille");
  assert.equal(scoop(-230, -110).anschleifen, 0, "erste Stelle 110 Cent neben dem Ziel");
});

test("Anläufe und Übers Ziel", () => {
  const m = merkmale(ton(1, Z5, [[0.3, 0.7, -200], [0.7, 1.0, 100], [1.0, 1.4, -150], [1.4, 1.9, 0]]), O);
  assert.equal(m.anlaeufe, 4); assert.equal(m.uebers, true); assert.equal(m.einstieg, -200);
  const n = merkmale(ton(1, Z5, [[0.3, 0.7, -200], [0.7, 1.0, 20], [1.0, 1.5, 0]]), O);
  assert.equal(n.uebers, false, "nur auf einer Seite außerhalb der Toleranz");
  assert.equal(n.anlaeufe, 2);
});

test("Falsche Richtung: ein Halbton auf der anderen Seite des vorigen Tons", () => {
  const f = (e) => merkmale(ton(2, Z5, [[0.3, 0.8, e], [0.8, 0.9, null], [0.9, 1.4, 0]]), O);   // 62 → 64
  assert.equal(f(-300).falsche, true);
  assert.equal(f(-290).falsche, false);
  // hinunter: 64 → 62 (Ziel 62), Einstieg 100 Cent über dem vorigen Ton = +100 − 200
  const h = (e) => merkmale({ ...ton(1, [64, 62], [[0.3, 0.8, e], [0.8, 0.9, null], [0.9, 1.4, 0]]) }, O);
  assert.equal(h(300).falsche, true); assert.equal(h(290).falsche, false);
  // ein Halbton als Schritt zählt nicht
  assert.equal(merkmale(ton(1, [62, 63], [[0.3, 0.8, -400], [0.8, 0.9, null], [0.9, 1.4, 0]]), O).falsche, false);
});

// ------------------------------------------------------------------ 5 Punkte
test("Punkte je Ton: Einstieg 50, Zeit 30, Ruhe 20 – an den Grenzen", () => {
  const p = (o, opt = O) => tonPunkte({ status: "getroffen", einstieg: 0, zeit: 0.8, ruhe: 0, nochmal: 0, ...o }, opt);
  assert.equal(p({}), 100);
  // Einstieg: voll bis tol, null ab 200, dazwischen linear
  assert.equal(p({ einstieg: 25 }), 100); assert.equal(p({ einstieg: -25 }), 100);
  assert.equal(p({ einstieg: 112.5 }), 75); assert.equal(p({ einstieg: 200 }), 50); assert.equal(p({ einstieg: -400 }), 50);
  assert.equal(p({ einstieg: null }), 50);
  // Zeit: voll bis Haltezeit + 1,5 s, null ab Haltezeit + 9 s
  assert.equal(p({ zeit: 2.0 }), 100); assert.equal(p({ zeit: 5.75 }), 85); assert.equal(p({ zeit: 9.5 }), 70); assert.equal(p({ zeit: 30 }), 70);
  // Ruhe: voll bis max(6, 0,25·tol), null ab max(18, 0,75·tol)
  assert.equal(p({ ruhe: 6.25 }), 100); assert.equal(p({ ruhe: 12.5 }), 90); assert.equal(p({ ruhe: 18.75 }), 80); assert.equal(p({ ruhe: 40 }), 80);
  assert.equal(p({ ruhe: 6 }, { tol: 12, halt: 0.5 }), 100); assert.equal(p({ ruhe: 18 }, { tol: 12, halt: 0.5 }), 80);
  assert.equal(p({ ruhe: 10 }, { tol: 40, halt: 0.5 }), 100); assert.equal(p({ ruhe: 30 }, { tol: 40, halt: 0.5 }), 80);
  assert.equal(p({ ruhe: null }), 100, "nicht messbar: nicht abziehen");
  // „Ton nochmal“: je 10 Punkte, höchstens 20, nie unter 0
  assert.equal(p({ nochmal: 1 }), 90); assert.equal(p({ nochmal: 2 }), 80); assert.equal(p({ nochmal: 5 }), 80);
  assert.equal(p({ einstieg: 200, zeit: 9.5, ruhe: 40, nochmal: 5 }), 0);
  assert.equal(tonPunkte({ status: "ausgelassen", einstieg: 0, nochmal: 0 }, O), 0);
});

test("Punkte des Durchgangs: gerundeter Mittelwert, Niveau und Überschrift", () => {
  const ausgelassen = { segs: [[0, 1, null]], extra: { ausgelassen: true, zeit: null } };
  const r = auswerten(reihe([60, 62, 64, 62], { 3: ausgelassen }), O);
  assert.equal(r.punkte, 75); assert.equal(r.niveau, "Aufbau"); assert.equal(r.ueberschrift, "Gut unterwegs.");
  assert.deepEqual(r.toene.map((m) => m.punkte), [100, 100, 100, 0]);
  assert.equal(auswerten(reihe(Z5), O).punkte, 100);
  // 100,100,100,100,100,100,100,100,99 → 99,9 → 100; mit „nochmal“ in einem von 3: (100+100+90)/3 = 96,7 → 97
  const t = reihe([60, 62, 64]); t[1].nochmal = 1;
  assert.equal(auswerten(t, O).punkte, 97);
  assert.equal(auswerten([], O), null);
});

test("Niveau und Überschriften an den Grenzen", () => {
  for (const [p, n] of [[0, "Grundlagen"], [39, "Grundlagen"], [40, "Aufbau"], [79, "Aufbau"], [80, "Feinschliff"], [100, "Feinschliff"]]) assert.equal(niveauVon(p), n, String(p));
  const u = { 100: "Makellos.", 99: "Fast makellos.", 95: "Fast makellos.", 94: "Sehr sauber – jetzt geht es um Feinheiten.", 80: "Sehr sauber – jetzt geht es um Feinheiten.",
    79: "Gut unterwegs.", 60: "Gut unterwegs.", 59: "Die Richtung stimmt.", 40: "Die Richtung stimmt.",
    39: "Da ist noch Luft nach oben – ein Punkt nach dem anderen.", 20: "Da ist noch Luft nach oben – ein Punkt nach dem anderen.",
    19: "Aller Anfang ist schwer – nimm dir nur den ersten Punkt vor.", 0: "Aller Anfang ist schwer – nimm dir nur den ersten Punkt vor." };
  for (const [p, t] of Object.entries(u)) assert.equal(ueberschrift(+p), t, p);
});

// ------------------------------------------------------------------ 6.3 Daran arbeiten – je Befund auslösend und knapp daneben
test("K-1 Ausgelassen: ein Ton genügt; Einzahl und Mehrzahl", () => {
  const aus = { segs: [[0, 1, null]], extra: { ausgelassen: true, zeit: null } };
  const eins = finde(pruefe(reihe(Z5, { 3: aus })), "K-1");
  assert.equal(eins.text, "Ein Ton ausgelassen: f'. Nimm dir den Ton einzeln vor, bis er sitzt.");
  const vier = finde(pruefe(reihe(Z5, { 0: aus, 2: aus, 3: aus, 6: aus })), "K-1");
  assert.equal(vier.text, "4 Töne ausgelassen: c', e' und f'. Nimm dir einen davon einzeln vor, bis er sitzt.");
  assert.ok(!nrs(pruefe(reihe(Z5))).has("K-1"));
});

test("K-2 Falsche Richtung und K-3 Geblieben", () => {
  const falsch = (e) => ({ 2: [[0, 0.3, null], [0.3, 0.8, e], [0.8, 1.0, null], [1.0, 1.5, 0]] });
  const k2 = finde(pruefe(reihe(Z5, falsch(-300))), "K-2");
  assert.equal(k2.text, "e': Hier geht es Ganzton hinauf, du bist hinunter gegangen.");
  assert.deepEqual(k2.toene, [2]);
  assert.ok(!nrs(pruefe(reihe(Z5, falsch(-290)))).has("K-2"));
  const bleib = (bis) => ({ 2: { segs: [[0, bis, -200], [bis, bis + 0.1, null], [bis + 0.1, bis + 0.6, 0]], extra: { vorherGetroffen: true } } });
  assert.equal(finde(pruefe(reihe(Z5, bleib(2.0))), "K-3").text, "e': Du bist auf dem vorigen Ton (d') geblieben – der neue liegt Ganzton hinauf.");
  assert.ok(!nrs(pruefe(reihe(Z5, bleib(1.4)))).has("K-3"));
});

test("K-4 Weit daneben: bei mindestens der Hälfte ≥ 150 Cent", () => {
  const ab = (n, e) => viele([...Array(n).keys()], erst(e));
  const b5 = pruefe(reihe(Z5, ab(5, -200)));
  assert.equal(finde(b5, "K-4").text, "Du steigst meist weit neben dem Ton ein (im Schnitt einen Ganzton zu tief). Hör den Ton zu Ende, summ ihn innerlich nach und setz erst dann an.");
  assert.ok(nrs(pruefe(reihe(Z5, ab(5, -150)))).has("K-4"));
  assert.ok(!nrs(pruefe(reihe(Z5, ab(5, -149)))).has("K-4"), "149 Cent");
  assert.ok(!nrs(pruefe(reihe(Z5, ab(4, -200)))).has("K-4"), "4 von 9 sind weniger als die Hälfte");
});

test("K-5 Suchen: 3 oder mehr Anläufe bei mindestens der Hälfte", () => {
  const such = [[0.3, 0.6, -100], [0.6, 0.9, 100], [0.9, 1.4, 0]];
  const ab = (n) => viele([...Array(n).keys()], such);
  assert.match(finde(pruefe(reihe(Z5, ab(5))), "K-5").text, /^Du tastest dich an die Töne heran \(im Schnitt 3 Anläufe\)\. /);
  assert.ok(!nrs(pruefe(reihe(Z5, ab(4)))).has("K-5"));
  assert.ok(!nrs(pruefe(reihe(Z5, viele([0, 1, 2, 3, 4], erst(-100))))).has("K-5"), "nur zwei Anläufe");
});

test("K-6 bis K-9: Sprünge hinauf zu klein/groß, hinunter zu weit/zu wenig", () => {
  // DREI: hinauf bei Nr. 1–3, hinunter bei Nr. 4–6
  const e = (idx, c) => viele(idx, erst(c));
  const k6 = finde(pruefe(reihe(DREI, { ...e([1, 2], -65), 3: erst(-80) })), "K-6");
  assert.equal(k6.text, "Sprünge hinauf singst du zu klein: bei Quart hinauf auf c'' bist du einen Halbton zu tief gelandet.");
  assert.match(finde(pruefe(reihe(DREI, e([1, 2], -65))), "K-6").text, /bei großer Terz hinauf auf e' bist du/, "kleine/große Terz im Dativ");
  assert.ok(nrs(pruefe(reihe(DREI, e([1, 2, 3], 65)))).has("K-7"));
  assert.ok(nrs(pruefe(reihe(DREI, e([4, 5, 6], -65)))).has("K-8"));
  assert.ok(nrs(pruefe(reihe(DREI, e([4, 5, 6], 65)))).has("K-9"));
  assert.ok(finde(pruefe(reihe(DREI, e([4, 5, 6], 65))), "K-9").text.startsWith("Hinunter gehst du nicht weit genug: bei "));
  assert.ok(finde(pruefe(reihe(DREI, e([4, 5, 6], -65))), "K-8").text.startsWith("Hinunter fällst du zu weit: bei "));
  // nur ein Sprung von dreien: kein Muster
  assert.ok(!nrs(pruefe(reihe(DREI, e([1], -65)))).has("K-6"));
  // die Hälfte reicht (2 von 3), mit dem Richtungswechsel „zu groß“ ist es nicht dasselbe
  const b = nrs(pruefe(reihe(DREI, e([1, 2], -65))));
  assert.ok(b.has("K-6") && !b.has("K-7"));
  // genau 40 Cent: nicht „mehr als 40“, 41 schon (alle Töne gehalten statt angesungen)
  const halt = (c) => pruefe(reihe(DREI, viele([1, 2, 3], [[0, 0.3, null], [0.3, 0.8, c]])), { tol: 40, halt: 0.5 });
  assert.ok(!nrs(halt(-40)).has("K-6")); assert.ok(nrs(halt(-41)).has("K-6"));
});

test("K-10 Höhe und K-11 Tiefe: im obersten (untersten) Drittel, darunter nicht", () => {
  const e = (idx, c) => viele(idx, erst(c));
  const hoch = pruefe(reihe(Z5, e([3, 4, 5], -65)));
  assert.equal(finde(hoch, "K-10").text, "In der Höhe (ab f') steigst du zu tief ein – weiter unten sitzen die Töne.");
  const tief = pruefe(reihe(Z5, e([0, 1, 7, 8], 65)));
  assert.equal(finde(tief, "K-11").text, "In der Tiefe (bis d') steigst du zu hoch ein – weiter oben sitzen die Töne.");
  // auch unten zu tief: dann ist es keine Frage der Höhe
  assert.ok(!nrs(pruefe(reihe(Z5, e([0, 1, 2, 3, 4, 5, 6, 7, 8], -65)))).has("K-10"));
  // Umfang unter einer Quart (4 Halbtöne) – ab 5 ja
  assert.ok(!nrs(pruefe(reihe([60, 61, 62, 63, 64, 63, 62, 61, 60], e([3, 4, 5], -65)))).has("K-10"));
  assert.ok(nrs(pruefe(reihe([60, 61, 62, 63, 64, 65, 64, 63, 62, 61, 60], e([4, 5, 6], -65)))).has("K-10"));
});

test("K-12 Halbton daneben: 70 bis 130 Cent, im Wortlaut je nach Vorspielen", () => {
  const f = (e, extra = {}) => ({ 2: { segs: erst(e), extra } });
  assert.equal(finde(pruefe(reihe(Z5, f(-100))), "K-12").text, "e': einen Halbton zu tief eingestiegen.");
  assert.equal(finde(pruefe(reihe(Z5, f(100, { vorgespielt: false }))), "K-12").text, "e': kleine Terz hinauf statt Ganzton hinauf gesungen.");
  assert.ok(nrs(pruefe(reihe(Z5, f(70)))).has("K-12")); assert.ok(nrs(pruefe(reihe(Z5, f(130)))).has("K-12"));
  assert.ok(!nrs(pruefe(reihe(Z5, f(-69)))).has("K-12")); assert.ok(!nrs(pruefe(reihe(Z5, f(131)))).has("K-12"));
});

test("K-13 Übers Ziel: bei mindestens 2 Tönen", () => {
  const drueber = [[0.3, 0.6, -100], [0.6, 0.9, 100], [0.9, 1.4, 0]];
  const t = finde(pruefe(reihe(Z5, { 2: drueber, 5: drueber })), "K-13");
  assert.equal(t.text, "Bei e' und f' bist du über das Ziel hinaus und wieder zurück – beim Annähern langsamer werden.");
  assert.ok(!nrs(pruefe(reihe(Z5, { 2: drueber }))).has("K-13"));
});

test("K-14 Schwierigster Ton: unter 50 Punkten", () => {
  const schwer = (e) => ({ 4: [[0.3, 9, e], [9, 9.5, 0]] });
  const k = finde(pruefe(reihe(Z5, schwer(-240))), "K-14");
  assert.equal(k.text, "Am meisten Mühe: g' – 9,5 s, eingestiegen einen Ganzton zu tief.");
  assert.ok(nrs(pruefe(reihe(Z5, schwer(-100)))).has("K-14"));       // 49 Punkte
  assert.ok(!nrs(pruefe(reihe(Z5, schwer(-90)))).has("K-14"));       // 51 Punkte
});

test("K-15 Genereller Zug und K-16 Sitz: mindestens 70 % auf derselben Seite", () => {
  const alle = (c, n = 9) => viele([...Array(n).keys()], [[0, 0.3, null], [0.3, 0.8, c]]);
  assert.equal(finde(pruefe(reihe(Z5, alle(-20))), "K-15").text, "Du steigst fast immer etwas zu tief ein (im Schnitt 20 Cent).");
  assert.equal(finde(pruefe(reihe(Z5, alle(20))), "K-15").text.slice(0, 40), "Du steigst fast immer etwas zu hoch ein ");
  assert.ok(!nrs(pruefe(reihe(Z5, alle(-15)))).has("K-15"), "15 Cent: nicht mehr als 15");
  // Obergrenze 70 Cent (darüber reden K-12/K-4)
  const weit = (c) => pruefe(reihe(Z5, viele([...Array(9).keys()], [[0.3, 0.7, c], [0.7, 1.2, 0]])));
  assert.ok(nrs(weit(-70)).has("K-15"), "70 Cent noch ja");
  assert.ok(!nrs(weit(-71)).has("K-15"), "71 Cent: zu weit für „etwas“");
  // 7 von 9 auf einer Seite ja, 6 von 9 (66,7 %) nein; die übrigen auf der anderen Seite
  const seiten = (n) => ({ ...alle(-20, n), ...viele([...Array(9 - n).keys()].map((i) => n + i), [[0, 0.3, null], [0.3, 0.8, 20]]) });
  assert.ok(nrs(pruefe(reihe(Z5, seiten(7)))).has("K-15")); assert.ok(!nrs(pruefe(reihe(Z5, seiten(6)))).has("K-15"));
  // Sitz: jenseits der halben Toleranz (12,5 Cent)
  assert.equal(finde(pruefe(reihe(Z5, alle(-13))), "K-16").text,
    "Du hältst die Töne am unteren Rand des grünen Bands (im Schnitt 13 Cent zu tief) – eine Spur höher denken.");
  assert.ok(!nrs(pruefe(reihe(Z5, alle(-12)))).has("K-16"));
  assert.ok(nrs(pruefe(reihe(Z5, seiten(7)))).has("K-16")); assert.ok(!nrs(pruefe(reihe(Z5, seiten(6)))).has("K-16"));
});

test("K-17 Anschleifen: mindestens 2 Töne und ein Drittel der Töne aus der Stille", () => {
  const scoop = (c0) => [[0, 0.1, null], [0.1, 0.16, c0], [0.16, 0.7, 0]];
  const ab = (n, c0) => viele([...Array(n).keys()], scoop(c0));
  const t = finde(pruefe(reihe(Z5, ab(3, -120))), "K-17");
  assert.equal(t.text, "3 Töne von unten angeschliffen, z. B. c' um einen Halbton zu tief. Den Ton vorher denken und direkt ansetzen.");
  assert.ok(nrs(pruefe(reihe(Z5, ab(3, 120)))).has("K-17"));
  assert.ok(!nrs(pruefe(reihe(Z5, ab(2, -120)))).has("K-17"), "2 von 9 sind weniger als ein Drittel");
  assert.ok(!nrs(pruefe(reihe(Z5, ab(3, -70)))).has("K-17"), "70 Cent unter der Stelle zählt nicht");
  // bei nur 3 Tönen aus der Stille genügen 2
  assert.ok(nrs(pruefe(reihe([60, 62, 64], ab(2, -120)))).has("K-17"));
  assert.ok(!nrs(pruefe(reihe([60, 62, 64], ab(1, -120)))).has("K-17"));
});

test("K-18 Unruhig: Streuung über zwei Drittel der Null-Grenze bei mindestens der Hälfte", () => {
  const wackel = (n, w) => viele([...Array(n).keys()], [[0, 0.3, null], [0.3, 0.8, 0, w]]);
  const k = finde(pruefe(reihe(Z5, wackel(5, 20))), "K-18");
  assert.match(k.text, /^Die gehaltenen Töne wackeln \(um ±14 Cent, am stärksten c'\) – gleichmäßiger Luftstrom\.$/);
  assert.ok(!nrs(pruefe(reihe(Z5, wackel(4, 20)))).has("K-18"), "4 von 9");
  assert.ok(!nrs(pruefe(reihe(Z5, wackel(9, 15)))).has("K-18"), "Streuung 10,6 < 12,5");
});

test("K-19 Zögern: Zeit im Median über Haltezeit + 3 s, Töne stimmen", () => {
  const langsam = (z, e = 0) => viele([...Array(9).keys()], [[0, z - 0.5, e === 0 ? null : e], [z - 0.5, z, 0]]);
  assert.match(finde(pruefe(reihe(Z5, langsam(4.0))), "K-19").text, /^Die Töne stimmen, aber du brauchst im Schnitt 4 s\. Trau dich, gleich nach dem Hören anzusetzen\.$/);
  assert.ok(!nrs(pruefe(reihe(Z5, langsam(3.5)))).has("K-19"));
  // der Einstieg liegt bei mehr als der Hälfte daneben: die Töne stimmen nicht
  assert.ok(!nrs(pruefe(reihe(Z5, { ...langsam(4.0), ...viele([0, 1, 2, 3, 4], [[0.3, 3.5, 100], [3.5, 4.0, 0]]) }))).has("K-19"));
});

// ------------------------------------------------------------------ 6.4 Das war gut
test("L-1 bis L-6", () => {
  const aus = { segs: [[0, 1, null]], extra: { ausgelassen: true, zeit: null } };
  const b = pruefe(reihe(DREI));
  assert.equal(finde(b, "L-1").text, "Alle 7 Töne getroffen, keinen ausgelassen.");
  assert.equal(finde(b, "L-2").text, "7 von 7 Tönen auf Anhieb getroffen, auch Quart hinauf auf c''.");
  assert.equal(finde(b, "L-3").text, "Die großen Sprünge sitzen (Quart hinauf und Quart hinunter).");
  assert.equal(finde(b, "L-4").text, "Die gehaltenen Töne stehen ruhig (±0 Cent).");
  assert.equal(finde(b, "L-5").text, "Flott: im Schnitt nach 0,8 s getroffen.");
  assert.equal(finde(b, "L-6").text, "Am besten: c' – auf Anhieb und ruhig gehalten.");
  // L-1: mindestens 3 Töne, keiner ausgelassen
  assert.ok(!nrs(pruefe(reihe([60, 62]))).has("L-1")); assert.ok(!nrs(pruefe(reihe(DREI, { 2: aus }))).has("L-1"));
  // L-2: mindestens ein Drittel auf Anhieb (3 von 9 ja, 2 von 9 nein)
  const schief = (n) => viele([...Array(9).keys()].slice(n), erst(-65));
  assert.ok(nrs(pruefe(reihe(Z5, schief(3)))).has("L-2")); assert.ok(!nrs(pruefe(reihe(Z5, schief(2)))).has("L-2"));
  // L-3: mindestens 2 große Sprünge, alle auf Anhieb
  assert.ok(!nrs(pruefe(reihe(DREI, { 3: erst(-65) }))).has("L-3"));
  assert.ok(!nrs(pruefe(reihe([60, 65, 67, 66]))).has("L-3"), "nur ein großer Sprung");
  assert.ok(nrs(pruefe(reihe([60, 65, 67, 62]))).has("L-3"), "zwei große Sprünge");
  // L-4: Ruhe im Median im vollen Bereich; L-5: Zeit im Median bis Haltezeit + 1,5 s
  assert.ok(!nrs(pruefe(reihe(Z5, viele([...Array(9).keys()], [[0, 0.3, null], [0.3, 0.8, 0, 20]])))).has("L-4"));
  const zeit = (z) => viele([...Array(9).keys()], [[0, z - 0.5, null], [z - 0.5, z, 0]]);
  assert.ok(nrs(pruefe(reihe(Z5, zeit(2.0)))).has("L-5")); assert.ok(!nrs(pruefe(reihe(Z5, zeit(2.02)))).has("L-5"));
});

test("Namen im Lied: Takt, Silbe und Ton", () => {
  const z = [62, 74];
  const t = reihe(z, { 1: { segs: [[0, 1, null]], extra: { ausgelassen: true, zeit: null } } });
  t[1].takt = 7; t[1].silbe = "schläft";
  const b = befunde(merkmaleAlle(t, O), { ...O, lied: true });
  assert.equal(finde(b, "K-1").text, "Ein Ton ausgelassen: Takt 7, „schläft“ (d''). Nimm dir den Ton einzeln vor, bis er sitzt.");
  t[1].silbe = "";
  assert.match(finde(befunde(merkmaleAlle(t, O), { ...O, lied: true }), "K-1").text, /^Ein Ton ausgelassen: Takt 7 \(d''\)\./);
});

// ------------------------------------------------------------------ 6.2 Auswahl
test("Auswahl: dieselben Befunde ergeben je Niveau eine andere Auswahl", () => {
  const b = (nr, stufe, betroffen, extra = {}) => ({ nr, stufe, betroffen, text: nr, toene: [], vorzeichen: 0, art: "einzel", ...extra });
  const alle = {
    arbeiten: [b("K-1", "grob", 2), b("K-5", "grob", 1), b("K-6", "mittel", 3, { vorzeichen: -1, art: "muster" }),
      b("K-15", "fein", 7, { vorzeichen: -1, art: "zug" }), b("K-17", "fein", 3)],
    gut: [],
  };
  const w = (niveau, punkte = 50) => waehle(alle, { niveau, punkte, n: 9 }).arbeiten.map((x) => x.nr);
  assert.deepEqual(w("Grundlagen"), ["K-1", "K-5", "K-6"], "feine Befunde werden nicht gezeigt");
  assert.deepEqual(w("Aufbau"), ["K-15", "K-1", "K-5"], "Zug 0,78 vor Muster 0,67 – und das Muster fällt weg");
  assert.deepEqual(w("Feinschliff"), ["K-15", "K-17", "K-1"]);
  // ab 95 Punkten höchstens ein Punkt, bei 100 keiner
  assert.equal(w("Feinschliff", 95).length, 1); assert.equal(w("Feinschliff", 94).length, 3); assert.deepEqual(w("Feinschliff", 100), []);
  // ein einzelner Ton zählt mindestens 0,2 (1/20 = 0,05 würde sonst hinter zwei von zwanzig landen)
  const einzel = waehle({ arbeiten: [b("K-5", "mittel", 1), b("K-17", "mittel", 2)], gut: [] }, { niveau: "Aufbau", punkte: 50, n: 20 });
  assert.deepEqual(einzel.arbeiten.map((x) => x.nr), ["K-5", "K-17"], "ein einzelner Ton (0,2) vor zwei Tönen von zwanzig (0,1)");
  assert.ok(Math.abs(einzel.arbeiten[0].gewicht - 0.4) < 1e-9);
});

test("Auswahl: kein Ton in zwei Punkten, genereller Zug nur gegen Muster mit gleichem Vorzeichen", () => {
  const b = (nr, stufe, betroffen, toene, extra = {}) => ({ nr, stufe, betroffen, text: nr, toene, vorzeichen: 0, art: "einzel", ...extra });
  const zwei = waehle({ arbeiten: [b("K-14", "mittel", 1, [3]), b("K-12", "mittel", 3, [3]), b("K-2", "grob", 1, [5])], gut: [] }, { niveau: "Aufbau", punkte: 50, n: 9 });
  assert.deepEqual(zwei.arbeiten.map((x) => x.nr), ["K-12", "K-2"], "K-12 (mehr Gewicht) nennt den Ton 3, K-14 fällt weg");
  const gegen = waehle({ arbeiten: [b("K-15", "fein", 7, [], { vorzeichen: 1, art: "zug" }), b("K-6", "mittel", 3, [], { vorzeichen: -1, art: "muster" })], gut: [] },
    { niveau: "Feinschliff", punkte: 90, n: 9 });
  assert.deepEqual(gegen.arbeiten.map((x) => x.nr), ["K-15", "K-6"], "verschiedene Vorzeichen beschreiben nicht dasselbe");
  // ein gutes Lob nennt den Ton – derselbe Ton wird nicht noch kritisiert
  const lob = waehle({ arbeiten: [b("K-12", "mittel", 1, [4])], gut: [{ nr: "L-6", text: "x", toene: [4] }] }, { niveau: "Aufbau", punkte: 50, n: 9 });
  assert.deepEqual(lob.arbeiten, []);
});

test("Auswahl: „Das war gut“ – höchstens zwei in der Rangfolge, im Niveau Grundlagen L-6 zuerst; L-7 nur als Letztes", () => {
  const g = (...nrn) => ({ arbeiten: [], gut: nrn.map((nr) => ({ nr, text: nr, toene: [] })) });
  const w = (alle, niveau) => waehle(alle, { niveau, punkte: 50, n: 9 }).gut.map((x) => x.nr);
  const alle = g("L-1", "L-2", "L-3", "L-4", "L-5", "L-6");
  assert.deepEqual(w(alle, "Aufbau"), ["L-3", "L-2"]);
  assert.deepEqual(w(alle, "Grundlagen"), ["L-6", "L-3"]);
  assert.deepEqual(w(g("L-4", "L-5", "L-6"), "Feinschliff"), ["L-4", "L-5"], "L-6 gibt es nur in Grundlagen und Aufbau");
  assert.deepEqual(w(g("L-4", "L-5", "L-6"), "Grundlagen"), ["L-6", "L-4"]);
  assert.deepEqual(w(g("L-1", "L-7"), "Aufbau"), ["L-1"]);
  assert.deepEqual(w(g("L-6", "L-7"), "Feinschliff"), ["L-7"]);
  assert.deepEqual(w(g(), "Aufbau"), []);
});

// ------------------------------------------------------------------ Durchgang als Ganzes
test("Durchgang: bis zu fünf Punkte, jeder nennt, worauf er sich stützt", () => {
  // Fünf Töne: unten zu hoch, oben zu tief, ein Ton übers Ziel, einer ausgelassen
  const ab = {
    0: erst(65), 1: erst(70), 2: [[0.3, 0.6, -100], [0.6, 0.9, 100], [0.9, 1.4, 0]], 3: erst(-80),
    4: { segs: [[0, 1, null]], extra: { ausgelassen: true, zeit: null } }, 5: erst(-65), 6: erst(-70), 7: erst(-120),
  };
  const r = auswerten(reihe(Z5, ab), O);
  assert.ok(r.punkte < 100 && r.punkte >= 0);
  assert.ok(r.gut.length <= 2 && r.arbeiten.length <= 3 && r.gut.length + r.arbeiten.length <= 5);
  assert.ok(r.arbeiten.length >= 1, "es gibt etwas zu tun");
  const genannt = r.arbeiten.flatMap((x) => x.toene).concat(r.gut.flatMap((x) => x.toene));
  assert.equal(new Set(genannt).size, genannt.length, "kein Ton doppelt genannt");
  for (const x of [...r.gut, ...r.arbeiten]) assert.ok(x.text.length > 10 && /^[A-ZÄÖÜa-z]/.test(x.text));
  assert.equal(r.niveau, niveauVon(r.punkte));
});

test("Durchgang: makellos – nur Lob, nichts zum Arbeiten", () => {
  const r = auswerten(reihe(DREI), O);
  assert.equal(r.punkte, 100); assert.equal(r.ueberschrift, "Makellos."); assert.deepEqual(r.arbeiten, []);
  assert.equal(r.gut.length, 2); assert.equal(r.gut[0].nr, "L-3");
});

test("Durchgang: ein einziger getroffener Ton ohne weiteres Lob bekommt L-7", () => {
  const r = auswerten([ton(0, [60], erst(-300, 3.0))], O);
  assert.deepEqual(r.gut.map((x) => x.nr), ["L-7"]);
  assert.equal(r.gut[0].text, "Du bist drangeblieben: 1 Ton getroffen.");
});

// ------------------------------------------------------------------ Bestwert
test("Bestwert: gemerkt je Übung, „neu“ nur wenn übertroffen; alter oder kaputter Stand stört nicht", () => {
  assert.deepEqual(punkteLesen(null), {}); assert.deepEqual(punkteLesen("quatsch"), {}); assert.deepEqual(punkteLesen("[1,2]"), {});
  assert.deepEqual(punkteLesen('{"a":80,"b":"x","c":120,"d":-1,"e":70.4}'), { a: 80, e: 70 });
  const s0 = {};
  const a = bestwertNehmen(s0, "seq:ganzton:alt", 70);
  assert.deepEqual([a.bisher, a.neu, a.bestwert], [null, false, 70]);
  const b = bestwertNehmen(a.stand, "seq:ganzton:alt", 70);
  assert.deepEqual([b.bisher, b.neu, b.bestwert], [70, false, 70]);
  const c = bestwertNehmen(a.stand, "seq:ganzton:alt", 82);
  assert.deepEqual([c.bisher, c.neu, c.bestwert, c.stand["seq:ganzton:alt"]], [70, true, 82, 82]);
  const d = bestwertNehmen(c.stand, "seq:ganzton:alt", 60);
  assert.deepEqual([d.neu, d.bestwert], [false, 82]);
  assert.equal(bestwertNehmen(c.stand, "lied:x:ganz", 10).bisher, null, "andere Übung, anderer Bestwert");
});

test("Grenzwerte stehen an einer Stelle und entsprechen dem Konzept", () => {
  assert.equal(GRENZEN.P_EINSTIEG + GRENZEN.P_ZEIT + GRENZEN.P_RUHE, 100);
  assert.deepEqual([GRENZEN.P_EINSTIEG, GRENZEN.P_ZEIT, GRENZEN.P_RUHE], [50, 30, 20]);
  assert.equal(GRENZEN.NOCHMAL_ABZUG, 10); assert.equal(GRENZEN.NOCHMAL_MAX, 20);
});
