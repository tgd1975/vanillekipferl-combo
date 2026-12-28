// tools/trainer-vergleich.mjs mit erfundenen Noten: was als schlechter, besser oder nur anders zählt, die Rückgaben 0/1/2 und
// dass ein Stück, das nicht geprüft werden kann, genannt wird. Die Fassungen sind hier Ordner: eine Kopie von docs/js, an
// der eine Grenze verstellt ist.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { aufraeumen } from "../tools/trainer-vergleich.mjs";
import { EINSTELLUNGEN, abschnitte, abstand, faelleFuer, vergleiche } from "../tools/trainer-vergleich-kern.mjs";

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
    // richtig und im Originaltempo gespielt wird jede Stelle – nicht nur, was der Reihe nach bei „rein“ landet
    const rein = f.filter((x) => x.art === "rein" && x.faktor === 1).sort((a, b) => a.von - b.von);
    assert.equal(rein[0].von, 0);
    rein.forEach((x, i) => assert.equal(x.bis, rein[i + 1]?.von ?? 40));
  }
});

/* Womit docs/viewer/viewer.js den Analysator einstellt: {Name: Funktion}. Gelesen werden die Zuweisungen dort, gleich ob der
 * Analysator direkt angelegt wird oder ein Objekt mit den Einstellungen an eine Zwischenschicht geht (erkennung.neu({…})). */
function klammer(text, ab) {   // von der öffnenden Klammer bei `ab` bis zu ihrem Ende
  for (let i = ab, tief = 0; i < text.length; i++) {
    if ("({[".includes(text[i])) tief++;
    else if (")}]".includes(text[i]) && !--tief) return text.slice(ab + 1, i);
  }
  return "";
}

