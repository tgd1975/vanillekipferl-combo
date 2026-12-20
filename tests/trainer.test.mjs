// Prüft Erkennung und Bewertung mit künstlichen Aufnahmen aller Stimmen von „Stille Nacht“.
// Aufruf: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { Analysator, rangeFor, median, isDigitalSilence, peak } from "../docs/js/erkennung.js";
import { bewerte, zielNoten, abstandText } from "../docs/js/bewertung.js";
import { render, klangFuer, zufall } from "./klang.mjs";

const song = JSON.parse(readFileSync(new URL("../docs/songs/stille-nacht.json", import.meta.url)));
const part = (id) => song.parts.find((p) => p.id === id);
const SR = 48000;
const spw = 60 / song.tempo / song.beatLength;   // Sekunden pro ganzer Note

function analysiere(samples, p, sr = SR) {
  const a = new Analysator({ sr, range: rangeFor(p) });
  a.setNoise(0.0008);
  for (let i = 0; i < samples.length; i += 1024) a.feed(samples.subarray(i, i + 1024), i / sr);
  return a.frames;
}

// --------------------------------------------------------------- Tonhöhe je Ton
for (const p of song.parts.filter((x) => x.kind === "voice" || x.kind === "fretted")) {
  test(`Tonhöhe: jeder Ton von ${p.name} wird erkannt`, () => {
    const töne = [...new Set(p.notes.map((n) => n.m))].sort((a, b) => a - b);
    for (const m of töne) {
      const s = render([{ t: 0.05, d: 0.6, m, klang: klangFuer(p) }], { sr: SR, dauer: 0.8 });
      const fr = analysiere(s, p).filter((f) => f.t > 0.2 && f.t < 0.5 && f.m !== null);
      assert.ok(fr.length > 5, `${p.id} m=${m}: kaum Messpunkte (${fr.length})`);
      const got = median(fr.map((f) => f.m));
      assert.ok(Math.abs(got - m) < 0.2, `${p.id} m=${m}: erkannt ${got.toFixed(2)}`);
    }
  });
}

test("Tonhöhe: andere Abtastrate (44,1 kHz) und E-Bass-Grundton", () => {
  const p = part("e-bass");
  for (const m of [31, 36, 43, 52]) {
    const s = render([{ t: 0.05, d: 0.6, m, klang: "bass" }], { sr: 44100, dauer: 0.8 });
    const fr = analysiere(s, p, 44100).filter((f) => f.t > 0.2 && f.t < 0.5 && f.m !== null);
    assert.ok(Math.abs(median(fr.map((f) => f.m)) - m) < 0.2, `m=${m}`);
  }
});

// --------------------------------------------------------------- ganze Durchläufe
function durchlauf(p, { fehler = {}, jitter = 0.03, seed = 3, extra = [] } = {}) {
  const rnd = zufall(seed);
  const ev = [];
  zielNoten(p).forEach((n, i) => {
    const f = fehler[i] || {};
    if (f.weg) return;
    const t0 = n.t * spw + 0.5 + (rnd() * 2 - 1) * jitter + (f.spaet || 0);
    const d = n.d * spw - (f.spaet || 0);
    // gleichzeitige Töne (Zweiklang, Klavier) mitspielen
    const chord = p.notes.filter((o) => Math.abs(o.t - n.t) < 1e-6);
    for (const o of chord) ev.push({ t: t0, d: Math.max(0.08, d * 0.95), m: o.m + (f.halbtoene || 0), klang: klangFuer(p), verstimmt: f.cent || 0 });
  });
  const s = render(ev.concat(extra), { sr: SR, dauer: song.length * spw + 1.5 });
  return bewerte(p, analysiere(s, p), { spw, barLength: song.barLength, zuSong: (t) => (t - 0.5) / spw });
}

for (const p of song.parts.filter((x) => x.kind !== "keys")) {
  test(`Durchlauf fehlerfrei: ${p.name} wird (fast) ganz grün`, () => {
    const r = durchlauf(p);
    const schlecht = r.noten.filter((x) => x.stufe !== "ok").map((x) => `T${Math.floor(x.n.t / 0.75) + 1}:${noteDesc(x)}`);
    assert.ok(r.summary.pct >= 95, `${p.id}: ${r.summary.text} (${r.summary.pct} %) – ${schlecht.join(", ")}`);
  });

  test(`Durchlauf mit Fehlern: ${p.name} – Fehler werden richtig benannt`, () => {
    const ziel = zielNoten(p);
    const pick = (k) => Math.min(ziel.length - 2, Math.round(ziel.length * k));
    const iFalsch = pick(0.2), iSpaet = pick(0.5), iWeg = pick(0.8);
    const fehler = { [iWeg]: { weg: true }, [iSpaet]: { spaet: 0.26 } };
    if (p.kind !== "shaker") fehler[iFalsch] = { halbtoene: 2 };
    const r = durchlauf(p, { fehler });
    const at = (i) => r.noten[i];
    assert.equal(at(iWeg).urteil, "fehlt", `${p.id}: weggelassene Note → ${noteDesc(at(iWeg))}`);
    assert.equal(at(iSpaet).urteil, "spaet", `${p.id}: späte Note → ${noteDesc(at(iSpaet))}`);
    if (p.kind !== "shaker") {
      assert.equal(at(iFalsch).urteil, "falsch", `${p.id}: falscher Ton → ${noteDesc(at(iFalsch))}`);
      assert.ok(Math.abs(at(iFalsch).cents - 200) < 30, `${p.id}: Abstand ${at(iFalsch).cents} Cent`);
      if (p.kind === "voice") assert.equal(at(iFalsch).hinweis, "einen Ganzton zu hoch");
      if (p.kind === "fretted") assert.match(at(iFalsch).hinweis, /gehört – gemeint ist/);
    }
  });
}

