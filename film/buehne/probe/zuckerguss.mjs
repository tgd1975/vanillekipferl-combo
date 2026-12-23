// Probedaten für die Szenen 9–12, solange film/build/ sie noch nicht hat: die Zeiten aus dem Konzept (Abschnitt 4.3), die
// Seitenbilder aus den Fotos des technischen Durchlaufs (film/durchlauf.mjs), Mundbewegungen aus den Noten des Stücks.
// Ergebnis in probe/daten-zuckerguss/ (nicht im Repo). Ansehen:
//   node film/buehne/probe/zuckerguss.mjs [Ordner mit den Durchlauf-Fotos]
//   DATEN=probe/daten-zuckerguss/ node film/buehne/bogen.mjs <ziel.jpg> 99 118 0.5
import { mkdir, writeFile, rm, link, copyFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { server, WURZEL } from "../server.mjs";
import { starte } from "../playwright.mjs";

const ZIEL = fileURLToPath(new URL("daten-zuckerguss/", import.meta.url));
const QUELLE = (process.argv[2] || WURZEL + "film/build/durchlauf").replace(/\/?$/, "/");
const FPS = 30, ENDE = 165;

await rm(ZIEL, { recursive: true, force: true });
await mkdir(ZIEL + "roh", { recursive: true });

// Finale: die Übungsseite mit den zwei Sternen und der Medaillenmeldung (nur für die Probe von Hand hineingeschrieben)
const s = await server(0, WURZEL), br = await starte();
let stellen12;
try {
  const c = await br.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2.77, colorScheme: "light" });
  const p = await c.newPage();
  await p.goto(s.url + "docs/viewer/?song=stille-nacht&part=sopran");
  await p.waitForSelector("#pages svg");
  stellen12 = await p.evaluate(() => {
    document.getElementById("schrittName").textContent = "Schritt 18 von 18 · Ganzes Stück im Tempo ▾";
    const h = document.getElementById("schrittHinweis"); h.textContent = "🏅 Sopran · Stille Nacht ist jetzt Silber: Ganzes Stück"; h.classList.add("abz"); h.hidden = false;
    const z = document.getElementById("zusammenfassung"); z.hidden = false;
    z.innerHTML = '<p><span class="sterne">★★☆</span> <b>40 von 46 Tönen getroffen (87 %)</b></p>';
    const k = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
    return { sterne: k(z.querySelector(".sterne")), medaille: k(h) };
  });
  await p.screenshot({ path: ZIEL + "roh/meldung.jpg", type: "jpeg", quality: 90 });
} finally { await br.close(); s.zu(); }

const bild = (n) => (n === "meldung" ? ZIEL + "roh/meldung.jpg" : `${ZIEL}roh/${n}.jpg`);
for (const n of ["09-1-lied", "09-2-f-1", "09-2-f-2", "09-2-f-3", "09-2-f-4", "09-2-f-5", "09-3-tonreihe", "09-4-sequenz", "09-7-stimmlage-ergebnis",
  "10-1-bahn", "10-2-antwort-1-G", "10-2-antwort-2-A", "10-2-antwort-3-G", "10-2-antwort-4-E", "11-1-frage", "11-2-tipp-1", "11-2-tipp-2", "11-2-tipp-3"])
  await copyFile(QUELLE + n + ".jpg", bild(n));

const zeile = (t, dauer, wer, text, extra = {}) => ({ t, dauer, wer, text, ...extra });
const bei = (ab, r) => ({ ab, ...r });
const box = (x, y, w, h) => ({ x, y, w, h });

// Gesang im Finale aus den Noten: Takt 9–12 im Tempo (9,6 s ab 142)
const lied = JSON.parse(readFileSync(WURZEL + "docs/songs/stille-nacht.json", "utf8"));
const taktS = 2.4, sp = lied.parts.find((x) => x.id === "sopran");
const zeit = (t) => 142.4 + ((t - 6) / lied.barLength) * taktS;
const silbenZeile = (von, bis) => {
  const silben = [];
  for (const n of sp.notes.filter((n) => n.t >= von - 1e-6 && n.t < bis - 1e-6)) {
    const d = (n.d / lied.barLength) * taktS;
    if (n.syl) silben.push({ t: zeit(n.t), dauer: d, text: n.syl }); else silben.at(-1).dauer += d;
  }
  return zeile(silben[0].t, silben.at(-1).t + silben.at(-1).dauer - silben[0].t, "silben", silben.map((x) => (x.text.endsWith("-") ? x.text : x.text + " ")).join("").trim(), { silben });
};

