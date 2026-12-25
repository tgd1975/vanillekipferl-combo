// Die Läufe über Startseite und Übungsseite: Szene 2 bis 7 in einem Zug, die Schrittliste im Zeitraffer und das Finale.
// Jeder Lauf ist wiederholbar; wann was geschieht, steht im Drehbuch.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Seite, WURZEL } from "./seite.mjs";
import { Sitzung } from "./dreh.mjs";
import { gesang, klatscher } from "./ton.mjs";
import { liedLaden, uebungsSeite, stimmNoten, singNoten, tippeMitKlicks } from "./szenen.mjs";

const UEBUNG_DA = "!!document.querySelector('#pages svg') && /Schritt/.test(document.getElementById('schrittName').textContent)";
const gesungen = (noten, art, dauer) => ({ noten, stimme: gesang(noten, { art, dauer }), dauer });

async function uebung(br, basis, film, { szene, speicher = { "vk.film": "aus" }, sekunden, faktor = film.faktor }) {
  const d = film.d;
  const seite = await Seite.oeffnen(br, basis, uebungsSeite(d), { szene, fps: d.fps, saat: d.saat.seite, speicher, sekunden, faktor });
  await seite.geladen(UEBUNG_DA, "Notenblatt und Lernpfad");
  await seite.laufen(1);
  return seite;
}

const erwarte = async (seite, sel, text, was) => {
  const ist = await seite.page.evaluate((s) => document.querySelector(s)?.textContent.replace(/\s+/g, " ").trim() || "", sel);
  if (!ist.includes(text)) throw seite.abbruch(`${was}: erwartet „${text}“, die Seite zeigt „${ist}“`);
  return ist;
};
const laufStand = (seite) => seite.page.evaluate(() => (VKV.lauf && VKV.lauf.art === "rec" ? { T0: VKV.lauf.T0, spw: VKV.lauf.spw } : null));
const latenzVon = (seite) => seite.page.evaluate(() => JSON.parse(localStorage.getItem("vk.mikro")).latency);

// ------------------------------------------------------------------ Szene 2: Startseite, bis das Notenblatt aufgeht
export async function startLauf(film, br, basis) {
  const d = film.d, nr = 2, kachel = film.selektor(nr, "sopran");
  const seite = await Seite.oeffnen(br, basis, "/docs/", { szene: nr, fps: d.fps, speicher: { "vk.film": "aus" }, sekunden: 20, faktor: film.faktor });
  try {
    await seite.geladen(`!!document.querySelector(${JSON.stringify(kachel)})`, "Startseite mit den Kacheln");
    await seite.laufen(1);
    const lage = await seite.page.evaluate((sel) => {
      const s = document.getElementById("stille-nacht"), kopf = document.querySelector("header.kopf").getBoundingClientRect().height;
      window.scrollTo(0, s.getBoundingClientRect().top + scrollY - kopf - 6);
      const t = [...s.querySelectorAll(".tiles .tile")].map((e) => e.getBoundingClientRect());
      return { kacheln: t.length, unten: Math.max(...t.map((b) => b.bottom)), hoehe: innerHeight, ziel: document.querySelector(sel).getAttribute("href") };
    }, kachel);
    if (lage.kacheln !== 11 || lage.unten > lage.hoehe) throw seite.abbruch(`nicht alle elf Kacheln im Bild (${lage.kacheln}, unten ${Math.round(lage.unten)} von ${lage.hoehe})`);
    if (lage.ziel !== `viewer/?song=${d.stueck}&part=${d.stimme}`) throw seite.abbruch(`die Kachel führt nach „${lage.ziel}“`);
    await seite.laufen(0.2);
    const z = new Sitzung(film, seite);
    z.f = film.bild(nr) - 1;
    film.ansicht(nr, film.anfang(nr), "start");
    const tippBild = film.zu(nr, "sopran"), blatt = film.zu(nr, "blatt");
    // Der Finger tippt: die Stelle festhalten, die Übungsseite öffnet der nächste Lauf
    const vor = async (f) => {
      if (f !== tippBild) return;
      const p = await seite.finde(kachel, "🎤 Sopran");
      film.tipps[film.k(nr)].push({ t: f / d.fps, ziel: "sopran", x: p.x, y: p.y });
    };
    await z.schnitt({ vor });
    await z.bis(blatt, { vor });
    await z.schluss({ ton: false });
  } finally { await seite.zu(); }
}

