// Schnelle Noten: Sechzehntel-Arpeggien einer Gitarre über einem liegenden Bass (♩ = 70 bis 130, Abstand 0,21 bis 0,115 s).
// Der Pegel springt dort beim Anschlag kaum (zwei, drei Töne klingen nach), die Tonhöhe zählt über klingenden Tönen nicht
// (Überlappungsregel, ueberlappung.test.mjs): Einsätze kommen deshalb aus dem spektralen Fluss (Analysator.fluss, flussFuer)
// und „im Takt“ gilt bei dichten Noten nur bis zu einem Anteil des Abstands (TAKT_ANTEIL). Das Stück ist erfunden (a-Moll
// und E-Dur, 2/4, Basshalbe, sieben Sechzehntel darüber); die Noten der Stücke der Combo stehen nie in diesen Tests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Analysator, rangeFor, median } from "../docs/js/erkennung.js";
import { bewerte, zielNoten, klingtNoch, rauschdeckel, flussFuer, akkordeFuer, TAKT_ANTEIL } from "../docs/js/bewertung.js";
import { render, zufall } from "./klang.mjs";
import { stuecke } from "./stuecke.mjs";

const SR = 48000;
const STRINGS = [{ n: 1, name: "e", m: 64 }, { n: 2, name: "H", m: 59 }, { n: 3, name: "G", m: 55 }, { n: 4, name: "D", m: 50 }, { n: 5, name: "A", m: 45 }, { n: 6, name: "E", m: 40 }];

// Takte (2/4, in ganzen Noten 0,5 lang): Bass als Halbe, dann ab dem zweiten Sechzehntel sieben Sechzehntel darüber.
// a-Moll: c' e' a' e' c' e' a', E-Dur mit Gis: h e' gis' e' h e' gis' – das e' kommt in jedem Takt dreimal, auch zweimal hintereinander
// über demselben noch klingenden Ton.
const AM = { bass: 45, oben: [60, 64, 69, 64, 60, 64, 69] }, E = { bass: 40, oben: [59, 64, 68, 64, 59, 64, 68] };
const TAKTE = [AM, AM, E, E, AM, AM, E, AM];
function arpeggio() {
  const notes = [];
  TAKTE.forEach((t, b) => {
    notes.push({ t: b * 0.5, d: 0.5, m: t.bass, s: t.bass === 45 ? 5 : 6, f: 0 });
    t.oben.forEach((m, i) => notes.push({ t: b * 0.5 + (i + 1) / 16, d: 1 / 16, m, s: 1, f: 0 }));
  });
  return { id: "probe-arpeggio", tempo: 100, beatLength: 0.25, barLength: 0.5, pickup: 0, length: TAKTE.length * 0.5,
    parts: [{ id: "gitarre", name: "Gitarre", kind: "fretted", role: "uebrige", noGrip: true, strings: STRINGS, notes }] };
}
const song = arpeggio();
const part = song.parts[0];
const mitTempo = (tempo) => ({ ...song, tempo });

function analysiere(samples, p) {
  const a = new Analysator({ sr: SR, range: rangeFor(p) });
  a.setNoise(0.0008);
  a.deckel = rauschdeckel(p, 0.0008);   // wie im Viewer
  a.fluss = flussFuer(p);
  a.akkorde = akkordeFuer(p);
  for (let i = 0; i < samples.length; i += 1024) a.feed(samples.subarray(i, i + 1024), i / SR);
  return a.frames;
}

// Verzögerung wie der Mikro-Check: der Abstand zwischen Anschlag und gemeldetem Einsatz (Median über einzelne, freie Anschläge),
// im Trainer wird er beim Bewerten abgezogen (zuSong). Ohne ihn wären alle Einsätze um die Reaktionszeit des Pegelfensters „zu spät“.
function verzoegerung(p) {
  const ev = [0, 1, 2, 3, 4, 5].map((k) => ({ t: 0.5 + k * 0.8, d: 0.5, m: 57, klang: "saite" }));
  const fr = analysiere(render(ev, { sr: SR, dauer: 5.5 }), p).filter((f) => f.onset);
  return median(ev.map((e) => { const o = fr.find((f) => f.ot > e.t - 0.05 && f.ot < e.t + 0.4); return o.ot - e.t; }));
}

function lauf(p, tempo, { fehler = {}, jitter = 0.03, seed = 3 } = {}) {
  const spw = 60 / tempo / song.beatLength, rnd = zufall(seed), lat = verzoegerung(p), ev = [];
  zielNoten(p).forEach((n, i) => {
    const f = fehler[i] || {};
    if (f.weg) return;
    ev.push({ t: n.t * spw + 0.5 + (rnd() * 2 - 1) * jitter + (f.spaet || 0), d: Math.max(0.08, (n.d * spw - (f.spaet || 0)) * 0.95), m: n.m + (f.halbtoene || 0), klang: "saite" });
  });
  const s = render(ev, { sr: SR, dauer: song.length * spw + 1.5 });
  return bewerte(p, analysiere(s, p), { spw, barLength: song.barLength, pickup: song.pickup, zuSong: (t) => (t - 0.5 - lat) / spw });
}
const beschreibung = (x) => `${x.urteil}${x.dt != null ? ` dt=${(x.dt * 1000).toFixed(0)}ms` : ""}${x.cents != null ? ` ${x.cents}ct` : ""}`;

