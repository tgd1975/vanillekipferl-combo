// Rechenteil von tools/trainer-vergleich.mjs: welche Fälle es gibt, wie eine künstliche Aufnahme dazu entsteht, wie sie durch
// Erkennung und Bewertung einer Fassung geht und wie zwei Ergebnisse Note für Note verglichen werden. Läuft in Worker-Fäden
// (unten), die Funktionen sind auch einzeln benutzbar (tests/trainer-vergleich.test.mjs).
import { isMainThread, parentPort, workerData } from "node:worker_threads";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { render, klangFuer, zufall } from "../tests/klang.mjs";

export const SR = 48000;
const RAUSCHEN = 0.0008;   // gemessenes Grundrauschen, wie in den Tests des Trainers
const VORLAUF = 0.5;       // Sekunden vor der ersten Note
const JITTER = 0.03;       // Sekunden: so ungenau kommen die Anschläge auch ohne Fehler
const ARTEN = ["rein", "klingend", "fehler", "verschoben", "akkord"];
export { ARTEN };

// ------------------------------------------------------------------ Fälle

const KLINGT = new Set(["saite", "bass", "klavier"]);   // nur diese Klänge können liegen bleiben (klang.mjs, `ring`)

const ABSCHNITT = 20, GANZ = 45;   // Sekunden beim Originaltempo: Stücke über GANZ werden in Abschnitte von rund ABSCHNITT geteilt

// Die Abschnitte eines Stücks, an Taktgrenzen: [[von, bis], …] in ganzen Noten
export function abschnitte(song) {
  const dauer = song.length * 60 / song.tempo / song.beatLength, n = dauer > GANZ ? Math.round(dauer / ABSCHNITT) : 1;
  const takt = (t) => (song.pickup || 0) + Math.round((t - (song.pickup || 0)) / song.barLength) * song.barLength;
  const grenzen = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? 0 : i === n ? song.length : takt(i * song.length / n)));
  return grenzen.slice(1).map((bis, i) => [grenzen[i], bis]).filter(([von, bis]) => bis > von);
}

/* Die Fälle einer Stimme: {art, faktor (Tempo als Vielfaches des Originals), ring, seed, versatz, akkord (Halbtöne), von, bis}.
 * `empfindlich`: Stimmen mit Zweiklängen oder dichten Anschlägen (akkordeFuer, flussFuer) – dort kippt die Erkennung am
 * ehesten, sie bekommen mehr Fälle. `tempi`, `arten`, `seeds` schränken ein oder ersetzen die Vorgabe. `teile` (abschnitte):
 * bei langen Stücken nimmt jeder Fall reihum nur einen Abschnitt (bei weniger Fällen als Abschnitten werden benachbarte
 * zusammengelegt), dazu läuft „rein“ im Originaltempo in jedem Abschnitt; gründlich läuft jeder über das ganze Stück. */
