#!/usr/bin/env node
/* Die Tests laufen lassen (Konzept „Schneller arbeiten“, Abschnitt 3.4):
 *   node tools/tests.mjs               die ganze Suite; steht am Rechner an (höchstens ein schwerer Lauf gleichzeitig)
 *   node tools/tests.mjs --schnell     alle Dateien außer den langsamen (LANGSAM unten), ohne zu warten; am Ende steht,
 *                                      welche ausgelassen sind
 *   node tools/tests.mjs <Dateien>     nur diese, ohne zu warten
 * Andere Angaben mit „--“ gehen an `node --test` (etwa --test-name-pattern=…), Umgebungsvariablen (VK_NUR, VK_DOCS,
 * VK_PASSWORT …) gelten wie bei `node --test` selbst. Rückgabewert ist der von `node --test`. */
import { readdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const WURZEL = fileURLToPath(new URL("..", import.meta.url));
const { sperreNehmen } = createRequire(import.meta.url)("./browser.cjs");

// Die Dateien, die --schnell auslässt: jede braucht allein mehrere Sekunden (rechnet Aufnahmen oder Filmteile durch). Hier,
// an einer Stelle; eine neue Datei läuft mit, bis sie hier steht.
const LANGSAM = [
  "trainer", "mundharmonika", "schnelle-noten", "stimmlage", "leise", "ueberlappung", "film-pruefen",
  "mikro-abbruch", "mikro-wiederverbinden",
  "zu-spaet", "zu-spaet-stille-nacht", "zu-spaet-ausgelassen-1", "zu-spaet-ausgelassen-2",
  "rhythmus", "rhythmus-pausen", "rhythmus-ohne", "zweiklang", "tonfuerton",
];

const angaben = process.argv.slice(2);
const schnell = angaben.includes("--schnell");
const weiter = angaben.filter((x) => x.startsWith("--") && x !== "--schnell");
const genannt = angaben.filter((x) => !x.startsWith("--"));
if (schnell && genannt.length) { console.error("Entweder --schnell oder Dateien nennen.\nAufruf: node tools/tests.mjs [--schnell | <Dateien>]"); process.exit(2); }

const alle = readdirSync(join(WURZEL, "tests")).filter((f) => f.endsWith(".test.mjs")).sort().map((f) => join(WURZEL, "tests", f));
const dateien = genannt.length ? genannt.map((f) => resolve(f))
  : schnell ? alle.filter((f) => !LANGSAM.some((name) => f === join(WURZEL, "tests", `${name}.test.mjs`)))
  : alle;
if (alle.every((f) => dateien.includes(f))) sperreNehmen("ganze Testsuite");

const kind = spawn(process.execPath, ["--test", ...weiter, ...dateien], { cwd: WURZEL, stdio: "inherit" });
// ein Abbruch soll den Testlauf mitnehmen, sonst liefe er ohne Sperre weiter
for (const zeichen of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(zeichen, () => kind.kill(zeichen));
kind.on("error", (e) => { console.error(e.message); process.exit(2); });
kind.on("exit", (code) => {
  const fehlt = alle.filter((f) => !dateien.includes(f)).map((f) => basename(f, ".test.mjs"));
  if (schnell) console.log(`--schnell hat ${fehlt.length} Dateien ausgelassen: ${fehlt.join(", ")}. Ganze Suite: node tools/tests.mjs`);
  process.exitCode = code ?? 1;
});
