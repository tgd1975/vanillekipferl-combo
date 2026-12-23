// Szene 8 „Das war’s“: Die Zeichenreihe fällt groß in die Mitte, das Kekserl zählt an der Hand mit. Dann zieht das
// Kipferl hinter dem Rücken einen Spritzsack hervor, größer als es selbst, und kippt fast um. Ohne Handy. Am Schluss
// steht alles so, wie Szene 9 beginnt (Sack, Haltung, Plätze, Zucker), die Reihe ist oben hinaus.
"use strict";
(() => {
  const KIP = { x: 244, y: 1168, s: 0.8 }, KEK = { x: 832, y: 1168, s: 0.85 };   // wie am Ende von Szene 7
  const KIP9 = { x: 330, s: 1.0 }, KEK9 = { x: 800, s: 1.05 };                   // wie Szene 9 beginnt: näher heran
  const FENSTER = [-40, 380, 260, 330];
  const NAMEN = ["mikro", "play", "weiter", "aufnehmen"];
  const GROSS = { y: 500, s: 1.76 };

  function zeiten(q) {
    const ab = q.sz.start, sack = B.t1.zeile(q, "K", 1, ab + 2).t;
    return { ab, ende: q.sz.ende, sack, zaehlt: [0, 1, 2, 3].map((i) => ab + 0.5 + i * 0.34) };
  }
  const gezaehlt = (t, Z) => Z.zaehlt.filter((z) => t >= z).length;

  // wo die Reihe steht: oben, mit einem Hüpfer in die Mitte, am Schluss nach oben aus dem Bild
  const unten = (t, Z) => B.bahn(t, [[Z.ab + 0.02, 0], [Z.ab + 0.36, 1.06, "ein"], [Z.ab + 0.52, 0.95], [Z.ab + 0.66, 1]]);
  const hinaus = (t, Z) => B.weich((t - (Z.ende - 0.65)) / 0.5);
  // beide rücken näher, während das Fenster verblasst
  function naeher(p, t, Z, von, nach) {
    const u = B.weich((t - Z.ab - 0.05) / 0.55);
    p.x = B.misch(von.x, nach.x, u); p.s = B.misch(von.s, nach.s, u); p.hoch += Math.sin(Math.PI * u) * 28;
    return p;
  }

  // der Spritzsack: wie weit er hervorgezogen ist und wie er danach kippt
  const hervor = (t, Z) => B.bahn(t, [[Z.sack - 0.1, 0], [Z.sack + 0.42, 1.05, "aus"], [Z.sack + 0.6, 1]]);
  function kippt(t, Z) {
    const u = Math.max(0, t - (Z.sack + 0.42));
    return Math.sin(u * 5.2) * Math.exp(-u * 0.85) * 0.34 * B.klemm(u * 4) * (1 - B.auf(t, Z.ende - 0.7, 0.45));
  }
  // Sack in die Hände: dieselbe Haltung wie in Szene 9, dazu das Kippen um den Fuß
  function halten(p, t, Z) {
    const h = hervor(t, Z);
    if (h <= 0.001) return null;
    const S = B.zuckerguss.halten(p, t, { hervor: h, p: 0, sackWeg: 0, a: 0 }, "mikro");
    if (!S) return null;
    const k = kippt(t, Z), fuss = [S.tip[0] - Math.cos(S.w) * S.l, S.tip[1] - Math.sin(S.w) * S.l];
    const um = ([x, y]) => [fuss[0] + Math.cos(k) * (x - fuss[0]) - Math.sin(k) * (y - fuss[1]), fuss[1] + Math.sin(k) * (x - fuss[0]) + Math.cos(k) * (y - fuss[1])];
    S.tip = um(S.tip); S.w += k;
    p.armL = { w: um(p.armL.w) }; p.armR = { w: um(p.armR.w) };
    p.x += k * 110; p.neig += k * 40; p.fussL[1] -= Math.max(0, k) * 130; p.fussR[1] -= Math.max(0, -k) * 130;
    if (Math.abs(k) > 0.08) { p.augen = "gross"; if (B.D.mund("K", t).o < 0.1) p.mund = { art: "o", auf: 0.45 }; }
    return S;
  }

  function kekserl(t, Z) {
    const p = B.kekserl.ruhe(t, KEK.x, KEK.y, KEK.s);
    naeher(p, t, Z, KEK, KEK9);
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
      p.augen = "gross"; p.blick = [-1, -0.35]; p.brauen = { hoch: 14 * staunt, schraeg: 0.4, bogen: 1 }; p.mund = { art: "o", auf: 0.45 * staunt };
      p.neig += (7 + kippt(t, Z) * 14) * staunt; p.sy *= 1 + 0.03 * staunt;
      p.armR = [B.misch(p.armR[0], 388, staunt), B.misch(p.armR[1], 190, staunt)];
      if (t > Z.sack + 1.9) { p.mund = { art: "lach" }; p.augen = "froh"; }
    }
    return p;
  }

  function kipferl(t, Z) {
    const p = naeher(B.kipferl.ruhe(t, KIP.x, KIP.y, KIP.s), t, Z, KIP, KIP9);
    B.kipferl.sprich(p, B.D.mund("K", t));
    p.blick = [0.6, -0.6]; p.brauen += 3;
    const rede = B.fenster(t, Z.ab + 0.1, Z.sack - 0.55, 0.3, 0.3);
    p.armR = [B.misch(p.armR[0], 500, rede), B.misch(p.armR[1], 150 + Math.sin(t * 6) * 10, rede)];
    // greift hinter den Rücken
    const greift = B.fenster(t, Z.sack - 0.5, Z.sack + 0.05, 0.25, 0.15);
    if (greift > 0) {
      p.armL = [B.misch(p.armL[0], 190, greift), B.misch(p.armL[1], 300, greift)]; p.armR = [B.misch(p.armR[0], 300, greift), B.misch(p.armR[1], 300, greift)];
      p.sy *= 1 - 0.07 * greift; p.neig -= 6 * greift; p.augen = "froh"; p.mund = { art: "breit", auf: 0.15 };
    }
    // stolz auf das Ding
    if (t > Z.sack + 0.4) { p.augen = "froh"; p.brauen += 8; if (B.D.mund("K", t).o < 0.1) p.mund = { art: "offen", auf: 0.6 }; }
    return p;
  }

  function figuren(t, q) {
    const Z = zeiten(q), kek = kekserl(t, Z);
    B.nachschwung(kek, kekserl(t - 0.07, Z), kekserl(t - 0.14, Z));
    return { kip: kipferl(t, Z), kek };
  }
  const eigene = (Z) => [{ t: Z.ab + 0.4, x: 540, y: 620, n: 26, b: 900, v: 120 }, { t: Z.sack + 0.5, x: 570, y: 1130, n: 34, b: 220, v: 200 }];
  const stoesse = (q) => B.liegengeblieben(q.sz).concat(eigene(zeiten(q)));

  // das Häufchen, mit dem Szene 9 beginnt: an derselben Stelle der Liste, damit Korn für Korn gleich liegt
  const haeufchen9 = () => { const s = B.t1.szene(9); return s && B.szenen[9] ? B.szenen[9].stoesse(B.D.frage(s)).slice(0, 1) : []; };

  function zeichne(g, { t, sz, q }) {
    const Z = zeiten(q);
    // ans Ende blendet Szene 9 selbst an (B.anschluss): hier nichts vorwegnehmen
    const { kip, kek } = B.anschluss(t, sz, figuren(t, q), 0.3);
    // das Fenster verblasst: nur noch Wand und Boden
    B.orte.stubeLeer(g, t);
    const fenster = 1 - B.auf(t, Z.ab, 0.55);
    if (fenster > 0) { g.save(); g.globalAlpha = fenster; B.stube.zeichne(g, t, { fenster: FENSTER }); g.restore(); }
    B.beiwerk.zucker(g, t, stoesse(q).concat(t > Z.sack + 0.45 ? haeufchen9() : []));

    const u = unten(t, Z), weg = hinaus(t, Z), y = B.misch(B.misch(64, GROSS.y, u), -170, weg), s = B.misch(1, GROSS.s, u);
    const n = gezaehlt(t, Z), puls = n ? Math.max(0, 1 - (t - Z.zaehlt[n - 1]) * 1.6) : 0;
    // warmer Schein hinter der großen Reihe
    const schein = B.klemm(u) * (1 - weg);
    if (schein > 0.1) { const v = g.createRadialGradient(B.W / 2, y, 30, B.W / 2, y, 540); v.addColorStop(0, `rgba(255,214,130,${0.42 * schein})`); v.addColorStop(1, "rgba(255,214,130,0)"); g.fillStyle = v; g.fillRect(0, y - 540, B.W, 1080); }
    if (weg < 1) {
      g.save(); g.translate(B.W / 2, y); g.scale(s, s); g.translate(-B.W / 2, -64);
      B.beiwerk.zeichenreihe(g, t, puls > 0 ? { aktiv: NAMEN[n - 1], puls } : {});
      g.restore();
    }
    // beim Dreiklang blitzt es um die Reihe
    for (let i = 0; i < 14; i++) {
      const v = (t - (Z.zaehlt[3] + 0.15 + (i % 5) * 0.09)) / 0.6;
      if (v > 0 && v < 1) B.beiwerk.funke(g, 80 + B.streu(i, 41) * 920, y - 130 + B.streu(i, 42) * 260, 26 * Math.sin(Math.PI * v), "#f2b92c");
    }

    // der Sack: erst hinter dem Rücken, dann vorn in beiden Händen
    const S = halten(kip, t, Z), vorn = S && hervor(t, Z) > 0.5;
    const male = () => B.zuckerguss.spritzsack(g, S.tip[0], S.tip[1], S.w, S.l, 0);
    if (S && !vorn) male();
    const Pk = B.kipferl.zeichne(g, kip);
    const Pe = B.kekserl.zeichne(g, kek);
    if (vorn) {
      male();
      for (const hand of [Pk.handL, Pk.handR]) B.figur.hand(g, hand, 19 * kip.s, -0.4, "#e0ad68", "#a9703a");
    }
    // die Finger an der zählenden Hand
    const zeigt = B.fenster(t, Z.zaehlt[0] - 0.1, Z.sack + 0.2, 0.15, 0.2);
    if (zeigt > 0 && n) B.requisiten.finger(g, Pe.handL[0], Pe.handL[1] - 4, Math.min(4, n - 1 + B.klemm((t - Z.zaehlt[n - 1]) / 0.12)), 1.55 * zeigt);

    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  B.szenen[8] = { zeichne, figuren, stoesse };
})();
