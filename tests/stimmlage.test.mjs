// Stimmlage messen (Konzept konzept/erledigt/stimmlage-messen.md): Chorlagen, Vorschlag, Ergebnis, Ablauf der Messung und die
// Erkennung über die ganze Spanne (großes C bis c''') mit künstlichen Tönen – gestuft und gleitend, ohne Oktavfehler.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Analysator, median, midiToHz } from "../docs/js/erkennung.js";
import { noteName } from "../docs/js/bewertung.js";
import { LAGEN, MEINE_MIN, meineLage, lageAus, lageName, lageSchluessel, wahlZeile, bereichVon } from "../docs/js/tonziel.js";
import { CHORLAGEN, MESS, SPRECH_HZ, TEXTE, STIMMLAGE_KEY, Messung, bereichFuer, ergebnisAus, ergebnisRechnen, datumText, messungLesen, messungText, timbreFuer, uebereinstimmung, vorschlag } from "../docs/js/stimmlage.js";

const DOCS = join(dirname(fileURLToPath(import.meta.url)), "..", "docs");

// ------------------------------------------------------------------ Tabellen und Vorschlag
test("Chorlagen: sechs Lagen mit den Startwerten des Konzepts, Bariton A–e' als Übungslage", () => {
  assert.deepEqual(CHORLAGEN.map((l) => `${l.name} ${noteName(l.lo)} – ${noteName(l.hi)}`), [
    "Sopran c' – a''", "Mezzosopran a – f''", "Alt f – d''", "Tenor c – a'", "Bariton A – f'", "Bass E – d'"]);
  assert.deepEqual(LAGEN.bariton, { name: "Bariton", lo: 45, hi: 64 });
  assert.equal(noteName(45), "A"); assert.equal(noteName(64), "e'");
  assert.deepEqual(Object.keys(LAGEN), ["sopran", "alt", "tenor", "bariton", "bass"], "die vier alten Lagen bleiben, Bariton dazwischen");
  assert.deepEqual([LAGEN.sopran, LAGEN.alt, LAGEN.tenor, LAGEN.bass].map((l) => [l.lo, l.hi]), [[60, 76], [55, 72], [48, 65], [41, 60]], "alte Übungslagen unverändert");
});

test("Vorschlag: Beispiel des Konzepts – bequem d–g' → Tenor 0,81, Bariton 0,68, Alt 0,58", () => {
  const v = vorschlag({ lo: 50, hi: 67 }), w = (id) => v.rang.find((l) => l.id === id).wert.toFixed(2);
  assert.equal(w("tenor"), "0.81"); assert.equal(w("bariton"), "0.68"); assert.equal(w("alt"), "0.58");
  assert.deepEqual(v.rang.slice(0, 2).map((l) => l.id), ["tenor", "bariton"]);
  assert.equal(v.art, "danach");
  assert.equal(v.text, "Am ehesten Tenor, danach Bariton.");
});

test("Vorschlag: höchstens 0,05 auseinander heißt „zwischen“ (die höhere Lage zuerst)", () => {
  const v = vorschlag({ lo: 46, hi: 67 });
  assert.ok(Math.abs(v.rang[0].wert - v.rang[1].wert) <= 0.05);
  assert.equal(v.art, "zwischen");
  assert.equal(v.text, "Am ehesten zwischen Tenor und Bariton.");
  assert.equal(vorschlag({ lo: 40, hi: 62 }).art, "danach", "genau Bass, die zweite ist weit weg");
  assert.equal(vorschlag({ lo: 40, hi: 62 }).erste.id, "bass");
  // Gleichstand: die höhere Lage steht vorn
  assert.equal(uebereinstimmung({ lo: 0, hi: 10 }, { lo: 0, hi: 10 }), 1);
  assert.equal(uebereinstimmung({ lo: 0, hi: 10 }, { lo: 20, hi: 30 }), 0);
});

test("Vorschlag: jede Messung bekommt eine Lage – die Mitte jeder Chorlage trifft sie selbst", () => {
  for (const l of CHORLAGEN) {
    const v = vorschlag({ lo: l.lo + 2, hi: l.hi - 2 });
    assert.ok(["danach", "zwischen"].includes(v.art), l.name);
    assert.ok([v.erste.id, v.zweite.id].includes(l.id), `${l.name} unter den ersten zwei`);
  }
});