// ------------------------------------------------------------------ Szene 3 und 4: Zuhören und Mikro-Check
async function zuhoerenUndCheck(z, film, art) {
  const d = film.d, seite = z.seite, fps = d.fps;
  const F = (nr, name) => film.zu(nr, name);
  // Szene 2, Ende: das Notenblatt ist offen
  film.ansicht(2, F(2, "blatt") / fps, "blatt");
  await erwarte(seite, "#schrittName", film.szene(2).erwartet.schritt, "Schritt");
  z.f = F(2, "blatt") - 1;
  await z.schnitt();
  await z.bis(film.ende(2));

  // Szene 3: ▶, der Strich läuft; dann „♫ Spuren“, Klavier und E-Bass weg – die Seite spielt dabei weiter
  film.ansicht(3, film.anfang(3), "blatt");
  let takt3 = null, stand = null;
  // So weit hätte die Seite gescrollt, ginge es gleich nach dem Blick auf den Strich (12 s) mit „weiter“ los: dorthin
  // kommt sie beim Tipp in Szene 4 zurück, sonst läge ab dort alles eine Zeile tiefer und der rote Fleck außer Sicht
  const wieVorher = film.bild(3, 12.6);
  const tippBei3 = Object.fromEntries(["play", "spuren", "klavier", "ebass", "spurenZu"].map((n) => [F(3, n), n]));
  const spurenErwartet = film.szene(3).erwartet;
  await z.bis(film.ende(3), {
    vor: async (f) => {
      const was = tippBei3[f];
      if (!was) return;
      await z.tipp(f, film.selektor(3, was), was);
      if (was === "spuren") {
        await erwarte(seite, "#pop h3", spurenErwartet.spuren, "nach „♫ Spuren“");
        for (const [k, name] of [["begleitung", spurenErwartet.klavier], ["bass", spurenErwartet.ebass]]) await erwarte(seite, `#pop .zeile:has(input[data-k="${k}"]) label`, name, "Spuren-Fenster");
      }
      const k = { klavier: "begleitung", ebass: "bass" }[was];
      if (k && (await seite.page.evaluate((x) => VKV.spuren[x], k)) !== 0) throw seite.abbruch(`nach dem Häkchen klingt „${was}“ noch`);
      if (was === "spurenZu" && !(await seite.page.evaluate(() => document.getElementById("pop").hidden))) throw seite.abbruch("das Spuren-Fenster geht nicht zu");
    },
    nach: async (f) => {
      if (f === wieVorher) stand = await seite.page.evaluate(() => ({ y: scrollY, x: document.getElementById("pages").scrollLeft }));
      if (takt3 === null && f > F(3, "play") && await seite.page.evaluate(() => VKV.lauf && VKV.pos >= 2 * VKV.song.barLength - 1e-6)) takt3 = f / fps - film.anfang(3);
    },
  });
  const soll = film.szene(3).erwartet.takt3;
  if (takt3 === null || Math.abs(takt3 - soll) > 0.15) throw seite.abbruch(`der Strich erreicht Takt 3 ${takt3 === null ? "nie" : `bei ${takt3.toFixed(2)} s`}, im Drehbuch ${soll} s`);

  // Szene 4: „weiter“, ⏺, Mikro-Check
  const g = gesang([{ t: 0, d: 1, m: 67, vokal: "a", silbe: true }], { art, dauer: 1.1 });
  const lang = gesang([{ t: 0, d: 3.2, m: 67, vokal: "a", silbe: true }], { art, dauer: 3.3 });
  const offen = (sel) => `!!document.querySelector(${JSON.stringify(sel)}) && !document.querySelector(${JSON.stringify(sel)}).disabled`;
  const tippBei = { [F(4, "weiter")]: "weiter", [F(4, "aufnehmen")]: "aufnehmen", [F(4, "mikroEin")]: "mikroEin" };
  film.ansicht(4, film.anfang(4), "blatt");
  await z.bis(F(4, "zulassen"), {
    vor: async (f) => {
      const was = tippBei[f];
      if (!was) return;
      if (was === "mikroEin") await seite.page.evaluate(() => __film.erlaubnisWarten());
      if (was === "weiter") await seite.page.evaluate(({ y, x }) => { window.scrollTo({ top: y, behavior: "instant" }); document.getElementById("pages").scrollLeft = x; }, stand);
      await z.tipp(f, film.selektor(4, was), was);
      if (was === "weiter") await erwarte(seite, "#schrittName", film.szene(4).erwartet.schritt, "nach „weiter ▶“");
      if (was === "aufnehmen") film.ansicht(4, f / fps, "mikrocheck");
      if (was === "mikroEin") film.ansicht(4, f / fps, "erlaubnis");
    },
  });
  // „Zulassen“ tippt die Bühne in ihrem eigenen Fenster
  await z.bis(F(4, "hoereDich"), {
    vor: async (f) => {
      if (f !== F(4, "zulassen")) return;
      await seite.page.evaluate(() => __film.erlauben());
      await seite.page.evaluate(() => __film.atmen(10));
      film.ansicht(4, f / fps, "mikrocheck");
      film.ereignis(4, f / fps, "zulassen");
    },
  });

  // Zeitraffer: Schritt 2 „✓ Ich höre dich.“
  await seite.bis(offen("dialog.mc select[data-a=dev]"), "Schritt 2 des Mikro-Checks");
  await seite.laufen(1.9);
  await seite.hoere((await seite.zeit()) + 0.1, lang);
  await seite.bis(offen("dialog.mc [data-a=weiter]"), "„✓ Ich höre dich.“", 12);
  await seite.laufen(0.4);
  await z.schnitt();
  await z.bis(F(4, "ton"));

  // Schritt 3: das Kekserl singt g'
  await seite.tippe("dialog.mc [data-a=weiter]", "weiter ›");
  await seite.laufen(2.6);   // der Ton von eben ist verklungen
  await z.schnitt({
    vor: async (f) => {
      const tau = (await seite.zeit()) + 0.1, noten = [{ t: 0, d: 1, m: 67, vokal: "a", silbe: true }];
      await z.singe(tau, noten, g, 1.1);
      film.ereignis(4, f / fps + 0.1, "ton", { midi: 67, wer: "KE", dauer: 1 });
    },
  });
  await z.bis(F(4, "kopfhoerer"));
  if (!(await seite.page.evaluate(() => /✓ erkannt/.test(document.querySelector("dialog.mc").textContent)))) throw seite.abbruch("der gesungene Ton wird nicht „✓ erkannt“");

  // Schritt 4: „ja, mit Kopfhörern“, dann Einzählen und vier Klicks im Zeitraffer, die letzten vier in Echtzeit
  await seite.tippe("dialog.mc [data-a=weiter]", "weiter ›");
  await seite.laufen(2.5);
  let klicks = null;
  const tippJa = F(4, "kopfhoerer") + 12;
  const ja = async (f) => {
    if (f !== tippJa) return;
    klicks = await tippeMitKlicks(seite, "dialog.mc [data-a=kh]", "ja, mit Kopfhörern", () => z.tipp(f, "dialog.mc [data-a=kh]", "kopfhoererJa"));
    if (klicks.length !== 12) throw seite.abbruch(`der Mikro-Check spielt ${klicks.length} statt 12 Klicks`);
    const k = klatscher();
    for (const t of klicks) await seite.hoere(t + 0.03, k);
  };
  await z.schnitt({ vor: ja });
  await z.bis(F(4, "klicks"), { vor: ja });
  const von = await seite.zeit(), bis = klicks[8] - 0.15, stufen = F(4, "echtzeit") - F(4, "klicks");
  let stufe = 0;
  for (let f = F(4, "klicks"); f < F(4, "echtzeit"); f++) {
    await seite.bisZeit(von + (bis - von) * (++stufe / stufen));
    await z.bild(f, { stumm: true });
  }
  await z.bis(F(4, "gemessen"));
  for (const [i, t] of klicks.slice(8).entries()) {
    const tf = z.filmZeit(t);
    if (tf === null) throw seite.abbruch(`Klick ${i + 5} ist nicht im Film`);
    film.ereignis(4, tf, "klick", { nr: i + 5 });
    film.ereignis(4, tf + 0.03, "klatsch", { nr: i + 5 });
  }

  // „✓ Verzögerung gemessen“, weiter, „Fertig“
  await seite.bis("/Verzögerung gemessen/.test(document.querySelector('dialog.mc').textContent)", "„✓ Verzögerung gemessen“", 14);
  await z.schnitt();
  const weiter = F(4, "gemessen") + 18;
  await z.bis(film.ende(4), { vor: async (f) => { if (f === weiter) await z.tipp(f, "dialog.mc [data-a=weiter]", "weiterCheck"); } });
  await erwarte(seite, "dialog.mc", "Fertig – das Mikrofon ist eingerichtet", "Ende des Mikro-Checks");
}

