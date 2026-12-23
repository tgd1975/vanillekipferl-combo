// Technischer Durchlauf ohne Bühne (Stufe 1 im Konzept): Mikro-Check (Szene 4), Gesangstrainer (9), Notenlesetrainer
// (10) und Lagentrainer (11) einmal mit Filmuhr und künstlichem Mikrofon. Je Station ein Foto unter
// film/build/durchlauf/, dazu auf der Konsole, was die Seite dort sagt.
//
//     NODE_PATH=<Ordner mit playwright-core> node film/durchlauf.mjs [--nur 4,9,10,11]
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Seite, server, browser, WURZEL } from "./seite.mjs";
import { gesang } from "./ton.mjs";
import { laden } from "./drehbuch.mjs";
import { probeOeffnen, mikroCheckWeg } from "./szenen.mjs";

const AUSGABE = join(WURZEL, "film", "build", "durchlauf");

const texte = (seite, sel) => seite.page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.replace(/\s+/g, " ").trim()).join(" | "), sel);

function foto(seite, name) {
  return async (zusatz = "") => {
    const pfad = join(AUSGABE, `${name}.jpg`);
    await writeFile(pfad, await seite.bild(88));
    console.log(`  Foto ${pfad}${zusatz ? `  – ${zusatz}` : ""}`);
  };
}
const zeige = (seite, sel) => seite.page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "start" }), sel);

// Szene 4: die Stationen des Mikro-Checks; gibt die gemerkten Mikrofon-Einstellungen zurück
async function mikroCheck(br, basis, d) {
  console.log("Szene 4 – Mikrofon");
  const seite = await probeOeffnen(br, basis, d);
  try {
    seite.szene = 4;
    await mikroCheckWeg(seite, { art: "vokal", halt: async (name) => foto(seite, `04-${name}`)((await texte(seite, "dialog.mc h2, dialog.mc .mc-status, dialog.mc .mc-ok") || await texte(seite, "#schrittName")).slice(0, 160)) });
    return await seite.page.evaluate(() => localStorage.getItem("vk.mikro"));
  } finally { await seite.zu(); }
}

