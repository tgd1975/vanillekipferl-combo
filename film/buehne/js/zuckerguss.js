// Teil 2 „Zuckerguss“: der Spritzsack (größer als das Kipferl), die drei Zeichen 🎤 👀 🎸 aus Zuckerguss, das Bild, das
// aus dem Zeichen aufgeht, und die kleine Marke oben links, zu der das Zeichen wird.
"use strict";
(() => {
  // ------------------------------------------------------------------ die Zeichen als Linienzüge um (0, 0), etwa ±180
  const bez = (p0, p1, p2, p3, n = 18) => Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, v = 1 - u;
    return [0, 1].map((k) => v * v * v * p0[k] + 3 * v * v * u * p1[k] + 3 * v * u * u * p2[k] + u * u * u * p3[k]);
  });
  const bogen = (cx, cy, rx, ry, a0, a1, n = 30) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
  const gerade = (a, b) => [a, b];
  const dreh = (l, w) => l.map((s) => s.map(([x, y]) => [x * Math.cos(w) - y * Math.sin(w), x * Math.sin(w) + y * Math.cos(w)]));

  const ZEICHEN = {
    mikro: [
      [...gerade([-58, -105], [-58, -40]), ...bogen(0, -40, 58, 58, Math.PI, 0), ...bogen(0, -110, 58, 58, 0, -Math.PI), [-58, -105]],
      gerade([-28, -112], [28, -112]), gerade([-28, -62], [28, -62]),
      bogen(0, -40, 100, 100, 0.02, Math.PI - 0.02),
      gerade([0, 62], [0, 132]), gerade([-62, 138], [62, 138]),
    ],
    augen: [
      bogen(-92, 0, 72, 108, -Math.PI / 2, 1.5 * Math.PI), bogen(92, 0, 72, 108, -Math.PI / 2, 1.5 * Math.PI),
      bogen(-70, 30, 17, 19, 0, 2 * Math.PI, 14), bogen(114, 30, 17, 19, 0, 2 * Math.PI, 14),
    ],
    gitarre: dreh([
      [...bez([0, -62], [46, -64], [70, -30], [50, 8]), ...bez([50, 8], [36, 34], [104, 44], [98, 100]), ...bez([98, 100], [92, 176], [-92, 176], [-98, 100]),
        ...bez([-98, 100], [-104, 44], [-36, 34], [-50, 8]), ...bez([-50, 8], [-70, -30], [-46, -64], [0, -62])],
      gerade([-13, -64], [-13, -168]), gerade([13, -64], [13, -168]),
      [[-13, -168], [-26, -180], [-22, -228], [22, -228], [26, -180], [13, -168]],
      bogen(0, 42, 28, 28, -Math.PI / 2, 1.5 * Math.PI, 20), gerade([-30, 112], [30, 112]),
    ], 0.55).map((s) => s.map(([x, y]) => [x - 20, y + 16])),
  };
  const laenge = (s) => s.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0);

  // die ersten `p` (0..1) Teile des Zeichens; liefert die Züge und die Spitze (dort, wo gerade gespritzt wird)
  function teil(name, p) {
    const z = ZEICHEN[name], ganz = z.reduce((a, s) => a + laenge(s), 0);
    let rest = ganz * B.klemm(p), spitze = z[0][0];
    const out = [];
    for (const s of z) {
      if (rest <= 0) break;
      const zug = [s[0]];
      for (let i = 1; i < s.length && rest > 0; i++) {
        const d = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]), k = d ? Math.min(1, rest / d) : 1;
        zug.push([B.misch(s[i - 1][0], s[i][0], k), B.misch(s[i - 1][1], s[i][1], k)]);
        rest -= d;
      }
      out.push(zug); spitze = zug[zug.length - 1];
    }
    return { zuege: out, spitze };
  }

  // Zuckerguss: dunkler Schatten, Rand, weiße Wulst, Glanz und Spritzperlen
  function guss(g, zuege, x, y, s, breit = 30) {
    g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = "round"; g.lineJoin = "round";
    const male = (farbe, b, dx = 0, dy = 0) => {
      g.strokeStyle = farbe; g.lineWidth = b; g.beginPath();
      for (const z of zuege) { g.moveTo(z[0][0] + dx, z[0][1] + dy); for (const p of z.slice(1)) g.lineTo(p[0] + dx, p[1] + dy); if (z.length === 1) g.lineTo(z[0][0] + dx + 0.1, z[0][1] + dy); }
      g.stroke();
    };
    male("rgba(70,38,14,.30)", breit + 8, 4, 12);
    male("#a9703a", breit + 9);
    male("#fbeedc", breit);
    male("#ffffff", breit * 0.45, -breit * 0.1, -breit * 0.14);
    g.restore();
  }
  function zeichen(g, name, x, y, s, p = 1, breit = 30) {
    const t = teil(name, p);
    if (t.zuege.length) guss(g, t.zuege, x, y, s, breit);
    return [x + t.spitze[0] * s, y + t.spitze[1] * s];
  }

  // ------------------------------------------------------------------ Spritzsack: Tülle bei (x, y), Sack zurück in Richtung −winkel
  function spritzsack(g, x, y, winkel, l = 430, druck = 0) {
    const k = l / 430, b = 1 - druck * 0.12;
    g.save(); g.translate(x, y); g.rotate(winkel); g.scale(k, k); g.lineJoin = "round"; g.lineCap = "round";
    // Zipfel und Knoten oben
    B.fuelle(g, `M-392 ${-20} C-420 -52 -452 -50 -446 -30 C-440 -16 -424 -10 -414 -6 C-436 2 -462 26 -448 40 C-430 52 -404 30 -392 16 Z`, "#efdfc0", "#a9825a", 5);
    // der Sack selbst
    g.beginPath();
    g.moveTo(-72, -28 * b);
    g.bezierCurveTo(-160, -56 * b, -250, -140 * b, -330, -130 * b);
    g.bezierCurveTo(-382, -122, -398, -62, -394, -18);
    g.lineTo(-394, 16);
    g.bezierCurveTo(-398, 64, -378, 126 * b, -322, 132 * b);
    g.bezierCurveTo(-244, 142 * b, -156, 58 * b, -72, 28 * b);
    g.closePath();
    g.fillStyle = "#f7ebd2"; g.fill(); g.strokeStyle = "#a9825a"; g.lineWidth = 6; g.stroke();
    g.save(); g.clip();
    g.fillStyle = "rgba(150,110,60,.20)"; g.beginPath(); g.ellipse(-250, 96, 190, 56, 0, 0, 2 * Math.PI); g.fill();
    // blaue Streifen wie ein Geschirrtuch
    g.strokeStyle = "rgba(61,90,138,.55)"; g.lineWidth = 13;
    for (const dx of [-150, -186]) { g.beginPath(); g.moveTo(dx, -130); g.quadraticCurveTo(dx - 26, 0, dx, 130); g.stroke(); }
    g.restore();
    g.strokeStyle = "#c2a070"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-386, -30); g.quadraticCurveTo(-340, -44 - druck * 10, -300, -74); g.moveTo(-390, 4); g.quadraticCurveTo(-336, 8, -296, 30 + druck * 12); g.moveTo(-378, 36); g.quadraticCurveTo(-350, 62, -312, 76); g.stroke();
    g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 12; g.beginPath(); g.moveTo(-320, -80); g.quadraticCurveTo(-250, -84, -180, -44); g.stroke();
    // Band und Sterntülle aus Blech
    B.fuelle(g, "M-84 -32 L-56 -29 L-56 29 L-84 32 Z", "#7b3f61", "#4f2540", 4);
    B.fuelle(g, "M-58 -25 L-6 -12 L6 -11 L-2 -6 L8 -1 L-2 4 L6 10 L-6 12 L-58 25 Z", "#cfd5dc", "#6e7885", 5);
    g.strokeStyle = "#fff"; g.lineWidth = 5; g.beginPath(); g.moveTo(-50, -13); g.lineTo(-12, -5); g.stroke();
    g.restore();
  }

  // der Strahl von der Tülle zum Zeichen
  function strahl(g, von, nach, t) {
    const mx = (von[0] + nach[0]) / 2, my = Math.min(von[1], nach[1]) - 60;
    g.lineCap = "round";
    for (const [f, w] of [["#a9703a", 17], ["#fbeedc", 11]]) { g.strokeStyle = f; g.lineWidth = w; g.beginPath(); g.moveTo(von[0], von[1]); g.quadraticCurveTo(mx, my, nach[0], nach[1]); g.stroke(); }
    for (let i = 0; i < 5; i++) {
      const u = (((t * 3.1 + i / 5) % 1) + 1) % 1, v = 1 - u;
      B.kreis(g, v * v * von[0] + 2 * v * u * mx + u * u * nach[0] + Math.sin(i * 9 + t * 20) * 13, v * v * von[1] + 2 * v * u * my + u * u * nach[1] + Math.cos(i * 7 + t * 17) * 13, 4.5, "#fbeedc", "#a9703a", 2);
    }
  }

  // ------------------------------------------------------------------ Auftakt einer Zuckerguss-Szene
  const MITTE = [556, 470], MARKE = [92, 92];
  const FUSS = [574, 1158];   // hier steht der Sack, die Tülle zeigt nach oben
  // Zeiten ab Szenenbeginn: hervor 0..vor, spritzen bis `da`, Bild geht auf bis `auf`, Sack weg bis `weg`
  function zeiten(a, hervorBis = 0.16) {
    const da = 0.72, auf = 1.16;
    return { a, da, auf, weg: 1.12, hervor: hervorBis > 0 ? B.klemm(a / hervorBis) : 1, p: B.klemm((a - hervorBis - 0.04) / (da - hervorBis - 0.08)),
      u: B.weich((a - da) / (auf - da)), flug: B.weich((a - da - 0.08) / 0.5), sackWeg: B.weich((a - da - 0.04) / 0.36) };
  }

  // wie das Kipferl den Sack hält; `sack` sagt, wo er gerade ist (null = weg)
  function halten(p, t, Z, name) {
    const z = teil(name, Z.p), sp = [MITTE[0] + z.spitze[0], MITTE[1] + z.spitze[1]];
    const raus = Z.sackWeg, da = Z.hervor * (1 - raus);
    if (da <= 0.001) return null;
    const fuss = [B.misch(p.x + 30, FUSS[0], da), B.misch(1070, FUSS[1], da)];
    const ziel = Z.p > 0 && Z.p < 1 ? sp : [MITTE[0], MITTE[1]];
    const w = B.misch(-1.7, -Math.PI / 2 + B.klemm((ziel[0] - fuss[0]) / 640, -0.3, 0.3), da);
    const druck = Z.p > 0 && Z.p < 1 ? 0.65 + 0.35 * Math.sin(t * 23) : 0;
    const l = 430 * (0.25 + 0.75 * da), tip = [fuss[0] + Math.cos(w) * l, fuss[1] + Math.sin(w) * l];
    const an = (u, quer) => [fuss[0] + Math.cos(w) * l * u - Math.sin(w) * quer, fuss[1] + Math.sin(w) * l * u + Math.cos(w) * quer];
    const m = (a, b, k) => [B.misch(a[0], b[0], k), B.misch(a[1], b[1], k)];
    const hand0L = B.figur.punkt(B.kipferl.punkte(p).m, p.armL), hand0R = B.figur.punkt(B.kipferl.punkte(p).m, p.armR);
    p.armL = { w: m(hand0L, an(0.2, -50), da) }; p.armR = { w: m(hand0R, an(0.43, 68), da) };
    // der linke Arm greift hinten herum (sonst liefe er quer übers Gesicht), die Hand liegt dann vorn auf dem Sack
    p.armVorne = [false, da > 0.5]; p.bogenL = 1; p.bogenR = da > 0.5 ? 1 : -1;
    p.neig += da * (6 + druck * 5); p.sx *= 1 + druck * 0.025; p.sy *= 1 - druck * 0.03; p.hoch += druck * 4;
    p.blick = m(p.blick, [B.klemm((ziel[0] - p.x) / 240, -1, 1), -0.85], da);
    if (druck > 0) { p.mund = { art: "breit", auf: 0.25 }; p.brauen += 8; }
    return { tip, w, l, druck, ziel: sp, spritzt: Z.p > 0.02 && Z.p < 0.99 };
  }

  // das neue Bild geht im Kreis aus dem Zeichen auf, rund herum ein Kranz aus Zucker
  function blende(g, t, u, alt, neu, mitte = MITTE) {
    if (u < 0.999) alt();
    if (u <= 0.001) return;
    const r = 60 + u * u * 1220;
    g.save();
    if (u < 0.999) { g.beginPath(); g.arc(mitte[0], mitte[1], r, 0, 2 * Math.PI); g.clip(); }
    neu();
    g.restore();
    if (u >= 0.999) return;
    g.strokeStyle = "#fffaf0"; g.lineWidth = 16; g.beginPath(); g.arc(mitte[0], mitte[1], r, 0, 2 * Math.PI); g.stroke();
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * 2 * Math.PI + B.streu(i, 61) * 0.1, rr = r + (B.streu(i, 62) - 0.5) * 34 + Math.sin(t * 9 + i) * 4;
      B.kreis(g, mitte[0] + Math.cos(a) * rr, mitte[1] + Math.sin(a) * rr, 5 + B.streu(i, 63) * 8, "#fffaf0");
    }
  }

  // das Zeichen: entsteht in der Mitte, fliegt dann nach oben links und bleibt dort als Marke auf einer Lebkuchenscheibe
  // bleibt: 1 = da, 0 = weggeschrumpft (vor dem Schnitt zur nächsten Szene)
  function marke(g, t, name, Z, bleibt = 1) {
    if (bleibt <= 0.01) return;
    g.save(); g.translate(MARKE[0], MARKE[1]); g.scale(bleibt, bleibt); g.translate(-MARKE[0], -MARKE[1]);
    malMarke(g, t, name, Z);
    g.restore();
  }
  function malMarke(g, t, name, Z) {
    const k = Z.flug, x = B.misch(MITTE[0], MARKE[0], k), y = B.misch(MITTE[1], MARKE[1], k) - Math.sin(Math.PI * k) * 80;
    const s = B.misch(1, 0.25, k) * (1 + 0.06 * B.buckel(Z.a, Z.da - 0.06, 0.25));
    if (k > 0.35) {
      const r = 66 * B.federn(Z.a - Z.da - 0.3, 2.4, 9);
      g.save(); g.shadowColor = "rgba(40,20,5,.3)"; g.shadowBlur = 16; g.shadowOffsetY = 7;
      B.kreis(g, MARKE[0], MARKE[1], r, "#9a5b2e"); g.restore();
      B.kreis(g, MARKE[0], MARKE[1], r - 7, null, "#c58a52", 4);
    }
    if (Z.p > 0) zeichen(g, name, x, y, s, Z.p, B.misch(30, 44, k));
  }

  // Sack, Strahl und Zeichen – vor oder hinter dem Kipferl, je nachdem, ob es ihn gerade in den Händen hat
  function sackZeichnen(g, t, sack) {
    if (!sack) return;
    spritzsack(g, sack.tip[0], sack.tip[1], sack.w, sack.l, sack.druck);
    if (sack.spritzt) strahl(g, sack.tip, sack.ziel, t);
  }

  B.zuckerguss = { zeichen, teil, spritzsack, strahl, zeiten, halten, blende, marke, sackZeichnen, MITTE, MARKE };
})();