test("Gesang: knapp daneben (70 Cent) wird orange, Oktave tiefer zählt", () => {
  const p = part("sopran");
  const r = durchlauf(p, { fehler: { 5: { cent: 75 }, 9: { halbtoene: -12 } } });
  assert.equal(r.noten[5].urteil, "knapp");
  assert.equal(r.noten[5].stufe, "near");
  assert.equal(r.noten[9].stufe, "ok");
});

test("Gitarre: Oktave daneben zählt als falsch", () => {
  const p = part("gitarre");
  const r = durchlauf(p, { fehler: { 7: { halbtoene: 12 } } });
  assert.equal(r.noten[7].urteil, "falsch");
});

test("Mit leiser Begleitung im Hintergrund (Lautsprecher) bleibt Gesang bewertbar", () => {
  const p = part("sopran");
  const kl = part("klavier");
  const extra = kl.notes.map((n) => ({ t: n.t * spw + 0.5, d: n.d * spw, m: n.m, klang: "klavier", amp: 0.025 }));
  const r = durchlauf(p, { extra });
  assert.ok(r.summary.pct >= 90, `${r.summary.text}`);
});

test("Stille: alles „fehlt“, digitale Stille wird erkannt", () => {
  const p = part("gitarre");
  const s = new Float32Array(SR * 3);
  assert.ok(isDigitalSilence(peak(s)));
  const r = bewerte(p, analysiere(s, p), { spw, to: 3 / spw, zuSong: (t) => t / spw });
  assert.ok(r.noten.every((x) => x.urteil === "fehlt"));
});

test("Abstand in Worten", () => {
  assert.equal(abstandText(-1), "einen Halbton zu tief");
  assert.equal(abstandText(2), "einen Ganzton zu hoch");
  assert.equal(abstandText(-3), "drei Halbtöne zu tief");
  assert.equal(abstandText(12), "eine Oktave zu hoch");
});

// --------------------------------------------------------------- echte Proben (falls vorhanden)
// Dateiname probe-<stimme>-<midi>.wav, aufgenommen im Mikro-Check („Probe aufnehmen“)
const PROBEN = new URL("./proben/", import.meta.url);
if (existsSync(PROBEN)) {
  for (const f of readdirSync(PROBEN).filter((x) => /^probe-.+-\d+\.wav$/.test(x))) {
    test(`Probe ${f}`, () => {
      const [, pid, mStr] = f.match(/^probe-(.+)-(\d+)\.wav$/);
      const p = part(pid); const m = +mStr;
      const { sr, data } = leseWav(readFileSync(new URL(f, PROBEN)));
      const fr = analysiere(data, p, sr).filter((x) => x.m !== null);
      const got = median(fr.map((x) => x.m));
      let d = got - m;
      if (p.kind === "voice") d = ((((d + 6) % 12) + 12) % 12) - 6;
      assert.ok(Math.abs(d) < 0.5, `erkannt ${got.toFixed(2)} statt ${m}`);
    });
  }
}

function leseWav(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let p = 12, sr = 48000, bits = 16, ch = 1, data = null;
  while (p < buf.length - 8) {
    const id = buf.toString("ascii", p, p + 4), len = dv.getUint32(p + 4, true);
    if (id === "fmt ") { ch = dv.getUint16(p + 10, true); sr = dv.getUint32(p + 12, true); bits = dv.getUint16(p + 22, true); }
    if (id === "data") {
      const n = len / (bits / 8) / ch; data = new Float32Array(n);
      for (let i = 0; i < n; i++) data[i] = bits === 16 ? dv.getInt16(p + 8 + i * 2 * ch, true) / 32768 : dv.getFloat32(p + 8 + i * 4 * ch, true);
    }
    p += 8 + len + (len % 2);
  }
  return { sr, data };
}

function noteDesc(x) {
  return `${x.urteil}${x.dt != null ? ` dt=${(x.dt * 1000).toFixed(0)}ms` : ""}${x.cents != null ? ` ${x.cents}ct` : ""}`;
}
