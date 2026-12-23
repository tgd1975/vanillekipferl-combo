// Die Filmuhr: wird vor den Skripten der Seite in den Browser gelegt und ersetzt alles, was mit der echten Zeit oder
// dem Zufall läuft, damit die echte Seite Bild für Bild gerechnet werden kann und jeder Lauf gleich ausgeht
// (Konzept konzept/erledigt/einfuehrungsfilm.md, Abschnitt 5).
//
//  - Zeit: performance.now, Date, requestAnimationFrame, setTimeout/setInterval, CSS-Animationen und sanftes Scrollen
//    laufen mit der Filmzeit T; sie vergeht nur durch __film.weiter(ms).
//  - Ton: der AudioContext der Seite ist ein OfflineAudioContext, der mit der Filmuhr Schritt für Schritt rechnet.
//    Was die Seite spielt, kommt so unverändert aus ihrem eigenen Code (__film.ton() holt es am Ende ab).
//  - Mikrofon: getUserMedia und AudioWorkletNode sind ersetzt; __film.hoere(ab, samples) legt fest, was es hört.
//  - Zufall: Math.random ist ein fester Zufall (mulberry32), __film.saat(n) setzt ihn neu.
//
// Gestartet als (FILMUHR)({ saat, datum, sekunden, geraet }).
(cfg) => {
  const echtTimeout = window.setTimeout.bind(window);
  let T = 0, nr = 1;
  const raf = new Map(), tim = new Map();

  // ---------------------------------------------------------------- Zufall
  let s = cfg.saat >>> 0;
  Math.random = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ---------------------------------------------------------------- Zeit
  const Echt = Date, D0 = cfg.datum;
  class FilmDate extends Echt {
    constructor(...a) { if (a.length) super(...a); else super(D0 + T); }
    static now() { return D0 + T; }
  }
  window.Date = FilmDate;
  performance.now = () => T;
  window.requestAnimationFrame = (f) => { raf.set(++nr, f); return nr; };
  window.cancelAnimationFrame = (i) => raf.delete(i);
  window.setTimeout = (f, ms = 0, ...a) => { tim.set(++nr, { t: T + Math.max(0, ms || 0), f, a }); return nr; };
  window.setInterval = (f, ms = 0, ...a) => { const iv = Math.max(1, ms || 0); tim.set(++nr, { t: T + iv, f, a, iv }); return nr; };
  window.clearTimeout = window.clearInterval = (i) => tim.delete(i);

  // ---------------------------------------------------------------- sanftes Scrollen auf der Filmuhr
  const SCROLL_MS = 400, fahrten = new Map();   // Ziel -> { x0, y0, x1, y1, t0 }
  const echtFensterScroll = window.scrollTo.bind(window), echtScroll = Element.prototype.scrollTo;
  const lage = (ziel) => (ziel === window ? [window.scrollX, window.scrollY] : [ziel.scrollLeft, ziel.scrollTop]);
  const setze = (ziel, x, y) => {
    if (ziel === window) echtFensterScroll({ left: x, top: y, behavior: "instant" });
    else echtScroll.call(ziel, { left: x, top: y, behavior: "instant" });
  };
  function fahre(ziel, o) {
    const [x, y] = lage(ziel), el = ziel === window ? document.documentElement : ziel;
    const mx = Math.max(0, el.scrollWidth - el.clientWidth), my = Math.max(0, el.scrollHeight - el.clientHeight);
    const x1 = Math.min(mx, Math.max(0, o.left ?? x)), y1 = Math.min(my, Math.max(0, o.top ?? y));
    const f = fahrten.get(ziel);
    if (f && Math.abs(f.x1 - x1) < 1 && Math.abs(f.y1 - y1) < 1) return;
    fahrten.set(ziel, { x0: x, y0: y, x1, y1, t0: T });
  }
  const weich = (o) => o && typeof o === "object" && o.behavior === "smooth";
  window.scrollTo = window.scroll = (...a) => { if (weich(a[0])) return fahre(window, a[0]); fahrten.delete(window); echtFensterScroll(...a); };
  Element.prototype.scrollTo = Element.prototype.scroll = function (...a) { if (weich(a[0])) return fahre(this, a[0]); fahrten.delete(this); echtScroll.apply(this, a); };
  function fahrtenSchritt() {
    for (const [ziel, f] of fahrten) {
      const p = Math.min(1, (T - f.t0) / SCROLL_MS), e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      setze(ziel, f.x0 + (f.x1 - f.x0) * e, f.y0 + (f.y1 - f.y0) * e);
      if (p >= 1) fahrten.delete(ziel);
    }
  }

  // ---------------------------------------------------------------- Ton
  const SR = 48000;
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * cfg.sekunden), SR);
  const echtResume = OfflineAudioContext.prototype.resume.bind(ctx);
  Object.defineProperty(ctx, "state", { get: () => "running" });
  Object.defineProperty(ctx, "outputLatency", { get: () => 0 });
  Object.defineProperty(ctx, "baseLatency", { get: () => 0 });
  ctx.resume = () => Promise.resolve();
  ctx.close = () => Promise.resolve();
  ctx.createMediaStreamSource = () => ctx.createGain();
  if (ctx.audioWorklet) ctx.audioWorklet.addModule = () => Promise.resolve();
  window.AudioContext = window.webkitAudioContext = function () { return ctx; };
  let gerendert = null;
  async function tonBis(sek) {
    const halt = ctx.suspend(sek);
    if (!gerendert) gerendert = ctx.startRendering(); else echtResume();
    await halt;
  }

  // ---------------------------------------------------------------- Mikrofon
  const spur = { label: cfg.geraet, readyState: "live", muted: false, enabled: true, kind: "audio",
    getSettings: () => ({ deviceId: "film", sampleRate: SR, channelCount: 1 }), getCapabilities: () => ({}),
    addEventListener() {}, removeEventListener() {}, stop() {} };
  const strom = { getTracks: () => [spur], getAudioTracks: () => [spur] };
  if (navigator.mediaDevices) {
    // „Beim ersten Mal fragt dein Handy“: auf Wunsch wartet die Seite hier, bis __film.erlauben() „Zulassen“ sagt
    navigator.mediaDevices.getUserMedia = async () => { if (sperre) await new Promise((r) => wartende.push(r)); return strom; };
    navigator.mediaDevices.enumerateDevices = async () => [{ kind: "audioinput", deviceId: "film", label: cfg.geraet }];
  }
  const knoten = [], quellen = [], wartende = [];
  let sperre = false;
  window.AudioWorkletNode = function (c) {
    const g = c.createGain();
    g.port = { onmessage: null, postMessage() {}, addEventListener() {}, start() {} };
    g.frame = Math.ceil(c.currentTime * SR);
    knoten.push(g);
    return g;
  };
  // Grundrauschen aus einem eigenen Zufall (nicht Math.random: das Mikrofon darf den Zufall der Seite nicht verschieben)
  let r = 12345;
  const rausch = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296 - 0.5; };
  function mikroBis() {
    let k = null;
    for (let i = knoten.length - 1; i >= 0; i--) if (knoten[i].port.onmessage) { k = knoten[i]; break; }
    if (!k) return;
    while ((k.frame + 1024) / SR <= ctx.currentTime + 1e-9) {
      const d = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) d[i] = rausch() * 0.0006;
      for (const q of quellen) {
        const von = Math.max(0, q.frame - k.frame), bis = Math.min(1024, q.frame + q.data.length - k.frame);
        for (let i = von; i < bis; i++) d[i] += q.data[k.frame + i - q.frame];
      }
      k.port.onmessage({ data: { frame: k.frame, data: d, leer: 0 } });
      k.frame += 1024;
    }
  }
  const zuFloat = (b64) => new Float32Array(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);
  const zuB64 = (f32) => {
    const u = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength);
    let s = "";
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  };

  // ---------------------------------------------------------------- Ablauf
  const gesehen = new WeakMap();
  const atem = () => new Promise((ok) => echtTimeout(ok, 0));
  window.__film = {
    get t() { return T; },
    get tonZeit() { return ctx.currentTime; },
    // was das Mikrofon ab der Zeit `ab` (Sekunden der Audio-Uhr der Seite) hört
    hoere(ab, b64) { quellen.push({ frame: Math.round(ab * SR), data: zuFloat(b64) }); },
    saat(n) { s = n >>> 0; },
    erlaubnisWarten() { sperre = true; },
    erlauben() { sperre = false; for (const r of wartende.splice(0)) r(); },
    async atmen(n = 5) { for (let i = 0; i < n; i++) await atem(); },
    async weiter(ms) {
      const ziel = T + ms;
      await tonBis(ziel / 1000);
      for (;;) {
        let n = null;
        for (const [i, x] of tim) if (x.t <= ziel && (!n || x.t < n[1].t)) n = [i, x];
        if (!n) break;
        const [i, x] = n;
        T = Math.max(T, x.t);
        if (x.iv) x.t += x.iv; else tim.delete(i);
        x.f(...x.a);
        await null;
      }
      T = ziel;
      mikroBis();
      const l = [...raf.values()];
      raf.clear();
      for (const f of l) f(T);
      fahrtenSchritt();
      for (const a of document.getAnimations()) {
        if (!gesehen.has(a)) gesehen.set(a, T);
        a.pause();
        a.currentTime = T - gesehen.get(a);
      }
      await atem();
    },
    // alles, was die Seite gespielt hat: die Sekunden [von, von + dauer), beide Kanäle als base64 (Float32)
    async ton(von, dauer) {
      echtResume();
      const buf = await gerendert, a = Math.round(von * SR), n = Math.round(dauer * SR);
      return [0, 1].map((k) => zuB64(buf.getChannelData(k).slice(a, a + n)));
    },
  };
}
