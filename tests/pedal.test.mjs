// Fußpedal (Konzept konzept/offen/pedal.md): Belegung der Tasten, Regeln, wann sie nicht gelten, und die Konfigurationsdatei
// fürs Pedal – gegen eine Kopie des Schemas aus dem Pedal-Projekt und gegen die Tasten, die js/pedal.js kennt. Ohne Browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { TASTEN, ANZEIGE, NICHT_MOEGLICH, tasteVon, gesperrt, verarbeite, hinweisText } from "../docs/js/pedal.js";
import { pruefe } from "./jsonschema.mjs";

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), "..");
const DOCS = join(WURZEL, "docs");
const lies = (p) => readFileSync(join(DOCS, p), "utf8");
const json = (pfad) => JSON.parse(readFileSync(pfad, "utf8"));
const taste = (key, mehr = {}) => ({ key, code: key === " " ? "Space" : key, ...mehr });

// ---------------------------------------------------------------- Belegung
test("Belegung (E-8): A Bild auf, B Bild ab, C Pos1, D Ende; die Leertaste nur an der Tastatur", () => {
  assert.deepEqual(TASTEN.map((t) => [t.knopf, t.taste, t.aktion]), [
    ["A", "PageUp", "zurueck"],
    ["B", "PageDown", "weiter"],
    ["C", "Home", "neustart"],
    ["D", "End", "fertig"],
    [undefined, " ", "startstopp"],
  ]);
  assert.ok(!TASTEN.some((t) => t.doppelt), "kein Doppeldruck: das Pedal schluckt zwei schnelle Tritte sonst als einen");
});

test("jede Taste wird erkannt, die Tasten der Seiten (r, n, t, Esc) und Buchstaben nicht", () => {
  for (const t of TASTEN) assert.equal(tasteVon(taste(t.taste)), t, t.taste);
  assert.equal(tasteVon({ key: "Spacebar", code: "Space" }), TASTEN.find((t) => t.taste === " "), "Leertaste auch über code");
  for (const k of ["r", "R", "n", "t", "Escape", "Enter", "a", "ArrowDown", "F13"]) assert.equal(tasteVon(taste(k)), null, k);
  assert.equal(tasteVon(null), null);
});

test("mit Strg, Alt, Meta, Umschalt und beim Gedrückthalten gelten die Tasten nicht", () => {
  for (const m of ["ctrlKey", "altKey", "metaKey", "shiftKey", "repeat"]) assert.equal(tasteVon(taste("PageDown", { [m]: true })), null, m);
});

test("alle Aktionen haben ein Gesicht für den Hinweis (Symbol und Wort wie im Konzept, Abschnitt 4)", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(ANZEIGE).map(([k, v]) => [k, `${v.symbol} ${v.wort}`])), {
    zurueck: "⏮ zurück", nochmal: "🔊 Ton nochmal", neustart: "↻ Neustart", start: "▶ Start", stopp: "■ Stopp",
    weiter: "⏭ weiter", fertig: "✓ fertig", unfertig: "☐ nicht fertig",
  });
});

// ---------------------------------------------------------------- Wann nichts gilt
test("in Eingabefeldern, Auswahllisten, Textfeldern, bei offenem Popup oder Dialog gelten die Tasten nicht", () => {
  for (const tag of ["INPUT", "SELECT", "TEXTAREA"]) assert.ok(gesperrt({ ziel: { tag } }), tag);
  assert.ok(gesperrt({ ziel: { tag: "DIV", bearbeitbar: true } }));
  assert.ok(gesperrt({ popupOffen: true }));
  assert.ok(gesperrt({ dialogOffen: true }));
  for (const tag of ["BODY", "BUTTON", "A", "DIV"]) assert.ok(!gesperrt({ ziel: { tag } }), `${tag}: Knöpfe und Links lassen die Tasten durch`);
  assert.ok(!gesperrt({}));
});

// ---------------------------------------------------------------- Verarbeiten
const frei = { ziel: { tag: "BODY" } };
const seite = (antworten) => Object.fromEntries(["zurueck", "neustart", "startstopp", "weiter", "fertig"].map((a) => [a, () => antworten[a]]));

