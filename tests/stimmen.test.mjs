// Stimmgerät als eigene Seite (docs/stimmen/): Instrumente wie in besetzung.toml, Reihenfolge der Saitenknöpfe, Urteil und
// Rat zu einem gehörten Ton, der Kammerton, die gemerkte Wahl – und die ganze Kette Saite → Erkennung → Urteil mit künstlich
// gezupften Saiten (E-Bass ohne Grundton wie aus einem kleinen Mikrofon). Aufruf: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Analysator, median, setzeKammerton, midiToHz } from "../docs/js/erkennung.js";
import { STIMM_INSTRUMENTE, STIMM_TOL, stimmInstrument, stimmPart, saitenReihe, stimmBereich, stimmUrteil, naechsteSaite,
  stimmWahlLesen, stimmWahlText, gestimmtText } from "../docs/js/stimmgeraet.js";
import { render, klangFuer } from "./klang.mjs";

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), "..");
const lies = (p) => readFileSync(join(WURZEL, p), "utf8");

// [instrument.<id>] aus besetzung.toml: saiten und saitennamen
function besetzung(id) {
  const block = lies("besetzung.toml").split(/^\[/m).find((b) => b.startsWith(`instrument.${id}]`));
  assert.ok(block, `besetzung.toml: [instrument.${id}] fehlt`);
  const liste = (k) => JSON.parse(block.match(new RegExp(`^${k} = (\\[.*\\])`, "m"))[1]);
  return { saiten: liste("saiten"), namen: liste("saitennamen"), rolle: (block.match(/^rolle = "(\w+)"/m) || [])[1] };
}

test("Instrumente: Gitarre, Ukulele hohes g, Ukulele low G, E-Bass – Stimmung und Namen wie in besetzung.toml", () => {
  assert.deepEqual(STIMM_INSTRUMENTE.map((i) => i.id), ["gitarre", "uke-high", "uke-low", "e-bass"]);
  for (const i of STIMM_INSTRUMENTE) {
    const b = besetzung(i.id);
    assert.deepEqual(i.saiten, b.saiten, `${i.id}: saiten`);
    assert.deepEqual(i.namen, b.namen, `${i.id}: saitennamen`);
    assert.equal(i.rolle, b.rolle, `${i.id}: rolle (Klang beim Vorspielen)`);
  }
});

test("Saitenknöpfe stehen wie am Instrument: von der obersten zur untersten Saite", () => {
  const reihe = (id) => saitenReihe(stimmPart(id).strings).map((s) => s.name).join(" ");
  assert.equal(reihe("gitarre"), "E A D G H e");
  assert.equal(reihe("uke-high"), "g C E A");
  assert.equal(reihe("uke-low"), "G C E A");
  assert.equal(reihe("e-bass"), "E A D G");
});

test("stimmPart: eine Stimme, wie Klang und Mikro-Check sie kennen", () => {
  const p = stimmPart("e-bass");
  assert.equal(p.kind, "fretted"); assert.equal(p.role, "bass"); assert.equal(p.name, "E-Bass");
  assert.deepEqual(p.strings[0], { n: 1, name: "G", m: 43 });
  assert.equal(stimmPart("gibtsnicht").name, "Gitarre");
  assert.equal(stimmInstrument("uke-low").name, "Ukulele (low G)");
});

test("Tonbereich: jede Saite noch eine Quart zu tief und zu hoch erkennbar, nie unter 30 Hz", () => {
  for (const i of STIMM_INSTRUMENTE) {
    const b = stimmBereich(stimmPart(i.id).strings);
    assert.ok(b.fmin >= 30);
    for (const m of i.saiten) {
      assert.ok(midiToHz(m - 5) >= b.fmin || b.fmin === 30, `${i.id} ${m}: Quart tiefer`);
      assert.ok(midiToHz(m + 5) <= b.fmax, `${i.id} ${m}: Quart höher`);
    }
  }
});

test("Urteil: nächste Saite, Cent, Zustand und Rat", () => {
  const g = stimmPart("gitarre").strings;
  let u = stimmUrteil(45 - 0.12, g);
  assert.equal(u.saite.name, "A"); assert.equal(u.cent, -12); assert.equal(u.zustand, "tief");
  assert.equal(u.beschriftung, "A-Saite · −12 Cent"); assert.match(u.rat, /zu tief – Wirbel etwas fester drehen/);
  u = stimmUrteil(64 + 0.2, g);
  assert.equal(u.saite.name, "e"); assert.equal(u.zustand, "hoch"); assert.match(u.rat, /lockern/);
  u = stimmUrteil(40 + STIMM_TOL / 100, g);
  assert.equal(u.zustand, "ok"); assert.equal(u.beschriftung, "E-Saite · +6 Cent");
  assert.equal(stimmUrteil(55, g).beschriftung, "G-Saite · ±0 Cent");
  // gewählte Saite: weit weg, und der Rat sagt es
  const h = g.find((s) => s.name === "H");
  u = stimmUrteil(52, g, h);
  assert.equal(u.saite.name, "H"); assert.equal(u.zustand, "weit"); assert.equal(u.beschriftung, "H-Saite: ganz anderer Ton");
  assert.match(u.rat, /stimmt die Saite/);
  u = stimmUrteil(59 - 2, g, h);
  assert.equal(u.beschriftung, "H-Saite: viel zu tief");
  assert.match(stimmUrteil(62, g, g.find((s) => s.name === "e")).rat, /weit weg/);
});

test("Ukulele mit hohem g: g und A liegen nur einen Ganzton auseinander – jede wird erkannt", () => {
  const u = stimmPart("uke-high").strings;
  assert.equal(naechsteSaite(67.3, u).name, "g");
  assert.equal(naechsteSaite(68.6, u).name, "A");
  assert.equal(naechsteSaite(60.4, u).name, "C");
  const tief = stimmPart("uke-low").strings;
  assert.equal(naechsteSaite(55.2, tief).name, "G");
});

test("gemerkte Wahl: Adresse vor Speicher, Kaputtes wird Gitarre", () => {
  assert.deepEqual(stimmWahlLesen(null), { instrument: "gitarre" });
  assert.deepEqual(stimmWahlLesen('{"v":1,"instrument":"uke-low"}'), { instrument: "uke-low" });
  assert.deepEqual(stimmWahlLesen('{"v":1,"instrument":"uke-low"}', "e-bass"), { instrument: "e-bass" });
  assert.deepEqual(stimmWahlLesen('{"v":1,"instrument":"uke-low"}', "harfe"), { instrument: "uke-low" });
  assert.deepEqual(stimmWahlLesen("{kaputt"), { instrument: "gitarre" });
  assert.deepEqual(stimmWahlLesen('{"instrument":"banjo"}'), { instrument: "gitarre" });
  assert.equal(stimmWahlText("uke-high", 443), "Ukulele (hohes g) · a' = 443 Hz");
  assert.equal(gestimmtText(0, 6), "");
  assert.equal(gestimmtText(3, 6), "✓ 3 von 6 Saiten");
  assert.equal(gestimmtText(4, 4), "✓ alle 4 Saiten");
});

// Kette wie auf der Seite: Analysator im Bereich der Saiten, Median über die letzten Messpunkte, Urteil
function hoeren(part, m, verstimmt, { sr = 48000 } = {}) {
  const x = render([{ t: 0.05, d: 1.6, m, verstimmt, klang: klangFuer(part), amp: 0.3 }], { sr, dauer: 1.8 });
  const a = new Analysator({ sr, range: stimmBereich(part.strings) });
  a.setNoise(0.002);
  const ms = [];
  for (let i = 0; i < x.length; i += 128) for (const f of a.feed(x.subarray(i, i + 128), i / sr)) if (f.m !== null && f.t > 0.3 && f.t < 1.3) ms.push(f.m);
  assert.ok(ms.length > 10, `${part.name} ${m}: kaum Tonhöhe erkannt (${ms.length} Messpunkte)`);
  return stimmUrteil(median(ms), part.strings);
}

for (const i of STIMM_INSTRUMENTE) {
  test(`gezupft: ${i.name} – jede Saite erkannt, 20 Cent zu tief und 15 Cent zu hoch auf ±3 Cent`, () => {
    const p = stimmPart(i.id);
    for (const s of p.strings) {
      for (const v of [-20, 15]) {
        const u = hoeren(p, s.m, v);
        assert.equal(u.saite.n, s.n, `${s.name}-Saite ${v} Cent: als ${u.saite.name}-Saite erkannt`);
        assert.ok(Math.abs(u.cent - v) <= 3, `${s.name}-Saite ${v} Cent: ${u.cent} Cent gemessen`);
        assert.equal(u.zustand, v < 0 ? "tief" : "hoch");
      }
    }
  });
}

test("Kammerton: eine auf 443 Hz gestimmte Saite ist bei 443 gestimmt und bei 440 rund 12 Cent zu hoch", () => {
  const p = stimmPart("gitarre");
  try {
    setzeKammerton(443);
    const x443 = hoeren(p, 45, 0);
    assert.equal(x443.zustand, "ok"); assert.ok(Math.abs(x443.cent) <= 2);
    // dasselbe Signal (443er-Stimmung), mit 440 ausgewertet
    const sr = 48000, x = render([{ t: 0.05, d: 1.6, m: 45, klang: "saite", amp: 0.3 }], { sr, dauer: 1.8 });
    setzeKammerton(440);
    const a = new Analysator({ sr, range: stimmBereich(p.strings) });
    const ms = [];
    for (let i = 0; i < x.length; i += 128) for (const f of a.feed(x.subarray(i, i + 128), i / sr)) if (f.m !== null && f.t > 0.3 && f.t < 1.3) ms.push(f.m);
    const u = stimmUrteil(median(ms), p.strings);
    assert.equal(u.saite.name, "A"); assert.ok(Math.abs(u.cent - 12) <= 2, `${u.cent} Cent`); assert.equal(u.zustand, "hoch");
  } finally { setzeKammerton(440); }
});

// ---------------------------------------------------------------- Seite und Startseite
test("Startseite: Block „Stimmgerät“ mit einer Kachel je Instrument", () => {
  const html = lies("docs/index.html");
  const b = html.match(/<section class="song stimmgeraet"[^>]*>([\s\S]*?)<\/section>/);
  assert.ok(b, "Block fehlt");
  const ziele = [...b[1].matchAll(/<a class="tile" href="stimmen\/\?instrument=([\w-]+)">/g)].map((m) => m[1]);
  assert.deepEqual(ziele, STIMM_INSTRUMENTE.map((i) => i.id));
  assert.ok(html.indexOf("song stimmgeraet") > html.indexOf("song gesangstrainer"), "nach dem Gesangstrainer");
});

test("Seite: jede Kennung, die stimmen.js sucht, steht im HTML", () => {
  const js = lies("docs/stimmen/stimmen.js"), html = lies("docs/stimmen/index.html");
  const ids = new Set([...js.matchAll(/\$\("(\w+)"\)/g)].map((m) => m[1]));
  assert.ok(ids.size > 8);
  for (const id of ids) assert.match(html, new RegExp(`id="${id}"`), `#${id} fehlt in index.html`);
  assert.match(html, /<script src="\.\.\/js\/synth\.js(\?v=[0-9a-f]{8})?"><\/script>\s*<script type="module" src="stimmen\.js/);
});
