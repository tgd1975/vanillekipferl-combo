// Die Keksstube: Wand, Holzboden, Fenster mit Schnee, Vorhang, Adventkranz. Dazu die Zuckerlacke.
"use strict";
(() => {
  const BODEN = 1062;

  // der feste Teil des Fensters (Rahmen, Himmel, Tannen)
  function aussicht(g, x, y, w, h) {
    g.save();
    B.rund(g, x - 20, y - 20, w + 40, h + 40, 18); g.fillStyle = "#9a6a3f"; g.fill();
    B.rund(g, x, y, w, h, 8); g.clip();
    g.fillStyle = B.verlauf(g, 0, y, 0, y + h, [0, "#3d4a73"], [1, "#8b93b4"]); g.fillRect(x, y, w, h);
    // Tannen und Schneehügel
    g.fillStyle = "#e9eef7"; g.beginPath(); g.ellipse(x + w * 0.25, y + h + 26, w * 0.55, 88, 0, 0, 2 * Math.PI); g.ellipse(x + w * 0.85, y + h + 38, w * 0.5, 92, 0, 0, 2 * Math.PI); g.fill();
    for (const [bx, by, k] of [[0.18, 0.86, 1], [0.34, 0.92, 0.7], [0.82, 0.84, 0.85]]) {
      g.save(); g.translate(x + w * bx, y + h * by); g.scale(k, k); g.fillStyle = "#2c3f4f";
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, -96 + i * 26); g.lineTo(34 + i * 9, -44 + i * 26); g.lineTo(-34 - i * 9, -44 + i * 26); g.fill(); }
      g.restore();
    }
    B.kreis(g, x + w * 0.74, y + h * 0.2, 26, "#f6ecd0");
    g.restore();
  }
  // was sich im Fenster bewegt (Schnee), darüber Sprossen und Fensterbrett
  function fenster(g, t, x, y, w, h, eis) {
    g.save();
    B.rund(g, x, y, w, h, 8); g.clip();
    for (let i = 0; i < 90; i++) {   // Schnee
      const v = 24 + B.streu(i, 2) * 34, yy = (B.streu(i, 1) * h + t * v) % h, xx = B.streu(i, 3) * w + Math.sin(t * 0.8 + i) * 9;
      B.kreis(g, x + xx, y + yy, 2 + B.streu(i, 4) * 3, "rgba(255,255,255,.85)");
    }
    if (eis) eisblumen(g, x, y, w, h, eis);
    g.restore();
    g.fillStyle = "#9a6a3f"; g.fillRect(x + w / 2 - 7, y, 14, h); g.fillRect(x, y + h / 2 - 7, w, 14);
    B.rund(g, x - 34, y + h + 14, w + 68, 24, 8); g.fillStyle = "#b07f4f"; g.fill();
  }
  function eisblumen(g, x, y, w, h, staerke) {
    g.save(); g.globalAlpha = staerke; g.strokeStyle = "rgba(255,255,255,.8)"; g.lineCap = "round";
    for (const [cx, cy] of [[x, y + h], [x + w, y + h], [x, y], [x + w, y]]) {
      for (let a = 0; a < 7; a++) {
        const w0 = Math.atan2(y + h / 2 - cy, x + w / 2 - cx) + (a - 3) * 0.26, l = 60 + B.streu(a, cx + cy) * 70;
        g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); const ex = cx + Math.cos(w0) * l, ey = cy + Math.sin(w0) * l; g.quadraticCurveTo(cx + Math.cos(w0 + 0.3) * l * 0.6, cy + Math.sin(w0 + 0.3) * l * 0.6, ex, ey); g.stroke();
        g.lineWidth = 2; for (let j = 1; j < 4; j++) { const px = B.misch(cx, ex, j / 4), py = B.misch(cy, ey, j / 4); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(w0 + s) * 22, py + Math.sin(w0 + s) * 22); g.stroke(); } }
      }
    }
    g.restore();
  }

  function kerze(g, t, x, y, i) {
    B.rund(g, x - 8, y - 46, 16, 46, 4); g.fillStyle = "#f6ecd8"; g.fill();
    const f = 1 + B.wander(t * 6, i) * 0.14;
    B.leuchten(g, x, y - 60, 52 * f, "rgba(255,205,110,.55)", "rgba(255,205,110,0)");
    B.fuelle(g, `M${x} ${y - 74 - f * 4} Q${x + 10} ${y - 58} ${x} ${y - 49} Q${x - 10} ${y - 58} ${x} ${y - 74 - f * 4} Z`, "#ffc14d");
    B.kreis(g, x, y - 56, 3.5, "#fff3c4");
  }
  function kranz(g, t, x, y) {
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * 2 * Math.PI, px = x + Math.cos(a) * 118, py = y + Math.sin(a) * 30;
      g.save(); g.translate(px, py); g.rotate(a + B.streu(i, 8) * 1.2); g.fillStyle = i % 2 ? "#3f5a41" : "#4d6b4a"; g.beginPath(); g.ellipse(0, 0, 28, 11, 0, 0, 2 * Math.PI); g.fill(); g.restore();
    }
    for (let i = 0; i < 4; i++) kerze(g, t, x - 84 + i * 56, y + (i === 1 || i === 2 ? -20 : 4), i);
  }

  // o: { fenster: [x, y, w, h], eis, kranz: [x, y] }
  // Was stillsteht, wird nur einmal gemalt und gemerkt; Schnee und Kerzen kommen je Bild dazu.
  const gemerkt = new Map();
  function zeichne(g, t, o = {}) {
    const ort = o.fenster === false ? null : o.fenster || [700, 300, 300, 360], schluessel = ort ? ort.join() : "leer";
    let grund = gemerkt.get(schluessel);
    if (!grund) { grund = new OffscreenCanvas(B.W, B.H); fest(grund.getContext("2d", { willReadFrequently: true }), ort); gemerkt.set(schluessel, grund); }
    g.drawImage(grund, 0, 0);
    if (ort) fenster(g, t, ...ort, o.eis);
    if (o.kranz) { const [kx, ky] = o.kranz; B.rund(g, kx - 150, ky + 26, 300, 26, 10); g.fillStyle = "#8d5f3a"; g.fill(); g.fillRect(kx - 118, ky + 50, 18, BODEN - ky - 60); g.fillRect(kx + 100, ky + 50, 18, BODEN - ky - 60); kranz(g, t, kx, ky); }
  }
  function fest(g, ort) {
    g.fillStyle = B.verlauf(g, 0, 0, 0, BODEN, [0, "#f3e6cf"], [1, "#e9d5b3"]); g.fillRect(0, 0, B.W, BODEN);
    g.fillStyle = "rgba(168,91,23,.07)";   // Tapete: feine Streifen und Sterne
    for (let x = 30; x < B.W; x += 108) g.fillRect(x, 0, 34, BODEN);
    for (let j = 0; j < 9; j++) for (let i = 0; i < 10; i++) B.kreis(g, i * 108 + 101 + (j % 2) * 4, j * 128 + 60 + (i % 2) * 40, 5, "rgba(168,91,23,.13)");
    for (const [fx, fy, fw, fh] of ort ? [ort] : []) {
    aussicht(g, fx, fy, fw, fh);
    g.fillStyle = "#8f4b4b";   // Vorhang
    for (const [x, k] of [[fx - 40, 1], [fx + fw + 40, -1]]) B.fuelle(g, `M${x - 26 * k} ${fy - 40} Q${x + 56 * k} ${fy + fh * 0.4} ${x} ${fy + fh * 0.72} Q${x + 26 * k} ${fy + fh * 0.9} ${x + 4 * k} ${fy + fh + 66} L${x - 40 * k} ${fy + fh + 66} Z`, "#9b4f4a");
    B.rund(g, fx - 80, fy - 56, fw + 160, 22, 11); g.fillStyle = "#7a5133"; g.fill();
    }
    // Sockelleiste und Dielen
    g.fillStyle = "#a9764a"; g.fillRect(0, BODEN - 26, B.W, 26);
    g.fillStyle = B.verlauf(g, 0, BODEN, 0, B.H, [0, "#b98a5a"], [1, "#a97a4b"]); g.fillRect(0, BODEN, B.W, B.H - BODEN);
    g.strokeStyle = "rgba(80,45,20,.22)"; g.lineWidth = 4;
    let y = BODEN, h = 46;
    for (let r = 0; y < B.H; r++, y += h, h *= 1.18) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(B.W, y); g.stroke();
      for (let x = (B.streu(r, 21) * 320) | 0; x < B.W; x += 330) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x - 540) * 0.02, y + h); g.stroke(); }
    }
    // Teppich
    g.fillStyle = "#c9a071"; g.beginPath(); g.ellipse(540, 1180, 500, 74, 0, 0, 2 * Math.PI); g.fill();
    g.strokeStyle = "#e6cfa8"; g.lineWidth = 8; g.setLineDash([2, 26]); g.lineCap = "round"; g.beginPath(); g.ellipse(540, 1180, 470, 62, 0, 0, 2 * Math.PI); g.stroke(); g.setLineDash([]);
  }

  // Zuckerlacke am Boden: (x, y) Mitte, b halbe Breite, spur 0..1 = Rutschspur
  function lacke(g, x, y, b, spur = 0) {
    g.save(); g.translate(x, y);
    B.fuelle(g, `M${-b} 0 C${-b * 1.02} -18 ${-b * 0.55} -24 ${-b * 0.2} -18 C${b * 0.15} -30 ${b * 0.7} -20 ${b * 0.82} -10 C${b * 1.12} -6 ${b * 1.02} 16 ${b * 0.66} 17 C${b * 0.3} 30 ${-b * 0.25} 20 ${-b * 0.5} 22 C${-b * 0.95} 24 ${-b * 0.98} 10 ${-b} 0 Z`, "rgba(255,250,240,.94)", "rgba(214,190,150,.9)", 3);
    g.strokeStyle = "#fff"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(-b * 0.62, -8); g.quadraticCurveTo(-b * 0.4, -16, -b * 0.14, -10); g.stroke();
    B.kreis(g, -b * 0.75, -2, 4, "#fff");
    B.kreis(g, b * 1.2, 6, 11, "rgba(255,250,240,.92)"); B.kreis(g, -b * 1.18, 12, 7, "rgba(255,250,240,.92)");
    if (spur > 0) {
      g.strokeStyle = "rgba(201,160,113,.85)"; g.lineWidth = 9;
      for (const dy of [-4, 9]) { g.beginPath(); g.moveTo(8, dy); g.quadraticCurveTo(-b * 0.3 * spur, dy + 6, -b * 0.82 * spur, dy - 2); g.stroke(); }
    }
    g.restore();
  }

  B.stube = { zeichne, lacke, kranz, fenster, BODEN };
})();
