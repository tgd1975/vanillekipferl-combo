// Abzeichen für alles Üben (Konzept konzept/erledigt/abzeichen.md): der Katalog, der Rang jeder Medaille und der Fortschritt zum nächsten Rang,
// dazu Lesen und Schreiben von `vk.abzeichen`. Reine Funktionen ohne Browser (Test tests/abzeichen.test.mjs); der Speicher kommt als Parameter
// (wie kurs.js und griffbrett.js), kaputter oder gesperrter Speicher wird still ersetzt. Das Zeichnen der Medaille steht in medaille.js.
//
// Stufe 1: Gesang (Sequenzen, Stimmlage), Lagentrainer (je Instrument drei Medaillen), Stimmgerät (je Instrument Gold).
// Stufe 2: die Stücke – je Stück und Stimme zwei Medaillen, in der Reihenfolge des Lernpfads: erst „langsam“ (`langsam.<stück>.<stimme>`, 🐢: Bronze „Alle Teile“, Silber „Ganzes Stück“,
// Gold „Sitzt sicher“), dann „im Tempo“ (`stueck.<stück>.<stimme>`: Bronze „Alle Teile“, Silber „Ganzes Stück“, Gold „Auftrittsreif“) – unabhängig voneinander –, dazu „Lied gesungen“ je
// Gesangsstimme und „Zweite Stimme“ je Stück (zählt nur die Tempo-Medaillen). Titel, Stimmen und Motive kommen aus der Liederliste (`songs/index.json`, öffentlich), der Stand der Übungsseite aus `vk.kurs.*`.
// Ein Lagenstück (alle Stimmen `lage<n>`, kurs.js) hat seit 2026-12-28 einen gemeinsamen Lernpfad und darum je Tempo eine Medaille statt
// vier (`stueck.<stück>.lagen`, `langsam.<stück>.lagen`): die Lagen zählen wie Teile – Bronze alle Lagen geschafft, Silber jede mit Mikrofon
// mindestens 80 %, Gold jede mindestens 95 %. Die Medaillen je Lage aus der Zeit davor bleiben im Speicher und werden nicht mehr gezeigt.
// Seit 2026-12-27 sind die Tempi je Stück einstellbar (tempi.js, `vk.tempi.*`): eine Medaille je eingestelltem Tempo, dazwischen `mittel1.…` bis `mittel3.…` (🚶, Ränge wie bei
// „langsam“). Errungene Ränge bleiben sichtbar, auch wenn das Tempo nicht mehr eingestellt ist.
// Notenlesetrainer (Konzept notenlesen.md, Stufe 4): je Set eine Medaille `lesen.<schlüssel>.<vorzeichen>.<bereich>` – die erste Kennung mit vier Teilen; Rang und Datum
// stehen hier in `erreicht`, der Fortschritt kommt aus `vk.lesen` (beste Runde, bestes Tempo), die Ränge aus Stufe 1 bis 3 werden mit ihrem Datum nachgetragen.
//
// Speicher `vk.abzeichen`:
//   { v: 1,
//     erreicht:  { "gesang.sequenzen": { bronze: "2026-12-21T18:03:12", … }, … },   // Rang → Zeitpunkt (Datum und Uhrzeit, lokal)
//     sequenzen: { "ganzton": "2026-12-21T18:03:12", … },                          // die Sequenzen, die einmal zählten (≥ 80 Punkte, normal oder streng)
//     stimmen:   { "gitarre": "2026-12-21T18:03:12", … },                          // die Instrumente, die im Stimmgerät einmal gewählt waren (Leitlinie 6)
//     lieder:    { "stille-nacht.sopran": 87, … },                                 // bester Wert (Punkte), der als „Lied gesungen“ zählte (ganzes Lied, Genauigkeit normal oder streng)
//     gesehen:   "2026-12-22T18:03:00" }                                           // letzter Blick in die Liste (für „neu“)
// Die Ränge des Lagentrainers stehen nicht hier: ihr Datum trägt weiter `vk.lagen` (7.1). Der Fortschritt wird nie gespeichert, sondern
// bei jedem Öffnen gerechnet – bis auf `sequenzen`: Konzept 4.2/E-10 verlangt „geprüft im Moment der Kritik mit der aktuellen Einstellung“, das
// geht aus den Bestwerten (die auch „locker“ enthalten) nicht zurück. Alte Bestwerte werden einmal übernommen („zählen, wie sie sind“, 7.3).

import { SEQUENZEN } from "./tonziel.js?v=40144484";
import { punkteLesen } from "./kritik.js?v=40144484";
import { messungLesen, STIMMLAGE_KEY } from "./stimmlage.js?v=40144484";
import { STIMM_INSTRUMENTE } from "./stimmgeraet.js?v=40144484";
import { sterne } from "./bewertung.js?v=40144484";
import { TEILE_STAND, LAGEN_PFAD, lagenVon, stand as kursStand } from "./kurs.js?v=40144484";
import * as TP from "./tempi.js?v=40144484";
import * as G from "./griffbrett.js?v=40144484";
import * as N from "./notenlesen.js?v=40144484";

