// Was mehrere Läufe brauchen: die gesungenen Töne aus dem Stück, der Weg durch den Mikro-Check und das Öffnen der
// Übungsseite (auch für den technischen Durchlauf, durchlauf.mjs).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Seite, WURZEL } from "./seite.mjs";
import { gesang, klatscher } from "./ton.mjs";
import { gesamtDauer } from "./drehbuch.mjs";

export const liedLaden = (kennung) => JSON.parse(readFileSync(join(WURZEL, "docs", "songs", `${kennung}.json`), "utf8"));
export const uebungsSeite = (d) => `/docs/viewer/?song=${d.stueck}&part=${d.stimme}`;

// der Vokal einer Silbe: ihr erster Selbstlaut, Zwielaute wie gesungen
export function vokalVon(silbe) {
  const v = (/(ei|ai|eu|äu|[aeiouäöü])/i.exec(silbe || "") || ["a"])[0].toLowerCase();
  return { ei: "a", ai: "a", eu: "o", äu: "o", ö: "o", ü: "i" }[v] || v;
}

/* Die Töne der Stimme `partId` zwischen `von` und `bis` (Zeiten des Stücks, in ganzen Noten) bei `tempo`, in Sekunden
 * ab `von`. `falsch`: [[Nummer ab 1, Halbtöne]] – so viel daneben. Gebundene Töne (ohne Silbe) behalten den Vokal. */
export function stimmNoten(song, partId, { von = 0, bis = song.length, tempo, falsch = [] }) {
  const part = song.parts.find((p) => p.id === partId);
  if (!part) throw new Error(`Das Stück hat keine Stimme „${partId}“`);
  const spw = 60 / tempo / song.beatLength, daneben = new Map(falsch);
  let vokal = "a";
  const noten = part.notes.filter((n) => n.t >= von - 1e-6 && n.t < bis - 1e-6).map((n, i) => {
    if (n.syl) vokal = vokalVon(n.syl);
    // am Ende jedes Takts holt das Kekserl Luft
    const atem = Math.abs((n.t + n.d) % song.barLength) < 1e-6 ? 0.14 : 0;
    return { t: (n.t - von) * spw, d: n.d * spw - atem, m: n.m + (daneben.get(i + 1) || 0), vokal, silbe: !!n.syl, h: /^h/i.test(n.syl || "") };
  });
  return { noten, spw, dauer: (bis - von) * spw, part };
}

/* Die Noten, die das Kekserl in Szene 5 in den Takten 1 … takte singt, mit dem einen falschen Ton, auf dem es ausrutscht */
export function singNoten(d, song) {
  const g = d.gesang;
  const s = stimmNoten(song, d.stimme, { bis: g.takte * song.barLength, tempo: g.tempo, falsch: [[g.falsch_ton, g.falsch_halbtoene]] });
  s.noten[g.falsch_ton - 1].rutsch = -g.falsch_halbtoene;
  const zeilen = d.szene.find((x) => x.nr === 5).zeile.filter((z) => z.wer === "silben");
  const n = zeilen.flatMap((z) => z.silben).reduce((a, x) => a + x[1], 0);
  if (n !== s.noten.length) throw new Error(`Szene 5: die Silben im Drehbuch decken ${n} von ${s.noten.length} Tönen`);
  return s;
}

// Der Weg bis „Fertig – das Mikrofon ist eingerichtet.“ in Kürze (Durchlauf, Prüfung der Trainer). `halt(name)` an jeder Station.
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
  const klicks = await tippeMitKlicks(seite, "dialog.mc [data-a=kh]", "ja, mit Kopfhörern");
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

// Tippen und dabei die Klicks mitschreiben, die der Mikro-Check dann spielt (Zeiten der Ton-Uhr der Seite)
export async function tippeMitKlicks(seite, selektor, name, tippen = () => seite.tippe(selektor, name)) {
  await seite.page.evaluate(() => { window.__klicks = []; const echt = SY.click; SY.click = function (d, wann, stark) { window.__klicks.push(wann); return echt.call(this, d, wann, stark); }; window.__klickEcht = echt; });
  await tippen();
  return seite.page.evaluate(() => { SY.click = window.__klickEcht; return window.__klicks; });
}

export const probeOeffnen = async (br, basis, d, extra = {}) => {
  const seite = await Seite.oeffnen(br, basis, uebungsSeite(d),
    { szene: d.szene[0].nr, fps: d.fps, saat: d.saat.seite, speicher: { "vk.film": "aus" }, sekunden: gesamtDauer(d) + 60, ...extra });
  await seite.geladen("!!document.querySelector('#pages svg') && /Schritt/.test(document.getElementById('schrittName').textContent)", "Notenblatt und Lernpfad");
  await seite.laufen(1);
  return seite;
};
