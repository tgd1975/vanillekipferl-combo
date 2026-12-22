// Teile, aus denen Kipferl und Kekserl bestehen: Augen, Brauen, Münder, Arme und Beine mit Gelenk, Hände, Füße.
"use strict";
(() => {
  const GLIED = "#8a5a2b", BRAUN = "#7a4a20", MUND = "#6b2f1c", ZUNGE = "#d9776a";

  // Lage einer Figur: Ankerpunkt am Boden (x, y), Körper darüber verschoben (dx, dy nach oben = hoch), gedreht, gestaucht
  function matrix(lage, anker) {
    return new DOMMatrix().translate(lage.x + (lage.dx || 0), lage.y - (lage.hoch || 0)).rotate(lage.neig || 0)
      .scale(lage.s * (lage.sx || 1), lage.s * (lage.sy || 1)).translate(-anker[0], -anker[1]);
  }
  const punkt = (m, p) => { const q = m.transformPoint({ x: p[0], y: p[1] }); return [q.x, q.y]; };
  const auf = (g, m) => g.setTransform(m);
  const ab = (g) => g.setTransform(1, 0, 0, 1, 0, 0);

  // Ein Glied aus zwei Stücken: Gelenk dort, wo zwei Stücke der Länge l/2 die Strecke schließen; zur Seite `seite` gebogen
  // Gummiglieder: auch ganz gestreckt bleibt ein kleiner Knick, ganz nah wird keine Schlinge daraus
  function gelenk(a, b, l, seite) {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const lang = Math.max(l, d * 1.09), h = Math.min(d * 0.5 + l * 0.04, Math.sqrt(Math.max(0, (lang / 2) ** 2 - (d / 2) ** 2))) * seite;
    return [mx - (dy / d) * h, my + (dx / d) * h];
  }
  function glied(g, a, e, b, breite, farbe = GLIED) {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    g.strokeStyle = farbe; g.lineWidth = breite; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(2 * e[0] - mx, 2 * e[1] - my, b[0], b[1]); g.stroke();
  }
  // Fäustling mit Daumen; winkel = Richtung des Unterarms
  function hand(g, p, r, winkel, farbe, rand) {
    g.save(); g.translate(p[0], p[1]); g.rotate(winkel);
    B.kreis(g, -r * 0.15, -r * 0.85, r * 0.45, farbe, rand, r * 0.14);
    B.kreis(g, 0, 0, r, farbe, rand, r * 0.14);
    g.restore();
  }
  function arm(g, a, ziel, o) {
    const e = gelenk(a, ziel, o.laenge, o.seite);
    glied(g, a, e, ziel, o.breite);
    const mx = (a[0] + ziel[0]) / 2, my = (a[1] + ziel[1]) / 2, c = [2 * e[0] - mx, 2 * e[1] - my];
    hand(g, ziel, o.hand, Math.atan2(ziel[1] - c[1], ziel[0] - c[0]), o.farbe, o.rand);
  }
  function bein(g, a, fuss, o) {
    const e = gelenk(a, fuss, o.laenge, o.seite);
    glied(g, a, e, fuss, o.breite);
    // Schuh: kurzer Strich nach außen, dreht beim Ausrutschen mit
    const w = o.fussWinkel || 0, r = o.richtung;
    g.beginPath(); g.moveTo(fuss[0], fuss[1]); g.lineTo(fuss[0] + Math.cos(w) * r * o.fuss, fuss[1] + Math.sin(w) * o.fuss + 2);
    g.strokeStyle = GLIED; g.lineWidth = o.breite * 1.1; g.lineCap = "round"; g.stroke();
  }

  // Auge in Figurkoordinaten. o: blick [-1..1, -1..1], zu 0..1 (Lid von oben), froh (geschlossen, Bogen ∩), gross, haut
  function auge(g, x, y, o) {
    const rx = 17 * (o.gross || 1), ry = 21 * (o.gross || 1);
    if (o.froh) {
      g.beginPath(); g.moveTo(x - rx, y + 5); g.quadraticCurveTo(x, y - 17, x + rx, y + 5);
      g.strokeStyle = B.TINTE; g.lineWidth = 6.5; g.lineCap = "round"; g.stroke();
      return;
    }
    const zu = B.klemm(o.zu || 0);
    if (zu > 0.72) {   // Lidschlag: ein sanfter Bogen nach oben – nie ein leeres oder müdes Auge
      g.beginPath(); g.moveTo(x - rx, y + 3); g.quadraticCurveTo(x, y - 8, x + rx, y + 3);
      g.strokeStyle = B.TINTE; g.lineWidth = 5.5; g.lineCap = "round"; g.stroke();
      return;
    }
    g.save();
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    g.fillStyle = "#fff"; g.fill(); g.clip();
    const bx = B.klemm(o.blick?.[0] ?? 0.2, -1, 1), by = B.klemm(o.blick?.[1] ?? -0.1, -1, 1);
    const px = x + bx * rx * 0.42, py = y + by * ry * 0.4, pr = 9 * (o.pupille || 1);
    B.kreis(g, px, py, pr, B.TINTE);
    B.kreis(g, px + 3, py - 4, pr * 0.33, "#fff");
    if (zu > 0) { g.fillStyle = o.haut; g.fillRect(x - rx - 2, y - ry - 2, 2 * rx + 4, (2 * ry + 4) * zu); }
    g.restore();
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI); g.strokeStyle = B.TINTE; g.lineWidth = 4; g.stroke();
    if (zu > 0.02) {
      const ly = y - ry + 2 * ry * zu, h = rx * Math.sqrt(Math.max(0, 1 - ((ly - y) / ry) ** 2));
      g.beginPath(); g.moveTo(x - h - 1, ly); g.quadraticCurveTo(x, ly + 5, x + h + 1, ly); g.strokeStyle = B.TINTE; g.lineWidth = 4.5; g.lineCap = "round"; g.stroke();
    }
  }
  // Braue: innen/außen als Höhe; seite −1 links, +1 rechts. bogen > 0 rund (froh), schraeg > 0 Sorge (innen hoch)
  function braue(g, x, y, seite, o) {
    const h = o.hoch || 0, s = o.schraeg || 0, b = o.bogen ?? 1;
    const innen = [x - seite * 17, y - h - s * 9], aussen = [x + seite * 17, y - h + s * 6];
    g.beginPath(); g.moveTo(innen[0], innen[1]); g.quadraticCurveTo(x, (innen[1] + aussen[1]) / 2 - 14 * b, aussen[0], aussen[1]);
    g.strokeStyle = BRAUN; g.lineWidth = 6; g.lineCap = "round"; g.stroke();
  }

  // Mund um (x, y). art: 'lach' | 'offen' | 'breit' | 'o' | 'sing' | 'sorge' | 'zitter'; auf 0..1
  function mund(g, x, y, art, auf = 0, breit = 1) {
    g.save(); g.translate(x, y); g.lineCap = "round"; g.lineJoin = "round";
    const fuell = () => { g.fillStyle = MUND; g.fill(); g.strokeStyle = BRAUN; g.lineWidth = 5; g.stroke(); };
    const zunge = (b, tief) => { g.save(); g.clip(); g.beginPath(); g.ellipse(0, tief, b, b * 0.6, 0, 0, 2 * Math.PI); g.fillStyle = ZUNGE; g.fill(); g.restore(); };
    if (art === "lach") {
      g.beginPath(); g.moveTo(-28 * breit, -4); g.quadraticCurveTo(0, 22, 28 * breit, -4); g.strokeStyle = BRAUN; g.lineWidth = 7; g.stroke();
    } else if (art === "offen" || art === "breit") {
      const w = (art === "breit" ? 36 : 28) * breit, h = 7 + (art === "breit" ? 22 : 34) * auf;
      g.beginPath(); g.moveTo(-w, -2); g.quadraticCurveTo(0, 7, w, -2); g.bezierCurveTo(w * 0.78, h * 1.22, -w * 0.78, h * 1.22, -w, -2); g.closePath();
      fuell(); if (h > 15) zunge(w * 0.55, h * 0.95);
    } else if (art === "o" || art === "sing") {
      const rx = (art === "sing" ? 17 + 8 * auf : 11 + 6 * auf) * breit, ry = art === "sing" ? 8 + 24 * auf : 9 + 17 * auf;
      g.beginPath(); g.ellipse(0, ry * 0.5, rx, ry, 0, 0, 2 * Math.PI);
      fuell(); if (ry > 15) zunge(rx * 0.7, ry * 1.35);
    } else if (art === "sorge") {
      g.beginPath(); g.moveTo(-22, 14); g.quadraticCurveTo(0, -8, 22, 14); g.strokeStyle = BRAUN; g.lineWidth = 7; g.stroke();
    } else if (art === "zitter") {
      g.beginPath(); g.moveTo(-26, 9); g.quadraticCurveTo(-17, -4, -8, 7); g.quadraticCurveTo(1, 16, 9, 5); g.quadraticCurveTo(17, -4, 26, 7); g.strokeStyle = BRAUN; g.lineWidth = 6.5; g.stroke();
    }
    g.restore();
  }

  // Lidschlag: etwa alle 3 s, fest aus der Zeit (saat je Figur)
  function blinzeln(t, saat) {
    const takt = 2.9, i = Math.floor(t / takt);
    for (const k of [i - 1, i]) {
      const b = k * takt + B.streu(k, saat) * 2.0, u = (t - b) / 0.16;
      if (u > 0 && u < 1) return Math.sin(Math.PI * u);
    }
    return 0;
  }
  // Blickrichtung von einem Weltpunkt zu einem Ziel als [-1..1]
  const blickZu = (von, ziel) => { const dx = ziel[0] - von[0], dy = ziel[1] - von[1], d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 160); return [(dx / d) * k, (dy / d) * k]; };

  B.figur = { matrix, punkt, auf, ab, gelenk, glied, hand, arm, bein, auge, braue, mund, blinzeln, blickZu, GLIED };
})();
