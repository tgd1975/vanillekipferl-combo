// Noten-Viewer: zeigt die LilyPond-SVG-Seiten und lässt beim Abspielen einen Strich mitlaufen.
// Jeder Notenkopf/Pause/Taktstrich im SVG trägt data-t (Zeit in ganzen Noten) und
// data-sys (Startzeit seiner Notenzeile) – daraus wird die Strich-Position interpoliert.
"use strict";

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = {
  get(k, d) { try { const v = localStorage.getItem("vk.viewer." + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("vk.viewer." + k, JSON.stringify(v)); } catch { /* egal */ } },
};

const V = {
  song: null, sheet: null,
  systems: [],      // {page, el, t0, t1, top, bottom, pts:[{t,x}]}  (Koordinaten relativ zur Seitenbreite)
  pos: 0,           // aktuelle Zeit (ganze Noten)
  playing: false, t0: 0, startPos: 0, run: null, lastSys: null,
  zoom: 1,
};

async function init() {
  const q = new URLSearchParams(location.search);
  const id = q.get("song") || "stille-nacht";
  V.song = await (await fetch(`../songs/${id}.json`)).json();
  document.title = `${V.song.title} · Noten`;
  $("songTitle").textContent = `${V.song.title} – Noten`;
  $("trainerLink").href = `../trainer/?song=${id}`;

  const sel = $("sheetSelect");
  for (const s of V.song.sheets) {
    const o = document.createElement("option"); o.value = s.id; o.textContent = s.title; sel.appendChild(o);
  }
  sel.value = q.get("sheet") || store.get("sheet", "partitur");
  if (!V.song.sheets.some((s) => s.id === sel.value)) sel.value = V.song.sheets[0].id;
  $("tempo").value = store.get("tempo", V.song.tempo);
  $("sound").value = store.get("sound", "all");
  V.zoom = store.get("zoom", window.innerWidth < 700 ? 1.8 : 1);

  sel.addEventListener("change", () => { store.set("sheet", sel.value); loadSheet(); });
  $("tempo").addEventListener("input", () => { labels(); if (V.playing) { pause(); play(); } });
  $("tempo").addEventListener("change", () => store.set("tempo", +$("tempo").value));
  $("sound").addEventListener("change", () => { store.set("sound", $("sound").value); if (V.playing) { pause(); play(); } });
  $("playBtn").addEventListener("click", () => (V.playing ? pause() : play()));
  $("rewindBtn").addEventListener("click", () => seek(0, true));
  $("zoomIn").addEventListener("click", () => setZoom(V.zoom + 0.2));
  $("zoomOut").addEventListener("click", () => setZoom(V.zoom - 0.2));
  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" && !/INPUT|SELECT|BUTTON/.test(document.activeElement.tagName)) {
      e.preventDefault(); V.playing ? pause() : play();
    }
  });
  window.addEventListener("resize", () => drawCursor(true));
  labels();
  await loadSheet();
}

function labels() { $("tempoVal").textContent = `${$("tempo").value}/Min.`; }

function setZoom(z) {
  V.zoom = clamp(Math.round(z * 10) / 10, 0.6, 2.6);
  store.set("zoom", V.zoom);
  applyZoom(); drawCursor(true);
}
function applyZoom() {
  const inner = document.querySelector(".pages-inner"); if (!inner) return;
  inner.style.width = `min(${Math.round(V.zoom * 100)}%, ${Math.round(V.zoom * 900)}px)`;
  $("zoomVal").textContent = `${Math.round(V.zoom * 100)} %`;
}

// ------------------------------------------------------------------ Blatt laden
async function loadSheet() {
  V.sheet = V.song.sheets.find((s) => s.id === $("sheetSelect").value);
  const root = $("pages"); root.innerHTML = "";
  const inner = document.createElement("div"); inner.className = "pages-inner"; root.appendChild(inner);
  applyZoom();
  V.systems = []; V.lastSys = null;
  if (V.sheet.html) {
    const pg = document.createElement("div"); pg.className = "page";
    const fr = document.createElement("iframe"); fr.src = V.sheet.html; fr.title = V.sheet.title;
    pg.appendChild(fr); inner.appendChild(pg);
    drawCursor(true);
    return;
  }
  const svgs = await Promise.all(V.sheet.pages.map((u) => fetch(u).then((r) => r.text())));
  svgs.forEach((txt, i) => {
    const pg = document.createElement("div"); pg.className = "page"; pg.dataset.page = i;
    pg.innerHTML = txt;
    const cur = document.createElement("div"); cur.className = "cursor"; cur.hidden = true; pg.appendChild(cur);
    pg.addEventListener("click", (e) => onPageClick(e, pg));
    inner.appendChild(pg);
    cropSvg(pg.querySelector("svg"));
  });
  measure();
  drawCursor(true);
}

