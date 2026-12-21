// Zeigt, was die Erkennung des Trainers in einer Probe hört (Mikro-Check → „Probe aufnehmen“).
// Aufruf an der Repo-Wurzel:  node .claude/skills/probe-auswerten/probe.mjs [--stueck <kennung>] <probe-stimme-midi.wav> …
// Stimme und Soll-Ton kommen aus dem Dateinamen (probe-<stimme>-<midi>, alles danach wird ignoriert); die Stimme wird im
// Stück gesucht (docs/songs/<kennung>.json). Ohne --stueck gilt das einzige Stück; gibt es mehrere, ist die Angabe Pflicht.
import { readFileSync, readdirSync } from "node:fs";
import { basename } from "node:path";
import { Analysator, rangeFor, median, peak, rms, isDigitalSilence } from "../../../docs/js/erkennung.js";
import { noteName } from "../../../docs/js/bewertung.js";

const args = process.argv.slice(2);
let kennung = null;
const i = args.indexOf("--stueck");
if (i >= 0) { kennung = args[i + 1]; args.splice(i, 2); }
const songs = new URL("../../../docs/songs/", import.meta.url);
const alle = readdirSync(songs).filter((f) => f.endsWith(".json") && f !== "index.json").map((f) => f.slice(0, -5));
if (!kennung) {
  if (alle.length !== 1) { console.error(`Aufruf: … --stueck <kennung> (Stücke: ${alle.join(", ")})`); process.exit(2); }
  kennung = alle[0];
}
if (!alle.includes(kennung)) { console.error(`Stück „${kennung}“ gibt es nicht (Stücke: ${alle.join(", ")})`); process.exit(2); }
const song = JSON.parse(readFileSync(new URL(`${kennung}.json`, songs)));
const db = (x) => (x > 0 ? `${(20 * Math.log10(x)).toFixed(0)} dBFS` : "−∞");

function leseWav(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let p = 12, sr = 48000, bits = 16, ch = 1, fmt = 1, data = null;
  while (p < buf.length - 8) {
    const id = buf.toString("ascii", p, p + 4), len = dv.getUint32(p + 4, true);
    if (id === "fmt ") { fmt = dv.getUint16(p + 8, true); ch = dv.getUint16(p + 10, true); sr = dv.getUint32(p + 12, true); bits = dv.getUint16(p + 22, true); }
    if (id === "data") {
      const bytes = bits / 8, n = Math.floor(Math.min(len, buf.length - p - 8) / bytes / ch);
      data = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const o = p + 8 + i * bytes * ch;      // nur der erste Kanal
        data[i] = bits === 16 ? dv.getInt16(o, true) / 32768 : bits === 32 && fmt === 3 ? dv.getFloat32(o, true)
          : bits === 32 ? dv.getInt32(o, true) / 2147483648 : bits === 24 ? ((dv.getInt8(o + 2) << 16) | dv.getUint16(o, true)) / 8388608 : NaN;
      }
    }
    p += 8 + len + (len % 2);
  }
  if (!data) throw new Error("kein data-Abschnitt – keine WAV-Datei?");
  return { sr, ch, bits, data };
}

const dateien = args;
if (!dateien.length) { console.error("Aufruf: node .claude/skills/probe-auswerten/probe.mjs [--stueck <kennung>] <probe-stimme-midi.wav> …"); process.exit(2); }
console.log(`Stück: ${song.id}`);

