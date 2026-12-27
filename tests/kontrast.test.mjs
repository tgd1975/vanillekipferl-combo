// Kontrast der Seite (Konzept konzept/erledigt/kontrast.md, Abschnitt 5): liest die Farb-Variablen aus den
// Stylesheets und aus dem CSS-Text des Mikro-Checks und prüft eine feste Liste von Paaren (Schrift auf Grund)
// nach WCAG 2.2 AA. Ohne Browser. Aufruf: node --test tests/
//
// Neue Paare kommen nur in PAARE dazu (Stufe 3: feste Farben, am Ende der Liste).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const DOCS = join(dirname(fileURLToPath(import.meta.url)), "..", "docs");
const text = (datei) => readFileSync(join(DOCS, datei), "utf8");

// ---------------------------------------------------------------- Farben
function hex(s) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s.trim());
  if (!m) throw new Error(`keine Hex-Farbe: ${s}`);
  let h = m[1];
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function rgba(s) {
  const m = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)$/.exec(s.trim());
  if (!m) throw new Error(`kein rgba(): ${s}`);
  return { rgb: [+m[1], +m[2], +m[3]], a: +m[4] };
}
const leuchtdichte = ([r, g, b]) => {
  const l = [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
};
export function kontrast(a, b) {
  const [x, y] = [leuchtdichte(a), leuchtdichte(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
const ueber = (oben, a, unten) => oben.map((v, i) => Math.round(v * a + unten[i] * (1 - a)));
// `filter: invert(1) hue-rotate(180deg)` (Schüttelei-Karte im dunklen Schema, viewer.css) auf eine sRGB-Farbe;
// hue-rotate nach der Matrix aus der CSS-Filter-Spezifikation für 180 Grad, auf 0..255 begrenzt
const klemme = (v) => Math.max(0, Math.min(255, Math.round(v)));
export function umgekehrt([r, g, b]) {
  [r, g, b] = [255 - r, 255 - g, 255 - b];
  return [-0.574 * r + 1.43 * g + 0.144 * b, 0.426 * r + 0.43 * g + 0.144 * b, 0.426 * r + 1.43 * g - 0.856 * b].map(klemme);
}

// ---------------------------------------------------------------- Variablen auslesen
// Zusammengefasst werden alle Blöcke mit dem Auswahltext (später überschreibt früher); Wert nur als #hex.
function bloecke(css, auswahl) {
  const muster = new RegExp(`(?:^|[\\n}])\\s*${auswahl}\\s*\\{([^}]*)\\}`, "g");
  const vars = {};
  for (const m of css.matchAll(muster))
    for (const v of m[1].matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\b/g)) vars[v[1]] = v[2];
  return vars;
}
const ESC = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const AUSWAHL = {
  hell: { standard: ":root", mikro: "\\.mc" },
  dunkel: { standard: ESC(':root[data-thema="dunkel"]'), mikro: ESC(':root[data-thema="dunkel"]') + " \\.mc" },
};
// Farben eines Schemas: hell, dann dunkel darüber. `mikro`: Dialog des Mikro-Checks (.mc)
function farben(datei, schema) {
  const css = text(datei), art = datei.endsWith("mikrocheck.js") ? "mikro" : "standard";
  const hell = bloecke(css, AUSWAHL.hell[art]);
  return schema === "hell" ? hell : { ...hell, ...bloecke(css, AUSWAHL.dunkel[art]) };
}

// Eine Angabe im Paar: "--name" (Variable aus `datei`), "#hex" oder "rgba(r,g,b,a)". Feste Werte müssen im
// Text der Datei vorkommen – so fällt auf, wenn jemand sie dort ändert, ohne die Liste nachzuziehen.
function wert(angabe, datei, vars, unten) {
  if (angabe.startsWith("--")) {
    if (!vars[angabe]) throw new Error(`${datei}: ${angabe} nicht gefunden`);
    return hex(vars[angabe]);
  }
  const roh = angabe.replace(/\s+/g, "");
  assert.ok(text(datei).replace(/\s+/g, "").includes(roh), `${datei}: fester Wert ${angabe} steht nicht mehr in der Datei`);
  if (angabe.startsWith("#")) return hex(angabe);
  const { rgb, a } = rgba(angabe);
  if (!unten) throw new Error(`${angabe}: Deckkraft braucht einen Grund`);
  return ueber(rgb, a, unten);
}

// ---------------------------------------------------------------- Paare
// datei: Datei mit den Variablen (das Handbuch erbt von style.css) · schema · schrift/grund: Variable oder fester Wert ·
// deckend: halb durchsichtige Schicht über dem Grund (Stand-Pille) · min: 4,5 (Text) oder 3 (große Schrift, Symbol) ·
// filter: beide Farben laufen durch den Umkehr-Filter der Schüttelei-Karte (dunkel)
const AKZENT = [ // Schrift auf Akzent-Fläche (G-1, G-4): je Bereich Variable der Fläche
  ["Startseite und Handbuch", "style.css", "--accent"],
  ["Übung", "viewer/viewer.css", "--u-acc"],
  ["Gesang", "gesang/gesang.css", "--acc"],
  ["Lagen", "lagen/lagen.css", "--acc"],
  ["Lesen", "lesen/lesen.css", "--acc"],
  ["Stimmgerät", "stimmen/stimmen.css", "--acc"],
  ["Mikro-Check", "js/mikrocheck.js", "--mc-acc"],
];
export const PAARE = [
  // Stufe 1 (Akzent)
  ...["hell", "dunkel"].flatMap((schema) => AKZENT.map(([bereich, datei, flaeche]) => ({
    name: `${bereich}: Schrift auf Akzent-Fläche`, datei, schema, schrift: "--auf-akzent", grund: flaeche, min: 4.5,
  }))),
  { name: "Startseite: Akzent als Link auf Seitengrund", datei: "style.css", schema: "hell", schrift: "--accent", grund: "--bg", min: 4.5 },
  { name: "Startseite: Akzent als Link auf Seitengrund", datei: "style.css", schema: "dunkel", schrift: "--accent", grund: "--bg", min: 4.5 },
  { name: "Startseite: Akzent als Link auf Karte", datei: "style.css", schema: "hell", schrift: "--accent", grund: "--card", min: 4.5 },
  { name: "Startseite: Akzent als Schrift auf Karte (Überschriften im Stück-Block)", datei: "style.css", schema: "dunkel", schrift: "--accent", grund: "--card", min: 4.5 },
  { name: "Kachel Hover", datei: "style.css", schema: "hell", schrift: "--auf-akzent", grund: "#9a5416", min: 4.5 },
  { name: "Kachel Hover", datei: "style.css", schema: "dunkel", schrift: "--auf-akzent", grund: "#d98a45", min: 4.5 },
  { name: "Kachel Stand-Pille", datei: "style.css", schema: "hell", schrift: "--auf-akzent", grund: "--accent", deckend: "rgba(0,0,0,.18)", min: 4.5 },
  { name: "Kachel Stand-Pille", datei: "style.css", schema: "dunkel", schrift: "--auf-akzent", grund: "--accent", deckend: "rgba(255,255,255,.22)", min: 4.5 },
  { name: "Kachel Stand-Pille bei Hover", datei: "style.css", schema: "hell", schrift: "--auf-akzent", grund: "#9a5416", deckend: "rgba(0,0,0,.18)", min: 4.5 },
  { name: "Kachel Stand-Pille bei Hover", datei: "style.css", schema: "dunkel", schrift: "--auf-akzent", grund: "#d98a45", deckend: "rgba(255,255,255,.22)", min: 4.5 },
];

// Kopfleiste (Konzept Layout, Stufe 1): Schrift und Zurück-Pfeil auf der dunklen Leiste, dieselbe Datei für alle Seiten
for (const schema of ["hell", "dunkel"])
  for (const s of ["--kopf-ink", "--kopf-akz"])
    PAARE.push({ name: `Kopfleiste: ${s} auf --kopf-bg`, datei: "kopf.css", schema, schrift: s, grund: "--kopf-bg", min: 4.5 });

// Stufe 2 (Text): Rückmelde-Töne, Sterne und Nebenschrift auf den Gründen, auf denen sie stehen (G-2, G-3, G-5).
// Je Bereich: Datei der Variablen, Namen von Seitengrund/Fläche und die Variable der Nebenschrift. `ton` = Rückmeldetext
// (`--ok-t`/`--near-t`/`--bad-t`), `stern` = Sterne. Das Handbuch erbt von style.css; Handbuch-Fließtext steht auf `--bg`,
// Tipp-Kästen und Skizzen-Zeilen auf `--card`.
const TEXT = [
  { bereich: "Startseite/Handbuch", datei: "style.css", gruende: ["--bg", "--card"], muted: "--muted", sterne: ["--bg", "--card"] },
  { bereich: "Übung", datei: "viewer/viewer.css", gruende: ["--u-panel"], muted: "--u-muted", mutedGruende: ["--u-bg", "--u-panel"], sterne: ["--u-panel"] },
  { bereich: "Gesang", datei: "gesang/gesang.css", gruende: ["--panel"], muted: "--muted", mutedGruende: ["--bg", "--panel"], sterne: [] },
  { bereich: "Lagen", datei: "lagen/lagen.css", gruende: ["--panel"], muted: "--muted", mutedGruende: ["--bg", "--panel"], sterne: ["--panel"] },
  { bereich: "Lesen", datei: "lesen/lesen.css", gruende: ["--panel"], muted: "--muted", mutedGruende: ["--bg", "--panel"], sterne: [] },
  { bereich: "Stimmgerät", datei: "stimmen/stimmen.css", gruende: ["--panel"], muted: "--muted", mutedGruende: ["--bg", "--panel"], sterne: [] },
  { bereich: "Mikro-Check", datei: "js/mikrocheck.js", gruende: [], muted: "--mc-muted", mutedGruende: ["--mc-bg", "--mc-bar"], sterne: [] },
];
const TOENE = ["--ok-t", "--near-t", "--bad-t"];
for (const schema of ["hell", "dunkel"])
  for (const t of TEXT) {
    for (const grund of t.gruende) for (const ton of TOENE)
      PAARE.push({ name: `${t.bereich}: ${ton} auf ${grund}`, datei: t.datei, schema, schrift: ton, grund, min: 4.5 });
    for (const grund of t.sterne)
      PAARE.push({ name: `${t.bereich}: Sterne auf ${grund}`, datei: t.datei, schema, schrift: "--stern", grund, min: 4.5 });
    for (const grund of t.mutedGruende || t.gruende)
      PAARE.push({ name: `${t.bereich}: Nebenschrift auf ${grund}`, datei: t.datei, schema, schrift: t.muted, grund, min: 4.5 });
  }
// Gesang: `.chk small.warn` steht auf `--bg` (hell und dunkel); im dunklen Schema bleiben die Kästen auf `--bg` (E-2),
// dort stehen alle drei Töne. Im hellen Schema stehen ok/near nie auf `--bg`.
for (const ton of TOENE)
  PAARE.push({ name: `Gesang: ${ton} auf --bg`, datei: "gesang/gesang.css", schema: "dunkel", schrift: ton, grund: "--bg", min: 4.5 });
PAARE.push({ name: "Gesang: --bad-t auf --bg", datei: "gesang/gesang.css", schema: "hell", schrift: "--bad-t", grund: "--bg", min: 4.5 });
// `.reihe button.aus` (rote Schrift, früher `opacity: .8`): voll deckend auf `--panel`
for (const schema of ["hell", "dunkel"])
  PAARE.push({ name: "Gesang: ausgelassener Ton (--bad-t) auf --panel", datei: "gesang/gesang.css", schema, schrift: "--bad-t", grund: "--panel", min: 4.5 });

// Stufe 3 (feste Farben, E-3): Weiß auf „fertig“ und auf dem Aufnahme-Knopf, Zeichen über der Schüttelei-Karte,
// Fehlermeldung. `--ok-fest`/`--near-fest`/`--bad-fest`/`--auf-fest` sind in beiden Schemata gleich.
for (const schema of ["hell", "dunkel"]) {
  PAARE.push({ name: "Übung: „fertig“ an (Weiß auf --ok-fest)", datei: "viewer/viewer.css", schema, schrift: "--auf-fest", grund: "--ok-fest", min: 4.5 });
  PAARE.push({ name: "Übung: Aufnahme-Knopf an (Weiß auf --bad-fest)", datei: "viewer/viewer.css", schema, schrift: "--auf-fest", grund: "--bad-fest", min: 4.5 });
  PAARE.push({ name: "Übung: Fehlermeldung (--bad-t) auf --u-bg", datei: "viewer/viewer.css", schema, schrift: "--bad-t", grund: "--u-bg", min: 4.5 });
  // Aufnahme-Zeichen ⏺ im Ruhezustand: Symbol (3:1) auf der Knopf-Fläche `--u-panel`
  PAARE.push({ name: "Übung: Aufnahme-Zeichen (--rec-symbol) auf --u-panel", datei: "viewer/viewer.css", schema, schrift: "--rec-symbol", grund: "--u-panel", min: 3 });
  // Zeichen über der Schüttelei-Karte: 18px fett, also normaler Text. Die Karte hat Weiß als Grund (eigene Seite im Rahmen,
  // `body` ohne Hintergrund); dunkel läuft alles durch den Umkehr-Filter.
  for (const ton of ["--ok-fest", "--near-fest", "--bad-fest"])
    PAARE.push({ name: `Schüttelei-Karte: Zeichen ${ton} auf Weiß${schema === "dunkel" ? " nach dem Umkehr-Filter" : ""}`, datei: "viewer/viewer.css", schema,
      schrift: ton, grund: "#fff", filter: schema === "dunkel", min: 4.5 });
}

// Fußpedal (Konzept Pedal, Stufe 1): der Hinweis unten in der Mitte (pedal.css) trägt die Farben der Kopfleiste – Schrift, Symbol und
// Rand (`--kopf-akz`, Grafik 3:1) auf `--kopf-bg`; die Paare der Kopfleiste oben messen dieselben Werte. Der Ring des aufleuchtenden
// Knopfs ist Grafik (3:1) auf den Flächen, auf denen die Knöpfe stehen.
for (const schema of ["hell", "dunkel"]) {
  PAARE.push({ name: "Pedal-Hinweis: Schrift (--kopf-ink) auf --kopf-bg", datei: "kopf.css", schema, schrift: "--kopf-ink", grund: "--kopf-bg", min: 4.5 });
  PAARE.push({ name: "Pedal-Hinweis: Symbol und Rand (--kopf-akz) auf --kopf-bg", datei: "kopf.css", schema, schrift: "--kopf-akz", grund: "--kopf-bg", min: 3 });
  for (const grund of ["--u-bg", "--u-panel"])
    PAARE.push({ name: `Pedal: Ring des Knopfs (--u-acc) auf ${grund}`, datei: "viewer/viewer.css", schema, schrift: "--u-acc", grund, min: 3 });
  for (const grund of ["--bg", "--panel"])
    PAARE.push({ name: `Pedal: Ring des Knopfs (--acc) auf ${grund}`, datei: "gesang/gesang.css", schema, schrift: "--acc", grund, min: 3 });
}

// Lagentrainer (Konzept Lagentrainer, Stufe 1): Weiß auf den festen Flächen der Stellen und Knöpfe, ihr ✓/✗ auf dem weißen Zeichen,
// die Flächen gegen den Grund (Grafik 3:1), Saiten und Bundstäbchen gegen den Grund, Akzent als Text (Frage, Punkte) auf der Fläche.
for (const schema of ["hell", "dunkel"]) {
  const lagen = (name, schrift, grund, min) => PAARE.push({ name: `Lagen: ${name}`, datei: "lagen/lagen.css", schema, schrift, grund, min });
  for (const f of ["--ok-fest", "--near-fest", "--bad-fest"]) lagen(`Weiß auf ${f}`, "--auf-fest", f, 4.5);
  for (const f of ["--ok-fest", "--bad-fest"]) lagen(`${f} als ✓/✗ auf dem weißen Zeichen`, f, "--auf-fest", 4.5);
  // hell trägt die Fläche selbst gegen den Grund; dunkel (Rot nur 2,7:1) der weiße Ring um jede Markierung (`stroke: var(--auf-fest)`)
  for (const f of ["--ok-fest", "--near-fest", "--bad-fest"]) lagen(schema === "hell" ? `Fläche ${f} auf --panel (Grafik)` : `Ring um die Fläche ${f} (--auf-fest) auf --panel (Grafik)`, schema === "hell" ? f : "--auf-fest", "--panel", 3);
  lagen("Fläche --acc auf --panel (Grafik)", "--acc", "--panel", 3);
  for (const f of ["--saite", "--bund"]) lagen(`${f} auf --panel (Grafik)`, f, "--panel", 3);
  lagen("Akzent als Schrift auf --panel", "--acc", "--panel", 4.5);
  // Stufe 7: Tonname auf der kräftigen Pille der Merkhilfe (E-33) und der Zeitbonus-Balken auf seiner Bahn (E-29, Grafik)
  lagen("Tonname (--auf-akzent) auf der Pille --acc (Merkhilfe)", "--auf-akzent", "--acc", 4.5);
  lagen("Zeitbonus-Balken --acc auf der Bahn --line (Grafik)", "--acc", "--line", 3);
}

// Notenlesetrainer (Konzept Notenlesen, 3.2 und 9): das Notenblatt ist rein schwarz auf weiß bzw. weiß auf schwarz, die Rückmeldung nur über Band, Ziellinie, ▲,
// ✓ ✗ und Namen. Alle Paare auf dem Blatt (--lesen-blatt), auch unter dem getönten Band; ✓ ✗ und die Punkte in ihren eigenen, dunkleren bzw. helleren Tönen (…-ink).
for (const schema of ["hell", "dunkel"]) {
  const lesen = (name, schrift, grund, min, deckend) => PAARE.push({ name: `Lesen: ${name}`, datei: "lesen/lesen.css", schema, schrift, grund, min, ...(deckend ? { deckend } : {}) });
  const band = schema === "hell" ? "rgba(232, 192, 122, .22)" : "rgba(232, 192, 122, .13)";
  const ok = schema === "hell" ? "rgba(31, 122, 61, .30)" : "rgba(95, 211, 138, .30)";
  const bad = schema === "hell" ? "rgba(179, 51, 42, .28)" : "rgba(255, 122, 110, .30)";
  lesen("Noten und Linien (--lesen-note) auf dem Blatt", "--lesen-note", "--lesen-blatt", 4.5);
  lesen("Noten unter dem Band der vordersten", "--lesen-note", "--lesen-blatt", 4.5, band);
  lesen("Namen unter dem roten Band (Fehler-Halt)", "--lesen-note", "--lesen-blatt", 4.5, bad);
  lesen("Ziellinie (--lesen-ziel) auf dem Blatt (Grafik)", "--lesen-ziel", "--lesen-blatt", 3);
  lesen("▲ (--lesen-ziel) unter dem Band (Grafik)", "--lesen-ziel", "--lesen-blatt", 3, band);
  lesen("✓ und Punkte (--lesen-ok-ink) auf dem grünen Band", "--lesen-ok-ink", "--lesen-blatt", 4.5, ok);
  lesen("✓ und Punkte (--lesen-ok-ink) auf dem Blatt", "--lesen-ok-ink", "--lesen-blatt", 4.5);
  lesen("✗ (--lesen-bad-ink) auf dem roten Band", "--lesen-bad-ink", "--lesen-blatt", 4.5, bad);
  lesen("✗ (--lesen-bad-ink) auf dem Blatt", "--lesen-bad-ink", "--lesen-blatt", 4.5);
  for (const f of ["--ok-fest", "--bad-fest"]) lesen(`Weiß (--auf-fest) auf der Antwort ${f}`, "--auf-fest", f, 4.5);
  // Meine Noten (Stufe 5): der Stand steht in Scheiben mit Zeichen (Weiß darauf) unter den Noten auf dem Blatt – wie die Karte des Lagentrainers; die Noten bleiben schwarz bzw. weiß
  lesen("Weiß (--auf-fest) auf der Scheibe --near-fest (geht, ~)", "--auf-fest", "--near-fest", 4.5);
  for (const f of ["--ok-fest", "--near-fest", "--bad-fest"]) lesen(schema === "hell" ? `Scheibe ${f} auf dem Blatt (Grafik)` : `Ring um die Scheibe ${f} (--auf-fest) auf dem Blatt (Grafik)`, schema === "hell" ? f : "--auf-fest", "--lesen-blatt", 3);
  lesen("Ring „noch nie gefragt“ (--muted) auf dem Blatt (Grafik)", "--muted", "--lesen-blatt", 3);
  lesen("Ring „noch nie gefragt“ (--muted) auf --panel (Legende, Grafik)", "--muted", "--panel", 3);
  lesen("Akzent als Schrift auf --panel", "--acc", "--panel", 4.5);
  lesen("Zeitbonus-Balken --acc auf der Bahn --line (Grafik)", "--acc", "--line", 3);
}

// Stimmgerät (docs/stimmen/): gestimmte Saite (Grün auf hellgrüner Fläche), Akzent als Rahmen der gemeinten Saite, die Nadel
// (--mc-ok / --mc-warn / --mc-muted) auf der Bahn und auf dem Grund
for (const schema of ["hell", "dunkel"]) {
  const st = (name, schrift, grund, min) => PAARE.push({ name: `Stimmgerät: ${name}`, datei: "stimmen/stimmen.css", schema, schrift, grund, min });
  st("--ok-t auf --okbg (gestimmte Saite)", "--ok-t", "--okbg", 4.5);
  st("Rahmen --acc auf --panel (Grafik)", "--acc", "--panel", 3);
  for (const n of ["--mc-ok", "--mc-warn", "--mc-muted"]) st(`Nadel ${n} auf --mc-bg (Grafik)`, n, "--mc-bg", 3);
  st("--muted auf --mc-bar (Pegel)", "--muted", "--mc-bar", 3);
}

// Gruppen der Startseite (Trainer, Werkzeuge): eigene Akzent-Fläche mit --auf-akzent, auch bei Hover, mit Stand-Pille; als Schrift
// (Gruppentitel, Titel in der Inhaltsangabe) auf Grund und Karte
for (const schema of ["hell", "dunkel"])
  for (const g of ["--gr-trainer", "--gr-werkzeug"]) {
    for (const f of [g, `${g}-hover`]) {
      PAARE.push({ name: `Startseite: Schrift auf Gruppenfläche ${f}`, datei: "style.css", schema, schrift: "--auf-akzent", grund: f, min: 4.5 });
      PAARE.push({ name: `Startseite: Stand-Pille auf ${f}`, datei: "style.css", schema, schrift: "--auf-akzent", grund: f,
        deckend: schema === "hell" ? "rgba(0,0,0,.18)" : "rgba(255,255,255,.22)", min: 4.5 });
    }
    for (const grund of ["--bg", "--card"])
      PAARE.push({ name: `Startseite: ${g} als Schrift auf ${grund}`, datei: "style.css", schema, schrift: g, grund, min: 4.5 });
  }

// Lagenfarben (docs/lage.css, GESTALTUNG.md 3.5): vier Farben, in beiden Schemata gleich. Weiß auf Fläche und Hover (Kopfleiste,
// Kachel, Band der Lagen-Ansicht) und die helle Füllung des Halses; der Pfeil/die Sterne der Kopfleiste; Titelzusatz, Hals-Zahlen
// und Stand-Pille durchscheinend darüber; die Töne der Mikrofon-Ampel auf dem dunklen Grund hinter ihr.
const LAGEN = [0, 2, 5, 7];
for (const n of LAGEN) for (const schema of ["hell", "dunkel"]) {
  const lage = (name, schrift, grund, min, deckend) => PAARE.push({ name: `Lage ${n}: ${name}`, datei: "lage.css", schema, schrift, grund, min, ...(deckend ? { deckend } : {}) });
  lage("Weiß auf der Lagenfarbe (Leiste, Kachel, Hals)", "--auf-lage", `--lage-${n}`, 4.5);
  lage("Weiß auf der Kachel bei Hover", "--auf-lage", `--lage-${n}-hover`, 4.5);
  for (const grund of [`--lage-${n}`, `--lage-${n}-hover`]) lage(`Stand-Pille auf ${grund}`, "--auf-lage", grund, 4.5, "rgba(0, 0, 0, .18)");
}
test("Lagenfarben: die vier Werte, in beiden Schemata gleich", () => {
  const h = farben("lage.css", "hell");
  assert.deepEqual([h["--lage-0"], h["--lage-2"], h["--lage-5"], h["--lage-7"]], ["#0f5257", "#1d4b8f", "#5a3791", "#852456"]);
  assert.equal(h["--auf-lage"], "#fff");
  assert.deepEqual(farben("lage.css", "dunkel"), h);
});
test("Lagenfarben: Pfeil, Titelzusatz, Hals-Zahlen und Mikrofon-Ampel auf den farbigen Leisten", () => {
  const css = text("lage.css"), kopf = text("kopf.css"), h = farben("lage.css", "hell");
  const variable = (name) => rgba(new RegExp(`${name}:\\s*(rgba\\([^)]*\\))`).exec(css)[1]);
  const zahl = variable("--hals-zahl"), grundAmpel = variable("--ampel-grund");
  assert.match(css, /\.kopf\[data-lage\] \.ampel, \.kopfbereich\[data-lage\] \.ampel \{ background: var\(--ampel-grund\); \}/);
  const akz = farben("kopf.css", "hell")["--kopf-akz"];
  for (const ton of ["#8a7d6d", "#3fcf6e", "#f0b429", "#ff5c4d"]) assert.ok(kopf.includes(ton), `Ton der Ampel ${ton} steht nicht mehr in kopf.css`);
  for (const n of LAGEN) {
    const farbe = hex(h[`--lage-${n}`]);
    assert.ok(kontrast(hex(akz), farbe) >= 4.5, `Lage ${n}: Pfeil und Sterne ${kontrast(hex(akz), farbe).toFixed(2)}:1`);
    assert.ok(kontrast(ueber([255, 255, 255], .75, farbe), farbe) >= 4.5, `Lage ${n}: Titelzusatz (75 %)`);
    assert.ok(kontrast(ueber(zahl.rgb, zahl.a, farbe), farbe) >= 4.5, `Lage ${n}: Hals-Zahlen`);
    const ampel = ueber(grundAmpel.rgb, grundAmpel.a, farbe);
    for (const ton of ["#8a7d6d", "#3fcf6e", "#f0b429", "#ff5c4d"])
      assert.ok(kontrast(hex(ton), ampel) >= 3, `Lage ${n}: Ampel ${ton} ${kontrast(hex(ton), ampel).toFixed(2)}:1`);
  }
  // die übrigen Lagen und „gemischt“: die braune Leiste
  for (const schema of ["hell", "dunkel"]) {
    const braun = hex(farben("kopf.css", schema)["--kopf-bg"]);
    assert.ok(kontrast(ueber(zahl.rgb, zahl.a, braun), braun) >= 4.5, `braune Leiste ${schema}: Hals-Zahlen`);
  }
});

for (const p of PAARE) {
  test(`${p.name} (${p.datei}, ${p.schema})${p.deckend ? ` mit ${p.deckend}` : ""}`, () => {
    const vars = farben(p.datei, p.schema);
    let grund = wert(p.grund, p.datei, vars);
    if (p.deckend) grund = wert(p.deckend, p.datei, vars, grund);
    let schrift = wert(p.schrift, p.datei, vars);
    if (p.filter) { schrift = umgekehrt(schrift); grund = umgekehrt(grund); }
    const k = kontrast(schrift, grund);
    assert.ok(k >= p.min, `Kontrast ${k.toFixed(2)}:1, verlangt ${p.min}:1`);
  });
}

// ---------------------------------------------------------------- Regeln, die die Paare voraussetzen
test("--auf-akzent steht in allen vier Farbsätzen, hell und dunkel; das Handbuch erbt es von style.css", () => {
  for (const [bereich, datei] of AKZENT) {
    assert.equal(farben(datei, "hell")["--auf-akzent"], "#fff", `${bereich} hell`);
    assert.equal(farben(datei, "dunkel")["--auf-akzent"], "#1a120b", `${bereich} dunkel`);
  }
  assert.ok(!/--(accent|auf-akzent)\s*:/.test(text("handbuch/handbuch.css")), "handbuch.css hat einen eigenen Akzent");
});

test("heller Akzent in allen Farbsätzen #a85b17, dunkler wie bisher", () => {
  for (const [bereich, datei, flaeche] of AKZENT) {
    assert.equal(farben(datei, "hell")[flaeche], "#a85b17", `${bereich} hell`);
    assert.equal(farben(datei, "dunkel")[flaeche], datei === "style.css" ? "#c8752a" : "#e39a52", `${bereich} dunkel`);
  }
});

test("keine Regel mit Akzent-Fläche setzt feste weiße Schrift (dafür gibt es --auf-akzent)", () => {
  for (const datei of ["style.css", "viewer/viewer.css", "gesang/gesang.css", "lagen/lagen.css", "lesen/lesen.css", "stimmen/stimmen.css", "handbuch/handbuch.css", "js/mikrocheck.js"]) {
    for (const regel of text(datei).matchAll(/\{([^{}]*)\}/g)) {
      const k = regel[1];
      if (/background:\s*var\(--(accent|u-acc|acc|mc-acc)\)/.test(k))
        assert.ok(!/(^|[;\s])color:\s*(#fff\b|#ffffff|white)/.test(k), `${datei}: ${k.trim().slice(0, 80)}`);
    }
  }
});

// Hauptknopf der Startseite (`.btn.primary`, etwa „weiter üben“): `:root[data-thema="dunkel"] .btn`
// (Spezifität 0,3,0) schlug früher `.btn.primary` (0,2,0) und nahm ihm die Akzent-Fläche – dann stand `--ink` auf `--card`.
// Die Paare oben (`--auf-akzent` auf `--accent`) gelten nur, wenn die Regel auch greift.
test("Hauptknopf: keine dunkle .btn-Regel überschreibt Fläche oder Schrift von .btn.primary", () => {
  const css = text("style.css");
  const haupt = /\.btn\.primary\s*\{([^}]*)\}/.exec(css);
  assert.ok(haupt && /background:\s*var\(--accent\)/.test(haupt[1]) && /color:\s*var\(--auf-akzent\)/.test(haupt[1]), ".btn.primary setzt Akzent-Fläche und --auf-akzent");
  for (const r of css.matchAll(/([^{}]*\.btn[^{},]*)\{([^}]*)\}/g)) {
    const auswahl = r[1].trim();
    if (!/data-thema/.test(auswahl) || !/(background|color)\s*:/.test(r[2])) continue;
    assert.match(auswahl, /\.btn:not\(\.primary\)/, `trifft auch .btn.primary: ${auswahl}`);
  }
});

test("Kachel-Zusatztext ohne Durchsichtigkeit", () => {
  const regel = /\.tile small\s*\{([^}]*)\}/.exec(text("style.css"));
  assert.ok(regel, ".tile small fehlt");
  assert.ok(!/opacity/.test(regel[1]), ".tile small hat wieder opacity");
});

// ---------------------------------------------------------------- Stufe 2: Regeln, die die Paare voraussetzen
const BEREICHE = [
  ["Startseite/Handbuch", "style.css"], ["Übung", "viewer/viewer.css"], ["Gesang", "gesang/gesang.css"], ["Lagen", "lagen/lagen.css"], ["Lesen", "lesen/lesen.css"],
];

test("Text-Töne und Sterne haben in allen Bereichen dieselben Werte; Handbuch erbt von style.css", () => {
  const hell = { "--ok-t": "#1f7a3d", "--near-t": "#a45d08", "--bad-t": "#b3332a", "--stern": "#8f6300" };
  const dunkel = { "--ok-t": "#5fd38a", "--near-t": "#f2a64b", "--bad-t": "#ff7a6e", "--stern": "#d99a00" };
  for (const [bereich, datei] of BEREICHE) {
    const h = farben(datei, "hell"), d = farben(datei, "dunkel");
    for (const name of Object.keys(hell)) {
      if (name === "--stern" && (datei === "gesang/gesang.css" || datei === "lesen/lesen.css")) continue; // Gesang- und Notenlesetrainer haben keine Sterne
      assert.equal(h[name], hell[name], `${bereich} hell ${name}`);
      assert.equal(d[name], dunkel[name], `${bereich} dunkel ${name}`);
    }
  }
  assert.ok(!/--(ok-t|near-t|bad-t|stern|near)\s*:/.test(text("handbuch/handbuch.css")), "handbuch.css hat eigene Text-Töne");
});

test("Nebenschrift hell #6c5d4c in allen Farbsätzen, dunkel wie bisher", () => {
  const f = [["style.css", "--muted", "#c4b6a3"], ["viewer/viewer.css", "--u-muted", "#b4a48f"],
    ["gesang/gesang.css", "--muted", "#b4a48f"], ["lagen/lagen.css", "--muted", "#b4a48f"], ["lesen/lesen.css", "--muted", "#b4a48f"], ["js/mikrocheck.js", "--mc-muted", "#b4a48f"]];
  for (const [datei, name, dunkel] of f) {
    assert.equal(farben(datei, "hell")[name], "#6c5d4c", `${datei} hell`);
    assert.equal(farben(datei, "dunkel")[name], dunkel, `${datei} dunkel`);
  }
});

test("Schrift nimmt die Text-Töne, nie die Flächen-Töne (--ok/--near/--bad, --st-*) und kein festes Sterne-Gelb", () => {
  for (const datei of ["style.css", "viewer/viewer.css", "gesang/gesang.css", "lagen/lagen.css", "lesen/lesen.css", "handbuch/handbuch.css"]) {
    for (const regel of text(datei).matchAll(/\{([^{}]*)\}/g)) {
      const k = regel[1];
      assert.ok(!/(^|[;\s])color:\s*var\(--(ok|near|bad|st-ok|st-near|st-bad)\)/.test(k), `${datei}: Schrift in Flächen-Ton: ${k.trim().slice(0, 80)}`);
      assert.ok(!/(^|[;\s])color:\s*#d99a00/i.test(k), `${datei}: festes Sterne-Gelb: ${k.trim().slice(0, 80)}`);
    }
  }
});

test("Leitlinie 1: kein Canvas liest einen -t-Namen oder --stern", () => {
  for (const datei of ["gesang/gesang.js", "viewer/streifen.js", "viewer/viewer.js"])
    assert.ok(!/--(ok-t|near-t|bad-t|stern)\b/.test(text(datei)), `${datei} liest einen Text-Ton`);
});

test("Kästen im Gesangstrainer: hell Panel-Fläche mit Rahmen, dunkel wie bisher auf dem Grund", () => {
  const css = text("gesang/gesang.css");
  const anzeige = /(?:^|\n)\.anzeige > div\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  const kritik = /(?:^|\n)\.kritik\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  assert.match(anzeige, /background:\s*var\(--panel\)/);
  assert.match(anzeige, /border:\s*1px solid var\(--line\)/);
  assert.match(kritik, /background:\s*var\(--panel\)/);
  assert.match(css, /:root\[data-thema="dunkel"\] \.anzeige > div\s*\{[^}]*background:\s*var\(--bg\)/);
  assert.match(css, /:root\[data-thema="dunkel"\] \.kritik\s*\{[^}]*background:\s*var\(--bg\)/);
});

// ---------------------------------------------------------------- Stufe 3: Regeln, die die Paare voraussetzen
test("feste Töne haben in beiden Schemata dieselben Werte wie die hellen Text-Töne", () => {
  const h = farben("viewer/viewer.css", "hell"), d = farben("viewer/viewer.css", "dunkel");
  for (const [fest, t] of [["--ok-fest", "--ok-t"], ["--near-fest", "--near-t"], ["--bad-fest", "--bad-t"]]) {
    assert.equal(h[fest], h[t], `${fest} hell`);
    assert.equal(d[fest], h[t], `${fest} dunkel muss der helle Text-Ton bleiben (nicht ${d[t]})`);
  }
  assert.equal(h["--auf-fest"], "#fff"); assert.equal(d["--auf-fest"], "#fff");
});

test("Lagentrainer: die festen Töne haben dieselben Werte wie auf der Übungsseite, in beiden Schemata; das Griffbrett zeichnet nur mit Variablen", () => {
  const v = farben("viewer/viewer.css", "hell"), h = farben("lagen/lagen.css", "hell"), d = farben("lagen/lagen.css", "dunkel");
  for (const n of ["--ok-fest", "--near-fest", "--bad-fest", "--auf-fest"]) { assert.equal(h[n], v[n], `${n} hell`); assert.equal(d[n], v[n], `${n} dunkel`); }
  const css = text("lagen/lagen.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const regeln = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((r) => !/^\s*:root/.test(r[1]));
  for (const [, auswahl, k] of regeln) assert.ok(!/#[0-9a-fA-F]{3,6}\b|rgba?\(/.test(k), `feste Farbe in ${auswahl.trim()}`);
  assert.ok(!/--(ok|near|bad)\)|--st-/.test(css), "Flächen-Töne (--ok …) gehören nicht ins Griffbrett: es nimmt --*-fest");
});

test("Umkehr-Filter der Schüttelei-Karte steht, wie der Test ihn nachrechnet; Weiß wird Schwarz", () => {
  assert.match(text("viewer/viewer.css"), /\.page\.html iframe\s*\{\s*filter:\s*invert\(1\) hue-rotate\(180deg\);/);
  assert.deepEqual(umgekehrt([255, 255, 255]), [0, 0, 0]);
});

test("„fertig“, Aufnahme-Knopf und Karten-Zeichen nehmen die festen Variablen, keine Hex-Werte", () => {
  const css = text("viewer/viewer.css"), js = text("viewer/viewer.js");
  assert.match(css, /\.fertig\.an\s*\{[^}]*background:\s*var\(--ok-fest\)[^}]*color:\s*var\(--auf-fest\)/);
  assert.match(css, /button\.rec\.an\s*\{[^}]*background:\s*var\(--bad-fest\)/);
  assert.match(css, /button\.rec\.an b, \.randleiste button\.rec\.an small\s*\{\s*color:\s*var\(--auf-fest\)/);
  const z = /\.vk-z\.ok[^`]*/.exec(js)?.[0] ?? "";
  assert.match(z, /--vk-ok/); assert.match(z, /--vk-near/); assert.match(z, /--vk-bad/);
  assert.ok(!/#[0-9a-f]{3,6}\b/i.test(z), "Zeichen über der Karte haben wieder feste Hex-Werte");
  assert.ok(!/color:\s*#c00/i.test(js), "Fehlermeldung hat wieder festes Rot");
  assert.match(css, /button\.rec b\s*\{\s*color:\s*var\(--rec-symbol\)/);
  assert.match(css, /\.ladefehler\s*\{[^}]*color:\s*var\(--bad-t\)/);
});

test("Pedal-Hinweis nimmt nur Farben aus den Variablen der Kopfleiste, keine eigenen Werte", () => {
  const css = text("pedal.css").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/#[0-9a-fA-F]{3,6}\b|rgba?\(/.test(css), "pedal.css hat feste Farbwerte");
  for (const v of ["--kopf-bg", "--kopf-ink", "--kopf-akz"]) assert.ok(css.includes(`var(${v})`), `${v} fehlt`);
  assert.ok(!/opacity/.test(css), "der Hinweis ist nicht durchsichtig");
});

test("Notenlesetrainer: feste Töne wie auf der Übungsseite; Noten und Linien nehmen nur currentColor, alle Farben stehen als Variablen oben", () => {
  const v = farben("viewer/viewer.css", "hell"), h = farben("lesen/lesen.css", "hell"), d = farben("lesen/lesen.css", "dunkel");
  for (const n of ["--ok-fest", "--near-fest", "--bad-fest", "--auf-fest"]) { assert.equal(h[n], v[n], `${n} hell`); assert.equal(d[n], v[n], `${n} dunkel`); }
  // das Notenblatt wie --u-page und --u-note der Übungsseite
  const u = (s) => farben("viewer/viewer.css", s);
  assert.equal(h["--lesen-blatt"], u("hell")["--u-page"]); assert.equal(h["--lesen-note"], u("hell")["--u-note"]);
  assert.equal(d["--lesen-blatt"], u("dunkel")["--u-page"]); assert.equal(d["--lesen-note"], u("dunkel")["--u-note"]);
  assert.equal(h["--lesen-blatt"], "#fff"); assert.equal(h["--lesen-note"], "#000"); assert.equal(d["--lesen-blatt"], "#000"); assert.equal(d["--lesen-note"], "#fff");
  const css = text("lesen/lesen.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const regeln = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((r) => !/^\s*:root/.test(r[1]));
  for (const [, auswahl, k] of regeln) assert.ok(!/#[0-9a-fA-F]{3,6}\b|rgba?\(/.test(k), `feste Farbe in ${auswahl.trim()}`);
  // Linien, Schlüssel, Köpfe und Vorzeichen zeichnen mit currentColor (= --lesen-note), nie mit einer anderen Farbe
  for (const sel of [".bahn-svg .linie", ".bahn-svg .takt", ".bahn-svg .schluessel", ".zeile-svg .linie", ".zeile-svg .schluessel"]) {
    const r = regeln.find(([, a]) => a.includes(sel));
    assert.ok(r, sel); assert.match(r[2], /(fill|stroke):\s*currentColor/, sel); assert.ok(!/var\(--(?!lesen-note)/.test(r[2].replace(/var\(--lesen-note\)/g, "")), `${sel}: andere Farbe`);
  }
  const bahn = /\.bahn\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  assert.match(bahn, /background:\s*var\(--lesen-blatt\)/); assert.match(bahn, /color:\s*var\(--lesen-note\)/);
  assert.ok(!/--(lesen-ziel|lesen-band|lesen-ok|lesen-bad)[^;]*;[^}]*\.nkopf/.test(css), "Köpfe nehmen keine Rückmeldungsfarbe");
  assert.ok(!/(\.nkopf|\.note|\.vz|\.schluessel|\.linie|\.hl|\.takt)[^{]*\{[^}]*var\(--(ok|bad|near|lesen-(ziel|band|ok|bad))/.test(css), "Noten, Linien und Schlüssel werden nie gefärbt");
});
