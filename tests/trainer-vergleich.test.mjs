// tools/trainer-vergleich.mjs mit erfundenen Noten: was als schlechter, besser oder nur anders zählt, die Rückgaben 0/1/2 und
// dass ein Stück, das nicht geprüft werden kann, genannt wird. Die Fassungen sind hier Ordner: eine Kopie von docs/js, an
// der eine Grenze verstellt ist.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { abschnitte, abstand, faelleFuer, vergleiche } from "../tools/trainer-vergleich-kern.mjs";

const WURZEL = fileURLToPath(new URL("..", import.meta.url));
const urteil = (u, stufe = u === "ok" ? "ok" : "bad") => ({ urteil: u, stufe, zeichen: "", hinweis: u });
const ergebnis = (liste, pausen = []) => ({
  noten: new Map(liste.map((r, i) => [`${(i / 4).toFixed(5)}|60`, r])),
  pausen: new Map(pausen.map((stufe, i) => [`${i}.00000|${i}.25000`, { stufe }])),
  versatz: 0,
});
const ziel = (n) => Array.from({ length: n }, (_, i) => ({ t: i / 4, m: 60 }));

test("Vergleich: gemessen wird der Abstand vom richtigen Urteil, nicht die Farbe", () => {
  assert.equal(abstand(urteil("ok"), "ok"), 0);
  assert.ok(abstand(urteil("fehlt"), "ok") > abstand(urteil("spaet", "near"), "ok"));
  assert.equal(abstand(urteil("fehlt"), "fehlt"), 0);
  // ein falscher Ton, der auf einmal grün ist, ist schlechter – auch wenn die Farbe „besser“ aussieht
  assert.ok(abstand(urteil("ok"), "falsch") > abstand(urteil("fehlt"), "falsch"));

  const soll = ["ok", "ok", "falsch", "ok"];
  const alt = ergebnis([urteil("ok"), urteil("fehlt"), urteil("falsch"), urteil("fehlt")], ["ok"]);
  const neu = ergebnis([urteil("fehlt"), urteil("ok"), urteil("ok"), urteil("falsch")], ["bad"]);
  const r = vergleiche(alt, neu, ziel(4), soll, { pausenStill: true });
  assert.deepEqual(r.richtig, [2, 1]);
  assert.deepEqual(r.abweichungen.map((a) => a.wie), ["schlechter", "besser", "schlechter", "anders", "schlechter"]);
  assert.equal(r.abweichungen.at(-1).m, null, "die Pause, in der es auf einmal klingt");
  // wo nicht sicher ist, dass die Pause still ist (liegende Saiten), ist ein anderes Urteil nur „anders“
  assert.equal(vergleiche(alt, neu, ziel(4), soll).abweichungen.at(-1).wie, "anders");
  assert.deepEqual(vergleiche(alt, alt, ziel(4), soll).abweichungen, []);
});

test("Fälle: beide Enden des Reglers, liegende Saiten nur wo etwas klingt, mehr Zufallsreihen für empfindliche Stimmen", () => {
  const stimme = (kind, extra = {}) => ({ kind, role: "uebrige", notes: [{ t: 0, d: 0.25, m: 60, ...extra }] });
  const gesang = faelleFuer(stimme("voice"));
  assert.ok(gesang.some((f) => f.faktor === 0.5) && gesang.some((f) => f.faktor === 1.6));
  assert.ok(!gesang.some((f) => f.ring || f.art === "akkord"));
  const saite = faelleFuer(stimme("fretted", { alt: [64] }), { empfindlich: true });
  assert.ok(saite.some((f) => f.art === "klingend" && f.ring) && saite.some((f) => f.art === "akkord"));
  assert.ok(saite.length > faelleFuer(stimme("fretted", { alt: [64] })).length);
  assert.ok(faelleFuer(stimme("fretted"), { gruendlich: true }).length > 2 * saite.length);
  assert.deepEqual(faelleFuer(stimme("fretted"), { tempi: [0.7], arten: ["rein"] }).map((f) => [f.art, f.faktor]), [["rein", 0.7]]);

  // ein langes Stück: die Abschnitte schließen an Taktgrenzen aneinander an, und auch wenige Fälle decken zusammen alles ab
  const teile = abschnitte({ length: 40, tempo: 60, beatLength: 0.25, barLength: 1, pickup: 0 });   // 160 s
  assert.ok(teile.length > 3);
  for (const eingabe of [stimme("fretted"), stimme("voice")]) {
    const f = faelleFuer(eingabe, { teile });
    const gedeckt = [...new Map(f.map((x) => [x.von, x.bis])).entries()].sort((a, b) => a[0] - b[0]);
    assert.equal(gedeckt[0][0], 0);
    gedeckt.forEach(([, bis], i) => assert.equal(bis, gedeckt[i + 1]?.[0] ?? 40));
  }
});

