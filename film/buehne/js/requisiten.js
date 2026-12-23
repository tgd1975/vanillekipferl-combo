// Requisiten der Szenen 1–4, 7 und 8: Eisblumen mit dem Titel, Sofa, Sprechblase über mehrere Zeilen, Zuckerwolke,
// das Erlaubnisfenster des Browsers (als Einziges nachgezeichnet), Zählfinger und der Spritzsack.
"use strict";
(() => {
  // ------------------------------------------------------------------ Eisblumen am Fenster mit dem Titel darin
  let frost;
  // r = Fenster [x, y, w, h]; taut 0..1: die Scheibe wird klar, der Titel rinnt davon
  function eisTitel(g, t, r, taut) {
    if (taut >= 1) return;
    const [x, y, w, h] = r;
    frost ||= new OffscreenCanvas(B.W, B.H);
    const f = frost.getContext("2d", { willReadFrequently: true });
    f.clearRect(x - 2, y - 2, w + 4, h + 4);
    f.save(); f.beginPath(); f.rect(x, y, w, h); f.clip();
    f.fillStyle = "rgba(236,244,252,.93)"; f.fillRect(x, y, w, h);
    f.strokeStyle = "#fff"; f.lineCap = "round";
    for (let i = 0; i < 26; i++) {   // Eisfarne vom Rand herein
      const rand = i % 4, a = B.streu(i, 90);
      const sx = rand === 0 ? x : rand === 1 ? x + w : x + a * w, sy = rand === 2 ? y : rand === 3 ? y + h : y + a * h;
      const wi = Math.atan2(y + h / 2 - sy, x + w / 2 - sx) + (B.streu(i, 91) - 0.5), l = 60 + B.streu(i, 92) * 80;
      f.lineWidth = 4; f.beginPath(); f.moveTo(sx, sy); f.lineTo(sx + Math.cos(wi) * l, sy + Math.sin(wi) * l); f.stroke();
      f.lineWidth = 2.5;
      for (let j = 1; j < 5; j++) for (const s of [-1, 1]) { const px = sx + Math.cos(wi) * l * j / 5, py = sy + Math.sin(wi) * l * j / 5, ll = 34 - j * 5; f.beginPath(); f.moveTo(px, py); f.lineTo(px + Math.cos(wi + s * 0.9) * ll, py + Math.sin(wi + s * 0.9) * ll); f.stroke(); }
    }
    // die Schrift ist freigetaut: man sieht durch sie hinaus in die Nacht
    f.globalCompositeOperation = "destination-out";
    f.textAlign = "center"; f.textBaseline = "middle"; f.lineJoin = "round"; f.lineCap = "round";
    const zeilen = [["Drei Tipps", y + h * 0.34], ["genügen", y + h * 0.63]], dick = 3 + taut * 30;
    f.font = B.schrift(132, 800); f.lineWidth = dick; f.strokeStyle = "#000"; f.fillStyle = "#000";
    for (const [z, zy] of zeilen) { f.fillText(z, x + w / 2, zy); f.strokeText(z, x + w / 2, zy); }
    for (let i = 0; i < 34; i++) {   // beim Tauen wachsen weiche Löcher, unten zuerst
      const ox = x + B.streu(i, 93) * w, oy = y + B.streu(i, 94) * h;
      const k = B.klemm((taut - (1 - (oy - y) / h) * 0.3 - B.streu(i, 95) * 0.2) / 0.5);
      if (k <= 0) continue;
      const r = 30 + k * 130, v = f.createRadialGradient(ox, oy, 0, ox, oy, r);
      v.addColorStop(0, `rgba(0,0,0,${k})`); v.addColorStop(0.55, `rgba(0,0,0,${k * 0.8})`); v.addColorStop(1, "rgba(0,0,0,0)");
      f.fillStyle = v; f.fillRect(ox - r, oy - r, 2 * r, 2 * r);
    }
    f.restore();
    g.save(); g.globalAlpha = 1 - B.weich((taut - 0.55) / 0.45);
    g.drawImage(frost, x, y, w, h, x, y, w, h);
    // feiner Rand um die Buchstaben, damit sie auf dem Weiß stehen
    g.globalAlpha = 1 - B.weich(taut / 0.5);
    g.font = B.schrift(132, 800); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#2c3f63";
    for (const [z, zy] of zeilen) g.fillText(z, x + w / 2, zy + taut * 26);
    g.restore();
    // Tropfen rinnen aus der Schrift
    if (taut > 0.02) for (let i = 0; i < 14; i++) {
      const u = B.klemm((taut - B.streu(i, 96) * 0.5) / 0.6);
      if (u <= 0 || u >= 1) continue;
      const px = x + w * (0.16 + 0.68 * B.streu(i, 97)), py = (i % 2 ? y + h * 0.7 : y + h * 0.4) + u * u * h * 0.4;
      g.strokeStyle = `rgba(215,235,250,${0.8 * (1 - u)})`; g.lineWidth = 4; g.lineCap = "round"; g.beginPath(); g.moveTo(px, py - 30 * u); g.lineTo(px, py); g.stroke();
      B.kreis(g, px, py + 3, 6 * (1 - u * 0.5), `rgba(225,240,255,${0.9 * (1 - u)})`);
    }
  }

  // ------------------------------------------------------------------ Sofa (hinten: Lehne; vorn: Sitz)
  const STOFF = "#5f7a63", SCHATTEN = "#44594a", HELL = "#73917a";
  function sofaHinten(g, x, y, b) {
    g.fillStyle = "rgba(60,30,10,.2)"; g.beginPath(); g.ellipse(x, y + 112, b * 0.55, 22, 0, 0, 2 * Math.PI); g.fill();
    B.rund(g, x - b / 2 + 40, y - 230, b - 80, 260, 70); g.fillStyle = STOFF; g.fill(); g.strokeStyle = SCHATTEN; g.lineWidth = 6; g.stroke();
    g.strokeStyle = SCHATTEN; g.lineWidth = 4; for (const k of [-0.17, 0.17]) { g.beginPath(); g.moveTo(x + k * b, y - 210); g.quadraticCurveTo(x + k * b - 10, y - 100, x + k * b, y - 20); g.stroke(); }
    for (let i = 0; i < 6; i++) B.kreis(g, x - b * 0.33 + i * b * 0.132, y - 120 - (i % 2) * 34, 7, SCHATTEN);
  }
  function sofaVorn(g, x, y, b) {
    for (const k of [-1, 1]) { g.fillStyle = "#7a5133"; B.rund(g, x + k * (b / 2 - 60) - 12, y + 84, 24, 36, 6); g.fill(); }
    B.rund(g, x - b / 2 + 30, y - 8, b - 60, 100, 34); g.fillStyle = HELL; g.fill(); g.strokeStyle = SCHATTEN; g.lineWidth = 6; g.stroke();
    g.beginPath(); g.moveTo(x - b / 2 + 60, y + 34); g.lineTo(x + b / 2 - 60, y + 34); g.lineWidth = 4; g.stroke();
    for (const k of [-1, 1]) { B.rund(g, x + k * (b / 2 - 40) - 44, y - 92, 88, 190, 40); g.fillStyle = STOFF; g.fill(); g.lineWidth = 6; g.stroke(); B.kreis(g, x + k * (b / 2 - 40), y - 50, 22, null, SCHATTEN, 5); }
  }

  // ------------------------------------------------------------------ Sprechblase über mehrere Zeilen, Zipfel zu `zu`
  function blase(g, zeilen, x, y, zu, u, deckt = 1, o = {}) {
    if (u <= 0.01 || deckt <= 0.01) return;
    const px = o.px || 50, zh = px * 1.22;
    g.save(); g.globalAlpha = deckt; g.font = B.schrift(px, 800);
    const b = Math.max(...zeilen.map((z) => g.measureText(z).width)) + 70, h = zeilen.length * zh + 40;
    g.translate(zu[0], zu[1]); g.scale(u, u); g.translate(-zu[0], -zu[1]);
    g.lineJoin = "round"; g.strokeStyle = B.TINTE; g.fillStyle = "#fff";
    // Zipfel: aus der Kante, die zum Ziel zeigt
    const unten = zu[1] > y + h / 2, ax = B.klemm(zu[0], x - b / 2 + 60, x + b / 2 - 60), ay = unten ? y + h / 2 : y - h / 2;
    B.rund(g, x - b / 2, y - h / 2, b, h, 40); g.lineWidth = 6; if (o.dumpf) g.setLineDash([22, 14]); g.fill(); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.moveTo(ax - 26, ay - (unten ? 3 : -3)); g.lineTo(zu[0], zu[1]); g.lineTo(ax + 26, ay - (unten ? 3 : -3)); g.fill(); g.stroke();
    g.fillRect(ax - 22, ay - (unten ? 11 : -3), 44, 8);
    g.fillStyle = B.TINTE; g.textAlign = "center"; g.textBaseline = "middle";
    zeilen.forEach((z, i) => g.fillText(z, x + (o.dumpf ? Math.sin(i * 3 + u * 9) * 2 : 0), y - ((zeilen.length - 1) * zh) / 2 + i * zh + 3));
    g.restore();
  }

  // ------------------------------------------------------------------ Zuckerwolke aus weichen Ballen
  let ballen;
  function ball() {
    if (ballen) return ballen;
    ballen = new OffscreenCanvas(256, 256);
    const c = ballen.getContext("2d"), v = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    v.addColorStop(0, "rgba(255,252,244,1)"); v.addColorStop(0.62, "rgba(255,249,238,.96)"); v.addColorStop(0.82, "rgba(250,238,214,.6)"); v.addColorStop(1, "rgba(250,238,214,0)");
    c.fillStyle = v; c.fillRect(0, 0, 256, 256);
    return ballen;
  }
  // Wolke um (x, y) mit Halbmessern rx, ry; t für das Wallen
  function wolke(g, t, x, y, rx, ry, deck = 1, saat = 0, n = 26) {
    if (deck <= 0.01 || rx <= 4) return;
    const c = ball();
    g.save(); g.globalAlpha = deck;
    for (let i = 0; i < n; i++) {
      const a = B.streu(i, saat + 1) * 6.283, d = Math.sqrt(B.streu(i, saat + 2)), wall = 1 + 0.12 * Math.sin(t * 5 + i * 1.7);
      const r = (0.34 + 0.3 * B.streu(i, saat + 3)) * Math.min(rx, ry * 1.3) * wall;
      const px = x + Math.cos(a) * d * (rx - r * 0.5) + Math.sin(t * 1.8 + i) * 9, py = y + Math.sin(a) * d * (ry - r * 0.4) + Math.cos(t * 2.3 + i * 2) * 7;
      g.drawImage(c, px - r, py - r, 2 * r, 2 * r);
    }
    g.restore();
    g.save(); g.globalAlpha = deck; g.fillStyle = "#fff";
    for (let i = 0; i < n * 2; i++) { const a = B.streu(i, saat + 4) * 6.283 + t * (B.streu(i, saat + 7) - 0.5), d = 0.7 + B.streu(i, saat + 5) * 0.55; B.kreis(g, x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry, 2 + B.streu(i, saat + 6) * 5, "#fffdf8"); }
    g.restore();
  }

  // ------------------------------------------------------------------ Erlaubnisfenster: schlicht, ohne Marke
  // Mitte (x, y), u 0..1 beim Aufgehen; gedrueckt: "ja" | null; wackel: welcher Knopf gerade erwogen wird
  const KNOPF = { nein: [-150, 92, 250, 84], ja: [150, 92, 250, 84] };
  function erlaubnis(g, x, y, u, o = {}) {
    if (u <= 0.01) return;
    g.save(); g.translate(x, y); g.scale(0.7 + 0.3 * u, 0.7 + 0.3 * u); g.globalAlpha = B.klemm(u * 1.4);
    g.shadowColor = "rgba(20,10,5,.45)"; g.shadowBlur = 40; g.shadowOffsetY = 16;
    B.rund(g, -320, -170, 640, 340, 34); g.fillStyle = "#ffffff"; g.fill(); g.shadowColor = "transparent";
    g.fillStyle = "#1f1f1f"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = B.schrift(44, 600);
    g.fillText("Darf diese Seite dein", 0, -90); g.fillText("Mikrofon verwenden?", 0, -34);
    for (const [name, text] of [["nein", "Ablehnen"], ["ja", "Zulassen"]]) {
      const [kx, ky, kw, kh] = KNOPF[name], an = o.wackel === name, druck = o.gedrueckt === name;
      g.save(); g.translate(kx, ky); if (druck) g.scale(0.94, 0.94);
      B.rund(g, -kw / 2, -kh / 2, kw, kh, 42);
      if (name === "ja") { g.fillStyle = druck ? "#174ea6" : "#1f66d1"; g.fill(); }
      else { g.fillStyle = an ? "#eef2f8" : "#fff"; g.fill(); g.strokeStyle = "#9aa3ad"; g.lineWidth = 3; g.stroke(); }
      if (an) { g.strokeStyle = "#f2b92c"; g.lineWidth = 8; B.rund(g, -kw / 2 - 9, -kh / 2 - 9, kw + 18, kh + 18, 50); g.stroke(); }
      g.fillStyle = name === "ja" ? "#fff" : "#1f1f1f"; g.font = B.schrift(36, 700); g.fillText(text, 0, 2);
      g.restore();
    }
    g.restore();
  }
  erlaubnis.knopf = (x, y, name) => [x + KNOPF[name][0], y + KNOPF[name][1]];

  // ------------------------------------------------------------------ Zählfinger über der Hand: n = 0..4
  function finger(g, x, y, n, s = 1) {
    g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      const k = B.klemm(n - i);
      if (k <= 0) continue;
      const a = -Math.PI / 2 + (i - 1.5) * 0.36, l = 24 + 30 * k;
      g.strokeStyle = "#b98144"; g.lineWidth = 17; g.beginPath(); g.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.stroke();
      g.strokeStyle = "#f0cf96"; g.lineWidth = 10; g.stroke();
    }
    B.kreis(g, 0, 0, 20, "#f0cf96", "#b98144", 4);
    g.restore();
  }

  // ------------------------------------------------------------------ Spritzsack. (x, y) = Spitze (Tülle), w = Neigung
  // h = Höhe des Sacks
  function spritzsack(g, x, y, w, h, o = {}) {
    if (h < 8) return;
    g.save(); g.translate(x, y); g.rotate(w); const k = h / 480; g.scale(k, k);
    g.lineJoin = "round"; g.lineCap = "round";
    const sack = "M-26 -74 C-60 -190 -150 -300 -150 -382 C-150 -430 -70 -446 0 -446 C70 -446 150 -430 150 -382 C150 -300 60 -190 26 -74 Z";
    B.fuelle(g, "M-44 -430 C-70 -470 -76 -505 -46 -512 C-30 -500 -16 -498 0 -516 C16 -498 34 -502 50 -512 C76 -502 66 -466 44 -430 Z", "#f4ead8", "#b59a72", 7);
    B.fuelle(g, sack, "#fbf4e6", "#b59a72", 8);
    g.save(); g.clip(B.pfad(sack));
    g.strokeStyle = "#c8553f"; g.lineWidth = 26;
    for (let i = -6; i < 8; i++) { g.beginPath(); g.moveTo(i * 66 - 120, -40); g.lineTo(i * 66 + 90, -480); g.stroke(); }
    g.fillStyle = "rgba(120,80,40,.16)"; g.beginPath(); g.ellipse(110, -270, 70, 220, 0.3, 0, 2 * Math.PI); g.fill();
    g.restore();
    B.fuelle(g, sack, null, "#b59a72", 8);
    B.fuelle(g, "M-58 -430 Q0 -408 58 -430 L52 -396 Q0 -376 -52 -396 Z", B.AKZENT, "#8f4b10", 4);
    B.fuelle(g, "M-30 -80 L30 -80 L17 -30 L22 0 L11 -13 L0 2 L-11 -13 L-22 0 L-17 -30 Z", "#cfd4da", "#7c838c", 6);
    if (o.tropfen > 0) B.fuelle(g, `M-13 0 Q0 ${-16} 13 0 Q${18} ${30 * o.tropfen} 0 ${34 * o.tropfen} Q${-18} ${30 * o.tropfen} -13 0 Z`, "#fff", "#d8c8a8", 4);
    g.restore();
  }

  B.requisiten = { eisTitel, sofaHinten, sofaVorn, blase, wolke, ball, erlaubnis, finger, spritzsack };
})();
