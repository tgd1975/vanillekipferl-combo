// Gemeinsame Klangerzeugung für Trainer und Viewer (WebAudio, ohne Samples)
const SY = {
  ctx: null, master: null, noise: null,
  TIMBRE: { voice: "voice", fretted: "pluck", keys: "piano", shaker: "shaker", harmonica: "reed" },
  // Kammerton a' (440 oder 443 Hz), gemerkt in localStorage „vk.kammerton“ – gesetzt über setzeKammerton (erkennung.js)
  a4: (() => { try { return +localStorage.getItem("vk.kammerton") === 443 ? 443 : 440; } catch { return 440; } })(),
  hz: (m) => SY.a4 * Math.pow(2, (m - 69) / 12),

  ensure() {
    if (SY.ctx) return;
    SY.nimm(SY.bauen({ latencyHint: "interactive" }));
  },

  // Ein AudioContext samt dem, was an ihm hängt. `latencyHint` nimmt er nur beim Anlegen: für den größeren Puffer nach
  // Aussetzern baut die Übungsseite einen zweiten und nimmt ihn statt des alten (tonpuffer.js).
  bauen(optionen, laut = 0.9) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC(optionen);
    const master = ctx.createGain(); master.gain.value = laut; master.connect(ctx.destination);
    const len = ctx.sampleRate * 0.5;
    const noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return { ctx, master, noise };
  },

  nimm({ ctx, master, noise }) { SY.ctx = ctx; SY.master = master; SY.noise = noise; },

  timbreFor(part) {
    if (part.role === "bass") return "bass";
    return SY.TIMBRE[part.kind] || "voice";
  },

  tone(dest, when, midi, dur, timbre, vel = 1) {
    const ctx = SY.ctx;
    if (timbre === "shaker") {
      const src = ctx.createBufferSource(); src.buffer = SY.noise;
      const bp = ctx.createBiquadFilter(); bp.type = "highpass"; bp.frequency.value = 5000;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(0.5 * vel, when + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.12);
      src.connect(bp).connect(g).connect(dest);
      src.start(when); src.stop(when + 0.15);
      return;
    }
    const f = SY.hz(midi);
    const g = ctx.createGain();
    const out = ctx.createBiquadFilter(); out.type = "lowpass";
    out.connect(g); g.connect(dest);
    const oscs = [];
    const add = (type, mult, gain) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * mult;
      const og = ctx.createGain(); og.gain.value = gain; o.connect(og).connect(out); oscs.push(o);
    };
    let end = when + dur;
    const peak = 0.22 * vel;
    if (timbre === "voice") {
      add("sine", 1, 1); add("triangle", 2, 0.15); out.frequency.value = 2500;
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(peak, when + 0.06);
      g.gain.setValueAtTime(peak, Math.max(when + 0.06, end - 0.06));
      g.gain.linearRampToValueAtTime(0, end);
    } else if (timbre === "reed") {        // Zungenklang der Mundharmonika: Sägezahn mit leicht verstimmter zweiter Zunge, gehaltener Ton
      add("sawtooth", 1, 0.5); add("sawtooth", 1.004, 0.35); add("triangle", 2, 0.15); out.frequency.value = 2200;
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(peak * 0.8, when + 0.05);
      g.gain.setValueAtTime(peak * 0.8, Math.max(when + 0.05, end - 0.05));
      g.gain.linearRampToValueAtTime(0, end);
    } else if (timbre === "pluck" || timbre === "piano") {
      add("triangle", 1, 1); add("sine", 2, timbre === "piano" ? 0.35 : 0.2);
      out.frequency.value = timbre === "piano" ? 3000 : 2200;
      const decay = timbre === "piano" ? 1.6 : 1.1;
      end = when + Math.max(dur, 0.12) + 0.08;
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(peak * 1.3, when + 0.006);
      g.gain.setTargetAtTime(peak * 0.05, when + 0.01, decay / 3);
      g.gain.setTargetAtTime(0, end - 0.06, 0.02);
    } else { // bass
      add("sine", 1, 1); add("sawtooth", 1, 0.25); out.frequency.value = 700;
      end = when + Math.max(dur, 0.12) + 0.05;
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(peak * 1.6, when + 0.01);
      g.gain.setTargetAtTime(peak * 0.6, when + 0.02, 0.3);
      g.gain.setTargetAtTime(0, end - 0.05, 0.02);
    }
    for (const o of oscs) { o.start(when); o.stop(end + 0.1); }
  },

  click(dest, when, strong) {
    const o = SY.ctx.createOscillator(); o.type = "square";
    o.frequency.value = strong ? 1600 : 1000;
    const g = SY.ctx.createGain();
    g.gain.setValueAtTime(strong ? 0.25 : 0.12, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.04);
    o.connect(g).connect(dest); o.start(when); o.stop(when + 0.05);
  }
};
