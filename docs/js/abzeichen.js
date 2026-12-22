// Abzeichen für alles Üben (Konzept konzept/offen/abzeichen.md): der Katalog, der Rang jeder Medaille und der Fortschritt zum nächsten Rang,
// dazu Lesen und Schreiben von `vk.abzeichen`. Reine Funktionen ohne Browser (Test tests/abzeichen.test.mjs); der Speicher kommt als Parameter
// (wie kurs.js und griffbrett.js), kaputter oder gesperrter Speicher wird still ersetzt. Das Zeichnen der Medaille steht in medaille.js.
//
// Stufe 1: Gesang (Sequenzen, Stimmlage), Lagentrainer (je Instrument drei Medaillen), Stimmgerät (je Instrument Gold).
// Stufe 2 ergänzt die Stücke: eine weitere Funktion im Katalog `KATALOG` unten, sonst ändert sich hier nichts.
//
// Speicher `vk.abzeichen`:
//   { v: 1,
//     erreicht:  { "gesang.sequenzen": { bronze: "2026-12-21T18:03:12", … }, … },   // Rang → Zeitpunkt (Datum und Uhrzeit, lokal)
//     sequenzen: { "ganzton": "2026-12-21T18:03:12", … },                          // die Sequenzen, die einmal zählten (≥ 80 Punkte, normal oder streng)
//     stimmen:   { "gitarre": "2026-12-21T18:03:12", … },                          // die Instrumente, die im Stimmgerät einmal gewählt waren (Leitlinie 6)
//     gesehen:   "2026-12-22T18:03:00" }                                           // letzter Blick in die Liste (für „neu“)
// Die Ränge des Lagentrainers stehen nicht hier: ihr Datum trägt weiter `vk.lagen` (7.1). Der Fortschritt wird nie gespeichert, sondern
// bei jedem Öffnen gerechnet – bis auf `sequenzen`: Konzept 4.2/E-10 verlangt „geprüft im Moment der Kritik mit der aktuellen Einstellung“, das
// geht aus den Bestwerten (die auch „locker“ enthalten) nicht zurück. Alte Bestwerte werden einmal übernommen („zählen, wie sie sind“, 7.3).

import { SEQUENZEN } from "./tonziel.js?v=39b46b77";
import { punkteLesen } from "./kritik.js?v=39b46b77";
import { messungLesen, STIMMLAGE_KEY } from "./stimmlage.js?v=39b46b77";
import { STIMM_INSTRUMENTE } from "./stimmgeraet.js?v=39b46b77";
import * as G from "./griffbrett.js?v=39b46b77";

export const KEY = "vk.abzeichen";
export const PUNKTE_KEY = "vk.gesang.punkte";
export const RAENGE = ["bronze", "silber", "gold"];
export const RANG_NAME = { bronze: "Bronze", silber: "Silber", gold: "Gold" };
export const RANG_ZAHL = { bronze: 1, silber: 2, gold: 3 };
export const SEQ_GRENZE = 80;   // Punkte, ab denen eine Sequenz zählt (E-12; Startwert)
export const SEQ_GENAU = ["normal", "streng"];   // Genauigkeit, die zählt (E-10)

// ---------------------------------------------------------------- Zeit und Datum
const z2 = (n) => String(n).padStart(2, "0");
/** „JJJJ-MM-TTThh:mm:ss“, lokal */
export const zeitIso = (d = new Date()) =>
  `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}T${z2(d.getHours())}:${z2(d.getMinutes())}:${z2(d.getSeconds())}`;
const ZEIT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;
const tag = (zeit) => (typeof zeit === "string" ? zeit.slice(0, 10) : "");
/** „21.12.2026“ (wie im Lagentrainer, kein Monatsname) aus Zeitpunkt oder Datum; sonst „“ */
export const datumVoll = (zeit) => G.datumText(tag(zeit));
/** „21.12.“ für die Zeile unter der Medaille */
export const datumKurz = (zeit) => { const v = datumVoll(zeit); return v ? v.slice(0, v.lastIndexOf(".") + 1) : ""; };

