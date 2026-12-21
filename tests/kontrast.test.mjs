// Kontrast der Seite (Konzept konzept/offen/kontrast.md, Abschnitt 5): liest die Farb-Variablen aus den
// Stylesheets und aus dem CSS-Text des Mikro-Checks und prüft eine feste Liste von Paaren (Schrift auf Grund)
// nach WCAG 2.2 AA. Ohne Browser. Aufruf: node --test tests/
//
// Neue Paare (Stufe 2, 3 des Konzepts) kommen nur in PAARE dazu – am Rest ändert sich nichts.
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
// deckend: halb durchsichtige Schicht über dem Grund (Stand-Pille) · min: 4,5 (Text) oder 3 (große Schrift, Symbol)
const AKZENT = [ // Schrift auf Akzent-Fläche (G-1, G-4): je Bereich Variable der Fläche
  ["Startseite und Handbuch", "style.css", "--accent"],
  ["Übung", "viewer/viewer.css", "--u-acc"],
  ["Gesang", "gesang/gesang.css", "--acc"],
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
  { name: "Kachel Hover", datei: "style.css", schema: "hell", schrift: "--auf-akzent", grund: "#9a5416", min: 4.5 },
  { name: "Kachel Hover", datei: "style.css", schema: "dunkel", schrift: "--auf-akzent", grund: "#d98a45", min: 4.5 },
  { name: "Kachel Stand-Pille", datei: "style.css", schema: "hell", schrift: "--auf-akzent", grund: "--accent", deckend: "rgba(0,0,0,.18)", min: 4.5 },
  { name: "Kachel Stand-Pille", datei: "style.css", schema: "dunkel", schrift: "--auf-akzent", grund: "--accent", deckend: "rgba(255,255,255,.22)", min: 4.5 },
  { name: "Kachel Stand-Pille bei Hover", datei: "style.css", schema: "hell", schrift: "--auf-akzent", grund: "#9a5416", deckend: "rgba(0,0,0,.18)", min: 4.5 },
  { name: "Kachel Stand-Pille bei Hover", datei: "style.css", schema: "dunkel", schrift: "--auf-akzent", grund: "#d98a45", deckend: "rgba(255,255,255,.22)", min: 4.5 },
];

for (const p of PAARE) {
  test(`${p.name} (${p.datei}, ${p.schema})${p.deckend ? ` mit ${p.deckend}` : ""}`, () => {
    const vars = farben(p.datei, p.schema);
    let grund = wert(p.grund, p.datei, vars);
    if (p.deckend) grund = wert(p.deckend, p.datei, vars, grund);
    const schrift = wert(p.schrift, p.datei, vars);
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
  for (const datei of ["style.css", "viewer/viewer.css", "gesang/gesang.css", "handbuch/handbuch.css", "js/mikrocheck.js"]) {
    for (const regel of text(datei).matchAll(/\{([^{}]*)\}/g)) {
      const k = regel[1];
      if (/background:\s*var\(--(accent|u-acc|acc|mc-acc)\)/.test(k))
        assert.ok(!/(^|[;\s])color:\s*(#fff\b|#ffffff|white)/.test(k), `${datei}: ${k.trim().slice(0, 80)}`);
    }
  }
});

test("Kachel-Zusatztext ohne Durchsichtigkeit", () => {
  const regel = /\.tile small\s*\{([^}]*)\}/.exec(text("style.css"));
  assert.ok(regel, ".tile small fehlt");
  assert.ok(!/opacity/.test(regel[1]), ".tile small hat wieder opacity");
});
