// Lagentrainer, Stufe 6 (Merkhilfen; Konzept konzept/erledigt/lagentrainer.md, Abschnitt 5a, E-16 bis E-18): die Logik in
// docs/js/merkhilfe.js ohne Browser – jeder Tonname stimmt mit der Stelle am Griffbrett überein, die Regeln für jede Lage gelten
// an jeder Stelle der Lagen 0–12, die Merkhilfe ist während einer Frage nicht erreichbar – und der Aufbau des Kastens auf der Seite.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../docs/js/griffbrett.js";
import * as M from "../docs/js/merkhilfe.js";

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), "..");
const lies = (p) => readFileSync(join(WURZEL, p), "utf8");
const LAGEN = Array.from({ length: G.MAX_LAGE + 1 }, (_, i) => i);   // 0 … 12

// Unabhängig von der Logik abgezählt (wie tests/lagen.test.mjs): die Halbtonkette ab dem Namen der leeren Saite
const KETTE = ["C", "Cis", "D", "Dis", "E", "F", "Fis", "G", "Gis", "A", "B", "H"];
const LEER = ["E", "H", "G", "D", "A", "E"];   // Saite 1 bis 6
const erwartet = (saite, bund) => KETTE[(KETTE.indexOf(LEER[saite - 1]) + bund) % 12];

// ---------------------------------------------------------------- Töne stimmen mit dem Griffbrett überein
test("jeder Tonname jeder Zeile „In dieser Lage“ ist der Ton an dieser Stelle – in den Lagen 0–12, gegen griffbrett.js und gegen die Halbtonkette", () => {
  for (const lage of LAGEN) {
    const mh = M.merkhilfe(lage);
    assert.ok(mh.dieseLage.zeilen.length >= 1, `${G.lageName(lage)}: keine Zeile`);
    for (const z of mh.dieseLage.zeilen) {
      assert.equal(z.toene.length, 6, `${G.lageName(lage)} Bund ${z.bund}: sechs Töne`);
      z.toene.forEach((t, i) => {
        const stelle = { saite: 6 - i, bund: z.bund };
        assert.deepEqual([t.saite, t.bund], [stelle.saite, stelle.bund], "von der 6. zur 1. Saite");
        assert.equal(t.ton, G.tonAn(stelle), `${G.lageName(lage)} ${G.stellenText(stelle)}`);
        assert.equal(t.name, G.tonName(G.tonAn(stelle)));
        assert.equal(t.name, erwartet(stelle.saite, stelle.bund), `${G.lageName(lage)} ${G.stellenText(stelle)}`);
      });
    }
  }
});

test("die Zeilen jeder Lage liegen in der Lage (die 0. Lage mit den leeren Saiten)", () => {
  for (const lage of LAGEN) {
    const { von, bis, leer } = G.lageBuende(lage);
    for (const z of M.merkhilfe(lage).dieseLage.zeilen) assert.ok(z.bund >= (leer ? 0 : von) && z.bund <= bis, `${G.lageName(lage)}: Bund ${z.bund}`);
  }
});

test("Wortlaut der Fokus-Lagen: die Tabelle aus Abschnitt 5a, Töne aus der Logik", () => {
  const text = (lage) => M.merkhilfe(lage).dieseLage.zeilen.map(M.zeileText);
  assert.deepEqual(text(0), ["Leere Saiten (6. → 1.): E · A · D · G · H · E – „Eine Alte Dame Geht Heute Einkaufen“."]);
  assert.deepEqual(text(2), [
    "Bund 2 = ein Ganzton über der leeren Saite: Fis · H · E · A · Cis · Fis.",
    "Bund 5 = die nächste leere Saite: A · D · G · C · E · A. Auf der G-Saite liegt das H schon auf Bund 4.",
  ]);
  assert.deepEqual(text(5), ["Bund 5 = die nächste leere Saite: A · D · G · C · E · A. Auf der G-Saite liegt das H schon auf Bund 4 – außerhalb der Lage."]);
  assert.deepEqual(text(7), ["Bund 7: H · E · A · D · Fis · H.", "Bund 10: D · G · C · F · A · D."]);
});

