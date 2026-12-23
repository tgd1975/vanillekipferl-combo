// Szene 5 und 6 auf der echten Übungsseite: erst der Weg dorthin (Teil 1, Mikro-Check), dann Bild für Bild nach dem
// Drehbuch. Ein Lauf ist wiederholbar – darum können mehrere nebeneinander je einen Teil der Bilder rechnen.
import { writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Seite, WURZEL } from "./seite.mjs";
import { SR, gesang, klatscher, b64F32 } from "./ton.mjs";
import { anfaenge, gesamtDauer } from "./drehbuch.mjs";

export const liedLaden = (kennung) => JSON.parse(readFileSync(join(WURZEL, "docs", "songs", `${kennung}.json`), "utf8"));

/* Die Noten, die das Kekserl in den Takten 1 … takte singt, in Sekunden ab dem ersten Ton, mit Silbe und Vokal */
export function singNoten(d, song) {
  const g = d.gesang, part = song.parts.find((p) => p.id === d.stimme);
  const spw = 60 / g.tempo / song.beatLength, ende = g.takte * song.barLength;
  const noten = part.notes.filter((n) => n.t < ende - 1e-6);
  const silben = d.szene.flatMap((s) => s.zeile).filter((z) => z.wer === "silben").flatMap((z) => z.silben);
  let i = 0;
  const out = [];
  for (const [text, anzahl, vokal] of silben) {
    for (let k = 0; k < anzahl; k++, i++) {
      const n = noten[i];
      if (!n) throw new Error(`Szene ${d.szene[0].nr}: mehr Silben als Töne in ${d.stimme}`);
      // am Ende jedes Takts holt das Kekserl Luft
      const atem = Math.abs((n.t + n.d) % song.barLength) < 1e-6 ? 0.14 : 0;
      const falsch = i === g.falsch_ton - 1;
      out.push({ t: n.t * spw, d: n.d * spw - atem, m: n.m + (falsch ? g.falsch_halbtoene : 0), vokal, silbe: k === 0,
        h: k === 0 && /^h/i.test(text), rutsch: falsch ? -g.falsch_halbtoene : 0 });
    }
  }
  if (i !== noten.length) throw new Error(`Die Silben im Drehbuch decken ${i} von ${noten.length} Tönen`);
  return { noten: out, spw, dauer: ende * spw, part };
}

// Was die Seite von ihrem Zustand sichtbar zeigt, in CSS-Pixeln: { name: [x, y, w, h] | null }
function stellenImBild(falschIndex) {
  const r = (x) => Math.round(x * 10) / 10;
  const kasten = (x, y, w, h) => (w > 0 && h > 0 ? [r(x), r(y), r(w), r(h)] : null);
  const von = (el) => { if (!el || el.hidden) return null; const b = el.getBoundingClientRect(); return kasten(b.left, b.top, b.width, b.height); };
  const dlg = document.querySelector("dialog.mc[open]"), o = {};
  o.fertig = von(dlg && dlg.querySelector("[data-a=ok]"));
  const ez = document.getElementById("einzaehlen");
  if (ez && !ez.hidden && ez.textContent) {
    const g = document.createRange(); g.selectNodeContents(ez);
    const b = g.getBoundingClientRect(); o.einzaehlen = kasten(b.left, b.top, b.width, b.height);
  } else o.einzaehlen = null;
  const V = globalThis.VKV;
  const s = !dlg && V && V.systems.find((x) => x.canvas);
  o.streifen = o.rotesFeld = null;
  if (s) {
    const c = s.canvas, b = c.getBoundingClientRect(), oben = parseFloat(c.style.paddingTop) || 0;
    o.streifen = kasten(b.left, b.top + oben, s.cw, s.ch);
    const u = V.aufn.urteile.get(falschIndex);
    if (u && u.stufe === "bad" && u.zeichen !== "–") {
      const p = s.pts, xAt = (t) => {
        if (t <= p[0].t) return p[0].x;
        for (let i = 0; i < p.length - 1; i++) if (t < p[i + 1].t) return p[i].x + (p[i + 1].x - p[i].x) * (t - p[i].t) / (p[i + 1].t - p[i].t);
        return p[p.length - 1].x;
      };
      const n = V.part.notes[falschIndex], next = V.part.notes[falschIndex + 1];
      const x0 = (xAt(n.t) - s.lane.x0) * s.W, x1 = (xAt(next ? next.t : n.t + n.d) - s.lane.x0) * s.W - 1.5;
      // wie viewer/streifen.js: die Mitte liegt bei 42 %, die Hüllkurve reicht 36 % der Höhe nach oben und unten
      o.rotesFeld = kasten(b.left + x0, b.top + oben + s.ch * 0.06, x1 - x0, s.ch * 0.72);
    }
  }
  const z = document.getElementById("zusammenfassung");
  o.sprechblase = dlg ? null : von(document.querySelector(".blase:not([hidden])"));
  o.zusammenfassung = dlg ? null : von(z);
  o.sterne = dlg || !z || z.hidden ? null : von(z.querySelector(".sterne"));
  o.weiter = dlg ? null : von(document.getElementById("weiterBtn"));
  o.nochmal = dlg ? null : von(document.getElementById("nochmalBtn"));
  o.strich = dlg ? null : von(document.querySelector(".cursor:not([hidden]):not(.aus)"));
  return o;
}

