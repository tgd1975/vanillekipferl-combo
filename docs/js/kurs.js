// Lernpfad: Schritte aus den Teilen des Lieds, Sterne und Stand je Gerät.
// Konzept Abschnitt 4.5. Ein Schritt = Voreinstellung der Übungsseite (Bereich, Tempo, Spuren) + Ergebnis.

import { sterne } from "./bewertung.js?v=80a4e581";
import { bereichAnfang, taktGrenze } from "./uebung.js?v=80a4e581";
import * as TP from "./tempi.js?v=80a4e581";
import { lageAus } from "./hals.js?v=80a4e581";
import { FOKUS_LAGEN, lageName } from "./griffbrett.js?v=80a4e581";

// ------------------------------------------------------------------ Lagenstücke
// Heißen alle Stimmen eines Stücks `lage<n>` (die Lagenübungen: dieselben Noten in mehreren Lagen), gibt es für sie **einen**
// gemeinsamen Lernpfad statt eines je Stimme (Wunsch des Besitzers, 2026-12-28): Anhören, dann das ganze Stück langsam in jeder
// Lage, dann im Tempo in jeder Lage. Jeder Schritt nennt seine Stimme (`stimme`), die Seite stellt Blatt, Farbe und Griffhilfe
// danach. Gemerkt wird er wie eine Stimme mit der Kennung `lagen` (`vk.kurs.<stück>.lagen`); eine Kennung eines Schritts
// (`lage5-langsam`) hängt nie an seinem Platz in der Liste – neue Abschnitte dürfen dazukommen.
export const LAGEN_PFAD = "lagen";
/** Die Lagen eines Lagenstücks, aufsteigend ([0, 2, 5, 7]); sonst null. Ein Stück mit nur einer Stimme ist keines. */
export function lagenVon(parts) {
  if (!Array.isArray(parts) || parts.length < 2) return null;
  const lagen = parts.map((p) => lageAus(p.id));
  return lagen.every((l) => l !== null) ? lagen.sort((a, b) => a - b) : null;
}
const lagenStimme = (lage) => `lage${lage}`;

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
// Instrumente). Wo die eigene Stimme schweigt („im Tempo“, auch beim Zusammensetzen), gibt das Metronom den Takt – ebenso in einem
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

// Zusammensetzen (Wunsch des Besitzers, 2026-12-25: „ein bisschen mehr auf einmal“): je GRUPPE aufeinanderfolgende Teile des
// Lieds, die nächste Gruppe beginnt mit dem letzten Teil der vorigen (1–3, 3–5, …). Bleibt am Ende ein Rest, sind es zuletzt
// die letzten GRUPPE Teile. Bei höchstens GRUPPE Teilen keine: das wäre schon das ganze Stück. Ergebnis: [erster, letzter], ab 0.
export const GRUPPE = 3;
export function gruppen(anzahl) {
  if (anzahl <= GRUPPE) return [];
  const anfaenge = [];
  for (let i = 0; i + GRUPPE <= anzahl; i += GRUPPE - 1) anfaenge.push(i);
  if (anfaenge.at(-1) + GRUPPE < anzahl) anfaenge.push(anzahl - GRUPPE);
  return anfaenge.map((a) => [a, a + GRUPPE - 1]);
}

