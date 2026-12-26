// tools/schranke.py – in Wegwerf-Repos im temporären Ordner, mit Attrappen für tools/tests.mjs, die Layout-Prüfung,
// tools/lied.py und uv: Es wird nichts gebaut und kein Browser gestartet. Die Attrappen schreiben auf, was sie tun.
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { appendFileSync, chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const WURZEL = fileURLToPath(new URL("..", import.meta.url));
const FRIST = 90_000;   // je Aufruf: Hängeschutz, reichlich – unter der vollen Suite dauert ein Aufruf ein Vielfaches

const DATEIEN = {
  ".gitignore": "__pycache__/\n",
  "README.md": "# Probe\n",
  "TODO.md": "# TODO\n\nNächste Kennung: TD-3\n\n## Offen\n\n- [ ] TD-1 - eins\n\n## Erledigt\n\n- [x] TD-2 - zwei [2026-12-01] *(Chat)*\n",
  "besetzung.toml": "# Besetzung\n",
  "lied-2026/lied.toml": 'kennung = "lied"\n',
  "lied-2026/noten.ly": "c d e\n",
  "docs/index.html": '<link rel="stylesheet" href="style.css">\n<h1>Start</h1>\n<!-- stuecke:anfang -->\n<!-- stuecke:ende -->\n',
  "docs/viewer/index.html": '<link rel="stylesheet" href="../style.css">\n<script type="module" src="viewer.js"></script>\n',
  "docs/viewer/viewer.js": 'import { a } from "../js/a.js";\nconsole.log(a);\n',
  "docs/js/a.js": "export const a = 1;\n",
  "docs/js/erkennung.js": 'import { h } from "./helfer.js";\nexport const e = h;\n',
  "docs/js/helfer.js": "export const h = 1;\n",
  "docs/style.css": "body { margin: 0; }\n",
  "docs/songs/index.json": '{"stuecke": [{"id": "lied"}]}\n',
  "docs/songs/lied.json": '"c d e\\n"\n',
  "tools/vorlage/lied.toml": 'kennung = "vorlage"\n',
  // die „ganze Suite“: rot bei ROT in a.js; „WARTE <datei>“ hängt, damit ein Test mittendrin abbrechen kann
  "tests/rot.test.mjs": `import { test } from "node:test";
import assert from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
const a = readFileSync("docs/js/a.js", "utf8");
test("Attrappe: nichts Rotes", () => assert.ok(!a.includes("ROT")));
const warte = /WARTE (\\S+)/.exec(a);
if (warte) test("Attrappe: warten", async () => { writeFileSync(warte[1], process.pid + ""); await new Promise((f) => setTimeout(f, 20000)); });
`,
  "tests/geschuetzt.test.mjs": `import { test } from "node:test";
import { appendFileSync } from "node:fs";
test("Attrappe: Verlauf", () => appendFileSync(process.env.PROBE_LOG, "frisch\\n"));
`,
  "tools/tests.mjs": `import { appendFileSync, readdirSync } from "node:fs";
import { spawn } from "node:child_process";
const a = process.argv.slice(2), genannt = a.filter((x) => !x.startsWith("--"));
if (!genannt.length) appendFileSync(process.env.PROBE_LOG, "tests " + (a.includes("--schnell") ? "schnell" : "ganz") + "\\n");
const dateien = genannt.length ? genannt : readdirSync("tests").filter((f) => f.endsWith(".test.mjs")).map((f) => "tests/" + f);
const kind = spawn(process.execPath, ["--test", ...dateien], { stdio: "inherit" });
process.on("SIGTERM", () => kind.kill("SIGTERM"));
kind.on("exit", (code) => process.exit(code ?? 1));
`,
  "tools/layout-pruefen.cjs": `const fs = require("fs"), a = process.argv.slice(2);
if (a.includes("--liste")) console.log(process.env.PROBE_SEITEN ?? "index.html");
else {
  fs.appendFileSync(process.env.PROBE_LOG, "layout " + a[a.indexOf("--html") + 1] + "\\n");
  if (process.env.PROBE_LAYOUT === "1") console.log("MELDUNG  Startseite – 3 Flächen\\n           unter 44px: Knopf 40px\\n\\n1 Meldung(en)");
  if (process.env.PROBE_ZWEIT) console.log("\\nerst im zweiten Anlauf: Übung sopran (quer)");
  process.exit(Number(process.env.PROBE_LAYOUT || 0));
}
`,
  "tools/lied.py": `import json, os, pathlib, sys
w = pathlib.Path.cwd()
open(os.environ["PROBE_LOG"], "a").write("lied " + " ".join(sys.argv[1:]) + "\\n")
if "--docs" in sys.argv:
    sys.exit(0)
ordner = sorted(p.parent.name for p in w.glob("*/lied.toml")) if "--alle" in sys.argv else [a for a in sys.argv[1:] if not a.startswith("--")]
for o in ordner:
    noten = (w / o / "noten.ly").read_text()
    if "KAPUTT" in noten:
        sys.exit("Takt 1: passt nicht")
    (w / "docs" / "songs" / "lied.json").write_text(json.dumps(noten) + "\\n")
`,
  "tests/probestueck.py": `import os
open(os.environ["PROBE_LOG"], "a").write("probestueck\\n")
`,
};

// uv zum Schein: „uv run --with … python <Skript> …“ wird zu „python3 <Skript> …“
const UV = `#!/bin/sh
[ -n "$PROBE_KEIN_UV" ] && { echo "error: uv ist nicht da" >&2; exit 1; }
while [ "$1" != python ]; do shift; done
shift
[ "$1" = -c ] && exit 0
exec python3 "$@"
`;

const schreibe = (ordner, datei, inhalt) => { mkdirSync(dirname(join(ordner, datei)), { recursive: true }); writeFileSync(join(ordner, datei), inhalt); };
const lies = (ordner, datei) => readFileSync(join(ordner, datei), "utf8");
const neuerOrdner = (aufraeumen) => {
  const dir = mkdtempSync(join(tmpdir(), "vk-schranke-test-"));
  aufraeumen(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

function werkzeuge(dir) {
  const repo = join(dir, "repo"), origin = join(dir, "origin.git"), pages = join(dir, "pages"), log = join(dir, "laeufe.log");
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(VK_|GIT_|PROBE_)/.test(k) && k !== "NODE_TEST_CONTEXT"));
  Object.assign(env, {
    GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Probe", GIT_AUTHOR_EMAIL: "probe@example.invalid", GIT_COMMITTER_NAME: "Probe", GIT_COMMITTER_EMAIL: "probe@example.invalid",
    PATH: join(dir, "bin") + delimiter + process.env.PATH, PROBE_LOG: log, TMPDIR: join(dir, "tmp"),
  });
  const starte = (cmd, args, cwd = repo, mehr = {}) => {
    const p = spawn(cmd, args, { cwd, env: { ...env, ...mehr } });
    const ende = new Promise((fertig, fehler) => {
      let aus = "";
      p.stdout.on("data", (d) => (aus += d));
      p.stderr.on("data", (d) => (aus += d));
      p.on("error", fehler);
      const uhr = setTimeout(() => { p.kill("SIGKILL"); p.stdout.destroy(); p.stderr.destroy(); fertig({ status: null, aus: `${aus}\nZeitgrenze` }); }, FRIST);
      p.on("close", (status) => { clearTimeout(uhr); fertig({ status, aus }); });
    });
    return { p, ende };
  };
  const git = async (args, cwd = repo) => {
    const r = await starte("git", args, cwd).ende;
    assert.equal(r.status, 0, `git ${args.join(" ")}\n${r.aus}`);
    return r.aus.trim();
  };
  const w = {
    dir, repo, origin, pages, env, git, starte,
    lauf: (...args) => starte(...args).ende,
    /** Die Schranke in einem Worktree; `status` und `muster` müssen passen. Gibt die Ausgabe zurück. */
    async schranke(cwd, status, args = [], mehr = {}) {
      rmSync(log, { force: true });
      const r = await starte("python3", ["tools/schranke.py", ...args], cwd, mehr).ende;
      assert.equal(r.status, status, r.aus);
      return r.aus;
    },
    /** Was die Attrappen beim letzten Aufruf getan haben. */
    laeufe: () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : []),
    leeren: () => rmSync(log, { force: true }),
    async zweig(name, aendern) {
      const baum = join(dir, name);
      await git(["worktree", "add", "-q", baum, "-b", name, "main"]);
      await aendern(baum);
      await w.fest(baum, name);
      return baum;
    },
    async fest(baum, text = "weiter") {
      await git(["add", "-A"], baum);
      await git(["commit", "-qm", text], baum);
    },
    gemerkt: () => { try { return readdirSync(join(repo, ".git/schranke")).filter((f) => f.endsWith(".json")); } catch { return []; } },
  };
  return w;
}