// ---------------------------------------------------------------- Speicher
const ID = /^[a-z0-9][a-z0-9.-]*$/;
const istObjekt = (o) => !!o && typeof o === "object" && !Array.isArray(o);
function rohstand(speicher) {
  try { const o = JSON.parse(speicher.getItem(KEY)); return istObjekt(o) && Number.isInteger(o.v) && o.v >= 1 ? o : { v: 1 }; } catch { return { v: 1 }; }
}
const zeitenAus = (o) => { const a = {}; if (istObjekt(o)) for (const [k, z] of Object.entries(o)) if (ID.test(k) && ZEIT.test(z)) a[k] = z; return a; };
/** Der Stand, geprüft: nur wohlgeformte Einträge bleiben. `sequenzen` ist `null`, solange die Bestwerte noch nicht übernommen wurden. */
export function leseStand(speicher) {
  const o = rohstand(speicher), erreicht = {};
  if (istObjekt(o.erreicht)) for (const [id, r] of Object.entries(o.erreicht)) {
    if (!ID.test(id) || !istObjekt(r)) continue;
    const ok = Object.fromEntries(Object.entries(r).filter(([rang, z]) => RAENGE.includes(rang) && ZEIT.test(z)));
    if (Object.keys(ok).length) erreicht[id] = ok;
  }
  return { v: 1, erreicht, sequenzen: istObjekt(o.sequenzen) ? zeitenAus(o.sequenzen) : null, stimmen: zeitenAus(o.stimmen), gesehen: ZEIT.test(o.gesehen) ? o.gesehen : null };
}
/** Geschrieben wird der ganze Stand samt allem Unbekannten, nie ein Teil davon. */
export function schreibeStand(speicher, st) {
  const aus = { ...rohstand(speicher), v: 1, erreicht: st.erreicht, stimmen: st.stimmen };
  if (st.sequenzen) aus.sequenzen = st.sequenzen; else delete aus.sequenzen;
  if (st.gesehen) aus.gesehen = st.gesehen; else delete aus.gesehen;
  try { speicher.setItem(KEY, JSON.stringify(aus)); return true; } catch { return false; }
}
const text = (speicher, key) => { try { return speicher.getItem(key); } catch { return null; } };

/** Alles, was die Medaillen brauchen, aus dem Speicher des Geräts: `vk.abzeichen`, die Bestwerte, die Stimmlage und der Stand je Instrument im Lagentrainer. */
export function lies(speicher, stand = leseStand(speicher)) {
  let uke = "hoch";
  try { uke = G.leseEinstellung(speicher).uke; } catch { /* Vorgabe */ }
  const lagen = [];
  for (const instrument of G.INSTRUMENTE) {
    const st = G.leseStand(speicher, instrument);
    if (Object.keys(st.stellen).length || Object.keys(st.beste).length || Object.keys(st.blitz).length || Object.keys(st.abzeichen).length)
      lagen.push({ instrument, uke, stand: st });
  }
  return { stand, punkte: punkteLesen(text(speicher, PUNKTE_KEY)), stimmlage: messungLesen(text(speicher, STIMMLAGE_KEY)), lagen };
}

// ---------------------------------------------------------------- Gesang: Sequenzen (4.2)
const NIVEAUS = ["Anfänger", "Fortgeschritten", "Hobbychor"];   // Bronze, Silber, Gold
const SEQ_IDS = new Set(SEQUENZEN.map((s) => s.id));
const SEQ_JE_RANG = Object.fromEntries(RAENGE.map((r, i) => [r, SEQUENZEN.filter((s) => s.niveau === NIVEAUS[i]).map((s) => s.id)]));
const SEQ_KEY = /^sequenz:([a-z0-9-]+):/;
/** Wie viele Sequenzen je Rang zählen: { bronze: [1, 3], silber: [0, 4], gold: [0, 4] } */
export function sequenzFortschritt(sequenzen) {
  const s = sequenzen || {};
  return Object.fromEntries(RAENGE.map((r) => [r, [SEQ_JE_RANG[r].filter((id) => s[id]).length, SEQ_JE_RANG[r].length]]));
}
// Die Sequenzen aus den Bestwerten (alte Stände zählen, wie sie sind)
const sequenzenAusPunkten = (punkte, z) => {
  const aus = {};
  for (const [k, p] of Object.entries(punkte)) { const m = SEQ_KEY.exec(k); if (m && SEQ_IDS.has(m[1]) && p >= SEQ_GRENZE) aus[m[1]] = z; }
  return aus;
};
const hatSequenzPunkte = (punkte) => Object.keys(punkte).some((k) => SEQ_KEY.test(k));
// Beim ersten Mal die Bestwerte übernehmen. Gibt es noch keine Sequenz-Bestwerte, bleibt `sequenzen` leer (null) und es wird nichts geschrieben.
function uebernehmen(st, punkte, z) {
  if (st.sequenzen || !hatSequenzPunkte(punkte)) return false;
  st.sequenzen = sequenzenAusPunkten(punkte, z);
  return true;
}

