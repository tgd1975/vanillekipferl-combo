// Szene 1 „Lawine“: Das Kekserl sitzt am Sofa, tippt, eine Kachel ploppt heraus, noch eine, dann alle. Stille, die
// Quaste zittert, das Kipferl hebt eine Kachel wie einen Kanaldeckel. Szene 2 zeichnet damit noch das Wegpusten.
"use strict";
(() => {
  const FENSTER = [150, 170, 780, 500];
  const KEK = { x: 660, y: 1075, s: 0.95 }, KIP = { x: 300, y: 872, s: 0.95 };
  const HANDY = [746, 968];                       // woher die Dinge kommen
  const DECKEL = { x: 600, y: 812, b: 180, h: 112 };   // Drehpunkt rechts, die Kachel als Kanaldeckel

  function zeiten(q) {
    const t = B.t1.ereignis(q.sz, "plopp", 0, q.sz.start + 2.4);
    const ke = B.t1.zeile(q, "KE", 0, q.sz.start + 7), k = B.t1.zeile(q, "K", 0, q.sz.start + 9.6);
    const l = (q.sz.ereignisse || []).find((e) => e.art === "klappern");
    const p2 = B.t1.ereignis(q.sz, "plopp", 1, t + 1.6), los = l?.t ?? t + 2;
    return { ab: q.sz.start, ende: q.sz.ende, p: t, p2, los, lawine: Math.max(1.2, (l?.dauer ?? 2.45) - 0.6), ke: ke.t, keD: ke.dauer, k: k.t, kD: k.dauer };
  }

  function kekserl(t, Z) {
    const p = B.kekserl.ruhe(t, KEK.x, KEK.y, KEK.s);
    p.kopfhoerer = false; p.telefon = "R"; p.armR = [304, 268]; p.armVorne = [false, true];
    // zufrieden: schaut aufs Handy, die Beine baumeln, wippt zur Gitarre
    const ruhig = 1 - B.auf(t, Z.p + 0.3, 0.3);
    const wippe = Math.sin((2 * Math.PI * t) / 1.2);
    p.fussL = [168 + Math.sin(t * 4.2) * 13 * ruhig, 383 - Math.max(0, Math.sin(t * 4.2)) * 9 * ruhig, 0];
    p.fussR = [252 + Math.sin(t * 4.2 + 2.2) * 13 * ruhig, 383 - Math.max(0, Math.sin(t * 4.2 + 2.2)) * 9 * ruhig, 0];
    p.neig += wippe * 2.5 * ruhig; p.sy *= 1 + Math.abs(wippe) * 0.012 * ruhig;
    p.blick = [0.75, 0.45]; p.mund = { art: "lach" };
    // Tipp mit dem Daumen: das Handy kippt ihm entgegen, er schaut genau hin (ein Arm quer übers Gesicht stört)
    const tipp = B.fenster(t, Z.p - 0.55, Z.p + 0.22, 0.35, 0.25);
    if (tipp > 0) {
      const druck = B.buckel(t, Z.p - 0.22, 0.18);
      p.armR = [p.armR[0] - 6 * tipp, p.armR[1] - 14 * tipp + druck * 18];
      p.blick = [1, 0.55]; p.neig += 6 * tipp + druck * 3; p.mund = { art: "offen", auf: 0.3 };
    }
    // die Kachel im Schoß: neugierig
    const neugier = B.fenster(t, Z.p + 0.45, Z.p2, 0.3, 0.15);
    if (t > Z.p && t < Z.p + 0.45) { p.blick = [0.2, -0.7 + B.auf(t, Z.p + 0.1, 0.3) * 1.6]; p.augen = "gross"; p.brauen = { hoch: 10, schraeg: 0, bogen: 1 }; p.mund = { art: "o", auf: 0.1 }; }
    if (neugier > 0) {
      const auf = t > Z.p + 1.15;
      p.augen = "gross"; p.blick = auf ? [0.05, -0.1] : [0.05, 1]; p.brauen = { hoch: 14 * neugier, schraeg: auf ? 0.4 : 0, bogen: 1 };
      p.mund = { art: "o", auf: auf ? 0.25 : 0.1 }; p.neig += (auf ? 3 : 9) * neugier; p.sy *= 1 - 0.035 * neugier; p.dx -= 6 * neugier;
      if (t > Z.p + 0.95 && t < Z.p + 1.12) p.blink = 1;
    }
    // noch eine – und dann alle
    const noch = B.fenster(t, Z.p2, Z.los + 0.05, 0.12, 0.1);
    if (noch > 0) { p.blick = [-0.9, 0.6]; p.augen = "gross"; p.neig -= 7 * noch; p.brauen = { hoch: 16 * noch, schraeg: 0.3, bogen: 1 }; p.mund = { art: "o", auf: 0.4 }; }
    const alle = B.auf(t, Z.los - 0.02, 0.3);
    if (alle > 0) {
      const z = Math.sin(t * 23);
      p.augen = "gross"; p.blink = 0; p.brauen = { hoch: 20, schraeg: 0.6, bogen: 1 }; p.mund = { art: "o", auf: 0.85 }; p.blick = [0.1 * z, -0.2];
      p.neig -= 8 * alle; p.sy *= 1 + 0.04 * alle * Math.sin(t * 17);
      p.armL = [B.misch(p.armL[0], 40 + z * 16, alle), B.misch(p.armL[1], 100 - z * 24, alle)];
      p.armR = [B.misch(p.armR[0], 380 - z * 16, alle), B.misch(p.armR[1], 100 + z * 24, alle)];
      p.fussL = [B.misch(p.fussL[0], 120, alle), B.misch(p.fussL[1], 350 + z * 14, alle), -0.5 * alle]; p.fussR = [B.misch(p.fussR[0], 306, alle), B.misch(p.fussR[1], 350 - z * 14, alle), 0.5 * alle];
      if (alle > 0.3) p.telefon = null;
    }
    return p;
  }

  // wie weit der Deckel offen ist
  const offen = (t, Z) => B.bahn(t, [[Z.k - 0.5, 0], [Z.k - 0.18, 0.72, "schwupp"], [Z.k + 0.1, 0.66]]);
  const deckelEnde = (w) => [DECKEL.x - DECKEL.b * Math.cos(w), DECKEL.y - DECKEL.b * Math.sin(w)];

  function kipferl(t, Z) {
    const p = B.kipferl.ruhe(t, KIP.x, KIP.y, KIP.s);
    p.y = B.bahn(t, [[Z.k - 0.85, 1210], [Z.k - 0.45, KIP.y - 27, "aus"], [Z.k - 0.2, KIP.y + 7], [Z.k - 0.02, KIP.y]]);
    B.kipferl.sprich(p, B.D.mund("K", t));
    const w = offen(t, Z) * 0.95, ende = deckelEnde(w);
    p.armR = B.t1.welt(ende[0] + 4, ende[1] - 4); p.armVorne = [true, true]; p.bogenR = 1;
    // schaut hinein, winkt, schaut wieder hinein, zeigt drei
    p.blick = [0.9, 0.75]; p.brauen = 4; p.neig += 8;
    const winkt = B.fenster(t, Z.k + 0.05, Z.k + 1.55, 0.3, 0.3);
    if (winkt > 0) { p.blick = [B.misch(0.9, 0.15, winkt), B.misch(0.75, 0, winkt)]; p.neig -= 12 * winkt; p.armL = [B.misch(p.armL[0], -2 + Math.sin(t * 13) * 34, winkt), B.misch(p.armL[1], 96 + Math.abs(Math.cos(t * 13)) * 14, winkt)]; }
    const sorge = B.fenster(t, Z.k + 1.75, Z.k + 2.9, 0.3, 0.25);
    if (sorge > 0) { p.augen = "froh"; p.neig -= 5 * sorge; }
    const drei = dreiAb(t, Z);
    if (drei > 0) { p.armL = [B.misch(p.armL[0], -6, drei), B.misch(p.armL[1], 108, drei)]; p.blick = [0.3, 0.1]; p.neig -= 10 * drei; }
    return p;
  }

  const dreiAb = (t, Z) => B.auf(t, Z.k + Z.kD * 0.74, 0.3) * (1 - B.auf(t, Z.ende - 0.4, 0.33));   // Hand vor dem Schnitt wieder unten
  const stoesse = (Z) => [
    { t: Z.los + 0.45, x: 420, y: 1140, n: 24, b: 300, v: 150 }, { t: Z.los + 0.9, x: 860, y: 1130, n: 24, b: 300, v: 160 }, { t: Z.los + 1.6, x: 640, y: 1100, n: 30, b: 620, v: 170 },
    { t: Z.k - 0.55, x: 310, y: 640, n: 30, b: 220, v: 150, boden: 880 },
    { t: Z.k - 0.3, x: 655, y: 600, n: 46, b: 150, v: 25, boden: 744 },
  ];

  // die Quaste, die als Einziges herausschaut
  function quaste(g, t, Z) {
    const da = B.auf(t, Z.los + 1.2, 0.3);
    if (da <= 0) return;
    const zittert = B.fenster(t, Z.ke - 0.3, Z.k - 0.8, 0.1, 0.25) * (0.45 + 0.55 * Math.abs(Math.sin(t * 2.4)));
    const huepf = B.buckel(t, Z.k + 0.35, 0.3);
    const x = 656 + Math.sin(t * 57) * 7 * zittert, y = 744 - 16 * da - huepf * 18 + Math.cos(t * 49) * 3 * zittert;
    g.save(); g.translate(x, y + 26); g.rotate(Math.sin(t * 43) * 0.14 * zittert);
    B.fuelle(g, "M-48 16 Q-30 -26 0 -24 Q30 -26 48 16 Z", "#7b3f61", "#5e2c49", 4);
    B.kreis(g, 0, -34, 27, "#f2e6d5", "#cdb99e", 3);
    for (let i = 0; i < 9; i++) B.kreis(g, Math.cos(i * 0.7) * 14, -34 + Math.sin(i * 0.7) * 14, 4, "#e6d6bd");
    g.restore();
    if (zittert > 0.3) {
      g.strokeStyle = `rgba(43,33,24,${0.7 * zittert})`; g.lineWidth = 6; g.lineCap = "round";
      for (const s of [-1, 1]) for (const i of [0, 1]) { g.beginPath(); g.arc(x, y - 8, 44 + i * 15, s > 0 ? -0.6 : Math.PI - 0.1, s > 0 ? 0.1 : Math.PI + 0.6); g.stroke(); }
    }
  }

  function deckel(g, t, Z, Pk) {
    if (t < Z.k - 0.55) return;
    const w = offen(t, Z) * 0.95;
    // das Loch darunter: dunkel, darin die Augen des Kekserls
    const loch = B.auf(t, Z.k - 0.45, 0.2);
    g.save(); g.globalAlpha = loch;
    g.fillStyle = "#241811"; g.beginPath(); g.ellipse(DECKEL.x - 104, DECKEL.y + 10, 90, 44, -0.08, 0, 2 * Math.PI); g.fill();
    const zu = B.figur.blinzeln(t * 1.4, 11);
    for (const dx of [-138, -88]) {
      if (zu > 0.6) { g.strokeStyle = "#fff"; g.lineWidth = 5; g.beginPath(); g.arc(DECKEL.x + dx, DECKEL.y + 6, 13, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); continue; }
      B.kreis(g, DECKEL.x + dx, DECKEL.y + 6, 15, "#fff"); B.kreis(g, DECKEL.x + dx - 6, DECKEL.y + 1, 7, B.TINTE);
    }
    g.restore();
    const c = B.kacheln.sprite("kachel", 3);
    g.save(); g.translate(DECKEL.x, DECKEL.y); g.rotate(w);
    g.shadowColor = "rgba(30,15,5,.45)"; g.shadowBlur = 16; g.shadowOffsetY = 10;
    g.drawImage(c, -DECKEL.b - 4, -DECKEL.h / 2 - 4, DECKEL.b + 8, DECKEL.h + 8);
    g.restore();
    const e = deckelEnde(w);
    B.figur.hand(g, [e[0] + 6, e[1]], 24, 0.5, "#e0ad68", "#a9703a");
  }

  const figuren = (t, q) => { const Z = zeiten(q), kek = kekserl(t, Z); B.nachschwung(kek, kekserl(t - 0.07, Z), kekserl(t - 0.14, Z)); return { kip: kipferl(t, Z), kek }; };

  // o.weg: ab diesem Zeitpunkt fliegt der Haufen davon; o.kip: andere Haltung für das Kipferl
  function bild(g, t, q, o = {}) {
    const Z = zeiten(q), { kek, kip } = figuren(t, q);
    B.stube.zeichne(g, t, { fenster: FENSTER, eis: 0.55 });
    B.requisiten.eisTitel(g, t, FENSTER, B.klemm((t - Z.ab - 0.9) / 1.15));
    B.requisiten.sofaHinten(g, KEK.x, 1050, 640); B.requisiten.sofaVorn(g, KEK.x, 1050, 640);
    const Pe = B.kekserl.zeichne(g, kek);
    // der Daumen auf dem Glas
    const daumen = B.fenster(t, Z.p - 0.45, Z.p + 0.12, 0.2, 0.15);
    if (daumen > 0) {
      const druck = B.buckel(t, Z.p - 0.22, 0.18), h = Pe.handR;
      g.save(); g.lineCap = "round"; g.globalAlpha = daumen;
      for (const [breit, farbe] of [[19, "#b98144"], [12, "#f0cf96"]]) { g.strokeStyle = farbe; g.lineWidth = breit; g.beginPath(); g.moveTo(h[0] + 4, h[1] + 2); g.quadraticCurveTo(h[0] - 14, h[1] - 6, h[0] - 14 + druck * 3, h[1] - 34 + druck * 8); g.stroke(); }
      g.restore();
    }
    let Pk = null;
    const da = t > Z.k - 0.85;
    const vorHaufen = o.kipVorn ? null : da;
    if (vorHaufen) Pk = B.kipferl.zeichne(g, o.kip || kip);
    // der Schoß-Kachel folgt das Kekserl mit den Augen; alles fällt aus dem Handy
    const u = t - Z.p;
    if (o.weg != null && t >= o.weg) B.kacheln.weg(g, t, o.weg);
    else B.kacheln.haufen(g, u, HANDY, { zweite: Z.p2 - Z.p, los: Z.los - Z.p, dauer: Z.lawine });
    if (u > -0.02 && u < 0.45) {   // Plopp
      const k = B.klemm(u / 0.45);
      g.strokeStyle = `rgba(168,91,23,${1 - k})`; g.lineWidth = 9; g.beginPath(); g.arc(HANDY[0], HANDY[1], 24 + k * 90, 0, 2 * Math.PI); g.stroke();
      for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.1 + i * 0.13), r = 50 + k * 80; B.beiwerk.funke(g, HANDY[0] + Math.cos(a) * r, HANDY[1] + Math.sin(a) * r, 17 * (1 - k), "#f2b92c"); }
    }
    if (o.weg == null || t < o.weg) { deckel(g, t, Z); quaste(g, t, Z); }
    B.beiwerk.zucker(g, t, stoesse(Z));
    B.requisiten.blase(g, ["Ich wollte doch nur", "Stille Nacht singen!"], 640, 556, [668, 690], B.federn(t - Z.ke, 2.4, 9) * (1 - B.auf(t, Z.k - 0.75, 0.2)), 1, { dumpf: true });
    if (o.kipVorn && o.kip) Pk = B.kipferl.zeichne(g, o.kip);
    const drei = dreiAb(t, Z);
    if (drei > 0 && Pk && o.weg == null) B.requisiten.finger(g, Pk.handL[0], Pk.handL[1] - 4, 3 * drei, 1.5);
    return { Z, Pk };
  }

  function zeichne(g, { t, sz, q }) {
    bild(g, t, q);
    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  B.szenen[1] = { zeichne, figuren, bild, zeiten };
})();