test("Probe-Arpeggio: die Stimme hat dichte Anschläge über klingendem Ton, kein Stück der Combo bei langsamen Noten", () => {
  assert.equal(flussFuer(part), true);
  assert.equal(rangeFor(part).fmin < 80, true);
  assert.ok(part.notes.some((n) => klingtNoch(part, n)));
  // Gesang, Schüttelei, Klavier und Saitenstimmen ohne Sechzehntel über klingendem Ton bleiben bei den Pegelsprüngen
  for (const s of stuecke) for (const p of s.parts) {
    if (p.kind !== "fretted") assert.equal(flussFuer(p), false, `${s.id}/${p.id}`);
  }
  assert.equal(flussFuer({ ...part, kind: "voice" }), false);
  const achtel = { ...part, notes: part.notes.map((n) => ({ ...n, t: n.t * 2, d: n.d * 2 })) };
  assert.equal(flussFuer(achtel), false, "Achtel über Bass (wie im Canon) bleiben bei den Pegelsprüngen");
  assert.equal(flussFuer(null), false);
});

for (const tempo of [70, 100, 130]) {
  test(`Probe-Arpeggio ♩ = ${tempo}: fehlerfrei gespielt wird (fast) ganz grün`, () => {
    const r = lauf(part, tempo);
    const schlecht = r.noten.filter((x) => x.stufe !== "ok").map((x) => `t=${x.n.t}:${beschreibung(x)}`);
    assert.ok(r.summary.pct >= 95, `${r.summary.text} (${r.summary.pct} %) – ${schlecht.join(", ")}`);
  });

  test(`Probe-Arpeggio ♩ = ${tempo}: fehlende, späte und falsche Töne werden richtig benannt`, () => {
    const spw = 60 / tempo / song.beatLength, ziel = zielNoten(part);
    const frei = ziel.map((n, i) => i).filter((i) => !klingtNoch(part, ziel[i]));
    const iFalsch = frei[Math.round(frei.length * 0.3)];            // über einem klingenden Ton ist die Tonhöhe nicht zu hören
    const iSpaet = Math.round(ziel.length * 0.5) + 2, iWeg = Math.round(ziel.length * 0.8) + 1;
    assert.ok(klingtNoch(part, ziel[iSpaet]) && klingtNoch(part, ziel[iWeg]));
    const abstand = (ziel[iSpaet + 1].t - ziel[iSpaet].t) * spw;
    const spaet = (TAKT_ANTEIL + 0.65) / 2 * abstand;                // zwischen der Grenze von „im Takt“ und dem Rand des Suchfensters
    const r = lauf(part, tempo, { jitter: 0.01, fehler: { [iWeg]: { weg: true }, [iSpaet]: { spaet }, [iFalsch]: { halbtoene: 2 } } });
    assert.equal(r.noten[iWeg].urteil, "fehlt", `weggelassen → ${beschreibung(r.noten[iWeg])}`);
    assert.equal(r.noten[iSpaet].urteil, "spaet", `spät → ${beschreibung(r.noten[iSpaet])}`);
    assert.equal(r.noten[iFalsch].urteil, "falsch", `falscher Ton → ${beschreibung(r.noten[iFalsch])}`);
    const andere = r.noten.filter((_, i) => ![iWeg, iSpaet, iFalsch].includes(i));
    assert.ok(andere.filter((x) => x.stufe === "ok").length / andere.length >= 0.93, "die übrigen Noten bleiben grün");
  });
}

// --------------------------------------------------------------- der Fluss meldet nichts, wo nichts angeschlagen wird
const einsaetze = (samples, noise = 0.0008) => {
  const a = new Analysator({ sr: SR, range: rangeFor(part) });
  a.setNoise(noise); a.deckel = rauschdeckel(part, noise); a.fluss = true; a.akkorde = akkordeFuer(part);
  for (let i = 0; i < samples.length; i += 1024) a.feed(samples.subarray(i, i + 1024), i / SR);
  return a.frames.filter((f) => f.onset);
};

