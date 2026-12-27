// Inhaltsangabe der Startseite, Spalte „Stücke“ (docs/js/inhalt.js): je Stück ein Sprunglink, frühere Jahre unter „Frühere Jahre“
// mit Jahr; ein Sprungziel dort öffnet den Aufklapper. Ohne Browser: ein nachgestelltes Dokument aus den Blöcken der Seite.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fuelleInhalt, inhaltEinrichten, oeffneZiel } from "../docs/js/inhalt.js";
import { DOCS } from "./stuecke.mjs";   // VK_DOCS lenkt um (probestueck.py: Startseite mit einem Stück eines früheren Jahres)

const element = (art) => ({ art, hoerer: {}, kinder: [], addEventListener(was, f) { this.hoerer[was] = f; }, appendChild(k) { this.kinder.push(k); } });

/** Ein Dokument, soweit inhalt.js es braucht. `stuecke`: { id, kurztitel, ueberschrift, frueher } in der Reihenfolge der Seite. */
function seite(stuecke) {
  const liste = element("span"), aufklapper = { open: false }, gesprungen = [];
  const bloecke = stuecke.map((s) => ({
    ...s, dataset: { kurztitel: s.kurztitel },
    querySelector: (w) => (w === "h2" ? { textContent: s.ueberschrift } : null),
    closest: (w) => (w === "details.fruehere" && s.frueher ? aufklapper : null),
    scrollIntoView: () => gesprungen.push(s.id),
  }));
  const doc = {
    createElement: element,
    getElementById: (id) => (id === "inhaltStuecke" ? liste : bloecke.find((b) => b.id === id) || null),
    querySelectorAll: (w) => {
      if (w === "#stuecke > .song[data-song]") return bloecke.filter((b) => !b.frueher);
      if (w === "#stuecke details.fruehere .song[data-song]") return bloecke.filter((b) => b.frueher);
      throw new Error(`unbekannte Auswahl ${w}`);
    },
  };
  const fenster = { location: { hash: "" }, hoerer: {}, addEventListener(was, f) { this.hoerer[was] = f; } };
  return { doc, fenster, liste, aufklapper, gesprungen };
}
const zeilen = (liste) => liste.kinder.map((k) => [k.art, k.className ?? null, k.href ?? null, k.textContent]);
const stueck = (id, frueher, jahr) => ({ id, kurztitel: `K ${id}`, ueberschrift: `Titel ${id}${jahr ? ` (${jahr})` : ""}`, frueher });

// die Blöcke der erzeugten Startseite, mit der Angabe, ob sie im Aufklapper liegen
const html = readFileSync(join(DOCS, "index.html"), "utf8").replace(/<!--[\s\S]*?-->/g, "");
const auf = html.indexOf('<details class="pdf-liste fruehere">'), zu = auf < 0 ? -1 : html.indexOf("</details>", auf);
const echte = [...html.matchAll(/<section class="song" id="([^"]+)" data-song="[^"]+" data-kurztitel="([^"]+)"[^>]*>\s*<h2>([^<]+)<\/h2>/g)]
  .map((m) => ({ id: m[1], kurztitel: m[2], ueberschrift: m[3], frueher: auf >= 0 && m.index > auf && m.index < zu }));
const liederliste = JSON.parse(readFileSync(join(DOCS, "songs", "index.json"), "utf8")).stuecke;

test("Inhalt der Startseite: je Stück der Liste ein Eintrag, frühere Jahre nach „Frühere Jahre“ mit ihrem Jahr", () => {
  const s = seite(echte);
  fuelleInhalt(s.doc, s.liste);
  const neuestes = Math.max(...liederliste.map((e) => e.year));
  const dieses = liederliste.filter((e) => e.year === neuestes), fruehere = liederliste.filter((e) => e.year !== neuestes);
  const kurz = (e) => echte.find((b) => b.id === e.id).kurztitel;
  const link = (e, text) => ["a", null, `#${e.id}`, text];
  assert.deepEqual(zeilen(s.liste), [
    ...dieses.map((e) => link(e, kurz(e))),
    ...(fruehere.length ? [["span", "inh-unter", null, "Frühere Jahre"]] : []),
    ...fruehere.map((e) => link(e, `${kurz(e)} (${e.year})`)),
  ]);
});

test("Inhalt: ohne früheres Stück keine Zwischenüberschrift", () => {
  const s = seite([stueck("a", false), stueck("b", false)]);
  fuelleInhalt(s.doc, s.liste);
  assert.deepEqual(zeilen(s.liste), [["a", null, "#a", "K a"], ["a", null, "#b", "K b"]]);
});

test("Inhalt: mehrere frühere Stücke unter einer Zwischenüberschrift, in der Reihenfolge der Seite", () => {
  const s = seite([stueck("neu", false), stueck("b", true, 2025), stueck("a", true, 2024)]);
  fuelleInhalt(s.doc, s.liste);
  assert.deepEqual(s.liste.kinder.map((k) => k.textContent), ["K neu", "Frühere Jahre", "K b (2025)", "K a (2024)"]);
});

test("Inhalt: Antippen öffnet den Aufklapper – auch ein zweites Mal –, springen lässt es den Link", () => {
  const s = seite([stueck("neu", false), stueck("alt", true, 2025)]);
  inhaltEinrichten(s.doc, s.fenster);
  assert.equal(s.aufklapper.open, false, "ohne Sprungziel bleibt er zu");
  const eintrag = s.liste.kinder.at(-1);
  eintrag.hoerer.click();
  assert.equal(s.aufklapper.open, true);
  s.aufklapper.open = false;   // zugeklappt, Adresse noch #alt: kein hashchange
  eintrag.hoerer.click();
  assert.equal(s.aufklapper.open, true);
  assert.deepEqual(s.gesprungen, [], "selbst zu scrollen verdürbe die Stelle, zu der „Zurück“ führt");
});

test("Sprungziel in der Adresse: beim Aufruf und bei Zurück/Vor öffnet sich der Aufklapper und die Seite springt hin", () => {
  const s = seite([stueck("neu", false), stueck("alt", true, 2025)]);
  s.fenster.location.hash = "#alt";
  inhaltEinrichten(s.doc, s.fenster);
  assert.equal(s.aufklapper.open, true);
  assert.deepEqual(s.gesprungen, ["alt"]);
  s.aufklapper.open = false;
  for (const hash of ["", "#neu", "#gibt-es-nicht", "#%"]) {
    s.fenster.location.hash = hash;
    s.fenster.hoerer.hashchange();
  }
  assert.equal(s.aufklapper.open, false, "andere Ziele lassen ihn zu");
  s.fenster.location.hash = "#alt";   // Vor
  s.fenster.hoerer.hashchange();
  assert.equal(s.aufklapper.open, true);
  assert.deepEqual(s.gesprungen, ["alt", "alt"]);
  assert.equal(oeffneZiel(s.doc, ""), null);
});

test("Startseite: richtet die Inhaltsangabe ein, nachdem „weiter üben“ und der Film-Block stehen", () => {
  assert.match(html, /import \{ inhaltEinrichten \} from "\.\/js\/inhalt\.js[^"]*";/);
  const p = (x) => { const i = html.indexOf(x); assert.ok(i > 0, x); return i; };
  assert.ok(p("filmZeigen();") < p("inhaltEinrichten();") && p('getElementById("weiter").hidden = false') < p("inhaltEinrichten();"));
});