export const KEY = "vk.abzeichen";
export const PUNKTE_KEY = "vk.gesang.punkte";
export const RAENGE = ["bronze", "silber", "gold"];
export const RANG_NAME = { bronze: "Bronze", silber: "Silber", gold: "Gold" };
export const RANG_ZAHL = { bronze: 1, silber: 2, gold: 3 };
export const SEQ_GRENZE = 80;   // Punkte, ab denen eine Sequenz zählt (E-12; Startwert)
export const SEQ_GENAU = ["normal", "streng"];   // Genauigkeit, die zählt (E-10)
export const LIED_GRENZE = { bronze: 60, silber: 80, gold: 95 };   // Punkte „Lied gesungen“ (E-12; Startwerte)
export const STUECK_PROZENT = { silber: 80, gold: 95 };            // Gesamtwert (Rhythmus und Töne) „Ganzes Stück“, langsam wie im Tempo (★★ und ★★★ der Übungsseite; Test gleicht mit `sterne` ab)
export const KURS_KEY = "vk.kurs.";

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
const punkteAus = (o) => { const a = {}; if (istObjekt(o)) for (const [k, p] of Object.entries(o)) if (ID.test(k) && Number.isFinite(p) && p >= 0 && p <= 100) a[k] = Math.round(p); return a; };
/** Der Stand, geprüft: nur wohlgeformte Einträge bleiben. `sequenzen` und `lieder` sind `null`, solange die Bestwerte noch nicht übernommen wurden. */
export function leseStand(speicher) {
  const o = rohstand(speicher), erreicht = {};
  if (istObjekt(o.erreicht)) for (const [id, r] of Object.entries(o.erreicht)) {
    if (!ID.test(id) || !istObjekt(r)) continue;
    const ok = Object.fromEntries(Object.entries(r).filter(([rang, z]) => RAENGE.includes(rang) && ZEIT.test(z)));
    if (Object.keys(ok).length) erreicht[id] = ok;
  }
  return { v: 1, erreicht, sequenzen: istObjekt(o.sequenzen) ? zeitenAus(o.sequenzen) : null, lieder: istObjekt(o.lieder) ? punkteAus(o.lieder) : null, stimmen: zeitenAus(o.stimmen), gesehen: ZEIT.test(o.gesehen) ? o.gesehen : null };
}
/** Geschrieben wird der ganze Stand samt allem Unbekannten, nie ein Teil davon. */
export function schreibeStand(speicher, st) {
  const aus = { ...rohstand(speicher), v: 1, erreicht: st.erreicht, stimmen: st.stimmen };
  if (st.sequenzen) aus.sequenzen = st.sequenzen; else delete aus.sequenzen;
  if (st.lieder) aus.lieder = st.lieder; else delete aus.lieder;
  if (st.gesehen) aus.gesehen = st.gesehen; else delete aus.gesehen;
  try { speicher.setItem(KEY, JSON.stringify(aus)); return true; } catch { return false; }
}
const text = (speicher, key) => { try { return speicher.getItem(key); } catch { return null; } };

/** Die Stücke aus der Liederliste (`{ stuecke: [...] }` oder die Reihe selbst), bereinigt: nur Einträge mit Kennung und Stimmen. */
export function stueckeVon(liste) {
  const reihe = Array.isArray(liste) ? liste : liste && Array.isArray(liste.stuecke) ? liste.stuecke : [];
  const aus = [];
  for (const s of reihe) {
    if (!istObjekt(s) || typeof s.id !== "string" || !ID.test(s.id) || !Array.isArray(s.parts)) continue;
    const parts = s.parts.filter((p) => istObjekt(p) && typeof p.id === "string" && ID.test(p.id));
    aus.push({ id: s.id, title: String(s.title || s.id), kurztitel: String(s.kurztitel || s.title || s.id), year: Number.isInteger(s.year) ? s.year : 0,
      motiv: [s.abzeichen, s.motiv].find((m) => typeof m === "string" && m) || "🎵", parts: zuPfad(parts.map((p) => ({   // ohne Motiv (geschütztes Stück, bis die Action das Feld nachträgt): 🎵
        id: p.id, name: String(p.name || p.id), kind: String(p.kind || ""), icon: String(p.tile?.icon ?? p.icon ?? "🎵"), titel: String(p.tile?.title ?? p.titel ?? p.name ?? p.id), sub: String(p.tile?.sub ?? p.sub ?? ""),
        ...(Array.isArray(p.lagen) ? { lagen: p.lagen } : {}) }))) });
  }
  return aus;
}
// Ein Lagenstück erscheint mit einer Stimme: dem gemeinsamen Lernpfad („Gitarre, 0. Lage“ … -> „Gitarre“). Schon zusammengefasste bleiben so.
function zuPfad(parts) {
  const lagen = lagenVon(parts);
  if (!lagen) return parts;
  const name = parts[0].name.split(",")[0];
  return [{ id: LAGEN_PFAD, name, kind: parts[0].kind, icon: parts[0].icon, titel: name, sub: "", lagen }];
}
/** Der Stand der Übungsseite für eine Stimme (`vk.kurs.<stück>.<stimme>`): null, wenn es keinen gibt (die Stimme wurde nie geöffnet). Wie `stand()` in kurs.js
 *  gelten Ergebnisse der Teile nur bei aktuellem `TEILE_STAND`; `nTeile` (Zahl der Teile, trägt die Übungsseite ein; 0: keine Teil-Schritte) ebenso. */
export function kursLesen(speicher, stueck, stimme, lagen = null) {
  let o;
  try {
    // jeder Eintrag für sich: ein kaputter einer Lage nimmt die anderen nicht mit
    const roh = (id) => { try { return JSON.parse(speicher.getItem(`${KURS_KEY}${stueck}.${id}`)); } catch { return null; } };
    if (!lagen) o = roh(stimme);
    // gemeinsamer Pfad eines Lagenstücks: samt dem, was noch unter den Schlüsseln der Lagen liegt; ohne jeden Eintrag gibt es keinen Stand
    else if ([LAGEN_PFAD, ...lagen.map((l) => `lage${l}`)].some((id) => istObjekt(roh(id))))
      o = kursStand({ id: stueck, parts: lagen.map((l) => ({ id: `lage${l}` })) }, { id: LAGEN_PFAD }, speicher);
  } catch { return null; }
  if (!istObjekt(o)) return null;
  const aktuell = o.teile === TEILE_STAND, schritte = {};
  if (istObjekt(o.schritte)) for (const [id, r] of Object.entries(o.schritte)) {
    if (!istObjekt(r) || (!aktuell && /^teil\d+-/.test(id))) continue;
    schritte[id] = { geuebt: r.geuebt === true, mitMikro: r.mitMikro === true, best: Number.isFinite(r.best) ? r.best : 0 };
  }
  return { schritte, nTeile: aktuell && Number.isInteger(o.nTeile) && o.nTeile >= 0 && o.nTeile < 100 ? o.nTeile : null };
}

/** Alles, was die Medaillen brauchen, aus dem Speicher des Geräts: `vk.abzeichen`, die Bestwerte, die Stimmlage, der Stand je Instrument im Lagentrainer und –
 *  mit der Liederliste – der Stand der Übungsseite je Stimme (`kurs`: { "<stück>.<stimme>": { schritte, nTeile } }). */
