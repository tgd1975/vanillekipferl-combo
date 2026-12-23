// Die Läufe über die drei Trainer: Gesang (Szene 9), Notenlesen (10) und Lagen (11).
import { Seite } from "./seite.mjs";
import { Sitzung } from "./dreh.mjs";
import { gesang } from "./ton.mjs";
import { mikroCheckWeg, probeOeffnen } from "./szenen.mjs";

const text = (seite, sel) => seite.page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.replace(/\s+/g, " ").trim()).join(" | "), sel);
const ton = (m, d) => [{ t: 0, d, m, vokal: "a", silbe: true }];

// die gemerkten Einstellungen des Mikrofons, wie sie der Mikro-Check hinterlässt
async function mikroEinstellungen(br, basis, film) {
  const seite = await probeOeffnen(br, basis, film.d, { szene: 9, faktor: 1, sekunden: 60 });
  try {
    await mikroCheckWeg(seite, { art: "vokal" });
    return await seite.page.evaluate(() => localStorage.getItem("vk.mikro"));
  } finally { await seite.zu(); }
}

export async function gesangsLauf(film, br, basis, { art = "vokal" } = {}) {
  const d = film.d, nr = 9, fps = d.fps;
  const speicher = { "vk.mikro": await mikroEinstellungen(br, basis, film), "vk.film": "aus" };
  const oeffnen = async (pfad, sekunden) => {
    const s = await Seite.oeffnen(br, basis, pfad, { szene: nr, fps, speicher, sekunden, faktor: film.faktor });
    await s.geladen("!!document.querySelector('#lied option[value*=\":\"]') && !!document.querySelector('#seq option')", "Gesangstrainer mit Liedern");
    await s.laufen(0.5);
    return s;
  };
  // eine gesungene Antwort, die nicht im Film ist
  const antworte = async (seite) => {
    await seite.bis("VKG.phase === 'singen'", "der nächste Ton", 12);
    const m = await seite.page.evaluate(() => VKG.ziel);
    await seite.hoere((await seite.zeit()) + 0.05, gesang(ton(m, 1.2), { art, dauer: 1.3 }));
    await seite.bis("VKG.phase !== 'singen'", "Ton getroffen", 8);
    return m;
  };
  // nach einem Treffer ein paar Bilder zeigen, dazu summt das Kekserl den Ton kurz
  const zeigeTreffer = async (z, ende, m, laenge) => {
    const t = (z.f + 1) / fps;
    film.summen.push({ t, m, d: laenge });
    film.ereignis(nr, t, "ton", { midi: m, wer: "KE", dauer: laenge });
    await z.bis(ende, { stumm: true });
  };

  let seite = await oeffnen(`/docs/gesang/?song=${d.stueck}&part=${d.stimme}`, 240);
  try {
    await seite.tippe("#startBtn", "▶ Start");
    await seite.bis("VKG.phase === 'singen'", "der erste Ton", 8);
    const i = await seite.page.evaluate(() => VKG.reihe.toene.findIndex((t) => t.m === 77));
    if (i < 0) throw seite.abbruch("in der Tonreihe gibt es kein f''");
    await seite.page.evaluate((k) => { const r = document.getElementById("reihe"), b = r.children[k]; r.scrollTo({ left: b.offsetLeft - r.offsetLeft - r.clientWidth / 2 }); }, i);
    const z = new Sitzung(film, seite);
    z.tonKnopf = i;
    z.f = film.bild(nr) - 1;
    film.ansicht(nr, film.anfang(nr), "lied");
    const tipp = film.zu(nr, "f''"), knopf = film.selektor(nr, "f''").replace("{f}", i);
    const rat = [];
    let gesungen = false;
    const vor = async (f) => {
      if (f === tipp) await z.tipp(f, knopf, "f''");
      else if (f > tipp && !gesungen && (await seite.page.evaluate(() => VKG.phase === "singen" && VKG.ziel === 77))) {
        gesungen = true;
        // von unten: einen Halbton zu tief, etwas höher, dann richtig
        const noten = [{ t: 0, d: 0.75, m: 76, vokal: "a", silbe: true }, { t: 0.75, d: 0.6, m: 76.6, vokal: "a" }, { t: 1.35, d: 1.5, m: 77, vokal: "a" }];
        await z.singe((await seite.zeit()) + 0.03, noten, gesang(noten, { art, dauer: 3 }), 3);
        for (const n of noten) film.ereignis(nr, f / fps + 0.03 + n.t, "ton", { midi: n.m, wer: "KE", dauer: n.d });
      }
    };
    const nach = async (f) => {
      if (f <= tipp) return;
      const r = await text(seite, "#rat");
      if (rat[rat.length - 1]?.r !== r) rat.push({ r, t: f / fps - film.anfang(nr) });
    };
    await z.schnitt({ vor, nach });
    await z.bis(film.zu(nr, "tonreihe"), { vor, nach });
    film.ergebnis.szene9rat = rat.map((x) => `${x.t.toFixed(2)} ${x.r}`);
    for (const soll of ["zu tief", "etwas höher", "passt", film.szene(nr).erwartet.rat]) {
      if (!rat.some((x) => x.r.includes(soll))) throw seite.abbruch(`„${soll}“ erscheint nicht; gezeigt wurde: ${rat.map((x) => x.r).join(" | ")}`);
    }

    // die Tonreihe, Ton für Ton grün (Zeitraffer)
    const sequenz = film.zu(nr, "sequenz"), je = Math.floor((sequenz - z.f - 1) / 5);
    for (let n = 0; n < 5; n++) {
      const m = await antworte(seite);
      await zeigeTreffer(z, n === 4 ? sequenz : z.f + 1 + je, m, 0.25);
    }

    // Sequenz „Fünf Töne (Dur)“ mit Sopran, zugeklappte Zeile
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
    film.ansicht(nr, sequenz / fps, "sequenz");
    const ergebnisBild = film.zu(nr, "ergebnis"), jeTon = Math.floor((ergebnisBild - sequenz) / 9);
    const toene = [];
    for (let n = 0; n < 9; n++) {
      toene.push(await antworte(seite));
      await zeigeTreffer(z, n === 8 ? ergebnisBild : z.f + 1 + jeTon, toene[n], (jeTon / fps) * 0.95);
    }
    const wahl = await text(seite, "#wahlZeile");
    if (!/Sequenz · Sopran · Fünf Töne \(Dur\)/.test(wahl)) throw seite.abbruch(`die Wahl-Zeile zeigt „${wahl}“`);
    film.ergebnis.szene9sequenz = `${wahl}: ${toene.join(" ")}`;
    await z.schluss();
  } finally { await seite.zu(); }

  // Stimmlage: zählen, dann jeden Ton nachsingen, der zwischen c' und a'' liegt
  seite = await oeffnen("/docs/gesang/?uebung=stimmlage", 600);
  try {
    await seite.tippe("#startBtn", "▶ Start");
    await seite.bis("!!VKG.messung", "die Messung beginnt", 8);
    await seite.laufen(0.5);
    const zaehlen = Array.from({ length: 10 }, (_, k) => ({ t: k * 0.45, d: 0.38, m: 64 - (k % 3) * 0.3, vokal: "aeiou"[k % 5], silbe: true }));
    await seite.hoere((await seite.zeit()) + 0.1, gesang(zaehlen, { art: "vokal", dauer: 4.8 }));
    await seite.laufen(5.2);
    for (;;) {
      await seite.bis("!VKG.messung || ['sprech', 'intro', 'singen'].includes(VKG.messung.phase)", "die Messung geht weiter", 20);
      const m = await seite.page.evaluate(() => (VKG.messung ? { phase: VKG.messung.phase, ziel: VKG.messung.ziel } : null));
      if (!m) break;
      if (m.phase !== "singen") { await seite.tippe("#weiterBtn", "Weiter"); await seite.laufen(0.3); }
      else if (m.ziel < 60 || m.ziel > 81) { await seite.tippe("#weiterBtn", "Schaff ich nicht"); await seite.laufen(0.3); }
      else {
        await seite.hoere((await seite.zeit()) + 0.1, gesang(ton(m.ziel, 2.2), { art: "vokal", dauer: 2.3 }));
        await seite.bis("!VKG.messung || VKG.messung.phase !== 'singen'", "Ton gehalten", 10);
      }
    }
    await seite.laufen(1);
    // Die Zeile „Dein Umfang …“ unter den Kopf rollen: die Meldung des Abzeichens darüber ist dann nicht im Bild. Dafür
    // bekommt die Seite unten leeren Platz – am Aussehen ändert das nichts, sie lässt sich nur weiter rollen.
    await seite.page.addStyleTag({ content: "body{padding-bottom:600px}" });
    const lage = await seite.page.evaluate(() => {
      const kopf = document.querySelector("header").getBoundingClientRect().bottom;
      const datum = document.querySelector("#lagen .sl-umfang");
      window.scrollTo(0, scrollY + datum.getBoundingClientRect().top - kopf - 10);
      const abz = document.querySelector("#lagen .k-abz");
      return { kopf, abz: abz ? abz.getBoundingClientRect().bottom : null, unten: document.querySelector("#lagen .sl-chart").getBoundingClientRect().bottom };
    });
    if (lage.abz !== null && lage.abz > lage.kopf) throw seite.abbruch("die Abzeichen-Zeile ist noch im Bild (die Seite ist zu kurz zum Rollen)");
    if (lage.unten > 780) throw seite.abbruch("die sechs Lagen sind nicht ganz im Bild");
    await seite.laufen(0.3);
    const e = film.szene(nr).erwartet, ist = await text(seite, "#lagen .sl-vorschlag");
    if (ist !== e.ergebnis) throw seite.abbruch(`die Messung sagt „${ist}“, im Drehbuch „${e.ergebnis}“`);
    film.ergebnis.szene9 = `${await text(seite, "#lagen .sl-umfang")} ${ist}`;
    const z = new Sitzung(film, seite);
    z.f = film.zu(nr, "ergebnis") - 1;
    film.ansicht(nr, film.zu(nr, "ergebnis") / fps, "stimmlage");
    await z.schnitt();
    await z.bis(film.ende(nr));
    await z.schluss({ ton: false });
  } finally { await seite.zu(); }
}

