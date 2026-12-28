#!/usr/bin/env node
/* Messskript für das Layout der Seite (Konzept konzept/erledigt/layout.md, Abschnitt 5).
 *
 * Es öffnet alle Seiten – mit Popups, Schrittliste, Mikro-Check und den Übungen des Gesangstrainers – bei 390×844, dem
 * kleinen iPhone 375×667 (hochkant-klein) und 844×390 mit Touch (Chromium, `pointer: coarse`), den Lagentrainer mit laufender Frage auch bei 800×360
 * (quer-flach), und meldet
 *   - jede antippbare Fläche unter 44px Höhe (Leitlinie 3; auch die Streifen über den Notenzeilen, `canvas.streifen`; Fließtext-Links im
 *     Handbuch ausgenommen),
 *   - nebeneinanderliegende Flächen mit weniger als 8px Abstand (Segmente einer Wahl, `.seg`, und die Stellen des Griffbretts im
 *     Lagentrainer, `.griffbrett`, und der Notenkreis `.tasten.kreis` zählen als ein Bedienelement – beim Kreis wird stattdessen der Abstand der
 *     Kreisränder gemessen: mindestens 4px, bei Bildschirmen über 700px Höhe 8px),
 *   - die Werte der Stufen: Höhe von Kopf, Kopf plus Schritt-Zeile und Leiste unten, Titel einzeilig, „Start“ im Bild,
 *     Kacheln im Bild, waagrechtes Überlaufen; Startseite: „weiter üben“ in beiden Hochformaten im ersten Bild; nur bei
 *     390×844 (so legt es das Konzept fest, Stufe 4) die erste Kachelreihe des obersten Stücks im ersten Bild, wenn es kein
 *     „weiter üben“ gibt (die Abzeichen-Reihe zählt dabei mit höchstens 80px nicht mit, die Film-Karte mit höchstens
 *     135px), dessen Kacheln enden vor zwei
 *     Bildschirmhöhen, die jedes weiteren Stücks höchstens eine Bildschirmhöhe unter dem Anfang seines Blocks; bei beiden
 *     Regeln zum obersten Stück zählt der Teil „Frühere Jahre“ der Inhaltsangabe mit höchstens 80px nicht mit;
 *     Schüttelei-Karte hochkant: nichts seitlich, kein Scrollen im Rahmen, Ei-Zellen 44px hoch (Meldung, sonst).
 * Kein Teil von `node --test`: das Projekt hat kein package.json, Playwright kommt von außerhalb (tools/browser.cjs sucht es).
 *
 * Jeder Zustand bekommt einen eigenen Kontext (nichts gemerkt wie bei der ersten Öffnung; was er braucht, setzt er selbst), und
 * mehrere laufen gleichzeitig; die Ausgabe kommt trotzdem in der Reihenfolge der Liste. Ein ganzer Lauf steht am Rechner an
 * (höchstens ein schwerer Lauf gleichzeitig, tools/browser.cjs), mit --nur oder --seite nicht; mit --geaendert oder --html erst ab
 * mehr als 20 Zuständen (Zustand mal Format).
 *
 * Läuft bei einem Zustand die Wartezeit ab (FEHLER, keine Meldung zu Größe oder Abstand), wird genau er am Ende noch einmal
 * allein gemessen; gelingt das, gilt es, und am Ende steht „erst im zweiten Anlauf: …“. Meldungen werden nie wiederholt, und
 * ab dem sechsten abgelaufenen Zustand keiner mehr (dann ist es kein Ausreißer).
 *
 * Aufruf (an der Repo-Wurzel; der Server für docs/ wird selbst gestartet):
 *   node tools/layout-pruefen.cjs [--nur hochkant|hochkant-klein|quer|quer-klein|quer-flach] [--seite <Teil des Namens>]
 *   node tools/layout-pruefen.cjs --geaendert [<Basis>]    nur die Seiten, die der Diff gegen die Basis (Vorgabe main) unter
 *                        docs/ berührt – dieselbe Zuordnung wie tools/bilder.cjs --geaendert; mit --liste nur nennen
 *   node tools/layout-pruefen.cjs --html <a.html,b.html>   nur die Zustände dieser Seiten (Pfade ab docs/)
 * Playwright: NODE_PATH, sonst der Zwischenspeicher von npx. Chromium: Umgebungsvariable CHROME (Pfad; dann nur dieses),
 * sonst Playwrights eigenes, sonst /usr/bin/google-chrome, /usr/bin/chromium.
 * Rückgabewert 1, wenn eine Fläche unter 44px oder ein Abstand unter 8px gemeldet wird.
 */
const path = require("path"), os = require("os");
const { server, lade, starteChrome, sperreNehmen } = require("./browser.cjs");
const { diff, betroffen } = require("./bilder.cjs");

