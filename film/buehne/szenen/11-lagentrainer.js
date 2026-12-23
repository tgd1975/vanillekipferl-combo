// Szene 11 „Lagentrainer“: Zuckerguss-🎸, die Straßenbahn am Abend – das Kipferl hängt an der Haltestange, das Kekserl
// hält sich an ihm fest und tippt drei A. Die Bahn bremst, es tippt unbeirrt weiter; dann geht das Türchen 24 auf.
"use strict";
(() => {
  const H = () => B.handy, O = () => B.orte, ZG = () => B.zuckerguss;
  const STUBE = { kip: { x: 330, y: 1168, s: 1.0 }, kek: { x: 800, y: 1168, s: 1.05 } };
  const STANGE = 846;
  const HANG = { x: 162, s: 0.62 }, KEK = { x: 370, y: 1168, s: 0.84 };
  const GRIFF = 220;   // so weit neben der Mitte greifen die Hände an die Stange (Figurmaß)
  // durch die Tür ins Licht: wohin die beiden hüpfen
  const DURCH = { kip: { x: 604, y: 1046, s: 0.32 }, kek: { x: 494, y: 1042, s: 0.36 } };
  const hinein = (t, Z) => B.weich((t - Z.tuer - 0.1) / 0.66);
  // tief und rechts: so steht das Kekserl daneben und hüpft zu jeder Saite hinauf, der Arm bleibt kurz
  const HANDY = { x: 470, y: 455, w: 590, h: 721, rand: 16, r: 44, qx: 0, qy: 178, qw: 390 };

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

  // Hüpfen zu den Tipps: wo das Kekserl für jeden steht (neben dem Ziel)
  function huepft(t, Z) {
    const m = H().masse(HANDY), T = Z.tipps;
    const orte = T.map((tp) => { const [zx, zy] = m.punkt(tp.x, tp.y); return [B.klemm(zx - 280, KEK.x, KEK.x + 80), Math.min(KEK.y, zy + 140)]; });
    const stationen = [[KEK.x, KEK.y], ...orte, [KEK.x, KEK.y]], ab = [T[0].t - 0.45, ...T.slice(1).map((tp, i) => Math.max(T[i].t + 0.18, tp.t - 0.45)), T.at(-1).t + 0.3];
    let px = KEK.x, py = KEK.y, bogen = 0;
    for (let i = 0; i < ab.length; i++) {
      const dauer = i < T.length ? Math.max(0.2, Math.min(0.34, T[i].t - ab[i] - 0.05)) : 0.4, u = B.klemm((t - ab[i]) / dauer);
      px = B.misch(px, stationen[i + 1][0], B.weich(u)); py = B.misch(py, stationen[i + 1][1], B.weich(u)); bogen += Math.sin(Math.PI * u) * 70;
    }
    return { dx: px - KEK.x, hoch: KEK.y - py + bogen };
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
    // der Aufhängepunkt sind die Hände an der Stange; darunter pendelt es, beim Bremsen weit nach vorn
    const s = B.misch(STUBE.kip.s, HANG.s, u);
    const pendel = (Math.sin(t * 2.6) * 7 * fahrt(t, Z) + Math.sin(t * 9.4) * 1.2 * fahrt(t, Z) - r * 50) * u;
    const hx = HANG.x, lang = (402 - 10) * HANG.s;   // von der Stange bis zum Fußpunkt
    const w = (pendel * Math.PI) / 180;
    const x = B.misch(STUBE.kip.x, hx - Math.sin(w) * lang, u), y = B.misch(STUBE.kip.y, STANGE + Math.cos(w) * lang, u);
    const p = B.kipferl.ruhe(t, x, y, s);
    B.kipferl.sprich(p, B.D.mund("K", t));
    p.hoch = B.misch(p.hoch, 0, u) + Math.sin(Math.PI * u) * 110;
    p.dx *= 1 - u; p.neig = B.misch(p.neig, pendel, u);
    p.blick = [0.8, -0.5];
    if (u > 0.5) p.schatten = 1166;
    if (u > 0) {
      p.sy = 1; p.sx = 1;
      p.armVorne = [false, false];
      // die Füße baumeln und schlenkern nach
      const nach = Math.sin(t * 2.6 - 0.9) * 30 * fahrt(t, Z) - ruck(t - 0.12, Z) * 70;
      p.fussL = [B.misch(170, 180 + nach, u), B.misch(399, 410 + Math.sin(t * 5.3) * 8, u), 0.6 * u];
      p.fussR = [B.misch(310, 302 + nach, u), B.misch(399, 414 - Math.sin(t * 5.3) * 8, u), -0.4 * u];
      // beide Hände fest an der Stange, egal wie es schwingt
      const m = B.kipferl.punkte(p).m;
      for (const [arm, seite] of [["armL", -1], ["armR", 1]]) { const frei = B.figur.punkt(m, p[arm]); p[arm] = { w: [B.misch(frei[0], hx + seite * GRIFF * HANG.s, u), B.misch(frei[1], STANGE, u)] }; }
    }
    // erklärt und schaut zum Handy, beim Treffer freut es sich
    for (const x of Z.tipps) { const v = t - x.t; if (v > 0 && v < 0.5) { p.augen = "froh"; p.mund = { art: "breit", auf: 0.4 }; } }
    // beim Bremsen: Augen groß, dann lacht es
    const schreck = B.fenster(t, Z.bremse + 0.05, Z.bremse + 0.9, 0.12, 0.25);
    if (schreck > 0) { p.augen = "gross"; p.blink = 0; p.brauen = 12; p.mund = { art: "o", auf: 0.6 * schreck + B.D.mund("K", t).o * 0.4 }; p.blick = [1, -0.1]; }
    // das Türchen: schaut hin und staunt
    const tuer = B.auf(t, Z.tuer, 0.25);
    if (tuer > 0) { p.blick = [B.misch(p.blick[0], 1, tuer), B.misch(p.blick[1], -0.2, tuer)]; p.augen = "gross"; p.blink = 0; p.brauen = 12 * tuer; p.mund = { art: "offen", auf: 0.6 }; }
    // lässt los und schwingt sich durch die Tür
    const e = hinein(t, Z);
    if (e > 0) {
      const alt = B.kipferl.punkte(p).m, vorher = ["armL", "armR"].map((arm) => p[arm].w || B.figur.punkt(alt, p[arm]));
      p.x = B.misch(p.x, DURCH.kip.x, e); p.y = B.misch(p.y, DURCH.kip.y, e) - Math.sin(Math.PI * e) * 190; p.s = B.misch(p.s, DURCH.kip.s, e); p.neig *= 1 - e;
      p.schatten = B.misch(1166, DURCH.kip.y, e); p.augen = "froh"; p.mund = { art: "breit", auf: 0.6 };
      const neu = B.kipferl.punkte(p).m, los = B.weich(e * 3);
      for (const [i, arm] of ["armL", "armR"].entries()) { const zu = B.figur.punkt(neu, i ? [466, 110] : [14, 110]); p[arm] = { w: [B.misch(vorher[i][0], zu[0], los), B.misch(vorher[i][1], zu[1], los)] }; }
    }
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
    const sprung = huepft(t, Z);
    // die ganze Figur springt (Füße mit), der Schatten bleibt am Boden
    p.x += sprung.dx; p.y -= sprung.hoch; if (sprung.hoch > 0) p.schatten = KEK.y;
    // hält sich am Kipferl fest und schaut aufs Handy
    const halt = B.auf(t, Z.a + 1.5, 0.35) * (1 - B.auf(t, Z.tuer - 0.1, 0.2));
    if (halt > 0 && leer <= 0) {
      // unten an seinem Fuß, beim Hüpfen an seiner Hand an der Stange
      const K = kipferl(t, Z), bein = B.figur.punkt(B.kipferl.punkte(K).m, [K.fussR[0], K.fussR[1] - 8]);
      const oben = B.klemm((sprung.hoch - 40) / 200), hand = [HANG.x + GRIFF * HANG.s, STANGE];
      const fuss = [B.misch(bein[0], hand[0], oben), B.misch(bein[1], hand[1], oben)];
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
    // hüpft durch die Tür
    const e = hinein(t, Z);
    if (e > 0) {
      p.x = B.misch(p.x, DURCH.kek.x, e); p.y = B.misch(p.y, DURCH.kek.y, e) - Math.sin(Math.PI * e) * 150; p.s = B.misch(p.s, DURCH.kek.s, e); p.hoch *= 1 - e; p.dx *= 1 - e; p.neig = B.misch(p.neig, 6, e);
      p.augen = "froh"; p.mund = { art: "breit", auf: 0.7 }; p.armL = [44, 110]; p.armR = [376, 110]; p.armVorne = [false, false];
    }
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
  // die zwei gehen im Licht hinter der Tür auf
  function lichtschein(g, a) {
    const x = (DURCH.kip.x + DURCH.kek.x) / 2, y = DURCH.kek.y - 60, v = g.createRadialGradient(x, y, 0, x, y, 210);
    v.addColorStop(0, `rgba(255,246,216,${a})`); v.addColorStop(0.55, `rgba(255,246,216,${a})`); v.addColorStop(1, "rgba(255,246,216,0)");
    const T = O().TUER;   // nur in der Türöffnung
    g.save(); g.beginPath(); g.rect(T.x, T.y, T.w, T.h); g.clip(); g.fillStyle = v; g.fillRect(x - 210, y - 210, 420, 420); g.restore();
  }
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
      const gross = HANDY;
      const klein = { x: 500, y: 930, w: 84, h: 156, rand: 6, r: 14, qx: 0, qy: 0, qw: 390 };
      const K = h >= 0.999 ? gross : H().misch(klein, gross, B.weich(h));
      // beim Bremsen kippt auch das Handy nach vorn
      const r = ruck(t, Z);
      g.save(); g.translate(B.W / 2 + r * 26, 430); g.rotate(r * 0.045); g.translate(-B.W / 2, -430);
      m = H().zeichne(g, bild, K, {
        sauber: 30,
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

    // Fahrtwind beim Bremsen, hinter den zweien: kein Strich über einem Gesicht
    const br = B.fenster(t, Z.bremse, Z.bremse + 0.9, 0.1, 0.3);
    if (br > 0) {
      g.strokeStyle = `rgba(108,93,76,${br})`; g.lineWidth = 9; g.lineCap = "round";
      for (const [x, y] of [[60, 930], [70, 1040], [300, 1130], [330, 940]]) { g.beginPath(); g.moveTo(x - 60 * br, y); g.lineTo(x + 20, y); g.stroke(); }
    }
    if (!sack || A.sackWeg > 0.5) ZG().sackZeichnen(g, t, sack);
    const F = h > 0.9 ? B.beiwerk.tippen(t, Z.tipps, Z.tipps.map((x) => H().masse(HANDY).punkt(x.x, x.y))) : null;
    const tippt = !!F;
    const drin = hinein(t, Z);
    const Pk = drin < 1 ? B.kipferl.zeichne(g, kip) : B.kipferl.punkte(kip);
    // das hängende Kipferl greift mit beiden Händen über die Stange
    if (haengt(t, Z) > 0.95 && t < Z.tuer + 0.1) for (const hand of [Pk.handL, Pk.handR]) B.figur.hand(g, hand, 21 * kip.s, -Math.PI / 2, "#e0ad68", "#a9703a");
    // das Kekserl greift mit der linken Hand zum Kipferl, mit der rechten tippt es
    const Pe = drin < 1 ? B.kekserl.zeichne(g, { ...kek, ohneArmR: tippt }) : B.kekserl.punkte(kek);
    if (drin > 0.55) lichtschein(g, B.weich((drin - 0.55) / 0.45));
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
    if (m) {
      for (const x of Z.tipps) { const v = t - x.t; if (v > 0 && v < 0.45) { const c = m.punkt(x.x, x.y); g.strokeStyle = `rgba(168,91,23,${0.85 * (1 - v / 0.45)})`; g.lineWidth = 9; g.beginPath(); g.arc(c[0], c[1], 30 + v * 190, 0, 2 * Math.PI); g.stroke(); } }
      if (F) {
        const sch = Pe.schulterR, ruhe = [sch[0] + 30, sch[1] + 10];
        B.beiwerk.zeigefinger(g, B.misch(ruhe[0], F.x + 4, F.hin), B.misch(ruhe[1], F.y + 4, F.hin) - Math.sin(Math.PI * F.hin) * 36, F.hin, F.druck, sch);
      }
    }
    g.restore();
    // ins Licht
    if (z > 0.35) { g.globalAlpha = B.weich((z - 0.35) / 0.65); g.fillStyle = "#fff6d8"; g.fillRect(0, 0, B.W, B.H); g.globalAlpha = 1; }
    if (z < 0.5) ZG().marke(g, t, "gitarre", A);
    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  B.szenen[11] = { zeichne, figuren: (t, q) => figuren(t, zeiten(q)), stoesse: () => [] };
})();
