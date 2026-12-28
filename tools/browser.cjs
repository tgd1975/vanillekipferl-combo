/* Gemeinsames für die Werkzeuge, die die Seite im Browser öffnen (bilder.cjs, layout-pruefen.cjs, mikro-pruefen.cjs):
 * ein kleiner Server für die Dateien und die Suche nach Treiber und Chrome, dazu die Sperre für schwere Läufe (auch von
 * tools/tests.mjs benutzt). Das Projekt hat kein package.json – der Treiber (playwright-core, für Firefox puppeteer-core)
 * kommt von außerhalb und wird hier nie installiert. */
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os");
const { spawn, spawnSync } = require("child_process");

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".pdf": "application/pdf", ".wav": "audio/wav" };

/** Server auf 127.0.0.1 und einem freien Port (mehrere Läufe stören sich nicht): liefert die Dateien aus `wurzel` unter
 *  den Adressen, die mit `praefix` beginnen; alles andere ist 404. Ordner brauchen den Schrägstrich am Ende. */
function server(wurzel, praefix = "/") {
  const w = path.resolve(wurzel);
  return new Promise((ok, nein) => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      const f = p.startsWith(praefix) ? path.join(w, p.slice(praefix.length)) : null;
      if (!f || !f.startsWith(w + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
    });
    s.on("error", nein);
    s.listen(0, "127.0.0.1", () => ok(s));
  });
}

/** Ein Fehler beim Einrichten (Treiber oder Browser fehlt); die Meldung sagt, was zu tun ist. */
class Fehlt extends Error {}

// Höhere Version zuerst, bei gleicher Version der zuletzt geholte
function neuerZuerst(a, b) {
  const va = a.version.split(/[.-]/).map(Number), vb = b.version.split(/[.-]/).map(Number);
  for (let i = 0; i < 3; i++) if ((vb[i] || 0) !== (va[i] || 0)) return (vb[i] || 0) - (va[i] || 0);
  return b.zeit - a.zeit;
}

/** Ordner des Pakets `name` im Zwischenspeicher von npx (~/.npm/_npx/<hash>/node_modules/), der beste zuerst. */
function npxTreffer(name, cache = process.env.npm_config_cache || path.join(os.homedir(), ".npm")) {
  const npx = path.join(cache, "_npx");
  let ordner = [];
  try { ordner = fs.readdirSync(npx); } catch { return []; }
  return ordner.flatMap((h) => {
    const dir = path.join(npx, h, "node_modules", name);
    try { return [{ dir, version: String(JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).version), zeit: fs.statSync(dir).mtimeMs }]; }
    catch { return []; }
  }).sort(neuerZuerst).map((t) => t.dir);
}

const HOLEN = { "playwright-core": "npx --yes playwright-core --version", "puppeteer-core": "npm exec --yes --package=puppeteer-core -- true" };

/** `require` für einen Treiber von außerhalb: zuerst wie gewohnt (also auch über NODE_PATH), dann aus dem Zwischenspeicher
 *  von npx. */
function lade(name) {
  try { return require(name); }
  catch (e) { if (e.code !== "MODULE_NOT_FOUND" || !e.message.includes(`'${name}'`)) throw e; }
  for (const dir of npxTreffer(name)) {
    try { return require(dir); } catch { /* halb gelöschter Zwischenspeicher: den nächsten */ }
  }
  throw new Fehlt(`${name} nicht gefunden (weder über NODE_PATH noch im Zwischenspeicher von npx).\n` +
    `Einmal holen: ${HOLEN[name] || `npm exec --yes --package=${name} -- true`}`);
}

