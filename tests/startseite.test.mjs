// Startseite (Konzept Layout, Stufe 4): Aufbau eines Stück-Blocks, Karte „weiter üben“, Wegfall des Erklärabsatzes.
// Der Block ist so gebaut, dass `tools/lied.py` später je Stück einen erzeugen kann (neues-stueck, Stufe 3); dieser Test
// nennt, woran sich ein Block erkennt. Das Messen am Bildschirm macht tools/layout-pruefen.cjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { filmAusgeblendet, filmAusblenden } from "../docs/js/film.js";
import { DOCS, WURZEL } from "./stuecke.mjs";   // VK_DOCS lenkt um (probestueck.py: Startseite mit einem geschützten Probestück)

// ohne Kommentare und weiche Trennstellen (&shy;, damit die Inhaltsangabe am schmalen Handy trennen kann)
const html = readFileSync(join(DOCS, "index.html"), "utf8").replace(/<!--[\s\S]*?-->/g, "").replace(/&shy;/g, "");
const bloecke = [...html.matchAll(/<section class="song" id="([^"]+)" data-song="([^"]+)" data-kurztitel="([^"]+)"( data-geschuetzt)?>([\s\S]*?)<\/section>/g)];

test("Startseite: mindestens ein Stück-Block mit Kennung und Kurztitel", () => {
  assert.ok(bloecke.length >= 1);
  assert.equal(new Set(bloecke.map((b) => b[2])).size, bloecke.length, "Kennungen doppelt");
});

