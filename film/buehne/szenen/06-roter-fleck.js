// Szene 6 „Der rote Fleck“: Haube über die Augen, die Zimtstange schiebt sie hoch, das Vergrößerungsglas, zwei Sterne.
"use strict";
(() => {
  const KIP = { x: 244, y: 1168, s: 0.8 }, KEK = { x: 832, y: 1168, s: 0.85 };
  const H = () => B.handy;
  const GRIFF = [-0.6, 0.8];   // Richtung vom Glas zur Hand

  function zeiten(q) {
    return { ab: q.sz.start, ke: q.zeile("KE", 0).t, k0: q.zeile("K", 0).t, k1: q.zeile("K", 1).t, k2: q.zeile("K", 2).t };
  }

  // Haube: 0 oben, 1 über den Augen; hochgeschoben bleibt sie ein wenig schief
  const zieh = (t, Z) => B.bahn(t, [[Z.ke + 0.22, 0], [Z.ke + 0.4, -0.14], [Z.ke + 0.72, 1.08, "aus"], [Z.ke + 0.95, 1]]);   // erst sieht es hin, dann zieht es
  const schub = (t, Z) => B.bahn(t, [[Z.k0 + 0.5, 0], [Z.k0 + 0.68, -0.05], [Z.k0 + 1.3, 1, "schwupp"]]);
  const haube = (t, Z) => 80 * zieh(t, Z) * (1 - schub(t, Z) * 0.97);

  function kekserl(t, Z, q, ziel) {
    const p = B.kekserl.ruhe(t, KEK.x, KEK.y, KEK.s);
    B.kekserl.sprich(p, B.D.mund("KE", t));
    p.haube = haube(t, Z);
    // sieht den Fleck
    const sieht = B.fenster(t, Z.ab - 0.3, Z.ke + 0.4, 0.3, 0.2);
    if (t < Z.ke + 0.36) {
      p.augen = "gross"; p.blink = 0; p.blick = [-0.55, -0.9]; p.brauen = { hoch: 8, schraeg: 1, bogen: 0.3 };
      p.mund = { art: "o", auf: 0.2 }; p.hoch -= 4 * sieht; p.neig += 3 * sieht;
    }
    // Haube über die Augen: beide Hände ziehen, klein machen, zittern
    const haelt = B.fenster(t, Z.ke + 0.1, Z.k0 + 0.75, 0.2, 0.35);
    if (haelt > 0) {
      const y = 148 + p.haube;
      p.armL = [B.misch(p.armL[0], 100, haelt), B.misch(p.armL[1], y, haelt)];
      p.armR = [B.misch(p.armR[0], 322, haelt), B.misch(p.armR[1], y, haelt)];
      p.armVorne = [haelt > 0.4, haelt > 0.4];
    }
    const klein = B.fenster(t, Z.ke + 0.38, Z.k0 + 0.8, 0.3, 0.5);
    if (klein > 0) {
      p.hoch -= 15 * klein; p.sy *= 1 - 0.07 * klein; p.sx *= 1 + 0.035 * klein;
      p.neig += Math.sin(t * 34) * 0.7 * klein * B.fenster(t, Z.ke + 0.75, Z.k0, 0.3);
      p.schal -= 0.18 * klein;
    }
    if (t >= Z.ke + 0.36 && t < Z.k0 + 1.0) {
      if (B.D.mund("KE", t).o < 0.1) p.mund = { art: "zitter", auf: 0.2 };
      p.brauen = { hoch: 6, schraeg: 1, bogen: 0.2 };
    }
    // Augen blinzeln wieder hervor, schaut zum Kipferl
    if (t >= Z.k0 + 0.6 && t < Z.k1 - 0.35) {
      const auf = B.auf(t, Z.k0 + 0.95, 0.4);
      p.lidL = p.lidR = 0.55 * (1 - auf); p.blink = t < Z.k0 + 1.4 ? 0 : p.blink;
      p.blick = [-0.95, 0.15]; p.brauen = { hoch: 6, schraeg: 0.9 * (1 - auf) + 0.2, bogen: 0.5 };
      p.mund = t < Z.k0 + 1.7 ? { art: "o", auf: 0.1 } : { art: "lach" };
      p.neig += -4 * auf;
    }
    // schaut durchs Glas
    const glas = B.fenster(t, Z.k1 - 0.35, Z.k2 - 0.1, 0.45, 0.3);
    if (glas > 0) {
      p.neig += -9 * glas; p.dx += -18 * glas; p.sy *= 1 + 0.025 * glas;
      p.blick = [B.misch(p.blick[0], -0.6, glas), B.misch(p.blick[1], -0.95, glas)];
      p.brauen = { hoch: 10 * glas, schraeg: 0.2, bogen: 0.9 };
      p.augen = t > Z.k1 + 0.7 && t < Z.k1 + 2.0 ? "gross" : "normal";
      p.mund = t < Z.k1 + 1.9 ? { art: "o", auf: 0.15 } : { art: "lach" };
      p.armL = [B.misch(p.armL[0], 170, glas), B.misch(p.armL[1], 262, glas)]; p.armVorne = [glas > 0.5, false];
    }
    // zwei Sterne: holt Luft, atmet aus, lächelt
    if (t >= Z.k2 - 0.2) {
      const ein = B.bahn(t, [[Z.k2 + 0.15, 0], [Z.k2 + 0.75, 1], [Z.k2 + 0.95, 1], [Z.k2 + 1.55, -0.65], [Z.k2 + 2.1, 0]]);
      p.blick = t < Z.k2 + 0.95 ? [-0.55, -0.9] : [-0.75, 0];
      p.sy *= 1 + ein * 0.1; p.sx *= 1 + ein * 0.04; p.hoch += ein * 14; p.schalWeit = Math.max(0, ein) * 0.35;
      p.brauen = { hoch: t < Z.k2 + 0.95 ? 9 : 4, schraeg: 0.4 * (1 - B.auf(t, Z.k2 + 0.6, 0.4)), bogen: 1 };
      p.mund = t < Z.k2 + 0.95 ? { art: "o", auf: 0.1 } : t < Z.k2 + 1.55 ? { art: "o", auf: 0.45 } : { art: "offen", auf: 0.6 };
      if (t > Z.k2 + 1.0) p.augen = "froh";
      const sinkt = B.fenster(t, Z.k2 + 0.95, Z.k2 + 2.0, 0.4);
      p.armL = [B.misch(p.armL[0], 92, sinkt), B.misch(p.armL[1], 296, sinkt)]; p.armR = [B.misch(p.armR[0], 330, sinkt), B.misch(p.armR[1], 296, sinkt)];
      const hopp = B.buckel(t, Z.k2 + 1.95, 0.42);
      p.hoch += hopp * 30; p.fussL[1] -= hopp * 22; p.fussR[1] -= hopp * 22;
      const froh = B.auf(t, Z.k2 + 1.9, 0.3);
      p.armR = [B.misch(p.armR[0], 384, froh), B.misch(p.armR[1], 162, froh)];
    }
    return p;
  }

  // Weg des Kipferls: zwei Hüpfer zum Kekserl, einer zurück fürs Glas, am Ende Platz machen
  const HUEPFER = (Z) => [[Z.k0 - 0.3, 0.34, 50], [Z.k0 + 0.04, 0.34, 40], [Z.k1 - 0.85, 0.44, 56], [Z.k2 - 0.05, 0.46, 44]];
  const ort = (t, Z) => B.bahn(t, [[Z.k0 - 0.3, KIP.x], [Z.k0 + 0.04, 346], [Z.k0 + 0.38, 436], [Z.k1 - 0.85, 436], [Z.k1 - 0.41, 322], [Z.k2 - 0.05, 322], [Z.k2 + 0.41, 262]]);

  function kipferl(t, Z, q, kek, m) {
    const p = B.kipferl.ruhe(t, ort(t, Z), KIP.y, KIP.s);
    B.kipferl.sprich(p, B.D.mund("K", t));
    p.blick = [0.95, 0.05]; p.brauen += 3;
    for (const [ab, d, h] of HUEPFER(Z)) {
      const u = B.buckel(t, ab, d);
      p.hoch += u * h; p.fussL[1] -= u * h * 0.9; p.fussR[1] -= u * h * 0.9;
      // ducken davor, stauchen beim Landen
      const stauch = B.buckel(t, ab - 0.12, 0.16) + B.buckel(t, ab + d - 0.03, 0.2);
      p.sy *= 1 - stauch * 0.09 + u * 0.05; p.sx *= 1 + stauch * 0.06 - u * 0.02;
    }
    // Zimtstange: ruht, dann unter die Krempe und hinauf
    p.stock = { w: B.misch(-0.85, -0.12, B.fenster(t, Z.ke - 0.1, Z.k0 - 0.3, 0.3)), l: 172 };   // unter der Sprechblase durch
    let hand = F(p, [448, 232]);
    const P = B.kekserl.punkte(kek), spitze = B.figur.punkt(P.m, [122, 156 + kek.haube]);
    const dran = B.fenster(t, Z.k0 + 0.18, Z.k0 + 1.75, 0.32, 0.3);
    if (dran > 0) {
      const sch = B.figur.punkt(B.kipferl.punkte(p).m, [426, 222]);
      const w = Math.atan2(spitze[1] - sch[1] + 14, spitze[0] - sch[0]), l = 172 * p.s;
      const h = [spitze[0] - Math.cos(w) * l, spitze[1] - Math.sin(w) * l];
      hand = [B.misch(hand[0], h[0], dran), B.misch(hand[1], h[1], dran)];
      p.stock.w = B.misch(p.stock.w, w, dran);
      p.neig += 7 * dran; p.blick = [1, -0.1];
    }
    p.armR = { w: hand }; p.armVorne = [false, true];
    if (t > Z.k0 + 1.7 && t < Z.k1 - 0.9) { p.blick = [0.9, 0]; p.augen = t < Z.k0 + 2.05 ? "froh" : "normal"; }
    // weg mit dem Stock
    p.stock.l *= 1 - B.auf(t, Z.k1 - 0.8, 0.25);
    // Vergrößerungsglas
    const glas = lupenWeg(t, Z);
    if (glas > 0) {
      const z = lupenOrt(t, Z, q, m);
      const h = griff(z);
      // mit der Hand auf der Seite des Glases, so kreuzt kein Arm das Gesicht
      // der Arm schnellt hinaus und holt das Glas von außerhalb des Bildes herein
      const u = B.klemm(glas * 8), zu = (a) => ({ w: [B.misch(a[0], h[0], u), B.misch(a[1], h[1], u)] });
      p.augen = "normal";
      if (glasLinks(Z, q)) {
        const ruht = F(p, [452, 288]);
        p.armL = zu(F(p, p.armL)); p.armVorne = [u > 0.3, true];
        p.armR = { w: [B.misch(hand[0], ruht[0], u), B.misch(hand[1], ruht[1], u)] };
        p.blick = [-0.55, -0.8]; p.neig -= 5 * glas;
      } else {
        p.armR = zu(hand); if (u > 0.5) p.bogenR = 1;   // der Ellbogen nach außen, weg vom Gesicht
        p.armL = [B.misch(p.armL[0], 36, glas), B.misch(p.armL[1], 250, glas)];
        p.blick = [0.75, -0.75]; p.neig += 5 * glas;
      }
    }
    // zwei Sterne: beide Arme auf
    const froh = B.auf(t, Z.k2 + 0.05, 0.35);
    if (froh > 0) {
      const a = p.armR.w, ziel = F(p, [496, 120]);
      p.armR = { w: [B.misch(a[0], ziel[0], froh), B.misch(a[1], ziel[1], froh)] }; p.bogenR = -1;
      p.armL = [B.misch(p.armL[0], -6, froh), B.misch(p.armL[1], 160, froh)];
      p.blick = [B.misch(p.blick[0], 0.3, froh), B.misch(p.blick[1], -0.85, froh)];
      if (t > Z.k2 + 1.6) { p.blick = [0.95, 0]; if (t > Z.k2 + 2.0) p.augen = "froh"; }
    }
    return p;
  }
  // Punkt in Figurkoordinaten in der Welt
  const F = (p, q) => B.figur.punkt(B.kipferl.punkte(p).m, q);

  // Kommt das Glas von links? Kommt darauf an, wie weit die Seite geschoben ist: liegt der Griff links vom Kipferl,
  // hält es die linke Hand, sonst die rechte – so zieht nie ein Arm übers Gesicht.
  function glasLinks(Z, q) {
    const t = Z.k1 + 0.5, f = q.stelle("rotesFeld", t) || q.lage("rotesFeld", t);
    return !!f && H().masse(kamera(t, Z, q)).punkt(f.x + f.w / 2, f.y)[0] < ort(t, Z) + 170;
  }
  const griff = (z) => [z.mitte[0] + GRIFF[0] * (z.r + 112), z.mitte[1] + GRIFF[1] * (z.r + 112)];
  const lupenWeg = (t, Z) => B.auf(t, Z.k1 - 0.35, 0.55) * (1 - B.auf(t, Z.k2 - 0.45, 0.4));
  function lupenOrt(t, Z, q, m) {
    const f = q.stelle("rotesFeld", t) || q.lage("rotesFeld", t);
    if (!f) throw new Error("Szene 6: rotesFeld fehlt in film.json");
    const css = [f.x + f.w / 2, f.y + f.h / 2], u = lupenWeg(t, Z), r = 200;
    const [zx, zy] = m.punkt(css[0], css[1]);
    // kreist leicht, bis sie über dem Fleck stehen bleibt
    const such = 1 - B.auf(t, Z.k1 + 0.1, 0.8);
    const x = B.klemm(zx, r + 10, B.W - r - 10) + Math.sin(t * 5.2) * 34 * such + Math.sin(t * 2) * 4, y = zy + Math.cos(t * 4.1) * 22 * such + Math.cos(t * 1.7) * 3;
    // herein und wieder hinaus: von außerhalb des Bildes – links von der Seite, sonst von oben, so kreuzt der Arm keine Figur
    const [ax, ay] = glasLinks(Z, q) ? [-r - 40, zy - 150] : [x + 120, -r - 60];
    return { css, r, mitte: [B.misch(ax, x, u), B.misch(ay, y, u)] };
  }

  function kamera(t, Z, q) {
    const blase = q.stelle("sprechblase", t) || q.lage("sprechblase", t) || { x: 170, y: 315, w: 197, h: 31 };
    const feld = q.stelle("rotesFeld", t) || q.lage("rotesFeld", t) || { x: 250, y: 355, w: 26, h: 24 };
    const sterne = q.lage("sterne", t) || { y: 169 };
    return H().fahrt(t, [
      [0, H().schirm(58)],
      [Z.ab + 0.02, H().nah(blase.x + blase.w / 2 - 118, blase.y - 22), 0.7],
      [Math.max(Z.k0 + 0.25, Z.ke + 2), H().schirm(58), 0.75],   // so lange ist die Sprechblase der Seite groß zu lesen
      [Z.k1 - 0.55, H().schirm(feld.y + feld.h / 2 - 252), 0.6],
      [Z.k2 - 0.35, H().schirm(sterne.y - 84, 0, 350), 0.75],
    ]);
  }

  function figuren(t, Z, q, m) {
    const kek = kekserl(t, Z, q);
    B.nachschwung(kek, kekserl(t - 0.07, Z, q), kekserl(t - 0.14, Z, q));
    return { kek, kip: kipferl(t, Z, q, kek, m) };
  }

  function stoesse(Z) {
    const s = [];
    for (const [i, [ab, d]] of HUEPFER(Z).entries()) s.push({ t: ab + d, x: [346, 436, 322, 262][i], y: 1120, n: 16, b: 240, v: 130 }, { t: ab, x: [244, 346, 436, 322][i], y: 990, n: 9, b: 230, v: 90 });
    s.push({ t: Z.k0 + 0.75, x: 440, y: 985, n: 12, b: 260, v: 100 });
    s.push({ t: Z.k1 - 0.1, x: 322, y: 985, n: 9, b: 240, v: 80 });
    s.push({ t: Z.k2 + 0.2, x: 262, y: 980, n: 26, b: 300, v: 190 });
    return s;
  }

  function zeichne(g, { t, sz, bild, q }) {
    const Z = zeiten(q), K = kamera(t, Z, q);
    B.stube.zeichne(g, t, { fenster: [-40, 380, 260, 330] });
    B.stube.lacke(g, KEK.x - 6, KEK.y + 1, 150, 1);

    // Licht auf „weiter ▶“ und die Sterne
    const licht = B.auf(t, Z.k2 + 0.2, 0.45);
    const m = H().zeichne(g, bild, K, {
      innen: (g, m) => {
        const w = q.stelle("weiter", t), s = q.stelle("sterne", t);
        if (licht > 0 && w && s) H().lichtkegel(g, m, [m.rect(w), m.rect({ x: s.x - 2, y: s.y - 2, w: 322, h: s.h + 4 })], licht * 0.85);
        // zwei Sterne, zwei Glockentöne
        if (s) for (let i = 0; i < 2; i++) {
          const u = t - (Z.k2 + 0.45 + i * 0.38);
          if (u < 0 || u > 1.1) continue;
          const [x, y] = m.punkt(s.x + s.w * (0.18 + i * 0.32), s.y + s.h * 0.45);
          g.strokeStyle = `rgba(143,100,0,${Math.max(0, 1 - u * 1.6)})`; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 20 + u * 110, 0, 2 * Math.PI); g.stroke();
          B.beiwerk.funke(g, x + 22, y - 26, 34 * B.buckel(u, 0, 0.7), "#f2b92c"); B.beiwerk.funke(g, x - 24, y + 22, 22 * B.buckel(u, 0.12, 0.6), "#f2b92c");
        }
      },
    });

    const { kip, kek } = B.anschluss(t, sz, figuren(t, Z, q, m));
    B.beiwerk.zucker(g, t, B.liegengeblieben(sz).concat(stoesse(Z)));
    const Pe = B.kekserl.zeichne(g, kek);
    // Vergrößerungsglas: liegt über der Seite, gehalten vom Kipferl
    const Pk = B.kipferl.zeichne(g, kip);
    B.zimtstange(g, kip, Pk);
    if (lupenWeg(t, Z) > 0.12) {   // erst wenn die Hand beim Griff ist (draußen, neben dem Bild)
      const z = lupenOrt(t, Z, q, m), h = griff(z);
      H().lupe(g, bild, m, z.css, z.mitte, z.r, 2.3, h);
      B.figur.hand(g, h, 17 * kip.s, Math.atan2(-GRIFF[1], -GRIFF[0]), "#e0ad68", "#a9703a");
    }

    // Ausatmen
    for (let i = 0; i < 3; i++) {
      const u = (t - (Z.k2 + 1.02 + i * 0.14)) / 0.8;
      if (u <= 0 || u >= 1) continue;
      g.globalAlpha = 0.9 * (1 - u);
      const x = Pe.mund[0] - 58 - u * 96 - i * 6, y = Pe.mund[1] + 14 - u * 22 + i * 5, r = 13 + u * 20;
      for (const [dx, dy, k] of [[0, 0, 1], [-r * 0.9, 4, 0.7], [r * 0.7, 6, 0.6]]) B.kreis(g, x + dx, y + dy, r * k, "#fff", "#cdbfa8", 2);
      g.globalAlpha = 1;
    }

    const ke = q.zeile("KE", 0);
    const weg = B.auf(t, Z.k0 - 0.45, 0.2);
    B.beiwerk.blase(g, ke.text, 578, 928, [732, 986], B.federn(t - ke.t, 2.6, 9) * (1 - 0.1 * weg), 1 - weg);
    B.beiwerk.zeichenreihe(g, t);
    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  B.szenen[6] = { zeichne };
})();
