// Der Versionsstempel (tools/stempel.py) muss zum Inhalt passen, sonst sehen Browser nach einem Update alte Dateien.
import { test } from "node:test";
import assert from "node:assert";
import { spawnSync } from "node:child_process";

test("Versionsstempel ist aktuell", () => {
  const r = spawnSync("python3", ["tools/stempel.py", "--check"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