test("Merksatz: die Anfangsbuchstaben sind die leeren Saiten, 6. → 1. Saite", () => {
  const woerter = M.MERKSATZ.split(" ");
  assert.equal(woerter.length, 6);
  const leer = M.merkhilfe(0).dieseLage.zeilen[0].toene.map((t) => t.name);
  assert.deepEqual(woerter.map((w) => w[0]), leer);
  assert.ok(M.zeileText(M.merkhilfe(0).dieseLage.zeilen[0]).includes(`„${M.MERKSATZ}“`));
});

test("„Bund 5 = die nächste leere Saite“ gilt an allen Saiten außer der G-Saite, deren Ausnahme der Text nennt (H auf Bund 4)", () => {
  const z = M.merkhilfe(5).dieseLage.zeilen[0];
  for (const t of z.toene) {
    if (t.saite === 1) continue;                      // die 1. Saite hat keine dünnere
    const naechste = G.tonAn({ saite: t.saite - 1, bund: 0 });
    if (t.saite === 3) { assert.notEqual(t.ton, naechste); assert.equal(G.tonAn({ saite: 3, bund: 4 }), naechste); }
    else assert.equal(t.ton, naechste, `${t.saite}. Saite`);
  }
  assert.deepEqual(M.verschobeneSaiten(), [{ tief: 3, duenn: 2, bund: 4 }]);
  // II. Lage: Bund 4 liegt in der Lage, V. Lage: außerhalb
  assert.ok(!M.zeileText(M.merkhilfe(2).dieseLage.zeilen[1]).includes("außerhalb"));
  assert.ok(M.zeileText(M.merkhilfe(5).dieseLage.zeilen[0]).includes("außerhalb der Lage"));
});

test("„Bund 2 = ein Ganzton über der leeren Saite“ stimmt an jeder Saite", () => {
  for (const t of M.merkhilfe(2).dieseLage.zeilen[0].toene) assert.equal(t.ton, (G.tonAn({ saite: t.saite, bund: 0 }) + 2) % 12, `${t.saite}. Saite`);
});

// ---------------------------------------------------------------- Der Anker der übrigen Lagen
test("Anker: ein Bund mit lauter Stammtönen (0, 5, 10, 12) in der Lage, sonst der Bund mit den meisten Stammtönen", () => {
  const erwartetBund = { 0: 0, 1: 3, 2: 5, 3: 5, 4: 5, 5: 5, 6: 7, 7: 10, 8: 10, 9: 10, 10: 10, 11: 12, 12: 12 };
  for (const lage of LAGEN) assert.equal(M.ankerBund(lage), erwartetBund[lage], G.lageName(lage));
  // die genannten Beispiele des Konzepts
  assert.deepEqual(M.merkhilfe(1).dieseLage.zeilen.map(M.zeileText), ["Bund 3: G · C · F · B · D · G."]);
  assert.deepEqual(M.merkhilfe(6).dieseLage.zeilen.map(M.zeileText), ["Bund 7: H · E · A · D · Fis · H."]);
  assert.match(M.zeileText(M.merkhilfe(12).dieseLage.zeilen[0]), /^Wie die 0\. Lage, eine Oktave höher – Bund 12 = leere Saite: E · A · D · G · H · E\.$/);
});

test("Anker: nur Bünde der Lage, und kein Bund der Lage hat mehr Stammtöne als der Anker, wenn keiner nur aus Stammtönen besteht", () => {
  const stamm = (b) => M.toeneAmBund(b).filter((t) => G.istStammton(t.ton)).length;
  for (const lage of LAGEN) {
    const { von, bis, leer } = G.lageBuende(lage), a = M.ankerBund(lage);
    assert.ok(a >= (leer ? 0 : von) && a <= bis, G.lageName(lage));
    if (stamm(a) < 6) for (let b = leer ? 0 : von; b <= bis; b++) assert.ok(stamm(b) <= stamm(a), `${G.lageName(lage)}: Bund ${b} hat mehr Stammtöne als der Anker ${a}`);
  }
});

