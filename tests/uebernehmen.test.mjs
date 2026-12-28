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
const FRIST = 120_000;   // je Aufruf: Hängeschutz, reichlich – drei Anläufe brauchen auf belastetem Rechner über 30 s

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
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
const a = readFileSync("docs/js/a.js", "utf8");
if (process.env.PROBE_LOG) appendFileSync(process.env.PROBE_LOG, "suite\\n");   // wie oft die Suite lief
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
    VK_WARTE_PAUSE: "0.3", PROBE_LOG: join(dir, "laeufe"),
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
    dir, repo, origin, pages, env, lauf, starte, gut,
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
    /** Wie oft die Suite lief. */
    laeufe: () => (existsSync(env.PROBE_LOG) ? lies(dir, "laeufe").trim().split("\n").length : 0),
    direktPush: (...args) => lauf("python3", ["tools/uebernehmen.py", "--direkt", ...args]),
    /** Ein pre-push, das nur bei den ersten `mal` Pushes etwas tut. */
    beimPush(mal, skript) {
      const zahl = join(dir, "pushes");
      w.imLauf("pre-push", `n=$(cat '${zahl}' 2>/dev/null || echo 0); [ $n -ge ${mal} ] && exit 0; echo $((n+1)) > '${zahl}'\n${skript}`);
    },
    /** Der erste Push bleibt hängen, bis `weiter()`: so lange hält diese Übernahme die Sperre. */
    async haengen(zweig) {
      const da = join(dir, "haengt"), los = join(dir, "weiter");
      w.beimPush(1, `: > '${da}'; i=0; while [ ! -e '${los}' ] && [ $i -lt 500 ]; do sleep 0.05; i=$((i+1)); done`);
      const erste = starte("python3", ["tools/uebernehmen.py", zweig]);
      for (const bis = Date.now() + FRIST; !existsSync(da); await kurz()) assert.ok(Date.now() < bis, "die erste Übernahme kommt nicht bis zum Push");
      return { ende: erste.ende, weiter: () => writeFileSync(los, "") };
    },
    /** „Ein anderer Chat“ in einem zweiten Klon: gibt das Shell-Skript, das dort ändert, stempelt und pusht. */
    async andererChat() {
      const klon = join(dir, "klon");
      await w.git(["clone", "-q", origin, klon]);
      return (aendern) => `cd '${klon}' && git pull -q && ${aendern} && python3 tools/stempel.py >/dev/null && git commit -qam anderer && git push -q`;
    },
    ausgeliefert: () => /\?v=([0-9a-f]{8})/.exec(lies(pages, "viewer/index.html"))[1],
  };

  return w;
}

