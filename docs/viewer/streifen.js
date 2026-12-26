// Rückmelde-Streifen über jeder Notenzeile: Hüllkurve der eigenen Aufnahme, gefärbt je Note
// (grün getroffen, orange knapp/zu früh/zu spät, rot falsch/fehlt), Zeichen je Note, beim Gesang
// zusätzlich der gesungene Tonverlauf relativ zum Soll. Konzept Abschnitt 4.3.

const farben = () => {
  const cs = getComputedStyle(document.documentElement);
  const v = (n) => cs.getPropertyValue(n).trim();
  return { ok: v("--st-ok"), near: v("--st-near"), bad: v("--st-bad"), leer: v("--st-leer"), bg: v("--st-bg"),
    ink: v("--st-ink"), linie: v("--st-linie"), mitte: v("--st-mitte"), grund: v("--u-page") };
};

// Höhe des Tonverlaufs: Abstand zum Soll (Halbtöne) → −1…1, logarithmisch – kleine Abweichungen fein aufgelöst,
// ein Halbton auf halber Höhe, erst ein Tritonus (6 Halbtöne) am Rand. Linear (±1 Halbton = Rand) klebte die Linie
// beim Singen dauernd am Rand.
const LOG_K = 0.25;
export const linienHoehe = (d) => Math.sign(d) * Math.min(1, Math.log1p(Math.abs(d) / LOG_K) / Math.log1p(6 / LOG_K));

// Mindesthöhe der Tippfläche eines Streifens (Konzept Layout, Leitlinie 3, L-13) in px
export const TIPP_MIN = 44;

// Polster oben und unten (px, ganze Pixel nach oben gerundet), damit die Tippfläche eines Streifens der Höhe h mindestens
// `ziel` hoch wird, ohne die Zeichnung zu ändern. Zuerst nimmt es die freie Lücke über und unter dem Streifen
// (`luecke.oben`/`.unten`, px); was dort nicht Platz hat, geht nach unten über die Notenzeile selbst – das Polster ist
// unsichtbar, ein Tipp ohne Treffer gilt dem Blatt (viewer.js, tippStreifen).
export function tippPolster(h, luecke, ziel = TIPP_MIN) {
  const fehlt = Math.max(0, ziel - h);
  if (!fehlt) return { oben: 0, unten: 0 };
  const oben = Math.min(fehlt / 2, Math.max(0, luecke.oben));
  const unten = Math.min(fehlt - oben, Math.max(0, luecke.unten));
  const rest = fehlt - oben - unten;
  return { oben: Math.ceil(oben), unten: Math.ceil(unten + rest) };
}

// Lage des Streifens: freier Streifen direkt über der Notenzeile (aus der Belegung der SVG-Elemente)
export function lanes(systems) {
  const byPage = new Map();
  for (const s of systems) { if (!byPage.has(s.el)) byPage.set(s.el, []); byPage.get(s.el).push(s); }
  for (const [pg, list] of byPage) {
    const svg = pg.querySelector("svg"); if (!svg) continue;
    const pr = pg.getBoundingClientRect(), W = pr.width;
    const iv = [];
    svg.querySelectorAll("path, text, rect, line, polygon, polyline, ellipse, circle, use").forEach((e) => {
      const r = e.getBoundingClientRect();
      if (!r.width && !r.height) return;
      iv.push([(r.top - pr.top) / W, (r.bottom - pr.top) / W]);
    });
    iv.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const [a, b] of iv) {
      const last = merged[merged.length - 1];
      if (last && a <= last[1] + 0.002) last[1] = Math.max(last[1], b); else merged.push([a, b]);
    }
    list.sort((a, b) => a.top - b.top);
    list.forEach((s, i) => {
      const lo = i ? list[i - 1].bottom : 0;
      // freie Lücken zwischen lo und der Oberkante der Notenzeile
      const gaps = [];
      let y = lo;
      for (const [a, b] of merged) {
        if (b <= lo) continue;
        if (a >= s.top) break;
        if (a > y) gaps.push([y, Math.min(a, s.top)]);
        y = Math.max(y, b);
      }
      const usable = gaps.filter(([a, b]) => b - a >= 0.022);
      const g = usable.length ? usable[usable.length - 1] : gaps.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0];
      if (!g) { s.lane = null; return; }
      const h = Math.min(0.05, (g[1] - g[0]) * 0.8);
      const x0 = s.pts.length ? s.pts[0].x - 0.012 : 0.1, x1 = s.pts.length ? s.pts[s.pts.length - 1].x + 0.005 : 0.95;
      const top = g[1] - (g[1] - g[0] - h) / 2 - h;
      s.lane = { top, h, x0, x1, frei: { oben: top - g[0], unten: g[1] - top - h } };   // frei: Platz über/unter dem Streifen (Anteile der Seitenbreite)
    });
  }
}