// ------------------------------------------------------------------ der Befehl

let tmp;
before(() => {
  tmp = mkdtempSync(join(tmpdir(), "vk-vergleich-test-"));
  const note = (i, m) => ({ t: i / 4, d: 0.25, m });
  const stueck = { id: "erfunden", tempo: 100, beatLength: 0.25, barLength: 1, pickup: 0, length: 2,
    parts: [{ id: "stimme", name: "Stimme", kind: "voice", role: "uebrige", notes: [60, 62, 64, 65, 67, 65, 64, 62].map((m, i) => note(i, m)) }] };
  const lege = (ordner, dateien) => { mkdirSync(join(tmp, ordner), { recursive: true }); for (const [n, x] of Object.entries(dateien)) writeFileSync(join(tmp, ordner, n), JSON.stringify(x)); };
  lege("daten", { "erfunden.json": stueck });
  lege("kaputt", { "erfunden.json": stueck, "banjo.json": { ...stueck, id: "banjo", parts: [{ ...stueck.parts[0], kind: "banjo" }] },
    "index.json": { stuecke: [{ id: "geheimnis", protected: true }] } });
  for (const name of ["gleich", "streng"]) cpSync(join(WURZEL, "docs", "js"), join(tmp, name, "docs", "js"), { recursive: true });
  const datei = join(tmp, "streng", "docs", "js", "bewertung.js"), text = readFileSync(datei, "utf8");
  const streng = text.replace(/(voice:\s*\{ inTime: )[\d.]+/, "$10.001");   // „im Takt“ gibt es so gut wie nicht mehr
  assert.notEqual(streng, text, "die Zeile der Gesangs-Regel in REGELN sieht anders aus als erwartet");
  writeFileSync(datei, streng);
});
after(() => rmSync(tmp, { recursive: true, force: true }));

function befehl(von, bis, daten = "daten", ...mehr) {
  const r = spawnSync(process.execPath, [join(WURZEL, "tools", "trainer-vergleich.mjs"), "--von", join(tmp, von), "--bis", join(tmp, bis),
    "--daten", join(tmp, daten), "--tempo", "1", "--faelle", "rein", "--kerne", "2", ...mehr],
  { encoding: "utf8", env: { ...process.env, VK_VERGLEICH_CACHE: join(tmp, "cache") }, timeout: 60000 });
  return { code: r.status, aus: r.stdout + r.stderr };
}

test("Befehl: gleiche Fassungen geben 0, auch wenn wirklich gerechnet wird", () => {
  const kurz = befehl("gleich", "gleich");
  assert.equal(kurz.code, 0, kurz.aus);
  assert.match(kurz.aus, /nichts zu vergleichen/);
  const r = befehl("gleich", "gleich", "daten", "--trotzdem");
  assert.equal(r.code, 0, r.aus);
  assert.match(r.aus, /erfunden · stimme \(8 Noten, nichts anders\) – ganz richtig:\n {4}rein 1× s3: 8\n/);
  assert.match(r.aus, /Ergebnis: nichts anders \(Rückgabe 0\)/);
});

test("Befehl: schlechter gibt 1 und nennt die Noten, nur Besseres gibt 0 und nennt es auch", () => {
  const schlechter = befehl("gleich", "streng");
  assert.equal(schlechter.code, 1, schlechter.aus);
  assert.match(schlechter.aus, /Geänderte Module: bewertung\.js/);
  assert.match(schlechter.aus, /schlechter \(\d+\):\n {4}Takt 1, \S+ \(t 0\): ok → (spaet|frueh)/);
  assert.match(schlechter.aus, /Schlechter \(Noten je Stimme\): erfunden\/stimme \d+/);
  const besser = befehl("streng", "gleich");
  assert.equal(besser.code, 0, besser.aus);
  assert.match(besser.aus, /Besser: erfunden\/stimme \d+/);
});

test("Befehl: was sich nicht prüfen lässt, wird genannt und gibt 2", () => {
  const r = befehl("gleich", "gleich", "kaputt", "--trotzdem");
  assert.equal(r.code, 2, r.aus);
  assert.match(r.aus, /NICHT GEPRÜFT: geheimnis – geschützt, das private Repo fehlt/);
  assert.match(r.aus, /NICHT GEPRÜFT: banjo\/stimme – Fassung (vorher|nachher): .*banjo/);
  assert.match(r.aus, /erfunden · stimme/, "die anderen Stücke werden trotzdem verglichen");
  const unbekannt = befehl("gleich", "streng", "daten", "--nur", "gibtsnicht");
  assert.equal(unbekannt.code, 2);
  assert.match(unbekannt.aus, /nicht prüfbar: --nur/);
});
