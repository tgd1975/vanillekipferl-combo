// Der Versionsstempel (tools/stempel.py): auf `main` muss er zum Inhalt passen, sonst sehen Browser nach einem Update alte
// Dateien. Ein Zweig trägt keine Stempel-Änderung (gestempelt wird bei der Übernahme, tools/uebernehmen.py) – dort und in
// einer Kopie ohne .git muss er nur in sich stimmen. VK_STEMPEL=streng verlangt den aktuellen Stempel überall.
import { test } from "node:test";
import assert from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const WURZEL = fileURLToPath(new URL("..", import.meta.url));
// ohne eigenes .git nicht nach oben suchen: eine Kopie in einem fremden Repo ist kein Zweig davon
const aufMain = existsSync(join(WURZEL, ".git")) &&
  spawnSync("git", ["symbolic-ref", "-q", "HEAD"], { cwd: WURZEL, encoding: "utf8" }).stdout.trim() === "refs/heads/main";
const streng = process.env.VK_STEMPEL === "streng" || aufMain;

test(streng ? "Versionsstempel ist aktuell" : "Versionsstempel ist in sich stimmig (Zweig)", () => {
  const r = spawnSync("python3", ["tools/stempel.py", streng ? "--check" : "--konsistent"], { cwd: WURZEL, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
