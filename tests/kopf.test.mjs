// Kopfleiste (Konzept Layout, Stufe 1): dieselbe Leiste auf allen Seiten – Aufbau, „?“ zum passenden Kapitel, Hell/Dunkel mit
// kurzer und langer Form, Daumengröße im Stylesheet. Das Messen am Bildschirm macht tools/layout-pruefen.cjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const DOCS = join(dirname(fileURLToPath(import.meta.url)), "..", "docs");
const lies = (p) => readFileSync(join(DOCS, p), "utf8");

// Seite → Handbuch-Kapitel, das „?“ öffnet (null: Handbuch selbst, dort entfällt „?“)
const SEITEN = {
  "index.html": "handbuch/",
  "viewer/index.html": "../handbuch/ueben.html",
  "gesang/index.html": "../handbuch/gesang.html",
  "lagen/index.html": "../handbuch/lagen.html",
  "lesen/index.html": "../handbuch/lesen.html",
  "stimmen/index.html": "../handbuch/mikrofon.html#stimmgeraet",
  "einstellungen/index.html": "../handbuch/einstellungen.html",
  "abzeichen/index.html": "../handbuch/abzeichen.html",
  "film/index.html": "../handbuch/",
  ...Object.fromEntries(readdirSync(join(DOCS, "handbuch")).filter((f) => f.endsWith(".html")).map((f) => [`handbuch/${f}`, null])),
};

for (const [seite, hilfe] of Object.entries(SEITEN)) {
  test(`Kopfleiste: ${seite}`, () => {
    const h = lies(seite);
    assert.match(h, /<link rel="stylesheet" href="(\.\.\/)?kopf\.css(\?v=[0-9a-f]{8})?">/, "kopf.css fehlt");
    const kopf = h.match(/<header class="kopf">([\s\S]*?)<\/header>/);
    assert.ok(kopf, "<header class=\"kopf\"> fehlt");
    assert.match(kopf[1], /class="kopf-titel"/, "Titel fehlt");
    assert.match(kopf[1], /<button class="thema-kopf" data-thema-knopf type="button">/, "Hell/Dunkel fehlt");
    assert.ok(!/thema-ecke|hb-kopf/.test(h), "alter Kopf noch da");
    const q = kopf[1].match(/<a href="([^"]+)" class="hilfe"([^>]*)>/);
    if (hilfe === null) assert.ok(!q, "im Handbuch gibt es kein „?“");
    else {
      assert.ok(q, "„?“ fehlt");
      assert.equal(q[1], hilfe);
      assert.match(q[2], /target="_blank" rel="noopener"/, "„?“ öffnet nicht in neuem Tab");
      assert.match(q[2], /aria-label="Hilfe/, "„?“ ohne Beschriftung für Vorleser");
    }
    // Reihenfolge rechts: ? vor Hell/Dunkel vor Ampel vor fertig
    const reihe = ["class=\"hilfe\"", "thema-kopf", "class=\"ampel", "class=\"fertig"].map((s) => kopf[1].indexOf(s)).filter((i) => i >= 0);
    assert.deepEqual(reihe, [...reihe].sort((a, b) => a - b));
  });
}

test("Kopfleiste: Hell/Dunkel hat kurze und lange Form (thema.js) und die Beschriftung für Vorleser", () => {
  const js = lies("js/thema.js");
  assert.match(js, /class="t-kurz" aria-hidden="true"/);
  assert.match(js, /class="t-lang" aria-hidden="true"/);
  assert.match(js, /b\.setAttribute\("aria-label", b\.title\)/);
  const css = lies("kopf.css");
  assert.match(css, /@media \(max-width: 599px\), \(max-height: 500px\) \{[^}]*\.thema-kopf \.t-lang \{ display: none; \}/);
});

test("Kopfleiste: Bedienflächen 44px auf Touch-Geräten, Titel eine Zeile", () => {
  const css = lies("kopf.css");
  assert.match(css, /@media \(pointer: coarse\) \{ :root \{ --kz: 44px; \} \}/);
  assert.match(css, /min-height: var\(--kz\)/);
  assert.match(css, /\.kopf-titel \{[^}]*white-space: nowrap/);
});

test("Daumengröße: jedes Stylesheet mit Bedienflächen hat einen Touch-Block", () => {
  for (const d of ["style.css", "viewer/viewer.css", "gesang/gesang.css", "lagen/lagen.css", "lesen/lesen.css", "abzeichen/abzeichen.css", "film/film.css", "medaille.css", "handbuch/handbuch.css", "stimmen/stimmen.css"])
    assert.match(lies(d), /@media \(pointer: coarse\)/, `${d}: Touch-Block fehlt`);
  assert.match(lies("js/mikrocheck.js"), /@media \(pointer: coarse\)[\s\S]*min-height: 44px/);
});
