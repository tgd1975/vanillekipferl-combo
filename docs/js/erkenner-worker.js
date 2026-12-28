// Die Tonerkennung im eigenen Faden (Modul-Worker, konzept/erledigt/auslastung.md, Stufe 1). Die Arbeit steht in
// erkenner-kern.js; ein Fehler geht an die Seite zurück, die dann selbst weiterrechnet (erkenner.js).
import { kern } from "./erkenner-kern.js?v=c237b930";

const verarbeite = kern((m) => postMessage(m));
onmessage = (ev) => {
  try { verarbeite(ev.data); } catch (e) { postMessage({ art: "fehler", text: `${e && e.name}: ${e && e.message}` }); }
};