// Szene 9: Gesangstrainer – f'' von unten, Tonreihe des Lieds, Sequenz Stufe 3, Stimmlage
async function gesangsTrainer(br, basis, d, mikro) {
  console.log("Szene 9 – Gesangstrainer");
  const speicher = { "vk.mikro": mikro, "vk.film": "1" };
  const oeffnen = async (pfad) => {
    const s = await Seite.oeffnen(br, basis, pfad, { szene: 9, speicher, sekunden: 600 });
    await s.geladen("!!document.querySelector('#lied option[value*=\":\"]') && !!document.querySelector('#seq option')", "Gesangstrainer mit Liedern");
    await s.laufen(0.5);
    return s;
  };
  let seite = await oeffnen(`/docs/gesang/?song=${d.stueck}&part=${d.stimme}`);
  try {
    await foto(seite, "09-1-lied")(await texte(seite, "#wahlZeile"));
    await seite.tippe("#startBtn", "▶ Start");
    await seite.laufen(1);
    const i = await seite.page.evaluate(() => VKG.reihe.toene.findIndex((t) => t.m === 77));
    if (i < 0) throw seite.abbruch("in der Tonreihe gibt es kein f''");
    await seite.page.evaluate((k) => { const r = document.getElementById("reihe"), b = r.children[k]; r.scrollTo({ left: b.offsetLeft - r.offsetLeft - r.clientWidth / 2 }); }, i);
    await seite.tippe(`#reihe button[data-i="${i}"]`, "f'' in der Tonreihe");
    await seite.bis("VKG.phase === 'singen'", "nach dem Vorspielen „jetzt du“", 8);
    // von unten: einen Halbton zu tief, etwas höher, dann richtig
    const ab = (await seite.zeit()) + 0.1;
    await seite.hoere(ab, gesang([{ t: 0, d: 1.6, m: 76, vokal: "a", silbe: true }, { t: 1.6, d: 1.4, m: 76.6, vokal: "a" }, { t: 3, d: 2.4, m: 77, vokal: "a" }], { art: "vokal", dauer: 5.6 }));
    const gesehen = [];
    for (let f = 0; f < 8 * 30; f++) {
      await seite.schritt(1);
      const rat = await texte(seite, "#rat");
      if (!gesehen.includes(rat)) {
        gesehen.push(rat);
        await foto(seite, `09-2-f-${gesehen.length}`)(rat);
      }
      if (rat.startsWith("✓")) break;
    }
    if (!gesehen.some((r) => r.startsWith("✓"))) throw seite.abbruch(`das f'' wird nicht getroffen; gezeigt wurde: ${gesehen.join(" | ")}`);
    // ein paar Töne des Lieds, damit die Tonreihe grün wird
    for (let n = 0; n < 6; n++) {
      await seite.bis("VKG.phase === 'singen'", "der nächste Ton", 8);
      const m = await seite.page.evaluate(() => VKG.ziel);
      await seite.hoere((await seite.zeit()) + 0.1, gesang([{ t: 0, d: 1.4, m, vokal: "a", silbe: true }], { art: "vokal", dauer: 1.5 }));
      await seite.bis("VKG.phase !== 'singen'", "Ton getroffen", 8);
    }
    await seite.laufen(0.8);
    await foto(seite, "09-3-tonreihe")(await texte(seite, "#reihe button.ok"));
    // Sequenz, Stufe 3
    await seite.tippe("#startBtn", "■ Stopp");
    await seite.laufen(0.3);
    await seite.tippe("#wahlKopf", "ändern");
    await seite.laufen(0.3);
    await seite.tippe('#uebung button[data-v="sequenz"]', "Sequenz");
    await seite.laufen(0.3);
    await seite.page.selectOption("#seq", "fuenf");
    await seite.laufen(0.3);
    if (await seite.page.evaluate(() => !!document.querySelector('#lage button[data-v="sopran"]'))) await seite.tippe('#lage button[data-v="sopran"]', "Sopran");
    await seite.tippe("#wahlKopf", "ändern");
    await seite.page.evaluate(() => window.scrollTo(0, 0));
    await seite.laufen(0.5);
    await seite.tippe("#startBtn", "▶ Start");
    for (let n = 0; n < 4; n++) {
      await seite.bis("VKG.phase === 'singen'", "der nächste Ton der Sequenz", 10);
      const m = await seite.page.evaluate(() => VKG.ziel);
      await seite.hoere((await seite.zeit()) + 0.1, gesang([{ t: 0, d: 1.4, m, vokal: "a", silbe: true }], { art: "vokal", dauer: 1.5 }));
      await seite.bis("VKG.phase !== 'singen'", "Ton getroffen", 8);
    }
    await seite.laufen(0.6);
    await foto(seite, "09-4-sequenz")(`${await texte(seite, "#wahlZeile")} – ${await texte(seite, "#reihe button")}`);
    await seite.zu();

    // Stimmlage: zählen, dann jeden Ton nachsingen, der zwischen c' und a'' liegt
    seite = await oeffnen("/docs/gesang/?uebung=stimmlage");
    await seite.tippe("#startBtn", "▶ Start");
    await seite.bis("!!VKG.messung", "die Messung beginnt", 8);
    await seite.laufen(0.5);
    const zaehlen = Array.from({ length: 10 }, (_, k) => ({ t: k * 0.45, d: 0.38, m: 64 - (k % 3) * 0.3, vokal: "aeiou"[k % 5], silbe: true }));
    await seite.hoere((await seite.zeit()) + 0.1, gesang(zaehlen, { art: "vokal", dauer: 4.8 }));
    await seite.laufen(5.2);
    await foto(seite, "09-5-stimmlage-zaehlen")(await texte(seite, "#rat"));
    let gesungen = 0;
    for (;;) {
      // warten, bis die Messung etwas von uns will (oder fertig ist)
      await seite.bis("!VKG.messung || ['sprech', 'intro', 'singen'].includes(VKG.messung.phase)", "die Messung geht weiter", 20);
      const z = await seite.page.evaluate(() => (VKG.messung ? { phase: VKG.messung.phase, ziel: VKG.messung.ziel } : null));
      if (!z) break;
      if (z.phase !== "singen") { await seite.tippe("#weiterBtn", "Weiter"); await seite.laufen(0.3); }
      else if (z.ziel < 60 || z.ziel > 81) { await seite.tippe("#weiterBtn", "Schaff ich nicht"); await seite.laufen(0.3); }
      else {
        await seite.hoere((await seite.zeit()) + 0.1, gesang([{ t: 0, d: 2.2, m: z.ziel, vokal: "a", silbe: true }], { art: "vokal", dauer: 2.3 }));
        await seite.bis("!VKG.messung || VKG.messung.phase !== 'singen'", "Ton gehalten", 10);
        if (++gesungen === 3) await foto(seite, "09-6-stimmlage-singen")(await texte(seite, "#rat"));
      }
    }
    await seite.laufen(1);
    await zeige(seite, "#lagen");
    await seite.laufen(0.5);
    await foto(seite, "09-7-stimmlage-ergebnis")(await texte(seite, "#lagen"));
  } finally { await seite.zu().catch(() => {}); }
}