// ------------------------------------------------------------------ Szene 5 und 6: singen, der rote Fleck
// Waagrecht schieben: wohin der Behälter muss, damit die Stellen links ganz im Bild sind (mit etwas Rand)
function schiebePlan({ sel, boxen }) {
  const el = document.querySelector(sel);
  if (!el || !boxen.every(Boolean)) return null;
  const rand = el.getBoundingClientRect().left + 8, links = Math.min(...boxen.map((b) => b[0]));
  return { x0: el.scrollLeft, x1: Math.max(0, el.scrollLeft - Math.max(0, rand - links)) };
}
const weich = (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);

async function singenUndFleck(z, film, art) {
  const d = film.d, seite = z.seite, fps = d.fps, song = liedLaden(d.stueck);
  const s = singNoten(d, song), lied = gesungen(s.noten, art, s.dauer + 0.7);
  const k5 = film.k(5), k6 = film.k(6);
  const alle = [5, 6].flatMap((nr) => film.handlungen(nr).map((h) => ({ ...h, nr, bild: film.bild(nr, h.t) })));
  const gesehen = {};
  let lauf = null, schieben = null, jetzt = {};
  film.ansicht(5, film.anfang(5), "mikrocheck");
  film.ansicht(6, film.anfang(6), "blatt");
  const vor = async (f) => {
    for (const h of alle.filter((x) => x.bild === f)) {
      if (h.schiebe) {
        const { stellenImBild } = await import("./stellen.mjs");
        const da = await seite.page.evaluate(stellenImBild, { namen: h.bis, falschIndex: z.falschIndex });
        const plan = await seite.page.evaluate(schiebePlan, { sel: h.schiebe, boxen: h.bis.map((n) => da[n]) });
        if (!plan) throw seite.abbruch(`zum Schieben fehlt „${h.schiebe}“ oder eine der Stellen ${h.bis.join(", ")}`);
        if (!(plan.x0 - plan.x1 >= 1)) throw seite.abbruch("es gibt nichts zurückzuschieben – die Handlung im Drehbuch passt nicht mehr zur Seite");
        schieben = { ...plan, von: f, bilder: Math.round(h.dauer * fps), sel: h.schiebe };
        const y = Math.round(da[h.bis[h.bis.length - 1]][1] + 90), x = 120;
        film.wische[film.k(h.nr)].push({ t: f / fps, dauer: h.dauer, x0: x, y, x1: Math.round((x + plan.x0 - plan.x1) * 10) / 10 });
        continue;
      }
      await z.tipp(f, h.selektor, h.tipp);
      if (h.tipp !== "fertig") continue;
      // „Fertig“ startet die Aufnahme von selbst: ab ihrem Takt 1 singt das Kekserl
      await seite.page.evaluate(() => __film.atmen(10));
      lauf = await laufStand(seite);
      if (!lauf) throw seite.abbruch("nach „Fertig“ läuft keine Aufnahme");
      if (Math.abs(lauf.spw - s.spw) > 1e-6) throw seite.abbruch(`die Seite übt nicht mit Tempo ${d.gesang.tempo}`);
      const sollT0 = film.anfang(5) + film.szene(5).zeile.find((x) => x.wer === "silben").t;
      const istT0 = f / fps + (lauf.T0 - (await seite.zeit()));
      if (Math.abs(sollT0 - istT0) > 0.05) throw seite.abbruch(`Takt 1 beginnt auf der Seite bei ${istT0.toFixed(2)} s, im Drehbuch bei ${sollT0.toFixed(2)} s`);
      film.ansicht(5, f / fps, "blatt");
      await z.singe(lauf.T0, s.noten, lied.stimme, lied.dauer, await latenzVon(seite));
    }
    if (schieben) {
      const p = Math.min(1, (f - schieben.von) / schieben.bilder);
      await seite.page.evaluate(([sel, x]) => { document.querySelector(sel).scrollLeft = x; }, [schieben.sel, schieben.x0 + (schieben.x1 - schieben.x0) * weich(p)]);
      if (p >= 1) {
        const { stellenImBild } = await import("./stellen.mjs");
        const da = await seite.page.evaluate(stellenImBild, { namen: ["sprechblase", "rotesFeld"], falschIndex: z.falschIndex });
        for (const n of ["sprechblase", "rotesFeld"]) {
          const b = da[n];
          if (!b || b[0] < 0 || b[0] + b[2] > 390) throw seite.abbruch(`nach dem Schieben ist „${n}“ nicht ganz im Bild`);
        }
        schieben = null;
      }
    }
  };
  const nach = async (f, stellen) => {
    jetzt = stellen;
    if (gesehen.einzaehlen === undefined && (await seite.page.evaluate(() => { const e = document.getElementById("einzaehlen"); return !e.hidden && e.textContent === "1"; }))) gesehen.einzaehlen = film.einzaehlen = f / fps;
    if (gesehen.zusammenfassung === undefined && lauf && jetzt.zusammenfassung) gesehen.zusammenfassung = f / fps;
  };
  await z.bis(film.ende(6), { vor, nach });

  // stimmt die Seite noch mit dem Drehbuch überein?
  const ergebnis = await seite.page.evaluate(() => ({
    zusammenfassung: document.getElementById("zusammenfassung").textContent.replace(/\s+/g, " ").trim(),
    blase: document.querySelector(".blase:not([hidden])")?.textContent || "",
    schritt: document.getElementById("schrittName").textContent,
  }));
  for (const [nr, k] of [[5, k5], [6, k6]]) {
    const e = d.szene[k].erwartet || {};
    seite.szene = nr;
    for (const was of ["einzaehlen", "zusammenfassung"]) {
      if (e[was] === undefined) continue;
      if (gesehen[was] === undefined || Math.abs(gesehen[was] - film.starts[k] - e[was]) > 0.1)
        throw seite.abbruch(`„${was}“ bei ${gesehen[was] === undefined ? "nie" : (gesehen[was] - film.starts[k]).toFixed(2) + " s"}, im Drehbuch ${e[was]} s`);
    }
    for (const was of ["sterne", "text", "stelle"]) if (e[was] && !ergebnis.zusammenfassung.includes(e[was])) throw seite.abbruch(`die Zusammenfassung nennt nicht „${e[was]}“, sondern „${ergebnis.zusammenfassung}“`);
    if (e.blase && ergebnis.blase !== e.blase) throw seite.abbruch(`die Sprechblase sagt „${ergebnis.blase}“, im Drehbuch „${e.blase}“`);
  }
  film.ergebnis.szene6 = `${ergebnis.zusammenfassung} – ${ergebnis.blase}`;
  return { noten: s.noten.map((n) => ({ tau: lauf.T0 + n.t, d: n.d })) };
}

