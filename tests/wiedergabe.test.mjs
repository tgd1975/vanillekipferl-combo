// Abspielen im Viewer gegen das Stottern am Handy: stumme Spuren werden nicht angelegt (wiedergabe.js), die Anzeige schreibt
// nur, was sich ändert, das Blatt springt ein paar Zehntel vor dem Zeilenende um, und das Protokoll bekommt eine Zeile mit
// den Zahlen dazu. Alles ohne Browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { wirksameSpuren, streifenZeigt, anlegen, bildGezaehlt, ausgabeStand, naechsteZeile, blattOben, blattSeitlich, blattZeile, BLATT_LINKS, BLATT_UNTEN_LUFT, GRUPPEN, AUSKLANG, LANGES_BILD_MS, VORBLAETTERN } from "../docs/js/wiedergabe.js";
import { wiedergabeZeile } from "../docs/js/protokoll.js";
import { spurenFuer } from "../docs/js/kurs.js";

const song = JSON.parse(fs.readFileSync(new URL("../docs/songs/stille-nacht.json", import.meta.url), "utf8"));
const stimme = (id) => song.parts.find((p) => p.id === id);
const gruppeVon = (self) => (p) => (p.id === self ? "leit" : p.role === "begleitung" ? "begleitung" : p.role === "bass" ? "bass" : "andere");

// Die Ereignisse wie planen() sie sammelt: je Ton { w, k, d, f }, je Einzählklick { w, f } ohne Gruppe, je Metronomklick k "metro"
function ereignisse(self, angelegt, spw = 0.5) {
  const ev = [], kat = gruppeVon(self);
  for (const p of song.parts) for (const n of p.notes) ev.push({ w: n.t * spw, k: kat(p), d: n.d * spw, f: () => angelegt.push(p.id) });
  for (let i = 0; i < 4; i++) ev.push({ w: i * spw - 3, f: () => angelegt.push("einzaehlen") });   // vor dem Start: ohne Gruppe
  for (let i = 0; i < 8; i++) ev.push({ w: i * spw, k: "metro", f: () => angelegt.push("metro") });
  return ev.sort((a, b) => a.w - b.w);
}
const lauf = (ev, wirk) => ({ ev, ei: 0, wirk });

test("Alt 1 „frei“: nur Alt 1, Klavier und E-Bass klingen – die übrigen acht Stimmen werden gar nicht angelegt", () => {
  const w = wirksameSpuren({ art: "play", kopfhoerer: false, spuren: spurenFuer(stimme("alt1"), "frei", song), aufnMetro: false, hatStimme: true, aufnSpur: 0.8 });
  assert.deepEqual([w.leit > 0, w.begleitung > 0, w.bass > 0, w.andere > 0, w.metro > 0], [true, true, true, false, false]);
  const gemacht = [], ev = ereignisse("alt1", gemacht);
  anlegen(lauf(ev, w), 1e9, 0);
  const ids = new Set(gemacht);
  assert.deepEqual([...ids].filter((i) => i !== "einzaehlen").sort(), ["alt1", "e-bass", "klavier"]);
  const toene = ["alt1", "e-bass", "klavier"].reduce((n, id) => n + stimme(id).notes.length, 0);
  assert.equal(gemacht.filter((i) => i !== "einzaehlen").length, toene, "jeder Ton der hörbaren Stimmen genau einmal");
  assert.equal(gemacht.filter((i) => i === "einzaehlen").length, 4, "Einzählklicks gehen immer durch");
  assert.equal(gemacht.filter((i) => i === "metro").length, 0, "Metronom aus: keine Klicks");
});

test("Das Metronom läuft mit, sobald es an ist (Gruppe metro)", () => {
  const w = wirksameSpuren({ art: "play", kopfhoerer: true, spuren: { ...spurenFuer(stimme("gitarre"), "imTempo", song) }, aufnMetro: false, hatStimme: true, aufnSpur: 0 });
  assert.ok(w.metro > 0);
  const gemacht = [];
  anlegen(lauf(ereignisse("gitarre", gemacht), w), 1e9, 0);
  assert.equal(gemacht.filter((i) => i === "metro").length, 8);
});

