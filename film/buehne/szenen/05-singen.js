// Szene 5 „Tipp 3: Singen“. Alle Zeiten kommen aus den Zeilen, Tipps und Stellen in film.json.
"use strict";
(() => {
  const KIP = { x: 244, y: 1168, s: 0.8 }, KEK = { x: 832, y: 1168, s: 0.85 };
  const H = () => B.handy;

  // Wann was passiert
  function zeiten(q) {
    const silben = q.zeilen("silben");
    if (silben.length < 3) throw new Error("Szene 5: drei Zeilen Silben werden gebraucht");
    const [s1, s2, s3] = silben.map((z) => z.silben[0].t);
    const takt = s2 - s1, hei = silben[1].silben.find((x) => /^hei/i.test(x.text)) || silben[1].silben[0];
    const ende = s3 + takt;
    return { ab: q.sz.start, tp: q.tipp("fertig").t, s1, s2, s3, takt, schlag: takt / 2, zaehl: s1 - takt, hei: hei.t, ende, zus: q.seit("zusammenfassung") ?? ende + 0.2 };
  }

  // Taktstock: Spitze unten genau auf dem Schlag, der erste im Takt größer
  function schlag(t, Z) {
    const x = (t - Z.zaehl) / Z.schlag, n = Math.floor(x), k = x - n;
    const eins = ((n % 2) + 2) % 2 === 0;
    const hoch = Math.pow(Math.sin(Math.PI * k), 0.55) * (eins ? 0.7 : 1);
    const seit = B.weich(k);
    return { hoch, seit: eins ? seit : 1 - seit, n, k };
  }

  // Ausrutschen auf der Zuckerlacke: u = Sekunden seit dem Start, fertig nach gut einer Sekunde
  const rutsch = (t, Z) => t - (Z.hei - 0.08);

  function kipferl(t, Z) {
    const p = B.kipferl.ruhe(t, KIP.x, KIP.y, KIP.s);
    B.kipferl.sprich(p, B.D.mund("K", t));
    p.blick = [0.7, -0.35];
    // vor dem Tipp: erklärt mit der rechten Hand
    const rede = B.fenster(t, Z.ab + 0.3, Z.tp - 0.5, 0.35);
    p.armR = [B.misch(p.armR[0], 486 + Math.sin(t * 5) * 8, rede), B.misch(p.armR[1], 168 + Math.sin(t * 7) * 12, rede)];
    if (rede > 0.5) p.blick = [0.3, 0.05];
    // Nicken zum Tipp
    const nick = B.buckel(t, Z.tp - 0.55, 0.4) + B.buckel(t, Z.tp - 0.15, 0.35);
    p.sy *= 1 - nick * 0.05; p.sx *= 1 + nick * 0.03; p.neig += nick * 4;
    // ♪: hört mit, Kopf schief
    const horch = B.fenster(t, Z.tp + 0.3, Z.zaehl - 0.9, 0.3);
    p.neig -= horch * 7; if (horch > 0.6) { p.augen = "froh"; p.blick = [0.5, -0.2]; }

    // Taktstock hinter dem Rücken holen und heben
    const holen = B.fenster(t, Z.zaehl - 1.0, Z.zaehl - 0.55, 0.25, 0.2);
    const oben = B.auf(t, Z.zaehl - 0.6, 0.45), senken = B.auf(t, Z.ende + 0.55, 0.6);
    p.stock = null;
    if (holen > 0) p.armR = [B.misch(p.armR[0], 330, holen), B.misch(p.armR[1], 320, holen)];
    if (t >= Z.zaehl - 0.68) {
      const s = schlag(t, Z), laeuft = B.fenster(t, Z.zaehl - 0.12, Z.ende, 0.12, 0.1);
      let hx = 452 + s.seit * 34 * laeuft, hy = B.misch(170, 252 - s.hoch * 118, laeuft);
      let w = B.misch(-1.25, -0.62 - s.hoch * 0.75 + s.seit * 0.2, laeuft);
      // Schlussschnörkel, dann sinkt der Stock
      const aus = B.auf(t, Z.ende, 0.3);
      hx = B.misch(hx, 500, aus * (1 - senken)); hy = B.misch(hy, 120, aus * (1 - senken));
      hx = B.misch(hx, 448, senken); hy = B.misch(hy, 232, senken); w = B.misch(w, -0.85, senken);
      p.armR = [B.misch(p.armR[0], hx, oben), B.misch(p.armR[1], hy, oben)];
      p.armVorne = [false, true]; p.stock = { w, l: 172 * oben };
      p.neig += (s.seit - 0.5) * 5 * laeuft; p.hoch += s.hoch * 9 * laeuft; p.sy *= 1 + (s.hoch - 0.5) * 0.035 * laeuft;
      p.armL = [B.misch(p.armL[0], 26, laeuft), B.misch(p.armL[1], 232 - s.hoch * 40, laeuft)];
      p.blick = [0.85, -0.05]; p.brauen += 3 * laeuft;
      if (t >= Z.zaehl - 0.2 && t < Z.s1) p.mund = { art: "offen", auf: 0.3 };
      if (t >= Z.s1 && t < Z.ende) p.mund = { art: "offen", auf: 0.3 + 0.25 * B.D.mund("gesang", t).o };
      if (t >= Z.s1 + Z.schlag && t < Z.hei - 0.3) p.augen = "froh";
    }
    // erschrickt mit, Stock bleibt stehen, dann erleichtert
    const u = rutsch(t, Z), schreck = B.fenster(u, 0.08, 0.85, 0.12, 0.2);
    if (schreck > 0) {
      p.augen = "gross"; p.brauen += 12 * schreck; p.hoch += 26 * B.buckel(u, 0.08, 0.35); p.neig += 7 * schreck;
      p.mund = { art: "o", auf: 0.55 * schreck };
      p.armL = [B.misch(p.armL[0], 66, schreck), B.misch(p.armL[1], 140, schreck)];
      p.blick = [1, 0];
    }
    if (u > 1.0 && u < 1.9) { p.mund = { art: "offen", auf: 0.75 }; p.augen = "froh"; }
    // danach: schaut hinauf zur Zusammenfassung
    const oben2 = B.auf(t, Z.zus + 0.1, 0.4);
    if (oben2 > 0) { p.blick = [B.misch(p.blick[0], 0.55, oben2), B.misch(p.blick[1], -0.9, oben2)]; p.mund = { art: "offen", auf: 0.35 }; p.augen = "normal"; }
    return p;
  }

  function kekserl(t, Z, q) {
    const p = B.kekserl.ruhe(t, KEK.x, KEK.y, KEK.s);
    p.blick = [-0.55, -0.75]; p.brauen = { hoch: 3, schraeg: 0, bogen: 0.8 };
    // hört dem Kipferl zu, dann tippt es (die linke Hand geht mit)
    if (t < Z.tp - 0.8) p.blick = [-0.95, 0.05];
    const tippt = B.fenster(t, Z.tp - 0.75, Z.tp + 0.55, 0.4, 0.3);
    p.armL = [B.misch(p.armL[0], 38, tippt), B.misch(p.armL[1], 96, tippt)];
    p.neig -= 6 * tippt; p.hoch += 10 * tippt;
    p.mund = tippt > 0.5 ? { art: "offen", auf: 0.15 } : { art: "lach" };

    // der erste Ton: Hand an die Muschel, Kopf schief, Augen zu
    const horch = B.fenster(t, Z.tp + 0.35, Z.zaehl - 0.25, 0.35, 0.3);
    if (horch > 0) {
      p.neig += 10 * horch; p.armR = [B.misch(p.armR[0], 340, horch), B.misch(p.armR[1], 178, horch)]; p.armVorne = [false, horch > 0.3];
      if (horch > 0.6) p.augen = "froh";
    }
    // beim Einzählen wippt es mit
    const zaehlt = B.fenster(t, Z.zaehl - 0.1, Z.s1 - 1.15, 0.2);
    if (zaehlt > 0) { const s = schlag(t, Z); p.hoch += (1 - s.hoch) * -9 * zaehlt; p.sy *= 1 - (1 - s.hoch) * 0.03 * zaehlt; p.blick = [-0.5, -0.8]; p.brauen.hoch = 8; p.mund = { art: "lach" }; }

    // Luft holen, dass der Schal wegsteht
    const luft = B.bahn(t, [[Z.s1 - 1.15, 0], [Z.s1 - 0.95, -0.18], [Z.s1 - 0.22, 1, "aus"], [Z.s1 - 0.04, 1.05], [Z.s1 + 0.45, 0]]);
    p.sy *= 1 + luft * 0.19; p.sx *= 1 + luft * 0.11; p.hoch += Math.max(0, luft) * 18;
    p.schalWeit = Math.max(0, luft);
    if (luft !== 0 && t < Z.s1) {
      const a = Math.max(0, luft);
      p.armL = [B.misch(p.armL[0], 30, a), B.misch(p.armL[1], 232, a)]; p.armR = [B.misch(p.armR[0], 390, a), B.misch(p.armR[1], 232, a)];
      p.augen = "froh"; p.mund = { art: "o", auf: 0.15 + 0.3 * a }; p.brauen.hoch = 12; p.wange = 1;
    }

    // Singen: Augen zu, Mund nach mund.gesang, wiegt sich im Takt
    const singt = B.fenster(t, Z.s1 - 0.05, Z.ende, 0.15, 0.2);
    if (t >= Z.s1 - 0.03 && t < Z.ende) {
      const m = B.D.mund("gesang", t), wiege = Math.sin((Math.PI * (t - Z.s1)) / Z.takt * 2);
      p.augen = "froh"; p.brauen = { hoch: 8 + m.o * 5, schraeg: 0.35, bogen: 1 };
      p.mund = m.o > 0.08 ? { art: "sing", auf: Math.min(1, m.o * 1.15) } : { art: "offen", auf: 0.1 };
      p.neig += wiege * 6 * singt; p.dx += wiege * 10 * singt; p.sy *= 1 + m.o * 0.045; p.hoch += m.o * 8;
      p.armR = [B.misch(p.armR[0], 372, singt), B.misch(p.armR[1], 176 - wiege * 22, singt)];
      p.armL = [B.misch(p.armL[0], 150, singt), B.misch(p.armL[1], 268, singt)]; p.armVorne = [singt > 0.5, false];
      p.blick = [-0.4, -0.6];
      p.schal += wiege * 0.12;
    }

    // Ausrutschen bei „hei-“
    const u = rutsch(t, Z);
    if (u > -0.1 && u < 1.25) {
      const gilt = B.fenster(u, -0.04, 1.15, 0.08, 0.25);
      p.fussL = [B.bahn(u, [[0, 172], [0.22, 66, "aus"], [0.45, 82], [0.8, 172]]), B.bahn(u, [[0, 352], [0.22, 300, "aus"], [0.42, 352], [0.8, 352]]), B.bahn(u, [[0, 0], [0.22, 0.9, "aus"], [0.45, 0], [0.8, 0]])];
      p.fussR = [B.bahn(u, [[0, 248], [0.25, 304, "aus"], [0.55, 292], [0.9, 248]]), 352, 0];
      p.neig += B.bahn(u, [[0, 0], [0.24, 24, "aus"], [0.5, -10], [0.75, 6], [1.0, -2], [1.15, 0]]);
      p.hoch += B.bahn(u, [[0, 0], [0.16, 24, "aus"], [0.38, -36], [0.62, 16, "aus"], [0.85, -4], [1.05, 0]]);
      p.dx += B.bahn(u, [[0, 0], [0.22, -72, "aus"], [0.6, -34], [1.1, 0]]) * p.s;   // nach innen, sonst ragt es aus dem Bild
      p.sy *= 1 + B.bahn(u, [[0, 0], [0.16, 0.08], [0.4, -0.12], [0.62, 0.07], [0.85, 0]]);
      p.haube += B.bahn(u, [[0, 0], [0.2, -34, "aus"], [0.48, 8], [0.7, -5], [0.9, 0]]);
      p.haubeSchief += B.bahn(u, [[0, 0], [0.24, -0.16, "aus"], [0.55, 0.08], [0.9, 0]]);
      const rudern = B.fenster(u, 0.02, 0.72, 0.08, 0.22), dreh = u * 19;
      p.armL = [B.misch(p.armL[0], 32 + Math.cos(dreh) * 36, rudern), B.misch(p.armL[1], 92 + Math.sin(dreh) * 50, rudern)];
      p.armR = [B.misch(p.armR[0], 388 + Math.cos(dreh + 2.4) * 36, rudern), B.misch(p.armR[1], 78 + Math.sin(dreh + 2.4) * 50, rudern)];
      if (rudern > 0.5) p.armVorne = [false, false];
      if (u > 0.03 && u < 0.62) {
        p.augen = "gross"; p.blink = 0; p.brauen = { hoch: 18 * gilt, schraeg: 0.5, bogen: 1 };
        p.mund = { art: "o", auf: 0.75 }; p.blick = [0, -0.5];
      }
    }

    // dritter Takt: singt weiter und schielt auf den roten Fleck
    const schielt = B.fenster(t, Z.s3 - 0.1, Z.ende + 0.1, 0.3, 0.2);
    if (schielt > 0) {
      p.augen = "normal"; p.blink = 0; p.lidL = 0.46 * schielt; p.lidR = 0.08 * schielt;
      p.blick = [-1, -0.62]; p.brauen = { hoch: 6, schraeg: 0.9 * schielt, bogen: 0.5 };
      p.neig += 4 * schielt;
    }
    // Schluss: schließt den Mund, schaut gespannt hinauf
    const fertig = B.auf(t, Z.ende + 0.05, 0.35);
    if (t >= Z.ende) {
      p.blick = [-0.55, -0.85]; p.brauen = { hoch: 7, schraeg: 0.5, bogen: 0.7 }; p.mund = t < Z.zus ? { art: "offen", auf: 0.05 } : { art: "o", auf: 0.12 };
      p.armL = [B.misch(p.armL[0], 160, fertig), B.misch(p.armL[1], 270, fertig)]; p.armR = [B.misch(p.armR[0], 262, fertig), B.misch(p.armR[1], 272, fertig)];
      p.armVorne = [true, true];
    }
    // schiebt die Seite zurück: hüpft ein Stück zur Mitte, damit der Arm kurz bleibt, und wieder heim
    const w = (q.sz.wische || [])[0];
    if (w && t > w.t - 0.5 && t < w.t + w.dauer + 0.36) {
      const da = B.auf(t, w.t - 0.48, 0.34), heim = B.auf(t, w.t + w.dauer + 0.06, 0.3), zug = B.weich((t - w.t) / w.dauer);
      p.x -= (175 - 95 * zug) * da * (1 - heim);
      const hopp = B.buckel(t, w.t - 0.48, 0.34) + B.buckel(t, w.t + w.dauer + 0.04, 0.32);
      p.hoch += hopp * 42; p.fussL[1] -= hopp * 34; p.fussR[1] -= hopp * 34;
      const bei = da * (1 - heim);
      p.neig += (-7 + 12 * zug) * bei;
      p.blick = [B.misch(p.blick[0], -0.9, bei), B.misch(p.blick[1], -0.45, bei)];
      if (bei > 0.5) p.mund = { art: "lach" };
    }
    return p;
  }

  // Figuren samt Nachschwingen von Quaste und Schal (aus der Lage kurz davor)
  function figuren(t, Z, q) {
    const kip = kipferl(t, Z), kek = kekserl(t, Z, q);
    B.nachschwung(kek, kekserl(t - 0.07, Z, q), kekserl(t - 0.14, Z, q));
    return { kip, kek };
  }

  // Kamera: Schirm auf den Dialog, dann auf die Noten; ab dem Einzählen Nah auf den Streifen; am Ende Schirm
  function kamera(t, Z, q) {
    const streifen = q.stelle("streifen", t) || q.lage("streifen", t) || { x: 130, y: 264, w: 260, h: 34 };
    // dem Strich nach: gemessen vom Streifen aus (die Seite scrollt mit), weich über eine Sekunde
    let summe = 0, n = 0;
    for (let i = -8; i <= 3; i++) {
      const tt = B.klemm(t + i * 0.09, q.sz.start, Z.ende - 0.02), s = q.stelle("strich", tt), l = q.stelle("streifen", tt) || q.lage("streifen", tt);
      if (s && l) { summe += s.x - l.x; n++; }
    }
    const strich = n ? streifen.x + summe / n : 150;
    // der rote Fleck bleibt im Ausschnitt, solange der Strich noch hineinpasst: auf ihn schielt das Kekserl
    let qx = strich - 236 * 0.66;
    const feld = q.stelle("rotesFeld", t), seit = q.seit("rotesFeld");
    if (feld && feld.x > 0) qx = B.misch(qx, Math.max(Math.min(qx, feld.x - 14), strich - 214), B.auf(t, seit + 0.3, 0.6));
    const nah = H().nah(qx, streifen.y - 6);   // knapp über dem Streifen: die Zeile darüber bleibt ganz draußen
    // etwas weiter weg, damit „Fertig – das Mikrofon ist eingerichtet“ und der Knopf „Fertig“ zugleich zu sehen sind
    const fertig = q.lage("fertig", q.sz.start) || { y: 550, h: 45 };
    const dialog = { ...H().schirm(fertig.y + fertig.h + 22 - 379), x: 160, w: 760 };
    return H().fahrt(t, [
      [0, dialog],
      [Z.tp + 0.15, H().schirm(92), 0.6],
      [Z.zaehl - 0.2, nah, 0.9],
      [Z.zus - 0.05, H().schirm(58), 0.85],
    ]);
  }

  // Zucker: was schon liegt, was das Kipferl beim Schlagen verliert, was beim Rutschen spritzt
  function stoesse(Z) {
    const s = [{ t: -20, x: KEK.x, y: 1150, n: 60, b: 260, v: 20, boden: 1180 }, { t: -20, x: 430, y: 1160, n: 40, b: 700, v: 10, boden: 1196 }];
    s.push({ t: Z.tp - 0.4, x: KIP.x, y: 990, n: 9, b: 220, v: 70 });
    for (let n = 0; Z.zaehl + n * Z.schlag < Z.ende; n++) s.push({ t: Z.zaehl + n * Z.schlag + 0.03, x: KIP.x + 30, y: 985, n: n % 2 ? 4 : 8, b: 270, v: 80 });
    s.push({ t: Z.hei + 0.04, x: KEK.x - 50, y: 1160, n: 34, b: 90, v: 230, boden: 1190 });
    s.push({ t: Z.hei + 0.36, x: KEK.x, y: 1155, n: 24, b: 200, v: 180, boden: 1188 });
    s.push({ t: Z.hei + 0.12, x: KIP.x, y: 990, n: 16, b: 250, v: 120 });
    return s;
  }

  // wann die Seite ihre Zählzahl wegnimmt
  const zahlWeg = (q, Z) => (q.sz.stellen?.einzaehlen || []).find((e) => !e.w && e.ab > Z.zaehl)?.ab ?? Z.s1;
  // solange die Seite zählt, liefert dieses Bild kurz danach die Noten unter ihrer Ziffer
  const zweitesBild = (t, q) => (q.stelle("einzaehlen", t) ? zahlWeg(q, zeiten(q)) + 0.1 : null);

  function zeichne(g, { t, sz, bild, zweites, q }) {
    const Z = zeiten(q), { kip, kek } = figuren(t, Z, q), K = kamera(t, Z, q);
    B.stube.zeichne(g, t, { fenster: [-40, 380, 260, 330] });
    B.stube.lacke(g, KEK.x - 6, KEK.y + 1, 150, B.auf(t, Z.hei, 0.25));

    // Handy: Licht auf „Fertig“
    const licht = B.fenster(t, Z.ab + 0.55, Z.tp + 0.12, 0.5, 0.22);
    const m = H().zeichne(g, bild, K, {
      innen: (g, m) => {
        const r = q.stelle("fertig", t) || (t < Z.tp ? q.lage("fertig", t) : null);   // nach dem Tipp ist der Knopf weg
        if (r && licht > 0) H().lichtkegel(g, m, [m.rect(r)], licht);
        // die Ziffer der Seite weg: an ihrer Stelle dieselben Noten ohne sie
        const z = q.stelle("einzaehlen", t);
        if (z && zweites) H().flicken(g, zweites, m, { x: z.x - 12, y: z.y - 12, w: z.w + 24, h: z.h + 24 });
      },
    });

    // ♪, „1“, „2“ groß – dort, wo die Seite zählt, aber ganz im Handybild
    const ez = q.lage("einzaehlen", t) || { x: 163, y: 313, w: 64, h: 153 };
    const [ex, ey] = m.punkt(ez.x + ez.w / 2, ez.y + ez.h / 2), rand = 180;   // Marke samt Überschwingen
    const zx = B.klemm(ex, m.x + rand, m.x + m.w - rand), zy = B.klemm(ey, m.y + rand, m.y + m.h - rand);
    B.beiwerk.zaehl(g, "♪", zx, zy, t, Z.tp + 0.2, Z.zaehl);
    B.beiwerk.zaehl(g, "1", zx, zy, t, Z.zaehl, Z.zaehl + Z.schlag);
    B.beiwerk.zaehl(g, "2", zx, zy, t, Z.zaehl + Z.schlag, Math.max(Z.s1 + 0.04, zahlWeg(q, Z)));

    B.beiwerk.zucker(g, t, stoesse(Z));
    const Pk = B.kipferl.zeichne(g, kip);
    B.zimtstange(g, kip, Pk);
    const w = (sz.wische || [])[0];
    kek.ohneArmL = B.beiwerk.fingerDa(t, Z.tp) || B.beiwerk.wischDa(t, w);
    const Pe = B.kekserl.zeichne(g, kek);

    // die Luft, die hineingeht: drei Zuglinien zum Mund
    const zug = B.fenster(t, Z.s1 - 0.95, Z.s1 - 0.12, 0.2, 0.12);
    if (zug > 0) {
      g.strokeStyle = "#8aa7bd"; g.lineWidth = 6; g.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        const u = (((t * 2.6 + i / 3) % 1) + 1) % 1, a = Math.PI * (1.04 + i * 0.13), weit = 215 - u * 130;
        const x = Pe.mund[0] + Math.cos(a) * weit, y = Pe.mund[1] + 6 + Math.sin(a) * weit * 0.75;
        g.globalAlpha = zug * Math.sin(Math.PI * u);
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - Math.cos(a) * 24 - 6, y - Math.sin(a) * 18 - 12, x - Math.cos(a) * 46, y - Math.sin(a) * 34); g.stroke();
      }
      g.globalAlpha = 1;
    }
    // ♪ schweben aus dem singenden Mund nach oben
    for (let i = 0; i < 14; i++) {
      const ab = Z.s1 + i * (Z.ende - Z.s1) / 14 + 0.1, u = (t - ab) / 1.3;
      if (u <= 0 || u >= 1 || Math.abs(ab - Z.hei - 0.3) < 0.45) continue;
      const seite = i % 2 ? 1 : -1;
      g.globalAlpha = Math.min(1, u * 5, (1 - u) * 2.5);
      B.beiwerk.note(g, Pe.mund[0] + seite * (130 + u * 52 + Math.sin(u * 7 + i) * 13), Pe.mund[1] - 30 - u * 105, 0.85 + B.streu(i, 9) * 0.35, B.figur.GLIED);
      g.globalAlpha = 1;
    }
    // Schweißperle nach dem Schreck
    const tropf = B.fenster(t, Z.hei + 0.75, Z.hei + 2.3, 0.2, 0.3);
    if (tropf > 0) {
      const [x, y] = B.figur.punkt(Pe.m, [306, 142 + (t - Z.hei - 0.75) * 24]);
      g.globalAlpha = tropf; B.fuelle(g, `M${x} ${y - 22} Q${x + 15} ${y + 2} ${x} ${y + 9} Q${x - 15} ${y + 2} ${x} ${y - 22} Z`, "#cfe6f5", "#6d93b0", 4); g.globalAlpha = 1;
    }

    B.beiwerk.finger(g, t, Z.tp, m.punkt(q.tipp("fertig").x, q.tipp("fertig").y), Pe.schulterL);
    if (w) {   // der Finger bleibt im Handy, unter dem Streifen
      const an = (x) => { const [px, py] = m.punkt(x, w.y); return [px, Math.min(py, m.y + m.h - 16)]; };
      B.beiwerk.wisch(g, t, w, an(w.x0), an(w.x1), Pe.schulterL);
    }
    const takt = t >= Z.s1 - Z.takt && t < Z.ende ? schlag(t, Z) : null;
    B.beiwerk.zeichenreihe(g, t, { aktiv: t >= Z.tp && t < Z.ende ? "aufnehmen" : null, puls: takt ? Math.pow(1 - takt.k, 3) : 0 });
    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  // für den Anschluss der nächsten Szene: Haltung und Zucker am Ende
  B.szenen[5] = { zeichne, zweitesBild, figuren: (t, q) => figuren(t, zeiten(q), q), stoesse: (q) => stoesse(zeiten(q)) };
})();