const WURZEL = path.resolve(__dirname, "..");
const MIN_HOEHE = 44, MIN_ABSTAND = 8;
const GLEICHZEITIG = Math.max(2, Math.min(6, Math.floor(os.cpus().length / 2)));   // wie tools/bilder.cjs
const WARTEN = 30000;   // auf die Seite; nur im Fehlerfall ausgeschöpft, der Rechner darf dabei ausgelastet sein
// Platz, den die Abzeichen-Reihe der Startseite bei der Regel „erste Kachelreihe im ersten Bild“ höchstens ausnimmt: so viel
// braucht heute die eine Reihe Medaillen samt Abstand bei 390px (abzeichen.md, E-7). Wächst sie oder bricht sie um, fällt das auf.
const ABZ_REIHE_PLATZ = 80;
// Ebenso der Block zum Einführungsfilm (Konzept Einführungsfilm, E-4, E-10): solange er steht, darf die erste Kachelreihe um
// seine Höhe tiefer liegen – höchstens um so viel, wie er am Handy heute braucht (Vorschaubild neben Titel, Zeile und der
// 44px hohen Checkbox; auf Wunsch des Besitzers seit 2026-12-23 statt einer Zeile). Wächst er, fällt das auf; die Regel ohne
// Block prüft „Startseite ohne Film-Karte“.
const FILM_KARTE_PLATZ = 135;
// Und der Teil „Frühere Jahre“ der Inhaltsangabe (Zwischenüberschrift samt Einträgen), bei der ersten Kachelreihe und bei den
// zwei Bildschirmhöhen (Entscheidung des Besitzers, 2026-12-28: alle Stücke bleiben einzeln in der Liste). Höchstens so viel,
// wie ein früheres Stück bei 390px braucht; mehr davon oder ein weiteres Stück dieses Jahres fällt auf.
const FRUEHERE_PLATZ = 80;
// ------------------------------------------------------------------ Seiten und Zustände
const SN = "/docs/viewer/?song=stille-nacht";
const klick = (sel) => async (p) => { await p.click(sel); await p.waitForTimeout(300); };
// Startseite mit gemerktem Stand: `vk.zuletzt` und sieben von fünfzehn Schritten der Sopran-Stimme (Stand-Pille auf der Kachel)
async function zuletztMerken(p) {
  await p.evaluate(() => {
    const st = { schritte: {}, teile: 2, n: 15, aufbau: 2 };
    for (let i = 0; i < 7; i++) st.schritte["x" + i] = { geuebt: true };
    localStorage.setItem("vk.kurs.stille-nacht.sopran", JSON.stringify(st));
    localStorage.setItem("vk.zuletzt", JSON.stringify({ song: "stille-nacht", part: "sopran", t: Date.now() }));
  });
}
async function startseiteMitZuletzt(p) {
  await zuletztMerken(p);
  await p.reload({ waitUntil: "load" });
  await p.waitForSelector("#weiter:not([hidden])");
  await p.waitForTimeout(300);
}
// Nach einer Aufnahme (Chrome liefert ein künstliches Mikrofon): der Kopf wächst um die Zusammenfassung, die zuletzt gespielte
// Notenzeile muss trotzdem zwischen Kopf und Leiste zu sehen sein. Tempo weit über dem Regler, damit die Prüfung rasch ist;
// `abbruch`: mitten im Stück „Stopp“ – bei einem schon geübten Schritt, damit „noch einmal“ in der Schrittzeile mitgemessen wird.
const nachAufnahme = (abbruch) => async (p) => {
  await p.evaluate(() => localStorage.setItem("vk.mikro", JSON.stringify({ geprueft: true, noise: 0.002 })));
  if (abbruch) await p.evaluate(() => localStorage.setItem("vk.kurs.stille-nacht.sopran",
    JSON.stringify({ schritte: { "ganz-langsam": { geuebt: true, mitMikro: true, sterne: 0 } } })));
  await p.click("#schrittName");
  await p.locator("#schrittListe button", { hasText: "Das ganze Stück – langsam" }).first().click();
  await p.evaluate(() => { VKV.tempo = 300; });
  await p.click("#recBtn");
  if (abbruch) await p.waitForFunction(() => VKV.lauf && VKV.pos > VKV.song.length * 0.5, null, { timeout: 30000 });
  await p.evaluate((abbruch) => { window.__gespielt = abbruch ? VKV.pos : VKV.song.length; }, abbruch);
  if (abbruch) await p.click("#recBtn");
  await p.waitForFunction(() => !VKV.lauf && !document.getElementById("zusammenfassung").hidden, null, { timeout: 60000 });
  await p.waitForTimeout(1200);   // das Rollen zur Zeile ist weich
};
// Gesangstrainer: Einstellungen sind immer eingeklappt; zum Wählen auf, Übung tippen, wieder zu (wie die Spielenden)
const uebung = (v) => async (p) => { await p.click("#wahlKopf"); await p.click(`#uebung [data-v=${v}]`); await p.click("#wahlKopf"); await p.waitForTimeout(300); };
// Stimmlage messen: Mikro-Check als erledigt vormerken, damit „Start“ gleich misst (Chrome liefert ein künstliches Mikrofon);
// das Ergebnis wird mit einer fertigen Messung gezeigt (VKG.lagenZeigen, nur für diese Prüfung)
const stimmlageLaeuft = async (p) => { await p.evaluate(() => localStorage.setItem("vk.mikro", JSON.stringify({ geprueft: true, noise: 0.002 }))); await p.click("#startBtn"); await p.waitForTimeout(1200); };
const stimmlageErgebnis = async (p) => {
  await p.evaluate(async () => {
    const { ergebnisRechnen } = await import("/docs/js/stimmlage.js");
    const ab = (a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => a + Math.sign(b - a) * i);
    VKG.lagenZeigen(ergebnisRechnen({ sprech: 47.3, unten: ab(49, 41), oben: ab(47, 66), startUnten: 49, startOben: 47 }));
  });
  await p.waitForTimeout(300);
};
// Lagentrainer: Einstellungen sind immer eingeklappt; zum Wählen auf, Aufgabe tippen, wieder zu. Eine Runde bis zum Ende spielen:
// die Antwort kommt aus VKL (der laufenden Runde der Seite), „Weiter ▶“ überspringt die Pause nach einer richtigen Antwort.
// Die Seite beginnt mit dem Startbild (E-22): „Runde starten“ beginnt Frage 1. `aufgabe(v)` wählt die Aufgabe und startet dann die Runde.
const starten = async (p) => { if (await p.isVisible("#startRundeBtn")) { await p.click("#startRundeBtn"); await p.waitForTimeout(300); } };
const aufgabe = (v) => async (p) => { await p.click("#wahlKopf"); await p.click(`#aufgabe [data-v=${v}]`); await p.click("#wahlKopf"); await p.waitForTimeout(300); await starten(p); };
async function rundeSpielen(p) {
  await starten(p);
  for (let i = 0; i < 10; i++) {
    await p.evaluate(() => {
      const f = VKL.runde.st.frage;
      if (f.art === "benennen") document.querySelector(`#tasten [data-ton="${f.ton}"]`).click();
      else for (const s of f.stellen) document.querySelector(`.stelle[data-saite="${s.saite}"][data-bund="${s.bund}"]`).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await p.click("#weiterBtn");
  }
  await p.waitForSelector("#ende:not([hidden])");
}
// Stufe 3: Lage und Töne über die Einstellungen wählen (eingeklappt am Ende), dann – wenn nicht `startbild` – die Runde starten.
// Lagen außer 0, 2, 5, 7 liegen unter „weitere Lagen“, „gemischt“ neben dem Knopf dafür.
// Stufe 7: die Antwortknöpfe wählen („kreis“ ist die Vorgabe, „tasten“ die Klaviertasten)
const antworten = (v) => async (p) => { await p.click("#wahlKopf"); await p.click(`#antworten [data-v=${v}]`); await p.click("#wahlKopf"); await p.waitForTimeout(300); };
const wahl = ({ lage, aufgabe, toene, startbild, instrument, uke }) => async (p) => {
  await p.click("#wahlKopf");
  if (instrument) await p.click(`#instrument [data-v=${instrument}]`);
  if (uke) await p.click(`#uke [data-v=${uke}]`);
  if (toene) await p.click(`#toene [data-v=${toene}]`);
  if (aufgabe) await p.click(`#aufgabe [data-v=${aufgabe}]`);
  if (lage !== undefined) {
    if ([1, 3, 4, 6, 8, 9, 10, 11, 12].includes(lage)) { if (await p.isHidden("#lageMehr")) await p.click("#mehrBtn"); await p.click(`#lageMehr [data-v='${lage}']`); }
    else await p.click(`#lage [data-v='${lage}'], #lage2 [data-v='${lage}']`);
  }
  await p.click("#wahlKopf"); await p.waitForTimeout(300);
  if (!startbild) await starten(p);
};
// Lagentrainer mit einem gemischten Stand (alle vier Zustände, ein paar Bestwerte), damit Übersicht und Karte etwas zeigen;
// `toene: "alle"` stellt auch die Einstellung um, und der Stand reicht dann bis in die weiteren Lagen (Sterne, „gemischt“)
// `instrument`: gitarre | e-bass | ukulele (Stufe 5; die Stimmung steht hier noch einmal, damit die Prüfung nicht von der Seite abschreibt)
const STIMMUNG_PRUEFEN = { gitarre: [64, 59, 55, 50, 45, 40], "e-bass": [43, 38, 33, 28], ukulele: [69, 64, 60, 67] };
async function lagenMitStand(p, { toene = "stamm", instrument = "gitarre", uke = "hoch" } = {}) {
  await p.evaluate(([toene, instrument, uke, stimmung]) => {
    const leer = stimmung, stellen = {}, zustaende = [[[1, 1], [1, 1.5], [1, 1]], [[1, 4], [1, 4.5], [1, 5]], [[0, null], [1, 2]], [[1, 1], [0, null], [0, null]]];
    let n = 0;
    for (let saite = 1; saite <= leer.length; saite++) for (let bund = 0; bund <= 15; bund++) {
      if (![0, 2, 4, 5, 7, 9, 11].includes((leer[saite - 1] + bund) % 12)) continue;
      if (++n % 5 === 0) continue;                       // jede fünfte noch nie gefragt
      stellen[`${saite}.${bund}`] = zustaende[n % 4];
    }
    const t = toene === "alle" ? "alle" : "stamm";
    const beste = { [`0.beides.${t}`]: { sterne: 3, punkte: 143 }, [`0.finden.${t}`]: { sterne: 2, punkte: 120 }, [`5.benennen.${t}`]: { sterne: 1, punkte: 99 }, [`7.beides.${t}`]: { sterne: 2, punkte: 131 },
      [`3.finden.${t}`]: { sterne: 1, punkte: 90 }, [`9.beides.${t}`]: { sterne: 3, punkte: 148 }, [`gemischt.beides.${t}`]: { sterne: 2, punkte: 125 } };
    localStorage.setItem("vk.lagen", JSON.stringify({ v: 1, instrument, uke, lage: 5, aufgabe: "beides", toene: t, klang: true, instrumente: { [instrument]: { stellen, beste } } }));
  }, [toene, instrument, uke, STIMMUNG_PRUEFEN[instrument]]);
  await p.reload({ waitUntil: "load" });
  await p.waitForSelector("#brett svg");
}
// Stufe 4: einen Stand setzen – alle Stammton-Stellen der Lagen `lagen` sitzen (bis auf `ausnahme`: zwei schnelle richtige Antworten, „geht“), dazu Bestwerte,
// Blitz-Bestwerte und Abzeichen mit Datum; die Seite wird neu geladen. Die Aufgabe steht auf „Benennen“ (die Blitzrunde fragt nur das).
async function lagenSetzen(p, { lagen = [], ausnahme = null, abzeichen = {}, blitz = {}, beste = {}, lage = 0, toene = "stamm", instrument = "gitarre", uke = "hoch" } = {}) {
  await p.evaluate(([lagen, ausnahme, abzeichen, blitz, beste, lage, toene, instrument, uke, stimmung]) => {
    const inLage = (l, bund) => { const von = Math.max(1, l); return (l === 0 && bund === 0) || (bund >= von && bund <= von + 3); };
    const stellen = {};
    for (let saite = 1; saite <= stimmung.length; saite++) for (let bund = 0; bund <= 15; bund++) {
      if (!lagen.some((l) => inLage(l, bund)) || ![0, 2, 4, 5, 7, 9, 11].includes((stimmung[saite - 1] + bund) % 12)) continue;
      stellen[`${saite}.${bund}`] = [[1, 1], [1, 1.2], [1, 1]];
    }
    if (ausnahme) stellen[ausnahme] = [[1, 1], [1, 1]];
    localStorage.setItem("vk.lagen", JSON.stringify({ v: 1, instrument, uke, lage, aufgabe: "benennen", toene, klang: false, instrumente: { [instrument]: { stellen, beste, blitz, abzeichen } } }));
  }, [lagen, ausnahme, abzeichen, blitz, beste, lage, toene, instrument, uke, STIMMUNG_PRUEFEN[instrument]]);
  await p.reload({ waitUntil: "load" });
  await p.waitForSelector("#brett svg");
  await p.waitForTimeout(300);
}
// Blitzrunde: starten, `richtig` Antworten richtig geben, dann `falsch` falsche (die Rückmeldung bleibt stehen), `vorspulen` Sekunden der Uhr vorspulen
const blitzAntwort = (p, falsch) => p.evaluate((falsch) => { const f = VKL.runde.st.frage; document.querySelector(`#tasten [data-ton="${falsch ? [0, 2, 4, 5, 7, 9, 11].find((k) => k !== f.ton) : f.ton}"]`).click(); }, falsch);
const blitzSpielen = ({ richtig = 0, falsch = 0, vorspulen = 0, ende = false } = {}) => async (p) => {
  await p.click("#blitzBtn"); await p.waitForTimeout(250);
  for (let i = 0; i < richtig; i++) { await blitzAntwort(p, false); await p.waitForTimeout(330); }
  if (vorspulen) { await p.evaluate((s) => { VKL.runde.uhr.summe += s * 1000; }, vorspulen); await p.waitForTimeout(250); }
  for (let i = 0; i < falsch; i++) { await blitzAntwort(p, true); await p.waitForTimeout(i + 1 < falsch ? 1350 : 150); }
  if (ende) { await p.evaluate(() => { VKL.runde.uhr.summe += 70000; }); await p.waitForSelector("#ende:not([hidden])"); await p.waitForTimeout(300); }
};
// Ein Abzeichen frisch erreichen: bis auf eine Stelle sitzt die 0. Lage (Stammtöne); Runden spielen, bis die Seite das neue Abzeichen meldet
async function abzeichenFrisch(p) {
  await lagenSetzen(p, { lagen: [0], ausnahme: "6.0", lage: 0 });
  for (let versuch = 0; versuch < 10; versuch++) {
    if (await p.isVisible("#startRundeBtn")) await p.click("#startRundeBtn"); else await p.click("#nochmalBtn");
    await p.waitForTimeout(150);
    for (let i = 0; i < 10; i++) { await blitzAntwort(p, false); await p.click("#weiterBtn"); }
    await p.waitForSelector("#ende:not([hidden])"); await p.waitForTimeout(300);
    if (await p.isVisible("#eAbz")) return;
  }
}
// Abzeichen (Stufe 1): ein Stand mit Rängen in Gesang, Lagen und Stimmgerät; die Seite wird neu geladen
async function abzeichenStand(p) {
  await p.evaluate(() => {
    const stellen = {}, stimmung = [64, 59, 55, 50, 45, 40];
    for (let saite = 1; saite <= 6; saite++) for (let bund = 0; bund <= 3; bund++) if ([0, 2, 4, 5, 7, 9, 11].includes((stimmung[saite - 1] + bund) % 12)) stellen[`${saite}.${bund}`] = [[1, 1], [1, 1.2], [1, 1]];
    localStorage.setItem("vk.lagen", JSON.stringify({ v: 1, instrument: "gitarre", uke: "hoch", lage: 0, aufgabe: "benennen", toene: "stamm", klang: false,
      instrumente: { gitarre: { stellen, beste: {}, blitz: {}, abzeichen: { "lage0.stamm": "2026-12-21" } }, ukulele: { stellen: { "1.0": [[1, 1]] }, beste: {}, blitz: {}, abzeichen: {} } } }));
    localStorage.setItem("vk.gesang.punkte", JSON.stringify({ "sequenz:ganzton:alt": 90, "sequenz:drei:alt": 85, "sequenz:fuenf:alt": 82, "sequenz:dreiklang:alt": 83 }));
    localStorage.setItem("vk.gesang.stimmlage", JSON.stringify({ lo: 41, hi: 64, sprech: 47, datum: "2026-12-20" }));
    localStorage.setItem("vk.abzeichen", JSON.stringify({ v: 1, erreicht: { "stimmen.gitarre": { gold: "2026-12-22T09:00:00" } }, stimmen: { gitarre: "2026-12-22T09:00:00", "uke-high": "2026-12-22T09:00:00" }, gesehen: "2026-12-21T10:00:00" }));
    localStorage.setItem("vk.zuletzt", JSON.stringify({ song: "stille-nacht", part: "sopran", t: Date.now() }));
  });
  await p.reload({ waitUntil: "load" });
  await p.waitForTimeout(500);
}
// Beides: gemerkter Lernpfad (Stand-Pille auf der Kachel, das Lied in der Liste der Abzeichen) und die Abzeichen – der höchste Fall
const abzeichenMitKurs = async (p) => { await zuletztMerken(p); await abzeichenStand(p); };
// Liste der Abzeichen: ohne Stand hat sie kein Raster, erst der gesetzte Stand bringt es
const abzeichenRaster = async (p) => { await abzeichenMitKurs(p); await p.waitForSelector(".abz-raster"); };
const handbuch = ["index", "ueben", "lernpfad", "rueckmeldung", "mikrofon", "gesang", "lagen", "lesen", "pedal", "einstellungen"];
// gemerkte Messung (Stufe 2): „Meine“ in der Wahl, das letzte Ergebnis unter der Kurve
const messungGemerkt = async (p) => { await p.evaluate(() => localStorage.setItem("vk.gesang.stimmlage", JSON.stringify({ lo: 41, hi: 64, sprech: 47, datum: "2026-12-21" }))); await p.reload({ waitUntil: "load" }); await p.waitForSelector("#startBtn"); await p.waitForTimeout(400); };
const meineWaehlen = async (p) => { await messungGemerkt(p); await p.click("#wahlKopf"); await p.click("#lage [data-v=meine]"); await p.waitForTimeout(300); };
// Notenlesetrainer (docs/lesen/, Konzept notenlesen.md, Abschnitt 3): die Seite beginnt mit dem Startbild; `VKN` (die Seite selbst) setzt ein Set, hält die Uhr an und
// spult sie von Hand vor, damit jeder Zustand gleich aussieht. Das Set „gemischt · alle drei“ ist das größte (drei Reihen Antworten, höchste Bahn).
const lesenSatz = (satz) => (p) => p.evaluate((x) => VKN.setze(x), satz);
const lesenLauf = (satz, vorspulen = 3.5) => async (p) => {
  if (satz) await lesenSatz(satz)(p);
  await p.click("#startBtn"); await p.evaluate(() => VKN.halteUhr()); await p.evaluate((v) => VKN.spule(v), vorspulen); await p.waitForTimeout(250);
};
const lesenFalsch = (satz) => async (p) => {
  await lesenLauf(satz, 20)(p);
  await p.evaluate(() => { const n = VKN.vorderste(), alle = [...document.querySelectorAll("#tasten button")].map((b) => b.dataset.name); VKN.antworte(alle.find((x) => x !== n.antwort)); });
  await p.waitForTimeout(250);
};
const lesenEnde = (satz, fehler = 3) => async (p) => {   // 20 Noten, jede dritte falsch (nach dem Fehler der richtige Knopf), schnell beantwortet
  if (satz) await lesenSatz(satz)(p);
  await p.evaluate(() => { let z = 7; VKN.runde.zufall = () => { z = (z * 16807) % 2147483647; return (z - 1) / 2147483646; }; });   // fester Zufall: jeder Lauf zieht dieselben Noten
  await lesenLauf(null, 1)(p);
  for (let i = 0; i < 40; i++) {
    if (await p.evaluate(() => VKN.runde.phase) === "ende") break;
    await p.evaluate(([i, f]) => {
      const r = VKN.runde, n = VKN.vorderste(); if (!n) return;
      if (r.phase === "falsch") return VKN.antworte(n.antwort);
      VKN.spule(r.z.vorn > 4 ? r.z.vorn - 3.5 : 0.2);
      const alle = [...document.querySelectorAll("#tasten button")].map((b) => b.dataset.name);
      VKN.antworte(f > 0 && r.z.beantwortet % f === 1 ? alle.find((x) => x !== n.antwort) : n.antwort);
    }, [i, fehler]);
  }
  await p.waitForSelector("#ende:not([hidden])"); await p.waitForTimeout(300);
};
// Challenge (Stufe 3, Abschnitt 5): fester Zufall, Uhr angehalten, Noten von Hand benannt; der Fehler-Satz, „accel.“, die Pause und das Ende („Fine.“) lassen sich so gleich ansehen
const challengeLauf = (satz, vorspulen = 2.5) => async (p) => {
  if (satz) await lesenSatz(satz)(p);
  await p.evaluate(() => { let z = 7; VKN.runde.zufall = () => { z = (z * 16807) % 2147483647; return (z - 1) / 2147483646; }; });
  await p.click("#challengeBtn"); await p.evaluate(() => VKN.halteUhr()); await p.evaluate((v) => VKN.spule(v), vorspulen); await p.waitForTimeout(250);
};
const challengeRichtig = (k) => (p) => p.evaluate((k) => { for (let i = 0; i < k; i++) { while (VKN.runde.z.vorn > 4) VKN.spule(0.05); VKN.antworte(VKN.vorderste().antwort); } }, k);
const challengeAccel = (satz) => async (p) => { await challengeLauf(satz)(p); await challengeRichtig(10)(p); await p.waitForTimeout(200); };   // „accel.“ steht 1,8 s
const challengePause = (satz) => async (p) => { await challengeLauf(satz)(p); await challengeRichtig(4)(p); await p.click("#pauseBtn"); await p.waitForTimeout(250); };
const challengeFehler = (satz) => async (p) => {
  await challengeLauf(satz)(p); await challengeRichtig(3)(p);
  await p.evaluate(() => { while (VKN.runde.z.vorn > 4) VKN.spule(0.05); VKN.spule(1.5); const n = VKN.vorderste(), alle = [...document.querySelectorAll("#tasten button")].map((b) => b.dataset.name); VKN.antworte(alle.find((x) => x !== n.antwort)); });
  await p.waitForTimeout(150);
};
const challengeFine = (satz, richtige = 21) => async (p) => { await challengeLauf(satz)(p); await challengeRichtig(richtige)(p); await p.evaluate(() => VKN.spule(60)); await p.waitForSelector("#fine:not([hidden])"); await p.waitForTimeout(300); };
// ein Stand, in dem alle vier Bereiche offen sind (Bronze in Kern, + darüber und + darunter), und das größte Set gewählt
const lesenOffen = async (p) => {
  await p.evaluate(() => localStorage.setItem("vk.lesen", JSON.stringify({ v: 1, bereich: "alle", klang: false, saetze: {
    "ohne.kern": { beste: 18, tempo: 60, runden: 4, raenge: { bronze: "2026-12-20T10:00:00", silber: "2026-12-21T10:00:00" } },
    "ohne.darueber": { beste: 13, tempo: null, runden: 2, raenge: { bronze: "2026-12-21T11:00:00" } },
    "ohne.darunter": { beste: 12, tempo: null, runden: 1, raenge: { bronze: "2026-12-22T09:00:00" } } } })));
  await p.reload({ waitUntil: "load" }); await p.waitForSelector("#startBtn"); await p.waitForTimeout(300);
};

// Stufe 4: ein gemischter Stand (Ränge in vier Sets, ein offenes Set ohne Rang, Bestwerte der Challenge); die Seite wird neu geladen. Ohne Eintrag in `vk.abzeichen`: die Seite trägt die Ränge selbst nach (Stufe 1 bis 3)
const LESEN_STAND = { v: 2, bereich: "kern", vorzeichen: "ohne", klang: false, saetze: {
  "ohne.kern": { beste: 19, tempo: 80, runden: 4, raenge: { bronze: "2026-12-20T10:00:00", silber: "2026-12-21T10:00:00", gold: "2026-12-22T09:00:00" }, challenge: { noten: 37, npm: 50, datum: "2026-12-22T09:30:00" } },
  "kreuz.kern": { beste: 17, tempo: null, runden: 3, raenge: { bronze: "2026-12-21T11:00:00", silber: "2026-12-22T11:00:00" }, challenge: { noten: 12, npm: 30, datum: "2026-12-22T11:30:00" } },
  "b.kern": { beste: 13, tempo: null, runden: 1, raenge: { bronze: "2026-12-21T12:00:00" } },
  "ohne.darueber": { beste: 9, tempo: null, runden: 2, raenge: {} } } };
const lesenGemerkt = async (p) => { await p.evaluate((j) => localStorage.setItem("vk.lesen", JSON.stringify(j)), LESEN_STAND); await p.reload({ waitUntil: "load" }); await p.waitForSelector("#startBtn"); await p.waitForTimeout(300); };
// Stufe 5 (Stand und Karte): derselbe Stand, dazu Antworten je Note (sitzt, geht, unsicher; der Rest bleibt „neu“); die Seite wird neu geladen
const LESEN_NOTEN = (() => {
  const r = ["c'", "d'", "e'", "f'", "g'", "a'", "h'", "c''", "d''", "e''", "f''", "g''", "a''", "h''", "c'''", "cis'", "fis'", "gis'", "ais'", "cis''", "fis''", "b'", "es'", "as'", "b''", "es''"];
  const o = {};
  r.forEach((id, i) => { o[id] = i % 4 === 0 ? [[1, 1.4], [1, 1.2], [1, 1.6]] : i % 4 === 1 ? [[0, null], [1, 2.8], [1, 3.1]] : i % 4 === 2 ? [[1, 2.5], [0, null], [0, null]] : [[1, 1.1]]; });
  return o;
})();
const lesenMitNoten = async (p) => { await p.evaluate(([j, n]) => localStorage.setItem("vk.lesen", JSON.stringify({ ...j, v: 3, noten: n })), [LESEN_STAND, LESEN_NOTEN]); await p.reload({ waitUntil: "load" }); await p.waitForSelector("#startBtn"); await p.waitForTimeout(300); };
const lesenKarte = async (p) => { await lesenMitNoten(p); await p.click("#karteBtn"); await p.waitForSelector("#karteAnsicht:not([hidden])"); await p.waitForTimeout(400); };
const lesenKarteLeer = async (p) => { await p.click("#karteBtn"); await p.waitForSelector("#karteAnsicht:not([hidden])"); await p.waitForTimeout(400); };
const lesenRueckfrage = async (p) => { await lesenMitNoten(p); await p.click("#wahlKopf"); await p.click("#resetBtn"); await p.waitForTimeout(300); };
// Stufe 6 (Bassschlüssel): derselbe gemischte Stand auch im Bass (dort mit Antworten je Note), der Bass gewählt; `lesenOffenBass`: alle vier Bereiche im Bass offen, „alle drei“ gewählt
const BASS_NOTEN = (() => {
  const r = ["c", "d", "e", "f", "g", "a", "h", "c'", "C", "D", "E", "F", "G", "A", "H", "d'", "f'", "a'", "c''", "cis", "fis", "gis", "Cis", "b", "es", "as", "Es"];
  const o = {};
  r.forEach((id, i) => { o[id] = i % 4 === 0 ? [[1, 1.4], [1, 1.2], [1, 1.6]] : i % 4 === 1 ? [[0, null], [1, 2.8], [1, 3.1]] : i % 4 === 2 ? [[1, 2.5], [0, null], [0, null]] : [[1, 1.1]]; });
  return o;
})();
const bassStand = (j, n) => ({ ...j, v: 4, schluessel: "bass", bass: { saetze: j.saetze, noten: n } });
const lesenBassStand = async (p, stand) => { await p.evaluate((j) => localStorage.setItem("vk.lesen", JSON.stringify(j)), stand); await p.reload({ waitUntil: "load" }); await p.waitForSelector("#startBtn"); await p.waitForTimeout(300); };
const lesenBass = (satz) => (p) => lesenSatz({ vorzeichen: "ohne", bereich: "kern", ...satz, schluessel: "bass" })(p);
const lesenOffenBass = (p) => lesenBassStand(p, { v: 4, schluessel: "bass", bereich: "alle", klang: false, saetze: {}, bass: { saetze: {
  "ohne.kern": { beste: 18, tempo: 60, runden: 4, raenge: { bronze: "2026-12-20T10:00:00", silber: "2026-12-21T10:00:00" } },
  "ohne.darueber": { beste: 13, tempo: null, runden: 2, raenge: { bronze: "2026-12-21T11:00:00" } },
  "ohne.darunter": { beste: 12, tempo: null, runden: 1, raenge: { bronze: "2026-12-22T09:00:00" } } }, noten: {} } });
const bassAlle = { vorzeichen: "gemischt", bereich: "alle" };
const lesenBassGemerkt = (p) => lesenBassStand(p, bassStand(LESEN_STAND, BASS_NOTEN));
const lesenBassKarte = async (p) => { await lesenBassGemerkt(p); await p.click("#karteBtn"); await p.waitForSelector("#karteAnsicht:not([hidden])"); await p.waitForTimeout(400); };
// Liste und Startseite mit Medaillen in beiden Schlüsseln
async function lesenStandAbzBass(p) {
  await p.evaluate((j) => { localStorage.clear(); localStorage.setItem("vk.lesen", JSON.stringify(j)); }, bassStand(LESEN_STAND, {}));
}
// Liste und Startseite: der Stand im Speicher der jeweiligen Seite (`alle`: auch drei Sets mit Bronze, damit viele Felder offen sind)
async function lesenStandAbz(p, alle = false) {
  await p.evaluate(([j, alle]) => {
    localStorage.clear();   // nur dieser Stand: nichts von den Seiten davor
    if (alle) for (const v of ["ohne", "kreuz", "b", "gemischt"]) for (const b of ["kern", "darueber", "darunter"]) j.saetze[`${v}.${b}`] = { beste: 13, tempo: null, runden: 1, raenge: { bronze: "2026-12-21T12:00:00" } };
    localStorage.setItem("vk.lesen", JSON.stringify(j));
  }, [LESEN_STAND, alle]);
}

const SEITEN = [
  { name: "Startseite", url: "/docs/", warte: "#filmkarte:not([hidden])", lagentrainerBlock: true },   // dazu: der Block „Lagentrainer“ hat drei Knöpfe (Stufe 5)
  { name: "Startseite ohne Film-Karte", url: "/docs/", warte: ".tile", vorher: async (p) => { await p.evaluate(() => localStorage.setItem("vk.film", "aus")); await p.reload({ waitUntil: "load" }); await p.waitForSelector("#filmkarte", { state: "hidden" }); await p.waitForTimeout(300); await p.evaluate(() => localStorage.removeItem("vk.film")); } },
  { name: "Startseite mit „weiter üben“", url: "/docs/", warte: ".tile", vorher: startseiteMitZuletzt },
  { name: "Startseite mit Abzeichen-Reihe und „weiter üben“", url: "/docs/", warte: ".tile", vorher: abzeichenMitKurs },
  { name: "Startseite mit Abzeichen-Reihe · Sprechblase", url: "/docs/", warte: ".tile", vorher: async (p) => { await abzeichenMitKurs(p); await p.click(".abz-reihe-liste .medaille"); await p.waitForTimeout(250); } },
  { name: "Abzeichen", url: "/docs/abzeichen/", warte: ".abz-weitere", vorher: abzeichenRaster },
  { name: "Abzeichen · Sprechblase", url: "/docs/abzeichen/", warte: ".abz-weitere", vorher: async (p) => { await abzeichenRaster(p); await p.click(".abz-gruppe .medaille"); await p.waitForTimeout(250); } },
  { name: "Abzeichen ohne Stand", url: "/docs/abzeichen/", warte: ".abz-weitere" },
  { name: "Lagen · Abzeichen mit Medaillen (Stand)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: async (p) => { await abzeichenStand(p); await p.click("#zuLagen"); await p.click("#zuAbzeichen"); await p.waitForTimeout(300); } },
  { name: "Stimmgerät · Meldung „Gestimmt“", url: "/docs/stimmen/?instrument=gitarre", warte: "#saiten button", vorher: async (p) => { await p.evaluate(() => { const m = document.getElementById("abzMeldung"); m.textContent = "🏅 Neues Abzeichen: Gestimmt – Gold"; m.hidden = false; }); await p.waitForTimeout(200); } },
  { name: "Übung sopran", url: `${SN}&part=sopran`, warte: "#pages svg", zeilen: true },
  { name: "Übung sopran · Schrittliste", url: `${SN}&part=sopran`, warte: "#pages svg", vorher: klick("#schrittName") },
  { name: "Übung sopran · Popup Tempo", url: `${SN}&part=sopran`, warte: "#pages svg", vorher: klick("#tempoBtn") },
  { name: "Übung sopran · Popup Tempo, fünf Tempi", url: `${SN}&part=sopran`, warte: "#pages svg", vorher: async (p) => { await klick("#tempoBtn")(p); await klick("#pop .seg button[data-n='5']")(p); } },
  { name: "Übung sopran · Popup Schleife", url: `${SN}&part=sopran`, warte: "#pages svg", vorher: klick("#loopBtn") },
  { name: "Übung sopran · Popup Spuren", url: `${SN}&part=sopran`, warte: "#pages svg", vorher: klick("#spurenBtn") },
  { name: "Übung sopran · Popup Mehr", url: `${SN}&part=sopran`, warte: "#pages svg", vorher: klick("#mehrBtn") },
  { name: "Übung sopran · Mikro-Check Schritt 1", url: `${SN}&part=sopran`, warte: "#pages svg", vorher: klick("#ampel") },
  { name: "Übung sopran · Mikro-Check Schritt 2", url: `${SN}&part=sopran`, warte: "#pages svg",
    vorher: async (p) => { await p.click("#ampel"); await p.click("dialog.mc [data-a=ein]"); await p.waitForSelector("dialog.mc [data-a=weiter]"); await p.waitForTimeout(500); } },
  { name: "Übung sopran · nach der Aufnahme", url: `${SN}&part=sopran`, warte: "#pages svg", vorher: nachAufnahme(false), nachAufnahme: true },
  { name: "Übung sopran · nach der Aufnahme, mittendrin gestoppt", url: `${SN}&part=sopran`, warte: "#pages svg", vorher: nachAufnahme(true), nachAufnahme: true },
  { name: "Übung sopran · Rechner ausgelastet", url: `${SN}&part=sopran&laststufe=2`, warte: "#pages svg", zeilen: true },
  { name: "Übung gitarre", url: `${SN}&part=gitarre`, warte: "#pages svg" },
  { name: "Übung schuettelei", url: `${SN}&part=schuettelei`, warte: "#pages iframe", schuettelei: true },
  { name: "Übung ohne Stimme", url: SN, warte: "#pages svg" },
  { name: "Übung ohne Stimme · Popup Mehr", url: SN, warte: "#pages svg", vorher: klick("#mehrBtn") },
  { name: "Gesang Zufall", url: "/docs/gesang/", warte: "#startBtn", gesang: true },
  { name: "Gesang Zufall · Rechner ausgelastet", url: "/docs/gesang/?laststufe=2", warte: "#startBtn", gesang: true },
  { name: "Gesang Sequenz", url: "/docs/gesang/", warte: "#startBtn", gesang: true, vorher: uebung("sequenz") },
  { name: "Gesang Lied", url: "/docs/gesang/", warte: "#startBtn", gesang: true, vorher: uebung("lied") },
  { name: "Gesang Lied (von der Übungsseite, Teil)", url: "/docs/gesang/?song=stille-nacht&part=alt1&von=7&bis=9", warte: "#startBtn", gesang: true },
  { name: "Gesang Zufall · Einstellungen offen", url: "/docs/gesang/", warte: "#startBtn", gesang: true, vorher: klick("#wahlKopf") },
  { name: "Gesang Lied · Einstellungen offen", url: "/docs/gesang/?song=stille-nacht&part=sopran", warte: "#startBtn", gesang: true, vorher: klick("#wahlKopf") },
  { name: "Gesang Stimmlage (über die Einstellungen)", url: "/docs/gesang/", warte: "#startBtn", gesang: true, vorher: uebung("stimmlage") },
  { name: "Gesang Stimmlage (von der Startseite)", url: "/docs/gesang/?uebung=stimmlage", warte: "#startBtn", gesang: true },
  { name: "Gesang Stimmlage · Zählen läuft", url: "/docs/gesang/?uebung=stimmlage", warte: "#startBtn", gesang: true, vorher: stimmlageLaeuft },
  { name: "Gesang Stimmlage · Ergebnis", url: "/docs/gesang/?uebung=stimmlage", warte: "#startBtn", gesang: true, vorher: stimmlageErgebnis },
  { name: "Gesang Stimmlage · Einstellungen offen", url: "/docs/gesang/?uebung=stimmlage", warte: "#startBtn", gesang: true, vorher: klick("#wahlKopf") },
  { name: "Gesang Stimmlage · letzte Messung gemerkt", url: "/docs/gesang/?uebung=stimmlage", warte: "#startBtn", gesang: true, vorher: messungGemerkt },
  { name: "Gesang Zufall · Meine (Einstellungen offen)", url: "/docs/gesang/", warte: "#startBtn", gesang: true, vorher: meineWaehlen },
  { name: "Gesang Frei singen", url: "/docs/gesang/", warte: "#startBtn", gesang: true, vorher: uebung("frei") },
  { name: "Gesang · So funktioniert's offen", url: "/docs/gesang/", warte: "#startBtn", gesang: true, vorher: klick("details.leise summary") },
  { name: "Lagen Finden", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: aufgabe("finden") },
  { name: "Lagen Benennen", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: aufgabe("benennen") },
  { name: "Lagen Benennen · falsche Antwort", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await aufgabe("benennen")(p); await p.evaluate(() => [...document.querySelectorAll("#tasten button")].find((b) => +b.dataset.ton !== VKL.runde.st.frage.ton).click()); await p.waitForTimeout(200); } },
  { name: "Lagen Finden · Fehltipp und „Zeig’s mir“", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await aufgabe("finden")(p); await p.evaluate(() => { const f = VKL.runde.st.frage; const s = [...document.querySelectorAll(".stelle.tipp")].find((g) => !f.stellen.some((x) => x.saite === +g.dataset.saite && x.bund === +g.dataset.bund)); s.dispatchEvent(new MouseEvent("click", { bubbles: true })); }); await p.click("#zeigBtn"); await p.waitForTimeout(200); } },
  { name: "Lagen · Einstellungen offen", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: klick("#wahlKopf") },
  { name: "Lagen Startbild 7. Lage (Einstellungen)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: async (p) => { await p.click("#wahlKopf"); await p.click("#lage [data-v='7']"); await p.click("#wahlKopf"); await p.waitForTimeout(300); } },
  { name: "Lagen Rundenende (Benennen)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: async (p) => { await aufgabe("benennen")(p); await rundeSpielen(p); } },
  { name: "Lagen Rundenende (beides, mit Fehlern)", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { // jede dritte Frage falsch beantworten: das Ende zeigt „das noch nicht“ mit Stellen am Griffbrett
      await starten(p);
      for (let i = 0; i < 10; i++) {
        await p.evaluate((i) => {
          const f = VKL.runde.st.frage, falsch = i % 3 === 0;
          if (f.art === "benennen") document.querySelector(`#tasten [data-ton="${falsch ? [0, 2, 4, 5, 7, 9, 11].find((k) => k !== f.ton) : f.ton}"]`).click();
          else { const klick = (g) => g.dispatchEvent(new MouseEvent("click", { bubbles: true })), alle = [...document.querySelectorAll(".stelle.tipp")];
            if (falsch) klick(alle.find((g) => !f.stellen.some((x) => x.saite === +g.dataset.saite && x.bund === +g.dataset.bund)));
            for (const s of f.stellen) klick(alle.find((g) => +g.dataset.saite === s.saite && +g.dataset.bund === s.bund)); }
        }, i);
        await p.click("#weiterBtn");
      }
      await p.waitForSelector("#ende:not([hidden])"); } },
  { name: "Lagen Startbild", url: "/docs/lagen/", warte: "#brett svg", lagen: true },
  { name: "Lagen Startbild · Merkhilfe offen (0. Lage)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, merkhilfeOffen: true, vorher: klick("#merkhilfeKopf") },
  { name: "Lagen Startbild · Merkhilfe offen (V. Lage)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, merkhilfeOffen: true,
    vorher: async (p) => { await p.click("#wahlKopf"); await p.click("#lage [data-v='5']"); await p.click("#wahlKopf"); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lagen Startbild · 7. Lage über eine Kachel", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await p.click("#zuLagen"); await p.click("#kacheln [data-lage='7']"); await p.waitForTimeout(300); } },
  { name: "Lagen Rundenende · Merkhilfe offen", url: "/docs/lagen/", warte: "#brett svg", lagen: true, merkhilfeOffen: true,
    vorher: async (p) => { await aufgabe("benennen")(p); await rundeSpielen(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lagen Rundenende · Merkhilfe offen (7. Lage)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, merkhilfeOffen: true,
    vorher: async (p) => { await p.click("#wahlKopf"); await p.click("#lage [data-v='7']"); await p.click("#wahlKopf"); await aufgabe("benennen")(p); await rundeSpielen(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lagen · Übersicht", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: async (p) => { await lagenMitStand(p); await p.click("#zuLagen"); await p.waitForTimeout(300); } },
  { name: "Lagen · Übersicht ohne Stand", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: klick("#zuLagen") },
  { name: "Lagen · Mein Griffbrett", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: async (p) => { await lagenMitStand(p); await p.click("#zuKarte"); await p.waitForTimeout(300); } },
  { name: "Lagen · Mein Griffbrett ohne Stand", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: klick("#zuKarte") },
  { name: "Lagen · Stand zurücksetzen (Rückfrage)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: async (p) => { await p.click("#wahlKopf"); await p.click("#resetBtn"); await p.waitForTimeout(300); } },
  // Stufe 3: alle Töne, alle Lagen
  { name: "Lagen · Einstellungen offen, weitere Lagen offen, alle zwölf Töne", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await p.click("#wahlKopf"); await p.click("#mehrBtn"); await p.click("#toene [data-v=alle]"); await p.waitForTimeout(300); } },
  { name: "Lagen Benennen · alle zwölf Töne (12 Knöpfe)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: wahl({ aufgabe: "benennen", toene: "alle" }) },
  { name: "Lagen Benennen · alle zwölf Töne · XII. Lage", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: wahl({ aufgabe: "benennen", toene: "alle", lage: 12 }) },
  { name: "Lagen Benennen · alle zwölf Töne · falsche Antwort", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await wahl({ aufgabe: "benennen", toene: "alle", lage: 4 })(p); await p.evaluate(() => [...document.querySelectorAll("#tasten button")].find((b) => +b.dataset.ton !== VKL.runde.st.frage.ton).click()); await p.waitForTimeout(200); } },
  { name: "Lagen Finden · alle zwölf Töne · XII. Lage", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: wahl({ aufgabe: "finden", toene: "alle", lage: 12 }) },
  { name: "Lagen Rundenende · alle zwölf Töne (Benennen)", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await wahl({ aufgabe: "benennen", toene: "alle", lage: 8, startbild: true })(p); await rundeSpielen(p); } },
  { name: "Lagen Startbild · XII. Lage (über „weitere Lagen“)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: wahl({ lage: 12, startbild: true }) },
  { name: "Lagen Startbild · gemischt ohne Stern", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: wahl({ lage: "gemischt", startbild: true }) },
  { name: "Lagen Startbild · gemischt mit Sternen", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await lagenMitStand(p); await wahl({ lage: "gemischt", startbild: true })(p); } },
  { name: "Lagen gemischt · Frage", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await lagenMitStand(p); await wahl({ lage: "gemischt", aufgabe: "benennen", toene: "alle" })(p); } },
  { name: "Lagen gemischt · Rundenende", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await lagenMitStand(p); await wahl({ lage: "gemischt", aufgabe: "benennen", startbild: true })(p); await rundeSpielen(p); } },
  { name: "Lagen Startbild · Merkhilfe offen (III. Lage)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, merkhilfeOffen: true,
    vorher: async (p) => { await wahl({ lage: 3, startbild: true })(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lagen Startbild · Merkhilfe offen (gemischt)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, merkhilfeOffen: true, merkBrett: false,
    vorher: async (p) => { await wahl({ lage: "gemischt", startbild: true })(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lagen · Übersicht mit allen Lagen und Stand", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: async (p) => { await lagenMitStand(p, { toene: "alle" }); await p.click("#zuLagen"); await p.waitForTimeout(300); } },
  { name: "Lagen · Mein Griffbrett · alle zwölf Töne (von 96)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: async (p) => { await lagenMitStand(p, { toene: "alle" }); await p.click("#zuKarte"); await p.waitForTimeout(300); } },
  { name: "Lagen · Rundenende mit Stand", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: async (p) => { await lagenMitStand(p); await aufgabe("benennen")(p); await rundeSpielen(p); } },
  // Stufe 4: Blitzrunde und Abzeichen
  { name: "Lagen Startbild mit Blitzrunden-Knopf (Bestwert)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, blitzKnopf: true, blitzUhr: false,
    vorher: (p) => lagenSetzen(p, { blitz: { "0.stamm": 12 } }) },
  { name: "Lagen Startbild mit Blitzrunden-Knopf (noch kein Bestwert)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, blitzKnopf: true, blitzUhr: false },
  { name: "Lagen Startbild gemischt: keine Blitzrunde", url: "/docs/lagen/", warte: "#brett svg", lagen: true, blitzKnopf: false, blitzUhr: false,
    vorher: async (p) => { await lagenMitStand(p); await wahl({ lage: "gemischt", startbild: true })(p); } },
  { name: "Lagen Blitzrunde läuft (Uhr)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, blitzUhr: true,
    vorher: async (p) => { await lagenSetzen(p, { blitz: { "0.stamm": 12 } }); await blitzSpielen({ richtig: 3, vorspulen: 22 })(p); } },
  { name: "Lagen Blitzrunde · Fehler (3 Sekunden Strafe)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, blitzUhr: true,
    vorher: async (p) => { await lagenSetzen(p, { blitz: { "0.stamm": 12 } }); await blitzSpielen({ richtig: 2, falsch: 1, vorspulen: 5 })(p); } },
  { name: "Lagen Blitzrunde · alle zwölf Töne (12 Knöpfe)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, blitzUhr: true,
    vorher: async (p) => { await lagenSetzen(p, { toene: "alle", lage: 12 }); await blitzSpielen({ richtig: 1 })(p); } },
  { name: "Lagen Blitzrunde · letzte 10 Sekunden", url: "/docs/lagen/", warte: "#brett svg", lagen: true, blitzUhr: true,
    vorher: async (p) => { await lagenSetzen(p); await blitzSpielen({ richtig: 2, vorspulen: 52 })(p); } },
  // Ohne Abkürzung über die Uhr: nach einem Fehler steht die Uhr nur für die Rückmeldung, danach sinkt die Restzeit weiter (Meldung, wenn nicht)
  { name: "Lagen Blitzrunde · Uhr läuft nach einem Fehler weiter", url: "/docs/lagen/", warte: "#brett svg", lagen: true, blitzUhr: true, uhrNachFehler: true,
    vorher: async (p) => { await lagenSetzen(p); await p.click("#blitzBtn"); await p.waitForTimeout(250); await blitzAntwort(p, true);
      await p.waitForTimeout(1500);   // Rückmeldung (1,2 s) vorbei, nächste Frage da
      const t = () => p.evaluate(() => VKL.runde.uhr.sekunden(performance.now()));
      const a = await t(); await p.waitForTimeout(1200); const b = await t();
      await p.evaluate((d) => { window.__uhrNachFehler = d; }, { a, b, laeuft: await p.evaluate(() => VKL.runde.uhr.laeuft()), phase: await p.evaluate(() => VKL.runde.phase) }); } },
  { name: "Lagen Blitzrunde Ende mit Bestwert", url: "/docs/lagen/", warte: "#brett svg", lagen: true, blitzUhr: false,
    vorher: async (p) => { await lagenSetzen(p, { blitz: { "0.stamm": 12 } }); await blitzSpielen({ richtig: 13, falsch: 1, ende: true })(p); } },
  { name: "Lagen Blitzrunde Ende ohne Bestwert", url: "/docs/lagen/", warte: "#brett svg", lagen: true, blitzUhr: false,
    vorher: async (p) => { await lagenSetzen(p, { blitz: { "0.stamm": 30 } }); await blitzSpielen({ richtig: 3, ende: true })(p); } },
  { name: "Lagen · Übersicht mit Abzeichen-Knopf", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await lagenSetzen(p, { lagen: [0, 2, 5, 7], lage: 5, abzeichen: { "lage0.stamm": "2026-12-14", "vier.stamm": "2026-12-19" },
      beste: { "0.beides.stamm": { sterne: 3, punkte: 143 }, "5.finden.stamm": { sterne: 2, punkte: 120 } } }); await p.click("#zuLagen"); await p.waitForTimeout(300); } },
  { name: "Lagen · Abzeichen (erreichte und offene)", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await lagenSetzen(p, { lagen: [0, 2, 5, 7], lage: 5, abzeichen: { "lage0.stamm": "2026-12-14", "vier.stamm": "2026-12-19" },
      beste: { "0.benennen.alle": { sterne: 2, punkte: 119 } } }); await p.click("#zuLagen"); await p.click("#zuAbzeichen"); await p.waitForTimeout(300); } },
  { name: "Lagen · Abzeichen ohne Stand", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await p.click("#zuLagen"); await p.click("#zuAbzeichen"); await p.waitForTimeout(300); } },
  { name: "Lagen · Abzeichen (alle erreicht)", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await lagenSetzen(p, { abzeichen: { "lage0.stamm": "2026-12-14", "lage0.alle": "2026-12-15", "vier.stamm": "2026-12-19", "vier.alle": "2026-12-20", "vorzeichen": "2026-12-21", "brett": "2026-12-21" } });
      await p.click("#zuLagen"); await p.click("#zuAbzeichen"); await p.waitForTimeout(300); } },
  { name: "Lagen Rundenende · Abzeichen frisch erreicht", url: "/docs/lagen/", warte: "#brett svg", lagen: true, abzeichenFrisch: true, vorher: abzeichenFrisch },
  // Stufe 5: E-Bass und Ukulele (vier Saiten); die Adresse `?instrument=` ist der Weg der Startseite
  { name: "Lagen E-Bass Startbild (über die Adresse)", url: "/docs/lagen/?instrument=e-bass", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4 },
  { name: "Lagen E-Bass Benennen", url: "/docs/lagen/?instrument=e-bass", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4, vorher: aufgabe("benennen") },
  { name: "Lagen E-Bass Finden", url: "/docs/lagen/?instrument=e-bass", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4, vorher: aufgabe("finden") },
  { name: "Lagen E-Bass Benennen · alle zwölf Töne · XII. Lage", url: "/docs/lagen/?instrument=e-bass", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4,
    vorher: wahl({ aufgabe: "benennen", toene: "alle", lage: 12 }) },
  { name: "Lagen E-Bass Rundenende", url: "/docs/lagen/?instrument=e-bass", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4, vorher: async (p) => { await aufgabe("benennen")(p); await rundeSpielen(p); } },
  { name: "Lagen E-Bass · Einstellungen offen", url: "/docs/lagen/?instrument=e-bass", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4, vorher: klick("#wahlKopf") },
  { name: "Lagen E-Bass · Übersicht mit Stand", url: "/docs/lagen/", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4,
    vorher: async (p) => { await lagenMitStand(p, { instrument: "e-bass" }); await p.click("#zuLagen"); await p.waitForTimeout(300); } },
  { name: "Lagen E-Bass · Mein Griffbrett (Stammtöne, von 39)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4,
    vorher: async (p) => { await lagenMitStand(p, { instrument: "e-bass" }); await p.click("#zuKarte"); await p.waitForTimeout(300); } },
  { name: "Lagen E-Bass · Mein Griffbrett · alle zwölf Töne (von 64)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4,
    vorher: async (p) => { await lagenMitStand(p, { instrument: "e-bass", toene: "alle" }); await p.click("#zuKarte"); await p.waitForTimeout(300); } },
  { name: "Lagen E-Bass · Abzeichen", url: "/docs/lagen/", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4,
    vorher: async (p) => { await lagenSetzen(p, { instrument: "e-bass", lagen: [0], lage: 5, abzeichen: { "lage0.stamm": "2026-12-14" } }); await p.click("#zuLagen"); await p.click("#zuAbzeichen"); await p.waitForTimeout(300); } },
  { name: "Lagen E-Bass Startbild · Merkhilfe offen (V. Lage)", url: "/docs/lagen/?instrument=e-bass", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4, merkhilfeOffen: true,
    vorher: async (p) => { await wahl({ lage: 5, startbild: true })(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lagen E-Bass Blitzrunde", url: "/docs/lagen/?instrument=e-bass", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4, blitzUhr: true,
    vorher: async (p) => { await blitzSpielen({ richtig: 2, vorspulen: 20 })(p); } },
  { name: "Lagen Ukulele Startbild (hohes g)", url: "/docs/lagen/?instrument=ukulele", warte: "#brett svg", lagen: true, instrumentIst: "ukulele", saiten: 4 },
  { name: "Lagen Ukulele Finden (hohes g)", url: "/docs/lagen/?instrument=ukulele", warte: "#brett svg", lagen: true, instrumentIst: "ukulele", saiten: 4, vorher: aufgabe("finden") },
  { name: "Lagen Ukulele Benennen (hohes g)", url: "/docs/lagen/?instrument=ukulele", warte: "#brett svg", lagen: true, instrumentIst: "ukulele", saiten: 4, vorher: aufgabe("benennen") },
  { name: "Lagen Ukulele Benennen · low G · alle zwölf Töne", url: "/docs/lagen/?instrument=ukulele", warte: "#brett svg", lagen: true, instrumentIst: "ukulele", saiten: 4,
    vorher: wahl({ aufgabe: "benennen", toene: "alle", uke: "tief" }) },
  { name: "Lagen Ukulele · Einstellungen offen (hohes g / low G)", url: "/docs/lagen/?instrument=ukulele", warte: "#brett svg", lagen: true, instrumentIst: "ukulele", saiten: 4, vorher: klick("#wahlKopf") },
  { name: "Lagen Ukulele · Einstellungen offen, weitere Lagen offen, low G", url: "/docs/lagen/?instrument=ukulele", warte: "#brett svg", lagen: true, instrumentIst: "ukulele", saiten: 4,
    vorher: async (p) => { await p.click("#wahlKopf"); await p.click("#uke [data-v=tief]"); await p.click("#mehrBtn"); await p.waitForTimeout(300); } },
  { name: "Lagen Ukulele · Übersicht mit Stand", url: "/docs/lagen/", warte: "#brett svg", lagen: true, instrumentIst: "ukulele", saiten: 4,
    vorher: async (p) => { await lagenMitStand(p, { instrument: "ukulele" }); await p.click("#zuLagen"); await p.waitForTimeout(300); } },
  { name: "Lagen Ukulele · Mein Griffbrett", url: "/docs/lagen/", warte: "#brett svg", lagen: true, instrumentIst: "ukulele", saiten: 4,
    vorher: async (p) => { await lagenMitStand(p, { instrument: "ukulele" }); await p.click("#zuKarte"); await p.waitForTimeout(300); } },
  // Lage in den offenen Einstellungen gewählt, Einstellungen wieder zu, dann die Merkhilfe auf: das Griffbrett behält seine Höhe
  { name: "Lagen E-Bass Startbild · Lage per Klick gewählt · Merkhilfe offen (II. Lage)", url: "/docs/lagen/?instrument=e-bass", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4, merkhilfeOffen: true,
    vorher: async (p) => { await p.click("#wahlKopf"); await p.click("#lage [data-v='2']"); await p.click("#wahlKopf"); await p.waitForTimeout(200); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lagen Ukulele Startbild · Lage per Klick gewählt · Merkhilfe offen (V. Lage)", url: "/docs/lagen/?instrument=ukulele", warte: "#brett svg", lagen: true, instrumentIst: "ukulele", saiten: 4, merkhilfeOffen: true,
    vorher: async (p) => { await p.click("#wahlKopf"); await p.click("#lage [data-v='5']"); await p.click("#wahlKopf"); await p.waitForTimeout(200); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lagen Gitarre Startbild · Lage per Klick gewählt · Merkhilfe offen (V. Lage)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, instrumentIst: "gitarre", saiten: 6, merkhilfeOffen: true,
    vorher: async (p) => { await p.click("#wahlKopf"); await p.click("#lage [data-v='5']"); await p.click("#wahlKopf"); await p.waitForTimeout(200); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lagen Ukulele Startbild · Merkhilfe offen (II. Lage)", url: "/docs/lagen/?instrument=ukulele", warte: "#brett svg", lagen: true, instrumentIst: "ukulele", saiten: 4, merkhilfeOffen: true,
    vorher: async (p) => { await wahl({ lage: 2, startbild: true })(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lagen Ukulele Startbild · Merkhilfe offen (V. Lage, hohes g)", url: "/docs/lagen/?instrument=ukulele", warte: "#brett svg", lagen: true, instrumentIst: "ukulele", saiten: 4, merkhilfeOffen: true,
    vorher: async (p) => { await wahl({ lage: 5, startbild: true })(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lagen Rundenende Ukulele · Merkhilfe offen", url: "/docs/lagen/?instrument=ukulele", warte: "#brett svg", lagen: true, instrumentIst: "ukulele", saiten: 4, merkhilfeOffen: true,
    vorher: async (p) => { await aufgabe("benennen")(p); await rundeSpielen(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  // ein Gitarrenstand aus den Stufen 2–4 (ohne „instrument“) wird unverändert gelesen: die Seite öffnet mit der Gitarre
  { name: "Lagen alter Gitarrenstand (ohne Instrument) · Übersicht", url: "/docs/lagen/", warte: "#brett svg", lagen: true, instrumentIst: "gitarre", saiten: 6,
    vorher: async (p) => { await p.evaluate(() => localStorage.setItem("vk.lagen", '{"v":1,"lage":5,"aufgabe":"benennen","toene":"stamm","klang":false,"instrumente":{"gitarre":{"stellen":{"3.10":[[1,1.2],[1,1.5],[1,1.1]]},"beste":{"5.benennen.stamm":{"sterne":2,"punkte":131}},"blitz":{"0.stamm":23},"abzeichen":{"lage0.stamm":"2026-12-19"}}}}'));
      await p.reload({ waitUntil: "load" }); await p.waitForSelector("#brett svg"); await p.click("#zuLagen"); await p.waitForTimeout(300); } },
  // Stufe 7: Zeitbonus-Balken, Aufschlüsselung am Ende, Notenkreis (Vorgabe) und Tasten, Merkhilfe mit Brett
  { name: "Lagen Benennen · Zeitbonus mitten in der Frage (4 s)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, tempoUngefaehr: 35,
    vorher: async (p) => { await aufgabe("benennen")(p); await p.evaluate(() => { VKL.runde.uhr.summe += 4000; }); await p.waitForTimeout(400); } },
  { name: "Lagen Benennen · Zeitbonus aufgebraucht (7 s)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, tempoUngefaehr: 0,
    vorher: async (p) => { await aufgabe("benennen")(p); await p.evaluate(() => { VKL.runde.uhr.summe += 7000; }); await p.waitForTimeout(400); } },
  { name: "Lagen Finden · Zeitbonus", url: "/docs/lagen/", warte: "#brett svg", lagen: true, tempoUngefaehr: 60,
    vorher: async (p) => { await aufgabe("finden")(p); await p.evaluate(() => { VKL.runde.uhr.summe += 3000; }); await p.waitForTimeout(400); } },
  { name: "Lagen Finden · Zeitbonus nach der Antwort (Mittel über alle Stellen)", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await aufgabe("finden")(p);
      // erste Stelle sofort (voll), jede weitere 4 s später (halb): der Balken zeigt danach das Mittel, nicht die Zeit der letzten Stelle
      await p.evaluate(async () => { const f = VKL.runde.st.frage; let i = 0;
        for (const s of f.stellen) { if (i++) VKL.runde.uhr.summe += 4000; document.querySelector(`.stelle[data-saite="${s.saite}"][data-bund="${s.bund}"]`).dispatchEvent(new MouseEvent("click", { bubbles: true })); } });
      await p.waitForTimeout(300); } },
  { name: "Lagen Benennen · richtige Antwort (Zeitbonus steht)", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await aufgabe("benennen")(p); await p.evaluate(() => { VKL.runde.uhr.summe += 1000; document.querySelector(`#tasten [data-ton="${VKL.runde.st.frage.ton}"]`).click(); }); await p.waitForTimeout(200); } },
  { name: "Lagen Rundenende · Aufschlüsselung der Punkte", url: "/docs/lagen/", warte: "#brett svg", lagen: true, endeAufschluesselung: true,
    vorher: async (p) => { await aufgabe("benennen")(p); await rundeSpielen(p); } },
  { name: "Lagen Rundenende · Aufschlüsselung (beides, mit Fehlern)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, endeAufschluesselung: true,
    vorher: async (p) => { await aufgabe("beides")(p); await p.evaluate(() => { VKL.runde.uhr.summe += 5000; }); await rundeSpielen(p); } },
  // `flachBekannt`: bei 800×360 (quer-flach) liegt hier schon auf main etwas unter dem Bildrand – genau dieser Befund wird als „BEKANNT“ genannt und nicht gezählt
  { name: "Lagen Benennen · Tasten (7 Töne)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: async (p) => { await antworten("tasten")(p); await aufgabe("benennen")(p); } },
  { name: "Lagen Benennen · Tasten · alle zwölf Töne", url: "/docs/lagen/", warte: "#brett svg", lagen: true, weiterQuerTief: true, flachBekannt: "Antworten ja, „Weiter“ nein", vorher: async (p) => { await antworten("tasten")(p); await wahl({ aufgabe: "benennen", toene: "alle" })(p); } },
  { name: "Lagen Benennen · Kreis · alle zwölf Töne · richtige Antwort", url: "/docs/lagen/", warte: "#brett svg", lagen: true,
    vorher: async (p) => { await wahl({ aufgabe: "benennen", toene: "alle" })(p); await p.evaluate(() => document.querySelector(`#tasten [data-ton="${VKL.runde.st.frage.ton}"]`).click()); await p.waitForTimeout(200); } },
  { name: "Lagen Benennen · Kreis · Ukulele · alle zwölf Töne", url: "/docs/lagen/?instrument=ukulele", warte: "#brett svg", lagen: true, instrumentIst: "ukulele", saiten: 4, vorher: wahl({ aufgabe: "benennen", toene: "alle" }) },
  { name: "Lagen · Einstellungen offen · Antworten Tasten", url: "/docs/lagen/", warte: "#brett svg", lagen: true, vorher: async (p) => { await p.click("#wahlKopf"); await p.click("#antworten [data-v='tasten']"); await p.waitForTimeout(300); } },
  { name: "Lagen Startbild · Merkhilfe offen (VII. Lage, Brett)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, merkhilfeOffen: true,
    vorher: async (p) => { await wahl({ lage: 7, startbild: true })(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(400); } },
  { name: "Lagen Startbild · Merkhilfe offen (0. Lage, alle zwölf Töne, Brett)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, merkhilfeOffen: true,
    vorher: async (p) => { await wahl({ toene: "alle", startbild: true })(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(400); } },
  { name: "Lagen E-Bass Startbild · Merkhilfe offen (VII. Lage, Brett)", url: "/docs/lagen/?instrument=e-bass", warte: "#brett svg", lagen: true, instrumentIst: "e-bass", saiten: 4, merkhilfeOffen: true,
    vorher: async (p) => { await wahl({ lage: 7, startbild: true })(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(400); } },
  { name: "Lagen Rundenende · Merkhilfe offen (Brett)", url: "/docs/lagen/", warte: "#brett svg", lagen: true, merkhilfeOffen: true,
    vorher: async (p) => { await aufgabe("benennen")(p); await rundeSpielen(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(400); } },
  // Stimmgerät (docs/stimmen/): jedes Instrument, Einstellungen offen, eine Saite festgelegt
  { name: "Stimmgerät Gitarre", url: "/docs/stimmen/?instrument=gitarre", warte: "#saiten button" },
  { name: "Stimmgerät Ukulele hohes g", url: "/docs/stimmen/?instrument=uke-high", warte: "#saiten button" },
  { name: "Stimmgerät E-Bass", url: "/docs/stimmen/?instrument=e-bass", warte: "#saiten button" },
  { name: "Stimmgerät · Einstellungen offen", url: "/docs/stimmen/", warte: "#saiten button", vorher: klick("#wahlKopf") },
  { name: "Stimmgerät · Saite festgelegt", url: "/docs/stimmen/", warte: "#saiten button", vorher: klick("#saiten button[data-n='5']") },
  { name: "Stimmgerät · Mikrofon an, Einstellungen offen", url: "/docs/stimmen/", warte: "#saiten button", vorher: async (p) => { await p.click("#startBtn"); await p.waitForSelector("#startBtn.an"); await p.click("#mikAendern"); await p.waitForTimeout(400); } },
  { name: "Stimmgerät · gemerktes Gerät fehlt", url: "/docs/stimmen/", warte: "#saiten button", vorher: async (p) => { await p.evaluate(() => localStorage.setItem("vk.mikro", JSON.stringify({ deviceId: "weg", label: "Abgestecktes USB-Mikrofon" }))); await p.reload({ waitUntil: "load" }); await p.click("#startBtn"); await p.waitForSelector("#mikHinweis:not([hidden])"); await p.waitForTimeout(400); await p.evaluate(() => localStorage.removeItem("vk.mikro")); } },
  // Einstellungsseite: Mikrofon aus und an (gefälschtes Gerät), „Technik“ offen
  { name: "Einstellungen", url: "/docs/einstellungen/", warte: "#messwerte dt" },
  { name: "Einstellungen · Mikrofon an, Technik offen", url: "/docs/einstellungen/", warte: "#messwerte dt", vorher: async (p) => { await p.click("#startBtn"); await p.waitForSelector("#geraet option", { state: "attached" }); await p.click("#technik > summary"); await p.waitForTimeout(400); } },
  // Notenlesetrainer
  { name: "Lesen Startbild", url: "/docs/lesen/", warte: "#startBtn", lesen: true },
  { name: "Lesen Startbild · Einstellungen offen (gesperrte Bereiche)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: klick("#wahlKopf") },
  { name: "Lesen Startbild · Merkhilfe offen", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: klick("#merkhilfeKopf") },
  { name: "Lesen Startbild · alle Bereiche offen, „alle drei“ gewählt", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenOffen },
  { name: "Lesen Startbild · Merkhilfe offen (alle drei)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenOffen(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lesen Lernrunde · Kern", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenLauf(null) },
  { name: "Lesen Lernrunde · alle drei", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenLauf({ vorzeichen: "ohne", bereich: "alle" }) },
  { name: "Lesen Lernrunde · Note angekommen (alle drei)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenLauf({ vorzeichen: "ohne", bereich: "alle" }, 20) },
  { name: "Lesen Startbild · Einstellungen offen, Vorzeichen Kreuz", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenSatz({ vorzeichen: "kreuz", bereich: "kern" })(p); await p.click("#wahlKopf"); await p.waitForTimeout(250); } },
  { name: "Lesen Startbild · Kreuz · Kern", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenSatz({ vorzeichen: "kreuz", bereich: "kern" }) },
  { name: "Lesen Startbild · gemischt · Kern, Merkhilfe offen", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenSatz({ vorzeichen: "gemischt", bereich: "kern" })(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lesen Startbild · gemischt · alle drei, Merkhilfe offen", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenOffen(p); await lesenSatz({ vorzeichen: "gemischt", bereich: "alle" })(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lesen Lernrunde · Kreuz · Kern (eine Reihe Antworten)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenLauf({ vorzeichen: "kreuz", bereich: "kern" }) },
  { name: "Lesen Lernrunde · B · Kern (eine Reihe Antworten)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenLauf({ vorzeichen: "b", bereich: "kern" }) },
  { name: "Lesen Lernrunde · gemischt · Kern (drei Reihen Antworten)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenLauf({ vorzeichen: "gemischt", bereich: "kern" }) },
  { name: "Lesen Fehler-Halt · gemischt · Kern", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenFalsch({ vorzeichen: "gemischt", bereich: "kern" }) },
  { name: "Lesen Ende · gemischt · Kern (mit Fehlern)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenEnde({ vorzeichen: "gemischt", bereich: "kern" }) },
  { name: "Lesen Ende · gemischt · alle drei (mit Fehlern, neu geöffnet)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenEnde({ vorzeichen: "gemischt", bereich: "alle" }) },
  { name: "Lesen Ende · gemischt · alle drei (alles richtig: die längste Zeile „Das saß“)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenEnde({ vorzeichen: "gemischt", bereich: "alle" }, 0) },
  { name: "Lesen Lernrunde · gemischt · alle drei (drei Reihen Antworten)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenLauf({ vorzeichen: "gemischt", bereich: "alle" }) },
  { name: "Lesen Fehler-Halt · alle drei", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenFalsch({ vorzeichen: "ohne", bereich: "alle" }) },
  { name: "Lesen Fehler-Halt · gemischt · alle drei", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenFalsch({ vorzeichen: "gemischt", bereich: "alle" }) },
  { name: "Lesen Pause", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenLauf({ vorzeichen: "ohne", bereich: "darunter" })(p); await p.click("#pauseBtn"); await p.waitForTimeout(250); } },
  { name: "Lesen Ende · Kern (mit Fehlern)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenEnde(null) },
  { name: "Lesen Ende · alle drei (mit Fehlern, neu geöffnet)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenEnde({ vorzeichen: "ohne", bereich: "alle" }) },
  { name: "Lesen Challenge · Lauf · Kern", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: challengeLauf(null) },
  { name: "Lesen Challenge · Lauf · gemischt · alle drei (drei Reihen Antworten, höchste Bahn)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenOffen(p); await challengeLauf({ vorzeichen: "gemischt", bereich: "alle" })(p); } },
  { name: "Lesen Challenge · „accel.“ (Tempowechsel) · alle drei", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenOffen(p); await challengeAccel({ vorzeichen: "gemischt", bereich: "alle" })(p); } },
  { name: "Lesen Challenge · Fehler (Strom einen halben Takt vor) · gemischt · Kern", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: challengeFehler({ vorzeichen: "gemischt", bereich: "kern" }) },
  { name: "Lesen Challenge · Pause (Bahn zugedeckt) · alle drei", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenOffen(p); await challengePause({ vorzeichen: "gemischt", bereich: "alle" })(p); } },
  { name: "Lesen Challenge · Ende „Fine.“ · Kern", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: challengeFine(null) },
  { name: "Lesen Challenge · Ende „Fine.“ · gemischt · alle drei (Prestissimo, neuer Bestwert)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenOffen(p); await challengeFine({ vorzeichen: "gemischt", bereich: "alle" }, 65)(p); } },
  // Stufe 4 (Medaillen): Übersicht der Sets im Startbild, die Medaille des Sets, eine neue Medaille am Ende, Liste und Startseite
  { name: "Lesen Startbild · Übersicht offen (gemischter Stand)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenGemerkt(p); await p.click("#uebersichtKopf"); await p.waitForTimeout(300); } },
  { name: "Lesen Startbild · Medaille Kreuz · Kern (Silber)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenGemerkt(p); await lesenSatz({ vorzeichen: "kreuz", bereich: "kern" })(p); } },
  { name: "Lesen Startbild · Übersicht: gesperrtes Feld angetippt", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenGemerkt(p); await p.click("#uebersichtKopf"); await p.click("#uebersicht .ue-feld.gesperrt", { force: true }); await p.waitForTimeout(300); } },   // aria-disabled: Playwright wartet sonst auf „enabled“
  { name: "Lesen Ende · neue Medaille (Silber)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenGemerkt(p); await lesenEnde({ vorzeichen: "ohne", bereich: "darueber" }, 8)(p); } },
  { name: "Lesen Ende · neue Medaille · gemischt · Kern", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenGemerkt(p); await lesenEnde({ vorzeichen: "gemischt", bereich: "kern" }, 0)(p); } },
  { name: "Abzeichen mit Notenlesetrainer (Raster)", url: "/docs/abzeichen/", warte: "#abzSumme", vorher: async (p) => { await lesenStandAbz(p); await p.reload({ waitUntil: "load" }); await p.waitForSelector(".abz-lesen"); await p.waitForTimeout(300); } },
  { name: "Abzeichen mit Notenlesetrainer · alle Sets offen (Sprechblase)", url: "/docs/abzeichen/", warte: "#abzSumme", vorher: async (p) => { await lesenStandAbz(p, true); await p.reload({ waitUntil: "load" }); await p.waitForSelector(".abz-lesen"); await p.click(".abz-lesen .medaille"); await p.waitForTimeout(300); } },
  { name: "Startseite mit Medaillen des Notenlesetrainers", url: "/docs/", warte: ".tile", vorher: async (p) => { await lesenStandAbz(p); await p.reload({ waitUntil: "load" }); await p.waitForSelector(".abz-reihe-liste .medaille"); await p.waitForTimeout(300); } },
  // Stufe 5 (Stand und Karte): das Startbild mit dem Knopf „Meine Noten“, die Karte (gemischter Stand und leer), die Rückfrage zum Zurücksetzen
  { name: "Lesen Startbild · Knopf „Meine Noten“ (gemischter Stand)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenMitNoten },
  { name: "Lesen Karte „Meine Noten“ (gemischter Stand)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenKarte },
  { name: "Lesen Karte „Meine Noten“ (noch nichts gefragt)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenKarteLeer },
  { name: "Lesen Einstellungen · „Stand zurücksetzen“ gefragt", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenRueckfrage },
  { name: "Lesen Ende · Merkhilfe offen", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenEnde({ vorzeichen: "ohne", bereich: "alle" })(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lesen Bass Startbild", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenBass({}) },
  { name: "Lesen Bass Startbild · gemerkter Stand", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenBassGemerkt },
  { name: "Lesen Bass Startbild · Einstellungen offen", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenBass({})(p); await p.click("#wahlKopf"); await p.waitForTimeout(250); } },
  { name: "Lesen Bass Merkhilfe · ohne · alle drei", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenOffenBass(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lesen Bass Merkhilfe · gemischt · Kern", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenBass({ vorzeichen: "gemischt" })(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lesen Bass Merkhilfe · gemischt · alle drei", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenOffenBass(p); await lesenBass(bassAlle)(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lesen Bass Lernrunde · Kern", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenBass({})(p); await lesenLauf(null)(p); } },
  { name: "Lesen Bass Lernrunde · gemischt · alle drei", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenBass(bassAlle)(p); await lesenLauf(null)(p); } },
  { name: "Lesen Bass Fehler-Halt · gemischt · alle drei", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenBass(bassAlle)(p); await lesenFalsch(null)(p); } },
  { name: "Lesen Bass Ende · Kern (mit Fehlern)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenBass({})(p); await lesenEnde(null)(p); } },
  { name: "Lesen Bass Ende · gemischt · alle drei (mit Fehlern, neu geöffnet)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenBass(bassAlle)(p); await lesenEnde(null)(p); } },
  { name: "Lesen Bass Ende · gemischt · alle drei (alles richtig)", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenBass(bassAlle)(p); await lesenEnde(null, 0)(p); } },
  { name: "Lesen Bass Ende · Merkhilfe offen", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenBass({ bereich: "alle" })(p); await lesenEnde(null)(p); await p.click("#merkhilfeKopf"); await p.waitForTimeout(300); } },
  { name: "Lesen Bass Challenge · Lauf · gemischt · alle drei", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenOffenBass(p); await lesenBass(bassAlle)(p); await challengeLauf(null)(p); } },
  { name: "Lesen Bass Challenge · Ende „Fine.“ · gemischt · alle drei", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenOffenBass(p); await lesenBass(bassAlle)(p); await challengeFine(null, 65)(p); } },
  { name: "Lesen Bass Übersicht offen", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenBassGemerkt(p); await p.click("#uebersichtKopf"); await p.waitForTimeout(300); } },
  { name: "Lesen Bass Karte „Meine Noten“", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: lesenBassKarte },
  { name: "Lesen Bass Einstellungen · „Stand zurücksetzen“ gefragt", url: "/docs/lesen/", warte: "#startBtn", lesen: true, vorher: async (p) => { await lesenBassGemerkt(p); await p.click("#wahlKopf"); await p.click("#resetBtn"); await p.waitForTimeout(300); } },
  { name: "Abzeichen mit Notenlesen in beiden Schlüsseln (Lesen Bass)", url: "/docs/abzeichen/", warte: "#abzSumme", lesen: true, vorher: async (p) => { await lesenStandAbzBass(p); await p.reload({ waitUntil: "load" }); await p.waitForSelector(".abz-lesen"); await p.waitForTimeout(300); } },
  { name: "Startseite mit Medaillen in beiden Schlüsseln (Lesen Bass)", url: "/docs/", warte: ".tile", lesen: true, vorher: async (p) => { await lesenStandAbzBass(p); await p.reload({ waitUntil: "load" }); await p.waitForSelector(".abz-reihe-liste .medaille"); await p.waitForTimeout(300); } },
  { name: "Filmseite", url: "/docs/film/", warte: "video" },
  ...handbuch.map((h) => ({ name: `Handbuch ${h}`, url: `/docs/handbuch/${h === "index" ? "" : h + ".html"}`, warte: ".hb-nav" })),
];
const FORMATE = [
  { name: "hochkant", w: 390, h: 844 },
  { name: "hochkant-klein", w: 375, h: 667 },   // kleines iPhone: der Lagentrainer muss auch hier ohne Scrollen im Bild stehen
  { name: "quer", w: 844, h: 390 },
  { name: "quer-klein", w: 667, h: 375, nurLesen: true },   // kleines iPhone quer: bisher nur der Notenlesetrainer (alle anderen Seiten werden hier nicht gemessen)
  // flaches Handy quer: nur der Lagentrainer mit laufender Frage – dort zählt jedes Pixel der Kopfleiste, sonst liegen Antworten unter dem Bildrand
  { name: "quer-flach", w: 800, h: 360, nurFrage: true },
];
const mitFrage = (s) => !!s.lagen && /^Lagen (E-Bass |Ukulele |gemischt · )?(Finden|Benennen|Frage|Blitzrunde(?! Ende))/.test(s.name);

// ------------------------------------------------------------------ Messung im Browser
function messen(MIN) {
  const sichtbar = (e) => e.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true }) && (() => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; })();
  const name = (e) => {
    const t = (e.getAttribute("aria-label") || e.textContent || e.title || e.value || "").replace(/\s+/g, " ").trim().slice(0, 28);
    const k = [...e.classList].slice(0, 2).join(".");
    return `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : k ? "." + k : ""}${t ? ` „${t}“` : ""}`;
  };
  // Fließtext-Link im Handbuch: Teil eines Absatzes oder einer Tabellenzelle, nicht Navigation/Kapitelkachel/Fuß
  const fliess = (e) => e.tagName === "A" && !!e.closest(".hb main") && !e.closest(".kapitel, .hb-nav, .hb-fuss, .kopf") && !!e.closest("p, li, td, th, dd");
  const kand = [...document.querySelectorAll("a[href], button, select, summary, input:not([type=hidden]), textarea, [role=button], canvas.streifen, [tabindex]:not([tabindex='-1'])")]
    .filter((e) => !(e.tagName === "INPUT" && e.closest("label") && e.type === "checkbox") && !(e.tagName === "INPUT" && e.type === "radio" && e.closest("label")))
    .concat([...document.querySelectorAll("label")].filter((l) => l.querySelector("input[type=checkbox], input[type=radio]") || l.control))
    .filter((e) => sichtbar(e));
  const flaechen = [...new Set(kand)].map((e) => ({ e, r: e.getBoundingClientRect() }));
  const klein = flaechen.filter(({ e, r }) => r.height + 0.01 < MIN.hoehe && !fliess(e))
    .map(({ e, r }) => `${name(e)} ${Math.round(r.width)}×${r.height.toFixed(1)}`);
  // Inhalt breiter als die Fläche (Beschriftung ragt in die Lücke oder über den Rand)
  const ragt = flaechen.filter(({ e }) => !fliess(e) && e.tagName === "BUTTON" && e.scrollWidth > e.clientWidth + 1)
    .map(({ e }) => `${name(e)} Inhalt ${e.scrollWidth}px in ${e.clientWidth}px`);
  // Abstand nebeneinander: waagrechte Nachbarn, die sich senkrecht überlappen; Segmente einer Wahl (.seg) und Verschachteltes zählen nicht
  const nah = [];
  const pruefe = flaechen.filter(({ e }) => !fliess(e));
  for (let i = 0; i < pruefe.length; i++) for (let j = i + 1; j < pruefe.length; j++) {
    const a = pruefe[i], b = pruefe[j];
    if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const sa = a.e.closest(".seg, .griffbrett, .tasten.kreis"), sb = b.e.closest(".seg, .griffbrett, .tasten.kreis"); if (sa && sa === sb) continue;
    const la = a.e.closest("label"), lb = b.e.closest("label"); if (la && la === lb) continue;
    const ueber = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (ueber <= 4) continue;
    const luecke = Math.max(b.r.left - a.r.right, a.r.left - b.r.right);
    if (luecke < MIN.abstand - 0.01 && luecke > -1) nah.push(`${name(a.e)} | ${name(b.e)} ${luecke.toFixed(1)}px`);
  }
  // Notenkreis (Lagentrainer, E-30): die runden Knöpfe liegen auf einem Kreis, ihre Rechtecke überlappen sich – gemessen wird darum der Abstand der Ränder der
  // Kreise (Mittelpunkte minus Durchmesser): mindestens 4px (8px, wo der Bildschirm hoch genug ist), jeder Knopf mindestens 44px
  const ring = [...document.querySelectorAll(".tasten.kreis button")].filter(sichtbar).map((e) => { const r = e.getBoundingClientRect(); return { e, cx: r.left + r.width / 2, cy: r.top + r.height / 2, d: Math.min(r.width, r.height) }; });
  const luftMin = window.innerHeight > 700 ? 7.5 : 3.9;
  for (let i = 0; i < ring.length; i++) for (let j = i + 1; j < ring.length; j++) {
    const luft = Math.hypot(ring[i].cx - ring[j].cx, ring[i].cy - ring[j].cy) - (ring[i].d + ring[j].d) / 2;
    if (luft < luftMin) nah.push(`${name(ring[i].e)} | ${name(ring[j].e)} (Kreis) ${luft.toFixed(1)}px`);
  }
  const rect = (sel) => { const e = document.querySelector(sel); if (!e || !sichtbar(e)) return null; const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: r.height, w: r.width }; };
  const W = window.innerWidth, H = window.innerHeight;
  const m = { sonst: [], klein, nah, ragt, flaechen: flaechen.length };
  const k = rect(".kopf"); if (k) m.kopf = Math.round(k.h * 10) / 10;
  const kb = rect(".kopfbereich"); if (kb) m.kopfbereich = Math.round(kb.h * 10) / 10;
  const rl = rect(".randleiste"); if (rl && getComputedStyle(document.querySelector(".randleiste")).position === "fixed") m.leiste = Math.round(rl.h * 10) / 10;
  if (m.leiste) m.kopfPlusLeiste = Math.round((kb ? kb.h : k ? k.h : 0) + m.leiste);
  const t = document.querySelector(".kopf-titel");
  if (t) {
    const cs = getComputedStyle(t), zeile = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.15;
    m.titelZeilen = Math.round(t.getBoundingClientRect().height / zeile * 10) / 10;
    m.titelAbgeschnitten = t.scrollWidth > t.clientWidth + 1;
    m.titelSichtbar = [...t.childNodes].map((n) => n.nodeType === 3 ? n.textContent : (getComputedStyle(n).position === "absolute" || getComputedStyle(n).display === "none" ? "" : " " + n.textContent)).join("").trim();
  }
  const start = rect("#startBtn"); if (start) m.startImBild = start.bottom <= H && start.top >= 0 ? `ja (unten ${Math.round(start.bottom)}px)` : `nein (${Math.round(start.top)}–${Math.round(start.bottom)}px von ${H})`;
  const kurve = rect("#kurve"); if (kurve) m.kurveImBild = kurve.bottom <= H ? `ganz (unten ${Math.round(kurve.bottom)}px)` : `nein (bis ${Math.round(kurve.bottom)}px von ${H})`;
  // Gesangstrainer: Reihenfolge Anzeige – Knöpfe – Kurve – Rückmeldung, alles im Bild (hochkant), Zeile der Einstellungen
  const wz = rect("#wahlZeile"); if (wz) m.wahlZeile = { h: Math.round(wz.h * 10) / 10, text: document.querySelector("#wahlZeile").textContent, zu: !document.querySelector("#wahl").open };
  const rat = rect("#rat"); if (rat) m.ratImBild = rat.bottom <= H;
  // Lagentrainer: das ganze Bild ohne Scrollen (hochkant), Griffbrett und Antworten darin
  const brett = rect("#brett svg"); if (brett) { m.brettImBild = brett.bottom <= H; m.seiteH = document.documentElement.scrollHeight; m.brettH = Math.round(brett.h); }
  const mhBox = document.querySelector("details#merkhilfe"); if (mhBox) m.merkhilfe = { sichtbar: !mhBox.hidden, offen: mhBox.open, imBild: !mhBox.hidden && mhBox.getBoundingClientRect().bottom <= H };
  // Lagentrainer, Mein Griffbrett: Karte samt Legende ganz im Bild, nicht breiter als ihr Feld (E-6: nur ansehen, nie seitlich scrollen)
  const karte = rect("#karte svg"), legende = rect("#legende");
  if (karte) { m.karteImBild = karte.bottom <= H && (!legende || legende.bottom <= H); m.seiteH = document.documentElement.scrollHeight; m.karteH = Math.round(karte.h);
    const feld = document.querySelector("#karte"); if (karte.w > feld.clientWidth + 1) m.karteUeberlauf = `${Math.round(karte.w)}px in ${feld.clientWidth}px`; }
  const kacheln = [...document.querySelectorAll(".kachel")].filter(sichtbar);
  if (kacheln.length) { m.seiteH = document.documentElement.scrollHeight; m.kachelnH = Math.round(Math.max(...kacheln.map((x) => x.getBoundingClientRect().bottom))); }
  const tasten = rect("#tasten"); if (tasten) m.tastenImBild = tasten.bottom <= H;
  // Stufe 4: Blitzrunde (Uhr, Knopf im Startbild), Liste der Abzeichen ganz im Bild, neues Abzeichen am Rundenende
  m.blitzUhr = !!rect("#blitzUhr"); m.blitzKnopf = !!rect("#blitzBtn");
  // Stufe 7: der Zeitbonus-Balken (E-29) und das beschriftete Brett in der Merkhilfe (E-33)
  const tp = document.querySelector("#buehne > #tempo"); m.tempoDa = !!tp && sichtbar(tp);   // (das Handbuch hat selbst einen Abschnitt „#tempo“)
  if (m.tempoDa) m.tempoH = Math.round(tp.getBoundingClientRect().height);   // die Breite des Balkens liest die Prüfung unten, zugleich mit ihrem Sollwert
  const mb = document.querySelector("#merkhilfe .mh-brett svg");
  if (mb && sichtbar(mb)) { const feld = mb.parentElement; m.merkBrett = { breiter: mb.getBoundingClientRect().width > feld.clientWidth + 1, kleinste: Math.min(...[...mb.querySelectorAll("text")].map((t) => parseFloat(getComputedStyle(t).fontSize))), h: Math.round(mb.getBoundingClientRect().height), n: mb.querySelectorAll(".marke.merk, .marke.merkvz").length }; }
  const abz = rect("#abzeichenListe"); if (abz) { m.abzImBild = abz.bottom <= H; m.seiteH = document.documentElement.scrollHeight; m.abzH = Math.round(abz.bottom); }
  const eAbz = rect("#eAbz"); m.neuesAbzeichen = eAbz ? document.querySelector("#eAbz").textContent : null;
  const weiterB = rect("#weiterBtn"); if (weiterB) m.weiterImBild = weiterB.bottom <= H;
  const an = rect(".anzeige"), kn = rect(".knoepfe");
  if (an && kn && kurve) m.reihenfolge = an.bottom <= kn.top + 1 && kn.bottom <= kurve.top + 1 && (!rat || kurve.bottom <= rat.top + 1);
  if (kurve) m.kurveH = Math.round(kurve.h);
  const tiles = [...document.querySelectorAll(".tile")];
  if (tiles.length) {
    const rs = tiles.map((x) => x.getBoundingClientRect());
    m.kacheln = `${rs.filter((r) => r.bottom <= H).length} von ${tiles.length} ganz im Bild, Höhe ${Math.round(rs[0].height)}px, erste Reihe ab ${Math.round(rs[0].top)}px`;
  }
  // Startseite (Stufe 4 des Layout-Konzepts: „Bei 390×844 ist ‚weiter üben‘ bzw. die erste Kachelreihe ohne Scrollen sichtbar und alle
  // Kacheln eines Stücks nach höchstens einer Bildschirmhöhe“):
  // – „weiter üben“ liegt in beiden Hochformaten (390×844 und 375×667) im ersten Bild.
  // – Die Kachel-Regeln gelten nur bei 390×844. Das erste Bild gibt es nur einmal: die erste Kachelreihe zählt nur beim obersten
  //   sichtbaren Stück (und nur ohne „weiter üben“), und dessen Kacheln enden vor 2 × Bildschirmhöhe ab Seitenanfang.
  // – Jedes weitere Stück kann nicht ab Seitenanfang gemessen werden (es stehen Stücke darüber): vom oberen Rand seines Blocks bis
  //   zum Ende seiner Kacheln höchstens eine Bildschirmhöhe.
  // – Ausnahme Abzeichen-Reihe: sie steht nach Entscheidung des Besitzers zwischen „Weiter üben“ und Inhaltsangabe
  //   (konzept/erledigt/abzeichen.md, E-7). Für die erste Kachelreihe wird der Platz abgezogen, den sie im Fluss braucht (gemessen:
  //   Lage der Reihe mit und ohne sie), aber höchstens ABZ_REIHE_PLATZ. Ohne Abzeichen-Reihe und für „weiter üben“ gilt die Grenze unverändert.
  // – Ausnahme „Frühere Jahre“ in der Inhaltsangabe: die Zwischenüberschrift und die Einträge darunter. Gemessen wird ebenso, um
  //   wie viel die oberste Kachelreihe ohne sie höher läge (nichts, wenn die Spalte „Stücke“ nicht die höchste ist), höchstens
  //   FRUEHERE_PLATZ; das gilt für die erste Kachelreihe und für die zwei Bildschirmhöhen.
  const hinweise = [];
  const weiter = rect("#weiter");
  if (weiter) m.weiterKarte = `${Math.round(weiter.top)}–${Math.round(weiter.bottom)}px${weiter.bottom <= H ? " im Bild" : " NICHT im Bild"}`;
  if (MIN.format.startsWith("hochkant") && weiter && weiter.bottom > H) hinweise.push("„weiter üben“ nicht ganz im ersten Bild");
  const stuecke = [...document.querySelectorAll(".song[data-song]")].map((b) => ({ b, ts: [...b.querySelectorAll(".tile")].filter(sichtbar) })).filter((x) => x.ts.length);
  if (stuecke.length) {
    const ersteReihe = (ts) => { const rs = ts.map((x) => x.getBoundingClientRect()); return Math.max(...rs.filter((r) => Math.abs(r.top - rs[0].top) < 2).map((r) => r.bottom)); };
    m.stuecke = stuecke.map(({ b, ts }, i) => {
      const rs = ts.map((x) => x.getBoundingClientRect());
      const unten = Math.max(...rs.map((r) => r.bottom)) + scrollY, block = unten - (b.getBoundingClientRect().top + scrollY);
      const reihe = ersteReihe(ts), hoeheMax = Math.max(...rs.map((r) => r.height));
      if (MIN.format === "hochkant" && i === 0) {
        let fruehere = 0;
        const unter = document.querySelector("#inhaltStuecke .inh-unter");
        if (unter) {
          const teil = [unter];
          while (teil[teil.length - 1].nextElementSibling) teil.push(teil[teil.length - 1].nextElementSibling);
          teil.forEach((x) => { x.style.display = "none"; });
          const braucht = reihe - ersteReihe(ts);
          teil.forEach((x) => { x.style.display = ""; });
          m.fruehereJahrePlatz = Math.round(braucht * 10) / 10;
          fruehere = Math.min(braucht, MIN.fruehere);
        }
        const abzug = fruehere ? `, ${Math.round(fruehere)}px für „Frühere Jahre“ abgezogen` : "";
        if (!weiter) {
          let platz = 0;
          const abz = document.getElementById("abzReihe");
          if (abz && sichtbar(abz)) { abz.hidden = true; const braucht = reihe - ersteReihe(ts); abz.hidden = false; m.abzReihePlatz = Math.round(braucht * 10) / 10; platz = Math.min(braucht, MIN.abzReihe); }
          let film = 0;
          const karte = document.getElementById("filmkarte");
          if (karte && sichtbar(karte)) { karte.hidden = true; const braucht = reihe - ersteReihe(ts); karte.hidden = false; m.filmKartePlatz = Math.round(braucht * 10) / 10; film = Math.min(braucht, MIN.filmKarte); }
          if (reihe - platz - film - fruehere > H) hinweise.push(`erste Kachelreihe nicht ganz im ersten Bild (unten ${Math.round(reihe)}px${platz ? `, davon ${Math.round(platz)}px für die Abzeichen-Reihe abgezogen` : ""}${film ? `, ${Math.round(film)}px für die Film-Karte` : ""}${abzug})`);
        }
        if (unten - fruehere > 2 * H) hinweise.push(`Kacheln von ${b.dataset.song} enden bei ${Math.round(unten)}px, nach mehr als zwei Bildschirmhöhen (${2 * H}px)${abzug}`);
      }
      if (MIN.format === "hochkant" && i > 0 && block > H) hinweise.push(`Kacheln von ${b.dataset.song} enden ${Math.round(block)}px unter dem Anfang des Blocks, mehr als eine Bildschirmhöhe (${H}px)`);
      return `${b.dataset.song}: Kacheln enden bei ${Math.round(unten)}px (${(unten / H).toFixed(2)} Bildschirmhöhen, Block bis dahin ${Math.round(block)}px), erste Reihe unten bei ${Math.round(reihe)}px, höchste Kachel ${Math.round(hoeheMax)}px`;
    }).join("; ");
  }
  m.hinweise = hinweise;
  const streifen = [...document.querySelectorAll("canvas.streifen")].filter(sichtbar);
  if (streifen.length) m.streifenHoehe = Math.round(streifen[0].getBoundingClientRect().height);
  // Schüttelei-Karte: eine eigene Seite im Rahmen – deren Dokument mitmessen (seitlich, Scrollen im Rahmen, Tippfläche der Ei-Zellen)
  // Bewusste Ausnahme (GESTALTUNG.md 7.2): von den Ei-Zellen wird nur die Höhe verlangt. Am Handy sind sie 21–23px breit mit rund
  // 3px Abstand statt 8px, weil jede Liedzeile eine Zeile bleibt; Tippfläche ist dafür die ganze Zelle samt Silbe, mindestens 44px hoch.
  const rahmen = document.querySelector("#pages iframe");
  if (rahmen && rahmen.contentDocument) {
    const d = rahmen.contentDocument.documentElement, blatt = document.getElementById("pages");
    const zellen = [...d.querySelectorAll(".cell.vk-tipp")].map((z) => z.getBoundingClientRect().height);
    m.schuettelei = { seitlich: Math.max(blatt.scrollWidth - blatt.clientWidth, d.scrollWidth - d.clientWidth), innen: d.scrollHeight - d.clientHeight,
      zellen: zellen.length, zelleMin: zellen.length ? Math.round(Math.min(...zellen) * 10) / 10 : null };
  }
  // Ist etwas breiter als der Bildschirm, zoomt mobiles Chrome heraus: innerWidth wird größer als das Gerät
  const breiter = Math.max(W, document.documentElement.scrollWidth);
  if (breiter > MIN.breite + 1) m.ueberlauf = `Seite ${breiter}px breit bei ${MIN.breite}px Gerätebreite`;
  // Notenlesetrainer: Bahn und Antworten im Bild, Größe der Antwortknöpfe, was zu sehen ist
  if (document.getElementById("bahn") && document.getElementById("tasten")) {
    const bahn = rect("#bahn"), antwort = rect("#antwort"), ende = rect("#ende"), leiste = rect("#leiste");
    const knoepfe = [...document.querySelectorAll("#tasten button")].filter(sichtbar).map((b) => b.getBoundingClientRect());
    m.lesen = { phase: window.VKN ? VKN.runde.phase : null, pause: !!(window.VKN && VKN.runde.z && VKN.runde.z.pause), seiteH: document.documentElement.scrollHeight, seiteB: document.documentElement.scrollWidth,
      bahn: bahn && { unten: Math.round(bahn.bottom), h: Math.round(bahn.h), w: Math.round(bahn.w), imBild: bahn.top >= 0 && bahn.bottom <= H + 0.5 },
      antwort: antwort && { unten: Math.round(antwort.bottom), imBild: antwort.bottom <= H + 0.5 },
      ende: ende && { unten: Math.round(ende.bottom), imBild: ende.bottom <= H + 0.5 },
      modus: window.VKN ? VKN.runde.modus : null, fine: rect("#fine") && { unten: Math.round(rect("#fine").bottom), imBild: rect("#fine").bottom <= H + 0.5 },
      zeitbonusDa: !!rect("#tempo"), decke: (() => { const d = rect("#decke"), b = rect("#bahn"); return d && b && { deckt: Math.abs(d.h - b.h) < 3 && Math.abs(d.w - b.w) < 3 }; })(),
      tempoAngabe: (() => { const t = document.getElementById("tempoAngabe"), svg = document.querySelector("#bahn svg.bahn-svg"); if (!t || !svg || !sichtbar(t)) return null; const bb = t.getBBox(), vb = svg.viewBox.baseVal; return { imBild: bb.x >= 0 && bb.x + bb.width <= vb.width && bb.y >= -0.5, text: t.textContent.trim() }; })(),
      karteDa: !!rect("#karteAnsicht"),
      karte: (() => { const k = rect("#karteAnsicht"); if (!k) return null; const u = (sel) => rect(sel);
        const svgs = [...document.querySelectorAll("#karte svg.karte-svg")].filter(sichtbar), grenze = (r) => r.right <= innerWidth + 0.5 && r.left >= -0.5 && r.bottom <= innerHeight + 0.5;
        const alle = [...svgs, ...document.querySelectorAll("#karteZurueck, #legende, .karte-zeile")].filter(sichtbar).map((e) => e.getBoundingClientRect());
        const noten = [...document.querySelectorAll("#karte svg.karte-svg .nkopf, #karte svg.karte-svg ellipse")].filter(sichtbar).map((e) => getComputedStyle(e).fill);
        return { unten: Math.round(k.bottom), imBild: alle.every(grenze), gruppen: document.querySelectorAll("#karte .k-gruppe").length, marken: document.querySelectorAll("#karte .k-sitzt, #karte .k-geht, #karte .k-unsicher, #karte .k-neu").length, svgs: svgs.length, legende: !!u("#legende"), zurueck: !!u("#karteZurueck"), zurueckH: u("#karteZurueck") && Math.round(u("#karteZurueck").h),
          markeMin: (() => { const c = [...document.querySelectorAll("#karte .k-sitzt circle, #karte .k-unsicher circle")].map((e) => e.getBoundingClientRect().width); return c.length ? Math.round(Math.min(...c) * 10) / 10 : null; })(), massstab: [...document.querySelectorAll("#karte .k-gruppe")].map((g) => { const e = g.querySelector("svg.karte-svg"); return e ? Math.round(e.getBoundingClientRect().width / +e.dataset.w * 1000) / 1000 : null; }), zeilenJe: [...document.querySelectorAll("#karte .k-gruppe")].map((g) => g.querySelectorAll("svg.karte-svg").length),
          kleinsteBreite: svgs.length ? Math.round(Math.min(...svgs.map((e) => e.getBoundingClientRect().width))) : null, notenFarben: [...new Set(noten)], bahnDa: !!u("#bahn"), wahlDa: !!u("#wahlZeile") }; })(),
      knopfKarte: !!rect("#karteBtn"), rueckfrage: !!rect("#rueckfrage"),
      leiste: !!leiste, wahlDa: !!rect("#wahlZeile"), merkhilfeDa: !!rect("#merkhilfe"), startDa: !!rect("#startBtn"),
      uebersichtDa: !!rect("#uebersicht"), uebersichtOffen: !!(document.getElementById("uebersicht") && document.getElementById("uebersicht").open), uebersichtFelder: document.querySelectorAll("#uebersicht .ue-feld").length,
      uebersichtMedaillen: document.querySelectorAll("#uebersicht .ue-feld .medaille").length, uebersichtVerdeckt: [...document.querySelectorAll("#uebersicht[open] .ue-feld")].filter((f) => { const z = f.querySelector(".m-zeichen"), b = f.querySelector(".ue-best"); if (!z || !b || !b.textContent) return false; const rg = document.createRange(); rg.selectNodeContents(b); const a = z.getBoundingClientRect(), c = rg.getBoundingClientRect(); return a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom; }).length, medailleStart: !!rect("#startMedaille .medaille"), medailleEnde: !!rect("#eMedaille .medaille"), medailleLuft: (() => { const m = document.getElementById("eMedaille"); const z = m && m.closest(".e-rangzeile"); const v = z && z.previousElementSibling; if (!m || !v || !sichtbar(m)) return null; let oben = Infinity; for (const e of m.querySelectorAll("*")) { const r = e.getBoundingClientRect(); if (r.width && r.height) oben = Math.min(oben, r.top); } let unten = -Infinity; const w = document.createTreeWalker(v, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); const r = rg.getBoundingClientRect(); if (r.width) unten = Math.max(unten, r.bottom); } if (unten === -Infinity) return null; return Math.round((oben - unten) * 10) / 10; })(),
      vorzeichen: window.VKN ? VKN.runde.satz.vorzeichen : null, reihen: document.querySelectorAll("#tasten .tasten").length, tasten: knoepfe.length, tastenMinB: knoepfe.length ? Math.round(Math.min(...knoepfe.map((r) => r.width))) : null,
      tastenMinH: knoepfe.length ? Math.round(Math.min(...knoepfe.map((r) => r.height))) : null,
      schlüsselSichtbar: !!document.querySelector("#bahn .schluessel") };
  }
  return m;
}

// die HTML-Datei (ab docs/) hinter der Adresse eines Zustands
const htmlVon = (url) => { const p = url.split(/[?#]/)[0].replace(/^\/docs\//, ""); return p === "" || p.endsWith("/") ? `${p}index.html` : p; };
const WIEDERHOLEN_HOECHSTENS = 5;

/** Die gemessenen Seiten, die der Diff gegen `basis` berührt, und die berührten, die hier kein Zustand zeigt. */
function beruehrt(basis) {
  const { dateien } = diff(basis);
  const seiten = dateien.length ? betroffen(path.join(WURZEL, "docs"), dateien).seiten : [];
  const gemessen = new Set(SEITEN.map((s) => htmlVon(s.url)));
  return { seiten: seiten.filter((s) => gemessen.has(s)), ohne: seiten.filter((s) => !gemessen.has(s)) };
}

// ------------------------------------------------------------------ Lauf
(async () => {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
  const nurFormat = arg("--nur"), nurSeite = arg("--seite");
  let wahl = arg("--html") ? arg("--html").split(",") : null;
  if (process.argv.includes("--geaendert")) {
    const basis = arg("--geaendert") && !arg("--geaendert").startsWith("--") ? arg("--geaendert") : "main";
    let b;
    try { b = beruehrt(basis); }
    catch (e) { console.error(e.message); process.exit(2); }
    if (b.ohne.length) console.log(`# ohne Messung: ${b.ohne.join(", ")}`);
    if (process.argv.includes("--liste")) { for (const s of b.seiten) console.log(s); return; }
    wahl = b.seiten;
    if (!wahl.length) { console.log(`Gegen ${basis} ist keine gemessene Seite berührt.`); return; }
  }
  // Die Liste in der Reihenfolge der Ausgabe: je Format die Überschrift, dann seine Zustände. Ein Posten ist fertig, sobald er
  // `zeilen` hat; gedruckt wird immer nur der fertige Anfang der Liste.
  const posten = [];
  for (const f of FORMATE) {
    if (nurFormat && nurFormat !== f.name) continue;
    posten.push({ zeilen: [`\n=== ${f.w}×${f.h} (${f.name}, Touch) ===`] });
    for (const s of SEITEN) {
      if (nurSeite && !s.name.toLowerCase().includes(nurSeite.toLowerCase())) continue;
      if (wahl && !wahl.includes(htmlVon(s.url))) continue;
      if (f.nurLesen && !s.lesen) continue;
      if (f.nurFrage && !mitFrage(s)) continue;
      posten.push({ f, s });
    }
  }
  if (wahl ? posten.filter((x) => x.s).length > 20 : !nurFormat && !nurSeite) sperreNehmen("Layout-Prüfung");
  let browser;
  try { browser = await starteChrome(lade("playwright-core").chromium, { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] }); }
  catch (e) { console.error(e.message); process.exit(2); }
  const srv = await server(WURZEL), port = srv.address().port;
  let gesamt = 0, naechster = 0, gedruckt = 0;
  const drucken = () => { while (gedruckt < posten.length && posten[gedruckt].zeilen) for (const z of posten[gedruckt++].zeilen) console.log(z); };
  const nochmal = [], zweite = [];   // abgelaufene Wartezeit: später allein noch einmal
  const messe = async (dran, wiederholung) => {
      const { f, s } = dran, zeilen = [], sage = (z) => zeilen.push(z);
      let meldungen = 0;
      const bekannt = [];
      const ctx = await browser.newContext({ viewport: { width: f.w, height: f.h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
      ctx.on("page", (p) => p.on("pageerror", (e) => sage(`  [Seitenfehler] ${e.message}`)));
      const p = await ctx.newPage();
      try {
        await p.goto(`http://127.0.0.1:${port}${s.url}`, { waitUntil: "load" });
        await p.waitForSelector(s.warte, { timeout: WARTEN });
        await p.waitForTimeout(600);
        if (!await p.evaluate(() => matchMedia("(pointer: coarse)").matches)) sage("  [Warnung] pointer: coarse trifft nicht zu");
        if (s.vorher) await s.vorher(p);
        const m = await p.evaluate(messen, { hoehe: MIN_HOEHE, abstand: MIN_ABSTAND, breite: f.w, format: f.name, abzReihe: ABZ_REIHE_PLATZ, filmKarte: FILM_KARTE_PLATZ, fruehere: FRUEHERE_PLATZ });
        // quer kürzt viewer.css den langen Namen „Das ganze Stück“ in der Kopfzeile mit „…“ – gewollt
        if (s.nachAufnahme) m.ragt = m.ragt.filter((t) => !t.startsWith("button#schrittName"));
        const werte = [];
        if (m.kopf != null) werte.push(`Kopf ${m.kopf}`);
        if (m.kopfbereich != null) werte.push(`Kopf+Schritt-Zeile ${m.kopfbereich}`);
        if (m.leiste != null) werte.push(`Leiste ${m.leiste}`);
        if (m.kopfPlusLeiste != null) werte.push(`Kopfbereich+Leiste ${m.kopfPlusLeiste}`);
        if (m.titelZeilen != null) werte.push(`Titel ${m.titelZeilen <= 1.3 ? "1 Zeile" : m.titelZeilen + " Zeilen"}${m.titelAbgeschnitten ? " (gekürzt)" : ""} „${m.titelSichtbar}“`);
        if (m.startImBild) werte.push(`Start im Bild: ${m.startImBild}`);
        if (m.kurveImBild) werte.push(`Kurve im Bild: ${m.kurveImBild}, ${m.kurveH}px hoch`);
        if (m.ratImBild != null) werte.push(`Rückmeldung im Bild: ${m.ratImBild ? "ja" : "nein"}`);
        if (m.brettImBild != null) werte.push(`Griffbrett ${m.brettH}px hoch, ${m.brettImBild ? "im Bild" : "NICHT im Bild"}, Seite ${m.seiteH}px von ${f.h}px`);
        if (m.merkhilfe) werte.push(`Merkhilfe ${m.merkhilfe.sichtbar ? (m.merkhilfe.offen ? "offen" : "zu") : "nicht da"}`);
        if (m.karteImBild != null) werte.push(`Karte ${m.karteH}px hoch, ${m.karteImBild ? "samt Legende im Bild" : "NICHT ganz im Bild"}, Seite ${m.seiteH}px von ${f.h}px`);
        if (m.blitzUhr) werte.push("Blitz-Uhr da");
        if (m.blitzKnopf) werte.push("⚡-Knopf da");
        if (m.abzH) werte.push(`Abzeichen enden bei ${m.abzH}px, Seite ${m.seiteH}px von ${f.h}px`);
        if (m.neuesAbzeichen) werte.push(`„${m.neuesAbzeichen}“`);
        if (m.kachelnH) werte.push(`Kacheln enden bei ${m.kachelnH}px, Seite ${m.seiteH}px von ${f.h}px`);
        if (m.wahlZeile) werte.push(`Einstellungen ${m.wahlZeile.zu ? "zu" : "offen"}, Zeile ${m.wahlZeile.h}px „${m.wahlZeile.text}“`);
        if (m.kacheln) werte.push(`Kacheln: ${m.kacheln}`);
        if (m.weiterKarte) werte.push(`weiter üben ${m.weiterKarte}`);
        if (m.stuecke) werte.push(m.stuecke);
        if (m.abzReihePlatz) werte.push(`Abzeichen-Reihe braucht ${m.abzReihePlatz}px`);
        if (m.filmKartePlatz) werte.push(`Film-Karte braucht ${m.filmKartePlatz}px`);
        if (m.fruehereJahrePlatz) werte.push(`„Frühere Jahre“ braucht ${m.fruehereJahrePlatz}px`);
        if (s.nachAufnahme) {   // zuletzt gespielte Zeile samt Rückmelde-Streifen und Liedtext zwischen Kopf und Leiste
          const a = await p.evaluate(() => {
            const z = VKV.systems.filter((x) => x.t0 < window.__gespielt - 1e-3).at(-1), r = z.el.getBoundingClientRect();
            const leiste = document.querySelector(".randleiste").getBoundingClientRect();
            return { oben: Math.round(document.querySelector(".kopfbereich").getBoundingClientRect().bottom), unten: Math.round(leiste.top),
              top: Math.round(r.top + Math.min(z.lane.top, z.top) * r.width), bot: Math.round(r.top + z.bottom * r.width) };
          });
          werte.push(`gespielte Zeile ${a.top}–${a.bot} in ${a.oben}–${a.unten}px`);
          if (a.top < a.oben - 1) m.sonst.push(`Nach der Aufnahme liegt die zuletzt gespielte Zeile unter dem Kopf (Zeile ab ${a.top}px, Kopf bis ${a.oben}px)`);
          // ist die Zeile höher als der Platz, darf sie unten überstehen – dann muss sie oben anstehen
          if (a.bot > a.unten + 1 && a.top > a.oben + 20) m.sonst.push(`Nach der Aufnahme reicht die zuletzt gespielte Zeile unter die Leiste (bis ${a.bot}px, Leiste ab ${a.unten}px)`);
          // wie die Adressleiste am Handy: nur die Höhe ändert sich – dann darf die Seite nicht zum Strich springen
          const y = await p.evaluate(() => Math.round(scrollY));
          await p.setViewportSize({ width: f.w, height: f.h - 50 }); await p.waitForTimeout(500);
          const y2 = await p.evaluate(() => Math.round(scrollY));
          if (Math.abs(y2 - y) > 2) m.sonst.push(`Nach der Aufnahme springt die Seite, wenn sich nur die Fensterhöhe ändert (${y}px → ${y2}px)`);
        }
        if (s.schuettelei) {
          const k = m.schuettelei;
          if (!k) m.sonst.push("Schüttelei: die Karte fehlt");
          else {
            werte.push(`Karte seitlich ${k.seitlich}px, im Rahmen ${k.innen}px, ${k.zellen} Ei-Zellen ab ${k.zelleMin}px`);
            if (f.w < f.h && k.seitlich > 1) m.sonst.push(`Schüttelei: die Karte steht seitlich über (${k.seitlich}px)`);
            if (f.w < f.h && k.innen > 1) m.sonst.push(`Schüttelei: der Rahmen der Karte scrollt in sich (${k.innen}px)`);
            if (!k.zellen || k.zelleMin < MIN_HOEHE - 0.01) m.sonst.push(`Schüttelei: Tippfläche der Eier unter ${MIN_HOEHE}px (${k.zellen} Zellen, kleinste ${k.zelleMin}px)`);
          }
        }
        if (m.streifenHoehe != null) werte.push(`Streifen-Tippfläche ${m.streifenHoehe}`);
        // Gesangstrainer hochkant mit eingeklappten Einstellungen (E-1, E-7): Anzeige, Knöpfe und ganze Kurve im Bild, in der Reihenfolge
        if (s.gesang && f.name === "hochkant" && m.wahlZeile && m.wahlZeile.zu) {
          if (!m.startImBild.startsWith("ja")) m.sonst.push(`Gesang: „Start“ nicht im Bild (${m.startImBild})`);
          if (!m.kurveImBild.startsWith("ganz")) m.sonst.push(`Gesang: Kurve nicht ganz im Bild (${m.kurveImBild})`);
          if (m.wahlZeile.h > 60) m.sonst.push(`Gesang: Zeile der Einstellungen länger als zwei Zeilen (${m.wahlZeile.h}px)`);
        }
        // Lagentrainer hochkant (Konzept Lagentrainer, Abschnitt 3): alles ohne Scrollen im Bild – Griffbrett, Antworten, „Weiter“ bzw. das Ergebnis
        // (alle Ansichten – Üben, Lagen-Übersicht, Mein Griffbrett –, auch beim kleinen iPhone; bei geöffneten Einstellungen darf die Seite scrollen)
        // Merkhilfe (Stufe 6, E-17, E-22): nur im Startbild und nach der Runde da (und nur in der Ansicht Üben), während einer Frage nicht; zugeklappt
        // (außer in den Zuständen „Merkhilfe offen“)
        if (s.lagen) {
          const soll = await p.evaluate(() => !document.getElementById("buehne").hidden && ["bereit", "ende"].includes(VKL.runde.phase));
          if (m.merkhilfe.sichtbar !== soll) m.sonst.push(`Lagen: Merkhilfe ${m.merkhilfe.sichtbar ? "ist da, wo sie nicht da sein darf (Frage, Pause oder andere Ansicht)" : "fehlt im Startbild oder nach der Runde"}`);
          if (m.merkhilfe.offen !== !!s.merkhilfeOffen) m.sonst.push(`Lagen: Merkhilfe ist ${m.merkhilfe.offen ? "offen" : "zu"}, erwartet ${s.merkhilfeOffen ? "offen" : "zu"}`);
        }
        if (s.lagen && s.merkhilfeOffen && s.name.includes("Startbild") && f.w < f.h) {   // offene Merkhilfe: die Seite darf scrollen, das Griffbrett behält aber seine Höhe (nicht flach gedrückt)
          const b = await p.evaluate(() => { const v = document.querySelector("#brett svg"); return v && v.checkVisibility() ? { h: Math.round(v.getBoundingClientRect().height), n: v.querySelectorAll(".name").length } : null; });
          if (b && b.n && b.h / b.n < 38) m.sonst.push(`Lagen: bei offener Merkhilfe ist das Griffbrett flach gedrückt (${b.h}px bei ${b.n} Saiten)`);
          if (b) werte.push(`Griffbrett ${b.h}px`);
        }
        if (s.lagen) {   // Stufe 7: der Zeitbonus-Balken steht nur in einer Frage von „Benennen“ und „Finden“ (nie in der Blitzrunde, im Startbild, am Ende, in den anderen Ansichten)
          const soll = await p.evaluate(() => !document.getElementById("buehne").hidden && !VKL.runde.blitz && ["frage", "pause", "weiter"].includes(VKL.runde.phase));
          if (m.tempoDa !== soll) m.sonst.push(`Lagen: Zeitbonus-Balken ${m.tempoDa ? "ist da, wo er nicht da sein darf" : "fehlt in der Frage"}`);
          if (m.tempoDa) {   // der Balken folgt der Kurve der Tempo-Punkte: in der Frage nach der Zeit seit der Marke, danach nach der Zeit der Antwort (leer ohne Tempo)
            // Balken und Sollwert im selben Aufruf, also zum selben Zeitpunkt: in der Frage läuft die Uhr weiter (25 % je Sekunde)
            const { ist, soll } = await p.evaluate(async () => {
              const G = await import("/docs/js/griffbrett.js"), R = VKL.runde, st = R.st;
              const tp = document.querySelector("#buehne > #tempo"), breite = (w) => tp.querySelector(w).getBoundingClientRect().width;
              const ist = Math.round(100 * breite("i") / breite("b"));
              const kurve = () => {
                if (R.phase === "frage") return G.tempoAnteil(Math.max(0, R.uhr.sekunden(performance.now()) - st.marke));
                if (st.aufgeloest || (st.frage.art === "benennen" && st.fehler) || !st.zeiten.length) return 0;
                const zs = st.frage.art === "finden" ? st.zeiten : st.zeiten.slice(0, 1);   // Finden: das Mittel über alle Stellen wie die Punkte, Benennen: die eine Zeit
                return zs.reduce((a, t) => a + G.tempoAnteil(t), 0) / zs.length;
              };
              return { ist, soll: Math.round(100 * kurve()) };
            });
            werte.push(`Zeitbonus ${ist} % (${m.tempoH}px hoch)`);
            if (Math.abs(ist - soll) > 8) m.sonst.push(`Lagen: der Zeitbonus-Balken steht bei ${ist} %, die Kurve der Tempo-Punkte sagt ${soll} %`);
            if (s.tempoUngefaehr !== undefined && Math.abs(soll - s.tempoUngefaehr) > 25) m.sonst.push(`Lagen: der Zeitbonus müsste rund ${s.tempoUngefaehr} % sein, ist ${soll} %`);
          }
          if (s.endeAufschluesselung) {
            const t = await p.evaluate(() => ({ tempo: document.getElementById("eTempo").textContent, regel: document.getElementById("eRegel").getBoundingClientRect().height, punkte: +document.getElementById("ePunkte").textContent }));
            const mm = /Antworten (\d+) von (\d+) · Tempo (\d+) von (\d+)/.exec(t.tempo);
            if (!mm || +mm[1] + +mm[3] !== t.punkte) m.sonst.push(`Lagen: Aufschlüsselung „${t.tempo}“ ergibt nicht ${t.punkte}`);
            if (t.regel > 50) m.sonst.push(`Lagen: die Regelzeile am Ende ist ${Math.round(t.regel)}px hoch (mehr als zwei Zeilen)`);
            werte.push(`„${t.tempo}“`);
          }
        }
        if (s.lagen && s.merkhilfeOffen) {   // Stufe 7 (E-33): das beschriftete Brett der Lage im offenen Kasten – nicht bei „gemischt“, lesbar (Schrift ≥ 11px) und nicht breiter als sein Feld
          const b = m.merkBrett;
          if (s.merkBrett === false) { if (b) m.sonst.push("Lagen: bei „gemischt“ darf die Merkhilfe kein Brett zeigen"); }
          else if (!b) m.sonst.push("Lagen: das beschriftete Brett fehlt in der offenen Merkhilfe");
          else {
            if (b.kleinste < 11) m.sonst.push(`Lagen: Schrift im Merkhilfe-Brett nur ${b.kleinste}px`);
            if (b.breiter) m.sonst.push("Lagen: das Brett der Merkhilfe ist breiter als sein Feld");
            if (b.n < 16) m.sonst.push(`Lagen: nur ${b.n} Töne im Brett der Merkhilfe`);
            werte.push(`Merkhilfe-Brett ${b.h}px hoch, ${b.n} Töne, Schrift ab ${b.kleinste}px`);
          }
        }
        if (s.lagen) {   // Stufe 4: Blitz-Uhr nur in der Blitzrunde, ⚡-Knopf im Startbild (nicht bei „gemischt“), neues Abzeichen am Rundenende
          if (s.blitzUhr !== undefined && m.blitzUhr !== s.blitzUhr) m.sonst.push(`Lagen: Blitz-Uhr ${m.blitzUhr ? "ist da, wo sie nicht da sein darf" : "fehlt in der Blitzrunde"}`);
          if (s.blitzKnopf !== undefined && m.blitzKnopf !== s.blitzKnopf) m.sonst.push(`Lagen: ⚡-Knopf ${m.blitzKnopf ? "ist da, wo er nicht da sein darf (gemischt)" : "fehlt im Startbild"}`);
          if (s.uhrNachFehler) { const d = await p.evaluate(() => window.__uhrNachFehler); if (!d || !d.laeuft || d.phase !== "frage" || d.b - d.a < 1) m.sonst.push(`Lagen: nach einem Fehler läuft die Blitz-Uhr nicht weiter (${JSON.stringify(d)})`); }
          if (s.abzeichenFrisch && !m.neuesAbzeichen) m.sonst.push("Lagen: das frisch erreichte Abzeichen wird am Rundenende nicht gezeigt");
        }
        if (s.instrumentIst) {   // Stufe 5: die Seite zeigt das erwartete Instrument mit der erwarteten Zahl Saiten
          const ist = await p.evaluate(() => ({ zeile: document.getElementById("wahlZeile").textContent, saiten: (() => { const n = [...document.querySelectorAll("#brett svg .name, #karte svg .name")].filter((e) => e.checkVisibility()); return n.length ? new Set(n.map((e) => e.textContent)).size : null; })() }));
          const name = { gitarre: "Gitarre", "e-bass": "E-Bass", ukulele: "Ukulele" }[s.instrumentIst];
          if (!ist.zeile.startsWith(name)) m.sonst.push(`Lagen: die Zeile der Einstellungen beginnt nicht mit „${name}“ („${ist.zeile}“)`);
          if (ist.saiten !== null && ist.saiten !== s.saiten) m.sonst.push(`Lagen: ${ist.saiten} Saiten beschriftet, erwartet ${s.saiten}`);
        }
        if (s.lagentrainerBlock) {   // Startseite: drei Knöpfe, einzeilig und mindestens 44px hoch (die allgemeine Prüfung oben misst Höhe und Abstand)
          const knoepfe = await p.evaluate(() => [...document.querySelectorAll(".lagentrainer .links a")].map((a) => ({ t: a.textContent.trim(), h: Math.round(a.getBoundingClientRect().height), href: a.getAttribute("href") })));
          if (knoepfe.length !== 3) m.sonst.push(`Startseite: ${knoepfe.length} Knöpfe im Block Lagentrainer, erwartet 3`);
          werte.push(knoepfe.map((k) => `${k.t} ${k.h}px`).join(" · "));
        }
        if (s.lagen && f.w < f.h && !(m.wahlZeile && !m.wahlZeile.zu) && !s.merkhilfeOffen) {   // aufgeklappt darf die Seite scrollen
          if (m.seiteH > f.h + 1) m.sonst.push(`Lagen: die Seite scrollt (${m.seiteH}px bei ${f.h}px)`);
          if (m.brettImBild === false) m.sonst.push("Lagen: das Griffbrett ist nicht ganz im Bild");
          if (m.tastenImBild === false || m.weiterImBild === false) m.sonst.push("Lagen: Antworten oder „Weiter“ nicht im Bild");
          if (m.karteImBild === false) m.sonst.push("Lagen: die Karte „Mein Griffbrett“ ist mit ihrer Legende nicht ganz im Bild (E-6)");
          if (m.abzImBild === false) m.sonst.push("Lagen: die Liste der Abzeichen ist nicht ganz im Bild");
          if (m.karteUeberlauf) m.sonst.push(`Lagen: die Karte ist breiter als ihr Feld (${m.karteUeberlauf})`);
        }
        if (s.lagen && f.w > f.h && !(m.wahlZeile && !m.wahlZeile.zu) && !s.merkhilfeOffen) {   // Handy quer: das Griffbrett darf scrollen, die Antworten (Kreis, Tasten) und „Weiter“ nicht unter den Bildrand
          // Ausnahme `weiterQuerTief`: zwei Reihen Tasten (alle zwölf Töne, Darstellung „Tasten“) schieben „Weiter“ quer unter den Bildrand – schon vor Stufe 7 (main: 407px bei 390px)
          const lage = `Antworten ${m.tastenImBild === false ? "nein" : "ja"}, „Weiter“ ${m.weiterImBild === false ? "nein" : "ja"}`;
          const meldung = `Lagen: quer liegen Antworten oder „Weiter“ unter dem Bildrand (${lage}; Bild ${f.h}px)`;
          if (f.nurFrage && s.flachBekannt === lage) bekannt.push(`${meldung} – schon auf main so, nicht gezählt`);
          else if (m.tastenImBild === false || (m.weiterImBild === false && (f.nurFrage || !s.weiterQuerTief))) m.sonst.push(meldung);
        }
        // Notenlesetrainer (Konzept Notenlesen, Abschnitt 3): hochkant alles ohne Scrollen im Bild (auch beim kleinen iPhone; mit offenen Einstellungen oder Merkhilfe darf die Seite
        // scrollen); quer in zwei Spalten, Bahn und Antworten (und das Ende) ganz im Bild; Antwortknöpfe 44px hoch, mindestens 40px breit; Einstellungen und Merkhilfe nur außerhalb der Runde
        if (s.lesen && m.lesen) {
          const L = m.lesen, lauf = L.phase === "lauf" || L.phase === "falsch", fine = L.phase === "fine", offen = (m.wahlZeile && !m.wahlZeile.zu) || (m.merkhilfe && m.merkhilfe.offen) || L.uebersichtOffen;
          werte.push(`${L.phase}${L.pause ? " (Pause)" : ""}${L.uebersichtDa ? `; Übersicht ${L.uebersichtOffen ? "offen" : "zu"}` : ""}; Bahn ${L.bahn ? `${L.bahn.w}×${L.bahn.h}px, ${L.bahn.imBild ? "im Bild" : "NICHT im Bild"}` : "–"}${L.antwort ? `, Antworten ${L.antwort.imBild ? "im Bild" : "NICHT im Bild"} (${L.reihen} Reihe${L.reihen === 1 ? "" : "n"})` : ""}${L.ende ? `, Ende bis ${L.ende.unten}px` : ""}${L.fine ? `, Fine bis ${L.fine.unten}px` : ""}${L.tempoAngabe ? `, „${L.tempoAngabe.text}“` : ""}; Seite ${L.seiteH}px von ${f.h}px`);
          if (L.seiteB > f.w + 1) m.sonst.push(`Lesen: die Seite ist breiter als das Bild (${L.seiteB}px bei ${f.w}px)`);
          // Stufe 4 (Medaillen): im Startbild die Übersicht der Sets (16 Felder, eingeklappt, hochkant ohne Scrollen) und die Medaille des Sets, am Ende die Medaille des Sets
          if (L.uebersichtVerdeckt) m.sonst.push(`Lesen: in der Übersicht verdeckt das Zeichen der Medaille den Bestwert (${L.uebersichtVerdeckt} Felder)`);
          if (L.phase === "bereit" && !L.karteDa && (!L.uebersichtDa || L.uebersichtFelder !== 16)) m.sonst.push(`Lesen: im Startbild fehlt die Übersicht der Sets (${L.uebersichtFelder} von 16 Feldern)`);
          if (L.phase === "bereit" && !L.karteDa && !L.medailleStart) m.sonst.push("Lesen: im Startbild fehlt die Medaille des Sets");
          if (L.phase === "ende" && !L.medailleEnde) m.sonst.push("Lesen: am Ende fehlt die Medaille des Sets");
          if (L.phase === "ende" && L.medailleLuft !== null && L.medailleLuft < 2) m.sonst.push(`Lesen: die Medaille (mit „neu“) überlappt die Zeile darüber oder berührt sie (Abstand ${L.medailleLuft}px)`);
          // Stufe 5 (Stand und Karte): im Startbild der Knopf „Meine Noten“; die Karte zeigt alle 52 Noten mit je einer Marke, ganz im Bild und ohne Scrollen (hochkant wie quer), Legende und „Zurück“ (44px), die Noten bleiben schwarz oder weiß (Vorder- wie Hintergrund des Blatts), sonst nichts von der Runde
          if (L.phase === "bereit" && !L.karteDa && !L.knopfKarte) m.sonst.push("Lesen: im Startbild fehlt der Knopf „Meine Noten“");
          if (L.karteDa && L.karte) {
            const K = L.karte;
            if (K.marken !== 52) m.sonst.push(`Lesen: auf der Karte ${K.marken} von 52 Marken`);
            if (!K.legende || !K.zurueck) m.sonst.push("Lesen: auf der Karte fehlt die Legende oder „Zurück“");
            if (K.zurueckH < MIN_HOEHE - 0.01) m.sonst.push(`Lesen: „Zurück“ auf der Karte zu niedrig (${K.zurueckH}px)`);
            if (!K.imBild) m.sonst.push(`Lesen: die Karte ragt aus dem Bild (bis ${K.unten}px von ${f.h}px)`);
            if (L.seiteH > f.h + 0.5) m.sonst.push(`Lesen: die Karte scrollt (${L.seiteH}px bei ${f.h}px)`);
            if (K.markeMin !== null && K.markeMin < 14) m.sonst.push(`Lesen: die Marken auf der Karte sind zu klein (${K.markeMin}px, verlangt mindestens 14px)`);
            if (f.w < f.h && K.zeilenJe.every((n) => n > 1) && Math.max(...K.massstab) - Math.min(...K.massstab) > 0.02 * Math.max(...K.massstab)) m.sonst.push(`Lesen: die drei Gruppen der Karte stehen in zwei Zeilen, aber nicht im selben Maßstab (${K.massstab.join(" / ")})`);
            if (K.bahnDa || K.wahlDa) m.sonst.push("Lesen: neben der Karte steht noch die Bahn oder die Wahl");
            if (K.notenFarben.some((c) => { const t = c.match(/\d+/g); return !t || !(t[0] === t[1] && t[1] === t[2]); })) m.sonst.push(`Lesen: Noten auf der Karte gefärbt (${K.notenFarben.join(", ")})`);
            werte.push(`Karte Zeilen ${K.zeilenJe.join("/")}, Maßstab ${K.massstab.join("/")}, ${K.marken} Marken (${K.markeMin ?? "–"}px), kleinste Zeile ${K.kleinsteBreite}px breit, bis ${K.unten}px`);
          }
          if ((lauf || fine) && L.uebersichtDa) m.sonst.push("Lesen: die Übersicht der Sets ist während der Runde da");
          if ((lauf || fine) && (L.wahlDa || L.merkhilfeDa)) m.sonst.push("Lesen: Einstellungen oder Merkhilfe sind während der Runde da");
          if (!lauf && !fine && !L.karteDa && !L.merkhilfeDa && L.phase !== "falsch") m.sonst.push("Lesen: die Merkhilfe fehlt im Startbild oder am Ende");
          if ((lauf || fine) && !L.leiste) m.sonst.push("Lesen: die Leiste fehlt in der Runde");
          if ((lauf || fine) && !L.schlüsselSichtbar) m.sonst.push("Lesen: kein Schlüssel auf der Bahn");
          if (L.modus === "challenge" && (lauf || fine)) {   // Stufe 3: Tempoangabe über der Notenzeile ganz im Bild, kein Zeitbonus, in der Pause deckt die Decke die ganze Bahn zu, am Ende steht „Fine.“
            if (!L.tempoAngabe || !L.tempoAngabe.imBild) m.sonst.push("Lesen: die Tempoangabe der Challenge fehlt oder ragt aus der Bahn");
            if (L.zeitbonusDa) m.sonst.push("Lesen: in der Challenge steht der Zeitbonus-Balken");
            if (L.pause && !(L.decke && L.decke.deckt)) m.sonst.push("Lesen: in der Pause der Challenge deckt nichts die Bahn zu");
            if (!L.pause && L.decke) m.sonst.push("Lesen: die Decke der Pause steht ohne Pause da");
            if (fine && (!L.tempoAngabe || L.tempoAngabe.text !== "Fine.")) m.sonst.push("Lesen: am Ende der Challenge fehlt „Fine.“ über der Bahn");
            if (fine && !L.fine) m.sonst.push("Lesen: das Ergebnis der Challenge fehlt");
          }
          if (lauf && L.tasten && (L.tastenMinH < MIN_HOEHE - 0.01 || L.tastenMinB < 40)) m.sonst.push(`Lesen: Antwortknöpfe zu klein (${L.tastenMinB}×${L.tastenMinH}px, verlangt 40×44px)`);
          const knoepfeSoll = { ohne: [7, 1], kreuz: [5, 1], b: [5, 1], gemischt: [17, 3] }[L.vorzeichen] || [7, 1];   // Stufe 2: Kreuz oben, Stammtöne Mitte, B unten – ein Set zeigt nur seine Reihen
          if (lauf && L.tasten && (L.tasten !== knoepfeSoll[0] || L.reihen !== knoepfeSoll[1])) m.sonst.push(`Lesen: ${L.tasten} Antwortknöpfe in ${L.reihen} Reihe(n), verlangt ${knoepfeSoll[0]} in ${knoepfeSoll[1]}`);
          if (f.w < f.h && !offen) {
            if (L.seiteH > f.h) m.sonst.push(`Lesen: die Seite scrollt (${L.seiteH}px bei ${f.h}px)`);
            if (L.bahn && !L.bahn.imBild) m.sonst.push("Lesen: die Bahn ist nicht ganz im Bild");
            if (lauf && L.antwort && !L.antwort.imBild) m.sonst.push("Lesen: die Antworten sind nicht ganz im Bild");
            if (L.ende && !L.ende.imBild) m.sonst.push("Lesen: das Ende der Runde ist nicht ganz im Bild");
            if (L.fine && !L.fine.imBild) m.sonst.push("Lesen: das Ende der Challenge ist nicht ganz im Bild");
          }
          if (f.w > f.h && !offen) {   // quer: Bahn und Antworten ganz im Bild, auch mit dem größten Set; das Startbild und das Ende ebenfalls
            if (L.bahn && !L.bahn.imBild) m.sonst.push(`Lesen: quer ist die Bahn nicht ganz im Bild (bis ${L.bahn.unten}px von ${f.h}px)`);
            if (lauf && L.antwort && !L.antwort.imBild) m.sonst.push(`Lesen: quer sind die Antworten nicht ganz im Bild (bis ${L.antwort.unten}px von ${f.h}px)`);
            if (L.ende && !L.ende.imBild) m.sonst.push(`Lesen: quer ist das Ende nicht ganz im Bild (bis ${L.ende.unten}px von ${f.h}px)`);
            if (L.fine && !L.fine.imBild) m.sonst.push(`Lesen: quer ist das Ende der Challenge nicht ganz im Bild (bis ${L.fine.unten}px von ${f.h}px)`);
            if (L.seiteH > f.h && ["bereit", "ende", "fine"].includes(L.phase)) m.sonst.push(`Lesen: quer scrollt die Seite (${L.seiteH}px bei ${f.h}px)`);   // die Seitenhöhe, nicht nur #ende: schon 1px zu viel ist ein Scrollbalken
          }
        }
        if (s.gesang && f.name === "hochkant" && !m.reihenfolge) m.sonst.push("Gesang: Reihenfolge Anzeige – Knöpfe – Kurve – Rückmeldung stimmt nicht");
        const status = m.klein.length || m.nah.length || m.ragt.length || m.sonst.length || m.hinweise.length ? "MELDUNG" : bekannt.length ? "BEKANNT" : "ok";
        sage(`${status.padEnd(8)} ${s.name} – ${m.flaechen} Flächen${werte.length ? "; " + werte.join("; ") : ""}`);
        for (const k of m.klein) { sage(`           unter ${MIN_HOEHE}px: ${k}`); meldungen++; }
        for (const k of m.ragt) { sage(`           Beschriftung ragt über die Fläche: ${k}`); meldungen++; }
        for (const k of m.sonst) { sage(`           ${k}`); meldungen++; }
        for (const k of m.nah) { sage(`           Abstand unter ${MIN_ABSTAND}px: ${k}`); meldungen++; }
        for (const k of m.hinweise) { sage(`           Startseite: ${k}`); meldungen++; }
        if (m.ueberlauf) { sage(`           Überlauf: ${m.ueberlauf}`); meldungen++; }
        for (const k of bekannt) sage(`           ${k}`);
        dran.bekannt = bekannt.length;
      } catch (e) {
        if (e.name === "TimeoutError" && !wiederholung && nochmal.length < WIEDERHOLEN_HOECHSTENS) {
          nochmal.push(dran);
          dran.vorher = zeilen.concat(`           1. Anlauf: ${e.message.split("\n")[0]}`);
          await ctx.close();
          return;
        }
        sage(`FEHLER   ${s.name}: ${e.message.split("\n")[0]}`); meldungen++;
      }
      await ctx.close();
      if (wiederholung && !zeilen.some((z) => z.startsWith("FEHLER"))) zweite.push(`${s.name} (${f.name})`);
      dran.zeilen = (dran.vorher || []).concat(zeilen);
      gesamt += meldungen;
      drucken();
  };
  const arbeiten = async () => {
    while (naechster < posten.length) {
      const dran = posten[naechster++];
      if (!dran.zeilen) await messe(dran, false);   // mit `zeilen`: Überschrift
    }
  };
  drucken();
  await Promise.all(Array.from({ length: GLEICHZEITIG }, arbeiten));
  for (const dran of nochmal) await messe(dran, true);
  drucken();
  await browser.close(); srv.close();
  if (zweite.length) console.log(`\nerst im zweiten Anlauf: ${zweite.join(", ")}`);
  const bekannte = posten.reduce((n, x) => n + (x.bekannt || 0), 0);
  if (bekannte) console.log(`\n${bekannte} bekannte(r) Befund(e) bei quer-flach, nicht gezählt (oben „BEKANNT“)`);
  console.log(`\n${gesamt ? gesamt + " Meldung(en)" : "keine Meldung"} (Höhe ≥ ${MIN_HOEHE}px, Abstand nebeneinander ≥ ${MIN_ABSTAND}px)`);
  process.exit(gesamt ? 1 : 0);
})();