// Weiße Seitenränder wegschneiden: mehr Platz für die Noten (v. a. am Handy)
function cropSvg(svg) {
  if (!svg) return;
  try {
    const bb = svg.getBBox(), pad = 3;
    svg.setAttribute("viewBox", `${bb.x - pad} ${bb.y - pad} ${bb.width + 2 * pad} ${bb.height + 2 * pad}`);
    svg.removeAttribute("width"); svg.removeAttribute("height");
  } catch { /* dann eben mit Rand */ }
}

// Positionen aller markierten Elemente einsammeln und zu Notenzeilen gruppieren
function measure() {
  const bySys = new Map();
  document.querySelectorAll(".page").forEach((pg) => {
    const pr = pg.getBoundingClientRect(); const W = pr.width;
    pg.querySelectorAll("g.vk").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) return;
      const t = parseFloat(el.dataset.t), sys = el.dataset.sys;
      if (Number.isNaN(t) || sys === "") return;
      const key = `${pg.dataset.page}|${sys}`;
      if (!bySys.has(key)) bySys.set(key, { page: +pg.dataset.page, el: pg, t0: parseFloat(sys), items: [], top: 1e9, bottom: -1e9 });
      const s = bySys.get(key);
      s.items.push({ t, x: (r.left + r.width / 2 - pr.left) / W, bar: el.dataset.k === "bar" });
      s.top = Math.min(s.top, (r.top - pr.top) / W);
      s.bottom = Math.max(s.bottom, (r.bottom - pr.top) / W);
    });
  });
  const systems = [...bySys.values()].sort((a, b) => a.t0 - b.t0);
  for (const s of systems) {
    // pro Zeitpunkt: Median der Notenköpfe; nur wenn keine Note da ist, den Taktstrich nehmen
    const byT = new Map();
    for (const it of s.items) {
      const k = it.t.toFixed(5);
      if (!byT.has(k)) byT.set(k, { t: it.t, notes: [], bars: [] });
      (it.bar ? byT.get(k).bars : byT.get(k).notes).push(it.x);
    }
    const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
    s.pts = [...byT.values()].map((v) => ({ t: v.t, x: v.notes.length ? med(v.notes) : med(v.bars) }))
      .sort((a, b) => a.t - b.t);
    // monoton machen (Sicherheitsnetz)
    for (let i = 1; i < s.pts.length; i++) s.pts[i].x = Math.max(s.pts[i].x, s.pts[i - 1].x);
    delete s.items;
  }
  systems.forEach((s, i) => { s.t1 = i + 1 < systems.length ? systems[i + 1].t0 : V.song.length; });
  V.systems = systems;
}

function systemAt(t) {
  let s = null;
  for (const x of V.systems) if (x.t0 <= t + 1e-9) s = x;
  return s;
}

function xAt(s, t) {
  const p = s.pts; if (!p.length) return null;
  if (t <= p[0].t) return p[0].x;
  for (let i = 0; i < p.length - 1; i++) {
    if (t < p[i + 1].t) return p[i].x + (p[i + 1].x - p[i].x) * (t - p[i].t) / (p[i + 1].t - p[i].t);
  }
  return p[p.length - 1].x;
}

function tAt(s, x) {
  const p = s.pts;
  if (x <= p[0].x) return p[0].t;
  for (let i = 0; i < p.length - 1; i++) {
    if (x < p[i + 1].x && p[i + 1].x > p[i].x) return p[i].t + (p[i + 1].t - p[i].t) * (x - p[i].x) / (p[i + 1].x - p[i].x);
  }
  return p[p.length - 1].t;
}

