/* Vanillekipferl-Combo – Übungs-Trainer
 * Lädt ../songs/<id>.json (erzeugt von build.py aus den LilyPond-Noten),
 * zeigt die gewählte Stimme als mitlaufende Noten, spielt Begleitung per
 * WebAudio und wertet das Mikrofon aus (Tonhöhe bzw. Schüttel-Einsätze).
 * Zeiten im Song-JSON sind in ganzen Noten (LilyPond-Moments).
 */
"use strict";

// ------------------------------------------------------------------ Helpers
const $ = (id) => document.getElementById(id);
const NAMES = ["C", "Cis", "D", "Dis", "E", "F", "Fis", "G", "Gis", "A", "B", "H"];

function noteName(m) {
  const pc = ((m % 12) + 12) % 12;
  const oct = Math.floor(m / 12) - 1; // MIDI-Oktave (60 = c')
  const n = NAMES[pc];
  if (oct <= 1) return n + "₁";          // Kontra-Oktave
  if (oct === 2) return n;               // große Oktave
  const low = n.toLowerCase();
  if (oct === 3) return low;             // kleine Oktave
  return low + "'".repeat(oct - 3);      // eingestrichen …
}
const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const hzToMidi = (f) => 69 + 12 * Math.log2(f / 440);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = {
  get(k, d) { try { const v = localStorage.getItem("vkc." + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("vkc." + k, JSON.stringify(v)); } catch (e) { /* egal */ } },
};

// ------------------------------------------------------------------ State
const S = {
  song: null,
  part: null,
  playing: false,
  ctx: null,
  master: null,
  runGain: null,
  noise: null,
  t0: 0,            // AudioContext-Zeit, zu der songStart erklingt
  songStart: 0,     // Song-Position (ganze Noten) beim Start
  songEnd: 0,
  secPerWhole: 1,
  mic: null,        // {stream, analyser, buf}
  trace: [],        // [{t, m, ok}]
  onsets: [],       // Schüttelei: [{t, status}]
  lastPitch: null,
  lastDetect: 0,
  energyAvg: 0,
  lastOnset: -1,
  raf: 0,
};

// ------------------------------------------------------------------ Laden
async function init() {
  const id = new URLSearchParams(location.search).get("song") || "stille-nacht";
  const res = await fetch(`../songs/${id}.json`);
  S.song = await res.json();
  document.title = `${S.song.title} · Trainer`;
  $("songTitle").textContent = `${S.song.title} – Trainer`;

  const sel = $("partSelect");
  for (const p of S.song.parts) {
    const o = document.createElement("option");
    o.value = p.id; o.textContent = p.name; sel.appendChild(o);
  }
  const bars = Math.round(S.song.length / S.song.barLength);
  $("barFrom").max = bars; $("barTo").max = bars; $("barTo").value = bars;

  sel.value = new URLSearchParams(location.search).get("part") || store.get("part", "sopran");
  if (!S.song.parts.some((p) => p.id === sel.value)) sel.value = S.song.parts[0].id;
  $("tempo").value = store.get("tempo", S.song.tempo);
  for (const k of ["octaveFree", "metronome", "guide"]) {
    const v = store.get(k, null); if (v !== null) $(k).checked = v;
  }
  for (const k of ["tolerance", "sensitivity", "latency", "volBacking", "volGuide"]) {
    const v = store.get(k, null); if (v !== null) $(k).value = v;
  }
  const b = store.get("backing", null); if (b) $("backing").value = b;

  sel.addEventListener("change", () => { store.set("part", sel.value); selectPart(); });
  $("tempo").addEventListener("input", updateLabels);
  for (const id2 of ["tolerance", "latency"]) $(id2).addEventListener("input", updateLabels);
  for (const id2 of ["tempo", "tolerance", "sensitivity", "latency", "volBacking", "volGuide"])
    $(id2).addEventListener("change", () => store.set(id2, +$(id2).value));
  for (const id2 of ["octaveFree", "metronome", "guide"])
    $(id2).addEventListener("change", () => store.set(id2, $(id2).checked));
  $("backing").addEventListener("change", () => store.set("backing", $("backing").value));
  $("volBacking").addEventListener("input", applyVolumes);
  $("volGuide").addEventListener("input", applyVolumes);
  $("micOn").addEventListener("change", toggleMic);
  $("settingsBtn").addEventListener("click", () => {
    const open = $("settings").hidden; $("settings").hidden = !open;
    $("settingsBtn").setAttribute("aria-expanded", String(open));
    sizeCanvases(); drawAll(currentSongTime() ?? barStart());
  });
  const v = store.get("view", null); if (v) $("view").value = v;
  $("view").addEventListener("change", () => { store.set("view", $("view").value); drawAll(currentSongTime() ?? barStart()); });
  $("startBtn").addEventListener("click", start);
  $("stopBtn").addEventListener("click", () => stop(true));
  window.addEventListener("resize", () => { sizeCanvases(); drawAll(currentSongTime()); });

  updateLabels();
  selectPart();
}

function selectPart() {
  S.part = S.song.parts.find((p) => p.id === $("partSelect").value);
  const ms = S.part.notes.map((n) => n.m);
  S.part.lo = Math.min(...ms); S.part.hi = Math.max(...ms);
  resetEval();
  const micOk = S.part.kind !== "keys";
  $("micOn").disabled = !micOk;
  if (!micOk) $("micOn").checked = false;
  $("tuner").style.opacity = micOk ? 1 : 0.4;
  $("instrument").hidden = !(S.part.kind === "fretted" || S.part.kind === "keys");
  $("viewWrap").hidden = S.part.kind !== "fretted";
  $("result").hidden = true;
  sizeCanvases();
  drawAll(barStart());
}

function updateLabels() {
  const bpm = +$("tempo").value;
  $("tempoVal").textContent = `${bpm}/Min.`;
  $("tempo").title = `Original: ${S.song ? S.song.tempo : 50} Schläge/Min.`;
  $("tolVal").textContent = `±${$("tolerance").value} Cent`;
  $("latVal").textContent = `${$("latency").value} ms`;
}

function resetEval() {
  if (!S.part) return;
  for (const n of S.part.notes) { n.frames = 0; n.ok = 0; n.voiced = 0; n.hit = null; }
  S.trace = []; S.onsets = [];
}

const barStart = () => (clamp(+$("barFrom").value || 1, 1, 999) - 1) * S.song.barLength;
const barEnd = () => clamp(+$("barTo").value || 999, 1, Math.round(S.song.length / S.song.barLength)) * S.song.barLength;

// ------------------------------------------------------------------ Audio
function ensureAudio() { SY.ensure(); S.ctx = SY.ctx; S.master = SY.master; }

function applyVolumes() {
  if (!S.runGain) return;
  S.runGain.backing.gain.value = +$("volBacking").value / 100;
  S.runGain.guide.gain.value = +$("volGuide").value / 100;
}

const playTone = (...a) => SY.tone(...a);
const click = (...a) => SY.click(...a);
const timbreFor = (p) => SY.timbreFor(p);

function backingParts() {
  const mode = $("backing").value;
  const ids = { none: [], piano: ["klavier"], pianobass: ["klavier", "e-bass"] }[mode];
  return S.song.parts.filter((p) => p.id !== S.part.id &&
    (mode === "all" ? true : ids.includes(p.id)));
}

function scheduleRun() {
  const ctx = S.ctx;
  const rg = { node: ctx.createGain() };
  rg.backing = ctx.createGain(); rg.guide = ctx.createGain(); rg.click = ctx.createGain();
  rg.backing.connect(rg.node); rg.guide.connect(rg.node); rg.click.connect(rg.node);
  rg.node.connect(S.master);
  S.runGain = rg; applyVolumes();

  const spw = S.secPerWhole;
  const at = (t) => S.t0 + (t - S.songStart) * spw;
  const inRange = (n) => n.t >= S.songStart - 1e-6 && n.t < S.songEnd - 1e-6;
  const clip = (n) => Math.min(n.t + n.d, S.songEnd) - n.t;

  for (const p of backingParts()) {
    const tb = timbreFor(p);
    const vel = p.kind === "keys" ? 0.55 : p.id === "e-bass" ? 0.8 : 0.5;
    for (const n of p.notes) if (inRange(n)) playTone(rg.backing, at(n.t), n.m, clip(n) * spw, tb, vel);
  }
  if ($("guide").checked) {
    const tb = timbreFor(S.part);
    for (const n of S.part.notes) if (inRange(n)) playTone(rg.guide, at(n.t), n.m, clip(n) * spw, tb, 0.9);
  }
  // Einzählen: ein Takt vor songStart; Metronom optional im Stück
  const beat = S.song.beatLength, sub = beat / 3;
  for (let t = S.songStart - S.song.barLength; t < S.songStart - 1e-6; t += sub) {
    const isBeat = Math.abs(((t - S.songStart) / beat) - Math.round((t - S.songStart) / beat)) < 1e-6;
    click(rg.click, at(t), isBeat);
  }
  if ($("metronome").checked) {
    for (let t = S.songStart; t < S.songEnd - 1e-6; t += sub) {
      const rel = (t / beat) - Math.round(t / beat);
      if (Math.abs(rel) < 1e-6) click(rg.click, at(t), Math.abs((t / S.song.barLength) - Math.round(t / S.song.barLength)) < 1e-6);
    }
  }
}

// ------------------------------------------------------------------ Ablauf
async function start() {
  ensureAudio();
  if (S.ctx.state === "suspended") await S.ctx.resume();
  stop(false);
  resetEval();
  $("result").hidden = true;
  S.songStart = barStart();
  S.songEnd = Math.max(barEnd(), S.songStart + S.song.barLength);
  S.secPerWhole = 60 / +$("tempo").value / S.song.beatLength;
  const countIn = S.song.barLength * S.secPerWhole;
  S.t0 = S.ctx.currentTime + 0.15 + countIn;
  scheduleRun();
  S.playing = true;
  $("startBtn").disabled = true; $("stopBtn").disabled = false;
  cancelAnimationFrame(S.raf);
  S.raf = requestAnimationFrame(frame);
}

function stop(showResult) {
  if (S.runGain) {
    const rg = S.runGain.node;
    try { rg.gain.setTargetAtTime(0, S.ctx.currentTime, 0.03); } catch (e) { /* */ }
    setTimeout(() => rg.disconnect(), 300);
    S.runGain = null;
  }
  const was = S.playing;
  S.playing = false;
  $("startBtn").disabled = false; $("stopBtn").disabled = true;
  $("countIn").hidden = true;
  if (was && showResult) showResults();
}

// Song-Position der aktuell hörbaren Musik (Ausgabe-Latenz berücksichtigt)
function currentSongTime() {
  if (!S.playing || !S.ctx) return barStart();
  const out = (S.ctx.outputLatency || 0) + (S.ctx.baseLatency || 0);
  return S.songStart + (S.ctx.currentTime - out - S.t0) / S.secPerWhole;
}

function frame() {
  const t = currentSongTime();
  // Einzählen
  if (t < S.songStart) {
    const beat = S.song.beatLength;
    const n = Math.floor((t - (S.songStart - S.song.barLength)) / beat) + 1;
    $("countIn").hidden = false;
    $("countIn").textContent = n >= 1 ? n : "";
  } else {
    $("countIn").hidden = true;
  }
  if (S.mic) listen(t);
  drawAll(t);
  if (t >= S.songEnd + 0.02) {
    if ($("loop").checked) {
      showResults(true);
      resetEval();
      S.t0 = S.ctx.currentTime + 0.05 + S.song.barLength * S.secPerWhole;
      scheduleRun();
    } else {
      stop(true);
      drawAll(S.songEnd);
      return;
    }
  }
  if (S.playing) S.raf = requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ Mikrofon
async function toggleMic() {
  if (!$("micOn").checked) {
    if (S.mic) { S.mic.stream.getTracks().forEach((tr) => tr.stop()); S.mic = null; }
    setMicStatus("off", "aus – oben „🎙️ Mikrofon“ anhaken");
    $("micDevice").textContent = ""; $("level").firstElementChild.style.width = "0";
    return;
  }
  setMicStatus("quiet", "Mikrofon wird eingeschaltet …");
  ensureAudio();
  try {
    if (S.ctx.state === "suspended") await S.ctx.resume();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
    });
    const src = S.ctx.createMediaStreamSource(stream);
    const analyser = S.ctx.createAnalyser();
    analyser.fftSize = 4096;
    src.connect(analyser);
    S.mic = { stream, analyser, buf: new Float32Array(analyser.fftSize), since: performance.now(), heard: 0 };
    const tr = stream.getAudioTracks()[0];
    $("micDevice").textContent = tr && tr.label ? `Gerät: ${tr.label}` : "";
    setMicStatus("quiet", "an – sing oder spiel einen Ton");
    if (!S.playing) idleListen();
  } catch (e) {
    $("micOn").checked = false;
    setMicStatus("err", "kein Zugriff – im Browser das Mikrofon für diese Seite erlauben");
    alert("Kein Zugriff aufs Mikrofon: " + e.message);
  }
}

