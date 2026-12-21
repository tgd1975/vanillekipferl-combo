// Gesangstrainer (Konzept Layout, Stufe 2): Einstellungen immer eingeklappt mit Zeile der Wahl, Reihenfolge Anzeige – Knöpfe –
// Kurve – Rückmeldung, Genauigkeit und Kammerton zuunterst. Das Messen am Bildschirm macht tools/layout-pruefen.cjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { wahlZeile } from "../docs/js/tonziel.js";

const DOCS = join(dirname(fileURLToPath(import.meta.url)), "..", "docs");
const lies = (p) => readFileSync(join(DOCS, p), "utf8");
const html = lies("gesang/index.html"), css = lies("gesang/gesang.css");
const pos = (s) => { const i = html.indexOf(s); assert.ok(i >= 0, `${s} fehlt`); return i; };

test("Einstellungen: <details> ohne open, Zeile der Wahl und „ändern“ in der Kopfzeile", () => {
  const d = html.match(/<details class="wahl" id="wahl"([^>]*)>/);
  assert.ok(d, "details.wahl fehlt");
  assert.ok(!/\bopen\b/.test(d[1]), "die Einstellungen müssen eingeklappt beginnen (E-1)");
  assert.match(html, /<summary id="wahlKopf"><span class="wahl-zeile" id="wahlZeile">[^<]*<\/span><span class="aendern" aria-hidden="true">ändern<\/span><\/summary>/);
  assert.ok(pos('id="uebung"') > pos("</summary>"), "alle Einstellungen liegen im aufklappbaren Teil");
  assert.ok(pos('id="kammer"') < pos("</details>"));
});

test("Aufgeklappt: Genauigkeit und Kammerton zuunterst", () => {
  const felder = html.slice(pos('<div class="wahl-felder">'), pos("</details>"));
  const ids = [...felder.matchAll(/id="(uebung|lage|bereich|sprung|seq|lied|teil|vorspielen|hilfston|genau|kammer)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.slice(-2), ["genau", "kammer"]);
  assert.deepEqual(ids, ["uebung", "lage", "bereich", "sprung", "seq", "lied", "teil", "vorspielen", "hilfston", "genau", "kammer"]);
});

test("Fünf Übungen: Stimmlage ist die fünfte; Stimmlage, Hilfston und Genauigkeit entfallen beim Messen", () => {
  const seg = html.match(/<div class="seg" id="uebung">([\s\S]*?)<\/div><\/div>/)[1];
  assert.deepEqual([...seg.matchAll(/data-v="([^"]+)"/g)].map((m) => m[1]), ["treffen", "sequenz", "lied", "frei", "stimmlage"]);
  for (const f of ['<div class="feld ohne-lied ohne-stimmlage"><span>Stimmlage</span>', '<label class="chk nur-treffen ohne-stimmlage"><input type="checkbox" id="hilfston">',
    '<div class="feld nur-treffen ohne-stimmlage"><span>Genauigkeit</span>']) pos(f);
  assert.match(css, /body\.u-stimmlage \.ohne-stimmlage/);
  assert.match(html, /<section id="lagen" class="kritik lagen"[^>]*hidden><\/section>/, "Ergebnis unter der Kurve (E-8)");
  assert.ok(pos('id="lagen"') > pos('id="kurve"') && pos('id="lagen"') > pos('id="kritik"'), "das Ergebnis steht unter der Kurve, wie die Manöverkritik");
  assert.match(lies("gesang/gesang.js"), /URLQ\.get\("uebung"\) === "stimmlage"/, "die Kachel der Startseite öffnet die Übung per URL");
});

test("Reihenfolge der Bühne (E-7): Anzeige, Knöpfe, Tonfolge, Kurve, Rückmeldung", () => {
  const f = ['class="anzeige"', 'class="knoepfe"', 'id="reihe"', 'id="kurve"', 'id="rat"', 'id="kritik"'].map(pos);
  assert.deepEqual(f, [...f].sort((a, b) => a - b));
  for (const k of ["▶ Start", "🔊 Ton nochmal", "⏭ nächster Ton"]) assert.ok(html.includes(k), `Wortlaut ${k}`);
  assert.ok(pos('id="startBtn"') > pos('class="anzeige"') && pos('id="startBtn"') < pos('id="kurve"'));
});

test("So funktioniert's steht im Fuß, nicht im Bühnen-Bereich", () => {
  assert.ok(pos('<footer class="wrap fuss">') > pos("</main>"));
  assert.ok(pos('<details class="leise">') > pos('<footer class="wrap fuss">'));
});

test("Handy: Seite füllt den Bildschirm, die Kurve nimmt die Resthöhe, ohne feste Höhe", () => {
  const m = css.match(/@media \(max-width: 760px\) \{([\s\S]*?)\n\}/);
  assert.ok(m, "Medienblock max-width: 760px fehlt");
  assert.match(m[1], /main\.wrap \{[^}]*min-height: calc\(100dvh - 56px\)/);
  assert.match(m[1], /#kurve \{[^}]*flex: 1 1 260px[^}]*min-height: 260px[^}]*max-height: 440px/);
});

test("Zeile der Wahl nach der Tabelle in Konzept 4.4", () => {
  const sq = { sequenz: "Ganzton hinauf und zurück" }, lied = { lied: { titel: "Stille Nacht, heilige Nacht", stimme: "Sopran (Melodie)" }, teil: "ganzes Lied" };
  assert.equal(wahlZeile({ uebung: "treffen", lage: "alt", bereich: "ganz", sprung: "klein" }), "Zufall · Alt · ganzer Umfang · Sprünge klein");
  assert.equal(wahlZeile({ uebung: "treffen", lage: "bass", bereich: "tief", sprung: "gross" }), "Zufall · Bass · tief · Sprünge groß");
  assert.equal(wahlZeile({ uebung: "sequenz", lage: "alt" }, sq), "Sequenz · Alt · Ganzton hinauf und zurück");
  assert.equal(wahlZeile({ uebung: "lied", lage: "alt" }, lied), "Lied · Stille Nacht · Sopran · ganzes Lied");
  assert.equal(wahlZeile({ uebung: "lied", lage: "alt" }, { lied: { titel: "Stille Nacht, heilige Nacht", stimme: "Alt 1" }, teil: "T7–9 · Holder Knabe im lockigen Haar" }),
    "Lied · Stille Nacht · Alt 1 · T7–9 · Holder Knabe im lockigen Haar");
  assert.equal(wahlZeile({ uebung: "lied", lage: "alt" }), "Lied", "Lied noch nicht geladen");
  assert.equal(wahlZeile({ uebung: "frei", lage: "tenor" }), "Frei singen");
  assert.equal(wahlZeile({ uebung: "stimmlage", lage: "tenor" }), "Stimmlage messen");
  assert.equal(wahlZeile({ uebung: "treffen", lage: "bariton", bereich: "mitte", sprung: "mittel" }), "Zufall · Bariton · Mitte · Sprünge mittel");
});
