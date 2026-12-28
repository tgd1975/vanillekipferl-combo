// Lagenfarbe und Gitarrenhals: ein Baustein für Startseite, Übungsseite und Lagentrainer (GESTALTUNG.md 3.5 und 7.8, Farben und
// Aussehen in ../lage.css). Bei den Stücken steht die Lage in der Kennung der Stimme bzw. des Blatts: `lage<n>` (lage0, lage2,
// lage5, lage7). Welche Bünde zu einer Lage gehören, sagt griffbrett.js. Ohne Browser bis auf die zwei Helfer am Ende.
import { FOKUS_LAGEN, MAX_LAGE, lageBuende, lageName } from "./griffbrett.js?v=78411ab5";

export const HALS_BUND = 12;                  // so weit reicht der Hals auf der Übungsseite und auf den Kacheln
export const HALS_ZAHLEN = [3, 5, 7, 9, 12];   // außerhalb der Lage nur diese Nummern

/** Die Lage aus der Kennung `lage<n>`, sonst null. */
export function lageAus(kennung) {
  const m = /^lage(\d{1,2})$/.exec(kennung || "");
  return m && Number(m[1]) <= MAX_LAGE ? Number(m[1]) : null;
}

/** Hat die Lage eine eigene Farbe? Die vier Lagen 0., II., V. und VII.; die übrigen behalten die braune Leiste. */
export const hatFarbe = (lage) => FOKUS_LAGEN.includes(lage);

/** Liegt der Bund in der Lage? 0. Lage: die leeren Saiten (Bund 0) und 1–4, sonst n bis n + 3; ohne Lage (null) keiner. */
export function imHals(lage, bund) {
  if (lage === null) return false;
  const { von, bis, leer } = lageBuende(lage);
  return (bund >= von && bund <= bis) || (leer && bund === 0);
}

/** Der Hals als HTML: Bund 0 bis `bis`, die Bünde der Lage hell, mit `nummern` die der Lage und 3, 5, 7, 9, 12.
 *  `aria-hidden`: die Lage steht überall daneben als Text. */
export function halsHtml({ lage = null, bis = HALS_BUND, nummern = true } = {}) {
  let s = "";
  for (let b = 0; b <= bis; b++) {
    const an = imHals(lage, b);
    s += `<i${an ? ' class="an"' : ""}>${nummern && (an || HALS_ZAHLEN.includes(b)) ? b : ""}</i>`;
  }
  return `<span class="hals" aria-hidden="true">${s}</span>`;
}

/** `data-lage` und damit die Lagenfarbe (lage.css) an ein Element, nur bei Lagen mit Farbe; `lage` null = braun. */
export function faerbeLage(el, lage) {
  if (hatFarbe(lage)) el.dataset.lage = lage; else delete el.dataset.lage;
}

/** Kopfleiste (`kopf`: .kopf oder .kopfbereich) und Streifen darunter auf eine Lage stellen; `lage` null = braun, nichts hervorgehoben. */
export function zeigeLage(kopf, leiste, lage, bis = HALS_BUND) {
  faerbeLage(kopf, lage);
  const html = halsHtml({ lage, bis });
  if (leiste.innerHTML !== html) leiste.innerHTML = html;
}

/** Die Lagen einer Kachel für ein ganzes Lagenstück (`data-lagen="0 2 5 7"`): je Lage ein Feld in ihrer Farbe mit Hals und Namen */
export function lagenFelderHtml(lagen) {
  return lagen.map((l) => `<span class="lagen-feld" data-lage="${l}">${halsHtml({ lage: l, nummern: false })}<span>${lageName(l)}</span></span>`).join("");
}

/** Startseite: in jede Kachel mit `data-lage` den kleinen Hals ohne Zahlen setzen, in die eines ganzen Lagenstücks (`data-lagen`)
 *  je Lage ein Feld (die Blöcke schreibt tools/lied.py). */
export function halsAufKacheln(wurzel) {
  for (const k of wurzel.querySelectorAll(".tile[data-lage], .tile[data-lagen]")) {
    const platz = k.querySelector(".ico");
    if (platz) platz.innerHTML = k.dataset.lagen ? lagenFelderHtml(k.dataset.lagen.split(" ").map(Number)) : halsHtml({ lage: Number(k.dataset.lage), nummern: false });
  }
}