// Mikrofon auch ohne laufendes Stück anzeigen (zum Einstimmen)
function idleListen() {
  if (!S.mic || S.playing) return;
  listen(null);
  drawHighway(barStart());
  requestAnimationFrame(idleListen);
}

function pitchRange() {
  const p = S.part;
  if (!p || p.kind === "shaker") return [80, 1000];
  // ±1 Oktave um den Stimmumfang, damit Oktavfehler als solche erkannt werden
  return [midiToHz(p.lo - 12), midiToHz(p.hi + 12)];
}

// YIN-Tonhöhenerkennung (mit Dezimierung für tiefe Lagen)
function detectPitch(buf, sr, fmin, fmax) {
  let dec = 1;
  if (fmax < 700) dec = 2;
  if (fmax < 350) dec = 4;
  let x = buf, rate = sr;
  if (dec > 1) {
    const n = Math.floor(buf.length / dec); x = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < dec; k++) s += buf[i * dec + k]; x[i] = s / dec; }
    rate = sr / dec;
  }
  const tauMin = Math.max(2, Math.floor(rate / fmax));
  const tauMax = Math.min(Math.floor(rate / fmin), Math.floor(x.length / 2));
  const W = x.length - tauMax;
  const d = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let j = 0; j < W; j++) { const v = x[j] - x[j + tau]; s += v * v; }
    d[tau] = s;
  }
  let run = 0, best = -1;
  const cm = new Float32Array(tauMax + 1); cm[0] = 1;
  for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; cm[tau] = d[tau] * tau / (run || 1); }
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (cm[tau] < 0.15) { while (tau + 1 <= tauMax && cm[tau + 1] < cm[tau]) tau++; best = tau; break; }
  }
  if (best < 0) return null;
  const a = cm[best - 1] ?? cm[best], b = cm[best], c = cm[best + 1] ?? cm[best];
  const den = a - 2 * b + c;
  const shift = den ? (a - c) / (2 * den) : 0;
  return rate / (best + shift);
}

