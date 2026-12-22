// Notenzeichen des Notenlesetrainers (docs/js/notenzeichen.js, erzeugt von tools/notenzeichen.py aus LilyPond): das Modul ist wohlgeformt, gehört zur
// eingecheckten .ly-Datei und – wo LilyPond zur Verfügung steht – ist gleich der frischen Ausgabe des Werkzeugs (Konzept konzept/erledigt/notenlesen.md, Abschnitt 9).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { NOTENZEICHEN, QUELLE, EINHEIT, LILYPOND } from "../docs/js/notenzeichen.js";

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), "..");

test("das Modul hat Violin- und Bassschlüssel, ganze Note, Kreuz und B mit Pfad und Außenmaß", () => {
  assert.deepEqual(Object.keys(NOTENZEICHEN).sort(), ["bassschluessel", "be", "ganze", "kreuz", "schluessel"]);
  assert.equal(EINHEIT, 0.004); assert.match(LILYPOND, /^GNU LilyPond \d/);
  for (const [name, z] of Object.entries(NOTENZEICHEN)) {
    assert.match(z.d, /^M[-\d. ,MLHVCSZmlhvcsz]+$/, `${name}: Pfad`);
    assert.equal(z.box.length, 4, name); assert.ok(z.box.every(Number.isFinite), name);
    assert.ok(z.box[0] < z.box[2] && z.box[1] < z.box[3], `${name}: Außenmaß [links, unten, rechts, oben] mit y nach oben`);
  }
  const hoehe = (n) => (NOTENZEICHEN[n].box[3] - NOTENZEICHEN[n].box[1]) * EINHEIT;   // in Linienabständen
  assert.ok(hoehe("schluessel") > 6 && hoehe("schluessel") < 8, "der Schlüssel ist gut sieben Linienabstände hoch");
  assert.ok(hoehe("bassschluessel") > 2.8 && hoehe("bassschluessel") < 3.4, "der Bassschlüssel ist gut drei Linienabstände hoch");
  // Ursprung des Bassschlüssels auf der f-Linie: nach oben eine gute Linie, nach unten gut zwei, die zwei Punkte stehen rechts um die Linie
  assert.ok(NOTENZEICHEN.bassschluessel.box[3] * EINHEIT > 0.9 && NOTENZEICHEN.bassschluessel.box[3] * EINHEIT < 1.2 && NOTENZEICHEN.bassschluessel.box[1] * EINHEIT < -1.8);
  assert.ok(Math.abs(hoehe("ganze") - 1.09) < 0.1, "der Kopf der ganzen Note füllt etwa einen Zwischenraum");
  assert.ok(NOTENZEICHEN.ganze.box[0] === 0 && Math.abs(NOTENZEICHEN.ganze.box[1] + NOTENZEICHEN.ganze.box[3]) < 2, "Ursprung des Kopfes links in der Mitte");
  assert.ok(Math.abs(NOTENZEICHEN.kreuz.box[1] + NOTENZEICHEN.kreuz.box[3]) < 2, "das Kreuz ist um seine Mitte gezeichnet");
});

test("der Stempel im Modul gehört zur eingecheckten .ly-Datei", () => {
  const ly = readFileSync(join(WURZEL, "tools", "lilypond", "notenzeichen.ly"));
  assert.equal(QUELLE, createHash("sha256").update(ly).digest("hex").slice(0, 12), "tools/lilypond/notenzeichen.ly wurde geändert – `uv run --with lilypond python tools/notenzeichen.py` ausführen");
});

// Die frische Ausgabe von LilyPond: erst mit python3 (LilyPond im PATH oder als Paket), sonst über uv. Ohne LilyPond wird übersprungen (dann prüft es der nächste Rechner).
function pruefen() {
  const versuche = [["python3", ["tools/notenzeichen.py", "--pruefen"]], ["uv", ["run", "--with", "lilypond", "python", "tools/notenzeichen.py", "--pruefen"]]];
  for (const [befehl, args] of versuche) {
    const r = spawnSync(befehl, args, { cwd: WURZEL, encoding: "utf8", timeout: 240000 });
    if (r.error || r.status === 3) continue;                    // Programm fehlt oder kein LilyPond gefunden
    return { befehl, status: r.status, ausgabe: `${r.stdout || ""}${r.stderr || ""}` };
  }
  return null;
}
test("das Modul ist gleich der Ausgabe von tools/notenzeichen.py (LilyPond)", (t) => {
  const r = pruefen();
  if (!r) return t.skip("LilyPond nicht verfügbar (weder im PATH noch über uv)");
  assert.equal(r.status, 0, `${r.befehl}: ${r.ausgabe}`);
});