// Zusammenlegen (geändert 2026-12-27, Wunsch des Besitzers: „ich will ihn üben, an der Stelle, wo er ist“): Vorgabe ist, dass jeder
// Teil und jede Gruppe ein eigener Schritt an seiner Stelle ist; kamen seine Noten schon vor, sagt das nur eine Zeile (gleichText).
// Nur bei Stimmen, in denen mehr als die Hälfte der Teile des Lieds notengleich mit einem früheren ist (Ostinato wie Gitarre 2
// im Canon), werden notengleiche Teile und Gruppen zu einem Schritt zusammengelegt. Eine Bedingung je Stimme für beides.
//
// Verweise auf zusammengelegte Teile und Gruppen (siehe schritte): keine Schritte, sie haben keine Kennung und keinen eigenen
// Stand. Sie üben den gemeinsamen Schritt `ziel` an ihrer Stelle im Stück.
const takte = (s) => `T${s.von}–${s.bis}`;
const spanne = (v) => takte({ von: v.stellen[0].von, bis: v.stellen.at(-1).bis });
export const stellenName = takte;
// Zeile der Schrittliste: „T49–53: dieselben Noten wie Teil 2 (T5–9)“
export const verweisText = (v) => `${spanne(v)}: dieselben Noten wie ${v.wie}`;
// Name eines Knopfs in der Verweiszeile (für Vorleseprogramme; sichtbar steht dort nur `stellenName`)
export const stelleLabel = (v, stelle) => `${stellenName(stelle)} üben: dieselben Noten wie ${v.wie}`;
// Hinweis im eigenen Schritt, dessen Noten schon vorkamen (Stimmen, die nichts zusammenlegen); ändert nichts an Sternen und Zählung
export const gleichText = (schritt) => (schritt?.gleichWie ? `Dieselben Noten wie ${schritt.gleichWie}` : "");
// Hinweis im Schritt nach der übersprungenen Stelle
export function davorText(davor = []) {
  if (davor.length === 1) return `${spanne(davor[0])} davor: dieselben Noten wie ${davor[0].wie}`;
  return davor.length ? `Davor: ${davor.map((v) => `${spanne(v)} wie ${v.wie}`).join(", ")}` : "";
}
// Die Schrittliste in der Reihenfolge des Stücks: je Eintrag { abschnitt, schritt } oder { abschnitt, verweis }
export const eintraege = (liste) => liste.flatMap((schritt) => {
  const v = (verweis) => ({ abschnitt: schritt.abschnitt, verweis });
  return [...(schritt.davor || []).map(v), { abschnitt: schritt.abschnitt, schritt }, ...(schritt.danach || []).map(v)];
});
// Der gemeinsame Schritt an der Stelle eines Verweises: gleiche Kennung (also gleicher Stand), Bereich und Name von dort
export function anStelle(schritt, stelle) {
  return { ...schritt, from: stelle.from, to: stelle.to, kurz: `${schritt.kurz} · ${takte(stelle)}`,
    titel: `${stelle.titel} – ${schritt.wort}` };
}
// Wo in der Liste man gerade steht: beim Schritt `aktuell` selbst, oder – an der Stelle eines Verweises geübt – zwischen den
// Schritten dort, wo der Verweis steht (halbe Zahl). Davon zählen „weiter“ und „zurück“ (Knopf und Pedal).
export function platz(liste, aktuell, stelle = null) {
  if (stelle) {
    const hier = (v) => v.ziel === aktuell.id && v.stellen.some((s) => Math.abs(s.from - stelle.from) < 1e-6);
    for (let i = 0; i < liste.length; i++) {
      if ((liste[i].davor || []).some(hier)) return i - 0.5;
      if ((liste[i].danach || []).some(hier)) return i + 0.5;
    }
  }
  return liste.indexOf(aktuell);
}
// „zurück“ (Pedal): der Schritt davor, oder null
export const vorSchritt = (liste, aktuell, stelle = null) => liste[Math.ceil(platz(liste, aktuell, stelle)) - 1] || null;

// Strecken, die im Blatt als „wie …“ gekennzeichnet werden: in einem Teil-Schritt die Verweise der Teile, beim Zusammensetzen
// die der Gruppen. `ohne` ist der Bereich, der gerade geübt wird (dort gilt die Bereichsmarkierung). Anschließende Stellen mit
// demselben Vorbild werden eine Strecke; überlappen sich zwei Vorbilder (Teile teilen sich einen Takt), beginnt die zweite
// dort, wo die erste endet. → [{ from, to, wie }] in der Reihenfolge des Stücks
export function blattVerweise(liste, schritt, ohne) {
  const art = /^(teil|zusammen)\d+-(langsam|mittel\d|tempo)$/.exec(schritt?.id || "");
  if (!art) return [];
  const ziel = new RegExp(`^${art[1]}\\d+-${art[2]}$`);
  const stellen = eintraege(liste).filter((e) => e.verweis && ziel.test(e.verweis.ziel))
    .flatMap((e) => e.verweis.stellen.map((s) => ({ from: s.from, to: s.to, wie: e.verweis.wie })))
    .sort((a, b) => a.from - b.from);
  const strecken = [];
  for (const s of stellen) {
    const l = strecken.at(-1);
    if (l && s.from <= l.to + 1e-6) {
      if (s.wie === l.wie) { l.to = Math.max(l.to, s.to); continue; }
      s.from = l.to;
    }
    if (s.to > s.from + 1e-6) strecken.push(s);
  }
  return strecken.flatMap(({ from, to, wie }) => (ohne ? [[from, Math.min(to, ohne.from)], [Math.max(from, ohne.to), to]] : [[from, to]])
    .filter(([a, b]) => b > a + 1e-6).map(([a, b]) => ({ from: a, to: b, wie })));
}

// Ein einziger Teil über das ganze Stück (die Lagenübungen): „Teil 1“ und „Das ganze Stück“ wären dasselbe – der Teil entfällt
// (Wunsch des Besitzers, 2026-12-26: „dann entfernen wir doch bitte teil 1“).
export function einTeil(song) {
  const ph = song.phrases || [];
  return ph.length === 1 && bereichAnfang(song, ph[0].from) <= 1e-6 && taktGrenze(song, ph[0].to + 1) >= song.length - 1e-6;
}