// Repo und origin entstehen einmal; jeder Test bekommt seine Kopie davon (die Tests laufen gleichzeitig)
let vorlage;
async function baueVorlage() {
  const w = werkzeuge(neuerOrdner(after));
  for (const [datei, inhalt] of Object.entries(DATEIEN)) schreibe(w.repo, datei, inhalt);
  for (const datei of ["tools/uebernehmen.py", "tools/schranke.py", "tools/stempel.py", "tools/zeitgrenze.mjs", "tests/stempel.test.mjs"]) {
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
/** Warten, bis die Ausgabe eines laufenden Aufrufs `muster` enthält. */
const bisAusgabe = (p, muster) => new Promise((da, nein) => {
  let aus = "";
  const uhr = setTimeout(() => nein(new Error(`${muster} kam nicht:\n${aus}`)), FRIST);
  p.stdout.on("data", (d) => { if (muster.test((aus += d))) { clearTimeout(uhr); da(); } });
});
const zaehle = (aus, muster) => aus.match(new RegExp(muster, "gm"))?.length ?? 0;
/** Ein neuer Chat-Eintrag in TODO.md (Shell, im Ordner des Repos). */
const todoZeile = (nr) => `sed -i 's/^Nächste Kennung: TD-.*/Nächste Kennung: TD-${nr + 1}/; s/^- \\[ \\] TD-2 - zwei$/&\\n- [ ] TD-${nr} - fremd ${nr}/' TODO.md`;
/** Die in der Meldung genannten Befehle wirklich gehen (merge-file endet bei Konfliktmarken mit ungleich 0). */
async function gehen(w, aus) {
  for (const befehl of aus.split("So geht es")[1].match(/^ {2}(git|rm) .*$/gm)) {
    const r = await w.lauf("sh", ["-c", befehl.trim()]);
    if (!befehl.includes("merge-file")) assert.equal(r.status, 0, `${befehl}\n${r.aus}`);
  }
}
/** Aufruf, der abgebrochen wird, sobald gepusht ist. */
async function nachPushAbbrechen(w, ...args) {
  const { p, ende } = w.starte("python3", ["tools/uebernehmen.py", ...args]);
  let gelesen = "", gesendet = false;
  p.stdout.on("data", (d) => { if (!gesendet && /Schritt \d\/\d Push:/.test((gelesen += d))) gesendet = p.kill("SIGINT"); });
  return ende;
}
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

describe("uebernehmen.py", { concurrency: true, timeout: 300_000 }, () => {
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

  test("anderer Inhalt mittendrin: der neue gemergte Stand wird voll geprüft und veröffentlicht", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("modul", (o) => schreibe(o, "docs/js/a.js", "export const a = 5;\n"));
    const anderer = await w.andererChat();
    w.beimPush(1, anderer(`printf 'body { margin: 7px; }\\n' > docs/style.css`));

    const r = await w.uebernehmen("modul");
    assert.equal(r.status, 0, r.aus);
    assert.match(r.aus, /Push: abgewiesen[\s\S]*Anlauf 2 von 3[\s\S]*main um 1 Commits vorgespult/);
    assert.equal(w.laeufe(), 2, "am neuen Stand läuft die Suite noch einmal");
    await w.stimmt();
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.match(lies(w.repo, "docs/style.css"), /7px/);
    assert.match(lies(w.repo, "docs/js/a.js"), /a = 5/);
    assert.ok(!existsSync(baum) && !(await w.gibtZweig("modul")));
  });

  test("anderer Inhalt mittendrin, der sich mit dem Zweig nicht verträgt: rot bleibt unveröffentlicht", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("stil", (o) => stil(o, 4));
    const anderer = await w.andererChat();
    w.beimPush(1, anderer(`echo 'export const a = 1; // ROT' > docs/js/a.js`));

    const r = await w.uebernehmen("stil");
    assert.equal(r.status, 3, r.aus);
    assert.match(r.aus, /Prüfung: ROT \(Tests\)/);
    assert.equal(w.laeufe(), 2);
    assert.equal(await w.aufOrigin(), await w.kopf(), "main ist vorgespult, sonst nichts");
    assert.doesNotMatch((await w.aufOriginDatei("docs/style.css")).aus, /4px/);
    assert.ok(existsSync(baum) && (await w.gibtZweig("stil")));
    await w.keineKopien();
  });

  test("dreimal überholt: Rückgabe 4; ein Fehler beim Push ohne Bewegung beginnt nichts neu", async (t) => {
    const [oft, fest] = await Promise.all([welt(t), welt(t)]);
    await oft.zweig("modul", (o) => schreibe(o, "docs/js/a.js", "export const a = 5;\n"));
    const anderer = await oft.andererChat();
    oft.beimPush(9, anderer(`printf 'body { margin: %spx; }\\n' $n > docs/style.css`));
    await fest.zweig("stil", (o) => stil(o, 4));
    fest.hook(fest.origin, "pre-receive", "echo 'nicht erlaubt' >&2; exit 1");
    const vorher = await fest.kopf();

    const [r, f] = await Promise.all([oft.uebernehmen("modul"), fest.uebernehmen("stil")]);
    assert.equal(r.status, 4, r.aus);
    assert.equal(zaehle(r.aus, "Push: abgewiesen"), 3, r.aus);
    assert.equal(oft.laeufe(), 3);
    assert.match(r.aus, /bei jedem Anlauf überholt/);
    assert.doesNotMatch((await oft.aufOriginDatei("docs/js/a.js")).aus, /a = 5/);
    assert.ok(await oft.gibtZweig("modul"));
    assert.equal(f.status, 4, f.aus);
    assert.match(f.aus, /nicht erlaubt[\s\S]*origin\/main hat sich nicht bewegt/);
    assert.equal(zaehle(f.aus, "Push: abgewiesen"), 1, f.aus);
    assert.equal(fest.laeufe(), 1);
    assert.equal(await fest.aufOrigin(), vorher);
    assert.equal(await fest.kopf(), vorher);
  });

  test("nur TODO.md mittendrin: kein zweiter Testlauf, der fremde Stand bleibt, unsere Zeile ist abgehakt – auch wenn der Zweig die Prüfung ändert", async (t) => {
    const [w, selbst] = await Promise.all([welt(t), welt(t)]);
    await w.zweig("stil", (o) => stil(o, 4));
    w.beimPush(2, (await w.andererChat())(`if [ $n = 0 ]; then ${todoZeile(4)}; else ${todoZeile(5)}; fi`));
    await selbst.zweig("werkzeug", (o) => appendFileSync(join(o, "tools/tests.mjs"), "// Kommentar\n"));
    selbst.beimPush(1, (await selbst.andererChat())(todoZeile(4)));

    const [r, s] = await Promise.all([w.uebernehmen("stil", "--erledigt", "TD-3", "drei, fertig"), selbst.uebernehmen("werkzeug")]);
    assert.equal(r.status, 0, r.aus);
    assert.equal(zaehle(r.aus, "neu ist nur TODO\\.md"), 2, r.aus);
    assert.doesNotMatch(r.aus, /Anlauf \d von/, "zählt nicht zu den drei Anläufen");
    assert.equal(w.laeufe(), 1, r.aus);
    const todo = (await w.aufOriginDatei("TODO.md")).aus;
    assert.match(todo, /- \[ \] TD-2 - zwei\n- \[ \] TD-5 - fremd 5\n- \[ \] TD-4 - fremd 4\n/);
    assert.match(todo, new RegExp(`- \\[x\\] TD-3 - drei, fertig \\[${heute()}\\]`));
    assert.equal(await w.aufOrigin(), await w.kopf());
    await w.stimmt();

    assert.equal(s.status, 0, s.aus);
    assert.match(s.aus, /neu ist nur TODO\.md[\s\S]*in diesem Lauf am selben Inhalt schon grün/);
    assert.equal(selbst.laeufe(), 2, "Schranke und einmal alle Testdateien, beides nur im ersten Anlauf");
    assert.match((await selbst.aufOriginDatei("TODO.md")).aus, /fremd 4/);
    assert.equal(await selbst.aufOrigin(), await selbst.kopf());
  });

  test("Konflikt mit dem, was mittendrin kam: Rückgabe 2, git merge main im Worktree hilft", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("kopf", (o) => ersetze(o, "docs/viewer/index.html", "<h1>Viewer</h1>", "<h1>Blatt</h1>"));
    w.beimPush(1, (await w.andererChat())("sed -i 's/Viewer<.h1>/Noten<\\/h1>/' docs/viewer/index.html"));

    const eins = await w.uebernehmen("kopf");
    assert.equal(eins.status, 2, eins.aus);
    assert.match(eins.aus, /git merge main, lösen/);
    assert.equal(await w.kopf(), await w.aufOrigin(), "main ist vorgespult, sonst nichts");

    assert.notEqual((await w.lauf("git", ["merge", "main"], baum)).status, 0);
    schreibe(baum, "docs/viewer/index.html", lies(w.repo, "docs/viewer/index.html").replace("Noten", "Notenblatt"));
    await w.git(["commit", "-qam", "gelöst"], baum);
    const zwei = await w.uebernehmen("kopf");
    assert.equal(zwei.status, 0, zwei.aus);
    assert.match((await w.aufOriginDatei("docs/viewer/index.html")).aus, /Notenblatt/);
  });

  test("die zweite Übernahme stellt sich an und prüft dann den neuen Stand; Strg+C beim Warten bricht sauber ab", async (t) => {
    const w = await welt(t);
    await w.zweig("stil", (o) => stil(o, 4));
    await w.zweig("modul", (o) => schreibe(o, "docs/js/a.js", "export const a = 5;\n"));
    const erste = await w.haengen("stil");
    const vorher = await w.kopf();

    const ab = w.starte("python3", ["tools/uebernehmen.py", "modul"]);
    await bisAusgabe(ab.p, /wartet auf/);
    ab.p.kill("SIGINT");
    const abgebrochen = await ab.ende;
    assert.equal(abgebrochen.status, 130, abgebrochen.aus);
    assert.match(abgebrochen.aus, /^Abgebrochen – nichts veröffentlicht/m);
    assert.doesNotMatch(abgebrochen.aus, /Traceback|Vorprüfung/);

    const zweite = w.starte("python3", ["tools/uebernehmen.py", "modul"]);
    await bisAusgabe(zweite.p, /wartet auf die Übernahme von stil, seit 0 min[\s\S]*wartet auf/);   // lebt noch
    await new Promise((f) => setTimeout(f, 800));
    assert.equal(await w.kopf(), vorher);
    erste.weiter();
    const [a, b] = await Promise.all([erste.ende, zweite.ende]);
    assert.equal(a.status, 0, a.aus);
    assert.equal(b.status, 0, b.aus);
    assert.match(b.aus, /frei – jetzt dran[\s\S]*Schritt 1\/7 Vorprüfung/);
    assert.match(b.aus, /^Dauer: [\d.]+ (s|min), davon [\d.]+ (s|min) gewartet$/m);
    assert.match(a.aus, /^Dauer: [\d.]+ (s|min)$/m);
    assert.equal(w.laeufe(), 2);
    assert.match((await w.aufOriginDatei("docs/style.css")).aus, /4px/);
    assert.match((await w.aufOriginDatei("docs/js/a.js")).aus, /a = 5/);
    assert.equal(await w.aufOrigin(), await w.kopf());
    await w.stimmt();
  });

  test("--direkt mit TODO.md wartet auf keine Übernahme; Fremdes im Haupt-Checkout bleibt", async (t) => {
    const w = await welt(t);
    await w.zweig("stil", (o) => stil(o, 4));
    const erste = await w.haengen("stil");
    appendFileSync(join(w.repo, "README.md"), "fremde Zeile\n");   // ein anderer Chat, vorgemerkt
    await w.git(["add", "README.md"]);
    schreibe(w.repo, "docs/fremd.txt", "x\n");
    ersetze(w.repo, "TODO.md", "- [ ] TD-2 - zwei", "- [ ] TD-2 - zwei, ergänzt");
    // origin hat die Zeile schon, der Push ist aber noch nicht zurück: genau jetzt darf die erste weiterlaufen
    const angekommen = join(w.dir, "angekommen");
    appendFileSync(join(w.origin, "hooks/post-receive"), `if git log -1 --format=%s main | grep -q '^TODO'; then : > '${angekommen}'; sleep 1; fi\n`);

    const zweite = w.starte("python3", ["tools/uebernehmen.py", "--direkt", "-m", "TODO: ergänzt", "-m", "Zweiter Absatz", "TODO.md"]);
    for (const bis = Date.now() + FRIST; !existsSync(angekommen); await kurz()) assert.ok(Date.now() < bis, "der Push kommt nicht an");
    erste.weiter();
    const r = await zweite.ende;
    assert.equal(r.status, 0, r.aus);
    assert.doesNotMatch(r.aus, /wartet|Prüfung/);
    assert.match((await w.aufOriginDatei("TODO.md")).aus, /zwei, ergänzt/);
    const a = await erste.ende;
    assert.equal(a.status, 0, a.aus);
    assert.match(a.aus, /neu ist nur TODO\.md/);
    assert.equal(w.laeufe(), 1);
    assert.match((await w.aufOriginDatei("TODO.md")).aus, /zwei, ergänzt/);
    assert.match((await w.aufOriginDatei("docs/style.css")).aus, /4px/);
    const todoCommit = await w.git(["log", "-1", "--format=%H", "--", "TODO.md"]);
    assert.equal(await w.git(["log", "-1", "--format=%B", todoCommit]), "TODO: ergänzt\n\nZweiter Absatz");
    assert.equal(await w.git(["log", "-1", "--format=", "--name-only", todoCommit]), "TODO.md");
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.equal(await w.status(), "M  README.md\n?? docs/fremd.txt");
  });

  test("--direkt mit anderem wartet, committet erst dann, stempelt, prüft am neuen Stand und pusht", async (t) => {
    const w = await welt(t);
    await w.zweig("modul", (o) => schreibe(o, "docs/js/a.js", "export const a = 5;\n"));
    const erste = await w.haengen("modul");
    stil(w.repo, 8);
    schreibe(w.repo, "docs/fremd.txt", "x\n");
    const vorher = await w.kopf();

    const zweite = w.starte("python3", ["tools/uebernehmen.py", "--direkt", "-m", "Stil: acht", "docs/style.css"]);
    await bisAusgabe(zweite.p, /wartet auf die Übernahme von modul/);
    await new Promise((f) => setTimeout(f, 1100));
    assert.equal(await w.kopf(), vorher, "beim Warten ist nichts committet");
    assert.equal(await w.status(), "M docs/style.css\n?? docs/fremd.txt");
    erste.weiter();
    const [a, b] = await Promise.all([erste.ende, zweite.ende]);
    assert.equal(a.status, 0, a.aus);
    assert.equal(b.status, 0, b.aus);
    assert.match(b.aus, /Schritt 3\/5 Prüfung: grün/);
    assert.match(b.aus, /^Dauer: [\d.]+ (s|min), davon [\d.]+ (s|min) gewartet$/m);
    assert.equal(w.laeufe(), 2);
    assert.match((await w.aufOriginDatei("docs/style.css")).aus, /8px/);
    assert.match((await w.aufOriginDatei("docs/js/a.js")).aus, /a = 5/);
    assert.match(await w.git(["log", "-2", "--format=%s"]), /Versionsstempel [0-9a-f]{8} nach dem direkten Commit\nStil: acht$/);
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.equal(await w.status(), "?? docs/fremd.txt");
    await w.stimmt();
    await w.keineKopien();
  });

  test("--direkt: Ordner und Muster, rot, fremde Änderungen, selbst gestempelt, kaputte TODO.md, Konflikt – nichts geht online; der genannte Weg führt weiter", async (t) => {
    const w = await welt(t);
    const vorher = await w.kopf();
    const unveraendert = async (status, muster, ...args) => {
      const stand = await w.status(), dort = await w.aufOrigin();
      const r = await w.direktPush(...args);
      assert.equal(r.status, status, r.aus);
      assert.match(r.aus, muster);
      assert.equal(await w.aufOrigin(), dort);
      assert.equal(await w.kopf(), vorher);
      assert.equal(await w.status(), stand);
      await w.keineKopien();
      return r;
    };
    await unveraendert(1, /Nichts zu veröffentlichen/);
    await unveraendert(1, /-m '<Text>'/, "docs/style.css");
    await unveraendert(1, /nichts geändert/, "-m", "x", "docs/style.css");
    await unveraendert(1, /weder --erledigt noch --trocken/, "--trocken");

    // nur einzeln genannte Dateien: ein Ordner oder „.“ nähme Fremdes mit, ein Muster greift nie
    schreibe(w.repo, "docs/fremd.txt", "gehört wem anderen\n");
    stil(w.repo, 3);
    for (const pfad of ["docs", "."]) await unveraendert(1, /nur einzeln genannte Dateien[\s\S]*docs\/fremd\.txt/, "-m", "x", pfad);
    await unveraendert(1, /ist gescheitert/, "-m", "x", "docs/*.css");
    await unveraendert(1, /liegt nicht im Repo/, "-m", "x", "../pages/viewer/index.html");
    rmSync(join(w.repo, "docs/fremd.txt"));
    await w.stempeln();   // selbst gestempelt: die Meldung sagt, was zu tun ist, und nimmt nichts zurück
    await unveraendert(1, /nur in den \?v=-Stempeln[\s\S]*git checkout HEAD -- docs\/index\.html docs\/viewer\/index\.html docs\/viewer\/viewer\.js /, "-m", "x", "docs/style.css");
    await w.git(["checkout", "-q", "docs"]);

    schreibe(w.repo, "docs/js/a.js", "export const a = 1; // ROT\n");
    await unveraendert(3, /Prüfung: ROT \(Tests\)/, "-m", "rot", "docs/js/a.js");
    appendFileSync(join(w.repo, "docs/viewer/viewer.js"), "// fremd\n");   // würde gestempelt und gehört wem anderen
    await unveraendert(1, /docs\/viewer\/viewer\.js/, "-m", "x", "docs/js/a.js");
    await w.git(["checkout", "-q", "docs"]);

    appendFileSync(join(w.repo, "TODO.md"), "- lose Zeile\n");
    await unveraendert(3, /TODO\.md hat nicht die richtige Form/, "-m", "x", "TODO.md");
    await w.git(["checkout", "-q", "TODO.md"]);

    // Konflikt in TODO.md und einer zweiten Datei: die genannten Befehle führen wirklich weiter, nichts geht verloren
    const anderer = await w.andererChat();
    await w.gut("sh", ["-c", anderer(`printf 'body { margin: 7px; }\\n' > docs/style.css && ${todoZeile(4)}`)]);
    stil(w.repo, 3);
    ersetze(w.repo, "TODO.md", "- [ ] TD-2 - zwei", "- [ ] TD-2 - zwei\n- [ ] TD-5 - meine\n- [ ] TD-6 - eines dritten Chats, uncommittet");
    ersetze(w.repo, "TODO.md", "Kennung: TD-4", "Kennung: TD-7");
    const meins = ["-m", "x", "TODO.md", "docs/style.css"];
    const r = await unveraendert(2, /Konflikt[\s\S]*docs\/style\.css[\s\S]*Kopien davon[\s\S]*So geht es/, ...meins);
    const kopien = /liegen unter (\S+)\.$/m.exec(r.aus)[1];
    assert.match(lies(kopien, "TODO.md"), /eines dritten Chats/);
    await gehen(w, r.aus);
    schreibe(w.repo, "TODO.md", lies(w.repo, "TODO.md").replace(/^(<{7}|={7}|>{7}).*\n/gm, "").replace("Nächste Kennung: TD-5\n", ""));
    stil(w.repo, 3);
    const noch = await w.direktPush(...meins);
    assert.equal(noch.status, 0, noch.aus);
    const dort = (await w.aufOriginDatei("TODO.md")).aus;
    for (const zeile of ["TD-4 - fremd 4", "TD-5 - meine", "eines dritten Chats"]) assert.ok(dort.includes(zeile), zeile);
    assert.match((await w.aufOriginDatei("docs/style.css")).aus, /3px/);
    assert.equal(await w.status(), "");
  });

  test("--direkt: ohne Dateien geht, was auf main liegt; ein veralteter Haupt-Checkout wird nachgezogen; Auseinandergelaufenes nie umgeschrieben", async (t) => {
    const w = await welt(t);
    // netto nur TODO.md, im Verlauf aber mehr: das geht nicht ungeprüft online
    ersetze(w.repo, "TODO.md", "- [ ] TD-3 - drei", "- [ ] TD-3 - drei, liegt schon");
    await w.git(["commit", "-qam", "TODO liegt schon auf main"]);
    stil(w.repo, 3);
    await w.git(["commit", "-qam", "und ein Stil"]);
    await w.git(["revert", "--no-edit", "HEAD"]);
    // mit Dateiangabe gehen ungepushte Commits (vielleicht eines anderen Chats) nicht stillschweigend mit
    const anfang = await w.aufOrigin();
    appendFileSync(join(w.repo, "README.md"), "meins\n");
    const mit = await w.direktPush("-m", "x", "README.md");
    assert.equal(mit.status, 1, mit.aus);
    assert.match(mit.aus, /ungepushte Commits[\s\S]*[0-9a-f]{7,} und ein Stil[\s\S]*--direkt ohne Dateien[\s\S]*nicht anfassen/);
    assert.equal(await w.aufOrigin(), anfang);
    await w.git(["checkout", "-q", "README.md"]);

    const eins = await w.direktPush();
    assert.equal(eins.status, 0, eins.aus);
    assert.match(eins.aus, /Schritt 3\/5 Prüfung: grün/);
    assert.match((await w.aufOriginDatei("TODO.md")).aus, /liegt schon/);
    assert.equal(await w.aufOrigin(), await w.kopf());
    await w.stimmt();

    // origin ist voraus, main hinkt nach: die eigene Änderung an einer Datei, die auch dort neu gestempelt wurde
    const anderer = await w.andererChat();
    await w.gut("sh", ["-c", anderer(`printf 'body { margin: 7px; }\\n' > docs/style.css`)]);
    ersetze(w.repo, "docs/viewer/index.html", "<h1>Viewer</h1>", "<h1>Blatt</h1>");
    // … und jemand pusht noch während des Pushs eine TODO-Zeile
    w.beimPush(1, anderer(todoZeile(4)));
    const zwei = await w.direktPush("-m", "Kopf", "docs/viewer/index.html");
    assert.equal(zwei.status, 0, zwei.aus);
    assert.match(zwei.aus, /neu ist nur TODO\.md/);
    assert.match((await w.aufOriginDatei("docs/viewer/index.html")).aus, /Blatt/);
    assert.match((await w.aufOriginDatei("docs/style.css")).aus, /7px/);
    assert.match((await w.aufOriginDatei("TODO.md")).aus, /fremd 4/);
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.equal(await w.status(), "");
    await w.stimmt();

    await w.gut("sh", ["-c", anderer(`printf 'body { margin: 9px; }\\n' > docs/style.css`)]);
    await w.git(["commit", "-q", "--allow-empty", "-m", "fremder Chat, ungepusht"]);
    const vorher = await w.kopf(), dort = await w.aufOrigin();
    for (const args of [[], ["-m", "x", "TODO.md"]]) {
      if (args.length) ersetze(w.repo, "TODO.md", "- [ ] TD-2 - zwei", "- [ ] TD-2 - zwei!");
      const r = await w.direktPush(...args);
      assert.equal(r.status, 1, r.aus);
      assert.match(r.aus, args.length ? /ungepushte Commits[\s\S]*fremder Chat, ungepusht/ : /auseinandergelaufen/);
      assert.equal(await w.kopf(), vorher);
      assert.equal(await w.aufOrigin(), dort);
    }
    assert.equal(await w.status(), "M TODO.md");
  });

  test("--direkt mit neuer, geänderter, gelöschter und ausführbar gemachter Datei; lässt sich main nicht vorspulen, führt der genannte Weg weiter", async (t) => {
    const w = await welt(t);
    const dateien = ["-m", "Dateien", "docs/neu.txt", "docs/style.css", "README.md"];
    const aendern = (text) => {
      schreibe(w.repo, "docs/neu.txt", `neu ${text}\n`);
      schreibe(w.repo, "docs/style.css", `body { margin: ${text}; }\n`);
      rmSync(join(w.repo, "README.md"), { force: true });
    };
    aendern("1px");
    chmodSync(join(w.repo, "docs/js/a.js"), 0o755);   // nur die Rechte
    // ein --direkt mit TODO.md steckt dabei noch zwischen Push und Nachziehen
    const angekommen = join(w.dir, "angekommen");
    appendFileSync(join(w.origin, "hooks/post-receive"), `if git log -1 --format=%s main | grep -q '^TODO'; then : > '${angekommen}'; sleep 3; fi\n`);
    ersetze(w.repo, "TODO.md", "- [ ] TD-2 - zwei", "- [ ] TD-2 - zwei!");
    const todo = w.starte("python3", ["tools/uebernehmen.py", "--direkt", "-m", "TODO: x", "TODO.md"]);
    for (const bis = Date.now() + FRIST; !existsSync(angekommen); await kurz()) assert.ok(Date.now() < bis, "der Push kommt nicht an");
    const r = await w.direktPush(...dateien, "docs/js/a.js");
    assert.equal(r.status, 0, r.aus);
    const erstes = await todo.ende;
    assert.equal(erstes.status, 0, erstes.aus);
    assert.match(await w.git(["ls-tree", "main", "docs/js/a.js"], w.origin), /^100755 /);
    assert.equal(await w.aufOrigin(), await w.kopf());
    assert.equal(await w.status(), "");
    assert.equal((await w.aufOriginDatei("docs/neu.txt")).aus, "neu 1px\n");

    schreibe(w.repo, "docs/neu2.txt", "x\n");
    stil(w.repo, 2);
    rmSync(join(w.repo, "docs/neu.txt"));
    w.imLauf("pre-push", `git -C '${w.repo}' commit -q --allow-empty -m 'fremd während des Laufs'`);
    const zwei = await w.direktPush("-m", "noch einmal", "docs/neu.txt", "docs/neu2.txt", "docs/style.css");
    assert.equal(zwei.status, 7, zwei.aus);
    assert.match(zwei.aus, /Veröffentlicht[\s\S]*So geht es[\s\S]*git merge --no-edit origin\/main/);
    assert.match((await w.aufOriginDatei("docs/style.css")).aus, /2px/);
    assert.notEqual((await w.aufOriginDatei("docs/neu.txt")).status, 0, "dort gelöscht");
    assert.match(lies(w.repo, "docs/style.css"), /2px/);
    assert.equal(lies(w.repo, "docs/neu2.txt"), "x\n");
    assert.ok(!existsSync(join(w.repo, "docs/neu.txt")));

    await gehen(w, zwei.aus);
    assert.equal(await w.status(), "");
    await w.git(["merge-base", "--is-ancestor", "origin/main", "HEAD"]);
    assert.match(lies(w.repo, "docs/style.css"), /2px/);
    assert.ok(!existsSync(join(w.repo, "docs/neu.txt")));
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
    const ab = await nachPushAbbrechen(w, "film");
    assert.equal(ab.status, 130, ab.aus);
    assert.match(ab.aus, /schon veröffentlicht.*git merge origin\/main\nWorktree und Zweig bleiben, dort liegt ein Film-Bau/);
    assert.doesNotMatch(ab.aus, /worktree remove/);
    assert.equal(await w.aufOrigin(), await w.kopf());

    // --direkt ebenso, main dabei nicht nachgezogen: die Meldung nennt den Weg für die eigene Datei
    w.imLauf("pre-push", `git -C '${w.repo}' commit -q --allow-empty -m fremd`);
    stil(w.repo, 6);
    const eigen = await nachPushAbbrechen(w, "--direkt", "-m", "Stil", "docs/style.css");
    assert.equal(eigen.status, 130, eigen.aus);
    assert.match(eigen.aus, /schon veröffentlicht[\s\S]*So geht es[\s\S]*git checkout HEAD -- docs\/style\.css/);
  });

  test("ein Signal mitten im Vorspulen von main wartet; git läuft dabei in eigener Sitzung", async (t) => {
    const w = await welt(t);
    await w.zweig("stil", (o) => stil(o, 4));
    await w.direkt((o) => schreibe(o, "docs/js/a.js", "export const a = 2;\n"));
    await w.git(["reset", "-q", "--hard", "HEAD~1"]);   // so spult schon die Vorprüfung vor
    const gruppen = join(w.dir, "gruppen");
    // nach jedem Vorspulen im Haupt-Checkout: Signal an das Werkzeug, dazu die Prozessgruppen von git und Werkzeug
    w.imLauf("post-merge", `[ "$(pwd -P)" = "$(cd '${w.repo}' && pwd -P)" ] || exit 0
pid=$(head -n 1 .git/uebernehmen.lock)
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

  test("--trocken ändert nichts und wartet nicht; eine verwaiste Sperre zählt nicht", async (t) => {
    const w = await welt(t);
    const baum = await w.zweig("stil", (o) => stil(o, 4));
    await w.direkt((o) => schreibe(o, "docs/js/a.js", "export const a = 2;\n"));
    await w.git(["reset", "-q", "--hard", "HEAD~1"]);   // main hinkt origin nach
    const vorher = await w.kopf(), dort = await w.aufOrigin();

    const halter = spawn("python3", ["-c", "import fcntl,sys,time\nf=open(sys.argv[1],'w'); fcntl.flock(f, fcntl.LOCK_EX); f.write('1\\nanderer\\n%d\\n' % time.time()); f.flush(); print('da', flush=True); time.sleep(60)",
      join(w.repo, ".git/uebernehmen.lock")]);
    t.after(() => halter.kill("SIGKILL"));
    await new Promise((da) => halter.stdout.once("data", da));
    const besetzt = await w.uebernehmen("stil", "--trocken");
    assert.equal(besetzt.status, 1, besetzt.aus);
    assert.match(besetzt.aus, /Gerade läuft die Übernahme von anderer, seit 0 min\. --trocken wartet nicht/);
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

  test("alle Testdateien (der Zweig ändert die Prüfung): eine, die nicht endet, ist rot und genannt", async (t) => {
    const w = await welt(t);
    // hängt nur unter dem Wächter, also nicht schon in der Attrappe der Suite, die die Schranke ruft
    await w.zweig("haengt", (o) => {
      appendFileSync(join(o, "tools/tests.mjs"), "// Kommentar\n");
      schreibe(o, "tests/haengt.test.mjs", 'if (process.execArgv.some((a) => a.includes("zeitgrenze"))) setInterval(() => {}, 50);\n');
    });
    const vorher = await w.aufOrigin();
    w.env.VK_DATEIGRENZE = "5000";
    const r = await w.uebernehmen("haengt");
    assert.equal(r.status, 3, r.aus);
    assert.match(r.aus, /Zeitgrenze 5 s überschritten: .*haengt\.test\.mjs/);
    assert.match(r.aus, /Prüfung: ROT \(Tests, alle Dateien\)/);
    assert.equal(await w.aufOrigin(), vorher);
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