// ---------------------------------------------------------------- Regeln für jede Lage
test("Oktav-Regel: in jeder Lage 0–12 trifft sie nur Stellen mit demselben Ton, eine Oktave höher (und zurück)", () => {
  const schritte = M.oktavSchritte();
  assert.deepEqual(schritte, [{ von: 6, nach: 4, bunde: 2 }, { von: 5, nach: 3, bunde: 2 }, { von: 4, nach: 2, bunde: 3 }, { von: 3, nach: 1, bunde: 3 }]);
  let geprueft = 0;
  for (const lage of LAGEN) for (const s of G.stellen(lage)) {
    for (const r of schritte) {
      if (s.saite === r.von) {                                              // zwei Saiten dünner, r.bunde weiter: eine Oktave höher
        const ziel = { saite: r.nach, bund: s.bund + r.bunde };
        assert.equal(G.tonAn(ziel), G.tonAn(s), `${G.lageName(lage)} ${G.stellenText(s)} → ${G.stellenText(ziel)}`);
        assert.equal(G.midiAn(ziel), G.midiAn(s) + 12);
        assert.ok(ziel.bund - s.bund <= 3, "die beiden Stellen passen in den Ausschnitt einer Lage (höchstens vier Bünde)");
        geprueft++;
      }
      if (s.saite === r.nach && s.bund >= r.bunde) {                        // zurück: zwei Saiten dicker, r.bunde weniger
        const ziel = { saite: r.von, bund: s.bund - r.bunde };
        assert.equal(G.tonAn(ziel), G.tonAn(s));
        assert.equal(G.midiAn(ziel), G.midiAn(s) - 12);
        geprueft++;
      }
    }
  }
  assert.ok(geprueft > 100, `nur ${geprueft} Stellen geprüft`);
});

test("Oktav-Regel im Text: zwei Saiten dünner, zwei Bünde weiter – von der D- und G-Saite aus drei Bünde; die H-Saite ist verschoben", () => {
  const r = M.regelnJedeLage().find((x) => x.kopf === "Oktave");
  assert.equal(r.text, "zwei Saiten dünner, zwei Bünde weiter – von der D- und G-Saite aus drei Bünde (die H-Saite ist einen Halbton „verschoben“).");
  for (const s of M.oktavSchritte().filter((x) => x.bunde === 3)) assert.ok(["D", "G"].includes(G.saiteName(s.von)));
});

test("1. und 6. Saite heißen gleich: an jedem Bund 0–15 derselbe Ton", () => {
  assert.ok(M.ersteLetzteGleich());
  for (let b = 0; b <= G.MAX_BUND; b++) assert.equal(G.tonAn({ saite: 1, bund: b }), G.tonAn({ saite: 6, bund: b }), `Bund ${b}`);
  assert.ok(M.regelnJedeLage().some((x) => x.kopf === "1. und 6. Saite"));
  assert.ok(!M.ersteLetzteGleich([64, 59, 55, 50, 45, 41]), "bei anderer Stimmung entfällt die Regel");
  assert.ok(!M.regelnJedeLage([64, 59, 55, 50, 45, 41]).some((x) => x.kopf === "1. und 6. Saite"));
});

test("Halbtöne: nur E–F und H–C liegen einen Bund auseinander, alle anderen benachbarten Stammtöne zwei", () => {
  assert.deepEqual(M.halbtonPaare().map(([a, b]) => `${G.tonName(a)}–${G.tonName(b)}`), ["E–F", "H–C"]);
  for (let i = 0; i < G.STAMMTOENE.length; i++) {
    const a = G.STAMMTOENE[i], b = G.STAMMTOENE[(i + 1) % 7], abstand = (b - a + 12) % 12;
    assert.equal(abstand === 1, ["E–F", "H–C"].includes(`${G.tonName(a)}–${G.tonName(b)}`));
    assert.ok(abstand === 1 || abstand === 2);
  }
  assert.equal(M.regelnJedeLage().at(-1).text, "Nur E–F und H–C liegen einen Bund auseinander, alle anderen benachbarten Stammtöne zwei.");
});

