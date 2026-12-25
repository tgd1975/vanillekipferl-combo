#!/usr/bin/env node
/* Bildschirmfotos der Seite in einem Aufruf (Konzept „Neues Stück schneller“, Abschnitt 4; Skill seite-ansehen).
 *
 * Aufruf, an der Repo-Wurzel:
 *   node tools/bilder.cjs <kennung>            Startseite (erster Bildschirm und Block des Stücks) und je eine Stimme jeder Art
 *                                              des Stücks (erster Bildschirm und ganze Seite), hell und dunkel, groß und Handy
 *   node tools/bilder.cjs --seite gesang/      ohne Kennung nur die genannten Seiten
 *   --docs <Ordner>        andere Fassung von docs/ ansehen (Kopie im Scratchpad, gebaut mit tools/lied.py --docs)
 *   --ziel <Ordner>        dorthin die Bilder (Vorgabe: ein neuer Ordner im Temp-Verzeichnis)
 *   --stimmen a,b          diese Stimmen statt je einer pro Art; `keine` = keine Übungsseite
 *   --blatt [<Blatt>]      dazu das Notenblatt ohne Stimme (z. B. partitur)
 *   --seite <Pfad>         dazu eine Seite, Pfad ab docs/ (mehrfach möglich; samt ?…&… in Anführungszeichen)
 *   --klick <Auswahl>      auf den --seite-Seiten vor dem Foto antippen (CSS-Auswahl, mehrfach möglich, der Reihe nach)
 *   --mikro                mit gefälschtem Mikrofon und erteilter Erlaubnis (Chrome), etwa mit --klick "#startBtn"
 *   --speicher <Schlüssel>=<Wert>  gemerkter Stand (localStorage) vor dem Laden (mehrfach möglich), etwa vk.mikro={"label":"X"}
 *   --nur hell,handy       nur diese Schemata (hell, dunkel) und Größen (gross, handy)
 *
 * Geschützte Stücke: den Passwortdialog füllt das Werkzeug mit dem Probe-Passwort aus – nur damit (die Kopie also mit
 * `--geheim <Scratchpad>/geheim-probe.toml` bauen). Ein anderes Passwort lässt sich nicht angeben.
 * Rückgabewert: 0 = in Ordnung, 1 = die Seite hat Fehler (Konsole, fehlende Datei, fehlender Block, nicht fertig geladen),
 * 2 = Aufruf oder Einrichtung (Playwright, Chrome). Server (freier Port) und Browser beendet es selbst.
 */
const fs = require("fs"), path = require("path"), os = require("os");
const { server, lade, starteChrome, Fehlt } = require("./browser.cjs");

const PROBE_PASSWORT = "Probe-Passwort-nur-fuer-Tests";
const FORMATE = { gross: { viewport: { width: 1280, height: 900 } }, handy: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } };
const SCHEMATA = { hell: "light", dunkel: "dark" };
const GLEICHZEITIG = Math.max(2, Math.min(6, Math.floor(os.cpus().length / 2)));
const WARTEN = 30000;   // nur im Fehlerfall ausgeschöpft; der Rechner darf dabei ausgelastet sein
const AUFRUF = "node tools/bilder.cjs <kennung> [--docs <Ordner>] [--ziel <Ordner>] [--stimmen a,b|keine] [--blatt [<Blatt>]] [--seite <Pfad ab docs/>] [--klick <Auswahl>] [--mikro] [--speicher <Schlüssel>=<Wert>] [--nur hell,dunkel,gross,handy]";

class Aufruf extends Error {}