function listen(songT) {
  const now = performance.now();
  const a = S.mic.analyser; a.getFloatTimeDomainData(S.mic.buf);
  const buf = S.mic.buf;
  let e = 0; for (let i = 0; i < buf.length; i++) e += buf[i] * buf[i];
  const rms = Math.sqrt(e / buf.length);
  const sens = +$("sensitivity").value;
  const gate = 0.05 / Math.pow(1.7, sens); // höhere Empfindlichkeit = niedrigere Schwelle
  updateMicLevel(rms, gate, now);
  const lat = +$("latency").value / 1000;
  const evalT = songT === null ? null : songT - lat / S.secPerWhole;

  if (S.part.kind === "shaker") {
    // Einsatz-Erkennung: Energie springt deutlich über den gleitenden Schnitt
    const isOn = rms > gate * 2 && rms > S.energyAvg * 2.2 && now - S.lastOnset > 140;
    S.energyAvg = S.energyAvg * 0.9 + rms * 0.1;
    if (isOn) {
      S.lastOnset = now;
      if (evalT !== null && evalT > S.songStart - 0.1) registerOnset(evalT);
      $("heardNote").textContent = "Schüttel!";
    }
    return;
  }

  if (now - S.lastDetect < 33) return; // ~30 Messungen pro Sekunde
  S.lastDetect = now;
  let m = null;
  if (rms > gate) {
    const [fmin, fmax] = pitchRange();
    const f = detectPitch(buf, S.ctx.sampleRate, fmin, fmax);
    if (f) m = hzToMidi(f);
  }
  S.lastPitch = m;
  const target = evalT !== null ? noteAt(evalT) : null;
  let ok = null, diff = null;
  if (m !== null && target) {
    const fold = (d) => $("octaveFree").checked ? ((((d + 6) % 12) + 12) % 12) - 6 : d;
    // bei Zweiklängen zählt der Ton, der dem Gehörten am nächsten liegt
    for (const tm of [target.m, ...(target.alt || [])]) {
      const d = fold(m - tm);
      if (diff === null || Math.abs(d) < Math.abs(diff)) diff = d;
    }
    ok = Math.abs(diff) * 100 <= +$("tolerance").value;
  }
  if (target && evalT >= S.songStart) {
    // Einschwingen am Notenanfang nicht werten
    if (evalT > target.t + Math.min(0.03, target.d * 0.25)) {
      target.frames++;
      if (m !== null) target.voiced++;
      if (ok) target.ok++;
    }
  }
  S.live = { m, ok, diff, target, at: now };
  if (evalT !== null && m !== null) S.trace.push({ t: evalT, m, ok, tm: target ? target.m : null });
  if (S.trace.length > 2000) S.trace.splice(0, 500);
  showTuner(m, target, diff, ok);
}

