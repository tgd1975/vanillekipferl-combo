// Was beide Wege der Tonerkennung gemeinsam haben – im Worker (erkenner-worker.js) und auf der Seite (erkenner.js): den
// Analysator aus den Angaben anlegen und die Nachrichten der Seite abarbeiten. Ohne Browser testbar.
//
// Nachrichten der Seite, abgearbeitet in der Reihenfolge, in der sie ankommen; jede bringt den Kammerton mit (im Worker gibt
// es keinen localStorage, dort stünde er sonst immer auf 440):
//   { art: "neu", id, opt: { sr, range, noise, deckel, fluss, akkorde } }
//   { art: "block", id, nr, t0, daten }   →   { art: "punkte", nr, punkte, noise }
//   { art: "bereich", id, range }
//   { art: "weg", id }
import { Analysator, kammerton, setzeKammerton } from "./erkennung.js?v=80a4e581";

export function anlegen({ sr, range = null, noise, deckel = Infinity, fluss = false, akkorde = false }) {
  const a = new Analysator({ sr, range });
  if (noise != null) a.setNoise(noise);
  a.deckel = deckel; a.fluss = fluss; a.akkorde = akkorde;
  return a;
}

export function kern(senden) {
  const alle = new Map();
  return (m) => {
    if (m.kammerton && m.kammerton !== kammerton) setzeKammerton(m.kammerton);
    if (m.art === "neu") alle.set(m.id, anlegen(m.opt));
    else if (m.art === "bereich") alle.get(m.id).setRange(m.range);
    else if (m.art === "weg") alle.delete(m.id);
    else if (m.art === "block") {
      const a = alle.get(m.id), punkte = a.feed(m.daten, m.t0);
      a.frames.length = 0;   // die Messpunkte sammelt die Seite
      senden({ art: "punkte", nr: m.nr, punkte, noise: a.noise });
    }
  };
}
