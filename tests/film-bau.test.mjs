// Das Bauen des Einführungsfilms (Konzept filmwerkstatt.md, Stufe 1): Restzeit und Stand, der Vergleich der Seitenbilder
// mit dem letzten Bau, das Ablegen und Holen des Baus, die Prüfsummen ohne Versionsstempel. Ohne Chrome, Netz und
// Schlüssel; braucht python3 (tomllib), ein Test dazu ffmpeg (fehlt es, wird er übersprungen).
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, unlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Fortschritt, dauerText, lastSatz, restGesamt, schrittRest, staende, tmpAufraeumen, vorgaben } from "../film/fortschritt.mjs";
import { standZeilen } from "../film/stand.mjs";
import { ablegen, holen, jpegBreite, maengel } from "../film/ablage.mjs";
import { bauOrdner } from "../film/laeufe.mjs";
import { abweichung, berichtZeilen, bleibend, deutlichste, sichtbar, unterschied, vergleichen, zuordnen } from "../film/vergleich.mjs";
import { beimBau, filmStand, geaendert, gruppe, pruefsumme, standErneuern, standNachFilm, standNachLaeufen, standVerwerfen, WERKZEUG } from "../film/seitenstand.mjs";
import { gepruefMerken, gueltig, kannKlingen, merken, schonGeprueft, unveraendert, urteil, weigerung } from "../film/aktuell.mjs";
import { server } from "../film/seite.mjs";
import { bogenPlan, filmzeit } from "../film/buehne/bogen.mjs";

const weg = [];
const ordner = () => { const o = mkdtempSync(join(tmpdir(), "vk-filmbau-")); weg.push(o); return o; };
test.after(() => { for (const o of weg) rmSync(o, { recursive: true, force: true }); });
const schreibe = (pfad, inhalt = "x") => { mkdirSync(dirname(pfad), { recursive: true }); writeFileSync(pfad, inhalt); };

// ------------------------------------------------------------------ Restzeit und Stand
test("Restzeit: am Anfang gilt die Zeit des letzten Laufs, ab einem Zehntel das wirkliche Tempo", () => {
  assert.equal(schrittRest({ soll: 100, seit: 30 }), 70);
  assert.equal(schrittRest({ soll: 100, seit: 130 }), 0);
  assert.equal(schrittRest({ soll: 100, seit: 5, anteil: 0.05 }), 95);
  assert.equal(schrittRest({ soll: 100, seit: 60, anteil: 0.25 }), 180, "dreimal so langsam wie zuletzt");
  const schritte = [{ id: "a" }, { id: "b" }, { id: "c" }], zeiten = { a: 10, b: 100, c: 50 };
  assert.equal(restGesamt({ schritte, i: 1, seit: 20, anteil: 0.5, zeiten }), 20 + 50);
  assert.equal(dauerText(20), "unter 1 min");
  assert.equal(dauerText(75), "rund 1 min");
  assert.equal(dauerText(600), "rund 10 min");
});

test("Restzeit: ein Satz bei starker Last; die Flöte braucht länger", () => {
  assert.equal(lastSatz(4, 18), null);
  assert.match(lastSatz(12.34, 18), /stark belastet \(Last 12,3 bei 18 Kernen\)/);
  assert.ok(vorgaben("voll+floete").mp4 > vorgaben("voll").mp4);
  assert.equal(vorgaben("szene-entwurf+floete").buehne, vorgaben("szene").buehne);
});

test("Fortschritt: merkt die Zeiten je Art und schreibt den Stand; ein abgebrochener Lauf merkt nichts Halbes", () => {
  const cache = ordner(), aus = [];
  let t = 1_000_000;
  const neu = () => new Fortschritt({ art: "voll", was: "voller Bau", cache, jetzt: () => t, mono: () => t, sag: (x) => aus.push(x),
    schritte: [{ id: "sprache", name: "Sprache" }, { id: "seiten", name: "Seitenläufe" }] });
  const f = neu();
  f.schritt("sprache");
  t += 4000;
  f.schritt("seiten");
  assert.match(aus.at(-1), /^Schritt 2 von 2: Seitenläufe – noch rund 6 min$/);
  t += 200_000;
  f.melde(0.5);
  f.zeile();
  assert.match(aus.at(-1), /Schritt 2 von 2: Seitenläufe, 50 % – noch rund 3 min/);
  f.ende(true);
  assert.deepEqual(JSON.parse(readFileSync(join(cache, "zeiten.json"), "utf8")), { voll: { sprache: 4, seiten: 200 } });
  assert.equal(staende(cache)[0].ende, "fertig");
  // der nächste Lauf rechnet mit den gemessenen Zeiten; ohne ende(true) bleibt nur der fertige Schritt
  const g = neu();
  g.schritt("sprache");
  assert.match(aus.at(-1), /noch rund 3 min/);
  t += 2000;
  g.schritt("seiten");
  t += 9000;
  g.ende(false);
  assert.deepEqual(JSON.parse(readFileSync(join(cache, "zeiten.json"), "utf8")).voll, { sprache: 2, seiten: 200 });
  assert.equal(staende(cache)[0].ende, "abgebrochen");
});