// Reihenfolge (geändert 2026-12-25, Wunsch des Besitzers): zuerst muss das ganze Stück langsam sitzen. Nach „Anhören“ alle
// Teile, die Zusammensetz-Gruppen und „Das ganze Stück“ langsam (Abschnitt „Langsam“), dann dasselbe im Tempo („Im Tempo“).
// Seit 2026-12-27 sind die Tempi je Stück einstellbar (tempi.js): je Tempo ein Abschnitt, vom langsamsten zum schnellsten;
// „Anhören“ läuft im schnellsten. Alle außer dem schnellsten haben die Spuren von „langsam“.
// Die Kennungen der Schritte hängen nicht an der Reihenfolge – gespeicherte Sterne gelten weiter. Die Schritte hängen nur am
// Lied, an der Stimme und an den eingestellten Tempi, nicht am Blatt. „Das ganze Stück“ hat die Spuren wie die Gruppen.
// Frühere Schritte „Zeile n“ (je Notenzeile, bis 2026-12-25) und „Auftritt“ (bis 2026-12-21) verfallen (stand()).
// Deckt ein einziger Teil das ganze Stück ab (einTeil), gibt es keine Teil-Schritte.
// `immerZusammen`: die Liste, wie sie bis 2026-12-26 für jede Stimme war – nur für uebernimmVerweise. `tempi`: die Tempi in
// Schlägen pro Minute; ohne Angabe die auf dem Gerät eingestellten, `null` die Vorgabe. Jeder Schritt nennt sein `tempo` als
// Anteil am Original, seine Kennung des Tempos (`art`), dessen Namen (`wort`) und die Zahl der Tempi der Liste (`nTempi`).
export function schritte(song, part, { immerZusammen = false, tempi = TP.lade(song) } = {}) {
  if (part.id === LAGEN_PFAD) return lagenSchritte(song, tempi);
  const len = song.length, phrasen = song.phrases || [];
  const anteile = tempi ? tempi.map((bpm) => bpm / song.tempo) : [TP.LANGSAM, 1], wege = TP.arten(anteile.length);
  // ein Bereich aus den Teilen von…bis (Taktnummern); der erste beginnt mit dem Auftakt
  const bereich = (von, bis) => {
    const from = bereichAnfang(song, von), to = taktGrenze(song, bis + 1);
    return { von, bis, from, to, notes: part.notes.filter((n) => n.t >= from - 1e-6 && n.t < to - 1e-6) };
  };
  const gleicher = (liste, b) => liste.find((t) => sameNotes(t.notes, b.notes, t.from, b.from));
  const roh = phrasen.map((ph) => ({ ...ph, ...bereich(ph.from, ph.to) }));
  const legtZusammen = immerZusammen || roh.filter((b, i) => gleicher(roh.slice(0, i), b)).length > phrasen.length / 2;
  // Legt die Stimme zusammen (oben), werden notengleiche Bereiche zu einem. Wo ein zusammengelegter im Stück steht, merkt sich
  // der eigene davor (`davor`) bzw. der letzte eigene (`danach`, was nach ihm kommt) einen Verweis; aufeinanderfolgende mit
  // demselben Vorbild bilden einen (geändert 2026-12-25, Meldung „es fehlen die Takte 50–52“). Sonst bleibt jeder Bereich
  // ein eigener und merkt sich nur den ersten früheren mit denselben Noten (`frueher`, Platz in der Liste).
  const zusammenlegen = (liste) => {
    if (!legtZusammen) return liste.map((b, i) => ({ ...b, davor: [], danach: [], auch: [], frueher: liste.slice(0, i).indexOf(gleicher(liste.slice(0, i), b)) }));
    const out = [];
    let offen = [];   // Verweise seit dem letzten eigenen
    for (const b of liste) {
      const gleich = gleicher(out, b);
      if (!gleich) { out.push({ ...b, davor: offen, danach: [] }); offen = []; continue; }
      if (offen.at(-1)?.vorbild === gleich) offen.at(-1).stellen.push(b);
      else offen.push({ vorbild: gleich, stellen: [b] });
    }
    if (offen.length) out.at(-1).danach = offen;
    const verweise = out.flatMap((t) => [...t.davor, ...t.danach]);
    for (const t of out) t.auch = verweise.filter((v) => v.vorbild === t).map(spanne);   // zusammenhängende Bereiche als einer
    return out;
  };
  const auch = (t) => (t.auch.length ? `, gilt auch für ${t.auch.join(", ")}` : "");
  const teile = zusammenlegen(roh);
  // Gruppen aus den Teilen des Lieds (nicht aus den zusammengelegten: die liegen im Stück nicht nebeneinander); eine Gruppe
  // über das ganze Stück entfällt
  const gruppiert = zusammenlegen(gruppen(phrasen.length)
    .map(([a, b]) => ({ erster: a + 1, letzter: b + 1, ...bereich(phrasen[a].from, phrasen[b].to) }))
    .filter((g) => g.from > 1e-6 || g.to < len - 1e-6));
  // Teil-Nummern nur, solange kein Teil dieser Stimme zusammengelegt ist (sonst zählte „Teil n“ anders als im Lied): dann die Takte
  const nummern = teile.length === phrasen.length;

  const nTempi = wege.length;   // steht in jedem Schritt: eintragen() merkt Zahl der Schritte und der Tempi aus derselben Liste
  const out = [{ id: "anhoeren", abschnitt: "Kennenlernen", titel: "Anhören", from: 0, to: len, tempo: anteile.at(-1), spuren: "anhoeren", aufnahme: false, nTempi }];
  for (const [nr, art] of wege.entries()) {
    const schnellstes = art === "tempo", wort = TP.artName(art, wege.length);
    const schritt = (id, titel, kurz, from, to, spuren) => ({ id: `${id}-${art}`, abschnitt: wort[0].toUpperCase() + wort.slice(1), art, wort,
      titel: `${titel} – ${wort}`, kurz: `${kurz} ${wort}`, from, to, tempo: anteile[nr], spuren: schnellstes ? spuren : "langsam", aufnahme: true, nTempi });
    // die Verweise eines Eintrags für diesen Abschnitt: `ziel` ist der gemeinsame Schritt, `wie` sein Name in der Verweis-Zeile,
    // `titel` je Stelle der Name, unter dem er dort geübt wird
    const verweise = (liste, eigene, kennung, wie, titel) => liste.map((v) => {
      const i = eigene.indexOf(v.vorbild);
      return { ziel: `${kennung}${i + 1}-${art}`, wie: wie(v.vorbild, i),
        stellen: v.stellen.map((s) => ({ von: s.von, bis: s.bis, from: s.from, to: s.to, titel: titel(s, v.vorbild, i) })) };
    });
    const teilVerweise = (liste) => verweise(liste, teile, "teil", (t, i) => teilName(t, i),
      (s, _, i) => `${s.name} (${takte(s)}, dieselben Noten wie Teil ${i + 1})`);
    const werVon = (g) => (nummern ? `Teile ${g.erster}–${g.letzter}` : `Takt ${g.von}–${g.bis}`);
    const gruppenVerweise = (liste) => verweise(liste, gruppiert, "zusammen", (g) => gruppenName(g),
      (s, g) => `Zusammensetzen: ${werVon(s)} (${nummern ? `${takte(s)}, ` : ""}dieselben Noten wie ${werVon(g)})`);

    const teilName = (t, i) => `Teil ${i + 1} (${takte(t)})`, gruppenName = (g) => (nummern ? `${werVon(g)} (${takte(g)})` : werVon(g));
    // der frühere Bereich mit denselben Noten (nur, wenn nichts zusammengelegt ist)
    const wieSchon = (liste, b, name) => (b.frueher >= 0 ? { gleichWie: name(liste[b.frueher], b.frueher) } : {});
    if (!einTeil(song)) teile.forEach((t, i) => out.push({ ...schritt(`teil${i + 1}`, `${t.name} (T${t.von}–${t.bis}${auch(t)})`, `Teil ${i + 1}`, t.from, t.to, "imTempo"),
      davor: teilVerweise(t.davor), danach: teilVerweise(t.danach), ...wieSchon(teile, t, teilName) }));
    gruppiert.forEach((g, i) => {
      const zusatz = !g.auch.length ? "" : nummern ? auch(g) : ` (gilt auch für ${g.auch.join(", ")})`;
      const titel = nummern ? `${werVon(g)} (${takte(g)}${zusatz})` : `${werVon(g)}${zusatz}`;
      out.push({ ...schritt(`zusammen${i + 1}`, `Zusammensetzen: ${titel}`, werVon(g), g.from, g.to, "zusammen"),
        davor: gruppenVerweise(g.davor), danach: gruppenVerweise(g.danach), ...wieSchon(gruppiert, g, gruppenName) });
    });
    out.push(schritt("ganz", "Das ganze Stück", "Ganzes Stück", 0, len, "zusammen"));
  }
  return out;
}

