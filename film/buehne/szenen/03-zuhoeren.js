// Szene 3 „Tipp 2: Zuhören“: Das Kekserl will schon lossingen, das Kipferl hält ihm den Mund zu und zeigt auf ▶. Tipp,
// der orange Strich läuft, beide wippen mit; Nah auf den Strich, das Kipferl läuft unter den Noten mit. Dann spielen
// die Windbäckerei (Klavier) und das Nussstangerl (E-Bass) mit, das Kekserl schaltet sie unter „♫ Spuren“ weg.
"use strict";
(() => {
  const KIP = { x: 244, y: 1168, s: 0.8 }, KEK = { x: 832, y: 1168, s: 0.85 };
  const FENSTER = [-40, 380, 260, 330];
  const H = () => B.handy;
  const UNTEN = () => ({ ...H().schirm(456), h: 704 });   // die Knopfleiste am unteren Seitenrand; oben zwischen zwei Zeilen
  const NOTEN = () => H().schirm(112);
  // das Fenster „Spuren“ vom Seitenkopf bis zur Zeile „E-Bass“: dafür wird das Handy ein wenig höher
  const SPUREN = () => ({ ...H().schirm(0), h: 782 });
  const KLAVIER = { x: 138, s: 1.15 }, BASS = { x: 944, s: 1.15 };

  function zeiten(q) {
    const tipp = B.t1.tipp(q, /abspielen|play/i, B.t1.ereignis(q.sz, "glocke", 0, q.sz.start + 4.3, "play") - 0.4, "abspielen", [84, 744]);
    const ab = q.sz.start, haken = (name, vorgabe, ort) => B.t1.tipp(q, new RegExp(`^${name}$`), vorgabe, null, ort);
    const spuren = haken("spuren", ab + 14.65, [251, 745]);
    return {
      ab, tipp, stopp: ab + 0.75, zeigt: B.t1.zeile(q, "K", 1, ab + 9).t,
      // der Teil mit den Spuren: die zwei kommen, die Frage, die drei Tipps, die zwei gehen wieder
      dazu: ab + 11.75, frage: B.t1.zeile(q, "KE", 0, ab + 12.3), spuren,
      klavier: haken("klavier", ab + 18.1, [38, 278]), bass: haken("ebass", ab + 18.85, [38, 340]),
      jubel: B.t1.zeile(q, "K", 3, ab + 17.8).t + 1.4, fort: ab + 20.75,
    };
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
    return H().fahrt(t, [[0, H().schirm(0)], [Z.ab + 0.12, UNTEN(), 0.75], [Z.tipp.t + 0.55, NOTEN(), 0.6], [Z.zeigt - 0.2, nah, 0.85],
      [Z.dazu, NOTEN(), 0.7], [Z.spuren.t - 0.9, UNTEN(), 0.55], [Z.spuren.t + 0.12, SPUREN(), 0.5], [Z.fort + 0.35, H().schirm(0), 0.85]]);   // so beginnt Szene 4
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

  // ------------------------------------------------------------------ der Teil mit den Spuren
  // wie weit die Figuren vom Schauen auf den Strich weg sind (und am Ende wieder dorthin zurückkehren)
  const bei = (t, Z) => B.auf(t, Z.dazu, 0.6) * (1 - B.auf(t, Z.fort + 0.45, 0.75));

  // die drei Sprünge zu den Tipps; dazwischen steht das Kekserl auf seinem Platz
  const spruenge = (Z) => [
    { t: Z.spuren.t, x: 826, hoehe: 185, halb: 0.32, von: 690, nach: 690 },
    { t: Z.klavier.t, x: 532, hoehe: 275, halb: 0.3, von: 690, nach: 630 },
    { t: Z.bass.t, x: 532, hoehe: 165, halb: 0.26, von: 630, nach: 670 },
  ];

  function kipferlDabei(t, Z) {
    const p = B.kipferl.ruhe(t, 372, KIP.y, KIP.s);
    B.kipferl.sprich(p, B.D.mund("K", t));
    p.blick = [0.85, -0.25];
    B.t1.huepfen(p, t, []);
    // zeigt auf „♫ Spuren“, dann staunt es mit hinauf ins Fenster
    const zeigt = B.fenster(t, Z.spuren.t - 0.7, Z.spuren.t + 0.25, 0.25, 0.25);
    p.armR = [B.misch(p.armR[0], 505, zeigt), B.misch(p.armR[1], 105, zeigt)];
    if (t > Z.spuren.t + 0.4 && t < Z.jubel) { p.blick = [0.2, -0.9]; p.brauen += 4; }
    // „Das bist du!“: zeigt aufs Kekserl und freut sich
    const du = B.fenster(t, Z.jubel, Z.fort + 0.4, 0.2, 0.25);
    p.armR = [B.misch(p.armR[0], 520, du), B.misch(p.armR[1], 190, du)];
    if (du > 0.5) { p.augen = "froh"; p.blick = [1, -0.1]; }
    p.neig += Math.sin((t - Z.tipp.t) * (Math.PI / 1.2)) * 4 * du;
    return p;
  }

  function kekserlDabei(t, Z) {
    const p = B.kekserl.ruhe(t, 690, KEK.y, KEK.s);
    p.kopfhoerer = false;
    B.kekserl.sprich(p, B.D.mund("KE", t));
    // ratlos: schaut zwischen den zweien hin und her, zuckt mit den Armen
    const ratlos = B.fenster(t, Z.dazu + 0.35, Z.spuren.t - 0.6, 0.3, 0.25);
    if (ratlos > 0) {
      const hin = Math.tanh(Math.sin((t - Z.dazu - 0.35) * 4.4) * 3);
      p.blick = [hin * ratlos, -0.1]; p.neig += hin * 7 * ratlos; p.brauen = { hoch: 8, schraeg: 0.75 * ratlos, bogen: 1 };
      p.armL = [B.misch(p.armL[0], 22, ratlos), B.misch(p.armL[1], 196, ratlos)]; p.armR = [B.misch(p.armR[0], 398, ratlos), B.misch(p.armR[1], 196, ratlos)];
      if (B.D.mund("KE", t).o < 0.1) p.mund = { art: "sorge", auf: 0.2 };
    }
    if (t > Z.spuren.t - 0.6 && t < Z.jubel) { p.blick = [-0.8, -0.8]; p.augen = "gross"; }
    const alle = spruenge(Z), sp = [...alle].reverse().find((x) => t > x.t - x.halb - 0.18);
    if (sp) B.t1.satz(p, t, sp);
    // strahlt und wippt mit
    const froh = B.fenster(t, Z.bass.t + 0.35, Z.fort + 0.55, 0.25, 0.25);
    if (froh > 0) {
      const w = wippe(t, Z);
      p.augen = "froh"; p.mund = { art: "lach" }; p.neig += w * 12 * froh; p.hoch += Math.abs(w) * 30 * froh; p.sy *= 1 + (Math.abs(w) - 0.5) * 0.06 * froh; p.blick = [0.2 * w, -0.4];
      p.armL = [B.misch(p.armL[0], 30, froh), B.misch(p.armL[1], 160 - w * 60, froh)]; p.armR = [B.misch(p.armR[0], 390, froh), B.misch(p.armR[1], 160 + w * 60, froh)];
    }
    return p;
  }

  // Die zwei: spielen im Takt, erstarren beim Häkchen mitten im Akkord, schleichen am Ende auf Zehenspitzen hinaus
  function spielende(t, Z) {
    const eine = (sorte, platz, seite, halt, saat) => {
      const tt = Math.min(t, halt), takt = (tt - Z.tipp.t - 0.4) / 1.2, spielt = t < halt;
      const kommt = B.auf(t, Z.dazu + (seite > 0 ? 0.08 : 0), 0.55), geht = B.klemm((t - Z.fort - (seite > 0 ? 0 : 0.14)) / 1.0);
      const aussen = seite > 0 ? 1290 : -190, schritt = Math.abs(Math.sin(geht * Math.PI * 4));
      const x = B.misch(B.misch(aussen, platz.x, kommt), aussen, geht * geht * (3 - 2 * geht));
      const ruck = B.buckel(t, halt, 0.25);
      return {
        sorte, x, da: t >= Z.dazu && geht < 1, halt, spielt,
        o: {
          x, y: 1168, s: platz.s, t: tt, saat, takt: 0.13 + takt, m: 0.35 + 0.55 * Math.abs(Math.sin(Math.PI * takt * 2)),
          augen: !spielt && geht <= 0 ? "gross" : geht > 0 ? "normal" : "froh",
          blick: [-seite * 0.8, -0.2],
          hoch: (geht > 0 ? schritt * 26 : Math.abs(Math.sin(Math.PI * takt)) * 20) + Math.sin(Math.PI * kommt) * 60 + ruck * 14,
          neig: geht > 0 ? seite * 6 + Math.sin(geht * Math.PI * 8) * 4 : Math.sin(Math.PI * takt) * 7,
          ...(geht > 0 ? { m: 0 } : {}),
        },
      };
    };
    return [eine("klavier", KLAVIER, -1, Z.klavier.t, 3), eine("e-bass", BASS, 1, Z.bass.t, 5)];
  }
  // Noten steigen auf, solange jemand spielt; beim Erstarren bleiben sie stehen und verblassen
  function noten(g, t, Z, wer) {
    const tt = Math.min(t, wer.halt), ab = Z.dazu + 0.5, weg = B.auf(t, wer.halt + 0.15, 0.35), seite = wer.sorte === "klavier" ? -1 : 1;
    if (tt < ab || weg >= 1 || t > Z.fort) return;
    for (let i = 0; i < 3; i++) {
      const u = (((tt - ab) / 1.2 + i / 3 + (seite > 0 ? 0.17 : 0)) % 1 + 1) % 1;
      if (tt - ab < u * 1.2) continue;
      g.globalAlpha = Math.min(1, u * 5, (1 - u) * 3) * (1 - weg);
      const x = wer.o.x + (i - 1) * 62 + Math.sin(u * 6 + i) * 12, y = 962 - u * 90;
      B.beiwerk.note(g, x, y, 1.15, B.figur.GLIED);
      g.globalAlpha = 1;
    }
  }

  function figuren(t, q) {
    const Z = zeiten(q), u = bei(t, Z);
    const beide = (tt) => {
      const kek = kekserl(tt, Z, q), alt = { kip: kipferl(tt, Z, q, kek), kek }, v = bei(tt, Z);
      return v <= 0 ? alt : B.t1.figurenMisch(alt, { kip: kipferlDabei(tt, Z), kek: kekserlDabei(tt, Z) }, v);
    };
    const jetzt = beide(t);
    if (u > 0 && u < 1) { const h = Math.sin(Math.PI * u); jetzt.kip.hoch += h * 55; jetzt.kek.hoch += h * 70; }
    B.nachschwung(jetzt.kek, beide(t - 0.07).kek, beide(t - 0.14).kek);
    return jetzt;
  }
  const eigene = (Z) => [...B.t1.landen(hops(Z).kip, 1150, 16), ...B.t1.landen(hops(Z).kek, 1150, 10)];
  const stoesse = (q) => B.liegengeblieben(q.sz).concat(eigene(zeiten(q)));

  function zeichne(g, { t, sz, bild, q }) {
    const Z = zeiten(q), { kip, kek } = B.anschluss(t, sz, figuren(t, q)), K = kamera(t, q);
    B.stube.zeichne(g, t, { fenster: FENSTER });
    const lichter = [["abspielen", Z.tipp.t, B.fenster(t, Z.stopp + 0.35, Z.tipp.t + 0.1, 0.45, 0.25)], ["spuren", Z.spuren.t, B.fenster(t, Z.spuren.t - 0.6, Z.spuren.t + 0.05, 0.3, 0.12)]];
    const m = H().zeichne(g, bild, K, { innen: (g, m) => {
      for (const [name, T, licht] of lichter) { const r = licht > 0 ? q.stelle(name, t) || (t < T ? q.lage(name, t) : null) : null; if (r) H().lichtkegel(g, m, [m.rect(r)], licht); }
    } });
    const zwei = spielende(t, Z).filter((w) => w.da);
    for (const w of zwei) { B.combo.keks(g, w.sorte, w.o); noten(g, t, Z, w); }
    B.beiwerk.zucker(g, t, stoesse(q));
    B.kipferl.zeichne(g, kip);
    kek.ohneArmL = B.beiwerk.fingerDa(t, Z.tipp.t);
    const taster = [Z.spuren, Z.klavier, Z.bass].map((x) => ({ T: x.t, ziel: m.punkt(x.x, x.y) }));
    const dran = taster.find((x) => Math.abs(t - x.T) < 0.35);
    if (dran) B.t1.strecken(kek, t, dran.T, dran.ziel);
    const Pe = B.kekserl.zeichne(g, kek);
    for (const x of taster) B.t1.stups(g, t, x.T + 0.04, Pe.handL, x.ziel);
    // die Hand, die den Mund zuhält, liegt vor dem Kekserl
    const haelt = B.fenster(t, Z.stopp - 0.02, Z.tipp.t - 1.2, 0.08, 0.1);
    if (haelt > 0.5) B.figur.hand(g, [Pe.mund[0] - 6, Pe.mund[1] + 8], 30, -0.2, "#e0ad68", "#a9703a");
    B.beiwerk.finger(g, t, Z.tipp.t, m.punkt(Z.tipp.x, Z.tipp.y), Pe.schulterL);
    B.t1.reihe(g, t, t > Z.tipp.t + 0.4 ? { aktiv: "play", puls: Math.pow(1 - ((((t - Z.tipp.t - 0.4) / 1.2) % 1) + 1) % 1, 3) } : {});
    B.t1.flug(g, t, "play", H().masse(UNTEN()).punkt(Z.tipp.x, Z.tipp.y), 0.4);
    const ke = Z.frage, auf = B.federn(t - ke.t, 2.6, 9) * (t >= ke.t ? 1 : 0);
    B.requisiten.blase(g, ["Und was davon", "sing ich?"], 560, 868, [672, 962], auf, 1 - B.auf(t, Math.min(ke.t + ke.dauer + 0.3, Z.spuren.t - 0.65), 0.15));
    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  B.szenen[3] = { zeichne, figuren, stoesse, kamera };
})();
