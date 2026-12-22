// Notenlesetrainer: die Notenzeile zeichnen (Konzept konzept/offen/notenlesen.md, Abschnitt 9) – als SVG-Text, ohne Browser prüfbar.
// Dieselbe Funktion zeichnet die Bahn, die kleinen Zeilen der Merkhilfe und des Ergebnisses (später die Karte „Meine Noten“).
// Schlüssel, ganze Note, Kreuz und B sind Pfade der Schrift Emmentaler aus ../js/notenzeichen.js (erzeugt von tools/notenzeichen.py).
// Alle Farben kommen über CSS (lesen.css): Linien, Schlüssel und Noten zeichnen mit currentColor – rein schwarz auf weiß bzw. weiß auf schwarz,
// nie gefärbt; Rückmeldung geben nur Band, Ziellinie, Zeichen und Namen.
import { NOTENZEICHEN, EINHEIT } from "../js/notenzeichen.js?v=6eb836c8";
import { BEREICH_MIDI, STROM, UNTERSTER_PLATZ } from "../js/notenlesen.js?v=6eb836c8";

export const LS = 10;                         // SVG-Einheiten je Linienabstand (so bleiben Schrift und Linien in ganzen Zahlen)
export const HALB = LS / 2;                   // ein halber Linienabstand: ein Platz auf der Zeile
export const TAKT = 6 * LS;                   // Abstand zweier Noten auf der Bahn: ein Takt
export const ZIEL_X = 6.5 * LS;               // die Ziellinie, gleich rechts vom Schlüssel
export const SCHLUESSEL_X = 0.7 * LS;         // Ursprung des Schlüssels (auf der G-Linie)
const SKALA = EINHEIT * LS;                   // Glyph-Pfade: scale(SKALA, -SKALA)
const breiteVon = (name) => (NOTENZEICHEN[name].box[2] - NOTENZEICHEN[name].box[0]) * SKALA;
export const KOPF_BREITE = breiteVon("ganze");
export const SCHLUESSEL_RECHTS = SCHLUESSEL_X + NOTENZEICHEN.schluessel.box[2] * SKALA;
const HL_HALB = KOPF_BREITE / 2 + 0.45 * LS;  // Hilfslinie: Kopf plus ein wenig auf beiden Seiten
const VZ_LUFT = 0.3 * LS;                     // Abstand zwischen Vorzeichen und Notenkopf
const STAB = 0.13 * LS;                       // Strichstärke der Linien

const zahl = (x) => String(Math.round(x * 100) / 100);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Wie hoch die Zeile gezeichnet wird: von der höchsten bis zur tiefsten Note, mindestens so hoch wie der Schlüssel; dazu oben und unten eine Reihe
// für Zeichen und Namen. Alles in Plätzen (halben Linienabständen) von der untersten Linie aus. Die Höhe hängt am Bereich und bleibt in der Runde gleich.
const SCHLUESSEL_OBEN = 2 + NOTENZEICHEN.schluessel.box[3] * EINHEIT * 2 + 0.3;     // Platz der Oberkante des Schlüssels (G-Linie = 2)
const SCHLUESSEL_UNTEN = 2 + NOTENZEICHEN.schluessel.box[1] * EINHEIT * 2 - 0.3;
export function geometrie({ min, max, oben = 0, unten = 0, breite }) {
  const platzOben = Math.max(SCHLUESSEL_OBEN, max + 1.8), platzUnten = Math.min(SCHLUESSEL_UNTEN, min - 1.8);
  const yNull = oben + platzOben * HALB;
  return {
    min, max, platzOben, platzUnten, oben, unten, breite,
    hoehe: oben + (platzOben - platzUnten) * HALB + unten,
    y: (platz) => yNull - platz * HALB,
    yNull,
  };
}
// Platz des tiefsten und höchsten Notenkopfs je Bereich (aus den MIDI-Grenzen der Logik, nicht von Hand)
const STAMM_AB_C = [0, 2, 4, 5, 7, 9, 11];
const platzVon = (midi) => { const oktave = Math.floor(midi / 12) - 1, ton = ((midi % 12) + 12) % 12, i = STAMM_AB_C.indexOf(ton); return (oktave - 3) * 7 + i + UNTERSTER_PLATZ; };
export const bereichPlaetze = (bereich) => ({ min: platzVon(BEREICH_MIDI[bereich][0]), max: platzVon(BEREICH_MIDI[bereich][1]) });
export const OBEN_REIHE = 3.2 * LS, UNTEN_REIHE = 4.6 * LS;
export const TEMPO_REIHE = 2.1 * LS;           // die Challenge schreibt ihre Tempoangabe in eine eigene Reihe ganz oben (über den Zeichen ✓ ✗ und +Punkte der Noten)
export const bahnGeometrie = (bereich, tempo = false) => geometrie({ ...bereichPlaetze(bereich), oben: OBEN_REIHE + (tempo ? TEMPO_REIHE : 0), unten: UNTEN_REIHE, breite: ZIEL_X + (STROM.takte + 0.25) * TAKT });