// Die Schritte des gemeinsamen Pfads eines Lagenstücks (LAGEN_PFAD): „Anhören“ (in der tiefsten Lage), „Ton für Ton“ (je Lage
// ein Schritt, ohne Tempo, viewer/tonfuerton-seite.js), dann je Tempo ein Abschnitt mit dem ganzen Stück in jeder Lage. Spuren
// wie beim „ganzen Stück“ der anderen Stücke. Keine Teile, keine Gruppen; nichts wird zusammengelegt, obwohl die Noten gleich sind.
// `nFest`: so viele Schritte kommen zu „Anhören“ dazu, ohne mit der Zahl der Tempi zu wachsen (standText).
function lagenSchritte(song, tempi) {
  const len = song.length, lagen = lagenVon(song.parts);
  const anteile = tempi ? tempi.map((bpm) => bpm / song.tempo) : [TP.LANGSAM, 1], wege = TP.arten(anteile.length), nTempi = wege.length;
  const nFest = lagen.length;
  const out = [{ id: "anhoeren", abschnitt: "Kennenlernen", titel: "Anhören", from: 0, to: len, tempo: anteile.at(-1), spuren: "anhoeren",
    aufnahme: false, nTempi, nFest, stimme: lagenStimme(lagen[0]) }];
  // „geschafft“ ist „Ton für Ton“, wenn das Ende erreicht ist (geübt, ohne Sterne); es sperrt nichts. ▶ spielt langsam vor.
  for (const lage of lagen) out.push({ id: `${lagenStimme(lage)}-tonfuerton`, abschnitt: "Ton für Ton", wort: "Ton für Ton",
    titel: `${lageName(lage)} – Ton für Ton`, kurz: `${lageName(lage)} Ton für Ton`, from: 0, to: len, tempo: anteile[0], spuren: "anhoeren",
    aufnahme: true, tonfuerton: true, nTempi, nFest, stimme: lagenStimme(lage), lage,
    erledigtMit: [`${lagenStimme(lage)}-langsam`, `${lagenStimme(lage)}-${wege[0]}`] });
  for (const [nr, art] of wege.entries()) {
    const wort = TP.artName(art, wege.length);
    for (const lage of lagen) out.push({ id: `${lagenStimme(lage)}-${art}`, abschnitt: wort[0].toUpperCase() + wort.slice(1), art, wort,
      titel: `${lageName(lage)} – ${wort}`, kurz: `${lageName(lage)} ${wort}`, from: 0, to: len, tempo: anteile[nr],
      spuren: art === "tempo" ? "zusammen" : "langsam", aufnahme: true, nTempi, nFest, stimme: lagenStimme(lage), lage });
  }
  return out;
}

