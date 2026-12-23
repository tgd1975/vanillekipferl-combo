// Untertitel, Sprechblase, Zeichenreihe, Finger, große Zählzahlen, Staubzucker und kleine Zeichen.
"use strict";
(() => {
  // ------------------------------------------------------------------ Untertitel
  const BREIT = 842, PX = 44, ZH = 54, LUFT = 13;   // Zeile + Rand höchstens 85 % der Bildbreite
  // Wörter auf höchstens zwei möglichst gleich lange Zeilen verteilen; liefert die Umbruchstelle
  function umbruch(g, woerter, text) {
    const w = (a, b) => g.measureText(text(a, b)).width;
    if (w(0, woerter.length) <= BREIT) return [woerter.length];
    let best = null;
    for (let i = 1; i < woerter.length; i++) { const x = Math.max(w(0, i), w(i, woerter.length)); if (!best || x < best[0]) best = [x, i]; }
    return [best[1], woerter.length];
  }
  function balken(g, breite, zeilen, u) {
    // tief genug, dass auch zwei Zeilen die Schuhspitzen (bis y ≈ 1180) frei lassen
    const h = zeilen * ZH + 2 * LUFT, y = B.H - 8 - h + (1 - u) * 26, b = Math.min(1032, breite + 76);
    g.globalAlpha = u; B.rund(g, (B.W - b) / 2, y, b, h, 26); g.fillStyle = "rgba(43,33,24,.94)"; g.fill();
    return y;
  }
  function satz(g, text, u) {
    g.save(); g.font = B.schrift(PX, 600);
    const worte = text.split(" "), teil = (a, b) => worte.slice(a, b).join(" ");
    const enden = umbruch(g, worte, teil), zeilen = enden.map((e, i) => teil(i ? enden[i - 1] : 0, e));
    const y = balken(g, Math.max(...zeilen.map((z) => g.measureText(z).width)), zeilen.length, u);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
    zeilen.forEach((z, i) => g.fillText(z, B.W / 2, y + LUFT + ZH * (i + 0.5)));
    g.restore();
  }
  // Was auch zweizeilig breiter wäre, kommt in zwei Teilen nacheinander: getrennt nach einem Satzzeichen (oder vor „und“,
  // „oder“), möglichst in der Mitte; der zweite Teil ab dort, wo er gesprochen wird (anteilig nach Zeichen).
  function teile(g, z) {
    g.save(); g.font = B.schrift(PX, 600);
    const worte = z.text.split(" "), teil = (a, b) => worte.slice(a, b).join(" ");
    const enden = umbruch(g, worte, teil), zuBreit = enden.some((e, i) => g.measureText(teil(i ? enden[i - 1] : 0, e)).width > BREIT);
    g.restore();
    if (!zuBreit) return [z];
    let best = null;
    for (let i = 1; i < worte.length; i++) {
      const zeichen = /[,.:;!?–]$/.test(worte[i - 1]), wort = /^(und|oder)$/.test(worte[i]);
      if (!zeichen && !wort) continue;
      const wert = Math.abs(teil(0, i).length - z.text.length / 2) + (zeichen ? 0 : 10);
      if (!best || wert < best[0]) best = [wert, i];
    }
    if (!best) return [z];
    const a = teil(0, best[1]), b = teil(best[1]), wechsel = z.dauer * (a.length / z.text.length);
    return [{ ...z, text: a, dauer: wechsel }, { ...z, text: b, t: z.t + wechsel, dauer: z.dauer - wechsel }];
  }
  // Mitlaufende Silben: die aktuelle hell hinterlegt und gehoben, die kommenden gedämpft
  function silben(g, zeile, t, u) {
    g.save(); g.font = B.schrift(52, 700); g.textBaseline = "middle"; g.textAlign = "left";
    const s = zeile.silben, teile = s.map((x, i) => { const w = x.text.trim(); return { ...x, text: w + (w.endsWith("-") || i === s.length - 1 ? "" : " ") }; });
    // nach „hei-“ ein wenig Luft, damit die Hinterlegung den Nachbarbuchstaben nicht zudeckt
    const breiten = teile.map((x) => g.measureText(x.text).width + (x.text.endsWith("-") ? 9 : 0)), ganz = breiten.reduce((a, b) => a + b, 0) + 66;
    const y = balken(g, ganz, 1, u) + LUFT + ZH / 2;
    let x = (B.W - ganz) / 2;
    note(g, x + 16, y + 6, 0.8, B.HELL); x += 66;
    teile.forEach((s1, i) => {
      const naechste = teile[i + 1]?.t ?? s1.t + s1.dauer;
      const jetzt = t >= s1.t - 0.03 && t < naechste - 0.03, war = t >= naechste - 0.03;
      if (jetzt) {
        const w = g.measureText(s1.text.trim()).width;
        B.rund(g, x - 5, y - 36, w + 10, 72, 14); g.fillStyle = B.HELL; g.fill();
      }
      g.fillStyle = jetzt ? B.TINTE : war ? "#fff" : "rgba(255,255,255,.55)";
      g.fillText(s1.text, x, y - (jetzt ? 2 * B.buckel(t, s1.t, 0.25) * 3 : 0));
      x += breiten[i];
    });
    g.restore();
  }
  // Was das Kipferl sagt oder gesungen wird, steht unten
  function untertitel(g, t, zeilen) {
    const unten = zeilen.filter((z) => z.wer === "K" || z.wer === "silben").sort((a, b) => a.t - b.t).flatMap((z) => (z.wer === "K" ? teile(g, z) : [z]));
    for (let i = 0; i < unten.length; i++) {
      const z = unten[i], vor = z.wer === "silben" ? 0.2 : 0;
      const naechste = unten[i + 1], ende = Math.min(z.t + z.dauer + 0.5, naechste ? naechste.t - (naechste.wer === "silben" ? 0.2 : 0) : Infinity);
      if (t < z.t - vor || t >= ende) continue;
      const u = B.auf(t, z.t - vor, 0.16);
      if (z.wer === "silben") silben(g, z, t, Math.max(u, i && unten[i - 1].wer === "silben" ? 1 : 0)); else satz(g, z.text, u);
    }
  }

  // ------------------------------------------------------------------ Sprechblase (Kekserl): Mitte (x, y), Zipfel zu `zu`
  function blase(g, text, x, y, zu, u, deckt = 1) {
    if (u <= 0.01 || deckt <= 0.01) return;
    g.save(); g.globalAlpha = deckt; g.font = B.schrift(52, 800);
    const b = g.measureText(text).width + 70, h = 104;
    g.translate(zu[0], zu[1]); g.scale(u, u); g.translate(-zu[0], -zu[1]);
    g.lineJoin = "round"; g.lineWidth = 6; g.strokeStyle = B.TINTE; g.fillStyle = "#fff";
    B.rund(g, x - b / 2, y - h / 2, b, h, 40); g.fill(); g.stroke();
    const kx = x + b / 2;
    g.beginPath(); g.moveTo(kx - 6, y - 10); g.lineTo(zu[0], zu[1]); g.lineTo(kx - 26, y + 30); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(kx - 10, y - 12); g.lineTo(kx - 30, y + 30); g.lineWidth = 9; g.strokeStyle = "#fff"; g.stroke();
    g.fillStyle = B.TINTE; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, x, y + 3);
    g.restore();
  }

  // ------------------------------------------------------------------ Zeichenreihe 🎤 ▶ weiter ⏺ als eigene Zeichnung
  function zeichen(g, name, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = "round"; g.lineJoin = "round";
    if (name === "mikro") {
      B.rund(g, -13, -34, 26, 45, 13); g.fillStyle = "#6c5d4c"; g.fill();
      g.strokeStyle = "#cdbfa8"; g.lineWidth = 2.5; for (let i = -24; i <= 0; i += 8) { g.beginPath(); g.moveTo(-13, i); g.lineTo(13, i); g.stroke(); }
      g.strokeStyle = B.TINTE; g.lineWidth = 6; g.beginPath(); g.arc(0, -4, 23, 0.05 * Math.PI, 0.95 * Math.PI); g.stroke();
      g.beginPath(); g.moveTo(0, 19); g.lineTo(0, 32); g.moveTo(-14, 33); g.lineTo(14, 33); g.stroke();
    } else if (name === "play") {
      B.fuelle(g, "M-17 -28 L29 0 L-17 28 Z", B.TINTE, B.TINTE, 7);
    } else if (name === "weiter") {
      B.rund(g, -66, -25, 132, 50, 13); g.fillStyle = B.AKZENT; g.fill();
      g.fillStyle = "#fff"; g.font = B.schrift(27, 700); g.textBaseline = "middle"; g.textAlign = "left"; g.fillText("weiter", -54, 1);
      B.fuelle(g, "M36 -10 L54 0 L36 10 Z", "#fff");
    } else {
      B.kreis(g, 0, 0, 27, "#d4453a", "#a82f27", 4);
    }
    g.restore();
  }
  const REIHE = [["mikro", 108], ["play", 108], ["weiter", 164], ["aufnehmen", 108]];
  // o: { aktiv: Name, puls: 0..1, da: { name: 0..1 } }
  function zeichenreihe(g, t, o = {}) {
    const luecke = 20, ganz = REIHE.reduce((a, [, w]) => a + w, 0) + luecke * (REIHE.length - 1);
    let x = (B.W - ganz) / 2;
    for (const [i, [name, w]] of REIHE.entries()) {
      const da = o.da?.[name] ?? 1, aktiv = o.aktiv === name, p = aktiv ? o.puls || 0 : 0;
      const y = 64 + Math.sin(t * 1.4 + i * 1.3) * 2.5;
      if (da > 0) {
        g.save(); g.translate(x + w / 2, y); g.scale(da * (1 + p * 0.09), da * (1 + p * 0.09));
        g.shadowColor = "rgba(60,30,10,.28)"; g.shadowBlur = 16; g.shadowOffsetY = 6;
        B.rund(g, -w / 2, -46, w, 92, 30); g.fillStyle = "#fffdf8"; g.fill();
        g.shadowColor = "transparent";
        if (aktiv) { g.strokeStyle = B.AKZENT; g.lineWidth = 4 + p * 3; g.stroke(); }
        zeichen(g, name, 0, 0, 1);
        g.restore();
      }
      x += w + luecke;
    }
  }

  // ------------------------------------------------------------------ Finger: der Arm des Kekserls streckt sich bis zum
  // Knopf, tippt bei t = tipp und schnappt zurück. `schulter` = wo der Arm herkommt (Bild).
  // Zum Zeitpunkt des Tipps wechselt die Seite: der Finger drückt darum schon VOR Sekunden früher und ist gleich wieder weg,
  // sonst liegt er samt Ring auf der neuen Seite und sieht wie ein zweiter Tipp aus
  const FINGER_VOR = 0.72, FINGER_NACH = 0.16, VOR = 0.09;
  const fingerDa = (t, tipp) => t > tipp - FINGER_VOR && t < tipp + FINGER_NACH;
  function finger(g, t, tipp, ziel, schulter) {
    const u = t - tipp + VOR;
    if (!fingerDa(t, tipp)) return;
    const hin = u < 0 ? B.weich((u + FINGER_VOR) / (FINGER_VOR - 0.08)) : 1 - B.weich((u - 0.04) / 0.2);
    const druck = B.fenster(u, -0.09, 0.05, 0.07);
    if (u > -0.06 && u < 0.14) {   // der Ring gehört zum Druck: er ist vorbei, wenn die neue Seite steht
      const v = (u + 0.06) / 0.2;
      g.strokeStyle = `rgba(168,91,23,${0.85 * (1 - v)})`; g.lineWidth = 9;
      g.beginPath(); g.arc(ziel[0], ziel[1], 24 + v * 70, 0, 2 * Math.PI); g.stroke();
    }
    const ruhe = [schulter[0] - 66, schulter[1] + 10];
    const x = B.misch(ruhe[0], ziel[0] + 4, hin), y = B.misch(ruhe[1], ziel[1] + 4, hin) - Math.sin(Math.PI * hin) * 46;
    zeigefinger(g, x, y, hin, druck, schulter);
  }
  // die große Hand mit dem Zeigefinger, Spitze bei (x, y); hin 0 = noch klein beim Kekserl, 1 = am Ziel
  function zeigefinger(g, x, y, hin, druck, schulter) {
    const s = (0.3 + 0.7 * hin) * (1 - druck * 0.08), dreh = B.misch(-1.35, -0.62, hin);
    const hand0 = [x + (Math.cos(dreh) * 16 - Math.sin(dreh) * 138) * s, y + (Math.sin(dreh) * 16 + Math.cos(dreh) * 138) * s];   // Handgelenk
    g.strokeStyle = B.figur.GLIED; g.lineWidth = 15 + 9 * hin; g.lineCap = "round";
    g.beginPath(); g.moveTo(schulter[0], schulter[1]); g.quadraticCurveTo((schulter[0] + hand0[0]) / 2 - 20, Math.max(schulter[1], hand0[1]) + 40 * hin, hand0[0], hand0[1]); g.stroke();
    g.save(); g.translate(x, y); g.rotate(dreh); g.scale(s, s);
    g.shadowColor = "rgba(30,15,5,.35)"; g.shadowBlur = 18; g.shadowOffsetY = 12 - druck * 8;
    const hand = new Path2D(); hand.roundRect(-20, 0, 42, 100, 21); hand.roundRect(-30, 62, 92, 82, 36); hand.ellipse(-28, 92, 20, 32, 0.55, 0, 2 * Math.PI);
    g.strokeStyle = "#b98144"; g.lineWidth = 11; g.stroke(hand); g.shadowColor = "transparent"; g.fillStyle = "#f0cf96"; g.fill(hand);
    g.strokeStyle = "#b98144"; g.lineWidth = 4;
    for (const fx of [24, 43]) { g.beginPath(); g.moveTo(fx, 74); g.lineTo(fx, 94); g.stroke(); }
    g.restore();
  }

  // Wischen: der Finger legt sich auf, zieht von `von` nach `nach` und hebt wieder ab
  const WISCH_VOR = 0.4, WISCH_NACH = 0.28;
  const wischDa = (t, w) => !!w && t > w.t - WISCH_VOR && t < w.t + w.dauer + WISCH_NACH;
  function wisch(g, t, w, von, nach, schulter) {
    if (!wischDa(t, w)) return;
    const u = t - w.t, zug = B.weich(u / w.dauer);
    const hin = u < w.dauer ? B.weich((u + WISCH_VOR) / (WISCH_VOR - 0.04)) : 1 - B.weich((u - w.dauer) / WISCH_NACH);
    const druck = B.fenster(u, -0.04, w.dauer, 0.06);
    const spitze = [B.misch(von[0], nach[0], zug), B.misch(von[1], nach[1], zug)];
    // die Spur hinter der Fingerspitze zeigt, wohin es geht
    if (druck > 0) {
      g.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        const lang = (spitze[0] - von[0]) * (1 - i * 0.22), y = spitze[1] - 12 + i * 13;
        g.strokeStyle = `rgba(168,91,23,${(0.55 - i * 0.13) * druck})`; g.lineWidth = 9 - i * 2;
        g.beginPath(); g.moveTo(spitze[0] - lang, y); g.lineTo(spitze[0] - 24, y); g.stroke();
      }
    }
    const ruhe = [schulter[0] - 66, schulter[1] + 10];
    zeigefinger(g, B.misch(ruhe[0], spitze[0], hin), B.misch(ruhe[1], spitze[1], hin) - Math.sin(Math.PI * hin) * 40, hin, druck, schulter);
  }

  // ein Finger für mehrere Tipps: nach jedem zieht er sich zurück (die Seite ändert sich), vor dem nächsten kommt er
  // wieder. `orte` sind die Zielpunkte im Bild; folgen zwei Tipps dicht, gleitet das Ziel stetig vom einen zum andern.
  function tippen(t, tipps, orte) {
    let hin = 0, summe = 0, x = 0, y = 0, druck = 0;
    tipps.forEach((tp, i) => {
      const u = t - tp.t, w = Math.min(B.weich((u + 0.45) / 0.39), 1 - B.weich((u - 0.14) / 0.3));
      druck = Math.max(druck, B.fenster(u, -0.09, 0.14, 0.09));
      if (w <= 0) return;
      hin = Math.max(hin, w); summe += w * w; x += orte[i][0] * w * w; y += orte[i][1] * w * w;
    });
    return hin > 0.02 ? { hin, x: x / summe, y: y / summe, druck } : null;
  }

  // ------------------------------------------------------------------ große Zählzahl oder Note, springt auf
  function zaehl(g, was, x, y, t, ab, bis) {
    if (t < ab || t >= bis) return;
    const u = B.federn(t - ab, 2.4, 9), aus = B.klemm((bis - t) / 0.12), s = (0.45 + 0.55 * u) * (1 + (1 - aus) * 0.15);
    g.save(); g.globalAlpha = aus; g.translate(x, y); g.scale(s, s);
    g.shadowColor = "rgba(30,15,5,.4)"; g.shadowBlur = 30; g.shadowOffsetY = 10;
    B.kreis(g, 0, 0, 150, "rgba(43,33,24,.95)"); g.shadowColor = "transparent";
    B.kreis(g, 0, 0, 132, null, B.HELL, 8);
    if (was === "♪") note(g, -8, 40, 3.4, B.HELL);
    else { g.fillStyle = B.HELL; g.font = B.schrift(200, 800); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(was, 0, 10); }
    g.restore();
  }

  // Achtelnote; (x, y) ≈ Notenkopf
  function note(g, x, y, s, farbe) {
    g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = farbe; g.strokeStyle = farbe; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.ellipse(0, 10, 13, 9.5, -0.35, 0, 2 * Math.PI); g.fill();
    g.lineWidth = 4.5; g.beginPath(); g.moveTo(11, 8); g.lineTo(11, -32); g.stroke();
    g.beginPath(); g.moveTo(11, -32); g.bezierCurveTo(14, -18, 30, -18, 26, 0); g.bezierCurveTo(27, -12, 18, -16, 11, -18); g.fill();
    g.restore();
  }

  // ------------------------------------------------------------------ Staubzucker
  // stoesse: [{ t, x, y, n, b (Streubreite), v (Schwung), boden }] – rieselt und bleibt liegen
  function zucker(g, t, stoesse) {
    g.fillStyle = "#fffaf0"; g.globalAlpha = 0.96;
    g.beginPath();   // alle Körner in einem Zug
    stoesse.forEach((s, k) => {
      if (t < s.t) return;
      const id = Math.round(s.t * 600) + k * 7919;
      for (let i = 0; i < s.n; i++) {
        const a = B.streu(id, i), b = B.streu(id, i + 101), c = B.streu(id, i + 202), r = 2 + B.streu(id, i + 303) * 3.6;
        const u = t - s.t - a * 0.12;
        if (u < 0) continue;
        const x0 = s.x + (a - 0.5) * s.b, y0 = s.y + (b - 0.5) * 24;
        const boden = (s.boden || 1176) + (c - 0.4) * 34;
        // erst ein Stups, dann sinken mit Luftwiderstand
        const vx = (b - 0.5) * 2 * (s.v || 90), vy = -(s.v || 90) * (0.2 + c * 0.9), k1 = 3.2, fall = 150 + c * 80;
        const e = (1 - Math.exp(-k1 * u)) / k1;
        let x = x0 + vx * e, y = y0 + (vy - fall) * e + fall * u;
        if (y >= boden) { y = boden; const um = Math.max(0, (boden - y0) / fall + 0.3); x = x0 + vx * (1 - Math.exp(-k1 * um)) / k1; }
        else x += Math.sin(u * 5 + i) * 5 * Math.min(1, u);
        const rr = y >= boden ? r * 0.85 : r;
        g.moveTo(x + rr, y); g.arc(x, y, rr, 0, 2 * Math.PI);
      }
    });
    g.fill();
    g.globalAlpha = 1;
  }
  // Glitzern (vierzackig)
  function funke(g, x, y, r, farbe, alpha = 1) {
    if (r <= 0 || alpha <= 0) return;
    g.save(); g.globalAlpha = alpha; g.translate(x, y);
    B.fuelle(g, `M0 ${-r} Q${r * 0.16} ${-r * 0.16} ${r} 0 Q${r * 0.16} ${r * 0.16} 0 ${r} Q${-r * 0.16} ${r * 0.16} ${-r} 0 Q${-r * 0.16} ${-r * 0.16} 0 ${-r} Z`, farbe);
    g.restore();
  }

  B.beiwerk = { untertitel, blase, zeichenreihe, zeichen, finger, fingerDa, wisch, wischDa, zaehl, note, zucker, funke };
  B.beiwerk.zeigefinger = zeigefinger; B.beiwerk.tippen = tippen;   // für Szenen, die mehrmals hintereinander tippen
})();