// Szene 10: Lernrunde, die ersten vier Noten
async function notenlesen(br, basis, d) {
  console.log("Szene 10 – Notenlesetrainer");
  const seite = await Seite.oeffnen(br, basis, "/docs/lesen/", { szene: 10, speicher: { "vk.film": "1" }, sekunden: 120 });
  try {
    await seite.geladen("!!document.querySelector('#startBtn') && !!document.querySelector('#bahn svg')", "Notenlesetrainer");
    await seite.laufen(0.5);
    await seite.page.evaluate((n) => { SY.ensure(); __film.saat(n); }, d.saat.lesen);
    await seite.tippe("#startBtn", "Lernrunde starten");
    await seite.laufen(2);
    await foto(seite, "10-1-bahn")(await texte(seite, "#stand"));
    for (const [k, name] of ["G", "A", "G", "E"].entries()) {
      const vorher = await texte(seite, "#stand");
      for (let versuch = 0; ; versuch++) {
        await seite.tippe(`#tasten button[data-name="${name}"]`, name);
        await seite.schritt(3);
        if ((await texte(seite, "#stand")) !== vorher) break;
        const rat = await texte(seite, "#rat");
        if (rat.startsWith("Falsch") || versuch > 40) throw seite.abbruch(`Antwort ${k + 1} „${name}“ passt nicht (Saat ${d.saat.lesen}): ${rat || "die Note nimmt keine Antwort"}`);
        await seite.schritt(3);
      }
      await foto(seite, `10-2-antwort-${k + 1}-${name}`)(`${await texte(seite, "#stand")} · ${await texte(seite, "#punkte")}`);
      await seite.laufen(0.8);
    }
  } finally { await seite.zu(); }
}

// Szene 11: „Wo ist überall ein A?“ in der V. Lage. Liefert die Saat die Frage nicht, sucht der Durchlauf eine passende
async function lagen(br, basis, d) {
  console.log("Szene 11 – Lagentrainer");
  const speicher = { "vk.lagen": JSON.stringify({ v: 1, instrument: "gitarre", lage: 5, aufgabe: "finden", toene: "stamm", klang: true }), "vk.film": "1" };
  const versuch = async (saat) => {
    const seite = await Seite.oeffnen(br, basis, "/docs/lagen/", { szene: 11, speicher, sekunden: 120 });
    await seite.geladen("!!document.querySelector('#startRundeBtn') && !!document.querySelector('#brett svg')", "Lagentrainer");
    await seite.laufen(0.5);
    await seite.page.evaluate((n) => { SY.ensure(); __film.saat(n); }, saat);
    await seite.tippe("#startRundeBtn", "Runde starten");
    await seite.laufen(0.5);
    return { seite, frage: await texte(seite, "#frage") };
  };
  let saat = d.saat.lagen, { seite, frage } = await versuch(saat);
  for (let n = 1; frage !== "Wo ist überall ein A?" && n <= 60; n++) {
    await seite.zu();
    saat = n;
    ({ seite, frage } = await versuch(saat));
  }
  try {
    if (frage !== "Wo ist überall ein A?") throw seite.abbruch(`keine Saat bis 60 fragt nach dem A (zuletzt „${frage}“)`);
    if (saat !== d.saat.lagen) console.log(`  ACHTUNG: [saat] lagen = ${d.saat.lagen} im Drehbuch fragt nicht nach dem A, ${saat} schon`);
    await foto(seite, "11-1-frage")(`${await texte(seite, "#brettKopf")} · ${frage} (Saat ${saat})`);
    // von tief nach hoch: E-Saite Bund 5, D-Saite Bund 7, hohe e-Saite Bund 5
    // Saiten wie auf der Gitarre gezählt: 6 = tiefe E-Saite, 4 = D-Saite, 1 = hohe e-Saite
    for (const [k, [saite, bund]] of [[6, 5], [4, 7], [1, 5]].entries()) {
      await seite.tippe(`#brett .stelle[data-saite="${saite}"][data-bund="${bund}"]`, `Saite ${saite}, Bund ${bund}`);
      await seite.laufen(0.8);
      await foto(seite, `11-2-tipp-${k + 1}`)(await texte(seite, "#rat"));
    }
    const rat = await texte(seite, "#rat");
    if (rat !== "✓ Alle 3 gefunden!") throw seite.abbruch(`nach drei Tipps steht „${rat}“`);
  } finally { await seite.zu(); }
}

export async function durchlauf(nur = [4, 9, 10, 11]) {
  const d = laden();
  await mkdir(AUSGABE, { recursive: true });
  const web = await server(), br = await browser();
  try {
    // die Einstellungen des Mikrofons aus Szene 4 braucht der Gesangstrainer
    const mikro = nur.includes(4) || nur.includes(9) ? await mikroCheck(br, web.basis, d) : null;
    if (nur.includes(9)) await gesangsTrainer(br, web.basis, d, mikro);
    if (nur.includes(10)) await notenlesen(br, web.basis, d);
    if (nur.includes(11)) await lagen(br, web.basis, d);
  } finally { await br.close(); await web.zu(); }
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const i = process.argv.indexOf("--nur");
  await durchlauf(i > 0 ? process.argv[i + 1].split(",").map(Number) : undefined);
}
