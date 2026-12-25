// Lernpfad: Schritte aus den Teilen des Lieds und den Notenzeilen des Blatts, Sterne und Stand je Gerät.
// Konzept Abschnitt 4.5. Ein Schritt = Voreinstellung der Übungsseite (Bereich, Tempo, Spuren) + Ergebnis.

import { sterne } from "./bewertung.js?v=6a15ee22";
import { bereichAnfang, taktGrenze, taktNr, letzterTakt } from "./uebung.js?v=6a15ee22";

// Was mitklingt, je Voreinstellung: Lautstärken 0…1 für Leitstimme (eigene Stimme), Begleitung, Bass, übrige
// Stimmen, dazu Metronom an/aus. Wer Begleitung oder Bass ist, steht je Stimme als `role` im JSON (lied.toml). Das
// gilt fürs Abspielen und, mit Kopfhörern, fürs Aufnehmen; ohne Kopfhörer klingt beim Aufnehmen nichts mit (viewer.js, lautstaerken), damit das Mikrofon nur den Spieler hört.
export const SPUREN = {
  anhoeren: { leit: 0.9, begleitung: 0.35, bass: 0.35, andere: 0, metro: false },
  langsam:  { leit: 0.6, begleitung: 0.5, bass: 0, andere: 0, metro: false },
  imTempo:  { leit: 0, begleitung: 0.55, bass: 0.6, andere: 0, metro: false },
  zusammen: { leit: 0, begleitung: 0.55, bass: 0.6, andere: 0, metro: false },
  frei:     { leit: 0.45, begleitung: 0.55, bass: 0.6, andere: 0, metro: false },
};

// Kopfhörer: nur wer es im Mikro-Check (Schritt 4) oder in „♫ Spuren“ ausdrücklich angegeben hat, hört beim Aufnehmen
// die Begleitung. Unbekannt (noch kein Mikro-Check, nichts gemerkt) zählt als „ohne“ – sonst hört das Mikrofon die
// Begleitung statt des Spielers (geändert 2026-12-21; vorher zählte unbekannt als „mit“).
export const mitKopfhoerern = (einst) => !!einst && einst.headphones === true;

// Instrumente, die für sich üben (`alone` im JSON): es klingt nur die eigene Stimme (kein Gesang, kein Bass, keine übrigen
// Instrumente). Wo die eigene Stimme schweigt („im Tempo“, auch „Zeile n“), gibt das Metronom den Takt – ebenso in einem
// Stück ohne Begleitung und Bass (`song` angeben), wo sonst gar nichts klänge.
//
// Stück mit Gegenstimme (`duet` im JSON, `gegenstimme = true` in lied.toml, etwa Canon in D mit zwei Gitarren): geübt
// wird mit den anderen Stimmen statt mit der eigenen. Beim Anhören klingen alle; in jedem anderen Schritt und beim
// freien Üben schweigt die eigene Stimme, die übrigen klingen – auch wenn die eigene Stimme sonst für sich übt.
export function spurenFuer(part, name, song) {
  const s = { ...SPUREN[name] };
  if (!part) return s;
  if (song && song.duet) {
    const andere = name === "anhoeren" ? 0.6 : 0.55;
    return { ...s, leit: name === "anhoeren" ? 0.9 : 0, begleitung: andere, bass: andere, andere, metro: false };
  }
  const allein = part.alone === true;
  const ohneTakt = !!song && !song.parts.some((p) => p.id !== part.id && (p.role === "begleitung" || p.role === "bass"));
  if (allein) { s.begleitung = 0; s.bass = 0; s.andere = 0; }
  if ((allein || ohneTakt) && !s.leit) s.metro = true;
  return s;
}

const sameNotes = (a, b, offA, offB) => a.length === b.length &&
  a.every((n, i) => n.m === b[i].m && Math.abs(n.d - b[i].d) < 1e-6 && Math.abs(n.t - offA - (b[i].t - offB)) < 1e-6);