export function faelleFuer(part, { gruendlich = false, empfindlich = false, tempi = null, arten = null, seeds = null, teile = null } = {}) {
  const klingt = KLINGT.has(klangFuer(part)), zweiklang = part.notes.some((n) => n.alt?.length);
  const plan = [];   // [art, faktor, seed, zusatz]
  const dazu = (art, faktoren, saat, zusatz = {}) => {
    for (const faktor of tempi || faktoren) for (const seed of seeds || saat) plan.push({ art, faktor, seed, ...zusatz });
  };
  if (gruendlich) {
    const alle = [0.5, 0.7, 0.85, 1, 1.15, 1.3, 1.45, 1.6];
    dazu("rein", alle, [3, 5]);
    dazu("klingend", alle, [1, 4]);
    dazu("fehler", [0.5, 1, 1.6], [3, 11]);
    dazu("fehler", [1], [13], { liegt: true });
    dazu("verschoben", [1], [3], { versatz: 0.45 });
    dazu("verschoben", [1], [3], { versatz: -0.25 });
    for (const akkord of [-5, -1, 1, 5]) dazu("akkord", [1], [7], { akkord });
  } else if (tempi || seeds) {
    dazu("rein", [1], [3]);
    dazu("klingend", [1], [5]);
    dazu("fehler", [1], [3]);
    dazu("verschoben", [1], [3], { versatz: 0.45 });
    dazu("akkord", [1], [7], { akkord: -5 });
  } else {
    dazu("rein", [0.5], [1]);
    dazu("rein", [1], [3]);
    dazu("rein", [1.6], [4]);
    dazu("klingend", [0.7], [1]);
    dazu("fehler", [1], [3]);
    dazu("verschoben", [1], [3], { versatz: 0.45 });
    dazu("akkord", [1], [7], { akkord: -5 });
    if (empfindlich) {
      dazu("rein", [1], [5]);
      dazu("rein", [1.3], [5, 1]);
      dazu("klingend", [0.7], [4, 5]);
      dazu("klingend", [1], [5]);
      dazu("klingend", [1.6], [3]);
    }
  }
  const faelle = plan
    .filter((f) => (klingt || f.art !== "klingend") && (zweiklang || f.art !== "akkord"))
    .filter((f) => !arten || arten.includes(f.art))
    .map((f) => ({ ...f, ring: f.art === "klingend" || (!!f.liegt && klingt) }));
  const n = gruendlich || !teile ? 1 : Math.min(teile.length, faelle.length);
  if (n < 2) return faelle;
  const stueck = (k) => ({ von: teile[Math.floor(k * teile.length / n)][0], bis: teile[Math.floor((k + 1) * teile.length / n) - 1][1], teil: k + 1 });
  const verteilt = faelle.map((f, i) => ({ ...f, ...stueck(i % n) }));
  // sauber gespielt muss jede Stelle einmal gehört werden, sonst fiele ein Fehler dort nur bei manchen Fallarten auf
  const basis = faelle.find((f) => f.art === "rein" && f.faktor === 1) || faelle.find((f) => f.art === "rein");
  for (let k = 0; basis && k < n; k++) {
    const da = (f) => f.art === "rein" && f.faktor === basis.faktor && f.seed === basis.seed && f.teil === k + 1;
    if (!verteilt.some(da)) verteilt.push({ ...basis, ...stueck(k) });
  }
  return verteilt;
}

export const zahl = (x) => String(x).replace(".", ",");
export const fallName = (f) => `${f.art}${f.akkord ? (f.akkord > 0 ? "+" : "") + f.akkord : ""}${f.versatz < 0 ? "-früh" : ""} ${zahl(+f.faktor.toFixed(2))}×${f.liegt && f.ring ? " liegend" : ""} s${f.seed}${f.teil ? ` A${f.teil}` : ""}`;

// Sekunden Aufnahme dieses Falls (für die Reihenfolge und die Frage, ob der Lauf klein ist)
export const dauerVon = (song, fall) => ((fall.bis ?? song.length) - (fall.von ?? 0)) * 60 / tempoVon(song, fall) / song.beatLength + VORLAUF + 1.5;
// Tempo wie der Regler der Übungsseite: ganze Schläge
const tempoVon = (song, fall) => Math.max(1, Math.round(song.tempo * fall.faktor));

// ------------------------------------------------------------------ Aufnahme

/* Was bei den Noten der Stimme (Ziel-Noten in ihrer Reihenfolge) absichtlich danebengeht: je Index {weg | ton (Halbtöne) |
 * spaet (Sekunden)} samt `soll`, dem Urteil, das dafür richtig wäre. Falsche Töne gehen nur auf Noten, unter denen nichts
 * mehr klingt (`frei`), sonst zählt ohnehin nur der Einsatz. */