test("Fluss: Rauschen, Brummen und ein ausklingender Basston ergeben keinen zusätzlichen Einsatz", () => {
  // nur Rauschen (auch 1,5-fach über dem gemessenen) und Netzbrummen: keiner
  assert.equal(einsaetze(render([], { sr: SR, dauer: 20, rauschen: 0.0008 })).filter((f) => f.ot > 1).length, 0, "Rauschen");
  assert.equal(einsaetze(render([], { sr: SR, dauer: 20, rauschen: 0.0012 })).filter((f) => f.ot > 1).length, 0, "Rauschen 1,5-fach");
  const brumm = render([], { sr: SR, dauer: 20, rauschen: 0.0008 });
  for (let i = 0; i < brumm.length; i++) brumm[i] += 0.01 * Math.sin(2 * Math.PI * 50 * i / SR) + 0.005 * Math.sin(2 * Math.PI * 150 * i / SR);
  assert.equal(einsaetze(brumm).filter((f) => f.ot > 1).length, 0, "Brummen (nach dem Einschalten)");
  // ein Anschlag, der drei Sekunden ausklingt, ergibt genau einen Einsatz – das Abklingen danach nicht
  const ein = einsaetze(render([{ t: 1, d: 3, m: 45, klang: "saite" }, { t: 1, d: 3, m: 64, klang: "saite", amp: 0.1 }], { sr: SR, dauer: 6 }));
  assert.equal(ein.length, 1, `Einsätze bei ${ein.map((f) => f.ot.toFixed(2)).join(", ")}`);
});

test("Fluss: derselbe Ton dreimal hintereinander über einem klingenden Bass – jeder Anschlag zählt, auch bei ♩ = 130", () => {
  const ev = [{ t: 0.5, d: 3.5, m: 45, klang: "saite" }];
  for (let k = 0; k < 8; k++) ev.push({ t: 0.7 + k * 0.115, d: 0.11, m: 64, klang: "saite" });
  const o = einsaetze(render(ev, { sr: SR, dauer: 3 })).filter((f) => f.ot > 0.65 && f.ot < 1.7);
  const soll = ev.slice(1).map((e) => e.t);
  const getroffen = soll.filter((t) => o.some((f) => Math.abs(f.ot - 0.015 - t) < 0.05)).length;
  assert.ok(getroffen >= 7, `${getroffen} von 8 Anschlägen gefunden (${o.map((f) => f.ot.toFixed(3)).join(" ")})`);
  assert.ok(o.length <= 9, `${o.length} Einsätze für 8 Anschläge`);
});

// --------------------------------------------------------------- „im Takt“ bei dichten Noten (TAKT_ANTEIL)
const note = (t, d, m) => ({ t, d, m, s: 1, f: 0 });
// Urteile über die Einsätze (Anschläge um `versatz` Sekunden verschoben) für Noten, die über einem klingenden Ton einsetzen –
// dort zählt nur der Einsatz –; die Halbe darunter (Anfang der Liste) wird nicht mit ausgegeben
const einsatzUrteile = (notes, versatz, spw) => {
  const bass = note(0, 0.5, 45), alle = [bass, ...notes];
  const p = { id: "x", name: "X", kind: "fretted", role: "uebrige", noGrip: true, strings: STRINGS, notes: alle };
  const frames = alle.map((n) => ({ t: 0, st: n.t + versatz / spw, sot: n.t + versatz / spw, onset: true, ot: 0, m: 45, rms: 0.1 }));
  return bewerte(p, frames, { spw }).noten.slice(1).map((r) => r.urteil);
};

test("Dichte Sechzehntel über klingendem Ton: im Takt gilt nur bis zu einem Anteil des Abstands, alle anderen Stimmen bleiben bei ±0,12 s", () => {
  const sechzehntel = [1, 2, 3, 4, 5, 6].map((i) => note(i / 16, 1 / 16, 60 + i));
  const spw = 2.4;                                       // ♩ = 100: Abstand 0,15 s, im Takt bis 0,06 s
  assert.equal(TAKT_ANTEIL * 0.15 < 0.12, true);
  assert.deepEqual(einsatzUrteile(sechzehntel, 0.05, spw), Array(6).fill("ok"));
  assert.deepEqual(einsatzUrteile(sechzehntel, 0.075, spw), Array(6).fill("spaet"), "75 ms Verspätung bei 150 ms Abstand: nicht mehr im Takt");
  // Stimme ohne dichte Sechzehntel (flussFuer falsch, z. B. Achtel): auch bei 0,2 oder 0,15 s Abstand die alte Toleranz ±0,12 s
  const achtel = [1, 2, 3].map((i) => note(i / 8, 1 / 8, 60 + i));
  assert.deepEqual(einsatzUrteile(achtel, 0.11, 1.6), Array(3).fill("ok"), "0,2 s Abstand (wie die Achtel von Stille Nacht bei ♩ = 50): 110 ms bleiben im Takt");
  assert.deepEqual(einsatzUrteile(achtel, 0.11, 1.2), Array(3).fill("ok"), "0,15 s Abstand: dto.");
  assert.deepEqual(einsatzUrteile(achtel, 0.125, 1.6), Array(3).fill("spaet"));
  // dieselben 0,2 s Abstand bei Sechzehntel über klingendem Ton (♩ = 75): enger
  assert.deepEqual(einsatzUrteile(sechzehntel, 0.11, 3.2), Array(6).fill("spaet"));
  assert.deepEqual(einsatzUrteile(sechzehntel, 0.07, 3.2), Array(6).fill("ok"));
});
