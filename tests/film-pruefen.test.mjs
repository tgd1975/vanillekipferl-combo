// Filmwerkstatt, Stufe 2 (konzept filmwerkstatt.md): film/pruefen.mjs und film/veroeffentlichen.mjs. Ohne Chrome, Netz
// und Schlüssel; GitHub und git sind nachgestellt. Nur der letzte Test braucht ffmpeg und überspringt sich ohne.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { KLEIN, filmzeit, szeneBei, zeile, urteil, technikPunkte, istFaststart, lautheitLesen, stilleLesen, stilleUnerwartet,
  versatz, tonPunkte, bildPruefer, bildPunkte, rahmen } from "../film/pruef-mess.mjs";
import { zuordnen, vergleichen, vergleichZeilen } from "../film/pruef-vergleich.mjs";
import { boegenPlan, szenenPlan, boegenSchreiben, KACHEL } from "../film/pruef-boegen.mjs";
import { pruefeFilm, entwurf } from "../film/pruefen.mjs";
import { hoch, zurueck, sichern, aufraeumen, imRelease, sicherungsName, Weigerung, NAME } from "../film/veroeffentlichen.mjs";
import { filmAdresse } from "../film/live-seite.mjs";
import { laden, gesamtDauer } from "../film/drehbuch.mjs";

const WURZEL = fileURLToPath(new URL("..", import.meta.url));
const sha = (b) => createHash("sha256").update(b).digest("hex");
function wegwerf(t) {
  const d = mkdtempSync(join(tmpdir(), "film-pruefen-"));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  return d;
}
const schreib = (datei, inhalt) => { mkdirSync(dirname(datei), { recursive: true }); writeFileSync(datei, inhalt); };
const json = (datei) => JSON.parse(readFileSync(datei, "utf8"));
const nur = (punkte, ergebnis) => punkte.filter((p) => p.ergebnis === ergebnis).map((p) => p.name);

// ---------------- Zuordnung

const film = (laengen, fps = 30) => {
  let t = 0;
  const szenen = laengen.map((l, i) => { const s = { nr: i + 1, name: `S${i + 1}`, start: t, ende: t + l, bilder: Math.round(l * fps), zeilen: [], tipps: [] }; t += l; return s; });
  return { fps, dauer: t, szenen };
};

test("Zuordnung: nach Szene und Zeit in der Szene; verschobene Längen und neue Szenen fallen auf", () => {
  const gleich = zuordnen(film([2, 3]), film([2, 3]));
  assert.equal(gleich.verschoben, false);
  assert.deepEqual(gleich.paare[1].neu, { ab: 60, bilder: 90 });
  const laenger = zuordnen(film([2, 3]), film([4, 3, 1]));
  assert.equal(laenger.verschoben, true);
  assert.deepEqual(laenger.paare[1], { nr: 2, name: "S2", start: 4, neu: { ab: 120, bilder: 90 }, alt: { ab: 60, bilder: 90 } });
  assert.equal(laenger.paare[2].alt, null);
});

// ein Bau aus winzigen „Bildern“: Verglichen werden nur die Bytes
function bau(ordner, laengen, inhalt = () => null) {
  const f = film(laengen, 4);
  schreib(join(ordner, "film.json"), JSON.stringify(f));
  for (const s of f.szenen) for (let k = 0; k < s.bilder; k++) {
    const nr = String(s.nr).padStart(2, "0"), name = String(k).padStart(5, "0"), ab = Math.round(s.start * 4);
    schreib(join(ordner, "seite", nr, `${name}.jpg`), inhalt("seite", s.nr, k) ?? `Seite ${s.nr} ${k}`);
    schreib(join(ordner, "buehne-bilder", `${String(ab + k).padStart(5, "0")}.png`), inhalt("buehne", s.nr, k) ?? `Bühne ${s.nr} ${k}`);
  }
  return ordner;
}

