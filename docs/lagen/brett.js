// Lagentrainer: das Griffbrett als SVG zeichnen – für das Spielbrett (lagen.js) und das beschriftete Brett der Merkhilfe (merkhilfe-kasten.js, E-33).
// Reine Zeichenfunktionen ohne Zustand der Seite: Stimmung, Lage, Maße und Markierungen kommen als Parameter; heraus kommt eine SVG-Zeichenfolge.
// Die Farben stehen in lagen.css (Klassen unter `.griffbrett`), damit Hell und Dunkel ohne Neuzeichnen wechseln.
import * as G from "../js/griffbrett.js?v=5005bb68";

export const OBEN = 6, UNTEN = 22, LINKS = 48, RAND = 6;
export const html = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const DICKE = [1, 1.3, 1.7, 2.2, 2.7, 3.2];   // Saitenstärke, Saite 1 bis 6 (Gitarre); der E-Bass nimmt die vier dicksten, die Ukulele die vier dünnsten
const dicke = (stimmung, saite) => (stimmung.id === "e-bass" ? DICKE[saite + 1] : DICKE[saite - 1]);
export const key = (s) => `${s.saite}.${s.bund}`;

// Die Maße: Spalten (in der 0. Lage fünf: die leeren Saiten und Bund 1–4), Breite einer Zelle (44 bis `zelleMax`), Höhe einer Zeile.
// `weit`: Bünde, die auch zu sehen sein müssen (Griffhilfe der Übungsseite: eine Streckung über die Lage hinaus) – dann hat der
// Ausschnitt entsprechend mehr Spalten; ohne sie bleibt er der der Lage
export function geometrie({ breite, lage, zeile, saiten, zelleMax = 96, weit = [] }) {
  let { von, bis, leer } = G.lageBuende(lage);
  for (const b of weit) { if (b === 0) leer = true; else { von = Math.min(von, b); bis = Math.max(bis, b); } }
  if (leer) von = 1;
  const spalten = bis - von + 1 + (leer ? 1 : 0);
  const zelle = Math.max(44, Math.min(zelleMax, (breite - LINKS - RAND) / spalten));
  const bund = (i) => (leer ? i : von + i);                 // Bund der Spalte i (in der 0. Lage ist Spalte 0 die leere Saite)
  const mitteX = (i) => LINKS + (i + 0.5) * zelle;
  const mitteY = (saite) => OBEN + (saite - 0.5) * zeile;
  return { von, leer, spalten, zelle, zeile, bund, mitteX, mitteY, w: Math.round(LINKS + spalten * zelle + RAND), h: OBEN + saiten * zeile + UNTEN };
}

// Die Markierung wächst mit der Zeilenhöhe (Kreis 0,38 × Zeile, Schrift 0,8 × Radius; das „?“ etwas größer). `merk` (Merkhilfe): eine Pille mit dem
// Tonnamen – kräftig für die Stammtöne, blass für die Töne mit Vorzeichen; die Schrift bleibt dort bei 12 px.
export function markeSvg(m, cx, cy, zeile, zelle = 0) {
  if (!m) return "";
  if (m.art === "merk" || m.art === "merkvz") {
    const h = Math.min(zeile - 4, 24), w = Math.min(Math.max(zelle - 8, h), 50);
    return `<rect class="m" x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="${h / 2}"/><text class="ton" style="font-size:12px" x="${cx}" y="${cy + 1}">${html(m.text)}</text>`;
  }
  const r = Math.round(zeile * 0.38), schrift = Math.round(r * 0.82) + (m.art === "gefragt" ? 4 : 0), z = Math.round(r * 0.5);
  let s = `<circle class="m" cx="${cx}" cy="${cy}" r="${r}"/><text class="ton" style="font-size:${schrift}px" x="${cx}" y="${cy + 1}">${html(m.art === "gefragt" ? "?" : m.text)}</text>`;
  if (m.art === "richtig" || m.art === "falsch")
    s += `<circle class="zeichen" cx="${cx + r - 3}" cy="${cy - r + 3}" r="${z}"/><text class="zeichen" style="font-size:${Math.round(z * 1.4)}px" x="${cx + r - 3}" y="${cy - r + 4}">${m.art === "richtig" ? "✓" : "✗"}</text>`;
  return s;
}