export function fehlerPlan(part, ziel, fall, spw, frei) {
  const out = new Map();
  if (fall.art === "akkord") {
    ziel.forEach((n, i) => { if (n.alt?.length) out.set(i, { ton: fall.akkord, soll: "falsch" }); });
    return out;
  }
  if (fall.art !== "fehler") return out;
  const rnd = zufall(fall.seed * 31 + 5), sorten = ["falsch", "weg", "spaet", "halb", "weg", "weit"];
  let k = Math.floor(rnd() * sorten.length);
  for (let i = 1 + Math.floor(rnd() * 3); i < ziel.length; i += 4 + Math.floor(rnd() * 3)) {
    let sorte = sorten[k++ % sorten.length];
    if ((sorte === "falsch" || sorte === "halb") && (part.kind === "shaker" || !frei(ziel[i]))) sorte = "spaet";
    const abstand = ((ziel[i + 1]?.t ?? ziel[i].t + ziel[i].d) - ziel[i].t) * spw;
    if (sorte === "weg") out.set(i, { weg: true, soll: "fehlt" });
    else if (sorte === "falsch") out.set(i, { ton: 2, soll: "falsch" });
    else if (sorte === "halb") out.set(i, { ton: -1, soll: "falsch" });
    // spät: 0,26 s, wo das Suchfenster der Note das hergibt, sonst der halbe Abstand zur nächsten
    else if (sorte === "spaet") out.set(i, { spaet: abstand * 0.65 > 0.31 ? 0.26 : abstand / 2, soll: "spaet" });
    else out.set(i, { spaet: abstand * 0.8 + 0.1, soll: "spaet" });
  }
  return out;
}

// Die künstliche Aufnahme eines Falls: {samples, spw, soll (je Ziel-Note das richtige Urteil oder "ok")}
export function aufnahme(song, part, ziel, fall, frei) {
  const spw = 60 / tempoVon(song, fall) / song.beatLength, rnd = zufall(fall.seed), klang = klangFuer(part);
  // gespielt wird jede Anschlagzeit nur einmal, auch wenn die beiden Fassungen dort verschiedene Noten werten
  const stellen = [];
  const stelle = ziel.map((n) => { if (!stellen.length || n.t - stellen.at(-1).t > 1e-6) stellen.push(n); return stellen.length - 1; });
  const fehler = fehlerPlan(part, stellen, fall, spw, frei), versatz = fall.versatz || 0, ev = [];
  const soll = stelle.map((i) => fehler.get(i)?.soll ?? (fall.art === "verschoben" ? (versatz > 0 ? "spaet" : "frueh") : "ok"));
  stellen.forEach((n, i) => {
    const f = fehler.get(i) || {};
    if (f.weg) return;
    const t = Math.max(0, (n.t - (fall.von ?? 0)) * spw + VORLAUF + (rnd() * 2 - 1) * JITTER + (f.spaet || 0) + versatz);
    const d = Math.max(0.08, (n.d * spw - (f.spaet || 0)) * 0.95);
    for (const o of part.notes.filter((o) => Math.abs(o.t - n.t) < 1e-6)) {
      ev.push({ t, d, m: o.m + (f.ton || 0), klang, ...(fall.ring && { ring: 2 }) });
    }
  });
  return { samples: render(ev, { sr: SR, dauer: dauerVon(song, fall) + Math.max(0, versatz) }), spw, soll };
}

// ------------------------------------------------------------------ eine Fassung

export async function fassungLaden(ordner) {
  const url = (name) => pathToFileURL(join(ordner, "docs", "js", name)).href;
  return { e: await import(url("erkennung.js")), b: await import(url("bewertung.js")) };
}

// Womit die Übungsseite den Analysator je Stimme einstellt, je Einstellung die Funktion dafür (dazu das Grundrauschen aus dem
// Mikro-Check). tests/trainer-vergleich.test.mjs hält das gegen docs/viewer/viewer.js: eine neue Einstellung der Seite gehört
// auch hierher.
export const EINSTELLUNGEN = { range: "rangeFor", deckel: "rauschdeckel", fluss: "flussFuer", akkorde: "akkordeFuer" };