// ---------------------------------------------------------------- Katalog der Meldungen (statisch: was ein Rang heißt)
const STIMM_ID = (id) => `stimmen.${id}`;
const stimmInstrument = (id) => STIMM_INSTRUMENTE.find((x) => x.id === id) || null;
/** Name eines Rangs und Titel der Medaille für die Meldung: { titel, name } – name ist null bei einer Medaille mit nur einem Rang */
export function rangDef(id, rang) {
  if (id === "gesang.sequenzen") return { titel: "Sequenzen", name: NIVEAUS[RAENGE.indexOf(rang)] ?? null };
  if (id === "gesang.stimmlage") return { titel: "Stimmlage", name: null };
  if (id.startsWith("stimmen.") && stimmInstrument(id.slice(8))) return { titel: "Gestimmt", name: null };
  return null;
}
/** Die Meldung nach einem neuen Rang, ein Satz: „🏅 Sequenzen ist jetzt Bronze: Anfänger“, „🏅 Neues Abzeichen: Stimmlage – Gold“ */
export function meldungText(id, rang) {
  const d = rangDef(id, rang);
  if (!d) return "";
  return d.name ? `🏅 ${d.titel} ist jetzt ${RANG_NAME[rang]}: ${d.name}` : `🏅 Neues Abzeichen: ${d.titel} – ${RANG_NAME[rang]}`;
}

/** Der Text einer Meldung, die über mehrere Ereignisse stehen bleibt (Stimmgerät: jeder Messpunkt meldet erneut, nur der erste bringt etwas Neues):
 *  ohne neue Ränge bleibt der bisherige Text, sonst die Meldung; zum Leeren (Instrumentwechsel) `""` setzen. */
export function meldungBehalten(bisher, neu) {
  const t = (neu || []).map((n) => meldungText(n.id, n.rang)).filter(Boolean).join(" · ");
  return t || bisher || "";
}

// ---------------------------------------------------------------- Ereignisse: Rang vergeben (schreibt `vk.abzeichen`)
function vergib(st, id, rang, z) {
  st.erreicht[id] = { ...(st.erreicht[id] || {}) };
  if (st.erreicht[id][rang]) return false;
  st.erreicht[id][rang] = z;
  return true;
}
// Aus dem Stand der Sequenzen und der Stimmlage die Ränge eintragen, die noch fehlen. → die neuen [{ id, rang }]
function eintragen(st, ctx, z) {
  const neu = [], f = sequenzFortschritt(st.sequenzen);
  for (const r of RAENGE) if (f[r][1] > 0 && f[r][0] === f[r][1] && vergib(st, "gesang.sequenzen", r, z)) neu.push({ id: "gesang.sequenzen", rang: r });
  if (ctx.stimmlage && vergib(st, "gesang.stimmlage", "gold", `${ctx.stimmlage.datum}T00:00:00`)) neu.push({ id: "gesang.stimmlage", rang: "gold" });   // nachträglich: das Datum der Messung
  return neu;
}
/**
 * Beim Öffnen einer Seite (Startseite, Liste, Gesangstrainer): was der vorhandene Stand schon hergibt (7.3), mit dem Zeitpunkt des Erkennens
 * eintragen – Sequenzen aus den Bestwerten (einmal), Stimmlage aus der gemerkten Messung. Schreibt nur, wenn sich etwas ändert.
 * → { neu: [{ id, rang }], ctx } mit dem Stand danach
 */