test("verarbeite: die Seite tut es → Hinweis mit dem Gesicht der Aktion und dem Knopf", () => {
  const s = seite({ zurueck: { knopf: "schrittName" }, neustart: { aktion: "neustart", knopf: "playBtn" },
    startstopp: { aktion: "stopp", knopf: "recBtn" }, weiter: true, fertig: { aktion: "unfertig", knopf: "fertigBtn" } });
  const erwartet = [
    ["PageUp", "⏮ zurück", "schrittName"], ["Home", "↻ Neustart", "playBtn"], [" ", "■ Stopp", "recBtn"],
    ["PageDown", "⏭ weiter", null], ["End", "☐ nicht fertig", "fertigBtn"],
  ];
  for (const [key, text, knopf] of erwartet) {
    const r = verarbeite(taste(key), frei, s);
    assert.ok(r.geht, key); assert.equal(hinweisText(r), text, key); assert.equal(r.knopf, knopf, key);
  }
});

test("verarbeite: Start/Stopp ohne eigenes Gesicht zeigt „Start“", () => {
  const r = verarbeite(taste(" "), frei, seite({ startstopp: true }));
  assert.equal(hinweisText(r), "▶ Start");
});

test("verarbeite: geht gerade nicht → sichtbar durchgestrichen statt still, kein Knopf", () => {
  const r = verarbeite(taste("PageUp"), frei, seite({ zurueck: false }));
  assert.equal(r.geht, false); assert.equal(r.knopf, null);
  assert.equal(hinweisText(r), `⏮ zurück – ${NICHT_MOEGLICH}`);
  assert.equal(NICHT_MOEGLICH, "geht gerade nicht");
});

test("verarbeite: eine Aktion, die die Seite nicht kennt (fertig im Gesangstrainer), geht nicht – und wird trotzdem abgefangen", () => {
  const r = verarbeite(taste("End"), frei, { zurueck() { return true; } });
  assert.ok(r, "abgefangen, sonst scrollt Ende die Seite");
  assert.equal(r.geht, false); assert.equal(hinweisText(r), `✓ fertig – ${NICHT_MOEGLICH}`);
});

test("verarbeite: steht bei der Aktion null, gehört die Taste dem Browser (Notenblatt ohne Stimme scrollt mit Bild auf/ab)", () => {
  const s = { startstopp: () => ({ aktion: "start", knopf: "playBtn" }), zurueck: null, weiter: null, fertig: null };
  for (const key of ["PageUp", "PageDown", "End"]) assert.equal(verarbeite(taste(key), frei, s), null, key);
  assert.equal(hinweisText(verarbeite(taste(" "), frei, s)), "▶ Start");
});

test("verarbeite: gesperrt oder fremde Taste → null, die Seite wird nicht aufgerufen", () => {
  let aufrufe = 0;
  const s = Object.fromEntries(["zurueck", "neustart", "startstopp", "weiter", "fertig"].map((a) => [a, () => { aufrufe++; return true; }]));
  assert.equal(verarbeite(taste("PageDown"), { ziel: { tag: "SELECT" } }, s), null);
  assert.equal(verarbeite(taste(" "), { popupOffen: true }, s), null);
  assert.equal(verarbeite(taste("Home"), { dialogOffen: true }, s), null);
  assert.equal(verarbeite(taste("r"), frei, s), null);
  assert.equal(aufrufe, 0);
  assert.ok(verarbeite(taste("Home"), frei, s)); assert.equal(aufrufe, 1);
});

// ---------------------------------------------------------------- Konfigurationsdatei
const DATEI = join(DOCS, "pedal", "vanillekipferl-combo.json");
const SCHEMA = json(join(WURZEL, "tests", "profiles.schema.json"));

