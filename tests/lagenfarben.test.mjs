// Lagenfarbe und Gitarrenhals (GESTALTUNG.md 3.5 und 7.8): welche Lage zu einer Kennung gehört, welche Bünde hell sind und welche
// Nummern dastehen (docs/js/hals.js) – und die Kacheln, die tools/lied.py für Lagenübungen schreibt. Die Farben prüft
// kontrast.test.mjs, das Aussehen am Bildschirm tools/bilder.cjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ALLE_LAGEN, FOKUS_LAGEN, GEMISCHT, GITARRE, MAX_BUND, lageUeberschrift, stimmungVon } from "../docs/js/griffbrett.js";
import { HALS_BUND, faerbeLage, hatFarbe, halsHtml, imHals, lageAus, zeigeLage } from "../docs/js/hals.js";
import { brettLageVon, brettSvg, OBEN } from "../docs/lagen/brett.js";

const WURZEL = fileURLToPath(new URL("..", import.meta.url));
const zellen = (html) => [...html.matchAll(/<i( class="an")?>(\d*)<\/i>/g)].map((m, bund) => ({ bund, an: !!m[1], zahl: m[2] }));
const hell = (o) => zellen(halsHtml(o)).filter((z) => z.an).map((z) => z.bund);
const zahlen = (o) => zellen(halsHtml(o)).filter((z) => z.zahl).map((z) => Number(z.zahl));

test("die Lage steht in der Kennung `lage<n>` der Stimme bzw. des Blatts", () => {
  assert.deepEqual(["lage0", "lage2", "lage5", "lage7", "lage12"].map(lageAus), [0, 2, 5, 7, 12]);
  for (const k of ["sopran", "gitarre", "lage", "lage13", "lage-2", "Lage2", "lage2a", "partitur", "", null, undefined]) assert.equal(lageAus(k), null, String(k));
});

test("eine Farbe haben die 0., II., V. und VII. Lage, und nur sie; lage.css nennt jede", () => {
  assert.deepEqual(Array.from({ length: 13 }, (_, i) => i).filter(hatFarbe), [0, 2, 5, 7]);
  assert.deepEqual(FOKUS_LAGEN, [0, 2, 5, 7]);
  assert.equal(hatFarbe(null), false);
  const css = readFileSync(`${WURZEL}/docs/lage.css`, "utf8");
  for (const n of FOKUS_LAGEN) assert.match(css, new RegExp(`\\[data-lage="${n}"\\] \\{ --lage-farbe: var\\(--lage-${n}\\); --lage-hover: var\\(--lage-${n}-hover\\);`));
});

test("die Bünde im Hals: 0. Lage Bund 0–4, sonst n bis n + 3", () => {
  assert.deepEqual(hell({ lage: 0 }), [0, 1, 2, 3, 4]);
  assert.deepEqual(hell({ lage: 2 }), [2, 3, 4, 5]);
  assert.deepEqual(hell({ lage: 5 }), [5, 6, 7, 8]);
  assert.deepEqual(hell({ lage: 7 }), [7, 8, 9, 10]);
  assert.deepEqual(hell({ lage: 1 }), [1, 2, 3, 4]);
  assert.deepEqual(hell({ lage: 12, bis: 15 }), [12, 13, 14, 15]);
  assert.deepEqual(hell({ lage: null }), [], "gemischt hebt nichts hervor");
  assert.equal(imHals(null, 3), false);
});

test("Nummern: die der Lage immer, sonst nur 3, 5, 7, 9 und 12; auf der Kachel keine", () => {
  assert.equal(HALS_BUND, 12);
  assert.equal(zellen(halsHtml({ lage: 0 })).length, 13, "Bund 0 bis 12");
  assert.equal(zellen(halsHtml({ lage: 5, bis: 15 })).length, 16, "Lagentrainer: bis Bund 15");
  assert.deepEqual(zahlen({ lage: 0 }), [0, 1, 2, 3, 4, 5, 7, 9, 12]);
  assert.deepEqual(zahlen({ lage: 2 }), [2, 3, 4, 5, 7, 9, 12]);
  assert.deepEqual(zahlen({ lage: null, bis: 15 }), [3, 5, 7, 9, 12]);
  assert.deepEqual(zahlen({ lage: 5, nummern: false }), []);
  assert.match(halsHtml({ lage: 5 }), /^<span class="hals" aria-hidden="true">/, "Beiwerk: die Lage steht als Text daneben");
});

test("Kopfleiste: `data-lage` nur bei Lagen mit Farbe, sonst bleibt sie braun", () => {
  const kopf = { dataset: {} }, leiste = { innerHTML: "" };
  zeigeLage(kopf, leiste, 5);
  assert.equal(kopf.dataset.lage, 5); assert.match(leiste.innerHTML, /class="an"/);
  zeigeLage(kopf, leiste, 3, 15);
  assert.ok(!("lage" in kopf.dataset), "III. Lage: braun"); assert.match(leiste.innerHTML, /class="an"/);
  zeigeLage(kopf, leiste, null, 15);
  assert.ok(!("lage" in kopf.dataset), "gemischt: braun"); assert.ok(!/class="an"/.test(leiste.innerHTML));
});

