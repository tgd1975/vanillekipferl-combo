// tools/uebernehmen.py und der Stempel-Test in Zweigen – nur in Wegwerf-Repos im temporären Ordner: `origin` ist ein
// lokales bare-Repo, „Pages“ ein Ordner, den dessen post-receive-Hook füllt, die Suite eine Attrappe (dazu der echte
// Stempel-Test). Nie das echte origin, nie das echte Pages.
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { appendFileSync, chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const WURZEL = fileURLToPath(new URL("..", import.meta.url));

const DATEIEN = {
  ".gitignore": "__pycache__/\nfilm/build/\n",
  "TODO.md": "# TODO\n",
  "docs/index.html": '<link rel="stylesheet" href="style.css">\n<script src="js/a.js"></script>\n<h1>Start</h1>\n',
  "docs/viewer/index.html": '<link rel="stylesheet" href="../style.css">\n<script type="module" src="viewer.js"></script>\n<h1>Viewer</h1>\n',
  "docs/viewer/viewer.js": 'import { a } from "../js/a.js";\nconsole.log(a);\n',
  "docs/js/a.js": "export const a = 1;\n",
  "docs/style.css": "body { margin: 0; }\n",
  "tests/rot.test.mjs": `import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
test("Attrappe: nichts Rotes", () => assert.ok(!readFileSync("docs/js/a.js", "utf8").includes("ROT")));
`,
};

function schreibe(ordner, datei, inhalt) {
  mkdirSync(dirname(join(ordner, datei)), { recursive: true });
  writeFileSync(join(ordner, datei), inhalt);
}

const lies = (ordner, datei) => readFileSync(join(ordner, datei), "utf8");

function ersetze(ordner, datei, alt, neu) {
  const text = lies(ordner, datei);
  assert.ok(text.includes(alt), `${datei} enthält nicht: ${alt}`);
  schreibe(ordner, datei, text.replace(alt, neu));
}

function neuerOrdner(aufraeumen) {
  const dir = mkdtempSync(join(tmpdir(), "vk-ueb-test-"));
  aufraeumen(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** Die Werkzeuge zu einem Wegwerf-Ordner mit `repo`, `origin.git` und `pages`. */
function werkzeuge(dir) {
  const repo = join(dir, "repo"), origin = join(dir, "origin.git"), pages = join(dir, "pages");
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(VK_|GIT_)/.test(k) && k !== "NODE_TEST_CONTEXT"));
  Object.assign(env, {
    GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Probe", GIT_AUTHOR_EMAIL: "probe@example.invalid", GIT_COMMITTER_NAME: "Probe", GIT_COMMITTER_EMAIL: "probe@example.invalid",
    VK_PAGES: pathToFileURL(pages).href + "/", VK_PAGES_FRIST: "5", VK_PAGES_PAUSE: "0.1",
  });

  const lauf = (cmd, args, cwd = repo, mehr = {}) => new Promise((fertig, fehler) => {
    const p = spawn(cmd, args, { cwd, env: { ...env, ...mehr } });
    let aus = "";
    p.stdout.on("data", (d) => (aus += d));
    p.stderr.on("data", (d) => (aus += d));
    p.on("error", fehler);
    p.on("close", (status) => fertig({ status, aus }));
  });
  const gut = async (cmd, args, cwd) => {
    const r = await lauf(cmd, args, cwd);
    assert.equal(r.status, 0, `${cmd} ${args.join(" ")}\n${r.aus}`);
    return r.aus.trim();
  };
  const w = {
    dir, repo, origin, pages, env, lauf,
    git: (args, cwd = repo) => gut("git", args, cwd),
    stempeln: (cwd = repo) => gut("python3", ["tools/stempel.py"], cwd),
    uebernehmen: (...args) => lauf("python3", ["tools/uebernehmen.py", ...args]),
    stempeltest: (cwd, mehr) => lauf("node", ["--test", "tests/stempel.test.mjs"], cwd, mehr),
    kopf: (ref = "HEAD", cwd = repo) => gut("git", ["rev-parse", ref], cwd),
    aufOrigin: () => gut("git", ["rev-parse", "main"], origin),
    hook(ordner, name, skript) {
      schreibe(ordner, `hooks/${name}`, `#!/bin/sh\n${skript}\n`);
      chmodSync(join(ordner, "hooks", name), 0o755);
    },
    /** Worktree neben dem Repo, Änderungen machen, committen. */
    async zweig(name, aendern) {
      const baum = join(dir, name);
      await w.git(["worktree", "add", "-q", baum, "-b", name, "main"]);
      await aendern(baum);
      await w.git(["add", "-A"], baum);
      await w.git(["commit", "-qm", name], baum);
      return baum;
    },
    /** Ein Commit direkt auf main, gestempelt und gepusht. */
    async direkt(aendern) {
      await aendern(repo);
      await w.stempeln();
      await w.git(["commit", "-qam", "direkt"]);
      await w.git(["push", "-q", "origin", "main"]);
    },
    gibtZweig: async (name) => (await lauf("git", ["show-ref", "--verify", "-q", `refs/heads/${name}`])).status === 0,
    stimmt: async () => gut("python3", ["tools/stempel.py", "--check"]),
    ausgeliefert: () => /\?v=([0-9a-f]{8})/.exec(lies(pages, "viewer/index.html"))[1],
  };

  return w;
}

// Repo und origin entstehen einmal; jeder Test bekommt seine Kopie davon (die Tests laufen gleichzeitig)
let vorlage;
async function baueVorlage() {
  const w = werkzeuge(neuerOrdner(after));
  for (const [datei, inhalt] of Object.entries(DATEIEN)) schreibe(w.repo, datei, inhalt);
  for (const datei of ["tools/uebernehmen.py", "tools/stempel.py", "tests/stempel.test.mjs"]) {
    mkdirSync(dirname(join(w.repo, datei)), { recursive: true });
    copyFileSync(join(WURZEL, datei), join(w.repo, datei));
  }
  await w.git(["init", "-q", "-b", "main"]);
  await w.stempeln();
  await w.git(["add", "-A"]);
  await w.git(["commit", "-qm", "Anfang"]);
  await w.git(["init", "-q", "--bare", "-b", "main", w.origin]);
  await w.git(["remote", "add", "origin", w.origin]);
  await w.git(["push", "-q", "-u", "origin", "main"]);
  return w.dir;
}

/** Ein Wegwerf-Repo mit `origin` und „Pages“. */
async function welt(t) {
  const dir = neuerOrdner((f) => t.after(f));
  cpSync(await (vorlage ||= baueVorlage()), dir, { recursive: true });
  const w = werkzeuge(dir);
  await w.git(["remote", "set-url", "origin", w.origin]);
  w.hook(w.origin, "post-receive", `mkdir -p '${w.pages}/viewer' && git show main:docs/viewer/index.html > '${w.pages}/viewer/index.html'`);
  // wie nach der letzten Veröffentlichung: Pages trägt schon den Stand von main
  schreibe(w.pages, "viewer/index.html", lies(w.repo, "docs/viewer/index.html"));
  return w;
}

const stil = (ordner, px) => schreibe(ordner, "docs/style.css", `body { margin: ${px}px; }\n`);

describe("uebernehmen.py", { concurrency: true, timeout: 60_000 }, () => {
  test("zwei Zweige mit docs/ nacheinander ohne Konflikt und ohne Stempel im Zweig", async (t) => {
    const w = await welt(t);
    const a = await w.zweig("stil", (o) => stil(o, 4));
    // neue Zeile direkt neben einem gestempelten Verweis: für git ein Konflikt, sobald main neu gestempelt ist
    const b = await w.zweig("modul", (o) => {
      schreibe(o, "docs/js/b.js", "export const b = 2;\n");
      ersetze(o, "docs/viewer/viewer.js", "console.log", 'import { b } from "../js/b.js";\nconsole.log(b);\nconsole.log');
    });
    for (const baum of [a, b]) {
      assert.equal((await w.stempeltest(baum)).status, 0, "der Zweig ist grün, ohne zu stempeln");
      assert.doesNotMatch(await w.git(["diff", "main...HEAD"], baum), /^\+.*\?v=/m);
    }
    appendFileSync(join(w.repo, "TODO.md"), "fremde Zeile\n");   // ein anderer Chat, ohne Commit

    const eins = await w.uebernehmen("stil");
    assert.equal(eins.status, 0, eins.aus);
    assert.match(eins.aus, /^Schritt 1\/7 Vorprüfung: .*\(\d+\.\d s\)$/m);
    assert.match(eins.aus, /^Fertig: stil auf main, Stempel [0-9a-f]{8} – file:/m);
    const zwei = await w.uebernehmen("modul");
    assert.equal(zwei.status, 0, zwei.aus);
    assert.match(zwei.aus, /„modul“ gemergt, 1 Stempel-Konflikte gelöst/);

    await w.stimmt();
    assert.equal(await w.aufOrigin(), await w.kopf());
    const viewer = lies(w.repo, "docs/viewer/viewer.js");
    assert.match(viewer, /"\.\.\/js\/b\.js\?v=[0-9a-f]{8}"/);
    assert.match(zwei.aus, new RegExp(`Fertig: modul auf main, Stempel ${w.ausgeliefert()}`));
    for (const [name, baum] of [["stil", a], ["modul", b]]) assert.ok(!existsSync(baum) && !(await w.gibtZweig(name)), `${name} ist weg`);
    assert.equal(await w.git(["status", "--porcelain"]), "M TODO.md", "die fremde Änderung bleibt uncommittet");
  });

  test("ein Zweig mit alten Stempeln kommt durch; ein Film-Bau hält seinen Worktree", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("alt", async (o) => {
      ersetze(o, "docs/viewer/index.html", "<h1>Viewer</h1>", "<h1>Viewer</h1>\n<p>neu</p>");
      await w.stempeln(o);
    });
    schreibe(baum, "film/build/film.mp4", "Bau");
    await w.direkt((o) => stil(o, 2));

    const r = await w.uebernehmen("alt");
    assert.equal(r.status, 0, r.aus);
    assert.match(r.aus, /Stempel-Konflikte gelöst/);
    assert.match(r.aus, /liegt ein Film-Bau/);
    await w.stimmt();
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.match(lies(w.repo, "docs/viewer/index.html"), /<p>neu<\/p>/);
    assert.match(lies(w.repo, "docs/style.css"), /margin: 2px/);
    assert.ok(existsSync(join(baum, "film/build/film.mp4")) && (await w.gibtZweig("alt")));
  });

  test("ein echter Konflikt bricht ab und lässt main, wie es war", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("kopf", (o) => ersetze(o, "docs/viewer/index.html", "<h1>Viewer</h1>", "<h1>Blatt</h1>"));
    await w.direkt((o) => ersetze(o, "docs/viewer/index.html", "<h1>Viewer</h1>", "<h1>Noten</h1>"));
    const vorher = await w.kopf();

    const r = await w.uebernehmen("kopf");
    assert.equal(r.status, 2, r.aus);
    assert.match(r.aus, /docs\/viewer\/index\.html/);
    assert.equal(await w.kopf(), vorher);
    assert.equal(await w.aufOrigin(), vorher);
    assert.equal(await w.git(["status", "--porcelain"]), "");
    assert.ok(!existsSync(join(w.repo, ".git/MERGE_HEAD")) && !existsSync(join(w.repo, ".git/uebernehmen/kopf.json")));
    assert.ok(existsSync(baum) && (await w.gibtZweig("kopf")));
  });

  test("Vorprüfung: fremde Änderungen, leerer Zweig und unsauberer Worktree ändern nichts", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("stil", (o) => stil(o, 4));
    await w.git(["worktree", "add", "-q", join(w.dir, "leer"), "-b", "leer", "main"]);
    const vorher = await w.kopf();
    const abgelehnt = async (muster, zweig = "stil") => {
      const r = await w.uebernehmen(zweig);
      assert.equal(r.status, 1, r.aus);
      assert.match(r.aus, muster);
      assert.equal(await w.kopf(), vorher);
      assert.equal(await w.aufOrigin(), vorher);
    };

    await abgelehnt(/bringt nichts Neues/, "leer");
    assert.ok(existsSync(join(w.dir, "leer")) && (await w.gibtZweig("leer")));
    await abgelehnt(/keinen Zweig/, "gibtsnicht");

    schreibe(w.repo, "docs/js/fremd.js", "// halb fertig\n");     // zählte zum Stempel, obwohl der Zweig sie nicht kennt
    await abgelehnt(/docs\/js\/fremd\.js/);
    assert.equal(lies(w.repo, "docs/js/fremd.js"), "// halb fertig\n");
    rmSync(join(w.repo, "docs/js/fremd.js"));

    stil(w.repo, 9);                                              // dieselbe Datei wie der Zweig
    await abgelehnt(/docs\/style\.css/);
    assert.match(lies(w.repo, "docs/style.css"), /9px/);
    await w.git(["checkout", "-q", "docs/style.css"]);

    appendFileSync(join(w.repo, "TODO.md"), "vorgemerkt\n");
    await w.git(["add", "TODO.md"]);
    await abgelehnt(/vorgemerkte/);
    await w.git(["reset", "-q", "--hard"]);

    schreibe(baum, "unfertig.txt", "x");
    await abgelehnt(/Worktree des Zweigs ist nicht sauber/);
  });

  test("rote Prüfung pusht nicht; nach dem Beheben geht derselbe Befehl durch", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("rot", (o) => schreibe(o, "docs/js/a.js", "export const a = 1; // ROT\n"));
    const vorher = await w.kopf();

    const r = await w.uebernehmen("rot");
    assert.equal(r.status, 3, r.aus);
    assert.match(r.aus, /Prüfung: ROT \(Tests\)/);
    assert.match(r.aus, /Attrappe: nichts Rotes/);
    assert.match(r.aus, new RegExp(`git reset --keep ${vorher.slice(0, 10)}`));
    assert.equal(await w.aufOrigin(), vorher);
    assert.notEqual(await w.kopf(), vorher, "der Merge bleibt liegen");
    assert.ok(existsSync(baum));
    assert.ok(!(await w.git(["worktree", "list"])).includes("vk-uebernehmen-"), "die Wegwerf-Kopie ist weg");

    schreibe(baum, "docs/js/a.js", "export const a = 3;\n");
    await w.git(["commit", "-qam", "behoben"], baum);
    const noch = await w.uebernehmen("rot");
    assert.equal(noch.status, 0, noch.aus);
    await w.stimmt();
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.ok(!existsSync(baum) && !(await w.gibtZweig("rot")));
  });

  test("abgewiesener Push: nichts auf origin; der nächste Aufruf holt origin/main dazu", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("modul", (o) => schreibe(o, "docs/js/a.js", "export const a = 5;\n"));
    // während unseres Laufs schiebt „der Bot“ origin/main weiter (hier: unmittelbar vor unserem Push)
    const bot = join(w.dir, "bot"), lief = join(w.dir, "bot-lief");
    await w.git(["clone", "-q", w.origin, bot]);
    w.hook(join(w.repo, ".git"), "pre-push", `[ -e '${lief}' ] && exit 0
: > '${lief}'
unset $(git rev-parse --local-env-vars)
cd '${bot}' && printf 'body { margin: 7px; }\\n' > docs/style.css && python3 tools/stempel.py >/dev/null && git commit -qam Bot && git push -q`);

    const r = await w.uebernehmen("modul");
    assert.equal(r.status, 4, r.aus);
    assert.match(r.aus, /Push: abgewiesen/);
    assert.equal(await w.aufOrigin(), await w.kopf("HEAD", bot));
    assert.ok(existsSync(baum));

    const noch = await w.uebernehmen("modul");
    assert.equal(noch.status, 0, noch.aus);
    assert.match(noch.aus, /origin\/main dazu/);
    await w.stimmt();
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.match(lies(w.repo, "docs/style.css"), /7px/);
    assert.match(lies(w.repo, "docs/js/a.js"), /a = 5/);
  });

  test("Pages bleibt alt: gepusht und aufgeräumt, Rückgabe 5", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("stil", (o) => stil(o, 4));
    rmSync(join(w.origin, "hooks/post-receive"));
    w.env.VK_PAGES_FRIST = "0.3";
    const r = await w.uebernehmen("stil");
    assert.equal(r.status, 5, r.aus);
    assert.match(r.aus, /NICHT bestätigt/);
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.ok(!existsSync(baum) && !(await w.gibtZweig("stil")));
  });

  test("--trocken ändert nichts; nur eine Übernahme zugleich, eine verwaiste Sperre zählt nicht", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("stil", (o) => stil(o, 4));
    const vorher = await w.kopf();

    const halter = spawn("python3", ["-c", "import fcntl,sys,time\nf=open(sys.argv[1],'w'); fcntl.flock(f, fcntl.LOCK_EX); print('da', flush=True); time.sleep(60)",
      join(w.repo, ".git/uebernehmen.lock")]);
    t.after(() => halter.kill("SIGKILL"));
    await new Promise((da) => halter.stdout.once("data", da));
    const besetzt = await w.uebernehmen("stil", "--trocken");
    assert.equal(besetzt.status, 1, besetzt.aus);
    assert.match(besetzt.aus, /läuft schon eine Übernahme/);
    await new Promise((weg) => { halter.once("exit", weg); halter.kill("SIGKILL"); });

    const r = await w.uebernehmen("stil", "--trocken");
    assert.equal(r.status, 0, r.aus);
    assert.match(r.aus, /Es würde geschehen:\n {2}„stil“ mergen \(1 Commits, 1 Dateien\)/);
    assert.equal(await w.kopf(), vorher);
    assert.equal(await w.aufOrigin(), vorher);
    assert.ok(existsSync(baum) && (await w.gibtZweig("stil")));
  });

  test("Stempel-Test: im Zweig nur in sich stimmig, auf main und mit VK_STEMPEL=streng aktuell", async (t) => {
    const w = await welt(t);
    const baum = join(w.dir, "zweig");
    await w.git(["worktree", "add", "-q", baum, "-b", "zweig", "main"]);
    const erwarte = async (status, muster, cwd = baum, mehr) => {
      const r = await w.stempeltest(cwd, mehr);
      assert.equal(r.status, status, r.aus);
      if (muster) assert.match(r.aus, muster);
    };

    // Inhalt geändert und neue Verweise ohne Stempel, auch ein zweiter auf ein schon gestempeltes Ziel
    stil(baum, 4);
    ersetze(baum, "docs/viewer/index.html", "<h1>", '<script src="../js/neu.js"></script>\n<link href="../style.css">\n<h1>');
    await erwarte(0, /in sich stimmig/);
    await erwarte(1, /Stempel veraltet/, baum, { VK_STEMPEL: "streng" });
    const kopie = join(w.dir, "kopie");   // wie git archive: ohne .git
    cpSync(baum, kopie, { recursive: true, filter: (p) => !p.endsWith(join("zweig", ".git")) });
    await erwarte(0, /in sich stimmig/, kopie);

    ersetze(baum, "docs/viewer/index.html", 'neu.js"', 'neu.js?v=00000000"');
    await erwarte(1, /Halb gestempelt/);
    ersetze(baum, "docs/viewer/index.html", 'neu.js?v=00000000"', 'neu.js"');
    schreibe(baum, "docs/index.html", lies(baum, "docs/index.html").replace(/(style\.css)\?v=[0-9a-f]{8}/, "$1"));
    await erwarte(1, /Stempel entfernt.*index\.html: style\.css/);

    await w.stempeln(baum);   // ein aktueller Stempel besteht immer
    await erwarte(0);
    await erwarte(0, null, baum, { VK_STEMPEL: "streng" });

    await erwarte(0, /ist aktuell/, w.repo);
    stil(w.repo, 3);
    await erwarte(1, /Stempel veraltet/, w.repo);
  });
});