// Waagrecht schieben: wohin der Behälter muss, damit die Stellen `namen` links ganz im Bild sind (mit etwas Rand)
function schiebePlan({ sel, boxen }) {
  const el = document.querySelector(sel);
  if (!el || !boxen.every(Boolean)) return null;
  const rand = el.getBoundingClientRect().left + 8, links = Math.min(...boxen.map((b) => b[0]));
  return { x0: el.scrollLeft, x1: Math.max(0, el.scrollLeft - Math.max(0, rand - links)) };
}
const weich = (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);

// Der Weg bis „Fertig – das Mikrofon ist eingerichtet.“ (Szene 3 und 4 in Kürze). `halt(name)` wird an jeder Station gerufen.
export async function mikroCheckWeg(seite, { art, halt = async () => {} }) {
  const g = gesang([{ t: 0, d: 3.2, m: 67, vokal: "a", silbe: true }], { art, dauer: 3.3 });
  const offen = (sel) => `!!document.querySelector(${JSON.stringify(sel)}) && !document.querySelector(${JSON.stringify(sel)}).disabled`;
  await seite.tippe("#weiterBtn", "weiter ▶");
  await seite.laufen(1);
  if (!(await seite.page.evaluate(() => /Schritt 2 .*Teil 1 langsam/.test(document.getElementById("schrittName").textContent))))
    throw seite.abbruch("nach „weiter ▶“ steht nicht „Schritt 2 … Teil 1 langsam“");
  await halt("teil1");
  await seite.tippe("#recBtn", "⏺ Aufnehmen");
  await seite.laufen(0.8);
  await halt("check1-erlauben");
  await seite.tippe("dialog.mc [data-a=ein]", "Mikrofon einschalten");
  await seite.bis(offen("dialog.mc select[data-a=dev]"), "Schritt 2 des Mikro-Checks");
  await seite.laufen(1.9);
  await seite.hoere((await seite.zeit()) + 0.1, g);
  await seite.bis(offen("dialog.mc [data-a=weiter]"), "„✓ Ich höre dich.“", 12);
  await seite.laufen(0.4);
  await halt("check2-hoeren");
  await seite.tippe("dialog.mc [data-a=weiter]", "weiter ›");
  await seite.laufen(2.5);   // der Ton von eben ist verklungen
  await seite.hoere((await seite.zeit()) + 0.1, g);
  await seite.bis(offen("dialog.mc [data-a=weiter]"), "„✓ erkannt“", 12);
  await seite.laufen(0.4);
  await halt("check3-ton");
  await seite.tippe("dialog.mc [data-a=weiter]", "weiter ›");
  await seite.laufen(2.5);
  // die Klicks des Mikro-Checks mitschreiben und bei jedem (30 ms später) klatschen
  await seite.page.evaluate(() => { window.__klicks = []; const echt = SY.click; SY.click = function (d, wann, stark) { window.__klicks.push(wann); return echt.call(this, d, wann, stark); }; window.__klickEcht = echt; });
  await seite.tippe("dialog.mc [data-a=kh]", "ja, mit Kopfhörern");
  const klicks = await seite.page.evaluate(() => { SY.click = window.__klickEcht; return window.__klicks; });
  const k = klatscher();
  for (const t of klicks) await seite.hoere(t + 0.03, k);
  await seite.laufen(4.6);
  await halt("check4-klatschen");
  await seite.bis("/Verzögerung gemessen/.test(document.querySelector('dialog.mc').textContent)", "„✓ Verzögerung gemessen“", 14);
  await seite.laufen(0.4);
  await halt("check4-gemessen");
  await seite.tippe("dialog.mc [data-a=weiter]", "weiter ›");
  await seite.laufen(0.4);
  await halt("check5-fertig");
}

