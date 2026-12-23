// Das Kekserl: rundes Butterkekserl mit Zackenrand, violette Pudelhaube mit heller Quaste, oranger Schal, Kopfhörer.
// Koordinaten wie in der Vorlage (420×380), Boden bei y = 355.
"use strict";
(() => {
  const F = () => B.figur;
  const KEKS = "M322.0 190.0 Q343.9 213.6 315.2 228.3 Q327.8 258.0 295.8 262.0 Q297.4 294.2 266.0 287.0 Q256.5 317.8 229.4 300.3 Q210.0 326.0 190.6 300.3 Q163.5 317.8 154.0 287.0 Q122.6 294.2 124.2 262.0 Q92.2 258.0 104.8 228.3 Q76.1 213.6 98.0 190.0 Q76.1 166.4 104.8 151.7 Q92.2 122.0 124.2 118.0 Q122.6 85.8 154.0 93.0 Q163.5 62.2 190.6 79.7 Q210.0 54.0 229.4 79.7 Q256.5 62.2 266.0 93.0 Q297.4 85.8 295.8 118.0 Q327.8 122.0 315.2 151.7 Q343.9 166.4 322.0 190.0 Z";
  const HAUBE = "M104 140 Q104 34 210 32 Q316 34 316 140 Q210 106 104 140 Z";
  const KREMPE = "M94 152 Q210 104 326 152 L324 116 Q210 72 96 116 Z";
  const ANKER = [210, 355], HAND = "#f0cf96", RAND = "#b98144";

  function ruhe(t, x, y, s) {
    const atem = Math.sin((2 * Math.PI * t) / 2.9 + 1.4);
    const w = B.wander(t * 0.9, 4);
    return {
      x, y, s, dx: w * 5 * s, hoch: (atem * 2 + 2) * s, neig: w * 2.2, sx: 1 - atem * 0.01, sy: 1 + atem * 0.016,
      blick: [-0.3, -0.15], blink: B.figur.blinzeln(t, 8), lidL: 0, lidR: 0, augen: "normal",
      brauen: { hoch: 0, schraeg: 0, bogen: 0.5 }, mund: { art: "lach" }, wange: 1,
      armL: [78 - w * 5, 262 + atem * 4], armR: [342 + w * 5, 262 + atem * 4], armVorne: [false, false],
      fussL: [172, 352, 0], fussR: [248, 352, 0],
      haube: 0, haubeSchief: 0, quaste: [0, 0], schal: 0.06 * w, schalWeit: 0, kopfhoerer: true, telefon: null,
    };
  }
  function sprich(p, m) {
    if (m.o >= 0.1) p.mund = { art: ["offen", "o", "breit"][m.form], auf: Math.min(1, m.o) };
    p.sy *= 1 + m.o * 0.014;
  }

  function punkte(p) {
    const m = F().matrix(p, ANKER), w = (q) => F().punkt(m, q);
    return { m, mitte: w([210, 200]), augeL: w([174, 186]), augeR: w([246, 186]), mund: w([210, 232]), oben: w([210, 24 + p.haube]),
      krempe: w([112, 128 + p.haube]), quaste: w([210 + p.quaste[0], 24 + p.haube + p.quaste[1]]),
      schulterL: w([104, 206]), schulterR: w([316, 206]), huefteL: w([174, 296]), huefteR: w([246, 296]) };
  }
  const boden = (p, f) => [p.x + (f[0] - ANKER[0]) * p.s, p.y + (f[1] - ANKER[1]) * p.s];
  const ziel = (m, h) => (h.w ? h.w : F().punkt(m, h));

  function zeichne(g, p) {
    const f = F(), P = punkte(p), m = P.m, s = p.s;
    g.fillStyle = "rgba(60,30,10,.18)"; g.beginPath(); g.ellipse(p.x + (p.dx || 0), (p.schatten ?? p.y) + 2, (112 - Math.min(40, (p.hoch || 0) * 0.5)) * s, 14 * s, 0, 0, 2 * Math.PI); g.fill();
    for (const [i, huefte, fuss, seite] of [[0, P.huefteL, p.fussL, 1], [1, P.huefteR, p.fussR, -1]])
      f.bein(g, huefte, fuss.welt ? fuss.welt : boden(p, fuss), { laenge: 72 * s, seite, breite: 15 * s, fuss: 26 * s, richtung: i ? 1 : -1, fussWinkel: fuss[2] || 0 });
    const hL = ziel(m, p.armL), hR = ziel(m, p.armR);
    const armL = () => f.arm(g, P.schulterL, hL, { laenge: 118 * s, seite: p.bogenL ?? 1, breite: 15 * s, hand: 16 * s, farbe: HAND, rand: RAND });
    const armR = () => f.arm(g, P.schulterR, hR, { laenge: 118 * s, seite: p.bogenR ?? -1, breite: 15 * s, hand: 16 * s, farbe: HAND, rand: RAND });
    if (p.ohneArmL) p.armVorne = [false, p.armVorne[1]];   // der linke Arm ist gerade woanders (Finger)
    if (!p.armVorne[0] && !p.ohneArmL) armL();
    if (!p.armVorne[1] && !p.ohneArmR) armR();   // ohneArmR: auch der rechte kann der Finger sein

    f.auf(g, m);
    B.fuelle(g, KEKS, "#f0cf96", RAND, 7);
    g.setLineDash([3, 17]); g.lineCap = "round"; g.beginPath(); g.arc(210, 190, 92, 0, 2 * Math.PI); g.strokeStyle = "#dcb273"; g.lineWidth = 5; g.stroke(); g.setLineDash([]);
    gesicht(g, p);
    schal(g, p);
    haube(g, p);
    f.ab(g);
    if (p.armVorne[0]) armL();
    if (p.armVorne[1] && !p.ohneArmR) armR();
    if (p.telefon) {   // das Handy liegt in der Hand: vor dem Arm, die Finger davor
      const h = p.telefon === "L" ? hL : hR;
      telefon(g, h, s);
      f.hand(g, [h[0] - 16 * s, h[1] + 6 * s], 15 * s, p.telefon === "L" ? Math.PI - 0.3 : -0.3, HAND, RAND);
    }
    return { ...P, handL: hL, handR: hR };
  }

  function gesicht(g, p) {
    const f = F();
    const b = p.blick, froh = p.augen === "froh", gross = p.augen === "gross" ? 1.16 : 1;
    const o = (lid) => ({ blick: b, zu: Math.max(p.blink, lid), froh, gross, haut: "#f0cf96", pupille: p.augen === "gross" ? 0.82 : 1.05 });
    f.auge(g, 174, 186, o(p.lidL)); f.auge(g, 246, 186, o(p.lidR));
    const br = p.brauen;
    f.braue(g, 168, 156, -1, br); f.braue(g, 252, 156, 1, br);
    f.mund(g, 210, 232, p.mund.art, p.mund.auf, 0.9);
    g.globalAlpha = p.wange; B.kreis(g, 140, 218, 13, "#e2a877"); B.kreis(g, 280, 218, 13, "#e2a877"); g.globalAlpha = 1;
  }

  // Schal: Band um den Hals, das Ende schwingt. schal = Winkel (rad, + nach außen), schalWeit 0..1 (steht beim Luftholen weg)
  function schal(g, p) {
    const weit = p.schalWeit;
    g.save(); g.translate(286 + weit * 16, 294); g.rotate(-p.schal - weit * 1.5); g.scale(1, 1 + weit * 0.34);
    g.fillStyle = B.AKZENT;
    g.beginPath(); g.moveTo(-22, -4); g.quadraticCurveTo(0, -10, 16, -8); g.quadraticCurveTo(24 + weit * 8, 30, 30 + p.schal * 10, 66 + weit * 12);
    g.lineTo(-10 + p.schal * 10, 70 + weit * 12); g.quadraticCurveTo(-14, 30, -22, -4); g.fill();
    g.strokeStyle = B.AKZENT; g.lineWidth = 5; g.lineCap = "round";
    for (let i = 0; i < 4; i++) { const x = -5 + p.schal * 10 + i * 11; g.beginPath(); g.moveTo(x, 68 + weit * 12); g.lineTo(x + 1, 80 + weit * 13); g.stroke(); }
    g.restore();
    g.save(); g.translate(210, 290); g.scale(1 + weit * 0.09, 1 + weit * 0.14); g.translate(-210, -290);
    B.fuelle(g, "M100 268 Q210 322 320 268 L314 302 Q210 350 106 302 Z", B.AKZENT, "#8f4b10", 3);
    g.restore();
  }

  function haube(g, p) {
    g.save(); g.translate(210, 132 + p.haube); g.rotate(p.haubeSchief); g.translate(-210, -132);
    const kh = p.kopfhoererHoch || 0;   // so weit sind sie noch über dem Kopf (beim Aufsetzen)
    if (p.kopfhoerer) {   // Bügel hinter der Quaste, Muscheln an den Seiten
      g.save(); g.translate(0, -kh);
      g.strokeStyle = B.TINTE; g.lineWidth = 13; g.lineCap = "round";
      g.beginPath(); g.moveTo(92, 168 - p.haube * 0.7); g.bezierCurveTo(76, -6, 344, -6, 328, 168 - p.haube * 0.7); g.stroke();
      g.restore();
    }
    B.fuelle(g, HAUBE, "#7b3f61", "#5e2c49", 4);
    B.fuelle(g, KREMPE, "#f2e6d5", "#cdb99e", 3);
    g.strokeStyle = "#dcc9ac"; g.lineWidth = 3;
    for (let i = 0; i < 11; i++) { const x = 108 + i * 20.4, y = 152 - 48 * (1 - ((x - 210) / 116) ** 2) / 2 - 6; g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x, y + 10); g.stroke(); }
    const q = [210 + p.quaste[0], 24 + p.quaste[1]];
    B.kreis(g, q[0], q[1], 27, "#f2e6d5", "#cdb99e", 3);
    for (let i = 0; i < 9; i++) { const a = i * 0.7; B.kreis(g, q[0] + Math.cos(a) * 14, q[1] + Math.sin(a) * 14, 4, "#e6d6bd"); }
    g.restore();
    if (p.kopfhoerer) {   // die Muscheln bleiben am Keks, auch wenn die Haube rutscht
      for (const [x, k] of [[92, -1], [328, 1]]) {
        g.save(); g.translate(x, 176 - kh); g.rotate(-k * 0.08);
        B.rund(g, -20, -34, 40, 68, 18); g.fillStyle = B.TINTE; g.fill();
        B.rund(g, -9 - k * 3, -23, 18, 46, 9); g.fillStyle = "#6c5d4c"; g.fill();
        g.restore();
      }
    }
  }

  function telefon(g, h, s) {
    g.save(); g.translate(h[0], h[1] - 18 * s); g.rotate(-0.12); g.scale(s, s);
    B.rund(g, -30, -48, 60, 96, 11); g.fillStyle = "#1d1510"; g.fill();
    B.rund(g, -25, -41, 50, 82, 6); g.fillStyle = "#fbf7ef"; g.fill();
    g.fillStyle = B.AKZENT; for (let i = 0; i < 6; i++) { B.rund(g, -20 + (i % 2) * 22, -32 + Math.floor(i / 2) * 22, 18, 17, 4); g.fill(); }
    g.restore();
  }

  B.kekserl = { ruhe, sprich, zeichne, punkte, ANKER };
})();
