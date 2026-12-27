// Die Werkzeuge, die die Seite im Browser öffnen (tools/browser.cjs, tools/bilder.cjs): Server, Suche nach dem Treiber und
// die Angaben beim Aufruf – ohne Browser und ohne Playwright. Die Bilder selbst sieht sich der Agent an (Skill seite-ansehen).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const WURZEL = new URL("..", import.meta.url).pathname;
const { server, lade, npxTreffer, starteChrome, Fehlt } = createRequire(import.meta.url)("../tools/browser.cjs");

/** Ein Wegwerf-Ordner mit den genannten Dateien. */
function ordner(t, dateien) {
  const dir = mkdtempSync(join(tmpdir(), "vk-browser-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, inhalt] of Object.entries(dateien)) {
    mkdirSync(join(dir, name, ".."), { recursive: true });
    writeFileSync(join(dir, name), inhalt);
  }
  return dir;
}

test("Server: freier Port, nur unter dem Präfix, nichts außerhalb des Ordners", async (t) => {
  const dir = ordner(t, { "kopie/index.html": "Start", "kopie/js/a.js": "1", "geheim.txt": "nein" });
  const a = await server(join(dir, "kopie"), "/docs/"), b = await server(join(dir, "kopie"), "/docs/");
  t.after(() => { a.close(); b.close(); });
  assert.notEqual(a.address().port, b.address().port);
  const hole = (pfad) => fetch(`http://127.0.0.1:${a.address().port}${pfad}`);
  assert.equal(await (await hole("/docs/")).text(), "Start");
  assert.equal((await hole("/docs/js/a.js?v=1")).headers.get("content-type"), "text/javascript; charset=utf-8");
  for (const pfad of ["/", "/docs", "/docs/js", "/docs/fehlt.js", "/docs/..%2fgeheim.txt"]) assert.equal((await hole(pfad)).status, 404, pfad);
});

test("Treiber aus dem Zwischenspeicher von npx: die höchste Version; fehlt er, nennt die Meldung den Befehl", (t) => {
  const paket = (hash, version) => ({
    [`_npx/${hash}/node_modules/vk-treiber/package.json`]: JSON.stringify({ name: "vk-treiber", version, main: "index.js" }),
    [`_npx/${hash}/node_modules/vk-treiber/index.js`]: `module.exports = "${version}";`,
  });
  const cache = ordner(t, { ...paket("aaa", "1.9.0"), ...paket("bbb", "1.60.1"), ...paket("ccc", "1.59.0") });
  const vorher = process.env.npm_config_cache;
  t.after(() => { if (vorher === undefined) delete process.env.npm_config_cache; else process.env.npm_config_cache = vorher; });
  process.env.npm_config_cache = cache;
  assert.deepEqual(npxTreffer("vk-treiber").map((d) => d.split("/").at(-3)), ["bbb", "ccc", "aaa"]);
  assert.equal(lade("vk-treiber"), "1.60.1");
  assert.throws(() => lade("vk-fehlt"), (e) => e instanceof Fehlt && /npm exec --yes --package=vk-fehlt/.test(e.message));
  assert.throws(() => lade("playwright-core-gibt-es-nicht"), Fehlt);
});

test("Chrome: CHROME gilt allein, ohne CHROME der Reihe nach; scheitert alles, sagt die Meldung, was zu tun ist", async (t) => {
  const vorher = process.env.CHROME;
  t.after(() => { if (vorher === undefined) delete process.env.CHROME; else process.env.CHROME = vorher; });
  const versuche = [];   // statt Playwright: merkt die Pfade und startet nur den genannten
  const chromium = (geht) => ({ launch: async ({ executablePath }) => { versuche.push(executablePath); if (executablePath !== geht) throw new Error("fehlt"); return "Browser"; } });

  process.env.CHROME = "/gibt/es/nicht";
  await assert.rejects(starteChrome(chromium("/usr/bin/google-chrome")), (e) => e instanceof Fehlt && /CHROME startet nicht – \/gibt\/es\/nicht/.test(e.message));
  assert.deepEqual(versuche.splice(0), ["/gibt/es/nicht"]);

  delete process.env.CHROME;
  assert.equal(await starteChrome(chromium("/usr/bin/google-chrome")), "Browser");
  assert.deepEqual(versuche.splice(0), [undefined, "/usr/bin/google-chrome"]);
  await assert.rejects(starteChrome(chromium("/nirgends")), (e) => e instanceof Fehlt && /Kein Chromium gefunden[^]*CHROME=<Pfad> setzen/.test(e.message));
});

test("bilder.cjs: falsche Angaben enden mit 2 und dem Aufruf, ein anderes Passwort lässt sich nicht angeben", () => {
  for (const [argumente, meldung] of [
    [[], /Kennung des Stücks oder --seite fehlt/],
    [["gibtsnicht"], /Stück „gibtsnicht“ steht nicht in/],
    [["stille-nacht", "--stimmen", "tuba"], /keine Stimme „tuba“/],
    [["stille-nacht", "--passwort", "x"], /Unbekannte Angabe „--passwort“/],
    [["stille-nacht", "--nur", "schraeg"], /--nur kennt „schraeg“ nicht/],
    [["stille-nacht", "--docs", "tests"], /hat keine index\.html/],
  ]) {
    const lauf = spawnSync(process.execPath, ["tools/bilder.cjs", ...argumente], { cwd: WURZEL, encoding: "utf8" });
    assert.equal(lauf.status, 2, argumente.join(" "));
    assert.match(lauf.stderr, meldung);
    assert.match(lauf.stderr, /Aufruf: node tools\/bilder\.cjs/);
  }
});