test("Vergleich: je Szene die anderen Bilder; nach verschobenen Längen zählen die Fotos der Seite", async (t) => {
  const d = wegwerf(t);
  const alt = bau(join(d, "alt"), [2, 3]);
  const neu = bau(join(d, "neu"), [2, 3], (was, nr, k) => (nr === 2 && k >= 4 && k < 8 ? `anders ${was}` : null));
  const v = await vergleichen(alt, neu);
  assert.equal(v.verschoben, false);
  assert.deepEqual([v.szenen[0].seite.anders, v.szenen[0].buehne.anders, v.szenen[1].seite.anders, v.szenen[1].buehne.anders], [0, 0, 4, 4]);
  assert.match(vergleichZeilen(v)[1], /^Szene 2 \(0:02, S2\): Seite 4 von 12 anders \(0:03,0 bis 0:03,8\) · Bühne 4 von 12 anders/);
  const lang = bau(join(d, "lang"), [3, 3], (was, nr) => (was === "buehne" && nr === 2 ? "verschoben" : null));
  const w = await vergleichen(alt, lang), zeilen = vergleichZeilen(w);
  assert.equal(w.verschoben, true);
  assert.match(zeilen[0], /Längen haben sich verschoben.*Fotos der Seite/);
  assert.match(zeilen[1], /Länge 2,0 → 3,0 s · Seite 0 von 8 anders, 4 dazu/);
  assert.equal(w.szenen[1].seite.anders, 0);
  // nach --szene liegen nur die Bühnenbilder einer Szene dort
  rmSync(join(lang, "buehne-bilder", "00000.png"));
  const x = await vergleichen(alt, lang);
  assert.match(x.buehne, /in diesem Bau liegen 23 Bühnenbilder statt 24/);
  assert.equal(x.szenen[0].buehne, null);
});

// ---------------- die Ausgaben von ffmpeg

const EBUR = `[Parsed_ebur128_1 @ 0x779204004800] Summary:

  Integrated loudness:
    I:         -16.0 LUFS
    Threshold: -26.9 LUFS

  Loudness range:
    LRA:         8.7 LU
    Threshold: -37.1 LUFS
    LRA low:   -22.7 LUFS
    LRA high:  -14.0 LUFS

  True peak:
    Peak:       -1.7 dBFS
[out#0/null @ 0x6069c240fc00] video:0KiB audio:32816KiB`;
const STILLE = `[Parsed_silencedetect_0 @ 0x779204004580] silence_start: 24.4486
[Parsed_silencedetect_0 @ 0x779204004580] silence_end: 25.3562 | silence_duration: 0.907604
[silencedetect @ 0x1] silence_start: -0.00133333
[silencedetect @ 0x1] silence_end: 0.6 | silence_duration: 0.6
[silencedetect @ 0x1] silence_start: 173.5`;

test("ffmpeg lesen: Lautheit, echte Spitze und Stille", () => {
  assert.deepEqual(lautheitLesen(EBUR), { lufs: -16, spitze: -1.7 });
  assert.deepEqual(lautheitLesen("nichts"), { lufs: null, spitze: null });
  assert.equal(lautheitLesen(EBUR.replace("-1.7 dBFS", "-inf dBFS")).spitze, -Infinity);
  assert.deepEqual(stilleLesen(STILLE, 175), [[24.4486, 25.3562], [0, 0.6], [173.5, 175]]);
});

test("Stille: unerwartet ist, was lang ist oder in der Mischung nicht still wäre", () => {
  const mischung = [[24.4, 25.4], [60, 62]];
  assert.deepEqual(stilleUnerwartet([[24.45, 25.36], [60, 62.1]], mischung), []);
  assert.deepEqual(stilleUnerwartet([[40, 41]], mischung), [[40, 41]]);
  assert.deepEqual(stilleUnerwartet([[40, 41]], null), []);
  assert.deepEqual(stilleUnerwartet([[100, 104]], [[100, 104]]), [[100, 104]]);
});

test("Versatz: ein um 0,2 s verschobener Ton wird gemessen, ein fremder erkannt", () => {
  let saat = 7;
  const rauschen = (n) => Float32Array.from({ length: n }, () => { saat = (saat * 48271) % 2147483647; return (saat / 2147483647 - 0.5) * 0.4; });
  const sr = 8000, mischung = rauschen(20 * sr);
  const spaet = new Float32Array(mischung.length);
  spaet.set(mischung.subarray(0, mischung.length - 0.2 * sr), 0.2 * sr);
  for (const s of versatz(mischung, mischung, sr)) assert.deepEqual([s.versatz, s.r > 0.99], [0, true]);
  const gemessen = versatz(mischung, spaet, sr);
  assert.equal(gemessen.length, 5);
  for (const s of gemessen) assert.ok(Math.abs(s.versatz - 0.2) < 0.001 && s.r > 0.9, JSON.stringify(s));
  assert.ok(versatz(mischung, rauschen(20 * sr), sr).every((s) => s.r < 0.2));
  const punkt = (stellen) => tonPunkte({ lautheit: { lufs: -16, spitze: -2 }, pegel: null, stellen, stille: [], fps: 30, film: null }).find((p) => p.name === "Versatz");
  assert.match(zeile(punkt(gemessen)), /^✗ Ton · Versatz: 200 ms gegen ton-vokal.wav, der Ton kommt zu spät/);
  assert.equal(punkt(versatz(mischung, mischung, sr)).ergebnis, "ok");
  assert.equal(punkt(null).ergebnis, "offen");
});