let vorlage;
async function baueVorlage() {
  const w = werkzeuge(neuerOrdner(after));
  for (const [datei, inhalt] of Object.entries(DATEIEN)) schreibe(w.repo, datei, inhalt);
  for (const datei of ["tools/schranke.py", "tools/uebernehmen.py", "tools/stempel.py"]) copyFileSync(join(WURZEL, datei), join(w.repo, datei));
  schreibe(w.dir, "bin/uv", UV);
  chmodSync(join(w.dir, "bin/uv"), 0o755);
  mkdirSync(w.env.TMPDIR);
  await w.git(["init", "-q", "-b", "main"]);
  assert.equal((await w.lauf("python3", ["tools/stempel.py"])).status, 0);
  await w.git(["add", "-A"]);
  await w.git(["commit", "-qm", "Anfang"]);
  await w.git(["init", "-q", "--bare", "-b", "main", w.origin]);
  await w.git(["remote", "add", "origin", w.origin]);
  await w.git(["push", "-q", "-u", "origin", "main"]);
  return w.dir;
}
async function welt(t) {
  const dir = neuerOrdner((f) => t.after(f));
  cpSync(await (vorlage ||= baueVorlage()), dir, { recursive: true });
  const w = werkzeuge(dir);
  await w.git(["remote", "set-url", "origin", w.origin]);
  return w;
}

