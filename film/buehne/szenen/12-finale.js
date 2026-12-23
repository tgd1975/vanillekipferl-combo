// Szene 12, Finale: Aus der Tür der Straßenbahn wird die Weihnachtsstube. Die ganze Combo singt und spielt die letzten
// Takte, die Kamera fährt an allen vorbei, am Handy stehen zwei Sterne und Silber, die Zeichen hängen als Girlande über
// dem Christbaum, darunter die Adresse. Dann kommt eine Menschenhand – und nimmt doch nur einen Lebkuchen.
"use strict";
(() => {
  const C = () => B.combo, O = () => B.orte, H = () => B.handy;
  const ADRESSE = "tgd1975.github.io/vanillekipferl-combo";
  // wer wo steht: [x, Füße, Größe]
  const PLATZ = {
    alt1: [104, 806, 0.92], alt2: [272, 806, 0.92], bass: [812, 806, 0.92], mundharmonika: [980, 806, 0.92],
    "uke-high": [108, 992, 0.98], "uke-low": [270, 992, 0.98], gitarre: [660, 992, 1.02], "e-bass": [1008, 992, 0.96],
    klavier: [90, 1170, 0.92], schuettelei: [948, 1170, 1.06],
  };
  const KIP = { x: 256, y: 1176, s: 0.6 }, KEK = { x: 758, y: 1168, s: 0.68 }, PULT = 504;
  // der Christbaum steht ein Stück weiter hinten: kleiner, der Fuß höher
  const BAUM = { x: 540, y: 926, s: 0.8 };
  const HOCKER = [856, 908];
  // das Handy am Notenständer (zeigt die Noten) und groß davor (zeigt Sterne und Silber)
  // am Notenständer, quer: beim Singen die letzte Notenzeile, danach die Meldung in ganzer Breite
  const KLEIN = { x: PULT - 125, y: 964, w: 250, h: 150, rand: 8, r: 20, qx: 60, qy: 174, qw: 270 };
  const DANACH = { ...KLEIN, qx: 0, qy: 217, qw: 390 };
  // groß davor zeigt es genau das, worum es geht: von den Sternen bis zum Abzeichen (aus den Stellen der Seite)
  const nahe = new Map();
  function nahKamera(q, ab) {
    const da = ["sterne", "medaille"].map((n) => q.lage(n, ab)).filter(Boolean);
    const qy = da.length ? Math.min(...da.map((r) => r.y)) - 12 : 219, unten = da.length === 2 ? Math.max(...da.map((r) => r.y + r.h)) + 10 : qy + 152;
    const w = 1000, rand = 18, h = Math.min(900, Math.round((unten - qy) * (w - 2 * rand) / 390 + 2 * rand));
    const k = qy + "," + h;
    if (!nahe.has(k)) nahe.set(k, { x: 40, y: Math.round(560 - h / 2), w, h, rand, r: 42, qx: 0, qy, qw: 390 });
    return nahe.get(k);
  }

  function zeiten(q) {
    const a = q.sz.start, ende = q.sz.ende, ev = q.sz.ereignisse || [];
    const glocke = (z, sonst) => ev.find((e) => e.art === "glocke" && e.zeichen === z)?.t ?? sonst;
    const ke = q.zeile("KE", 0).t, satz = q.zeile("K", 0).t;
    const mikro = glocke("mikro", satz + 0.4), play = glocke("play", satz + 1.6), auf = glocke("aufnahme", satz + 3.4);
    const hand = ke - 0.45;   // die Hand kommt, gleich darauf ruft das Kekserl
    const nehmen = Math.min(ke + 2.45, ende - 1.9);
    const singt = Math.max(a + 6, ...(q.sz.zeilen || []).flatMap((z) => z.silben || []).map((x) => x.t + x.dauer));
    // das Handy wird groß, sobald die Seite die Meldung zeigt, und geht zurück, wenn die Girlande erklärt ist
    const meldung = (q.sz.ansichten || []).find((x) => x.id === "meldung")?.ab;
    const nah = meldung > a + 5 ? meldung : satz - 1.2, nahWeg = Math.max(satz + 1.1, nah + 2.2);
    return { a, ende, satz, ke, mikro, play, auf, weiter: B.misch(play, auf, 0.55), hand, nehmen, froh: nehmen + 0.75,
      singt, nah, nahWeg, fahrt: Math.min(a + 5, satz - 5), girlande: satz - 0.15 };
  }
  // Mund je Stimme aus film.combo
  function stimme(id, t) {
    const w = B.D.film.mund?.combo?.[id]; if (!w) return 0;
    const x = t * B.D.fps, i = B.klemm(Math.floor(x + 1e-6), 0, w.length - 1), j = Math.min(i + 1, w.length - 1);
    return B.misch(w[i] || 0, w[j] || 0, B.klemm(x - Math.floor(x + 1e-6)));
  }
  // der Takt läuft, solange gesungen wird; danach bleibt er beim Atmen
  const taktBei = (t, Z) => (t - Z.a) / 1.2;
  const musik = (t, Z) => 1 - B.auf(t, Z.singt - 0.4, 0.45);
  // beim Schreck steht alles still; danach geht es weiter
  const still = (t, Z) => (t > Z.hand + 0.2 && t < Z.nehmen + 0.55 ? Z.hand + 0.2 : t);
  const duck = (t, Z) => B.bahn(t, [[Z.hand + 0.12, 0], [Z.hand + 0.42, 1, "aus"], [Z.nehmen + 0.35, 1], [Z.nehmen + 0.95, 0, "schwupp"]]);
  const schreck = (t, Z) => t > Z.hand + 0.12 && t < Z.nehmen + 0.6;

  // ------------------------------------------------------------------ die Menschenhand: Weg der Stelle, an der sie zugreift
  function handLage(t, Z) {
    const g = [HOCKER[0], HOCKER[1] - 40];
    if (t < Z.hand || t > Z.nehmen + 1.15) return null;
    const p = B.bahn(t, [[Z.hand, [1330, 80]], [Z.hand + 0.85, [700, 640], "aus"], [Z.hand + 1.35, [560, 700]], [Z.hand + 1.95, [930, 660]], [Z.nehmen - 0.05, [g[0], g[1]]], [Z.nehmen + 0.12, [g[0], g[1] + 4]], [Z.nehmen + 0.55, [860, 660], "aus"], [Z.nehmen + 1.15, [1360, 380]]]);
    return { p, w: -0.82 + Math.sin(t * 2.2) * 0.05, auf: B.bahn(t, [[Z.hand, 0.6], [Z.hand + 1.3, 1], [Z.nehmen - 0.1, 1], [Z.nehmen + 0.1, 0.25]]), haelt: t >= Z.nehmen + 0.08 };
  }

  // ------------------------------------------------------------------ die zehn Kekse
  function combo(g, t, Z, id, hand) {
    const [x, y, s] = PLATZ[id], i = Object.keys(PLATZ).indexOf(id), tf = still(t, Z), takt = taktBei(tf, Z), mu = musik(tf, Z), d = duck(t, Z);
    const m = schreck(t, Z) ? 0 : stimme(id, t);
    const froh = B.auf(t, Z.froh, 0.3);
    const wiegt = Math.sin(takt * Math.PI + (i % 2) * 0.6);
    const hoch = Math.abs(Math.sin(takt * Math.PI)) * 7 * mu + B.buckel(t, Z.froh + B.streu(i, 31) * 0.25, 0.42) * 34;
    const blick = schreck(t, Z) && hand ? [(hand.p[0] - x) / 260, (hand.p[1] - (y - 120)) / 260]
      : t > Z.girlande && t < Z.girlande + 1.4 ? [0, -0.9]
      : mu > 0.5 ? [(KIP.x - x) / 420, (KIP.y - 100 - (y - 120)) / 700] : [Math.sin(t * 0.7 + i * 2) * 0.35, 0.05];
    const augen = schreck(t, Z) ? "gross" : (froh > 0.5 || (mu > 0.5 && B.wander(t * 0.9, i * 3) > 0.45)) ? "froh" : "normal";
    // das Kokosbusserl schüttelt mit dem ganzen Körper
    const wild = id === "schuettelei" && !schreck(t, Z) ? Math.max(B.klemm(m * 1.4) * 0.75, B.fenster(t, Z.fahrt + 3.2, Z.nah + 0.7, 0.3), B.fenster(t, Z.froh, Z.ende - 0.7, 0.2, 0.4)) : 0;
    C().keks(g, id, { x: x + wiegt * 4 * mu, y, s, t: tf, m, takt, blick, augen, duck: d, hoch, neig: wiegt * 3.2 * mu + Math.sin(tf * 1.3 + i) * 1.1, saat: i + 11, schuettelt: wild });
  }

  // ------------------------------------------------------------------ Kipferl: dirigiert, erklärt, duckt sich
  function kipferl(t, Z, hand) {
    const tf = still(t, Z), d = duck(t, Z), takt = taktBei(tf, Z), mu = musik(tf, Z);
    const p = B.kipferl.ruhe(tf, KIP.x, KIP.y, KIP.s);
    // Dirigieren: unten auf die Zählzeit, dann im Bogen hinauf
    const ph = takt * Math.PI, ex = 486 + Math.sin(ph) * 52, ey = 96 + Math.abs(Math.sin(ph)) * 130;
    const ruf = B.auf(t, Z.satz - 0.35, 0.35) * (1 - B.auf(t, Z.ke - 0.7, 0.4));
    p.armR = [B.misch(B.misch(472, ex, mu), 494, ruf), B.misch(B.misch(286, ey, mu), 130, ruf)];
    p.armL = [B.misch(30, 2 - Math.sin(ph) * 26, mu), B.misch(296, 214 - Math.abs(Math.cos(ph)) * 44, mu)];
    p.bogenR = -1; p.armVorne = [false, true];
    // die Zimtstange zeigt beim Erklären auf das Zeichen, das gerade klingt
    const zx = B.bahn(t, [[Z.mikro - 0.4, 174], [Z.play - 0.3, 174], [Z.play, 366], [Z.weiter - 0.3, 366], [Z.weiter, 596], [Z.auf - 0.3, 596], [Z.auf, 868]]);
    const hx = KIP.x + 120, hy = KIP.y - 140;
    const zeigt = Math.atan2(150 - hy, zx - hx);
    const dirig = -1.2 + Math.sin(ph + 0.6) * 0.5;
    p.stock = { w: B.misch(B.misch(-1.4, dirig, mu), zeigt, ruf), l: B.misch(150, 190, ruf) };
    p.neig = B.misch(p.neig, Math.sin(ph) * 4, mu);
    p.hoch += Math.abs(Math.sin(ph)) * 6 * mu + B.buckel(t, Z.froh + 0.1, 0.45) * 40;
    p.blick = schreck(t, Z) && hand ? [(hand.p[0] - KIP.x) / 300, (hand.p[1] - 1050) / 300] : mu > 0.5 ? [0.5, -0.45] : [Math.sin(t * 0.8) * 0.2, ruf > 0.5 ? -0.25 : 0];
    B.kipferl.sprich(p, B.D.mund("K", t));
    if (mu > 0.6 && p.mund.art === "lach" && B.wander(t * 0.7, 5) > 0.3) p.augen = "froh";
    if (schreck(t, Z)) { p.augen = "gross"; p.mund = { art: "lach" }; p.brauen = 16; p.stock.w = Math.PI - 0.12; p.armR = [470, 330]; p.armL = [150, 318]; p.armVorne = [true, false]; }
    if (t > Z.froh) { p.augen = "froh"; p.mund = { art: "offen", auf: 0.5 }; p.armL = [6, 120]; }
    p.sy *= 1 - d * 0.22; p.sx *= 1 + d * 0.1;
    return p;
  }
  // ------------------------------------------------------------------ Kekserl: singt, streckt sich zum f'', jubelt stumm
  function kekserl(t, Z, f2, hand) {
    const tf = still(t, Z), d = duck(t, Z), takt = taktBei(tf, Z), mu = musik(tf, Z);
    const p = B.kekserl.ruhe(tf, KEK.x, KEK.y, KEK.s);
    const s = schreck(t, Z) ? 0 : Math.max(stimme("sopran", t), B.D.mund("gesang", t).o);
    const ruft = B.D.mund("KE", t);
    const hoch = B.bahn(t, [[f2 - 0.75, 0], [f2 - 0.05, 1], [f2 + 0.75, 1], [f2 + 1.35, 0]]);
    const jubel = B.fenster(t, Z.nah + 0.3, Z.nahWeg - 0.1, 0.2, 0.3);
    const froh = B.auf(t, Z.froh, 0.3);
    p.neig = B.misch(p.neig, Math.sin(takt * Math.PI) * 4, mu * (1 - hoch));
    p.hoch += Math.abs(Math.sin(takt * Math.PI)) * 7 * mu + hoch * 34 + B.buckel((t - Z.nah - 0.35) % 0.5, 0, 0.42) * 46 * jubel + B.buckel(t, Z.froh + 0.18, 0.42) * 44;
    p.sy *= 1 + hoch * 0.12; p.sx *= 1 - hoch * 0.06;
    p.armL = [B.misch(86, 132, mu), B.misch(268, 252, mu)]; p.armR = [B.misch(334, 288, mu), B.misch(268, 252, mu)]; p.armVorne = [mu > 0.5, mu > 0.5];
    if (hoch > 0.05) { p.armL = [B.misch(p.armL[0], 30, hoch), B.misch(p.armL[1], 150, hoch)]; p.armR = [B.misch(p.armR[0], 390, hoch), B.misch(p.armR[1], 150, hoch)]; p.armVorne = [false, false]; }
    if (jubel > 0.3) { p.armL = [46, 86 + Math.sin(t * 17) * 16]; p.armR = [374, 86 - Math.sin(t * 17) * 16]; p.armVorne = [false, false]; }
    p.blick = schreck(t, Z) && hand ? [B.klemm((hand.p[0] - KEK.x) / 250, -1, 1), B.klemm((hand.p[1] - 1030) / 250, -1, 1)] : hoch > 0.3 ? [0.2, -0.9] : mu > 0.5 ? [-0.6, -0.1] : jubel > 0.3 ? [0.3, -0.8] : t > Z.girlande && t < Z.girlande + 1.6 ? [0, -0.9] : [-0.4, -0.2];
    if (s > 0.08) p.mund = { art: "offen", auf: Math.min(1, s) };
    if ((hoch > 0.4 || (mu > 0.5 && B.wander(t * 0.8, 9) > 0.35)) && s > 0.08) p.augen = "froh";
    if (jubel > 0.3) { p.augen = "froh"; p.mund = { art: "offen", auf: 0.75 }; }
    if (schreck(t, Z)) { p.augen = "gross"; p.brauen = { hoch: 16, schraeg: 6, bogen: 1 }; p.mund = { art: "o", auf: 0.25 }; p.armL = [112, 236]; p.armR = [308, 236]; p.armVorne = [true, true]; p.haube = d * 14; }
    if (ruft.o > 0.05) p.mund = { art: ["offen", "o", "breit"][ruft.form], auf: Math.min(1, ruft.o * 1.2) };
    if (froh > 0.5) { p.augen = "froh"; p.mund = { art: "offen", auf: 0.7 }; p.armL = [50, 120]; p.armR = [370, 120]; p.armVorne = [false, false]; }
    p.sy *= 1 - d * 0.22; p.sx *= 1 + d * 0.08;
    return p;
  }

  // Das Handy, wenn es ruht: Gehäuse und Schatten einmal gemalt und gemerkt (mit leerem Schirm), je Bild nur noch der
  // Ausschnitt der Seite hinein
  const gehaeuse = new Map();
  function ruhendesHandy(g, bild, k, fein, sauber) {
    const rand = 40;
    let c = gehaeuse.get(k);
    if (!c) {
      const leer = new OffscreenCanvas(390, 780);
      leer.getContext("2d").fillRect(0, 0, 0, 0);
      c = new OffscreenCanvas((k.w + 2 * rand) * fein, (k.h + 2 * rand) * fein);
      const cg = c.getContext("2d", { willReadFrequently: true });
      cg.scale(fein, fein); cg.translate(rand - k.x, rand - k.y);
      H().zeichne(cg, leer, k); gehaeuse.set(k, c);
    }
    g.drawImage(c, k.x - rand, k.y - rand, k.w + 2 * rand, k.h + 2 * rand);
    const m = H().masse(k), f = bild.width / 390;
    g.save(); B.rund(g, m.x, m.y, m.w, m.h, Math.max(0, k.r - k.rand)); g.clip();
    g.drawImage(bild, m.qx * f, m.qy * f, m.qw * f, m.qh * f, m.x, m.y, m.w, m.h);
    H().raender(g, bild, m, sauber);
    g.restore();
    return m;
  }

  // ------------------------------------------------------------------ Möbel
  function pult(g) {
    g.fillStyle = "rgba(60,30,10,.2)"; g.beginPath(); g.ellipse(PULT, 1178, 76, 12, 0, 0, 2 * Math.PI); g.fill();
    g.strokeStyle = "#2b2118"; g.lineWidth = 10; g.lineCap = "round";
    g.beginPath(); g.moveTo(PULT, 1118); g.lineTo(PULT, 1150); g.moveTo(PULT - 54, 1174); g.lineTo(PULT, 1138); g.lineTo(PULT + 54, 1174); g.moveTo(PULT, 1140); g.lineTo(PULT + 4, 1166); g.stroke();
    B.rund(g, PULT - 96, 1110, 192, 19, 8); g.fillStyle = "#3d3128"; g.fill();
  }
  function hocker(g) {
    const [x, y] = HOCKER;
    g.fillStyle = "#8d5f3a"; g.fillRect(x - 62, y + 20, 16, 82); g.fillRect(x + 46, y + 20, 16, 82);
    B.rund(g, x - 86, y + 6, 172, 24, 9); g.fillStyle = "#b07f4f"; g.fill(); g.strokeStyle = "#7a5133"; g.lineWidth = 4; g.stroke();
  }

  // ------------------------------------------------------------------ Kamera: [Mitte x, Mitte y, Vergrößerung]
  function kamera(t, Z) {
    return B.bahn(t, [
      [Z.a, [540, 940, 1.55]], [Z.a + 2.2, [540, 675, 1], "aus"], [Z.fahrt - 0.5, [540, 675, 1]],
      [Z.fahrt + 0.35, [320, 896, 1.7]], [Z.fahrt + 1.05, [322, 896, 1.7]], [Z.fahrt + 3.55, [758, 896, 1.7]], [Z.nah - 0.55, [760, 896, 1.7]], [Z.nah, [540, 675, 1]],
    ]);
  }

  function welt(g, t, Z, f2, hand) {
    B.stube.zeichne(g, t, { fenster: [72, 372, 200, 232] });
    g.save(); g.translate(BAUM.x, BAUM.y); g.scale(BAUM.s, BAUM.s); g.translate(-540, -1010);
    O().christbaum(g, t);
    // die Kugel mit dem f'' am Baum leuchtet auf, wenn das Kekserl sie trifft
    const trifft = B.fenster(t, f2 - 0.05, f2 + 0.9, 0.12, 0.6);
    if (trifft > 0) B.leuchten(g, 556, 694, 150, `rgba(255,224,140,${0.95 * trifft})`, "rgba(255,224,140,0)");
    O().kugel(g, 556, 694, 44 * (1 + trifft * 0.16), "gold", { band: false, text: "f''", schwung: B.wander(t, 3) * 0.05 + Math.sin((t - f2) * 9) * 0.25 * trifft });
    if (trifft > 0) for (let i = 0; i < 7; i++) { const a = i * 0.9 + t * 0.6, r = 66 + (t - f2) * 46; B.beiwerk.funke(g, 556 + Math.cos(a) * r, 694 + Math.sin(a) * r, 22 * trifft, "#fff3c4"); }
    g.restore();
    O().bank(g, 30, 322, 808, 1000); O().bank(g, 730, 330, 808, 1000);
    for (const id of ["alt1", "alt2", "bass", "mundharmonika"]) combo(g, t, Z, id, hand);
    hocker(g);
    C().teller(g, HOCKER[0], HOCKER[1] - 6, !hand?.haelt && t < Z.nehmen + 0.08);
    for (const id of ["uke-high", "uke-low", "gitarre", "e-bass"]) combo(g, t, Z, id, hand);
    combo(g, t, Z, "klavier", hand);
    pult(g);

    const kek = kekserl(t, Z, f2, hand);
    B.nachschwung(kek, kekserl(still(t, Z) - 0.07, Z, f2, hand), kekserl(still(t, Z) - 0.14, Z, f2, hand));
    const E = B.kekserl.zeichne(g, kek);
    // der Dirigent steht vorne: Arm und Zimtstange vor allem anderen
    const kip = kipferl(t, Z, hand), P = B.kipferl.zeichne(g, kip); B.zimtstange(g, kip, P);
    combo(g, t, Z, "schuettelei", hand);

    // Noten steigen auf, solange gesungen wird
    const mu = musik(t, Z);
    if (mu > 0) for (let i = 0; i < 9; i++) {
      const u = (((t - Z.a) / 2.6 + i / 9) % 1 + 1) % 1, [x, y] = Object.values(PLATZ)[(i * 3) % 10];
      if (t - Z.a < u * 2.6) continue;
      g.globalAlpha = mu * B.klemm(u * 5) * B.klemm((1 - u) * 2.5) * 0.9;
      B.beiwerk.note(g, x + 46 + Math.sin(u * 7 + i) * 16, y - 190 - u * 130, 1.05, ["#7b3f61", "#3d5a8a", "#a85b17"][i % 3]);
      g.globalAlpha = 1;
    }
    return { P, E };
  }

  // Adresse der Seite unter der Girlande
  function adresse(g, t, ab) {
    const u = B.federn(t - ab, 1.9, 6); if (t <= ab) return;
    g.save(); g.translate(540, 262); g.scale(u, u);
    g.font = B.schrift(42, 800); const b = g.measureText(ADRESSE).width + 64;
    g.shadowColor = "rgba(60,30,10,.35)"; g.shadowBlur = 22; g.shadowOffsetY = 10;
    B.rund(g, -b / 2, -38, b, 76, 38); g.fillStyle = "#fffdf8"; g.fill(); g.shadowColor = "transparent";
    g.strokeStyle = B.AKZENT; g.lineWidth = 5; g.stroke();
    g.fillStyle = B.TINTE; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ADRESSE, 0, 2);
    g.restore();
  }
  // Sprechblase mit Zipfel nach unten
  function ruf(g, text, x, y, zu, u) {
    if (u <= 0.01) return;
    g.save(); g.translate(zu[0], zu[1]); g.scale(u, u); g.translate(-zu[0], -zu[1]);
    g.font = B.schrift(62, 800); const b = g.measureText(text).width + 76;
    g.lineJoin = "round"; g.strokeStyle = B.TINTE; g.fillStyle = "#fff"; g.lineWidth = 7;
    g.shadowColor = "rgba(60,30,10,.3)"; g.shadowBlur = 20; g.shadowOffsetY = 8;
    B.rund(g, x - b / 2, y - 58, b, 116, 46); g.fill(); g.shadowColor = "transparent"; g.stroke();
    g.beginPath(); g.moveTo(x - 30, y + 54); g.lineTo(zu[0], zu[1]); g.lineTo(x + 24, y + 54); g.fill(); g.stroke();
    g.fillRect(x - 28, y + 46, 50, 10);
    g.fillStyle = B.TINTE; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, x, y + 4);
    g.restore();
  }

  function zeichne(g, { t, sz, bild, q }) {
    const Z = zeiten(q), hand = handLage(t, Z);
    const himm = sz.zeilen.flatMap((z) => z.silben || []).find((x) => x.text.startsWith("himm"));
    const f2 = himm ? himm.t : Z.a + 1.2;
    const [cx, cy, z] = kamera(t, Z);
    g.save(); g.translate(540, 675); g.scale(z, z); g.translate(-cx, -cy);
    const { E } = welt(g, t, Z, f2, hand);

    // Handy: am Notenständer, dann groß davor
    const nah = B.weich((t - Z.nah) / 0.45) * (1 - B.weich((t - Z.nahWeg) / 0.4)), NAH = nahKamera(q, Z.nah + 0.5);
    const klein = t < Z.nah ? KLEIN : DANACH;
    const m = nah <= 0.001 ? ruhendesHandy(g, bild, klein, 2, 70) : nah >= 0.999 ? ruhendesHandy(g, bild, NAH, 1, 30) : H().zeichne(g, bild, H().misch(klein, NAH, nah), { sauber: 30 });
    if (nah > 0.95) for (const [name, ab] of [["sterne", Z.nah + 0.45], ["medaille", Z.nah + 0.95]]) {
      const st = q.lage(name, t); if (!st) continue;
      const r = m.rect(st), u = B.federn(t - ab, 2.2, 6); if (t < ab) continue;
      g.strokeStyle = B.AKZENT; g.lineWidth = 7;
      B.rund(g, r.x - (name === "sterne" ? 5 : 10) * u, r.y - 8 * u, r.w + (name === "sterne" ? 9 : 20) * u, r.h + 16 * u, 16); g.stroke();
      // Funken nur darüber und darunter, damit sie keinen Text zudecken
      for (let i = 0; i < 5; i++) { const x = r.x + r.w * (i + 0.5) / 5, y = i % 2 ? r.y - 30 : r.y + r.h + 30; B.beiwerk.funke(g, x, y, 24 * B.buckel(t, ab + i * 0.06, 0.7), "#f2b92c"); }
    }
    // die Hand und was sie mitnimmt
    if (hand) {
      if (hand.haelt) C().lebkuchen(g, hand.p[0] + 4, hand.p[1] + 12, 0.95, -0.3 + Math.sin(t * 5) * 0.1);
      C().hand(g, hand.p[0], hand.p[1], hand.w, hand.auf);
    }
    g.restore();

    // Erleichterung: es zuckert
    B.beiwerk.zucker(g, t, Array.from({ length: 30 }, (_, i) => ({ t: Z.nehmen + 0.7 + B.streu(i, 51) * 0.9, x: 50 + B.streu(i, 52) * 980, y: -10 + B.streu(i, 53) * 520, n: 8, b: 130, v: 70, boden: 1184 })));
    if (t > Z.froh) for (let i = 0; i < 14; i++) {
      const u = ((t * 0.9 + B.streu(i, 41)) % 1 + 1) % 1;
      B.beiwerk.funke(g, 70 + B.streu(i, 42) * 940, 330 + B.streu(i, 43) * 760, 20 * Math.sin(Math.PI * u) * B.auf(t, Z.froh, 0.4), "#fff3c4");
    }

    // Girlande und Adresse
    if (t > Z.girlande) {
      const y = B.bahn(t, [[Z.girlande, -330], [Z.girlande + 0.65, 0, "schwupp"]]);
      C().girlande(g, t, y, {
        mikro: B.buckel(t, Z.mikro, 0.8), play: B.buckel(t, Z.play, 0.8), weiter: B.buckel(t, Z.weiter, 0.8), aufnehmen: B.buckel(t, Z.auf, 0.8),
      });
      adresse(g, t, Z.auf + 0.7);
    }
    ruf(g, "Uns nicht!", 610, 846, [E.mund[0], E.mund[1] - 74], B.federn(t - Z.ke, 2.4, 8) * (1 - B.auf(t, Z.ke + 1.5, 0.2)));

    B.beiwerk.untertitel(g, t, sz.zeilen);
    // aus dem Licht hinter der Tür
    const licht = 1 - B.weich((t - Z.a) / 0.65);
    if (licht > 0) { g.globalAlpha = licht; g.fillStyle = "#fff6d8"; g.fillRect(0, 0, B.W, B.H); g.globalAlpha = 1; }
  }

  B.szenen[12] = { zeichne, kamera: (t, q) => kamera(t, zeiten(q)), PLATZ: { ...PLATZ, sopran: [KEK.x, KEK.y, KEK.s] } };
})();