// Ein Zeichen aus der Schrift an Stelle (x, y): der Ursprung des Zeichens liegt dort
export const zeichen = (name, x, y, klasse = "") =>
  `<path${klasse ? ` class="${klasse}"` : ""} transform="translate(${zahl(x)} ${zahl(y)}) scale(${SKALA} ${-SKALA})" d="${NOTENZEICHEN[name].d}"/>`;

// Eine Note mit ihren Hilfslinien und ihrem Vorzeichen; ihre Mitte liegt bei x = 0 (der Aufrufer schiebt die Gruppe mit transform)
export function noteSvg(n, geo, { klasse = "" } = {}) {
  const y = geo.y(n.platz);
  let s = "";
  for (let i = 0; i < n.hilfslinien.n; i++) {
    const p = n.hilfslinien.richtung < 0 ? -2 - 2 * i : 10 + 2 * i;
    s += `<line class="hl" x1="${zahl(-HL_HALB)}" x2="${zahl(HL_HALB)}" y1="${zahl(geo.y(p))}" y2="${zahl(geo.y(p))}"/>`;
  }
  if (n.vz !== 0) {
    const name = n.vz > 0 ? "kreuz" : "be", box = NOTENZEICHEN[name].box;
    s += zeichen(name, -KOPF_BREITE / 2 - VZ_LUFT - box[2] * SKALA, y, "vz");   // rechter Rand des Zeichens vor dem Notenkopf
  }
  s += zeichen("ganze", -KOPF_BREITE / 2 - NOTENZEICHEN.ganze.box[0] * SKALA, y, "nkopf");
  return `<g class="note${klasse ? " " + klasse : ""}" data-id="${esc(n.id)}" data-platz="${n.platz}" data-antwort="${esc(n.antwort)}"><g class="huepf">${s}</g></g>`;
}

// Die fünf Linien und der Schlüssel (der Schlüssel sitzt mit seinem Ursprung auf der G-Linie, Platz 2)
export function liniernSvg(geo) {
  let s = "";
  for (const p of [0, 2, 4, 6, 8]) s += `<line class="linie" x1="0" x2="${zahl(geo.breite)}" y1="${zahl(geo.y(p))}" y2="${zahl(geo.y(p))}"/>`;
  return s + zeichen("schluessel", SCHLUESSEL_X, geo.y(2), "schluessel");
}

