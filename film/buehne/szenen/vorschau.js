// Vorschaubild: Kipferl und Kekserl fröhlich in der Stube, Titel „Drei Tipps genügen“, ohne Handybild.
"use strict";
B.szenen.vorschau = {
  zeichne(g) {
    const t = 1.3;
    B.stube.zeichne(g, t, { fenster: [380, 520, 320, 360], eis: 0.8 });
    B.stube.kranz(g, t, 540, 874);
    // Titel
    g.save(); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    g.shadowColor = "rgba(60,30,10,.25)"; g.shadowBlur = 24; g.shadowOffsetY = 10;
    B.rund(g, 80, 80, 920, 342, 46); g.fillStyle = "#fffdf8"; g.fill();
    g.shadowColor = "transparent";
    g.strokeStyle = "#e6dccb"; g.lineWidth = 5; B.rund(g, 100, 100, 880, 302, 32); g.stroke();
    g.fillStyle = B.TINTE; g.font = B.schrift(132, 800); g.fillText("Drei Tipps", 540, 190);
    g.fillStyle = B.AKZENT; g.fillText("genügen", 540, 322);
    g.restore();
    for (const [x, y, r] of [[150, 165, 30], [930, 330, 38], [900, 150, 20], [190, 345, 18]]) B.beiwerk.funke(g, x, y, r, B.HELL);

    const kip = B.kipferl.ruhe(0, 322, 1214, 1.06);
    Object.assign(kip, { neig: -5, augen: "normal", blick: [0.35, 0.05], blink: 0, mund: { art: "offen", auf: 0.75 }, brauen: 4, armL: [4, 66], armR: [458, 318], bogenL: 1 });
    const kek = B.kekserl.ruhe(0, 794, 1214, 1.08);
    Object.assign(kek, { neig: 4, blick: [-0.4, 0], blink: 0, mund: { art: "offen", auf: 0.45 }, brauen: { hoch: 5, schraeg: 0, bogen: 0.9 }, kopfhoerer: false,
      armL: [58, 250], armR: [352, 236], armVorne: [false, true], telefon: "R", quaste: [14, 2], schal: 0.22 });
    B.beiwerk.zucker(g, 10, [{ t: 0, x: 322, y: 960, n: 70, b: 560, v: 60, boden: 1230 }, { t: 0, x: 560, y: 1150, n: 40, b: 900, v: 20, boden: 1250 }]);
    B.kipferl.zeichne(g, kip);
    B.kekserl.zeichne(g, kek);
    for (let i = 0; i < 22; i++) B.kreis(g, 60 + B.streu(i, 40) * 960, 440 + B.streu(i, 41) * 520, 2.5 + B.streu(i, 42) * 4, "rgba(255,250,240,.95)");
  },
};