const szenen = [
  { nr: 9, name: "Gesangstrainer", start: 99, ende: 118,
    zeilen: [zeile(99, 1.3, "K", "Ein Ton will nicht?"),
      zeile(101, 4.8, "K", "Im Gesangstrainer hörst du ihn, singst ihn nach und siehst, ob du drüber bist oder drunter."),
      zeile(106, 3.5, "K", "Ton für Ton durchs Lied, oder mit Tonfolgen zum Einsingen."),
      zeile(110, 3.6, "K", "Und welche Stimmlage du hast, misst die Seite in drei Minuten.")],
    bilder_: [[99, "09-1-lied"], [101, "09-2-f-1"], [102, "09-2-f-2"], [103, "09-2-f-3"], [104, "09-2-f-4"], [105, "09-2-f-5"], [106, "09-3-tonreihe"], [107.8, "09-4-sequenz"], [110, "09-7-stimmlage-ergebnis"]],
    ansichten: [{ ab: 101, id: "lied" }, { ab: 107.8, id: "sequenz" }, { ab: 110, id: "stimmlage" }],
    ereignisse: [...[76, 78, 80, 81, 83, 81, 80, 78, 76].map((m, i) => ({ t: 108 + i * 0.2, art: "ton", midi: m, wer: "seite" })),
      { t: 114.2, art: "brumm" }, { t: 114.9, art: "klirr" }, { t: 115.6, art: "klirr" }, { t: 116.3, art: "klirr" }],
    stellen: { zielton: [bei(101, box(20, 143, 170, 82))], kurve: [bei(101, box(20, 400, 350, 262))], hinweis: [bei(101, box(20, 685, 350, 30))],
      getroffen: [bei(105, box(20, 685, 350, 30))], tonreihe: [bei(106, box(20, 343, 350, 45))], sequenz: [bei(107.8, box(10, 66, 370, 55))],
      ergebnis: [bei(110, box(36, 135, 325, 100))], balken: [bei(110, box(36, 250, 325, 190))] } },
  { nr: 10, name: "Notenlesetrainer", start: 118, ende: 129,
    zeilen: [zeile(118, 1.6, "K", "Lauter Punkte auf Linien?"), zeile(120, 4.2, "K", "Im Notenlesetrainer wandern die Noten vorbei, und du sagst, wie sie heißen.")],
    bilder_: [[118, "10-1-bahn"], [122, "10-2-antwort-1-G"], [125, "10-2-antwort-2-A"], [126.1, "10-2-antwort-3-G"], [127, "10-2-antwort-4-E"]],
    ansichten: [{ ab: 120, id: "bahn" }],
    tipps: [[122, "knopfG", 246], [125, "knopfA", 298], [126.1, "knopfG", 246], [127, "knopfE", 143]].map(([t, ziel, x]) => ({ t, ziel, x, y: 382 })),
    stellen: { bahn: [bei(120, box(20, 123, 350, 172))], zaehler: [bei(120, box(20, 84, 200, 36))], knopfG: [bei(120, box(225, 360, 43, 44))] } },
  { nr: 11, name: "Lagentrainer", start: 129, ende: 142,
    zeilen: [zeile(130, 4.4, "K", "Und auf der Gitarre: Wo ist überall ein A, sagen wir in der fünften Lage?"),
      zeile(135, 2.2, "K", "Der Lagentrainer fragt, du tippst."), zeile(138, 2.6, "K", "Ganz ohne Gitarre, sogar in der Straßenbahn.")],
    bilder_: [[129, "11-1-frage"], [135.3, "11-2-tipp-1"], [136.1, "11-2-tipp-2"], [136.9, "11-2-tipp-3"]],
    ansichten: [{ ab: 131, id: "lagen" }],
    tipps: [{ t: 135.3, ziel: "treffer1", x: 105, y: 576 }, { t: 136.1, ziel: "treffer2", x: 253, y: 465 }, { t: 136.9, ziel: "treffer3", x: 105, y: 296 }],
    ereignisse: [{ t: 138, art: "bremse" }],
    stellen: { frage: [bei(131, box(90, 183, 210, 30))], griffbrett: [bei(131, box(30, 268, 340, 345))], gefunden: [bei(136.9, box(115, 627, 160, 26))] } },
  { nr: 12, name: "Finale", start: 142, ende: ENDE,
    zeilen: [silbenZeile(6, 7.5), silbenZeile(7.5, 9), zeile(152.9, 7, "K", "Also: Stimme. Abspielen. Weiter und aufnehmen. Den Rest zeigt dir die Seite."),
      zeile(160, 0.62, "KE", "Uns nicht!")],
    bilder_: [[142, "meldung"]],
    ansichten: [{ ab: 142, id: "blatt" }, { ab: 152, id: "meldung" }],
    ereignisse: [{ t: 153.48, art: "glocke", zeichen: "mikro" }, { t: 154.85, art: "glocke", zeichen: "play" }, { t: 156.85, art: "glocke", zeichen: "aufnahme" }],
    stellen: { sterne: [bei(142, stellen12.sterne)], medaille: [bei(142, stellen12.medaille)] } },
];