// ------------------------------------------------------------------ Szene 7: nochmal, Takt 3, die Liste
async function nochmal(z, film, art) {
  const d = film.d, seite = z.seite, fps = d.fps, song = liedLaden(d.stueck), nr = 7;
  const s = stimmNoten(song, d.stimme, { bis: d.gesang.takte * song.barLength, tempo: d.gesang.tempo });
  const lied = gesungen(s.noten, art, s.dauer + 0.7);
  film.ansicht(nr, film.anfang(nr), "blatt");
  let lauf = null;
  const tippNochmal = film.zu(nr, "nochmal"), takt3 = film.zu(nr, "takt3");
  await z.bis(takt3, {
    vor: async (f) => {
      if (f !== tippNochmal) return;
      await z.tipp(f, film.selektor(nr, "nochmal"), "nochmal");
      await seite.page.evaluate(() => __film.atmen(10));
      lauf = await laufStand(seite);
      if (!lauf || Math.abs(lauf.spw - s.spw) > 1e-6) throw seite.abbruch("„nochmal“ startet keine Aufnahme im gleichen Tempo");
      await z.singe(lauf.T0, s.noten, lied.stimme, lied.dauer, await latenzVon(seite));
    },
  });
  const ab = 2 * song.barLength * s.spw;   // Takt 3, ab hier wieder im Film
  await seite.bisZeit(lauf.T0 + ab);
  await z.schnitt();
  const liste = film.zu(nr, "schrittliste");
  await z.bis(film.zu(nr, "raffer"), {
    vor: async (f) => {
      if (f !== liste) return;
      await z.tipp(f, film.selektor(nr, "schrittliste"), "schrittliste");
      film.ansicht(nr, f / fps, "schrittliste");
    },
  });
  const e = film.szene(nr).erwartet;
  film.ergebnis.szene7 = await erwarte(seite, "#zusammenfassung", e.text, "nach „nochmal“");
  await erwarte(seite, "#zusammenfassung .sterne", e.sterne, "nach „nochmal“");
  const n3 = s.noten.filter((n) => n.t >= ab - 1e-6).map((n) => ({ tau: lauf.T0 + n.t, d: n.d }));
  for (let i = 0; i < 3; i++) film.ereignis(nr, film.anfang(nr) + 5 + 0.28 * i, "stern", { nr: i + 1 });
  return { noten: n3 };
}