test("Aufnehmen ohne Kopfhörer: alle Stimmen still, nur das Metronom (wenn gewählt) und das Einzählen", () => {
  const sp = spurenFuer(stimme("alt1"), "zusammen", song);
  for (const [aufnMetro, klicks] of [[false, 0], [true, 8]]) {
    const w = wirksameSpuren({ art: "rec", kopfhoerer: false, spuren: sp, aufnMetro, hatStimme: true, aufnSpur: 0.8 });
    for (const k of GRUPPEN) assert.equal(w[k], 0, k);
    assert.equal(w.aufn, 0);
    const gemacht = [];
    anlegen(lauf(ereignisse("alt1", gemacht), w), 1e9, 0);
    assert.equal(gemacht.filter((i) => i === "metro").length, klicks);
    assert.equal(gemacht.filter((i) => i !== "metro" && i !== "einzaehlen").length, 0, "kein einziger Ton");
  }
  const mit = wirksameSpuren({ art: "rec", kopfhoerer: true, spuren: sp, aufnMetro: false, hatStimme: true, aufnSpur: 0.8 });
  assert.ok(mit.begleitung > 0 && mit.bass > 0, "mit Kopfhörern gelten die Spuren der Voreinstellung");
});

test("Ohne gewählte Stimme (Gesamtpartitur) gibt es keine Leitstimme; die Aufnahme-Wiedergabe hängt nur an „play“", () => {
  const w = wirksameSpuren({ art: "play", kopfhoerer: false, spuren: { leit: 0.9, begleitung: 0.35, bass: 0.35, andere: 0.5, metro: false }, aufnMetro: false, hatStimme: false, aufnSpur: 0.8 });
  assert.equal(w.leit, 0);
  assert.equal(w.andere, 0.5);
  assert.equal(w.aufn, 0.8);
  const gemacht = [];
  anlegen(lauf(ereignisse(undefined, gemacht), w), 1e9, 0);   // niemand ist „leit“
  assert.ok(new Set(gemacht).size > 5, "alle Stimmen klingen (Begleitung, Bass, übrige)");
});

test("Canon (Gegenstimme): beim Üben klingen die anderen Stimmen, nicht die eigene", () => {
  const g1 = { id: "g1", role: "uebrige", kind: "fretted", alone: true, notes: [] }, g2 = { id: "g2", role: "begleitung", kind: "fretted", alone: true, notes: [] };
  const sp = spurenFuer(g1, "imTempo", { duet: true, parts: [g1, g2] });
  const w = wirksameSpuren({ art: "play", kopfhoerer: false, spuren: sp, aufnMetro: false, hatStimme: true, aufnSpur: 0 });
  assert.equal(w.leit, 0); assert.ok(w.begleitung > 0);
});

test("Eine Spur lauter drehen: sie setzt von da an ein (spätestens VORAUS später), vorher Übersprungenes bleibt aus", () => {
  const gemacht = [], L = lauf([
    { w: 0.5, k: "andere", d: 1, f: () => gemacht.push("a1") }, { w: 1.5, k: "andere", d: 1, f: () => gemacht.push("a2") },
    { w: 4.5, k: "andere", d: 1, f: () => gemacht.push("a3") }], { andere: 0, leit: 1 });
  anlegen(L, 2, 0);
  assert.deepEqual(gemacht, []); assert.equal(L.uebersprungen, 2);
  L.wirk = { andere: 0.5, leit: 1 };   // lautstaerken() setzt L.wirk neu
  assert.equal(anlegen(L, 5, 3), true);
  assert.deepEqual(gemacht, ["a3"]);
});

test("Zähler: angelegt, übersprungen und die höchste Zahl gleichzeitig klingender Töne (nicht die im Voraus angelegten)", () => {
  const ev = [];
  for (let i = 0; i < 10; i++) ev.push({ w: i * 0.1, k: "leit", d: 0.5, f() {} });   // zehn Töne, die sich überlappen
  for (let i = 0; i < 6; i++) ev.push({ w: i * 0.1, k: "andere", d: 0.5, f() {} });
  ev.sort((a, b) => a.w - b.w);
  const L = lauf(ev, { leit: 1, andere: 0 });
  anlegen(L, 5, 0.55);   // alle zehn sind angelegt, aber erst sechs haben begonnen
  assert.equal(L.angelegt, 10); assert.equal(L.uebersprungen, 6);
  assert.equal(L.spitze, 6, "nur die schon begonnenen zählen");
  anlegen(L, 5, 0.95);   // alle zehn haben begonnen, die ersten beiden (Ende 0,8 und 0,9 s) sind verklungen
  assert.equal(L.spitze, 8);
  anlegen(L, 5, 100);    // viel später: alles verklungen, die Spitze bleibt
  assert.equal(L.offen.length, 0);
  assert.equal(L.spitze, 8);
  assert.ok(AUSKLANG > 0);
});