for (const sz of szenen) {
  const dir = ZIEL + "seite/" + String(sz.nr).padStart(2, "0") + "/";
  await mkdir(dir, { recursive: true });
  sz.bilder = Math.round((sz.ende - sz.start) * FPS);
  for (let i = 0; i < sz.bilder; i++) {
    const t = sz.start + i / FPS;
    let n = sz.bilder_[0][1];
    for (const [ab, name] of sz.bilder_) if (t >= ab - 1e-6) n = name;
    await link(bild(n), dir + String(i).padStart(5, "0") + ".jpg");
  }
  delete sz.bilder_;
}

// Münder über den ganzen Film
const N = ENDE * FPS, leer = () => Array(N).fill(0);
let z = 5;
const zufall = () => (z = (z * 1664525 + 1013904223) >>> 0) / 4294967296;
const mund = { K: leer(), KE: leer(), gesang: leer(), brumm: leer(), combo: {} };
for (const sz of szenen) for (const q of sz.zeilen) if (q.wer !== "silben") {
  let t = q.t;
  while (t < q.t + q.dauer - 0.1) {
    const d = 0.11 + zufall() * 0.12, auf = 0.45 + zufall() * 0.55;
    for (let i = Math.round(t * FPS); i < Math.round((t + d) * FPS) && i < N; i++) mund[q.wer][i] = +Math.max(0, auf * Math.sin((Math.PI * (i / FPS - t + 0.015)) / (d + 0.03))).toFixed(3);
    t += d + (zufall() < 0.15 ? 0.18 : 0.02);
  }
}
const huelle = (ziel, a, d, auf = 0.85) => { for (let i = Math.round(a * FPS); i < Math.round((a + d) * FPS) && i < N; i++) { const u = i / FPS - a; ziel[i] = +Math.max(0, Math.min(1, u / 0.08, (d - u) / 0.1) * auf).toFixed(3); } };
huelle(mund.gesang, 101.9, 3.6);
huelle(mund.brumm, 114.2, 2.9, 1);
for (const part of lied.parts) {
  mund.combo[part.id] = leer();
  for (const n of part.notes.filter((n) => n.t >= 6 - 1e-6 && n.t < 9 - 1e-6)) huelle(mund.combo[part.id], zeit(n.t), (n.d / lied.barLength) * taktS);
}
mund.gesang.forEach((_, i) => { if (mund.combo.sopran[i] > 0) mund.gesang[i] = mund.combo.sopran[i]; });

await writeFile(ZIEL + "film.json", JSON.stringify({ fps: FPS, dauer: ENDE, szenen, mund }));
console.log("Probedaten:", ZIEL);
