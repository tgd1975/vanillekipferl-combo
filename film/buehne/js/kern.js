// Rechnen und Zeichnen, das alle brauchen. Alles ist eine reine Funktion seiner Eingaben: keine Uhr, kein Zufall ohne festen Wert.
"use strict";
const B = window.B = { W: 1080, H: 1350, szenen: {} };

B.klemm = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
B.misch = (a, b, k) => a + (b - a) * k;
B.weich = (x) => { x = B.klemm(x); return x * x * (3 - 2 * x); };
// 0 bis a, dann in d Sekunden weich auf 1
B.auf = (t, a, d = 0.3) => B.weich((t - a) / d);
// 0 – 1 – 0: ab a hinein, bis b hinaus
B.fenster = (t, a, b, rein = 0.2, raus = rein) => Math.min(B.weich((t - a) / rein), B.weich((b - t) / raus));
// Sprung von 0 auf 1 mit Überschwingen und Nachfedern (u = Sekunden seit dem Start)
B.federn = (u, freq = 2.2, daempf = 6) => (u <= 0 ? 0 : 1 - Math.exp(-daempf * u) * Math.cos(2 * Math.PI * freq * u));
// gedämpftes Nachschwingen um 0 (nach einem Stoß)
B.schwing = (u, freq = 3, daempf = 5) => (u <= 0 ? 0 : Math.exp(-daempf * u) * Math.sin(2 * Math.PI * freq * u));
// Buckel: einmal hinauf und hinunter in d Sekunden
B.buckel = (t, a, d) => { const u = (t - a) / d; return u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u); };
// fester „Zufall“ 0..1 aus zwei Zahlen
B.streu = (i, k = 0) => { let z = (Math.imul((i | 0) + 1013, 2654435761) ^ Math.imul((k | 0) + 7919, 1597334677)) >>> 0; z = Math.imul(z ^ (z >>> 15), 2246822519) >>> 0; return ((z ^ (z >>> 13)) >>> 0) / 4294967296; };
// ruhiges Wandern zwischen −1 und 1
B.wander = (t, saat = 0) => 0.6 * Math.sin(t * 1.13 + saat * 2.1) + 0.4 * Math.sin(t * 1.91 + saat * 5.3);

// Schlüsselbilder: [[t, wert, weg?], …] – Wert Zahl oder Liste; weg 'gerade', 'aus' (schnell, sanft an), 'schwupp' (mit Überschwingen)
B.bahn = (t, k) => {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    const [t1, v1, weg] = k[i];
    if (t > t1) continue;
    const [t0, v0] = k[i - 1];
    let u = (t - t0) / (t1 - t0 || 1);
    u = weg === "gerade" ? u : weg === "aus" ? 1 - (1 - u) ** 3 : weg === "schwupp" ? 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2 : B.weich(u);
    return Array.isArray(v0) ? v0.map((a, j) => B.misch(a, v1[j], u)) : B.misch(v0, v1, u);
  }
  return k[k.length - 1][1];
};

const pfade = new Map();
B.pfad = (d) => { let p = pfade.get(d); if (!p) pfade.set(d, (p = new Path2D(d))); return p; };

B.rund = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
B.kreis = (g, x, y, r, fuell, strich, breite) => {
  g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 2 * Math.PI);
  if (fuell) { g.fillStyle = fuell; g.fill(); }
  if (strich) { g.strokeStyle = strich; g.lineWidth = breite; g.stroke(); }
};
B.fuelle = (g, d, fuell, strich, breite) => {
  const p = typeof d === "string" ? B.pfad(d) : d;
  if (fuell) { g.fillStyle = fuell; g.fill(p); }
  if (strich) { g.strokeStyle = strich; g.lineWidth = breite; g.lineJoin = "round"; g.lineCap = "round"; g.stroke(p); }
};
B.linie = (g, d, farbe, breite) => B.fuelle(g, d, null, farbe, breite);
B.schrift = (px, gewicht = 700) => `${gewicht} ${px}px "Noto Sans", system-ui, sans-serif`;
B.verlauf = (g, x0, y0, x1, y1, ...stufen) => { const v = g.createLinearGradient(x0, y0, x1, y1); stufen.forEach(([o, f]) => v.addColorStop(o, f)); return v; };
B.leuchten = (g, x, y, r, farbe0, farbe1) => { const v = g.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, farbe0); v.addColorStop(1, farbe1); g.fillStyle = v; g.fillRect(x - r, y - r, 2 * r, 2 * r); };

B.TINTE = "#2b2118";
B.CREME = "#fffaf0";
B.HELL = "#e8c07a";   // Akzent hell (GESTALTUNG.md 3.1)
B.AKZENT = "#a85b17";
