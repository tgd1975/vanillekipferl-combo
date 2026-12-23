// Die Lawine: Kacheln, Medaillen und Knöpfe wie auf der echten Seite, mit vorberechneten Fallbahnen und festem
// Zufall. Alles rein aus der Zeit gerechnet – ab dem Plopp (Sekunden `plopp`) der Reihe nach heraus und auf den Haufen.
"use strict";
(() => {
  const KACHELN = [["🎤", "Sopran", "Melodie"], ["🎤", "Alt 1", "Gesang"], ["🎤", "Alt 2", "Gesang"], ["🎤", "Bass", "Gesang"], ["🎵", "Mundharmonika", "Lochzeile"], ["🎸", "Gitarre", "Noten mit Bund"],
    ["🪕", "Ukulele", "hohes g"], ["🪕", "Ukulele", "low G"], ["🎸", "E-Bass", "Tab"], ["🎹", "Klavier", "Rückmeldung"], ["🥚", "Schüttelei", "für den Ei-Chef"]];
  const KNOEPFE = [["🐢", "Tempo"], ["↻", "Schleife"], ["♫", "Spuren"], ["🎚", "Anfangston"], ["⋯", "Mehr"]];
  const MEDAILLEN = [["#e3b341", "#a9791d"], ["#cfd4da", "#8b929b"], ["#cd8b54", "#8a5427"]];

  const merk = new Map();
  function sprite(art, k) {
    const s = art + k;
    let c = merk.get(s);
    if (c) return c;
    const [w, h] = art === "kachel" ? [168, 106] : art === "knopf" ? [118, 118] : [110, 134];
    c = new OffscreenCanvas(w + 8, h + 8);
    const g = c.getContext("2d");
    g.translate(4, 4); g.textAlign = "center"; g.textBaseline = "middle";
    if (art === "kachel") {
      const [z, name, unter] = KACHELN[k];
      B.rund(g, 0, 0, w, h, 16); g.fillStyle = "#a85b17"; g.fill(); g.strokeStyle = "#f6e6cf"; g.lineWidth = 4; g.stroke();
      g.font = "34px sans-serif"; g.fillStyle = "#fff"; g.fillText(z, w / 2, 26);
      g.font = B.schrift(name.length > 10 ? 20 : 26, 800); g.fillText(name, w / 2, 66);
      g.font = B.schrift(17, 500); g.fillText(unter, w / 2, 90);
    } else if (art === "knopf") {
      const [z, name] = KNOEPFE[k];
      B.rund(g, 0, 0, w, h, 22); g.fillStyle = "#fffdf8"; g.fill(); g.strokeStyle = "#a9764a"; g.lineWidth = 4; g.stroke();
      g.font = B.schrift(48, 700); g.fillStyle = B.TINTE; g.fillText(z, w / 2, 44);
      g.font = B.schrift(name.length > 8 ? 18 : 22, 700); g.fillText(name, w / 2, 94);
    } else {
      const [hell, dunkel] = MEDAILLEN[k];
      B.fuelle(g, "M26 0 L52 0 L66 52 L44 60 Z", "#b5483f", "#8e332c", 3); B.fuelle(g, "M84 0 L58 0 L44 52 L66 60 Z", "#9b4f4a", "#7a3b37", 3);
      B.kreis(g, w / 2, 86, 45, hell, dunkel, 7); B.kreis(g, w / 2, 86, 30, null, "rgba(255,255,255,.55)", 4);
      B.fuelle(g, "M55 66 L61 80 L76 81 L64 91 L68 106 L55 98 L42 106 L46 91 L34 81 L49 80 Z", dunkel);
    }
    merk.set(s, c);
    return c;
  }

  // Der Haufen um `MITTE`: Reihen von unten nach oben, dazu ein paar obendrauf in die Lücken
  const MITTE = 610, BODEN = 1150;   // schmal genug, dass am Bildrand nichts abgeschnitten wird
  const breite = (r) => 376 * Math.sqrt(Math.max(0, 1 - (r / 7.1) ** 2));
  const ARTEN = (i) => { const z = B.streu(i, 71); return z < 0.62 ? ["kachel", i % KACHELN.length] : z < 0.85 ? ["knopf", i % KNOEPFE.length] : ["medaille", i % MEDAILLEN.length]; };
  const PLAETZE = (() => {
    const l = [];
    for (let r = 0; r < 7; r++) {
      const hw = breite(r), n = Math.max(2, Math.round((2 * hw) / 96) + 1);
      for (let j = 0; j < n; j++) l.push([MITTE - hw + (2 * hw * j) / (n - 1) + (B.streu(r * 20 + j, 72) - 0.5) * 24, BODEN - r * 58 + (B.streu(r * 20 + j, 73) - 0.5) * 22]);
    }
    for (let i = 0; i < 22; i++) { const r = B.streu(i, 74) * 5.6; l.push([MITTE + (B.streu(i, 75) * 2 - 1) * breite(r) * 0.85, BODEN - r * 58 - 24]); }
    return l;
  })();
  // Reihenfolge: zuerst unten (mit etwas Durcheinander)
  const REIHE = PLAETZE.map((p, i) => ({ p, k: -p[1] + B.streu(i, 76) * 120 })).sort((a, b) => a.k - b.k).map((x) => x.p);
  const DING = [
    { art: ["kachel", 0], ziel: [672, 1028], rot: -0.14, ab: 0, T: 0.82, hoehe: 330 },   // die eine in den Schoß
    { art: ["kachel", 5], ziel: [520, 1076], rot: 0.3, ab: 1.55, T: 0.6, zweite: true, hoehe: 300 },   // noch eine
    ...REIHE.map((p, i) => ({ art: ARTEN(i), ziel: p, rot: (B.streu(i, 77) - 0.5) * (p[1] > 1100 ? 0.3 : 1.1), anteil: (i / REIHE.length) ** 0.72, T: 0.5 + B.streu(i, 78) * 0.3, hoehe: 260 + B.streu(i, 79) * 330, dreh: (B.streu(i, 80) - 0.5) * 9 })),
  ];

  // Lage eines Dings zur Zeit u seit dem Plopp; aus = [x, y] woher es kommt (das Handy)
  // wann: { zweite, los, dauer } in Sekunden ab dem ersten Plopp
  function lage(d, u, aus, wann = {}) {
    const ab = d.anteil !== undefined ? (wann.los ?? 2) + (wann.dauer ?? 1.85) * d.anteil : d.zweite ? wann.zweite ?? d.ab : d.ab;
    const v = u - ab;
    if (v < 0) return null;
    const [X, Y] = d.ziel;
    if (v < d.T) {
      const k = v / d.T, scheitel = Math.min(aus[1], Y) - d.hoehe;
      // Wurfparabel durch Start, Scheitel und Ziel
      const a = Math.sqrt(Math.max(1, aus[1] - scheitel)), b = Math.sqrt(Math.max(1, Y - scheitel)), ks = a / (a + b);
      const y = k < ks ? scheitel + (aus[1] - scheitel) * ((ks - k) / ks) ** 2 : scheitel + (Y - scheitel) * ((k - ks) / (1 - ks)) ** 2;
      return { x: B.misch(aus[0], X, k), y, rot: d.rot + (d.dreh || 3) * (1 - k), s: 0.25 + 0.75 * B.klemm(k * 2.6), st: 0 };
    }
    const n = v - d.T, huepf = Math.exp(-7 * n) * Math.abs(Math.sin(13 * n));
    return { x: X, y: Y - 26 * huepf, rot: d.rot + 0.12 * huepf, s: 1, st: Math.exp(-9 * n) * 0.16 };
  }
  function male(g, d, l, deck = 1) {
    const c = sprite(...d.art);
    g.save(); g.globalAlpha = deck; g.translate(l.x, l.y); g.rotate(l.rot); g.scale(l.s * (1 + l.st), l.s * (1 - l.st));
    g.fillStyle = "rgba(60,30,10,.16)"; B.rund(g, -c.width / 2 + 6, -c.height / 2 + 10, c.width - 8, c.height - 8, d.art[0] === "medaille" ? 50 : 18); g.fill();
    g.drawImage(c, -c.width / 2, -c.height / 2); g.restore();
  }
  // alle Dinge zur Zeit u; o.ohne = Index, der gerade woanders ist
  function haufen(g, u, aus, o = {}) {
    DING.forEach((d, i) => { if (i === o.ohne) return; const l = lage(d, u, aus, o); if (l) male(g, d, l); });
  }
  // Wegpusten: ab b fliegt jedes Ding nach rechts oben davon, wird klein und zu Zucker
  function weg(g, t, b) {
    DING.forEach((d, i) => {
      const l = lage(d, 99, d.ziel);
      const ab = b + B.klemm((d.ziel[0] - 180) / 900) * 0.3 + B.streu(i, 81) * 0.12, v = t - ab;
      if (v <= 0) return male(g, d, l);
      if (v > 0.7) return;
      const vx = 700 + B.streu(i, 82) * 900, vy = -200 - B.streu(i, 83) * 900;
      const x = l.x + vx * v, y = l.y + vy * v + 700 * v * v;
      male(g, d, { x, y, rot: l.rot + v * (B.streu(i, 84) - 0.3) * 16, s: Math.max(0.1, 1 - v * 1.3), st: 0 }, B.klemm(1.6 - v * 2.4));
      for (let j = 0; j < 5; j++) B.kreis(g, x - vx * v * 0.12 * j * B.streu(i + j, 85) + (B.streu(i * 7 + j, 86) - 0.5) * 90, y + (B.streu(i * 7 + j, 87) - 0.5) * 90, 3 + B.streu(i + j, 88) * 7, "rgba(255,250,240,.95)");
    });
  }

  B.kacheln = { haufen, weg, sprite, DING, MITTE };
})();
