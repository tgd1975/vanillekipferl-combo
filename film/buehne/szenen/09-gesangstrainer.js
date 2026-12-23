// Szene 9 „Gesangstrainer“: Zuckerguss-🎤, das f'' als Christbaumkugel, der Zielton am Handy, die Lebkuchenstufen,
// die Stimmlage – und das Kipferl brummt, dass die Kugeln klirren. Alle Zeiten kommen aus film.json.
"use strict";
(() => {
  const H = () => B.handy, O = () => B.orte, ZG = () => B.zuckerguss;
  const KIP = { x: 330, y: 1168, s: 1.0 }, KEK = { x: 800, y: 1168, s: 1.05 };     // in der Stube
  const KIPS = { x: 226, y: 1168, s: 0.8 }, KEKS = { x: 846, y: 1168, s: 0.85 };   // unter dem Handy

  function zeiten(q) {
    const a = q.sz.start, ev = (art) => (q.sz.ereignisse || []).filter((e) => e.art === art).map((e) => e.t);
    const ansicht = (id) => (q.sz.ansichten || []).find((x) => x.id === id)?.ab;
    const k = (i, f) => q.zeilen("K")[i]?.t ?? a + f;
    const z1 = k(1, 2), z2 = k(2, 7), z3 = k(3, 11);
    const zielton = Math.max(z1, ansicht("lied") ?? q.seit("zielton") ?? z1);   // die Seite zeigt das Lied schon früher
    const getroffen = q.seit("getroffen") ?? z2 - 1;
    const reihe = Math.max(z2 + 0.4, getroffen + 1.9);
    const seq = Math.max(ansicht("sequenz") ?? q.seit("sequenz") ?? z2 + 1.8, reihe + 0.3);
    const lage = ansicht("stimmlage") ?? q.seit("ergebnis") ?? z3;
    const brumm = ev("brumm")[0] ?? a + 15;
    // ein Klirren mit Dauer sind mehrere Anschläge hintereinander
    const anschlaege = (q.sz.ereignisse || []).filter((e) => e.art === "klirr").flatMap((e) => Array.from({ length: Math.round((e.dauer || 0) / 0.65) + 1 }, (_, i) => e.t + i * 0.65));
    const klirr = anschlaege.length ? anschlaege : [brumm + 0.7, brumm + 1.4, brumm + 2.1];
    // die fünf Töne hinauf und hinunter: aus den hörbaren Tönen, sonst gleichmäßig
    let toene = ev("ton").filter((t) => t >= seq - 0.2 && t < lage);
    if (toene.length < 9) toene = Array.from({ length: 9 }, (_, i) => seq + 0.25 + (i * (lage - seq - 0.45)) / 9);
    const antippen = B.t1.tipp(q, /f''/, a + 2, null, [220, 366]);   // der Knopf des f'' in der Tonreihe
    return { antippen, a, z1, z2, z3, zielton, handy: z1 - 0.35, getroffen, reihe, seq, lage, brumm, klirr, toene: toene.slice(0, 9) };
  }

  // wie weit das Handy da ist: 0 = Stube, 1 = Schirm
  const schirmDa = (t, Z) => B.bahn(t, [[Z.handy, 0], [Z.handy + 0.6, 1], [Z.getroffen + 0.1, 1], [Z.getroffen + 0.5, 0], [Z.reihe - 0.45, 0], [Z.reihe, 1], [Z.brumm - 0.7, 1], [Z.brumm - 0.2, 0]]);
  const stufenDa = (t, Z) => B.auf(t, Z.seq - 0.05, 0.3) * (1 - B.auf(t, Z.lage - 0.15, 0.3));

  // die Stufen: wo das Kekserl beim i-ten Ton steht (0 = Boden davor, 1..5 die Lebkuchen)
  const FOLGE = [1, 2, 3, 4, 5, 4, 3, 2, 1];
  const stufe = (k) => (k ? [512 + (k - 1) * 110, 1168 - 40 * k] : [396, 1168]);
  function huepfen(t, Z) {
    let von = 0, nach = 0, u = 1;
    for (let i = 0; i < FOLGE.length; i++) {
      const bis = Z.toene[i] ?? Z.lage, ab = bis - Math.min(0.19, i ? (bis - Z.toene[i - 1]) * 0.85 : 0.19);
      if (t >= ab) { von = i ? FOLGE[i - 1] : 0; nach = FOLGE[i]; u = B.klemm((t - ab) / (bis - ab)); }
    }
    const A = stufe(von), C = stufe(nach);
    return { x: B.misch(A[0], C[0], u), y: B.misch(A[1], C[1], u), sprung: Math.sin(Math.PI * u), steht: nach, u };
  }

  // die Kugel mit dem f'': hängt, fällt dem Kekserl in die Hände, fliegt wieder hinauf
  function kugelOrt(t, Z, haende) {
    const h = schirmDa(t, Z), haengt = [O().F2.x, O().F2.y - 760 * B.klemm(h * 1.4)];
    const faengt = B.bahn(t, [[Z.getroffen + 0.08, 0], [Z.getroffen + 0.46, 1, "gerade"]]), wirft = B.auf(t, Z.reihe - 0.45, 0.4);
    if (t < Z.getroffen + 0.08) return { p: haengt, band: true, inHand: 0 };
    if (t >= Z.brumm - 0.75) return { p: [O().F2.x, O().F2.y - 700 * (1 - B.federn(t - (Z.brumm - 0.7), 1.3, 5))], band: true, inHand: 0 };
    const oben = [haende[0], -220];
    const fall = faengt * faengt;
    const p = [B.misch(O().F2.x, haende[0], B.weich(faengt)), B.misch(-160, haende[1], fall)];
    return { p: [B.misch(p[0], oben[0], wirft), B.misch(p[1], oben[1], wirft)], band: false, inHand: faengt * (1 - wirft) };
  }

  // wie stark die Kugeln schwingen (beim Klirren)
  const klirrt = (t, Z) => Z.klirr.reduce((a, k) => a + (t > k ? Math.exp(-(t - k) * 2.2) : 0), 0);
  const brummt = (t, Z) => B.fenster(t, Z.brumm, Z.brumm + 2.9, 0.25, 0.35);

  function kipferl(t, Z) {
    const h = schirmDa(t, Z), st = stufenDa(t, Z);
    const p = B.kipferl.ruhe(t, B.misch(B.misch(KIP.x, KIPS.x, h), 172, st), KIP.y, B.misch(B.misch(KIP.s, KIPS.s, h), 0.7, st));
    p.hoch += Math.sin(Math.PI * h) * 34;
    B.kipferl.sprich(p, B.D.mund("K", t));
    p.blick = [0.85, -0.35];
    // „Ein Ton will nicht?“ – zeigt hinauf zur Kugel
    const zeigt = B.fenster(t, Z.a + 1.0, Z.handy + 0.1, 0.3, 0.3);
    if (zeigt > 0) { p.armR = [B.misch(p.armR[0], 478, zeigt), B.misch(p.armR[1], 108 + Math.sin(t * 9) * 8, zeigt)]; p.neig += 5 * zeigt; p.blick = [0.9, -0.6]; p.brauen += 6 * zeigt; }
    // erklärt: hörst ihn, singst nach, drüber oder drunter
    const erkl = B.fenster(t, Z.zielton + 0.3, Z.getroffen - 0.2, 0.35, 0.25);
    if (erkl > 0) {
      const horcht = B.fenster(t, Z.zielton + 0.2, Z.zielton + 1.2, 0.2);
      p.armL = [B.misch(p.armL[0], 80, horcht * erkl), B.misch(p.armL[1], 214, horcht * erkl)]; p.neig -= 6 * horcht;
      const wippe = B.fenster(t, Z.z1 + 2.9, Z.getroffen - 0.25, 0.25), auf = Math.sin((t - Z.z1 - 2.9) * 6.2);
      p.armR = [B.misch(p.armR[0], 488, erkl), B.misch(p.armR[1], 176 - wippe * auf * 82, erkl)];
      p.armL = [B.misch(p.armL[0], -4, wippe), B.misch(p.armL[1], 190 + auf * 82, wippe)];
      p.neig += wippe * auf * 5; p.brauen += 4 * erkl * Math.max(0, auf);
      p.blick = [0.6, -0.9];
    }
    // getroffen: klatscht
    const klatscht = B.fenster(t, Z.getroffen + 0.35, Z.reihe - 0.35, 0.2);
    if (klatscht > 0) {
      const auf = Math.abs(Math.sin((t - Z.getroffen) * 13));
      p.armL = [B.misch(p.armL[0], 424 - auf * 60, klatscht), B.misch(p.armL[1], 330, klatscht)]; p.armR = [B.misch(p.armR[0], 444 + auf * 34, klatscht), B.misch(p.armR[1], 330, klatscht)];
      p.armVorne = [true, true]; p.augen = "froh"; p.hoch += Math.abs(Math.sin((t - Z.getroffen) * 6.5)) * 22 * klatscht; p.mund = { art: "breit", auf: 0.7 };
    }
    // Tonreihe und Tonfolgen: dirigiert mit der Zimtstange
    const dirig = B.fenster(t, Z.reihe - 0.2, Z.lage - 0.1, 0.3, 0.3);
    p.stock = null;
    if (dirig > 0) {
      const schlag = Math.sin(t * 7.4);
      p.armR = [B.misch(p.armR[0], 470 + schlag * 22, dirig), B.misch(p.armR[1], 190 - Math.abs(schlag) * 66, dirig)];
      p.armVorne = [false, dirig > 0.5]; p.stock = { w: -0.9 - Math.abs(schlag) * 0.45, l: 172 * dirig };
      p.neig += schlag * 4 * dirig; p.hoch += Math.abs(schlag) * 8 * dirig; p.blick = [0.95, -0.2];
    }
    // Stimmlage: nickt dem Ergebnis zu
    if (t >= Z.lage && t < Z.brumm - 0.7) {
      const u = t - Z.lage, nick = B.buckel(u, 1.3, 0.35) + B.buckel(u, 1.75, 0.35);
      p.blick = u < 2.4 ? [0.5, -0.9] : [0.95, 0]; p.sy *= 1 - nick * 0.06; p.sx *= 1 + nick * 0.04; p.neig += nick * 5;
      const da = B.fenster(t, Z.lage + 0.2, Z.lage + 2.6, 0.3);
      p.armR = [B.misch(p.armR[0], 486, da), B.misch(p.armR[1], 150 + Math.sin(t * 6) * 10, da)];
      if (u > 1.3 && u < 2.4) { p.augen = "froh"; p.mund = { art: "offen", auf: 0.6 }; }
    }
    // Er will auch: holt tief Luft und brummt
    const luft = B.fenster(t, Z.brumm - 0.55, Z.brumm + 0.02, 0.4, 0.12);
    if (luft > 0) {
      p.sy *= 1 + luft * 0.17; p.sx *= 1 + luft * 0.1; p.hoch += luft * 22; p.augen = "froh"; p.mund = { art: "o", auf: 0.2 }; p.brauen += 12 * luft;
      p.armL = [B.misch(p.armL[0], 10, luft), B.misch(p.armL[1], 232, luft)]; p.armR = [B.misch(p.armR[0], 470, luft), B.misch(p.armR[1], 232, luft)];
    }
    const br = brummt(t, Z);
    if (br > 0) {
      const m = Math.max(B.D.mund("brumm", t).o, 0.6 * br);
      p.sy *= 1 - br * 0.09; p.sx *= 1 + br * 0.07; p.neig += Math.sin(t * 44) * 1.3 * br; p.dx += Math.sin(t * 53) * 4 * br;
      p.augen = "froh"; p.brauen = 2; p.mund = { art: "o", auf: 0.35 + m * 0.65 };
      p.armL = [B.misch(p.armL[0], 8, br), B.misch(p.armL[1], 318, br)]; p.armR = [B.misch(p.armR[0], 472, br), B.misch(p.armR[1], 318, br)];
      p.armVorne = [false, false];
    }
    // danach: zufrieden mit sich
    const stolz = B.auf(t, Z.brumm + 3.0, 0.3);
    if (stolz > 0) { p.augen = t > Z.brumm + 3.5 ? "normal" : "froh"; p.blick = [0.95, -0.05]; p.mund = { art: "offen", auf: 0.55 }; p.brauen += 4 * stolz; }
    return p;
  }

  function kekserl(t, Z) {
    const h = schirmDa(t, Z), st = stufenDa(t, Z);
    const p = B.kekserl.ruhe(t, B.misch(KEK.x, KEKS.x, h), KEK.y, B.misch(KEK.s, KEKS.s, h));
    p.hoch += Math.sin(Math.PI * h) * 40;
    p.blick = [-0.4, -0.7];
    // streckt sich nach der Kugel: Zehenspitzen, eine Handbreit fehlt
    const streckt = B.fenster(t, Z.a + 0.95, Z.handy + 0.15, 0.4, 0.3);
    if (streckt > 0) {
      const muehe = Math.sin((t - Z.a) * 17) * 0.5 + 0.5;
      p.armL = [B.misch(p.armL[0], 110 + muehe * 8, streckt), B.misch(p.armL[1], -18 - muehe * 16, streckt)];
      p.armR = [B.misch(p.armR[0], 356, streckt), B.misch(p.armR[1], 290, streckt)];
      p.hoch += (26 + muehe * 14) * streckt; p.sy *= 1 + 0.11 * streckt; p.sx *= 1 - 0.05 * streckt; p.neig -= 5 * streckt;
      p.fussL = [172, 352, 1.1 * streckt]; p.fussR = [248, 352, 1.1 * streckt];
      p.blick = [-0.55, -1]; p.brauen = { hoch: 9, schraeg: 0.9, bogen: 0.5 }; p.mund = { art: "o", auf: 0.1 + muehe * 0.25 };
      p.augen = muehe > 0.8 ? "froh" : "gross";
    }
    // hüpft ans Handy und tippt das f'' an
    if (Math.abs(t - Z.antippen.t) < 0.6) B.t1.satz(p, t, { t: Z.antippen.t, x: 885, hoehe: 150, halb: 0.28, von: p.x, nach: p.x });
    // hört den Ton, zieht sich hinauf: je näher, desto länger wird es
    const singt = B.fenster(t, Z.zielton + 0.55, Z.getroffen + 0.1, 0.3, 0.2);
    if (singt > 0) {
      const hoehe = B.weich((t - Z.zielton - 0.6) / Math.max(0.5, Z.getroffen - Z.zielton - 0.9)), m = B.D.mund("gesang", t).o;
      p.hoch += (hoehe * 30 + 4) * singt; p.sy *= 1 + (hoehe * 0.11 - 0.04) * singt; p.sx *= 1 - hoehe * 0.06 * singt;
      p.fussL = [172, 352, hoehe * 1.1]; p.fussR = [248, 352, hoehe * 1.1];
      p.armL = [B.misch(p.armL[0], 74 + hoehe * 40, singt), B.misch(p.armL[1], 270 - hoehe * 250, singt)];
      p.armR = [B.misch(p.armR[0], 346 - hoehe * 30, singt), B.misch(p.armR[1], 270 - hoehe * 90, singt)];
      p.mund = { art: "sing", auf: Math.max(0.35, Math.min(1, m * 1.1)) }; p.brauen = { hoch: 6 + hoehe * 10, schraeg: 0.8, bogen: 0.8 };
      p.augen = hoehe > 0.6 ? "froh" : "normal"; p.blick = [-0.5, -0.9];
      p.neig += Math.sin(t * 22) * 0.8 * hoehe;
    }
    const horcht = B.fenster(t, Z.zielton + 0.05, Z.zielton + 0.55, 0.2);
    if (horcht > 0) { p.neig += 9 * horcht; p.armR = [B.misch(p.armR[0], 340, horcht), B.misch(p.armR[1], 178, horcht)]; p.armVorne = [false, horcht > 0.3]; p.augen = "froh"; }
    // hält die Kugel
    const haelt = B.fenster(t, Z.getroffen + 0.1, Z.reihe - 0.15, 0.3, 0.25);
    if (haelt > 0) {
      p.armL = [B.misch(p.armL[0], 140, haelt), B.misch(p.armL[1], 336, haelt)]; p.armR = [B.misch(p.armR[0], 280, haelt), B.misch(p.armR[1], 336, haelt)];
      p.armVorne = [haelt > 0.4, haelt > 0.4]; p.hoch += Math.abs(Math.sin((t - Z.getroffen) * 7)) * 26 * haelt; p.neig += Math.sin((t - Z.getroffen) * 7) * 5 * haelt;
      p.augen = t > Z.getroffen + 0.7 ? "froh" : "gross"; p.mund = { art: "breit", auf: 0.8 }; p.brauen = { hoch: 10, schraeg: 0.2, bogen: 1 }; p.blick = [-0.2, 0.5];
    }
    // Tonreihe: zählt die grünen Töne mit dem Kopf mit
    if (t >= Z.reihe && t < Z.seq - 0.05) {
      p.neig += Math.sin(t * 9) * 5; p.hoch += Math.abs(Math.sin(t * 9)) * 14; p.mund = { art: "offen", auf: 0.25 + 0.3 * Math.abs(Math.sin(t * 9)) }; p.blick = [-0.5 + 0.3 * B.auf(t, Z.reihe, Z.seq - Z.reihe), -0.85];
    }
    // die Stufen hinauf und hinunter
    if (st > 0) {
      const hop = huepfen(t, Z);
      const zu = B.auf(t, Z.seq - 0.02, 0.22) * (1 - B.auf(t, (Z.toene[8] ?? Z.lage - 0.5) + 0.12, Math.max(0.2, Z.lage - (Z.toene[8] ?? Z.lage - 0.5) - 0.12)));
      p.x = B.misch(p.x, hop.x, zu); p.y = B.misch(p.y, hop.y, zu); p.s = B.misch(p.s, 0.72, zu);
      p.hoch += hop.sprung * 46 * zu; p.sy *= 1 + (hop.sprung * 0.09 - B.buckel(hop.u, 0.8, 0.4) * 0.1) * zu;
      p.fussL[1] -= hop.sprung * 34; p.fussR[1] -= hop.sprung * 34;
      p.armL = [B.misch(p.armL[0], 44, zu), B.misch(p.armL[1], 190 - hop.sprung * 90, zu)]; p.armR = [B.misch(p.armR[0], 376, zu), B.misch(p.armR[1], 190 - hop.sprung * 90, zu)];
      p.mund = { art: "sing", auf: 0.35 + 0.1 * hop.steht }; p.augen = hop.steht === 5 ? "froh" : "normal"; p.blick = [0.3, -0.5]; p.brauen = { hoch: 4 + hop.steht * 2, schraeg: 0.3, bogen: 0.9 };
    }
    // Stimmlage: „Am ehesten Sopran“ – stolz wie noch was
    if (t >= Z.lage && t < Z.brumm - 0.6) {
      const stolz = B.auf(t, Z.lage + 1.1, 0.35), liest = 1 - stolz;
      p.blick = [B.misch(-0.6, -0.1, stolz), B.misch(-0.95, -0.3, stolz)];
      p.mund = liest > 0.5 ? { art: "o", auf: 0.15 } : { art: "offen", auf: 0.55 };
      p.augen = t > Z.lage + 1.6 ? "froh" : "normal"; p.brauen = { hoch: 8, schraeg: 0.2, bogen: 1 };
      p.sy *= 1 + stolz * 0.07; p.sx *= 1 + stolz * 0.04; p.hoch += stolz * 12 + B.buckel(t, Z.lage + 1.15, 0.45) * 40; p.neig -= stolz * 5; p.schalWeit = stolz * 0.3;
      p.armR = [B.misch(p.armR[0], 240, stolz), B.misch(p.armR[1], 300, stolz)]; p.armL = [B.misch(p.armL[0], 92, stolz), B.misch(p.armL[1], 296, stolz)];
      p.armVorne = [false, stolz > 0.5];
    }
    // schaut zum Kipferl, was das jetzt vorhat
    if (t >= Z.brumm - 0.6 && t < Z.brumm + 0.3) { p.blick = [-1, 0.1]; p.brauen = { hoch: 9, schraeg: 0.5, bogen: 0.6 }; p.mund = { art: "o", auf: 0.1 }; p.augen = "gross"; }
    // Kopfhörer zuhalten
    const zu = B.fenster(t, Z.brumm + 0.25, Z.brumm + 3.0, 0.22, 0.35);
    if (zu > 0) {
      p.armL = [B.misch(p.armL[0], 96, zu), B.misch(p.armL[1], 178, zu)]; p.armR = [B.misch(p.armR[0], 324, zu), B.misch(p.armR[1], 178, zu)];
      p.armVorne = [zu > 0.4, zu > 0.4]; p.bogenL = -1; p.bogenR = 1;
      p.sy *= 1 - zu * 0.07; p.sx *= 1 + zu * 0.04; p.neig += 7 * zu + Math.sin(t * 40) * 1.2 * zu;
      p.haube += Math.min(1, klirrt(t, Z)) * -16 * zu; p.lidL = p.lidR = 0;
      p.augen = "froh"; p.brauen = { hoch: 4, schraeg: 1, bogen: 0.3 }; p.mund = { art: "zitter", auf: 0.2 };
    }
    // ein Auge auf, dann beide: war's das?
    if (t >= Z.brumm + 3.0) { const u = t - Z.brumm - 3.0; p.augen = "normal"; p.blick = [-1, -0.1]; p.lidL = u < 0.5 ? 0.9 * (1 - B.weich((u - 0.25) / 0.25)) : 0; p.blink = u < 0.6 ? 0 : p.blink; p.mund = u < 0.35 ? { art: "o", auf: 0.1 } : { art: "offen", auf: 0.45 }; p.brauen = { hoch: 6, schraeg: 0.3, bogen: 0.8 }; }
    return p;
  }

  function figuren(t, Z) {
    const kip = kipferl(t, Z), kek = kekserl(t, Z);
    B.nachschwung(kek, kekserl(t - 0.07, Z), kekserl(t - 0.14, Z));
    return { kip, kek };
  }

  function stoesse(Z) {
    const s = [{ t: -20, x: 540, y: 1150, n: 70, b: 900, v: 10, boden: 1194 }];
    s.push({ t: Z.a + 0.3, x: KIP.x, y: 990, n: 14, b: 300, v: 120 });
    s.push({ t: Z.handy + 0.6, x: KIPS.x, y: 1110, n: 16, b: 200, v: 110 });
    s.push({ t: Z.getroffen + 0.55, x: KIP.x, y: 990, n: 20, b: 300, v: 180 });
    s.push({ t: Z.lage + 1.35, x: KIPS.x, y: 990, n: 9, b: 220, v: 70 });
    for (let i = 0; i < 11; i++) s.push({ t: Z.brumm + 0.05 + i * 0.25, x: KIP.x, y: 1060, n: 9, b: 340, v: 130 });
    return s;
  }

  // Lebkuchenstufen mit weißem Zuckerguss
  function stufen(g, t, Z) {
    if (t < Z.seq - 0.05 || t > Z.lage + 0.2) return;
    for (let k = 1; k <= 5; k++) {
      const da = B.federn(t - (Z.seq - 0.05) - k * 0.03, 2.2, 9) * (1 - B.auf(t, Z.lage - 0.15 + k * 0.02, 0.22));
      if (da <= 0.01) continue;
      const [x, oben] = stufe(k), y = B.misch(1240, oben, da);
      B.rund(g, x - 54, y, 108, 1190 - y + 4, 14); g.fillStyle = "#9a5b2e"; g.fill(); g.strokeStyle = "#5f3517"; g.lineWidth = 5; g.stroke();
      g.strokeStyle = "#fffaf0"; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.moveTo(x - 42, y + 16);
      for (let i = 0; i < 6; i++) g.quadraticCurveTo(x - 42 + i * 14 + 7, y + 16 + (i % 2 ? -10 : 10), x - 42 + i * 14 + 14, y + 16);
      g.stroke();
      const hop = huepfen(t, Z);
      B.kreis(g, x, y + 46, 11, "#fffaf0");
      if (hop.steht === k && hop.u >= 1) B.beiwerk.funke(g, x + 40, y - 4, 18, B.HELL);
    }
  }

  function kamera(t, Z) {
    const seqCam = { x: 230, y: 40, w: 620, h: 640, rand: 16, r: 44, qx: 0, qy: 95, qw: 390 };
    const gross = H().fahrt(t, [
      [0, H().schirm(140)],
      [Z.zielton + 1.15, { x: 150, y: 80, w: 780, h: 774, rand: 16, r: 48, qx: 0, qy: 332, qw: 390 }, 0.85],
      [Z.reihe - 0.6, H().schirm(236), 0.01],
      [Z.seq - 0.05, seqCam, 0.4],
      [Z.lage - 0.1, H().schirm(116), 0.45],
    ]);
    const klein = { x: 872, y: 940, w: 84, h: 156, rand: 6, r: 14, qx: 0, qy: 0, qw: 390 };
    const h = schirmDa(t, Z);
    return h >= 0.999 ? gross : H().misch(klein, gross, B.weich(h));
  }

  // die Kugeln an der Decke; weg = 0..1 nach oben aus dem Bild
  function deckenKugeln(g, t, weg, stark) {
    for (const [i, [x, y, r, farbe]] of O().KUGELN.entries())
      O().kugel(g, x, y - weg * 700, r, farbe, { schwung: Math.sin(t * 1.5 + i * 1.7) * 0.025 + Math.sin(t * 17 + i * 2) * 0.11 * stark });
  }
  // was nach dieser Szene stehen bleibt: die Stube mit allen Kugeln (Szene 10 spritzt davor weiter)
  function ende(g, t) {
    O().stubeMitFenster(g, t);
    deckenKugeln(g, t, 0, 0);
    O().kugel(g, O().F2.x, O().F2.y, O().F2.r, "gold", { text: "f''" });
  }

  function klirren(g, t, Z) {
    for (const k of Z.klirr) {
      const u = (t - k) / 0.55;
      if (u < 0 || u >= 1) continue;
      for (const [x, y, r] of [...O().KUGELN.map((b) => [b[0], b[1], b[2]]), [O().F2.x, O().F2.y, O().F2.r]]) {
        g.strokeStyle = `rgba(122,74,32,${1 - u})`; g.lineWidth = 6; g.lineCap = "round";
        for (const a of [-2.7, -0.45, 0.35, 2.8]) { g.beginPath(); g.moveTo(x + Math.cos(a) * (r + 14 + u * 26), y + Math.sin(a) * (r + 14 + u * 26)); g.lineTo(x + Math.cos(a) * (r + 34 + u * 36), y + Math.sin(a) * (r + 34 + u * 36)); g.stroke(); }
        B.beiwerk.funke(g, x + r * 0.8, y - r * 0.8, 24 * B.buckel(u, 0, 1), "#fff");
      }
    }
  }

  // tiefe Wellen, die vom Kipferl ausgehen
  function wellen(g, t, Z, mitte) {
    const br = brummt(t, Z);
    if (br <= 0) return;
    for (let i = 0; i < 4; i++) {
      const u = (((t - Z.brumm) * 1.3 + i / 4) % 1 + 1) % 1, r = 130 + u * 330;
      g.strokeStyle = `rgba(95,53,23,${br * 0.7 * (1 - u)})`; g.lineWidth = 16 * (1 - u) + 3; g.lineCap = "round";
      for (const [a0, a1] of [[Math.PI * 0.86, Math.PI * 1.14], [-Math.PI * 0.14, Math.PI * 0.14], [-Math.PI * 0.68, -Math.PI * 0.32]]) { g.beginPath(); g.arc(mitte[0], mitte[1], r, a0, a1); g.stroke(); }
    }
    g.fillStyle = `rgba(95,53,23,${br})`; g.font = B.schrift(64, 800); g.textAlign = "center"; g.textBaseline = "middle";
    ["brrr", "mmm", "mmm"].forEach((w, i) => {
      const u = (((t - Z.brumm) * 0.9 + i / 3) % 1 + 1) % 1;
      g.globalAlpha = br * Math.sin(Math.PI * u);
      g.save(); g.translate(mitte[0] - 130 + i * 160 + Math.sin(t * 30 + i) * 5, mitte[1] - 200 - u * 110); g.rotate((i - 1) * 0.14);
      g.strokeStyle = "#fffaf0"; g.lineWidth = 12; g.lineJoin = "round"; g.strokeText(w, 0, 0); g.fillText(w, 0, 0); g.restore();
    });
    g.globalAlpha = 1;
  }

  function zeichne(g, { t, sz, bild, q }) {
    const Z = zeiten(q), A = ZG().zeiten(t - sz.start, 0), h = schirmDa(t, Z);
    let { kip, kek } = B.anschluss(t, sz, figuren(t, Z));
    const sack = ZG().halten(kip, t, A, "mikro");

    ZG().blende(g, t, A.u, () => O().stubeLeer(g, t), () => {
      const br = brummt(t, Z);
      g.save(); if (br > 0) g.translate(Math.sin(t * 49) * 3 * br, Math.cos(t * 41) * 2 * br);
      O().stubeMitFenster(g, t);
      g.restore();
      deckenKugeln(g, t, B.klemm(h * 1.3), br * Math.min(1.4, klirrt(t, Z) + 0.25));
    });
    // Handy
    if (h > 0.02) {
      const K = kamera(t, Z);
      H().zeichne(g, bild, K, {
        sauber: 30,
        innen: (g, m) => {
          const ziel = q.stelle("zielton", t), hin = q.stelle("hinweis", t), erg = q.stelle("ergebnis", t), bal = q.stelle("balken", t);
          const l1 = B.fenster(t, Z.zielton + 0.25, Z.zielton + 1.1, 0.25);
          if (ziel && l1 > 0) H().lichtkegel(g, m, [m.rect(ziel)], l1);
          const l2 = B.fenster(t, Z.lage + 0.45, Z.brumm - 0.8, 0.35);
          // „Am ehesten Sopran, danach Mezzosopran.“ (über den Balken) samt den Zeilen „Du“ und „Sopran“, scharf begrenzt:
          // darunter beginnt gleich „Mezzosopran“
          if (erg && bal && l2 > 0) H().lichtkegel(g, m, [m.rect({ x: erg.x, y: bal.y - 55, w: erg.w, h: 108 })], l2 * 0.7, 0.2);
          // getroffen: ein Glitzern auf dem Hinweis
          if (hin && t >= Z.getroffen && t < Z.getroffen + 0.6) {
            const [x, y] = m.punkt(hin.x + hin.w * 0.15, hin.y + 8);
            B.beiwerk.funke(g, x, y, 40 * B.buckel(t, Z.getroffen, 0.6), "#f2b92c"); B.beiwerk.funke(g, x + 420, y - 20, 28 * B.buckel(t, Z.getroffen + 0.1, 0.5), "#f2b92c");
          }
        },
      });
    }
    stufen(g, t, Z);
    B.beiwerk.zucker(g, t, B.liegengeblieben(sz).concat(stoesse(Z)));

    // die Kugel mit dem f'' – nach dem Treffer in den Händen
    const haendeP = B.kekserl.punkte(kek), haende = B.figur.punkt(haendeP.m, [210, 334]);
    const K2 = kugelOrt(t, Z, haende);
    const kugelZeichnen = () => {
      if (A.u <= 0.5 || K2.p[1] < -150) return;
      O().kugel(g, K2.p[0], K2.p[1], O().F2.r * B.misch(1, 0.86, K2.inHand), "gold", { text: "f''", band: K2.band, schwung: K2.band ? Math.sin(t * 1.3 + 2) * 0.02 + Math.sin(t * 16) * 0.1 * brummt(t, Z) * (klirrt(t, Z) + 0.25) : 0 });
    };
    if (K2.inHand < 0.5) kugelZeichnen();

    if (!sack || A.sackWeg > 0.5) ZG().sackZeichnen(g, t, sack);
    wellen(g, t, Z, [kip.x, 1040]);
    const knopf = H().masse(kamera(t, Z)).punkt(Z.antippen.x, Z.antippen.y), tippt = Math.abs(t - Z.antippen.t) < 0.3;
    if (tippt) B.t1.recken(kek, t, Z.antippen.t, knopf);
    const Pe = B.kekserl.zeichne(g, kek);
    if (tippt) B.t1.stups(g, t, Z.antippen.t, Pe.handL, knopf);
    if (K2.inHand >= 0.5) {
      kugelZeichnen();
      for (const hand of [Pe.handL, Pe.handR]) B.figur.hand(g, hand, 16 * kek.s, hand === Pe.handL ? -0.3 : Math.PI + 0.3, "#f0cf96", "#b98144");
    }
    const Pk = B.kipferl.zeichne(g, kip);
    B.zimtstange(g, kip, Pk);
    if (sack && A.sackWeg <= 0.5) {
      ZG().sackZeichnen(g, t, sack);
      for (const hand of [Pk.handL, Pk.handR]) B.figur.hand(g, hand, 19 * kip.s, -0.4, "#e0ad68", "#a9703a");
    }
    klirren(g, t, Z);
    // Töne schweben aus dem singenden Mund
    for (let i = 0; i < 6; i++) {
      const ab = Z.zielton + 0.75 + i * 0.42, u = (t - ab) / 1.1;
      if (u <= 0 || u >= 1 || ab > Z.getroffen - 0.3) continue;
      const seite = i % 2 ? 1 : -1;
      g.globalAlpha = Math.min(1, u * 5, (1 - u) * 2.5);
      B.beiwerk.note(g, Pe.mund[0] + seite * (120 + u * 40), Pe.mund[1] - 30 - u * 120, 0.9, B.figur.GLIED);
      g.globalAlpha = 1;
    }
    ZG().marke(g, t, "mikro", A, 1 - B.auf(t, sz.ende - 0.22, 0.2));
    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  B.szenen[9] = { zeichne, figuren: (t, q) => figuren(t, zeiten(q)), stoesse: (q) => stoesse(zeiten(q)), ende };
})();
