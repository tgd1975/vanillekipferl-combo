// Audio-Worklet: reicht die Abtastwerte des Mikrofons in Blöcken zu 1024 Werten mit Zeitstempel
// (Abtastwert-Nummer der Audio-Uhr) an die Seite weiter. Läuft unabhängig vom Bildschirm-Takt.
// Zählt nebenbei Verarbeitungsschritte, in denen der Eingang keine Kanäle hat (`leer`, nur fürs Protokoll): mit dem nächsten
// Block, und bleibt der Eingang durchgehend leer, einmal pro Sekunde als eigene Nachricht { leer: n } ohne Abtastwerte.
class Abgriff extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(1024);
    this.n = 0;
    this.start = 0;
    this.leer = 0;          // leere Schritte seit der letzten Nachricht
    this.leerAb = -1;       // Abtastwert-Nummer, ab der der Eingang durchgehend leer ist (-1: nicht leer)
  }

  process(inputs) {
    const inp = inputs[0];
    if (!inp || !inp.length) {
      this.leer++;
      if (this.leerAb < 0) this.leerAb = currentFrame;
      if (currentFrame - this.leerAb >= sampleRate) { this.port.postMessage({ leer: this.leer }); this.leer = 0; this.leerAb = currentFrame; }
      return true;
    }
    this.leerAb = -1;
    const a = inp[0], b = inp[1];
    for (let i = 0; i < a.length; i++) {
      if (this.n === 0) this.start = currentFrame + i;
      this.buf[this.n++] = b ? (a[i] + b[i]) / 2 : a[i];   // Stereo-Mikrofone zu einem Kanal mischen
      if (this.n === this.buf.length) {
        this.port.postMessage({ frame: this.start, data: this.buf, leer: this.leer }, [this.buf.buffer]);
        this.leer = 0;
        this.buf = new Float32Array(1024);
        this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor("vk-abgriff", Abgriff);