for (const [, id, kennung, , geschuetzt, inhalt] of bloecke) {
  test(`Block ${kennung}: Titel, Metazeile, Kacheln, Noten im Browser und zum Ausdrucken mit Seitenliste`, () => {
    assert.equal(id, kennung);
    // Metazeile: Komponist und Dichter, ggf. „Satz: Name“ (mit Link), Tonart und Takt
    assert.match(inhalt, /^\s*<h2>[^<]+<\/h2>\s*<p class="meta">(?:[^<]|<a href="https?:[^"]+" target="_blank" rel="noopener">[^<]+<\/a>)+<\/p>/, "Titel und eine Metazeile zuerst");
    const schloss = '<span class="schloss" role="img" aria-label="geschützt – nur mit Passwort" title="Nur für die Combo – mit Passwort">🔒</span>';
    const kacheln = [...inhalt.matchAll(/<a class="tile"(?: data-lage="(\d+)"| data-lagen="([\d ]+)")? href="viewer\/\?song=([^&"]+)&amp;part=([^"]+)"><span class="ico">([^<]*)<\/span><b>[^<]+<\/b><small>[^<]+<\/small>(<span class="schloss"[^>]*>🔒<\/span>)?<\/a>/g)]
      .map(([ganz, lage, lagen, song, part, bild, schloss_]) => [ganz, song, part, schloss_, lage, bild, lagen]);
    // Lagenübung (Kennung `lage<n>`): die Lage an der Kachel, statt des Emoji der Hals (docs/js/hals.js); sonst ein Emoji. Ein ganzes
    // Lagenstück hat eine Kachel für den gemeinsamen Lernpfad (`part=lagen`) mit seinen Lagen
    for (const [, , part, , lage, bild, lagen] of kacheln) {
      const n = /^lage(\d+)$/.exec(part)?.[1];
      assert.equal(lage, n, `Kachel ${part}: data-lage genau bei lage<n>`);
      assert.equal(!!lagen, part === "lagen", `Kachel ${part}: data-lagen genau beim Lernpfad über alle Lagen`);
      assert.equal(!bild, !!n || !!lagen, `Kachel ${part}: ${n || lagen ? "kein Emoji, dort steht der Hals" : "ein Emoji"}`);
    }
    if (kacheln.some((k) => k[2] === "lagen")) assert.equal(kacheln.length, 1, "ein Lagenstück hat genau eine Kachel");
    // geschützt: jede Kachel trägt das 🔒, sonst keine
    for (const k of kacheln) assert.equal(!!k[3], !!geschuetzt, `Kachel ${k[2]}: 🔒 genau bei geschützten Stücken`);
    if (geschuetzt) assert.ok(kacheln.every((k) => k[3] === schloss), "Schloss der Kachel in der festgelegten Form");
    assert.ok(kacheln.length >= 1, "keine Kachel");
    for (const k of kacheln) assert.equal(k[1], kennung, `Kachel ${k[2]} gehört zu einem anderen Stück`);
    assert.equal((inhalt.match(/class="tile"/g) || []).length, kacheln.length, "Kachel mit anderem Aufbau");
    // unter den Kacheln (Üben) die Noten in zwei Bereichen: „Im Browser“ jedes Blatt wie im PDF im Viewer ohne Stimme,
    // alle Knöpfe gleich (kein Hauptknopf); „Zum Ausdrucken“ das PDF mit seiner Seitenliste im selben Bereich
    assert.ok(inhalt.indexOf("📄 Noten") > inhalt.lastIndexOf('class="tile"'), "Noten stehen unter den Kacheln");
    const noten = inhalt.slice(inhalt.indexOf("📄 Noten"));
    assert.match(noten, /^📄 Noten[^<]*<\/h3>\s*<h4 class="noten-art">Im Browser<\/h4>\s*<div class="links blaetter">[\s\S]*?<\/div>\s*<h4 class="noten-art">Zum Ausdrucken<\/h4>\s*<div class="links druck">\s*<a [^>]*>[^<]+<\/a>\s*<ul class="pages">(\s*<li><span>[^<]+<\/span>(&nbsp;· <span>[^<]+<\/span>)*<\/li>)+\s*<\/ul>\s*<\/div>\s*$/,
      "Noten: „Im Browser“ mit den Blättern, dann „Zum Ausdrucken“ mit PDF und Seitenliste, dann Ende des Blocks");
    assert.ok(!/btn primary/.test(noten), "kein Blatt ist als Hauptknopf hervorgehoben");
    const blaetter = noten.match(/<div class="links blaetter">([\s\S]*?)<\/div>/);
    assert.ok([...blaetter[1].matchAll(/<a /g)].length >= 1, "Zeile mit den Blättern ist leer");
    for (const a of blaetter[1].matchAll(/<a [^>]*>/g)) assert.match(a[0], new RegExp(`^<a class="btn" href="viewer/\\?song=${kennung}&amp;sheet=[^"&]+">$`));
    assert.ok(!/part=[^"]*&amp;sheet=|sheet=ueb-/.test(inhalt), "keine Übungsblätter, keine Stimme unter den Noten");
    if (geschuetzt) assert.match(noten, new RegExp(`<div class="links druck">\\s*<a class="btn" href="noten/${kennung}-notensatz\\.pdf\\.enc" data-geschuetzt data-name="${kennung}-notensatz\\.pdf">🖨️ PDF, \\d+ Seiten?</a>`));
    else assert.match(noten, /<div class="links druck">\s*<a class="btn" href="noten\/[^"]+\.pdf">🖨️ PDF, \d+ Seiten?<\/a>/);
    assert.ok(!/Was steht im PDF|<details/.test(noten), "die Seitenliste steht offen beim PDF, kein Aufklapper");
    assert.ok(!/class="hint"/.test(inhalt), "der Absatz „Du übst am Notenblatt …“ entfällt (E-9)");
  });
}

test("Startseite: Karte „weiter üben“ ist ohne Skript versteckt und hat Text und großen Knopf", () => {
  assert.match(html, /<section class="weiter" id="weiter" aria-label="Weiter üben" hidden>\s*<p class="weiter-text" id="weiterText"><\/p>\s*<a class="btn primary gross" id="weiterKnopf" href="viewer\/">weiter üben<\/a>\s*<\/section>/);
  assert.ok(html.indexOf('id="weiter"') < html.indexOf('data-song='), "die Karte steht über den Stücken");
  assert.ok(!/Du übst am Notenblatt/.test(html));
});

test("Startseite: Gesangstrainer als Karte nach den Stücken, mit Knopf", () => {
  const g = html.match(/<section class="song gesangstrainer"[^>]*>([\s\S]*?)<\/section>/);
  assert.ok(g, "Karte fehlt");
  assert.match(g[1], /<a class="btn primary" href="gesang\/">Gesangstrainer öffnen<\/a>/);
  assert.ok(html.indexOf("song gesangstrainer") > html.lastIndexOf("data-song="));
});

test("Startseite: „Welche Stimmlage habe ich?“ ist ein Werkzeug – schlichte Karte nach dem Stimmgerät, öffnet die Übung Stimmlage", () => {
  const roh = readFileSync(join(DOCS, "index.html"), "utf8");
  const k = html.match(/<section class="song kompakt" id="stimmlage">([\s\S]*?)<\/section>/);
  assert.ok(k, "Karte fehlt");
  assert.match(k[1], /<h2>📏 Welche Stimmlage habe ich\?<\/h2>/);
  assert.match(k[1], /<a class="btn" href="gesang\/\?uebung=stimmlage">[^<]+<\/a>/, "schlichter Knopf, kein Hauptknopf (Wunsch des Besitzers)");
  assert.ok(!/class="tile"/.test(k[1]), "keine Kachel");
  assert.ok(html.indexOf('id="stimmlage"') > html.indexOf('id="werkzeuge"') && html.indexOf('id="stimmlage"') > html.indexOf("song stimmgeraet"), "bei den Werkzeugen, nach dem Stimmgerät");
  assert.ok(roh.indexOf("uebung=stimmlage") > roh.indexOf("stuecke:ende"), "liegt außerhalb der erzeugten Stück-Blöcke (E-1)");
});

test("Stylesheet: Handy zwei Spalten (E-10)", () => {
  const css = readFileSync(join(WURZEL, "docs", "style.css"), "utf8");
  assert.match(css, /@media \(max-width: 600px\)[\s\S]*?\.tiles \{ grid-template-columns: repeat\(2, 1fr\)/);
});

// Inhaltsangabe und Gruppen (Wunsch des Besitzers, 2026-12-22): oben drei Kästchen, darunter die Gruppen Stücke, Trainer und
// Werkzeuge in dieser Reihenfolge; jede Gruppe in ihrer Farbe (`--accent` je Gruppe in style.css)
test("Startseite: Inhaltsangabe oben, Gruppen Stücke → Trainer (Gesang, Lagen, Notenlesen) → Werkzeuge (Stimmgerät)", () => {
  const nav = html.match(/<nav class="inhalt" aria-label="Inhalt">([\s\S]*?)<\/nav>/);
  assert.ok(nav, "Inhaltsangabe fehlt");
  // „weiter üben“ (nur nach dem ersten Üben sichtbar) bleibt ganz oben im ersten Bild, die Inhaltsangabe folgt gleich darauf
  assert.ok(html.indexOf('id="weiter"') < html.indexOf('class="inhalt"') && html.indexOf('class="inhalt"') < html.indexOf('id="stuecke"'), "weiter üben → Inhalt → Stücke");
  assert.deepEqual([...nav[1].matchAll(/<span class="inh-titel">[^ ]+ ([^<]+)<\/span>/g)].map((m) => m[1]), ["Stücke", "Trainer", "Werkzeuge"]);
  const ziele = [...nav[1].matchAll(/href="#([\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ziele, ["gesangstrainer", "lagentrainer", "notenlesetrainer", "stimmgeraet", "stimmlage", "einstellungen"]);
  for (const z of ziele) assert.match(html, new RegExp(`id="${z}"`), `Sprungziel #${z} fehlt`);
  assert.match(nav[1], /id="inhaltStuecke"/, "Platz für die Stücke (füllt das Skript)");
  // unter „Werkzeuge“ auch Film und Handbuch, immer sichtbar – unabhängig von der Checkbox am Film-Block
  assert.match(nav[1], /<a href="#stimmgeraet">Stimmgerät<\/a><a href="#stimmlage">Stimmlage messen<\/a><a href="#einstellungen">Einstellungen<\/a><a href="film\/">Einführungsfilm<\/a><a href="handbuch\/">Hilfe<\/a><\/span>/);
  const pos = (s) => { const i = html.indexOf(s); assert.ok(i > 0, s); return i; };
  const reihe = ['id="stuecke"', "data-song=", 'id="trainer"', "song gesangstrainer", "song lagentrainer", "song notenlesetrainer", 'id="werkzeuge"', "song stimmgeraet", 'id="stimmlage"', 'id="einstellungen"', "<footer"].map(pos);
  assert.deepEqual([...reihe].sort((a, b) => a - b), reihe, "Reihenfolge der Gruppen und Blöcke");
  assert.ok(html.lastIndexOf("data-song=") < pos('id="trainer"'), "alle Stücke in der Gruppe Stücke");
  for (const g of ["stuecke", "trainer", "werkzeug"]) assert.match(html, new RegExp(`<div class="gruppe gr-${g}" id="${g === "werkzeug" ? "werkzeuge" : g}">\\s*<h2 class="gruppe-titel">`));
});

test("Stylesheet: Trainer und Werkzeuge setzen den Akzent ihrer Gruppe", () => {
  const css = readFileSync(join(WURZEL, "docs", "style.css"), "utf8");
  assert.match(css, /\.gr-trainer \{ --accent: var\(--gr-trainer\); --akzent-hover: var\(--gr-trainer-hover\); \}/);
  assert.match(css, /\.gr-werkzeug \{ --accent: var\(--gr-werkzeug\); --akzent-hover: var\(--gr-werkzeug-hover\); \}/);
  assert.match(css, /\.tile:hover, \.tile:focus-visible \{ background: var\(--akzent-hover\);/);
});

test("Startseite: Block „👀 Notenlesetrainer“ in der Gruppe Trainer nach dem Lagentrainer, je Schlüssel ein Knopf zur Seite lesen/", () => {
  const b = html.match(/<section class="song notenlesetrainer" id="notenlesetrainer">([\s\S]*?)<\/section>/);
  assert.ok(b, "Block fehlt");
  assert.match(b[1], /<h2>👀 Notenlesetrainer<\/h2>/);
  assert.match(b[1], /<a class="btn primary" href="lesen\/\?schluessel=violin">Violinschlüssel<\/a>\s*<a class="btn primary" href="lesen\/\?schluessel=bass">Bassschlüssel<\/a>/);
  assert.ok(html.indexOf("song notenlesetrainer") > html.indexOf("song lagentrainer") && html.indexOf("song notenlesetrainer") < html.indexOf('id="werkzeuge"'), "zwischen Lagentrainer und Werkzeugen");
  assert.match(html, /<a href="#lagentrainer">Lagentrainer<\/a><a href="#notenlesetrainer">Notenlesetrainer<\/a>/, "Eintrag in der Inhaltsangabe");
  assert.ok(existsSync(join(DOCS, "lesen", "index.html")), "die Seite gibt es");
});

test("Startseite: Block zum Einführungsfilm – unter „weiter üben“, über den Abzeichen, mit Vorschaubild, einem Link und „Nicht mehr anzeigen“", () => {
  const b = /<section class="filmkarte" id="filmkarte" aria-label="Einführungsfilm" hidden>([\s\S]*?)<\/section>/.exec(html);
  assert.ok(b, "Block fehlt oder ist ohne Skript nicht versteckt");
  assert.deepEqual([...b[1].matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]), ["film/"], "genau ein Link (nicht zwei gleiche für Screenreader)");
  const link = /<a class="filmkarte-link" href="film\/">([\s\S]*?)<\/a>/.exec(b[1]);
  assert.equal(link[1].replace(/<[^>]+>/g, ""), "Drei Tipps genügen Zu viele Knöpfe? Der Einführungsfilm zeigt in drei Minuten, wie es geht.");
  assert.match(b[1], /<span class="filmkarte-bild" aria-hidden="true">\s*<img src="film\/vorschau-quer\.jpg\?v=[0-9a-f]{8}" alt="" width="640" height="360">\s*<svg class="filmkarte-play"/);
  assert.match(b[1], /<label class="filmkarte-nicht"><input type="checkbox" id="filmkarteAus"[^>]*> Nicht mehr anzeigen<\/label>/);
  assert.match(b[1], /id="filmkarteHinweis" role="status"><\/p>/);
  assert.ok(!/<button|✕/.test(b[1]), "kein ✕ mehr");
  assert.ok(existsSync(join(DOCS, "film", "index.html")), "der Block führt ins Leere");
  // das Vorschaubild: 640 × 360 (JPEG-Kopf SOF0/SOF2), klein
  const jpg = readFileSync(join(DOCS, "film", "vorschau-quer.jpg"));
  const sof = jpg.indexOf(Buffer.from([0xff, 0xc0])) >= 0 ? jpg.indexOf(Buffer.from([0xff, 0xc0])) : jpg.indexOf(Buffer.from([0xff, 0xc2]));
  assert.deepEqual([jpg.readUInt16BE(sof + 7), jpg.readUInt16BE(sof + 5)], [640, 360]);
  assert.ok(jpg.length < 60000, `${jpg.length} Bytes`);
  assert.ok(html.indexOf('id="weiter"') < html.indexOf('id="filmkarte"') && html.indexOf('id="filmkarte"') < html.indexOf('id="abzReihe"'), "weiter üben → Film-Block → Abzeichen");
});

test("Film: die Filmseite darf in Suchmaschinen, merkt sich nichts; Handbuch verlinkt sie am Anfang von „In fünf Minuten“ und nennt vk.film", () => {
  const lies = (f) => readFileSync(join(DOCS, f), "utf8");
  assert.doesNotMatch(lies("film/index.html"), /noindex|localStorage|film\.js|vk-film-teil1/);
  assert.match(lies("handbuch/index.html"), /<h2 id="schnellstart">[^<]+<\/h2>\s*<p>[^\n]*href="\.\.\/film\/"/);
  assert.match(lies("handbuch/einstellungen.html"), /<code>vk\.film<\/code>/);
});

test("Film: der Block verschwindet nur durch „Nicht mehr anzeigen“ – der alte Wert „1“ zählt nicht, gesperrter Speicher bricht nichts", () => {
  const vorher = globalThis.localStorage, speicher = new Map();
  try {
    globalThis.localStorage = { getItem: (k) => (speicher.has(k) ? speicher.get(k) : null), setItem: (k, v) => speicher.set(k, String(v)), removeItem: (k) => speicher.delete(k) };
    assert.equal(filmAusgeblendet(), false);
    speicher.set("vk.film", "1");   // früher: Teil 1 gesehen oder mit ✕ weggetippt
    assert.equal(filmAusgeblendet(), false);
    assert.equal(filmAusblenden(true), true);
    assert.equal(speicher.get("vk.film"), "aus");
    assert.equal(filmAusgeblendet(), true);
    assert.equal(filmAusblenden(false), true);
    assert.equal(speicher.has("vk.film"), false, "Haken weg: Wert gelöscht");
    assert.equal(filmAusgeblendet(), false);
    const gesperrt = () => { throw new Error("gesperrt"); };
    globalThis.localStorage = { getItem: gesperrt, setItem: gesperrt, removeItem: gesperrt };
    assert.equal(filmAusgeblendet(), false);
    assert.equal(filmAusblenden(true), false);
    assert.equal(filmAusblenden(false), false);
  } finally { if (vorher === undefined) delete globalThis.localStorage; else globalThis.localStorage = vorher; }
});

test("Startseite: lädt die Lagenfarben nach dem Stylesheet und setzt den Hals in die Kacheln der Lagenübungen", () => {
  assert.ok(html.indexOf("lage.css") > html.indexOf("style.css"), "lage.css nach style.css");
  assert.match(html, /import \{ halsAufKacheln \} from "\.\/js\/hals\.js[^"]*";\s*halsAufKacheln\(document\);/);
});