const key = (song, part) => `vk.kurs.${song.id}.${part.id}`;
// teile: 2 = Teile von drei Takten mit Überlappung (T1–3, T3–5, …). Ergebnisse der alten Zweitakter-Teile
// (`teil<n>-…`) gelten für die neuen nicht und werden beim Lesen verworfen; alles andere bleibt.
export const TEILE_STAND = 2;
// aufbau: zu welcher Liste der Schritte die gemerkte Zahl `n` gehört (2 = mit Zusammensetz-Gruppen). Eine ältere Zahl wird
// beim Lesen verworfen, sonst stünde auf der Kachel „von n“ der alten Liste; die Übungsseite trägt die neue beim Öffnen ein.
export const AUFBAU = 2;
// `speicher`: localStorage oder ein Nachbau (Abzeichen). Beim gemeinsamen Pfad eines Lagenstücks gehört dazu, was noch unter den
// Schlüsseln der Lagen liegt (mitAltenLagen) – gelesen, nicht geschrieben.
export function stand(song, part, speicher) {
  const st = standRoh(song, part, speicher);
  return part.id === LAGEN_PFAD ? mitTonFuerTon(mitAltenLagen(song, st, speicher)) : st;
}
// Stände von vor „Ton für Ton“: die gemerkte Zahl der Schritte kennt dessen Schritte noch nicht (je Lage einer, so viele wie
// je Tempo). Die Ergebnisse bleiben, wie sie sind.
function mitTonFuerTon(st) {
  if (st.n && !st.nFest) { st.nFest = Math.round((st.n - 1) / (st.nTempi || 2)); st.n += st.nFest; }
  return st;
}
function standRoh(song, part, speicher) {
  let st;
  try { st = JSON.parse((speicher || localStorage).getItem(key(song, part))); } catch { st = null; }
  if (!st || typeof st !== "object") return { schritte: {}, teile: TEILE_STAND };
  if (!st.schritte || typeof st.schritte !== "object") st.schritte = {};
  if (st.teile !== TEILE_STAND) {
    for (const id of Object.keys(st.schritte)) if (/^teil\d+-/.test(id)) delete st.schritte[id];
    delete st.nTeile;   // die Zahl der Teile gehörte zum alten Zuschnitt; die Übungsseite trägt die neue beim Öffnen ein
    st.teile = TEILE_STAND;
  }
  delete st.schritte.auftritt;   // ersetzt durch „Ganzes Stück“ (2026-12-21): zählt nicht mehr im Stand der Kachel
  for (const id of Object.keys(st.schritte)) if (/^zeile\d+$/.test(id)) delete st.schritte[id];   // „Zeile n“ gibt es nicht mehr (2026-12-25)
  if (st.aufbau !== AUFBAU) delete st.n;
  return st;
}
function speichern(song, part, st) { try { localStorage.setItem(key(song, part), JSON.stringify(st)); } catch { /* egal */ } }
// nTempi: für wie viele Tempi die gemerkte Zahl `n` gilt; bei der Vorgabe (zwei) steht nichts da. nFest: Schritte, die nicht mit den
// Tempi wachsen („Ton für Ton“ im Lagenstück)
function setzeAnzahl(st, n, nTempi, nFest = 0) {
  st.n = n;
  st.aufbau = AUFBAU;
  if (nTempi === 2) delete st.nTempi; else st.nTempi = nTempi;
  if (nFest) st.nFest = nFest; else delete st.nFest;
}