export function abgleichen(speicher, jetzt = new Date()) {
  const st = leseStand(speicher), ctx = lies(speicher, st), z = zeitIso(jetzt);
  const a = uebernehmen(st, ctx.punkte, z), neu = eintragen(st, ctx, z);
  if (a || neu.length) schreibeStand(speicher, st);
  return { neu, ctx };
}
/**
 * Im Gesangstrainer nach einer Sequenz mit Punkten – **vor** dem Schreiben des Bestwerts (sonst läge der neue Wert schon bei den alten, und eine
 * Runde mit „locker“ zählte beim Übernehmen mit). Zählt die Sequenz (≥ 80 Punkte, Genauigkeit normal oder streng, in jeder Lage), steht sie im Stand;
 * hat das einen Rang gegeben, kommt er zurück. → die neuen [{ id, rang }]
 */
export function sequenzGesungen(speicher, { seq, punkte, genau }, jetzt = new Date()) {
  const st = leseStand(speicher), z = zeitIso(jetzt), ctx = lies(speicher, st);
  if (!st.sequenzen) st.sequenzen = sequenzenAusPunkten(ctx.punkte, z);   // auch ohne alte Bestwerte: ab jetzt zählt, was hier geprüft wird
  if (SEQ_IDS.has(seq) && punkte >= SEQ_GRENZE && SEQ_GENAU.includes(genau) && !st.sequenzen[seq]) st.sequenzen[seq] = z;
  const neu = eintragen(st, ctx, z);
  schreibeStand(speicher, st);
  return neu;
}
/** Nach einem Lied mit Punkten: hier gibt es in Stufe 1 noch nichts zu vergeben (die Medaille „Lied gesungen“ kommt in Stufe 2); der Bestand wird nur abgeglichen. */
export function liedGesungen(speicher, jetzt = new Date()) { return abgleichen(speicher, jetzt).neu; }
/** Die Messung der Stimmlage ist vollständig durchgelaufen (`vk.gesang.stimmlage` ist geschrieben): Gold, mit dem Zeitpunkt jetzt. → die neuen [{ id, rang }] */
export function stimmlageGemessen(speicher, jetzt = new Date()) {
  const st = leseStand(speicher), neu = [];
  if (vergib(st, "gesang.stimmlage", "gold", zeitIso(jetzt))) { neu.push({ id: "gesang.stimmlage", rang: "gold" }); schreibeStand(speicher, st); }
  return neu;
}
/** Das Instrument (id aus `STIMM_INSTRUMENTE`) war im Stimmgerät gewählt: ab jetzt erscheint seine Medaille (Leitlinie 6). → true, wenn neu */
export function stimmgeraetGewaehlt(speicher, id, jetzt = new Date()) {
  if (!stimmInstrument(id)) return false;
  const st = leseStand(speicher);
  if (st.stimmen[id]) return false;
  st.stimmen[id] = zeitIso(jetzt);
  return schreibeStand(speicher, st);
}
/** Alle Saiten waren einmal grün: Gold für das Instrument. → die neuen [{ id, rang }] */
export function stimmgeraetGestimmt(speicher, id, jetzt = new Date()) {
  if (!stimmInstrument(id)) return [];
  const st = leseStand(speicher), z = zeitIso(jetzt);
  if (!st.stimmen[id]) st.stimmen[id] = z;
  const neu = vergib(st, STIMM_ID(id), "gold", z) ? [{ id: STIMM_ID(id), rang: "gold" }] : [];
  schreibeStand(speicher, st);
  return neu;
}
/** Die Liste wurde angesehen: ab jetzt ist nichts mehr „neu“. */
export function gesehenSetzen(speicher, jetzt = new Date()) {
  const st = leseStand(speicher); st.gesehen = zeitIso(jetzt);
  return schreibeStand(speicher, st);
}
/** Das Instrument des Stimmgeräts zu den Saiten einer Stimme (Übungsseite: Dialog „Stimmen“): gleiche MIDI-Töne in gleicher Reihenfolge; sonst null. */
export function stimmInstrumentVon(part) {
  const m = (part && part.strings ? [...part.strings].sort((a, b) => a.n - b.n).map((s) => s.m) : []).join();
  return STIMM_INSTRUMENTE.find((i) => i.saiten.join() === m)?.id ?? null;
}