// Quaste und Schal hinken der Bewegung nach: aus der Lage kurz davor (p1) und noch etwas davor (p2)
B.nachschwung = (p, p1, p2) => {
  const a = B.kekserl.punkte(p).oben, b = B.kekserl.punkte(p1).oben, c = B.kekserl.punkte(p2).oben;
  const v1 = [(a[0] - b[0]) / 0.07, (a[1] - b[1]) / 0.07], v2 = [(b[0] - c[0]) / 0.07, (b[1] - c[1]) / 0.07];
  const vx = B.klemm(v1[0] * 0.35 + v2[0] * 0.65, -700, 700), vy = B.klemm(v1[1] * 0.35 + v2[1] * 0.65, -700, 700);
  p.quaste = [B.klemm(-vx * 0.11, -48, 48), B.klemm(-vy * 0.09, -34, 30) + Math.abs(B.klemm(vx * 0.02, -8, 8))];
  p.schal += B.klemm(-vx * 0.0022, -0.55, 0.55) + B.klemm(vy * 0.0011, -0.3, 0.35);
};

// Zimtstange in der rechten Hand des Kipferls: stock = { w (Richtung, rad), l (Länge in Figurmaß) }
B.zimtstange = (g, p, P) => {
  if (!p.stock || p.stock.l < 8) return;
  const [x, y] = P.handR, w = p.stock.w, l = p.stock.l * p.s, c = Math.cos(w), s = Math.sin(w);
  const a = [x - c * 22 * p.s, y - s * 22 * p.s], b = [x + c * l, y + s * l];
  const strich = (farbe, breite, dy = 0) => { g.strokeStyle = farbe; g.lineWidth = breite; g.lineCap = "round"; g.beginPath(); g.moveTo(a[0] + s * dy, a[1] - c * dy); g.lineTo(b[0] + s * dy, b[1] - c * dy); g.stroke(); };
  strich("#5f3517", 23 * p.s); strich("#9a5b2e", 17 * p.s); strich("#bd7f49", 4.5 * p.s, 4 * p.s);
  B.kreis(g, b[0], b[1], 10 * p.s, "#c99058", "#5f3517", 3);
  g.strokeStyle = "#5f3517"; g.lineWidth = 2.5; g.beginPath(); g.arc(b[0], b[1], 4.5 * p.s, w, w + 4.6); g.stroke();
  B.figur.hand(g, [x, y], 15 * p.s, w, "#e0ad68", "#a9703a");   // die Finger liegen vor der Stange
};
