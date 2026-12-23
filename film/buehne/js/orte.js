// Die Orte von Teil 2: Stube mit Christbaumkugeln, das Notenblatt mit den krabbelnden Noten, die Straßenbahn am Abend
// (ohne Namen und Zeichen eines Betriebs) mit dem Türchen 24, und die Weihnachtsstube fürs Finale.
"use strict";
(() => {
  const BODEN = B.stube.BODEN;
  const leerFenster = [-900, 300, 300, 360];   // die Stube ohne Fenster im Bild

  // ------------------------------------------------------------------ Christbaumkugel am Band
  const FARBE = { gold: ["#f7d98a", "#c8962e", "#8a6417"], blau: ["#9db7e0", "#3d5a8a", "#253a5e"], violett: ["#d1a5c0", "#7b3f61", "#4f2540"], silber: ["#ffffff", "#c3ccd8", "#7d8899"] };
  function kugel(g, x, y, r, farbe, o = {}) {
    const [hell, mitte, dunkel] = FARBE[farbe];
    const w = o.schwung || 0, band = o.band ?? true;
    g.save();
    if (band) {
      const ax = x - Math.sin(w) * (y + 40);
      g.strokeStyle = "#a9825a"; g.lineWidth = 4; g.beginPath(); g.moveTo(ax, -40); g.lineTo(x, y - r); g.stroke();
    }
    g.translate(x, y); g.rotate(-w);
    B.rund(g, -r * 0.24, -r - r * 0.2, r * 0.48, r * 0.28, 5); g.fillStyle = "#cdbfa8"; g.fill(); g.strokeStyle = "#8d7f6c"; g.lineWidth = 3; g.stroke();
    const v = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.08, 0, 0, r * 1.05);
    v.addColorStop(0, hell); v.addColorStop(0.45, mitte); v.addColorStop(1, dunkel);
    B.kreis(g, 0, 0, r, v, dunkel, 3);
    g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = r * 0.1; g.lineCap = "round"; g.beginPath(); g.arc(0, 0, r * 0.72, Math.PI * 1.1, Math.PI * 1.38); g.stroke();
    B.kreis(g, r * 0.36, r * 0.42, r * 0.08, "rgba(255,255,255,.7)");
    if (o.text) { g.fillStyle = B.TINTE; g.font = B.schrift(r * 0.82, 800); g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = r * 0.13; g.strokeStyle = "rgba(255,246,220,.9)"; g.lineJoin = "round"; g.strokeText(o.text, 0, r * 0.06); g.fillText(o.text, 0, r * 0.06); }
    g.restore();
  }
  // die vier Kugeln an der Decke, dazu die mit dem f''
  const KUGELN = [[176, 300, 46, "violett"], [352, 196, 38, "blau"], [930, 236, 50, "blau"], [994, 420, 34, "silber"]];
  const F2 = { x: 690, y: 566, r: 74 };

  function stubeMitFenster(g, t) { B.stube.zeichne(g, t, { fenster: [60, 470, 260, 320] }); }
  function stubeLeer(g, t) { B.stube.zeichne(g, t, { fenster: leerFenster }); }

  // ------------------------------------------------------------------ Notenblatt, die Noten krabbeln
  function schluessel(g, x, y, k) {   // Violinschlüssel, (x, y) = g-Linie
    g.save(); g.translate(x, y); g.scale(k, k); g.strokeStyle = "#111"; g.lineWidth = 5; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(2, 6); g.bezierCurveTo(-12, 4, -10, -16, 6, -14); g.bezierCurveTo(26, -12, 24, 26, -2, 24); g.bezierCurveTo(-30, 22, -28, -16, -6, -36);
    g.bezierCurveTo(18, -56, 20, -84, 8, -86); g.bezierCurveTo(-6, -84, -6, -60, 0, -40); g.lineTo(14, 44); g.bezierCurveTo(16, 60, -6, 64, -10, 52); g.stroke();
    B.kreis(g, -5, 50, 7, "#111");
    g.restore();
  }
  const BLATT = { x: 150, y: 190, w: 780, h: 650 };
  const SYSTEME = [BLATT.y + 130, BLATT.y + 320, BLATT.y + 510];
  // Lage der i-ten Note zur Zeit t: sie läuft auf ihrem eigenen Weg hin und her
  function ameise(i, t) {
    const s = SYSTEME[i % 3];
    const x0 = BLATT.x + 130 + ((i * 251) % (BLATT.w - 190)), y0 = s + ((i * 37) % 70) - 36;
    const wx = 1.3 + B.streu(i, 71) * 1.4, wy = 2.1 + B.streu(i, 72) * 2;
    const x = x0 + Math.sin(t * wx + i) * 70 + Math.sin(t * wx * 2.3 + i * 4) * 20;
    const y = y0 + Math.sin(t * wy + i * 2) * 44 + Math.cos(t * wy * 1.7 + i) * 16;
    const vx = Math.cos(t * wx + i) * 70 * wx + Math.cos(t * wx * 2.3 + i * 4) * 46 * wx;
    return [B.klemm(x, BLATT.x + 34, BLATT.x + BLATT.w - 34), y, B.klemm(vx / 260, -0.5, 0.5)];
  }
  function notenblatt(g, t) {
    stubeLeer(g, t);
    const { x, y, w, h } = BLATT;
    g.fillStyle = "rgba(60,30,10,.18)"; B.rund(g, x + 10, y + 16, w, h, 14); g.fill();
    B.rund(g, x, y, w, h, 14); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#cdbfa8"; g.lineWidth = 4; g.stroke();
    g.strokeStyle = "#111"; g.lineWidth = 2.5;
    for (const s of SYSTEME) {
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + 36, s + i * 17); g.lineTo(x + w - 36, s + i * 17); g.stroke(); }
      for (const bx of [x + 36, x + w * 0.52, x + w - 36]) { g.beginPath(); g.moveTo(bx, s - 34); g.lineTo(bx, s + 34); g.stroke(); }
    }
    for (const s of SYSTEME) schluessel(g, x + 72, s + 17, 0.86);
    for (const [px, c] of [[x + 40, "#7b3f61"], [x + w - 40, "#3d5a8a"]]) { B.kreis(g, px, y + 24, 14, c, "#2b2118", 3); B.kreis(g, px - 4, y + 20, 4, "#fff"); }
    for (let i = 0; i < 17; i++) {
      const [nx, ny, r] = ameise(i, t);
      g.save(); g.translate(nx, ny); g.rotate(r * 0.5);
      // sechs Beinchen
      g.strokeStyle = "#111"; g.lineWidth = 3.5; g.lineCap = "round";
      for (let k = -1; k <= 1; k++) {
        const takt = Math.sin(t * 24 + i + k * 2.1) * 7;
        g.beginPath(); g.moveTo(k * 10, 7); g.lineTo(k * 13 + takt, 22); g.moveTo(k * 10, -7); g.lineTo(k * 13 - takt, -19); g.stroke();
      }
      g.beginPath(); g.ellipse(0, 0, 18, 13, -0.3, 0, 2 * Math.PI); g.fillStyle = "#111"; g.fill();
      g.lineWidth = 4.5;
      if (i % 4 !== 3) { g.beginPath(); g.moveTo(16, -3); g.lineTo(16, -52); g.stroke(); if (i % 3 === 0) { g.beginPath(); g.moveTo(16, -52); g.quadraticCurveTo(34, -40, 30, -20); g.stroke(); } }
      for (const dx of [-6, 7]) { B.kreis(g, dx, -2, 4.6, "#fff"); B.kreis(g, dx + 1.6, -2, 2.2, "#111"); }
      g.restore();
    }
  }

  // ------------------------------------------------------------------ Straßenbahn am Abend
  const TUER = { x: 392, y: 176, w: 300, h: BODEN - 176 };
  const FENSTER = [[34, 190, 306, 540], [744, 190, 306, 540]];
  // was draußen vorbeizieht: Häuser mit Licht, Laternen, Lichtpunkte; `weg` in Pixeln
  function draussen(g, x, y, w, h, weg) {
    g.save(); B.rund(g, x, y, w, h, 34); g.clip();
    g.fillStyle = B.verlauf(g, 0, y, 0, y + h, [0, "#1b2442"], [0.75, "#3d436b"], [1, "#565479"]); g.fillRect(x, y, w, h);
    // ferne Häuser (langsam)
    const BR = 150;
    for (let i = Math.floor((weg * 0.35) / BR) - 1; i < Math.floor((weg * 0.35 + 1100) / BR) + 1; i++) {
      const hx = i * BR - weg * 0.35, hh = 150 + B.streu(i, 81) * 190;
      g.fillStyle = "#141b33"; g.fillRect(hx, y + h - hh, BR - 16, hh);
      B.fuelle(g, `M${hx - 8} ${y + h - hh} L${hx + (BR - 16) / 2} ${y + h - hh - 50} L${hx + BR - 8} ${y + h - hh} Z`, "#141b33");
      g.fillStyle = "#ffd98a";
      for (let f = 0; f < 8; f++) if (B.streu(i * 9 + f, 82) > 0.45) g.fillRect(hx + 22 + (f % 2) * 58, y + h - hh + 22 + Math.floor(f / 2) * 52, 26, 30);
    }
    // nahe Laternen und verwischte Lichter (schnell)
    for (let i = Math.floor(weg / 330) - 1; i < Math.floor((weg + 1100) / 330) + 1; i++) {
      const lx = i * 330 - weg + 120;
      g.strokeStyle = "#0e1224"; g.lineWidth = 12; g.beginPath(); g.moveTo(lx, y + h); g.lineTo(lx, y + 130); g.quadraticCurveTo(lx, y + 96, lx + 36, y + 100); g.stroke();
      B.leuchten(g, lx + 40, y + 108, 70, "rgba(255,214,130,.85)", "rgba(255,214,130,0)"); B.kreis(g, lx + 40, y + 108, 13, "#fff0c4");
    }
    for (let i = Math.floor((weg * 1.5) / 97) - 1; i < Math.floor((weg * 1.5 + 1100) / 97) + 1; i++) {
      const lx = i * 97 - weg * 1.5 + B.streu(i, 83) * 60, ly = y + 180 + B.streu(i, 84) * (h - 230), r = 7 + B.streu(i, 85) * 13;
      B.kreis(g, lx, ly, r, ["rgba(255,214,130,.55)", "rgba(255,244,214,.45)", "rgba(190,205,255,.45)"][((i % 3) + 3) % 3]);
    }
    // Schnee zieht schräg vorbei
    g.fillStyle = "rgba(255,255,255,.8)";
    for (let i = 0; i < 60; i++) {
      const sx = x + ((((B.streu(i, 86) * 1400 - weg * 0.8) % (w + 60)) + w + 60) % (w + 60)) - 30, sy = y + ((B.streu(i, 87) * h + weg * 0.12 * (0.5 + B.streu(i, 88))) % h);
      B.kreis(g, sx, sy, 2 + B.streu(i, 89) * 2.5, "rgba(255,255,255,.8)");
    }
    g.fillStyle = "rgba(255,255,255,.07)"; g.beginPath(); g.moveTo(x + w * 0.15, y); g.lineTo(x + w * 0.45, y); g.lineTo(x + w * 0.1, y + h); g.lineTo(x - w * 0.2, y + h); g.fill();
    g.restore();
    B.rund(g, x, y, w, h, 34); g.strokeStyle = "#6c5d4c"; g.lineWidth = 16; g.stroke();
    B.rund(g, x + 9, y + 9, w - 18, h - 18, 27); g.strokeStyle = "#cdbfa8"; g.lineWidth = 3; g.stroke();
  }
  // die Türe: ein Flügel mit einer 24, er schwingt wie ein Adventkalendertürchen auf (auf 0..1), dahinter Licht
  function tuer(g, t, auf, weg) {
    const { x, y, w, h } = TUER;
    B.rund(g, x - 22, y - 22, w + 44, h + 30, 26); g.fillStyle = "#8d7f6c"; g.fill();
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    if (auf > 0) {
      g.fillStyle = B.verlauf(g, 0, y, 0, y + h, [0, "#fff6d8"], [1, "#ffdf99"]); g.fillRect(x, y, w, h);
      B.leuchten(g, x + w / 2, y + h * 0.45, 420, "rgba(255,255,255,.95)", "rgba(255,255,255,0)");
      for (let i = 0; i < 16; i++) B.beiwerk.funke(g, x + 30 + B.streu(i, 91) * (w - 60), y + 60 + ((B.streu(i, 92) * (h - 90) - t * 40) % (h - 90) + h - 90) % (h - 90), 8 + B.streu(i, 93) * 16, "#fff", 0.9);
    }
    g.restore();
    const b = w * Math.cos((auf * Math.PI) / 2.15);   // der Flügel wird beim Aufschwingen schmäler
    g.save(); g.translate(x, y); g.scale(b / w, 1); g.transform(1, 0, 0, 1, 0, 0);
    B.rund(g, 0, 0, w, h, 10); g.fillStyle = "#b9a98f"; g.fill(); g.strokeStyle = "#6c5d4c"; g.lineWidth = 8; g.stroke();
    g.restore();
    g.save(); g.translate(x, y); g.scale(b / w, 1);
    draussen(g, 36, 40, w - 72, 300, weg);
    // das Kalenderfeld mit der 24
    B.rund(g, 46, 392, w - 92, 236, 22); g.fillStyle = "#7b3f61"; g.fill(); g.strokeStyle = B.HELL; g.lineWidth = 8; g.stroke();
    g.setLineDash([4, 18]); g.lineCap = "round"; B.rund(g, 66, 412, w - 132, 196, 14); g.strokeStyle = "#f2e6d5"; g.lineWidth = 5; g.stroke(); g.setLineDash([]);
    g.fillStyle = "#fff8e4"; g.font = B.schrift(148, 800); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("24", w / 2, 516);
    B.kreis(g, w - 34, 700, 16, B.HELL, "#6c5d4c", 4);
    g.restore();
  }
  function metall(g, x0, y0, x1, y1, b) {
    for (const [f, k] of [["#7d858f", 1], ["#c6cdd6", 0.66], ["#fff", 0.2]]) { g.strokeStyle = f; g.lineWidth = b * k; g.lineCap = "round"; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  }
  // weg: gefahrene Strecke; ruck: Vorwärtsschwung beim Bremsen (−1..1); auf: Türchen
  function bahn(g, t, o) {
    const wippe = Math.sin(t * 9.4) * 1.6 * o.fahrt + Math.sin(t * 5.1) * 1.2 * o.fahrt;
    g.save(); g.translate(0, wippe);
    g.fillStyle = B.verlauf(g, 0, 0, 0, BODEN, [0, "#d8c8ad"], [0.12, "#efe3cc"], [1, "#dccaac"]); g.fillRect(0, -10, B.W, BODEN + 10);
    g.fillStyle = "#c4b294"; g.fillRect(0, -10, B.W, 120);
    for (const lx of [200, 660]) { B.rund(g, lx, 34, 260, 34, 17); g.fillStyle = "#fff6dc"; g.fill(); B.leuchten(g, lx + 130, 52, 190, "rgba(255,240,200,.55)", "rgba(255,240,200,0)"); }
    for (const [x, y, w, h] of FENSTER) draussen(g, x, y, w, h, o.weg + (x > 500 ? 420 : 0));
    tuer(g, t, o.auf || 0, o.weg + 200);
    // Sitze
    for (const x of [-30, 130, 744, 904]) {
      B.rund(g, x, 800, 206, 190, 44); g.fillStyle = "#3d5a8a"; g.fill(); g.strokeStyle = "#253a5e"; g.lineWidth = 6; g.stroke();
      B.rund(g, x - 4, 950, 214, 70, 26); g.fillStyle = "#4a6a9c"; g.fill(); g.stroke();
      g.fillStyle = "rgba(255,255,255,.18)"; for (let i = 0; i < 12; i++) B.kreis(g, x + 34 + (i % 4) * 46, 838 + Math.floor(i / 4) * 40, 6, "rgba(255,255,255,.2)");
      metall(g, x + 40, 800, x + 166, 800, 14);
    }
    // oben die Stange mit den Halteschlaufen
    metall(g, -20, 130, 1100, 130, 22);
    for (const [i, x] of [100, 240, 350, 732, 850, 978].entries()) {
      const w = Math.sin(t * 2.6 + i) * 0.07 * o.fahrt - (o.ruck || 0) * 0.55;
      g.save(); g.translate(x, 130); g.rotate(w);
      g.strokeStyle = "#6c5d4c"; g.lineWidth = 12; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 6); g.lineTo(0, 76); g.stroke();
      B.rund(g, -22, 74, 44, 46, 20); g.strokeStyle = "#5e3a1c"; g.lineWidth = 11; g.stroke();
      g.restore();
    }
    // Boden
    g.fillStyle = B.verlauf(g, 0, BODEN, 0, B.H, [0, "#8d7f6c"], [1, "#776a59"]); g.fillRect(0, BODEN, B.W, B.H - BODEN + 10);
    g.fillStyle = "#6c5d4c"; g.fillRect(0, BODEN - 14, B.W, 20);
    g.strokeStyle = "rgba(43,33,24,.2)"; g.lineWidth = 5;
    for (let y = BODEN + 40, h = 40; y < B.H; y += h, h *= 1.2) { g.beginPath(); g.moveTo(0, y); g.lineTo(B.W, y); g.stroke(); }
    g.restore();
  }
  // die Haltestange, an der das Kipferl hängt
  function haltestange(g, y) {
    metall(g, -20, y, 1100, y, 28);
  }

  // ------------------------------------------------------------------ Finale: Christbaum mit Kerzen, Bank für die hintere Reihe
  const zweig = (g, x, y, l, w, farbe) => { g.beginPath(); g.ellipse(x, y, l, 9, w, 0, 2 * Math.PI); g.fillStyle = farbe; g.fill(); };
  const STUFEN = [[400, 96], [485, 150], [575, 205], [672, 262], [775, 318], [882, 368]];   // [Unterkante, halbe Breite]
  // Grün, Stamm und Topf stehen still: einmal malen, merken, je Bild nur hinlegen (spart die halbe Zeichenzeit des Baums)
  let gruen;
  function geaest(x) {
    gruen = new OffscreenCanvas(820, 740); const g = gruen.getContext("2d", { willReadFrequently: true });
    g.translate(410 - x, -300);
    g.fillStyle = "rgba(60,30,10,.18)"; g.beginPath(); g.ellipse(x, 1012, 190, 24, 0, 0, 2 * Math.PI); g.fill();
    B.rund(g, x - 30, 860, 60, 130, 8); g.fillStyle = "#6b4020"; g.fill();
    // Holzkübel mit zwei Eisenreifen
    g.beginPath(); g.moveTo(x - 92, 956); g.lineTo(x + 92, 956); g.lineTo(x + 72, 1012); g.lineTo(x - 72, 1012); g.closePath(); g.fillStyle = "#a9764a"; g.fill(); g.strokeStyle = "#5e3a1c"; g.lineWidth = 5; g.lineJoin = "round"; g.stroke();
    for (const [y, b] of [[968, 87], [998, 76]]) { g.strokeStyle = "#4f4336"; g.lineWidth = 9; g.beginPath(); g.moveTo(x - b, y); g.lineTo(x + b, y); g.stroke(); }
    g.strokeStyle = "rgba(94,58,28,.55)"; g.lineWidth = 3; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + i * 33, 958); g.lineTo(x + i * 27, 1010); g.stroke(); }
    for (let i = STUFEN.length - 1; i >= 0; i--) {
      const [u, b] = STUFEN[i], o = i ? STUFEN[i - 1][0] - 82 : 326;
      const p = new Path2D(); p.moveTo(x, o);
      p.quadraticCurveTo(x + b * 0.34, u - 46, x + b, u);
      for (let k = 1; k <= 8; k++) { const px = x + b - (2 * b * k) / 8; p.quadraticCurveTo(px + b / 8, u - 30, px, u + (k % 2 ? 6 : 0) - (k === 8 ? 0 : 0)); }
      p.quadraticCurveTo(x - b * 0.34, u - 46, x, o); p.closePath();
      g.fillStyle = i % 2 ? "#3f5a41" : "#466447"; g.fill(p); g.strokeStyle = "#2c4030"; g.lineWidth = 5; g.lineJoin = "round"; g.stroke(p);
      for (let k = 0; k < 7 + i * 3; k++) { const fx = (B.streu(k, 160 + i) - 0.5) * 1.5 * b, fy = u - 14 - B.streu(k, 170 + i) * 34; zweig(g, x + fx * 0.86, fy, 20, fx > 0 ? 0.5 : -0.5, k % 2 ? "#527350" : "#35503a"); }
    }
  }
  function christbaum(g, t, x = 540) {
    if (!gruen) geaest(x);
    g.drawImage(gruen, x - 410, 300);
    // Kugeln (keine grünen, roten, orangen) und Kerzen auf den Zweigspitzen
    const farben = ["gold", "violett", "blau", "silber"];
    [[-44, 392, 17], [62, 462, 18], [-96, 552, 20], [120, 566, 19], [-42, 640, 18], [164, 652, 22], [-190, 750, 23], [88, 742, 20], [-100, 838, 24], [222, 852, 24], [30, 846, 19], [-268, 862, 20]]
      .forEach(([dx, y, r], i) => kugel(g, x + dx, y + Math.sin(t * 1.3 + i) * 1.5, r, farben[i % 4], { band: false }));
    STUFEN.forEach(([u, b], i) => { for (const k of [-1, 1]) { kerze(g, t, x + k * (b - 12), u - 4, i * 2 + (k > 0 ? 1 : 0)); } if (i > 1) kerze(g, t, x + (i % 2 ? 0.28 : -0.28) * b, u - 24, 20 + i); });
    // Strohstern als Spitze
    g.save(); g.translate(x, 330); g.rotate(Math.sin(t * 0.9) * 0.04);
    B.leuchten(g, 0, 0, 90 + Math.sin(t * 2.1) * 8, "rgba(255,215,120,.75)", "rgba(255,215,120,0)");
    const st = new Path2D(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * Math.PI - Math.PI / 2, l = i % 2 ? 14 : i % 4 ? 30 : 46; st[i ? "lineTo" : "moveTo"](Math.cos(a) * l, Math.sin(a) * l); } st.closePath();
    g.fillStyle = "#f7d98a"; g.fill(st); g.strokeStyle = "#8a6417"; g.lineWidth = 4; g.stroke(st);
    g.restore();
  }
  function kerze(g, t, x, y, i) {
    const f = 1 + B.wander(t * 6, i) * 0.16;
    B.rund(g, x - 10, y - 4, 20, 9, 3); g.fillStyle = "#cdbfa8"; g.fill();
    B.rund(g, x - 6, y - 34, 12, 32, 3); g.fillStyle = "#f6ecd8"; g.fill();
    B.leuchten(g, x, y - 46, 38 * f, "rgba(255,205,110,.6)", "rgba(255,205,110,0)");
    B.fuelle(g, `M${x} ${y - 56 - f * 4} Q${x + 7} ${y - 44} ${x} ${y - 36} Q${x - 7} ${y - 44} ${x} ${y - 56 - f * 4} Z`, "#ffc14d");
    B.kreis(g, x, y - 41, 2.6, "#fff3c4");
  }
  function bank(g, x, w, sitz, fuss) {
    g.fillStyle = "rgba(60,30,10,.18)"; g.beginPath(); g.ellipse(x + w / 2, fuss, w / 2 + 14, 14, 0, 0, 2 * Math.PI); g.fill();
    g.fillStyle = "#8d5f3a"; for (const bx of [x + 22, x + w - 42]) g.fillRect(bx, sitz + 14, 20, fuss - sitz - 14);
    g.fillRect(x + 36, sitz + 84, w - 72, 12);
    B.rund(g, x, sitz, w, 28, 10); g.fillStyle = "#b07f4f"; g.fill(); g.strokeStyle = "#7a5133"; g.lineWidth = 4; g.stroke();
  }

  B.orte = { kugel, KUGELN, F2, stubeMitFenster, stubeLeer, notenblatt, ameise, BLATT, bahn, haltestange, metall, TUER, christbaum, bank };
})();