test("die Regeln für jede Lage: Oktave, 1. und 6. Saite, Halbtöne – in dieser Reihenfolge", () => {
  assert.deepEqual(M.regelnJedeLage().map((r) => r.kopf), ["Oktave", "1. und 6. Saite", "Halbtöne"]);
  for (const lage of LAGEN) assert.deepEqual(M.merkhilfe(lage).jedeLage.regeln, M.regelnJedeLage(), "die Regeln gelten in jeder Lage gleich");
});

// ---------------------------------------------------------------- Wann der Kasten erreichbar ist (E-17)
test("während einer Frage ist die Merkhilfe nicht erreichbar – auch nicht in der Pause und beim Warten auf „Weiter“", () => {
  for (const phase of ["frage", "pause", "weiter", undefined, null, ""]) {
    assert.equal(M.erreichbar(phase), false, String(phase));
    const k = M.kasten(phase, 5);
    assert.deepEqual(k, { sichtbar: false, offen: false, inhalt: null }, `Phase ${phase}`);
  }
});

test("vor („bereit“) und nach der Runde („ende“) ist sie da, zugeklappt, mit dem Inhalt der Lage", () => {
  for (const phase of ["bereit", "ende"]) for (const lage of [0, 2, 5, 7]) {
    const k = M.kasten(phase, lage);
    assert.equal(k.sichtbar, true); assert.equal(k.offen, false, "zugeklappt als Vorgabe");
    assert.equal(k.inhalt.lage, lage); assert.equal(k.inhalt.name, G.lageName(lage));
  }
});

// ---------------------------------------------------------------- Stufe 3: alle Lagen, Doppelnamen, „gemischt“
test("mit allen zwölf Tönen stehen die Töne mit Vorzeichen mit beiden Namen da – in allen Lagen 0–12 gegen die Stelle am Griffbrett", () => {
  const PAARE = [["C"], ["Cis", "Des"], ["D"], ["Dis", "Es"], ["E"], ["F"], ["Fis", "Ges"], ["G"], ["Gis", "As"], ["A"], ["B", "Ais"], ["H"]];
  for (const lage of LAGEN) for (const z of M.merkhilfe(lage).dieseLage.zeilen) {
    const teile = M.zeileTeile(z, true).toene.split(" · ");
    assert.equal(teile.length, 6);
    teile.forEach((t, i) => assert.equal(t, PAARE[G.tonAn({ saite: 6 - i, bund: z.bund })].join("/"), `${G.lageName(lage)} Bund ${z.bund}`));
    // ohne den Schalter wie bisher: ein Name
    assert.equal(M.zeileTeile(z).toene, z.toene.map((t) => t.name).join(" · "));
  }
  const text = (lage) => M.merkhilfe(lage).dieseLage.zeilen.map((z) => M.zeileText(z, true));
  assert.equal(text(2)[0], "Bund 2 = ein Ganzton über der leeren Saite: Fis/Ges · H · E · A · Cis/Des · Fis/Ges.");
  assert.equal(M.zeileText(M.merkhilfe(0).dieseLage.zeilen[0], true), M.zeileText(M.merkhilfe(0).dieseLage.zeilen[0]), "die leeren Saiten haben nur Stammtöne");
});

test("jede der 13 Lagen hat eine Merkhilfe mit Anker und den Regeln für jede Lage; die XII. Lage verweist auf die 0. Lage", () => {
  for (const lage of LAGEN) {
    const mh = M.merkhilfe(lage);
    assert.equal(mh.name, G.lageName(lage)); assert.ok(mh.dieseLage.zeilen.length >= 1);
    assert.equal(mh.jedeLage.regeln.length, 3);
    for (const phase of ["bereit", "ende"]) assert.equal(M.kasten(phase, lage).sichtbar, true);
  }
  assert.match(M.zeileText(M.merkhilfe(12).dieseLage.zeilen[0]), /^Wie die 0\. Lage, eine Oktave höher – Bund 12 = leere Saite: E · A · D · G · H · E\.$/);
});

