// film.json lesen und so aufbereiten, dass die Szenen nach Namen fragen können. Seitenbilder laden und merken.
"use strict";
(() => {
  const basis = new URLSearchParams(location.search).get("daten") || "../build/";
  const ordner = new URL(basis.endsWith("/") ? basis : basis + "/", location.href).href;
  const zwei = (n) => String(n).padStart(2, "0");

  const holeJson = (url) => new Promise((ok, nein) => {
    const x = new XMLHttpRequest();   // XHR statt fetch: geht auch mit file://
    x.open("GET", url); x.onload = () => { try { ok(JSON.parse(x.responseText)); } catch (e) { nein(new Error(`${url}: ${e.message}`)); } };
    x.onerror = () => nein(new Error(`${url} nicht lesbar`)); x.send();
  });

  const bild = (url) => new Promise((ok) => { const i = new Image(); i.onload = () => i.decode().then(() => ok(i), () => ok(i)); i.onerror = () => ok(null); i.src = url; });

  // Zeiten einer Szene dürfen ab Filmbeginn oder ab Szenenbeginn gezählt sein; hier immer ab Filmbeginn.
  function einordnen(sz) {
    const zeiten = [...(sz.zeilen || []).map((z) => z.t), ...(sz.tipps || []).map((z) => z.t), ...(sz.wische || []).map((z) => z.t), ...Object.values(sz.stellen || {}).flat().map((s) => s.ab)];
    const relativ = sz.start > 0 && zeiten.length && Math.min(...zeiten) < sz.start - 0.5 && Math.max(...zeiten) <= sz.ende - sz.start + 0.5;
    if (!relativ) return;
    for (const z of sz.zeilen || []) { z.t += sz.start; for (const s of z.silben || []) s.t += sz.start; }
    for (const z of [...(sz.tipps || []), ...(sz.wische || [])]) z.t += sz.start;
    for (const s of Object.values(sz.stellen || {}).flat()) s.ab += sz.start;
  }

  const merk = new Map(), ersterIndex = new Map();
  const D = {
    async laden() {
      const f = await holeJson(ordner + "film.json");
      f.szenen.forEach(einordnen);
      D.film = f; D.fps = f.fps || 30;
      // Mundbewegung in Abschnitte teilen (an den Tälern): jeder Abschnitt bekommt eine Mundform
      D.formen = {};
      for (const [wer, w] of Object.entries(f.mund || {})) {
        if (!Array.isArray(w)) continue;   // `combo` ist ein Verzeichnis je Stimme (js/combo.js)
        let form = 0, n = 0;
        D.formen[wer] = w.map((v, i) => { if (v < 0.08 || (i > 0 && i < w.length - 1 && v < w[i - 1] - 0.02 && v <= w[i + 1] - 0.02)) form = Math.floor(B.streu(n++, 5) * 3); return form; });
      }
    },
    szeneBei(t) { const s = D.film.szenen; return s.find((x) => t >= x.start - 1e-9 && t < x.ende - 1e-9) || (t < s[0].start ? s[0] : s[s.length - 1]); },
    mund(wer, t) {
      const w = D.film.mund?.[wer]; if (!w) return { o: 0, form: 0 };
      const x = t * D.fps, i = Math.floor(x + 1e-6), k = x - i;
      const a = w[B.klemm(i, 0, w.length - 1)] || 0, b = w[B.klemm(i + 1, 0, w.length - 1)] || 0;
      return { o: B.misch(a, b, B.klemm(k)), form: D.formen[wer][B.klemm(i, 0, w.length - 1)] };
    },
    async seitenbild(sz, t, danach = false) {
      if (!sz.bilder || sz.nr === 1 || sz.nr === 8) return null;   // Szene ohne Handy: nur gezeichnet
      // Die Skizze hat nur jedes `raster`-te Foto: dann gilt das letzte davor. Beim zweiten Bild einer Szene (`danach`: es
      // soll zeigen, was die Seite inzwischen weggenommen hat) das erste danach, sonst stünde das Weggenommene noch drin.
      const r = D.film.raster || 1, ende = Math.max(0, sz.bilder - 1);
      let n = B.klemm(Math.floor((t - sz.start) * D.fps + 1e-6), 0, ende);
      if (n % r) n = danach && n - (n % r) + r <= ende ? n - (n % r) + r : n - (n % r);
      const url = (i) => `${ordner}seite/${zwei(sz.nr)}/${String(i).padStart(5, "0")}.jpg`;
      if (!ersterIndex.has(sz.nr)) ersterIndex.set(sz.nr, (await bild(url(0))) ? 0 : 1);
      const u = url(n + ersterIndex.get(sz.nr));
      let p = merk.get(u);
      if (!p) {
        merk.set(u, (p = bild(u)));
        if (merk.size > 24) merk.delete(merk.keys().next().value);
      }
      const i = await p;
      if (!i) throw new Error(`Seitenbild fehlt: ${u}`);
      return i;
    },
  };

  // Was eine Szene aus ihren Daten fragen kann. Fehlt etwas, das die Handlung braucht, bricht es mit dem Namen ab.
  D.frage = (sz) => {
    const fehlt = (was) => { throw new Error(`Szene ${sz.nr} (${sz.name}): ${was} fehlt in film.json`); };
    const zeilen = sz.zeilen || [];
    const q = {
      sz,
      zeilen: (wer) => zeilen.filter((z) => z.wer === wer),
      zeile: (wer, i) => q.zeilen(wer)[i] || fehlt(`Zeile ${i + 1} von ${wer}`),
      tipp: (ziel) => (sz.tipps || []).find((x) => x.ziel === ziel) || fehlt(`Tipp auf „${ziel}“`),
      // Lage eines Teils der Seite zur Zeit t (CSS-Pixel der 390×780-Seite) oder null
      stelle(name, t) {
        const l = sz.stellen?.[name]; if (!l) return null;
        let r = null;
        for (const s of l) { if (s.ab <= t + 1e-6) r = s; else break; }
        return r && r.w > 0 && r.h > 0 ? r : null;
      },
      // wie stelle, aber auch kurz vor dem ersten Erscheinen (für die Kamera, die schon hinfährt)
      lage(name, t) { return q.stelle(name, t) || (sz.stellen?.[name] || []).find((s) => s.w > 0) || null; },
      seit(name, ab = -Infinity) { const s = (sz.stellen?.[name] || []).find((x) => x.w > 0 && x.ab >= ab); return s ? s.ab : null; },
    };
    return q;
  };
  B.D = D;
})();