/** Chromium starten: mit CHROME genau dieses, sonst Playwrights eigenes, sonst das installierte. */
async function starteChrome(chromium, optionen = {}) {
  const gewaehlt = process.env.CHROME;   // ausdrücklich gewählt: nie still ein anderer Browser
  const kandidaten = gewaehlt ? [gewaehlt] : [undefined, "/usr/bin/google-chrome", "/usr/bin/chromium", "/snap/bin/chromium"];
  const fehler = [];
  for (const exe of kandidaten) {   // undefined = Playwrights eigenes Chromium
    try { return await chromium.launch({ ...optionen, executablePath: exe }); }
    catch (e) { fehler.push(`${exe || "Playwright-Chromium"}: ${e.message.split("\n")[0]}`); }
  }
  if (gewaehlt) throw new Fehlt(`Der Browser aus CHROME startet nicht – ${fehler[0]}\nDen Pfad berichtigen oder CHROME weglassen.`);
  throw new Fehlt("Kein Chromium gefunden:\n" + fehler.join("\n") + "\nChrome oder Chromium installieren oder CHROME=<Pfad> setzen.");
}

// Eine Datei für den ganzen Rechner: alle Worktrees und Chats teilen sie
const SPERRE = "/tmp/vanillekipferl-schwerer-lauf.lock";

/** Sperre für einen schweren Lauf (ganze Testsuite, ganze Layout-Prüfung): höchstens einer gleichzeitig. Ist sie vergeben,
 *  sagt das eine Zeile, dann wird gewartet. Sie gilt, solange dieser Prozess lebt – auch nach einem Abbruch bleibt nichts
 *  liegen (`flock` sperrt die hier offene Datei, nicht ihren Namen). Ohne `flock` läuft es mit Hinweis ohne Sperre. */
function sperreNehmen(was, datei = SPERRE) {
  const fd = fs.openSync(datei, "a+");   // nie schließen: damit endet die Sperre
  const flock = (...angaben) => spawnSync("flock", [...angaben, "3"], { stdio: ["ignore", "ignore", "inherit", fd] });
  let r = flock("--nonblock");
  if (r.error) { console.error(`ohne Sperre: flock lässt sich nicht starten (${r.error.code})`); return; }
  if (r.status !== 0) {
    const wer = fs.readFileSync(datei, "utf8").trim();
    console.error(`wartet auf einen anderen schweren Lauf${wer ? ` (${wer})` : ""} …`);
    r = flock();
    if (r.status !== 0) { console.error("ohne Sperre: Warten mit flock ging nicht"); return; }
    console.error(`frei – jetzt läuft: ${was}`);   // ab hier zählt die Zeitgrenze der Schranke
  }
  beschriften(fd, was);
}

// nur für die Zeile der Wartenden
function beschriften(fd, was) {
  fs.ftruncateSync(fd);
  fs.writeSync(fd, `${was} in ${path.resolve(__dirname, "..")}`);
}

/** Dieselbe Sperre, aber ohne die Ereignisschleife anzuhalten: Signal-Handler wirken auch während des Wartens. */
async function sperreAbwarten(was, datei = SPERRE) {
  const fd = fs.openSync(datei, "a+");
  const flock = (...angaben) => new Promise((fertig) => {
    const k = spawn("flock", [...angaben, "3"], { stdio: ["ignore", "ignore", "inherit", fd] });
    const mit = () => k.kill();   // endet dieser Prozess beim Warten, stellt sich flock nicht weiter an
    process.once("exit", mit);
    const ende = (r) => { process.off("exit", mit); fertig(r); };
    k.on("error", (error) => ende({ error }));
    k.on("close", (status) => ende({ status }));
  });
  let r = await flock("--nonblock");
  if (r.error) { console.error(`ohne Sperre: flock lässt sich nicht starten (${r.error.code})`); return; }
  if (r.status !== 0) {
    const wer = fs.readFileSync(datei, "utf8").trim();
    console.error(`wartet auf einen anderen schweren Lauf${wer ? ` (${wer})` : ""} …`);
    r = await flock();
    if (r.status !== 0) { console.error("ohne Sperre: Warten mit flock ging nicht"); return; }
    console.error(`frei – jetzt läuft: ${was}`);
  }
  beschriften(fd, was);
}

module.exports = { server, lade, npxTreffer, starteChrome, sperreNehmen, sperreAbwarten, Fehlt };
