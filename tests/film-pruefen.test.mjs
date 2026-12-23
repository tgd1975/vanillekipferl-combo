// Filmwerkstatt, Stufe 2 (konzept filmwerkstatt.md): film/pruefen.mjs und film/veroeffentlichen.mjs. Ohne Chrome, Netz
// und Schlüssel; GitHub, git, die Seite und der Stand (film/seitenstand.mjs) sind nachgestellt. Die Tests am Ende
// brauchen ffmpeg und überspringen sich ohne.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { KLEIN, filmzeit, szeneBei, zeile, urteil, technikPunkte, istFaststart, lautheitLesen, stilleLesen, stilleUnerwartet,
  versatz, tonPunkte, bildPruefer, bildPunkte, rahmen, programmFehlt } from "../film/pruef-mess.mjs";
import { zuordnen, vergleichen, vergleichZeilen } from "../film/pruef-vergleich.mjs";
import { boegenPlan, szenenPlan, boegenSchreiben, KACHEL } from "../film/pruef-boegen.mjs";
import { pruefeFilm, pruefen, entwurf, pruefsumme } from "../film/pruefen.mjs";
import { hoch, zurueck, live, bedingungen, sichern, aufraeumen, imRelease, sicherungsName, Weigerung, NAME } from "../film/veroeffentlichen.mjs";
import { filmAdresse } from "../film/live-seite.mjs";
import { laden, gesamtDauer } from "../film/drehbuch.mjs";
import { filmSeite } from "../film/filmseite.mjs";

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
  const stellen = [{ t: 0, versatz: 0, r: 1 }];
  const alles = (werte) => tonPunkte({ lautheit: { lufs: -16, spitze: -1.7 }, pegel, stellen, stille: [], fps: 30, film: null, ...werte });
  assert.deepEqual(nur(alles(), "fehler"), []);
  assert.deepEqual(nur(alles({ lautheit: { lufs: -13, spitze: 1.2 } }), "fehler"), ["Lautheit", "Spitze"]);
  assert.deepEqual(nur(alles({ stille: [[40, 44]] }), "fehler"), ["Stille"]);
  const leise = alles({ pegel: { vokal: { zeilen: [{ szene: 3, t: 32, text: "Der Strich", musik: 5.5 }] } } });
  assert.match(leise.find((p) => p.name === "Sprache über Musik").text, /„Der Strich“ bei 0:32,0 \(Szene 3\) nur 5,5 dB/);
  // eine Datei, die fehlt, ist offen; eine, die da ist und sich nicht lesen lässt, ein Fehler
  assert.deepEqual(nur(alles({ pegel: null, stellen: null }), "offen"), ["Sprache über Musik", "Versatz"]);
  const kaputt = alles({ pegel: null, pegelFehler: "Unexpected token", stellen: null, mischungFehler: "Invalid data" });
  assert.deepEqual(nur(kaputt, "fehler"), ["Sprache über Musik", "Versatz"]);
  assert.match(kaputt.map((p) => p.text).join(" "), /pegel\.json ist nicht lesbar \(Unexpected token\)[\s\S]*ton-vokal\.wav ist nicht lesbar \(Invalid data\)/);
  assert.deepEqual(nur(alles({ stellen: [] }), "fehler"), ["Versatz"]);
});

// ---------------- Technik