test("Ergebnis: bequem ist der Umfang ohne je zwei Halbtöne, Zeile mit Tonnamen, Sprechlage gerundet", () => {
  const e = ergebnisRechnen({ sprech: 47.4, unten: [49, 48, 47, 46, 45, 44, 43, 42, 41], oben: [47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64], startUnten: 49, startOben: 47 });
  assert.deepEqual([e.lo, e.hi], [41, 64]);
  assert.deepEqual(e.bequem, { lo: 43, hi: 62 });
  assert.equal(e.umfangText, "Dein Umfang: F – e'");
  assert.equal(e.restText, " · bequem: G – d' · Sprechlage: H");
  assert.equal(e.zuWenig, false); assert.deepEqual(e.hinweise, []);
  assert.ok(e.vorschlag.text.startsWith("Am ehesten "));
});

test("Ergebnis: Umfang unter einer Oktave – kein Vorschlag; eine Richtung ohne Ton – der Startton ist die Grenze samt Satz", () => {
  const e = ergebnisRechnen({ sprech: 50, unten: [52, 51, 50], oben: [50, 51, 52, 53, 54], startUnten: 52, startOben: 50 });
  assert.equal(e.zuWenig, true); assert.equal(e.vorschlag, null); assert.equal(e.bequem, null);
  assert.equal(e.restText, " · Sprechlage: d");
  assert.equal(TEXTE.zuWenig, "Zu wenig Töne für einen Vorschlag – noch einmal messen.");
  const o = ergebnisRechnen({ sprech: 55, unten: [57, 56, 55, 54, 53, 52, 51, 50, 49, 48, 47, 46], oben: [], startUnten: 57, startOben: 55 });
  assert.equal(o.hi, 57, "nach oben gilt der höchste Startton als Grenze, hier der von „hinunter“");
  assert.deepEqual(o.hinweise, ["Nach oben habe ich keinen Ton gehört – die Grenze ist der Startton g."]);
  const keine = ergebnisRechnen({ sprech: 55, unten: [], oben: [], startUnten: 57, startOben: 55 });
  assert.equal(keine.hinweise.length, 2); assert.equal(keine.zuWenig, true);
});

test("Wortlaut aus dem Konzept: Anleitung und Hinweis", () => {
  assert.equal(TEXTE.sprech, "Zähl in normaler Lautstärke langsam von 1 bis 10.");
  assert.equal(TEXTE.singen, "Sing den Ton auf „a“ oder „o“ nach – in deiner eigenen Lage, ohne Kopfstimme.");
  assert.equal(TEXTE.hinweis, "Gemessen wird, welche Töne du heute schaffst – nicht, wie deine Stimme klingt. Tiefe Töne gehen am Morgen und ohne Einsingen oft schlechter; miss an zwei, drei Tagen.");
  assert.equal(TEXTE.zuLeise, "Ich höre dich nicht – näher ans Mikrofon und noch einmal zählen.");
});

