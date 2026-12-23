// Szene 4 „Mikrofon“: weiter, ⏺, der Mikro-Check. Das Handy fragt um Erlaubnis (das Fenster zeichnet die Bühne),
// vier Schritte im Zeitraffer, Kopfhörer auf, klatschen – bis das Kipferl in seiner Zuckerwolke verschwindet. Die Wolke
// sinkt als Lacke zu Boden; am Ende stehen Figuren und Kamera so, wie Szene 5 beginnt.
"use strict";
(() => {
  const KIP = { x: 244, y: 1168, s: 0.8 }, KEK = { x: 832, y: 1168, s: 0.85 };
  const FENSTER = [-40, 380, 260, 330];
  const H = () => B.handy;
  // die Oberkante liegt je Einstellung zwischen zwei Zeilen der Seite, damit keine halb abgeschnitten ist
  const OBEN = () => H().schirm(0), UNTEN = () => ({ ...H().schirm(486), h: 644 }), CHECK = () => H().schirm(246);
  const DIALOG = [540, 706];   // Mitte des Erlaubnisfensters

  const vorbild = () => { const s = B.t1.szene(3); return B.szenen[3].figuren(s.ende - 1 / B.D.fps, B.D.frage(s)); };

  function zeiten(q) {
    const sz = q.sz, ab = sz.start;
    const holz = B.t1.ereignis(sz, "holz", 0, ab + 0.6), aufn = B.t1.ereignis(sz, "glocke", 0, ab + 2.4, "aufnahme");
    // das Fenster kommt einen Augenblick nach dem Tipp: bis dahin ist das Kekserl vom Knopf herunter und verdeckt es nicht
    const frage = B.t1.ansichtAb(sz, "erlaubnis", ab + 4.8) + 0.35;
    const weg = (sz.ansichten || []).find((a) => a.id === "mikrocheck" && a.ab > frage)?.ab ?? ab + 8.6;
    const klatsch = (sz.ereignisse || []).filter((e) => e.art === "klatsch").map((e) => e.t);
    while (klatsch.length < 4) klatsch.push(ab + 12 + klatsch.length * 0.6);
    const punkte = q.seit("klatschPunkte") ?? ab + 11.8;
    return {
      ab, ende: sz.ende, frage, weg, klatsch,
      weiter: B.t1.tipp(q, /weiter/i, holz - 0.15, "weiter", [330, 82]),
      aufn: B.t1.tipp(q, /aufnehmen/i, aufn - 0.35, "aufnehmen", [28, 744]),
      ein: B.t1.tipp(q, /einschalten|mikro/i, frage - 0.3, "mikroEin", [238, 493]),
      ja: weg - 0.15,
      kopf: B.t1.tipp(q, /kopfh/i, punkte - 0.45, "kopfhoererJa", [139, 333]),
      fertigTipp: B.t1.tipp(q, /weiterCheck/, ab + 15.2, null, [315, 500]),
      ton: B.t1.ereignis(sz, "ton", 0, ab + 9.8),
      wolke: B.t1.zeile(q, "K", 5, ab + 14.4).t,
      wohin: q.lage("fertig", ab) || { y: 550, h: 45 },
      // wann der Mikro-Check zum nächsten Schritt blättert
      schritt2: (sz.ansichten || []).filter((a) => a.id === "mikrocheck")[1]?.ab ?? ab + 8.6,
      ton: q.seit("erkannt") ?? ab + 9.8, kopfFrage: q.seit("kopfhoererJa") ?? ab + 11,
      klatschen: q.seit("klatschPunkte") ?? ab + 11.4, fertig: (q.sz.stellen?.klatschPunkte || []).find((e) => !e.w && e.ab > ab)?.ab ?? ab + 15,
    };
  }

  // Die Kamera: vom Nah aus Szene 3 zur Kopfzeile, zur Knopfleiste, zum Mikro-Check – zuletzt der Dialog, mit dem
  // Szene 5 beginnt
  function kamera(t, Z) {
    const s3 = B.t1.szene(3), anfang = B.szenen[3].kamera(s3.ende - 1 / B.D.fps, B.D.frage(s3));
    const s5 = B.t1.szene(5), q5 = s5 && B.D.frage(s5), f = q5?.lage("fertig", s5.start) || { y: 550, h: 45 };
    const dialog = { ...H().schirm(f.y + f.h + 22 - 379), x: 160, w: 760 };
    // im Mikro-Check je Schritt ein anderer Ausschnitt; er wechselt mit der Seite
    const schritte = [[Z.schritt2, 229], [Z.ton, 265], [Z.kopfFrage, 220], [Z.klatschen, 277], [Z.fertig, 263]].map(([ab, qy]) => [ab - 0.04, H().schirm(qy), 0.03]);
    return H().fahrt(t, [[0, anfang], [Z.ab + 0.02, OBEN(), 0.3], [Z.weiter.t + 0.55, UNTEN(), 0.4], [Z.aufn.t, CHECK(), 0.35], ...schritte, [Z.ende - 0.75, dialog, 0.6]]);
  }

  // ------------------------------------------------------------------ die Sprünge
  const spruenge = (Z) => [
    { t: Z.weiter.t, x: 868, hoehe: 615, halb: 0.4, von: 938, nach: 660 },
    { t: Z.aufn.t, x: 448, hoehe: 250, halb: 0.34, von: 660, nach: 880 },   // und gleich einen Schritt zurück
    { t: Z.ein.t, x: 760, hoehe: 250, halb: 0.3, von: 880, nach: 640 },
    { t: Z.kopf.t, x: 546, hoehe: 560, halb: 0.38, von: 690, nach: 690 },
  ];

  // nach dem Klatschen noch „weiter ›“: ein kleiner Satz zum Knopf unten rechts im Dialog
  const schluss = (Z) => ({ t: Z.fertigTipp.t, x: 968, hoehe: 150, halb: 0.3, von: 690, nach: 690 });

  function kekserl(t, Z) {
    const p = B.kekserl.ruhe(t, KEK.x, KEK.y, KEK.s);
    p.kopfhoerer = false; p.blick = [-0.55, -0.75];
    const alle = [...spruenge(Z), schluss(Z)], s3 = alle[3];
    // wo es gerade steht: der letzte Sprung, der schon begonnen hat, sonst wie am Ende von Szene 3
    const sp = [...alle].reverse().find((x) => t > x.t - x.halb - 0.2);
    p.x = 938;
    if (sp) B.t1.satz(p, t, sp);
    if (t > Z.aufn.t - 0.1 && t < Z.aufn.t + 0.3) { p.blick = [-0.9, -0.3]; p.mund = { art: "offen", auf: 0.3 }; }

    // weicht vor dem Mikro-Check zurück
    const scheu = B.fenster(t, Z.aufn.t + 0.7, Z.ein.t - 0.55, 0.3, 0.2);
    if (scheu > 0) {
      p.neig += 10 * scheu; p.augen = "gross"; p.brauen = { hoch: 8, schraeg: 0.7 * scheu, bogen: 1 }; p.mund = { art: "zitter" };
      p.armL = [B.misch(p.armL[0], 176, scheu), B.misch(p.armL[1], 268, scheu)]; p.armR = [B.misch(p.armR[0], 248, scheu), B.misch(p.armR[1], 268, scheu)]; p.armVorne = [true, true]; p.blick = [-0.8, -0.6];
    }
    // das Erlaubnisfenster: der Finger schwebt unschlüssig zwischen den Knöpfen
    const unschluessig = B.fenster(t, Z.frage + 0.25, Z.ja - 0.45, 0.35, 0.2);
    const bei = B.fenster(t, Z.frage + 0.25, Z.ja + 0.2, 0.35, 0.25);
    if (bei > 0) p.x = B.misch(p.x, B.klemm(schwebt(t, Z)[0] + 130, 560, 760), B.auf(t, Z.frage + 0.1, 0.5));
    if (t > Z.ja + 0.2 && t < s3.t - s3.halb - 0.2) p.x = B.misch(760, 690, B.auf(t, Z.ja + 0.2, 0.5));
    if (bei > 0) {
      const ziel = schwebt(t, Z), P = B.kekserl.punkte(p), lang = B.figur.punkt(P.m, p.armL);
      p.armL = { w: [B.misch(lang[0], ziel[0] + 24, bei), B.misch(lang[1], ziel[1] + 36, bei)] }; p.armVorne = [true, p.armVorne[1]];
      p.blick = [B.klemm((ziel[0] - p.x) / 160, -1, 1), -0.8];
    }
    if (unschluessig > 0) {
      p.augen = "gross"; p.brauen = { hoch: 6, schraeg: 0.85 * unschluessig, bogen: 1 }; p.mund = { art: "sorge", auf: 0.2 };
      p.neig += Math.sin((t - Z.frage) * 3.4) * 7 * unschluessig;
    }
    // Sag ja: Blick zum Kipferl, dann Entschluss
    if (t > Z.ja - 1.0 && t < Z.ja - 0.45) p.blick = [-1, 0.05];
    if (t >= Z.ja - 0.4 && t < Z.ja + 0.5) { p.mund = { art: "offen", auf: 0.45 }; p.augen = "froh"; }
    // singt den Ton
    const singt = B.fenster(t, Z.ton - 0.05, Z.ton + 0.9, 0.15, 0.15);
    if (singt > 0) {
      p.augen = "froh"; p.mund = { art: "sing", auf: 0.8 * singt }; p.brauen = { hoch: 9, schraeg: 0.35, bogen: 1 };
      p.sy *= 1 + 0.09 * singt; p.neig -= 7 * singt; p.hoch += 14 * singt;
      p.armR = [B.misch(p.armR[0], 372, singt), B.misch(p.armR[1], 176, singt)]; p.armL = [B.misch(p.armL[0], 150, singt), B.misch(p.armL[1], 268, singt)]; p.armVorne = [true, false];
    }
    // Kopfhörer: fallen nach dem Sprung auf die Haube
    const auf = s3.t + s3.halb;
    if (t >= s3.t + 0.12) {
      p.kopfhoerer = true;
      p.kopfhoererHoch = t < auf ? 210 * (1 - B.weich((t - s3.t - 0.12) / (auf - s3.t - 0.12))) : -12 * B.buckel(t, auf, 0.22);
      const sitzt = B.buckel(t, auf, 0.3);
      p.haube += sitzt * 9; p.sy *= 1 - sitzt * 0.07;
      if (t > auf && t < auf + 0.45) p.augen = "froh";
    }
    // klatscht mit
    const k = klatschen(t, Z);
    if (k.da > 0) {
      const zu = k.zu;
      p.armL = [B.misch(p.armL[0], B.misch(86, 196, zu), k.da), B.misch(p.armL[1], 292, k.da)];   // vor dem Schal, weit unter dem Mund
      p.armR = [B.misch(p.armR[0], B.misch(334, 224, zu), k.da), B.misch(p.armR[1], 292, k.da)];
      p.armVorne = [true, true]; p.augen = "froh"; p.mund = { art: "lach" }; p.hoch += k.schlag * 16; p.sy *= 1 - k.schlag * 0.04;
    }
    // dann schaut es verblüfft zur Wolke
    const staunt = B.auf(t, Z.klatsch[Z.klatsch.length - 1] + 0.35, 0.4) * (1 - B.auf(t, Z.ende - 0.7, 0.3));
    if (staunt > 0) { p.blick = [-1, 0.1]; p.augen = "gross"; p.brauen = { hoch: 10 * staunt, schraeg: 0.2, bogen: 1 }; p.mund = { art: "o", auf: 0.25 * staunt }; p.neig -= 5 * staunt; }
    return p;
  }
  // wohin der zögernde Finger gerade zeigt (Bild)
  function schwebt(t, Z) {
    const [dx, dy] = B.requisiten.erlaubnis.knopf(DIALOG[0], DIALOG[1], "nein");
    const [jx, jy] = B.requisiten.erlaubnis.knopf(DIALOG[0], DIALOG[1], "ja");
    const u = t - Z.frage - 0.5;
    let wo = 0.5 + 0.5 * Math.cos(Math.max(0, u) * 3.4);   // 1 = ja, 0 = nein
    wo = B.misch(wo, 1, B.auf(t, Z.ja - 0.45, 0.3));
    const druck = B.buckel(t, Z.ja - 0.1, 0.2);
    return [B.misch(dx, jx, wo), B.misch(dy, jy, wo) + 46 - Math.sin(Math.PI * wo) * 24 - 40 * B.fenster(t, Z.ja - 0.15, Z.ja + 0.1, 0.08) + druck * 6];
  }
  function klatschen(t, Z) {
    const da = B.fenster(t, Z.klatsch[0] - 0.45, Z.klatsch[Z.klatsch.length - 1] + 0.25, 0.2, 0.2);
    let zu = 0, schlag = 0, n = 0;
    // ganz zusammen (zu = 1) beim Klatschton k, zwei Bilder lang
    for (const k of Z.klatsch) { zu = Math.max(zu, B.fenster(t, k - 0.18, k + 0.18, 0.16, 0.14)); schlag = Math.max(schlag, B.buckel(t, k - 0.02, 0.18)); if (t >= k) n++; }
    return { da, zu, schlag, n };
  }

  function kipferl(t, Z) {
    const p = B.kipferl.ruhe(t, KIP.x, KIP.y, KIP.s);
    B.kipferl.sprich(p, B.D.mund("K", t));
    // hüpft von den Noten zurück an seinen Platz
    const von = vorbild().kip.x;
    p.x = von;
    B.t1.huepfen(p, t, [[Z.ab + 0.05, 0.45, KIP.x, 120]]);
    p.blick = [0.75, -0.45]; p.brauen += 3;
    const weist = B.fenster(t, Z.ab + 0.55, Z.weiter.t + 0.5, 0.25) + B.fenster(t, Z.weiter.t + 1.0, Z.aufn.t + 0.4, 0.25);
    p.armR = [B.misch(p.armR[0], 500, weist), B.misch(p.armR[1], 120, weist)];
    const erklaert = B.fenster(t, Z.frage, Z.ja - 1.0, 0.3);
    p.armL = [B.misch(p.armL[0], -4, erklaert), B.misch(p.armL[1], 170 + Math.sin(t * 5) * 14, erklaert)];
    if (erklaert > 0.5) p.blick = [0.7, -0.15];
    // „Sag ja!“: nickt, dass es staubt
    const nickt = B.fenster(t, Z.ja - 0.95, Z.ja - 0.05, 0.15, 0.15);
    if (nickt > 0) {
      const n = Math.sin((t - Z.ja) * 17);
      p.neig += n * 15 * nickt; p.sy *= 1 - Math.abs(n) * 0.09 * nickt; p.hoch += Math.abs(n) * 22 * nickt; p.augen = "froh"; p.mund = { art: "offen", auf: 0.7 };
      p.armL = [B.misch(p.armL[0], -6, nickt), B.misch(p.armL[1], 150, nickt)]; p.armR = [B.misch(p.armR[0], 486, nickt), B.misch(p.armR[1], 150, nickt)];
    }
    // zählt an den vier Schritten mit und freut sich am Ton
    if (t > Z.ton - 0.1 && t < Z.ton + 1.0) { p.augen = "froh"; p.neig += Math.sin(t * 6) * 6; }
    const k = klatschen(t, Z);
    if (k.da > 0) {
      p.armL = [B.misch(p.armL[0], B.misch(70, 226, k.zu), k.da), B.misch(p.armL[1], 176, k.da)];
      p.armR = [B.misch(p.armR[0], B.misch(410, 254, k.zu), k.da), B.misch(p.armR[1], 176, k.da)];
      p.bogenL = 1 - 2 * k.zu * k.da; p.bogenR = -p.bogenL;   // Ellbogen nach oben, nicht über die Brauen
      p.armVorne = [true, true]; p.augen = "froh"; p.mund = { art: "offen", auf: 0.65 }; p.hoch += k.schlag * 26; p.sy *= 1 - k.schlag * 0.05;
    }
    return p;
  }

  function figuren(t, q) {
    const Z = zeiten(q), kek = kekserl(t, Z);
    B.nachschwung(kek, kekserl(t - 0.07, Z), kekserl(t - 0.14, Z));
    return { kip: kipferl(t, Z), kek };
  }

  const eigene = (Z) => [
    ...spruenge(Z).map((s) => ({ t: s.t + s.halb, x: s.nach, y: 1150, n: 16, b: 250, v: 140 })),
    ...[0, 1, 2, 3].map((i) => ({ t: Z.ja - 0.85 + i * 0.2, x: KIP.x + (i % 2 ? 60 : -40), y: 990, n: 14, b: 240, v: 100 })),
    ...Z.klatsch.map((k, i) => ({ t: k + 0.02, x: KIP.x, y: 1040, n: 30 + i * 14, b: 260 + i * 60, v: 180 + i * 40 })),
  ];
  // was am Ende liegt, sind die Häufchen, mit denen Szene 5 anfängt
  const haeufchen = () => { const s = B.t1.szene(5); return s && B.szenen[5] ? B.szenen[5].stoesse(B.D.frage(s)).slice(0, 2) : []; };
  const stoesse = () => haeufchen();

  // die Wolke: mit jedem Klatscher größer, dann sinkt sie zu Boden und zieht zum Kekserl hin
  function wolke(g, t, Z) {
    const k = klatschen(t, Z);
    if (!k.n) return;
    let gross = 0;
    for (const x of Z.klatsch) gross += B.federn(t - x, 2.4, 7) * (t >= x ? 1 : 0) / Z.klatsch.length;
    const sinkt = B.auf(t, Z.wolke + 0.55, 0.85), deck = B.klemm(0.2 + gross * gross * 1.1) * (1 - B.auf(t, Z.wolke + 1.05, 0.45));
    if (deck <= 0.01) return;
    const husten = B.D.mund("K", t).o * (t >= Z.wolke ? 1 : 0);
    const x = B.misch(KIP.x, 470, sinkt) + Math.sin(t * 40) * 9 * husten, y = B.misch(1110 - gross * 50, 1190, sinkt) - husten * 16;
    const rx = B.misch(40 + gross * gross * 260, 520, sinkt), ry = B.misch(30 + gross * gross * 170, 92, sinkt);
    B.requisiten.wolke(g, t, x, y, rx, ry, deck, 7, 40);
  }

  function zeichne(g, { t, sz, bild, q }) {
    const Z = zeiten(q), F = B.anschluss(t, sz, figuren(t, q), 0.3);
    const { kip, kek } = B.t1.hinueber(t, sz, F, 5, 0.6), K = kamera(t, Z);
    B.stube.zeichne(g, t, { fenster: FENSTER });
    const lackeAb = Z.wolke + 0.75;
    if (t > lackeAb) B.stube.lacke(g, KEK.x - 6, KEK.y + 1, 150 * B.weich((t - lackeAb) / 0.7), 0);
    // Licht auf den Knopf, um den es geht
    const lichter = [["weiter", Z.weiter.t], ["aufnehmen", Z.aufn.t], ["mikroEin", Z.ein.t], ["kopfhoererJa", Z.kopf.t]];
    const m = H().zeichne(g, bild, K, {
      innen: (g, m) => {
        for (const [name, T] of lichter) {
          const u = B.fenster(t, T - 0.35, T + 0.1, 0.25, 0.15), r = u > 0 ? q.stelle(name, t) || (t < T ? q.lage(name, t) : null) : null;
          if (r) H().lichtkegel(g, m, [m.rect(r)], u);
        }
        const frage = B.fenster(t, Z.frage, Z.weg - 0.05, 0.2, 0.15);   // die Seite wartet
        if (frage > 0) { g.fillStyle = `rgba(30,18,8,${0.5 * frage})`; g.fillRect(m.x, m.y, m.w, m.h); }
      },
    });

    // vorher Gerieseltes bleibt, bis die Wolke den Boden deckt; dann liegen dort die Häufchen für Szene 5
    const gedeckt = Z.wolke + 0.95;
    B.beiwerk.zucker(g, t, t < gedeckt ? B.szenen[3].stoesse(B.D.frage(B.t1.szene(3))).concat(eigene(Z)) : haeufchen());

    const dialog = B.federn(t - Z.frage, 2.6, 8) * (t >= Z.frage ? 1 : 0) * (1 - B.auf(t, Z.weg - 0.06, 0.14));
    const u = t - Z.frage, ziel = schwebt(t, Z), jaKnopf = B.requisiten.erlaubnis.knopf(DIALOG[0], DIALOG[1], "ja");
    B.requisiten.erlaubnis(g, DIALOG[0], DIALOG[1], dialog, { gedrueckt: t >= Z.ja - 0.1 ? "ja" : null, wackel: u > 0.4 && t < Z.ja - 0.4 ? (Math.abs(ziel[0] - jaKnopf[0]) < 140 ? "ja" : "nein") : null });

    B.kipferl.zeichne(g, kip);
    const P = B.kekserl.punkte(kek);
    // zum Knopf recken: am höchsten Punkt jedes Sprungs und beim ⏺
    const taster = [Z.weiter, Z.aufn, Z.ein, Z.kopf].map((x) => ({ T: x.t, ziel: m.punkt(x.x, x.y) }));
    const jetzt = taster.find((x) => Math.abs(t - x.T) < 0.3);
    if (jetzt && P) B.t1.recken(kek, t, jetzt.T, jetzt.ziel);
    const fertig = { T: Z.fertigTipp.t, ziel: m.punkt(Z.fertigTipp.x, Z.fertigTipp.y) };
    B.t1.strecken(kek, t, fertig.T, fertig.ziel);
    const Pe = B.kekserl.zeichne(g, kek);
    for (const x of taster) B.t1.stups(g, t, x.T, Pe.handL, x.ziel);
    B.t1.stups(g, t, fertig.T + 0.04, Pe.handL, fertig.ziel);
    // der Finger über dem Erlaubnisfenster
    const bei = B.fenster(t, Z.frage + 0.25, Z.ja + 0.2, 0.35, 0.25);
    if (bei > 0.6) {
      const [hx, hy] = Pe.handL;
      g.lineCap = "round";
      for (const [breit, farbe] of [[21, "#b98144"], [13, "#f0cf96"]]) { g.strokeStyle = farbe; g.lineWidth = breit; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx - 12, hy - 36); g.stroke(); }
    }
    // Schweißperle beim Überlegen
    const tropf = B.fenster(t, Z.frage + 0.8, Z.ja - 0.3, 0.2, 0.2);
    if (tropf > 0) {
      const [x, y] = B.figur.punkt(Pe.m, [306, 136 + ((t - Z.frage - 0.8) % 1.2) * 34]);
      g.globalAlpha = tropf; B.fuelle(g, `M${x} ${y - 22} Q${x + 15} ${y + 2} ${x} ${y + 9} Q${x - 15} ${y + 2} ${x} ${y - 22} Z`, "#cfe6f5", "#6d93b0", 4); g.globalAlpha = 1;
    }
    // der gesungene Ton
    for (let i = 0; i < 3; i++) {
      const n = (t - Z.ton - i * 0.28) / 0.9;
      if (n <= 0 || n >= 1) continue;
      g.globalAlpha = Math.min(1, n * 5, (1 - n) * 2.5);
      B.beiwerk.note(g, Pe.mund[0] - 120 - n * 70 + i * 16, Pe.mund[1] - 30 - n * 110 + Math.sin(n * 7 + i) * 10, 1.1, B.figur.GLIED);
      g.globalAlpha = 1;
    }
    // Klatschen: kleine helle Striche neben und unter den Händen – nach oben wäre das Gesicht
    for (const k of Z.klatsch) {
      const n = (t - k + 0.02) / 0.3;
      if (n < 0 || n >= 1) continue;
      g.lineCap = "round"; g.globalAlpha = Math.min(1, (1 - n) * 1.6);
      const [ax, ay] = Pe.handL, [bx, by] = Pe.handR, x = (ax + bx) / 2, y = (ay + by) / 2;
      for (const [breit, farbe] of [[13, "#8f4b10"], [6, "#fffaf0"]]) {
        g.strokeStyle = farbe; g.lineWidth = breit;
        for (const seite of [-1, 1]) for (const a of [-0.24, 0.24, 0.72]) {
          const dx = seite * Math.cos(a), dy = Math.sin(a), r = 40 + n * 24;
          g.beginPath(); g.moveTo(x + dx * r, y + dy * r); g.lineTo(x + dx * (r + 24), y + dy * (r + 24)); g.stroke();
        }
      }
      g.globalAlpha = 1;
    }
    wolke(g, t, Z);

    B.t1.reihe(g, t);
    B.t1.flug(g, t, "weiter", H().masse(OBEN()).punkt(Z.weiter.x, Z.weiter.y), 0.32);
    B.t1.flug(g, t, "aufnehmen", H().masse(UNTEN()).punkt(Z.aufn.x, Z.aufn.y), 0.36);
    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  B.szenen[4] = { zeichne, figuren, stoesse, kamera: (t, q) => kamera(t, zeiten(q)) };
})();