// Verweise auf zusammengelegte Teile (siehe schritte): keine Schritte, haben keine Kennung und keinen eigenen Stand. Sie üben
// den gemeinsamen Schritt `ziel` an ihrer Stelle im Stück.
const takte = (s) => `T${s.von}–${s.bis}`;
const spanne = (v) => takte({ von: v.stellen[0].von, bis: v.stellen.at(-1).bis });
// Zeile der Schrittliste: „T49–53: dieselben Noten wie Teil 2 (T5–9)“
export const verweisText = (v) => `${spanne(v)}: dieselben Noten wie Teil ${v.nr} (${takte(v)})`;
// Hinweis im Schritt nach der übersprungenen Stelle
export function davorText(davor = []) {
  if (davor.length === 1) return `${spanne(davor[0])} davor: dieselben Noten wie Teil ${davor[0].nr}`;
  return davor.length ? `Davor: ${davor.map((v) => `${spanne(v)} wie Teil ${v.nr}`).join(", ")}` : "";
}
// Die Schrittliste in der Reihenfolge des Stücks: je Eintrag { abschnitt, schritt } oder { abschnitt, verweis }
export const eintraege = (liste) => liste.flatMap((schritt) => {
  const v = (verweis) => ({ abschnitt: schritt.abschnitt, verweis });
  return [...(schritt.davor || []).map(v), { abschnitt: schritt.abschnitt, schritt }, ...(schritt.danach || []).map(v)];
});
// Der gemeinsame Schritt an der Stelle eines Verweises: gleiche Kennung (also gleicher Stand), Bereich und Name von dort
export function anStelle(schritt, stelle) {
  const langsam = schritt.abschnitt === "Langsam";
  return { ...schritt, from: stelle.from, to: stelle.to, kurz: `${schritt.kurz} · ${takte(stelle)}`,
    titel: `${stelle.name} (${takte(stelle)}, dieselben Noten wie Teil ${stelle.nr}) – ${langsam ? "langsam" : "im Tempo"}` };
}
export const stellenName = takte;

// Reihenfolge (geändert 2026-12-25, Wunsch des Besitzers): zuerst muss das ganze Stück langsam sitzen. Nach „Anhören“ alle
// Teile und „Das ganze Stück“ langsam (Abschnitt „Langsam“), dann alle Teile, die Notenzeilen und „Das ganze Stück“ im Tempo
// („Im Tempo“). Die Kennungen der Schritte hängen nicht an der Reihenfolge – gespeicherte Sterne gelten weiter.
// „Das ganze Stück“ hat die Spuren wie „Teil – langsam“ bzw. „Zeile n“. Bis 2026-12-21 stand am Ende ein einzelner
// Schritt „Auftritt“ mit allen übrigen Stimmen; seine Ergebnisse verfallen (stand()).
/* schritte(song, part, zeilen) – zeilen: Notenzeilen des Blatts [{t0, t1}] (für „Zeile n“, das Zusammensetzen) */
export function schritte(song, part, zeilen = []) {
  const len = song.length, out = [];
  out.push({ id: "anhoeren", abschnitt: "Kennenlernen", titel: "Anhören", from: 0, to: len, tempo: 1, spuren: "anhoeren", aufnahme: false });
  // Teile – notengleiche Teile (für diese Stimme) werden zusammengelegt. Wo ein zusammengelegter Teil im Stück steht, merkt
  // sich der eigene Schritt davor (`davor`) bzw. nach dem letzten dieser (`danach`) einen Verweis (geändert 2026-12-25,
  // Meldung „es fehlen die Takte 50–52“); aufeinanderfolgende mit demselben Vorbild bilden einen Verweis.
  const teile = [];
  let offen = [];   // Verweise seit dem letzten eigenen Teil
  for (const ph of song.phrases || []) {
    const from = bereichAnfang(song, ph.from), to = taktGrenze(song, ph.to + 1);   // Teil 1 beginnt mit dem Auftakt
    const notes = part.notes.filter((n) => n.t >= from - 1e-6 && n.t < to - 1e-6);
    const gleich = teile.find((t) => sameNotes(t.notes, notes, t.from, from));
    if (gleich) {
      gleich.auch.push(`T${ph.from}–${ph.to}`);
      const nr = teile.indexOf(gleich) + 1, stelle = { nr, von: ph.from, bis: ph.to, from, to, name: ph.name };
      if (offen.at(-1)?.nr === nr) offen.at(-1).stellen.push(stelle);
      else offen.push({ nr, von: gleich.von, bis: gleich.bis, stellen: [stelle] });
      continue;
    }
    teile.push({ ...ph, von: ph.from, bis: ph.to, from, to, notes, auch: [], davor: offen, danach: [] });   // von/bis: Taktnummern, from/to: Zeiten
    offen = [];
  }
  if (offen.length) teile.at(-1).danach = offen;
  const teil = (t, i, art) => {
    const name = `${t.name} (T${t.von}–${t.bis}${t.auch.length ? `, gilt auch für ${t.auch.join(", ")}` : ""})`;
    const langsam = art === "langsam";
    const ziel = (liste) => liste.map((v) => ({ ...v, ziel: `teil${v.nr}-${art}` }));
    return { davor: ziel(t.davor), danach: ziel(t.danach), id: `teil${i + 1}-${art}`, abschnitt: langsam ? "Langsam" : "Im Tempo", titel: `${name} – ${langsam ? "langsam" : "im Tempo"}`,
      kurz: `Teil ${i + 1} ${langsam ? "langsam" : "im Tempo"}`, from: t.from, to: t.to, tempo: langsam ? 0.7 : 1, spuren: langsam ? "langsam" : "imTempo", aufnahme: true };
  };
  teile.forEach((t, i) => out.push(teil(t, i, "langsam")));
  out.push({ id: "ganz-langsam", abschnitt: "Langsam", titel: "Das ganze Stück – langsam", kurz: "Ganzes Stück langsam", from: 0, to: len, tempo: 0.7, spuren: "langsam", aufnahme: true });
  teile.forEach((t, i) => out.push(teil(t, i, "tempo")));
  // Zusammensetzen: je Notenzeile des Blatts (nur wenn es mehr als eine gibt)
  if (zeilen.length > 1) {
    zeilen.forEach((z, i) => {
      const a = Math.max(1, taktNr(song, z.t0)), b = Math.max(1, letzterTakt(song, z.t1));
      out.push({ id: `zeile${i + 1}`, abschnitt: "Im Tempo", titel: `Zeile ${i + 1} (T${a}–${b})`, kurz: `Zeile ${i + 1}`, from: z.t0, to: z.t1, tempo: 1, spuren: "zusammen", aufnahme: true });
    });
  }
  out.push({ id: "ganz-tempo", abschnitt: "Im Tempo", titel: "Das ganze Stück – im Tempo", kurz: "Ganzes Stück im Tempo", from: 0, to: len, tempo: 1, spuren: "zusammen", aufnahme: true });
  return out;
}