const PROBE = {
  streams: [
    { codec_type: "video", codec_name: "h264", profile: "High", level: 40, width: 1080, height: 1350, r_frame_rate: "30/1", avg_frame_rate: "30/1",
      pix_fmt: "yuv420p", color_primaries: "bt709", color_transfer: "bt709", color_space: "bt709", color_range: "tv", duration: "175.000000" },
    { codec_type: "audio", codec_name: "aac", sample_rate: "48000", channels: 2, duration: "175.000000" },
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
  // die Tonspur für sich: Sie kann früher aufhören, ohne dass die Dauer der Datei es verrät
  const mitTon = (duration) => ({ ...PROBE, streams: [PROBE.streams[0], { ...PROBE.streams[1], duration }] });
  assert.deepEqual(nur(technikPunkte({ ...werte, probe: mitTon("174.950000") }), "fehler"), []);
  for (const d of ["171.000000", "175.200000", undefined]) assert.deepEqual(nur(technikPunkte({ ...werte, probe: mitTon(d) }), "fehler"), ["Dauer"], String(d));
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
  const offen = { ergebnis: "offen", gruppe: "Ton", name: "Versatz" };
  assert.equal(urteil([{ ergebnis: "ok" }, { ergebnis: "ok" }]), "Urteil: in Ordnung – 2 von 2 Punkten geprüft, kein Fehler.");
  assert.equal(urteil([{ ergebnis: "ok" }, offen]), "Urteil: in Ordnung, nicht geprüft: Versatz (1 von 2 Punkten geprüft, kein Fehler).");
  assert.equal(urteil([offen, { ergebnis: "fehler" }]), "Urteil: nicht in Ordnung – 1 Fehler in 2 Punkten; nicht geprüft: Versatz.");
  const fehlt = Object.assign(new Error("spawn ffmpeg ENOENT"), { code: "ENOENT", syscall: "spawn ffmpeg", path: "ffmpeg" });
  assert.match(programmFehlt(fehlt), /Das Programm „ffmpeg“ fehlt[\s\S]*installieren/);
  assert.equal(programmFehlt(Object.assign(new Error("x"), { code: "ENOENT", syscall: "open", path: "a" })), null);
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
  lege("entwurf/einfuehrung-szene-3-entwurf.mp4", 200);
  assert.equal(entwurf(d, 3), null);
  lege("einfuehrung-szene-3.mp4", 50);
  assert.equal(entwurf(d, 3), join(d, "einfuehrung-szene-3.mp4"), "eine Szene in voller Größe");
  lege("entwurf/einfuehrung-szene-3-entwurf.mp4", 10);
  assert.equal(entwurf(d, 3), join(d, "entwurf", "einfuehrung-szene-3-entwurf.mp4"), "der Entwurf von bauen.mjs --entwurf");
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
const STAND = { "docs/index.html": "s", "film/buehne/js/a.js": "b", "film/dreh.mjs": "w", "film/drehbuch.toml": "d" };
// film/seitenstand.mjs zum Schein: `jetzt` ist der Stand des Repos; `gefragt` sammelt, wonach gefragt wurde
const stand = (jetzt = STAND, gefragt = []) => async () => ({
  filmStand: (geladen) => { gefragt.push(geladen); return jetzt; },
  geaendert: (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((p) => a[p] !== b[p]).sort(),
  gruppe: (p) => (p === "film/drehbuch.toml" ? "drehbuch" : p.startsWith("film/buehne/") ? "buehne" : p.startsWith("film/") ? "werkzeug" : "seite"),
});

/* Ein Repo, eine Ablage und ein fertiger Bau im Wegwerf-Ordner, dazu GitHub und git zum Schein */
function werkstatt(t, { imNetz = ALT, film = NEU, pruefung = {}, online = true, letzterBau = true } = {}) {
  const d = wegwerf(t), wurzel = join(d, "repo"), ablage = join(d, "cache"), ordner = join(wurzel, "film", "build");
  mkdirSync(join(wurzel, "film"), { recursive: true });
  mkdirSync(join(wurzel, "docs", "film"), { recursive: true });
  copyFileSync(join(WURZEL, "film", "drehbuch.toml"), join(wurzel, "film", "drehbuch.toml"));
  copyFileSync(join(WURZEL, "docs", "film", "index.html"), join(wurzel, "docs", "film", "index.html"));
  schreib(join(ordner, NAME), film);
  schreib(join(ordner, "stand.json"), JSON.stringify(STAND));
  if (pruefung) schreib(join(ordner, "pruefung.json"), JSON.stringify({ sha256: sha(film), dauer: DAUER, zeit: "2026-12-23T10:00:00Z", ok: true,
    punkte: [{ gruppe: "Ton", name: "Lautheit", ergebnis: "ok" }], ...pruefung }));
  if (letzterBau) schreib(join(ablage, "letzter-bau", NAME), imNetz);
  if (online) schreib(join(wurzel, "film", "online.json"), JSON.stringify({ datei: NAME, sha256: sha(imNetz), bytes: imNetz.length, dauer: 175, datum: "2026-12-20", commit: "aaaaaaa", vorher: null, stand: { a: "1" } }));
  const netz = { datei: imNetz }, befehle = [];
  const gh = (args) => {
    befehle.push(args.slice(0, 2).join(" "));
    if (args[0] === "api") return JSON.stringify({ assets: netz.datei ? [{ name: NAME, state: netz.zustand ?? "uploaded", size: netz.datei.length, digest: `sha256:${sha(netz.datei)}` }] : [] });
    if (args[1] === "download") { writeFileSync(args[args.indexOf("-O") + 1], netz.datei); return ""; }
    if (args[1] === "upload") { assert.ok(args[3].endsWith(`/${NAME}`) && args[3].startsWith(join(ablage, "tmp")), args[3]); netz.datei = readFileSync(args[3]); netz.zustand = "uploaded"; return ""; }
    throw new Error(`unbekannt: ${args.join(" ")}`);
  };
  const git = (args) => {
    if (args[0] === "rev-parse") return "1234abc\n";
    if (args[0] === "status") return "";
    throw new Error("kein Verlauf");
  };
  const ausgabe = [];
  const opts = { wurzel, ablage, gh, git, seitenstand: stand(), sag: (z) => ausgabe.push(z),
    warte: async () => {}, heute: new Date(2026, 11, 23), bau: ordner };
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
    vorher: { datei: NAME, sha256: sha(ALT), bytes: ALT.length, dauer: 175, datum: "2026-12-20", commit: "aaaaaaa" }, stand: STAND });
  assert.match(w.text(), /1 Punkt in Ordnung/);
  assert.deepEqual(readdirSync(join(w.ablage, "tmp")), []);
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

test("--hoch weigert sich: ohne Prüfung, fremde Prüfsumme, mit ✗, mit offenen Punkten, anderes Drehbuch, alte Filmseite", async (t) => {
  const nein = async (w, satz, opts = {}) => {
    await assert.rejects(hoch({ ...w.opts, ...opts }), (e) => e instanceof Weigerung && satz.test(e.message));
    assert.deepEqual(w.befehle.filter((b) => b.startsWith("release")), []);
    assert.deepEqual(sicherungen(w), []);
    assert.equal(w.online().sha256, sha(ALT));
  };
  await nein(werkstatt(t, { pruefung: null }), /Nicht hochgeladen: Prüfung – es gibt keine/);
  await nein(werkstatt(t, { pruefung: { sha256: sha("anderes") } }), /sie gehört zu einem anderen Film/);
  await nein(werkstatt(t, { pruefung: { ok: false, punkte: [{ gruppe: "Bild", name: "Standbild", ergebnis: "fehler" }] } }), /sie meldet Bild · Standbild/);
  const offen = { punkte: [{ gruppe: "Ton", name: "Lautheit", ergebnis: "ok" }, { gruppe: "Ton", name: "Versatz", ergebnis: "offen" }] };
  for (const probe of [false, true])
    await nein(werkstatt(t, { pruefung: offen }), /Alles geprüft – nicht geprüft: Ton · Versatz – .*node film\/bauen\.mjs.*node film\/pruefen\.mjs/, { probe });
  await nein(werkstatt(t, { pruefung: { dauer: 170 } }), /Film 170,00 s, Drehbuch 175,00 s: neu bauen/);
  const seite = werkstatt(t), datei = join(seite.wurzel, "docs", "film", "index.html");
  writeFileSync(datei, readFileSync(datei, "utf8").replace("2:55 Minuten", "2:45 Minuten"));
  await nein(seite, /Filmseite passt zum Drehbuch – docs\/film\/index\.html passt nicht/);
});

test("--hoch und der Stand vom Bau: ohne stand.json nicht; Drehbuch und Bühne anders nicht, Werkzeug und Seite mit Hinweis", async (t) => {
  const nein = async (w, satz, opts = {}) => {
    await assert.rejects(hoch({ ...w.opts, ...opts }), satz);
    assert.deepEqual(w.befehle.filter((b) => b.startsWith("release")), []);
    assert.equal(w.online().sha256, sha(ALT));
  };
  for (const inhalt of [null, "kaputt", "[]", "{}"]) {
    const w = werkstatt(t), datei = join(w.bau, "stand.json");
    if (inhalt === null) rmSync(datei); else writeFileSync(datei, inhalt);
    await nein(w, /stand\.json fehlt oder ist nicht lesbar – der Bau stammt von einem älteren Werkzeug: zuerst node film\/bauen\.mjs/);
  }
  const anders = { ...STAND, "film/drehbuch.toml": "neu", "film/buehne/js/b.js": "neu" };
  for (const probe of [false, true])
    await nein(werkstatt(t), /Drehbuch oder Bühne sind seit dem Bau anders \(film\/buehne\/js\/b\.js, film\/drehbuch\.toml\): node film\/bauen\.mjs/, { seitenstand: stand(anders), probe });
  const fehlt = async () => { throw Object.assign(new Error("nicht da"), { code: "ERR_MODULE_NOT_FOUND" }); };
  await nein(werkstatt(t), /film\/seitenstand\.mjs fehlt/, { seitenstand: fehlt });
  // Werkzeug und Seite anders: ein Hinweis, kein Hindernis; gemerkt wird, was im Bau steht
  const w = werkstatt(t), gefragt = [];
  await hoch({ ...w.opts, seitenstand: stand({ ...STAND, "film/dreh.mjs": "neu", "docs/index.html": "neu" }, gefragt) });
  assert.match(w.text(), /Hinweis: Seit dem Bau anders \(Werkzeug oder Seite, kein Hindernis\): docs\/index\.html, film\/dreh\.mjs\./);
  assert.deepEqual(w.online().stand, STAND);
  assert.deepEqual(gefragt, [["docs/index.html"]]);
});

test("--hoch: ändert sich die Datei nach der Prüfung, wird nichts hochgeladen und nichts gesichert", async (t) => {
  const w = werkstatt(t);
  const gh = (args) => { if (args[0] === "api") writeFileSync(join(w.bau, NAME), "inzwischen neu gebaut"); return w.opts.gh(args); };
  await assert.rejects(hoch({ ...w.opts, gh }), /nicht mehr die geprüfte Prüfsumme – nichts hochgeladen: node film\/pruefen\.mjs/);
  assert.deepEqual(w.netz.datei, ALT);
  assert.deepEqual(sicherungen(w), []);
  assert.deepEqual(readdirSync(join(w.ablage, "tmp")), []);
});

test("--hoch: nennt GitHub danach eine andere Prüfsumme, wird nichts geschrieben", async (t) => {
  const w = werkstatt(t);
  const gh = (args) => (args[1] === "upload" ? "" : w.opts.gh(args));   // das Hochladen kommt nicht an
  await assert.rejects(hoch({ ...w.opts, gh }), /Hochladen fehlgeschlagen.*andere Prüfsumme[\s\S]*noch der bisherige Film[\s\S]*Befehl wiederholen/);
  assert.equal(w.online().sha256, sha(ALT));
  assert.deepEqual(sicherungen(w), [sicherungsName(sha(ALT))]);
});

// GitHub, bei dem das Hochladen scheitert, nachdem --clobber den alten Film schon gelöscht hat
const bricht = (w, male = Infinity) => {
  let n = 0;
  return (args) => {
    if (args[1] !== "upload" || ++n > male) return w.opts.gh(args);
    w.netz.datei = null;
    throw Object.assign(new Error("Command failed: gh release upload"), { stderr: "HTTP 502: Bad Gateway\n" });
  };
};

test("Hochladen scheitert: zwei weitere Versuche, dann sagen, was online ist; --zurueck stellt den bisherigen Film wieder her", async (t) => {
  const w = werkstatt(t), vorher = readFileSync(join(w.wurzel, "film", "online.json"), "utf8");
  const gh = bricht(w);
  await assert.rejects(hoch({ ...w.opts, gh }), (e) => e instanceof Weigerung
    && /HTTP 502[^\n]*\nIm Release liegt gerade kein Film: Die Filmseite ist ohne Film\.\n[^\n]*node film\/veroeffentlichen\.mjs --zurueck$/.test(e.message));
  assert.equal(w.text().match(/Hochladen gescheitert/g).length, 2);
  assert.equal(w.netz.datei, null);
  await zurueck(w.opts);
  assert.deepEqual(w.netz.datei, ALT);
  assert.equal(readFileSync(join(w.wurzel, "film", "online.json"), "utf8"), vorher);
  assert.match(w.text(), /Welcher Film: der aus film\/online\.json .*weil im Release gerade keiner liegt; film\/online\.json bleibt/);
  assert.doesNotMatch(w.text(), /Drehbuch und Filmseite im Repo müssen/);

  // ein anderer Film im Release: ohne Sicherung des Films aus online.json geht es zum vorigen, mit ihr zu ihm
  const x = werkstatt(t), fremd = Buffer.from("von Hand hinaufgeladen");
  await hoch(x.opts);
  x.netz.datei = fremd;
  await zurueck({ ...x.opts, probe: true });
  assert.match(x.text(), /Welcher Film: der vorige .*keine Sicherung gibt/);
  schreib(join(x.ablage, "release-alt", sicherungsName(sha(NEU))), NEU);
  await zurueck(x.opts);
  assert.deepEqual(x.netz.datei, NEU);   // NEU steht in online.json, ALT wäre „vorher“
  assert.match(x.text(), /weil im Release ein anderer liegt/);
  assert.deepEqual([x.online().sha256, x.online().vorher.sha256], [sha(NEU), sha(ALT)]);
});

test("Hochladen scheitert und GitHub ist weg: „nicht feststellbar“, mit dem Befehl, der den bisherigen Film hinaufbringt", async (t) => {
  const w = werkstatt(t), kaputt = bricht(w);
  let weg = false;
  const gh = (args) => {
    if (args[1] === "upload") weg = true;
    else if (weg) throw new Error("keine Verbindung");
    return kaputt(args);
  };
  await assert.rejects(hoch({ ...w.opts, gh }), (e) => e.message.includes("\nWas gerade im Release liegt, ist nicht feststellbar.\n")
    && e.message.endsWith(`cp ${join(w.ablage, "release-alt", sicherungsName(sha(ALT)))} ${join(w.ablage, "tmp", NAME)} && gh release upload film ${join(w.ablage, "tmp", NAME)} -R tgd1975/vanillekipferl-combo --clobber`));
});

test("Hochladen: beim zweiten Versuch gelingt es; antwortet GitHub danach nicht, heißt das nicht „andere Prüfsumme“", async (t) => {
  const w = werkstatt(t);
  await hoch({ ...w.opts, gh: bricht(w, 1) });
  assert.deepEqual(w.netz.datei, NEU);
  assert.equal(w.online().sha256, sha(NEU));
  const x = werkstatt(t);
  let oben = false;
  const gh = (args) => {
    if (args[0] === "api" && oben) throw Object.assign(new Error("x"), { stderr: "error connecting to api.github.com\n" });
    if (args[1] === "upload") oben = true;
    return x.opts.gh(args);
  };
  await assert.rejects(hoch({ ...x.opts, gh }), (e) => /Hochgeladen, aber nicht nachprüfbar[\s\S]*denselben --hoch noch einmal/.test(e.message) && !/andere Prüfsumme/.test(e.message));
  assert.equal(x.online().sha256, sha(ALT));
  // derselbe Befehl noch einmal schreibt nur noch online.json
  x.befehle.length = 0;
  await hoch(x.opts);
  assert.deepEqual(x.befehle.filter((b) => b.startsWith("release")), []);
  assert.deepEqual([x.online().sha256, x.online().vorher.sha256], [sha(NEU), sha(ALT)]);
});

test("Unfertiger Eintrag im Release: gilt als keine Datei, wird gesagt und ersetzt", async (t) => {
  const w = werkstatt(t);
  w.netz.zustand = "starter";
  const hinweise = [];
  assert.equal(imRelease(w.opts.gh, (z) => hinweise.push(z)), null);
  assert.match(hinweise[0], /unfertiger Eintrag einfuehrung\.mp4 \(Zustand „starter“/);
  await hoch(w.opts);
  assert.deepEqual(w.netz.datei, NEU);
  assert.match(w.text(), /unfertiger Eintrag[\s\S]*nichts zu sichern/);
  assert.deepEqual(sicherungen(w), []);
  assert.equal(w.online().vorher.sha256, sha(ALT));
});

test("gh scheitert: die Meldung sagt, was zu tun ist", () => {
  const wirft = (e) => () => { throw e; };
  assert.throws(() => imRelease(wirft(Object.assign(new Error("Command failed: gh api x"), { stderr: "HTTP 401: Bad credentials\n" }))),
    (e) => e instanceof Weigerung && /„gh api [^“]*“ ist gescheitert \(HTTP 401: Bad credentials\)\. .*gh auth status/.test(e.message));
  assert.throws(() => imRelease(wirft(Object.assign(new Error("spawnSync gh ENOENT"), { code: "ENOENT", syscall: "spawnSync gh", path: "gh" }))), /Das Programm „gh“ fehlt/);
  assert.throws(() => imRelease(() => "<html>"), /unlesbar: .*wiederholen/);
});

test("--live: ohne Antwort von GitHub oder ohne online.json heißt es „Release nicht verglichen“", async (t) => {
  const lauf = async (w, opts = {}) => {
    const zeilen = [];
    const gut = await live({ wurzel: w.wurzel, gh: w.opts.gh, sag: (z) => zeilen.push(z), seite: async () => [{ gruppe: "Handy", name: "Film", ergebnis: "ok", text: "läuft" }], ...opts });
    return [gut, zeilen.join("\n")];
  };
  const [gut, text] = await lauf(werkstatt(t, { film: ALT }));
  assert.ok(gut && /Urteil: Die Filmseite ist in Ordnung\./.test(text), text);
  const stumm = await lauf(werkstatt(t), { gh: () => { throw Object.assign(new Error("x"), { stderr: "error connecting\n" }); } });
  const ohne = await lauf(werkstatt(t, { online: false }));
  for (const [ok, aus] of [stumm, ohne]) { assert.equal(ok, false); assert.match(aus, /Urteil: Release nicht verglichen/); }
  const anders = werkstatt(t);
  anders.netz.datei = NEU;
  assert.equal((await lauf(anders))[0], false);
});

test("Prüfen schreibt nie in den letzten Bau oder nach release-alt, auch nicht über einen Verweis", async (t) => {
  const d = wegwerf(t), cache = join(d, "cache");
  for (const n of ["letzter-bau", "release-alt"]) mkdirSync(join(cache, n), { recursive: true });
  schreib(join(cache, "letzter-bau", NAME), "Film");
  symlinkSync(join(cache, "letzter-bau"), join(d, "verweis"));
  symlinkSync(cache, join(d, "um"));
  for (const opts of [{ bau: join(cache, "letzter-bau") }, { bau: join(d, "verweis") }, { bau: join(d, "um", "letzter-bau") },
    { bau: d, ziel: join(cache, "release-alt") }, { bau: d, ziel: join(d, "verweis", "neu") }])
    await assert.rejects(pruefen({ ...opts, cache, sag: () => {} }), /nur gelesen/, JSON.stringify(opts));
  assert.deepEqual(readdirSync(join(cache, "letzter-bau")), [NAME]);
  assert.deepEqual(readdirSync(join(cache, "release-alt")), []);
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

// ein kurzer Film, wie ihn die Prüfung haben will, samt allem, was beim Bau danebenliegt
function probeBau(ordner) {
  mkdirSync(ordner, { recursive: true });
  const ff = (...a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a]);
  const wav = join(ordner, "ton-vokal.wav"), mp4 = join(ordner, NAME);
  ff("-f", "lavfi", "-i", "anoisesrc=r=48000:d=6:a=0.3:seed=5", "-af", "loudnorm=I=-16:TP=-3,volume=0.9dB,aresample=48000", "-ac", "2", wav);
  ff("-f", "lavfi", "-i", "testsrc2=size=1080x1350:rate=30:duration=6", "-i", wav, "-c:v", "libx264", "-preset", "ultrafast", "-profile:v", "high",
    "-level", "4.0", "-pix_fmt", "yuv420p", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709",
    "-colorspace", "bt709", "-color_range", "tv", "-x264-params", "8x8dct=1:colorprim=bt709:transfer=bt709:colormatrix=bt709", "-crf", "30",
    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", mp4);
  schreib(join(ordner, "film.json"), JSON.stringify(film([3, 3])));
  schreib(join(ordner, "pegel.json"), JSON.stringify({ vokal: { zeilen: [{ szene: 1, t: 0, text: "Servus", musik: 20 }] } }));
  const danach = new Date(Date.now() + 1000);   // wie beim Bau: Die MP4 entsteht zuletzt
  utimesSync(mp4, danach, danach);
  return ordner;
}
const kann = da("ffmpeg") && da("ffprobe") && spawnSync("ffmpeg", ["-hide_banner", "-encoders"], { encoding: "utf8" }).stdout.includes("libx264");

test("Vertrag: eine pruefung.json von pruefen.mjs selbst reicht --hoch; veraltete MP4 und kaputte Dateien fallen auf", { skip: !kann && "ffmpeg mit libx264 fehlt" }, async (t) => {
  const d = wegwerf(t), wurzel = join(d, "repo"), bau = probeBau(join(d, "bau")), cache = join(d, "cache"), zeilen = [];
  const laufen = async () => {
    zeilen.length = 0;
    const code = await pruefen({ bau, cache, soll: { fps: 30, dauer: 6 }, boegen: false, sag: (z) => zeilen.push(z) });
    return { code, ...json(join(bau, "pruefung.json")) };
  };
  const gut = await laufen();
  assert.deepEqual([gut.code, gut.ok, nur(gut.punkte, "fehler"), nur(gut.punkte, "offen")], [0, true, [], []], zeilen.join("\n"));
  assert.equal(gut.sha256, await pruefsumme(join(bau, NAME)));

  schreib(join(wurzel, "film", "drehbuch.toml"), ["fps = 30", "teil2_ab = 2", ...[1, 2].flatMap((n) => ["[[szene]]", `nr = ${n}`, `name = "S${n}"`, "dauer = 3", `film = "0:0${(n - 1) * 3}"`, "zeile = []"])].join("\n"));
  schreib(join(wurzel, "docs", "film", "index.html"), filmSeite(readFileSync(join(WURZEL, "docs", "film", "index.html"), "utf8"), laden(join(wurzel, "film", "drehbuch.toml"))));
  schreib(join(bau, "stand.json"), JSON.stringify(STAND));
  const b = await bedingungen({ bau, wurzel, seitenstand: stand() });
  assert.deepEqual(nur(b.punkte, "fehler"), [], b.punkte.map(zeile).join("\n"));
  assert.equal(b.film.sha256, gut.sha256);

  // jünger als die MP4: sie stammt aus einem früheren Lauf
  const spaeter = new Date(Date.now() + 5000);
  utimesSync(join(bau, "ton-vokal.wav"), spaeter, spaeter);
  const alt = await laufen();
  assert.deepEqual([alt.code, nur(alt.punkte, "fehler")], [1, ["Aktualität"]]);
  assert.match(zeilen.join("\n"), /älter als ton-vokal\.wav .*node film\/bauen\.mjs --nur-film/);
  utimesSync(join(bau, "ton-vokal.wav"), new Date(0), new Date(0));

  // da, aber nicht zu lesen: Fehler; fehlt: offen, und dann lädt --hoch nicht hoch
  for (const n of ["film.json", "pegel.json", "ton-vokal.wav"]) { writeFileSync(join(bau, n), "{kaputt"); utimesSync(join(bau, n), new Date(0), new Date(0)); }
  const kaputt = await laufen();
  assert.deepEqual([kaputt.code, nur(kaputt.punkte, "fehler")], [1, ["film.json", "Sprache über Musik", "Versatz"]]);
  for (const n of ["film.json", "pegel.json", "ton-vokal.wav"]) rmSync(join(bau, n));
  const fehlt = await laufen();
  assert.deepEqual([fehlt.code, nur(fehlt.punkte, "offen")], [0, ["film.json", "Sprache über Musik", "Versatz"]]);
  assert.match(zeilen.at(-1), /in Ordnung, nicht geprüft: film\.json, Sprache über Musik, Versatz/);
  const nein = await bedingungen({ bau, wurzel, seitenstand: stand() });
  assert.deepEqual(nur(nein.punkte, "fehler"), ["Alles geprüft"]);
});
