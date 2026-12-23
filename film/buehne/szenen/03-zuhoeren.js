// Szene 3 „Tipp 2: Zuhören“: Das Kekserl will schon lossingen, das Kipferl hält ihm den Mund zu und zeigt auf ▶. Tipp,
// der orange Strich läuft, beide wippen mit; am Ende Nah auf den Strich, das Kipferl läuft unter den Noten mit.
"use strict";
(() => {
  const KIP = { x: 244, y: 1168, s: 0.8 }, KEK = { x: 832, y: 1168, s: 0.85 };
  const FENSTER = [-40, 380, 260, 330];
  const H = () => B.handy;
  const UNTEN = () => ({ ...H().schirm(456), h: 704 });   // die Knopfleiste am unteren Seitenrand; oben zwischen zwei Zeilen
  const NOTEN = () => H().schirm(112);

  function zeiten(q) {
    const tipp = B.t1.tipp(q, /abspielen|play/i, B.t1.ereignis(q.sz, "glocke", 0, q.sz.start + 4.3, "play") - 0.4, "abspielen", [84, 744]);
    return { ab: q.sz.start, tipp, stopp: q.sz.start + 0.75, zeigt: B.t1.zeile(q, "K", 1, q.sz.start + 9).t };
  }

  // Wo der Strich gerade steht (geglättet), in CSS-Pixeln
  function strich(t, q) {
    let sx = 0, sy = 0, n = 0;
    for (let i = -6; i <= 4; i++) { const s = q.stelle("strich", B.klemm(t + i * 0.09, q.sz.start, q.sz.ende - 0.02)); if (s) { sx += s.x; sy += s.y; n++; } }
    return n ? { x: sx / n, y: sy / n } : { x: 137, y: 212 };
  }
  function kamera(t, q) {
    const Z = zeiten(q), s = strich(t, q), s0 = strich(Z.zeigt, q);
    // Nah: die Kamera steht, der Strich wandert durchs Bild – erst wenn er zu weit nach rechts kommt, zieht sie nach
    const nah = H().nah(Math.max(s0.x - 300 * 0.3, s.x - 300 * 0.68), s0.y - 14, 300);
    return H().fahrt(t, [[0, H().schirm(0)], [Z.ab + 0.12, UNTEN(), 0.75], [Z.tipp.t + 0.55, NOTEN(), 0.6], [Z.zeigt - 0.2, nah, 0.85]]);
  }

  // Takt der Musik: punktierte Viertel = 50, also alle 1,2 s ein Schlag
  const wippe = (t, Z, spaet = 0) => Math.sin((Math.PI * (t - Z.tipp.t - 0.4 - spaet)) / 1.2);
  const hops = (Z) => ({
    kip: [[Z.stopp - 0.55, 0.45, 600, 110], [Z.tipp.t - 1.05, 0.45, 258, 150]],
    kek: [[Z.tipp.t - 0.9, 0.45, 532, 105], [Z.tipp.t + 0.55, 0.45, 716, 90]],
  });

  function kipferl(t, Z, q, kek) {
    const p = B.kipferl.ruhe(t, KIP.x, KIP.y, KIP.s);
    B.kipferl.sprich(p, B.D.mund("K", t));
    p.blick = [0.7, -0.45];
    B.t1.huepfen(p, t, hops(Z).kip);
    // Hand auf den Mund, die andere zeigt auf ▶
    const haelt = B.fenster(t, Z.stopp - 0.12, Z.tipp.t - 1.15, 0.18, 0.2);
    if (haelt > 0) {
      const mund = B.kekserl.punkte(kek).mund, m = B.figur.matrix(p, [240, 402]), s = B.figur.punkt(m, [54, 222]);
      const knopf = H().masse(kamera(t, q)).punkt(Z.tipp.x, Z.tipp.y), a = Math.atan2(knopf[1] - s[1], knopf[0] - s[0]);
      p.armR = B.t1.hin("kipferl", p, p.armR, [mund[0] - 6, mund[1] + 8], haelt); p.armVorne = [true, true];
      const zeig = haelt * B.auf(t, Z.stopp + 0.45, 0.3), l = 132 + Math.sin(t * 9) * 7;
      p.armL = B.t1.hin("kipferl", p, p.armL, [s[0] + Math.cos(a) * l, s[1] + Math.sin(a) * l], zeig);
      p.neig += 7 * haelt; p.blick = [B.misch(0.9, -0.7, zeig), B.misch(0, -0.6, zeig)]; p.brauen += 6 * haelt;
      if (t < Z.stopp + 0.5) p.mund = { art: "o", auf: 0.2 };
    }
    // nickt, als der Tipp sitzt
    const nick = B.buckel(t, Z.tipp.t + 0.18, 0.35);
    p.sy *= 1 - nick * 0.06; p.neig += nick * 4;
    // hört mit: wippt auf dem Schlag
    const hoert = B.fenster(t, Z.tipp.t + 0.8, Z.zeigt - 0.3, 0.4, 0.3);
    if (hoert > 0) {
      const w = wippe(t, Z);
      p.neig += w * 9 * hoert; p.hoch += Math.abs(w) * 16 * hoert; p.sy *= 1 + (Math.abs(w) - 0.5) * 0.04 * hoert;
      p.blick = [0.2 * w, -0.75]; if (hoert > 0.6) p.augen = "froh";
      p.armL = [B.misch(p.armL[0], 8, hoert), B.misch(p.armL[1], 215 - w * 55, hoert)]; p.armR = [B.misch(p.armR[0], 472, hoert), B.misch(p.armR[1], 215 + w * 55, hoert)];
    }
    // läuft unter den Noten mit dem Strich mit
    const laeuft = B.auf(t, Z.zeigt - 0.15, 0.7);
    if (laeuft > 0) {
      const mit = (tt) => B.klemm(H().masse(kamera(tt, q)).punkt(strich(tt, q).x, 0)[0], 190, 590);
      const tempo = Math.abs(strich(t + 0.3, q).x - strich(t - 0.3, q).x) / 0.6;
      p.x = B.misch(p.x, mit(t), laeuft);
      B.t1.gehen(p, t, Math.max(B.klemm(tempo / 8), B.buckel(t, Z.zeigt - 0.15, 0.7)) * 0.85);
      p.blick = [0.25, -1]; p.brauen += 5;
      p.armR = [B.misch(p.armR[0], 430, laeuft), B.misch(p.armR[1], 40 + Math.sin(t * 7) * 8, laeuft)];
      p.armVorne = [false, true];
    }
    return p;
  }

  function kekserl(t, Z, q) {
    const p = B.kekserl.ruhe(t, KEK.x, KEK.y, KEK.s);
    p.kopfhoerer = false; p.blick = [-0.55, -0.8];
    // will schon lossingen: Luft, Arme weit, Mund auf – und dann ist eine Hand davor
    const los = B.fenster(t, Z.ab + 0.15, Z.stopp + 0.02, 0.4, 0.12);
    if (los > 0) {
      p.sy *= 1 + 0.12 * los; p.sx *= 1 + 0.06 * los; p.hoch += 16 * los; p.schalWeit = 0.7 * los; p.augen = "froh";
      p.mund = { art: "sing", auf: 0.85 * los }; p.brauen = { hoch: 10, schraeg: 0.35, bogen: 1 };
      p.armL = [B.misch(p.armL[0], 26, los), B.misch(p.armL[1], 170, los)]; p.armR = [B.misch(p.armR[0], 394, los), B.misch(p.armR[1], 170, los)];
    }
    const zu = B.fenster(t, Z.stopp, Z.tipp.t - 1.15, 0.08, 0.15);
    if (zu > 0) {
      const mmm = B.fenster(t, Z.stopp + 0.05, Z.stopp + 0.7, 0.05, 0.2);
      p.augen = "gross"; p.brauen = { hoch: 14, schraeg: 0.4, bogen: 1 }; p.mund = { art: "breit", auf: 0.1 };
      p.blick = t < Z.stopp + 1.3 ? [-1, 0.1] : [-1, -0.8];
      p.dx += Math.sin(t * 31) * 7 * mmm; p.neig -= 6 * zu; p.sy *= 1 - 0.04 * zu;
      p.armL = [B.misch(p.armL[0], 60, mmm), B.misch(p.armL[1], 190 + Math.sin(t * 25) * 26, mmm)]; p.armR = [B.misch(p.armR[0], 360, mmm), B.misch(p.armR[1], 190 - Math.sin(t * 25) * 26, mmm)];
    }
    B.t1.huepfen(p, t, hops(Z).kek);
    if (t > Z.tipp.t - 0.85 && t < Z.tipp.t + 0.5) { p.blick = [-0.9, -0.85]; p.mund = { art: "offen", auf: 0.25 }; }
    // wippt mit, immer einen Hauch zu spät – und schaut, wie es das Kipferl macht
    const hoert = B.fenster(t, Z.tipp.t + 1.0, Z.zeigt - 0.3, 0.45, 0.3);
    if (hoert > 0) {
      const w = wippe(t, Z, 0.24);
      p.neig += w * 10 * hoert; p.hoch += Math.abs(w) * 18 * hoert; p.sy *= 1 + (Math.abs(w) - 0.5) * 0.045 * hoert;
      const spickt = B.fenster((t - Z.tipp.t) % 2.4, 1.5, 2.05, 0.2);
      p.blick = [B.misch(-0.2, -1, spickt), B.misch(-0.7, 0.05, spickt)];
      p.mund = spickt > 0.5 ? { art: "offen", auf: 0.1 } : { art: "lach" };
      p.armL = [B.misch(p.armL[0], 66, hoert), B.misch(p.armL[1], 210 - w * 46, hoert)]; p.armR = [B.misch(p.armR[0], 354, hoert), B.misch(p.armR[1], 210 + w * 46, hoert)];
    }
    // vom Rand: schaut beim Nah herein
    const rand = B.auf(t, Z.zeigt - 0.2, 0.7);
    if (rand > 0) {
      p.x = B.misch(p.x, 938, rand); p.hoch += B.buckel(t, Z.zeigt - 0.2, 0.7) * 30;
      p.neig = B.misch(p.neig, -12, rand); p.blick = [-1, -0.75]; p.brauen = { hoch: 8, schraeg: 0, bogen: 1 };
      p.mund = { art: "offen", auf: 0.2 }; p.augen = "gross";
      p.armL = [B.misch(p.armL[0], 70, rand), B.misch(p.armL[1], 250, rand)]; p.armR = [B.misch(p.armR[0], 350, rand), B.misch(p.armR[1], 250, rand)];
    }
    return p;
  }

  function figuren(t, q) {
    const Z = zeiten(q), kek = kekserl(t, Z, q);
    B.nachschwung(kek, kekserl(t - 0.07, Z, q), kekserl(t - 0.14, Z, q));
    return { kip: kipferl(t, Z, q, kek), kek };
  }
  const eigene = (Z) => [...B.t1.landen(hops(Z).kip, 1150, 16), ...B.t1.landen(hops(Z).kek, 1150, 10)];
  const stoesse = (q) => B.liegengeblieben(q.sz).concat(eigene(zeiten(q)));

  function zeichne(g, { t, sz, bild, q }) {
    const Z = zeiten(q), { kip, kek } = B.anschluss(t, sz, figuren(t, q)), K = kamera(t, q);
    B.stube.zeichne(g, t, { fenster: FENSTER });
    const licht = B.fenster(t, Z.stopp + 0.35, Z.tipp.t + 0.1, 0.45, 0.25);
    const m = H().zeichne(g, bild, K, { innen: (g, m) => { const r = q.stelle("abspielen", t) || (t < Z.tipp.t ? q.lage("abspielen", t) : null); if (r && licht > 0) H().lichtkegel(g, m, [m.rect(r)], licht); } });
    B.beiwerk.zucker(g, t, stoesse(q));
    B.kipferl.zeichne(g, kip);
    kek.ohneArmL = B.beiwerk.fingerDa(t, Z.tipp.t);
    const Pe = B.kekserl.zeichne(g, kek);
    // die Hand, die den Mund zuhält, liegt vor dem Kekserl
    const haelt = B.fenster(t, Z.stopp - 0.02, Z.tipp.t - 1.2, 0.08, 0.1);
    if (haelt > 0.5) B.figur.hand(g, [Pe.mund[0] - 6, Pe.mund[1] + 8], 30, -0.2, "#e0ad68", "#a9703a");
    B.beiwerk.finger(g, t, Z.tipp.t, m.punkt(Z.tipp.x, Z.tipp.y), Pe.schulterL);
    B.t1.reihe(g, t, t > Z.tipp.t + 0.4 ? { aktiv: "play", puls: Math.pow(1 - ((((t - Z.tipp.t - 0.4) / 1.2) % 1) + 1) % 1, 3) } : {});
    B.t1.flug(g, t, "play", H().masse(UNTEN()).punkt(Z.tipp.x, Z.tipp.y), 0.4);
    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  B.szenen[3] = { zeichne, figuren, stoesse, kamera };
})();