const key = (song, part) => `vk.kurs.${song.id}.${part.id}`;
// teile: 2 = Teile von drei Takten mit Überlappung (T1–3, T3–5, …). Ergebnisse der alten Zweitakter-Teile
// (`teil<n>-…`) gelten für die neuen nicht und werden beim Lesen verworfen; alles andere bleibt.
export const TEILE_STAND = 2;
export function stand(song, part) {
  let st;
  try { st = JSON.parse(localStorage.getItem(key(song, part))); } catch { st = null; }
  if (!st || typeof st !== "object") return { schritte: {}, teile: TEILE_STAND };
  if (!st.schritte || typeof st.schritte !== "object") st.schritte = {};
  if (st.teile !== TEILE_STAND) {
    for (const id of Object.keys(st.schritte)) if (/^teil\d+-/.test(id)) delete st.schritte[id];
    delete st.nTeile;   // die Zahl der Teile gehörte zum alten Zuschnitt; die Übungsseite trägt die neue beim Öffnen ein
    st.teile = TEILE_STAND;
  }
  delete st.schritte.auftritt;   // ersetzt durch „Ganzes Stück“ (2026-12-21): zählt nicht mehr im Stand der Kachel
  return st;
}
function speichern(song, part, st) { try { localStorage.setItem(key(song, part), JSON.stringify(st)); } catch { /* egal */ } }

export function geschafft(schritt, st) {
  const r = st.schritte[schritt.id];
  if (!r) return false;
  return schritt.aufnahme ? (r.sterne >= 2 || (r.geuebt && !r.mitMikro)) : !!r.geuebt;
}

// Ergebnis eintragen: pct = Anteil getroffener Töne (mit Mikrofon) oder null (ohne Mikrofon: „geübt“)
export function eintragen(song, part, schritt, pct, gesamt) {
  const st = stand(song, part);
  const alt = st.schritte[schritt.id] || {};
  const neu = { ...alt, geuebt: true, datum: new Date().toISOString().slice(0, 10) };
  if (pct !== null) {
    neu.mitMikro = true;
    neu.letzt = pct;
    neu.best = Math.max(alt.best || 0, pct);
    neu.sterne = sterne(neu.best);
  }
  st.schritte[schritt.id] = neu;
  if (gesamt) st.n = gesamt;
  speichern(song, part, st);
  return neu;
}

export function naechster(liste, st) {
  return liste.find((s) => !geschafft(s, st)) || liste[liste.length - 1];
}