// ------------------------------------------------------------------ die übrigen Schritte, echt gesungen (Zeitraffer)
const quellDateien = () => ["docs/viewer/viewer.js", "docs/viewer/streifen.js", "docs/viewer/viewer.css", "docs/viewer/index.html",
  "docs/style.css", "docs/kopf.css", "docs/songs/stille-nacht.json", "film/filmuhr.js", "film/haupt.mjs", "film/szenen.mjs", "film/ton.mjs",
  ...readdirSync(join(WURZEL, "docs", "js")).filter((n) => n.endsWith(".js")).sort().map((n) => `docs/js/${n}`)];

/* Von „Anhören“ bis vor den letzten Schritt „Ganzes Stück – im Tempo“, jeden Schritt wirklich gesungen und von der Seite bewertet. Gibt je Stand
 * das Aussehen der Schrittzeile zurück und den Speicher danach. Dauert Minuten, darum gemerkt (cache). */
export async function listenStand(br, basis, film, speicher, { cache = null } = {}) {
  const d = film.d;
  const hash = createHash("sha256");
  for (const f of quellDateien()) if (existsSync(join(WURZEL, f))) hash.update(f).update(readFileSync(join(WURZEL, f)));
  hash.update(JSON.stringify([speicher, d.saat.seite, d.stueck, d.stimme]));
  const datei = cache && join(cache, `liste-${hash.digest("hex").slice(0, 20)}.json`);
  if (datei && existsSync(datei)) { film.sag("Schrittliste: gemerkt"); return JSON.parse(await readFile(datei, "utf8")); }

  const song = liedLaden(d.stueck);
  const seite = await uebung(br, basis, film, { szene: 7, speicher, sekunden: 900, faktor: 1 });
  try {
    const staende = [];
    const stand = async () => {
      staende.push(await seite.page.evaluate(() => {
        const l = document.getElementById("schrittListe");
        l.hidden = false;
        const zeilen = [...l.querySelectorAll("li:not(.abs)")];
        const belegt = zeilen.map((li) => !!li.querySelector("b").textContent);
        const out = { html: document.querySelector(".kopfbereich").innerHTML, belegt: belegt.filter(Boolean).length, zahl: zeilen.length,
          letzter: belegt.lastIndexOf(true), leer: zeilen.filter((li, i) => !belegt[i]).map((li) => li.querySelector("span").textContent) };
        l.hidden = true;
        return out;
      }));
    };
    const fertigLaufen = async (was) => {
      for (let i = 0; i < 600; i++) {
        if (await seite.page.evaluate(() => !VKV.lauf)) return;
        await seite.weiter(200);
      }
      throw seite.abbruch(`${was} endet nicht`);
    };
    await stand();   // so steht es nach „nochmal“
    // Anhören: einmal ganz
    await seite.tippe("#schrittName", "Schrittliste");
    await seite.page.evaluate(() => document.querySelector("#schrittListe li:not(.abs) button").click());
    await seite.tippe("#playBtn", "▶ Abspielen");
    await fertigLaufen("Anhören");
    await seite.laufen(0.3);
    await stand();
    for (;;) {
      await seite.tippe("#weiterBtn", "weiter ▶");
      await seite.laufen(0.2);
      const schritt = await seite.page.evaluate(() => ({ id: VKV.schritt.id, kurz: VKV.schritt.kurz }));
      if (schritt.id === "ganz-tempo") break;
      await seite.tippe("#recBtn", "⏺ Aufnehmen");
      await seite.page.evaluate(() => __film.atmen(10));
      const lauf = await laufStand(seite);
      if (!lauf) throw seite.abbruch(`Schritt „${schritt.kurz}“: keine Aufnahme`);
      const bereich = await seite.page.evaluate(() => ({ from: VKV.lauf.from, to: VKV.lauf.to }));
      const s = stimmNoten(song, d.stimme, { von: bereich.from, bis: bereich.to, tempo: 60 / (lauf.spw * song.beatLength) });
      await seite.hoere(lauf.T0 + await latenzVon(seite), gesang(s.noten, { art: "vokal", dauer: s.dauer + 0.7 }));
      await fertigLaufen(`Schritt „${schritt.kurz}“`);
      await seite.laufen(0.3);
      const sterne = await seite.page.evaluate(() => document.getElementById("zusammenfassung").textContent.replace(/\s+/g, " ").trim());
      film.sag(`  Schritt „${schritt.kurz}“: ${sterne.slice(0, 70)}`);
      if (!/^★★★/.test(sterne)) throw seite.abbruch(`Schritt „${schritt.kurz}“ ist nicht ★★★: ${sterne}`);
      await stand();
    }
    await stand();   // jetzt steht „Schritt 18 · Ganzes Stück im Tempo“
    const ergebnis = { staende, speicher: await seite.speicher() };
    if (datei) { await mkdir(cache, { recursive: true }); await writeFile(datei, JSON.stringify(ergebnis)); }
    return ergebnis;
  } finally { await seite.zu(); }
}