test("Ton: Lautheit, Spitze, Sprache über Musik und Stille", () => {
  const pegel = { vokal: { zeilen: [{ szene: 1, t: 9, text: "Servus!", musik: 18 }, { szene: 2, t: 17, text: "Tipp eins", musik: null }] } };
  const alles = (werte) => tonPunkte({ lautheit: { lufs: -16, spitze: -1.7 }, pegel, stellen: [], stille: [], fps: 30, film: null, ...werte });
  assert.deepEqual(nur(alles(), "fehler"), []);
  assert.deepEqual(nur(alles({ lautheit: { lufs: -13, spitze: 1.2 } }), "fehler"), ["Lautheit", "Spitze"]);
  assert.deepEqual(nur(alles({ stille: [[40, 44]] }), "fehler"), ["Stille"]);
  const leise = alles({ pegel: { vokal: { zeilen: [{ szene: 3, t: 32, text: "Der Strich", musik: 5.5 }] } } });
  assert.match(leise.find((p) => p.name === "Sprache über Musik").text, /„Der Strich“ bei 0:32,0 \(Szene 3\) nur 5,5 dB/);
  assert.ok(nur(alles({ pegel: null, stellen: null }), "offen").includes("Sprache über Musik"));
});

// ---------------- Technik

const PROBE = {
  streams: [
    { codec_type: "video", codec_name: "h264", profile: "High", level: 40, width: 1080, height: 1350, r_frame_rate: "30/1", avg_frame_rate: "30/1",
      pix_fmt: "yuv420p", color_primaries: "bt709", color_transfer: "bt709", color_space: "bt709", color_range: "tv", duration: "175.000000" },
    { codec_type: "audio", codec_name: "aac", sample_rate: "48000", channels: 2 },
  ],
  format: { duration: "175.000000" },
};

test("Technik: der Film, wie er sein soll, und was davon abweicht", () => {
  const werte = { probe: PROBE, soll: { fps: 30, dauer: 175 }, bilder: 5250, fehler: "", bytes: 42e6, faststart: true };
  assert.deepEqual(nur(technikPunkte(werte), "fehler"), []);
  assert.deepEqual(nur(technikPunkte({ ...werte, bilder: 5103, probe: { ...PROBE, format: { duration: "170.07" } } }), "fehler"), ["Dauer", "Bildzahl"]);
  assert.deepEqual(nur(technikPunkte({ ...werte, faststart: false, bytes: 60e6, fehler: "Invalid NAL\n" }), "fehler"), ["faststart", "Lesbarkeit", "Größe"]);
  const falsch = structuredClone(PROBE);
  Object.assign(falsch.streams[0], { profile: "Main", color_space: undefined, pix_fmt: "yuv444p" });
  falsch.streams[1].sample_rate = "44100";
  assert.deepEqual(nur(technikPunkte({ ...werte, probe: falsch }), "fehler"), ["Videoformat", "Pixelformat", "Farbraum", "Tonformat"]);
  assert.deepEqual(technikPunkte({ ...werte, probe: null }).map((p) => [p.name, p.ergebnis]), [["Lesbarkeit", "fehler"]]);
});

test("faststart: moov vor mdat, auch mit großen Kästen", () => {
  const kasten = (art, inhalt, gross = false) => {
    const kopf = Buffer.alloc(gross ? 16 : 8);
    kopf.writeUInt32BE(gross ? 1 : 8 + inhalt, 0); kopf.write(art, 4, "latin1");
    if (gross) kopf.writeBigUInt64BE(BigInt(16 + inhalt), 8);
    return Buffer.concat([kopf, Buffer.alloc(inhalt)]);
  };
  const pruefe = (...k) => { const b = Buffer.concat(k); return istFaststart((ab, n) => Buffer.concat([b.subarray(ab, ab + n), Buffer.alloc(n)]).subarray(0, n), b.length); };
  assert.equal(pruefe(kasten("ftyp", 16), kasten("moov", 40), kasten("mdat", 100)), true);
  assert.equal(pruefe(kasten("ftyp", 16), kasten("free", 8, true), kasten("mdat", 100), kasten("moov", 40)), false);
  assert.equal(pruefe(kasten("ftyp", 16)), false);
});

// ---------------- Bild

