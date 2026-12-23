// Szene 2 „Tipp 1: Stimme“: Das Kipferl pustet den Haufen als Zucker davon, übrig bleibt das Handy mit den elf
// Kacheln. Tipp auf „Sopran“, das 🎤 springt hinauf; das Notenblatt geht auf.
"use strict";
(() => {
  const KIP = { x: 244, y: 1168, s: 0.8 }, KEK = { x: 832, y: 1168, s: 0.85 };
  const FENSTER = [-40, 380, 260, 330];
  const H = () => B.handy;
  // ein Handy in voller Höhe: so sind alle elf Kacheln zugleich zu sehen
  const HOCH = { x: 278, y: 128, w: 524, h: 760, rand: 16, r: 52, qx: 0, qy: 150, qw: 390 };

  function zeiten(q) {
    const puste = B.t1.ereignis(q.sz, "puste", 0, q.sz.start) + 0.42;
    const tipp = B.t1.tipp(q, /sopran|kachel|stimme/i, B.t1.ereignis(q.sz, "glocke", 0, q.sz.start + 2.7) - 0.4, "kachelSopran", [112, 206]);
    return { ab: q.sz.start, puste, um: puste + 0.6, tipp, blatt: B.t1.ansichtAb(q.sz, "blatt", q.sz.start + 4), k1: B.t1.zeile(q, "K", 1, q.sz.start + 4.4).t };
  }

  // vor dem Wechsel: das Kipferl holt Luft und bläst
  function pustend(t, Z, q1) {
    const p = B.szenen[1].figuren(t, q1).kip;
    const luft = B.fenster(t, Z.ab + 0.02, Z.puste - 0.05, 0.3, 0.1), blast = B.fenster(t, Z.puste - 0.05, Z.um + 0.4, 0.1, 0.2);
    p.sx *= 1 + luft * 0.13; p.sy *= 1 + luft * 0.1; p.neig += -14 * luft + 16 * blast; p.hoch += 14 * luft;
    if (luft > 0.3 || blast > 0.3) { p.augen = blast > 0.3 ? "froh" : "gross"; p.mund = { art: "o", auf: blast > 0.3 ? 0.45 : 0.05 }; p.blick = [0.8, 0.3]; p.brauen = 8; }
    p.armL = [B.misch(p.armL[0], 30, luft + blast), B.misch(p.armL[1], 240, luft + blast)];
    return { p, luft, blast };
  }
  function backen(g, p, dick) {
    if (dick <= 0.05) return;
    const m = B.kipferl.punkte(p).m;
    for (const s of [-1, 1]) {
      const [x, y] = B.figur.punkt(m, [240 + s * 70, 298]);
      B.kreis(g, x + s * 6, y, 30 * dick * p.s, "#e9bb7c", "#a9703a", 4);
      B.kreis(g, x + s * 8, y + 2, 14 * dick * p.s, "rgba(217,110,70,.55)");
    }
  }

  function kipferl(t, Z, q) {
    const p = B.kipferl.ruhe(t, KIP.x, KIP.y, KIP.s);
    B.kipferl.sprich(p, B.D.mund("K", t));
    p.blick = [0.75, -0.55]; p.brauen += 3;
    const [s1, s2] = [B.t1.zeile(q, "K", 0, Z.ab + 2).t, Z.k1];
    const eins = B.fenster(t, s1 - 0.1, s1 + 1.3, 0.25);
    p.armR = [B.misch(p.armR[0], 486, eins), B.misch(p.armR[1], 122, eins)];
    const zeigt = B.fenster(t, s2 - 0.05, s2 + 1.9, 0.25, 0.4);
    if (zeigt > 0) { p.armR = [B.misch(p.armR[0], 516, zeigt), B.misch(p.armR[1], 236 + Math.sin(t * 6) * 8, zeigt)]; p.blick = [B.misch(p.blick[0], 1, zeigt), B.misch(p.blick[1], 0, zeigt)]; p.neig += 6 * zeigt; }
    const nick = B.buckel(t, Z.tipp.t + 0.55, 0.35) + B.buckel(t, Z.tipp.t + 0.95, 0.35);
    p.sy *= 1 - nick * 0.06; p.neig += nick * 4; if (nick > 0.1) p.augen = "froh";
    return p;
  }

    // der große Satz zur Kachel „Sopran“ hinauf
  const SATZ = (Z) => ({ t: Z.tipp.t, x: 604, hoehe: 640, halb: 0.42, von: KEK.x, nach: KEK.x });
  function kekserl(t, Z) {
    const p = B.kekserl.ruhe(t, KEK.x, KEK.y, KEK.s);
    p.kopfhoerer = false; p.blick = [-0.55, -0.85];
    // schüttelt den Zucker ab
    const schuettelt = B.fenster(t, Z.um + 0.15, Z.um + 0.85, 0.12, 0.2);
    if (schuettelt > 0) {
      const z = Math.sin(t * 34);
      p.neig += z * 13 * schuettelt; p.dx += z * 7 * schuettelt; p.augen = "froh"; p.mund = { art: "breit", auf: 0.2 };
      p.armL = [B.misch(p.armL[0], 56, schuettelt), B.misch(p.armL[1], 190 + z * 30, schuettelt)]; p.armR = [B.misch(p.armR[0], 364, schuettelt), B.misch(p.armR[1], 190 - z * 30, schuettelt)];
    }
    const staunt = B.fenster(t, Z.um + 0.9, Z.tipp.t - 0.7, 0.2, 0.2);
    if (staunt > 0) { p.augen = "gross"; p.brauen = { hoch: 10 * staunt, schraeg: 0, bogen: 1 }; p.mund = { art: "o", auf: 0.2 }; }
    B.t1.satz(p, t, SATZ(Z));
    if (t > Z.tipp.t && t < Z.blatt) { p.mund = { art: "offen", auf: 0.6 }; p.augen = "froh"; }
    // Blatt ist da: zupft den Schal zurecht und räuspert sich
    const zupft = B.fenster(t, Z.blatt + 0.55, Z.blatt + 1.45, 0.25);
    if (zupft > 0) {
      const ruck = Math.sin(t * 17) * 10;
      p.armL = [B.misch(p.armL[0], 140 - Math.abs(ruck), zupft), B.misch(p.armL[1], 298, zupft)]; p.armR = [B.misch(p.armR[0], 282 + Math.abs(ruck), zupft), B.misch(p.armR[1], 298, zupft)];
      p.armVorne = [true, true]; p.schal += Math.sin(t * 17) * 0.22 * zupft; p.blick = [-0.1, 1]; p.brauen = { hoch: -2, schraeg: 0, bogen: 0.8 };
    }
    for (const ab of [Z.blatt + 1.72, Z.blatt + 2.16]) {
      const u = B.buckel(t, ab, 0.3);
      if (u <= 0) continue;
      p.hoch += u * 20; p.sy *= 1 - u * 0.07; p.augen = "froh"; p.mund = { art: "o", auf: 0.35 }; p.armR = [B.misch(p.armR[0], 270, 1), B.misch(p.armR[1], 262, 1)]; p.armVorne = [false, true];
    }
    if (t > Z.blatt + 2.55) { p.blick = [-0.6, -0.8]; p.mund = { art: "offen", auf: 0.4 }; p.brauen = { hoch: 7, schraeg: 0, bogen: 1 }; }
    return p;
  }

  const figuren = (t, q) => { const Z = zeiten(q), kek = kekserl(t, Z); B.nachschwung(kek, kekserl(t - 0.07, Z), kekserl(t - 0.14, Z)); return { kip: kipferl(t, Z, q), kek }; };
  const stoesse = (Z) => [{ t: Z.um + 0.2, x: KEK.x, y: 960, n: 40, b: 260, v: 190 }, { t: Z.um + 0.05, x: 540, y: 960, n: 90, b: 1000, v: 90 }, { t: Z.um - 0.2, x: KIP.x, y: 1000, n: 30, b: 300, v: 90 }, { t: Z.tipp.t + 0.42, x: KEK.x, y: 1150, n: 26, b: 260, v: 150 }];

  function zeichne(g, { t, sz, bild, q }) {
    const Z = zeiten(q), q1 = B.D.frage(B.t1.szene(1));
    if (t < Z.um) {
      const { p, luft, blast } = pustend(t, Z, q1);
      const { Pk } = B.szenen[1].bild(g, t, q1, { weg: Z.puste, kip: p });
      backen(g, p, luft + blast * 0.6);
      if (blast > 0 && Pk) {
        const [mx, my] = B.figur.punkt(Pk.m, [240, 306]);
        g.lineCap = "round";
        for (let i = 0; i < 7; i++) {
          const u = (((t - Z.puste) * 2.4 + i / 7) % 1 + 1) % 1, a = -0.18 + (i - 3) * 0.12, x = mx + 30 + Math.cos(a) * u * 620, y = my + Math.sin(a) * u * 520;
          g.strokeStyle = `rgba(255,255,255,${blast * (1 - u) * 0.95})`; g.lineWidth = 12 - u * 6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 40, y - 14, x + 60 + u * 60, y + Math.sin(a) * 40); g.stroke();
        }
      }
    } else {
      const { kip, kek } = figuren(t, q);
      const K = H().fahrt(t, [[0, HOCH], [Z.blatt, H().schirm(0), 0.75]]);
      B.stube.zeichne(g, t, { fenster: FENSTER });
      const licht = B.fenster(t, Z.tipp.t - 0.9, Z.tipp.t + 0.12, 0.4, 0.25);
      const m = H().zeichne(g, bild, K, { innen: (g, m) => { const r = q.stelle("kachelSopran", t); if (r && licht > 0) H().lichtkegel(g, m, [m.rect(r)], licht); } });
      B.beiwerk.zucker(g, t, stoesse(Z));
      B.kipferl.zeichne(g, kip);
      const ziel = m.punkt(Z.tipp.x, Z.tipp.y);
      B.t1.recken(kek, t, Z.tipp.t, ziel);
      const Pe = B.kekserl.zeichne(g, kek);
      for (const ab of [Z.blatt + 1.78, Z.blatt + 2.22]) {   // „hm, hm“
        const u = (t - ab) / 0.55;
        if (u <= 0 || u >= 1) continue;
        g.strokeStyle = `rgba(43,33,24,${1 - u})`; g.lineWidth = 6; g.lineCap = "round";
        for (const a of [-0.45, 0, 0.45]) { const r = 92 + u * 60, x = Pe.mund[0], y = Pe.mund[1] + 8; g.beginPath(); g.moveTo(x - Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x - Math.cos(a) * (r + 30), y + Math.sin(a) * (r + 30)); g.stroke(); }
      }
      B.t1.stups(g, t, Z.tipp.t, Pe.handL, ziel);
      B.t1.reihe(g, t);
      B.t1.flug(g, t, "mikro", H().masse(HOCH).punkt(Z.tipp.x, Z.tipp.y), 0.36);
    }
    // die Zuckerwolke: deckt beim Wechsel alles zu und gibt dann das Handy frei
    const dick = B.fenster(t, Z.puste + 0.15, Z.um + 0.45, 0.45, 0.45);
    if (dick > 0) {
      g.fillStyle = `rgba(255,250,240,${B.klemm(dick * 1.5 - 0.5)})`; g.fillRect(0, 0, B.W, B.H);
      const x = B.misch(420, 760, B.auf(t, Z.puste, 0.9));
      B.requisiten.wolke(g, t, x, 800, 300 + dick * 500, 260 + dick * 540, B.klemm(dick * 1.3), 40, 46);
    }
    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  B.szenen[2] = { zeichne, figuren, stoesse: (q) => stoesse(zeiten(q)) };
})();
