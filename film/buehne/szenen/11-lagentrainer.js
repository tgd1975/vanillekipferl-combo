// Szene 11 „Lagentrainer“: Zuckerguss-🎸, die Straßenbahn am Abend – das Kipferl hängt an der Haltestange, das Kekserl
// hält sich an ihm fest und tippt drei A. Die Bahn bremst, es tippt unbeirrt weiter; dann geht das Türchen 24 auf.
"use strict";
(() => {
  const H = () => B.handy, O = () => B.orte, ZG = () => B.zuckerguss;
  const STUBE = { kip: { x: 330, y: 1168, s: 1.0 }, kek: { x: 800, y: 1168, s: 1.05 } };
  const STANGE = 892;
  const HANG = { x: 200, s: 0.66 }, KEK = { x: 500, y: 1168, s: 0.84 };
  const HANDY = { x: 232, y: 48, w: 660, h: 816, rand: 16, r: 46, qx: 0, qy: 178, qw: 390 };

  function zeiten(q) {
    const a = q.sz.start, ende = q.sz.ende;
    const k = (i, f) => q.zeilen("K")[i]?.t ?? a + f;
    const lagen = (q.sz.ansichten || []).find((x) => x.id === "lagen")?.ab ?? q.seit("griffbrett") ?? a + 2;
    let tipps = [...(q.sz.tipps || [])].sort((x, y) => x.t - y.t).slice(0, 3);
    if (tipps.length < 3) tipps = [1, 2, 3].map((i) => ({ t: q.seit("treffer" + i) ?? k(1, 6) + 0.3 + (i - 1) * 0.8 }));
    const ORTE = [[105, 576], [253, 465], [105, 296]];   // E-Saite Bund 5, D-Saite Bund 7, hohe e-Saite Bund 5
    tipps = tipps.map((x, i) => ({ t: x.t, x: x.x ?? ORTE[i][0], y: x.y ?? ORTE[i][1] }));
    const bremse = (q.sz.ereignisse || []).find((e) => e.art === "bremse")?.t ?? k(2, 9);
    const tuer = Math.max(bremse + 2.2, ende - 1.35);
    return { a, ende, lagen: Math.max(a + 1.6, lagen), tipps, bremse, tuer };
  }

  // gefahrene Strecke: gleichmäßig, ab der Bremsung in 1,7 s zum Stehen
  const V = 520, DAUER = 1.7;
  function weg(t, Z) {
    const u = B.klemm(t - Z.bremse, 0, DAUER);
    return V * (Math.min(t, Z.bremse) - Z.a) + V * (u - (u * u) / (2 * DAUER));
  }
  const fahrt = (t, Z) => 1 - B.klemm((t - Z.bremse) / DAUER);
  // alles schwingt nach vorn (rechts) und pendelt aus
  const ruck = (t, Z) => B.bahn(t - Z.bremse, [[0, 0], [0.3, 1, "aus"], [0.75, -0.35], [1.15, 0.3], [1.55, -0.12], [1.9, 0.55, "aus"], [2.4, 0]]);
  // Handy: kommt aus der Hand des Kekserls und geht vor dem Türchen wieder dorthin
  const handyDa = (t, Z) => B.bahn(t, [[Z.lagen - 0.35, 0], [Z.lagen + 0.25, 1], [Z.tuer - 0.3, 1], [Z.tuer + 0.1, 0]]);
  const haengt = (t, Z) => B.auf(t, Z.a + 1.05, 0.5);

  function kipferl(t, Z) {
    const u = haengt(t, Z), r = ruck(t, Z);
    // der Aufhängepunkt liegt an der Stange; darunter pendelt es
    const s = B.misch(STUBE.kip.s, HANG.s, u);
    const pendel = (Math.sin(t * 2.6) * 7 * fahrt(t, Z) + Math.sin(t * 9.4) * 1.2 * fahrt(t, Z) - r * 36) * u;
    const hx = HANG.x, arm = (402 - 182) * HANG.s;   // von der Stange bis zu den Füßen
    const w = (pendel * Math.PI) / 180;
    const x = B.misch(STUBE.kip.x, hx - Math.sin(w) * arm, u), y = B.misch(STUBE.kip.y, STANGE + Math.cos(w) * arm, u);
    const p = B.kipferl.ruhe(t, x, y, s);
    B.kipferl.sprich(p, B.D.mund("K", t));
    p.hoch = B.misch(p.hoch, 0, u) + Math.sin(Math.PI * u) * 150;
    p.dx *= 1 - u; p.neig = B.misch(p.neig, pendel, u);
    p.blick = [0.8, -0.5];
    if (u > 0.5) p.schatten = 1166;
    if (u > 0) {
      p.sy = 1; p.sx = 1;
      // beide Hände an die Stange
      p.armL = [B.misch(p.armL[0], 8, u), B.misch(p.armL[1], 182, u)]; p.armR = [B.misch(p.armR[0], 472, u), B.misch(p.armR[1], 182, u)];
      p.armVorne = [false, false];
      // die Füße baumeln und schlenkern nach
      const nach = Math.sin(t * 2.6 - 0.9) * 26 * fahrt(t, Z) - ruck(t - 0.12, Z) * 70;
      p.fussL = [B.misch(170, 178 + nach, u), B.misch(399, 410 + Math.sin(t * 5.3) * 6, u), 0.5 * u];
      p.fussR = [B.misch(310, 304 + nach, u), B.misch(399, 414 - Math.sin(t * 5.3) * 6, u), -0.3 * u];
    }
    // erklärt und schaut zum Handy, beim Treffer freut es sich
    for (const x of Z.tipps) { const v = t - x.t; if (v > 0 && v < 0.5) { p.augen = "froh"; p.mund = { art: "breit", auf: 0.4 }; } }
    // beim Bremsen: Augen groß, dann lacht es
    const schreck = B.fenster(t, Z.bremse + 0.05, Z.bremse + 0.9, 0.12, 0.25);
    if (schreck > 0) { p.augen = "gross"; p.blink = 0; p.brauen = 12; p.mund = { art: "o", auf: 0.6 * schreck + B.D.mund("K", t).o * 0.4 }; p.blick = [1, -0.1]; }
    // das Türchen: schaut hin und staunt
    const tuer = B.auf(t, Z.tuer, 0.25);
    if (tuer > 0) { p.blick = [B.misch(p.blick[0], 1, tuer), B.misch(p.blick[1], -0.2, tuer)]; p.augen = "gross"; p.blink = 0; p.brauen = 12 * tuer; p.mund = { art: "offen", auf: 0.6 }; }
    return p;
  }

  function kekserl(t, Z) {
    const u = haengt(t, Z), r = ruck(t, Z), h = handyDa(t, Z), f = fahrt(t, Z);
    const p = B.kekserl.ruhe(t, B.misch(STUBE.kek.x, KEK.x, u), KEK.y, B.misch(STUBE.kek.s, KEK.s, u));
    p.hoch += Math.sin(Math.PI * u) * 60;
    // wird von der Fahrt geschaukelt
    p.neig += Math.sin(t * 2.6 - 0.4) * 3.5 * f * u + r * 15; p.dx += r * 26; p.hoch += Math.abs(Math.sin(t * 9.4)) * 3 * f;
    p.schal += r * 0.6; p.haubeSchief += r * 0.14; p.haube -= B.buckel(t, Z.bremse + 0.15, 0.5) * 18;
    // Luftgitarre: greift ins Leere, die Gitarre ist daheim
    const luft = B.fenster(t, Z.a + 0.75, Z.a + 1.55, 0.2, 0.15);
    if (luft > 0) {
      const schrumm = Math.sin(t * 21);
      p.armL = [B.misch(p.armL[0], 34, luft), B.misch(p.armL[1], 170, luft)]; p.armR = [B.misch(p.armR[0], 262, luft), B.misch(p.armR[1], 268 + schrumm * 30, luft)];
      p.armVorne = [false, luft > 0.4]; p.neig += -9 * luft + schrumm * 2 * luft; p.augen = "froh"; p.mund = { art: "breit", auf: 0.5 };
    }
    // wo ist sie? – schaut auf die leeren Hände, dann fällt ihm das Handy ein
    const leer = B.fenster(t, Z.a + 1.5, Z.lagen - 0.45, 0.1, 0.1);
    if (leer > 0) {
      p.augen = "gross"; p.blink = 0; p.blick = [0.3, 0.9]; p.brauen = { hoch: 10, schraeg: 0.9, bogen: 0.4 }; p.mund = { art: "o", auf: 0.3 };
      p.armL = [B.misch(p.armL[0], 70, leer), B.misch(p.armL[1], 240, leer)]; p.armR = [B.misch(p.armR[0], 350, leer), B.misch(p.armR[1], 240, leer)];
    }
    if (t > Z.lagen - 0.55 && h < 0.5) { p.augen = "froh"; p.mund = { art: "breit", auf: 0.6 }; }
    // hält sich am Kipferl fest und schaut aufs Handy
    const halt = B.auf(t, Z.a + 1.5, 0.35) * (1 - B.auf(t, Z.tuer + 0.25, 0.3));
    if (halt > 0 && leer <= 0) {
      const K = kipferl(t, Z), fuss = B.figur.punkt(B.kipferl.punkte(K).m, [K.fussR[0], K.fussR[1] - 8]);
      const eigen = B.figur.punkt(B.kekserl.punkte(p).m, p.armL);
      p.armL = { w: [B.misch(eigen[0], fuss[0], halt), B.misch(eigen[1], fuss[1], halt)] };
    }
    if (t > Z.lagen && t < Z.tuer - 0.3) {
      p.blick = [0.25, -0.95]; p.brauen = { hoch: 6, schraeg: 0.2, bogen: 0.9 }; p.mund = { art: "lach" };
      // denkt nach vor jedem Tipp, die Zunge zwischen den Lippen
      for (const [i, x] of Z.tipps.entries()) {
        const v = t - x.t;
        if (v > -0.75 && v < -0.1) { p.mund = { art: "o", auf: 0.12 }; p.lidL = 0.25; p.neig += (i - 1) * 4; }
        if (v > 0.02 && v < 0.6) { p.augen = "froh"; p.mund = { art: "offen", auf: 0.6 }; p.hoch += B.buckel(v, 0.02, 0.35) * 24; }
      }
    }
    // beim Bremsen unbeirrt: Augen zu und weiter
    if (t > Z.bremse && t < Z.tuer - 0.2) { p.augen = "froh"; p.mund = { art: "lach" }; p.brauen = { hoch: 10, schraeg: 0, bogen: 1 }; }
    const tuer = B.auf(t, Z.tuer, 0.25);
    if (tuer > 0) { p.augen = "gross"; p.blink = 0; p.blick = [B.misch(0, 1, tuer), -0.3]; p.brauen = { hoch: 12, schraeg: 0.3, bogen: 1 }; p.mund = { art: "o", auf: 0.45 }; p.armR = [352, 240]; }
    return p;
  }

  function figuren(t, Z) {
    const kip = kipferl(t, Z), kek = kekserl(t, Z);
    B.nachschwung(kek, kekserl(t - 0.07, Z), kekserl(t - 0.14, Z));
    return { kip, kek };
  }

  function stoesse(Z) {
    const s = [{ t: -20, x: 540, y: 1150, n: 40, b: 900, v: 10, boden: 1194 }];
    s.push({ t: Z.a + 0.25, x: STUBE.kip.x, y: 990, n: 12, b: 300, v: 110 });
    s.push({ t: Z.a + 1.45, x: HANG.x, y: 1050, n: 18, b: 220, v: 120 });
    for (let t = Z.a + 2.2; t < Z.bremse; t += 1.22) s.push({ t, x: HANG.x, y: 1060, n: 4, b: 160, v: 45 });
    s.push({ t: Z.bremse + 0.18, x: HANG.x + 70, y: 1020, n: 30, b: 160, v: 300 });
    return s;
  }

  function ort(g, t, Z, auf) {
    O().bahn(g, t, { weg: weg(t, Z), fahrt: fahrt(t, Z), ruck: ruck(t, Z), auf });
    O().haltestange(g, STANGE);
  }
  const auf = (t, Z) => B.weich((t - Z.tuer) / 0.55);
  // Kamera: am Ende fährt sie durchs Türchen ins Licht
  const insLicht = (t, Z) => B.weich((t - (Z.ende - 0.62)) / 0.58);

  function zeichne(g, { t, sz, bild, q }) {
    const Z = zeiten(q), A = ZG().zeiten(t - sz.start), h = handyDa(t, Z), z = insLicht(t, Z);
    let { kip, kek } = B.anschluss(t, sz, figuren(t, Z), 0.3);
    const sack = ZG().halten(kip, t, A, "gitarre");
    const mitte = [O().TUER.x + O().TUER.w * 0.62, O().TUER.y + O().TUER.h * 0.42];
    g.save();
    if (z > 0) { const k = 1 + z * z * 6; g.translate(B.misch(mitte[0], B.W / 2, z), B.misch(mitte[1], B.H / 2, z)); g.scale(k, k); g.translate(-mitte[0], -mitte[1]); }
    ZG().blende(g, t, A.u, () => B.szenen[10].ende(g, t), () => ort(g, t, Z, auf(t, Z)));

    // Handy mit dem Lagentrainer
    let m = null;
    if (h > 0.02) {
      const gross = H().fahrt(t, [[0, HANDY], [Z.tipps[0].t - 0.95, { ...HANDY, qy: 206 }, 0.6]]);
      const klein = { x: 560, y: 930, w: 84, h: 156, rand: 6, r: 14, qx: 0, qy: 0, qw: 390 };
      const K = h >= 0.999 ? gross : H().misch(klein, gross, B.weich(h));
      // beim Bremsen kippt auch das Handy nach vorn
      const r = ruck(t, Z);
      g.save(); g.translate(B.W / 2 + r * 26, 430); g.rotate(r * 0.045); g.translate(-B.W / 2, -430);
      m = H().zeichne(g, bild, K, {
        innen: (g, m) => {
          const f = q.stelle("frage", t), l = B.fenster(t, Z.lagen + 0.2, Z.lagen + 1.35, 0.3) * 0.7;
          if (f && l > 0) H().lichtkegel(g, m, [m.rect(f)], l);
          const gef = q.stelle("gefunden", t), u = t - Z.tipps[2].t - 0.1;
          if (gef && u > 0 && u < 1.2) { const [x, y] = m.punkt(gef.x, gef.y + 6); for (let i = 0; i < 4; i++) B.beiwerk.funke(g, x + i * 90 - 6, y + (i % 2 ? 26 : -6), 30 * B.buckel(u, i * 0.1, 0.7), "#f2b92c"); }
        },
      });
      g.restore();
    }
    B.beiwerk.zucker(g, t, stoesse(Z));

    if (!sack || A.sackWeg > 0.5) ZG().sackZeichnen(g, t, sack);
    const tippt = h > 0.9 && t > Z.tipps[0].t - 0.72 && t < Z.tipps[2].t + 0.55;
    const Pk = B.kipferl.zeichne(g, kip);
    // das hängende Kipferl: seine Zipfel sind hinter der Stange eingehakt, die Hände greifen darüber
    if (haengt(t, Z) > 0.95) {
      O().haltestange(g, STANGE);
      for (const hand of [Pk.handL, Pk.handR]) B.figur.hand(g, hand, 19 * kip.s, -Math.PI / 2, "#e0ad68", "#a9703a");
    }
    // das Kekserl greift mit der linken Hand zum Kipferl, mit der rechten tippt es
    const Pe = B.kekserl.zeichne(g, { ...kek, ohneArmR: tippt });
    if (sack && A.sackWeg <= 0.5) {
      ZG().sackZeichnen(g, t, sack);
      for (const hand of [Pk.handL, Pk.handR]) B.figur.hand(g, hand, 19 * kip.s, -0.4, "#e0ad68", "#a9703a");
    }
    // Luftgitarre: nur gestrichelt, wo sie wäre – dann ein Fragezeichen: sie ist daheim
    const luft = B.fenster(t, Z.a + 0.85, Z.a + 1.75, 0.15, 0.2);
    if (luft > 0) {
      const [x, y] = B.figur.punkt(Pe.m, [236, 296]);
      g.save(); g.globalAlpha = luft * (1 - B.auf(t, Z.a + 1.5, 0.25)); g.setLineDash([14, 15]); g.lineCap = "round"; g.strokeStyle = "#4f4336"; g.lineWidth = 7;
      g.translate(x, y); g.rotate(-1.28); g.beginPath(); g.ellipse(0, 34, 56, 46, 0, 0, 2 * Math.PI); g.ellipse(0, -32, 36, 32, 0, 0, 2 * Math.PI); g.fillStyle = "rgba(255,250,240,.55)"; g.fill(); g.beginPath(); g.ellipse(0, 34, 56, 46, 0, 0, 2 * Math.PI); g.ellipse(0, -32, 36, 32, 0, 0, 2 * Math.PI); g.moveTo(-9, -62); g.lineTo(-9, -168); g.moveTo(9, -62); g.lineTo(9, -168); g.stroke();
      g.restore();
      if (t > Z.a + 1.55) { g.fillStyle = B.TINTE; g.strokeStyle = "#fffaf0"; g.lineWidth = 12; g.lineJoin = "round"; g.font = B.schrift(96, 800); g.textAlign = "center"; g.globalAlpha = luft; g.strokeText("?", Pe.oben[0] + 140, Pe.oben[1] + 40); g.fillText("?", Pe.oben[0] + 140, Pe.oben[1] + 40); g.globalAlpha = 1; }
    }
    if (m && tippt) {
      const T = Z.tipps;
      let i = 0; while (i < 2 && t > T[i].t + 0.14) i++;
      let ziel = m.punkt(T[i].x, T[i].y), lift = 0;
      if (i > 0) { const von = T[i - 1].t + 0.16, v = B.weich((t - von) / Math.max(0.15, T[i].t - von - 0.1)), a = m.punkt(T[i - 1].x, T[i - 1].y); ziel = [B.misch(a[0], ziel[0], v), B.misch(a[1], ziel[1], v)]; lift = Math.sin(Math.PI * v) * 60; }
      const hin = t < T[0].t ? B.weich((t - T[0].t + 0.72) / 0.64) : 1 - B.weich((t - T[2].t - 0.16) / 0.39);
      const druck = T.reduce((a, x) => Math.max(a, B.fenster(t - x.t, -0.09, 0.14, 0.09)), 0);
      for (const x of T) { const v = t - x.t; if (v > 0 && v < 0.45) { const c = m.punkt(x.x, x.y); g.strokeStyle = `rgba(168,91,23,${0.85 * (1 - v / 0.45)})`; g.lineWidth = 9; g.beginPath(); g.arc(c[0], c[1], 30 + v * 190, 0, 2 * Math.PI); g.stroke(); } }
      const sch = Pe.schulterR, ruhe = [sch[0] + 30, sch[1] + 10];
      B.beiwerk.zeigefinger(g, B.misch(ruhe[0], ziel[0] + 4, hin), B.misch(ruhe[1], ziel[1] + 4, hin) - Math.sin(Math.PI * hin) * 46 - lift, hin, druck, sch);
    }
    // Fahrtwind beim Bremsen
    const br = B.fenster(t, Z.bremse, Z.bremse + 0.9, 0.1, 0.3);
    if (br > 0) {
      g.strokeStyle = `rgba(108,93,76,${br})`; g.lineWidth = 9; g.lineCap = "round";
      for (const [x, y] of [[40, 930], [70, 1040], [330, 920], [320, 1100], [640, 940], [660, 1060]]) { g.beginPath(); g.moveTo(x - 60 * br, y); g.lineTo(x + 20, y); g.stroke(); }
    }
    g.restore();
    // ins Licht
    if (z > 0.35) { g.globalAlpha = B.weich((z - 0.35) / 0.65); g.fillStyle = "#fff6d8"; g.fillRect(0, 0, B.W, B.H); g.globalAlpha = 1; }
    if (z < 0.5) ZG().marke(g, t, "gitarre", A);
    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  B.szenen[11] = { zeichne, figuren: (t, q) => figuren(t, zeiten(q)), stoesse: () => [] };
})();