test("Fortschritt: schläft der Rechner, zählt das weder für die Restzeit noch für die gemerkte Zeit", () => {
  const cache = ordner(), aus = [];
  let wand = 1_000_000, mono = 0;
  const vergeht = (ms) => { wand += ms; mono += ms; };
  const f = new Fortschritt({ art: "voll", was: "voller Bau", cache, jetzt: () => wand, mono: () => mono, sag: (x) => aus.push(x),
    schritte: [{ id: "buehne", name: "Bühne" }, { id: "mp4", name: "MP4" }] });
  f.schritt("buehne");
  vergeht(300_000);   // ein langer Schritt, in dem die Uhr nichts tut, ist kein Schlaf
  f.schritt("mp4");
  assert.ok(!aus.some((x) => /geschlafen/.test(x)));
  vergeht(60_000);
  wand += 89 * 60_000;   // Ruhezustand: nur die Wanduhr läuft
  f.melde(0.5);
  f.sprung();
  assert.equal(aus.at(-1), "Der Rechner hat rund 89 min geschlafen – das zählt nicht zur Bauzeit.");
  assert.equal(Math.round(f.rest()), 60);
  vergeht(55_000);
  f.ende(true);
  assert.deepEqual(JSON.parse(readFileSync(join(cache, "zeiten.json"), "utf8")).voll, { buehne: 300, mp4: 115 });
  assert.equal(f.geschlafen, 89 * 60_000);
});

test("Reste abgestürzter Läufe unter tmp/: nur die eigenen Arten, erst nach einem Tag", () => {
  const o = ordner(), alt = new Date(Date.now() - 2 * 24 * 3600 * 1000);
  const namen = ["playwright_chromiumdev_profile-a", ".com.google.Chrome.b", "vk-film-c", "anderes-d"];
  for (const n of namen) { schreibe(join(o, n, "x")); utimesSync(join(o, n), alt, alt); }
  schreibe(join(o, "vk-film-neu", "x"));
  tmpAufraeumen(o);
  assert.deepEqual(readdirSync(o).sort(), ["anderes-d", "vk-film-neu"]);
});

test("Stand: laufende Bauten je in einer Zeile, dazu der zuletzt beendete; ein fehlender Prozess ist abgebrochen", () => {
  const jetzt = Date.parse("2026-12-23T12:00:00");
  const s = (mehr) => ({ pid: 1, worktree: "film-a", was: "voller Bau", schritt: 2, von: 5, name: "Seitenläufe", beginn: jetzt - 360_000, rest: 300, stand: jetzt - 60_000, ende: null, ...mehr });
  const zeilen = standZeilen([s(), s({ pid: 2, worktree: "film-b", was: "Skizze", ende: "fertig", stand: jetzt - 600_000, beginn: jetzt - 780_000 })], { jetzt, laeuft: () => true });
  assert.equal(zeilen.length, 2);
  assert.match(zeilen[0], /^film-a: voller Bau, Schritt 2 von 5 \(Seitenläufe\), seit 11:54 \(6 min\), noch rund 4 min$/);
  assert.match(zeilen[1], /^Zuletzt – film-b: Skizze, fertig, 11:50 nach 3 min$/);
  const tot = standZeilen([s()], { jetzt, laeuft: () => false });
  assert.equal(tot[0], "Kein Bau läuft.");
  assert.match(tot[1], /abgebrochen bei Schritt 2 von 5 \(Seitenläufe\), der Prozess fehlt/);
});

// ------------------------------------------------------------------ Vergleich
test("Vergleich: Szenen finden sich nach Namen, auch verschoben, sonst nach der Nummer", () => {
  const alt = [{ nr: 1, name: "Lawine" }, { nr: 2, name: "Tipp 1" }, { nr: 3, name: "Zuhören" }];
  const neu = [{ nr: 1, name: "Lawine" }, { nr: 2, name: "Neu" }, { nr: 3, name: "Tipp 1" }, { nr: 4, name: "Zuhören" }];
  assert.deepEqual(zuordnen(neu, alt).map((p) => p.alt?.nr ?? null), [1, null, 2, 3]);
  assert.deepEqual(zuordnen([{ nr: 2, name: "Tipp 1: Stimme" }], alt).map((p) => p.alt.nr), [2], "nur umbenannt");
});

// ein künstliches „Seitenbild“: heller Grund, „Textzeilen“ aus dunklen Strichen, ein Knopf
const B = 540, H = 1080;
function seite({ rollen = 0, wort = 0, knopf = true, rauschen = 0, ton = 0, rand = 0 } = {}) {
  const p = Buffer.alloc(B * H * 3, 245);
  const kasten = (x, y, w, h, f) => { for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = x; i < x + w; i++) p.fill(f, (j * B + i) * 3, (j * B + i) * 3 + 3); };
  for (let z = 0; z < 20; z++) for (let c = 0; c < 30; c++) if ((c * 7 + z * 3 + (z === 4 && c < 8 ? wort : 0)) % 4) kasten(30 + c * 14, 100 + z * 40 - rollen, 8, 14, 30);
  if (knopf) kasten(180, 960, 180, 56, 110 + ton);
  if (rand) kasten(150, 0, rand, 7, 30);   // ein Stück Kante am oberen Bildrand
  for (let i = 0; i < p.length; i += 997) p[i] = Math.max(0, p[i] - rauschen);
  return p;
}

test("Vergleich: Rauschen und ein Übergang am Knopf sind gleich; gerollt, anderes Wort, fehlender Knopf fallen auf", () => {
  const a = seite();
  assert.equal(abweichung(a, seite()), 0);
  const istAnders = (x, y) => !!unterschied(x, y);
  assert.equal(istAnders(a, seite({ rauschen: 20 })), false);
  assert.equal(istAnders(a, seite({ ton: 6 })), false, "Knopf um eine Spur heller");
  for (const [was, b] of [["drei Zeilen gerollt", seite({ rollen: 6 })], ["anderes Wort", seite({ wort: 1 })], ["Knopf fehlt", seite({ knopf: false })]]) {
    assert.equal(istAnders(a, b), true, was);
  }
  assert.equal(istAnders(a, seite({ rand: 10 })), true, "70 Pixel (0,012 %): andere Spaltenbreiten am Rand");
  assert.equal(istAnders(a, seite({ rand: 3 })), false, "21 Pixel");
  assert.equal(abweichung(a, a.subarray(3)), 1, "andere Größe");
});