function lies(argv) {
  const a = { kennung: null, docs: path.resolve(__dirname, "..", "docs"), ziel: null, stimmen: null, blatt: null, seiten: [], klicks: [], mikro: false, speicher: [], formate: Object.keys(FORMATE), schemata: Object.keys(SCHEMATA) };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    const wert = () => { const w = argv[++i]; if (w === undefined || w.startsWith("--")) throw new Aufruf(`${x} braucht eine Angabe`); return w; };
    if (x === "--docs") a.docs = path.resolve(wert());
    else if (x === "--ziel") a.ziel = path.resolve(wert());
    else if (x === "--stimmen") a.stimmen = wert().split(",").filter((s) => s && s !== "keine");
    else if (x === "--blatt") a.blatt = argv[i + 1] !== undefined && !argv[i + 1].startsWith("--") ? argv[++i] : "";
    else if (x === "--seite") a.seiten.push(wert().replace(/^\/?(docs\/)?/, ""));
    else if (x === "--klick") a.klicks.push(wert());
    else if (x === "--mikro") a.mikro = true;
    else if (x === "--speicher") {
      const w = wert(), i = w.indexOf("=");
      if (i < 1) throw new Aufruf("--speicher braucht <Schlüssel>=<Wert>");
      a.speicher.push([w.slice(0, i), w.slice(i + 1)]);
    }
    else if (x === "--nur") {
      const w = wert().split(",");
      const fremd = w.find((n) => !(n in FORMATE) && !(n in SCHEMATA));
      if (fremd) throw new Aufruf(`--nur kennt „${fremd}“ nicht (hell, dunkel, gross, handy)`);
      if (w.some((n) => n in FORMATE)) a.formate = a.formate.filter((n) => w.includes(n));
      if (w.some((n) => n in SCHEMATA)) a.schemata = a.schemata.filter((n) => w.includes(n));
    } else if (x.startsWith("--") || a.kennung !== null) throw new Aufruf(`Unbekannte Angabe „${x}“`);
    else a.kennung = x;
  }
  if (!a.kennung && !a.seiten.length) throw new Aufruf("Kennung des Stücks oder --seite fehlt");
  if (!a.kennung && (a.stimmen || a.blatt !== null)) throw new Aufruf("--stimmen und --blatt brauchen die Kennung des Stücks");
  if (a.klicks.length && !a.seiten.length) throw new Aufruf("--klick braucht --seite");
  if (!fs.existsSync(path.join(a.docs, "index.html"))) throw new Aufruf(`${a.docs} hat keine index.html – --docs zeigt auf eine Fassung von docs/`);
  return a;
}

