// Was die Szenen 1–4, 7 und 8 gemeinsam brauchen: Zeiten aus film.json (mit Vorgaben aus dem Drehbuch), Hüpfen und
// Gehen, der Übergang in die nächste Szene, die Zeichenreihe, wie sie sich füllt, und das fliegende Zeichen.
"use strict";
(() => {
  const szene = (nr) => B.D.film.szenen.find((s) => s.nr === nr);

  // hörbarer Zeitpunkt aus `ereignisse`; fehlt er, gilt die Vorgabe
  function ereignis(sz, art, i = 0, vorgabe, zeichen) {
    const l = (sz?.ereignisse || []).filter((e) => e.art === art && (!zeichen || e.zeichen === zeichen));
    return l[i]?.t ?? vorgabe;
  }
  // Tipp aus `tipps`, gesucht nach dem Namen des Ziels oder nach der Zeit; der Ort aus dem Tipp oder aus der Stelle
  function tipp(q, muster, vorgabe, stelle, ort) {
    const l = q.sz.tipps || [];
    const x = l.find((e) => muster.test(e.ziel || "") && Math.abs(e.t - vorgabe) < 3) || l.find((e) => Math.abs(e.t - vorgabe) < 0.35);
    const t = x?.t ?? vorgabe;
    const r = stelle ? q.stelle(stelle, t - 0.05) || q.lage(stelle, t - 0.05) : null;
    if (x && x.x != null) return { t, x: x.x, y: x.y };
    return r ? { t, x: r.x + r.w / 2, y: r.y + r.h / 2 } : { t, x: ort[0], y: ort[1] };
  }
  const ansichtAb = (sz, id, vorgabe) => (sz.ansichten || []).find((a) => a.id === id)?.ab ?? vorgabe;
  // Stelle zur Zeit t oder die Vorgabe (Rechteck in CSS-Pixeln)
  const stelle = (q, name, t, vorgabe) => q.stelle(name, t) || q.lage(name, t) || vorgabe;
  const zeile = (q, wer, i, vorgabe) => q.zeilen(wer)[i] || { t: vorgabe, dauer: 1.5 };

  // ------------------------------------------------------------------ Hüpfen: spruenge = [[ab, dauer, nachX, höhe], …]
  function huepfen(p, t, spruenge) {
    let x = p.x;
    for (const [ab, d, nach, h] of spruenge) {
      const von = x;
      if (t <= ab - 0.12) break;
      x = B.misch(von, nach, B.weich((t - ab) / d));
      const u = B.buckel(t, ab, d), stauch = B.buckel(t, ab - 0.12, 0.16) + B.buckel(t, ab + d - 0.03, 0.2);
      p.hoch += u * h; p.fussL[1] -= u * Math.min(h, 80) * 0.8; p.fussR[1] -= u * Math.min(h, 80) * 0.8;
      p.sy *= 1 - stauch * 0.09 + u * 0.05; p.sx *= 1 + stauch * 0.06 - u * 0.02;
    }
    p.x = x;
    return p;
  }
  // Der große Satz: statt eines langen Arms übers Handy springt das Kekserl zum Knopf und tippt am höchsten Punkt.
  // o: { t (Tipp), x (dort oben), hoehe, halb (halbe Flugzeit), von, nach (Standorte davor und danach) }
  function satz(p, t, o) {
    const halb = o.halb ?? 0.42, u = (t - o.t) / halb, stauch = B.buckel(t, o.t - halb - 0.16, 0.2) + B.buckel(t, o.t + halb - 0.02, 0.26);
    p.sy *= 1 - stauch * 0.14; p.sx *= 1 + stauch * 0.09;
    if (u <= -1) p.x = o.von;
    else if (u >= 1) p.x = o.nach;
    else {
      const h = 1 - u * u;
      p.x = B.misch(o.x, u < 0 ? o.von : o.nach, u * u); p.hoch += h * o.hoehe;
      p.sy *= 1 + 0.09 * Math.abs(u); p.sx *= 1 - 0.05 * Math.abs(u); p.neig -= 9 * h;
      p.fussL[1] -= h * (o.hoehe / p.s + 16); p.fussR[1] -= h * (o.hoehe / p.s + 32); p.fussL[2] = -0.4 * h; p.fussR[2] = 0.4 * h;
      p.blick = [-0.8, -0.9]; p.augen = "froh"; p.mund = { art: "lach" };
      p.armR = [B.misch(p.armR[0], 388, h), B.misch(p.armR[1], 140, h)];
    }
    return p;
  }
  // der linke Arm des Kekserls reckt sich zum Ziel (Bildpunkt) und kommt wieder
  const reckt = (t, T) => B.fenster(t, T - 0.3, T - 0.04, 0.2, 0.12);
  function recken(p, t, T, ziel) {
    const u = reckt(t, T);
    if (u <= 0) return p;
    const P = B.kekserl.punkte(p), s = P.schulterL, lang = p.armL.w || B.figur.punkt(P.m, p.armL);
    p.armL = { w: [B.misch(lang[0], ziel[0] + 30, u), B.misch(lang[1], ziel[1] + 34, u)] }; p.armVorne = [true, p.armVorne?.[1] ?? false]; p.bogenL = ziel[1] < s[1] ? -1 : 1;
    return p;
  }
  // wie recken, aber bis knapp vor das Ziel und ganz draußen, bevor die Seite wechselt (für weiter entfernte Ziele)
  function strecken(p, t, T, ziel) {
    const u = B.fenster(t, T - 0.34, T + 0.1, 0.2, 0.11);
    if (u <= 0) return p;
    const von = p.armL.w || B.figur.punkt(B.kekserl.punkte(p).m, p.armL);
    p.armL = { w: [B.misch(von[0], ziel[0] + 24, u), B.misch(von[1], ziel[1] + 26, u)] };
    p.armVorne = [true, p.armVorne?.[1] ?? false]; p.bogenL = -1;
    return p;
  }
  // Zeigefinger an der Hand und der Ring um den Knopf
  function stups(g, t, T, hand, ziel) {
    if (reckt(t, T) > 0.3) {
      const [hx, hy] = hand, d = Math.hypot(ziel[0] - hx, ziel[1] - hy) || 1, l = Math.min(d, 40);
      g.lineCap = "round";
      for (const [breit, farbe] of [[19, "#b98144"], [12, "#f0cf96"]]) { g.strokeStyle = farbe; g.lineWidth = breit; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + ((ziel[0] - hx) / d) * l, hy + ((ziel[1] - hy) / d) * l); g.stroke(); }
    }
    const v = (t - T + 0.14) / 0.2;   // vorbei, wenn die neue Seite steht
    if (v > 0 && v < 1) { g.strokeStyle = `rgba(168,91,23,${0.85 * (1 - v)})`; g.lineWidth = 9; g.beginPath(); g.arc(ziel[0], ziel[1], 24 + v * 70, 0, 2 * Math.PI); g.stroke(); }
  }
  // Staub beim Landen: je Sprung ein kleiner Stoß
  const landen = (spruenge, y = 1120, n = 12) => spruenge.filter((s) => s[3] > 20).map(([ab, d, nach]) => ({ t: ab + d, x: nach, y, n, b: 240, v: 110 }));
  // Gehen: abwechselnd die Füße heben, staerke 0..1
  function gehen(p, t, staerke) {
    if (staerke <= 0) return p;
    const a = t * 11;
    for (const [fuss, s] of [[p.fussL, 1], [p.fussR, -1]]) { fuss[0] += Math.sin(a) * 26 * s * staerke; fuss[1] -= Math.max(0, Math.cos(a) * s) * 30 * staerke; }
    p.hoch += Math.abs(Math.cos(a)) * 14 * staerke; p.neig += Math.sin(a) * 4 * staerke;
    return p;
  }
  const welt = (x, y) => ({ w: [x, y] });
  // von der Haltung a zum Weltpunkt z, u 0..1 (a in Figurkoordinaten oder Welt)
  function hin(art, p, a, z, u) {
    const von = a.w || B.figur.punkt(B[art].punkte(p).m, a);
    return welt(B.misch(von[0], z[0], u), B.misch(von[1], z[1], u));
  }

  // ------------------------------------------------------------------ am Ende einer Szene in die erste Haltung der nächsten
  const mische = (a, b, u) => (typeof b === "number" && typeof a === "number" ? B.misch(a, b, u)
    : Array.isArray(b) && Array.isArray(a) ? b.map((v, i) => mische(a[i], v, u))
    : b && a && typeof b === "object" ? Object.fromEntries(Object.keys(b).map((k) => [k, mische(a[k], b[k], u)]))
    : u < 0.5 && a !== undefined ? a : b);
  const inWelt = (art, p) => { const P = B[art].punkte(p), q = { ...p }; for (const k of ["armL", "armR"]) if (!q[k].w) q[k] = { w: B.figur.punkt(P.m, q[k]) }; return q; };
  const figurenMisch = (a, b, u) => (u <= 0 ? a : u >= 1 ? b
    : { kip: mische(inWelt("kipferl", a.kip), inWelt("kipferl", b.kip), u), kek: mische(inWelt("kekserl", a.kek), inWelt("kekserl", b.kek), u) });
  function hinueber(t, sz, figuren, nr, dauer = 0.45) {
    const n = szene(nr);
    if (!n || !B.szenen[nr]?.figuren || t < sz.ende - dauer) return figuren;
    return figurenMisch(figuren, B.szenen[nr].figuren(n.start, B.D.frage(n)), B.weich((t - (sz.ende - dauer)) / (dauer - 0.02)));
  }

  // ------------------------------------------------------------------ Zeichenreihe: wann welches Zeichen dazukommt
  const PLATZ = { mikro: [320, 64], play: [448, 64], weiter: [604, 64], aufnehmen: [760, 64] };
  const wann = () => ({
    mikro: ereignis(szene(2), "glocke", 0, 17.7, "mikro"),
    play: ereignis(szene(3), "glocke", 0, 27.3, "play"),
    weiter: ereignis(szene(4), "holz", 0, 35.95),
    aufnehmen: ereignis(szene(4), "glocke", 0, 37.65, "aufnahme"),
  });
  function reihe(g, t, o = {}) {
    const da = {};
    for (const [name, T] of Object.entries(wann())) da[name] = t < T ? 0 : B.klemm(0.55 + 0.45 * B.federn(t - T, 2.6, 8), 0, 1.3);
    B.beiwerk.zeichenreihe(g, t, { ...o, da });
  }
  // ein Zeichen springt vom Knopf (von, Bild) an seinen Platz oben und ist bei t = wann().name da
  function flug(g, t, name, von, dauer = 0.45) {
    const T = wann()[name], u = (t - (T - dauer)) / dauer;
    const [zx, zy] = PLATZ[name];
    if (u >= 0 && u < 1) {
      // der Bogen wird zum Ziel hin flacher: oben ist der Bildrand nah, das Zeichen bleibt ganz im Bild
      const s = 1.05 + Math.sin(Math.PI * u) * 0.55;
      const bahn = (v) => { const kk = B.weich(v); return [B.misch(von[0], zx, kk), B.misch(von[1], zy, kk) - Math.sin(Math.PI * v) * 130 * (1 - kk)]; };
      const [x, hoch] = bahn(u), y = Math.max(hoch, 46 * s + 8);
      for (let i = 1; i < 5; i++) { const [fx, fy] = bahn(B.klemm(u - i * 0.07)); B.beiwerk.funke(g, fx, fy, 16 - i * 2.5, B.HELL, 0.9 - i * 0.18); }
      g.save(); g.translate(x, y); g.rotate(Math.sin(u * 8) * 0.18); g.scale(s, s);
      g.shadowColor = "rgba(60,30,10,.35)"; g.shadowBlur = 18; g.shadowOffsetY = 8;
      B.rund(g, name === "weiter" ? -82 : -54, -46, name === "weiter" ? 164 : 108, 92, 30); g.fillStyle = "#fffdf8"; g.fill(); g.shadowColor = "transparent";
      B.beiwerk.zeichen(g, name, 0, 0, 1);
      g.restore();
    }
    const v = (t - T) / 0.5;
    if (v >= 0 && v < 1) for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.4, r = 62 + v * 60; B.beiwerk.funke(g, zx + Math.cos(a) * r, zy + Math.sin(a) * r * 0.7, 18 * (1 - v), "#f2b92c"); }
  }

  B.t1 = { szene, ereignis, tipp, ansichtAb, stelle, zeile, huepfen, satz, recken, strecken, stups, landen, gehen, welt, hin, figurenMisch, hinueber, reihe, flug, PLATZ, wann };
})();
