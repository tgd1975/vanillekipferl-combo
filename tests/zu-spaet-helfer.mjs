// Gemeinsames der „zu spät“-Tests (zu-spaet*.test.mjs, auf mehrere Dateien verteilt, damit sie gleichzeitig laufen): erfundene
// Tonfolgen und die Stimmen von „Stille Nacht“, die künstliche Aufnahme (tests/klang.mjs) und ihre Bewertung.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { bewerte, rauschdeckel, flussFuer, akkordeFuer } from "../docs/js/bewertung.js";
import { readFileSync } from "node:fs";
import { render, klangFuer, zufall } from "./klang.mjs";

export const SR = 48000, SPW = 3.76;          // Achtel dauern 0,47 s
export const saiten = [[1, "e", 64], [2, "h", 59], [3, "G", 55], [4, "D", 50], [5, "A", 45], [6, "E", 40]].map(([n, name, m]) => ({ n, name, m }));
// Folge mit gleichen Tönen hintereinander (dort ist die Zuordnung am schwersten) und Sprüngen; 16 Achtel
export const FOLGE = [60, 60, 60, 62, 60, 59, 64, 64, 62, 65, 67, 67, 62, 60, 59, 57];

export function stimme(kind, ms = FOLGE, d = 0.125) {
  const notes = ms.map((m, i) => (kind === "shaker" ? { t: i * d, d, m: 60 } : { t: i * d, d, m, s: 2, f: 1, hole: 4 }));
  return { id: "x", name: "X", kind, role: "melodie", notes, strings: kind === "fretted" ? saiten : undefined,
    holes: kind === "harmonica" ? [] : undefined };
}

/* Spielen: versatz (s) für alle Töne, je Note: weg, spaet (s zusätzlich), halbtoene. Aufgenommen wird wie im Viewer bis eine
 * Sekunde nach dem Ende; `bis` schneidet die Aufnahme früher ab (Live-Auswertung). */
export function aufnehmen(part, { versatz = 0, fehler = {}, jitter = 0.015, seed = 3, spw = SPW } = {}) {
  const rnd = zufall(seed), ev = [], ende = Math.max(...part.notes.map((n) => n.t + n.d)) * spw;
  part.notes.forEach((n, i) => {
    const f = fehler[i] || {};
    if (f.weg) return;
    const t = 1 + n.t * spw + versatz + (f.spaet || 0) + (rnd() * 2 - 1) * jitter;
    ev.push({ t, d: n.d * spw * 0.9 - (f.spaet || 0) * 0.5, m: n.m + (f.halbtoene || 0), klang: klangFuer(part) });
  });
  const s = render(ev, { sr: SR, dauer: 1 + ende + 1 });
  const a = new Analysator({ sr: SR, range: rangeFor(part) });
  a.setNoise(0.0008); a.deckel = rauschdeckel(part, 0.0008); a.fluss = flussFuer(part); a.akkorde = akkordeFuer(part);
  for (let i = 0; i < s.length; i += 1024) a.feed(s.subarray(i, i + 1024), i / SR);
  return { frames: a.frames, ende };
}
export const werten = (part, frames, to, spw = SPW) => bewerte(part, frames, { spw, zuSong: (t) => (t - 1) / spw, ...(to === undefined ? {} : { to }) });
export const lauf = (part, opt) => werten(part, aufnehmen(part, opt).frames, undefined, opt?.spw);
export const urteile = (r) => r.noten.map((x) => x.urteil);
export const alle = (part, u) => part.notes.map(() => u);

// ---------------------------------------------------------------- echte Stimmen von „Stille Nacht“ (frei): lange Noten, viele gleiche Töne
export const SN = JSON.parse(readFileSync(new URL("../docs/songs/stille-nacht.json", import.meta.url)));
// die ersten drei Takte einer Stimme, bei Tempo 35 bzw. `tempo`
export const snStimme = (id) => { const p = SN.parts.find((x) => x.id === id); return { ...p, notes: p.notes.filter((n) => n.t < 3) }; };
export const snSpw = (tempo = 35) => 60 / tempo / SN.beatLength;
export const snLauf = (part, fehler = {}, opt = {}) => lauf(part, { fehler, spw: snSpw(), jitter: 0, ...opt });
export const sagt = (r) => r.noten.map((x, i) => `${i + 1}:${x.urteil}`).join(" ");

// Im Takt gespielt, aber mit ausgelassenen und falschen Tönen: richtige bleiben richtig, ausgelassene fehlen, nichts wird verschoben
export function jeEinAusgelassen(ids) {
  for (const id of ids) {
    test(`Stille Nacht ${id}, im Takt mit je einem ausgelassenen Ton: nur er „fehlt“`, () => {
      const part = snStimme(id);
      for (let k = 0; k < part.notes.length; k += id === "klavier" || id === "e-bass" ? 2 : 1) {
        const r = snLauf(part, { [k]: { weg: true } });
        const soll = r.noten.map((x) => (x.n === part.notes[k] ? "fehlt" : "ok"));
        // Zweiklänge des Klaviers: dort kann der Nachbar denselben Anschlag liefern – nur „nicht zu spät“ ist gefragt
        if (id === "klavier") assert.ok(!urteile(r).includes("spaet") && !urteile(r).includes("frueh"), `ohne ${k + 1}: ${sagt(r)}`);
        else assert.deepEqual(urteile(r), soll, `ohne ${k + 1}: ${sagt(r)}`);
        assert.equal(r.verschoben, 0);
      }
    });
  }
}
