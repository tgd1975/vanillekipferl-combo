// window.zeichne(t): das Bild zur Zeit t (Sekunden ab Beginn) – rein aus t und film.json gerechnet.
"use strict";
(() => {
  // Zeichnen im Hauptspeicher: ohne Grafikkarte (Chrome ohne Fenster) ist das deutlich schneller
  const leinwand = document.getElementById("bild"), g = leinwand.getContext("2d", { willReadFrequently: true });
  let daten = null, kette = Promise.resolve();
  const bereit = () => (daten ||= B.D.laden());
  // nacheinander: auch wenn zwei Aufrufe zugleich kommen, gehört jedes Bild ganz zu seinem t
  const reihen = (f) => { const p = kette.then(f); kette = p.catch(() => {}); return p; };
  const frisch = () => { g.reset(); g.textBaseline = "alphabetic"; };

  const szeneDavor = (sz) => { const l = B.D.film.szenen, i = l.indexOf(sz); return i > 0 && B.szenen[l[i - 1].nr] ? l[i - 1] : null; };
  // Am Szenenanfang weich aus der Haltung weiter, in der die Szene davor aufgehört hat
  B.anschluss = (t, sz, figuren, dauer = 0.4) => {
    const davor = szeneDavor(sz);
    if (!davor || t >= sz.start + dauer || !B.szenen[davor.nr].figuren) return figuren;
    const u = B.weich((t - sz.start) / dauer), alt = B.szenen[davor.nr].figuren(davor.ende - 1 / B.D.fps, B.D.frage(davor));
    const welt = (art, p) => { const P = B[art].punkte(p); for (const k of ["armL", "armR"]) if (!p[k].w) p[k] = { w: B.figur.punkt(P.m, p[k]) }; return p; };
    const misch = (a, b) => (typeof b === "number" && typeof a === "number" ? B.misch(a, b, u)
      : Array.isArray(b) && Array.isArray(a) ? b.map((v, i) => misch(a[i], v))
      : b && a && typeof b === "object" ? Object.fromEntries(Object.keys(b).map((k) => [k, misch(a[k], b[k])]))
      : u < 0.5 && a !== undefined ? a : b);
    return { kip: misch(welt("kipferl", alt.kip), welt("kipferl", figuren.kip)), kek: misch(welt("kekserl", alt.kek), welt("kekserl", figuren.kek)) };
  };
  // Was in früheren Szenen gerieselt ist, bleibt liegen
  B.liegengeblieben = (sz) => { const davor = szeneDavor(sz); return davor && B.szenen[davor.nr].stoesse ? B.szenen[davor.nr].stoesse(B.D.frage(davor)) : []; };

  window.zeichne = (t) => reihen(async () => {
    await bereit();
    const sz = B.D.szeneBei(t), szene = B.szenen[sz.nr];
    if (!szene) throw new Error(`Für Szene ${sz.nr} (${sz.name}) gibt es keine Zeichnung`);
    const bild = await B.D.seitenbild(sz, t);
    // manche Szenen brauchen ein zweites Seitenbild derselben Szene (etwa eines ohne die Zählzahl)
    const q = B.D.frage(sz), dazu = szene.zweitesBild?.(t, q);
    const zweites = dazu == null ? null : await B.D.seitenbild(sz, dazu, true);
    frisch();
    szene.zeichne(g, { t, sz, bild, zweites, q });
  });
  window.zeichneVorschau = () => reihen(async () => { frisch(); B.szenen.vorschau.zeichne(g); });
})();