const PUNKTE = KLEIN.breite * KLEIN.hoehe;
// eine bewegte Szene: ein Verlauf mit einem Klotz, der wandert
function bildNr(i, art = 0) {
  const b = Buffer.alloc(PUNKTE);
  for (let p = 0; p < PUNKTE; p++) b[p] = 60 + ((p % KLEIN.breite) >> 2) + art;
  for (let y = 100; y < 160; y++) b.fill(230, y * KLEIN.breite + (i * 3) % 200, y * KLEIN.breite + (i * 3) % 200 + 50);
  return b;
}
const pruefe = (bilder) => { const p = bildPruefer(30); for (const b of bilder) p.dazu(b); return p.ergebnis(); };
const szene = (n) => Array.from({ length: n }, (_, i) => bildNr(i));
const namen = (e) => nur(bildPunkte(e, 30, film([10])), "fehler");

test("Bild: Bewegung ist in Ordnung; Schwarz, Standbild und ein fremdes Bild fallen auf", () => {
  assert.deepEqual(namen(pruefe(szene(120))), []);
  const schwarz = szene(120);
  schwarz[50] = Buffer.alloc(PUNKTE, 2);
  assert.deepEqual(pruefe(schwarz).schwarz, [{ von: 50, bis: 50 }]);
  assert.deepEqual(namen(pruefe(schwarz)), ["Schwarz oder leer", "Einzelne Bilder"]);
  const stand = szene(120);
  stand.fill(bildNr(40), 40, 100);
  assert.deepEqual(pruefe(stand).stand, [{ von: 40, bis: 99 }]);
  assert.match(zeile(bildPunkte(pruefe(stand), 30, film([10]))[1]), /✗ Bild · Standbild: nichts bewegt sich bei 0:01,3 \(Szene 1\), 2,0 s/);
  const kurz = szene(120);
  kurz.fill(bildNr(40), 40, 60);
  assert.deepEqual(namen(pruefe(kurz)), []);
  const fremd = szene(120);
  fremd[70] = bildNr(5, 90);
  assert.deepEqual(pruefe(fremd).einzeln, [70]);
  // nur ein Stück des Bildes ist für einen Augenblick fremd
  const fleck = szene(120);
  fleck[70] = Buffer.from(fleck[70]);
  fleck[70].fill(0, 200 * KLEIN.breite, 220 * KLEIN.breite);
  assert.deepEqual(pruefe(fleck).einzeln, [70]);
});