// ---------------------------------------------------------------- Die Bahn
// Aufbau der Bahn von hinten nach vorn: Linien und Schlüssel, Ziellinie, Band (zieht mit der vordersten Note), Strom (Taktstriche und Noten, unter dem
// Schlüssel abgeschnitten), Marken (▲, ✓ ✗ und Namen der vordersten). Die Noten stecken schon im Strom; Bewegung ist nur ein `transform` der Gruppen.
const CLIP_X = SCHLUESSEL_RECHTS + 0.5 * LS;
const BAND_HALB = 2.5 * LS;
// Ein Platz im Strom: der Taktstrich hinter der Note und die Note selbst, k-te Note der Runde (die Challenge hängt Plätze nach, wenn der Strom weiterrückt)
export function platzSvg(n, k, bereich, tempo = false) {
  const geo = bahnGeometrie(bereich, tempo);
  return `<line class="takt" data-k="${k}" x1="${(k + 0.5) * TAKT}" x2="${(k + 0.5) * TAKT}" y1="${zahl(geo.y(8))}" y2="${zahl(geo.y(0))}"/>` +
    `<g class="platz" transform="translate(${k * TAKT} 0)" data-k="${k}">${noteSvg(n, geo)}</g>`;
}
// `tempo`: die Challenge schreibt die Tempoangabe (Adagio …, dazu kurz „accel.“ beim Wechsel und am Ende „Fine.“) links in eine eigene Reihe über der Notenzeile,
// wo im Notenblatt die Tempoangabe steht; lesen.js setzt den Text (#tempoName, #accel)
export function bahnSvg(bereich, noten = [], { beschreibung = "Notenzeile im Violinschlüssel", tempo = false } = {}) {
  const geo = bahnGeometrie(bereich, tempo), w = geo.breite, h = geo.hoehe, ex = tempo ? TEMPO_REIHE : 0;   // `ex`: die Reihe der Tempoangabe, die Zeichen der Noten sitzen darunter
  const strichOben = geo.y(8) - 0.8 * LS, strichUnten = geo.y(0) + 0.8 * LS;
  let strom = "";
  noten.forEach((n, k) => { strom += platzSvg(n, k, bereich, tempo); });
  const pfeil = `M ${-0.8 * LS} ${0.55 * LS} L ${0.8 * LS} ${0.55 * LS} L 0 ${-0.75 * LS} Z`;
  const svg = `<svg class="bahn-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${zahl(w)} ${zahl(h)}" data-w="${zahl(w)}" data-h="${zahl(h)}" role="img" aria-label="${esc(beschreibung)}" preserveAspectRatio="xMidYMid meet">` +
    `<defs><clipPath id="stromClip"><rect x="${zahl(CLIP_X)}" y="0" width="${zahl(w - CLIP_X)}" height="${zahl(h)}"/></clipPath></defs>` +
    `<g class="notenzeile">${liniernSvg(geo)}</g>` +
    `<line class="ziel" x1="${ZIEL_X}" x2="${ZIEL_X}" y1="${zahl(strichOben - 1.6 * LS)}" y2="${zahl(strichUnten + 1.2 * LS)}"/>` +
    `<g id="band" class="band-g" transform="translate(${ZIEL_X} 0)" hidden><rect class="band" x="${-BAND_HALB}" y="${zahl(0.3 * LS + ex)}" width="${2 * BAND_HALB}" height="${zahl(h - 0.6 * LS - ex)}" rx="${LS * 0.6}"/></g>` +
    `<g clip-path="url(#stromClip)"><g id="strom" transform="translate(${ZIEL_X} 0)">${strom}</g></g>` +
    `<g id="marken" class="marken" transform="translate(${ZIEL_X} 0)" hidden>` +
      `<path class="pfeil" d="${pfeil}" transform="translate(0 ${zahl(h - UNTEN_REIHE + 1.3 * LS)})"/>` +
      `<text class="m-name" x="0" y="${zahl(h - 0.9 * LS)}" text-anchor="middle"></text>` +
      `<text class="m-zeichen" x="${-0.9 * LS}" y="${zahl(2.1 * LS + ex)}" text-anchor="middle"></text>` +
    `</g>` +
    `<g id="rueck" class="rueck" transform="translate(${ZIEL_X} 0)"></g>` +
    (tempo ? `<text id="tempoAngabe" class="tempo-angabe" x="${zahl(SCHLUESSEL_X)}" y="${zahl(1.75 * LS)}" text-anchor="start"><tspan id="tempoName" class="tempo-name"></tspan><tspan id="accel" class="accel" dx="${LS * 0.8}"></tspan></text>` : "") +
    `</svg>`;   // Rückmeldung „richtig“ an der Stelle der beantworteten Note (lesen.js füllt sie)
  return svg;
}