// Die Lage, die Griffbrett und Hals darüber zeigen (lagen.js): die gewählte, bei „gemischt“ die der laufenden Frage; null = es gibt kein
// Griffbrett („gemischt“ im Startbild und nach der Runde), dann gibt es auch keinen Hals
export const brettLageVon = (lage, phase, frage) => (lage !== G.GEMISCHT ? lage : phase === "bereit" || phase === "ende" || !frage ? null : frage.lage);

// Das Griffbrett einer Lage. `marken`: Map „saite.bund“ → { art, text }; `tippbar`: jede Stelle ist eine Tippfläche (Spielbrett);
// `beschreibung`: der Text für Screenreader („Gitarre“, „Ukulele hohes g“)
export function brettSvg({ lage, stimmung = G.GITARRE, breite, zeile, marken = new Map(), tippbar = false, beschreibung = "", zelleMax = 96, zusatz = "", weit = [] }) {
  const n = stimmung.saiten.length, g = geometrie({ breite, lage, zeile, saiten: n, zelleMax, weit });
  const { von, leer, spalten, zelle } = g, xEnde = LINKS + spalten * zelle;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${g.w}" height="${g.h}" viewBox="0 0 ${g.w} ${g.h}" role="group" aria-label="Griffbrett ${html(beschreibung)}, ${html(G.lageUeberschrift(lage))}${html(zusatz)}">`;
  // Punkteinlagen (hinter allem), Doppelpunkt bei 12
  for (let i = 0; i < spalten; i++) {
    const b = g.bund(i);
    if (!G.EINLAGEN.includes(b)) continue;
    const ys = b === 12 ? [OBEN + (n / 2 - 1) * zeile, OBEN + (n / 2 + 1) * zeile] : [OBEN + (n / 2) * zeile];   // zwischen den Saiten: bei sechs die 3., 2. und 4. Linie, bei vier die 2., 1. und 3.
    for (const y of ys) s += `<circle class="einlage" cx="${g.mitteX(i)}" cy="${y}" r="7"/>`;
  }
  // Bundstäbchen und Sattel an den Rändern der Spalten. 0. Lage: der Sattel liegt zwischen den leeren Saiten und Bund 1, links davon
  // nichts; sonst steht am linken Rand das Stäbchen vor dem ersten Bund – bei der 1. Lage ist das der Sattel.
  for (let i = leer ? 1 : 0; i <= spalten; i++) {
    const x = LINKS + i * zelle, sattel = leer ? i === 1 : i === 0 && von === 1;
    s += `<line class="${sattel ? "sattel" : "bund"}" x1="${x}" y1="${OBEN}" x2="${x}" y2="${OBEN + n * zeile}"/>`;
  }
  // Saiten mit Beschriftung „3 · G“ (Ukulele: „4 · g“ bzw. „4 · G“)
  for (let saite = 1; saite <= n; saite++) {
    const y = g.mitteY(saite);
    s += `<line class="saite" stroke-width="${dicke(stimmung, saite)}" x1="${LINKS}" y1="${y}" x2="${xEnde}" y2="${y}"/>`;
    s += `<text class="name" x="${LINKS - 8}" y="${y + 4.5}" text-anchor="end">${saite} · ${html(G.saiteName(saite, stimmung))}</text>`;
  }
  // Nummern der Bünde vom Sattel gezählt, unter dem Ausschnitt
  for (let i = 0; i < spalten; i++)
    s += `<text class="nummer" x="${g.mitteX(i)}" y="${OBEN + n * zeile + 16}">${G.bundText(g.bund(i))}</text>`;
  // Die Stellen: Tippfläche, darauf die Markierung
  for (let saite = 1; saite <= n; saite++) for (let i = 0; i < spalten; i++) {
    const st = { saite, bund: g.bund(i) }, cx = g.mitteX(i), cy = g.mitteY(saite), m = marken.get(key(st));
    const name = `${saite}. Saite, ${st.bund === 0 ? "leer" : "Bund " + st.bund}`;
    s += `<g class="stelle${tippbar ? " tipp" : ""}" data-saite="${saite}" data-bund="${st.bund}"${tippbar ? ` tabindex="0" role="button" aria-label="${name}"` : ""}>` +
      `<rect class="flaeche" x="${LINKS + i * zelle}" y="${OBEN + (saite - 1) * zeile}" width="${zelle}" height="${zeile}"/>` +
      `<g class="marke${m ? " " + m.art : ""}" data-cx="${cx}" data-cy="${cy}" data-z="${zeile}">${markeSvg(m, cx, cy, zeile, zelle)}</g></g>`;
  }
  return s + "</svg>";
}