// Stimmen, die seit 2026-12-27 nicht mehr zusammenlegen, aber notengleiche Teile oder Gruppen haben (Canon Gitarre 1, Milonga):
// die Nummern dahinter sind gewandert (bei Gitarre 1 war „teil13“ T53–57, jetzt ist es „teil14“). Beim ersten Öffnen der
// Übungsseite wandern die gespeicherten Ergebnisse an den Schritt mit demselben Bereich; der neu eigene beginnt leer. Zahl der
// Schritte und Teile im selben Schreibvorgang. Bei allen anderen Stimmen bleibt der Stand unberührt.
// Die Marke `jeTeil` („Nummern wie seit 2026-12-27“) setzt nur diese Funktion, auch in einen frischen Stand: die Übungsseite
// ruft sie beim Öffnen auf, bevor irgendetwas anderes schreibt – so wird nie zweimal und nie ein neuer Stand verschoben.
export function uebernimmVerweise(song, part) {
  // alte Stände kennen nur die Vorgabe (langsam und im Tempo): verglichen wird mit ihr, die eingestellten Tempi zählen hier nicht
  const alt = schritte(song, part, { immerZusammen: true, tempi: null }), neu = schritte(song, part, { tempi: null });
  if (alt.length === neu.length) return;
  const st = stand(song, part);
  if (st.jeTeil) return;
  const gewandert = {};
  for (const s of alt) {
    const art = /^(teil|zusammen)\d+(-(langsam|tempo))$/.exec(s.id);
    if (!art || !st.schritte[s.id]) continue;
    const ziel = neu.find((x) => x.id.startsWith(art[1]) && x.id.endsWith(art[2]) && x.from === s.from && x.to === s.to);
    gewandert[ziel.id] = st.schritte[s.id];
    delete st.schritte[s.id];
  }
  Object.assign(st.schritte, gewandert);
  setzeAnzahl(st, neu.length, 2); st.nTeile = anzahlTeile(neu); st.jeTeil = true;
  speichern(song, part, st);
}

// Stücke ohne Teil-Schritte (einTeil): „Teil 1“ waren dieselben Noten im selben Tempo wie „Das ganze Stück“. Beim Öffnen der
// Übungsseite geht das bessere Ergebnis an „Das ganze Stück“, der alte Eintrag fällt weg (sonst zählte ihn die Kachel mit).
export function uebernimmEinTeil(song, part) {
  if (!einTeil(song)) return;
  const st = stand(song, part);
  const arten = ["langsam", "tempo"].filter((art) => st.schritte[`teil1-${art}`]);
  if (!arten.length) return;
  for (const art of arten) {
    const teil = st.schritte[`teil1-${art}`], ganz = st.schritte[`ganz-${art}`];
    st.schritte[`ganz-${art}`] = ganz ? besseres(ganz, teil) : teil;
    delete st.schritte[`teil1-${art}`];
  }
  speichern(song, part, st);
}
// Zwei Ergebnisse desselben Inhalts: geübt und Bestwert von beiden, der Rest vom jüngeren. Ohne Mikrofon Geschafftes bleibt
// geschafft, auch wenn die Aufnahme beim anderen Eintrag unter ★★ geblieben ist.
function besseres(a, b) {
  const [alt, neu] = (b.datum || "") >= (a.datum || "") ? [a, b] : [b, a];
  const r = { ...alt, ...neu, geuebt: !!(a.geuebt || b.geuebt) };
  const mik = [a, b].filter((x) => x.mitMikro);
  if (mik.length) {
    r.best = Math.max(...mik.map((x) => x.best || 0));
    r.sterne = sterne(r.best);
    r.mitMikro = r.sterne >= 2 || ![a, b].some((x) => x.geuebt && !x.mitMikro);
  }
  return r;
}