// Rückmeldung für eine richtige Antwort an der Stelle der Note: ein grünes Aufblitzen des Bandes, ✓ und die Punkte der Note („+14“); `#rueck` ist an der
// Ziellinie verankert, der Aufrufer legt die Gruppe auf die Stelle der Note
export function rueckSvg(bereich, punkte, tempo = false) {   // punkte null (Challenge: keine Punkte): nur Band und ✓
  const h = bahnGeometrie(bereich, tempo).hoehe, ex = tempo ? TEMPO_REIHE : 0;
  return `<rect class="band blitz" x="${-BAND_HALB}" y="${zahl(0.3 * LS + ex)}" width="${2 * BAND_HALB}" height="${zahl(h - 0.6 * LS - ex)}" rx="${LS * 0.6}"/>` +
    `<text class="m-haken" x="${-0.9 * LS}" y="${zahl(2.1 * LS + ex)}" text-anchor="middle">✓</text>` +
    (punkte === null ? "" : `<text class="m-plus" x="${0.5 * LS}" y="${zahl(2.1 * LS + ex)}" text-anchor="start">+${punkte}</text>`);
}

// ---------------------------------------------------------------- Kleine Zeilen: Merkhilfe, Ergebnis (Namen unter den Noten)
// Die Noten auf einer Zeile, bei mehr als `proZeile` in mehreren Zeilen untereinander (jede mit Schlüssel); `namen`: der Name unter jeder Note.
// Der Abstand richtet sich nach dem, was links und rechts jeder Note hängt (Vorzeichen, Hilfslinien): zwischen dem rechten Rand einer Note (Kopf oder Hilfslinie)
// und dem linken Rand der nächsten (Vorzeichen, Hilfslinie oder Kopf) bleibt mindestens eine halbe Kopfbreite Luft – so stößt kein Kreuz und kein B an den Kopf davor,
// und die Hilfslinien benachbarter Noten fließen nie zu einer Linie zusammen. Mindestens aber `abstand` von Mitte zu Mitte.
export const LUFT_MIN = KOPF_BREITE / 2;
export const linksVon = (n) => Math.max(KOPF_BREITE / 2,
  n.vz !== 0 ? KOPF_BREITE / 2 + VZ_LUFT + (NOTENZEICHEN[n.vz > 0 ? "kreuz" : "be"].box[2] - NOTENZEICHEN[n.vz > 0 ? "kreuz" : "be"].box[0]) * SKALA : 0,
  n.hilfslinien.n ? HL_HALB : 0);
export const rechtsVon = (n) => Math.max(KOPF_BREITE / 2, n.hilfslinien.n ? HL_HALB : 0);
// Mitten der Noten einer Zeile (x) und die Breite, die die Zeile braucht (ohne den Rand links vom ersten)
export function zeilenMitten(reihe, abstand) {
  const mitten = [];
  reihe.forEach((n, i) => { mitten.push(i === 0 ? Math.max(linksVon(n), abstand / 2) : mitten[i - 1] + Math.max(abstand, rechtsVon(reihe[i - 1]) + linksVon(n) + LUFT_MIN)); });
  const ende = reihe.length ? mitten[mitten.length - 1] + Math.max(rechtsVon(reihe[reihe.length - 1]), abstand / 2) : 0;
  return { mitten, ende };
}
export function zeilenSvg(noten, { proZeile = 8, namen = true, abstand = 3.9 * LS, beschreibung = "Noten im Violinschlüssel" } = {}) {
  if (!noten.length) return "";
  const reihen = [];
  for (let i = 0; i < noten.length; i += proZeile) reihen.push(noten.slice(i, i + proZeile));
  const vorn = SCHLUESSEL_RECHTS + 1.6 * LS, plan = reihen.map((r) => zeilenMitten(r, abstand));
  const breite = vorn + Math.max(proZeile * abstand, ...plan.map((p) => p.ende));   // alle Zeilen gleich breit: gleicher Maßstab
  return reihen.map((reihe, r) => {
    const ps = reihe.map((n) => n.platz);
    const geo = geometrie({ min: Math.min(...ps), max: Math.max(...ps), oben: 0.4 * LS, unten: namen ? 3.4 * LS : 0.4 * LS, breite });
    let s = "";
    reihe.forEach((n, i) => {
      const cx = vorn + plan[r].mitten[i];
      s += `<g transform="translate(${zahl(cx)} 0)">${noteSvg(n, geo)}`;
      if (namen) s += `<text class="name" x="0" y="${zahl(geo.hoehe - 0.8 * LS)}" text-anchor="middle">${esc(n.name)}</text>`;
      s += "</g>";
    });
    return `<svg class="zeile-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${zahl(geo.breite)} ${zahl(geo.hoehe)}" role="img" aria-label="${esc(beschreibung)}${reihen.length > 1 ? `, Zeile ${r + 1} von ${reihen.length}` : ""}: ${esc(reihe.map((n) => n.name).join(", "))}" preserveAspectRatio="xMinYMid meet">` +
      `<g class="notenzeile">${liniernSvg(geo)}</g>${s}</svg>`;
  }).join("");
}