function setMicStatus(cls, text) {
  const el = $("micStatus");
  if (el.dataset.cls === cls && el.dataset.text === text) return;
  el.className = `micstatus ${cls}`; el.textContent = `🎙️ ${text}`;
  el.dataset.cls = cls; el.dataset.text = text;
}

// Pegelbalken (log. Skala, damit auch leise Signale sichtbar sind) + Status in Worten
function updateMicLevel(rms, gate, now) {
  const pct = (x) => clamp((Math.log10(Math.max(x, 1e-5)) + 4) / 4 * 100, 0, 100); // 1e-4 … 1
  const bar = $("level").firstElementChild;
  bar.style.width = `${pct(rms)}%`;
  bar.classList.toggle("loud", rms > gate);
  $("gateMark").style.left = `${pct(gate)}%`;
  if (rms > gate) { S.mic.heard = now; setMicStatus("hear", "ich höre dich ✓"); }
  else if (rms < 1e-5 && now - S.mic.since > 3000 && now - S.mic.heard > 3000)
    setMicStatus("err", "kein Signal – stummgeschaltet oder falsches Mikrofon?");
  else if (now - S.mic.heard > 1500)
    setMicStatus("quiet", rms > gate / 4 ? "zu leise – näher ran oder Empfindlichkeit erhöhen" : "an – sing oder spiel einen Ton");
}

function showTuner(m, target, diff, ok) {
  const needle = $("needle");
  if (m === null) {
    $("heardNote").textContent = "–"; $("heardHint").textContent = "";
    needle.style.background = "var(--muted)"; needle.style.left = "50%";
    return;
  }
  const near = Math.round(m);
  const cents = Math.round((m - near) * 100);
  $("heardNote").textContent = noteName(near);
  if (target && diff !== null) {
    const c = clamp(diff * 100, -100, 100);
    needle.style.left = `calc(${50 + c / 2}% - 2px)`;
    needle.style.background = ok ? "var(--ok)" : "var(--bad)";
    $("heardHint").textContent = ok ? "passt ✓" : diff > 0 ? "zu hoch ↓" : "zu tief ↑";
  } else {
    needle.style.left = `calc(${50 + cents / 2}% - 2px)`;
    needle.style.background = "var(--muted)";
    $("heardHint").textContent = `${cents > 0 ? "+" : ""}${cents} Cent`;
  }
}

function registerOnset(t) {
  const notes = S.part.notes;
  let best = null, bd = 1e9;
  for (const n of notes) { const dd = Math.abs(n.t - t); if (dd < bd) { bd = dd; best = n; } }
  const dtSec = (t - best.t) * S.secPerWhole;
  let status = "bad";
  if (Math.abs(dtSec) <= 0.12) { status = "ok"; best.hit = true; } else if (best.hit !== true) best.hit = false;
  S.onsets.push({ t, status, dt: dtSec });
  $("heardHint").textContent = status === "ok" ? "im Takt ✓" : dtSec < 0 ? "zu früh" : "zu spät";
}

function noteAt(t) {
  for (const n of S.part.notes) if (!n.x && t >= n.t && t < n.t + n.d) return n;
  return null;
}

// ------------------------------------------------------------------ Auswertung
function noteVerdict(n) {
  if (n.x) n = S.part.notes.find((o) => !o.x && Math.abs(o.t - n.t) < 1e-6) || n;
  if (S.part.kind === "shaker") return n.hit === true ? "ok" : n.hit === false ? "bad" : "none";
  if (!n.frames) return "none";
  if (n.voiced / n.frames < 0.2) return "none";
  return n.ok / n.frames >= 0.4 ? "ok" : "bad";
}