const stil = (o, px) => schreibe(o, "docs/style.css", `body { margin: ${px}px; }\n`);
const kennung = (aus) => /^ {2}Stand \w+.*Kennung (\w{12}):/m.exec(aus)[1];
/** Die Zeile einer Prüfung. */
const zeile = (aus, name) => aus.split("\n").find((z) => z.startsWith(`  ${name} `)) || "";

describe("schranke.py", { concurrency: true, timeout: 300_000 }, () => {
  test("der zweite Aufruf am selben Stand kommt aus dem Gemerkten; --neu prüft noch einmal", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("stil", (o) => stil(o, 4));
    const eins = await w.schranke(baum, 0);
    assert.deepEqual(w.laeufe(), ["tests ganz", "frisch", "layout index.html"]);
    assert.match(zeile(eins, "Tests"), /grün.*ganze Suite/);
    assert.match(zeile(eins, "Neubau"), /nicht nötig/);
    assert.match(eins, /Einstufung: klein – 1 Dateien, 1 Zeilen/);
    assert.match(eins, /Nicht geprüft: nichts/);

    // keine Zeitgrenze nach der Wanduhr: unter der vollen Suite braucht schon der Start des Aufrufs Sekunden
    const zwei = await w.schranke(baum, 0);
    assert.deepEqual(w.laeufe(), ["frisch"], "nur der Test über den Verlauf läuft noch");
    assert.match(zeile(zwei, "Tests"), /grün.*ganze Suite, gemerkt vom/);
    assert.match(zeile(zwei, "Layout"), /grün.*gemerkt vom/);
    assert.equal(kennung(zwei), kennung(eins));

    await w.schranke(baum, 0, ["--neu"]);
    assert.deepEqual(w.laeufe(), ["tests ganz", "frisch", "layout index.html"]);
    // in der Übernahme zählt nur der aktuelle Stempel, nicht bloß ein einheitlicher
    assert.match(zeile(await w.schranke(baum, 1, ["--uebernahme"]), "Stempel"), /ROT/);
  });

  test("schnelle Tests zählen nicht als ganze Suite; eine unbekannte Datei löst alles aus", async (t) => {
    const w = await welt(t);
    const anfang = await w.git(["rev-parse", "HEAD"]);
    schreibe(w.repo, "docs/js/a.js", "export const a = 2;\n");
    await w.fest(w.repo);
    const baum = await w.zweig("doku", (o) => {
      schreibe(o, "README.md", "# neu\n");
      schreibe(o, "konzept/x.md", "x\n");
      schreibe(o, "docs/handbuch/x.html", "<h1>x</h1>\n");
    });
    const eins = await w.schranke(baum, 0);
    assert.equal(w.laeufe()[0], "tests schnell");
    assert.match(zeile(eins, "Tests"), /nur die schnellen Tests/);
    // derselbe Inhalt, aber gegen einen älteren Stand: nun zählt a.js dazu, die schnellen reichen nicht
    const zwei = await w.schranke(baum, 0, ["--basis", anfang]);
    assert.equal(w.laeufe()[0], "tests ganz");
    assert.equal(kennung(zwei), kennung(eins));

    const fremd = await w.zweig("fremd", (o) => schreibe(o, "irgendwas.xyz", "x\n"));
    await w.schranke(fremd, 0);
    assert.equal(w.laeufe()[0], "tests ganz");
  });

  test("gebaut wird nur bei Noten; Erzeugtes muss zur Quelle passen; ohne uv nicht prüfbar", async (t) => {
    const w = await welt(t);
    const stilZweig = await w.zweig("stil", (o) => stil(o, 4));
    await w.schranke(stilZweig, 0);
    assert.ok(!w.laeufe().some((z) => /^lied|^probestueck/.test(z)), w.laeufe().join());

    const baum = await w.zweig("noten", (o) => schreibe(o, "lied-2026/noten.ly", "c d f\n"));
    const ohne = await w.schranke(baum, 2, [], { PROBE_KEIN_UV: "1" });
    assert.match(zeile(ohne, "Neubau"), /nicht prüfbar.*uv oder LilyPond fehlt/);
    const eins = await w.schranke(baum, 1);   // das nicht Prüfbare wurde nicht als grün gemerkt
    assert.match(zeile(eins, "Neubau"), /ROT/);
    assert.match(eins, /anders: docs\/songs\/lied\.json/);
    assert.ok(w.laeufe().includes("lied lied-2026 --pruefen --web"), w.laeufe().join());
    assert.match(eins, /Hinweis: lied-2026: Noten geändert, aber kein PDF/);

    schreibe(baum, "docs/songs/lied.json", '"c d f\\n"\n');
    await w.fest(baum);
    const zwei = await w.schranke(baum, 0);
    assert.match(zeile(zwei, "Neubau"), /grün.*lied-2026/);
    await w.schranke(baum, 0);
    assert.ok(!w.laeufe().some((z) => z.startsWith("lied")), "gemerkt");

    const alle = await w.zweig("besetzung", (o) => schreibe(o, "besetzung.toml", "# neu\n"));
    const drei = await w.schranke(alle, 0);
    assert.ok(w.laeufe().includes("lied --alle --web") && w.laeufe().includes("probestueck"), w.laeufe().join());
    assert.match(zeile(drei, "Neubau"), /alle Stücke, probestueck, vorlage/);
    assert.ok(w.laeufe().some((z) => z.startsWith("lied tools/vorlage --pruefen --web --docs")), w.laeufe().join());
  });

  test("uncommittete Änderungen: geprüft, aber nicht gemerkt", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("stil", (o) => stil(o, 4));
    await w.schranke(baum, 0);                     // am committeten Stand gemerkt …
    const vorher = w.gemerkt();
    stil(baum, 5);                                 // … das gilt für das Uncommittete nicht
    for (let i = 0; i < 2; i++) {
      const aus = await w.schranke(baum, 0);
      assert.match(aus, /uncommittete Änderungen.*gemerkt wird nichts/);
      assert.match(aus, /mit uncommitteten Änderungen/);
      assert.equal(w.laeufe()[0], "tests ganz");
    }
    assert.deepEqual(w.gemerkt(), vorher);
  });

  test("abgebrochen, beschädigt oder rot: nie grün aus dem Gemerkten", async (t) => {
    const w = await welt(t);
    const flagge = join(w.dir, "wartet");
    const baum = await w.zweig("haengt", (o) => schreibe(o, "docs/js/a.js", `export const a = 1; // WARTE ${flagge}\n`));
    const { p, ende } = w.starte("python3", ["tools/schranke.py"], baum);
    for (const bis = Date.now() + FRIST; !existsSync(flagge) || !readFileSync(flagge, "utf8");) {
      assert.ok(Date.now() < bis, "die Suite meldet sich nicht");
      await new Promise((f) => setTimeout(f, 20));
    }
    p.kill("SIGTERM");
    const ab = await ende;
    assert.equal(ab.status, 130, ab.aus);
    assert.match(ab.aus, /Abgebrochen – nichts gemerkt/);
    assert.deepEqual(w.gemerkt(), []);
    process.kill(Number(readFileSync(flagge, "utf8")), "SIGKILL");

    const rot = await w.zweig("rot", (o) => schreibe(o, "docs/js/a.js", "export const a = 1; // ROT\n"));
    const eins = await w.schranke(rot, 1);
    assert.match(eins, /✖ Attrappe: nichts Rotes[\s\S]*ganze Ausgabe: .*\.log/);
    assert.match(eins, /: ROT \(Tests\)/);
    assert.match(eins, /Einstufung: größer – eine Prüfung ist nicht grün/);
    const zwei = await w.schranke(rot, 1);
    assert.deepEqual(w.laeufe(), [], "rot kommt aus dem Gemerkten, auch der frische Test spart sich dann");
    assert.match(zeile(zwei, "Tests"), /ROT.*--neu prüft noch einmal/);
    assert.match(zwei, /✖ Attrappe/);

    const baum2 = await w.zweig("stil", (o) => stil(o, 4));
    await w.schranke(baum2, 0);
    const datei = join(w.repo, ".git/schranke", w.gemerkt().find((f) => lies(join(w.repo, ".git/schranke"), f).includes('"grün"')));
    const heil = readFileSync(datei, "utf8");
    for (const kaputt of [heil.slice(0, heil.length / 2), "", "null", "[]", heil.replace('"grün"', '"rot"'), heil.replace(/"summe": "\w+"/, '"summe": "0"')]) {
      writeFileSync(datei, kaputt);
      await w.schranke(baum2, 0);
      assert.equal(w.laeufe()[0], "tests ganz", `beschädigt: ${kaputt.slice(0, 40)}`);
    }
  });

  test("die Layout-Prüfung: nur berührte Seiten, fehlt der Browser: nicht prüfbar, Meldungen: rot", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("stil", (o) => stil(o, 4));
    const ohne = await w.schranke(baum, 2, [], { PROBE_LAYOUT: "2" });
    assert.match(zeile(ohne, "Layout"), /nicht prüfbar.*Browser/);
    assert.match(ohne, /nicht vollständig prüfbar/);
    const rot = await w.schranke(baum, 1, [], { PROBE_LAYOUT: "1", PROBE_SEITEN: "index.html\nviewer/index.html" });
    assert.ok(w.laeufe().includes("layout index.html,viewer/index.html"), w.laeufe().join());
    assert.match(rot, /unter 44px: Knopf 40px/);
    // eine abgelaufene Wartezeit, die erst beim zweiten Mal gelang: grün, aber genannt – auch aus dem Gemerkten
    const zweit = await w.zweig("zweit", (o) => stil(o, 6));
    for (const aus of [await w.schranke(zweit, 0, [], { PROBE_ZWEIT: "1" }), await w.schranke(zweit, 0)]) {
      assert.match(zeile(aus, "Layout"), /grün.*erst im zweiten Anlauf: Übung sopran \(quer\)/);
      assert.match(aus, /Layout grün \(.*erst im zweiten Anlauf/);
    }
  });

  test("ein gleichzeitig gemerktes Rot überschreibt kein Grün", async (t) => {
    const w = await welt(t);
    const py = `
import sys, time; sys.path.insert(0, "tools"); import schranke
teil = lambda s: {"tests-ganz": {"status": s, "zeit": time.time(), "zeilen": [], "log": ""}}
seit = time.time()
schranke.merken("k", teil("rot"), seit)
schranke.merken("k", teil("grün"), seit)          # der gleichzeitige Lauf, der vor dem Rot begonnen hat
print(schranke.gemerkt("k")["tests-ganz"]["status"])
schranke.merken("k", teil("grün"), time.time())   # ein später begonnener (--neu) darf
print(schranke.gemerkt("k")["tests-ganz"]["status"])`;
    const r = await w.lauf("python3", ["-c", py]);
    assert.equal(r.aus, "rot\ngrün\n");
  });

  test("Kennung: gleich nach Stempeln und Abhaken, anders bei jeder anderen Änderung", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("stil", (o) => stil(o, 4));
    const vorher = kennung(await w.schranke(baum, 0));
    assert.equal((await w.lauf("python3", ["tools/stempel.py"], baum)).status, 0);
    schreibe(baum, "TODO.md", lies(baum, "TODO.md").replace("eins", "eins, anders"));
    await w.fest(baum);
    const nachher = await w.schranke(baum, 1, ["--basis", "HEAD~1"]);   // der Zweig darf TODO.md nicht ändern …
    assert.match(zeile(nachher, "TODO.md"), /ROT.*ändert TODO\.md/);
    assert.equal(kennung(nachher), vorher, "… die Kennung bleibt trotzdem");
    for (const [datei, inhalt] of [["docs/viewer/index.html", "<h1>neu</h1>\n"], ["README.md", "# neu\n"], ["docs/js/a.js", "export const a = 3;\n"]]) {
      appendFileSync(join(baum, datei), inhalt);
      await w.fest(baum, datei);
      assert.notEqual(kennung(await w.schranke(baum, 1)), vorher, datei);
    }
  });

  test("frisch: halb gestempelt, TODO.md, Konflikt mit main; nur Stempel-Konflikte zählen nicht", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("kopf", (o) => schreibe(o, "docs/index.html", lies(o, "docs/index.html").replace("Start", "Kopf")
      .replace(/(style\.css)\?v=\w+/, "$1?v=00000000")));
    // main: neu gestempelt (Konflikt nur aus Stempeln) …
    stil(w.repo, 2);
    assert.equal((await w.lauf("python3", ["tools/stempel.py"])).status, 0);
    await w.fest(w.repo);
    const eins = await w.schranke(baum, 1);
    assert.match(zeile(eins, "Stempel"), /ROT/);
    assert.match(zeile(eins, "Übernahme"), /grün/);
    // … und dann echt
    schreibe(w.repo, "docs/index.html", lies(w.repo, "docs/index.html").replace("Start", "Anders"));
    await w.fest(w.repo);
    const zwei = await w.schranke(baum, 1);
    assert.match(zeile(zwei, "Übernahme"), /ROT.*Konflikt/);
    assert.match(zwei, /docs\/index\.html/);
  });

  test("Form von TODO.md", async (t) => {
    const w = await welt(t);
    const weg = await w.zweig("weg", (o) => rmSync(join(o, "TODO.md")));
    assert.match(zeile(await w.schranke(weg, 1), "TODO.md"), /ROT.*der Zweig ändert TODO\.md/);
    const py = `
import sys; sys.path.insert(0, "tools"); import schranke
gut = open("TODO.md", encoding="utf-8").read()
assert schranke.todo_fehler(gut) == [], schranke.todo_fehler(gut)
for alt, neu, muster in [
    ("Kennung: TD-3", "Kennung: TD-2", "schon vergeben"), ("Nächste Kennung: TD-3", "", "fehlt"),
    ("- [ ] TD-1 - eins", "- TD-1 - eins", "nicht „- [ ]"), ("- [ ] TD-1", "- [ ] TD-2", "steht schon"),
    ("[2026-12-01]", "", "ohne Datum"), ("- [ ] TD-1 - eins", "- [ ] TD-1 - eins\\n* lose", "nicht „- [ ]")]:
    f = schranke.todo_fehler(gut.replace(alt, neu))
    assert any(muster in x for x in f), (neu, f)
assert schranke.todo_fehler(gut.replace("- [x] TD-2 - zwei [2026-12-01]", "- [x] TD-2 - zwei\\n  weiter [2026-12-01]")) == []
print("ok")`;
    const r = await w.lauf("python3", ["-c", py]);
    assert.equal(r.aus, "ok\n");
  });

  test("Einstufung an den Grenzen", async (t) => {
    const w = await welt(t);
    const py = `
import sys; sys.path.insert(0, "tools"); import schranke
from schranke import Aenderung as A
def z(n, x="a"): return "".join(f"{x}{i}\\n" for i in range(n)).encode()
def m(pfad="docs/style.css", zeilen=1, art="M", **k): return A(pfad, art, z(zeilen, "a"), z(zeilen, "b"), **k)
g = schranke.eingebunden()
assert "docs/js/helfer.js" in g and "docs/js/a.js" not in g, g
def klasse(liste, gruen=True): return schranke.einstufen(liste, g, gruen)
def klein(*liste): assert klasse(liste)[0] == "klein", klasse(liste)
def gross(*liste, gruen=True): assert klasse(liste, gruen)[0] == "größer", ([x.pfad for x in liste], klasse(liste, gruen))
klein(m(zeilen=40)); gross(m(zeilen=41)); klein(m(zeilen=20), m("README.md", 20)); gross(m(zeilen=20), m("README.md", 21))
klein(*[m(f"f{i}.css") for i in range(5)]); gross(*[m(f"f{i}.css") for i in range(6)])
# Stempel zählen nicht
klein(A("docs/a.html", "M", b'<script src="a.js?v=00000000"></script>\\n' * 60 + b"x\\n", b'<script src="a.js?v=11111111"></script>\\n' * 60 + b"y\\n"))
gross(); gross(m(), gruen=False)
for art in "ADRT": gross(m(art=art))
gross(m(modus=True)); gross(A("docs/b.jpg", "M", b"a\\0", b"b\\0")); gross(A("docs/b.css", "M", b"a", b"\\xff"))
for pfad in ["tools/x.py", ".claude/skills/a/SKILL.md", "film/a.mjs", "docs/js/erkennung.js", "docs/js/bewertung.js", "docs/js/schutz.js",
             "docs/js/helfer.js", "lied-2026/noten.ly", "lied-2026/lied.toml", "besetzung.toml", "docs/songs/lied.json", "docs/noten/a.pdf",
             "docs/viewer/svg/lied-1.svg", "docs/viewer/lied-schuettelei.html", "lied-2026/pdf/a.pdf", "tests/probestueck/noten.ly"]:
    gross(m(pfad))
def test(alt, neu): return A("tests/a.test.mjs", "M", alt, neu)
klein(test(b"a\\nb\\n", b"a\\nneu\\nb\\n"))
gross(test(b"a\\nb\\n", b"a\\nc\\n")); gross(test(b"a\\nb\\n", b"a\\n")); gross(test(b"a\\n", b"a\\ntest.skip()\\n"))
print("ok")`;
    const r = await w.lauf("python3", ["-c", py]);
    assert.equal(r.aus, "ok\n");
  });

  test("die Übernahme nimmt das Ergebnis des Zweigs; hat sich main bewegt, läuft die Suite noch einmal", async (t) => {
    const w = await welt(t);
    const pages = { VK_PAGES: pathToFileURL(w.pages).href + "/", VK_PAGES_FRIST: "0.2", VK_PAGES_PAUSE: "0.05" };
    const a = await w.zweig("stil", (o) => stil(o, 4));
    await w.schranke(a, 0);
    w.leeren();
    const r = await w.lauf("python3", ["tools/uebernehmen.py", "stil", "--erledigt", "TD-1", "eins, fertig"], w.repo, pages);
    assert.equal(r.status, 5, r.aus);   // Pages gibt es hier nicht
    assert.deepEqual(w.laeufe(), ["frisch"], `nur der frische Test: ${r.aus}`);
    assert.match(r.aus, /Tests +grün.*ganze Suite, gemerkt vom/);
    assert.match(r.aus, /Layout +grün.*gemerkt vom/);
    assert.match(r.aus, /Prüfung: grün, Einstufung des Zweigs: klein – 1 Dateien, 1 Zeilen/);
    assert.equal(await w.git(["rev-parse", "main"], w.origin), await w.git(["rev-parse", "main"]));

    const b = await w.zweig("modul", (o) => schreibe(o, "docs/js/a.js", "export const a = 5;\n"));
    await w.schranke(b, 0);
    stil(w.repo, 7);                                  // main bewegt sich nach der Prüfung des Zweigs
    assert.equal((await w.lauf("python3", ["tools/stempel.py"])).status, 0);
    await w.fest(w.repo);
    w.leeren();
    const zwei = await w.lauf("python3", ["tools/uebernehmen.py", "modul"], w.repo, pages);
    assert.equal(zwei.status, 5, zwei.aus);
    assert.equal(w.laeufe()[0], "tests ganz", zwei.aus);
  });

  test("nicht prüfbar hält die Übernahme an, außer mit dem Schalter; Rotes nie", async (t) => {
    const w = await welt(t);
    await w.zweig("stil", (o) => stil(o, 4));
    const vorher = await w.git(["rev-parse", "main"]);
    const mehr = { PROBE_LAYOUT: "2", VK_PAGES: pathToFileURL(w.pages).href + "/", VK_PAGES_FRIST: "0.2", VK_PAGES_PAUSE: "0.05" };
    const halt = await w.lauf("python3", ["tools/uebernehmen.py", "stil"], w.repo, mehr);
    assert.equal(halt.status, 3, halt.aus);
    assert.match(halt.aus, /Prüfung: nicht prüfbar[\s\S]*--trotz-nicht-pruefbar/);
    assert.equal(await w.git(["rev-parse", "main"], w.origin), vorher);

    await w.zweig("rot", (o) => schreibe(o, "docs/js/a.js", "export const a = 1; // ROT\n"));
    const rot = await w.lauf("python3", ["tools/uebernehmen.py", "rot", "--trotz-nicht-pruefbar"], w.repo, mehr);
    assert.equal(rot.status, 3, rot.aus);
    assert.match(rot.aus, /Prüfung: ROT \(Tests\)/);
    assert.equal(await w.git(["rev-parse", "main"], w.origin), vorher);

    // bringt der Zweig eine Schranke mit, die gar nicht läuft, hilft auch der Schalter nicht
    await w.zweig("kaputt", (o) => schreibe(o, "tools/schranke.py", "raise SystemExit(2)\n"));
    const kaputt = await w.lauf("python3", ["tools/uebernehmen.py", "kaputt", "--trotz-nicht-pruefbar"], w.repo, mehr);
    assert.equal(kaputt.status, 3, kaputt.aus);
    assert.match(kaputt.aus, /die Schranke lief nicht durch/);
    assert.equal(await w.git(["rev-parse", "main"], w.origin), vorher);

    const durch = await w.lauf("python3", ["tools/uebernehmen.py", "stil", "--trotz-nicht-pruefbar"], w.repo, mehr);
    assert.equal(durch.status, 5, durch.aus);
    assert.match(durch.aus, /NICHT VOLLSTÄNDIG geprüft/);
    assert.notEqual(await w.git(["rev-parse", "main"], w.origin), vorher);
  });
});
