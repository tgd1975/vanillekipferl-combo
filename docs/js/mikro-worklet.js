// Audio-Worklet: reicht die Abtastwerte des Mikrofons in Blöcken zu 1024 Werten mit Zeitstempel
// (Abtastwert-Nummer der Audio-Uhr) an die Seite weiter. Läuft unabhängig vom Bildschirm-Takt.
// Hat der Eingang keine Kanäle (Firefox, wenn das Gerät Stille liefert, z. B. bei track.enabled = false), reicht der
// Worklet Stille weiter (128 Nullen je Schritt) statt nichts: die Blöcke laufen weiter, die Wache der Seite hält das nicht
// für ein totes Mikrofon, und die Ampel sagt „leise“ und nach 10 s „stumm“. Die Schritte ohne Kanäle zählt er in `leer`
// (nur fürs Protokoll): mit dem nächsten Block mitgeschickt.
// Auf die Nachricht { ende: true } hört er auf (process() gibt false zurück): ein getrennter Knoten würde sonst, besonders in
// Firefox, weiter Stille schicken.
const SCHRITT = 128;   // Länge eines Verarbeitungsschritts der Web Audio API

class Abgriff extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(1024);
    this.n = 0;
    this.start = 0;
    this.leer = 0;          // Schritte ohne Kanäle seit dem letzten Block
    this.ende = false;
    this.stille = new Float32Array(SCHRITT);
    this.port.onmessage = (ev) => { if (ev.data && ev.data.ende) this.ende = true; };
  }

  process(inputs) {
    if (this.ende) return false;
    const inp = inputs[0];
    let a, b;
    if (!inp || !inp.length) { this.leer++; a = this.stille; } else { a = inp[0]; b = inp[1]; }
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