test("Vergleich: eine leichte Farbänderung auf großer Fläche fällt auf, eine kleine Fläche nicht", () => {
  // Grund in einer Farbe, darauf ein Kasten: 200 x 100 Pixel sind 3,4 % der Seite, 50 x 50 sind 0,4 %
  const farbe = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const bild = (hex, breit, hoch) => {
    const p = Buffer.alloc(B * H * 3, 128), f = farbe(hex);
    for (let y = 0; y < hoch; y++) for (let x = 0; x < breit; x++) p.set(f, (y * B + x) * 3);
    return p;
  };
  for (const [vorher, nachher] of [["#fff6e0", "#e6f0ff"], ["#ffffff", "#ffe0e0"], ["#2e7d32", "#2e7d52"]]) {
    const u = unterschied(bild(vorher, 200, 100), bild(nachher, 200, 100));
    assert.ok(u && u.anteil === 0 && u.farbe > 0.03, `${vorher} -> ${nachher}`);
    assert.equal(unterschied(bild(vorher, 50, 50), bild(nachher, 50, 50)), null, "kleine Fläche");
  }
  assert.equal(unterschied(bild("#808080", B, H), bild("#868686", B, H)), null, "6 Stufen auf der ganzen Seite");
});

test("Vergleich: ein kleiner Unterschied zählt erst, wenn er bleibt; ein großer sofort", () => {
  const x = (n, anteil) => ({ n, anteil });
  assert.deepEqual(bleibend([x(120, 0.0013), x(210, 0.006)], 15), [], "einzelne Übergänge (Szene 10 und 11)");
  assert.deepEqual(bleibend([x(30, 0.0005), x(45, 0.0005), x(120, 0.0013)], 15).map((y) => y.n), [30, 45], "ein anderes Wort");
  assert.deepEqual(bleibend([x(90, 0.2)], 15).map((y) => y.n), [90], "ein anderes Bild für einen Augenblick");
});

test("Vergleich: die deutlichsten Stellen liegen mindestens eine Sekunde auseinander", () => {
  const x = (n, anteil) => ({ n, t: n / 30, anteil });
  assert.deepEqual(deutlichste([x(0, 0.01), x(15, 0.5), x(30, 0.4), x(45, 0.3), x(90, 0.2), x(150, 0.1)], 3).map((y) => y.n), [0, 30, 90]);
});

const hatFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
test("Vergleich zweier Ordner: gleich, anders ab der Filmzeit, länger und neu", { skip: !hatFfmpeg && "ffmpeg fehlt" }, async () => {
  const alt = ordner(), neu = ordner();
  const bild = (ziel, farbe) => { mkdirSync(dirname(ziel), { recursive: true }); assert.equal(spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=${farbe}:s=108x216`, "-frames:v", "1", ziel]).status, 0); };
  const szene = (nr, name, start, bilder) => ({ nr, name, start, ende: start + bilder / 30, bilder });
  const f = (o, nr, n) => join(o, "seite", String(nr).padStart(2, "0"), `${String(n).padStart(5, "0")}.jpg`);
  writeFileSync(join(alt, "film.json"), JSON.stringify({ fps: 30, dauer: 2, szenen: [szene(1, "Lawine", 0, 30), szene(2, "Eins", 1, 30), szene(3, "Zwei", 2, 30)] }));
  writeFileSync(join(neu, "film.json"), JSON.stringify({ fps: 30, dauer: 3, raster: 15, szenen: [szene(1, "Lawine", 0, 30), szene(2, "Eins", 5, 45), szene(3, "Zwei", 7, 30), szene(4, "Drei", 8, 15)] }));
  for (const n of [0, 1, 2, 3, 12, 13, 14, 15, 16, 17, 18]) bild(f(alt, 2, n), "white");
  for (const n of [0, 1, 2, 3, 12, 13, 14, 15, 16, 17, 18]) bild(f(alt, 3, n), "white");
  for (const n of [0, 15, 30]) bild(f(neu, 2, n), "white");
  bild(f(neu, 3, 0), "white"); bild(f(neu, 3, 15), "black");
  bild(f(neu, 4, 0), "white");
  const e = await vergleichen(neu, alt);
  assert.deepEqual(e.map((x) => [x.nr, x.alt, x.fotos, x.anders.length, x.ohne]), [[2, 2, 3, 0, 1], [3, 3, 2, 1, 0], [4, null, 1, 0, 1]]);
  assert.equal(e[1].anders[0].t, 7.5);
  assert.deepEqual(berichtZeilen(e), ["Szene 2 (Eins): gleich (Szene ist 0,5 s länger, 1 Fotos ohne Gegenstück)",
    "Szene 3 (Zwei): 1 von 2 Fotos anders, ab 0:07", "Szene 4 (Drei): neu, im letzten Bau nicht vorhanden"]);
  assert.deepEqual(sichtbar(e).map((x) => x.nr), [3, 4]);
});

// ------------------------------------------------------------------ Aktuell
test("Aktuell: die drei Antworten", () => {
  assert.equal(urteil({ geaendert: [] }).code, 0);
  const nichts = urteil({ geaendert: ["docs/viewer/viewer.js"], vergleich: [{ nr: 5, name: "x", alt: 5, anders: [] }] });
  assert.equal(nichts.code, 0);
  assert.match(nichts.zeilen.join("\n"), /zu sehen ist davon nichts:\n {2}docs\/viewer\/viewer\.js\n/);
  const seite = urteil({ geaendert: ["docs/style.css"], vergleich: [{ nr: 5, name: "Singen", alt: 5, fotos: 40, ohne: 0, anders: [{ t: 67.5 }] }], boegen: ["b.jpg"] });
  assert.equal(seite.code, 1);
  assert.match(seite.zeilen.join("\n"), /die Seite sieht in Szene 5 ab 1:07 anders aus \(1 von 40 Fotos\)/);
  const neuer = urteil({ geaendert: ["film/drehbuch.toml", "film/buehne/js/kern.js"] });
  assert.equal(neuer.code, 1);
  assert.match(neuer.zeilen[0], /Drehbuch oder Bühne sind neuer als der Film online/);
});

// ------------------------------------------------------------------ Angesehen (--passt)
test("Angesehen: die angesehene Änderung gilt als gleich, eine neue in derselben Szene wird gemeldet", { skip: !hatFfmpeg && "ffmpeg fehlt" }, async () => {
  const film = ordner(), lauf = ordner(), ziel = join(ordner(), "angesehen");
  const bild = (datei, farbe) => { mkdirSync(dirname(datei), { recursive: true }); assert.equal(spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=${farbe}:s=108x216`, "-frames:v", "1", datei]).status, 0); };
  const f = (o, n) => join(o, "seite", "02", `${String(n).padStart(5, "0")}.jpg`);
  const angaben = JSON.stringify({ fps: 30, dauer: 1.5, raster: 15, szenen: [{ nr: 2, name: "Eins", start: 0, ende: 1.5, bilder: 45 }] });
  for (const o of [film, lauf]) writeFileSync(join(o, "film.json"), angaben);
  for (const n of [0, 1, 2, 3, 12, 13, 14, 15, 16, 17, 18, 27, 28, 29, 30, 31, 32, 33]) bild(f(film, n), "white");
  for (const n of [0, 15, 30]) bild(f(lauf, n), "black");
  const vorher = await vergleichen(lauf, film);
  assert.deepEqual([vorher[0].anders.length, vorher[0].abweichend, vorher[0].gesehen], [3, true, 0]);

  await merken({ film: "abc", szenen: [{ nr: 2, name: "Eins" }], stand: { "film/drehbuch.toml": "1" } }, { quelle: lauf, ziel, datum: "2026-12-23" });
  const nachher = await vergleichen(lauf, film, { angesehen: ziel });
  assert.deepEqual([nachher[0].anders.length, nachher[0].abweichend, nachher[0].gesehen], [0, true, 3]);
  assert.deepEqual(berichtZeilen(nachher), ["Szene 2 (Eins): wie angesehen"]);
  const gemerkt = JSON.parse(readFileSync(join(ziel, "angesehen.json"), "utf8"));
  const u = urteil({ geaendert: ["docs/index.html"], vergleich: nachher, angesehen: gemerkt });
  assert.equal(u.code, 0);
  assert.match(u.zeilen.join("\n"), /neu anders ist nichts \(Szene 2 angesehen am 2026-12-23\)/);

  for (const n of [15, 30]) bild(f(lauf, n), "red");
  const wieder = await vergleichen(lauf, film, { angesehen: ziel });
  assert.deepEqual(wieder[0].anders.map((x) => x.n), [15, 30]);
  assert.equal(urteil({ geaendert: ["docs/index.html"], vergleich: wieder, angesehen: gemerkt }).code, 1);
});

test("Angesehen: gilt nur für denselben Film und nur ohne jede Änderung sofort", () => {
  const gemerkt = { film: "abc", datum: "2026-12-23", szenen: [{ nr: 2 }], stand: { "docs/a.js": "1" } };
  assert.equal(gueltig(gemerkt, "abc"), gemerkt);
  assert.equal(gueltig(gemerkt, "anderer"), null, "anderer Film online");
  assert.equal(gueltig(null, "abc"), null);
  assert.equal(unveraendert(gemerkt, { "docs/a.js": "1" }), true);
  assert.equal(unveraendert(gemerkt, { "docs/a.js": "2" }), false);
  assert.equal(unveraendert(null, null), false);
});

test("--passt weigert sich ohne Lauf, bei anderem Film, nach neuen Änderungen und bei Drehbuch oder Bühne", () => {
  const onlineStand = { "docs/a.js": "1", "film/drehbuch.toml": "d" };
  const lauf = { film: "abc", szenen: [{ nr: 2, name: "Eins" }], stand: { "docs/a.js": "2", "film/drehbuch.toml": "d" } };
  const mit = (l, jetzt = l?.stand, filmSha = "abc") => weigerung(l, { filmSha, onlineStand, jetzt });
  assert.equal(mit(lauf), null);
  assert.match(mit(null), /keinen Lauf/);
  assert.match(mit(lauf, lauf.stand, "neu"), /anderen Film/);
  assert.match(mit(lauf, { ...lauf.stand, "docs/a.js": "3" }), /wieder etwas geändert[\s\S]*docs\/a\.js/);
  for (const p of ["film/drehbuch.toml", "film/buehne/js/kern.js"]) {
    assert.match(mit({ ...lauf, stand: { ...lauf.stand, [p]: "x" } }), /nichts zu bestätigen/, p);
  }
  const anders = urteil({ geaendert: ["docs/a.js"], vergleich: [{ nr: 2, name: "Eins", alt: 2, fotos: 3, ohne: 0, anders: [{ t: 15 }] }] });
  assert.match(anders.zeilen.at(-1), /node film\/aktuell\.mjs --passt/);
  assert.doesNotMatch(urteil({ geaendert: ["film/drehbuch.toml"] }).zeilen.join("\n"), /--passt/);
});

