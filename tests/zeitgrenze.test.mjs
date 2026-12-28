// tools/zeitgrenze.mjs über tools/tests.mjs: eine Testdatei, deren Prozess nicht endet, wird rot und genannt, statt die Suite
// aufzuhalten. Die Attrappen liegen in einem Wegwerf-Ordner.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const TESTS = fileURLToPath(new URL("../tools/tests.mjs", import.meta.url));

/** tools/tests.mjs mit den Attrappen `{ Name: Inhalt }`. */
function lauf(t, attrappen, ...angaben) {
  const dir = mkdtempSync(join(tmpdir(), "vk-zeit-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const dateien = Object.entries(attrappen).map(([name, inhalt]) => {
    const datei = join(dir, `${name}.test.mjs`);
    writeFileSync(datei, `import { test } from "node:test";\n${inhalt}\n`);
    return datei;
  });
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;   // ein inneres node --test täte sonst nichts
  const p = spawn(process.execPath, [TESTS, ...angaben, ...dateien], { env });
  return new Promise((fertig) => {
    let aus = "";
    p.stdout.on("data", (d) => (aus += d));
    p.stderr.on("data", (d) => (aus += d));
    const uhr = setTimeout(() => p.kill("SIGTERM"), 90_000);
    p.on("close", (status) => { clearTimeout(uhr); fertig({ status, aus }); });
  });
}

test("Zeitgrenze je Datei: übrige Uhr, Endlosschleife und ein Kind an der Ausgabe werden rot und genannt", async (t) => {
  const seit = Date.now();
  const r = await lauf(t, {
    "uhr-bleibt": 'test("kurz", () => {}); setInterval(() => {}, 5);',
    schleife: 'test("fest", () => { for (;;); });',
    // erbt die Ausgabe: bliebe es am Leben, wartete der Testläufer auf sein Ende
    kind: 'import { spawn } from "node:child_process"; spawn("sleep", ["120"], { stdio: "inherit" }); setInterval(() => {}, 50);',
    gut: 'test("gut", () => {});',
  }, "--test-timeout=5000");   // die eigene Angabe geht vor und gilt auch je Datei
  assert.equal(r.status, 1, r.aus);
  for (const name of ["uhr-bleibt", "schleife", "kind"]) {
    assert.match(r.aus, new RegExp(`Zeitgrenze 5 s überschritten: .*${name}\\.test\\.mjs`));
    assert.match(r.aus, new RegExp(`✖ .*${name}\\.test\\.mjs`));
  }
  assert.doesNotMatch(r.aus, /überschritten: .*gut\.test\.mjs/);
  assert.ok(Date.now() - seit < 80_000, r.aus);
});

test("Zeitgrenze je Datei: gilt auch ohne Angabe", async (t) => {
  const r = await lauf(t, {
    waechter: 'import assert from "node:assert"; test("da", () => assert.ok(process.execArgv.some((a) => /^--import=.*\\/tools\\/zeitgrenze\\.mjs$/.test(a)), String(process.execArgv)));',
  });
  assert.equal(r.status, 0, r.aus);
});