let schlecht = 0;
for (const pfad of dateien) {
  const name = basename(pfad);
  console.log(`\n== ${name}`);
  const treffer = name.match(/^probe-(.+?)-(\d+)(?!\d)/);
  const part = treffer && song.parts.find((p) => p.id === treffer[1]);
  if (!part) { console.log(`   Stimme nicht aus dem Namen lesbar (erwartet probe-<stimme>-<midi>.wav, Stimmen: ${song.parts.map((p) => p.id).join(", ")})`); schlecht++; continue; }
  const soll = +treffer[2];
  const { sr, ch, bits, data } = leseWav(readFileSync(pfad));
  const pk = peak(data);
  console.log(`   ${part.name}, Soll ${noteName(soll)} (MIDI ${soll}) · ${sr} Hz, ${bits} Bit, ${ch} Kanal/Kanäle, ${(data.length / sr).toFixed(1)} s`);
  console.log(`   Pegel: Spitze ${db(pk)}, Mittel ${db(rms(data))}${pk > 0.98 ? "  ← übersteuert" : ""}`);
  if (isDigitalSilence(pk)) { console.log("   digitale Stille – das Mikrofon war stumm oder das falsche Gerät gewählt"); schlecht++; continue; }

  const range = rangeFor(part);
  const a = new Analysator({ sr, range });
  for (let i = 0; i < data.length; i += 1024) a.feed(data.subarray(i, i + 1024), i / sr);
  const fr = a.frames, mit = fr.filter((f) => f.m !== null);
  console.log(`   Messpunkte: ${fr.length}, davon mit Tonhöhe ${mit.length} (${Math.round(100 * mit.length / Math.max(1, fr.length))} %), Einsätze ${fr.filter((f) => f.onset).length}` +
    (range ? ` · Suchbereich ${range.fmin.toFixed(0)}–${range.fmax.toFixed(0)} Hz` : " · diese Stimme hat keine Tonhöhen-Erkennung"));
  if (!mit.length) { console.log("   keine Tonhöhe erkannt – zu leise, zu verrauscht oder außerhalb des Suchbereichs"); schlecht++; continue; }

  const med = median(mit.map((f) => f.m));
  let d = med - soll;
  const frei = part.kind === "voice";       // Gesang: Oktave egal, wie im Test und im Trainer
  if (frei) d = ((((d + 6) % 12) + 12) % 12) - 6;
  const ok = Math.abs(d) < 0.5;
  console.log(`   Median ${med.toFixed(2)} = ${noteName(Math.round(med))}, Abweichung ${(d * 100).toFixed(0)} Cent${frei ? " (Oktave frei)" : ""} → ${ok ? "passt" : "DANEBEN"}`);
  const klar = median(mit.map((f) => f.clarity ?? 0));
  console.log(`   Klarheit (Median) ${klar.toFixed(2)}`);

  const hist = new Map();
  for (const f of mit) { const k = Math.round(f.m); hist.set(k, (hist.get(k) || 0) + 1); }
  for (const [k, n] of [...hist].sort((x, y) => y[1] - x[1]).slice(0, 6)) {
    const ab = k - soll;
    const was = ab === 0 ? "Soll" : ab % 12 === 0 ? `${ab > 0 ? "+" : "−"}${Math.abs(ab) / 12} Oktave(n)` : Math.abs(ab) === 7 || Math.abs(ab) === 19 ? "Quint/Duodezime – Oberton?" : `${ab > 0 ? "+" : ""}${ab} Halbtöne`;
    console.log(`     ${noteName(k).padEnd(4)} ${String(k).padStart(3)}  ${String(Math.round(100 * n / mit.length)).padStart(3)} %  ${"█".repeat(Math.round(30 * n / mit.length))}  ${was}`);
  }
  // Verlauf in Zehntelsekunden: wo springt die Erkennung?
  const zeile = [];
  for (let t = 0; t < data.length / sr; t += 0.1) {
    const w = mit.filter((f) => f.t >= t && f.t < t + 0.1);
    if (!w.length) { zeile.push("·"); continue; }
    const x = Math.round(median(w.map((f) => f.m))) - soll;
    zeile.push(x === 0 ? "=" : x % 12 === 0 ? (x > 0 ? "O" : "o") : x > 0 ? "+" : "-");
  }
  console.log(`   Verlauf je 0,1 s: ${zeile.join("")}   (= Soll, O/o Oktave drüber/drunter, +/- daneben, · nichts)`);
  if (!ok) schlecht++;
}
process.exit(schlecht ? 1 : 0);
