// Szene 7 „Nochmal“: Lacke wegwischen, „nochmal“ statt „weiter“, Takt 3 alles grün, drei Sterne und Zuckerkonfetti.
// Dann der Adventkalender links, die Schrittliste rechts – bis Türchen 23; das 24. ist noch zu.
"use strict";
(() => {
  const KIP = { x: 244, y: 1168, s: 0.8 }, KEK = { x: 832, y: 1168, s: 0.85 };
  const FENSTER = [-40, 380, 260, 330];
  const H = () => B.handy;
  const KALENDER = [34, 160, 524, 710];
  const RECHTS = { x: 578, y: 160, w: 478, h: 710, rand: 14, r: 40, qx: 0, qy: 164, qw: 390 };
  const BILDMITTE = [300, 560, 222];

  function zeiten(q) {
    const sz = q.sz, ab = sz.start;
    const silben = q.zeilen("silben")[0];
    const takt = silben?.silben?.[0]?.t ?? ab + 1;
    const sterne = [0, 1, 2].map((i) => B.t1.ereignis(sz, "stern", i, ab + 5 + i * 0.28));
    const liste = B.t1.ansichtAb(sz, "schrittliste", ab + 6);
    let tueren = (sz.ereignisse || []).filter((e) => e.art === "holz" && e.t >= liste - 0.01).map((e) => e.t);
    if (!tueren.length) tueren = Array.from({ length: 15 }, (_, i) => liste + i * 0.2);
    return {
      ab, takt, dauer: silben?.dauer ?? 3.43, ende: B.klemm(takt + 3.8, takt + 3, sterne[0]), zus: sterne[0] - 0.22, sterne, liste, tueren,
      nochmal: B.t1.tipp(q, /nochmal/i, takt - 0.34, "nochmal", [60, 134]),
      auf: B.t1.tipp(q, /schrittliste/i, liste, "schrittliste", [147, 82]),
      na: B.t1.zeile(q, "K", 0, ab + 5).t, nur: B.t1.zeile(q, "K", 1, liste).t, teil: B.t1.zeile(q, "K", 2, ab + 9).t,
    };
  }

  // Taktstock wie in Szene 5: unten genau auf dem Schlag
  function schlag(t, Z) {
    const x = (t - Z.takt) / (Z.dauer / 2), n = Math.floor(x), k = x - n, eins = ((n % 2) + 2) % 2 === 0;
    return { hoch: Math.pow(Math.sin(Math.PI * k), 0.55) * (eins ? 0.7 : 1), seit: eins ? B.weich(k) : 1 - B.weich(k) };
  }

  // die Einstellung, mit der Szene 6 aufgehört hat
  const vorher = () => { const s = B.t1.szene(6); return B.szenen[6].kamera(s.ende - 1 / B.D.fps, B.D.frage(s)); };
  function kamera(t, Z, q) {
    // auf den Takt nah heran – aber erst, wenn das Kekserl von „nochmal“ wieder herunter ist
    if (t < Math.max(Z.takt - 0.02, Z.nochmal.t + 0.27)) return vorher();
    if (t < Z.ende) {
      const streifen = q.stelle("streifen", t) || q.lage("streifen", t) || { x: -96, y: 355, w: 450, h: 30 };
      let summe = 0, n = 0;
      for (let i = -8; i <= 3; i++) {
        const tt = B.klemm(t + i * 0.09, Z.takt, Z.ende - 0.02), s = q.stelle("strich", tt), l = q.stelle("streifen", tt) || q.lage("streifen", tt);
        if (s && l) { summe += s.x - l.x; n++; }
      }
      const strich = n ? streifen.x + summe / n : 180;
      return H().nah(strich - 236 * 0.66, streifen.y - 6);
    }
    const sterne = q.lage("sterne", t) || { y: 169 };
    // vor dem Aufklappen rückt die Zeile „Schritt 2 von 18 ▾“ ins Bild, die angetippt wird
    return H().fahrt(t, [[0, H().schirm(sterne.y - 68, 0, 350)], [Z.auf.t - 0.75, H().schirm(56, 0, 350), 0.4], [Z.liste - 0.05, RECHTS, 0.55]]);
  }

  function kekserl(t, Z) {
    const p = B.kekserl.ruhe(t, KEK.x, KEK.y, KEK.s);
    B.kekserl.sprich(p, B.D.mund("KE", t));
    p.blick = [-0.55, -0.8];
    // wischt die Lacke weg: bückt sich und fegt mit der rechten Hand nach außen
    const wischt = B.fenster(t, Z.ab + 0.01, Z.ab + 0.32, 0.12, 0.1);
    if (wischt > 0) {
      const u = B.weich((t - Z.ab - 0.08) / 0.24);
      p.sy *= 1 - 0.16 * wischt; p.sx *= 1 + 0.08 * wischt; p.neig += B.misch(-10, 18, u) * wischt; p.blick = [B.misch(-0.6, 0.8, u), 1];
      const P = B.kekserl.punkte(p), lang = B.figur.punkt(P.m, p.armR);
      p.armR = { w: [B.misch(lang[0], B.misch(700, 990, u), wischt), B.misch(lang[1], 1164, wischt)] }; p.armVorne = [false, true]; p.bogenR = 1;
      p.mund = { art: "breit", auf: 0.2 }; p.brauen = { hoch: -3, schraeg: -0.3, bogen: 0.6 };
    }
    // springt – nicht zum „weiter“, sondern zum „nochmal“
    const sprung = { t: Z.nochmal.t, x: 392, hoehe: 640, halb: 0.28, von: KEK.x, nach: KEK.x };
    if (t > Z.nochmal.t - 0.55 && t < Z.nochmal.t + 0.55) B.t1.satz(p, t, sprung);
    // singt Takt 3, diesmal ohne Ausrutscher
    const singt = B.fenster(t, Z.takt - 0.02, Z.ende, 0.15, 0.15);
    if (t >= Z.takt && t < Z.ende) {
      const m = B.D.mund("gesang", t), wiege = Math.sin((Math.PI * (t - Z.takt)) / Z.dauer * 2);
      p.augen = "froh"; p.brauen = { hoch: 8 + m.o * 5, schraeg: 0.35, bogen: 1 };
      p.mund = m.o > 0.08 ? { art: "sing", auf: Math.min(1, m.o * 1.15) } : { art: "offen", auf: 0.1 };
      p.neig += wiege * 6 * singt; p.dx += wiege * 10 * singt; p.sy *= 1 + m.o * 0.045; p.hoch += m.o * 8;
      p.armR = [B.misch(p.armR[0], 372, singt), B.misch(p.armR[1], 176 - wiege * 22, singt)];
      p.armL = [B.misch(p.armL[0], 150, singt), B.misch(p.armL[1], 268, singt)]; p.armVorne = [singt > 0.5, false];
    }
    // drei Sterne: Jubel
    const jubel = B.fenster(t, Z.sterne[0], Z.liste - 0.5, 0.2, 0.25);
    if (jubel > 0) {
      const h = Math.abs(Math.sin((t - Z.sterne[0]) * 7.4));
      p.hoch += h * 60 * jubel; p.fussL[1] -= h * 50 * jubel; p.fussR[1] -= h * 50 * jubel;
      p.augen = "froh"; p.mund = { art: "offen", auf: 0.85 }; p.brauen = { hoch: 10, schraeg: 0.3, bogen: 1 };
      p.armL = [B.misch(p.armL[0], 30, jubel), B.misch(p.armL[1], 96, jubel)]; p.armR = [B.misch(p.armR[0], 390, jubel), B.misch(p.armR[1], 96, jubel)];
    }
    // hüpft noch einmal hinauf und klappt die Schrittliste auf
    if (Math.abs(t - Z.auf.t) < 0.6) B.t1.satz(p, t, { t: Z.auf.t, x: 590, hoehe: 700, halb: 0.28, von: KEK.x, nach: KEK.x });
    // Kalender: staunt, lacht bei den Bildern, schaut am Ende neugierig auf das letzte Türchen
    if (t > Z.liste) {
      p.blick = [-0.8, -0.8]; p.augen = "gross"; p.mund = { art: "lach" }; p.brauen = { hoch: 7, schraeg: 0, bogen: 1 };
      for (const d of bilder(Z)) if (t > d.ab + 0.25 && t < d.bis) { p.augen = "froh"; p.mund = { art: "offen", auf: 0.45 }; }
      if (t > Z.teil) {
        const u = B.auf(t, Z.teil, 0.5);
        p.x -= 40 * u; p.neig += -9 * u; p.augen = "gross"; p.mund = { art: "o", auf: 0.15 };
        p.armL = [B.misch(p.armL[0], 168, u), B.misch(p.armL[1], 268, u)]; p.armR = [B.misch(p.armR[0], 252, u), B.misch(p.armR[1], 268, u)]; p.armVorne = [u > 0.5, u > 0.5];
      }
    }
    return p;
  }

  function kipferl(t, Z) {
    const p = B.kipferl.ruhe(t, KIP.x, KIP.y, KIP.s);
    B.kipferl.sprich(p, B.D.mund("K", t));
    p.blick = [0.75, -0.6]; p.brauen += 3;
    // zeigt auf „weiter“ – vergeblich
    const weist = B.fenster(t, Z.ab - 0.2, Z.nochmal.t + 0.15, 0.2, 0.2);
    p.armR = [B.misch(p.armR[0], 500, weist), B.misch(p.armR[1], 96 + Math.sin(t * 14) * 8, weist)];
    if (t > Z.nochmal.t && t < Z.takt + 0.2) { p.augen = "froh"; p.mund = { art: "offen", auf: 0.5 }; p.neig += 6 * B.buckel(t, Z.nochmal.t, 0.4); }
    // dirigiert den Takt
    p.stock = null;
    const laeuft = B.fenster(t, Z.takt - 0.02, Z.ende, 0.15, 0.2);
    if (laeuft > 0) {
      const s = schlag(t, Z);
      p.armR = [B.misch(p.armR[0], 452 + s.seit * 34, laeuft), B.misch(p.armR[1], 252 - s.hoch * 118, laeuft)];
      p.armVorne = [false, true]; p.stock = { w: B.misch(-0.85, -0.62 - s.hoch * 0.75 + s.seit * 0.2, laeuft), l: 172 * laeuft };
      p.neig += (s.seit - 0.5) * 5 * laeuft; p.hoch += s.hoch * 9 * laeuft;
      p.armL = [B.misch(p.armL[0], 26, laeuft), B.misch(p.armL[1], 232 - s.hoch * 40, laeuft)];
      p.blick = [0.85, -0.05]; p.mund = { art: "offen", auf: 0.3 + 0.25 * B.D.mund("gesang", t).o };
    }
    // „Na bitte!“: wirft Staubzucker wie Konfetti
    const holt = B.fenster(t, Z.sterne[0] - 0.25, Z.sterne[0] + 0.02, 0.2, 0.08), wirft = B.fenster(t, Z.sterne[0], Z.liste - 0.2, 0.1, 0.3);
    p.armL = [B.misch(p.armL[0], 120, holt), B.misch(p.armL[1], 330, holt)]; p.armR = [B.misch(p.armR[0], 360, holt), B.misch(p.armR[1], 330, holt)]; p.sy *= 1 - 0.09 * holt;
    if (wirft > 0) {
      p.armL = [B.misch(p.armL[0], -20, wirft), B.misch(p.armL[1], 70, wirft)]; p.armR = [B.misch(p.armR[0], 500, wirft), B.misch(p.armR[1], 70, wirft)];
      p.hoch += 34 * B.buckel(t, Z.sterne[0], 0.45) + 24 * B.buckel(t, Z.sterne[0] + 0.55, 0.4); p.augen = "froh"; p.blick = [0.4, -1];
      if (B.D.mund("K", t).o < 0.1) p.mund = { art: "offen", auf: 0.7 };
    }
    // Kalender: zählt die Türchen mit, am Ende zeigt es auf die Liste
    if (t > Z.liste) {
      p.blick = [0.2, -1];
      const zaehlt = B.fenster(t, Z.nur, Z.teil - 0.2, 0.3, 0.3);
      const n = Math.abs(Math.sin((t - Z.liste) * Math.PI / 0.4));
      p.sy *= 1 - 0.035 * n * zaehlt; p.neig += Math.sin((t - Z.liste) * Math.PI / 0.4) * 5 * zaehlt;
      p.armL = [B.misch(p.armL[0], -8, zaehlt), B.misch(p.armL[1], 120 - n * 30, zaehlt)];
      const zeigt = B.auf(t, Z.teil, 0.35);
      if (zeigt > 0) { p.armR = [B.misch(p.armR[0], 512, zeigt), B.misch(p.armR[1], 112 + Math.sin(t * 5) * 6, zeigt)]; p.blick = [B.misch(p.blick[0], 1, zeigt), B.misch(p.blick[1], -0.6, zeigt)]; p.augen = t > Z.teil + 1.4 ? "froh" : "normal"; }
    }
    return p;
  }

  function figuren(t, q) {
    const Z = zeiten(q), kek = kekserl(t, Z);
    B.nachschwung(kek, kekserl(t - 0.07, Z), kekserl(t - 0.14, Z));
    return { kip: kipferl(t, Z), kek };
  }

  // die drei Bilder aus den Türchen
  function bilder(Z) {
    const d = Z.tueren, bei = (i) => d[Math.min(i, d.length - 1)];
    return [["dusche", 2], ["schlitten", 6], ["schlaf", 10]].map(([art, i], n) => ({ art, nr: 9 + i, ab: bei(i), bis: n < 2 ? bei(i + 4) - 0.02 : Z.teil - 0.1 }));
  }
  // bis Türchen 8 war schon offen, jeder Holzklick öffnet das nächste
  const offen = (t, Z) => (nr) => (nr <= 8 ? 1 : nr >= 24 || nr - 9 >= Z.tueren.length ? 0 : B.klemm((t - Z.tueren[nr - 9]) / 0.22));

  const eigene = (Z) => [
    { t: Z.nochmal.t + 0.28, x: KEK.x, y: 1150, n: 18, b: 260, v: 150 },
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: Z.sterne[0] + i * 0.09, x: KIP.x + (i % 2 ? 190 : -110) + i * 30, y: 900 - (i % 3) * 60, n: 34, b: 90, v: 520 })),
    { t: Z.sterne[0] + 0.55, x: KIP.x + 100, y: 800, n: 60, b: 420, v: 420 },
  ];
  // nach dem Wischen ist das Häufchen vor dem Kekserl weg (die Plätze in der Liste bleiben, damit nichts springt)
  const liegt = (t, Z, q) => B.liegengeblieben(q.sz).map((s, i) => (i === 0 && t > Z.ab + 0.3 ? { ...s, n: 0 } : s)).concat(eigene(Z));
  const stoesse = (q) => { const Z = zeiten(q); return liegt(q.sz.ende, Z, q); };

  function zeichne(g, { t, sz, bild, q }) {
    const Z = zeiten(q), K = kamera(t, Z, q);
    let F = figuren(t, q);
    F = B.anschluss(t, sz, F, 0.25);
    const { kip, kek } = F;
    B.stube.zeichne(g, t, { fenster: FENSTER });
    // die Lacke wird hinausgefegt
    const weg = B.weich((t - Z.ab - 0.1) / 0.26);
    if (weg < 1) B.stube.lacke(g, KEK.x - 6 + weg * 380, KEK.y + 1, 150 * (1 - 0.3 * weg), 1 - weg);

    const rein = B.federn(t - Z.liste, 1.5, 6) * (t >= Z.liste ? 1 : 0);
    const raus = B.weich((t - (sz.ende - 0.4)) / 0.38);   // am Schluss räumen sich Kalender und Handy weg
    if (t >= Z.liste) B.kalender.zeichne(g, t, KALENDER[0] - (1 - rein) * 640 - raus * 640, KALENDER[1], KALENDER[2], KALENDER[3], offen(t, Z));

    const alt = 1 - B.auf(t, Z.ab, 0.5);   // das Licht aus Szene 6 geht aus
    const letzter = B.fenster(t, Z.teil + 0.1, sz.ende + 1, 0.4);
    const m = H().zeichne(g, bild, raus > 0 ? { ...K, x: K.x + raus * 560 } : K, {
      innen: (g, m) => {
        // die Liste rollt unter der Oberkante durch: dort weich ausblenden statt Zeilen hart abzuschneiden
        const liste = B.auf(t, Z.liste, 0.3);
        if (liste > 0) {
          const h = 46 * m.f, v = g.createLinearGradient(0, m.y, 0, m.y + h);
          v.addColorStop(0, `rgba(255,253,248,${liste})`); v.addColorStop(0.45, `rgba(255,253,248,${liste})`); v.addColorStop(1, "rgba(255,253,248,0)");
          g.fillStyle = v; g.fillRect(m.x, m.y, m.w, h);
        }
        const w = q.stelle("weiter", t), s = q.stelle("sterne", t);
        if (alt > 0 && w && s) H().lichtkegel(g, m, [m.rect(w), m.rect({ x: s.x - 2, y: s.y - 2, w: 322, h: s.h + 4 })], alt * 0.85);
        const n = B.fenster(t, Z.nochmal.t - 0.3, Z.nochmal.t + 0.14, 0.2, 0.05), rn = q.stelle("nochmal", t) || q.lage("nochmal", t);
        if (n > 0 && rn) H().lichtkegel(g, m, [m.rect(rn)], n);
        const l = q.stelle("letzterSchritt", t);
        if (letzter > 0 && l) H().lichtkegel(g, m, [m.rect(l)], letzter);
        // die drei Sterne klingeln einzeln
        if (s && t >= Z.ende) Z.sterne.forEach((ts, i) => {
          const u = t - ts;
          if (u < 0 || u > 1) return;
          const [x, y] = m.punkt(s.x + s.w * (0.18 + i * 0.32), s.y + s.h * 0.45);
          g.strokeStyle = `rgba(143,100,0,${Math.max(0, 1 - u * 1.6)})`; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 20 + u * 100, 0, 2 * Math.PI); g.stroke();
          B.beiwerk.funke(g, x + 22, y - 26, 38 * B.buckel(u, 0, 0.7), "#f2b92c"); B.beiwerk.funke(g, x - 24, y + 22, 24 * B.buckel(u, 0.12, 0.6), "#f2b92c");
        });
      },
    });

    B.beiwerk.zucker(g, t, liegt(t, Z, q));
    const Pk = B.kipferl.zeichne(g, kip);
    B.zimtstange(g, kip, Pk);
    const ziel = m.punkt(Z.nochmal.x, Z.nochmal.y);
    if (Math.abs(t - Z.nochmal.t) < 0.3) B.t1.recken(kek, t, Z.nochmal.t, ziel);
    const knopf = m.punkt(Z.auf.x, Z.auf.y), tippt = Math.abs(t - Z.auf.t) < 0.3;
    if (tippt) B.t1.recken(kek, t, Z.auf.t, knopf);
    const Pe = B.kekserl.zeichne(g, kek);
    if (t < Z.takt) B.t1.stups(g, t, Z.nochmal.t, Pe.handL, ziel);
    if (tippt) B.t1.stups(g, t, Z.auf.t, Pe.handL, knopf);
    // die Staubfahne hinter der gefegten Lacke
    const fahne = B.fenster(t, Z.ab + 0.18, Z.ab + 0.55, 0.1, 0.3);
    if (fahne > 0) B.requisiten.wolke(g, t, 880 + weg * 170, 1150, 60 + weg * 90, 34 + weg * 30, fahne * 0.85, 3, 14);
    // Noten beim Singen
    for (let i = 0; i < 8; i++) {
      const ab = Z.takt + i * 0.42 + 0.1, u = (t - ab) / 1.2;
      if (u <= 0 || u >= 1 || ab > Z.ende - 0.3 || t >= Z.ende) continue;
      const seite = i % 2 ? 1 : -1;
      g.globalAlpha = Math.min(1, u * 5, (1 - u) * 2.5);
      B.beiwerk.note(g, Pe.mund[0] + seite * (130 + u * 52 + Math.sin(u * 7 + i) * 13), Pe.mund[1] - 30 - u * 105, 0.85 + B.streu(i, 9) * 0.35, B.figur.GLIED);
      g.globalAlpha = 1;
    }
    // die Bilder aus den Türchen
    for (const d of bilder(Z)) {
      const u = t < d.bis - 0.16 ? B.federn(t - d.ab, 2.2, 8) * (t >= d.ab ? 1 : 0) : 1 - B.weich((t - (d.bis - 0.16)) / 0.16);
      if (t < d.ab || t >= d.bis) continue;
      const [tx, ty, tw, th] = B.kalender.tuer(d.nr, ...KALENDER);
      B.kalender.bild(g, t, d.art, [tx + tw / 2, ty + th / 2], BILDMITTE[0], BILDMITTE[1], BILDMITTE[2], u);
    }

    const ke = q.zeilen("KE")[0];
    if (ke) B.requisiten.blase(g, [ke.text], 700, 850, [806, 916], B.federn(t - ke.t - 0.12, 2.6, 9) * (t >= ke.t + 0.12 ? 1 : 0), 1 - B.auf(t, Z.nochmal.t - 0.16, 0.14));
    B.t1.reihe(g, t);
    B.beiwerk.untertitel(g, t, sz.zeilen);
  }

  B.szenen[7] = { zeichne, figuren, stoesse };
})();