// Die Bilder des Zeitraffers auf der laufenden Seite: die echte Schrittzeile, Stand für Stand
async function raffen(z, film, liste) {
  const d = film.d, seite = z.seite, fps = d.fps, nr = 7;
  const von = film.zu(nr, "raffer"), voll = film.zu(nr, "liste") - 3, n = liste.staende.length;
  const letzter = liste.staende[n - 1], offen = film.szene(nr).erwartet.offen;
  if (letzter.leer.length !== 1 || !letzter.leer[0].includes(offen)) throw seite.abbruch(`am Ende fehlt nicht nur „${offen}“, sondern: ${letzter.leer.join("; ")}`);
  let gezeigt = -1;
  for (let f = von; f < film.ende(nr); f++) {
    const p = Math.min(1, (f - von) / (voll - von)), k = Math.min(n - 1, Math.round(p * (n - 1)));
    if (k !== gezeigt) {
      await seite.page.evaluate((html) => { document.querySelector(".kopfbereich").innerHTML = html; document.getElementById("schrittListe").hidden = false; }, liste.staende[k].html);
      const t = f / fps;
      if (k > 1 && k !== gezeigt) film.ereignis(nr, t, "holz", { dauer: 0.1 });
      if (k > 0 && k < n - 1) film.ereignis(nr, t + 0.05, "stern", { nr: k });
      gezeigt = k;
    }
    // die Liste rollt mit: das zuletzt Geschaffte bleibt im Bild, am Ende auch die letzte Zeile
    await seite.page.evaluate((x) => {
      const l = document.getElementById("schrittListe"), zeilen = l.querySelectorAll("li:not(.abs)");
      const i = Math.min(zeilen.length - 1, Math.floor(x)), j = Math.min(zeilen.length - 1, i + 1), u = x - i;
      const oben = (e) => e.offsetTop - l.querySelector("li").offsetTop;
      const y = oben(zeilen[i]) * (1 - u) + oben(zeilen[j]) * u - l.clientHeight * 0.6;
      l.scrollTop = Math.max(0, Math.min(l.scrollHeight - l.clientHeight, y));
    }, p >= 1 ? 99 : p * (letzter.zahl - 1));
    await z.bild(f, { stumm: true });
  }
}