test("tools/lied.py: die Kacheln einer Lagenübung tragen die Lage und statt des Emoji einen leeren Platz für den Hals", () => {
  const stimme = (id, icon) => ({ id, kind: "fretted", tile: { icon, title: id, sub: "x" } });
  const eintrag = { id: "uebung", title: "Übung", kurztitel: "Übung", year: 2026, credits: "Ali", key: "C-Dur", time: [2, 4],
    parts: [stimme("lage0", "🎸"), stimme("lage7", "🎸"), stimme("gitarre", "🎸")],
    sheets: [{ id: "lage0", title: "0. Lage" }], pdf: { file: "noten/uebung.pdf", pages: 1 }, pages: ["1 Melodie"] };
  const py = "import json, sys; sys.path.insert(0, 'tools'); import lied; e = json.loads(sys.argv[1]); print(lied.stueck_block(e, [e], 2026, ''))";
  const r = spawnSync("python3", ["-c", py, JSON.stringify(eintrag)], { cwd: WURZEL, encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  assert.equal(r.status, 0, r.stderr);
  const kacheln = [...r.stdout.matchAll(/<a class="tile"[^>]*>.*?<\/a>/g)].map((m) => m[0]);
  assert.equal(kacheln.length, 3);
  assert.equal(kacheln[0], '<a class="tile" data-lage="0" href="viewer/?song=uebung&amp;part=lage0"><span class="ico"></span><b>lage0</b><small>x</small></a>');
  assert.match(kacheln[1], /data-lage="7"[^>]*><span class="ico"><\/span>/);
  assert.equal(kacheln[2], '<a class="tile" href="viewer/?song=uebung&amp;part=gitarre"><span class="ico">🎸</span><b>gitarre</b><small>x</small></a>');
});

// ---------------------------------------------------------------- Lagentrainer: der Hals direkt über dem Griffbrett
test("Lagentrainer: Hals, Überschrift und Griffbrett zeigen dieselbe Lage – bei „gemischt“ die der Frage, ohne Griffbrett keine", () => {
  const frage = { lage: 7 };
  for (const phase of ["bereit", "frage", "pause", "weiter", "ende"]) assert.equal(brettLageVon(2, phase, phase === "bereit" ? null : frage), 2, phase);
  assert.equal(brettLageVon(0, "frage", frage), 0, "die 0. Lage ist eine Lage, nicht „keine“");
  for (const phase of ["frage", "pause", "weiter"]) assert.equal(brettLageVon(GEMISCHT, phase, frage), 7, phase);
  for (const phase of ["bereit", "ende"]) assert.equal(brettLageVon(GEMISCHT, phase, frage), null, phase);
  // für jede Lage und jedes Instrument: die hellen Bünde im Hals sind genau die Spalten des Griffbretts darunter
  for (const lage of ALLE_LAGEN) for (const stimmung of [GITARRE, stimmungVon("e-bass"), stimmungVon("ukulele", "hoch")]) {
    const brett = brettSvg({ lage, stimmung, breite: 340, zeile: 44 });
    const spalten = [...new Set([...brett.matchAll(/data-bund="(\d+)"/g)].map((m) => Number(m[1])))];
    assert.deepEqual(hell({ lage, bis: MAX_BUND }), spalten, `${lage}. Lage, ${stimmung.id}`);
    assert.ok(brett.includes(lageUeberschrift(lage)));
  }
});

test("Lagentrainer: der Hals steht in der Karte zwischen Überschrift und Griffbrett, nicht mehr unter der Kopfleiste", () => {
  const h = readFileSync(`${WURZEL}/docs/lagen/index.html`, "utf8"), js = readFileSync(`${WURZEL}/docs/lagen/lagen.js`, "utf8");
  assert.ok(!h.includes('id="halsleiste"'));
  assert.match(h, /id="brettKopf"><\/p>\s*(<!--[\s\S]*?-->\s*)?<div class="brett-hals" id="brettHals" aria-hidden="true">[\s\S]*?id="halsStreifen"[\s\S]*?id="lupe"[\s\S]*?<div class="griffbrett" id="brett">/);
  // ein Ort bestimmt die Lage von Hals und Griffbrett; die Kopfleiste zeigt die gewählte, „gemischt“ bleibt braun
  assert.match(js, /const box = \$\("brett"\), lage = brettLage\(\);[\s\S]*?zeigeHals\(lage\);/);
  // ohne Griffbrett auch kein Hals: beide liegen in der .brettbox, die dann ausgeblendet ist
  assert.match(js, /box\.parentElement\.hidden = lage === null;/);
  assert.match(js, /faerbeLage\(\$\("kopfbereich"\), cfg\.lage === G\.GEMISCHT \? null : cfg\.lage\);/);
});

test("Lagentrainer: Hals und Lupe kosten im Grundfall so viel wie der Hals allein – die Lupe liegt ganz im freien Rand des Griffbretts", () => {
  const css = readFileSync(`${WURZEL}/docs/lagen/lagen.css`, "utf8");
  const grund = css.match(/^\.lupe \{[^}]*height: (\d+)px; margin-bottom: -(\d+)px;/m);
  assert.ok(grund, "Grundregel der Lupe");
  assert.deepEqual([Number(grund[1]), Number(grund[2])], [OBEN, OBEN]);
});

test("faerbeLage: `data-lage` nur bei Lagen mit Farbe", () => {
  const el = { dataset: {} };
  faerbeLage(el, 0); assert.equal(el.dataset.lage, 0);
  for (const lage of [3, null]) { faerbeLage(el, lage); assert.ok(!("lage" in el.dataset), String(lage)); }
});