// ---------------------------------------------------------------- Karte „Meine Noten“ (Stufe 5, Abschnitt 8)
// Je Vorzeichen eine Notenzeile von c bis c''' mit allen Noten, jede in ihrer eigenen Spalte; unter den Noten steht der Stand als kleine Scheibe mit Zeichen
// (✓ sitzt, ~ geht, ! unsicher, leerer Ring neu). Die Noten selbst sind dieselben rein schwarzen bzw. weißen wie auf der Bahn (`noteSvg`): der Stand steht nur in den
// Zeichen darunter, nie als Farbe der Note. Hat eine Note weniger als 20 px Breite, bricht die Zeile in zwei um (c bis h', c'' bis c''').
export const KARTE_MIN_PX = 20;
const KARTE_VORN = SCHLUESSEL_RECHTS + 1.4 * LS;                                    // links vom ersten Notenkopf: der Schlüssel
// Jede Note steht in einer Spalte gleicher Breite; die Spalte ist so breit, wie das engste Paar es braucht – dieselbe Regel wie in `zeilenMitten` (rechter Rand der einen, linker Rand der
// nächsten und eine halbe Kopfbreite Luft): so stößt kein Kreuz und kein B an den Kopf davor, und die Hilfslinien benachbarter Noten fließen nie zu einer Linie zusammen
export const karteSpalte = (noten) => Math.max(3.9 * LS, ...noten.slice(1).map((n, i) => rechtsVon(noten[i]) + linksVon(n) + LUFT_MIN));
const karteBreite = (anzahl, spalte) => KARTE_VORN + anzahl * spalte + 0.4 * LS;
const markeD = (spalte) => Math.min(0.8 * spalte, 3.4 * LS);                         // Durchmesser der Scheibe
// Der Name einer Note für Bildschirmleser und die Mausanzeige: „Cis eingestrichen“, „C klein“ (das tiefe c), „Des zweigestrichen“
export const tonName = (n) => `${n.name} ${["klein", "eingestrichen", "zweigestrichen", "dreigestrichen"][n.okt - 3]}`;
export const MARKEN_ZEICHEN = { sitzt: "✓", geht: "~", unsicher: "!", neu: "" };

// Wie viele Zeilen die Noten einer Gruppe auf `px` Breite brauchen: eine, solange jede Note mindestens 20 px breit ist, sonst zwei (c bis h' und c'' bis c''')
export function karteUmbruch(noten, px) {
  const spalte = karteSpalte(noten), pxJeNote = (px * spalte) / karteBreite(noten.length, spalte);
  return pxJeNote >= KARTE_MIN_PX ? [noten] : karteTeilen(noten);
}
// Immer in zwei Zeilen, wie die Oktave es vorgibt: bis h' und ab c'' (ohne Vorzeichen 14 + 8, mit Kreuz oder B 10 + 5)
export function karteTeilen(noten) {
  const unten = noten.filter((n) => n.midi < 72), oben = noten.filter((n) => n.midi >= 72);
  return unten.length && oben.length ? [unten, oben] : [noten];
}

