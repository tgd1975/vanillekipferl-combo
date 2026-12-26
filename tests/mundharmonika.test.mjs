// Die Mundharmonika (Konzept konzept/erledigt/mundharmonika-stimme.md): Belegung und Lochangaben von Stille Nacht gegen die Tabellen
// des Konzepts, das Minuszeichen, die Lochzeile (Zeitmarken, Zahlen, Silben, graue Takte), Bewertung mit künstlichen Tönen
// (richtige Töne ok, ein falscher nie) und der Suchbereich der Erkennung. Die Tabellen unten sind von Hand aus dem Konzept
// abgeschrieben, nicht aus dem Werkzeug gerechnet – der Test rechnet sie nach.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { Analysator, rangeFor, midiToHz } from "../docs/js/erkennung.js";
import { bewerte, zielNoten, REGELN, lochText, lochZuTon, MINUS } from "../docs/js/bewertung.js";
import { render, klangFuer } from "./klang.mjs";
import { taktNr } from "./stuecke.mjs";

const DOCS = new URL("../docs/", import.meta.url);
const song = JSON.parse(readFileSync(new URL("songs/stille-nacht.json", DOCS), "utf8"));
const harp = song.parts.find((p) => p.id === "mundharmonika");
const SR = 48000;
const spw = 60 / song.tempo / song.beatLength;

