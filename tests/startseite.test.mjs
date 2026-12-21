// Startseite (Konzept Layout, Stufe 4): Aufbau eines Stück-Blocks, Karte „weiter üben“, Wegfall des Erklärabsatzes.
// Der Block ist so gebaut, dass `tools/lied.py` später je Stück einen erzeugen kann (neues-stueck, Stufe 3); dieser Test
// nennt, woran sich ein Block erkennt. Das Messen am Bildschirm macht tools/layout-pruefen.cjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DOCS, WURZEL } from "./stuecke.mjs";   // VK_DOCS lenkt um (probestueck.py: Startseite mit einem geschützten Probestück)

const html = readFileSync(join(DOCS, "index.html"), "utf8").replace(/<!--[\s\S]*?-->/g, "");
const bloecke = [...html.matchAll(/<section class="song" id="([^"]+)" data-song="([^"]+)" data-kurztitel="([^"]+)"( data-geschuetzt)?>([\s\S]*?)<\/section>/g)];

test("Startseite: mindestens ein Stück-Block mit Kennung und Kurztitel", () => {
  assert.ok(bloecke.length >= 1);
  assert.equal(new Set(bloecke.map((b) => b[2])).size, bloecke.length, "Kennungen doppelt");
});

for (const [, id, kennung, , geschuetzt, inhalt] of bloecke) {
  test(`Block ${kennung}: Titel, Metazeile, Kacheln, Noten-Knöpfe, Seitenliste im Aufklapper`, () => {
    assert.equal(id, kennung);
    // Metazeile: Komponist und Dichter, ggf. „Satz: Name“ (mit Link), Tonart und Takt
    assert.match(inhalt, /^\s*<h2>[^<]+<\/h2>\s*<p class="meta">(?:[^<]|<a href="https?:[^"]+" target="_blank" rel="noopener">[^<]+<\/a>)+<\/p>/, "Titel und eine Metazeile zuerst");
    const schloss = '<span class="schloss" role="img" aria-label="geschützt – nur mit Passwort" title="Nur für die Combo – mit Passwort">🔒</span>';
    const kacheln = [...inhalt.matchAll(/<a class="tile" href="viewer\/\?song=([^&"]+)&amp;part=([^"]+)"><span class="ico">[^<]+<\/span><b>[^<]+<\/b><small>[^<]+<\/small>(<span class="schloss"[^>]*>🔒<\/span>)?<\/a>/g)];
    // geschützt: jede Kachel trägt das 🔒, sonst keine
    for (const k of kacheln) assert.equal(!!k[3], !!geschuetzt, `Kachel ${k[2]}: 🔒 genau bei geschützten Stücken`);
    if (geschuetzt) assert.ok(kacheln.every((k) => k[3] === schloss), "Schloss der Kachel in der festgelegten Form");
    assert.ok(kacheln.length >= 1, "keine Kachel");
    for (const k of kacheln) assert.equal(k[1], kennung, `Kachel ${k[2]} gehört zu einem anderen Stück`);
    assert.equal((inhalt.match(/class="tile"/g) || []).length, kacheln.length, "Kachel mit anderem Aufbau");
    // unter den Kacheln (Üben) die Noten: Gesamtsicht, PDF und jedes Blatt wie im PDF im Viewer ohne Stimme
    assert.ok(inhalt.indexOf("📄 Noten") > inhalt.lastIndexOf('class="tile"'), "Noten stehen unter den Kacheln");
    assert.match(inhalt, new RegExp(`<a class="btn primary" href="viewer/\\?song=${kennung}&amp;sheet=[^"]+">[^<]+</a>`));
    const blaetter = inhalt.match(/<div class="links blaetter">([\s\S]*?)<\/div>/);
    assert.ok(blaetter, "Zeile mit den Blättern fehlt");
    for (const a of blaetter[1].matchAll(/<a [^>]*>/g)) assert.match(a[0], new RegExp(`^<a class="btn" href="viewer/\\?song=${kennung}&amp;sheet=[^"&]+">$`));
    assert.ok(!/part=[^"]*&amp;sheet=|sheet=ueb-/.test(inhalt), "keine Übungsblätter, keine Stimme unter den Noten");
    if (geschuetzt) assert.match(inhalt, new RegExp(`<a class="btn" href="noten/${kennung}-notensatz\\.pdf\\.enc" data-geschuetzt data-name="${kennung}-notensatz\\.pdf">zum Ausdrucken \\(PDF, \\d+ Seiten\\)</a>`));
    else assert.match(inhalt, /<a class="btn" href="noten\/[^"]+\.pdf">zum Ausdrucken \(PDF, \d+ Seiten\)<\/a>/);
    assert.match(inhalt, /<details class="pdf-liste">\s*<summary>Was steht im PDF\?<\/summary>\s*<ul class="pages">(\s*<li>[^<]+<\/li>)+\s*<\/ul>\s*<\/details>/);
    assert.ok(!/class="hint"/.test(inhalt), "der Absatz „Du übst am Notenblatt …“ entfällt (E-9)");
  });
}

test("Startseite: Karte „weiter üben“ ist ohne Skript versteckt und hat Text und großen Knopf", () => {
  assert.match(html, /<section class="weiter" id="weiter" aria-label="Weiter üben" hidden>\s*<p class="weiter-text" id="weiterText"><\/p>\s*<a class="btn primary gross" id="weiterKnopf" href="viewer\/">weiter üben<\/a>\s*<\/section>/);
  assert.ok(html.indexOf('id="weiter"') < html.indexOf('data-song='), "die Karte steht über den Stücken");
  assert.ok(!/Du übst am Notenblatt/.test(html));
});

test("Startseite: Gesangstrainer als Karte nach den Stücken, mit Knopf", () => {
  const g = html.match(/<section class="song gesangstrainer">([\s\S]*?)<\/section>/);
  assert.ok(g, "Karte fehlt");
  assert.match(g[1], /<a class="btn primary" href="gesang\/">Gesangstrainer öffnen<\/a>/);
  assert.ok(html.indexOf("gesangstrainer") > html.lastIndexOf("data-song="));
});

test("Startseite: Kachel „Welche Stimmlage habe ich?“ im festen Teil, neben dem Gesangstrainer, öffnet die Übung Stimmlage", () => {
  const roh = readFileSync(join(DOCS, "index.html"), "utf8");
  const g = html.match(/<section class="song gesangstrainer">([\s\S]*?)<\/section>/)[1];
  const k = g.match(/<a class="tile" href="gesang\/\?uebung=stimmlage"><span class="ico">[^<]+<\/span><b>Welche Stimmlage habe ich\?<\/b><small>[^<]+<\/small><\/a>/);
  assert.ok(k, "Kachel fehlt");
  assert.ok(roh.indexOf("uebung=stimmlage") > roh.indexOf("stuecke:ende"), "die Kachel liegt außerhalb der erzeugten Stück-Blöcke (E-1)");
});

test("Stylesheet: Handy zwei Spalten (E-10)", () => {
  const css = readFileSync(join(WURZEL, "docs", "style.css"), "utf8");
  assert.match(css, /@media \(max-width: 600px\)[\s\S]*?\.tiles \{ grid-template-columns: repeat\(2, 1fr\)/);
});