function showResults(silent) {
  if (!S.mic) return;
  const notes = S.part.notes.filter((n) => !n.x && n.t >= S.songStart - 1e-6 && n.t < S.songEnd - 1e-6);
  const v = notes.map(noteVerdict);
  const ok = v.filter((x) => x === "ok").length;
  const total = notes.length;
  const pct = total ? Math.round(100 * ok / total) : 0;
  const key = `best.${S.part.id}`;
  const best = store.get(key, 0);
  if (!silent && pct > best) store.set(key, pct);
  $("resultText").textContent = `${ok} von ${total} ${S.part.kind === "shaker" ? "Schüttlern im Takt" : "Noten getroffen"} (${pct} %)` +
    (best ? ` · bisher bestes Ergebnis: ${Math.max(best, pct)} %` : "");
  const strip = $("barStrip"); strip.innerHTML = "";
  const bl = S.song.barLength;
  const b0 = Math.round(S.songStart / bl), b1 = Math.round(S.songEnd / bl);
  for (let b = b0; b < b1; b++) {
    const inBar = notes.filter((n) => n.t >= b * bl - 1e-6 && n.t < (b + 1) * bl - 1e-6).map(noteVerdict);
    const okc = inBar.filter((x) => x === "ok").length, bad = inBar.filter((x) => x === "bad").length;
    const btn = document.createElement("button");
    btn.textContent = `T${b + 1}`;
    btn.style.background = !okc && !bad ? "#b9ad9c" : okc >= inBar.length * 0.75 ? "var(--ok)" : okc >= inBar.length * 0.4 ? "#d69a2d" : "var(--bad)";
    btn.title = `Takt ${b + 1}: ${okc}/${inBar.length}`;
    btn.addEventListener("click", () => { $("barFrom").value = b + 1; $("barTo").value = b + 1; $("loop").checked = true; });
    strip.appendChild(btn);
  }
  $("result").hidden = false;
}

// ------------------------------------------------------------------ Zeichnen
let HW = { c: null, g: null, w: 0, h: 0 }, IN = { c: null, g: null, w: 0, h: 0 };

function sizeCanvases() {
  for (const [obj, id] of [[HW, "highway"], [IN, "instrument"]]) {
    const c = $(id); const r = c.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.max(1, Math.round(r.width * dpr)); c.height = Math.max(1, Math.round(r.height * dpr));
    obj.c = c; obj.g = c.getContext("2d"); obj.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    obj.w = r.width; obj.h = r.height;
  }
}

const COL = { bg: "#1f1a15", grid: "rgba(255,255,255,0.07)", bar: "rgba(255,255,255,0.25)", text: "#f3e9d8",
  note: "#5b8def", now: "#ffb000", ok: "#2e9d4f", bad: "#d4453b", none: "#6d6458", lh: "#7aa7c7", rh: "#e8a35c" };

function drawAll(t) {
  drawHighway(t);
  drawNow(t);
}

function pitchViewOn(p) {
  return p.kind === "voice" || p.kind === "keys" || (p.kind === "fretted" && $("view").value !== "tab");
}

function stringName(p, s) { const st = p.strings.find((x) => x.n === s); return st ? st.name : "?"; }

function diffText(diff) {
  const a = Math.abs(diff), dir = diff > 0 ? "zu hoch" : "zu tief";
  if (a * 100 <= +$("tolerance").value) return "passt ✓";
  if (a < 0.75) return `${Math.round(a * 100)} Cent ${dir}`;
  const n = Math.round(a);
  return `${n} ${n === 1 ? "Halbton" : "Halbtöne"} ${dir}`;
}