export async function lesenLauf(film, br, basis) {
  const d = film.d, nr = 10, fps = d.fps;
  const seite = await Seite.oeffnen(br, basis, "/docs/lesen/", { szene: nr, fps, speicher: { "vk.film": "aus" }, sekunden: 60, faktor: film.faktor });
  try {
    await seite.geladen("!!document.querySelector('#startBtn') && !!document.querySelector('#bahn svg')", "Notenlesetrainer");
    await seite.laufen(0.5);
    await seite.page.evaluate((n) => { SY.ensure(); __film.saat(n); }, d.saat.lesen);
    await seite.tippe("#startBtn", "Lernrunde starten");
    await seite.laufen(0.3);
    const z = new Sitzung(film, seite);
    z.f = film.bild(nr) - 1;
    film.ansicht(nr, film.anfang(nr), "bahn");
    const offen = film.handlungen(nr).filter((h) => h.tipp).map((h) => ({ ...h, bild: film.bild(nr, h.t) }));
    const gesagt = [];
    const vor = async (f) => {
      const h = offen[0];
      if (!h || f < h.bild) return;
      // die Note nimmt erst eine Antwort, wenn sie ganz in der Bahn ist: sonst beim nächsten Bild noch einmal
      const vorher = await text(seite, "#stand");
      const p = await seite.tippe(h.selektor, h.tipp);
      await seite.page.evaluate(() => __film.atmen());
      if ((await text(seite, "#stand")) === vorher) {
        const rat = await text(seite, "#rat");
        if (rat.startsWith("Falsch") || f > h.bild + fps) throw seite.abbruch(`Antwort „${h.tipp}“ passt nicht (Saat ${d.saat.lesen}): ${rat || "die Note nimmt keine Antwort"}`);
        return;
      }
      film.tipps[film.k(nr)].push({ t: f / fps, ziel: h.tipp, x: p.x, y: p.y });
      film.ereignis(nr, f / fps, "ton", { midi: { G: 67, A: 69, E: 64 }[h.tipp], wer: "seite", dauer: 0.8 });
      gesagt.push(h.tipp);
      offen.shift();
    };
    await z.schnitt({ vor });
    await z.bis(film.ende(nr), { vor });
    if (offen.length) throw seite.abbruch(`nicht alle Antworten gegeben (es fehlt „${offen[0].tipp}“)`);
    film.ergebnis.szene10 = `${gesagt.join(" ")} – ${await text(seite, "#stand")} · ${await text(seite, "#punkte")}`;
    await z.schluss();
  } finally { await seite.zu(); }
}

