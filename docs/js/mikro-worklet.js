// Audio-Worklet: reicht die Abtastwerte des Mikrofons in Blöcken zu 1024 Werten mit Zeitstempel
// (Abtastwert-Nummer der Audio-Uhr) an die Seite weiter. Läuft unabhängig vom Bildschirm-Takt.
class Abgriff extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(1024);
    this.n = 0;
    this.start = 0;
  }

  process(inputs) {
    const inp = inputs[0];
    if (!inp || !inp.length) return true;
    const a = inp[0], b = inp[1];
    for (let i = 0; i < a.length; i++) {
      if (this.n === 0) this.start = currentFrame + i;
      this.buf[this.n++] = b ? (a[i] + b[i]) / 2 : a[i];   // Stereo-Mikrofone zu einem Kanal mischen
      if (this.n === this.buf.length) {
        this.port.postMessage({ frame: this.start, data: this.buf }, [this.buf.buffer]);
        this.buf = new Float32Array(1024);
        this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor("vk-abgriff", Abgriff);