test("Prüfer: erkennt Fehler gegen das Schema (sonst wäre der Test der Datei wertlos)", () => {
  const gut = json(DATEI);
  assert.deepEqual(pruefe(gut, SCHEMA), []);
  const kopie = () => structuredClone(gut);
  const fehler = (aend) => { const k = kopie(); aend(k); return pruefe(k, SCHEMA); };
  assert.ok(fehler((k) => delete k.profiles).length, "profiles fehlt");
  assert.ok(fehler((k) => { k.profiles = []; }).length, "kein Profil");
  assert.ok(fehler((k) => { k.profiles = Array(8).fill(k.profiles[0]); }).length, "mehr als 7 Profile");
  assert.ok(fehler((k) => delete k._meta.author).length, "_meta ohne author");
  assert.ok(fehler((k) => delete k.profiles[0].buttons.A.value).length, "Aktion ohne value");
  assert.ok(fehler((k) => { k.profiles[0].buttons.A.type = "Unbekannt"; }).length, "unbekannte Aktion");
  assert.ok(fehler((k) => { k.profiles[0].zusatz = 1; }).length, "unbekannter Schlüssel im Profil");
  assert.ok(fehler((k) => { k.profiles[0].buttons.A.name = 5; }).length, "name keine Zeichenkette");
});

test("Konfigurationsdatei: gültig nach dem Schema des Pedal-Projekts (Kopie in tests/profiles.schema.json)", () => {
  assert.deepEqual(pruefe(json(DATEI), SCHEMA), []);
});

test("Konfigurationsdatei: ein Profil, vier Tasten A–D, jede Aktion mit Namen, Namen auf Deutsch", () => {
  const d = json(DATEI);
  assert.equal(d._meta.id, "vanillekipferl-combo");
  assert.ok(d._meta.tested && d._meta.author && d._meta.tags.length);
  assert.equal(d.profiles.length, 1, "nur unser Profil: Hochladen ersetzt alle Profile am Pedal");
  const p = d.profiles[0];
  assert.match(p.name, /^01 /);
  assert.ok(p.description.length > 40);
  assert.deepEqual(Object.keys(p.buttons), ["A", "B", "C", "D"]);
  for (const [k, a] of Object.entries(p.buttons)) {
    assert.ok(a.name && !/^[A-Za-z]+ — /.test(a.name), `${k}: Name`);
    assert.ok(!a.longPress, `${k}: Langdruck löst die Hauptaktion zusätzlich aus – unbrauchbar`);
  }
  assert.ok(!d.independentActions);
  assert.match(JSON.stringify(d), /zurück|Zurück/, "Namen auf Deutsch");
});

test("Konfigurationsdatei: die Tasten sind genau die, die js/pedal.js kennt", () => {
  const p = json(DATEI).profiles[0];
  const ausDatei = [];
  for (const [knopf, a] of Object.entries(p.buttons)) {
    assert.equal(a.type, "SendCharAction", knopf);
    ausDatei.push({ knopf, pedal: a.value, doppelt: false });
    if (a.doublePress) {
      assert.equal(a.doublePress.type, "SendCharAction", `${knopf} doppelt`); assert.ok(a.doublePress.name);
      ausDatei.push({ knopf, pedal: a.doublePress.value, doppelt: true });
    }
  }
  const ausCode = TASTEN.filter((t) => t.pedal).map((t) => ({ knopf: t.knopf, pedal: t.pedal, doppelt: !!t.doppelt }));
  assert.deepEqual(ausDatei, ausCode);
});