// ---------------------------------------------------------------- Die Medaillen
/*
 * Eine Medaille:
 *   { id, bereich, gruppe: { id, titel, link }, untergruppe, kurz, titel, motiv, zeichen, link,
 *     raenge: [{ rang, name }]            – die Ränge, die es gibt
 *     rang, rangName, zeit, datumFehlt    – der höchste erreichte Rang (null: offen), sein Name, der Zeitpunkt der Reihe (jüngster Rang, "" ohne Datum)
 *     erreicht: [{ rang, name, zeit }]    – alle erreichten Ränge, niedrigster zuerst (zeit "" ohne Datum)
 *     naechster: { rang, text, kurz, link } | null   – der nächste Rang über dem höchsten erreichten, mit Fortschritt
 *     luecken: [text]                     – Ränge unter dem höchsten, die noch fehlen (nur bei den Sequenzen möglich)
 *     unter: "Silber 21.12."              – die Zeile unter der Medaille
 *     blase: { titel, zeilen: [text], link: { text, href } | null } }
 */
function baue(def, daten) {
  const { raenge, zeiten = {}, fortschritt = {}, ohneDatum = "Datum folgt" } = daten;
  const erreicht = raenge.filter((r) => r.rang in zeiten).map((r) => ({ ...r, zeit: zeiten[r.rang] || "" }));
  const hoechster = erreicht.length ? erreicht.reduce((a, b) => (RANG_ZAHL[b.rang] > RANG_ZAHL[a.rang] ? b : a)) : null;
  const naechsterDef = raenge.find((r) => !(r.rang in zeiten) && (!hoechster || RANG_ZAHL[r.rang] > RANG_ZAHL[hoechster.rang])) || null;
  const naechster = naechsterDef ? { rang: naechsterDef.rang, text: fortschritt[naechsterDef.rang]?.text ?? "", kurz: fortschritt[naechsterDef.rang]?.kurz ?? "" } : null;
  const luecken = hoechster ? raenge.filter((r) => !(r.rang in zeiten) && RANG_ZAHL[r.rang] < RANG_ZAHL[hoechster.rang]).map((r) => fortschritt[r.rang]?.text).filter(Boolean) : [];
  const zeit = erreicht.map((r) => r.zeit).filter(Boolean).sort().at(-1) || "";
  const datumFehlt = !!hoechster && !hoechster.zeit;
  const rangText = (r) => `${RANG_NAME[r.rang]}${r.name ? ` „${r.name}“` : ""}`;
  const unter = hoechster ? `${RANG_NAME[hoechster.rang]}${hoechster.zeit ? " " + datumKurz(hoechster.zeit) : ""}${datumFehlt ? " · Datum folgt" : ""}`
    : naechster?.kurz || (naechster ? RANG_NAME[naechster.rang] : "");
  const zeilen = [];
  if (hoechster) zeilen.push(hoechster.zeit ? `${rangText(hoechster)} seit ${datumVoll(hoechster.zeit)}` : `${rangText(hoechster)} · ${ohneDatum}`);
  for (const t of luecken) zeilen.push(`Noch offen: ${t}`);
  if (naechster?.text) zeilen.push(naechster.text);
  const link = naechster && def.link && daten.linkText ? { text: daten.linkText, href: def.link } : null;
  return {
    ...def, raenge: raenge.map(({ rang, name }) => ({ rang, name })),
    rang: hoechster?.rang ?? null, rangName: hoechster?.name ?? null, zeit, datumFehlt,
    erreicht, naechster, luecken, unter, blase: { titel: def.titel, zeilen, link },
  };
}
const GR = {
  gesang: { id: "gesang", titel: "Gesang", link: "gesang/", linkText: "Zum Gesangstrainer" },
  lagen: { id: "lagen", titel: "Lagentrainer", link: "lagen/", linkText: "Zum Lagentrainer" },
  stimmen: { id: "stimmen", titel: "Stimmgerät", link: "stimmen/", linkText: "Zum Stimmgerät" },
};