// ------------------------------------------------------------------ Prüfsummen
test("Prüfsummen: Versionsstempel zählen nicht, jede andere Änderung schon", () => {
  const o = ordner(), p = (n, x) => { schreibe(join(o, n), x); return pruefsumme(join(o, n)); };
  const a = p("a.js", 'import x from "./x.js?v=0123abcd";\n// ü\n');
  assert.equal(p("b.js", 'import x from "./x.js?v=ffffffff";\n// ü\n'), a);
  assert.equal(p("c.js", 'import x from "./x.js";\n// ü\n'), a);
  assert.notEqual(p("d.js", 'import x from "./y.js";\n// ü\n'), a);
  assert.notEqual(p("a.jpg", "x?v=0123abcd"), p("b.jpg", "x?v=ffffffff"), "Binärdateien nach Bytes");
  assert.equal(pruefsumme(join(o, "gibtsnicht.js")), "fehlt");
  assert.deepEqual(geaendert({ x: "1", y: "2", z: "3" }, { x: "1", y: "9", w: "4" }), ["w", "y", "z"]);
});

test("Stand des Films: Drehbuch, Werkzeug, Bühne, Liedstück und das Geladene aus docs/", () => {
  const stand = filmStand(["docs/viewer/viewer.js", "film/buehne/index.html", "docs/viewer/gibtsnicht.js"]);
  for (const p of ["film/drehbuch.toml", "film/buehne/index.html", "film/buehne/js/daten.js", "film/buehne/szenen/05-singen.js",
    "docs/viewer/viewer.js", "docs/songs/stille-nacht.json", ...WERKZEUG]) assert.match(stand[p] || "", /^[0-9a-f]{64}$/, p);
  assert.equal(stand["docs/viewer/gibtsnicht.js"], "fehlt");
  assert.equal(stand["film/bauen.mjs"], undefined);
  assert.equal(stand["film/buehne/bogen.mjs"], undefined);
  assert.deepEqual(["film/drehbuch.toml", "film/buehne/js/kern.js", "film/ton.mjs", "docs/style.css"].map(gruppe), ["drehbuch", "buehne", "werkzeug", "seite"]);
});

test("Stand des Films: ein Kommentar im Drehbuch zählt nicht, ein anderer Wert schon", () => {
  const o = ordner(), stand = (toml) => { schreibe(join(o, "film", "drehbuch.toml"), toml); return filmStand([], o)["film/drehbuch.toml"]; };
  const a = stand('stueck = "x"\nfps = 30\n');
  assert.equal(stand('# ein Kommentar\nstueck = "x"\nfps = 30   # noch einer\n'), a);
  assert.notEqual(stand('stueck = "x"\nfps = 25\n'), a);
});

test("stand.json beim Bau: jeder Schritt erneuert nur, was er neu macht", () => {
  // kleine Ordner: ein früherer Bau, danach ändert sich alles
  const o = ordner(), pfade = ["docs/a.js", "film/ton.mjs", "film/video.mjs", "film/buehne/index.html", "film/buehne/js/kern.js"];
  const schreib = (wort, mehr = []) => {
    for (const p of [...pfade, "docs/songs/x.json", ...mehr]) schreibe(join(o, p), wort);
    schreibe(join(o, "film", "drehbuch.toml"), `stueck = "x"\nwort = "${wort}"\n`);
    return filmStand(["docs/a.js", ...mehr.filter((p) => p.startsWith("docs/"))], o);
  };
  const alt = schreib("alt"), neu = schreib("neu", ["docs/b.js"]);
  const anders = (stand) => geaendert(alt, stand).filter((p) => stand[p] === neu[p]);
  const laeufe = standErneuern(alt, neu, { laeufe: true });
  assert.deepEqual(anders(laeufe).filter((p) => p !== "docs/b.js"), geaendert(alt, neu).filter((p) => gruppe(p) !== "buehne" && !["film/video.mjs", "docs/b.js"].includes(p)));
  assert.equal(laeufe["film/video.mjs"], alt["film/video.mjs"]);
  assert.equal(laeufe["film/buehne/js/kern.js"], alt["film/buehne/js/kern.js"]);
  assert.equal(laeufe["docs/b.js"], neu["docs/b.js"]);
  // Bühne und MP4 allein (--nur-film)
  assert.deepEqual(anders(standErneuern(alt, neu, { film: true })), ["film/buehne/index.html", "film/buehne/js/kern.js", "film/video.mjs"]);
  // --szene: Drehbuch neu, Seite und Werkzeug behalten die ältere Prüfsumme, neue Pfade kommen dazu
  const szene = standErneuern(alt, neu, { laeufe: true, teil: true });
  assert.deepEqual(geaendert(alt, szene), ["docs/b.js", "film/drehbuch.toml"]);
  assert.equal(szene["film/drehbuch.toml"], neu["film/drehbuch.toml"]);
  // der volle Bau, beide Schritte nacheinander: alles neu; was nicht mehr geladen wird, fällt weg
  assert.deepEqual(standErneuern(standErneuern({ ...alt, "docs/weg.js": "0" }, neu, { laeufe: true }), neu, { film: true }), neu);
});

