// Szene 10 „Notenlesetrainer“: Zuckerguss-👀, die Noten krabbeln wie Ameisen; dann die Notenbahn – das Kipferl läuft auf
// der Notenzeile mit, das Kekserl tippt G, A, G, E – und beide merken, was das war.
"use strict";
(() => {
  const H = () => B.handy, O = () => B.orte, ZG = () => B.zuckerguss;
  const KIP = { x: 330, y: 1168, s: 1.0 }, KEK = { x: 800, y: 1168, s: 1.05 }, KEKS = { x: 900, y: 1168, s: 0.85 };
  const NAH = { x: 70, y: 126, w: 940, h: 790, rand: 16, r: 40, qx: 0, qy: 80, qw: 390 };
  const TASTEN = { C: 41, D: 92, E: 143, F: 195, G: 246, A: 298, H: 349 };
  const STEG = [150, 181];   // wo das Kipferl in der Bahn läuft: auf der obersten Notenlinie (CSS)

  function zeiten(q) {
    const a = q.sz.start, ende = q.sz.ende;
    const bahn = (q.sz.ansichten || []).find((x) => x.id === "bahn")?.ab ?? q.seit("bahn") ?? a + 2;
    let tipps = [...(q.sz.tipps || [])].sort((x, y) => x.t - y.t).slice(0, 4);
    if (tipps.length < 4) {
      const toene = (q.sz.ereignisse || []).filter((e) => e.art === "ton").map((e) => e.t);
      tipps = (toene.length >= 4 ? toene.slice(0, 4) : [a + 4, a + 7, a + 8.1, a + 9]).map((t) => ({ t }));
    }
    tipps = tipps.map((x, i) => {
      const name = /[CDEFGAH]$/.exec(x.ziel || "")?.[0] || "GAGE"[i];
      return { t: x.t, name, x: x.x ?? TASTEN[name], y: x.y ?? 382 };
    });
    const schau = B.klemm(tipps[3].t + 0.75, ende - 1.7, ende - 0.9);
    return { a, ende, bahn: Math.max(a + 1.6, bahn), tipps, schau };
  }

  // wie weit das Handy da ist
  const handyDa = (t, Z) => B.bahn(t, [[Z.bahn - 0.3, 0], [Z.bahn + 0.25, 1], [Z.schau - 0.15, 1], [Z.schau + 0.3, 0]]);
  // wie weit das Kipferl oben in der Bahn ist
  const oben = (t, Z) => B.bahn(t, [[Z.bahn - 0.05, 0], [Z.bahn + 0.5, 1], [Z.schau - 0.1, 1], [Z.schau + 0.35, 0]]);
  // Stolpern über die eigenen Füße beim E
  const stolper = (t, Z) => t - (Z.tipps[3].t - 0.05);
  const punkt = (css) => H().masse(NAH).punkt(css[0], css[1]);

  function kipferl(t, Z) {
    const o = oben(t, Z), [sx, sy] = punkt(STEG), u = B.klemm(o);
    const x = B.misch(KIP.x, sx, u), y = B.misch(KIP.y, sy, u), s = B.misch(KIP.s, 0.43, u);
    const p = B.kipferl.ruhe(t, x, y, s);
    B.kipferl.sprich(p, B.D.mund("K", t));
    p.hoch += Math.sin(Math.PI * u) * 130;
    p.neig += Math.sin(Math.PI * u) * (t < Z.schau - 0.2 ? 18 : -14);
    // „Lauter Punkte auf Linien?“ – schaut den Ameisen nach und zeigt hin
    const staunt = B.fenster(t, Z.a + 0.95, Z.bahn - 0.2, 0.25, 0.2);
    if (staunt > 0) {
      const [nx, ny] = O().ameise(4, t);
      p.blick = [B.klemm((nx - x) / 250, -1, 1), B.klemm((ny - 1020) / 300, -1, 0)];
      p.armR = [B.misch(p.armR[0], 480 + Math.sin(t * 7) * 14, staunt), B.misch(p.armR[1], 112 + Math.cos(t * 9) * 16, staunt)];
      p.neig += 7 * staunt; p.brauen += 8 * staunt;
    }
    // läuft auf der Zeile mit, den Noten entgegen
    const laeuft = B.fenster(t, Z.bahn + 0.45, Z.schau - 0.1, 0.15, 0.15);
    if (laeuft > 0) {
      const tempo = 2.3 + 1.4 * B.auf(t, Z.tipps[0].t, 2.5), phase = (t - Z.bahn) * tempo + Math.max(0, t - Z.tipps[0].t) ** 2 * 0.12;
      const l = Math.sin(phase * 2 * Math.PI), r = -l;
      p.fussL = [B.misch(170, 186 - Math.cos(phase * 2 * Math.PI) * 50, laeuft), 399 - Math.max(0, l) * 46 * laeuft, -Math.max(0, l) * 0.5 * laeuft];
      p.fussR = [B.misch(310, 294 - Math.cos(phase * 2 * Math.PI + Math.PI) * 50, laeuft), 399 - Math.max(0, r) * 46 * laeuft, Math.max(0, r) * 0.5 * laeuft];
      p.hoch += Math.abs(l) * 16 * laeuft; p.neig += (5 + l * 3) * laeuft;
      p.armL = [30 + l * 40, 290 - l * 46]; p.armR = [450 + r * 40, 290 - r * 46];
      p.blick = [0.95, 0.1]; p.mund = B.D.mund("K", t).o < 0.1 ? { art: "offen", auf: 0.4 } : p.mund;
    }
    // stolpert beim E über die eigenen Füße
    const v = stolper(t, Z);
    if (v > 0 && v < 1.0 && o > 0.9) {
      p.neig += B.bahn(v, [[0, 0], [0.18, 48, "aus"], [0.4, 30], [0.62, -12], [0.82, 5], [1.0, 0]]);
      p.hoch += B.bahn(v, [[0, 0], [0.16, 24, "aus"], [0.38, -6], [0.6, 16], [0.85, 0]]);
      p.dx += B.bahn(v, [[0, 0], [0.2, 46, "aus"], [0.55, 18], [1.0, 0]]) * p.s;
      const rudern = B.fenster(v, 0.02, 0.6, 0.08, 0.2), dreh = v * 22;
      p.armL = [B.misch(p.armL[0], 10 + Math.cos(dreh) * 50, rudern), B.misch(p.armL[1], 140 + Math.sin(dreh) * 70, rudern)];
      p.armR = [B.misch(p.armR[0], 470 + Math.cos(dreh + 2.4) * 50, rudern), B.misch(p.armR[1], 130 + Math.sin(dreh + 2.4) * 70, rudern)];
      p.fussL = [130, 370, -0.9]; p.fussR = [190, 399, 0];
      if (v < 0.6) { p.augen = "gross"; p.blink = 0; p.brauen = 14; p.mund = { art: "o", auf: 0.7 }; }
      else { p.augen = "froh"; p.mund = { art: "breit", auf: 0.5 }; }
    }
    // hält inne: schaut das Kekserl an
    const still = B.auf(t, Z.schau + 0.2, 0.25);
    if (still > 0) {
      p.blick = [B.misch(p.blick[0], 1, still), 0]; p.augen = "gross"; p.blink = 0; p.brauen = 14 * still; p.mund = { art: "o", auf: 0.35 };
      p.neig += 6 * still; p.hoch -= 2 * still; p.armL = [44, 258]; p.armR = [436, 258];
      if (t > Z.schau + 0.85) { p.augen = "froh"; p.mund = { art: "breit", auf: 0.75 }; p.hoch += Math.abs(Math.sin((t - Z.schau) * 9)) * 18; }
    }
    return p;
  }

  function kekserl(t, Z) {
    const h = handyDa(t, Z);
    const p = B.kekserl.ruhe(t, B.misch(KEK.x, KEKS.x, h), KEK.y, B.misch(KEK.s, KEKS.s, h));
    p.hoch += Math.sin(Math.PI * h) * 30;
    // die Ameisen: verdutzt, kratzt sich an der Haube
    const ratlos = B.fenster(t, Z.a + 0.85, Z.bahn - 0.15, 0.25, 0.2);
    if (ratlos > 0) {
      const krabbl = Math.sin(t * 24);
      p.armR = [B.misch(p.armR[0], 322 + krabbl * 10, ratlos), B.misch(p.armR[1], 92 + krabbl * 16, ratlos)]; p.armVorne = [false, ratlos > 0.4];
      p.haube += krabbl * 5 * ratlos; p.haubeSchief += (0.09 + krabbl * 0.025) * ratlos;
      p.neig -= 6 * ratlos;
      const [nx, ny] = O().ameise(1, t);
      p.blick = [B.klemm((nx - p.x) / 280, -1, 1), B.klemm((ny - 1000) / 320, -1, 0.3)];
      p.lidL = 0.3 * ratlos; p.brauen = { hoch: 6, schraeg: 0.9, bogen: 0.3 };
      p.mund = { art: "zitter", auf: 0.2 };
    }
    // tippt: schaut auf die Taste, nach dem Treffer strahlt es kurz
    if (t >= Z.bahn - 0.1 && t < Z.schau) {
      const i = Z.tipps.findIndex((x) => t < x.t + 0.35), tp = Z.tipps[i < 0 ? 3 : i];
      p.blick = [B.klemm((punkt([tp.x, tp.y])[0] - p.x) / 220, -1, 1), -0.95];
      p.brauen = { hoch: 6, schraeg: 0.2, bogen: 0.9 };
      p.mund = { art: "offen", auf: 0.2 };
      for (const [k, x] of Z.tipps.entries()) {
        const u = t - x.t;
        if (u > -0.05 && u < 0.45) { p.mund = { art: "o", auf: 0.55 }; p.hoch += B.buckel(u, 0, 0.3) * (10 + k * 5); p.sy *= 1 + B.buckel(u, 0, 0.3) * 0.05; if (u > 0.14) p.augen = "froh"; }
      }
      // das Kipferl stolpert – kurz hinschauen
      const v = stolper(t, Z);
      if (v > 0.25 && v < 0.9) { p.augen = "gross"; p.blick = [-0.95, -0.9]; p.mund = { art: "o", auf: 0.3 }; p.brauen.hoch = 12; }
    }
    // beide halten inne: große Augen, dann das Aha
    const still = B.auf(t, Z.schau + 0.2, 0.25);
    if (still > 0) {
      p.blick = [B.misch(p.blick[0], -1, still), 0]; p.augen = "gross"; p.blink = 0; p.brauen = { hoch: 14 * still, schraeg: 0.2, bogen: 1 };
      p.mund = { art: "o", auf: 0.4 }; p.neig -= 6 * still; p.armL = [96, 250]; p.armR = [324, 250]; p.armVorne = [false, false];
      if (t > Z.schau + 0.85) { p.augen = "froh"; p.mund = { art: "offen", auf: 0.8 }; p.hoch += Math.abs(Math.sin((t - Z.schau) * 9 + 1.5)) * 20; p.armL = [56, 150]; p.armR = [364, 150]; }
    }
    return p;
  }

  function figuren(t, Z) {
    const kip = kipferl(t, Z), kek = kekserl(t, Z);
    B.nachschwung(kek, kekserl(t - 0.07, Z), kekserl(t - 0.14, Z));
    return { kip, kek };
  }

  function stoesse(Z) {
    const s = [{ t: -20, x: 540, y: 1150, n: 70, b: 900, v: 10, boden: 1194 }];
    s.push({ t: Z.a + 0.25, x: KIP.x, y: 990, n: 14, b: 300, v: 120 });
    s.push({ t: Z.bahn, x: KIP.x, y: 1100, n: 18, b: 240, v: 150 });
    s.push({ t: Z.schau + 0.33, x: KIP.x, y: 1110, n: 22, b: 260, v: 150 });
    return s;
  }

  // Staub vom Kipferl auf der Notenzeile: fällt nur bis zur nächsten Linie
  function staubOben(Z) {
    const [sx, sy] = punkt(STEG), s = [];
    for (let k = 0; k < 14; k++) { const t = Z.bahn + 0.6 + k * 0.45; if (t < Z.schau - 0.4) s.push({ t, x: sx - 40, y: sy - 8, n: 3, b: 60, v: 34, boden: sy + 12 }); }
    s.push({ t: Z.tipps[3].t + 0.15, x: sx + 40, y: sy - 30, n: 22, b: 90, v: 160, boden: sy + 20 });
    return s;
  }

  // die Sprechwolke mit den vier Noten
  function aha(g, t, Z) {
    const u = B.federn(t - (Z.schau + 0.45), 2, 8) * (1 - B.auf(t, Z.ende - 0.2, 0.18));
    if (u <= 0.01) return;
    g.save(); g.translate(560, 590); g.scale(u, u);
    const wolke = new Path2D();
    wolke.roundRect(-330, -175, 660, 350, 110);
    for (const [x, y, r] of [[-200, -172, 72], [-30, -192, 96], [170, -176, 80], [-320, -30, 70], [322, -20, 74], [-180, 168, 68], [20, 180, 84], [210, 164, 64]]) { wolke.moveTo(x + r, y); wolke.arc(x, y, r, 0, 2 * Math.PI); }
    g.strokeStyle = B.TINTE; g.lineWidth = 12; g.stroke(wolke); g.fillStyle = "#fff"; g.fill(wolke);
    g.strokeStyle = "#111"; g.lineWidth = 3;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(-270, -46 + i * 30); g.lineTo(270, -46 + i * 30); g.stroke(); }
    // G A G E: Höhen auf der Zeile (G = zweite Linie von unten)
    for (const [i, h] of [1, 0.5, 1, 2].entries()) {
      const da = B.federn(t - (Z.schau + 0.6 + i * 0.13), 2.6, 9);
      if (da <= 0.01) continue;
      const x = -180 + i * 120, y = -46 + h * 30 - 0;
      g.save(); g.translate(x, y); g.scale(da, da); g.fillStyle = "#111";
      g.beginPath(); g.ellipse(0, 0, 21, 15, -0.35, 0, 2 * Math.PI); g.fill();
      g.strokeStyle = "#111"; g.lineWidth = 6; g.beginPath(); g.moveTo(18, -4); g.lineTo(18, -92); g.stroke();
      g.restore();
    }
    g.fillStyle = B.TINTE; g.font = B.schrift(70, 800); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Stil-le Nacht!", 0, 108);
    g.restore();
  }

  // was am Ende stehen bleibt (Szene 11 spritzt davor weiter)
  function ende(g, t) { O().stubeMitFenster(g, t); }

  // ein Finger für alle Tipps: folgen sie dicht aufeinander, bleibt er in der Luft, sonst geht er dazwischen zurück
  const gruppe = (t, T) => {
    const l = [];
    for (const x of T) { const zuletzt = l.at(-1); if (zuletzt && x.t - zuletzt.at(-1).t < 1.5) zuletzt.push(x); else l.push([x]); }
    return l.find((x) => t > x[0].t - 0.72 && t < x.at(-1).t + 0.55);
  };
  function finger(g, t, Z, m, schulter) {
    const T = Z.tipps;
    for (const [k, x] of T.entries()) {
      const u = t - x.t;
      if (u > 0 && u < 0.45) { const z = m.punkt(x.x, x.y); g.strokeStyle = `rgba(168,91,23,${0.85 * (1 - u / 0.45)})`; g.lineWidth = 9; g.beginPath(); g.arc(z[0], z[1], 24 + u * 190, 0, 2 * Math.PI); g.stroke(); }
    }
    const G = gruppe(t, T);
    if (!G) return;
    let i = 0; while (i < G.length - 1 && t > G[i].t + 0.12) i++;
    let ziel = m.punkt(G[i].x, G[i].y), lift = 0;
    if (i > 0) {
      const von = G[i - 1].t + 0.14, u = B.weich((t - von) / Math.max(0.15, Math.min(0.6, G[i].t - von - 0.08))), a = m.punkt(G[i - 1].x, G[i - 1].y);
      ziel = [B.misch(a[0], ziel[0], u), B.misch(a[1], ziel[1], u)]; lift = Math.sin(Math.PI * u) * 60;
    }
    const erst = G[0].t, letzt = G.at(-1).t;
    const hin = t < erst ? B.weich((t - erst + 0.72) / 0.64) : 1 - B.weich((t - letzt - 0.16) / 0.39);
    const druck = G.reduce((a, x) => Math.max(a, B.fenster(t - x.t, -0.09, 0.14, 0.09)), 0);
    const ruhe = [schulter[0] - 66, schulter[1] + 10];
    B.beiwerk.zeigefinger(g, B.misch(ruhe[0], ziel[0] + 4, hin), B.misch(ruhe[1], ziel[1] + 4, hin) - Math.sin(Math.PI * hin) * 46 - lift, hin, druck, schulter);
  }
  function zeichne(g, { t, sz, bild, q }) {
    const Z = zeiten(q), A = ZG().zeiten(t - sz.start), h = handyDa(t, Z);
    let { kip, kek } = B.anschluss(t, sz, figuren(t, Z));
    const sack = ZG().halten(kip, t, A, "augen");

    ZG().blende(g, t, A.u, () => B.szenen[9].ende(g, t), () => (t < Z.bahn + 0.3 ? O().notenblatt(g, t) : ende(g, t)));
    if (h > 0.02) {
      const klein = t < Z.schau - 0.2 ? { x: 330, y: 330, w: 420, h: 360, rand: 8, r: 20, qx: 0, qy: 80, qw: 390 } : { x: 800, y: 940, w: 84, h: 156, rand: 6, r: 14, qx: 0, qy: 0, qw: 390 };
      const K = h >= 0.999 ? NAH : H().misch(klein, NAH, B.weich(h));
      H().zeichne(g, bild, K);
    }
    B.beiwerk.zucker(g, t, B.liegengeblieben(sz).concat(stoesse(Z)));
    const m = H().masse(NAH);
    const o = oben(t, Z);

    if (!sack || A.sackWeg > 0.5) ZG().sackZeichnen(g, t, sack);
    const w = stolper(t, Z);
    kek.ohneArmL = !!gruppe(t, Z.tipps);
    const Pe = B.kekserl.zeichne(g, kek);
    // die Ameisennote, die aufs Kekserl gekrabbelt ist
    if (t > Z.a + 1.0 && t < Z.bahn - 0.05) {
      const u = B.klemm((t - Z.a - 1.0) / Math.max(0.4, Z.bahn - Z.a - 1.1));
      const x = B.misch(940, Pe.oben[0] - 90, u) + Math.sin(t * 9) * 10, y = B.misch(780, Pe.oben[1] + 66, B.weich(u)) + Math.cos(t * 11) * 8;
      g.save(); g.translate(x, y); g.strokeStyle = "#111"; g.lineWidth = 3.5; g.lineCap = "round";
      for (let k = -1; k <= 1; k++) { const s = Math.sin(t * 26 + k * 2) * 7; g.beginPath(); g.moveTo(k * 9, 6); g.lineTo(k * 12 + s, 20); g.moveTo(k * 9, -6); g.lineTo(k * 12 - s, -18); g.stroke(); }
      g.beginPath(); g.ellipse(0, 0, 17, 12, -0.3, 0, 2 * Math.PI); g.fillStyle = "#111"; g.fill(); g.lineWidth = 4.5; g.beginPath(); g.moveTo(15, -3); g.lineTo(15, -44); g.stroke();
      for (const dx of [-6, 6]) { B.kreis(g, dx, -2, 4.4, "#fff"); B.kreis(g, dx - 1.4, -2, 2, "#111"); }
      g.restore();
    }
    const Pk = B.kipferl.zeichne(g, kip);
    if (sack && A.sackWeg <= 0.5) {
      ZG().sackZeichnen(g, t, sack);
      for (const hand of [Pk.handL, Pk.handR]) B.figur.hand(g, hand, 19 * kip.s, -0.4, "#e0ad68", "#a9703a");
    }
    if (o > 0.9) B.beiwerk.zucker(g, t, staubOben(Z));
    // Sterne ums Kipferl nach dem Stolpern
    if (w > 0.15 && w < 1.0 && o > 0.9) for (let i = 0; i < 3; i++) B.beiwerk.funke(g, Pk.mitte[0] + Math.cos(t * 12 + i * 2.1) * 100, Pk.mitte[1] - 80 + Math.sin(t * 12 + i * 2.1) * 30, 20, "#c8962e", 1 - Math.max(0, w - 0.7) / 0.3);

    finger(g, t, Z, m, Pe.schulterL);
    // was das Kekserl sagt, während es tippt
    for (const [i, x] of Z.tipps.entries()) {
      const u = (t - x.t) / 0.8;
      if (u <= 0 || u >= 1) continue;
      const bx = Pe.mund[0] - 205 - i * 8, by = Pe.mund[1] + 62 - u * 46;
      g.save(); g.globalAlpha = Math.min(1, u * 8, (1 - u) * 3); g.translate(bx, by); const k = B.federn(u * 0.8, 2.4, 9); g.scale(k, k);
      B.kreis(g, 0, 0, 50, "#fff", B.TINTE, 5);
      g.fillStyle = B.TINTE; g.font = B.schrift(58, 800); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(x.name, 0, 3);
      g.restore();
    }
    aha(g, t, Z);
    ZG().marke(g, t, "augen", A, 1 - B.auf(t, sz.ende - 0.22, 0.2));
    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  B.szenen[10] = { zeichne, figuren: (t, q) => figuren(t, zeiten(q)), stoesse: (q) => stoesse(zeiten(q)), ende };
})();