test("Lange Bilder: Lücken über 50 ms zählen, im Hintergrund nicht", () => {
  const L = {};
  for (const t of [1000, 1016, 1033, 1200, 1216, 1500]) bildGezaehlt(L, t);
  assert.equal(L.bilder, 5); assert.equal(L.langeBilder, 2); assert.equal(L.groessteLuecke, 284);
  bildGezaehlt(L, 9000, true);   // Hintergrund: Zeitnahme zurück
  bildGezaehlt(L, 20000);        // erstes Bild danach: keine Lücke gezählt
  assert.equal(L.langeBilder, 2);
  assert.equal(LANGES_BILD_MS, 50);
});

test("Protokollzeile: Ausgabe, Töne, lange Bilder, Unterläufe – und ohne API keine Unterläufe", () => {
  const L = { spitze: 38, angelegt: 112, uebersprungen: 420, bilder: 810, langeBilder: 3, groessteLuecke: 181.6 };
  const ctx = { baseLatency: 0.01, outputLatency: 0.04, sampleRate: 48000, playbackStats: { underrunEvents: 7, underrunDuration: 0.25 } };
  const z = wiedergabeZeile(L, ctx, { ereignisse: 5, dauer: 0.2 });
  assert.equal(z, "Wiedergabe: Ausgabe base 10 ms, output 40 ms, Abtastrate 48000 Hz, Töne gleichzeitig klingend höchstens 38 (angelegt 112, stumm nicht angelegt 420), " +
    "lange Bilder (über 50 ms) 3 von 810, größte Lücke 182 ms, Unterläufe 2 (zusammen 50 ms)");
  assert.ok(!z.includes("\n"));
  const ohne = wiedergabeZeile({}, { sampleRate: 44100 }, null);
  assert.match(ohne, /base –, output –, Abtastrate 44100 Hz, Töne gleichzeitig klingend höchstens 0 \(angelegt 0, stumm nicht angelegt 0\), lange Bilder \(über 50 ms\) 0 von 0$/);
  assert.equal(ausgabeStand({}), null);
  assert.deepEqual(ausgabeStand({ playbackStats: { underrunEvents: 2, underrunDuration: 0.1 } }), { ereignisse: 2, dauer: 0.1 });
});

// ---- früher zur nächsten Zeile
const zeilen = [{ t0: 0, t1: 1 }, { t0: 1, t1: 2 }, { t0: 2, t1: 3 }];
test("Vorblättern: VORBLAETTERN Sekunden Echtzeit vor dem Zeilenende, in Song-Zeit umgerechnet – tempounabhängig", () => {
  assert.equal(VORBLAETTERN, 0.7);
  for (const spw of [1, 0.5, 2]) {   // Sekunden je Song-Einheit: schnell, mittel, langsam
    const vor = VORBLAETTERN / spw, z = zeilen[0];
    assert.equal(naechsteZeile(zeilen, z, 1 - vor - 0.01, spw, 3), null, `spw ${spw}: noch zu früh`);
    assert.equal(naechsteZeile(zeilen, z, 1 - vor + 0.001, spw, 3), zeilen[1], `spw ${spw}: jetzt`);
    assert.equal(naechsteZeile(zeilen, z, 0.999, spw, 3), zeilen[1], `spw ${spw}: kurz vor dem Ende`);
  }
});

test("Vorblättern: nicht bei der letzten Zeile, nicht wenn der Lauf vor der nächsten Zeile endet, nicht ohne Zeile", () => {
  assert.equal(naechsteZeile(zeilen, zeilen[2], 2.99, 1, 3), null, "letzte Zeile");
  assert.equal(naechsteZeile(zeilen, zeilen[0], 0.99, 1, 1), null, "Bereich endet am Zeilenende: nichts zu zeigen");
  assert.equal(naechsteZeile(zeilen, zeilen[0], 0.99, 1, 1.5), zeilen[1], "Bereich reicht in die nächste Zeile");
  assert.equal(naechsteZeile(zeilen, null, 0.99, 1, 3), null);
  assert.equal(naechsteZeile(zeilen, zeilen[0], 1.2, 1, 3), null, "schon in der nächsten Zeile (Strich zeigt noch die alte)");
});