test("stand.json gehört zur ganzen MP4: bis dahin wartet der neue Stand in stand-laeufe.json", () => {
  const o = ordner(), lies = (n) => (existsSync(join(o, n)) ? JSON.parse(readFileSync(join(o, n), "utf8")) : null);
  const stand = (wort) => ({ "docs/a.js": wort, "film/drehbuch.toml": wort, "film/video.mjs": wort });
  assert.equal(standNachLaeufen(o, stand("1"), { teil: true }), false, "--szene ohne früheren Stand");
  assert.equal(standNachFilm(o, stand("1")), false, "--nur-film ohne früheren Stand");
  assert.deepEqual(inhalt(o), []);
  // voller Bau
  standNachLaeufen(o, stand("1"));
  assert.equal(lies("stand.json"), null, "nach dem Ton abgebrochen: noch keine MP4");
  standNachFilm(o, stand("1"));
  assert.deepEqual([lies("stand.json"), lies("stand-laeufe.json")], [stand("1"), null]);
  // --szene in voller Größe, Drehbuch geändert: die MP4 ist die alte, stand.json bleibt
  standNachLaeufen(o, stand("2"), { teil: true });
  assert.equal(lies("stand.json")["film/drehbuch.toml"], "1");
  assert.equal(lies("stand-laeufe.json")["film/drehbuch.toml"], "2");
  // --nur-film nimmt den wartenden Stand mit
  standNachFilm(o, stand("3"));
  assert.deepEqual(lies("stand.json"), { "docs/a.js": "1", "film/drehbuch.toml": "2", "film/video.mjs": "3" });
  assert.equal(lies("stand-laeufe.json"), null);
  // fremde Bühne: kein stand.json, der Stand der Läufe bleibt für den nächsten Lauf mit der Bühne im Repo
  standVerwerfen(o);
  assert.equal(lies("stand.json"), null);
  standNachFilm(o, stand("4"));
  assert.equal(lies("stand.json")["film/drehbuch.toml"], "2");
});

test("Stand vom Anfang: was der Server zuerst ausgeliefert hat, gilt, auch wenn sich die Datei danach ändert", async () => {
  const o = ordner();
  schreibe(join(o, "docs", "a.js"), 'import "./x.js?v=0123abcd";');
  const web = await server(o), holeA = async () => (await fetch(`${web.basis}/docs/a.js`)).text();
  try {
    assert.equal(await holeA(), 'import "./x.js?v=0123abcd";');
    const erste = web.geladen.get("docs/a.js");
    assert.equal(erste, pruefsumme(join(o, "docs", "a.js")));
    writeFileSync(join(o, "docs", "a.js"), "geändert");
    assert.equal(await holeA(), "geändert");
    assert.equal(web.geladen.get("docs/a.js"), erste);
    assert.deepEqual(beimBau({ "film/ton.mjs": "t", "docs/songs/x.json": "s" }, web.geladen), { "docs/a.js": erste, "docs/songs/x.json": "s", "film/ton.mjs": "t" });
  } finally { await web.zu(); }
});

test("Ohne Befund geprüft: beim nächsten Mal sofort, nur für denselben Film und denselben Stand", () => {
  const ziel = join(ordner(), "cache", "geprueft.json"), stand = { "docs/a.js": "1" };
  gepruefMerken({ film: "abc", datum: "2026-12-23", stand }, { pfade: ["docs/style.css"], ziel });
  const g = JSON.parse(readFileSync(ziel, "utf8"));
  assert.deepEqual(inhalt(dirname(ziel)), ["geprueft.json"]);
  assert.deepEqual(schonGeprueft(g, "abc", stand), { code: 0, zeilen: ["Aktuell: seit der Prüfung am 2026-12-23 hat sich nichts geändert."] });
  assert.equal(schonGeprueft(g, "anderer", stand), null);
  assert.equal(schonGeprueft(g, "abc", { "docs/a.js": "2" }), null);
  assert.equal(schonGeprueft(null, "abc", stand), null);
  gepruefMerken({ film: "abc", datum: "2026-12-23", stand }, { pfade: ["docs/js/film.js"], ziel });
  assert.match(schonGeprueft(JSON.parse(readFileSync(ziel, "utf8")), "abc", stand).zeilen[1], /auch den Ton/);
});

test("Hinweis zum Ton: bei Werkzeug, Skripten, Liedern und Klängen der Seite", () => {
  for (const p of ["film/ton.mjs", "docs/js/synth.js", "docs/songs/stille-nacht.json", "docs/klang/x.wav"]) assert.equal(kannKlingen(p), true, p);
  for (const p of ["docs/style.css", "docs/index.html", "docs/viewer/svg/a.svg", "film/drehbuch.toml", "film/buehne/js/kern.js"]) assert.equal(kannKlingen(p), false, p);
  const u = (p) => urteil({ geaendert: [p], vergleich: [] }).zeilen.join("\n");
  assert.match(u("docs/js/synth.js"), /auch den Ton/);
  assert.doesNotMatch(u("docs/style.css"), /auch den Ton/);
});

test("film/online.json: ein Film mit Prüfsumme und Stand", () => {
  const o = JSON.parse(readFileSync(new URL("../film/online.json", import.meta.url), "utf8"));
  assert.deepEqual(Object.keys(o), ["datei", "sha256", "bytes", "dauer", "datum", "commit", "vorher", "stand"]);
  assert.match(o.sha256, /^[0-9a-f]{64}$/);
  if (o.stand === null) return;   // --zurueck holt einen Film, dessen Stand nirgends mehr steht
  assert.ok(Object.keys(o.stand).some((p) => p.startsWith("docs/")));
  for (const s of Object.values(o.stand)) assert.match(s, /^[0-9a-f]{64}$/);
});