export async function lagenLauf(film, br, basis) {
  const d = film.d, nr = 11, fps = d.fps, e = film.szene(nr).erwartet;
  const speicher = { "vk.lagen": JSON.stringify({ v: 1, instrument: "gitarre", lage: 5, aufgabe: "finden", toene: "stamm", klang: true }), "vk.film": "aus" };
  const seite = await Seite.oeffnen(br, basis, "/docs/lagen/", { szene: nr, fps, speicher, sekunden: 60, faktor: film.faktor });
  try {
    await seite.geladen("!!document.querySelector('#startRundeBtn') && !!document.querySelector('#brett svg')", "Lagentrainer");
    await seite.laufen(0.5);
    await seite.page.evaluate((n) => { SY.ensure(); __film.saat(n); }, d.saat.lagen);
    await seite.tippe("#startRundeBtn", "Runde starten");
    await seite.laufen(0.5);
    const frage = await text(seite, "#frage");
    if (frage !== e.frage) throw seite.abbruch(`mit Saat ${d.saat.lagen} fragt die Seite „${frage}“ statt „${e.frage}“`);
    const z = new Sitzung(film, seite);
    z.f = film.bild(nr) - 1;
    film.ansicht(nr, film.anfang(nr), "lagen");
    const tipps = film.handlungen(nr).filter((h) => h.tipp).map((h) => ({ ...h, bild: film.bild(nr, h.t) }));
    const vor = async (f) => {
      for (const [k, h] of tipps.entries()) {
        if (h.bild !== f) continue;
        await z.tipp(f, h.selektor, h.tipp);
        film.ereignis(nr, f / fps, "ton", { midi: [45, 57, 69][k], wer: "seite", dauer: 0.8 });
      }
    };
    let rat = "", weiter = null;
    const nach = async (f) => {
      if (f === tipps[tipps.length - 1].bild + 3) rat = await text(seite, "#rat");
      // die nächste Frage stellt die Seite nach einer Weile von selbst
      if (rat && weiter === null && (await text(seite, "#frage")) !== frage) weiter = `${(f / fps - film.anfang(nr)).toFixed(2)} s: ${await text(seite, "#frage")}`;
    };
    await z.schnitt({ vor, nach });
    await z.bis(film.ende(nr), { vor, nach });
    if (rat !== e.rat) throw seite.abbruch(`nach drei Tipps steht „${rat}“`);
    film.ergebnis.szene11 = `${frage} → ${rat}${weiter ? ` (nächste Frage bei ${weiter})` : ""}`;
    await z.schluss();
  } finally { await seite.zu(); }
}