// Bis 2026-12-28 hatte jede Lage eines Lagenstücks ihren eigenen Lernpfad (`vk.kurs.<stück>.lage<n>`: Anhören, ganzes Stück je
// Tempo, früher auch „Teil 1“). Seine Ergebnisse gehören dem Schritt der Lage im gemeinsamen Pfad, „Anhören“ dem einen Anhören;
// wo dort schon eines steht, gilt das bessere. „fertig“ ist der Pfad, wenn alle Lagen es waren. Die alten Einträge bleiben liegen;
// nach dem ersten Öffnen der Übungsseite (`uebernommen`) zählen sie nicht mehr mit.
const ALTER_SCHRITT = /^(ganz|teil1)-(langsam|mittel\d|tempo)$/;
// `song`: Kennung und, wo bekannt, die Stimmen (`parts`); ohne sie (Startseite) die vier Lagen
function mitAltenLagen(song, st, speicher) {
  if (st.uebernommen) return st;
  const lagen = lagenVon(song.parts) || FOKUS_LAGEN;
  const da = (l) => { try { return (speicher || localStorage).getItem(key(song, { id: lagenStimme(l) })) !== null; } catch { return false; } };
  const alte = lagen.filter(da).map((l) => ({ lage: l, st: standRoh(song, { id: lagenStimme(l) }, speicher) }));
  if (!alte.length) return st;
  for (const { lage, st: alt } of alte) for (const [id, r] of Object.entries(alt.schritte)) {
    const art = ALTER_SCHRITT.exec(id), ziel = id === "anhoeren" ? id : art && `${lagenStimme(lage)}-${art[2]}`;
    if (!ziel) continue;
    st.schritte[ziel] = st.schritte[ziel] ? besseres(st.schritte[ziel], r) : { ...r };
  }
  if (alte.length === lagen.length && alte.every((a) => a.st.fertig)) st.fertig = true;
  if (!st.n && Object.keys(st.schritte).length) setzeAnzahl(st, 1 + lagen.length * (1 + TP.anzahl(song.id, speicher)), TP.anzahl(song.id, speicher), lagen.length);
  return st;
}
/** Beim Öffnen der Übungsseite eines Lagenstücks, einmal: den zusammengeführten Stand schreiben. */
export function uebernimmLagen(song) {
  const st = stand(song, { id: LAGEN_PFAD });
  if (st.uebernommen) return;
  st.uebernommen = true;
  speichern(song, { id: LAGEN_PFAD }, st);
}

export function geschafft(schritt, st) {
  const r = st.schritte[schritt.id];
  if (!r) return false;
  return schritt.aufnahme ? (r.sterne >= 2 || (r.geuebt && !r.mitMikro)) : !!r.geuebt;
}

// Ergebnis eintragen: pct = Gesamtwert aus Rhythmus und Tönen (mit Mikrofon) oder null (ohne Mikrofon: „geübt“). `gesamt` ist die Länge
// der Liste, aus der `schritt` stammt; die Zahl der Tempi dazu nennt der Schritt selbst (nicht der Speicher: ein zweiter Tab kann umstellen).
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
  if (gesamt) setzeAnzahl(st, gesamt, schritt.nTempi || 2, schritt.nFest);
  speichern(song, part, st);
  return neu;
}

// „Ton für Ton“ ist ein Angebot davor: wer die Lage schon langsam (bzw. im langsamsten Tempo) geschafft hat, wird weder beim
// Öffnen noch mit „weiter“ dorthin zurückgeschickt. In der Liste bleibt es wählbar.
const erledigt = (schritt, st) => (schritt.erledigtMit || []).some((id) => geschafft({ id, aufnahme: true }, st));
/** Führt „weiter“ bzw. das Öffnen der Seite noch zu diesem Schritt? */
export const offen = (schritt, st) => !geschafft(schritt, st) && !erledigt(schritt, st);

export function naechster(liste, st) {
  return liste.find((s) => offen(s, st)) || liste[liste.length - 1];
}

// „weiter ▶“ (Knopf und Pedal B): wohin vom Schritt `aktuell`. Solange ein langsamer Schritt offen ist, führt es nur zu
// langsamen: zum nächsten offenen danach, sonst zum ersten offenen davor – auch von einem Tempo-Schritt aus. Ist `aktuell`
// der einzige noch offene langsame, kommt er selbst zurück: man bleibt, und die Seite sagt warum (zuerstLangsamText).
// Bei mehr als zwei Tempi gilt das der Reihe nach: zuerst das langsamste Tempo, in dem noch ein Schritt offen ist.
// Ist nur noch im schnellsten etwas offen: der nächste offene danach, sonst der folgende, nach dem letzten wieder der erste.
// Ein offenes „Anhören“ sperrt nichts; in der Schrittliste bleibt jeder Schritt frei wählbar. Wird `aktuell` an der Stelle
// eines Verweises geübt (`stelle`), zählt „danach“ und „davor“ von dieser Stelle im Stück (platz).
export function nachSchritt(liste, st, aktuell, stelle = null) {
  const p = platz(liste, aktuell, stelle);
  const danach = liste.slice(Math.floor(p) + 1), davor = liste.slice(0, Math.max(0, Math.ceil(p)));
  const fehlt = (s) => offen(s, st);
  // „Ton für Ton“ steht vor den Tempi: von davor führt „weiter“ der Reihe nach hin, zurück dorthin nie
  const ton = danach.find((s) => s.tonfuerton && fehlt(s));
  if (ton) return ton;
  const art = TP.ARTEN.slice(0, -1).find((a) => liste.some((s) => s.art === a && fehlt(s)));
  const dort = (s) => s.art === art && s !== aktuell && fehlt(s);
  if (art) return danach.find(dort) || davor.find(dort) || aktuell;
  return danach.find(fehlt) || danach.find((s) => !erledigt(s, st)) || liste[0];
}
// Der Hinweis dazu. `mitSternen`: der Schritt braucht ★★ (Mikrofon an oder schon einmal damit aufgenommen), sonst reicht „geübt“.
// `schritt`, `liste` und `st`: in welchem Tempo man bleibt und welches schnellere als nächstes noch etwas Offenes hat (ohne sie: langsam,
// dann im Tempo).
export function zuerstLangsamText(mitSternen, schritt = null, liste = [], st = { schritte: {} }) {
  const jetzt = schritt?.wort || "langsam", rang = TP.ARTEN.indexOf(schritt?.art);
  const danach = liste.find((s) => TP.ARTEN.indexOf(s.art) > rang && !geschafft(s, st))?.wort || "im Tempo";
  return mitSternen
    ? `Zuerst ${jetzt}: Mit ★★ in diesem Schritt geht es ${danach} weiter.`
    : `Zuerst ${jetzt}: Spiel diesen Schritt einmal ganz mit ▶ ab, dann geht es ${danach} weiter.`;
}