export function lies(speicher, stand = leseStand(speicher), liste = []) {
  let uke = "hoch";
  try { uke = G.leseEinstellung(speicher).uke; } catch { /* Vorgabe */ }
  const lagen = [];
  for (const instrument of G.INSTRUMENTE) {
    const st = G.leseStand(speicher, instrument);
    if (Object.keys(st.stellen).length || Object.keys(st.beste).length || Object.keys(st.blitz).length || Object.keys(st.abzeichen).length)
      lagen.push({ instrument, uke, stand: st });
  }
  // `tempi`: wie viele Tempi für das Stück eingestellt sind – nur, wenn es nicht die Vorgabe (zwei) ist
  const stuecke = stueckeVon(liste).map((s) => { const n = TP.anzahl(s.id, speicher); return n === 2 ? s : { ...s, tempi: n }; }), kurs = {};
  for (const s of stuecke) for (const p of s.parts) { const k = kursLesen(speicher, s.id, p.id, p.lagen); if (k) kurs[`${s.id}.${p.id}`] = k; }
  return { stand, punkte: punkteLesen(text(speicher, PUNKTE_KEY)), stimmlage: messungLesen(text(speicher, STIMMLAGE_KEY)), lagen, stuecke, kurs, lesen: N.leseStand(speicher) };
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

// Die Lieder aus den Bestwerten (ganzes Lied; alte Stände zählen, wie sie sind), Schlüssel „<stück>.<stimme>“
const LIED_KEY = /^lied:([a-z0-9-]+):([a-z0-9-]+):ganz$/;
const liedPunkteAusBestwerten = (punkte) => { const aus = {}; for (const [k, p] of Object.entries(punkte)) { const m = LIED_KEY.exec(k); if (m) aus[`${m[1]}.${m[2]}`] = p; } return aus; };
function uebernehmenLieder(st, punkte) {
  if (st.lieder || !Object.keys(punkte).some((k) => LIED_KEY.test(k))) return false;
  st.lieder = liedPunkteAusBestwerten(punkte);
  return true;
}

// ---------------------------------------------------------------- Titel und Meldungen (statisch: was ein Rang heißt)
const STIMM_ID = (id) => `stimmen.${id}`;
const stimmInstrument = (id) => STIMM_INSTRUMENTE.find((x) => x.id === id) || null;
export const STUECK_RANG_NAME = { bronze: "Alle Teile", silber: "Ganzes Stück", gold: "Auftrittsreif" };
export const LANGSAM_RANG_NAME = { bronze: "Alle Teile", silber: "Ganzes Stück", gold: "Sitzt sicher" };   // „Auftrittsreif“ bleibt dem Tempo vorbehalten
export const LAGEN_RANG_NAME = { bronze: "Alle Lagen", silber: "Jede Lage sitzt", gold: "Auftrittsreif" };   // Lagenstücke: die Lagen statt der Teile
export const LAGEN_LANGSAM_RANG_NAME = { ...LAGEN_RANG_NAME, gold: "Sitzt sicher" };
/** Name des Stücks in Titeln: der Kurztitel; kommt er in zwei Jahren vor, steht das Jahr dahinter. */
export function stueckName(s, alle) {
  return alle.filter((x) => x.kurztitel === s.kurztitel).length > 1 ? `${s.kurztitel} (${s.year})` : s.kurztitel;
}
/** Name der Stimme in Titeln: der Kacheltitel („Sopran“); haben zwei Stimmen des Stücks denselben, unterscheidet der Untertitel („Ukulele · hohes g“). */
export function stimmeName(s, p) {
  return s.parts.filter((q) => q.titel === p.titel).length > 1 && p.sub ? `${p.titel} · ${p.sub}` : p.titel;
}
/** Welche Stimme und welches Stück zu einer Kennung `<art>.<stück>.<stimme>` gehören (aus der Liederliste), sonst null. */
function stimmeZu(id, art, stuecke) {
  const teile = id.split(".");
  if (teile.length !== 3) return null;   // Kennungen dieser Art haben drei Teile; die des Notenlesetrainers vier (`rangDef`)
  const [a, sid, pid] = teile;
  if (a !== art || !pid) return null;
  const s = stuecke.find((x) => x.id === sid);
  if (!s) return null;
  if (pid === "zweite") return art === "stueck" ? { s, p: null } : null;
  const p = s.parts.find((x) => x.id === pid);
  return p ? { s, p } : null;
}
/** Titel einer Medaille des Notenlesetrainers: „Notenlesen · Kreuz · Kernoktave“, im Bassschlüssel „Notenlesen · Bassschlüssel · Kreuz · Kernoktave“ */
export const lesenTitel = (satz) => `Notenlesen · ${satz.schluessel === "bass" ? `${N.SCHLUESSEL_NAMEN.bass} · ` : ""}${N.satzName(satz)}`;
/** Name eines Rangs und Titel der Medaille für die Meldung: { titel, name, einzeln } – name ist null bei einer Medaille ohne Namen der Ränge, `einzeln` bei nur einem Rang. */
export function rangDef(id, rang, stuecke = []) {
  if (id === "gesang.sequenzen") return { titel: "Sequenzen", name: NIVEAUS[RAENGE.indexOf(rang)] ?? null, einzeln: false };
  if (id === "gesang.stimmlage") return { titel: "Stimmlage", name: null, einzeln: true };
  if (id.startsWith("stimmen.") && stimmInstrument(id.slice(8))) return { titel: "Gestimmt", name: null, einzeln: true };
  const lesen = N.medailleSatz(id);   // vier Teile: lesen.violin.kreuz.kern
  if (lesen) return { titel: lesenTitel(lesen), name: null, einzeln: true };
  for (const art of TP.ARTEN.slice(0, -1)) {   // „langsam“ und die mittleren Tempi
    const ls = stimmeZu(id, art, stuecke);
    if (ls) return { titel: `${stimmeName(ls.s, ls.p)} · ${stueckName(ls.s, stuecke)} · ${TP.artName(art, ls.s.tempi ?? 2)}`, name: (ls.p.lagen ? LAGEN_LANGSAM_RANG_NAME : LANGSAM_RANG_NAME)[rang] ?? null, einzeln: false };
  }
  const sp = stimmeZu(id, "stueck", stuecke);
  if (sp) return sp.p ? { titel: `${stimmeName(sp.s, sp.p)} · ${stueckName(sp.s, stuecke)}`, name: (sp.p.lagen ? LAGEN_RANG_NAME : STUECK_RANG_NAME)[rang] ?? null, einzeln: false }
    : { titel: `Zweite Stimme · ${stueckName(sp.s, stuecke)}`, name: null, einzeln: true };
  const lied = stimmeZu(id, "lied", stuecke);
  if (lied) return { titel: `Lied gesungen · ${stimmeName(lied.s, lied.p)} · ${stueckName(lied.s, stuecke)}`, name: null, einzeln: false };
  return null;
}
/** Die Meldung nach einem neuen Rang, ein Satz: „🏅 Sequenzen ist jetzt Bronze: Anfänger“, „🏅 Neues Abzeichen: Stimmlage – Gold“, „🏅 Sopran · Stille Nacht ist jetzt Silber: Ganzes Stück“ */
export function meldungText(id, rang, stuecke = []) {
  const d = rangDef(id, rang, stuecke);
  if (!d) return "";
  if (d.name) return `🏅 ${d.titel} ist jetzt ${RANG_NAME[rang]}: ${d.name}`;
  return d.einzeln ? `🏅 Neues Abzeichen: ${d.titel} – ${RANG_NAME[rang]}` : `🏅 ${d.titel} ist jetzt ${RANG_NAME[rang]}`;
}
/** Die Meldungen zu den neuen Rängen: je Medaille nur der höchste (Silber bringt Bronze mit, E-3 – gemeldet wird Silber). `stuecke`: Liederliste (`stueckeVon`) für die Titel der Stücke. */
export function meldungen(neu, stuecke = []) {
  const hoch = new Map();
  for (const n of neu || []) if (!hoch.has(n.id) || RANG_ZAHL[n.rang] > RANG_ZAHL[hoch.get(n.id)]) hoch.set(n.id, n.rang);
  return [...hoch].map(([id, rang]) => meldungText(id, rang, stuecke)).filter(Boolean);
}

/** Der Text einer Meldung, die über mehrere Ereignisse stehen bleibt (Stimmgerät, Übungsseite: jedes Ereignis prüft erneut, nur das erste bringt etwas Neues):
 *  ohne neue Ränge bleibt der bisherige Text, sonst die Meldung; zum Leeren (Instrumentwechsel, anderer Schritt) `""` setzen. */
export function meldungBehalten(bisher, neu, stuecke = []) {
  return meldungen(neu, stuecke).join(" · ") || bisher || "";
}

// ---------------------------------------------------------------- Ereignisse: Rang vergeben (schreibt `vk.abzeichen`)
function vergib(st, id, rang, z) {
  st.erreicht[id] = { ...(st.erreicht[id] || {}) };
  if (st.erreicht[id][rang]) return false;
  st.erreicht[id][rang] = z;
  return true;
}
// Medaille eines Lagenstücks: hatten alle Medaillen je Lage (bis 2026-12-28) den Rang schon, behält er seinen Zeitpunkt – den jüngsten
function frueherSeit(st, m, rang) {
  const zeiten = (m.frueher || []).map((id) => st.erreicht[id]?.[rang]);
  return zeiten.length && zeiten.every(Boolean) ? zeiten.sort().at(-1) : null;
}
// Aus dem Stand die Ränge eintragen, die noch fehlen: Sequenzen, Stimmlage, Stücke, Lieder und die Ränge des Notenlesetrainers. → die neuen [{ id, rang }]
function eintragen(st, ctx, z) {
  const neu = [], f = sequenzFortschritt(st.sequenzen);
  for (const r of RAENGE) if (f[r][1] > 0 && f[r][0] === f[r][1] && vergib(st, "gesang.sequenzen", r, z)) neu.push({ id: "gesang.sequenzen", rang: r });
  if (ctx.stimmlage && vergib(st, "gesang.stimmlage", "gold", `${ctx.stimmlage.datum}T00:00:00`)) neu.push({ id: "gesang.stimmlage", rang: "gold" });   // nachträglich: das Datum der Messung
  // Stücke und Lieder: was der Stand hergibt, aber noch kein Datum hat (zeit ""), bekommt jetzt seines; höher schließt niedriger ein (E-3), darum steht Bronze vor Silber vor Gold
  for (const m of [...stueckMedaillen(ctx, true), ...stueckMedaillen(ctx, false)])
    for (const e of m.erreicht) if (!e.zeit && vergib(st, m.id, e.rang, frueherSeit(st, m, e.rang) || z)) neu.push({ id: m.id, rang: e.rang });
  neu.push(...lesenNachtragen(st, ctx.lesen));
  return neu;
}
/**
 * Beim Öffnen einer Seite (Startseite, Liste, Gesangstrainer, Übungsseite) und nach jedem Ereignis der Übungsseite: was der vorhandene Stand schon hergibt (7.3), mit dem
 * Zeitpunkt des Erkennens eintragen – Sequenzen und Lieder aus den Bestwerten (einmal), Stimmlage aus der gemerkten Messung, Stücke aus `vk.kurs.*`. `liste`: die
 * Liederliste (ohne sie gibt es keine Medaillen für Stücke). Schreibt nur, wenn sich etwas ändert. → { neu: [{ id, rang }], ctx } mit dem Stand danach
 */
export function abgleichen(speicher, jetzt = new Date(), liste = []) {
  const st = leseStand(speicher), ctx = lies(speicher, st, liste), z = zeitIso(jetzt);
  const a = uebernehmen(st, ctx.punkte, z), l = uebernehmenLieder(st, ctx.punkte), neu = eintragen(st, ctx, z);
  if (a || l || neu.length) schreibeStand(speicher, st);
  return { neu, ctx };
}
/**
 * Im Gesangstrainer nach einer Sequenz mit Punkten – **vor** dem Schreiben des Bestwerts (sonst läge der neue Wert schon bei den alten, und eine
 * Runde mit „locker“ zählte beim Übernehmen mit). Zählt die Sequenz (≥ 80 Punkte, Genauigkeit normal oder streng, in jeder Lage), steht sie im Stand;
 * hat das einen Rang gegeben, kommt er zurück. → die neuen [{ id, rang }]
 */
export function sequenzGesungen(speicher, { seq, punkte, genau }, jetzt = new Date(), liste = []) {
  const st = leseStand(speicher), z = zeitIso(jetzt), ctx = lies(speicher, st, liste);
  if (!st.sequenzen) st.sequenzen = sequenzenAusPunkten(ctx.punkte, z);   // auch ohne alte Bestwerte: ab jetzt zählt, was hier geprüft wird
  if (SEQ_IDS.has(seq) && punkte >= SEQ_GRENZE && SEQ_GENAU.includes(genau) && !st.sequenzen[seq]) st.sequenzen[seq] = z;
  const neu = eintragen(st, ctx, z);
  schreibeStand(speicher, st);
  return neu;
}
/**
 * Im Gesangstrainer nach einem Lied mit Punkten – wie bei den Sequenzen **vor** dem Schreiben des Bestwerts. Zählt der Durchgang (ganzes Lied, Genauigkeit normal oder streng),
 * merkt sich der Stand den besten zählenden Wert; Bronze ab 60, Silber ab 80, Gold ab 95 Punkten (E-12), höher schließt niedriger ein. → die neuen [{ id, rang }]
 * `ereignis`: { stueck, stimme, punkte, genau, teil } (`teil` "ganz" für das ganze Lied); `liste`: die Liederliste.
 */
export function liedGesungen(speicher, { stueck, stimme, punkte, genau, teil = "ganz" } = {}, liste = [], jetzt = new Date()) {
  const st = leseStand(speicher), z = zeitIso(jetzt), ctx = lies(speicher, st, liste);
  uebernehmen(st, ctx.punkte, z);   // die alten Bestwerte der Sequenzen, falls noch nicht geschehen
  if (!st.lieder) st.lieder = liedPunkteAusBestwerten(ctx.punkte);   // auch ohne alte Bestwerte: ab jetzt zählt, was hier geprüft wird
  const key = `${stueck}.${stimme}`;
  if (teil === "ganz" && ID.test(key) && Number.isFinite(punkte) && SEQ_GENAU.includes(genau) && punkte > (st.lieder[key] ?? -1)) st.lieder[key] = Math.min(100, Math.round(punkte));
  const neu = eintragen(st, ctx, z);
  schreibeStand(speicher, st);
  return neu;
}
/** Die Messung der Stimmlage ist vollständig durchgelaufen (`vk.gesang.stimmlage` ist geschrieben): Gold, mit dem Zeitpunkt jetzt. → die neuen [{ id, rang }] */
export function stimmlageGemessen(speicher, jetzt = new Date()) {
  const st = leseStand(speicher), neu = [];
  if (vergib(st, "gesang.stimmlage", "gold", zeitIso(jetzt))) { neu.push({ id: "gesang.stimmlage", rang: "gold" }); schreibeStand(speicher, st); }
  return neu;
}
/**
 * Ränge, die `vk.lesen` hat (Stufe 1 bis 3 des Notenlesetrainers, dort mit Datum und Uhrzeit), aber `vk.abzeichen` noch nicht, mit ihrem Datum eintragen (Nachträgliches, 7.3).
 * Was schon drinsteht, bleibt wie es ist; nie wird ein Rang entfernt oder ein Datum überschrieben. → die neuen [{ id, rang }]
 */
function lesenNachtragen(st, lesen) {
  const neu = [];
  if (lesen) for (const satz of N.alleSaetzeBeider()) {
    const id = N.medailleId(satz), raenge = lesen.saetze[N.satzKey(satz)]?.raenge || {};
    for (const r of RAENGE) if (ZEIT.test(raenge[r]) && vergib(st, id, r, raenge[r])) neu.push({ id, rang: r });
  }
  return neu;
}
/**
 * Der Notenlesetrainer beim Öffnen: die Ränge aus `vk.lesen` nachtragen (mit ihrem Datum) und den Stand liefern, in dem die Ränge beider Seiten stehen – daraus öffnen sich die Bereiche
 * (3.5: ab Stufe 4 führt `vk.abzeichen`). Ein Rang geht nie verloren, auch wenn `vk.lesen` fehlt. Schreibt nur, wenn etwas nachzutragen war.
 */
export function lesenOeffnen(speicher) {
  const st = leseStand(speicher), eigener = N.leseStand(speicher);
  if (lesenNachtragen(st, eigener).length) schreibeStand(speicher, st);
  return N.mitMedaillen(eigener, st.erreicht);
}
/**
 * Am Ende einer Lernrunde im Notenlesetrainer: der Rang der Runde (`rang` – bronze, silber, gold oder null) geht mit allen niedrigeren in die Medaille des Sets ein (höher schließt niedriger ein,
 * E-3); schlechter als bisher ändert nichts. `ereignis`: { vorzeichen, bereich, schluessel (nur „bass“), rang }. Die abgebrochene Runde und die Challenge kommen nie hierher. → die neuen [{ id, rang }]
 */
export function lesenGespielt(speicher, { vorzeichen, bereich, schluessel, rang } = {}, jetzt = new Date()) {
  const satz = N.mitSchluessel({ vorzeichen, bereich }, schluessel), id = N.medailleId(satz), stufe = RAENGE.indexOf(rang);
  if (!N.medailleSatz(id) || stufe < 0) return [];
  const st = leseStand(speicher), z = zeitIso(jetzt), neu = [];
  for (let i = 0; i <= stufe; i++) if (vergib(st, id, RAENGE[i], z)) neu.push({ id, rang: RAENGE[i] });
  if (neu.length) schreibeStand(speicher, st);
  return neu;
}
/** Was die Medaillen des Notenlesetrainers brauchen, aus dem Gerät: `vk.abzeichen` und der Stand des Trainers (`lesen`: ein Stand aus `leseStand` des Trainers, oder – ohne – aus dem Speicher). */
export const lesenKontext = (speicher, lesen = N.leseStand(speicher)) => ({ stand: leseStand(speicher), lesen });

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
  lesen: { id: "lesen", titel: "Notenlesetrainer", link: "lesen/", linkText: "Zum Notenlesetrainer" },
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

// ---------------------------------------------------------------- Notenlesetrainer (Konzept notenlesen.md 6): eine Medaille je Set
/**
 * Alle 16 Sets eines Schlüssels (`schluessel`, Vorgabe Violinschlüssel) mit ihrer Medaille: [{ satz, offen, challenge, m }]. Rang und Datum aus `vk.abzeichen` (führt) und – was dort noch fehlt – aus `vk.lesen`;
 * der Fortschritt je Rang aus dem Stand des Trainers (beste Runde, bestes Tempo), Bronze 60 %, Silber 80 %, Gold 95 % und Tempo 75 (E-8). `offen`: die Lernrunde des Sets ist offen
 * (Bronze im Bereich davor öffnet den nächsten, 3.5). Das Zeichen unten rechts: Vorzeichen und Bereich (E-17). `unter` heißt „offen“, solange es keinen Rang gibt (das Raster ist schmal).
 */
export function lesenAlle(ctx, schluessel = "violin") {
  const stand = N.mitMedaillen(ctx.lesen || N.leerStand(), ctx.stand.erreicht);
  const link = schluessel === "bass" ? "lesen/?schluessel=bass" : "lesen/?schluessel=violin";
  return N.alleSaetze(schluessel).sort((a, b) => N.VORZEICHEN.indexOf(a.vorzeichen) - N.VORZEICHEN.indexOf(b.vorzeichen) || N.BEREICHE.indexOf(a.bereich) - N.BEREICHE.indexOf(b.bereich)).map((satz) => {
    const s = N.satzStand(stand, satz), id = N.medailleId(satz), zeiten = { ...s.raenge }, fort = {};
    for (const r of RAENGE) { const t = N.fortschrittFuer(stand, satz, r); fort[r] = { text: t, kurz: t }; }
    const m = baue({ id, bereich: "lesen", gruppe: GR.lesen, untergruppe: N.SCHLUESSEL_NAMEN[schluessel], satz, schluessel, kurz: N.satzKurz(satz), titel: lesenTitel(satz), motiv: "👀",
      zeichen: N.medailleZeichen(satz), link }, { raenge: RAENGE.map((rang) => ({ rang, name: null })), zeiten, fortschritt: fort, linkText: "Zum Notenlesetrainer" });
    return { satz, offen: N.offen(stand, satz), challenge: s.challenge || null, m: m.rang ? m : { ...m, unter: "offen" } };
  });
}
/**
 * Die Medaillen für die Liste und die Startseite, erst die des Violin-, dann die des Bassschlüssels: nur Sets, die offen sind (Leitlinie 6, E-4: gezeigt wird, was man jetzt üben kann – am Anfang die vier Kernoktaven, mit jedem Bronze eine mehr),
 * und je Schlüssel erst, wenn eine Lernrunde darin zu Ende gespielt ist oder schon ein Rang da ist. Ein Rang bleibt sichtbar, auch wenn der Stand des Trainers fehlt.
 */
export function lesenMedaillen(ctx) {
  const lesen = ctx.lesen || N.leerStand(), erreicht = ctx.stand.erreicht;
  return N.SCHLUESSEL.filter((s) => N.alleSaetze(s).some((satz) => {   // je Schlüssel für sich: erst mit einer Lernrunde oder einem Rang in ihm
    const st = lesen.saetze[N.satzKey(satz)];
    return (st && (st.runden > 0 || Object.keys(st.raenge).length > 0)) || !!erreicht[N.medailleId(satz)];
  })).flatMap((s) => lesenAlle(ctx, s).filter((x) => x.offen || x.m.rang).map((x) => x.m));
}
/** Die Übersicht der Sets im Startbild des Trainers (6.2): Zeilen ohne, Kreuz, B, gemischt, Spalten Kern, + darüber, + darunter, alle drei; je Feld die Medaille, der Bestwert der Challenge und
 *  bei gesperrten Feldern, was sie öffnet. → [{ vorzeichen, felder: [{ satz, offen, challenge, m, sperr }] }] */
export function lesenUebersicht(ctx, schluessel = "violin") {
  const alle = lesenAlle(ctx, schluessel);
  return N.VORZEICHEN.map((vorzeichen) => ({ vorzeichen, felder: alle.filter((x) => x.satz.vorzeichen === vorzeichen).map((x) => ({ ...x, sperr: x.offen ? "" : N.sperrText(x.satz) })) }));
}

// ---------------------------------------------------------------- Stücke (4.1), „Lied gesungen“ (4.2), „Zweite Stimme“ (E-9)
const teilGeschafft = (r) => !!r && (sterne(r.best) >= 2 || (r.geuebt && !r.mitMikro));   // wie `geschafft()` im Lernpfad (kurs.js): ★★ mit Mikrofon oder ohne Mikrofon durchgelaufen
/**
 * Was der Stand der Übungsseite für eine Stimme hergibt (`kursLesen`), je `art` – "tempo", "langsam" oder "mittel1" bis "mittel3", wie die Schritte des Lernpfads heißen:
 * { bronze, silber, gold, teile: [geschafft, alle] | null, best: Bestwert „Das ganze Stück“ in dieser Art mit Mikrofon | null }.
 * Bronze: jeder Teil in dieser Art geschafft – nur das zählt auch ohne Mikrofon (E-2); Silber und Gold brauchen „Das ganze Stück“ in dieser Art mit Mikrofon (★★ / ★★★);
 * höher schließt niedriger ein (E-3). Ohne `nTeile` (die Übungsseite hat sie noch nie eingetragen) ist die Zahl der Teile unbekannt: `teile` ist null.
 * Bei `nTeile` 0 (ein Teil, so lang wie das Stück, kurs.js `einTeil`) zählt „Das ganze Stück“ in dieser Art als der eine Teil.
 */
export function stueckStand(kurs, art = "tempo", lagen = null) {
  if (!kurs) return { bronze: false, silber: false, gold: false, teile: null, best: null };
  if (lagen) {   // Lagenstück: je Lage ein Schritt `lage<n>-<art>`; die Lagen zählen wie Teile, Silber und Gold brauchen jede mit Mikrofon
    const reihe = lagen.map((l) => kurs.schritte[`lage${l}-${art}`]);
    const mitSternen = (n) => reihe.filter((r) => r && r.mitMikro && sterne(r.best) >= n).length;
    const teile = [reihe.filter(teilGeschafft).length, lagen.length], je = [mitSternen(2), mitSternen(3)];
    const silber = je[0] === lagen.length, gold = je[1] === lagen.length;
    return { bronze: silber || gold || teile[0] === teile[1], silber, gold, teile, best: null, je };
  }
  const ganz = kurs.schritte[`ganz-${art}`], best = ganz && ganz.mitMikro ? ganz.best : null;
  const silber = best !== null && sterne(best) >= 2, gold = best !== null && sterne(best) >= 3;
  let teile = null;
  if (Number.isInteger(kurs.nTeile)) {
    const ids = kurs.nTeile === 0 ? [`ganz-${art}`] : Array.from({ length: kurs.nTeile }, (_, i) => `teil${i + 1}-${art}`);
    teile = [ids.filter((id) => teilGeschafft(kurs.schritte[id])).length, ids.length];
  }
  return { bronze: silber || gold || (!!teile && teile[0] === teile[1]), silber, gold, teile, best };
}
/** Höher schließt niedriger ein (E-3): ein Rang ohne die niedrigeren bekommt sie mit dem Zeitpunkt des höheren. */
function schliesseEin(zeiten) {
  let z;
  for (const r of [...RAENGE].reverse()) { if (r in zeiten) z = zeiten[r]; else if (z !== undefined) zeiten[r] = z; }
  return zeiten;
}
// Die Medaillen je Stimme, eine je Tempo, in der Reihenfolge des Lernpfads: vom langsamsten bis „im Tempo“ (`stueck.`, die älteste – ihre Kennung und
// gespeicherten Ränge bleiben). Ohne Einstellung sind es zwei: langsam und im Tempo.
const STUECK_WEGE = TP.ARTEN.map((art) => (art === "tempo" ? { art, kennung: "stueck", namen: STUECK_RANG_NAME, zeichen: null }
  : { art, kennung: art, namen: LANGSAM_RANG_NAME, zeichen: art === "langsam" ? "🐢" : "🚶" }));
const KIND_NAME = { voice: "Gesang", fretted: "Saiten", keys: "Klavier", shaker: "Schüttelei", harmonica: "Mundharmonika" };
const LIED_GENAU = "Genauigkeit „normal“ oder „streng“";
const neuestesJahr = (stuecke) => Math.max(0, ...stuecke.map((s) => s.year));
const gruppeStuecke = (aktuell, jahr) => aktuell ? { id: "stuecke", titel: `Stücke ${jahr}`, link: "./", linkText: "Zu den Stücken" } : { id: "frueher", titel: "Frühere Jahre", link: "./", linkText: "Zu den Stücken" };

/**
 * Stücke: je Stück (des aktuellen Jahres – `aktuell`, sonst der früheren Jahre) die Medaillen der Stimmen, die man auf der Übungsseite geöffnet hat (es gibt einen
 * `vk.kurs`-Stand, Leitlinie 6; je Stimme eine je eingestelltem Tempo, „langsam“ vor „im Tempo“), „Lied gesungen“ je Gesangsstimme, die man schon gesungen hat, und „Zweite Stimme“, sobald zwei Stimmen verschiedener Art geöffnet sind.
 * Reihenfolge im Stück: Stimmen, Lieder, Zweite Stimme.
 */
export function stueckMedaillen(ctx, aktuell = true) {
  const jahr = neuestesJahr(ctx.stuecke), aus = [], gruppe = gruppeStuecke(aktuell, jahr);
  for (const s of ctx.stuecke.filter((x) => (x.year === jahr) === aktuell)) {
    const sName = stueckName(s, ctx.stuecke), erreicht = ctx.stand.erreicht, basis = { bereich: "stuecke", gruppe, untergruppe: sName, stueck: s.id, motiv: s.motiv };
    const stimmen = [];
    for (const p of s.parts) {
      const kurs = ctx.kurs[`${s.id}.${p.id}`], name = stimmeName(s, p);
      const nTempi = s.tempi ?? 2, eingestellt = TP.arten(nTempi);
      for (const weg of STUECK_WEGE) {
        const id = `${weg.kennung}.${s.id}.${p.id}`, imTempo = weg.art === "tempo", wie = TP.artName(weg.art, nTempi);
        const an = eingestellt.includes(weg.art);   // nicht eingestellt: nur, was schon errungen ist
        if (!erreicht[id] && !(an && kurs)) continue;
        const a = stueckStand(an ? kurs : null, weg.art, p.lagen), gespeichert = erreicht[id] || {}, zeiten = {};
        const namen = !p.lagen ? weg.namen : imTempo ? LAGEN_RANG_NAME : LAGEN_LANGSAM_RANG_NAME;
        for (const r of RAENGE) if (gespeichert[r]) zeiten[r] = gespeichert[r]; else if (a[r]) zeiten[r] = "";
        schliesseEin(zeiten);
        const proz = (r) => (a.best !== null
          ? { text: `${RANG_NAME[r]} „${weg.namen[r]}“: bisher ${a.best} %, gebraucht ${STUECK_PROZENT[r]} %`, kurz: `${RANG_NAME[r]}: bisher ${a.best} %` }
          : { text: `${RANG_NAME[r]} „${weg.namen[r]}“: braucht eine Aufnahme mit Mikrofon („Das ganze Stück – ${wie}“)`, kurz: `${RANG_NAME[r]}: Aufnahme nötig` });
        const bronze = !a.teile ? { text: "Teile: Übungsseite einmal öffnen", kurz: "Bronze: Seite öffnen" }
          : kurs.nTeile === 0 ? { text: `Bronze „${weg.namen.bronze}“: „Das ganze Stück – ${wie}“ schaffen, auch ohne Mikrofon`, kurz: "Bronze: ganzes Stück" }
            : { text: `Bronze „${weg.namen.bronze}“: ${a.teile[0]} von ${a.teile[1]} Teilen ${wie}`, kurz: `Bronze: ${a.teile[0]} von ${a.teile[1]}` };
        const lagenFort = () => {
          const n = p.lagen.length, je = (r, k) => ({ text: `${RANG_NAME[r]} „${namen[r]}“: ${a.je?.[k] ?? 0} von ${n} Lagen ${wie} mit Mikrofon auf mindestens ${STUECK_PROZENT[r]} %`, kurz: `${RANG_NAME[r]}: ${a.je?.[k] ?? 0} von ${n} Lagen` });
          return { bronze: a.teile ? { text: `Bronze „${namen.bronze}“: ${a.teile[0]} von ${n} Lagen ${wie}`, kurz: `Bronze: ${a.teile[0]} von ${n}` } : { text: "Lagen: Übungsseite einmal öffnen", kurz: "Bronze: Seite öffnen" },
            silber: je("silber", 0), gold: je("gold", 1) };
        };
        const fort = !an ? {} : p.lagen ? lagenFort() : { bronze, silber: proz("silber"), gold: proz("gold") };
        const m = baue({ ...basis, id, kind: p.kind, kurz: imTempo ? name : `${name} · ${wie}`, titel: `${name} · ${sName}${imTempo ? "" : ` · ${wie}`}`, zeichen: weg.zeichen ?? p.icon,
          link: `viewer/?song=${encodeURIComponent(s.id)}&part=${encodeURIComponent(p.id)}`,
          ...(p.lagen ? { frueher: p.lagen.map((l) => `${weg.kennung}.${s.id}.lage${l}`) } : {}) },
          { raenge: RAENGE.map((rang) => ({ rang, name: namen[rang] })), zeiten, fortschritt: fort, linkText: an ? "Zur Übungsseite" : undefined });
        if (imTempo) stimmen.push(m);   // „Zweite Stimme“ (unten) zählt nur im Tempo
        aus.push(m);
      }
    }
    for (const p of s.parts.filter((x) => x.kind === "voice")) {   // Lied gesungen
      const id = `lied.${s.id}.${p.id}`, key = `${s.id}.${p.id}`, gespeichert = ctx.stand.erreicht[id] || {};
      const best = ctx.stand.lieder ? ctx.stand.lieder[key] ?? null : ctx.punkte[`lied:${s.id}:${p.id}:ganz`] ?? null;   // noch nicht übernommen: alte Bestwerte zählen, wie sie sind
      const gesungen = Object.keys(ctx.punkte).some((k) => k.startsWith(`lied:${s.id}:${p.id}:`)) || best !== null || !!ctx.stand.erreicht[id];
      if (!gesungen) continue;
      const zeiten = {}, fort = {};
      for (const r of RAENGE) {
        if (gespeichert[r]) zeiten[r] = gespeichert[r]; else if (best !== null && best >= LIED_GRENZE[r]) zeiten[r] = "";
        fort[r] = best !== null ? { text: `${RANG_NAME[r]}: bisher ${best} Punkte, gebraucht ${LIED_GRENZE[r]} (${LIED_GENAU})`, kurz: `${RANG_NAME[r]}: bisher ${best} von ${LIED_GRENZE[r]}` }
          : { text: `${RANG_NAME[r]}: das ganze Lied singen, ab ${LIED_GRENZE[r]} Punkten (${LIED_GENAU})`, kurz: `${RANG_NAME[r]}: ab ${LIED_GRENZE[r]} Punkte` };
      }
      schliesseEin(zeiten);
      const name = stimmeName(s, p);
      aus.push(baue({ ...basis, id, kind: p.kind, kurz: `Lied · ${name}`, titel: `Lied gesungen · ${name} · ${sName}`, zeichen: "🎶", link: `gesang/?song=${encodeURIComponent(s.id)}&part=${encodeURIComponent(p.id)}` },
        { raenge: RAENGE.map((rang) => ({ rang, name: null })), zeiten, fortschritt: fort, linkText: "Zum Gesangstrainer" }));
    }
    // Zweite Stimme (E-9): zwei Stimmen verschiedener Art auf Silber
    const arten = new Set(stimmen.filter((m) => m.rang && RANG_ZAHL[m.rang] >= RANG_ZAHL.silber).map((m) => m.kind)), offene = new Set(stimmen.map((m) => m.kind));
    const idZ = `stueck.${s.id}.zweite`, gespZ = erreicht[idZ]?.silber;
    if (gespZ || offene.size >= 2) {
      const n = Math.min(arten.size, 2);
      aus.push(baue({ ...basis, id: idZ, kurz: "Zweite Stimme", titel: `Zweite Stimme · ${sName}`, zeichen: "2", link: `./#${encodeURIComponent(s.id)}` },
        { raenge: [{ rang: "silber", name: null }], zeiten: gespZ ? { silber: gespZ } : arten.size >= 2 ? { silber: "" } : {},
          fortschritt: { silber: { text: `Silber: ${n} von 2 Stimmen verschiedener Art auf Silber „Ganzes Stück“ (${Object.values(KIND_NAME).join(", ")})`, kurz: `Silber: ${n} von 2` } }, linkText: "Zu den Stimmen" }));
    }
  }
  return aus;
}
/** Der Katalog: je Bereich eine Funktion. Die Reihenfolge ist die der Liste: die Stücke des aktuellen Jahres zuerst, die früheren Jahre zuletzt. */
export const stueckeAktuell = (ctx) => stueckMedaillen(ctx, true);
export const stueckeFrueher = (ctx) => stueckMedaillen(ctx, false);
export const KATALOG = [stueckeAktuell, gesangMedaillen, lagenMedaillen, lesenMedaillen, stimmenMedaillen, stueckeFrueher];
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
      if (!u) { u = { titel: m.untergruppe, instrument: m.instrument, stueck: m.stueck, medaillen: [] }; g.untergruppen.push(u); }
      u.medaillen.push(m);
    }
  }
  return aus;
}
/** Für Screenreader und `aria-label`: „Sequenzen, Silber Fortgeschritten“ bzw. „… noch offen“ */
export const medailleText = (m) => `${m.titel}, ${m.rang ? RANG_NAME[m.rang] + (m.rangName ? " " + m.rangName : "") : "noch offen"}`;