// Die Einstellungen des Analysators wie auf der Übungsseite dieser Fassung; was es dort noch nicht gibt, entfällt
export function einstellungen({ e, b }, part) {
  return Object.fromEntries(Object.entries(EINSTELLUNGEN).map(([name, f]) =>
    [name, f === "rangeFor" ? e[f](part) : f === "rauschdeckel" ? b[f]?.(part, RAUSCHEN) : b[f]?.(part)]));
}

function erkennen(fassung, part, samples) {
  const { range, ...rest } = einstellungen(fassung, part);
  const a = new fassung.e.Analysator({ sr: SR, range });
  a.setNoise(RAUSCHEN);
  for (const [k, v] of Object.entries(rest)) if (v !== undefined) a[k] = v;
  for (let i = 0; i < samples.length; i += 1024) a.feed(samples.subarray(i, i + 1024), i / SR);
  return a.frames;
}

export const kennzeichen = (n) => `${n.t.toFixed(5)}|${n.m}`;

// wie die Übungsseite, wenn man nur einen Abschnitt aufnimmt: von/bis, die Zeit zählt ab dessen Anfang
function bewerten(fassung, song, part, frames, spw, { von = 0, bis = song.length }) {
  const r = fassung.b.bewerte(part, frames, { from: von, to: bis, spw, barLength: song.barLength, pickup: song.pickup || 0,
    beatLength: song.beatLength, laenge: song.length, zuSong: (t) => von + (t - VORLAUF) / spw });
  return {
    noten: new Map(r.noten.map((x) => [kennzeichen(x.n), { urteil: x.urteil, stufe: x.stufe, zeichen: x.zeichen, hinweis: x.hinweis }])),
    pausen: new Map((r.pausen || []).map((p) => [`${p.von.toFixed(5)}|${p.bis.toFixed(5)}`, { stufe: p.stufe, grund: p.grund }])),
    versatz: r.verschoben ? Math.round(r.verschoben * 10) / 10 : 0,
  };
}

// ------------------------------------------------------------------ Vergleich

// Abstand eines Urteils vom richtigen: 0 = genau so, wie es sein soll
export function abstand(r, soll) {
  if (soll === "ok") return { ok: 0, near: 1 }[r.stufe] ?? 2;
  if (r.urteil === soll) return 0;
  return r.stufe === "ok" ? 2 : 1;
}

const PAUSE_RANG = { ok: 0, null: 1, bad: 2 };
const gleich = (a, b) => a.urteil === b.urteil && a.stufe === b.stufe && a.zeichen === b.zeichen && a.hinweis === b.hinweis;

/* Zwei Ergebnisse derselben Aufnahme Note für Note. `ziel`: die Ziel-Noten, `soll` je Note das richtige Urteil;
 * `pausenStill`: die Aufnahme ist in den Pausen still, dort ist „still ✓“ richtig. Liefert {richtig: [vorher, nachher],
 * noten, abweichungen: [{wie: "schlechter"|"besser"|"anders", t, m (null: Pause), alt, neu, soll}]}. */
