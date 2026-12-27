// tools/uebernehmen.py und der Stempel-Test in Zweigen – nur in Wegwerf-Repos im temporären Ordner: `origin` ist ein
// lokales bare-Repo, „Pages“ ein Ordner, den dessen post-receive-Hook füllt, die Suite eine Attrappe (dazu der echte
// Stempel-Test), ebenso tools/tests.mjs und die Layout-Prüfung; die Schranke (tools/schranke.py) ist die echte. Nie das echte
// origin, nie das echte Pages.
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const WURZEL = fileURLToPath(new URL("..", import.meta.url));
const FRIST = 30_000;   // je Aufruf: ein gebrochenes Werkzeug darf den Testlauf nicht hängen lassen

const DATEIEN = {
  ".gitignore": "__pycache__/\nfilm/build/\n",
  "README.md": "# Probe\n",
  "TODO.md": `# TODO

Nächste Kennung: TD-4

## Offen

- [ ] TD-1 - **eins:** tun. *(Chat)*
- [ ] TD-2 - zwei

## Allein

Ein Satz dazu.

- [ ] TD-3 - drei

## Erledigt

- [x] TD-0 - alt [2026-12-01]
`,
  "docs/index.html": '<link rel="stylesheet" href="style.css">\n<script src="js/a.js"></script>\n<h1>Start</h1>\n',
  "docs/viewer/index.html": '<link rel="stylesheet" href="../style.css">\n<script type="module" src="viewer.js"></script>\n<h1>Viewer</h1>\n',
  "docs/viewer/viewer.js": 'import { a } from "../js/a.js";\nconsole.log(a);\n',
  "docs/js/a.js": "export const a = 1;\n",
  "docs/style.css": "body { margin: 0; }\n",
  "tools/tests.mjs": `import { readdirSync } from "node:fs";
import { spawn } from "node:child_process";
const dateien = readdirSync("tests").filter((f) => f.endsWith(".test.mjs")).map((f) => "tests/" + f);
spawn(process.execPath, ["--test", ...dateien], { stdio: "inherit" }).on("exit", (code) => process.exit(code ?? 1));
`,
  "tools/layout-pruefen.cjs": "// berührt keine gemessene Seite\n",
  "tests/rot.test.mjs": `import { test } from "node:test";
import assert from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
const a = readFileSync("docs/js/a.js", "utf8");
test("Attrappe: nichts Rotes", () => assert.ok(!a.includes("ROT")));
// „WARTE <datei>“: Prozess der Suite dorthin schreiben und hängen bleiben, damit der Test mittendrin abbrechen kann
const warte = /WARTE (\\S+)/.exec(a);
if (warte) test("Attrappe: warten", async () => { writeFileSync(warte[1], process.ppid + " " + process.pid); await new Promise((f) => setTimeout(f, 30000)); });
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
    VK_SPERRE: join(dir, "sperre"),   // nie die echte Rechner-Sperre: unter der ganzen Suite ist sie vergeben
  });

  const starte = (cmd, args, cwd = repo, mehr = {}) => {
    const p = spawn(cmd, args, { cwd, env: { ...env, ...mehr } });
    const ende = new Promise((fertig, fehler) => {
      let aus = "";
      p.stdout.on("data", (d) => (aus += d));
      p.stderr.on("data", (d) => (aus += d));
      p.on("error", fehler);
      const uhr = setTimeout(() => {
        p.kill("SIGKILL");
        p.stdout.destroy();   // auch Enkel, die weiterlaufen, halten den Test dann nicht auf
        p.stderr.destroy();
        fertig({ status: null, signal: "SIGKILL", aus: `${aus}\nZeitgrenze ${FRIST / 1000} s überschritten` });
      }, FRIST);
      p.on("close", (status, signal) => { clearTimeout(uhr); fertig({ status, signal, aus }); });
    });
    return { p, ende };
  };
  const lauf = (...args) => starte(...args).ende;
  const gut = async (cmd, args, cwd) => {
    const r = await lauf(cmd, args, cwd);
    assert.equal(r.status, 0, `${cmd} ${args.join(" ")}\n${r.aus}`);
    return r.aus.trim();
  };
  const w = {
    dir, repo, origin, pages, env, lauf, starte,
    git: (args, cwd = repo) => gut("git", args, cwd),
    stempeln: (cwd = repo) => gut("python3", ["tools/stempel.py"], cwd),
    uebernehmen: (...args) => lauf("python3", ["tools/uebernehmen.py", ...args]),
    /** Ein Hook des Haupt-Repos: `pre-push` läuft nach der Prüfung, `post-merge` nach dem Merge in der Kopie. */
    imLauf(name, skript) {
      w.hook(join(repo, ".git"), name, `unset $(git rev-parse --local-env-vars)\n${skript}`);
    },
    keineKopien: async () => assert.doesNotMatch(await gut("git", ["worktree", "list"], repo), /vk-uebernehmen-/),
    aufOriginDatei: async (datei) => (await lauf("git", ["show", `main:${datei}`], origin)),
    status: () => gut("git", ["status", "--porcelain"], repo),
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
  for (const datei of ["tools/uebernehmen.py", "tools/schranke.py", "tools/stempel.py", "tests/stempel.test.mjs"]) {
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
  w.env.TMPDIR = join(dir, "tmp");   // auch eine liegen gebliebene Kopie verschwindet mit dem Test
  mkdirSync(w.env.TMPDIR);
  await w.git(["remote", "set-url", "origin", w.origin]);
  w.hook(w.origin, "post-receive", `mkdir -p '${w.pages}/viewer' && git show main:docs/viewer/index.html > '${w.pages}/viewer/index.html'`);
  // wie nach der letzten Veröffentlichung: Pages trägt schon den Stand von main
  schreibe(w.pages, "viewer/index.html", lies(w.repo, "docs/viewer/index.html"));
  return w;
}

const stil = (ordner, px) => schreibe(ordner, "docs/style.css", `body { margin: ${px}px; }\n`);
const heute = () => { const d = new Date(), z = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
const kurz = () => new Promise((f) => setTimeout(f, 20));
/** Warten, bis die hängende Suite sich meldet: [Testläufer, sein Kind mit der Testdatei]. */
async function bisDa(datei) {
  const bis = Date.now() + FRIST;
  while (!existsSync(datei) || !readFileSync(datei, "utf8")) {
    assert.ok(Date.now() < bis, "die Suite meldet sich nicht");
    await kurz();
  }
  return readFileSync(datei, "utf8").split(" ").map(Number);
}
const lebt = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
/** Ist der Prozess binnen 2 s weg? (ein beendeter zählt, bis ihn jemand abgeholt hat) */
async function verschwindet(pid) {
  for (let i = 0; i < 100 && lebt(pid); i++) await kurz();
  return !lebt(pid);
}

describe("uebernehmen.py", { concurrency: true, timeout: 90_000 }, () => {
  test("zwei Zweige mit docs/ nacheinander ohne Konflikt; --erledigt; ein Tag mit dem Namen des Zweigs stört nicht", async (t) => {
    const w = await welt(t);
    await w.git(["tag", "stil"]);   // zeigt auf den Anfang: der bloße Name „stil“ meinte den Tag
    const a = await w.zweig("stil", (o) => stil(o, 4));
    // neue Zeile direkt neben einem gestempelten Verweis: für git ein Konflikt, sobald main neu gestempelt ist
    const b = await w.zweig("modul", (o) => {
      schreibe(o, "docs/js/b.js", "export const b = 2;\n");
      ersetze(o, "docs/viewer/viewer.js", "console.log", 'import { b } from "../js/b.js";\nconsole.log(b);\nconsole.log');
    });
    for (const baum of [a, b]) {
      assert.equal((await w.stempeltest(baum)).status, 0, "der Zweig ist grün, ohne zu stempeln");
      assert.doesNotMatch(await w.git(["diff", "refs/heads/main...HEAD"], baum), /^\+.*\?v=/m);
    }
    appendFileSync(join(w.repo, "README.md"), "fremde Zeile\n");   // ein anderer Chat, vorgemerkt, ohne Commit
    await w.git(["add", "README.md"]);

    const eins = await w.uebernehmen("stil");
    assert.equal(eins.status, 0, eins.aus);
    assert.match(eins.aus, /^Schritt 1\/7 Vorprüfung: .*\(\d+\.\d s\)$/m);
    assert.match(eins.aus, /^Fertig: stil auf main, Stempel [0-9a-f]{8} – file:/m);
    assert.match(lies(w.repo, "docs/style.css"), /4px/);
    const zwei = await w.uebernehmen("modul", "--erledigt", "TD-3", "**drei:** fertig (Zweig modul).", "--erledigt", "TD-1", "**eins:** auch.");
    assert.equal(zwei.status, 0, zwei.aus);
    assert.match(zwei.aus, /„modul“ gemergt, 1 Stempel-Konflikte gelöst, TD-3, TD-1 in TODO\.md abgehakt/);
    assert.match(zwei.aus, /Unter „Allein“ steht in TODO\.md nichts Offenes mehr/);
    assert.doesNotMatch(zwei.aus, /Unter „Offen“/);

    await w.stimmt();
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.equal((await w.aufOriginDatei("TODO.md")).aus, DATEIEN["TODO.md"]
      .replace("- [ ] TD-1 - **eins:** tun. *(Chat)*\n", "").replace("- [ ] TD-3 - drei\n", "")
      .replace("## Erledigt\n\n", `## Erledigt\n\n- [x] TD-3 - **drei:** fertig (Zweig modul). [${heute()}]\n- [x] TD-1 - **eins:** auch. [${heute()}]\n`));
    assert.match(lies(w.repo, "docs/viewer/viewer.js"), /"\.\.\/js\/b\.js\?v=[0-9a-f]{8}"/);
    assert.match(zwei.aus, new RegExp(`Fertig: modul auf main, Stempel ${w.ausgeliefert()}`));
    for (const [name, baum] of [["stil", a], ["modul", b]]) assert.ok(!existsSync(baum) && !(await w.gibtZweig(name)), `${name} ist weg`);
    assert.equal(await w.status(), "M  README.md", "die fremde Änderung bleibt vorgemerkt und uncommittet");
    await w.keineKopien();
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

  test("ein echter Konflikt ändert nichts, auch --trocken sagt ihn voraus", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("kopf", (o) => ersetze(o, "docs/viewer/index.html", "<h1>Viewer</h1>", "<h1>Blatt</h1>"));
    await w.direkt((o) => ersetze(o, "docs/viewer/index.html", "<h1>Viewer</h1>", "<h1>Noten</h1>"));
    const vorher = await w.kopf();
    for (const args of [["kopf", "--trocken"], ["kopf"]]) {
      const r = await w.uebernehmen(...args);
      assert.equal(r.status, 2, r.aus);
      assert.match(r.aus, /docs\/viewer\/index\.html/);
      assert.match(r.aus, /git merge main, lösen/);
      assert.equal(await w.kopf(), vorher);
      assert.equal(await w.aufOrigin(), vorher);
      assert.equal(await w.status(), "");
      await w.keineKopien();
    }
    assert.ok(existsSync(baum) && (await w.gibtZweig("kopf")));
  });

  test("Vorprüfung: fremde Änderungen, leerer Zweig, unsauberer Worktree und unpassende --erledigt ändern nichts", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("stil", (o) => stil(o, 4));
    await w.git(["worktree", "add", "-q", join(w.dir, "leer"), "-b", "leer", "main"]);
    const vorher = await w.kopf();
    const abgelehnt = async (muster, ...args) => {
      const r = await w.uebernehmen(...(args.length ? args : ["stil"]));
      assert.equal(r.status, 1, r.aus);
      assert.match(r.aus, muster);
      assert.equal(await w.kopf(), vorher);
      assert.equal(await w.aufOrigin(), vorher);
    };

    await abgelehnt(/bringt nichts Neues/, "leer");
    assert.ok(existsSync(join(w.dir, "leer")) && (await w.gibtZweig("leer")));
    await abgelehnt(/keinen Zweig/, "gibtsnicht");
    await abgelehnt(/TD-9 steht in TODO\.md nicht offen/, "stil", "--erledigt", "TD-9", "x");
    await abgelehnt(/TD-0 steht in TODO\.md nicht offen/, "stil", "--erledigt", "TD-0", "x");
    await abgelehnt(/eine Kennung TD-<n>/, "stil", "--erledigt", "D-4", "x");

    stil(w.repo, 9);                                              // dieselbe Datei wie der Zweig
    await abgelehnt(/docs\/style\.css/);
    assert.match(lies(w.repo, "docs/style.css"), /9px/);
    await w.git(["checkout", "-q", "docs/style.css"]);

    appendFileSync(join(w.repo, "docs/viewer/viewer.js"), "// fremd\n");   // würde gestempelt
    await abgelehnt(/docs\/viewer\/viewer\.js/);
    await w.git(["checkout", "-q", "docs/viewer/viewer.js"]);

    appendFileSync(join(w.repo, "TODO.md"), "fremd\n");
    await abgelehnt(/TODO\.md/, "stil", "--erledigt", "TD-2", "zwei");
    assert.match(lies(w.repo, "TODO.md"), /fremd/);
    await w.git(["checkout", "-q", "TODO.md"]);

    schreibe(baum, "unfertig.txt", "x");
    await abgelehnt(/Worktree des Zweigs ist nicht sauber/);
  });

  test("rot oder gescheiterter Commit: main bleibt; ein umgeschriebener Zweig bringt nichts Verworfenes mit", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("rot", (o) => {
      schreibe(o, "docs/js/a.js", "export const a = 1; // ROT\n");
      schreibe(o, "docs/geheim.txt", "nicht veröffentlichen\n");
      stil(o, 6);
    });
    const vorher = await w.kopf();

    w.imLauf("commit-msg", `! grep -q Versionsstempel "$1"`);
    const stempel = await w.uebernehmen("rot");
    assert.equal(stempel.status, 3, stempel.aus);
    assert.equal(await w.kopf(), vorher);
    assert.equal(await w.status(), "", "nichts Gestempeltes im Haupt-Checkout");
    await w.keineKopien();
    rmSync(join(w.repo, ".git/hooks/commit-msg"));
    // etwas, das in die Wegwerf-Kopie schreibt, geht nicht mit dem Stempel online
    w.hook(join(w.repo, ".git"), "post-merge", "echo '// untergeschoben' >> docs/viewer/viewer.js");
    const kopie = await w.uebernehmen("rot");
    assert.equal(kopie.status, 3, kopie.aus);
    assert.match(kopie.aus, /Wegwerf-Kopie ist nicht sauber/);
    assert.equal(await w.aufOrigin(), vorher);
    rmSync(join(w.repo, ".git/hooks/post-merge"));

    const r = await w.uebernehmen("rot");
    assert.equal(r.status, 3, r.aus);
    assert.match(r.aus, /Prüfung: ROT \(Tests\)/);
    assert.match(r.aus, /Attrappe: nichts Rotes/);
    assert.match(r.aus, /main ist unverändert/);
    assert.equal(await w.kopf(), vorher);
    assert.equal(await w.aufOrigin(), vorher);
    assert.equal(await w.status(), "");
    await w.keineKopien();
    assert.ok(existsSync(baum));

    rmSync(join(baum, "docs/geheim.txt"));
    schreibe(baum, "docs/js/a.js", "export const a = 3;\n");
    await w.git(["add", "-A"], baum);
    await w.git(["commit", "-q", "--amend", "-m", "ohne die Datei"], baum);
    await w.git(["commit", "-q", "--allow-empty", "-m", "Fremder Chat: liegt noch ungepusht auf main"]);
    const noch = await w.uebernehmen("rot");
    assert.equal(noch.status, 0, noch.aus);
    assert.match(noch.aus, /Mit gepusht werden auch diese Commits.*\n\s+\w+ Fremder Chat/);
    await w.stimmt();
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.doesNotMatch(await w.git(["log", "--all", "--name-only", "--format="], w.origin), /geheim/);
    assert.ok(!existsSync(baum) && !(await w.gibtZweig("rot")));
  });

  test("während des Laufs: geprüft wird die saubere Kopie, Fremdes bleibt unberührt und geht nicht mit", async (t) => {
    const w = await welt(t);
    await w.zweig("modul", (o) => schreibe(o, "docs/js/a.js", "export const a = 5;\n"));
    // liegt schon da und wäre rot – gehört aber nicht zu dem, was gepusht wird
    schreibe(w.repo, "tests/fremd.test.mjs", 'import { test } from "node:test";\ntest("halb fertig", () => { throw new Error(); });\n');
    w.imLauf("post-merge", `echo '/* während des Laufs gespeichert */' >> '${w.repo}/docs/style.css'; echo neu > '${w.repo}/docs/fremd.txt'`);

    const r = await w.uebernehmen("modul");
    assert.equal(r.status, 0, r.aus);
    // die Änderung an style.css kam während des Laufs: sie steht noch da, uncommittet, und ist nirgends veröffentlicht
    assert.match(lies(w.repo, "docs/style.css"), /während des Laufs gespeichert/);
    assert.doesNotMatch((await w.aufOriginDatei("docs/style.css")).aus, /während/);
    assert.doesNotMatch(await w.git(["ls-tree", "-r", "--name-only", "main"], w.origin), /fremd/);
    assert.match(await w.status(), /docs\/fremd\.txt/);
  });

  test("abgewiesener Push: main bleibt; der nächste Aufruf beginnt auf origin/main", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("modul", (o) => schreibe(o, "docs/js/a.js", "export const a = 5;\n"));
    const bot = join(w.dir, "bot"), lief = join(w.dir, "bot-lief"), vorher = await w.kopf();
    await w.git(["clone", "-q", w.origin, bot]);
    // „der Bot“ schiebt origin/main unmittelbar vor unserem Push weiter
    w.imLauf("pre-push", `[ -e '${lief}' ] && exit 0
: > '${lief}'
cd '${bot}' && printf 'body { margin: 7px; }\\n' > docs/style.css && python3 tools/stempel.py >/dev/null && git commit -qam Bot && git push -q`);

    const r = await w.uebernehmen("modul");
    assert.equal(r.status, 4, r.aus);
    assert.match(r.aus, /Push: abgewiesen/);
    assert.equal(await w.kopf(), vorher);
    assert.equal(await w.status(), "");
    assert.equal(await w.aufOrigin(), await w.kopf("HEAD", bot));
    assert.ok(existsSync(baum));

    const noch = await w.uebernehmen("modul");
    assert.equal(noch.status, 0, noch.aus);
    assert.match(noch.aus, /main um 1 Commits vorgespult/);
    await w.stimmt();
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.match(lies(w.repo, "docs/style.css"), /7px/);
    assert.match(lies(w.repo, "docs/js/a.js"), /a = 5/);
  });

  test("Konflikt mit origin/main nach abgewiesenem Push: git merge main im Worktree hilft", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("kopf", (o) => ersetze(o, "docs/viewer/index.html", "<h1>Viewer</h1>", "<h1>Blatt</h1>"));
    const bot = join(w.dir, "bot"), lief = join(w.dir, "bot-lief");
    await w.git(["clone", "-q", w.origin, bot]);
    w.imLauf("pre-push", `[ -e '${lief}' ] && exit 0
: > '${lief}'
cd '${bot}' && sed -i 's/Viewer<.h1>/Noten<\\/h1>/' docs/viewer/index.html && python3 tools/stempel.py >/dev/null && git commit -qam Bot && git push -q`);

    assert.equal((await w.uebernehmen("kopf")).status, 4);
    const zwei = await w.uebernehmen("kopf");
    assert.equal(zwei.status, 2, zwei.aus);
    assert.match(zwei.aus, /git merge main, lösen/);
    assert.equal(await w.kopf(), await w.aufOrigin(), "main ist vorgespult, sonst nichts");

    assert.notEqual((await w.lauf("git", ["merge", "main"], baum)).status, 0);
    schreibe(baum, "docs/viewer/index.html", lies(w.repo, "docs/viewer/index.html").replace("Noten", "Notenblatt"));
    await w.git(["commit", "-qam", "gelöst"], baum);
    const drei = await w.uebernehmen("kopf");
    assert.equal(drei.status, 0, drei.aus);
    assert.match((await w.aufOriginDatei("docs/viewer/index.html")).aus, /Notenblatt/);
  });

  test("nach dem Push lässt sich main nicht vorspulen: nichts erzwingen, Worktree bleibt, gepusht ist der geprüfte Stand", async (t) => {
    const w = await welt(t);
    const a = await w.zweig("modul", (o) => schreibe(o, "docs/js/a.js", "export const a = 5;\n"));
    schreibe(a, "film/build/film.mp4", "Bau");
    w.imLauf("pre-push", `git -C '${w.repo}' commit -q --allow-empty -m 'fremder Commit während des Laufs'`);
    const r = await w.uebernehmen("modul");
    assert.equal(r.status, 7, r.aus);
    assert.match(r.aus, /Die Seite ist veröffentlicht/);
    assert.match(r.aus, /git merge origin\/main\nWorktree und Zweig bleiben, dort liegt ein Film-Bau: .*modul/);
    assert.doesNotMatch(r.aus, /worktree remove/);
    assert.match((await w.aufOriginDatei("docs/js/a.js")).aus, /a = 5/);
    assert.doesNotMatch(await w.git(["log", "--format=%s", "main"], w.origin), /fremder Commit/);
    assert.equal(await w.git(["log", "-1", "--format=%s"]), "fremder Commit während des Laufs");
    assert.ok(existsSync(a) && (await w.gibtZweig("modul")));

    // dasselbe mit einer geänderten Datei im Weg: sie bleibt, wie sie ist
    await w.git(["merge", "-q", "--no-edit", "origin/main"]);
    await w.git(["push", "-q", "origin", "main"]);
    await w.zweig("stil", (o) => stil(o, 4));
    w.imLauf("pre-push", `[ "$1" = origin ] && echo '/* fremd */' >> '${w.repo}/docs/style.css'; exit 0`);
    const zwei = await w.uebernehmen("stil");
    assert.equal(zwei.status, 7, zwei.aus);
    assert.match(zwei.aus, /Danach: git worktree remove .*stil && git branch -d stil/);
    assert.match(lies(w.repo, "docs/style.css"), /fremd/);
    assert.match((await w.aufOriginDatei("docs/style.css")).aus, /4px/);
    assert.ok(await w.gibtZweig("stil"));
  });

  test("Aufräumen: ein gesperrter Worktree oder ein Commit während des Laufs bleibt stehen (Rückgabe 6)", async (t) => {
    const w = await welt(t);
    const a = await w.zweig("stil", (o) => stil(o, 4));
    await w.git(["worktree", "lock", a]);
    const eins = await w.uebernehmen("stil");
    assert.equal(eins.status, 6, eins.aus);
    assert.match(eins.aus, /Aufräumen: Worktree und Zweig bleiben: fatal/);
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.ok(existsSync(a) && (await w.gibtZweig("stil")));

    const b = await w.zweig("modul", (o) => schreibe(o, "docs/js/a.js", "export const a = 5;\n"));
    w.imLauf("pre-push", `cd '${b}' && git commit -q --allow-empty -m später`);
    const zwei = await w.uebernehmen("modul");
    assert.equal(zwei.status, 6, zwei.aus);
    assert.match(zwei.aus, /hat Commits, die nicht in der Veröffentlichung sind/);
    assert.ok(existsSync(b) && (await w.gibtZweig("modul")));
  });

  test("Pages bleibt alt: veröffentlicht und aufgeräumt, Rückgabe 5", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("stil", (o) => stil(o, 4));
    rmSync(join(w.origin, "hooks/post-receive"));
    w.env.VK_PAGES_FRIST = "0.3";
    const r = await w.uebernehmen("stil");
    assert.equal(r.status, 5, r.aus);
    assert.match(r.aus, /NICHT bestätigt/);
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.ok(!existsSync(baum) && !(await w.gibtZweig("stil")));

    // Strg+C, während auf Pages gewartet wird: veröffentlicht ist schon, der Film-Bau bleibt
    const film = await w.zweig("film", (o) => stil(o, 5));
    schreibe(film, "film/build/film.mp4", "Bau");
    w.env.VK_PAGES_FRIST = "20";
    const { p, ende } = w.starte("python3", ["tools/uebernehmen.py", "film"]);
    let gelesen = "", gesendet = false;
    p.stdout.on("data", (d) => { if (!gesendet && (gelesen += d).includes("Schritt 5/7 Push:")) gesendet = p.kill("SIGINT"); });
    const ab = await ende;
    assert.equal(ab.status, 130, ab.aus);
    assert.match(ab.aus, /schon veröffentlicht.*git merge origin\/main\nWorktree und Zweig bleiben, dort liegt ein Film-Bau/);
    assert.doesNotMatch(ab.aus, /worktree remove/);
    assert.equal(await w.aufOrigin(), await w.kopf());
  });

  test("ein Signal mitten im Vorspulen von main wartet; git läuft dabei in eigener Sitzung", async (t) => {
    const w = await welt(t);
    await w.zweig("stil", (o) => stil(o, 4));
    await w.direkt((o) => schreibe(o, "docs/js/a.js", "export const a = 2;\n"));
    await w.git(["reset", "-q", "--hard", "HEAD~1"]);   // so spult schon die Vorprüfung vor
    const gruppen = join(w.dir, "gruppen");
    // nach jedem Vorspulen im Haupt-Checkout: Signal an das Werkzeug, dazu die Prozessgruppen von git und Werkzeug
    w.imLauf("post-merge", `[ "$(pwd -P)" = "$(cd '${w.repo}' && pwd -P)" ] || exit 0
pid=$(cat .git/uebernehmen.lock)
echo $(ps -o pgid= -p $$) $(ps -o pgid= -p $pid) >> '${gruppen}'
kill -TERM $pid`);
    const r = await w.uebernehmen("stil");
    assert.equal(r.status, 0, r.aus);
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.equal(await w.status(), "");
    const paare = readFileSync(gruppen, "utf8").trim().split("\n").map((z) => z.split(" "));
    assert.equal(paare.length, 2, "Vorprüfung und nach dem Push");
    for (const [vonGit, vomWerkzeug] of paare) assert.notEqual(vonGit, vomWerkzeug);
  });

  test("SIGINT und SIGTERM: eine Zeile, keine Kopie, keine Suite mehr; den Rest eines Absturzes räumt der nächste Lauf weg", async (t) => {
    const w = await welt(t);
    const flagge = join(w.dir, "wartet");
    await w.zweig("haengt", (o) => schreibe(o, "docs/js/a.js", `export const a = 1; // WARTE ${flagge}\n`));
    const vorher = await w.kopf();
    const fremd = join(w.dir, "fremd");   // ein fremder Worktree ohne Zweig bleibt immer
    await w.git(["worktree", "add", "-q", "--detach", fremd, "main"]);

    for (const signal of ["SIGINT", "SIGTERM"]) {
      rmSync(flagge, { force: true });
      const { p, ende } = w.starte("python3", ["tools/uebernehmen.py", "haengt"]);
      const suite = await bisDa(flagge);
      p.kill(signal);
      const r = await ende;
      assert.equal(r.status, 130, r.aus);
      assert.match(r.aus, /^Abgebrochen – nichts veröffentlicht, main ist unverändert\./m);
      assert.doesNotMatch(r.aus, /Traceback/);
      for (const pid of suite) assert.ok(await verschwindet(pid), "die Suite läuft nicht weiter, auch ihre Kinder nicht");
      await w.keineKopien();
      assert.equal(await w.kopf(), vorher);
      assert.equal(await w.status(), "");
    }

    rmSync(flagge, { force: true });
    const { p, ende } = w.starte("python3", ["tools/uebernehmen.py", "haengt"]);
    const [laeufer] = await bisDa(flagge);
    p.kill("SIGKILL");
    const gruppe = Number(execFileSync("ps", ["-o", "pgid=", "-p", String(laeufer)], { encoding: "utf8" }));
    process.kill(-gruppe, "SIGKILL");   // die Gruppe der Schranke samt Suite, sonst hält sie die Ausgabe offen
    await ende;
    assert.match(await w.git(["worktree", "list"]), /vk-uebernehmen-/);
    const r = await w.uebernehmen("haengt", "--trocken");
    assert.equal(r.status, 0, r.aus);
    assert.match(r.aus, /Wegwerf-Kopie einer abgebrochenen Übernahme entfernt/);
    await w.keineKopien();
    assert.ok(existsSync(join(fremd, "docs")));

    // mit dem Namen einer eigenen Kopie, aber nicht „detached“: auch der bleibt
    const gleich = join(w.dir, "vk-uebernehmen-fremd", "stand");
    await w.git(["worktree", "add", "-q", gleich, "-b", "eigener", "main"]);
    const noch = await w.uebernehmen("haengt", "--trocken");
    assert.equal(noch.status, 0, noch.aus);
    assert.doesNotMatch(noch.aus, /Wegwerf-Kopie einer abgebrochenen/);
    assert.ok(existsSync(join(gleich, "docs")));
  });

  test("--trocken ändert nichts; nur eine Übernahme zugleich, eine verwaiste Sperre zählt nicht", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("stil", (o) => stil(o, 4));
    await w.direkt((o) => schreibe(o, "docs/js/a.js", "export const a = 2;\n"));
    await w.git(["reset", "-q", "--hard", "HEAD~1"]);   // main hinkt origin nach
    const vorher = await w.kopf(), dort = await w.aufOrigin();

    const halter = spawn("python3", ["-c", "import fcntl,sys,time\nf=open(sys.argv[1],'w'); fcntl.flock(f, fcntl.LOCK_EX); print('da', flush=True); time.sleep(60)",
      join(w.repo, ".git/uebernehmen.lock")]);
    t.after(() => halter.kill("SIGKILL"));
    await new Promise((da) => halter.stdout.once("data", da));
    const besetzt = await w.uebernehmen("stil", "--trocken");
    assert.equal(besetzt.status, 1, besetzt.aus);
    assert.match(besetzt.aus, /läuft schon eine Übernahme/);
    await new Promise((weg) => { halter.once("exit", weg); halter.kill("SIGKILL"); });

    const r = await w.uebernehmen("stil", "--trocken", "--erledigt", "TD-2", "zwei");
    assert.equal(r.status, 0, r.aus);
    assert.match(r.aus, /main um 1 Commits auf origin\/main vorspulen\n {2}„stil“ mergen \(1 Commits, 1 Dateien\) – probiert: ohne Konflikt\n {2}in TODO\.md abhaken: TD-2/);
    assert.equal(await w.kopf(), vorher);
    assert.equal(await w.aufOrigin(), dort);
    assert.equal(await w.status(), "");
    assert.ok(existsSync(baum) && (await w.gibtZweig("stil")));
    await w.keineKopien();
  });

  test("stempel.py im Zweig: neue Einträge in INHALT und QUELLEN kommen durch, fehlende oder zugleich anderer Code nicht", async (t) => {
    const liste = (o, name, wie) => ersetze(o, "tools/stempel.py", `${name} = [`, `${name} = [${wie}`);
    const [dazu, weg, anders, stumpf] = await Promise.all([welt(t), welt(t), welt(t), welt(t)]);
    await dazu.zweig("dazu", (o) => {
      liste(o, "INHALT", '"neu/*.css", ');
      liste(o, "QUELLEN", '"neu/*.html", ');
      schreibe(o, "docs/neu/a.css", "p { margin: 0; }\n");
      schreibe(o, "docs/neu/a.html", '<link rel="stylesheet" href="a.css">\n');
    });
    // „lage.css“ trifft hier keine Datei: am Stempel fiele das Entfernen nicht auf
    await weg.zweig("weg", (o) => ersetze(o, "tools/stempel.py", '"lage.css", ', ""));
    // das zusätzliche Muster ändert hier nichts an der Ausgabe
    await anders.zweig("anders", (o) => {
      liste(o, "INHALT", '"neu/*.css", ');
      liste(o, "MUSTER", '\n    re.compile(r"""(data-x=")([^":?#]+\\.js)(\\?v=[0-9a-f]{8})?(")"""),');
    });
    // die Prüfung für Zweige entschärft: am Stempel auf main ändert das nichts
    await stumpf.zweig("stumpf", (o) => {
      liste(o, "INHALT", '"neu/*.css", ');
      ersetze(o, "tools/stempel.py", "def konsistenz():\n", "def konsistenz():\n    return\n");
    });
    const vorher = await Promise.all([weg.kopf(), anders.kopf(), stumpf.kopf()]);
    const [gruen, fehlt, muster, stumpfe] = await Promise.all([dazu.uebernehmen("dazu"), weg.uebernehmen("weg"), anders.uebernehmen("anders"), stumpf.uebernehmen("stumpf")]);

    assert.equal(gruen.status, 0, gruen.aus);
    assert.match(gruen.aus, /nur neue Einträge/);
    assert.match((await dazu.aufOriginDatei("docs/neu/a.html")).aus, /a\.css\?v=[0-9a-f]{8}/);
    const anderer = /andere Änderungen am Code/;
    for (const [r, grund, w, kopf] of [[fehlt, /fehlt gegenüber main – INHALT: lage\.css/, weg, vorher[0]], [muster, anderer, anders, vorher[1]], [stumpfe, anderer, stumpf, vorher[2]]]) {
      assert.equal(r.status, 3, r.aus);
      assert.match(r.aus, grund);
      assert.match(r.aus, /Prüfung: ROT \(Stempel nach der Fassung von main\)/);
      assert.equal(await w.aufOrigin(), kopf);
    }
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
