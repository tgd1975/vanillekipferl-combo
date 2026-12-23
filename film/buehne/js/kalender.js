// Der Adventkalender an der Wand und die drei Bilder, in denen das Kekserl weitersingt: unter der Dusche mit
// Regenschirm, am Schlitten, im Schlaf. Rein aus der Zeit gerechnet.
"use strict";
(() => {
  const SPALTEN = 4, ZEILEN = 6, FARBEN = ["#b5483f", "#5f7a63", "#a85b17", "#7b3f61"];

  // Lage von Türchen nr (1 … 24) in einem Kalender mit linker oberer Ecke (x, y), b breit, h hoch
  function tuer(nr, x, y, b, h) {
    const rand = 26, w = (b - 2 * rand) / SPALTEN, hh = (h - 2 * rand - 24) / ZEILEN, i = nr - 1;
    return [x + rand + (i % SPALTEN) * w + 7, y + rand + 24 + Math.floor(i / SPALTEN) * hh + 6, w - 14, hh - 12];
  }

  // auf(nr) = 0 zu … 1 offen
  function zeichne(g, t, x, y, b, h, auf) {
    g.save();
    g.shadowColor = "rgba(40,20,5,.3)"; g.shadowBlur = 26; g.shadowOffsetY = 12;
    B.rund(g, x, y, b, h, 26); g.fillStyle = "#35563f"; g.fill(); g.shadowColor = "transparent";
    g.strokeStyle = "#e3b341"; g.lineWidth = 7; B.rund(g, x + 12, y + 12, b - 24, h - 24, 18); g.stroke();
    for (let i = 0; i < 9; i++) B.beiwerk.funke(g, x + 50 + (i * (b - 100)) / 8, y + 34 + (i % 2) * 6, 11 + (i % 3) * 3, "#f7d77a", 0.75 + 0.25 * Math.sin(t * 3 + i * 2));
    g.textAlign = "center"; g.textBaseline = "middle";
    for (let nr = 1; nr <= 24; nr++) {
      const [tx, ty, tw, th] = tuer(nr, x, y, b, h), u = auf(nr), farbe = FARBEN[(nr * 3 + Math.floor((nr - 1) / 4)) % 4];
      if (u <= 0) {
        B.rund(g, tx, ty, tw, th, 9); g.fillStyle = farbe; g.fill(); g.strokeStyle = "#f6e6cf"; g.lineWidth = 3; g.stroke();
        g.fillStyle = "#fff"; g.font = B.schrift(nr === 24 ? 46 : 38, 800); g.fillText(String(nr), tx + tw / 2, ty + th / 2 + 2);
        if (nr === 24) B.beiwerk.funke(g, tx + tw - 8, ty + 8, 16 + 4 * Math.sin(t * 4), "#f7d77a");
        continue;
      }
      // offen: warmes Licht, ein Stern, das Türchen klappt nach links
      B.rund(g, tx, ty, tw, th, 9); g.fillStyle = "#3a2414"; g.fill();
      g.fillStyle = `rgba(255,208,120,${0.55 * u})`; g.beginPath(); g.ellipse(tx + tw / 2, ty + th / 2, tw * 0.4, th * 0.4, 0, 0, 2 * Math.PI); g.fill();
      B.beiwerk.funke(g, tx + tw / 2, ty + th / 2, Math.min(tw, th) * 0.34 * B.federn(u * 0.6, 2.2, 7), "#ffe08a");
      const k = Math.cos(u * Math.PI * 0.57), breit = tw * k;
      g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + breit, ty - 8 * u); g.lineTo(tx + breit, ty + th + 8 * u); g.lineTo(tx, ty + th); g.closePath();
      g.fillStyle = k > 0 ? farbe : "#d9b98a"; g.fill(); g.strokeStyle = "#f6e6cf"; g.lineWidth = 3; g.stroke();
      // ein Blitz beim Aufgehen
      if (u < 1) for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3, r = tw * (0.4 + u * 0.5); B.beiwerk.funke(g, tx + tw / 2 + Math.cos(a) * r, ty + th / 2 + Math.sin(a) * r * 0.8, 13 * (1 - u), "#f2b92c"); }
    }
    g.restore();
  }

  // ------------------------------------------------------------------ die drei Bilder: Kreis um (cx, cy) mit Radius r
  function keks(g, t, x, y, s, mehr) {
    const p = B.kekserl.ruhe(t, x, y, s), auf = 0.35 + 0.55 * Math.abs(Math.sin(t * 8.5));
    p.kopfhoerer = false; p.augen = "froh"; p.mund = { art: "sing", auf }; p.brauen = { hoch: 8, schraeg: 0.35, bogen: 1 };
    p.neig += Math.sin(t * 5) * 6;
    mehr?.(p);
    return [p, B.kekserl.zeichne(g, p)];
  }
  function noten(g, t, x, y) {
    for (let i = 0; i < 3; i++) { const u = (((t * 0.9 + i / 3) % 1) + 1) % 1; g.globalAlpha = Math.sin(Math.PI * u); B.beiwerk.note(g, x + i * 22 + Math.sin(u * 6 + i) * 10, y - u * 80, 0.9, B.figur.GLIED); g.globalAlpha = 1; }
  }
  const BILDER = {
    dusche(g, t, cx, cy, r) {
      g.fillStyle = "#cfe6ee"; g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      g.strokeStyle = "#fff"; g.lineWidth = 3;
      for (let i = -r; i <= r; i += 46) { g.beginPath(); g.moveTo(cx + i, cy - r); g.lineTo(cx + i, cy + r); g.moveTo(cx - r, cy + i); g.lineTo(cx + r, cy + i); g.stroke(); }
      g.strokeStyle = "#8b929b"; g.lineWidth = 12; g.beginPath(); g.moveTo(cx - r, cy - r * 0.62); g.lineTo(cx - r * 0.42, cy - r * 0.66); g.stroke();
      B.fuelle(g, `M${cx - r * 0.52} ${cy - r * 0.62} q28 -20 56 0 z`, "#8b929b", "#62676e", 4);
      g.strokeStyle = "#5f9fc4"; g.lineWidth = 5; g.lineCap = "round";
      for (let i = 0; i < 16; i++) { const u = (((t * 1.9 + B.streu(i, 61)) % 1) + 1) % 1, x = cx - r * 0.55 + B.streu(i, 62) * r * 1.1, y = cy - r * 0.55 + u * r * 1.3; if (y > cy - r * 0.2 && Math.abs(x - cx - 6) < r * 0.44 && y < cy - r * 0.02) continue; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y + 16); g.stroke(); }
      const [, P] = keks(g, t, cx, cy + r * 0.82, r / 290, (p) => { p.armR = [350, 130]; p.armVorne = [false, true]; });
      const [hx, hy] = P.handR;
      g.strokeStyle = "#5e3a1c"; g.lineWidth = 7; g.beginPath(); g.moveTo(hx, hy); g.lineTo(cx + 4, cy - r * 0.34); g.stroke();
      B.fuelle(g, `M${cx - r * 0.56} ${cy - r * 0.18} Q${cx - r * 0.5} ${cy - r * 0.66} ${cx + 4} ${cy - r * 0.68} Q${cx + r * 0.58} ${cy - r * 0.66} ${cx + r * 0.62} ${cy - r * 0.18} q${-r * 0.2} ${-r * 0.1} ${-r * 0.39} 0 q${-r * 0.2} ${-r * 0.1} ${-r * 0.4} 0 q${-r * 0.19} ${-r * 0.1} ${-r * 0.39} 0 Z`, "#d4453a", "#a82f27", 5);
      noten(g, t, cx + r * 0.45, cy + r * 0.2);
    },
    schlitten(g, t, cx, cy, r) {
      g.fillStyle = B.verlauf(g, 0, cy - r, 0, cy + r, [0, "#44507a"], [1, "#8b93b5"]); g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      for (let i = 0; i < 30; i++) B.kreis(g, cx - r + (((B.streu(i, 63) * 2 * r - t * 180) % (2 * r)) + 2 * r) % (2 * r), cy - r + B.streu(i, 64) * r * 1.5, 2 + B.streu(i, 65) * 3, "#fff");
      B.fuelle(g, `M${cx - r} ${cy + r * 0.2} L${cx + r} ${cy + r * 0.72} L${cx + r} ${cy + r} L${cx - r} ${cy + r} Z`, "#f4f8fd");
      g.save(); g.translate(cx + Math.sin(t * 3) * 6, cy + r * 0.44 + Math.sin(t * 21) * 3); g.rotate(0.256);
      g.strokeStyle = "#5e3a1c"; g.lineWidth = 9; g.lineCap = "round";
      g.beginPath(); g.moveTo(-r * 0.48, 26); g.lineTo(r * 0.4, 26); g.quadraticCurveTo(r * 0.62, 24, r * 0.56, -12); g.stroke();
      for (const x of [-r * 0.3, r * 0.24]) { g.beginPath(); g.moveTo(x, 26); g.lineTo(x, 2); g.stroke(); }
      B.rund(g, -r * 0.46, -12, r * 0.88, 18, 8); g.fillStyle = "#a85b17"; g.fill();
      g.restore();
      const w = 0.256, sx = cx + Math.sin(t * 3) * 6, sy = cy + r * 0.44 + Math.sin(t * 21) * 3;
      keks(g, t, sx + Math.sin(w) * 4, sy - Math.cos(w) * 4, r / 300, (p) => { p.fussL = [200, 330, -0.6]; p.fussR = [290, 326, -0.6]; p.armL = [30, 150]; p.armR = [390, 130]; p.schal -= 0.5; p.quaste = [-44, 8]; p.neig += 9; });
      noten(g, t, cx + r * 0.3, cy - r * 0.3);
    },
    schlaf(g, t, cx, cy, r) {
      g.fillStyle = "#2c2f4d"; g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      B.kreis(g, cx - r * 0.45, cy - r * 0.45, 28, "#f7ecc4"); B.kreis(g, cx - r * 0.36, cy - r * 0.51, 24, "#2c2f4d");
      B.rund(g, cx - r * 0.8, cy - r * 0.05, r * 0.7, r * 0.5, 34); g.fillStyle = "#e9e2d6"; g.fill();
      const w = -0.42;
      keks(g, t, cx - r * 0.18 - Math.sin(w) * r * 0.45, cy + r * 0.2 + Math.cos(w) * r * 0.45, r / 300, (p) => { p.mund = { art: "sing", auf: 0.2 + 0.5 * Math.abs(Math.sin(t * 4.5)) }; p.blink = 1; p.augen = "normal"; p.neig = -24; p.armL = [120, 300]; p.armR = [300, 300]; });
      const hebt = Math.sin(t * 3) * 5;
      B.fuelle(g, `M${cx - r} ${cy + r * 0.42} C${cx - r * 0.4} ${cy + r * 0.12 - hebt} ${cx + r * 0.3} ${cy + r * 0.2 - hebt} ${cx + r} ${cy + r * 0.08} L${cx + r} ${cy + r} L${cx - r} ${cy + r} Z`, "#b5483f", "#8e332c", 5);
      g.fillStyle = "#fff"; g.font = B.schrift(40, 800);
      for (let i = 0; i < 3; i++) { const u = (((t * 0.7 + i / 3) % 1) + 1) % 1; g.globalAlpha = Math.sin(Math.PI * u); g.fillText("z", cx + r * 0.3 + u * 50, cy - r * 0.15 - u * 90); g.globalAlpha = 1; }
      noten(g, t, cx + r * 0.05, cy - r * 0.35);
    },
  };

  // Das Bild springt aus dem Türchen bei `von` heraus (u 0..1) und steht als Kreis um (cx, cy). Figuren setzen ihre
  // Lage selbst, deshalb wird zuerst auf eine eigene Leinwand gemalt und die dann als Ganzes bewegt.
  let blatt;
  function bild(g, t, art, von, cx, cy, r, u) {
    if (u <= 0.02) return;
    const d = 2 * r;
    blatt ||= new OffscreenCanvas(d, d);
    if (blatt.width !== d) blatt.width = blatt.height = d;
    const h = blatt.getContext("2d", { willReadFrequently: true });
    h.reset();
    h.save(); h.beginPath(); h.arc(r, r, r - 6, 0, 2 * Math.PI); h.clip(); h.textAlign = "center"; h.textBaseline = "middle"; BILDER[art](h, t, r, r, r); h.restore();
    const x = B.misch(von[0], cx, B.klemm(u)), y = B.misch(von[1], cy, B.klemm(u));
    g.save(); g.translate(x, y); g.scale(u, u);
    g.shadowColor = "rgba(30,15,5,.45)"; g.shadowBlur = 30; g.shadowOffsetY = 12;
    B.kreis(g, 0, 0, r, "#fffdf8"); g.shadowColor = "transparent";
    g.drawImage(blatt, -r, -r);
    B.kreis(g, 0, 0, r - 3, null, "#e3b341", 12);
    g.restore();
  }

  B.kalender = { zeichne, tuer, bild };
})();