// Canvas je Notenzeile anlegen bzw. an Größe anpassen
export function aufbauen(systems, onTap) {
  for (const s of systems) {
    if (!s.lane) continue;
    const W = s.el.getBoundingClientRect().width;
    if (!s.canvas) {
      s.canvas = document.createElement("canvas");
      s.canvas.className = "streifen";
      s.canvas.addEventListener("click", (e) => { e.stopPropagation(); onTap(e.currentTarget.zeile, e); });
      s.el.appendChild(s.canvas);
    }
    const c = s.canvas, dpr = window.devicePixelRatio || 1;
    c.zeile = s;   // nach dem Neu-Einpassen wandert das Canvas zur neuen Zeile – der Tipp muss mit deren Maßen rechnen
    const w = (s.lane.x1 - s.lane.x0) * W, h = s.lane.h * W;
    // unsichtbares Polster: Tippfläche ≥ 44px, der Streifen selbst bleibt, wie er ist
    const pol = tippPolster(h, { oben: s.lane.frei.oben * W, unten: s.lane.frei.unten * W });
    c.style.left = `${s.lane.x0 * W}px`; c.style.top = `${s.lane.top * W - pol.oben}px`;
    c.style.width = `${w}px`; c.style.height = `${h}px`;
    c.style.paddingTop = `${pol.oben}px`; c.style.paddingBottom = `${pol.unten}px`;
    c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
    s.cw = w; s.ch = h; s.W = W;
  }
}

const pegel = (rms) => Math.max(0, Math.min(1, (Math.log10(Math.max(rms, 1e-5)) + 3.3) / 2.6));

// Mindestbreite eines Pausenfelds (px): eine kurze Pause am Zeilenende bleibt sichtbar
const PAUSE_BREITE = 14;

/* zeichnen(s, d) – d: { part, ziel: [{n, i}], urteile: Map(i -> r), env: [{st, rms}], linie: [{st, d}],
 *   bereiche: [[from, to]], xAt(s, t), bis: Song-Zeit, bis zu der während einer Aufnahme gezeichnet wird,
 *   pausen: [{von, bis, stufe: "ok"|"bad"|null, zeichen}] (gewertete Pausen), luecken: [{von, bis}] (alle Pausen der Stimme) }
 */
export function zeichnen(s, d) {
  if (!s.canvas) return;
  const c = s.canvas, g = c.getContext("2d"), dpr = window.devicePixelRatio || 1;
  const F = farben();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, s.cw, s.ch);
  const X = (t) => (d.xAt(s, t) - s.lane.x0) * s.W;
  const mid = s.ch * 0.42, amp = s.ch * 0.36, signY = s.ch - 1;
  const hat = (t) => d.bereiche.some(([a, b]) => t >= a - 1e-6 && t < b - 1e-6);
  const ziel = d.ziel.filter(({ n }) => n.t >= s.t0 - 1e-6 && n.t < s.t1 - 1e-6);
  const pausen = (d.pausen || []).filter((p) => p.bis > s.t0 + 1e-6 && p.von < s.t1 - 1e-6);
  const any = ziel.some(({ n, i }) => d.urteile.has(i) || hat(n.t)) || pausen.length > 0;
  // Vor der ersten Aufnahme dieser Zeile bleibt der Platz frei: keine graue Grundlinie (Konzept Layout, E-4)
  if (!any) return;
  g.fillStyle = F.bg;   // Grundlinie unter der Aufnahme
  roundRect(g, 0, mid - amp - 2, s.cw, 2 * amp + 4, 6); g.fill();
  ziel.forEach(({ n, i }, k) => {
    const next = ziel[k + 1];
    // eine Note reicht bis zur nächsten – außer dazwischen liegt eine Pause, die hat ihr eigenes Feld
    const pause = (d.luecken || []).find((l) => l.von > n.t + 1e-6 && (!next || l.von < next.n.t - 1e-6));
    const t1 = Math.min(next ? next.n.t : n.t + n.d, pause ? pause.von : Infinity, s.t1, d.bis ?? Infinity);
    if (t1 <= n.t) return;
    const r = d.urteile.get(i);
    const col = r ? F[r.stufe] : hat(n.t) ? F.leer : null;
    if (!col) return;
    const xa = X(n.t), xb = Math.max(xa + 2, X(t1) - 1.5);
    if (r && r.zeichen === "–") {
      // nicht gehört: leeres, rot umrandetes Feld
      g.strokeStyle = col; g.lineWidth = 2; g.setLineDash([4, 3]);
      roundRect(g, xa + 1, mid - amp * 0.6, xb - xa - 2, amp * 1.2, 4); g.stroke(); g.setLineDash([]);
      g.fillStyle = F.ink; g.font = `bold ${Math.max(9, Math.min(13, s.ch * 0.26))}px system-ui, sans-serif`;
      g.textBaseline = "bottom"; g.fillText(r.zeichen, xa + 1, signY);
      return;
    }
    // Hüllkurve in diesem Abschnitt
    const pts = d.env.filter((p) => p.st >= n.t && p.st < t1);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(xa, mid);
    if (pts.length > 1) {
      for (const p of pts) g.lineTo(X(p.st), mid - 2 - pegel(p.rms) * amp);
      g.lineTo(xb, mid - 2);
      g.lineTo(xb, mid + 2);
      for (let j = pts.length - 1; j >= 0; j--) g.lineTo(X(pts[j].st), mid + 2 + pegel(pts[j].rms) * amp);
    } else {
      // nur Urteil gespeichert (ältere Aufnahme): flacher Balken
      g.lineTo(xa, mid - amp * 0.35); g.lineTo(xb, mid - amp * 0.35); g.lineTo(xb, mid + amp * 0.35); g.lineTo(xa, mid + amp * 0.35);
    }
    g.closePath(); g.fill();
    // Zeichen je Note
    if (r) {
      g.fillStyle = F.ink; g.font = `bold ${Math.max(9, Math.min(13, s.ch * 0.26))}px system-ui, sans-serif`;
      g.textBaseline = "bottom";
      g.fillText(r.zeichen, xa + 1, signY);
    }
  });
  for (const p of pausen) pausenFeld(g, s, p, X, mid, amp, signY, F);
  // Gesang: Tonverlauf relativ zum Soll (Mitte = richtig, gepunktet ±1 Halbton, Skala siehe linienHoehe)
  if (d.part.kind === "voice" && d.linie.length) {
    g.strokeStyle = F.mitte; g.lineWidth = 1; g.setLineDash([3, 3]);
    g.beginPath(); g.moveTo(0, mid); g.lineTo(s.cw, mid); g.stroke();
    g.globalAlpha = 0.45; g.setLineDash([1, 4]);
    const h1 = linienHoehe(1) * amp;
    g.beginPath(); g.moveTo(0, mid - h1); g.lineTo(s.cw, mid - h1); g.moveTo(0, mid + h1); g.lineTo(s.cw, mid + h1); g.stroke();
    g.globalAlpha = 1; g.setLineDash([]);
    g.strokeStyle = F.linie; g.lineWidth = 2; g.lineJoin = "round";
    let prev = null;
    g.beginPath();
    for (const p of d.linie) {
      if (p.st < s.t0 || p.st >= s.t1 || (d.bis != null && p.st > d.bis)) { prev = null; continue; }
      const x = X(p.st), y = mid - linienHoehe(p.d) * amp;
      if (prev && p.st - prev < 0.03) g.lineTo(x, y); else g.moveTo(x, y);
      prev = p.st;
    }
    g.stroke();
  }
}