// Konzept Abschnitt 2: Belegung (klingend, c' = 60)
const NAME = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, h: 11 };
const midi = (n) => { const m = n.match(/^([cdefgah])('*)$/); return 48 + NAME[m[1]] + 12 * m[2].length; };
const BLASEN = ["c'", "e'", "g'", "c''", "e''", "g''", "c'''", "e'''", "g'''", "c''''"].map(midi);
const ZIEHEN = ["d'", "g'", "h'", "d''", "f''", "a''", "h''", "d'''", "f'''", "a'''"].map(midi);

// Konzept Abschnitt 4: die Löcher von Stille Nacht, Takt für Takt (positiv pusten, negativ ziehen)
const TABELLE = {
  1: [6, -6, 6, 5], 2: [6, -6, 6, 5], 3: [-8, -8, -7], 4: [7, 7, 6], 5: [-6, -6, 7, -7, -6], 6: [6, -6, 6, 5],
  7: [-6, -6, 7, -7, -6], 8: [6, -6, 6, 5], 9: [-8, -8, -9, -8, -7], 10: [7, 8], 11: [7, 6, 5, 6, -5, -4], 12: [4],
};
const LEICHT = [1, 2, 6, 8];

test("Belegung: zehn Kanäle, blasen und ziehen wie im Konzept (Richter-Stimmung in C)", () => {
  assert.deepEqual(harp.holes.map((h) => h.blow), BLASEN);
  assert.deepEqual(harp.holes.map((h) => h.draw), ZIEHEN);
  assert.deepEqual(harp.holes.map((h) => h.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(harp.range, [60, 96], "Umfang des Instruments: c' bis c''''");
});

test("Stille Nacht: die Löcher stimmen mit der Tabelle des Konzepts überein – und jede Angabe ergibt nach der Belegung den notierten Ton", () => {
  const nachTakt = {};
  for (const n of harp.notes) (nachTakt[taktNr(song, n.t)] ||= []).push(n.hole);
  assert.deepEqual(nachTakt, TABELLE);
  for (const n of harp.notes) {
    const k = harp.holes.find((h) => h.n === Math.abs(n.hole));
    assert.equal(n.hole > 0 ? k.blow : k.draw, n.m, `t=${n.t}: Loch ${n.hole}`);
  }
});

test("Stille Nacht: die Melodie des Soprans eine Oktave höher, klingend c''–f''', Löcher 4 bis 9", () => {
  const sopran = song.parts.find((p) => p.id === "sopran");
  assert.deepEqual(harp.notes.map((n) => [n.t, n.d, n.m]), sopran.notes.map((n) => [n.t, n.d, n.m + 12]));
  const ms = harp.notes.map((n) => n.m);
  assert.equal(Math.min(...ms), 72);       // c''
  assert.equal(Math.max(...ms), 89);       // f'''
  const loecher = harp.notes.map((n) => Math.abs(n.hole));
  assert.ok(Math.min(...loecher) >= 4 && Math.max(...loecher) <= 9);
});

test("Silben stehen an den Tönen der Melodie (wie beim Sopran)", () => {
  const sopran = song.parts.find((p) => p.id === "sopran");
  assert.deepEqual(harp.notes.map((n) => n.syl), sopran.notes.map((n) => n.syl));
});

test("Minuszeichen: im Satz das echte Minus (U+2212), in der Quelle der Bindestrich", () => {
  assert.equal(MINUS, "\u2212");
  assert.equal(lochText(-6), "\u22126");
  assert.equal(lochText(6), "6");
  assert.equal(lochText(-10), "\u221210");
  const quelle = readFileSync(new URL("../stille-nacht-heilige-nacht-2026/noten.ly", import.meta.url), "utf8");
  assert.ok(quelle.includes('\\loch "-6"') && !quelle.includes("\\loch \"\u2212"), "in noten.ly steht der Bindestrich");
  // Blatt der Stimme: nur das echte Minus als Text, nie „-6“
  const blatt = song.sheets.find((b) => b.id === "mundharmonika");
  const svg = blatt.pages.map((p) => readFileSync(new URL(`viewer/${p}`, DOCS), "utf8")).join("\n");
  assert.ok(svg.includes(">\u22126<"));
  assert.ok(!/>-\d/.test(svg), "kein Bindestrich vor einer Lochzahl im Blatt");
  // Partitur (LilyPond): derselbe Buchstabe
  const partitur = song.sheets.find((b) => b.id === "partitur").pages.map((p) => readFileSync(new URL(`viewer/${p}`, DOCS), "utf8")).join("\n");
  assert.ok(partitur.includes("\u22128"), "in der Partitur steht „−8“ mit echtem Minus");
});

test("Loch zu Ton: g' gibt es zweimal, nicht belegte Töne gar nicht", () => {
  assert.deepEqual(lochZuTon(harp, 67), [-2, 3]);
  assert.deepEqual(lochZuTon(harp, 72), [4]);
  assert.deepEqual(lochZuTon(harp, 81), [-6]);
  assert.deepEqual(lochZuTon(harp, 73), [], "cis'' hat ohne Bending kein Loch");
});

// ------------------------------------------------------------------ das Blatt: Lochzeile
const blatt = song.sheets.find((b) => b.id === "mundharmonika");
const seiten = blatt.pages.map((p) => readFileSync(new URL(`viewer/${p}`, DOCS), "utf8"));
const svg = seiten.join("\n");
const entity = (t) => t.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");

test("Blatt: eigenes Blatt der Stimme (nur sie), zum Drucken und Üben; Seiten sind SVG mit Zeitmarken", () => {
  assert.deepEqual(blatt.parts, ["mundharmonika"]);
  assert.equal(blatt.print, true);
  assert.ok(blatt.pages.length >= 1 && seiten.every((s) => s.startsWith("<svg")));
  assert.ok(song.sheets.findIndex((b) => b.id === "mundharmonika") > song.sheets.findIndex((b) => b.id === "klavier"));
});

test("Lochzeile: je Ton eine große Zahl mit dem Zeitpunkt des Tons, Silbe darunter, keine Notenlinien", () => {
  const zahlen = [...svg.matchAll(/<g class="vk" data-t="([\d.]+)" data-k="n" data-sys="([\d.]+)"><text [^>]*font-size="(\d+)"[^>]*>([^<]*)<\/text><\/g>/g)];
  assert.equal(zahlen.length, harp.notes.length, "eine Zahl je Ton");
  zahlen.forEach((m, i) => {
    assert.ok(Math.abs(+m[1] - harp.notes[i].t) < 1e-6, `Zahl ${i}: Zeitpunkt`);
    assert.equal(m[4], lochText(harp.notes[i].hole));
    assert.ok(+m[3] >= 30, "große Zahlen");
    assert.ok(+m[2] <= +m[1] + 1e-6, "data-sys ist der Anfang der Zeile");
  });
  const silben = [...svg.matchAll(/<text [^>]*font-size="18"[^>]*>([^<]*)<\/text>/g)].map((m) => entity(m[1]));
  assert.deepEqual(silben, harp.notes.filter((n) => n.syl).map((n) => n.syl));
  assert.ok(!/<path|<polyline|<polygon/.test(svg), "keine Notenköpfe und Linien aus Pfaden");
  // Takte getrennt und nummeriert: Taktstriche tragen die Marke bar; eine Nummer je Takt
  const takte = [...svg.matchAll(/data-k="bar"/g)].length;
  assert.ok(takte >= 12, `Taktstriche: ${takte}`);
  const nummern = [...svg.matchAll(/font-size="15" font-weight="bold" fill="currentColor" fill-opacity="0.62">(\d+)<\/text>/g)].map((m) => +m[1]);
  assert.deepEqual(nummern, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  // Strichlänge = Tonlänge (ein Maßstab für alle): Breite des Strichs / Dauer ist bei jedem Ton gleich (Pause ausgenommen)
  const striche = [...svg.matchAll(/<rect x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="7" rx="3.5" fill="currentColor"\/>/g)].map((m) => +m[1]);
  assert.equal(striche.length, harp.notes.length);
  harp.notes.forEach((n, i) => assert.ok(Math.abs((striche[i] + 6) / n.d - 608) < 1, `Strich ${i}: ${striche[i]} für ${n.d}`));
});

test("Lochzeile: die leichten Takte 1, 2, 6 und 8 sind grau hinterlegt, sonst keiner", () => {
  const toml = readFileSync(new URL("../stille-nacht-heilige-nacht-2026/lied.toml", import.meta.url), "utf8");
  assert.deepEqual(JSON.parse(toml.match(/^leichte_takte\s*=\s*(\[.*\])/m)[1]), LEICHT);
  const grau = [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="124" fill="currentColor" fill-opacity="0\.13"\/>/g)];
  assert.equal(grau.length, LEICHT.length);
  // jeder graue Grund liegt zwischen den Taktstrichen seines Takts: gleiche Zeile (y) wie die Nummer, die ihm folgt
  const nummern = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*font-size="15"[^>]*>(\d+)<\/text>/g)];
  const nr = (g) => +nummern.find((m) => Math.abs(+m[1] - (+g[1] + 7)) < 0.01 && Math.abs(+m[2] - (+g[2] + 17)) < 0.01)[3];
  assert.deepEqual(grau.map(nr), LEICHT);
});

test("Lochzeile: schwarzweiß – Tinte ist currentColor, keine Farbwerte", () => {
  assert.ok(!/#[0-9a-fA-F]{3,6}\b|rgb\(|fill="(?!currentColor|none)/.test(svg.replace(/<svg[^>]*>/, "")), "keine Farben im Blatt");
});

test("Lochzeile: das PDF hat die Seite dazu (Seitenzahl der Liste)", async () => {
  const liste = JSON.parse(readFileSync(new URL("songs/index.json", DOCS), "utf8")).stuecke.find((e) => e.id === "stille-nacht");
  assert.equal(liste.pdf.pages, 16);
  assert.ok(liste.pages.join(" ").includes("15 Mundharmonika"));
  assert.ok(existsSync(new URL("noten/stille-nacht-notensatz.pdf", DOCS)));
});

// ------------------------------------------------------------------ Suchbereich der Erkennung
test("Suchbereich: das Instrument (c' bis c''''), nicht nur das Stück ±1 Oktave", () => {
  const r = rangeFor(harp);
  assert.ok(Math.abs(r.fmin - midiToHz(60) * 0.95) < 1e-6, "nach unten höchstens bis c'");
  assert.ok(Math.abs(r.fmax - midiToHz(96) * 1.05) < 1e-6, "nach oben ±1 Oktave um das Stück (101), höchstens bis zum Umfang des Instruments (c'''' = 96)");
  const eng = { ...harp, range: [72, 80] };
  assert.ok(Math.abs(rangeFor(eng).fmax - midiToHz(80) * 1.05) < 1e-6, "nie über den Umfang des Instruments");
  // Stimmen ohne `range` bleiben, wie sie waren: ±1 Oktave um die Töne
  const ohne = { ...harp, range: undefined };
  assert.ok(Math.abs(rangeFor(ohne).fmin - midiToHz(72 - 12) * 0.95) < 1e-6);
});

// ------------------------------------------------------------------ Bewertung mit künstlichen Tönen
function analysiere(samples, p) {
  const a = new Analysator({ sr: SR, range: rangeFor(p) });
  a.setNoise(0.0008);
  for (let i = 0; i < samples.length; i += 1024) a.feed(samples.subarray(i, i + 1024), i / SR);
  return a.frames;
}

function durchlauf(p, abweichung = {}) {
  const ev = zielNoten(p).map((n, i) => ({ t: n.t * spw + 0.5, d: Math.max(0.08, n.d * spw * 0.95), m: n.m + (abweichung[i] || 0), klang: klangFuer(p) }));
  const s = render(ev, { sr: SR, dauer: song.length * spw + 1.5 });
  return bewerte(p, analysiere(s, p), { spw, barLength: song.barLength, pickup: song.pickup, zuSong: (t) => (t - 0.5) / spw });
}

test("Bewertung: alle Töne richtig gespielt → (fast) alles grün", () => {
  const r = durchlauf(harp);
  assert.ok(r.summary.pct >= 95, r.summary.text);
});

test("Bewertung: ein falscher Ton gilt nie als richtig – einen Halbton, einen Ganzton, eine Oktave daneben, nach oben wie nach unten", () => {
  for (const [i, d] of [[3, 1], [7, -1], [12, 2], [20, -2], [25, 12], [30, -12], [39, 3], [44, 7]]) {
    const r = durchlauf(harp, { [i]: d });
    const x = r.noten[i];
    assert.equal(x.urteil, "falsch", `Ton ${i} (Loch ${harp.notes[i].hole}) um ${d} Halbtöne daneben → ${x.urteil}`);
    assert.equal(x.stufe, "bad");
    assert.ok(r.summary.ok < r.summary.total);
  }
});

test("Bewertung: der Hinweis nennt das Loch, das man gespielt hat, und das gemeinte", () => {
  // Loch −6 (a'') gemeint, Loch 6 (g'') gespielt – ein Ganzton zu tief
  const i = harp.notes.findIndex((n) => n.hole === -6);
  const r = durchlauf(harp, { [i]: -2 });
  assert.equal(r.noten[i].hinweis, `Loch 6 gehört \u2013 gemeint ist Loch \u22126`);
  // ein Ton ohne Loch (Halbton daneben): Abstand in Worten
  const j = harp.notes.findIndex((n) => n.hole === 6);
  const r2 = durchlauf(harp, { [j]: 1 });
  assert.equal(r2.noten[j].urteil, "falsch");
  assert.match(r2.noten[j].hinweis, /Halbton zu hoch|gehört – gemeint ist/);
});

test("Bewertung: nicht gespielt → fehlt, mit dem Loch im Hinweis; digitale Stille ist keine Antwort", () => {
  const s = new Float32Array(SR * 3);
  const r = bewerte(harp, analysiere(s, harp), { spw, to: 3 / spw, zuSong: (t) => t / spw });
  assert.ok(r.noten.length > 0 && r.noten.every((x) => x.urteil === "fehlt"));
  assert.equal(r.noten[0].hinweis, `Ton fehlt \u2013 Loch ${lochText(harp.notes[0].hole)}`);
});

test("Bewertung: für eine Stimmenart ohne Regel gibt es keine stille Ersatzregel (sonst gälte jeder falsche Ton als richtig)", () => {
  const fremd = { ...harp, kind: "zither" };
  assert.throws(() => bewerte(fremd, [], { spw }), /keine Bewertungsregel für die Art „zither“/);
  // und jede Art, die die Seite kennt, hat ihre Regel
  for (const art of ["voice", "fretted", "keys", "shaker", "harmonica"]) assert.ok(REGELN[art], art);
  assert.equal(REGELN.harmonica.octaveFree, false, "bei der Mundharmonika ist die Oktave kein Ersatz");
});

test("Durchlauf mit dem Tasten-Fehler von früher: die Regel der Tasten (nur Timing) gilt nie für die Mundharmonika", () => {
  // alle Töne zur rechten Zeit, aber jeder eine Quinte zu tief: mit der Tasten-Regel wäre alles „ok“
  const falsch = {}; zielNoten(harp).forEach((_, i) => { falsch[i] = -7; });
  const r = durchlauf(harp, falsch);
  assert.equal(r.noten.filter((x) => x.urteil === "ok").length, 0);
  // kein Ton richtig; der Rhythmus zählt für sich (E-7)
  assert.equal(r.summary.ok, 0);
  assert.equal(r.summary.toene, 0);
});

// ------------------------------------------------------------------ Atemzeichen, Hinweis im Kopf, schmale Fassung, Symbol
const ATEM_NACH = [2, 4, 6, 8];
const nach = (t) => entity(t);
const kommas = (s) => [...s.matchAll(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="end"[^>]*>,<\/text>/g)];

test("Atemzeichen: ein Komma am Taktstrich nach den Takten 2, 4, 6 und 8 (atem_nach in lied.toml), sonst nirgends", () => {
  const toml = readFileSync(new URL("../stille-nacht-heilige-nacht-2026/lied.toml", import.meta.url), "utf8");
  assert.deepEqual(JSON.parse(toml.match(/^atem_nach\s*=\s*(\[[^\]]*\])/m)[1]), ATEM_NACH);
  const k = kommas(svg);
  assert.equal(k.length, ATEM_NACH.length);
  // das Komma steht in der Zeile des Takts davor: gleiche Zeile (y) wie dessen Nummer (y der Nummer = Oberkante + 17, des Kommas + 30)
  const nummern = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*font-size="15"[^>]*>(\d+)<\/text>/g)];
  const zeileVon = (nr) => +nummern.find((m) => +m[3] === nr)[2] - 17;
  assert.deepEqual(k.map((m) => +m[2] - 30), ATEM_NACH.map(zeileVon));
});

test("Kopf: Legende nennt Komma und Grau, dazu der Satz zu Strophe 2 und 3 (lochzeile_hinweis in lied.toml)", () => {
  const text = nach(svg);
  assert.match(text, /Komma über dem Taktstrich = hier atmen\./);
  assert.match(text, /Grau hinterlegt = leichte Takte/);
  assert.match(text, /Bei Strophe 2 und 3 dieselben Löcher\./);
});

const schmal = (blatt.pagesNarrow || []).map((p) => readFileSync(new URL(`viewer/${p}`, DOCS), "utf8")).join("\n");

test("Handy: dieselbe Lochzeile mit einem Takt je Zeile (pagesNarrow), schmaler als die breite", () => {
  assert.ok(blatt.pagesNarrow?.length >= 1, "pagesNarrow im Blatt");
  const breite = (s) => +s.match(/<svg[^>]*viewBox="0 0 ([\d.]+) /)[1];
  assert.ok(breite(schmal) < 0.7 * breite(seiten[0]), "deutlich schmaler");
  const zahlen = (s) => [...s.matchAll(/data-k="n"[^>]*><text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
  assert.deepEqual(zahlen(schmal), zahlen(svg), "dieselben Löcher in derselben Reihenfolge");
  assert.deepEqual([...schmal.matchAll(/<text[^>]*font-size="18"[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]),
    [...svg.matchAll(/<text[^>]*font-size="18"[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]), "dieselben Silben");
  // ein Takt je Zeile: zwölf verschiedene Zeilenanfänge (data-sys), genau die Taktanfänge
  const sys = [...new Set([...schmal.matchAll(/data-sys="([\d.]+)"/g)].map((m) => +m[1]))].sort((a, b) => a - b);
  assert.equal(sys.length, 12);
  assert.ok(sys.every((t, i) => Math.abs(t - i * 0.75) < 1e-6), "ein Takt (0,75) je Zeile");
  // Atemzeichen, graue Takte und der Hinweis stehen auch hier
  assert.equal(kommas(schmal).length, ATEM_NACH.length);
  assert.equal([...schmal.matchAll(/fill-opacity="0\.13"/g)].length, LEICHT.length);
  assert.match(nach(schmal), /Bei Strophe 2 und 3 dieselben Löcher\./);
  assert.ok(!/#[0-9a-fA-F]{3,6}\b|rgb\(|fill="(?!currentColor|none)/.test(schmal.replace(/<svg[^>]*>/, "")), "auch schwarzweiß");
});

test("Handy: `lines` sind die Zeilen der breiten Fassung", () => {
  assert.deepEqual(blatt.lines, [[0, 1.5], [1.5, 3], [3, 4.5], [4.5, 6], [6, 7.5], [7.5, 9]]);
  const sys = [...new Set([...svg.matchAll(/data-sys="([\d.]+)"/g)].map((m) => +m[1]))].sort((a, b) => a - b);
  assert.deepEqual(sys, blatt.lines.map((z) => z[0]));
});

test("Handy: pagesNarrow hat nur die Lochzeile; andere Blätter bleiben wie sie sind", () => {
  for (const b of song.sheets) if (b.id !== "mundharmonika") assert.ok(!("pagesNarrow" in b) && !("lines" in b), b.id);
});

test("Kachel: Symbol 🎵 (besetzung.toml), und nur diese Stimme trägt es", () => {
  const liste = JSON.parse(readFileSync(new URL("songs/index.json", DOCS), "utf8")).stuecke.find((e) => e.id === "stille-nacht");
  const kachel = liste.parts.find((p) => p.id === "mundharmonika").tile;
  assert.equal(kachel.icon, "🎵");
  assert.deepEqual(liste.parts.filter((p) => p.tile.icon === "🎵").map((p) => p.id), ["mundharmonika"]);
});

test("Lernpfad: die Mundharmonika hat dieselben Zusammensetz-Gruppen wie die anderen – unabhängig von den Zeilen des Blatts", async () => {
  const { schritte } = await import("../docs/js/kurs.js");
  const ids = schritte(song, harp).filter((s) => s.id.startsWith("zusammen")).map((s) => s.id);
  assert.deepEqual(ids, ["zusammen1-langsam", "zusammen2-langsam", "zusammen3-langsam", "zusammen1-tempo", "zusammen2-tempo", "zusammen3-tempo"]);
});