test("„gemischt“: nur „In jeder Lage“, kein eigener Anker; vor und nach der Runde da, während einer Frage nicht", () => {
  const mh = M.merkhilfe(G.GEMISCHT);
  assert.equal(mh.dieseLage, null); assert.equal(mh.name, "gemischt");
  assert.equal(mh.jedeLage.titel, "In jeder Lage"); assert.deepEqual(mh.jedeLage.regeln, M.regelnJedeLage());
  for (const phase of ["bereit", "ende"]) { const k = M.kasten(phase, G.GEMISCHT); assert.equal(k.sichtbar, true); assert.equal(k.offen, false); assert.equal(k.inhalt.dieseLage, null); }
  for (const phase of ["frage", "pause", "weiter", "ansicht"]) assert.equal(M.kasten(phase, G.GEMISCHT).sichtbar, false, phase);
});

// ---------------------------------------------------------------- Aufbau der Seite
test("lagen/index.html: der Kasten steht nach der Lagenwahl und vor der Bühne, ist anfangs versteckt und zu", () => {
  const html = lies("docs/lagen/index.html");
  assert.match(html, /<details class="merkhilfe" id="merkhilfe" hidden>/);
  assert.ok(!/<details class="merkhilfe"[^>]*\bopen\b/.test(html), "zugeklappt als Vorgabe");
  const p = (s) => html.indexOf(s);
  assert.ok(p('id="wahl"') < p('id="merkhilfe"') && p('id="merkhilfe"') < p('id="buehne"'), "unter der Lagenwahl, über der Frage");
  assert.match(html, /<link rel="stylesheet" href="merkhilfe\.css/);
  assert.match(html, /<summary[^>]*>[^<]*<span class="mh-titel">💡 Merkhilfe<\/span>/);
});

test("lagen.js zeigt den Kasten mit der Phase der Runde, in jedem Wechsel zwischen Frage und Ende", () => {
  const js = lies("docs/lagen/lagen.js");
  assert.match(js, /merkhilfe\.zeigen\(R\.phase, R\.lage, doppelt\(\), R\.stimmung\)/);
  // alles(frageDa) ist die einzige Stelle, an der Frage und Ende wechseln; dort wird die Phase gesetzt, bevor sie gelesen wird
  assert.match(js, /R\.phase = "frage";\n  marken = new Map\(\);/);
  assert.match(js, /function ende\(\) \{\n  R\.phase = "ende";/);
});

test("Startbild (E-22): die Seite beginnt in der Phase „bereit“; „Runde starten“ beginnt erst Frage 1, „Noch einmal“ beginnt gleich", () => {
  const js = lies("docs/lagen/lagen.js"), html = lies("docs/lagen/index.html");
  assert.match(html, /<div class="knoepfe start" id="startBox" hidden>\s*<button id="startRundeBtn"[^>]*>Runde starten<\/button>/);
  assert.ok(html.indexOf('id="knoepfe"') < html.indexOf('id="startBox"') && html.indexOf('id="startBox"') < html.indexOf('id="lagenAnsicht"'), "der Knopf steht unter dem Griffbrett");
  // die Seite startet mit dem Startbild, nicht mit Frage 1
  assert.match(js, /einstellungenZeigen\(\);\nbereitStellen\(\);\s*$/);
  // jeder Lagenwechsel – Einstellungen, Kachel, „Nächste Lage“ – führt ins Startbild
  assert.match(js, /function waehle\(lage\) \{[\s\S]*?bereitStellen\(\);\n\}/);
  assert.match(js, /for \(const id of \["lage", "lage2", "lageMehr"\]\) \$\(id\)\.addEventListener\("click", lageWahl\)/);
  assert.match(js, /function waehleLage[\s\S]*?bereitStellen\(\); \}/);
  assert.match(js, /function naechsteLage[\s\S]*?bereitStellen\(\); \}/);
  // „Noch einmal“ beginnt direkt (nach einer Blitzrunde wieder eine Blitzrunde)
  assert.match(js, /\$\("nochmalBtn"\)\.addEventListener\("click", \(\) => \(R\.blitz \? blitzStarten\(\) : neueRunde\(\)\)\)/);
  // Uhr und Frage 1 beginnen erst mit dem Knopf: startRunde legt eine frische Uhr an, bereitStellen startet keine
  const bereit = /function bereitStellen\(\) \{[\s\S]*?\n\}\n/.exec(js)[0], start = /function startRunde\(\) \{[\s\S]*?\n\}\n/.exec(js)[0];
  assert.ok(!/naechsteFrage\(|uhr\.start/.test(bereit), "das Startbild stellt keine Frage und startet keine Uhr");
  assert.match(bereit, /rundeAnlegen\("bereit"\)/); assert.match(bereit, /merkhilfe\.zeigen\(R\.phase, R\.lage, doppelt\(\), R\.stimmung\)/);
  assert.match(start, /new G\.Uhr\(\)[\s\S]*naechsteFrage\(\)/);
  assert.match(js, /\$\("startRundeBtn"\)\.addEventListener\("click", startRunde\)/);
  // die Merkhilfe ist im Startbild da, zu: erreichbar("bereit")
  assert.equal(M.kasten("bereit", 0).sichtbar, true);
});

test("Die Merkhilfe steht außerhalb der Bühne und wird in den Ansichten „Lagen“ und „Griffbrett“ ausgeblendet", () => {
  const js = lies("docs/lagen/lagen.js");
  assert.match(js, /merkhilfe\.zeigen\(neu === "ueben" \? R\.phase : "ansicht", R\.lage, doppelt\(\), R\.stimmung\)/);
  assert.equal(M.erreichbar("ansicht"), false);
});

test("Kein Tonname von Hand im Seitentext: Kasten und Seite tragen keine Tonnamen, sie kommen aus merkhilfe.js", () => {
  const namen = /\b(Cis|Des|Dis|Es|Fis|Ges|Gis|As|Ais)\b/;
  for (const f of ["docs/lagen/merkhilfe-kasten.js", "docs/lagen/merkhilfe.css"]) assert.ok(!namen.test(lies(f)), f);
  const html = lies("docs/lagen/index.html");
  const kasten = html.slice(html.indexOf('<details class="merkhilfe"'), html.indexOf("</details>", html.indexOf('<details class="merkhilfe"')));
  assert.ok(!namen.test(kasten) && !/·\s*[A-H]\b/.test(kasten), "kein Tonname im Kasten der Seite");
  // in merkhilfe.js stehen Tonnamen nur im Merksatz (fest) und im Kommentar; sonst rechnet es sie aus der Stimmung
  const code = lies("docs/js/merkhilfe.js").replace(/\/\/.*$/gm, "");
  assert.ok(!namen.test(code), "merkhilfe.js tippt keinen Tonnamen mit Vorzeichen");
});

test("merkhilfe.css: nur Variablen aus lagen.css, keine festen Farben, Text-Töne statt Flächen-Töne, Touch-Block", () => {
  const css = lies("docs/lagen/merkhilfe.css").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/#[0-9a-fA-F]{3,6}\b|rgba?\(/.test(css), "feste Farbe");
  assert.ok(!/color:\s*var\(--(ok|near|bad|st-ok|st-near|st-bad)\)/.test(css), "Schrift in Flächen-Ton");
  assert.match(css, /@media \(pointer: coarse\)[\s\S]*min-height: 44px/);
  for (const m of css.matchAll(/var\((--[a-z-]+)\)/g)) assert.ok(["--panel", "--line", "--ink", "--muted", "--acc"].includes(m[1]), `unbekannte Variable ${m[1]}`);
});