// ------------------------------------------------------------------ Bögen
test("Bögen der Skizze: zwei Bilder je Sekunde, je Szene mehrere Bögen zu höchstens 20", () => {
  const plan = bogenPlan({ fps: 30, szenen: [{ nr: 1, start: 0, bilder: 450 }, { nr: 2, start: 15, bilder: 240 }] }, 15);
  assert.deepEqual(plan.map((p) => [p.name, p.zeiten.length]), [["szene-01-1.jpg", 20], ["szene-01-2.jpg", 10], ["szene-02.jpg", 16]]);
  assert.equal(plan[2].zeiten[1], 15.5);
  assert.equal(filmzeit(67.5), "1:07,5");
});

// ------------------------------------------------------------------ Entwurf und Skizze
test("Entwurf und Skizze schreiben in eigene Ordner: film.json, Ton und Fotos des vollen Baus bleiben unberührt", () => {
  const voll = bauOrdner("/b"), entwurf = bauOrdner("/b", { entwurf: true }), skizze = bauOrdner("/b", { skizze: true });
  assert.deepEqual(voll, { ordner: "/b", abfrage: "" });
  assert.deepEqual(entwurf, { ordner: join("/b", "entwurf"), abfrage: "?daten=../build/entwurf/" });
  assert.deepEqual(skizze, { ordner: join("/b", "skizze"), abfrage: "?daten=../build/skizze/" });
  for (const datei of ["film.json", "pegel.json", "ton-vokal.wav", "seite", "buehne-bilder", "einfuehrung.mp4"]) {
    assert.notEqual(join(entwurf.ordner, datei), join(voll.ordner, datei));
  }
});

// ------------------------------------------------------------------ Ablegen und Holen
// ein winziger Bau: eine Szene mit drei Seitenbildern und drei Bühnenbildern
function bau() {
  const o = ordner();
  schreibe(join(o, "film.json"), JSON.stringify({ fps: 30, dauer: 0.1, szenen: [{ nr: 1, bilder: 0 }, { nr: 2, bilder: 3 }] }));
  for (const n of ["00000", "00001", "00002"]) { schreibe(join(o, "seite", "02", `${n}.jpg`), `seite ${n}`); schreibe(join(o, "buehne-bilder", `${n}.png`), `buehne ${n}`); }
  for (const n of ["ton-vokal.wav", "einfuehrung.mp4", "pegel.json", "stand.json", "cache/liste-ab.json"]) schreibe(join(o, n), n);
  for (const n of ["entwurf/einfuehrung-szene-3-entwurf.mp4", "entwurf/film.json", "skizze/film.json", "boegen/x.jpg", "seite-neu/02/00000.jpg", "aktuell/film.json"]) schreibe(join(o, n), n);
  return o;
}
const inhalt = (o) => readdirSync(o).sort();
// eine online.json, die den künstlichen Film nennt
function onlineFuer(mp4 = "einfuehrung.mp4", stand = { "film/drehbuch.toml": "abc" }) {
  const datei = join(ordner(), "online.json");
  writeFileSync(datei, JSON.stringify({ sha256: createHash("sha256").update(mp4).digest("hex"), stand }));
  return datei;
}
const DAZU = ["buehne-bilder", "cache", "einfuehrung.mp4", "film.json", "pegel.json", "seite", "stand.json", "ton-vokal.wav"];

test("Ablegen: prüft, kopiert ohne Entwürfe, Skizze und Bögen und tauscht erst dann", async () => {
  const quelle = bau(), ziel = join(ordner(), "letzter-bau"), online = onlineFuer();
  assert.deepEqual(maengel(quelle), []);
  await ablegen(quelle, { ziel, online });
  assert.deepEqual(inhalt(ziel), DAZU);
  assert.equal(readFileSync(join(ziel, "buehne-bilder", "00002.png"), "utf8"), "buehne 00002");
  // ein zweites Mal ersetzt den ersten; echte Kopie: was danach in der Quelle geschrieben wird, ändert die Ablage nicht
  writeFileSync(join(quelle, "pegel.json"), "neu");
  await ablegen(quelle, { ziel, online });
  writeFileSync(join(quelle, "pegel.json"), "noch neuer");
  assert.equal(readFileSync(join(ziel, "pegel.json"), "utf8"), "neu");
  assert.deepEqual(inhalt(dirname(ziel)), ["letzter-bau"]);
});

test("Ablegen: ein unvollständiger Bau oder zu wenig Platz lassen die Ablage, wie sie ist", async () => {
  const quelle = bau(), ziel = join(ordner(), "letzter-bau"), online = onlineFuer();
  await ablegen(quelle, { ziel, online });
  await assert.rejects(ablegen(quelle, { ziel, online, frei: () => 10 }), /Zu wenig Platz/);
  assert.deepEqual(inhalt(dirname(ziel)), ["letzter-bau"]);
  unlinkSync(join(quelle, "buehne-bilder", "00001.png"));
  await assert.rejects(ablegen(quelle, { ziel, online }), /buehne-bilder: 1 von 3 Bildern fehlen/);
  unlinkSync(join(quelle, "seite", "02", "00002.jpg"));
  unlinkSync(join(quelle, "einfuehrung.mp4"));
  assert.match(maengel(quelle).join("\n"), /seite\/02: 1 von 3[\s\S]*einfuehrung\.mp4 fehlt/);
  assert.deepEqual(inhalt(ziel), DAZU);
});