// ------------------------------------------------------------------ Szene 2 (Ende) bis 7
/* nurTrainer: nur so weit, dass die Ergebnisse vergleichbar sind (kein Zeitraffer). → { speicher (nach der Liste) } */
export async function hauptLauf(film, br, basis, { art = "vokal", nurTrainer = false, cache = null } = {}) {
  const d = film.d, song = liedLaden(d.stueck);
  const s = singNoten(d, song);
  const falschIndex = s.part.notes.indexOf(s.part.notes.filter((n) => n.t < d.gesang.takte * song.barLength - 1e-6)[d.gesang.falsch_ton - 1]);
  const seite = await uebung(br, basis, film, { szene: 2, sekunden: 300 });
  try {
    const z = new Sitzung(film, seite, { falschIndex });
    await zuhoerenUndCheck(z, film, art);
    const singen = await singenUndFleck(z, film, art);
    const takt3 = await nochmal(z, film, art);
    let liste = null;
    if (!nurTrainer) {
      liste = await listenStand(br, basis, film, await seite.speicher(), { cache });
      await raffen(z, film, liste);
    }
    const zeiten = (noten) => noten.map((n) => {
      const t = z.filmZeit(n.tau);
      if (t === null) throw seite.abbruch("eine gesungene Note ist nicht im Film");
      return { t, d: n.d };
    });
    film.noten[5] = zeiten(singen.noten);
    film.noten[7] = zeiten(takt3.noten);
    await z.schluss();
    return { speicher: liste?.speicher };
  } finally { await seite.zu(); }
}

