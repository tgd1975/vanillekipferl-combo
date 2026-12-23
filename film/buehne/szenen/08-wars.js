// Szene 8 „Das war’s“: Die Zeichenreihe fällt groß in die Mitte, das Kekserl zählt an der Hand mit. Dann zieht das
// Kipferl hinter dem Rücken einen Spritzsack hervor, größer als es selbst, und kippt fast um. Ohne Handy.
"use strict";
(() => {
  const KIP = { x: 244, y: 1168, s: 0.8 }, KEK = { x: 832, y: 1168, s: 0.85 };
  const FENSTER = [-40, 380, 260, 330];
  const NAMEN = ["mikro", "play", "weiter", "aufnehmen"];
  const GROSS = { y: 500, s: 1.76 };

  function zeiten(q) {
    const ab = q.sz.start, sack = B.t1.zeile(q, "K", 1, ab + 2).t;
    return { ab, ende: q.sz.ende, sack, zaehlt: [0, 1, 2, 3].map((i) => ab + 0.5 + i * 0.34) };
  }
  const gezaehlt = (t, Z) => Z.zaehlt.filter((z) => t >= z).length;

  // wie weit die Reihe unten in der Mitte ist (fällt mit einem Hüpfer, steigt am Schluss zurück)
  const unten = (t, Z) => B.bahn(t, [[Z.ab + 0.02, 0], [Z.ab + 0.36, 1.06, "ein"], [Z.ab + 0.52, 0.95], [Z.ab + 0.66, 1], [Z.ende - 0.55, 1], [Z.ende - 0.12, 0]]);

  // der Spritzsack: Spitze (x, y), Höhe und Neigung
  function sack(t, Z) {
    const auf = B.bahn(t, [[Z.sack - 0.1, 0], [Z.sack + 0.42, 1.08, "aus"], [Z.sack + 0.6, 1]]);
    const u = Math.max(0, t - (Z.sack + 0.42)), kippt = Math.sin(u * 5.2) * Math.exp(-u * 0.85) * 0.36 * B.klemm(u * 4);
    return { da: t > Z.sack - 0.1, x: B.misch(KIP.x, 488, B.klemm(auf)), y: B.misch(1085, 1150, B.klemm(auf)), h: 494 * auf, w: kippt, kippt };
  }

  function kekserl(t, Z) {
    const p = B.kekserl.ruhe(t, KEK.x, KEK.y, KEK.s);
    p.blick = [-0.5, -0.9]; p.augen = "gross";
    // zählt mit: die linke Hand hebt sich, mit jedem Glockenton ein Finger mehr
    const zaehlt = B.fenster(t, Z.zaehlt[0] - 0.3, Z.sack + 0.2, 0.25, 0.3);
    if (zaehlt > 0) {
      p.armL = [B.misch(p.armL[0], 22, zaehlt), B.misch(p.armL[1], 138, zaehlt)];
      p.armVorne = [true, false]; p.augen = "normal"; p.mund = { art: "offen", auf: 0.3 };
      for (const z of Z.zaehlt) { const b = B.buckel(t, z - 0.05, 0.3); p.neig += -5 * b; p.sy *= 1 - 0.04 * b; p.hoch += 10 * b; }
      p.blick = t < Z.zaehlt[3] + 0.1 ? [-0.9, -0.75] : [-0.4, 0];
    }
    // der Sack: große Augen, weicht zurück
    const staunt = B.auf(t, Z.sack + 0.15, 0.35);
    if (staunt > 0) {
      const S = sack(t, Z);
      p.augen = "gross"; p.blick = [-1, -0.35]; p.brauen = { hoch: 14 * staunt, schraeg: 0.4, bogen: 1 }; p.mund = { art: "o", auf: 0.45 * staunt };
      p.neig += (7 + S.kippt * 14) * staunt; p.sy *= 1 + 0.03 * staunt;
      p.armR = [B.misch(p.armR[0], 388, staunt), B.misch(p.armR[1], 190, staunt)];
      if (t > Z.sack + 1.9) { p.mund = { art: "lach" }; p.augen = "froh"; }
    }
    return p;
  }

  function kipferl(t, Z) {
    const p = B.kipferl.ruhe(t, KIP.x, KIP.y, KIP.s);
    B.kipferl.sprich(p, B.D.mund("K", t));
    p.blick = [0.6, -0.6]; p.brauen += 3;
    const rede = B.fenster(t, Z.ab + 0.1, Z.sack - 0.55, 0.3, 0.3);
    p.armR = [B.misch(p.armR[0], 500, rede), B.misch(p.armR[1], 150 + Math.sin(t * 6) * 10, rede)];
    // greift hinter den Rücken
    const greift = B.fenster(t, Z.sack - 0.5, Z.sack - 0.02, 0.25, 0.15);
    if (greift > 0) {
      p.armL = [B.misch(p.armL[0], 190, greift), B.misch(p.armL[1], 300, greift)]; p.armR = [B.misch(p.armR[0], 300, greift), B.misch(p.armR[1], 300, greift)];
      p.sy *= 1 - 0.07 * greift; p.neig -= 6 * greift; p.augen = "froh"; p.mund = { art: "breit", auf: 0.15 };
    }
    // hält den Sack mit beiden Händen und kippt mit ihm
    const haelt = B.auf(t, Z.sack - 0.05, 0.3);
    if (haelt > 0) {
      const S = sack(t, Z), c = Math.cos(S.w), s = Math.sin(S.w);
      const am = (dx, dy) => [S.x + c * dx - s * dy, S.y + s * dx + c * dy];
      p.x += S.kippt * 120 * haelt; p.neig += S.kippt * 46 * haelt; p.sy *= 1 + 0.03 * haelt;
      // eine Hand hält ihn, die andere rudert – quer übers Gesicht greift es nicht
      const P = B.kipferl.punkte(p), ziel = am(-58, -215), lang = B.figur.punkt(P.m, p.armR);
      p.armR = { w: [B.misch(lang[0], ziel[0], haelt), B.misch(lang[1], ziel[1], haelt)] };
      const rudert = haelt * B.klemm(Math.abs(S.kippt) * 9);
      p.armL = [B.misch(p.armL[0], -12 + Math.sin(t * 17) * 30 * rudert, haelt), B.misch(p.armL[1], 170 + Math.cos(t * 17) * 60 * rudert, haelt)];
      p.armVorne = [false, true];
      p.fussL[1] -= Math.max(0, S.kippt) * 130; p.fussR[1] -= Math.max(0, -S.kippt) * 130;
      p.augen = Math.abs(S.kippt) > 0.1 ? "gross" : "froh"; p.blick = [0.7, -0.8]; p.brauen += 8;
      if (B.D.mund("K", t).o < 0.1) p.mund = Math.abs(S.kippt) > 0.1 ? { art: "o", auf: 0.45 } : { art: "offen", auf: 0.6 };
    }
    return p;
  }

  function figuren(t, q) {
    const Z = zeiten(q), kek = kekserl(t, Z);
    B.nachschwung(kek, kekserl(t - 0.07, Z), kekserl(t - 0.14, Z));
    return { kip: kipferl(t, Z), kek };
  }
  const eigene = (Z) => [{ t: Z.ab + 0.4, x: 540, y: 620, n: 26, b: 900, v: 120 }, { t: Z.sack + 0.5, x: 488, y: 1130, n: 34, b: 220, v: 200 }];
  const stoesse = (q) => B.liegengeblieben(q.sz).concat(eigene(zeiten(q)));

  function zeichne(g, { t, sz, q }) {
    const Z = zeiten(q), { kip, kek } = B.anschluss(t, sz, figuren(t, q), 0.3);
    // das Fenster verblasst: nur noch Wand und Boden
    B.stube.zeichne(g, t, { fenster: false });
    const fenster = 1 - B.auf(t, Z.ab, 0.55);
    if (fenster > 0) { g.save(); g.globalAlpha = fenster; B.stube.zeichne(g, t, { fenster: FENSTER }); g.restore(); }
    B.beiwerk.zucker(g, t, stoesse(q));

    const u = unten(t, Z), y = B.misch(64, GROSS.y, u), s = B.misch(1, GROSS.s, u);
    const n = gezaehlt(t, Z), puls = n ? Math.max(0, 1 - (t - Z.zaehlt[n - 1]) * 1.6) : 0;
    // warmer Schein hinter der großen Reihe
    if (u > 0.1) { const v = g.createRadialGradient(B.W / 2, y, 30, B.W / 2, y, 540); v.addColorStop(0, `rgba(255,214,130,${0.42 * B.klemm(u)})`); v.addColorStop(1, "rgba(255,214,130,0)"); g.fillStyle = v; g.fillRect(0, y - 540, B.W, 1080); }
    g.save(); g.translate(B.W / 2, y); g.scale(s, s); g.translate(-B.W / 2, -64);
    B.beiwerk.zeichenreihe(g, t, puls > 0 ? { aktiv: NAMEN[n - 1], puls } : {});
    g.restore();
    // beim Dreiklang blitzt es um die Reihe
    for (let i = 0; i < 14; i++) {
      const v = (t - (Z.zaehlt[3] + 0.15 + (i % 5) * 0.09)) / 0.6;
      if (v > 0 && v < 1) B.beiwerk.funke(g, 80 + B.streu(i, 41) * 920, y - 130 + B.streu(i, 42) * 260, 26 * Math.sin(Math.PI * v), "#f2b92c");
    }

    const S = sack(t, Z);
    if (S.da) B.requisiten.spritzsack(g, S.x, S.y, S.w, S.h);
    B.kipferl.zeichne(g, kip);
    const Pe = B.kekserl.zeichne(g, kek);
    // die Finger an der zählenden Hand
    const zeigt = B.fenster(t, Z.zaehlt[0] - 0.1, Z.sack + 0.2, 0.15, 0.2);
    if (zeigt > 0 && n) B.requisiten.finger(g, Pe.handL[0], Pe.handL[1] - 4, Math.min(4, n - 1 + B.klemm((t - Z.zaehlt[n - 1]) / 0.12)), 1.55 * zeigt);

    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  B.szenen[8] = { zeichne, figuren, stoesse };
})();