test("Rückmelde-Streifen zählt beim Blättern nur, wenn er etwas zeigt (Aufnahme läuft, Blase, Urteile oder Bereiche der Zeile)", () => {
  const s = { t0: 3, t1: 6, lane: { top: 0.5 } }, n = (t) => ({ n: { t, d: 0.5 }, i: Math.round(t * 2) });
  const ziel = [n(0.5), n(3.5), n(4)];
  assert.equal(streifenZeigt(s, { ziel }), false, "reines Abspielen, leerer Streifen");
  assert.equal(streifenZeigt(s, { aufnehmen: true, ziel }), true, "Aufnahme läuft");
  assert.equal(streifenZeigt(s, { blase: true, ziel }), true, "Blase steht da");
  assert.equal(streifenZeigt(s, { ziel, urteile: new Map([[1, {}]]) }), false, "Urteil einer anderen Zeile");
  assert.equal(streifenZeigt(s, { ziel, urteile: new Map([[7, {}]]) }), true, "Urteil dieser Zeile");
  assert.equal(streifenZeigt(s, { ziel, bereiche: [[3.4, 4.2]] }), true, "gewerteter Bereich dieser Zeile");
  assert.equal(streifenZeigt(s, { ziel, bereiche: [[0, 1]] }), false, "Bereich einer anderen Zeile");
  assert.equal(streifenZeigt({ t0: 3, t1: 6 }, { aufnehmen: true }), false, "ohne Streifen (Gesamtpartitur) nie");
});