/** Was fotografiert wird: { name, url (ab docs/), art: start | viewer | seite } */
function seitenListe(a) {
  const liste = [];
  if (a.kennung) {
    const datei = path.join(a.docs, "songs", "index.json");
    const stuecke = JSON.parse(fs.readFileSync(datei, "utf8")).stuecke;
    const s = stuecke.find((x) => x.id === a.kennung);
    if (!s) throw new Aufruf(`Stück „${a.kennung}“ steht nicht in ${datei} (dort: ${stuecke.map((x) => x.id).join(", ")}). Ist es in diese Fassung gebaut?`);
    let stimmen = a.stimmen;
    if (!stimmen) stimmen = s.parts.filter((p, i) => s.parts.findIndex((q) => q.kind === p.kind) === i).map((p) => p.id);
    const fremd = stimmen.find((id) => !s.parts.some((p) => p.id === id));
    if (fremd) throw new Aufruf(`${a.kennung} hat keine Stimme „${fremd}“ (dort: ${s.parts.map((p) => p.id).join(", ")})`);
    const lied = `viewer/?song=${encodeURIComponent(a.kennung)}`;
    liste.push({ name: "start", url: "", art: "start" });
    for (const id of stimmen) liste.push({ name: `uebung-${id}`, url: `${lied}&part=${encodeURIComponent(id)}`, art: "viewer" });
    if (a.blatt !== null) {
      const blaetter = (s.sheets || []).map((b) => b.id || b);
      if (a.blatt && blaetter.length && !blaetter.includes(a.blatt)) throw new Aufruf(`${a.kennung} hat kein Blatt „${a.blatt}“ (dort: ${blaetter.join(", ")})`);
      liste.push({ name: a.blatt ? `noten-${a.blatt}` : "noten", url: a.blatt ? `${lied}&sheet=${encodeURIComponent(a.blatt)}` : lied, art: "viewer" });
    }
  }
  for (const url of a.seiten) {
    let name = "seite-" + (url.replace(/\.html/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "start");
    while (liste.some((x) => x.name === name)) name += "-2";
    liste.push({ name, url, art: url.startsWith("viewer/") ? "viewer" : "seite", eigen: true });
  }
  return liste;
}

// Läuft in der Seite: was steht gerade da?
function stand(art) {
  if (document.querySelector("#sa-pw")) { const f = document.querySelector("dialog.sa .sa-fehler"); return f && f.textContent ? "falsch" : "passwort"; }
  if (document.querySelector(".ladefehler, .ladehinweis")) return "fehler";
  if (art !== "viewer") return "da";
  const rahmen = document.querySelector("#pages iframe");   // Bildkarte (Schüttelei)
  const innen = rahmen && rahmen.contentDocument;
  return document.querySelector("#pages .page svg") || (innen && innen.body && innen.body.children.length) ? "da" : false;
}

async function oeffne(p, seite, basis) {
  await p.goto(basis + seite.url, { waitUntil: "load" });
  for (let versuch = 0; versuch < 4; versuch++) {
    await p.waitForLoadState("networkidle");
    let was;
    try { was = await (await p.waitForFunction(stand, seite.art, { timeout: WARTEN })).jsonValue(); }
    catch { throw new Error(`kein Notenblatt nach ${WARTEN / 1000} s`); }
    if (was === "da") return;
    if (was === "fehler") throw new Error(`die Seite meldet: ${(await p.locator(".ladefehler p, .ladehinweis p").first().textContent()).trim()}`);
    if (was === "falsch") break;
    await p.fill("#sa-pw", PROBE_PASSWORT);
    await p.click("dialog.sa button.prim");
    await p.waitForTimeout(1000);   // Schlüssel ableiten und entschlüsseln
  }
  throw new Error("das Probe-Passwort passt nicht – geschützte Stücke nur aus einer Kopie ansehen, die mit " +
    "`tools/lied.py … --docs <Scratchpad>/seite/docs --geheim <Scratchpad>/geheim-probe.toml` gebaut ist (--docs hier angeben)");
}

async function aufnehmen(browser, basis, { seite, format, schema }, a, melde) {
  const wo = `${seite.name} ${format} ${schema}`, bilder = [];
  const datei = (name) => path.join(a.ziel, `${name}-${format}-${schema}.png`);
  const bild = async (ziel, name, optionen = {}) => { const f = datei(name); await ziel.screenshot({ path: f, animations: "disabled", ...optionen }); bilder.push(f); };
  const ctx = await browser.newContext({ ...FORMATE[format], colorScheme: SCHEMATA[schema], ...(a.mikro ? { permissions: ["microphone"] } : {}) });   // eigener Kontext: nichts gemerkt
  try {
    const p = await ctx.newPage();
    if (a.speicher.length) await p.addInitScript((werte) => { for (const [k, v] of werte) localStorage.setItem(k, v); }, a.speicher);
    p.on("pageerror", (e) => melde(`Seitenfehler: ${e.message.split("\n")[0]}`, wo));
    p.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) melde(`Konsole: ${m.text().split("\n")[0]}`, wo); });
    p.on("response", (r) => { const pfad = new URL(r.url()).pathname; if (r.status() >= 400 && pfad !== "/favicon.ico") melde(`fehlt: ${pfad} (${r.status()})`, wo); });
    p.on("requestfailed", (r) => { const f = r.failure().errorText; if (f !== "net::ERR_ABORTED") melde(`nicht geladen: ${r.url()} (${f})`, wo); });
    try {
      await oeffne(p, seite, basis);
      await p.evaluate(() => document.fonts.ready.then(() => true));
      await p.waitForTimeout(700);   // die Seite richtet sich noch aus (Zuschnitt der Blätter, Strich)
      if (seite.eigen) for (const auswahl of a.klicks) { await p.click(auswahl, { timeout: 5000 }); await p.waitForTimeout(700); }
    } catch (e) { melde(`${seite.name}: ${e.message.split("\n")[0]}`, wo); }   // trotzdem fotografieren: was steht da?
    await bild(p, seite.name);
    if (seite.art === "start") {
      const block = p.locator(`section.song[data-song="${a.kennung}"]`);
      if (!await block.count()) melde(`der Block von „${a.kennung}“ fehlt auf der Startseite`, wo);
      else {
        await block.evaluate((e) => { for (let x = e.parentElement; x; x = x.parentElement) if (x.tagName === "DETAILS") x.open = true; });   // „Frühere Jahre“
        if (!await block.isVisible()) melde(`der Block von „${a.kennung}“ auf der Startseite ist nicht zu sehen`, wo);
        else await bild(block, "block");
      }
    } else {
      // Ganze Seite: das Fenster so hoch machen wie der Inhalt, damit feste Leisten unten bleiben und nichts verdecken; der
      // leere Platz, den die Übungsseite zum Mitblättern unten anhängt, zählt nicht dazu
      await p.addStyleTag({ content: ".pages-ende { display: none !important; }" });
      const { width, height } = FORMATE[format].viewport;
      const hoch = await p.evaluate(() => document.documentElement.scrollHeight);
      await p.setViewportSize({ width, height: Math.max(height, hoch) });
      await p.waitForTimeout(500);
      await bild(p, `${seite.name}-ganz`);
    }
  } catch (e) {
    melde(`${seite.name}: ${e.message.split("\n")[0]}`, wo);
  } finally { await ctx.close(); }
  return bilder;
}

