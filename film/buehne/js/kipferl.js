// Das Kipferl: Spitzen nach oben, sodass schon die Form lacht. Koordinaten wie in der Vorlage (480×420), Boden bei y = 402.
// Es darf nie traurig wirken: Brauen immer gewölbt, Mund immer lachend oder offen.
"use strict";
(() => {
  const F = () => B.figur;
  const KOERPER = "M40 110 C30 290 140 352 240 352 C340 352 450 290 440 110 C436 74 394 74 388 110 C376 168 320 192 240 192 C160 192 104 168 92 110 C86 74 44 74 40 110 Z";
  const ZUCKER = "M46 104 C50 84 82 84 88 112 C102 172 160 196 240 196 C320 196 378 172 392 112 C398 84 430 84 434 104 C438 150 420 176 404 170 C392 206 366 196 350 214 C330 206 316 230 296 216 C276 226 262 210 240 220 C220 210 202 228 184 216 C164 230 150 206 130 214 C114 196 88 206 76 170 C60 176 42 150 46 104 Z";
  const ANKER = [240, 402], HAND = "#e0ad68", RAND = "#a9703a";

  // Grundlage: steht, atmet, verlagert das Gewicht, blinzelt. Die Szenen überschreiben Teile davon.
  function ruhe(t, x, y, s) {
    const atem = Math.sin((2 * Math.PI * t) / 3.4);
    const w = B.wander(t * 0.8, 1);
    return {
      x, y, s, dx: w * 6 * s, hoch: (atem * 2 + 2) * s, neig: w * 1.8, sx: 1 - atem * 0.008, sy: 1 + atem * 0.014,
      blick: [0.25, -0.1], blink: B.figur.blinzeln(t, 3), lid: 0, augen: "normal", brauen: 0,
      mund: { art: "offen", auf: 0.22 }, wange: 1,
      armL: [30 + w * 6, 296 + atem * 5], armR: [450 + w * 6, 292 - atem * 5], armVorne: [false, false],
      fussL: [170, 399, 0], fussR: [310, 399, 0],
    };
  }
  // Sprechen: offene Formen nach dem Ton, dazwischen ein geschlossenes Lachen
  function sprich(p, m) {
    if (m.o < 0.1) p.mund = { art: "lach" };
    else p.mund = { art: ["offen", "breit", "o"][m.form], auf: Math.min(1, m.o * 1.1) };
    p.brauen += m.o * 3; p.sy *= 1 + m.o * 0.012; p.neig += (m.form - 1) * m.o * 1.6;
  }

  function punkte(p) {
    const m = F().matrix(p, ANKER), w = (q) => F().punkt(m, q);
    return { m, mitte: w([240, 262]), augeL: w([204, 262]), augeR: w([276, 262]), zucker: w([240, 200]), spitzeL: w([66, 86]), spitzeR: w([414, 86]),
      schulterL: w([54, 222]), schulterR: w([426, 222]), huefteL: w([188, 338]), huefteR: w([292, 338]) };
  }
  // Fußpunkte bleiben am Boden stehen, auch wenn sich der Körper bewegt
  const boden = (p, f) => [p.x + (f[0] - ANKER[0]) * p.s, p.y + (f[1] - ANKER[1]) * p.s];
  // Handziele: in Figurkoordinaten [x, y] oder fest in der Welt {w: [x, y]}
  const ziel = (m, h) => (h.w ? h.w : F().punkt(m, h));

  function zeichne(g, p) {
    const f = F(), P = punkte(p), m = P.m, s = p.s;
    // Schatten
    // schatten: eigene Stelle am Boden, wenn es nicht steht (hängt an der Haltestange)
    g.fillStyle = "rgba(60,30,10,.18)"; g.beginPath(); g.ellipse(p.x + (p.dx || 0), p.schatten ?? p.y + 2, (150 - Math.min(60, (p.hoch || 0) * 0.6)) * s, 16 * s, 0, 0, 2 * Math.PI); g.fill();
    for (const [i, huefte, fuss, seite] of [[0, P.huefteL, p.fussL, 1], [1, P.huefteR, p.fussR, -1]])
      f.bein(g, huefte, fuss.welt ? fuss.welt : boden(p, fuss), { laenge: 82 * s, seite, breite: 15 * s, fuss: 28 * s, richtung: i ? 1 : -1, fussWinkel: fuss[2] || 0 });
    const hL = ziel(m, p.armL), hR = ziel(m, p.armR);
    const armL = () => f.arm(g, P.schulterL, hL, { laenge: 150 * s, seite: p.bogenL ?? 1, breite: 15 * s, hand: 17 * s, farbe: HAND, rand: RAND });
    const armR = () => f.arm(g, P.schulterR, hR, { laenge: 150 * s, seite: p.bogenR ?? -1, breite: 15 * s, hand: 17 * s, farbe: HAND, rand: RAND });
    if (!p.armVorne[0]) armL();
    if (!p.armVorne[1]) armR();

    f.auf(g, m);
    B.fuelle(g, KOERPER, "#e5b571", RAND, 7);
    // Backschatten unten, damit es rund wirkt
    g.save(); g.clip(B.pfad(KOERPER));
    g.fillStyle = "rgba(169,112,58,.22)"; g.beginPath(); g.ellipse(240, 380, 200, 52, 0, 0, 2 * Math.PI); g.fill();
    g.restore();
    B.fuelle(g, ZUCKER, B.CREME);
    for (let i = 0; i < 26; i++) {   // Zuckerkörner unter der Kante
      const x = 70 + B.streu(i, 11) * 340, y = 222 + B.streu(i, 12) * 14 - Math.abs(x - 240) ** 2 / 620;
      B.kreis(g, x, y, 1.6 + B.streu(i, 13) * 2.2, "rgba(255,250,240,.9)");
    }
    gesicht(g, p);
    f.ab(g);
    if (p.armVorne[0]) armL();
    if (p.armVorne[1]) armR();
    return { ...P, handL: hL, handR: hR };
  }

  function gesicht(g, p) {
    const f = F(), x = 240, y = 262;
    const o = { blick: p.blick, zu: Math.max(p.blink, p.lid), froh: p.augen === "froh", gross: p.augen === "gross" ? 1.14 : 1, haut: "#e5b571" };
    f.auge(g, x - 36, y, o); f.auge(g, x + 36, y, o);
    f.braue(g, x - 36, y - 33, -1, { hoch: p.brauen }); f.braue(g, x + 36, y - 33, 1, { hoch: p.brauen });
    f.mund(g, x, y + 38, p.mund.art, p.mund.auf);
    g.globalAlpha = p.wange; B.kreis(g, x - 70, y + 32, 13, "#d98f58"); B.kreis(g, x + 70, y + 32, 13, "#d98f58"); g.globalAlpha = 1;
  }

  B.kipferl = { ruhe, sprich, zeichne, punkte, ANKER };
})();