function drawHighway(t) {
  const { g, w, h } = HW; if (!g) return;
  const song = S.song, p = S.part;
  g.fillStyle = COL.bg; g.fillRect(0, 0, w, h);
  const pitch = pitchViewOn(p);
  const top = 40, bottom = p.kind === "keys" ? 14 : 40;
  const gutter = pitch ? 34 : 26;
  const x0 = Math.max(gutter + 60, w * 0.3);
  const pxw = (w - x0) / (song.barLength * (w < 600 ? 1.3 : 2.2)); // sichtbare Takte voraus
  const X = (tt) => x0 + (tt - t) * pxw;
  const tVisFrom = t - (x0 - gutter) / pxw, tVisTo = t + (w - x0) / pxw;

  // Achse: Tonhöhe (Zeile = Halbton) oder Saiten (Tab) oder eine Zeile (Schüttelei)
  const lo = p.lo - 3, hi = p.hi + 3;
  const rh = (h - top - bottom) / (hi - lo + 1);
  const Y = (m) => top + (hi - m + 0.5) * rh;
  let sh = 0;
  if (pitch) {
    p._Y = (n) => Y(n.m);
    for (let m = lo; m <= hi; m++) {
      const pc = ((m % 12) + 12) % 12, black = [1, 3, 6, 8, 10].includes(pc);
      if (black) { g.fillStyle = "rgba(255,255,255,0.045)"; g.fillRect(gutter, Y(m) - rh / 2, w, rh); }
      if (pc === 0) { g.strokeStyle = "rgba(255,255,255,0.18)"; g.lineWidth = 1; g.beginPath(); g.moveTo(gutter, Y(m) + rh / 2); g.lineTo(w, Y(m) + rh / 2); g.stroke(); }
      if (rh >= 9 || !black) {
        g.fillStyle = black ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.6)";
        g.font = `${Math.min(11, Math.max(8, rh * 0.8))}px system-ui`;
        g.fillText(noteName(m), 3, Y(m) + 3.5);
      }
    }
  } else if (p.kind === "fretted") {
    const ns = p.strings.length; sh = (h - top - bottom) / ns;
    p._Y = (n) => top + (n.s - 0.5) * sh;
    g.strokeStyle = "rgba(255,255,255,0.25)"; g.lineWidth = 1; g.fillStyle = COL.text; g.font = "12px system-ui";
    for (const s of p.strings) {
      const y = top + (s.n - 0.5) * sh;
      g.beginPath(); g.moveTo(gutter, y); g.lineTo(w, y); g.stroke();
      g.fillText(s.name, 6, y + 4);
    }
  } else {
    p._Y = () => top + (h - top - bottom) / 2;
  }

  // Taktstriche und Schläge
  const bl = song.barLength;
  for (let b = Math.floor(tVisFrom / bl); b <= Math.ceil(tVisTo / bl); b++) {
    const x = X(b * bl); if (x < gutter || b < 0) continue;
    g.strokeStyle = COL.bar; g.lineWidth = 1; g.beginPath(); g.moveTo(x, top - 6); g.lineTo(x, h - bottom + 4); g.stroke();
    if (b * bl < song.length) { g.fillStyle = "rgba(255,255,255,0.45)"; g.font = "10px system-ui"; g.fillText(`Takt ${b + 1}`, x + 3, 11); }
    for (let k = 1; k < bl / song.beatLength; k++) {
      const xb = X(b * bl + k * song.beatLength);
      g.strokeStyle = "rgba(255,255,255,0.08)"; g.beginPath(); g.moveTo(xb, top); g.lineTo(xb, h - bottom); g.stroke();
    }
  }
  // Übungsbereich: außerhalb abdunkeln
  g.fillStyle = "rgba(0,0,0,0.35)";
  const bs = barStart(), be = Math.max(barEnd(), bs + bl);
  if (X(bs) > gutter) g.fillRect(gutter, 0, X(bs) - gutter, h);
  if (X(be) < w) g.fillRect(X(be), 0, w - X(be), h);

  // Akkorde
  g.font = "bold 14px system-ui"; g.fillStyle = COL.now;
  for (const c of song.chords) { const x = X(c.t); if (x > gutter - 20 && x < w) g.fillText(c.name, x + 3, 28); }

  // Noten
  const cur = noteAt(t);
  const bhPitch = Math.max(6, Math.min(rh * 0.85, 22));
  for (const n of p.notes) {
    const xa = Math.max(X(n.t), gutter), xb = X(n.t + n.d);
    if (xb < gutter || xa > w) continue;
    const y = p._Y(n);
    const isNow = t >= n.t && t < n.t + n.d;
    const verdict = noteVerdict(n);
    let fill = p.kind === "keys" ? (n.hand === "lh" ? COL.lh : COL.rh) : COL.note;
    if (n.t + n.d <= t && verdict !== "none") fill = verdict === "ok" ? COL.ok : COL.bad;
    if (isNow) fill = COL.now;
    if (p.kind === "shaker") {
      g.fillStyle = fill; g.beginPath(); g.ellipse(xa, y, 13, 17, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(0,0,0,0.4)"; g.stroke();
      continue;
    }
    const bh = pitch ? bhPitch : Math.min(26, sh * 0.7);
    const bw = Math.max(4, xb - xa - 2);
    g.fillStyle = fill; roundRect(g, xa + 1, y - bh / 2, bw, bh, 5); g.fill();
    if (isNow) { g.strokeStyle = "#fff"; g.lineWidth = 2; roundRect(g, xa + 1, y - bh / 2, bw, bh, 5); g.stroke(); }
    let lab = "";
    if (p.kind === "fretted") lab = pitch ? `${stringName(p, n.s)}${n.f}` : `${n.f}`;
    else if (p.kind !== "keys") lab = noteName(n.m);
    else if (bh >= 12) lab = noteName(n.m);
    if (lab && bw > 18 && bh >= 9) {
      const fs = Math.min(pitch ? 13 : 15, bh - 2);
      g.fillStyle = "#111"; g.font = `bold ${fs}px system-ui`; g.fillText(lab, xa + 5, y + fs * 0.36);
    }
  }

  // Liedtext
  if (p.kind !== "keys") {
    const lyr = p.kind === "voice" ? p.notes.filter((n) => n.syl).map((n) => ({ t: n.t, syl: n.syl })) : song.lyrics;
    g.font = w < 600 ? "13px system-ui" : "15px system-ui";
    for (const l of lyr) {
      const x = X(l.t); if (x < gutter - 30 || x > w) continue;
      const active = cur && Math.abs(cur.t - l.t) < 1e-6 || (t >= l.t && t < l.t + 0.1);
      g.fillStyle = active ? COL.now : COL.text;
      g.fillText(l.syl, x + 2, h - 14);
    }
  }

  // Gehörte Tonhöhe als Linie (Vergangenheit, links vom Jetzt-Strich)
  const foldTo = (m, tm) => ($("octaveFree").checked && tm !== null && tm !== undefined) ? tm + (((((m - tm) + 6) % 12) + 12) % 12) - 6 : m;
  if (pitch && p.kind !== "keys") {
    g.lineWidth = 4; g.lineCap = "round";
    let prev = null;
    for (const pt of S.trace) {
      const x = X(pt.t); if (x < gutter || x > x0 + 2) { prev = null; continue; }
      const y = Y(foldTo(pt.m, pt.tm));
      if (y < top - 6 || y > h - bottom + 6) { prev = null; continue; }
      const col = pt.ok === null ? "rgba(255,255,255,0.75)" : pt.ok ? "#4cd37a" : "#ff6a5e";
      if (prev && pt.t - prev.t < 0.05 && Math.abs(prev.y - y) < rh * 1.6) {
        g.strokeStyle = col; g.beginPath(); g.moveTo(prev.x, prev.y); g.lineTo(x, y); g.stroke();
      } else { g.fillStyle = col; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); }
      prev = { t: pt.t, x, y };
    }
  } else if (p.kind === "fretted") {
    for (const pt of S.trace) {
      const x = X(pt.t); if (x < gutter || x > x0 + 2 || pt.ok === null) continue;
      const n = noteAt(pt.t); if (!n) continue;
      g.fillStyle = pt.ok ? COL.ok : COL.bad;
      g.fillRect(x - 1, p._Y(n) - 18, 2, 5);
    }
  } else if (p.kind === "shaker") {
    for (const o of S.onsets) {
      const x = X(o.t); if (x < gutter || x > w) continue;
      g.fillStyle = o.status === "ok" ? COL.ok : COL.bad;
      g.fillRect(x - 2, p._Y() - 34, 4, 68);
    }
  }

  // Jetzt-Strich
  g.strokeStyle = COL.now; g.lineWidth = 3;
  g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0, h); g.stroke();

  // Soll (Ring) gegen Ist (Punkt) am Jetzt-Strich
  const live = S.live && performance.now() - S.live.at < 250 ? S.live : null;
  if (pitch && p.kind !== "keys" && S.mic) {
    const target = live && live.target ? live.target : (S.playing ? cur : null);
    if (target) {
      g.strokeStyle = "#fff"; g.lineWidth = 3;
      g.beginPath(); g.arc(x0, Y(target.m), 12, 0, 7); g.stroke();
    }
    if (live && live.m !== null) {
      const m = foldTo(live.m, target ? target.m : null);
      const yRaw = Y(m), y = clamp(yRaw, top, h - bottom);
      const off = yRaw !== y;
      const col = live.ok === null ? "#e9e2d6" : live.ok ? "#4cd37a" : "#ff6a5e";
      if (target && !live.ok) {   // Pfeil vom gehörten zum richtigen Ton
        const yt = Y(target.m), dir = Math.sign(yt - y);
        g.strokeStyle = col; g.lineWidth = 2; g.setLineDash([5, 4]);
        g.beginPath(); g.moveTo(x0 + 18, y); g.lineTo(x0 + 18, yt - dir * 12); g.stroke(); g.setLineDash([]);
        g.fillStyle = col; g.beginPath();
        g.moveTo(x0 + 18, yt - dir * 6); g.lineTo(x0 + 12, yt - dir * 14); g.lineTo(x0 + 24, yt - dir * 14); g.closePath(); g.fill();
      }
      g.fillStyle = col; g.beginPath();
      if (off) { const d = yRaw < top ? -1 : 1; g.moveTo(x0, y + d * 12); g.lineTo(x0 - 10, y - d * 6); g.lineTo(x0 + 10, y - d * 6); g.closePath(); }
      else g.arc(x0, y, 9, 0, 7);
      g.fill(); g.strokeStyle = "#111"; g.lineWidth = 1.5; g.stroke();
      // Beschriftung
      let txt = noteName(Math.round(live.m));
      if (p.kind === "fretted" && target) {
        const st = p.strings.find((s) => s.n === target.s), f = Math.round(live.m) - (st ? st.m : 0);
        if (st && f >= 0 && f <= 15) txt += ` (${st.name}-Saite Bund ${f})`;
      }
      if (target && live.diff !== null) txt += ` · ${diffText(live.diff)}`;
      g.font = "bold 14px system-ui";
      const tw = g.measureText(txt).width;
      const lx = Math.min(x0 + 30, w - tw - 14), ly = clamp(y, top + 10, h - bottom - 4);
      g.fillStyle = "rgba(20,16,12,0.85)"; roundRect(g, lx - 6, ly - 15, tw + 12, 22, 6); g.fill();
      g.fillStyle = col; g.fillText(txt, lx, ly + 1);
    }
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function describe(n) {
  if (!n) return { main: "–", sub: "" };
  const p = S.part;
  if (p.kind === "fretted") {
    const grp = p.notes.filter((x) => Math.abs(x.t - n.t) < 1e-6);
    const one = (x) => { const st = p.strings.find((s) => s.n === x.s); return x.f === 0 ? `${st.name}-Saite leer` : `${st.name}-Saite, Bund ${x.f}`; };
    return { main: grp.map(one).join(" + "), sub: `Ton ${grp.map((x) => noteName(x.m)).join(" + ")}` };
  }
  if (p.kind === "shaker") return { main: "Schütteln!", sub: "" };
  if (p.kind === "keys") {
    const chord = p.notes.filter((x) => Math.abs(x.t - n.t) < 1e-6);
    const rh = chord.filter((x) => x.hand === "rh").map((x) => noteName(x.m)).join(" ");
    const lh = chord.filter((x) => x.hand === "lh").map((x) => noteName(x.m)).join(" ");
    return { main: rh || "–", sub: `links: ${lh || "–"}` };
  }
  const grp = p.notes.filter((x) => Math.abs(x.t - n.t) < 1e-6);
  return { main: grp.map((x) => noteName(x.m)).join(" + "), sub: n.syl || "" };
}

function drawNow(t) {
  const p = S.part;
  const cur = noteAt(t);
  const nxt = p.notes.find((n) => n.t > t + 1e-6 && (!cur || n.t >= cur.t + cur.d - 1e-6));
  const d = describe(cur && t >= S.songStart - 1 ? cur : null);
  $("nowMain").textContent = cur ? d.main : "–";
  $("nowSub").textContent = cur ? d.sub : "";
  $("nextMain").textContent = nxt ? describe(nxt).main + (nxt.syl ? ` („${nxt.syl}“)` : "") : "–";
  if (p.kind === "fretted") drawFretboard(cur, nxt);
  else if (p.kind === "keys") drawKeys(t);
}

function drawFretboard(cur, nxt) {
  const { g, w, h } = IN; if (!g) return;
  const p = S.part;
  const maxF = Math.max(5, ...p.notes.map((n) => n.f)) + 1;
  g.clearRect(0, 0, w, h);
  const left = 40, right = 10, top = 14, bottom = 18;
  const ns = p.strings.length;
  const sh = (h - top - bottom) / (ns - 1);
  const fw = (w - left - right) / maxF;
  // Bundstäbchen
  for (let f = 0; f <= maxF; f++) {
    const x = left + f * fw;
    g.strokeStyle = f === 0 ? "#2b2118" : "#bba98f"; g.lineWidth = f === 0 ? 4 : 1.5;
    g.beginPath(); g.moveTo(x, top); g.lineTo(x, h - bottom); g.stroke();
    if (f > 0) { g.fillStyle = "#7a6a58"; g.font = "10px system-ui"; g.fillText(f, x - fw / 2 - 3, h - 4); }
  }
  for (const f of [3, 5, 7, 9]) if (f <= maxF) { g.fillStyle = "#eadfcd"; g.beginPath(); g.arc(left + (f - 0.5) * fw, (top + h - bottom) / 2, 4, 0, 7); g.fill(); }
  for (const s of p.strings) {
    const y = top + (s.n - 1) * sh;
    g.strokeStyle = "#7a6a58"; g.lineWidth = 1 + (s.n - 1) * 0.35;
    g.beginPath(); g.moveTo(left, y); g.lineTo(w - right, y); g.stroke();
    g.fillStyle = "#2b2118"; g.font = "bold 11px system-ui"; g.fillText(s.name, 4, y + 4);
  }
  const mark = (n, filled) => {
    if (!n) return;
    const y = top + (n.s - 1) * sh;
    const x = n.f === 0 ? left - 13 : left + (n.f - 0.5) * fw;
    g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2);
    if (filled) { g.fillStyle = "#ffb000"; g.fill(); g.fillStyle = "#111"; }
    else { g.strokeStyle = "#5b8def"; g.lineWidth = 2.5; g.stroke(); g.fillStyle = "#5b8def"; }
    g.font = "bold 11px system-ui"; g.fillText(n.f, x - (n.f > 9 ? 6 : 3), y + 4);
  };
  const grp = (n) => n ? p.notes.filter((o) => Math.abs(o.t - n.t) < 1e-6) : [];
  grp(nxt).forEach((n) => mark(n, false)); grp(cur).forEach((n) => mark(n, true));
}