/** Gesang: „Sequenzen“ (Bronze Anfänger, Silber Fortgeschritten, Gold Hobbychor) und „Stimmlage“ (nur Gold). Sichtbar, sobald es im Gesangstrainer etwas gibt. */
export function gesangMedaillen(ctx) {
  const hat = Object.keys(ctx.punkte).length > 0 || Object.keys(ctx.stand.sequenzen || {}).length > 0 || !!ctx.stimmlage || Object.keys(ctx.stand.erreicht).some((k) => k.startsWith("gesang."));
  if (!hat) return [];
  const f = sequenzFortschritt(ctx.stand.sequenzen), e = ctx.stand.erreicht["gesang.sequenzen"] || {};
  const zeiten = {}, fort = {};
  for (const r of RAENGE) {
    if (e[r]) zeiten[r] = e[r]; else if (f[r][1] > 0 && f[r][0] === f[r][1]) zeiten[r] = "";   // geschafft, aber (noch) ohne Zeitpunkt
    const t = `${RANG_NAME[r]}: ${f[r][0]} von ${f[r][1]} Sequenzen`;
    fort[r] = { text: t, kurz: `${RANG_NAME[r]}: ${f[r][0]} von ${f[r][1]}` };
  }
  const seq = baue({ id: "gesang.sequenzen", bereich: "gesang", gruppe: GR.gesang, untergruppe: null, kurz: "Sequenzen", titel: "Sequenzen", motiv: "🎼", zeichen: "", link: "gesang/?uebung=sequenz" },
    { raenge: RAENGE.map((rang, i) => ({ rang, name: NIVEAUS[i] })), zeiten, fortschritt: fort, linkText: "Zu den Sequenzen" });
  const st = ctx.stand.erreicht["gesang.stimmlage"]?.gold ?? (ctx.stimmlage ? `${ctx.stimmlage.datum}T00:00:00` : null);
  const lage = baue({ id: "gesang.stimmlage", bereich: "gesang", gruppe: GR.gesang, untergruppe: null, kurz: "Stimmlage", titel: "Stimmlage", motiv: "📏", zeichen: "", link: "gesang/?uebung=stimmlage" },
    { raenge: [{ rang: "gold", name: null }], zeiten: st ? { gold: st } : {},
      fortschritt: { gold: { text: "Miss einmal deine Stimmlage (etwa 3 Minuten)", kurz: "noch nicht gemessen" } }, linkText: "Zur Messung" });
  return [seq, lage];
}

const LAGEN_MEDAILLEN = [
  { art: "stamm", kurz: "Griffbrett · Stammtöne", zeichen: "7", raenge: [["bronze", "lage0.stamm", "0. Lage sitzt"], ["silber", "vier.stamm", "Vier Lagen"]] },
  { art: "alle", kurz: "Griffbrett · alle zwölf", zeichen: "12", raenge: [["bronze", "lage0.alle", "0. Lage sitzt"], ["silber", "vier.alle", "Vier Lagen"], ["gold", "brett", "Ganzes Griffbrett"]] },
  { art: "vorzeichen", kurz: "Mit Vorzeichen", zeichen: "♯", raenge: [["silber", "vorzeichen", "Mit Vorzeichen"]] },
];
/** Lagentrainer: je Instrument mit Stand drei Medaillen (E-11). Rang und Datum kommen aus den Abzeichen in `vk.lagen`; ein Rang, den der Stand schon hergibt, aber kein Datum hat, bleibt „Datum folgt“. */
export function lagenMedaillen(ctx) {
  const aus = [];
  for (const { instrument, uke, stand } of ctx.lagen) {
    const stimmung = G.stimmungVon(instrument, uke), name = G.INSTRUMENT_NAMEN[instrument], motiv = instrument === "ukulele" ? "🪕" : "🎸";
    for (const m of LAGEN_MEDAILLEN) {
      const zeiten = {}, fort = {};
      for (const [rang, id, rangName] of m.raenge) {
        const a = G.ABZEICHEN.find((x) => x.id === id), f = G.abzeichenLage(stand, a, stimmung), datum = stand.abzeichen[id];
        if (datum) zeiten[rang] = `${datum}T00:00:00`; else if (f.erreicht) zeiten[rang] = "";
        fort[rang] = { text: `${RANG_NAME[rang]} „${rangName}“: ${f.fortschritt}`, kurz: `${RANG_NAME[rang]}: ${f.fortschritt}` };
      }
      aus.push(baue({ id: `lagen.${instrument}.${m.art}`, bereich: "lagen", gruppe: GR.lagen, untergruppe: name, instrument, kurz: m.kurz, titel: `${name} · ${m.kurz}`, motiv, zeichen: m.zeichen, link: `lagen/?instrument=${instrument}` },
        { raenge: m.raenge.map(([rang, , n]) => ({ rang, name: n })), zeiten, fortschritt: fort, linkText: "Zum Lagentrainer", ohneDatum: "Datum folgt beim nächsten Lagentraining" }));
    }
  }
  return aus;
}