test("Vorspielton: unter d (MIDI 50) das Timbre „bass“, sonst „voice“", () => {
  assert.equal(timbreFuer(49), "bass"); assert.equal(timbreFuer(36), "bass");
  assert.equal(timbreFuer(50), "voice"); assert.equal(timbreFuer(70), "voice");
  assert.match(readFileSync(join(DOCS, "js", "synth.js"), "utf8"), /else \{ \/\/ bass/, "synth.js kennt das Timbre bass");
});

// ------------------------------------------------------------------ Ablauf ohne Ton (Messpunkte von Hand)
// Ein kleines Gerüst: Uhr, vorgespielte Töne, gesetzte Bereiche
function geruest() {
  const g = { t: 0, gespielt: [], bereiche: [] };
  g.m = new Messung({ spiele: (m) => g.gespielt.push(m), bereich: (b) => g.bereiche.push(b) });
  // `dauer` Sekunden lang singen (m = MIDI oder null), Messpunkte alle 20 ms, die Uhr läuft mit
  g.lauf = (dauer, m) => { const n = Math.round(dauer / MESS.hop); for (let i = 0; i < n; i++) { g.t += MESS.hop; g.m.tick(g.t); g.m.frame(g.t, typeof m === "function" ? m() : m); } };
  return g;
}

test("Messung: Sprechlage braucht 2 s Stimme, sonst der Satz „Ich höre dich nicht“ und der Schritt beginnt neu", () => {
  const g = geruest(); g.m.starten(g.t);
  assert.equal(g.m.phase, "sprech"); assert.deepEqual(g.bereiche.at(-1), SPRECH_HZ);
  g.lauf(1.5, 47); g.m.knopf(g.t);
  assert.equal(g.m.phase, "sprech"); assert.equal(g.m.hinweis, TEXTE.zuLeise);
  assert.equal(g.m.stimmhaft, 0, "die Messpunkte sind weg, es wird neu gezählt");
  g.lauf(1, null); g.lauf(2.2, 47.3); g.m.knopf(g.t);
  assert.equal(g.m.phase, "intro"); assert.equal(g.m.hinweis, "");
  assert.equal(g.m.sprech.toFixed(1), "47.3", "Median der erkannten Tonhöhe");
});

test("Messung: Sprechlage ist der Median, einzelne Ausreißer zählen nicht", () => {
  const g = geruest(); g.m.starten(g.t);
  let i = 0; g.lauf(3, () => (++i % 10 === 0 ? 71 : 52 + (i % 3) * 0.1));   // jeder zehnte Wert eine Oktave und mehr daneben
  g.m.knopf(g.t);
  assert.ok(Math.abs(g.m.sprech - 52.1) < 0.2, `Sprechlage ${g.m.sprech}`);
});

test("Messung: hinunter ab zwei Halbtöne über der Sprechlage, 1 s im Band ±50 Cent = gehalten, dann einen Halbton tiefer", () => {
  const g = geruest(); g.m.starten(g.t);
  g.lauf(2.5, 50); g.m.knopf(g.t);                       // Sprechlage 50
  assert.equal(g.m.schritt, 2); assert.equal(g.m.richtung, "unten");
  g.m.knopf(g.t);                                         // „Weiter“ in der Anleitung
  assert.equal(g.m.phase, "hoeren"); assert.deepEqual(g.gespielt, [52]);
  assert.deepEqual(g.bereiche.at(-1), bereichFuer(52), "Erkennungsbereich je Zielton");
  g.lauf(MESS.vorlauf + MESS.vor + MESS.nachhall + 0.1, 52);   // Vorspielen und Nachhall
  assert.equal(g.m.phase, "singen");
  g.lauf(0.8, 52.3); assert.equal(g.m.phase, "singen", "nach 0,8 s noch nicht gehalten");
  g.lauf(0.4, 52.3); assert.equal(g.m.phase, "getroffen");
  assert.deepEqual(g.m.gehalten.unten, [52]);
  g.lauf(MESS.wechsel + 0.1, 52);
  assert.equal(g.m.phase, "hoeren"); assert.deepEqual(g.gespielt, [52, 51]);
});

test("Messung: ein Halbton daneben gilt nicht, auch nicht eine Oktave tiefer oder höher (keine Oktavfaltung)", () => {
  for (const falsch of [51, 53, 40, 64]) {
    const g = geruest(); g.m.starten(g.t); g.lauf(2.5, 50); g.m.knopf(g.t); g.m.knopf(g.t);
    g.lauf(MESS.vorlauf + MESS.vor + MESS.nachhall + 0.1, null);
    g.lauf(3, falsch);
    assert.equal(g.m.phase, "singen", `${falsch} statt 52 darf nicht zählen`);
    assert.deepEqual(g.m.gehalten.unten, []);
  }
});

test("Messung: Fehlversuch = Knopf „Schaff ich nicht“ oder 8 s ohne Treffer; zwei am selben Ton beenden die Richtung", () => {
  const g = geruest(); g.m.starten(g.t); g.lauf(2.5, 50); g.m.knopf(g.t); g.m.knopf(g.t);
  g.lauf(MESS.vorlauf + MESS.vor + MESS.nachhall + 0.1, null);
  assert.equal(g.m.knopfText, "Schaff ich nicht");
  g.m.knopf(g.t);                                          // erster Fehlversuch am Startton
  assert.equal(g.m.phase, "hoeren"); assert.equal(g.m.versuch, 1); assert.deepEqual(g.gespielt, [52, 52], "derselbe Ton noch einmal");
  g.lauf(MESS.vorlauf + MESS.vor + MESS.nachhall + 0.1, null);
  g.lauf(MESS.versuchZeit - 0.1, null); assert.equal(g.m.phase, "singen", "kurz vor 8 s");
  g.lauf(0.3, null);                                       // 8 s ohne Treffer = zweiter Fehlversuch
  assert.equal(g.m.phase, "intro"); assert.equal(g.m.richtung, "oben"); assert.equal(g.m.schritt, 3);
  assert.deepEqual(g.m.gehalten.unten, []);
});

test("Messung: „Ton nochmal“ spielt vor, zählt aber nicht als Fehlversuch; ein getroffener Ton setzt die Versuche zurück", () => {
  const g = geruest(); g.m.starten(g.t); g.lauf(2.5, 50); g.m.knopf(g.t); g.m.knopf(g.t);
  g.lauf(MESS.vorlauf + MESS.vor + MESS.nachhall + 0.1, null);
  g.m.nochmal(g.t); assert.deepEqual(g.gespielt, [52, 52]); assert.equal(g.m.versuch, 0); assert.equal(g.m.phase, "hoeren");
  g.m.knopf(g.t); assert.equal(g.m.versuch, 1);
  g.lauf(MESS.vorlauf + MESS.vor + MESS.nachhall + 0.1, 52);
  g.lauf(1.2, 52); assert.equal(g.m.phase, "getroffen"); assert.equal(g.m.versuch, 0);
});

test("Messung: ganzer Ablauf hinunter und hinauf bis zum Ergebnis", () => {
  const g = geruest(); g.m.starten(g.t);
  g.lauf(2.5, 50); g.m.knopf(g.t);
  const sing = (bis, richtung) => {   // bis zum Ton `bis` singen, danach gibt der Sänger auf
    g.m.knopf(g.t);
    for (let k = 0; k < 80 && g.m.phase !== "intro" && g.m.phase !== "fertig"; k++) {
      const z = g.m.ziel, geht = richtung < 0 ? z >= bis : z <= bis;
      if (geht) g.lauf(MESS.vorlauf + MESS.vor + MESS.nachhall + 1.4 + MESS.wechsel + 0.2, z);
      else { g.lauf(0.5, null); g.m.knopf(g.t); }
    }
  };
  sing(41, -1); assert.equal(g.m.phase, "intro"); assert.deepEqual(g.m.gehalten.unten, [52, 51, 50, 49, 48, 47, 46, 45, 44, 43, 42, 41]);
  sing(62, +1); assert.equal(g.m.phase, "fertig");
  const e = g.m.ergebnis;
  assert.deepEqual([e.lo, e.hi], [41, 62]); assert.equal(e.sprech, 50);
  assert.deepEqual(e.bequem, { lo: 43, hi: 60 });
  assert.equal(e.vorschlag.erste.id, "bass");
  assert.equal(g.m.laeuft, false);
});

// ------------------------------------------------------------------ Erkennung über die ganze Spanne (künstliche Töne)
// Ein Ton wie eine Stimme: Grundton mit Obertönen, leises Vibrato, Rauschen; Tonhöhe als Funktion der Zeit (MIDI)
function stimme(sr, dauer, pitch, { amp = 0.25, seed = 3 } = {}) {
  const n = Math.round(dauer * sr), out = new Float32Array(n);
  let ph = 0, z = seed >>> 0;
  const rnd = () => { z = (z * 1664525 + 1013904223) >>> 0; return z / 4294967296; };
  for (let i = 0; i < n; i++) {
    const t = i / sr, m = pitch(t);
    if (m == null) { out[i] = (rnd() * 2 - 1) * 0.0008; continue; }   // still: nur Raumrauschen
    ph += 2 * Math.PI * midiToHz(m + 0.04 * Math.sin(2 * Math.PI * 5.5 * t)) / sr;   // ±4 Cent Vibrato
    const env = Math.min(1, t / 0.04);
    out[i] = amp * env * (Math.sin(ph) + 0.35 * Math.sin(2 * ph) + 0.2 * Math.sin(3 * ph) + 0.08 * Math.sin(4 * ph)) + (rnd() * 2 - 1) * 0.0008;
  }
  return out;
}
// Samples blockweise an einen Analysator geben; liefert alle Messpunkte
function messen(ana, samples, t0 = 0, block = 960) {
  const out = [];
  for (let i = 0; i < samples.length; i += block) out.push(...ana.feed(samples.subarray(i, i + block), t0 + i / ana.sr));
  return out;
}
// geglättete Tonhöhe wie im Trainer: Median der letzten fünf Messpunkte, mindestens drei stimmhaft
function glatt(frames) {
  const out = [], letzte = [];
  for (const f of frames) {
    if (f.m == null) letzte.length = 0; else { letzte.push(f.m); if (letzte.length > 5) letzte.shift(); }
    out.push({ t: f.t, m: letzte.length >= 3 ? median(letzte) : null });
  }
  return out;
}

test("Erkennung gestuft: jeder Halbton vom großen C bis c''' (MIDI 36–84) im Bereich ±1,5 Oktaven, kein Oktavfehler", () => {
  const sr = 48000, fehler = [];
  for (let ziel = 36; ziel <= 84; ziel++) {
    const ana = new Analysator({ sr, range: bereichFuer(ziel) }); ana.setNoise(0.0008);
    const frames = glatt(messen(ana, stimme(sr, 0.9, () => ziel))).filter((f) => f.t > 0.5 && f.m != null);
    const md = median(frames.map((f) => f.m));
    if (frames.length < 10 || Math.abs(md - ziel) > 0.2) fehler.push(`${noteName(ziel)}: ${md == null ? "nichts" : md.toFixed(2)} (${frames.length} Messpunkte)`);
  }
  assert.deepEqual(fehler, []);
});

test("Erkennung gleitend: ein Glissando von MIDI 36 bis 84, der Bereich folgt dem Zielton, nie eine Oktave daneben", () => {
  const sr = 48000, dauer = 24, glide = (t) => 36 + (48 * t) / dauer, abschnitt = 0.5, fehler = [];
  const roh = stimme(sr, dauer, glide);
  for (let t0 = 0.5; t0 + abschnitt <= dauer; t0 += abschnitt) {
    const mitte = glide(t0 + abschnitt / 2), ziel = Math.round(mitte);
    const ana = new Analysator({ sr, range: bereichFuer(ziel) }); ana.setNoise(0.0008);
    // das Fenster der Erkennung füllt sich erst; davor liegt ein Stück Anlauf auf dem Ton
    const von = Math.round((t0 - 0.3) * sr), bis = Math.round((t0 + abschnitt) * sr);
    const fr = glatt(messen(ana, roh.subarray(von, bis), t0 - 0.3)).filter((f) => f.t >= t0 && f.m != null);
    if (fr.length < 5) { fehler.push(`${t0.toFixed(1)} s: zu wenig Messpunkte (${fr.length})`); continue; }
    const grob = fr.map((f) => Math.abs(f.m - glide(f.t)));
    if (Math.max(...grob) > 1.5) fehler.push(`${noteName(ziel)}: Abweichung ${Math.max(...grob).toFixed(2)} Halbtöne`);
  }
  assert.deepEqual(fehler, []);
});

test("Rechenzeit: ein Messpunkt mit dem gewählten Bereich ist nicht teurer als einer der Bass-Übung (48 kHz)", async () => {
  /* Eine feste Grenze in Millisekunden hängt an der Last des Rechners: läuft der Gesamtlauf neben anderen Programmen, rechnen
   * die Kerne bis zu viermal langsamer, und 3 ms wurden zufällig verfehlt. Verglichen wird darum mit der Übung „Bass“ des
   * Gesangstrainers (Bereich aus gesang.js: Lage ±14 Halbtöne), die heute schon am Handy läuft – beide im selben Moment
   * gemessen, je Messpunkt das schnellste Zehntel. Am leeren Rechner kostet die Messung 0,2- bis 0,8-mal so viel; der Umbau,
   * vor dem der Test schützt (ein Bereich über die ganze Spanne nach der Formel von gesang.js), kostet etwa 25-mal so viel.
   * Ein Durchgang, der die Grenze verfehlt, wird nach einer Pause wiederholt (höchstens sechsmal, der beste Wert je Ton zählt). */
  const sr = 48000, hop = Math.round(MESS.hop * sr), ziele = [28, 36, 43, 50, 57, 64, 72, 84, 96], beste = new Map();
  const bass = { fmin: Math.max(30, midiToHz(LAGEN.bass.lo - 14) * 0.95), fmax: midiToHz(LAGEN.bass.hi + 14) * 1.05 };
  const messe = (range, ton) => {
    const ana = new Analysator({ sr, range }); ana.setNoise(0.0008);
    const roh = stimme(sr, 1.2, () => ton);
    messen(ana, roh.subarray(0, sr * 0.6));              // Fenster füllen, Anlauf des JIT
    const gemessen = roh.subarray(Math.round(sr * 0.6)), zeiten = [];
    for (let k = 0; k + hop <= gemessen.length; k += hop) {
      const t0 = process.hrtime.bigint(), fr = ana.feed(gemessen.subarray(k, k + hop), 0.6 + k / sr);
      if (fr.length) zeiten.push(Number(process.hrtime.bigint() - t0) / 1e6);
    }
    zeiten.sort((a, b) => a - b);
    const schnell = zeiten.slice(0, Math.max(3, Math.ceil(zeiten.length / 10)));
    return schnell.reduce((a, b) => a + b, 0) / schnell.length;
  };
  const verhaeltnis = (ziel) => messe(bereichFuer(ziel), ziel) / messe(bass, 48);
  let teuer = [];
  for (let durchgang = 0; durchgang < 6; durchgang++) {
    if (durchgang) await new Promise((fertig) => setTimeout(fertig, 1500));
    for (const ziel of ziele) if (!(beste.get(ziel) <= 1)) beste.set(ziel, Math.min(beste.get(ziel) ?? Infinity, verhaeltnis(ziel)));
    teuer = ziele.filter((z) => !(beste.get(z) <= 1)).map((z) => `${noteName(z)}: ${beste.get(z).toFixed(2)}× Bass-Übung`);
    if (!teuer.length) break;
  }
  assert.deepEqual(teuer, []);
});

// ------------------------------------------------------------------ ganze Messung mit künstlicher Stimme (Regelkreis)
/* Eine Sängerin mit festem Umfang [lo, hi] (MIDI), die der Trainer hört: Sie spricht auf `sprech`, singt jeden Zielton nach, den sie
 * erreicht (nach kurzer Reaktionszeit); was darunter liegt, singt sie nicht (sie hält den tiefsten Ton, den sie hat), was darüber
 * liegt, singt sie – ohne Kopfstimme – eine Oktave tiefer (oktaveRunter) – und tippt dann „Schaff ich nicht“. */
function messeSaengerin({ lo, hi, sprech, oktaveRunter = true, sr = 16000 }) {
  let t = 0, phase = 0, z = 11;
  const rnd = () => { z = (z * 1664525 + 1013904223) >>> 0; return z / 4294967296; };
  const ana = new Analysator({ sr, range: SPRECH_HZ }); ana.setNoise(0.0008);
  const m = new Messung({ spiele: () => {}, bereich: (b) => ana.setRange(b) });
  const letzte = [], hop = Math.round(MESS.hop * sr);
  m.starten(t);
  let aufgegeben = 0;
  const ton = () => {   // was die Sängerin gerade singt (MIDI) oder null
    if (m.phase === "sprech") return sprech;
    if (m.phase !== "hoeren" && m.phase !== "singen" && m.phase !== "getroffen") return null;
    if (m.phase === "hoeren" && m.singenAb - t > 0.4) return null;     // hört erst zu
    if (m.ziel >= lo && m.ziel <= hi) return m.ziel;
    return m.ziel > hi ? (oktaveRunter && m.ziel - 12 >= lo - 5 ? m.ziel - 12 : null) : lo;
  };
  while (m.phase !== "fertig" && t < 900) {
    if (m.phase === "sprech" && t > 3 && m.stimmhaft >= MESS.sprechMin) m.knopf(t);
    else if (m.phase === "intro") m.knopf(t);
    else if (m.phase === "singen" && (m.ziel < lo || m.ziel > hi) && t - m.tStart > 2) { m.knopf(t); aufgegeben++; }
    const ziel = ton(), block = new Float32Array(hop);
    for (let i = 0; i < hop; i++) {
      const f = ziel == null ? null : midiToHz(ziel + 0.05 * Math.sin(2 * Math.PI * 5.5 * (t + i / sr)));
      if (f != null) phase += 2 * Math.PI * f / sr;
      block[i] = f == null ? (rnd() * 2 - 1) * 0.0008 : 0.25 * (Math.sin(phase) + 0.35 * Math.sin(2 * phase) + 0.2 * Math.sin(3 * phase)) + (rnd() * 2 - 1) * 0.0008;
    }
    for (const fr of ana.feed(block, t)) {
      if (fr.m == null) letzte.length = 0; else { letzte.push(fr.m); if (letzte.length > 5) letzte.shift(); }
      m.frame(fr.t, letzte.length >= 3 ? median(letzte) : null);
    }
    t += MESS.hop; m.tick(t);
  }
  return { m, t, aufgegeben };
}

test("Ganze Messung mit künstlicher Stimme: Bariton (G–e', spricht auf d) – tiefster und höchster Ton stimmen", () => {
  const { m, t } = messeSaengerin({ lo: 43, hi: 64, sprech: 50 });
  assert.equal(m.phase, "fertig", `nach ${t.toFixed(0)} s nicht fertig`);
  assert.deepEqual([m.ergebnis.lo, m.ergebnis.hi], [43, 64]);
  assert.equal(m.ergebnis.sprech, 50);
  assert.ok(["bariton", "tenor"].includes(m.ergebnis.vorschlag.erste.id), m.ergebnis.vorschlag.text);
  assert.ok(t < 360, `Dauer ${t.toFixed(0)} s`);
});

test("Ganze Messung: hohe Stimme (a–h'') – die Oktave tiefer, die sie oben singt, zählt nicht", () => {
  const { m, t } = messeSaengerin({ lo: 57, hi: 83, sprech: 57 });
  assert.equal(m.phase, "fertig", `nach ${t.toFixed(0)} s nicht fertig`);
  assert.equal(m.ergebnis.hi, 83, "höchster Ton ohne Oktavfehler");
  assert.equal(m.ergebnis.lo, 57);
  assert.ok(["sopran", "mezzo"].includes(m.ergebnis.vorschlag.erste.id), m.ergebnis.vorschlag.text);
});

test("Ganze Messung: tiefe Stimme (großes C bis f, spricht auf G) – tiefste Töne bis MIDI 36 gehört", () => {
  const { m, t } = messeSaengerin({ lo: 36, hi: 53, sprech: 43 });
  assert.equal(m.phase, "fertig", `nach ${t.toFixed(0)} s nicht fertig`);
  assert.deepEqual([m.ergebnis.lo, m.ergebnis.hi], [36, 53]);
  assert.equal(m.ergebnis.vorschlag.erste.id, "bass");
});

// ------------------------------------------------------------------ Stufe 2: letzte Messung merken, „Meine“
test("Gemerkte Messung: nur tiefster und höchster Ton, Sprechlage und Datum; Schreiben und Lesen sind umkehrbar", () => {
  assert.equal(STIMMLAGE_KEY, "vk.gesang.stimmlage");
  const e = ergebnisAus({ lo: 41, hi: 64, sprech: 47.4 });
  const text = messungText(e, new Date(2026, 11, 21, 9, 30));
  assert.deepEqual(JSON.parse(text), { lo: 41, hi: 64, sprech: 47, datum: "2026-12-21" });
  assert.deepEqual(messungLesen(text), { lo: 41, hi: 64, sprech: 47, datum: "2026-12-21" });
  assert.equal(datumText("2026-12-21"), "21.12.2026"); assert.equal(datumText("2027-01-05"), "5.1.2027");
  assert.equal(ergebnisAus(messungLesen(text)).umfangText, e.umfangText, "aus dem Gemerkten entsteht dieselbe Anzeige");
});

test("Gemerkte Messung: fehlender oder kaputter Eintrag heißt „noch nicht gemessen“", () => {
  const gut = { lo: 41, hi: 64, sprech: 47, datum: "2026-12-21" };
  for (const schlecht of [null, undefined, "", "x", "null", "[]", "{}", "7", '{"lo":41}', JSON.stringify({ ...gut, lo: 64, hi: 41 }), JSON.stringify({ ...gut, lo: "41" }),
    JSON.stringify({ ...gut, hi: 41.5 }), JSON.stringify({ ...gut, sprech: null }), JSON.stringify({ ...gut, datum: "gestern" }), JSON.stringify({ ...gut, datum: "2026-13-45" }),
    JSON.stringify({ ...gut, datum: 20261221 }), JSON.stringify({ ...gut, hi: 400 })])
    assert.equal(messungLesen(schlecht), null, String(schlecht));
  assert.deepEqual(messungLesen(JSON.stringify({ ...gut, zusatz: 1 })), gut, "Unbekanntes wird ignoriert");
});

test("Meine: bequemer Bereich der Messung, erst ab 14 Halbtönen Breite (E-10), sonst nicht", () => {
  assert.equal(MEINE_MIN, 14);
  assert.deepEqual(meineLage({ lo: 41, hi: 64 }), { name: "Meine", lo: 43, hi: 62, meine: true });
  assert.ok(meineLage({ lo: 40, hi: 58 }), "Umfang 18 → bequem 14: gerade noch");
  assert.equal(meineLage({ lo: 40, hi: 57 }), null, "Umfang 17 → bequem 13: zu schmal");
  assert.equal(meineLage({ lo: 50, hi: 55 }), null);
  assert.equal(meineLage(null), null); assert.equal(meineLage({}), null);
  // „Meine“ trägt alle Zugriffe des Trainers: Bereiche und Zieltöne bleiben darin
  const b = bereichVon(meineLage({ lo: 41, hi: 64 }), "tief");
  assert.ok(b.lo >= 43 && b.hi <= 62 && b.hi - b.lo >= 9);
});

test("Lage auflösen: „meine“ aus der Messung, ohne Messung oder bei zu schmalem Bereich und bei Unbekanntem auf Alt", () => {
  const m = { lo: 41, hi: 64 };
  assert.equal(lageAus("meine", m).lo, 43);
  assert.equal(lageAus("meine", null), LAGEN.alt, "gemerkte Einstellung „meine“ nach gelöschter Messung");
  assert.equal(lageAus("meine", { lo: 50, hi: 60 }), LAGEN.alt);
  assert.equal(lageAus("bass", m), LAGEN.bass); assert.equal(lageAus("bariton", null), LAGEN.bariton);
  assert.equal(lageAus("gibts-nicht", m), LAGEN.alt); assert.equal(lageAus(undefined, m), LAGEN.alt);
  assert.equal(lageName("meine"), "Meine"); assert.equal(lageName("bass"), "Bass");
});

test("Bestwert-Schlüssel: „Meine“ trägt den Bereich, die anderen Lagen bleiben wie bisher", () => {
  assert.equal(`sequenz:dreiklang:${lageSchluessel("meine", { lo: 43, hi: 62 })}`, "sequenz:dreiklang:meine:43-62");
  assert.equal(`sequenz:dreiklang:${lageSchluessel("alt", LAGEN.alt)}`, "sequenz:dreiklang:alt");
  assert.equal(`sequenz:ganzton:${lageSchluessel("bariton", LAGEN.bariton)}`, "sequenz:ganzton:bariton");
  const gesang = readFileSync(join(DOCS, "gesang", "gesang.js"), "utf8");
  assert.match(gesang, /`sequenz:\$\{cfg\.seq\}:\$\{lageSchluessel\(cfg\.lage, lageAkt\(\)\)\}`/, "der Trainer benutzt ihn");
  assert.equal((gesang.match(/LAGEN\[cfg\.lage\]/g) || []).length, 1, "alle Zugriffe auf die Lage gehen über lageAkt() – nur die Prüfung der gemerkten Einstellung nicht");
});

test("Zeile der Wahl kennt „Meine“", () => {
  assert.equal(wahlZeile({ uebung: "treffen", lage: "meine", bereich: "ganz", sprung: "klein" }), "Zufall · Meine · ganzer Umfang · Sprünge klein");
  assert.equal(wahlZeile({ uebung: "sequenz", lage: "meine" }, { sequenz: "Dur-Tonleiter" }), "Sequenz · Meine · Dur-Tonleiter");
});

test("Alter Stand bleibt lesbar: gemerkte Einstellungen mit den alten Lagen gelten weiter", () => {
  for (const alt of ["sopran", "alt", "tenor", "bass"]) assert.equal(lageAus(alt, null), LAGEN[alt]);
  assert.equal(lageSchluessel("bass", LAGEN.bass), "bass", "Bestwerte der alten Lagen behalten ihren Schlüssel");
});

test("Messung: unter Rückstand endet ein Versuch erst, wenn auch so weit gehört ist – spät erkannte Punkte zählen noch", () => {
  const g = geruest(); g.m.starten(g.t); g.lauf(2.5, 50); g.m.knopf(g.t); g.m.knopf(g.t);
  g.lauf(MESS.vorlauf + MESS.vor + MESS.nachhall + 0.1, null);
  assert.equal(g.m.phase, "singen");
  const tStart = g.m.tStart;
  g.m.tick(tStart + MESS.versuchZeit + 0.3, 0.5);      // die Zeit ist um, aber 0,5 s sind noch unterwegs
  assert.equal(g.m.phase, "singen"); assert.equal(g.m.versuch, 0);
  g.m.tick(tStart + MESS.versuchZeit + 0.6, 0.5);
  assert.equal(g.m.versuch, 1, "jetzt ist so weit gehört");
});