function drawCursor(force) {
  const bar = Math.floor(V.pos / V.song.barLength + 1e-6) + 1;
  $("pos").textContent = `Takt ${Math.min(bar, Math.round(V.song.length / V.song.barLength))}`;
  document.querySelectorAll(".cursor").forEach((c) => { c.hidden = true; });
  const s = systemAt(V.pos); if (!s) return;
  const x = xAt(s, V.pos); if (x === null) return;
  const W = s.el.getBoundingClientRect().width;
  const c = s.el.querySelector(".cursor");
  const pad = 0.012;
  c.style.left = `${x * W}px`;
  c.style.top = `${(s.top - pad) * W}px`;
  c.style.height = `${(s.bottom - s.top + 2 * pad) * W}px`;
  c.hidden = false;
  if ((force || s !== V.lastSys) && $("follow").checked && (V.playing || force)) {
    const r = c.getBoundingClientRect();
    const bars = document.querySelector(".toolbar").getBoundingClientRect().bottom;
    const visible = r.top > bars + 10 && r.bottom < window.innerHeight - 10;
    if (!visible || (V.playing && s !== V.lastSys)) {
      window.scrollTo({ top: window.scrollY + r.top - bars - window.innerHeight * 0.12, behavior: force ? "auto" : "smooth" });
    }
  }
  // bei Zoom: waagrecht mitscrollen
  const box = $("pages");
  if (box.scrollWidth > box.clientWidth + 4 && $("follow").checked) {
    const cx = c.getBoundingClientRect().left - box.getBoundingClientRect().left;
    if (cx < box.clientWidth * 0.15 || cx > box.clientWidth * 0.8) {
      box.scrollTo({ left: box.scrollLeft + cx - box.clientWidth * 0.3, behavior: V.playing ? "smooth" : "auto" });
    }
  }
  V.lastSys = s;
}

function onPageClick(e, pg) {
  const pr = pg.getBoundingClientRect(); const W = pr.width;
  const x = (e.clientX - pr.left) / W, y = (e.clientY - pr.top) / W;
  const cands = V.systems.filter((s) => s.el === pg);
  if (!cands.length) return;
  // nächstgelegene Notenzeile (vertikal)
  let best = null, bd = 1e9;
  for (const s of cands) {
    const d = y < s.top ? s.top - y : y > s.bottom ? y - s.bottom : 0;
    if (d < bd) { bd = d; best = s; }
  }
  if (bd > 0.08) return;
  let t = tAt(best, x);
  t = Math.floor(t / (V.song.beatLength / 3) + 1e-6) * (V.song.beatLength / 3); // auf Achtel runden
  seek(clamp(t, best.t0, best.t1 - 1e-6));
}

// ------------------------------------------------------------------ Abspielen
const secPerWhole = () => 60 / +$("tempo").value / V.song.beatLength;

function soundParts() {
  const mode = $("sound").value;
  if (mode === "none") return [];
  if (mode === "backing") return V.song.parts.filter((p) => p.id === "klavier" || p.id === "e-bass");
  if (mode === "sheet" && V.sheet.parts) return V.song.parts.filter((p) => V.sheet.parts.includes(p.id));
  return V.song.parts;
}

async function play() {
  SY.ensure();
  if (SY.ctx.state === "suspended") await SY.ctx.resume();
  if (V.pos >= V.song.length - 1e-6) V.pos = 0;
  const ctx = SY.ctx, spw = secPerWhole();
  const gain = ctx.createGain(); gain.gain.value = 0.8; gain.connect(SY.master);
  V.run = gain;
  V.startPos = V.pos; V.t0 = ctx.currentTime + 0.12;
  const at = (t) => V.t0 + (t - V.startPos) * spw;
  for (const p of soundParts()) {
    const tb = SY.timbreFor(p);
    const vel = p.kind === "keys" ? 0.55 : p.id === "e-bass" ? 0.8 : p.kind === "shaker" ? 0.4 : 0.45;
    for (const n of p.notes) {
      if (n.t + n.d <= V.startPos + 1e-6) continue;
      const st = Math.max(n.t, V.startPos);
      SY.tone(gain, at(st), n.m, (n.t + n.d - st) * spw, tb, vel);
    }
  }
  V.playing = true;
  $("playBtn").textContent = "⏸ Pause";
  requestAnimationFrame(frame);
}

function songTime() {
  const ctx = SY.ctx;
  const out = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
  return V.startPos + Math.max(0, ctx.currentTime - out - V.t0) / secPerWhole();
}

function frame() {
  if (!V.playing) return;
  V.pos = songTime();
  if (V.pos >= V.song.length) { pause(); V.pos = V.song.length; drawCursor(); return; }
  drawCursor();
  requestAnimationFrame(frame);
}

function pause() {
  if (V.playing) V.pos = Math.min(songTime(), V.song.length);
  V.playing = false;
  if (V.run) {
    const g = V.run; V.run = null;
    g.gain.setTargetAtTime(0, SY.ctx.currentTime, 0.02);
    setTimeout(() => g.disconnect(), 300);
  }
  $("playBtn").textContent = "▶ Abspielen";
}

function seek(t, scroll) {
  const was = V.playing;
  if (was) pause();
  V.pos = t;
  drawCursor(!!scroll);
  if (was) play();
}

init();