// „weiter ▶“ (Knopf und Pedal B): wohin vom Schritt `aktuell`. Solange ein langsamer Schritt offen ist, führt es nur zu
// langsamen: zum nächsten offenen danach, sonst zum ersten offenen davor – auch von einem Tempo-Schritt aus. Ist `aktuell`
// der einzige noch offene langsame, kommt er selbst zurück: man bleibt, und die Seite sagt warum (zuerstLangsamText).
// Sind alle langsamen geschafft: der nächste offene danach, sonst der folgende, nach dem letzten wieder der erste.
// Ein offenes „Anhören“ sperrt nichts; in der Schrittliste bleibt jeder Schritt frei wählbar.
export function nachSchritt(liste, st, aktuell) {
  const i = liste.indexOf(aktuell);
  const offen = (s) => !geschafft(s, st);
  const langsam = (s) => s.abschnitt === "Langsam" && offen(s);
  if (liste.some(langsam)) return liste.slice(i + 1).find(langsam) || liste.slice(0, Math.max(0, i)).find(langsam) || aktuell;
  return liste.slice(i + 1).find(offen) || liste[i + 1] || liste[0];
}
// Der Hinweis dazu. `mitSternen`: der Schritt braucht ★★ (Mikrofon an oder schon einmal damit aufgenommen), sonst reicht „geübt“
export const zuerstLangsamText = (mitSternen) => (mitSternen
  ? "Zuerst langsam: Mit ★★ in diesem Schritt geht es im Tempo weiter."
  : "Zuerst langsam: Spiel diesen Schritt einmal ganz mit ▶ ab, dann geht es im Tempo weiter.");

export function setzeFertig(song, part, an) {
  const st = stand(song, part); st.fertig = an; speichern(song, part, st);
}

// `nTeile`: die Zahl der Teile im Tempo (Schritte `teil<k>-tempo`) – nur die Übungsseite kennt sie (sie hängt an den Notendaten); die Seite „Abzeichen“
// braucht sie für „Alle Teile“ (Konzept abzeichen.md 7.2). `n` ist 3 + 2 × Teile + Notenzeilen und nicht eindeutig umkehrbar.
export const anzahlTeile = (liste) => liste.filter((s) => /^teil\d+-tempo$/.test(s.id)).length;
export function merkeAnzahl(song, part, n, nTeile) {
  const st = stand(song, part);
  if (st.n === n && (nTeile === undefined || st.nTeile === nTeile)) return;
  st.n = n;
  if (nTeile !== undefined) st.nTeile = nTeile;
  speichern(song, part, st);
}

// Für die Startseite: „7 von 15 Schritten“ bzw. „✓ fertig“
export function standText(song, part) {
  const st = stand(song, part);
  if (st.fertig) return "✓ fertig";
  const n = st.n, k = Object.keys(st.schritte || {}).length;
  if (!n || !k) return "";
  const done = Object.values(st.schritte).filter((r) => (r.sterne || 0) >= 2 || (r.geuebt && !r.mitMikro)).length;
  return `${Math.min(done, n)} von ${n} Schritten`;
}

// „Weiter üben“ (Konzept Layout, E-2): zuletzt geöffnete Übungsseite mit Stimme, ein Eintrag für das ganze Gerät.
// Format `{ song, part, t }` (Kennung des Stücks, Kennung der Stimme, Zeit in ms); ein beschädigter Eintrag zählt als keiner.
export const ZULETZT = "vk.zuletzt";
export function merkeZuletzt(song, part, speicher = globalThis.localStorage, jetzt = Date.now()) {
  if (!song || !part) return;
  try { speicher.setItem(ZULETZT, JSON.stringify({ song: song.id, part: part.id, t: jetzt })); } catch { /* egal */ }
}
export function zuletzt(speicher = globalThis.localStorage) {
  let z;
  try { z = JSON.parse(speicher.getItem(ZULETZT)); } catch { return null; }
  const text = (x) => typeof x === "string" && x !== "";
  return z && typeof z === "object" && text(z.song) && text(z.part) ? { song: z.song, part: z.part, t: Number.isFinite(z.t) ? z.t : 0 } : null;
}
// Die Karte „weiter üben“ der Startseite. `suche(songId, partId)` liefert { stimme, stueck } aus den Blöcken der Seite
// oder null, wenn es Stück oder Stimme dort nicht (mehr) gibt – dann entfällt die Karte. Stand wie auf den Kacheln.
export function weiterKarte(z, suche) {
  if (!z) return null;
  const a = suche(z.song, z.part);
  if (!a) return null;
  const stand = standText({ id: z.song }, { id: z.part });
  return {
    stimme: a.stimme, stueck: a.stueck, stand,
    text: [a.stimme, a.stueck, stand].filter(Boolean).join(" · "),
    href: `viewer/?song=${encodeURIComponent(z.song)}&part=${encodeURIComponent(z.part)}`,
  };
}

export const sternText = (n) => "★".repeat(n) + "☆".repeat(3 - n);