export function setzeFertig(song, part, an) {
  const st = stand(song, part); st.fertig = an; speichern(song, part, st);
}

// `nTeile`: die Zahl der Teile im Tempo (Schritte `teil<k>-tempo`) – nur die Übungsseite kennt sie (sie hängt an den Notendaten); die Seite „Abzeichen“
// braucht sie für „Alle Teile“ (Konzept abzeichen.md 7.2). `n` ist 1 + Tempi × (Teile + Gruppen + 1) und nicht eindeutig umkehrbar.
// 0 heißt: keine Teil-Schritte (einTeil), „Das ganze Stück“ ist der eine Teil.
export const anzahlTeile = (liste) => liste.filter((s) => /^teil\d+-tempo$/.test(s.id)).length;
export function merkeAnzahl(song, part, n, nTeile) {
  const st = stand(song, part), nTempi = TP.anzahl(song.id);
  const nFest = part.id === LAGEN_PFAD ? lagenVon(song.parts).length : 0;   // „Ton für Ton“: je Lage ein Schritt
  if (st.n === n && (st.nTempi || 2) === nTempi && (st.nFest || 0) === nFest && (nTeile === undefined || st.nTeile === nTeile)) return;
  setzeAnzahl(st, n, nTempi, nFest);
  if (nTeile !== undefined) st.nTeile = nTeile;
  speichern(song, part, st);
}

// Für die Startseite: „7 von 15 Schritten“ bzw. „✓ fertig“. Ergebnisse ausgeblendeter Tempi zählen nicht mit; wurde die Zahl
// der Tempi umgestellt, seit die Stimme zuletzt offen war, wird „von n“ umgerechnet (n = 1 + nFest + Tempi × Schritte je Tempo).
export function standText(song, part) {
  const st = stand(song, part);
  if (st.fertig) return "✓ fertig";
  const k = Object.keys(st.schritte || {}).length;
  if (!st.n || !k) return "";
  const nTempi = TP.anzahl(song.id), wege = TP.arten(nTempi), alt = st.nTempi || 2;
  const ausgeblendet = TP.ARTEN.filter((a) => !wege.includes(a));
  const fest = st.nFest || 0, n = alt === nTempi ? st.n : 1 + fest + Math.round(((st.n - 1 - fest) / alt) * nTempi);
  const done = Object.entries(st.schritte).filter(([id, r]) => !ausgeblendet.some((a) => id.endsWith(`-${a}`)) &&
    ((r.sterne || 0) >= 2 || (r.geuebt && !r.mitMikro))).length;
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
// Die Karte „weiter üben“ der Startseite. `suche(songId, partId)` liefert { stimme, stueck, pfad? } aus den Blöcken der Seite
// oder null, wenn es Stück oder Stimme dort nicht (mehr) gibt – dann entfällt die Karte. Stand wie auf den Kacheln.
export function weiterKarte(z, suche) {
  if (!z) return null;
  const a = suche(z.song, z.part);
  if (!a) return null;
  // `a.pfad`: der Stand liegt unter einer anderen Kennung als der gemerkten Stimme (Lagenstück: ein alter Eintrag nennt die Lage)
  const stand = standText({ id: z.song }, { id: a.pfad || z.part });
  return {
    stimme: a.stimme, stueck: a.stueck, stand,
    text: [a.stimme, a.stueck, stand].filter(Boolean).join(" · "),
    href: `viewer/?song=${encodeURIComponent(z.song)}&part=${encodeURIComponent(z.part)}`,
  };
}

export const sternText = (n) => "★".repeat(n) + "☆".repeat(3 - n);