// Eine Zeile der Karte: Linien, Schlüssel, die Noten und darunter die Marken. `standVon(note)` liefert „sitzt“, „geht“, „unsicher“ oder „neu“; `breite`: die Breite der Zeile in
// SVG-Einheiten (bei zwei Zeilen einer Gruppe dieselbe, damit der Maßstab gleich bleibt). → { svg, w, h } (Maße in Einheiten; die Seite setzt die Größe in px)
export function karteZeileSvg(noten, standVon, { breite, spalte, beschreibung = "Noten" }) {
  const ps = noten.map((n) => n.platz), d = markeD(spalte), reihe = d + 1.0 * LS;
  const geo = geometrie({ min: Math.min(...ps), max: Math.max(...ps), oben: 0.4 * LS, unten: reihe, breite });
  const cy = geo.hoehe - 0.5 * LS - d / 2;
  let s = "", marken = "";
  noten.forEach((n, i) => {
    const cx = KARTE_VORN + (i + 0.5) * spalte, k = standVon(n);
    s += `<g transform="translate(${zahl(cx)} 0)">${noteSvg(n, geo)}</g>`;
    const r = k === "geht" ? d / 2 * 0.85 : k === "neu" ? d / 2 * 0.8 : d / 2;
    marken += `<g class="k-${k}" transform="translate(${zahl(cx)} ${zahl(cy)})" data-id="${esc(n.id)}"><title>${esc(tonName(n))}: ${esc(({ neu: "noch nie gefragt", unsicher: "unsicher", geht: "geht", sitzt: "sitzt" })[k])}</title>` +
      `<circle r="${zahl(r)}"/>` + (MARKEN_ZEICHEN[k] ? `<text style="font-size:${zahl(d * (k === "geht" ? 0.95 : 0.62))}px" y="${zahl(k === "geht" ? d * 0.04 : d * 0.03)}">${MARKEN_ZEICHEN[k]}</text>` : "") + `</g>`;
  });
  const svg = `<svg class="karte-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${zahl(geo.breite)} ${zahl(geo.hoehe)}" data-w="${zahl(geo.breite)}" data-h="${zahl(geo.hoehe)}" role="img" ` +
    `aria-label="${esc(beschreibung)}: ${esc(noten.map((n) => `${tonName(n)} ${({ neu: "neu", unsicher: "unsicher", geht: "geht", sitzt: "sitzt" })[standVon(n)]}`).join(", "))}" preserveAspectRatio="xMidYMid meet">` +
    `<g class="notenzeile">${liniernSvg(geo)}</g>${s}<g class="marken-reihe">${marken}</g></svg>`;
  return { svg, w: geo.breite, h: geo.hoehe };
}
// Die Gruppen der Karte (je Vorzeichen alle Noten) auf `px` Breite: eine oder zwei Zeilen je Gruppe im selben Maßstab; Gruppen, die in einer Zeile bleiben, sind gleich breit
// (die schmalere bekommt rechts leere Linien), damit ihre Noten gleich groß sind. `umbruch: false`: nie umbrechen (quer ist die Karte an der Höhe gebunden, zwei Zeilen wären höher).
// `name(i)`: Beschreibung der i-ten Gruppe. → je Gruppe [{ svg, w, h }]
export function karteGruppenSvg(gruppen, standVon, { px, name = () => "Noten", umbruch = true }) {
  // umbruch: true = nur wo eine Note unter 20 px käme, "alle" = jede Gruppe in zwei Zeilen, alle im selben Maßstab, false = nie
  const teile = gruppen.map((noten) => (umbruch === "alle" ? karteTeilen(noten) : umbruch ? karteUmbruch(noten, px) : [noten])), spalten = gruppen.map(karteSpalte);
  const einzeln = Math.max(0, ...teile.map((t, i) => (t.length === 1 ? karteBreite(t[0].length, spalten[i]) : 0)));   // die breiteste der Gruppen, die in einer Zeile bleiben
  const allen = umbruch === "alle" ? Math.max(...teile.map((t, i) => karteBreite(Math.max(...t.map((x) => x.length)), spalten[i]))) : 0;   // alle Zeilen gleich breit: gleicher Maßstab
  return teile.map((t, i) => {
    const breite = allen || (t.length === 1 ? einzeln : karteBreite(Math.max(...t.map((x) => x.length)), spalten[i]));
    return t.map((zeile, j) => karteZeileSvg(zeile, standVon, { breite, spalte: spalten[i], beschreibung: `${name(i)}${t.length > 1 ? `, Zeile ${j + 1} von ${t.length}` : ""}` }));
  });
}