// ---------------------------------------------------------------- Einbau auf den Seiten und im Handbuch
test("Übungsseite und Gesangstrainer binden das Pedal ein; die bisherigen Tasten bleiben", () => {
  const v = lies("viewer/viewer.js"), g = lies("gesang/gesang.js");
  for (const [name, js] of [["viewer.js", v], ["gesang.js", g]]) {
    assert.match(js, /import \{ pedalAnbinden \} from "\.\.\/js\/pedalanzeige\.js/, `${name}: Import`);
    assert.match(js, /pedalAnbinden\(pedalSeite\(\)\)/, `${name}: Aufruf`);
    assert.match(js, /function pedalSeite\(\)/, name);
  }
  // Übungsseite: mit und ohne Stimme; die Hauptsache folgt der Seite (E-7) – mit Stimme Aufnehmen, ohne Abspielen
  assert.ok(!/if \(V\.part\) pedalAnbinden/.test(v), "Übungsseite: auch ohne Stimme");
  assert.match(v, /const hauptArt = \(\) => \(V\.part \? "rec" : "play"\)/, "Leertaste: mit Stimme aufnehmen, ohne abspielen");
  // Pedal C (E-8): aufnehmen, im Schritt ohne Aufnahme („Anhören“) und ohne Stimme abspielen; nie Stopp
  assert.match(v, /const pedalArt = \(\) => \(V\.part && !\(V\.schritt && !V\.frei && !V\.schritt\.aufnahme\) \? "rec" : "play"\)/);
  const neu = v.slice(v.indexOf("function neustart()"), v.indexOf("// Ohne Stimme gibt es keinen Lernpfad"));
  assert.match(neu, /abbrechen\(\)/); assert.ok(!/\bstop\(/.test(neu), "Neustart stoppt nie, er beginnt von vorn");
  // ein Start zählt genau einmal (der letzte Druck), ein Mikrofon, das sich gerade neu verbindet, wird abgewartet
  assert.match(v, /const nr = \+\+startNr/); assert.match(v, /await mikroWarten\(/);
  assert.match(v, /if \(!V\.part\) return \{ startstopp, neustart, zurueck: null, weiter: null, fertig: null \}/, "ohne Stimme: nur Start/Stopp und Neustart");
  assert.match(v, /e\.key === "r" && V\.part/); assert.match(v, /e\.key === "Escape"\) popupZu\(\)/);
  assert.match(g, /e\.key === "n" \|\| e\.key === "N"/); assert.match(g, /e\.key === "t" \|\| e\.key === "T"/);
  for (const [name, js] of [["viewer.js", v], ["gesang.js", g]]) for (const a of ["zurueck", "neustart", "startstopp", "weiter"])
    assert.match(js.slice(js.indexOf("function pedalSeite")), new RegExp(`\\b${a}\\(\\)`), `${name}: ${a}`);
  assert.match(v.slice(v.indexOf("function pedalSeite")), /\bfertig\(\)/, "Übung kennt „fertig“");
  assert.ok(!/\bfertig\(\) \{/.test(g.slice(g.indexOf("function pedalSeite"), g.indexOf("function init"))), "Gesangstrainer kennt kein „fertig“");
  for (const h of ["viewer/index.html", "gesang/index.html"]) assert.match(lies(h), /<link rel="stylesheet" href="\.\.\/pedal\.css/, h);
});

test("pedalanzeige.js fängt die Tasten ab (kein Scrollen, kein Auslösen des Knopfs mit Fokus – auch beim Loslassen der Leertaste)", () => {
  const js = lies("js/pedalanzeige.js");
  assert.match(js, /keydown[\s\S]*e\.preventDefault\(\)/);
  assert.match(js, /keyup[\s\S]*e\.preventDefault\(\)/);
  assert.match(js, /querySelector\("dialog\[open\]"\)/); assert.match(js, /\.pop:not\(\[hidden\]\)/);
});

test("Handbuch: Kapitel Fußpedal mit Tabelle, Download und Warnung; verlinkt von Navigation, Übung und Gesang", () => {
  const h = lies("handbuch/pedal.html");
  assert.match(h, /<h1>Das Fußpedal<\/h1>/);
  assert.match(h, /href="\.\.\/pedal\/vanillekipferl-combo\.json" download/);
  assert.ok(existsSync(DATEI));
  for (const wort of ["Bild auf", "Pos1", "Leertaste", "Bild ab", "Ende"]) assert.ok(h.includes(wort), wort);
  assert.match(h, /Import/); assert.match(h, /Upload Profiles/); assert.match(h, /ersetzt alle Profile/);
  assert.match(h, /class="tipp warn"/);
  for (const f of readdirSync(join(DOCS, "handbuch")).filter((x) => x.endsWith(".html")))
    assert.match(lies(`handbuch/${f}`), /<a href="pedal\.html"[^>]*>Fußpedal<\/a>/, `${f}: Navigation`);
  for (const f of ["ueben.html", "gesang.html"]) assert.match(lies(`handbuch/${f}`), /href="pedal\.html[^"]*"/, `${f}: Verweis`);
  assert.match(lies("handbuch/index.html"), /<a href="pedal\.html">/, "Kapitel-Kachel im Überblick");
});