function drawKeys(t) {
  const { g, w, h } = IN; if (!g) return;
  const p = S.part;
  const lo = p.lo - (p.lo % 12), hi = p.hi + (11 - (p.hi % 12));
  const whites = []; for (let m = lo; m <= hi; m++) if (![1, 3, 6, 8, 10].includes(m % 12)) whites.push(m);
  const ww = w / whites.length;
  g.clearRect(0, 0, w, h);
  const active = new Map(p.notes.filter((n) => t >= n.t && t < n.t + n.d).map((n) => [n.m, n.hand]));
  whites.forEach((m, i) => {
    g.fillStyle = active.has(m) ? (active.get(m) === "lh" ? COL.lh : COL.rh) : "#fff";
    g.fillRect(i * ww, 0, ww, h); g.strokeStyle = "#999"; g.strokeRect(i * ww, 0, ww, h);
    if (m % 12 === 0) { g.fillStyle = "#777"; g.font = "9px system-ui"; g.fillText(noteName(m), i * ww + 2, h - 4); }
  });
  for (let m = lo; m <= hi; m++) {
    if (![1, 3, 6, 8, 10].includes(m % 12)) continue;
    const i = whites.indexOf(m - 1);
    g.fillStyle = active.has(m) ? (active.get(m) === "lh" ? COL.lh : COL.rh) : "#222";
    g.fillRect((i + 1) * ww - ww * 0.3, 0, ww * 0.6, h * 0.6);
  }
}

init().catch((e) => {
  document.body.insertAdjacentHTML("beforeend", `<p style="color:#c00;padding:16px">Fehler beim Laden: ${e.message}</p>`);
  console.error(e);
});