test("Ablegen: nur der Film online, und nie über einen Ordner, der kein Bau ist", async () => {
  const quelle = bau(), ziel = join(ordner(), "letzter-bau");
  await assert.rejects(ablegen(quelle, { ziel, online: onlineFuer("ein anderer Film") }), /nicht der Film online[\s\S]*--hoch/);
  await assert.rejects(ablegen(quelle, { ziel, online: join(ordner(), "fehlt.json") }), /nicht der Film online/);
  assert.equal(existsSync(ziel), false);
  const fremd = ordner();
  schreibe(join(fremd, "wichtig.txt"));
  await assert.rejects(ablegen(quelle, { ziel: fremd, online: onlineFuer() }), /kein Bau \(ohne film\.json\)/);
  assert.deepEqual(inhalt(fremd), ["wichtig.txt"]);
});

test("Ablegen: nach einem Abbruch kommt der bisherige letzte Bau zurück; Holen nennt, wo er liegt", async () => {
  const quelle = bau(), ziel = join(ordner(), "letzter-bau"), online = onlineFuer();
  await ablegen(quelle, { ziel, online });
  renameSync(ziel, `${ziel}.alt`);   // abgebrochen zwischen den beiden Umbenennungen
  await assert.rejects(holen(join(ordner(), "build"), { quelle: ziel }), /letzter-bau\.alt: node film\/bauen\.mjs --ablegen stellt ihn wieder her/);
  const gesagt = [];
  await assert.rejects(ablegen(join(ordner(), "leer"), { ziel, online, sag: (z) => gesagt.push(z) }), /kein vollständiger Bau/);
  assert.match(gesagt.join("\n"), /wiederhergestellt/);
  assert.deepEqual(inhalt(ziel), DAZU);
});

test("Ablegen: Fotos aus einem Entwurf und eine Skizze werden abgelehnt", () => {
  // Kopf eines JPEG: SOI, dann SOF0 mit Höhe 1053 und Breite 468
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x04, 0x1d, 0x01, 0xd4, 0x01, 0x01, 0x11, 0x00]);
  assert.equal(jpegBreite(jpg), 468);
  assert.equal(jpegBreite(Buffer.from("kein Bild")), null);
  const quelle = bau();
  writeFileSync(join(quelle, "seite", "02", "00000.jpg"), jpg);
  assert.match(maengel(quelle).join("\n"), /aus einem Entwurf \(468 statt 1080/);
  const alt = bau();
  utimesSync(join(alt, "einfuehrung.mp4"), new Date(2020, 0, 1), new Date(2020, 0, 1));
  assert.match(maengel(alt).join("\n"), /einfuehrung\.mp4 ist älter als/);
  writeFileSync(join(quelle, "film.json"), JSON.stringify({ fps: 30, dauer: 0.1, raster: 15, szenen: [] }));
  assert.deepEqual(maengel(quelle), ["film.json gehört zu einer Skizze"]);
});

test("Holen: kopiert den letzten Bau, überschreibt aber keinen, der schon da ist", async () => {
  const quelle = bau(), ablage = join(ordner(), "letzter-bau"), ziel = join(ordner(), "build");
  await ablegen(quelle, { ziel: ablage, online: onlineFuer() });
  schreibe(join(ziel, "skizze", "film.json"));
  schreibe(join(ziel, "cache", "liste-cd.json"));
  await holen(ziel, { quelle: ablage });
  assert.deepEqual(inhalt(ziel), [...DAZU, "skizze"].sort());
  assert.deepEqual(inhalt(join(ziel, "cache")), ["liste-ab.json", "liste-cd.json"]);
  assert.deepEqual(maengel(ziel), []);
  writeFileSync(join(ziel, "pegel.json"), "geändert");
  assert.equal(readFileSync(join(ablage, "pegel.json"), "utf8"), "pegel.json", "keine Hardlinks");
  await assert.rejects(holen(ziel, { quelle: ablage }), /liegt schon ein Bau/);
  await assert.rejects(holen(join(ordner(), "x"), { quelle: join(ordner(), "leer") }), /nicht vollständig/);
  assert.equal(existsSync(join(ziel, ".holen")), false);
});

test("Holen: fehlt im letzten Bau stand.json, kommt sie aus online.json – nur beim selben Film", async () => {
  const alt = bau(), ablage = join(ordner(), "letzter-bau"), online = join(ordner(), "online.json");
  await ablegen(alt, { ziel: ablage, online: onlineFuer() });
  unlinkSync(join(ablage, "stand.json"));
  const stand = { "film/drehbuch.toml": "abc" };
  const eintrag = (mp4) => writeFileSync(online, JSON.stringify({ sha256: createHash("sha256").update(mp4).digest("hex"), stand }));

  const passt = join(ordner(), "build"), gesagt = [];
  eintrag("einfuehrung.mp4");   // der Inhalt der künstlichen MP4
  await holen(passt, { quelle: ablage, online, sag: (z) => gesagt.push(z) });
  assert.deepEqual(JSON.parse(readFileSync(join(passt, "stand.json"), "utf8")), stand);
  assert.match(gesagt.join("\n"), /aus film\/online\.json ergänzt/);
  assert.equal(existsSync(join(ablage, "stand.json")), false, "der letzte Bau bleibt, wie er ist");

  const anderer = join(ordner(), "build");
  eintrag("ein anderer Film");
  gesagt.length = 0;
  schreibe(join(anderer, "stand.json"), "{}");   // Rest eines anderen Baus
  schreibe(join(anderer, "stand-laeufe.json"), "{}");
  await holen(anderer, { quelle: ablage, online, sag: (z) => gesagt.push(z) });
  assert.equal(existsSync(join(anderer, "stand.json")), false);
  assert.equal(existsSync(join(anderer, "stand-laeufe.json")), false);
  assert.match(gesagt.join("\n"), /Hinweis: .*keine stand\.json/);
});