export function vergleiche(alt, neu, ziel, soll, { pausenStill = false } = {}) {
  const abweichungen = [], richtig = [0, 0];
  ziel.forEach((n, i) => {
    const k = kennzeichen(n), a = alt.noten.get(k), b = neu.noten.get(k);
    if (a && abstand(a, soll[i]) === 0) richtig[0]++;
    if (b && abstand(b, soll[i]) === 0) richtig[1]++;
    const eintrag = (wie, x, y) => abweichungen.push({ wie, t: n.t, m: n.m, alt: x, neu: y, soll: soll[i] });
    if (!a || !b) { eintrag(a ? "schlechter" : "anders", a ? a.urteil : "nicht bewertet", b ? b.urteil : "nicht bewertet"); return; }
    if (gleich(a, b)) return;
    const da = abstand(a, soll[i]), db = abstand(b, soll[i]);
    const text = (r) => (r.urteil === a.urteil && r.urteil === b.urteil ? `${r.urteil} „${r.hinweis}“` : r.urteil);
    eintrag(db > da ? "schlechter" : db < da ? "besser" : "anders", text(a), text(b));
  });
  for (const k of new Set([...alt.pausen.keys(), ...neu.pausen.keys()])) {
    const a = alt.pausen.get(k), b = neu.pausen.get(k), t = +k.split("|")[0];
    if (a?.stufe === b?.stufe && !!a === !!b) continue;
    const text = (p) => (!p ? "keine Pause" : p.stufe ?? `nicht gewertet (${p.grund})`);
    let wie = "anders";
    if (pausenStill && a && b) wie = PAUSE_RANG[b.stufe] > PAUSE_RANG[a.stufe] ? "schlechter" : "besser";
    abweichungen.push({ wie, t, m: null, alt: text(a), neu: text(b), soll: "ok" });
  }
  if (alt.versatz !== neu.versatz) abweichungen.push({ wie: "anders", t: 0, m: null, alt: `Versatz ${zahl(alt.versatz)} s`, neu: `Versatz ${zahl(neu.versatz)} s`, soll: "ok", ganz: true });
  return { richtig, noten: ziel.length, abweichungen };
}

const in_ = (name, was) => { try { return was(); } catch (e) { throw new Error(`Fassung ${name}: ${e.message}`); } };

// Die Ziel-Noten beider Fassungen zusammen: was nur noch eine davon wertet, wird trotzdem gespielt und verglichen
export function zielBeider(alt, neu, part, von, bis) {
  const alle = new Map();
  for (const [name, f] of [["vorher", alt], ["nachher", neu]]) {
    for (const n of in_(name, () => f.b.zielNoten(part, von, bis))) alle.set(kennzeichen(n), n);
  }
  return [...alle.values()].sort((a, b) => a.t - b.t);
}

/* Ein Fall durch beide Fassungen. `gleicheErkennung`: deren Erkennung ist Byte für Byte dieselbe – dann wird bei gleichen
 * Einstellungen nur einmal erkannt. Fehler in einer Fassung kommen mit ihrem Namen. */
export function rechne(alt, neu, song, part, fall, gleicheErkennung = false) {
  const ziel = zielBeider(alt, neu, part, fall.von ?? 0, fall.bis ?? song.length);
  const frei = (n) => !neu.b.klingtNoch?.(part, n);
  const { samples, spw, soll } = aufnahme(song, part, ziel, fall, frei);
  const teilen = gleicheErkennung && JSON.stringify(einstellungen(alt, part)) === JSON.stringify(einstellungen(neu, part));
  const fNeu = in_("nachher", () => erkennen(neu, part, samples));
  const fAlt = teilen ? fNeu : in_("vorher", () => erkennen(alt, part, samples));
  const a = in_("vorher", () => bewerten(alt, song, part, fAlt, spw, fall));
  const b = in_("nachher", () => bewerten(neu, song, part, fNeu, spw, fall));
  return vergleiche(a, b, ziel, soll, { pausenStill: !fall.ring && (fall.art === "rein" || fall.art === "verschoben") });
}

// ------------------------------------------------------------------ Worker-Faden

if (!isMainThread && workerData?.trainerVergleich) {
  const { alt, neu, songs, gleicheErkennung } = workerData;
  const fassungen = Promise.all([fassungLaden(alt), fassungLaden(neu)]);
  parentPort.on("message", async ({ nr, song, part, fall }) => {
    try {
      const [a, b] = await fassungen;
      parentPort.postMessage({ nr, ergebnis: rechne(a, b, songs[song], songs[song].parts[part], fall, gleicheErkennung) });
    } catch (e) {
      parentPort.postMessage({ nr, fehler: e.message });
    }
  });
}