// ------------------------------------------------------------------ Szene 12: der letzte Schritt, ganzes Stück im Tempo
export async function finaleLauf(film, br, basis, speicher, { art = "vokal" } = {}) {
  const d = film.d, fps = d.fps, song = liedLaden(d.stueck), nr = 12;
  const takte = 8 * song.barLength;
  const falsch = d.finale.falsch;
  const s = stimmNoten(song, d.stimme, { tempo: song.tempo, falsch });
  const daneben = falsch.filter(([i]) => s.part.notes[i - 1].t < takte - 1e-6).length;
  if (daneben !== falsch.length || falsch.length < 3 || falsch.length > 9) throw new Error(`Szene 12: 3 bis 9 falsche Töne, alle in Takt 1–8 (im Drehbuch ${falsch.length}, davon ${daneben} dort)`);
  const lied = gesungen(s.noten, art, s.dauer + 0.7);
  const seite = await uebung(br, basis, film, { szene: nr, speicher, sekunden: 90 });
  try {
    await erwarte(seite, "#schrittName", `Schritt 18 von 18 · Ganzes Stück im Tempo`, "letzter Schritt");
    const z = new Sitzung(film, seite);
    await seite.tippe("#recBtn", "⏺ Aufnehmen");
    await seite.page.evaluate(() => __film.atmen(10));
    const lauf = await laufStand(seite);
    if (!lauf || Math.abs(lauf.spw - s.spw) > 1e-6) throw seite.abbruch("der letzte Schritt läuft nicht im Tempo des Lieds");
    await z.singe(lauf.T0, s.noten, lied.stimme, lied.dauer, await latenzVon(seite));
    const takt9 = film.zu(nr, "takt9"), ab = takte * s.spw;
    await seite.bisZeit(lauf.T0 + ab - (takt9 - film.bild(nr)) / fps);
    film.ansicht(nr, film.anfang(nr), "blatt");
    z.f = film.bild(nr) - 1;
    await z.schnitt();
    let sterne = false;
    await z.bis(film.ende(nr), {
      nach: async (f, stellen) => {
        if (sterne || !stellen.sterne) return;
        sterne = true;
        film.ansicht(nr, f / fps, "meldung");
        for (let i = 0; i < 2; i++) film.ereignis(nr, f / fps + 0.1 + 0.3 * i, "stern", { nr: i + 1 });
      },
    });
    const e = film.szene(nr).erwartet;
    await erwarte(seite, "#zusammenfassung .sterne", e.sterne, "Ergebnis");
    await erwarte(seite, "#zusammenfassung .abz-meldung", e.medaille, "Medaille");
    film.ergebnis.szene12 = await seite.page.evaluate(() => document.getElementById("zusammenfassung").textContent.replace(/\s+/g, " ").trim());
    film.noten[nr] = s.noten.filter((n) => n.t >= ab - 1e-6).map((n) => {
      const t = z.filmZeit(lauf.T0 + n.t);
      if (t === null) throw seite.abbruch("eine gesungene Note ist nicht im Film");
      return { t, d: n.d };
    });
    await z.schluss();
  } finally { await seite.zu(); }
}