async function lauf() {
  const beginn = Date.now();
  const a = lies(process.argv.slice(2));
  const seiten = seitenListe(a);
  const { chromium } = lade("playwright-core");
  const browser = await starteChrome(chromium, a.mikro ? { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } : {});
  const fehler = new Map();   // Meldung → wo
  const melde = (text, wo) => { if (!fehler.has(text)) fehler.set(text, new Set()); fehler.get(text).add(wo); };
  const auftraege = seiten.flatMap((seite) => a.formate.flatMap((format) => a.schemata.map((schema) => ({ seite, format, schema }))));
  const bilder = [];
  let srv;
  try {
    if (a.ziel) fs.mkdirSync(a.ziel, { recursive: true });
    else a.ziel = fs.mkdtempSync(path.join(os.tmpdir(), `vk-bilder-${a.kennung || "seiten"}-`));
    srv = await server(a.docs, "/docs/");
    const basis = `http://127.0.0.1:${srv.address().port}/docs/`;
    let n = 0;
    await Promise.all(Array.from({ length: GLEICHZEITIG }, async () => {
      while (n < auftraege.length) { const i = n++; bilder[i] = await aufnehmen(browser, basis, auftraege[i], a, melde); }
    }));
  } finally { await browser.close(); if (srv) srv.close(); }

  console.log(`${a.kennung || "Seiten"} aus ${a.docs}`);
  if (fehler.size) {
    console.log(`Fehler (${fehler.size}):`);
    for (const [text, wo] of fehler) console.log(`  ${text}  [${[...wo][0]}${wo.size > 1 ? ` und ${wo.size - 1} weitere` : ""}]`);
  } else console.log("Fehler: keine (Konsole, fehlende Dateien)");
  console.log("Bilder:");
  for (const f of bilder.flat()) console.log(f);
  console.log(`${bilder.flat().length} Bilder in ${((Date.now() - beginn) / 1000).toFixed(1)} s`);
  process.exitCode = fehler.size ? 1 : 0;
}

lauf().catch((e) => {
  if (e instanceof Aufruf) console.error(`${e.message}\nAufruf: ${AUFRUF}`);
  else console.error(e instanceof Fehlt ? e.message : e);
  process.exitCode = 2;
});