function einstellungenDerSeite(viewer, kern = "") {
  const gefunden = new Map(), funktion = (wert) => wert?.match(/^\s*([A-Za-z_]\w*)\(/)?.[1] ?? null;
  const code = (text) => text.replace(/\/\/[^\n]*/g, "");
  viewer = code(viewer);
  for (const m of viewer.matchAll(/V\.ana\s*=\s*(?:new\s+Analysator|[\w.]+)\(\s*(?=\{)/g)) {
    const teile = [""];
    let tief = 0;
    for (const z of klammer(viewer, m.index + m[0].length)) {
      if ("({[".includes(z)) tief++; else if (")}]".includes(z)) tief--;
      if (z === "," && !tief) teile.push(""); else teile[teile.length - 1] += z;
    }
    for (const t of teile.map((t) => t.trim()).filter(Boolean)) {
      const [, name, wert] = t.match(/^(\w+)\s*(?::\s*([^]*))?$/) || [null, t];
      // derselbe Spread ein zweites Mal ginge in der Map unter; so bleibt er sichtbar
      gefunden.set(name.startsWith("...") && gefunden.has(name) ? `${name} (noch einmal)` : name, funktion(wert));
    }
  }
  for (const m of viewer.matchAll(/V\.ana\.(\w+)\s*=(?!=)\s*([^\n]*)/g)) gefunden.set(m[1], funktion(m[2]));
  for (const m of viewer.matchAll(/V\.ana\.set(\w)(\w*)\(/g)) gefunden.set(m[1].toLowerCase() + m[2], null);
  // eine Zwischenschicht darf selbst nichts dazustellen, was hier niemand kennt
  const anlegen = code(kern).match(/function anlegen\([^]*?\)\s*\{/);
  if (anlegen) {
    const rumpf = klammer(code(kern), anlegen.index + anlegen[0].length - 1);
    for (const m of rumpf.matchAll(/\ba\.(?:set(\w)(\w*)\(|(\w+)\s*=(?!=))/g)) {
      const name = m[3] ?? m[1].toLowerCase() + m[2];
      if (!gefunden.has(name)) gefunden.set(name, null);
    }
  }
  gefunden.delete("sr");
  return Object.fromEntries(gefunden);
}

/* Die eine Ausnahme: „Ton für Ton“ wird nicht mit bewerte() gewertet, der Vergleich prüft nur gewertete Aufnahmen. In den
 * gewerteten Schritten und beim freien Üben liefert optionen() null, der Spread stellt dort also nichts um (Beleg:
 * tests/tonfuerton-seite.test.mjs, „die Erkennung hört nur in diesem Schritt anders und wird beim Verlassen zurückgestellt“).
 * Ausgenommen ist genau dieser Eintrag, wörtlich und einmal. */
const OHNE_WERTUNG = "...tft.optionen(e.noise || 0.002)";

test("Einstellungen: der Vergleich stellt den Analysator so ein wie die Übungsseite", () => {
  const lies = (p) => (existsSync(join(WURZEL, p)) ? readFileSync(join(WURZEL, p), "utf8") : "");
  const seite = einstellungenDerSeite(lies("docs/viewer/viewer.js"), lies("docs/js/erkenner-kern.js"));
  assert.ok(seite.range, "wie docs/viewer/viewer.js den Analysator anlegt, erkennt der Test nicht mehr – einstellungenDerSeite nachziehen");
  const { noise, [OHNE_WERTUNG]: _tonFuerTon, ...rest } = seite;
  assert.equal(noise, null, "das Grundrauschen aus dem Mikro-Check (setNoise bzw. noise)");
  assert.deepEqual(rest, EINSTELLUNGEN, "die Seite stellt anders ein als tools/trainer-vergleich-kern.mjs (EINSTELLUNGEN)");
});

test("Zwischenspeicher: aufgeräumt werden nur die eigenen, alten Einträge", () => {
  const cache = mkdtempSync(join(tmpdir(), "vk-vergleich-cache-"));
  const alt = new Date(Date.now() - 40 * 86400e3), eigen = "0123456789abcdef01234567";
  for (const name of [eigen, "Fotos", `${eigen}-kopie`]) { mkdirSync(join(cache, name)); utimesSync(join(cache, name), alt, alt); }
  mkdirSync(join(cache, "f".repeat(24)));
  aufraeumen(cache);
  assert.deepEqual(readdirSync(cache).sort(), [`${eigen}-kopie`, "Fotos", "f".repeat(24)].sort());
  rmSync(cache, { recursive: true, force: true });
});

test("Sperre: wer noch wartet, lässt sich abbrechen und räumt dabei auf", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "vk-vergleich-sperre-")), datei = join(ordner, "sperre"), rest = join(ordner, "aufgeraeumt");
  const halter = spawn("flock", [datei, "sleep", "30"], { stdio: "ignore", detached: true });
  try {
    while (spawnSync("flock", ["--nonblock", datei, "true"]).status === 0) await new Promise((r) => setTimeout(r, 20));
    const kind = spawn(process.execPath, ["-e", `
      const { sperreAbwarten } = require(${JSON.stringify(join(WURZEL, "tools", "browser.cjs"))});
      process.on("exit", () => require("fs").writeFileSync(${JSON.stringify(rest)}, "ja"));
      process.on("SIGTERM", () => process.exit(2));
      sperreAbwarten("Test", ${JSON.stringify(datei)}).then(() => process.exit(0));`], { stdio: ["ignore", "ignore", "pipe"] });
    const code = await new Promise((fertig) => {
      kind.stderr.on("data", (d) => { if (/wartet auf/.test(d)) kind.kill("SIGTERM"); });
      setTimeout(() => kind.kill("SIGKILL"), 10000).unref();
      kind.on("exit", fertig);
    });
    assert.equal(code, 2);
    assert.ok(existsSync(rest));
  } finally {
    process.kill(-halter.pid, "SIGKILL");
    rmSync(ordner, { recursive: true, force: true });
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
  lege("zwei", { "erfunden.json": { ...stueck, parts: [...stueck.parts, { ...stueck.parts[0], id: "gitarre", name: "Gitarre", kind: "fretted" }] } });
  lege("kaputt", { "erfunden.json": stueck, "banjo.json": { ...stueck, id: "banjo", parts: [{ ...stueck.parts[0], kind: "banjo" }] },
    "index.json": { stuecke: [{ id: "geheimnis", protected: true }] } });
  for (const name of ["gleich", "streng", "kurz", "defekt"]) cpSync(join(WURZEL, "docs", "js"), join(tmp, name, "docs", "js"), { recursive: true });
  const verstellt = (name, suche, ersatz) => {
    const datei = join(tmp, name, "docs", "js", "bewertung.js"), text = readFileSync(datei, "utf8"), neu = text.replace(suche, ersatz);
    assert.notEqual(neu, text, `bewertung.js sieht anders aus als erwartet (Fassung ${name})`);
    writeFileSync(datei, neu);
  };
  verstellt("streng", /(voice:\s*\{ inTime: )[\d.]+/, "$10.001");   // „im Takt“ gibt es so gut wie nicht mehr
  verstellt("kurz", "if (n.x || n.t < from - 1e-6", "if (n.x || n.t > 0.9 || n.t < from - 1e-6");   // wertet nur die ersten vier Noten
  verstellt("defekt", "export function zielNoten", "export function zielNoten(");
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

test("Befehl: Noten, die die neue Fassung nicht mehr wertet, sind schlechter", () => {
  const r = befehl("gleich", "kurz");
  assert.equal(r.code, 1, r.aus);
  assert.match(r.aus, /erfunden · stimme \(8 Noten\)/);
  assert.match(r.aus, /schlechter \(4\):\n {4}Takt 2, \S+ \(t 1\): ok → nicht bewertet/);
  assert.equal(befehl("kurz", "gleich").code, 0, "mehr Noten zu werten ist nicht schlechter");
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
  const stimme = befehl("gleich", "gleich", "zwei", "--trotzdem", "--stimme", "stime");
  assert.equal(stimme.code, 2, stimme.aus);
  assert.match(stimme.aus, /nicht prüfbar: --stimme: „stime“ gibt es nicht \(gitarre, stimme\)/);
  const defekt = befehl("gleich", "defekt");
  assert.equal(defekt.code, 2, defekt.aus);
  assert.match(defekt.aus, /nicht prüfbar: Fassung nachher lädt nicht/);
  assert.match(befehl("defekt", "gleich").aus, /Fassung vorher lädt nicht/);
});

test("Befehl: eine Stimme ohne einen Fall wird genannt und nicht mitgezählt", () => {
  const r = befehl("gleich", "gleich", "zwei", "--trotzdem", "--faelle", "klingend");
  assert.equal(r.code, 0, r.aus);
  assert.match(r.aus, /Abdeckung: 1 Stück, 1 Stimme, /);
  assert.match(r.aus, /Nicht geprüft: erfunden\/stimme \(kein Fall für diese Stimme\)/);
});
