// Tempi je Stück (TD-127, 2026-12-27): ein bis fünf Tempi für den Lernpfad, je Stück für alle Stimmen (docs/js/tempi.js). Vorgabe wie bisher
// (70 % und Original), gespeicherte Sterne und Medaillen bleiben beim Umstellen, Ausgeblendetes zählt auf der Startseite nicht mit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as TP from "../docs/js/tempi.js";
import * as K from "../docs/js/kurs.js";
import * as A from "../docs/js/abzeichen.js";

const song = JSON.parse(readFileSync(new URL("../docs/songs/stille-nacht.json", import.meta.url)));   // Tempo 50, Regler 25…80
const part = (id) => song.parts.find((p) => p.id === id);
const sopran = part("sopran");

function speicher(start = {}) {
  const m = new Map(Object.entries(start).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
function mit(sp, f) {
  globalThis.localStorage = sp;
  try { return f(sp); } finally { delete globalThis.localStorage; }
}
const KEY = "vk.tempi.stille-nacht";
const eingestellt = (...tempi) => ({ [KEY]: { v: 1, tempi } });
const bpm = (s) => Math.round(song.tempo * s.tempo);   // wie die Übungsseite (viewer.js, waehleSchritt)
const bild = (liste) => liste.map((s) => [s.id, s.abschnitt, bpm(s), s.spuren, s.titel]);
const nachId = (liste, id) => liste.find((s) => s.id === id);
const abschnitte = (liste) => [...new Set(liste.map((s) => s.abschnitt))];
// alle Schritte eines Tempos ohne Mikrofon durchlaufen
const schaffe = (p, liste, art) => { for (const s of liste.filter((x) => x.art === art)) K.eintragen(song, p, s, null, liste.length); };

test("Vorgabe: ohne Eintrag zwei Tempi, 70 % und Original – Schritte, Kennungen und Namen wie bisher", () => {
  mit(speicher(), (sp) => {
    assert.deepEqual(TP.tempiVon(song), [35, 50]);
    const l = K.schritte(song, sopran);
    assert.equal(l.length, 21);
    assert.deepEqual(abschnitte(l), ["Kennenlernen", "Langsam", "Im Tempo"]);
    assert.deepEqual([...new Set(l.map((s) => s.tempo))], [1, 0.7], "genau die Anteile, keine gerundeten");
    assert.deepEqual([l[0].id, l[1].id, l[10].id, l[11].id, l[20].id], ["anhoeren", "teil1-langsam", "ganz-langsam", "teil1-tempo", "ganz-tempo"]);
    assert.equal(nachId(l, "teil1-langsam").titel.endsWith("(T1–3) – langsam"), true);
    assert.equal(nachId(l, "teil1-tempo").spuren, "imTempo");
    assert.equal(nachId(l, "ganz-tempo").spuren, "zusammen");
    assert.equal(TP.langsamTempo(song), 35);
    K.merkeAnzahl(song, sopran, l.length, K.anzahlTeile(l));
    const st = JSON.parse(sp.getItem("vk.kurs.stille-nacht.sopran"));
    assert.equal(st.n, 21);
    assert.equal("nTempi" in st, false, "bei der Vorgabe steht nichts Neues im Stand");
    assert.equal(sp.getItem(KEY), null);
  });
});

test("Kaputter oder unpassender Eintrag zählt als keiner, wird verworfen und stört nichts", () => {
  const erwartet = mit(speicher(), () => bild(K.schritte(song, sopran)));
  const kaputt = ["{", "null", "[35,50]", "{}", '{"v":2,"tempi":[40]}', '{"v":1}', '{"v":1,"tempi":[]}', '{"v":1,"tempi":[50,35]}', '{"v":1,"tempi":[40,40]}',
    '{"v":1,"tempi":[30,35,40,45,50,55]}', '{"v":1,"tempi":[35.5,50]}', '{"v":1,"tempi":["35","50"]}', '{"v":1,"tempi":[10,50]}', '{"v":1,"tempi":[35,200]}', '{"v":1,"tempi":[-1]}'];
  for (const eintrag of kaputt) {
    mit(speicher({ [KEY]: eintrag }), (sp) => {
      assert.deepEqual(bild(K.schritte(song, sopran)), erwartet, eintrag);
      assert.equal(sp.getItem(KEY), null, `${eintrag}: verworfen`);
      assert.equal(TP.anzahl(song.id), 2, eintrag);
    });
  }
  const gesperrt = { getItem() { throw new Error("gesperrt"); }, setItem() { throw new Error("gesperrt"); }, removeItem() { throw new Error("gesperrt"); } };
  mit(gesperrt, () => {
    assert.deepEqual(bild(K.schritte(song, sopran)), erwartet);
    assert.doesNotThrow(() => TP.speichere(song, [40]));
    assert.equal(TP.langsamTempo(song), 35);
  });
});

test("Ein Tempo: nur „im Tempo“, Kennungen `-tempo`, Anhören in diesem Tempo, „diesen Takt langsam“ bleibt 70 % des Originals", () => {
  mit(speicher(eingestellt(40)), () => {
    const l = K.schritte(song, sopran);
    assert.equal(l.length, 11);
    assert.deepEqual(abschnitte(l), ["Kennenlernen", "Im Tempo"]);
    assert.ok(l.slice(1).every((s) => s.id.endsWith("-tempo") && bpm(s) === 40));
    assert.equal(bpm(l[0]), 40);
    assert.equal(K.anzahlTeile(l), 6);
    assert.equal(TP.langsamTempo(song), 35);
    assert.equal(K.nachSchritt(l, { schritte: {} }, l[0]).id, "teil1-tempo");
  });
});

test("Drei Tempi: langsam, mittel, im Tempo – je ein Abschnitt, vom langsamsten an; alle außer dem schnellsten mit den Spuren von „langsam“", () => {
  mit(speicher(eingestellt(30, 40, 60)), () => {
    const l = K.schritte(song, sopran);
    assert.equal(l.length, 31);
    assert.deepEqual(abschnitte(l), ["Kennenlernen", "Langsam", "Mittel", "Im Tempo"]);
    assert.equal(bpm(l[0]), 60, "Anhören im schnellsten");
    for (const [art, tempo] of [["langsam", 30], ["mittel1", 40], ["tempo", 60]]) {
      const dort = l.filter((s) => s.art === art);
      assert.equal(dort.length, 10, art);
      assert.ok(dort.every((s) => bpm(s) === tempo && s.id.endsWith(`-${art}`)), art);
      assert.ok(dort.every((s) => (art === "tempo" ? ["imTempo", "zusammen"].includes(s.spuren) : s.spuren === "langsam")), art);
    }
    assert.equal(nachId(l, "ganz-mittel1").titel, "Das ganze Stück – mittel");
    assert.match(nachId(l, "zusammen1-mittel1").kurz, / mittel$/);
    assert.equal(TP.langsamTempo(song), 30);
  });
});

test("Fünf Tempi: mittel 1 bis 3; die Verweise gleicher Teile (Schüttelei) tragen die Namen und Strecken jedes Tempos", () => {
  mit(speicher(eingestellt(30, 35, 40, 45, 50)), () => {
    const l = K.schritte(song, sopran);
    assert.equal(l.length, 51);
    assert.deepEqual(abschnitte(l), ["Kennenlernen", "Langsam", "Mittel 1", "Mittel 2", "Mittel 3", "Im Tempo"]);
    assert.equal(nachId(l, "teil2-mittel3").titel.endsWith("– mittel 3"), true);
    const egg = K.schritte(song, part("schuettelei")), t = nachId(egg, "teil1-mittel2");
    const verweis = t.danach[0] || K.eintraege(egg).find((e) => e.verweis?.ziel === "teil1-mittel2").verweis;
    assert.equal(verweis.ziel, "teil1-mittel2");
    assert.ok(K.blattVerweise(egg, t).length > 0, "im Blatt gekennzeichnet wie bei langsam");
    assert.match(K.anStelle(t, verweis.stellen[0]).titel, /– mittel 2$/);
  });
});

test("Umstellen hin und zurück: Sterne bleiben, ausgeblendete Tempi zählen auf der Startseite nicht, `n` stimmt auch für nicht geöffnete Stimmen", () => {
  const stimme = (p) => K.standText(song, p);
  mit(speicher(), (sp) => {
    const zwei = K.schritte(song, sopran);
    K.merkeAnzahl(song, sopran, zwei.length, K.anzahlTeile(zwei));
    K.eintragen(song, sopran, nachId(zwei, "teil1-langsam"), 97, zwei.length);
    K.eintragen(song, sopran, nachId(zwei, "teil1-tempo"), 85, zwei.length);
    const alt = part("alt1"), la = K.schritte(song, alt);
    K.eintragen(song, alt, nachId(la, "teil1-tempo"), null, la.length);
    assert.equal(stimme(sopran), "2 von 21 Schritten");

    TP.speichere(song, [35, 43, 50]);   // nichts wird geöffnet: die Startseite rechnet selbst um
    assert.equal(stimme(sopran), "2 von 31 Schritten");
    assert.equal(stimme(alt), "1 von 31 Schritten");
    const drei = K.schritte(song, sopran);
    K.merkeAnzahl(song, sopran, drei.length, K.anzahlTeile(drei));
    assert.equal(K.geschafft(nachId(drei, "teil1-langsam"), K.stand(song, sopran)), true);
    assert.equal(K.geschafft(nachId(drei, "teil1-tempo"), K.stand(song, sopran)), true);
    K.eintragen(song, sopran, nachId(drei, "teil2-mittel1"), 99, drei.length);
    assert.equal(stimme(sopran), "3 von 31 Schritten");
    assert.equal(stimme(alt), "1 von 31 Schritten");

    TP.speichere(song, [50]);
    assert.equal(stimme(sopran), "1 von 11 Schritten", "nur noch „im Tempo“");
    assert.equal(stimme(alt), "1 von 11 Schritten");
    const eins = K.schritte(song, sopran);
    K.merkeAnzahl(song, sopran, eins.length, K.anzahlTeile(eins));
    assert.equal(stimme(sopran), "1 von 11 Schritten");

    TP.speichere(song, null);
    assert.equal(sp.getItem(KEY), null);
    assert.equal(stimme(sopran), "2 von 21 Schritten");
    assert.equal(stimme(alt), "1 von 21 Schritten");

    TP.speichere(song, [20 + 15, 43, 50]);
    const wieder = K.stand(song, sopran).schritte;
    assert.equal(wieder["teil2-mittel1"].sterne, 3, "beim Zurückstellen wieder da");
    assert.equal(wieder["teil1-langsam"].best, 97);
    assert.equal(stimme(sopran), "3 von 31 Schritten");
  });
});

test("Verstellt man nur die Geschwindigkeit, bleiben die Kennungen und damit die Sterne", () => {
  mit(speicher(), () => {
    const l = K.schritte(song, sopran);
    K.eintragen(song, sopran, nachId(l, "teil1-langsam"), 85, l.length);
    TP.speichere(song, [45, 60]);
    const neu = K.schritte(song, sopran);
    assert.deepEqual(neu.map((s) => s.id), l.map((s) => s.id));
    assert.equal(bpm(neu[1]), 45);
    assert.equal(K.geschafft(neu[1], K.stand(song, sopran)), true);
  });
});

test("Alte Stände (Nummern vor 2026-12-27) werden auch mit eingestellten Tempi richtig übernommen", () => {
  // künstlich: acht Teile, die Hälfte plus eins notengleich nicht nötig – eine Stimme, die früher zusammenlegte
  const notes = Array.from({ length: 32 }, (_, i) => ({ t: i, d: 1, m: 60 + (i < 16 ? i : i % 8) }));
  const kunst = { id: "kunst", barLength: 4, pickup: 0, length: 32, tempo: 50, parts: [{ id: "gitarre", notes }],
    phrases: Array.from({ length: 8 }, (_, i) => ({ name: `Teil ${i + 1}`, from: i + 1, to: i + 1 })) };
  const p = kunst.parts[0];
  const alt = K.schritte(kunst, p, { immerZusammen: true, tempi: null }), neu = K.schritte(kunst, p, { tempi: null });
  assert.notEqual(alt.length, neu.length);
  const wandert = alt.filter((s) => /^teil\d+-tempo$/.test(s.id)).at(-1);
  const stand = { teile: K.TEILE_STAND, aufbau: K.AUFBAU, n: alt.length, schritte: { [wandert.id]: { geuebt: true } } };
  mit(speicher({ "vk.kurs.kunst.gitarre": stand, "vk.tempi.kunst": { v: 1, tempi: [30, 40, 50] } }), () => {
    K.uebernimmVerweise(kunst, p);
    const ziel = neu.find((s) => /^teil\d+-tempo$/.test(s.id) && s.from === wandert.from && s.to === wandert.to);
    assert.deepEqual(Object.keys(K.stand(kunst, p).schritte), [ziel.id]);
    assert.equal(K.stand(kunst, p).n, neu.length);
    assert.equal(K.standText(kunst, p), `1 von ${1 + ((neu.length - 1) / 2) * 3} Schritten`);
    const drei = K.schritte(kunst, p);
    K.merkeAnzahl(kunst, p, drei.length, K.anzahlTeile(drei));
    assert.equal(K.standText(kunst, p), `1 von ${drei.length} Schritten`);
  });
});

test("„weiter“: zuerst das langsamste Tempo mit Offenem, dann das nächste, zuletzt im Tempo; der Hinweis nennt das Tempo", () => {
  mit(speicher(eingestellt(30, 35, 40, 50)), () => {
    const l = K.schritte(song, sopran), st = () => K.stand(song, sopran);
    K.eintragen(song, sopran, l[0], null, l.length);
    assert.equal(K.nachSchritt(l, st(), l[0]).id, "teil1-langsam");
    assert.equal(K.nachSchritt(l, st(), nachId(l, "teil1-tempo")).id, "teil1-langsam", "auch von einem Schritt im Tempo aus");
    for (const s of l.filter((x) => x.art === "langsam" && x.id !== "ganz-langsam")) K.eintragen(song, sopran, s, null, l.length);
    const ganz = nachId(l, "ganz-langsam");
    assert.equal(K.nachSchritt(l, st(), ganz), ganz, "der einzige offene langsame: man bleibt");
    assert.equal(K.zuerstLangsamText(true, ganz, l), "Zuerst langsam: Mit ★★ in diesem Schritt geht es mittel 1 weiter.");
    K.eintragen(song, sopran, ganz, null, l.length);
    assert.equal(K.nachSchritt(l, st(), ganz).id, "teil1-mittel1");
    assert.equal(K.nachSchritt(l, st(), nachId(l, "teil1-tempo")).id, "teil1-mittel1");
    schaffe(sopran, l.filter((s) => s.id !== "ganz-mittel2"), "mittel1");
    schaffe(sopran, l.filter((s) => s.id !== "ganz-mittel2"), "mittel2");
    const m2 = nachId(l, "ganz-mittel2");
    assert.equal(K.nachSchritt(l, st(), nachId(l, "teil1-langsam")), m2);
    assert.equal(K.zuerstLangsamText(false, m2, l), "Zuerst mittel 2: Spiel diesen Schritt einmal ganz mit ▶ ab, dann geht es im Tempo weiter.");
    K.eintragen(song, sopran, m2, null, l.length);
    assert.equal(K.nachSchritt(l, st(), m2).id, "teil1-tempo");
  });
  // Vorgabe: der Hinweis wie bisher
  mit(speicher(), () => {
    const l = K.schritte(song, sopran), ganz = nachId(l, "ganz-langsam");
    assert.equal(K.zuerstLangsamText(true, ganz, l), "Zuerst langsam: Mit ★★ in diesem Schritt geht es im Tempo weiter.");
    assert.equal(K.zuerstLangsamText(true), "Zuerst langsam: Mit ★★ in diesem Schritt geht es im Tempo weiter.");
  });
});

test("Anzahl ändern: die Enden bleiben, dazwischen gleich verteilt, immer aufsteigend und verschieden in den Grenzen des Reglers", () => {
  assert.deepEqual(TP.mitAnzahl([35, 50], 3, song), [35, 43, 50]);
  assert.deepEqual(TP.mitAnzahl([35, 43, 50], 5, song), [35, 39, 43, 46, 50]);
  assert.deepEqual(TP.mitAnzahl([35, 43, 50], 2, song), [35, 50]);
  assert.deepEqual(TP.mitAnzahl([35, 50], 1, song), [50]);
  assert.deepEqual(TP.mitAnzahl([50], 2, song), [35, 50]);
  assert.deepEqual(TP.mitAnzahl([60], 3, song), [35, 48, 60]);
  assert.deepEqual(TP.mitAnzahl([25], 3, song), [25, 26, 27]);
  assert.deepEqual(TP.mitAnzahl([78, 79], 5, song), [75, 76, 77, 78, 79]);
  for (const von of [[25], [80], [25, 26], [79, 80]]) for (let n = 1; n <= 5; n++) {
    const t = TP.mitAnzahl(von, n, song);
    assert.equal(t.length, n);
    assert.ok(t.every((x, i) => Number.isInteger(x) && x >= 25 && x <= 80 && (!i || x > t[i - 1])), `${von} → ${t}`);
  }
});

test("Von einem langsamen Tempo aus: als langsamstes 70 % von ihm, am unteren Rand des Reglers rückt das schnellste hinauf", () => {
  assert.deepEqual(TP.mitAnzahl([35], 2, song), [25, 35], "nicht [34, 35]");
  assert.deepEqual(TP.mitAnzahl([34], 3, song), [25, 30, 34]);
  assert.deepEqual(TP.mitAnzahl([36], 2, song), [35, 36], "über der Vorgabe bleibt die Vorgabe das langsamste");
  assert.deepEqual(TP.mitAnzahl([30], 5, song), [25, 26, 28, 29, 30]);
  assert.deepEqual(TP.mitAnzahl([25], 2, song), [25, 26]);
  assert.deepEqual(TP.mitAnzahl([26], 5, song), [25, 26, 27, 28, 29]);
});

test("Zwei Tabs: die gemerkte Zahl der Schritte und der Tempi stammen beide aus der Liste, in der geübt wurde", () => {
  mit(speicher(), (sp) => {
    const l = K.schritte(song, sopran);
    TP.speichere(song, [35, 43, 50]);   // der andere Tab stellt um, hier läuft noch die alte Liste
    K.eintragen(song, sopran, nachId(l, "teil1-tempo"), null, l.length);
    assert.equal(K.standText(song, sopran), "1 von 31 Schritten");
    K.eintragen(song, sopran, K.anStelle(nachId(l, "teil2-tempo"), { from: 0, to: 4, von: 1, bis: 1, titel: "x" }), null, l.length);
    assert.equal(K.standText(song, sopran), "2 von 31 Schritten");
    TP.speichere(song, null);
    assert.equal(K.standText(song, sopran), "2 von 21 Schritten");
    assert.equal("nTempi" in JSON.parse(sp.getItem("vk.kurs.stille-nacht.sopran")), false);
  });
});

test("Der Hinweis nennt das nächste Tempo, in dem noch etwas offen ist", () => {
  mit(speicher(eingestellt(30, 35, 40, 50)), () => {
    const l = K.schritte(song, sopran), st = () => K.stand(song, sopran), ganz = nachId(l, "ganz-langsam");
    const text = (s = ganz) => K.zuerstLangsamText(true, s, l, st());
    schaffe(sopran, l, "mittel1");
    assert.equal(text(), "Zuerst langsam: Mit ★★ in diesem Schritt geht es mittel 2 weiter.");
    schaffe(sopran, l, "mittel2");
    assert.equal(text(), "Zuerst langsam: Mit ★★ in diesem Schritt geht es im Tempo weiter.");
    // an der Stelle eines Verweises geübt: dieselbe Antwort, obwohl der Schritt eine Kopie ist
    assert.equal(text(K.anStelle(ganz, { from: 0, to: 4, von: 1, bis: 1, titel: "x" })), "Zuerst langsam: Mit ★★ in diesem Schritt geht es im Tempo weiter.");
    schaffe(sopran, l, "tempo");
    assert.equal(text(), "Zuerst langsam: Mit ★★ in diesem Schritt geht es im Tempo weiter.");
  });
});

test("Ein Tempo verstellen: nie bis an die Nachbarn und nie über den Regler", () => {
  assert.deepEqual(TP.mitTempo([35, 43, 50], 1, 60, song), [35, 49, 50]);
  assert.deepEqual(TP.mitTempo([35, 43, 50], 1, 10, song), [35, 36, 50]);
  assert.deepEqual(TP.mitTempo([35, 50], 0, 1, song), [25, 50]);
  assert.deepEqual(TP.mitTempo([35, 50], 1, 999, song), [35, 80]);
  assert.deepEqual(TP.mitTempo([50], 0, 41.6, song), [42]);
});

test("Merken: die Vorgabe und `null` löschen den Eintrag", () => {
  mit(speicher(), (sp) => {
    TP.speichere(song, [40, 50]);
    assert.deepEqual(JSON.parse(sp.getItem(KEY)), { v: 1, tempi: [40, 50] });
    TP.speichere(song, [35, 50]);
    assert.equal(sp.getItem(KEY), null);
    TP.speichere(song, [40]);
    TP.speichere(song, null);
    assert.equal(sp.getItem(KEY), null);
  });
});

// ---------------------------------------------------------------- Medaillen
const LISTE = { stuecke: [{ id: "stille-nacht", title: "Stille Nacht, heilige Nacht", kurztitel: "Stille Nacht", year: 2026, abzeichen: "⭐", parts: [
  { id: "sopran", name: "Sopran", kind: "voice", tile: { icon: "🎤", title: "Sopran", sub: "Melodie" } },
  { id: "gitarre", name: "Gitarre", kind: "fretted", tile: { icon: "🎸", title: "Gitarre", sub: "" } }] }] };
const T0 = new Date(2026, 11, 27, 10, 0, 0);
const sopranMedaillen = (sp) => A.medaillen(A.lies(sp, A.leseStand(sp), LISTE)).filter((m) => m.bereich === "stuecke" && m.id.endsWith(".sopran") && !m.id.startsWith("lied."));
const ganzGeschafft = (art, pct) => ({ [`ganz-${art}`]: { geuebt: true, mitMikro: true, best: pct } });
const kurs = (schritte) => ({ teile: K.TEILE_STAND, aufbau: K.AUFBAU, n: 31, nTeile: 6, schritte });

test("Eine Medaille je eingestelltem Tempo, in der Reihenfolge des Lernpfads; 🐢, 🚶 und die Stimme; Bedingungen wie bei „langsam“", () => {
  const sp = speicher({ ...eingestellt(30, 40, 50), "vk.kurs.stille-nacht.sopran": kurs({ ...ganzGeschafft("langsam", 96), ...ganzGeschafft("mittel1", 85) }) });
  const ms = sopranMedaillen(sp);
  assert.deepEqual(ms.map((m) => m.id), ["langsam.stille-nacht.sopran", "mittel1.stille-nacht.sopran", "stueck.stille-nacht.sopran"]);
  assert.deepEqual(ms.map((m) => m.zeichen), ["🐢", "🚶", "🎤"]);
  assert.deepEqual(ms.map((m) => m.kurz), ["Sopran · langsam", "Sopran · mittel", "Sopran"]);
  assert.equal(ms[1].titel, "Sopran · Stille Nacht · mittel");
  assert.deepEqual(ms[1].raenge, ms[0].raenge);
  const { neu, ctx } = A.abgleichen(sp, T0, LISTE);
  assert.deepEqual(neu.map((n) => `${n.id.split(".")[0]}:${n.rang}`), ["langsam:bronze", "langsam:silber", "langsam:gold", "mittel1:bronze", "mittel1:silber"]);
  assert.deepEqual(A.meldungen(neu, ctx.stuecke), ["🏅 Sopran · Stille Nacht · langsam ist jetzt Gold: Sitzt sicher", "🏅 Sopran · Stille Nacht · mittel ist jetzt Silber: Ganzes Stück"]);
});

test("Fünf Tempi: fünf Medaillen; bei einem Tempo nur „im Tempo“; Errungenes bleibt sichtbar, Nicht-Errungenes verschwindet", () => {
  const sp = speicher({ ...eingestellt(30, 35, 40, 45, 50), "vk.kurs.stille-nacht.sopran": kurs(ganzGeschafft("mittel2", 90)) });
  assert.deepEqual(sopranMedaillen(sp).map((m) => m.kurz), ["Sopran · langsam", "Sopran · mittel 1", "Sopran · mittel 2", "Sopran · mittel 3", "Sopran"]);
  A.abgleichen(sp, T0, LISTE);
  sp.setItem(KEY, JSON.stringify({ v: 1, tempi: [50] }));
  const eins = sopranMedaillen(sp);
  assert.deepEqual(eins.map((m) => m.id), ["mittel2.stille-nacht.sopran", "stueck.stille-nacht.sopran"]);
  assert.equal(eins[0].rang, "silber");
  assert.equal(eins[0].unter, "Silber 27.12.");
  assert.deepEqual(eins[0].blase.zeilen, ["Silber „Ganzes Stück“ seit 27.12.2026"], "kein „was fehlt“ für ein Tempo, das es gerade nicht gibt");
  assert.equal(eins[0].blase.link, null);
  sp.removeItem(KEY);   // Vorgabe: langsam (nicht errungen, eingestellt), die errungene mittlere, im Tempo
  assert.deepEqual(sopranMedaillen(sp).map((m) => m.id.split(".")[0]), ["langsam", "mittel2", "stueck"]);
});

test("Ergebnisse ausgeblendeter Tempi geben keinen neuen Rang; „Zweite Stimme“ zählt nur „im Tempo“", () => {
  const sp = speicher({ "vk.kurs.stille-nacht.sopran": kurs(ganzGeschafft("mittel1", 96)), "vk.kurs.stille-nacht.gitarre": kurs(ganzGeschafft("mittel1", 96)) });
  assert.deepEqual(A.abgleichen(sp, T0, LISTE).neu, [], "Vorgabe: „mittel“ ist nicht eingestellt");
  sp.setItem(KEY, JSON.stringify({ v: 1, tempi: [30, 40, 50] }));
  const neu = A.abgleichen(sp, T0, LISTE).neu;
  assert.ok(neu.length > 0 && neu.every((n) => n.id.startsWith("mittel1.")), "keine „Zweite Stimme“ aus den mittleren");
});

// Die Wertung einer Aufnahme kann später kommen (Erkennung im Worker): werden die Tempi dazwischen umgestellt, baut die Seite die Liste
// neu (tempiNeu), und erst dann wird eingetragen – mit dem Schritt und der Länge der Liste, wie sie beim Ende der Aufnahme waren.
test("späte Wertung nach dem Umstellen der Tempi: „von n“ wie bei sofortiger Wertung", () => {
  const lauf = (spaet) => mit(speicher(), (sp) => {
    const zwei = K.schritte(song, sopran);
    K.merkeAnzahl(song, sopran, zwei.length, K.anzahlTeile(zwei));
    const eintragen = () => K.eintragen(song, sopran, zwei[1], 100, zwei.length);
    if (!spaet) eintragen();
    sp.setItem(KEY, JSON.stringify({ v: 1, tempi: [30, 40, 50] }));   // wie im Popup „Tempo“
    const drei = K.schritte(song, sopran);
    K.merkeAnzahl(song, sopran, drei.length, K.anzahlTeile(drei));
    if (spaet) eintragen();
    return [K.standText(song, sopran), drei.length, K.stand(song, sopran).schritte["teil1-langsam"].sterne];
  });
  const [text, n, sterne] = lauf(true);
  assert.deepEqual([text, n, sterne], lauf(false));
  assert.equal(text, `1 von ${n} Schritten`);
});

test("viewer.js: die Wertung nimmt Schritt und Länge der Liste vom Ende der Aufnahme, das Umstellen der Tempi hält vorher an", () => {
  const src = readFileSync(new URL("../docs/viewer/viewer.js", import.meta.url), "utf8");
  assert.match(src, /const lage = \{ schritt: V\.schritt, anzahl: V\.schritte\.length,/);
  assert.match(src, /K\.eintragen\(V\.song, V\.pfad, lage\.schritt, sm\.pct, lage\.anzahl\)/);
  // angehalten wird beides: ein laufender Durchgang und ein Start, der noch auf den Tonpuffer wartet
  assert.match(src, /function tempiNeu\(\) \{\s*if \(V\.lauf \|\| wartend\) anhalten\("Stopp \(Tempo geändert\)"\);\s*baueSchritte\(\);/);
  assert.match(src, /function anhalten\(wie\) \{ startAbbrechen\(\); stop\(wie\); \}/);
  assert.match(src, /function startAbbrechen\(\) \{\s*if \(!wartend\) return;\s*startNr\+\+; wartend = null;/);
  // ein anderer Schritt nach dem Umstellen nimmt die alte Zusammenfassung weg (waehleSchritt ohne `still`), derselbe lässt sie stehen
  assert.match(src, /waehleSchritt\(s, !!gleich, gleich \? V\.stelle : null\);/);
  assert.match(src, /if \(!still\) V\.neuNr\+\+;/);
});