export const probeOeffnen = async (br, basis, d, extra = {}) => {
  const seite = await Seite.oeffnen(br, basis, `/docs/viewer/?song=${d.stueck}&part=${d.stimme}`,
    { szene: d.szene[0].nr, fps: d.fps, saat: d.saat.seite, speicher: { "vk.film": "1" }, sekunden: gesamtDauer(d) + 60, ...extra });
  await seite.geladen("!!document.querySelector('#pages svg') && /Schritt/.test(document.getElementById('schrittName').textContent)", "Notenblatt und Lernpfad");
  await seite.laufen(1);
  return seite;
};

/* Ein Lauf durch Szene 5 und 6. `aufnehmen(bild)` sagt, welche Bilder (gezählt ab 0 über beide Szenen) zu speichern sind;
 * `ordner` ist film/build/seite. → Stellen, Tipps, Ton der Seite, Gesang und was der Trainer sagt */
export async function probeLauf(br, basis, d, { art = "vokal", aufnehmen = () => false, ordner = null, faktor, guete, melde = () => {} } = {}) {
  const fps = d.fps, dauer = gesamtDauer(d), bilder = Math.round(dauer * fps), starts = anfaenge(d);
  const song = liedLaden(d.stueck), s = singNoten(d, song);
  const stimme = gesang(s.noten, { art, dauer: s.dauer + 0.7 });
  const seite = await probeOeffnen(br, basis, d, faktor ? { faktor } : {});
  try {
    await mikroCheckWeg(seite, { art });
    await seite.laufen(1.5);
    const latenz = await seite.page.evaluate(() => JSON.parse(localStorage.getItem("vk.mikro")).latency);
    const c0 = await seite.zeit();
    const szeneBei = (f) => { let k = starts.length - 1; while (k > 0 && f < Math.round(starts[k] * fps)) k--; return k; };
    const handlungen = d.szene.flatMap((sz, k) => (sz.handlung || []).map((h) => ({ ...h, szene: sz.nr, bild: Math.round((starts[k] + h.t) * fps) })));
    const stellen = d.szene.map(() => ({})), letzte = d.szene.map(() => ({})), tipps = d.szene.map(() => []), wische = d.szene.map(() => []);
    let schieben = null;
    const gesehen = {};
    let lauf = null, eigene = 0;
    const falschIndex = s.part.notes.indexOf(s.part.notes.filter((n) => n.t < d.gesang.takte * song.barLength - 1e-6)[d.gesang.falsch_ton - 1]);
    for (let f = 0; f < bilder; f++) {
      const k = szeneBei(f);
      seite.szene = d.szene[k].nr;
      if (f > 0) await seite.schritt(1);
      for (const h of handlungen.filter((x) => x.bild === f)) {
        if (h.schiebe) {
          const da = await seite.page.evaluate(stellenImBild, falschIndex);
          const plan = await seite.page.evaluate(schiebePlan, { sel: h.schiebe, boxen: h.bis.map((n) => da[n]) });
          if (!plan) throw seite.abbruch(`zum Schieben fehlt „${h.schiebe}“ oder eine der Stellen ${h.bis.join(", ")}`);
          if (!(plan.x0 - plan.x1 >= 1)) throw seite.abbruch("es gibt nichts zurückzuschieben – die Handlung im Drehbuch passt nicht mehr zur Seite");
          schieben = { ...plan, von: f, bilder: Math.round(h.dauer * fps), sel: h.schiebe };
          const y = Math.round(da[h.bis[h.bis.length - 1]][1] + 90), x = 120;
          wische[k].push({ t: f / fps, dauer: h.dauer, x0: x, y, x1: Math.round((x + plan.x0 - plan.x1) * 10) / 10 });
          continue;
        }
        const p = await seite.tippe(h.selektor, h.tipp);
        tipps[k].push({ t: f / fps, ziel: h.tipp, x: p.x, y: p.y });
        if (h.tipp === "fertig") {
          // „Fertig“ startet die Aufnahme von selbst: ab ihrem Takt 1 singt das Kekserl
          await seite.page.evaluate(() => __film.atmen(10));
          lauf = await seite.page.evaluate(() => (VKV.lauf && VKV.lauf.art === "rec" ? { T0: VKV.lauf.T0, spw: VKV.lauf.spw } : null));
          if (!lauf) throw seite.abbruch("nach „Fertig“ läuft keine Aufnahme");
          if (Math.abs(lauf.spw - s.spw) > 1e-6) throw seite.abbruch(`die Seite übt nicht mit Tempo ${d.gesang.tempo}`);
          await seite.hoere(lauf.T0 + latenz, stimme);
          const soll = d.szene[k].zeile.find((z) => z.wer === "silben").t + starts[k], ist = lauf.T0 - c0;
          if (Math.abs(soll - ist) > 0.05) throw seite.abbruch(`Takt 1 beginnt auf der Seite bei ${ist.toFixed(2)} s, im Drehbuch bei ${soll.toFixed(2)} s`);
        }
      }
      if (schieben) {
        const p = Math.min(1, (f - schieben.von) / schieben.bilder);
        await seite.page.evaluate(([sel, x]) => { document.querySelector(sel).scrollLeft = x; }, [schieben.sel, schieben.x0 + (schieben.x1 - schieben.x0) * weich(p)]);
        if (p >= 1) {
          const da = await seite.page.evaluate(stellenImBild, falschIndex);
          for (const n of ["sprechblase", "rotesFeld"]) {
            const b = da[n];
            if (!b || b[0] < 0 || b[0] + b[2] > 390) throw seite.abbruch(`nach dem Schieben ist „${n}“ nicht ganz im Bild`);
          }
          schieben = null;
        }
      }
      if (aufnehmen(f)) {
        const nr = f - Math.round(starts[k] * fps);
        await writeFile(join(ordner, String(d.szene[k].nr).padStart(2, "0"), `${String(nr).padStart(5, "0")}.jpg`), await seite.bild(guete));
        if (++eigene % 60 === 0) melde(eigene);
      }
      const jetzt = await seite.page.evaluate(stellenImBild, falschIndex);
      for (const [name, box] of Object.entries(jetzt)) {
        const text = JSON.stringify(box);
        if (letzte[k][name] === text) continue;
        if (!box && letzte[k][name] === undefined) { letzte[k][name] = text; continue; }
        letzte[k][name] = text;
        (stellen[k][name] ||= []).push(box ? { ab: f / fps, x: box[0], y: box[1], w: box[2], h: box[3] } : { ab: f / fps, x: 0, y: 0, w: 0, h: 0 });
      }
      if (gesehen.einzaehlen === undefined && (await seite.page.evaluate(() => { const e = document.getElementById("einzaehlen"); return !e.hidden && e.textContent === "1"; }))) gesehen.einzaehlen = f / fps;
      if (gesehen.zusammenfassung === undefined && lauf && jetzt.zusammenfassung) gesehen.zusammenfassung = f / fps;
    }
    // stimmt die Seite noch mit dem Drehbuch überein?
    const ergebnis = await seite.page.evaluate(() => ({
      zusammenfassung: document.getElementById("zusammenfassung").textContent.replace(/\s+/g, " ").trim(),
      blase: document.querySelector(".blase:not([hidden])")?.textContent || "",
      schritt: document.getElementById("schrittName").textContent,
    }));
    d.szene.forEach((sz, k) => {
      const e = sz.erwartet || {};
      seite.szene = sz.nr;
      for (const was of ["einzaehlen", "zusammenfassung"]) {
        if (e[was] === undefined) continue;
        if (gesehen[was] === undefined || Math.abs(gesehen[was] - starts[k] - e[was]) > 0.1)
          throw seite.abbruch(`„${was}“ bei ${gesehen[was] === undefined ? "nie" : (gesehen[was] - starts[k]).toFixed(2) + " s"}, im Drehbuch ${e[was]} s`);
      }
      for (const was of ["sterne", "text", "stelle"]) if (e[was] && !ergebnis.zusammenfassung.includes(e[was])) throw seite.abbruch(`die Zusammenfassung nennt nicht „${e[was]}“, sondern „${ergebnis.zusammenfassung}“`);
      if (e.blase && ergebnis.blase !== e.blase) throw seite.abbruch(`die Sprechblase sagt „${ergebnis.blase}“, im Drehbuch „${e.blase}“`);
    });
    const [l, r] = await seite.page.evaluate(([von, n]) => __film.ton(von, n), [c0, dauer]);
    return { stellen, tipps, wische, ergebnis, gesehen, latenz, T0: lauf.T0 - c0, spw: lauf.spw, seitenTon: [b64F32(l), b64F32(r)], stimme, noten: s.noten, fehler: seite.fehler };
  } finally { await seite.zu(); }
}