test("viewer.js: Gruppe am Ereignis, Lautstärken vor dem ersten Anlegen, Einzählklicks ohne Gruppe, Zeile am Ende, Vorblättern je Zeile einmal", () => {
  const v = fs.readFileSync(new URL("../docs/viewer/viewer.js", import.meta.url), "utf8");
  assert.match(v, /ev\.push\(\{ w, k, d: /, "Töne tragen ihre Gruppe");
  assert.match(v, /ev\.push\(\{ w, k: "metro", f:/, "Metronom ist eine Gruppe");
  assert.match(v, /ev\.push\(\{ w, f: \(\) => SY\.click\(out, w, c\.betont\) \}\)/, "Einzählklicks ohne Gruppe (gehen an out)");
  assert.ok(v.indexOf("  lautstaerken(L);   // vor dem ersten Anlegen") < v.indexOf("  nachplanen(L);\n  V.pos = from;"), "erst Lautstärken, dann Anlegen");
  assert.match(v, /WD\.anlegen\(L, jetzt \+ VORAUS, jetzt\)/);
  assert.match(v, /P\.schreibe\("uebung", wiedergabeZeile\(L, SY\.ctx, L\.ausgabe0\)\)/);
  assert.match(v, /WD\.bildGezaehlt\(L, performance\.now\(\), document\.hidden\)/);
  assert.match(v, /WD\.naechsteZeile\(V\.systems, s, V\.pos, L\.spw, L\.to\)/);
  assert.match(v, /!\(neu && L && L\.vorKey === sk\)/, "beim Zeilenwechsel kein zweiter Sprung");
  assert.match(v, /Math\.min\(streifenZeigt\(s\) \? s\.lane\.top : Infinity/, "Streifen zählt nur, wenn er etwas zeigt");
  const synth = fs.readFileSync(new URL("../docs/js/synth.js", import.meta.url), "utf8");
  assert.match(synth, /latencyHint: "interactive"/, "latencyHint bleibt: die gemessene Verzögerung hängt daran");
  const dc = v.slice(v.indexOf("function drawCursor"), v.indexOf("function onPageClick"));
  assert.ok(!/querySelectorAll\("\.cursor"\)/.test(dc), "nicht alle Striche in jedem Bild");
  assert.ok(!/s\.el\.getBoundingClientRect\(\)\.width/.test(dc), "Seitenbreite aus der Messung");
});

test("Blatt-Ziel: die Zeile rückt unter den Kopf, seitlich die Stelle nach links – egal, wohin vorher gerollt war", () => {
  // Zeile bei 900 px im Dokument, Kopf bis 120 px, Rand 12 px: vom selben Ziel aus, ob noch halb zu sehen oder schon vorgeblättert
  for (const scrollY of [0, 500, 768, 1100]) assert.equal(blattOben(scrollY, 900 - scrollY, 120, 12), 768);
  // Stelle bei 40 px im Blatt, das Blatt-Fenster 400 px breit: unabhängig davon, wie weit seitlich gerollt war
  for (const scrollLeft of [0, 130, 300]) assert.equal(blattSeitlich(scrollLeft, 40 + 200 - scrollLeft, 400), 240 - 400 * BLATT_LINKS);
});

test("Blatt-Ziel bei wenig Platz: passt die Zeile nicht, rollt es weiter, bis die Noten ganz zu sehen sind – nie über ihre Oberkante", () => {
  // Kopf bis 232, Leiste ab 341 (Handy quer, Griffhilfe offen): 109 px Platz; die Zeile beginnt bei 500, die Noten bei 540
  const platz = { kopfUnten: 232, leisteOben: 341 }, ziel = (zeile, sy = 0) => blattZeile(sy, zeile, platz, 12);
  const oberer = (zeile) => blattOben(0, zeile.zeileOben, platz.kopfUnten, 12);
  // passt (Zeile 90 px + Rand 12 ≤ 109): wie bisher
  const passt = { zeileOben: 500, notenOben: 540, notenUnten: 590 };
  assert.equal(ziel(passt), oberer(passt));
  // passt nicht (Zeile 130 px): bis die Noten unten samt etwas Luft über der Leiste stehen
  const hoch = { zeileOben: 500, notenOben: 570, notenUnten: 630 };
  assert.equal(ziel(hoch), 630 - platz.leisteOben + BLATT_UNTEN_LUFT);
  assert.ok(hoch.notenUnten - ziel(hoch) <= platz.leisteOben, "Noten über der Leiste");
  assert.ok(hoch.notenOben - ziel(hoch) >= platz.kopfUnten, "Noten unter dem Kopf");
  // knapp: die Oberkante der Noten geht nicht unter den Kopf, auch wenn die Luft unten dann fehlt
  const knapp = { zeileOben: 500, notenOben: 524, notenUnten: 632 };
  assert.equal(ziel(knapp), 524 - platz.kopfUnten);
  // schon die Noten sind höher als der Platz: oberer Rand wie bisher
  const zuHoch = { zeileOben: 500, notenOben: 520, notenUnten: 640 };
  assert.equal(ziel(zuHoch), oberer(zuHoch));
  // dasselbe Ziel, egal wohin vorher gerollt war
  for (const sy of [0, 150, 400]) assert.equal(ziel({ zeileOben: 500 - sy, notenOben: 570 - sy, notenUnten: 630 - sy }, sy), ziel(hoch));
});

test("viewer.js: alle Wege zur Zeile rechnen mit demselben Ziel", () => {
  const v = fs.readFileSync(new URL("../docs/viewer/viewer.js", import.meta.url), "utf8");
  const teil = (von, bis) => v.slice(v.indexOf(von), v.indexOf(bis));
  for (const [von, bis] of [["function platzUnten", "function kopfGeaendert"], ["function drawCursor", "const zeilenKey"],
    ["function vorBlaettern", "function zurZeile"], ["function rolleZu", "function zeigeGespielt"], ["function zeigeGespielt", "function onPageClick"]]) {
    assert.match(teil(von, bis), /zeilenZiel\(/, von);
  }
});

test("viewer.js: Start und Zurücksetzen rollen zur Zeile, ein Tipp ins Blatt nicht", () => {
  const v = fs.readFileSync(new URL("../docs/viewer/viewer.js", import.meta.url), "utf8");
  const teil = (von, bis) => v.slice(v.indexOf(von), v.indexOf(bis));
  const start = teil("async function starten(art", "function ersterAnschlag");
  assert.ok(start.indexOf("zurZeile();") > start.indexOf("planen(art, from") && start.indexOf("zurZeile();") < start.indexOf("requestAnimationFrame(frame)"), "nach dem Planen, vor dem ersten Bild");
  assert.ok(start.indexOf('$("zusammenfassung").hidden = true') < start.indexOf("zurZeile();"), "erst der Kopf, dann rollen");
  assert.match(teil("function waehleSchritt", "function weiterGehen"), /\$\("zusammenfassung"\)\.hidden = true; drawCursor\(true\); zurZeile\(\);/);
  assert.match(teil("function setzeBereich", "function zeichneBereich"), /if \(!imBlatt && !V\.lauf\) zurZeile\(\);/);
  assert.equal(teil("function taktGewaehlt", "// ------------------------------------------------------------------ Lernpfad").match(/, true\);/g).length, 2, "im Blatt angetippte Takte");
  assert.match(teil("function zurZeile", "function rolleZu"), /!V\.folgen/, "abgeschaltetes Mitscrollen bleibt");
  assert.match(teil("function zurZeile", "function rolleZu"), /!V\.lauf\?\.vorKey\) rolleZu\(s\)/, "nachfassen, aber nie gegen das Vorblättern");
  assert.ok(!/zurZeile/.test(teil("function onPageClick", "function setzeBereich")), "Tipp ins Blatt wie bisher");
  assert.match(teil("async function openCheck", "function ampel"), /waehleSchritt\(V\.schritt, true\); drawCursor\(true\); if \(!V\.lauf\) zurZeile\(\);/, "nach dem Mikro-Check ziehen Strich und Blatt nach");
});
