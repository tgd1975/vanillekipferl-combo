// Das Handy mit der echten Seite darin. Eine „Kamera“ sagt, wo das Gerät im Bild steht und welchen Ausschnitt der
// 390×780-Seite es zeigt: { x, y, w, h (außen), rand, r, qx, qy, qw (Ausschnitt in CSS-Pixeln) }.
"use strict";
(() => {
  const SEITE = [390, 780];
  // Einstellungen: Schirm = Gerät in den oberen zwei Dritteln, Nah = Ausschnitt über die ganze Breite
  const schirm = (qy, qx = 0, qw = 390) => ({ x: 120, y: 126, w: 840, h: 740, rand: 18, r: 54, qx, qy, qw });
  const nah = (qx, qy, qw = 236) => ({ x: -16, y: 126, w: 1112, h: 668, rand: 16, r: 30, qx, qy, qw });

  function masse(k) {
    const x = k.x + k.rand, y = k.y + k.rand, w = k.w - 2 * k.rand, h = k.h - 2 * k.rand;
    const qw = k.qw, f = w / qw, qh = h / f;
    const qx = B.klemm(k.qx, 0, SEITE[0] - qw), qy = B.klemm(k.qy, 0, SEITE[1] - qh);
    return { x, y, w, h, f, qx, qy, qw, qh,
      punkt: (cx, cy) => [x + (cx - qx) * f, y + (cy - qy) * f],
      rect: (r) => ({ x: x + (r.x - qx) * f, y: y + (r.y - qy) * f, w: r.w * f, h: r.h * f }) };
  }
  // zwischen zwei Kameras; die Bildschirmfläche wandert gleichmäßig
  function misch(a, b, u) {
    const o = {}; for (const k of Object.keys(a)) o[k] = B.misch(a[k], b[k], u);
    return o;
  }
  // Kamerafahrt: [[t, kamera], …]; jede Fahrt dauert `d` Sekunden und beginnt zur angegebenen Zeit
  function fahrt(t, stationen) {
    let k = stationen[0][1];
    for (let i = 1; i < stationen.length; i++) {
      const [t0, ziel, d = 0.7] = stationen[i];
      if (t <= t0) break;
      k = misch(k, ziel, B.weich((t - t0) / d));
    }
    return k;
  }

  // Am oberen und unteren Rand bleibt keine halbe Zeile stehen: geht Schrift über den Rand, wird bis zur nächsten
  // ruhigen Pixelzeile der Seitengrund weitergezogen. Was höher ist als `bis` (CSS-Pixel), ist keine Zeile und bleibt.
  let probe;
  function raender(g, bild, m, bis) {
    const F = bild.width / SEITE[0], breit = Math.round(m.qw), hoch = Math.ceil(bis) + 19;
    probe ||= new OffscreenCanvas(SEITE[0], 120);
    const p = probe.getContext("2d", { willReadFrequently: true });
    for (const unten of [false, true]) {
      // Zeile 0 liegt 2 CSS-Pixel außerhalb des Ausschnitts, von dort nach innen
      const kante = unten ? m.qy + m.qh : m.qy, von = unten ? kante + 2 - hoch : kante - 2;
      if (von < 0 || von + hoch > bild.height / F) continue;
      p.clearRect(0, 0, breit, hoch); p.drawImage(bild, m.qx * F, von * F, m.qw * F, hoch * F, 0, 0, breit, hoch);
      const d = p.getImageData(0, 0, breit, hoch).data;
      // ruhig: entlang der Pixelzeile kaum Wechsel zwischen hell und dunkel (Rahmen ja, Buchstaben nein)
      const wechsel = (i) => {
        const z = unten ? hoch - 1 - i : i;
        let n = 0, alt = null;
        for (let x = 0; x < breit; x++) { const j = 4 * (z * breit + x), l = 0.3 * d[j] + 0.6 * d[j + 1] + 0.1 * d[j + 2]; if (alt !== null && Math.abs(l - alt) > 22) n++; alt = l; }
        return n;
      };
      const ruhig = (i) => wechsel(i) <= 6;
      if (ruhig(1) || ruhig(2)) continue;
      let i = 3; while (i < hoch - 1 && !(ruhig(i) && ruhig(i + 1))) i++;
      if (i >= hoch - 1) continue;
      // von dort noch ein paar Zeilen weiter bis zur leersten: sonst würden einzelne Notenhälse in die Länge gezogen
      for (let j = i + 1, bester = wechsel(i); j < Math.min(hoch - 1, i + 14) && bester > 0; j++) { const n = wechsel(j); if (n < bester) { bester = n; i = j; } }
      const weg = i - 1;   // CSS-Pixel im Ausschnitt, die überdeckt werden
      const q = unten ? kante - weg - 1 : kante + weg;
      g.drawImage(bild, m.qx * F, q * F, m.qw * F, F, m.x, unten ? m.y + m.h - weg * m.f - 0.5 : m.y - 0.5, m.w, weg * m.f + 1);
    }
  }

  function zeichne(g, bild, k, o = {}) {
    const m = masse(k), F = bild.width / SEITE[0];
    // Schatten aus wenigen durchscheinenden Flächen (ein Weichzeichner kostet je Bild zu viel)
    g.fillStyle = "rgba(40,20,5,.026)";
    for (let i = 12; i >= 1; i--) { B.rund(g, k.x - i * 2.2, k.y + 14 - i * 1.6, k.w + i * 4.4, k.h + i * 3.2, k.r + i * 2.2); g.fill(); }
    B.rund(g, k.x, k.y, k.w, k.h, k.r); g.fillStyle = "#1d1510"; g.fill();
    g.save();
    B.rund(g, m.x, m.y, m.w, m.h, Math.max(0, k.r - k.rand)); g.clip();
    g.fillStyle = "#e9e2d6"; g.fillRect(m.x, m.y, m.w, m.h);
    g.imageSmoothingQuality = "low";
    g.drawImage(bild, m.qx * F, m.qy * F, m.qw * F, m.qh * F, m.x, m.y, m.w, m.h);
    if (o.sauber) raender(g, bild, m, o.sauber);
    if (o.innen) o.innen(g, m);
    g.restore();
    return m;
  }

  // ein Stück Seite (CSS-Pixel) aus einem anderen Bild darüberlegen
  function flicken(g, bild, m, r) {
    const F = bild.width / SEITE[0], z = m.rect(r);
    g.drawImage(bild, r.x * F, r.y * F, r.w * F, r.h * F, z.x, z.y, z.w, z.h);
  }

  // Licht statt Pfeile: alles abgedunkelt bis auf die genannten Flächen, dazu ein warmer Kegel von oben
  let dunkel;
  // weich = Breite des Übergangs (1 wie gewohnt, klein = scharf, wenn gleich daneben die nächste Zeile steht)
  function lichtkegel(g, m, flaechen, staerke, weich = 1) {
    if (staerke <= 0.01 || !flaechen.length) return;
    dunkel ||= new OffscreenCanvas(B.W, B.H);
    const d = dunkel.getContext("2d", { willReadFrequently: true });
    d.globalCompositeOperation = "source-over"; d.clearRect(m.x - 2, m.y - 2, m.w + 4, m.h + 4);
    d.fillStyle = `rgba(30,18,8,${0.6 * staerke})`; d.fillRect(m.x, m.y, m.w, m.h);
    // weiche Lichtflecken in der Form dessen, worum es geht: ein paar Schichten statt eines teuren Weichzeichners
    d.globalCompositeOperation = "destination-out"; d.fillStyle = "rgba(0,0,0,.19)";
    for (const r of flaechen) for (let i = 0; i < 14; i++) {
      const px = (46 - i * 2.9) * weich, py = (40 - i * 2.6) * weich;
      d.beginPath(); d.roundRect(r.x - px, r.y - py, r.w + 2 * px, r.h + 2 * py, Math.max(12, Math.min(80, r.h / 2 + py))); d.fill();
    }
    g.save(); g.beginPath(); g.rect(m.x, m.y, m.w, m.h); g.clip();
    g.drawImage(dunkel, m.x, m.y, m.w, m.h, m.x, m.y, m.w, m.h);
    // der Kegel selbst, nur zum ersten Ziel: ein Hauch warmes Licht, das weiße Seiten nicht überstrahlt
    for (const r of flaechen.slice(0, 1)) {
      const cx = r.x + r.w / 2, unten = r.y + r.h + 18 * weich;
      g.fillStyle = B.verlauf(g, 0, m.y, 0, unten, [0, `rgba(255,208,120,${0.22 * staerke})`], [1, `rgba(255,208,120,${0.07 * staerke})`]);
      g.beginPath(); g.moveTo(cx - 24, m.y); g.lineTo(cx + 24, m.y); g.lineTo(cx + r.w / 2 + 34, unten); g.lineTo(cx - r.w / 2 - 34, unten); g.fill();
    }
    g.restore();
  }

  // Vergrößerungsglas: rund um den Punkt mitte (Bild) ist die Seite `mal`-fach zu sehen
  // decke = { baender: [[von, bis], …] (Seite, y), farbe: [x, y] }: in diesen Streifen zeigt das Glas nur die Farbe, die die
  // Seite am Punkt `farbe` hat – so bleibt draußen, was dort liegt (Sprechblase, halbe Zeile)
  function lupe(g, bild, m, css, mitte, radius, mal, griff, k = 1, decke = null) {
    const F = bild.width / SEITE[0], rq = radius / (m.f * mal);
    // am Seitenrand rückt der Ausschnitt nach innen: im Glas ist nie ein leerer Rand
    css = [B.klemm(css[0], rq, SEITE[0] - rq), B.klemm(css[1], rq, SEITE[1] - rq)];
    // Griff zuerst
    const dx = griff[0] - mitte[0], dy = griff[1] - mitte[1], d = Math.hypot(dx, dy) || 1;
    g.lineCap = "round";
    g.strokeStyle = "#5e3a1c"; g.lineWidth = 34 * k; g.beginPath(); g.moveTo(mitte[0] + (dx / d) * radius, mitte[1] + (dy / d) * radius); g.lineTo(griff[0], griff[1]); g.stroke();
    g.strokeStyle = "#8a5a2b"; g.lineWidth = 22 * k; g.beginPath(); g.moveTo(mitte[0] + (dx / d) * (radius + 30 * k), mitte[1] + (dy / d) * (radius + 30 * k)); g.lineTo(griff[0], griff[1]); g.stroke();
    g.save();
    g.shadowColor = "rgba(30,15,5,.45)"; g.shadowBlur = 30 * k; g.shadowOffsetY = 14 * k;
    B.kreis(g, mitte[0], mitte[1], radius, "#e9e2d6");
    g.restore();
    g.save(); g.beginPath(); g.arc(mitte[0], mitte[1], radius, 0, 2 * Math.PI); g.clip();
    g.imageSmoothingQuality = "high";
    g.drawImage(bild, (css[0] - rq) * F, (css[1] - rq) * F, 2 * rq * F, 2 * rq * F, mitte[0] - radius, mitte[1] - radius, 2 * radius, 2 * radius);
    if (decke) {
      const im = (cy) => mitte[1] + B.klemm((cy - css[1]) / rq, -1, 1) * radius;
      g.imageSmoothingEnabled = false;
      for (const [von, bis] of decke.baender) if (im(bis) > im(von)) g.drawImage(bild, decke.farbe[0] * F, decke.farbe[1] * F, 1, 1, mitte[0] - radius, im(von), 2 * radius, im(bis) - im(von));
      g.imageSmoothingEnabled = true;
    }
    g.restore();
    B.kreis(g, mitte[0], mitte[1], radius, null, "#5e3a1c", 22 * k);
    B.kreis(g, mitte[0], mitte[1], radius, null, "#c79455", 10 * k);
    g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 11 * k; g.beginPath(); g.arc(mitte[0], mitte[1], radius - 30 * k, Math.PI * 1.08, Math.PI * 1.36); g.stroke();
    g.beginPath(); g.arc(mitte[0], mitte[1], radius - 30 * k, Math.PI * 1.43, Math.PI * 1.47); g.stroke();
  }

  B.handy = { schirm, nah, masse, misch, fahrt, zeichne, raender, flicken, lichtkegel, lupe };
})();
