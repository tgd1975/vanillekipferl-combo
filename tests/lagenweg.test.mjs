// Lagenstück (alle Stimmen `lage<n>`): ein gemeinsamer Lernpfad über alle Lagen, die Ergebnisse der früheren Stände je Lage wandern mit,
// je Tempo eine Medaille statt vier. Alles ohne Browser; die Lieder hier sind erfunden. Die anderen Stücke bleiben, wie sie sind.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as K from "../docs/js/kurs.js";
import * as A from "../docs/js/abzeichen.js";

function speicher(start = {}) {
  const m = new Map(Object.entries(start).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
}
const mitSpeicher = (sp, f) => { const vorher = globalThis.localStorage; globalThis.localStorage = sp; try { return f(); } finally { if (vorher === undefined) delete globalThis.localStorage; else globalThis.localStorage = vorher; } };

const LAGEN = [0, 2, 5, 7];
const SONG = { id: "probe-lagen", tempo: 72, length: 4, barLength: 0.5, pickup: 0, phrases: [{ name: "Takt 1–8", from: 1, to: 8 }],
  parts: LAGEN.map((l) => ({ id: `lage${l}`, name: `Gitarre, ${l} Lage`, kind: "fretted", alone: true, notes: [{ t: 0, d: 0.25, m: 48 }] })) };
const PFAD = { id: K.LAGEN_PFAD };
const key = (id) => `vk.kurs.${SONG.id}.${id}`;
const R = (best, datum = "2026-12-23") => ({ geuebt: true, mitMikro: true, best, letzt: best, sterne: best >= 95 ? 3 : best >= 80 ? 2 : best >= 60 ? 1 : 0, datum });
const OHNE = (datum = "2026-12-23") => ({ geuebt: true, datum });
const alt = (schritte, extra = {}) => ({ teile: K.TEILE_STAND, aufbau: K.AUFBAU, n: 3, nTeile: 0, schritte, ...extra });

test("Lagenstück: nur, wenn alle Stimmen lage<n> heißen und es mehr als eine ist", () => {
  assert.deepEqual(K.lagenVon(SONG.parts), LAGEN);
  assert.deepEqual(K.lagenVon([{ id: "lage5" }, { id: "lage0" }]), [0, 5]);
  assert.equal(K.lagenVon([{ id: "lage0" }]), null);
  assert.equal(K.lagenVon([{ id: "lage0" }, { id: "gitarre" }]), null);
  assert.equal(K.lagenVon(undefined), null);
});

const TON = LAGEN.map((l) => `lage${l}-tonfuerton`);
const schritt = (liste, id) => liste.find((s) => s.id === id);

test("Gemeinsamer Lernpfad: Anhören in der 0. Lage, „Ton für Ton“ je Lage, dann jede Lage langsam, dann jede im Tempo – 13 Schritte, ohne Teile und Gruppen", () => {
  const liste = K.schritte(SONG, PFAD, { tempi: null });
  assert.deepEqual(liste.map((s) => s.id), ["anhoeren", ...TON, ...LAGEN.map((l) => `lage${l}-langsam`), ...LAGEN.map((l) => `lage${l}-tempo`)]);
  assert.deepEqual(liste.map((s) => s.stimme), ["lage0", ...Array(3).fill(LAGEN.map((l) => `lage${l}`)).flat()]);
  assert.deepEqual(liste.map((s) => s.abschnitt), ["Kennenlernen", ...Array(4).fill("Ton für Ton"), ...Array(4).fill("Langsam"), ...Array(4).fill("Im Tempo")]);
  assert.equal(schritt(liste, "lage5-tonfuerton").titel, "V. Lage – Ton für Ton");
  assert.equal(schritt(liste, "lage5-langsam").titel, "V. Lage – langsam");
  assert.equal(schritt(liste, "lage5-langsam").kurz, "V. Lage langsam");
  assert.equal(schritt(liste, "lage0-langsam").spuren, "langsam");
  assert.equal(schritt(liste, "lage0-tempo").spuren, "zusammen");
  assert.ok(liste.slice(1).every((s) => s.aufnahme && s.from === 0 && s.to === SONG.length && s.nTempi === 2 && s.nFest === 4));
  assert.deepEqual(liste.filter((s) => s.tonfuerton).map((s) => s.id), TON);
  assert.ok(liste.filter((s) => s.tonfuerton).every((s) => s.art === undefined), "kein Tempo");
  assert.equal(liste[0].aufnahme, false);
});

test("Gemeinsamer Lernpfad mit drei Tempi: ein Abschnitt je Tempo, die Kennungen der anderen bleiben", () => {
  const liste = K.schritte(SONG, PFAD, { tempi: [40, 56, 72] });
  assert.equal(liste.length, 17);
  assert.deepEqual([...new Set(liste.map((s) => s.abschnitt))], ["Kennenlernen", "Ton für Ton", "Langsam", "Mittel", "Im Tempo"]);
  assert.ok(liste.some((s) => s.id === "lage2-mittel1" && s.stimme === "lage2"));
});

test("„weiter“ über den ganzen Pfad: erst alle Lagen langsam, dann im Tempo", () => {
  const liste = K.schritte(SONG, PFAD, { tempi: null }), st = { schritte: { "lage0-langsam": R(90) } };
  const nach = K.nachSchritt(liste, st, schritt(liste, "lage0-langsam"));
  assert.equal(nach.id, "lage2-langsam", "von einem langsamen Schritt nie zurück zu „Ton für Ton“");
  const sonstOffen = { schritte: Object.fromEntries(["lage0", "lage2", "lage5"].map((l) => [`${l}-langsam`, R(90)])) };
  assert.equal(K.nachSchritt(liste, sonstOffen, schritt(liste, "lage7-langsam")).id, "lage7-langsam", "bleibt: noch langsam offen");
  assert.match(K.zuerstLangsamText(true, schritt(liste, "lage7-langsam"), liste, sonstOffen), /^Zuerst langsam/);
});

// „weiter“ und das Öffnen der Seite (K.naechster) vom Anfang an, jeweils bis zum nächsten Schritt
const weiter = (liste, st, ab) => K.nachSchritt(liste, st, schritt(liste, ab)).id;
const offen = (liste, st) => K.naechster(liste, st).id;

test("„Ton für Ton“ ohne alte Ergebnisse: „weiter“ führt der Reihe nach hin, geschafft ist es ohne Sterne", () => {
  const liste = K.schritte(SONG, PFAD, { tempi: null }), st = { schritte: {} };
  assert.equal(offen(liste, st), "anhoeren");
  assert.equal(weiter(liste, st, "anhoeren"), TON[0]);
  TON.forEach((id, i) => assert.equal(weiter(liste, st, id), TON[i + 1] ?? "lage0-langsam", `von ${id}, auch wenn dort nichts geschafft ist`));
  st.schritte.anhoeren = OHNE();
  assert.equal(offen(liste, st), TON[0]);
  st.schritte[TON[0]] = OHNE();
  assert.equal(K.geschafft(schritt(liste, TON[0]), st), true);
  assert.equal(offen(liste, st), TON[1]);
  assert.equal(weiter(liste, st, "anhoeren"), TON[1]);
  // gesperrt ist nichts: wer von der Liste aus langsam spielt, geht dort weiter
  assert.equal(weiter(liste, st, "lage0-langsam"), "lage2-langsam");
});

test("Wer eine Lage schon langsam geschafft hat, wird nicht zu deren „Ton für Ton“ zurückgeschickt", () => {
  const liste = K.schritte(SONG, PFAD, { tempi: null });
  const alle = { schritte: { anhoeren: OHNE(), ...Object.fromEntries(LAGEN.map((l) => [`lage${l}-langsam`, R(90)])) } };
  assert.equal(offen(liste, alle), "lage0-tempo", "beim Öffnen");
  assert.equal(weiter(liste, alle, "anhoeren"), "lage0-tempo", "mit „weiter“");
  assert.equal(weiter(liste, alle, TON[1]), "lage0-tempo");
  const zwei = { schritte: { anhoeren: OHNE(), "lage0-langsam": R(90), "lage2-langsam": R(70) } };
  assert.equal(offen(liste, zwei), TON[1], "★☆☆ ist nicht geschafft");
  assert.equal(weiter(liste, zwei, TON[1]), TON[2]);
  const fertig = { schritte: { ...alle.schritte, ...Object.fromEntries(LAGEN.map((l) => [`lage${l}-tempo`, R(99)])) } };
  assert.equal(offen(liste, fertig), "lage7-tempo", "alles geschafft: wie bisher der letzte Schritt");
  assert.equal(weiter(liste, fertig, "lage7-tempo"), "anhoeren");
  assert.equal(weiter(liste, fertig, "anhoeren"), "lage0-langsam");
  // bei nur einem Tempo zählt dieses
  const eins = K.schritte(SONG, PFAD, { tempi: [72] });
  assert.equal(eins.length, 9);
  assert.equal(offen(eins, { schritte: { anhoeren: OHNE(), "lage0-tempo": R(90) } }), TON[1]);
});

const VIER_ALTE = () => ({
  [key("lage0")]: alt({ anhoeren: OHNE(), "ganz-langsam": R(96), "ganz-tempo": R(81, "2026-12-24") }, { fertig: true }),
  [key("lage2")]: alt({ "ganz-langsam": R(62), "teil1-langsam": R(85, "2026-12-22") }, { fertig: true }),
  [key("lage5")]: alt({ "ganz-langsam": OHNE() }, { fertig: true }),
  [key("lage7")]: alt({ anhoeren: OHNE("2026-12-25"), "ganz-tempo": R(40) }, { fertig: true }),
});

test("Alte Stände je Lage: gelesen im gemeinsamen Pfad, die Kachel stimmt schon vor dem ersten Öffnen", () => {
  const sp = speicher(VIER_ALTE());
  mitSpeicher(sp, () => {
    const st = K.stand(SONG, PFAD);
    assert.equal(st.schritte["lage0-langsam"].best, 96);
    assert.equal(st.schritte["lage0-tempo"].best, 81);
    assert.equal(st.schritte["lage2-langsam"].best, 85, "Teil 1 und das Ganze: das bessere");
    assert.equal(st.schritte["lage2-langsam"].sterne, 2);
    assert.equal(st.schritte["lage5-langsam"].geuebt, true);
    assert.equal(st.schritte["lage7-tempo"].best, 40);
    assert.equal(st.schritte.anhoeren.geuebt, true);
    assert.equal(st.fertig, true, "alle vier waren fertig");
    assert.equal(st.n, 13);
    assert.equal(K.standText({ id: SONG.id }, PFAD), "✓ fertig");
    assert.equal(sp.getItem(key("lagen")), null, "Lesen schreibt nichts");
  });
});

test("Beim ersten Öffnen wandern die Ergebnisse, ein zweites Öffnen zählt nichts doppelt", () => {
  const alte = VIER_ALTE();
  delete alte[key("lage7")].fertig;
  const sp = speicher(alte);
  mitSpeicher(sp, () => {
    K.uebernimmLagen(SONG);
    const erst = sp.getItem(key("lagen"));
    const st = JSON.parse(erst);
    assert.equal(st.uebernommen, true);
    assert.equal(st.fertig, undefined, "nicht alle vier waren fertig");
    assert.ok(sp.getItem(key("lage0")), "die alten Einträge bleiben liegen");
    K.uebernimmLagen(SONG);
    assert.equal(sp.getItem(key("lagen")), erst);
    assert.equal(K.standText({ id: SONG.id }, PFAD), "5 von 13 Schritten");
    // ein neues Ergebnis bleibt, ein später noch geschriebener alter Eintrag zählt nicht mehr
    K.eintragen(SONG, PFAD, schritt(K.schritte(SONG, PFAD, { tempi: null }), "lage7-langsam"), 90, 13);
    sp.setItem(key("lage7"), JSON.stringify(alt({ "ganz-langsam": R(99) })));
    assert.equal(K.stand(SONG, PFAD).schritte["lage7-langsam"].best, 90);
  });
});

test("Gemeinsamer Stand von vor „Ton für Ton“: die Ergebnisse bleiben bei ihren Schritten, die Kachel zählt die neuen mit", () => {
  const vorher = { teile: K.TEILE_STAND, aufbau: K.AUFBAU, n: 9, uebernommen: true, schritte: { anhoeren: OHNE(), "lage0-langsam": R(90), "lage2-tempo": R(81) } };
  const sp = speicher({ [key("lagen")]: vorher });
  mitSpeicher(sp, () => {
    assert.deepEqual(K.stand(SONG, PFAD).schritte, vorher.schritte);
    assert.equal(K.standText({ id: SONG.id }, PFAD), "3 von 13 Schritten");
    assert.equal(sp.getItem(key("lagen")), JSON.stringify(vorher), "Lesen schreibt nichts");
    // auch bei anderer Zahl der Tempi stimmt „von n“: 1 + 4 + Tempi × 4
    sp.setItem(`vk.tempi.${SONG.id}`, JSON.stringify({ v: 1, tempi: [40, 56, 72] }));
    assert.equal(K.standText({ id: SONG.id }, PFAD), "3 von 17 Schritten");
    sp.removeItem(`vk.tempi.${SONG.id}`);
    const liste = K.schritte(SONG, PFAD, { tempi: null });
    K.merkeAnzahl(SONG, PFAD, liste.length, K.anzahlTeile(liste));
    K.eintragen(SONG, PFAD, schritt(liste, "lage5-tonfuerton"), null, liste.length);
    const st = JSON.parse(sp.getItem(key("lagen")));
    assert.deepEqual([st.n, st.nFest], [13, 4]);
    assert.equal(st.schritte["lage5-tonfuerton"].geuebt, true);
    assert.equal(st.schritte["lage5-tonfuerton"].sterne, undefined);
    assert.equal(K.standText({ id: SONG.id }, PFAD), "4 von 13 Schritten");
  });
});

test("Ohne alte Stände ist der Pfad leer und die Kachel ohne Stand", () => {
  mitSpeicher(speicher(), () => {
    assert.deepEqual(K.stand(SONG, PFAD).schritte, {});
    assert.equal(K.standText({ id: SONG.id }, PFAD), "");
  });
});

test("„weiter üben“ mit altem Eintrag (part=lage5): Stand des gemeinsamen Pfads, die Adresse nennt die Lage", () => {
  mitSpeicher(speicher(VIER_ALTE()), () => {
    const k = K.weiterKarte({ song: SONG.id, part: "lage5", t: 1 }, () => ({ stimme: "Gitarre", stueck: "Probe", pfad: "lagen" }));
    assert.equal(k.text, "Gitarre · Probe · ✓ fertig");
    assert.equal(k.href, "viewer/?song=probe-lagen&part=lage5");
  });
});

// ---------------------------------------------------------------- Abzeichen
const LISTE = { stuecke: [{ id: SONG.id, title: "Probe · Lagenübung", kurztitel: "Probe", year: 2026, abzeichen: "🌅",
  parts: LAGEN.map((l) => ({ id: `lage${l}`, name: `Gitarre, ${l}. Lage`, kind: "fretted", tile: { icon: "🎸", title: `${l}. Lage`, sub: "Bünde" } })) }] };
const medaillen = (sp) => A.medaillen(A.lies(sp, A.leseStand(sp), LISTE));
const eine = (sp, id) => medaillen(sp).find((m) => m.id === id);
const pfadStand = (werte) => ({ [key("lagen")]: { teile: K.TEILE_STAND, aufbau: K.AUFBAU, n: 9, uebernommen: true, schritte: werte } });
const jeLage = (art, werte) => Object.fromEntries(LAGEN.map((l, i) => [`lage${l}-${art}`, werte[i]]).filter(([, r]) => r));

test("Abzeichen: je Lagenstück eine Medaille im Tempo und eine langsam, mit dem Namen der Gitarre", () => {
  const liste = medaillen(speicher(pfadStand({})));
  assert.deepEqual(liste.filter((m) => m.bereich === "stuecke").map((m) => [m.id, m.kurz, m.titel]), [
    ["langsam.probe-lagen.lagen", "Gitarre · langsam", "Gitarre · Probe · langsam"],
    ["stueck.probe-lagen.lagen", "Gitarre", "Gitarre · Probe"]]);
  assert.deepEqual(medaillen(speicher()), [], "nie geöffnet: keine Medaille");
  assert.deepEqual(A.stueckeVon(A.stueckeVon(LISTE)), A.stueckeVon(LISTE), "ein zweites Bereinigen ändert nichts");
});

test("Abzeichen: Bronze mit allen Lagen, Silber erst wenn jede mit Mikrofon 80 %, Gold 95 %", () => {
  const stand = (werte) => eine(speicher(pfadStand(jeLage("tempo", werte))), "stueck.probe-lagen.lagen");
  const drei = stand([R(99), R(99), R(99), null]);
  assert.equal(drei.rang, null);
  assert.equal(drei.naechster.text, "Bronze „Alle Lagen“: 3 von 4 Lagen im Tempo");
  const ohne = stand([R(99), R(99), R(99), OHNE()]);
  assert.equal(ohne.rang, "bronze");
  assert.equal(ohne.rangName, "Alle Lagen");
  assert.equal(ohne.naechster.text, "Silber „Jede Lage sitzt“: 3 von 4 Lagen im Tempo mit Mikrofon auf mindestens 80 %");
  const silber = stand([R(99), R(99), R(99), R(80)]);
  assert.equal(silber.rang, "silber");
  assert.equal(silber.naechster.text, "Gold „Auftrittsreif“: 3 von 4 Lagen im Tempo mit Mikrofon auf mindestens 95 %");
  assert.equal(stand([R(95), R(96), R(97), R(98)]).rang, "gold");
  const langsam = eine(speicher(pfadStand(jeLage("langsam", [R(95), R(95), R(95), R(95)]))), "langsam.probe-lagen.lagen");
  assert.deepEqual([langsam.rang, langsam.rangName], ["gold", "Sitzt sicher"]);
});

test("Abzeichen: alte Stände je Lage zählen, und der Rang behält den Zeitpunkt der vier alten Medaillen", () => {
  const sp = speicher({ ...VIER_ALTE(), [key("lage7")]: alt({ "ganz-langsam": OHNE() }), "vk.abzeichen": { v: 1, erreicht: Object.fromEntries(LAGEN.map((l) => [`langsam.probe-lagen.lage${l}`, { bronze: `2026-12-2${l === 7 ? 4 : 3}T10:00:00` }])) } });
  const jetzt = new Date(2026, 11, 28, 12, 0, 0);
  const { neu } = A.abgleichen(sp, jetzt, LISTE);
  const erreicht = JSON.parse(sp.getItem("vk.abzeichen")).erreicht;
  assert.equal(erreicht["langsam.probe-lagen.lagen"].bronze, "2026-12-24T10:00:00", "der jüngste der vier");
  assert.ok(neu.some((n) => n.id === "langsam.probe-lagen.lagen"));
  assert.deepEqual(A.abgleichen(sp, jetzt, LISTE).neu, [], "ein zweites Mal nichts Neues");
  assert.equal(A.meldungText("langsam.probe-lagen.lagen", "bronze", A.stueckeVon(LISTE)), "🏅 Gitarre · Probe · langsam ist jetzt Bronze: Alle Lagen");
});

// ---------------------------------------------------------------- die anderen Stücke
test("Andere Stücke: keine Lagenstücke, Lernpfad, Stand und Medaillen je Stimme wie bisher", () => {
  const song = JSON.parse(readFileSync(new URL("../docs/songs/stille-nacht.json", import.meta.url)));
  const liste = JSON.parse(readFileSync(new URL("../docs/songs/index.json", import.meta.url)));
  for (const s of liste.stuecke) {
    if (s.parts.some((p) => !/^lage\d+$/.test(p.id))) assert.equal(K.lagenVon(s.parts), null, s.id);
  }
  for (const s of A.stueckeVon(liste)) {
    const roh = liste.stuecke.find((x) => x.id === s.id);
    if (K.lagenVon(roh.parts)) assert.deepEqual(s.parts.map((p) => p.id), ["lagen"], s.id);
    else assert.deepEqual(s.parts.map((p) => [p.id, p.lagen]), roh.parts.map((p) => [p.id, undefined]), s.id);
  }
  const sopran = K.schritte(song, song.parts.find((p) => p.id === "sopran"), { tempi: null });
  assert.equal(sopran.length, 21);
  assert.ok(sopran.every((s) => s.stimme === undefined));
  mitSpeicher(speicher({ "vk.kurs.stille-nacht.sopran": alt({ "ganz-langsam": R(90) }, { n: 21, nTeile: 6 }) }), () => {
    assert.equal(K.standText({ id: "stille-nacht" }, { id: "sopran" }), "1 von 21 Schritten");
  });
  const html = readFileSync(new URL("../docs/index.html", import.meta.url), "utf8");
  for (const s of liste.stuecke) {
    const block = html.split(`data-song="${s.id}"`)[1].split("</section>")[0];
    const kacheln = [...block.matchAll(/href="viewer\/\?song=[^&"]+&amp;part=([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(kacheln, K.lagenVon(s.parts) ? ["lagen"] : s.parts.map((p) => p.id), s.id);
  }
});

test("Abzeichen: ein kaputter Eintrag einer Lage nimmt die anderen nicht mit", () => {
  const sp = speicher({ ...VIER_ALTE(), [key("lage0")]: "{kaputt" });
  const liste = medaillen(sp).filter((m) => m.bereich === "stuecke");
  assert.deepEqual(liste.map((m) => m.id), ["langsam.probe-lagen.lagen", "stueck.probe-lagen.lagen"]);
  assert.equal(liste[0].naechster.text, "Bronze „Alle Lagen“: 2 von 4 Lagen langsam");
  assert.deepEqual(medaillen(speicher({ [key("lage0")]: "{kaputt" })), [], "nur Kaputtes: keine Medaille");
});

// ---------------------------------------------------------------- Übungsseite (am Quelltext, wie tests/tempi.test.mjs)
const VIEWER = readFileSync(new URL("../docs/viewer/viewer.js", import.meta.url), "utf8");

test("viewer.js: wird die Lage vor dem Ende der Auswertung gewechselt, zählt die Lage der Aufnahme", () => {
  assert.match(VIEWER, /const lage = \{ schritt: V\.schritt,[^}]*part: V\.part \};/, "werten merkt die Stimme");
  assert.match(VIEWER, /if \(lage\.part !== V\.part\) \{ zusammenfassung\(abseitsWerten\(L, lage, true, roh\), L, lage\); return; \}/, "abschliessen prüft sie");
  const abseits = VIEWER.slice(VIEWER.indexOf("function abseitsWerten"), VIEWER.indexOf("function nurZaehlen"));
  assert.match(abseits, /V\.part = lage\.part; V\.aufn = leereAufnahme\(\);\s*if \(merken\) ladeAufnahme\(\);[\s\S]*if \(merken\) speichereAufnahme\(\);\s*\[V\.aufn, V\.part\] = gemerkt;/);
});

test("viewer.js: die letzte Aufnahme übersteht den Lagenwechsel, mitgespielt wird sie nur in ihrer Lage", () => {
  const wechsel = VIEWER.slice(VIEWER.indexOf("function wechsleStimme"), VIEWER.indexOf("function wechsleStimme") + 900);
  assert.doesNotMatch(wechsel, /V\.roh = null/);
  assert.match(VIEWER, /V\.roh = \{ buf, part: V\.part\.id,/);
  assert.match(VIEWER, /art === "play" && V\.roh && V\.roh\.part === V\.part\.id &&/);
  assert.match(VIEWER, /aufnahme-\$\{V\.song\.id\}-\$\{V\.roh\.part\}\.wav/, "der Dateiname nennt die Lage der Aufnahme");
});