/* Pause: ein hohles, gestricheltes Feld mit dem Pausenbalken in der Mitte – nie gefüllt wie eine Note. Still grün, etwas zu
 * hören rot und schraffiert, nicht gewertet grau und ohne Zeichen. */
function pausenFeld(g, s, p, X, mid, amp, signY, F) {
  let xa = X(Math.max(p.von, s.t0)) + 1, xb = p.bis >= s.t1 - 1e-6 ? s.cw : X(p.bis) - 2.5;
  if (xb - xa < PAUSE_BREITE) { xb = Math.min(s.cw, xa + PAUSE_BREITE); xa = xb - PAUSE_BREITE; }
  const col = p.stufe ? F[p.stufe] : F.leer, y = mid - amp, h = 2 * amp;
  g.save();
  g.fillStyle = F.grund; roundRect(g, xa, y, xb - xa, h, 3); g.fill();   // die Hüllkurve der Nachbarn endet hier
  if (p.stufe === "bad") {
    g.save(); roundRect(g, xa, y, xb - xa, h, 3); g.clip();
    g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath();
    for (let x = xa - h; x < xb; x += 6) { g.moveTo(x, y + h); g.lineTo(x + h, y); }
    g.stroke(); g.restore();
  }
  g.strokeStyle = col; g.lineWidth = 1.5; g.setLineDash([2, 2]);
  roundRect(g, xa, y, xb - xa, h, 3); g.stroke(); g.setLineDash([]);
  // Pausenbalken wie in den Noten: Strich mit Klötzchen darauf
  const bw = Math.min(10, (xb - xa) * 0.6), mx = (xa + xb) / 2;
  g.fillStyle = F.ink;
  g.fillRect(mx - bw / 2, mid, bw, 1.5); g.fillRect(mx - bw / 4, mid - 4, bw / 2, 4);
  if (p.zeichen) {
    g.font = `bold ${Math.max(9, Math.min(13, s.ch * 0.26))}px system-ui, sans-serif`;
    g.textBaseline = "bottom"; g.fillText(p.zeichen, xa + 1, signY);
  }
  g.restore();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// Sprechblase über einer Note
export function blase(s, xRel, text, stufe) {
  let b = s.blase;
  if (!b) { b = document.createElement("div"); b.className = "blase"; s.el.appendChild(b); s.blase = b; }
  b.textContent = text;
  b.dataset.stufe = stufe;
  b.style.left = `${xRel * s.W}px`;
  b.style.top = `${s.lane.top * s.W}px`;
  b.hidden = false;
}
export function blasenWeg(systems) { for (const s of systems) if (s.blase) s.blase.hidden = true; }