/** Stimmgerät: je Instrument, das einmal gewählt war, die Medaille „Gestimmt“ (nur Gold). */
export function stimmenMedaillen(ctx) {
  return STIMM_INSTRUMENTE.filter((i) => ctx.stand.stimmen[i.id] || ctx.stand.erreicht[STIMM_ID(i.id)]).map((i) => {
    const gold = ctx.stand.erreicht[STIMM_ID(i.id)]?.gold;
    const zeichen = i.symbol + (i.id === "uke-high" ? "g" : i.id === "uke-low" ? "G" : "");
    return baue({ id: STIMM_ID(i.id), bereich: "stimmen", gruppe: GR.stimmen, untergruppe: null, kurz: `Gestimmt · ${i.name.replace(/ /g, "\u00a0")}`, titel: `Gestimmt · ${i.name}`, motiv: "🎚", zeichen, link: `stimmen/?instrument=${i.id}` },
      { raenge: [{ rang: "gold", name: null }], zeiten: gold ? { gold } : {}, fortschritt: { gold: { text: "Stimme einmal alle Saiten", kurz: "noch nicht gestimmt" } }, linkText: "Zum Stimmgerät" });
  });
}

/** Der Katalog: je Bereich eine Funktion; Stufe 2 trägt die Stücke ein (eine weitere Zeile). Die Reihenfolge ist die der Liste. */
export const KATALOG = [gesangMedaillen, lagenMedaillen, stimmenMedaillen];
/** Alle Medaillen, die für diesen Stand erscheinen (offene eingeschlossen) – `ctx` aus `lies()`. */
export const medaillen = (ctx) => KATALOG.flatMap((f) => f(ctx));

// ---------------------------------------------------------------- Liste und Reihe
/** Medaillen mit Rang. */
export const mitRang = (liste) => liste.filter((m) => m.rang);
/** „n von m“ einer Gruppe: Medaillen mit Rang von allen gezeigten */
export const zaehlen = (liste) => ({ n: mitRang(liste).length, von: liste.length });
/** Für die Reihe auf der Startseite: nur Medaillen mit Rang, die zuletzt gestiegene zuerst (ohne Datum zuletzt, sonst nach dem Katalog). */
export const reihe = (liste) => mitRang(liste).map((m, i) => ({ m, i })).sort((a, b) => b.m.zeit.localeCompare(a.m.zeit) || a.i - b.i).map((x) => x.m);
/**
 * „neu“ (5.1): ein Rang seit dem letzten Blick in die Liste. Ohne letzten Blick ist jeder Rang mit Datum neu; ohne Datum nie. Lagen-Ränge tragen nur ein
 * Datum, darum zählt dort der Tag: erst der Tag nach dem Blick macht sie neu.
 */
export function istNeu(m, gesehen) {
  if (!m.rang || !m.zeit) return false;
  if (!gesehen) return true;
  return m.zeit.endsWith("T00:00:00") ? tag(m.zeit) > tag(gesehen) : m.zeit > gesehen;
}
/** Die Gruppen der Liste in der Reihenfolge des Katalogs: [{ gruppe, medaillen, untergruppen: [{ titel, medaillen }] }] */
export function gruppen(liste) {
  const aus = [];
  for (const m of liste) {
    let g = aus.find((x) => x.gruppe.id === m.gruppe.id);
    if (!g) { g = { gruppe: m.gruppe, medaillen: [], untergruppen: [] }; aus.push(g); }
    g.medaillen.push(m);
    if (m.untergruppe) {
      let u = g.untergruppen.find((x) => x.titel === m.untergruppe);
      if (!u) { u = { titel: m.untergruppe, instrument: m.instrument, medaillen: [] }; g.untergruppen.push(u); }
      u.medaillen.push(m);
    }
  }
  return aus;
}
/** Für Screenreader und `aria-label`: „Sequenzen, Silber Fortgeschritten“ bzw. „… noch offen“ */
export const medailleText = (m) => `${m.titel}, ${m.rang ? RANG_NAME[m.rang] + (m.rangName ? " " + m.rangName : "") : "noch offen"}`;