test("Bild: eine weiche Blende über Weiß ist gewollt, ein plötzlich leeres Bild nicht", () => {
  const mischen = (a, w) => Buffer.from(a.map((v) => Math.round(v + (245 - v) * w)));
  const blende = szene(120);
  for (let k = -20; k <= 20; k++) blende[60 + k] = mischen(blende[60 + k], Math.min(1, (21 - Math.abs(k)) / 19));
  const e = pruefe(blende);
  assert.equal(e.blenden.length, 1);
  assert.deepEqual(namen(e), []);
  assert.match(bildPunkte(e, 30, null)[0].text, /keines \(weiche Blende/);
  const leer = szene(120);
  for (let k = 60; k < 63; k++) leer[k] = Buffer.alloc(PUNKTE, 245);
  assert.deepEqual(pruefe(leer).leer.map((r) => [r.von, r.bis]), [[60, 62]]);
});

test("Bilder aus einem Strom in beliebigen Stücken", () => {
  const da = [];
  const dazu = rahmen(4, (b, nr) => da.push([nr, b.toString()]));
  for (const s of ["ab", "cdefg", "h", "ijkl", "m"]) dazu(Buffer.from(s));
  assert.deepEqual(da, [[0, "abcd"], [1, "efgh"], [2, "ijkl"]]);
});

test("Ausgabe: Zeiten, Zeilen und Urteil", () => {
  assert.deepEqual([filmzeit(0), filmzeit(59.99, 0), filmzeit(83.5, 2), filmzeit(151.9)], ["0:00,0", "1:00", "1:23,50", "2:31,9"]);
  assert.deepEqual([szeneBei(film([2, 3]), 0), szeneBei(film([2, 3]), 2), szeneBei(film([2, 3]), 99)], [1, 2, 2]);
  assert.equal(urteil([{ ergebnis: "ok" }, { ergebnis: "offen" }]), "Urteil: in Ordnung – 1 von 2 Punkten geprüft, kein Fehler, 1 nicht prüfbar.");
  assert.equal(urteil([{ ergebnis: "ok" }, { ergebnis: "fehler" }]), "Urteil: nicht in Ordnung – 1 Fehler in 2 Punkten.");
});

test("Bögen: ein Bild je Sekunde, jeder Tipp dreimal, jede Grenze, jede Untertitelzeile – höchstens rund 2000 Pixel", () => {
  const f = film([10, 25]);
  f.szenen[0].tipps = [{ t: 4, ziel: "play" }];
  f.szenen[1].zeilen = [{ t: 12, dauer: 2, wer: "K", text: "x" }, { t: 20, dauer: 4, wer: "silben", text: "y" }];
  const plan = boegenPlan(f);
  assert.deepEqual(plan.map((s) => s.name), ["film-01.jpg", "film-02.jpg", "tipps-01.jpg", "grenzen-01.jpg", "untertitel-01.jpg"]);
  for (const s of plan) assert.ok(s.spalten * KACHEL.breite <= 2016 && Math.ceil(s.kacheln.length / s.spalten) * (KACHEL.hoehe + KACHEL.kopf) <= 2016);
  assert.ok(KACHEL.breite >= 380);
  const kacheln = (art) => plan.filter((s) => s.name.startsWith(art)).flatMap((s) => s.kacheln);
  assert.equal(kacheln("film").length, 35);
  assert.deepEqual(kacheln("tipps").map((k) => k.bild), [108, 120, 132]);
  assert.equal(kacheln("tipps")[0].text, "0:03,60 · Szene 1 · play davor");
  assert.deepEqual(kacheln("grenzen").map((k) => k.bild), [298, 299, 300, 301]);
  assert.deepEqual(kacheln("untertitel").map((k) => k.text), ["0:13,00 · Szene 2 · K", "0:22,00 · Szene 2 · Gesang"]);
  const dicht = szenenPlan(f, 2);
  assert.equal(dicht.flatMap((s) => s.kacheln).length, 100);
  assert.deepEqual(dicht[0].kacheln.slice(0, 3).map((k) => k.bild), [300, 307, 315]);
  const ausEntwurf = szenenPlan(f, 2, { entwurf: true })[0];
  assert.deepEqual([ausEntwurf.kacheln[0].bild, ausEntwurf.kacheln[0].text, ausEntwurf.name], [0, "0:10,00 · Szene 2", "szene-02-01.jpg"]);
  assert.throws(() => szenenPlan(f, 9), /Szene 9 steht nicht/);
});

test("Entwurf einer Szene: nur, wenn er neuer ist als der ganze Film", (t) => {
  const d = wegwerf(t);
  const lege = (name, alter) => { schreib(join(d, name), name); const z = new Date(Date.now() - alter * 1000); utimesSync(join(d, name), z, z); };
  lege("einfuehrung.mp4", 100);
  lege("einfuehrung-szene-3-entwurf.mp4", 200);
  assert.equal(entwurf(d, 3), null);
  lege("einfuehrung-vokal-szene-3-entwurf.mp4", 50);
  lege("einfuehrung-szene-3-entwurf.mp4", 10);
  assert.equal(entwurf(d, 3), join(d, "einfuehrung-szene-3-entwurf.mp4"));
  assert.equal(entwurf(d, 4), null);
});

test("Filmseite online: die Adresse aus der Wurzel der Seite", () => {
  assert.equal(filmAdresse("http://127.0.0.1:8000"), "http://127.0.0.1:8000/docs/film/");
  assert.equal(filmAdresse("https://x.example/combo/"), "https://x.example/combo/docs/film/");
  assert.equal(filmAdresse("https://x.example/combo/docs/film/"), "https://x.example/combo/docs/film/");
});

// ---------------- Veröffentlichen

const DAUER = gesamtDauer(laden());
const NEU = Buffer.from("der neue Film"), ALT = Buffer.from("der Film, der online ist");

/* Ein Repo, eine Ablage und ein fertiger Bau im Wegwerf-Ordner, dazu GitHub und git zum Schein */
function werkstatt(t, { imNetz = ALT, film = NEU, pruefung = {}, online = true, letzterBau = true } = {}) {
  const d = wegwerf(t), wurzel = join(d, "repo"), ablage = join(d, "cache"), ordner = join(wurzel, "film", "build");
  mkdirSync(join(wurzel, "film"), { recursive: true });
  mkdirSync(join(wurzel, "docs", "film"), { recursive: true });
  copyFileSync(join(WURZEL, "film", "drehbuch.toml"), join(wurzel, "film", "drehbuch.toml"));
  copyFileSync(join(WURZEL, "docs", "film", "index.html"), join(wurzel, "docs", "film", "index.html"));
  schreib(join(ordner, NAME), film);
  schreib(join(ordner, "geladen.json"), JSON.stringify(["docs/index.html"]));
  if (pruefung) schreib(join(ordner, "pruefung.json"), JSON.stringify({ sha256: sha(film), dauer: DAUER, zeit: "2026-12-23T10:00:00Z", ok: true,
    punkte: [{ gruppe: "Ton", name: "Lautheit", ergebnis: "ok" }], ...pruefung }));
  if (letzterBau) schreib(join(ablage, "letzter-bau", NAME), imNetz);
  if (online) schreib(join(wurzel, "film", "online.json"), JSON.stringify({ datei: NAME, sha256: sha(imNetz), bytes: imNetz.length, dauer: 175, datum: "2026-12-20", commit: "aaaaaaa", vorher: null, stand: { a: "1" } }));
  const netz = { datei: imNetz }, befehle = [];
  const gh = (args) => {
    befehle.push(args.slice(0, 2).join(" "));
    if (args[0] === "api") return JSON.stringify({ assets: netz.datei ? [{ name: NAME, size: netz.datei.length, digest: `sha256:${sha(netz.datei)}` }] : [] });
    if (args[1] === "download") { writeFileSync(args[args.indexOf("-O") + 1], netz.datei); return ""; }
    if (args[1] === "upload") { assert.ok(args[3].endsWith(`/${NAME}`), args[3]); netz.datei = readFileSync(args[3]); return ""; }
    throw new Error(`unbekannt: ${args.join(" ")}`);
  };
  const git = (args) => {
    if (args[0] === "rev-parse") return "1234abc\n";
    if (args[0] === "status") return "";
    throw new Error("kein Verlauf");
  };
  const ausgabe = [];
  const opts = { wurzel, ablage, gh, git, stand: (geladen) => Object.fromEntries(geladen.map((p) => [p, "s"])), sag: (z) => ausgabe.push(z),
    warte: async () => {}, heute: new Date(2026, 11, 23) };
  return { wurzel, ablage, bau: ordner, netz, befehle, opts, text: () => ausgabe.join("\n"), online: () => json(join(wurzel, "film", "online.json")) };
}
const sicherungen = (w) => { try { return readdirSync(join(w.ablage, "release-alt")).sort(); } catch { return []; } };

test("--hoch: sichern, hochladen, Prüfsumme vergleichen, online.json schreiben", async (t) => {
  const w = werkstatt(t);
  await hoch(w.opts);
  assert.deepEqual(w.befehle, ["api repos/tgd1975/vanillekipferl-combo/releases/tags/film", "release upload", "api repos/tgd1975/vanillekipferl-combo/releases/tags/film"]);
  assert.deepEqual(w.netz.datei, NEU);
  assert.deepEqual(sicherungen(w), [sicherungsName(sha(ALT))]);
  assert.deepEqual(readFileSync(join(w.ablage, "release-alt", sicherungsName(sha(ALT)))), ALT);
  assert.deepEqual(w.online(), { datei: NAME, sha256: sha(NEU), bytes: NEU.length, dauer: DAUER, datum: "2026-12-23", commit: "1234abc",
    vorher: { datei: NAME, sha256: sha(ALT), bytes: ALT.length, dauer: 175, datum: "2026-12-20", commit: "aaaaaaa" }, stand: { "docs/index.html": "s" } });
  assert.match(w.text(), /Kopie aus dem letzten Bau[\s\S]*Prüfsumme bei GitHub stimmt[\s\S]*--live[\s\S]*--ablegen/);
});

test("--hoch: ohne letzten Bau wird die Sicherung geladen; ohne online.json gilt das Release als vorher", async (t) => {
  const w = werkstatt(t, { letzterBau: false, online: false });
  await hoch(w.opts);
  assert.deepEqual(w.befehle.slice(1, 3), ["release download", "release upload"]);
  assert.equal(w.online().vorher.sha256, sha(ALT));
  assert.equal(w.online().vorher.commit, null);
  assert.match(w.text(), /film\/online\.json fehlt; als „vorher“ gilt/);
});

test("--hoch --probe: alles sagen, nichts hochladen, nichts schreiben", async (t) => {
  const w = werkstatt(t);
  const vorher = readFileSync(join(w.wurzel, "film", "online.json"), "utf8");
  await hoch({ ...w.opts, probe: true });
  assert.deepEqual(w.befehle, ["api repos/tgd1975/vanillekipferl-combo/releases/tags/film"]);
  assert.equal(readFileSync(join(w.wurzel, "film", "online.json"), "utf8"), vorher);
  assert.equal(existsSync(join(w.ablage, "release-alt")), false);
  assert.match(w.text(), /Würde den bisherigen Film sichern[\s\S]*Würde hochladen[\s\S]*Würde film\/online\.json schreiben/);
});

test("--hoch weigert sich: ohne Prüfung, fremde Prüfsumme, mit ✗, anderes Drehbuch, alte Filmseite, ohne Stand", async (t) => {
  const nein = async (w, satz, opts = {}) => {
    await assert.rejects(hoch({ ...w.opts, ...opts }), (e) => e instanceof Weigerung && satz.test(e.message));
    assert.deepEqual(w.befehle.filter((b) => b.startsWith("release")), []);
    assert.deepEqual(sicherungen(w), []);
    assert.equal(w.online().sha256, sha(ALT));
  };
  await nein(werkstatt(t, { pruefung: null }), /Nicht hochgeladen: Prüfung – es gibt keine/);
  await nein(werkstatt(t, { pruefung: { sha256: sha("anderes") } }), /sie gehört zu einem anderen Film/);
  await nein(werkstatt(t, { pruefung: { ok: false, punkte: [{ gruppe: "Bild", name: "Standbild", ergebnis: "fehler" }] } }), /sie meldet Bild · Standbild/);
  await nein(werkstatt(t, { pruefung: { dauer: 170 } }), /Film 170,00 s, Drehbuch 175,00 s/);
  const seite = werkstatt(t), datei = join(seite.wurzel, "docs", "film", "index.html");
  writeFileSync(datei, readFileSync(datei, "utf8").replace("2:55 Minuten", "2:45 Minuten"));
  await nein(seite, /Filmseite passt zum Drehbuch – docs\/film\/index\.html passt nicht/);
  const ohne = () => { const e = new Error("nicht da"); e.code = "ERR_MODULE_NOT_FOUND"; throw e; };
  await nein(werkstatt(t), /film\/seitenstand\.mjs fehlt/, { stand: ohne });
  // die Probe läuft ohne Stand durch und sagt, was ein echtes --hoch täte
  const probe = werkstatt(t);
  await hoch({ ...probe.opts, stand: ohne, probe: true });
  assert.match(probe.text(), /Ein echtes --hoch würde hier abbrechen/);
});

test("--hoch: nennt GitHub danach eine andere Prüfsumme, wird nichts geschrieben", async (t) => {
  const w = werkstatt(t);
  const gh = (args) => (args[1] === "upload" ? "" : w.opts.gh(args));   // das Hochladen kommt nicht an
  await assert.rejects(hoch({ ...w.opts, gh }), /Hochladen fehlgeschlagen.*andere Prüfsumme[\s\S]*einfuehrung-[0-9a-f]{8}\.mp4/);
  assert.equal(w.online().sha256, sha(ALT));
  assert.deepEqual(sicherungen(w), [sicherungsName(sha(ALT))]);
});

test("Sicherungen: höchstens drei eigene, die neuesten; fremde Dateien bleiben", async (t) => {
  const d = wegwerf(t), ordner = join(d, "release-alt");
  const lege = (name, alter) => { schreib(join(ordner, name), name); const z = new Date(Date.now() - alter * 1000); utimesSync(join(ordner, name), z, z); };
  const eigene = [1, 2, 3, 4].map((n) => `einfuehrung-0000000${n}.mp4`);
  eigene.forEach((n, i) => lege(n, 1000 - 100 * i));
  for (const n of ["einfuehrung.mp4", "einfuehrung-floete.mp4", "probe-vokal.mp4", "einfuehrung-alt.mp4"]) lege(n, 5000);
  assert.deepEqual(aufraeumen(ordner, { probe: true, neu: "einfuehrung-ffffffff.mp4" }), [eigene[1], eigene[0]]);
  assert.equal(readdirSync(ordner).length, 8);
  assert.deepEqual(aufraeumen(ordner), [eigene[0]]);
  assert.deepEqual(readdirSync(ordner).sort(), ["einfuehrung-00000002.mp4", "einfuehrung-00000003.mp4", "einfuehrung-00000004.mp4",
    "einfuehrung-alt.mp4", "einfuehrung-floete.mp4", "einfuehrung.mp4", "probe-vokal.mp4"]);
  // eine schon vorhandene Sicherung zählt nach dem erneuten Sichern als die neueste
  const inhalt = Buffer.from("alt und wieder gebraucht"), name = sicherungsName(sha(inhalt));
  lege(name, 9000);
  writeFileSync(join(ordner, name), inhalt);
  utimesSync(join(ordner, name), new Date(0), new Date(0));
  const r = await sichern({ release: { sha256: sha(inhalt) }, ablage: d, gh: () => assert.fail("nicht laden"), probe: false });
  assert.equal(r.woher, "liegt schon dort");
  assert.ok(!aufraeumen(ordner).includes(name));
  assert.ok(statSync(join(ordner, name)).mtimeMs > Date.now() - 60000);
});

test("Sicherung: passt das Geladene nicht zum Release, bleibt nichts liegen", async (t) => {
  const d = wegwerf(t);
  const gh = (args) => { writeFileSync(args[args.indexOf("-O") + 1], "halb"); return ""; };
  await assert.rejects(sichern({ release: { sha256: sha("ganz") }, ablage: d, gh, probe: false }), /andere Prüfsumme/);
  assert.deepEqual(readdirSync(join(d, "release-alt")), []);
  assert.throws(() => imRelease(() => JSON.stringify({ assets: [{ name: NAME, size: 1, digest: null }] })), Weigerung);
  assert.equal(imRelease(() => JSON.stringify({ assets: [] })), null);
});

test("--zurueck: den vorigen Film wieder hinauf, samt Eintrag aus dem Verlauf", async (t) => {
  const w = werkstatt(t);
  const fruehere = w.online();
  await hoch(w.opts);
  const git = (args) => {
    if (args[0] === "log") return "c1\n";
    if (args[0] === "show") return JSON.stringify(fruehere);
    return "";
  };
  const probe = readFileSync(join(w.wurzel, "film", "online.json"), "utf8");
  await zurueck({ ...w.opts, git, probe: true });
  assert.deepEqual(w.netz.datei, NEU);
  assert.equal(readFileSync(join(w.wurzel, "film", "online.json"), "utf8"), probe);
  await zurueck({ ...w.opts, git });
  assert.deepEqual(w.netz.datei, ALT);
  const e = w.online();
  assert.deepEqual([e.sha256, e.commit, e.stand, e.vorher.sha256, e.vorher.commit], [sha(ALT), "aaaaaaa", { a: "1" }, sha(NEU), "1234abc"]);
  assert.deepEqual(sicherungen(w), [sicherungsName(sha(ALT)), sicherungsName(sha(NEU))].sort());
  assert.match(w.text(), /Drehbuch und Filmseite im Repo müssen ebenfalls zurück/);
});

test("--zurueck weigert sich ohne vorigen Film oder ohne passende Sicherung", async (t) => {
  const w = werkstatt(t);
  await assert.rejects(zurueck(w.opts), /keinen vorigen Film/);
  await hoch(w.opts);
  writeFileSync(join(w.ablage, "release-alt", sicherungsName(sha(ALT))), "kaputt");
  await assert.rejects(zurueck(w.opts), /andere Prüfsumme/);
  rmSync(join(w.ablage, "release-alt"), { recursive: true });
  await assert.rejects(zurueck(w.opts), /Sicherung des vorigen Films fehlt/);
  assert.deepEqual(w.netz.datei, NEU);
});

// ---------------- mit ffmpeg

const da = (befehl) => spawnSync(befehl, ["-version"]).status === 0;

test("Prüfen an einem kurzen Probefilm, mit Bögen", { skip: !(da("ffmpeg") && da("ffprobe")) && "ffmpeg fehlt" }, async (t) => {
  const d = wegwerf(t);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=540x676:rate=30:duration=6", "-f", "lavfi", "-i",
    "anoisesrc=r=48000:d=6:a=0.2:seed=3", "-ac", "2", join(d, "roh.wav"), "-map", "0:v", "-map", "1:a", "-ac", "2", "-c:v", "mpeg4", "-q:v", "4",
    "-c:a", "aac", "-movflags", "+faststart", join(d, NAME)]);
  copyFileSync(join(d, "roh.wav"), join(d, "ton-vokal.wav"));
  const f = film([3, 3]);
  schreib(join(d, "film.json"), JSON.stringify(f));
  const plan = boegenPlan(f);
  const { punkte, kacheln } = await pruefeFilm(d, { fps: 30, dauer: 6 }, plan);
  const ergebnis = Object.fromEntries(punkte.map((p) => [p.name, p.ergebnis]));
  for (const n of ["Dauer", "Bildzahl", "Bildrate", "Tonformat", "faststart", "Lesbarkeit", "Versatz", "Stille", "Schwarz oder leer", "Standbild"]) assert.equal(ergebnis[n], "ok", n);
  assert.equal(ergebnis.Videoformat, "fehler");
  assert.equal(ergebnis["Sprache über Musik"], "offen");
  assert.equal(kacheln.size, new Set(plan.flatMap((s) => s.kacheln.map((k) => k.bild))).size);
  if (!spawnSync("ffmpeg", ["-hide_banner", "-filters"], { encoding: "utf8" }).stdout.includes("drawtext")) return t.diagnostic("ohne drawtext: keine Bögen");
  mkdirSync(join(d, "tmp"));
  const boegen = await boegenSchreiben({ bilder: kacheln, plan, ordner: join(d, "boegen"), tmp: join(d, "tmp"), alt: /\.jpg$/ });
  assert.deepEqual(boegen.map((b) => b.split("/").pop()), plan.map((s) => s.name));
  const groesse = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", boegen[0]], { encoding: "utf8" }).trim();
  assert.equal(groesse, `${5 * KACHEL.breite},${2 * (KACHEL.hoehe + KACHEL.kopf)}`);
  assert.deepEqual(readdirSync(join(d, "tmp")), []);
});
