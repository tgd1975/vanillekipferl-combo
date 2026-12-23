// Die Combo im Finale: zehn Kekse neben dem Kekserl, jede Sorte mit kleinem Instrument oder singend – einfacher gezeichnet
// als die Hauptfiguren. Dazu der Teller mit den Lebkuchen, die Menschenhand und die Girlande mit den Zeichen.
// Ein Keks: B.combo.keks(g, sorte, o) mit o = { x, y (Füße), s, t, m (Mund 0..1), takt (Schlag, fortlaufend), blick,
// augen ('froh' | 'gross' | 'normal'), duck 0..1, hoch, saat }.
"use strict";
(() => {
  const GLIED = "#8a5a2b", MUND = "#6b2f1c", ZUNGE = "#d9776a", MARMELADE = "#8e2440";

  function gesicht(g, x, y, o, weit = 17, hell = false) {
    const r = o.augen === "gross" ? 13 : 10.5, blink = o.augen !== "gross" && B.figur.blinzeln(o.t, o.saat) > 0.5;
    for (const k of [-1, 1]) {
      const ex = x + k * weit;
      if (o.augen === "froh" || blink) {
        g.strokeStyle = hell ? "#fff" : B.TINTE; g.lineWidth = 4.5; g.lineCap = "round"; g.beginPath(); g.moveTo(ex - 9, y + 3); g.quadraticCurveTo(ex, y - 9, ex + 9, y + 3); g.stroke();
      } else {
        B.kreis(g, ex, y, r, "#fff", B.TINTE, 2.5);
        const bx = B.klemm(o.blick?.[0] ?? 0, -1, 1), by = B.klemm(o.blick?.[1] ?? 0, -1, 1);
        B.kreis(g, ex + bx * r * 0.42, y + by * r * 0.42, r * (o.augen === "gross" ? 0.45 : 0.58), B.TINTE);
        B.kreis(g, ex + bx * r * 0.42 + 2, y + by * r * 0.42 - 2.5, 2, "#fff");
      }
      g.globalAlpha = 0.6; B.kreis(g, ex + k * 10, y + 16, 7, "#d97a5a"); g.globalAlpha = 1;
    }
    const my = y + 20;
    if (o.augen === "gross" && o.duck > 0.2) {   // erschrocken: kleiner zittriger Mund
      g.strokeStyle = hell ? "#fbe3c4" : MUND; g.lineWidth = 4; g.lineCap = "round"; g.beginPath(); g.moveTo(x - 11, my + 4); g.quadraticCurveTo(x - 5, my - 3, x, my + 3); g.quadraticCurveTo(x + 5, my + 9, x + 11, my + 2); g.stroke();
    } else if (o.m < 0.08) {
      g.strokeStyle = hell ? "#fbe3c4" : MUND; g.lineWidth = 4.5; g.lineCap = "round"; g.beginPath(); g.moveTo(x - 12, my); g.quadraticCurveTo(x, my + 11, x + 12, my); g.stroke();
    } else {
      const rx = 8 + 4 * o.m, ry = 4 + 11 * o.m;
      g.beginPath(); g.ellipse(x, my + ry * 0.5, rx, ry, 0, 0, 2 * Math.PI); g.fillStyle = MUND; g.fill(); g.strokeStyle = hell ? "#fbe3c4" : "#7a4a20"; g.lineWidth = 3; g.stroke();
      if (ry > 8) { g.save(); g.clip(); B.kreis(g, x, my + ry * 1.45, rx * 0.75, ZUNGE); g.restore(); }
    }
  }
  function arm(g, a, b, farbe, seite = 1) {
    const e = B.figur.gelenk(a, b, 64, seite);
    B.figur.glied(g, a, e, b, 9);
    B.kreis(g, b[0], b[1], 9.5, farbe, "#8a5a2b", 2.5);
  }
  function beine(g, o, breit = 24) {
    g.strokeStyle = GLIED; g.lineWidth = 10; g.lineCap = "round";
    for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * (breit - 4), -44); g.quadraticCurveTo(k * (breit + 8 + o.duck * 16), -24, k * breit, -3); g.lineTo(k * (breit + 13), -1); g.stroke(); }
  }
  const punkte = (g, liste, farbe) => { for (const [x, y, r] of liste) B.kreis(g, x, y, r, farbe); };
  const oval = (g, x, y, rx, ry, w, fuell, strich, b = 4) => { g.beginPath(); g.ellipse(x, y, rx, ry, w, 0, 2 * Math.PI); g.fillStyle = fuell; g.fill(); if (strich) { g.strokeStyle = strich; g.lineWidth = b; g.stroke(); } };
  function liederblatt(g, x, y, w) {   // Notenblatt: schwarz auf weiß
    g.save(); g.translate(x, y); g.rotate(w);
    g.fillStyle = "#fff"; g.strokeStyle = "#8d7f6c"; g.lineWidth = 3; B.rund(g, -32, -20, 64, 42, 4); g.fill(); g.stroke();
    g.strokeStyle = "#111"; g.lineWidth = 1.5; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-24, -10 + i * 6); g.lineTo(24, -10 + i * 6); g.stroke(); }
    for (const [nx, ny] of [[-12, -2], [2, 4], [16, -6]]) { oval(g, nx, ny, 4, 3, -0.3, "#111"); g.beginPath(); g.moveTo(nx + 3.5, ny); g.lineTo(nx + 3.5, ny - 13); g.stroke(); }
    g.restore();
  }
  function zupfInstrument(g, x, y, w, k, holz, hals) {
    g.save(); g.translate(x, y); g.rotate(w); g.scale(k, k);
    g.strokeStyle = hals; g.lineWidth = 13; g.lineCap = "round"; g.beginPath(); g.moveTo(-18, 0); g.lineTo(-92, 0); g.stroke();
    B.rund(g, -108, -11, 22, 22, 5); g.fillStyle = hals; g.fill();
    g.beginPath(); g.ellipse(-12, 0, 24, 27, 0, 0, 2 * Math.PI); g.ellipse(22, 0, 34, 36, 0, 0, 2 * Math.PI); g.strokeStyle = "#5e3a1c"; g.lineWidth = 8; g.stroke(); g.fillStyle = holz; g.fill();
    B.kreis(g, 6, 0, 11, "#4a2a17");
    g.strokeStyle = "#f6ecd8"; g.lineWidth = 1.6; for (const dy of [-4, 0, 4]) { g.beginPath(); g.moveTo(-92, dy); g.lineTo(36, dy); g.stroke(); }
    B.rund(g, 34, -12, 7, 24, 3); g.fillStyle = "#4a2a17"; g.fill();
    g.restore();
  }

  // ------------------------------------------------------------------ die Sorten; Ursprung an den Füßen, Körpermitte bei y ≈ −105
  const SORTEN = {
    // Linzer Auge (Alt 1): gezackte Scheibe mit Staubzucker und drei Fenstern mit Marmelade
    alt1(g, o) {
      beine(g, o);
      for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI; B.kreis(g, Math.cos(a) * 62, -103 + Math.sin(a) * 62, 11, "#dfae6e", "#a9703a", 3); }
      B.kreis(g, 0, -103, 64, "#efca8e");
      g.fillStyle = "rgba(255,250,240,.75)"; g.beginPath(); g.arc(0, -103, 58, 0, 2 * Math.PI); g.fill();
      for (const [x, y] of [[-30, -141], [0, -151], [30, -141]]) { B.kreis(g, x, y, 13, MARMELADE, "#c9955a", 4); B.kreis(g, x - 4, y - 4, 3.5, "rgba(255,255,255,.7)"); }
      for (let i = 0; i < 34; i++) B.kreis(g, (B.streu(i, 101) - 0.5) * 108, -103 + (B.streu(i, 102) - 0.5) * 100, 1.8, "#fff");
      gesicht(g, 0, -106, o);
      arm(g, [-58, -92], [-30, -56], "#efca8e", 1); arm(g, [58, -92], [30, -56], "#efca8e", -1);
      liederblatt(g, 0, -56, Math.sin(o.takt * Math.PI) * 0.06);
    },
    // Zimtstern (Alt 2): sechs Zacken, weiße Glasur
    alt2(g, o) {
      beine(g, o);
      const stern = (R, r) => { const p = new Path2D(); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * Math.PI - Math.PI / 2, l = i % 2 ? r : R; p[i ? "lineTo" : "moveTo"](Math.cos(a) * l, -106 + Math.sin(a) * l); } p.closePath(); return p; };
      g.lineJoin = "round"; g.strokeStyle = "#8a5226"; g.lineWidth = 16; g.stroke(stern(80, 52)); g.fillStyle = "#b7743a"; g.fill(stern(80, 52));
      g.strokeStyle = "#fffaf0"; g.lineWidth = 12; g.stroke(stern(68, 46)); g.fillStyle = "#fffaf0"; g.fill(stern(68, 46));
      gesicht(g, 0, -110, o);
      arm(g, [-44, -82], [-28, -52], "#d9a468", 1); arm(g, [44, -82], [28, -52], "#d9a468", -1);
      liederblatt(g, 0, -52, -Math.sin(o.takt * Math.PI) * 0.06);
    },
    // Ischler Törtchen (Bass): zwei Böden, Marmelade dazwischen, Schokoladehaube mit Pistazie
    bass(g, o) {
      beine(g, o, 30);
      B.rund(g, -62, -76, 124, 38, 16); g.fillStyle = "#e5b571"; g.fill(); g.strokeStyle = "#a9703a"; g.lineWidth = 4; g.stroke();
      B.rund(g, -58, -86, 116, 14, 6); g.fillStyle = MARMELADE; g.fill();
      B.rund(g, -62, -138, 124, 56, 18); g.fillStyle = "#e5b571"; g.fill(); g.stroke();
      B.fuelle(g, "M-62 -126 C-62 -178 62 -178 62 -126 Q56 -112 46 -126 Q40 -134 30 -126 Q22 -106 12 -126 Q4 -136 -8 -128 Q-16 -116 -26 -128 Q-36 -136 -44 -124 Q-54 -110 -62 -126 Z", "#4a2a17", "#33190a", 4);
      g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(-42, -145); g.quadraticCurveTo(-28, -160, -4, -163); g.stroke();
      oval(g, 8, -166, 11, 7, 0.4, "#a9b86a", "#76813f", 2);
      gesicht(g, 0, -108, o);
      arm(g, [-60, -84], [-30, -46], "#e5b571", 1); arm(g, [60, -84], [30, -46], "#e5b571", -1);
      liederblatt(g, 0, -46, Math.sin(o.takt * Math.PI + 1) * 0.06);
    },
    // Eisenbahner (Mundharmonika): ein Streifen mit zwei Marzipanschienen und Marmelade
    mundharmonika(g, o) {
      beine(g, o, 30);
      B.rund(g, -66, -164, 132, 124, 12); g.fillStyle = "#e0ab64"; g.fill(); g.strokeStyle = "#a9703a"; g.lineWidth = 5; g.stroke();
      for (const y of [-166, -58]) {
        g.fillStyle = MARMELADE; B.rund(g, -62, y === -166 ? -146 : -70, 124, 13, 5); g.fill();
        B.rund(g, -70, y, 140, 24, 11); g.fillStyle = "#f7e3b4"; g.fill(); g.strokeStyle = "#b98a4a"; g.lineWidth = 4; g.stroke();
        g.lineWidth = 3; for (let x = -54; x <= 54; x += 18) { g.beginPath(); g.moveTo(x - 5, y + 5); g.lineTo(x + 5, y + 19); g.stroke(); }
      }
      gesicht(g, 0, -120, { ...o, m: 0 });
      // die Harmonika wandert am Mund hin und her
      const x = o.m > 0.05 ? Math.sin(o.takt * Math.PI * 2) * 15 : 0, y = -93 + o.m * 3;
      arm(g, [-66, -106], [x - 44, y + 4], "#e0ab64", 1); arm(g, [66, -106], [x + 44, y + 4], "#e0ab64", -1);
      B.rund(g, x - 42, y - 10, 84, 23, 8); g.fillStyle = "#cfd5dc"; g.fill(); g.strokeStyle = "#5c6673"; g.lineWidth = 3; g.stroke();
      g.fillStyle = "#3a414c"; for (let i = 0; i < 8; i++) g.fillRect(x - 35 + i * 9.4, y - 2, 5, 8);
      if (o.m > 0.3) for (const k of [-1, 1]) { g.strokeStyle = "rgba(92,102,115,.7)"; g.lineWidth = 3.5; g.beginPath(); g.moveTo(x + k * 52, y - 8); g.lineTo(x + k * 66, y - 16); g.moveTo(x + k * 53, y + 6); g.lineTo(x + k * 70, y + 8); g.stroke(); }
    },
    // Husarenkrapferl, Zwillinge (Ukulelen): Kugel mit Daumendruck voll Marmelade
    husar(g, o, holz) {
      beine(g, o);
      B.kreis(g, 0, -102, 60, "#e2ab64", "#a9703a", 5);
      oval(g, 0, -150, 34, 15, 0, "#c98f4c", "#a9703a", 4); oval(g, 0, -151, 24, 10, 0, MARMELADE); oval(g, -8, -155, 7, 3, 0, "rgba(255,255,255,.65)");
      for (let i = 0; i < 26; i++) { const a = B.streu(i, 111) * 2 * Math.PI, r = 30 + B.streu(i, 112) * 26; B.kreis(g, Math.cos(a) * r, -102 + Math.sin(a) * r, 2, "rgba(255,250,240,.85)"); }
      gesicht(g, 0, -114, o);
      const schlag = o.m > 0.05 ? Math.sin(o.takt * Math.PI * 4) * 11 : 0;
      zupfInstrument(g, 6, -60, 0.32, 0.74, holz, "#6b4020");
      arm(g, [-56, -96], [-50, -80], "#e2ab64", 1); arm(g, [56, -96], [28, -52 + schlag], "#e2ab64", -1);
    },
    "uke-high"(g, o) { SORTEN.husar(g, o, "#e8c07a"); },
    "uke-low"(g, o) { SORTEN.husar(g, o, "#b9763a"); },
    // Florentiner (Gitarre): Karamellscheibe mit Mandelsplittern, unten in Schokolade getaucht
    gitarre(g, o) {
      beine(g, o, 28);
      const rand = new Path2D();
      for (let i = 0; i <= 40; i++) { const a = (i / 40) * 2 * Math.PI, r = 68 + Math.sin(i * 2.6) * 3.5 + B.streu(i % 40, 121) * 5; rand[i ? "lineTo" : "moveTo"](Math.cos(a) * r, -106 + Math.sin(a) * r); }
      g.fillStyle = "#d09440"; g.fill(rand);
      g.save(); g.clip(rand); g.fillStyle = "#4a2a17"; g.beginPath(); g.moveTo(-90, -68); g.quadraticCurveTo(-30, -52, 0, -64); g.quadraticCurveTo(40, -80, 90, -66); g.lineTo(90, -20); g.lineTo(-90, -20); g.fill(); g.restore();
      g.strokeStyle = "#8a5a1c"; g.lineWidth = 5; g.lineJoin = "round"; g.stroke(rand);
      for (let i = 0; i < 22; i++) { const a = B.streu(i, 122) * 2 * Math.PI, r = 30 + B.streu(i, 123) * 32, x = Math.cos(a) * r, y = -108 + Math.sin(a) * r * 0.8; if (y < -76) oval(g, x, y, 10, 4.5, B.streu(i, 124) * 3, i % 6 === 5 ? "#8e2440" : "#f8e6bc", "#b98a4a", 1.5); }
      gesicht(g, 0, -118, o);
      const schlag = o.m > 0.05 ? Math.sin(o.takt * Math.PI * 4) * 13 : 0;
      zupfInstrument(g, 10, -60, 0.28, 0.96, "#e8b46a", "#5e3a1c");
      arm(g, [-62, -100], [-62, -86], "#d09440", 1); arm(g, [62, -100], [32, -52 + schlag], "#d09440", -1);
    },
    // Nussstangerl (E-Bass): lange Stange mit Nüssen, beide Enden in Schokolade
    "e-bass"(g, o) {
      beine(g, o, 20);
      B.rund(g, -40, -212, 80, 172, 36); g.fillStyle = "#cf9650"; g.fill(); g.strokeStyle = "#8a5a1c"; g.lineWidth = 5; g.stroke();
      g.save(); g.clip(); g.fillStyle = "#4a2a17";
      g.beginPath(); g.moveTo(-50, -230); g.lineTo(50, -230); g.lineTo(50, -180); g.quadraticCurveTo(26, -168, 8, -182); g.quadraticCurveTo(-18, -192, -50, -174); g.fill();
      g.fillRect(-50, -68, 100, 40); g.restore();
      for (let i = 0; i < 30; i++) oval(g, (B.streu(i, 131) - 0.5) * 66, -205 + B.streu(i, 132) * 160, 5, 3.5, B.streu(i, 133) * 3, "#f3d9a4", "#a9703a", 1);
      gesicht(g, 0, -148, o, 15);
      // E-Bass: langer Hals, kantiger Korpus
      const zupf = o.m > 0.05 ? Math.sin(o.takt * Math.PI * 4) * 6 : 0;
      g.save(); g.translate(8, -76); g.rotate(0.55);
      g.strokeStyle = "#6b4020"; g.lineWidth = 12; g.lineCap = "round"; g.beginPath(); g.moveTo(-16, 0); g.lineTo(-108, 0); g.stroke();
      B.fuelle(g, "M-128 -14 L-104 -9 L-104 10 L-122 8 Z", "#4f2540", "#341729", 3);
      B.fuelle(g, "M-24 -10 C-26 -34 -4 -28 6 -20 C24 -30 56 -26 54 2 C54 30 22 36 4 24 C-10 34 -34 34 -26 14 C-18 6 -14 -2 -24 -10 Z", "#7b3f61", "#4f2540", 5);
      g.strokeStyle = "#e6dccb"; g.lineWidth = 1.6; for (const dy of [-4, 0, 4]) { g.beginPath(); g.moveTo(-104, dy); g.lineTo(34, dy); g.stroke(); }
      B.rund(g, 10, -9, 10, 18, 3); g.fillStyle = "#cfd5dc"; g.fill();
      g.restore();
      arm(g, [-38, -106], [-52, -112], "#cf9650", 1); arm(g, [38, -106], [26, -66 + zupf], "#cf9650", -1);
    },
    // Windbäckerei (Klavier): gespritzte Baisertupfen mit Spitze, davor ein kleines Klavier
    klavier(g, o) {
      const stufe = (y, rx, ry) => { oval(g, 0, y, rx, ry, 0, "#fdf6ea", "#cbb489"); g.strokeStyle = "#e5d3b0"; g.lineWidth = 4; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * rx * 0.26, y - ry * 0.75); g.quadraticCurveTo(i * rx * 0.34, y, i * rx * 0.24, y + ry * 0.75); g.stroke(); } };
      stufe(-86, 70, 34); stufe(-126, 58, 32); stufe(-162, 40, 26);
      B.fuelle(g, "M-26 -178 C-12 -188 -2 -196 2 -218 C16 -206 24 -192 28 -178 Z", "#fdf6ea", "#cbb489", 4);
      gesicht(g, 0, -132, o);
      // Klavier
      const taste = o.m > 0.05 ? Math.floor(o.takt * 4) : -1;
      g.strokeStyle = "#1d1510"; g.lineWidth = 9; g.lineCap = "round"; for (const x of [-66, 66]) { g.beginPath(); g.moveTo(x, -34); g.lineTo(x, -4); g.stroke(); }
      B.rund(g, -80, -76, 160, 48, 8); g.fillStyle = "#2b2118"; g.fill(); g.strokeStyle = "#1d1510"; g.lineWidth = 4; g.stroke();
      for (let i = 0; i < 12; i++) { const da = taste >= 0 && (i === 2 + ((taste * 3) % 4) || i === 7 + (taste % 3)); g.fillStyle = da ? "#d9cdb8" : "#fff"; g.fillRect(-72 + i * 12.1, -72 + (da ? 3 : 0), 10.4, 24); }
      g.fillStyle = "#111"; for (let i = 0; i < 11; i++) if (i % 7 !== 2 && i % 7 !== 6) g.fillRect(-64 + i * 12.1, -72, 7, 14);
      for (const [k, ph] of [[-1, 0], [1, 1]]) { const d = o.m > 0.05 ? Math.abs(Math.sin(o.takt * Math.PI * 2 + ph * 1.6)) * 12 : 2; arm(g, [k * 58, -100], [k * 36 + (o.m > 0.05 ? Math.sin(o.takt * 4 + ph) * 8 : 0), -66 - d], "#fdf6ea", -k); }
    },
    // Kokosbusserl (Schüttelei): zotteliger Berg aus Kokosflocken, schüttelt mit dem ganzen Körper
    schuettelei(g, o) {
      const wild = o.schuettelt || 0, x = Math.sin(o.t * 31) * 9 * wild, w = Math.sin(o.t * 31 - 0.9) * 0.14 * wild;
      beine(g, o, 30);
      g.save(); g.translate(x, -40 - Math.abs(Math.cos(o.t * 31)) * 6 * wild); g.rotate(w); g.translate(0, 40);
      const p = new Path2D(), n = 34;
      for (let i = 0; i <= n; i++) {
        const u = i / n, a = Math.PI + u * Math.PI, r = 74 + (i % 2 ? -8 : 7) + B.streu(i, 141) * 6;
        p[i ? "lineTo" : "moveTo"](Math.cos(a) * r * 0.96, -74 + Math.sin(a) * r * 1.32);
      }
      for (let i = 0; i <= 10; i++) p.lineTo(70 - i * 14, -58 + (i % 2 ? 16 : 2));
      p.closePath();
      g.fillStyle = "#f9ecca"; g.fill(p); g.strokeStyle = "#c99a52"; g.lineWidth = 4.5; g.lineJoin = "round"; g.stroke(p);
      g.lineCap = "round"; g.lineWidth = 3.5;
      for (let i = 0; i < 55; i++) { const a = Math.PI + B.streu(i, 142) * Math.PI, r = B.streu(i, 143) * 66, cx = Math.cos(a) * r, cy = -74 + Math.sin(a) * r * 1.2, d = B.streu(i, 144) * 3; g.strokeStyle = i % 3 ? "#fffdf3" : "#dfae62"; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(d) * 9, cy + Math.sin(d) * 9); g.stroke(); }
      gesicht(g, 0, -112, o);
      // das Schüttel-Ei, hoch in der Hand
      const hx = 76 + Math.sin(o.t * 31 + 0.6) * 16 * wild, hy = -130 - Math.sin(o.t * 31 + 0.6) * 12 * wild;
      arm(g, [58, -84], [hx, hy], "#f9ecca", -1); arm(g, [-58, -84], [-72 - Math.sin(o.t * 31) * 10 * wild, -96 - wild * 30], "#f9ecca", 1);
      oval(g, hx + 2, hy - 22, 18, 25, 0.35 + Math.sin(o.t * 31) * 0.4 * wild, "#7b3f61", "#4f2540", 4);
      oval(g, hx - 5, hy - 30, 4, 7, 0.35, "rgba(255,255,255,.55)");
      g.restore();
      if (wild > 0.3) {   // Schüttelstriche, Flocken fliegen
        g.strokeStyle = "rgba(122,74,32,.75)"; g.lineWidth = 5; g.lineCap = "round";
        for (const k of [-1, 1]) for (const [y, r] of [[-150, 98], [-100, 104]]) { g.beginPath(); g.arc(0, y, r, k > 0 ? -0.22 : Math.PI - 0.22, k > 0 ? 0.22 : Math.PI + 0.22); g.stroke(); }
        for (let i = 0; i < 10; i++) { const u = ((o.t * 1.7 + i / 10) % 1 + 1) % 1, k = i % 2 ? 1 : -1; B.kreis(g, k * (66 + u * 50), -120 + B.streu(i, 145) * 60 + u * u * 60, 3.2, `rgba(255,253,243,${1 - u})`); }
      }
    },
  };

  function keks(g, sorte, o) {
    g.save();
    g.fillStyle = "rgba(60,30,10,.2)"; g.beginPath(); g.ellipse(o.x, o.y + 1, 62 * o.s, 9 * o.s, 0, 0, 2 * Math.PI); g.fill();
    g.translate(o.x, o.y - (o.hoch || 0)); g.rotate((o.neig || 0) * Math.PI / 180);
    const d = o.duck || 0;
    g.scale(o.s * (1 + d * 0.16), o.s * (1 - d * 0.3));
    SORTEN[sorte](g, { duck: 0, m: 0, takt: 0, saat: 1, ...o });
    g.restore();
  }

  // ------------------------------------------------------------------ Lebkuchen und Teller
  function lebkuchen(g, x, y, s, w = 0) {
    g.save(); g.translate(x, y); g.rotate(w); g.scale(s, s);
    B.fuelle(g, "M0 34 C-18 18 -46 6 -44 -18 C-42 -40 -12 -42 0 -20 C12 -42 42 -40 44 -18 C46 6 18 18 0 34 Z", "#7a4220", "#4a2510", 5);
    g.setLineDash([8, 9]); g.strokeStyle = "#fffaf0"; g.lineWidth = 5; g.lineCap = "round"; g.stroke(B.pfad("M0 22 C-14 10 -33 0 -32 -18 C-30 -30 -12 -30 0 -8 C12 -30 30 -30 32 -18 C33 0 14 10 0 22 Z")); g.setLineDash([]);
    oval(g, -1, -2, 6, 9, 0.2, "#f3d9a4", "#a9703a", 2);
    g.restore();
  }
  function teller(g, x, y, mitHerz) {
    oval(g, x, y + 8, 92, 22, 0, "rgba(60,30,10,.2)");
    oval(g, x, y, 90, 24, 0, "#fff", "#3d5a8a", 6); oval(g, x, y + 1, 64, 14, 0, "#f1ede4");
    lebkuchen(g, x - 40, y - 8, 0.7, -0.5); lebkuchen(g, x + 40, y - 8, 0.7, 0.45);
    if (mitHerz) lebkuchen(g, x, y - 22, 0.82, 0.05);
  }

  // ------------------------------------------------------------------ die Menschenhand: (x, y) = wo Daumen und Zeigefinger
  // zusammenkommen; der Arm kommt aus der Richtung `w` (rad) von außerhalb des Bilds. auf 0..1 = geöffnet
  function hand(g, x, y, w, auf) {
    const haut = "#eeb996", rand = "#a9664a";
    g.save(); g.translate(x, y); g.rotate(w); g.lineCap = "round"; g.lineJoin = "round";
    g.shadowColor = "rgba(30,15,5,.3)"; g.shadowBlur = 30; g.shadowOffsetY = 26;
    // Arm und Ärmel (entlang +x)
    const form = new Path2D("M118 -74 C180 -92 250 -84 330 -80 L330 82 C250 84 190 98 130 82 C86 70 70 -54 118 -74 Z");
    g.strokeStyle = rand; g.lineWidth = 12; g.stroke(form); g.fillStyle = haut; g.fill(form);
    g.shadowColor = "transparent";
    B.rund(g, 318, -100, 90, 202, 22); g.fillStyle = "#4f6390"; g.fill(); g.strokeStyle = "#2c3a5e"; g.lineWidth = 6; g.stroke();
    B.rund(g, 396, -112, 900, 226, 30); g.fillStyle = "#3d5a8a"; g.fill(); g.stroke();
    g.strokeStyle = "rgba(255,255,255,.3)"; g.lineWidth = 7; for (let yy = -76; yy <= 80; yy += 30) { g.beginPath(); g.moveTo(330, yy); g.lineTo(394, yy); g.stroke(); }
    const finger = (pfad, b) => { g.strokeStyle = rand; g.lineWidth = b + 9; g.stroke(B.pfad(pfad)); g.strokeStyle = haut; g.lineWidth = b; g.stroke(B.pfad(pfad)); };
    // drei Finger eingerollt dahinter
    finger("M170 -40 C110 -96 62 -84 74 -48", 36); finger("M190 -10 C130 -52 86 -34 100 -8", 36);
    // Zeigefinger und Daumen
    const a = auf * 30;
    finger(`M150 -48 C90 -92 24 -70 ${8} ${-12 - a}`, 40);
    finger(`M160 44 C110 80 40 66 ${10} ${14 + a}`, 46);
    g.beginPath(); g.moveTo(148, -30); g.quadraticCurveTo(128, 8, 150, 44); g.strokeStyle = "rgba(169,102,74,.6)"; g.lineWidth = 5; g.stroke();
    oval(g, 16, -16 - a, 9, 7, 0.5, "#f7d3bd"); oval(g, 20, 18 + a, 10, 8, -0.4, "#f7d3bd");
    g.restore();
  }

  // ------------------------------------------------------------------ Girlande: Tannenreisig mit den vier Zeichen
  const ZEICHEN = [["mikro", 174, 108], ["play", 366, 108], ["weiter", 596, 164], ["aufnehmen", 868, 108]];
  const durch = (x) => 46 + 46 * (1 - ((x - 540) / 540) ** 2);   // so hängt sie durch
  // puls: { Name: 0..1 }
  function girlande(g, t, y, puls = {}) {
    g.save(); g.translate(0, y);
    g.strokeStyle = "#5e3a1c"; g.lineWidth = 8; g.beginPath(); g.moveTo(-10, 34); for (let x = 0; x <= 1090; x += 40) g.lineTo(x, durch(x) - 8); g.stroke();
    for (let x = -10; x < 1100; x += 15) {
      const yy = durch(x) - 8 + Math.sin(t * 1.3 + x * 0.01) * 2, i = Math.round(x / 15);
      for (const k of [-1, 1]) oval(g, x + B.streu(i, 151) * 8, yy + k * 11, 22, 7, k * (0.5 + B.streu(i, 152) * 0.5), (i + k) % 2 ? "#3f5a41" : "#527350");
    }
    for (let x = 80; x < 1080; x += 150) B.orte.kugel(g, x + (x > 540 ? 30 : 0), durch(x) + 6, 15, (x / 150) % 2 < 1 ? "gold" : "violett", { band: false });
    for (const [i, [name, x, w]] of ZEICHEN.entries()) {
      const p = puls[name] || 0, yy = durch(x) + 72 + Math.sin(t * 1.7 + i * 1.4) * 3;
      g.save(); g.translate(x, durch(x)); g.rotate(Math.sin(t * 1.4 + i * 2) * 0.025 + Math.sin(p * 9) * p * 0.07);
      g.strokeStyle = "#8e6a3f"; g.lineWidth = 5; g.beginPath(); g.moveTo(-w * 0.28, 0); g.lineTo(-w * 0.28, 34); g.moveTo(w * 0.28, 0); g.lineTo(w * 0.28, 34); g.stroke();
      g.translate(0, yy - durch(x)); g.scale(1 + p * 0.22, 1 + p * 0.22);
      if (p > 0.02) B.leuchten(g, 0, 0, w, `rgba(255,208,120,${0.95 * p})`, "rgba(255,208,120,0)");
      g.shadowColor = "rgba(60,30,10,.3)"; g.shadowBlur = 16; g.shadowOffsetY = 8;
      B.rund(g, -w / 2, -48, w, 96, 30); g.fillStyle = "#fffdf8"; g.fill(); g.shadowColor = "transparent";
      g.strokeStyle = B.AKZENT; g.lineWidth = 4 + p * 4; g.stroke();
      B.beiwerk.zeichen(g, name, 0, 0, 1.04);
      g.restore();
      if (p > 0.05) for (let k = 0; k < 5; k++) { const a = k * 1.26 + i; B.beiwerk.funke(g, x + Math.cos(a) * (w * 0.55 + (1 - p) * 46), yy + Math.sin(a) * (58 + (1 - p) * 40), 17 * p, "#f2b92c"); }
    }
    g.restore();
  }

  B.combo = { keks, lebkuchen, teller, hand, girlande, ZEICHEN, SORTEN };
})();
