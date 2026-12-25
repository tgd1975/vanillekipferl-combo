// Notenlesetrainer: die Notenzeile zeichnen (Konzept konzept/erledigt/notenlesen.md, Abschnitt 9) – als SVG-Text, ohne Browser prüfbar.
// Dieselbe Funktion zeichnet die Bahn, die kleinen Zeilen der Merkhilfe und des Ergebnisses (später die Karte „Meine Noten“).
// Violin- und Bassschlüssel, ganze Note, Kreuz und B sind Pfade der Schrift Emmentaler aus ../js/notenzeichen.js (erzeugt von tools/notenzeichen.py).
// Alle Farben kommen über CSS (lesen.css): Linien, Schlüssel und Noten zeichnen mit currentColor – rein schwarz auf weiß bzw. weiß auf schwarz,
// nie gefärbt; Rückmeldung geben nur Band, Ziellinie, Zeichen und Namen.
import { NOTENZEICHEN, EINHEIT } from "../js/notenzeichen.js?v=ebf94c5a";
import { bereichMidi, platzVonMidi, schluesselVon, SCHLUESSEL_NAMEN, STROM } from "../js/notenlesen.js?v=ebf94c5a";

export const LS = 10;                         // SVG-Einheiten je Linienabstand (so bleiben Schrift und Linien in ganzen Zahlen)
export const HALB = LS / 2;                   // ein halber Linienabstand: ein Platz auf der Zeile
export const TAKT = 6 * LS;                   // Abstand zweier Noten auf der Bahn: ein Takt
export const ZIEL_X = 6.5 * LS;               // die Ziellinie, gleich rechts vom Schlüssel
export const SCHLUESSEL_X = 0.7 * LS;         // Ursprung des Schlüssels (Violinschlüssel auf der G-Linie, Bassschlüssel auf der F-Linie)
// Welches Zeichen ein Schlüssel ist und auf welchem Platz sein Ursprung liegt: der Violinschlüssel auf der zweiten Linie von unten, der Bassschlüssel auf der zweiten von oben (zwischen seinen Punkten)
export const SCHLUESSEL_ZEICHEN = { violin: { name: "schluessel", platz: 2 }, bass: { name: "bassschluessel", platz: 6 } };
const SKALA = EINHEIT * LS;                   // Glyph-Pfade: scale(SKALA, -SKALA)
const breiteVon = (name) => (NOTENZEICHEN[name].box[2] - NOTENZEICHEN[name].box[0]) * SKALA;
export const KOPF_BREITE = breiteVon("ganze");
export const schluesselRechts = (schluessel = "violin") => SCHLUESSEL_X + NOTENZEICHEN[SCHLUESSEL_ZEICHEN[schluessel].name].box[2] * SKALA;
export const SCHLUESSEL_RECHTS = schluesselRechts("violin");
const HL_HALB = KOPF_BREITE / 2 + 0.45 * LS;  // Hilfslinie: Kopf plus ein wenig auf beiden Seiten
const VZ_LUFT = 0.3 * LS;                     // Abstand zwischen Vorzeichen und Notenkopf
const STAB = 0.13 * LS;                       // Strichstärke der Linien

const zahl = (x) => String(Math.round(x * 100) / 100);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Wie weit Köpfe und Vorzeichen der Noten hinauf und hinunter reichen (in Plätzen), aus dem Außenmaß `box` der Zeichen: ein B ragt weit über, ein Kreuz über und unter seine Note
export function reichtBis(noten) {
  const kanten = noten.flatMap((n) => (n.vz ? ["ganze", n.vz > 0 ? "kreuz" : "be"] : ["ganze"]).map((z) => [n.platz + NOTENZEICHEN[z].box[3] * EINHEIT * 2, n.platz + NOTENZEICHEN[z].box[1] * EINHEIT * 2]));
  return { hoch: Math.max(...kanten.map((k) => k[0])), tief: Math.min(...kanten.map((k) => k[1])) };
}
// Wie hoch die Zeile gezeichnet wird: von der höchsten bis zur tiefsten Note samt Vorzeichen (`hoch`, `tief` aus `reichtBis`; die Bahn braucht sie nicht, ihre Reihen für Zeichen und Namen sind breit genug), mindestens so hoch wie der Violinschlüssel (auch im Bassschlüssel, so bleibt die Bahn beim Wechsel gleich); dazu oben und unten eine Reihe
// für Zeichen und Namen. Die kleinen Zeilen im Bass enden unten an der untersten Linie (`unterkante`): der Bassschlüssel reicht nicht darunter, die Namen rücken an die Zeile. Alles in Plätzen (halben Linienabständen) von der untersten Linie aus. Die Höhe hängt am Bereich und bleibt in der Runde gleich.
const SCHLUESSEL_OBEN = 2 + NOTENZEICHEN.schluessel.box[3] * EINHEIT * 2 + 0.3;     // Platz der Oberkante des Schlüssels (G-Linie = 2)
const SCHLUESSEL_UNTEN = 2 + NOTENZEICHEN.schluessel.box[1] * EINHEIT * 2 - 0.3;
export function geometrie({ min, max, oben = 0, unten = 0, breite, unterkante = SCHLUESSEL_UNTEN, hoch = max, tief = min }) {
  const platzOben = Math.max(SCHLUESSEL_OBEN, max + 1.8, hoch), platzUnten = Math.min(unterkante, min - 1.8, tief);   // unter `platzUnten` beginnt die Reihe der Namen bzw. Marken: dorthin ragt nichts
  const yNull = oben + platzOben * HALB;
  return {
    min, max, platzOben, platzUnten, oben, unten, breite,
    hoehe: oben + (platzOben - platzUnten) * HALB + unten,
    y: (platz) => yNull - platz * HALB,
    yNull,
  };
}
// Platz des tiefsten und höchsten Notenkopfs je Bereich (aus den MIDI-Grenzen der Logik, nicht von Hand)
export const bereichPlaetze = (bereich, schluessel = "violin") => { const [von, bis] = bereichMidi(bereich, schluessel); return { min: platzVonMidi(von, schluessel), max: platzVonMidi(bis, schluessel) }; };
export const OBEN_REIHE = 3.2 * LS, UNTEN_REIHE = 4.6 * LS;
export const TEMPO_REIHE = 2.1 * LS;           // die Challenge schreibt ihre Tempoangabe in eine eigene Reihe ganz oben (über den Zeichen ✓ ✗ und +Punkte der Noten)
export const bahnGeometrie = (bereich, tempo = false, schluessel = "violin") => geometrie({ ...bereichPlaetze(bereich, schluessel), oben: OBEN_REIHE + (tempo ? TEMPO_REIHE : 0), unten: UNTEN_REIHE, breite: ZIEL_X + (STROM.takte + 0.25) * TAKT });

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

// Die fünf Linien und der Schlüssel (er sitzt mit seinem Ursprung auf seiner Linie, `SCHLUESSEL_ZEICHEN`)
export function liniernSvg(geo, schluessel = "violin") {
  let s = "";
  for (const p of [0, 2, 4, 6, 8]) s += `<line class="linie" x1="0" x2="${zahl(geo.breite)}" y1="${zahl(geo.y(p))}" y2="${zahl(geo.y(p))}"/>`;
  const z = SCHLUESSEL_ZEICHEN[schluessel];
  return s + zeichen(z.name, SCHLUESSEL_X, geo.y(z.platz), "schluessel");
}

// ---------------------------------------------------------------- Die Bahn
// Aufbau der Bahn von hinten nach vorn: Linien und Schlüssel, Ziellinie, Band (zieht mit der vordersten Note), Strom (Taktstriche und Noten, unter dem
// Schlüssel abgeschnitten), Marken (▲, ✓ ✗ und Namen der vordersten). Die Noten stecken schon im Strom; Bewegung ist nur ein `transform` der Gruppen.
const clipX = (schluessel) => schluesselRechts(schluessel) + 0.5 * LS;
const BAND_HALB = 2.5 * LS;
// Ein Platz im Strom: der Taktstrich hinter der Note und die Note selbst, k-te Note der Runde (die Challenge hängt Plätze nach, wenn der Strom weiterrückt)
export function platzSvg(n, k, bereich, tempo = false) {
  const geo = bahnGeometrie(bereich, tempo, schluesselVon(n));
  return `<line class="takt" data-k="${k}" x1="${(k + 0.5) * TAKT}" x2="${(k + 0.5) * TAKT}" y1="${zahl(geo.y(8))}" y2="${zahl(geo.y(0))}"/>` +
    `<g class="platz" transform="translate(${k * TAKT} 0)" data-k="${k}">${noteSvg(n, geo)}</g>`;
}
// `tempo`: die Challenge schreibt die Tempoangabe (Adagio …, dazu kurz „accel.“ beim Wechsel und am Ende „Fine.“) links in eine eigene Reihe über der Notenzeile,
// wo im Notenblatt die Tempoangabe steht; lesen.js setzt den Text (#tempoName, #accel)
export function bahnSvg(bereich, noten = [], { schluessel = "violin", beschreibung = `Notenzeile im ${SCHLUESSEL_NAMEN[schluessel]}`, tempo = false } = {}) {
  const geo = bahnGeometrie(bereich, tempo, schluessel), w = geo.breite, h = geo.hoehe, ex = tempo ? TEMPO_REIHE : 0;   // `ex`: die Reihe der Tempoangabe, die Zeichen der Noten sitzen darunter
  const strichOben = geo.y(8) - 0.8 * LS, strichUnten = geo.y(0) + 0.8 * LS;
  let strom = "";
  noten.forEach((n, k) => { strom += platzSvg(n, k, bereich, tempo); });
  const pfeil = `M ${-0.8 * LS} ${0.55 * LS} L ${0.8 * LS} ${0.55 * LS} L 0 ${-0.75 * LS} Z`;
  const svg = `<svg class="bahn-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${zahl(w)} ${zahl(h)}" data-w="${zahl(w)}" data-h="${zahl(h)}" role="img" aria-label="${esc(beschreibung)}" preserveAspectRatio="xMidYMid meet">` +
    `<defs><clipPath id="stromClip"><rect x="${zahl(clipX(schluessel))}" y="0" width="${zahl(w - clipX(schluessel))}" height="${zahl(h)}"/></clipPath></defs>` +
    `<g class="notenzeile">${liniernSvg(geo, schluessel)}</g>` +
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
export function rueckSvg(bereich, punkte, tempo = false, schluessel = "violin") {   // punkte null (Challenge: keine Punkte): nur Band und ✓
  const h = bahnGeometrie(bereich, tempo, schluessel).hoehe, ex = tempo ? TEMPO_REIHE : 0;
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
// Der Schlüssel der Zeile ist der der Noten
export function zeilenSvg(noten, { proZeile = 8, namen = true, abstand = 3.9 * LS, beschreibung = `Noten im ${SCHLUESSEL_NAMEN[schluesselVon(noten[0])]}` } = {}) {
  if (!noten.length) return "";
  const schluessel = schluesselVon(noten[0]);
  const reihen = [];
  for (let i = 0; i < noten.length; i += proZeile) reihen.push(noten.slice(i, i + proZeile));
  const vorn = schluesselRechts(schluessel) + 1.6 * LS, plan = reihen.map((r) => zeilenMitten(r, abstand));
  const breite = vorn + Math.max(proZeile * abstand, ...plan.map((p) => p.ende));   // alle Zeilen gleich breit: gleicher Maßstab
  return reihen.map((reihe, r) => {
    const ps = reihe.map((n) => n.platz);
    const geo = geometrie({ min: Math.min(...ps), max: Math.max(...ps), oben: 0.4 * LS, unten: namen ? 3.4 * LS : 0.4 * LS, breite, unterkante: schluessel === "bass" ? 0 : undefined, ...reichtBis(reihe) });
    let s = "";
    reihe.forEach((n, i) => {
      const cx = vorn + plan[r].mitten[i];
      s += `<g transform="translate(${zahl(cx)} 0)">${noteSvg(n, geo)}`;
      if (namen) s += `<text class="name" x="0" y="${zahl(geo.hoehe - 0.8 * LS)}" text-anchor="middle">${esc(n.name)}</text>`;
      s += "</g>";
    });
    return `<svg class="zeile-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${zahl(geo.breite)} ${zahl(geo.hoehe)}" role="img" aria-label="${esc(beschreibung)}${reihen.length > 1 ? `, Zeile ${r + 1} von ${reihen.length}` : ""}: ${esc(reihe.map((n) => n.name).join(", "))}" preserveAspectRatio="xMinYMid meet">` +
      `<g class="notenzeile">${liniernSvg(geo, schluessel)}</g>${s}</svg>`;
  }).join("");
}

// ---------------------------------------------------------------- Karte „Meine Noten“ (Stufe 5, Abschnitt 8)
// Je Vorzeichen eine Notenzeile über alle drei Oktaven (c bis c''' bzw. C bis c'') mit allen Noten, jede in ihrer eigenen Spalte; unter den Noten steht der Stand als kleine Scheibe mit Zeichen
// (✓ sitzt, ~ geht, ! unsicher, leerer Ring neu). Die Noten selbst sind dieselben rein schwarzen bzw. weißen wie auf der Bahn (`noteSvg`): der Stand steht nur in den
// Zeichen darunter, nie als Farbe der Note. Hat eine Note weniger als 20 px Breite, bricht die Zeile in zwei um (c bis h', c'' bis c''' bzw. C bis h, c' bis c'').
export const KARTE_MIN_PX = 20;
const karteVorn = (schluessel) => schluesselRechts(schluessel) + 1.4 * LS;           // links vom ersten Notenkopf: der Schlüssel
// Jede Note steht in einer Spalte gleicher Breite; die Spalte ist so breit, wie das engste Paar es braucht – dieselbe Regel wie in `zeilenMitten` (rechter Rand der einen, linker Rand der
// nächsten und eine halbe Kopfbreite Luft): so stößt kein Kreuz und kein B an den Kopf davor, und die Hilfslinien benachbarter Noten fließen nie zu einer Linie zusammen
export const karteSpalte = (noten) => Math.max(3.9 * LS, ...noten.slice(1).map((n, i) => rechtsVon(noten[i]) + linksVon(n) + LUFT_MIN));
const karteBreite = (anzahl, spalte, schluessel = "violin") => karteVorn(schluessel) + anzahl * spalte + 0.4 * LS;
const markeD = (spalte) => Math.min(0.8 * spalte, 3.4 * LS);                         // Durchmesser der Scheibe
// Der Name einer Note für Bildschirmleser und die Mausanzeige: „Cis eingestrichen“, „C klein“ (das tiefe c), „Des zweigestrichen“
export const tonName = (n) => `${n.name} ${["groß", "klein", "eingestrichen", "zweigestrichen", "dreigestrichen"][n.okt - 2]}`;
export const MARKEN_ZEICHEN = { sitzt: "✓", geht: "~", unsicher: "!", neu: "" };

// Wie viele Zeilen die Noten einer Gruppe auf `px` Breite brauchen: eine, solange jede Note mindestens 20 px breit ist, sonst zwei (die oberste Oktave für sich)
export function karteUmbruch(noten, px) {
  const spalte = karteSpalte(noten), pxJeNote = (px * spalte) / karteBreite(noten.length, spalte, schluesselVon(noten[0]));
  return pxJeNote >= KARTE_MIN_PX ? [noten] : karteTeilen(noten);
}
// Immer in zwei Zeilen, wie die Oktave es vorgibt: bis h' und ab c'' (im Bassschlüssel bis h und ab c'); ohne Vorzeichen 14 + 8, mit Kreuz oder B 10 + 5
export function karteTeilen(noten) {
  const ab = bereichMidi("alle", schluesselVon(noten[0]))[0] + 24;
  const unten = noten.filter((n) => n.midi < ab), oben = noten.filter((n) => n.midi >= ab);
  return unten.length && oben.length ? [unten, oben] : [noten];
}

// Eine Zeile der Karte: Linien, Schlüssel, die Noten und darunter die Marken. `standVon(note)` liefert „sitzt“, „geht“, „unsicher“ oder „neu“; `breite`: die Breite der Zeile in
// SVG-Einheiten (bei zwei Zeilen einer Gruppe dieselbe, damit der Maßstab gleich bleibt). → { svg, w, h } (Maße in Einheiten; die Seite setzt die Größe in px)
export function karteZeileSvg(noten, standVon, { breite, spalte, beschreibung = "Noten" }) {
  const ps = noten.map((n) => n.platz), d = markeD(spalte), reihe = d + 1.0 * LS, schluessel = schluesselVon(noten[0]);
  const geo = geometrie({ min: Math.min(...ps), max: Math.max(...ps), oben: 0.4 * LS, unten: reihe, breite, ...reichtBis(noten) });
  const cy = geo.hoehe - 0.5 * LS - d / 2;
  let s = "", marken = "";
  noten.forEach((n, i) => {
    const cx = karteVorn(schluessel) + (i + 0.5) * spalte, k = standVon(n);
    s += `<g transform="translate(${zahl(cx)} 0)">${noteSvg(n, geo)}</g>`;
    const r = k === "geht" ? d / 2 * 0.85 : k === "neu" ? d / 2 * 0.8 : d / 2;
    marken += `<g class="k-${k}" transform="translate(${zahl(cx)} ${zahl(cy)})" data-id="${esc(n.id)}"><title>${esc(tonName(n))}: ${esc(({ neu: "noch nie gefragt", unsicher: "unsicher", geht: "geht", sitzt: "sitzt" })[k])}</title>` +
      `<circle r="${zahl(r)}"/>` + (MARKEN_ZEICHEN[k] ? `<text style="font-size:${zahl(d * (k === "geht" ? 0.95 : 0.62))}px" y="${zahl(k === "geht" ? d * 0.04 : d * 0.03)}">${MARKEN_ZEICHEN[k]}</text>` : "") + `</g>`;
  });
  const svg = `<svg class="karte-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${zahl(geo.breite)} ${zahl(geo.hoehe)}" data-w="${zahl(geo.breite)}" data-h="${zahl(geo.hoehe)}" role="img" ` +
    `aria-label="${esc(beschreibung)}: ${esc(noten.map((n) => `${tonName(n)} ${({ neu: "neu", unsicher: "unsicher", geht: "geht", sitzt: "sitzt" })[standVon(n)]}`).join(", "))}" preserveAspectRatio="xMidYMid meet">` +
    `<g class="notenzeile">${liniernSvg(geo, schluessel)}</g>${s}<g class="marken-reihe">${marken}</g></svg>`;
  return { svg, w: geo.breite, h: geo.hoehe };
}
// Die Gruppen der Karte (je Vorzeichen alle Noten) auf `px` Breite: eine oder zwei Zeilen je Gruppe im selben Maßstab; Gruppen, die in einer Zeile bleiben, sind gleich breit
// (die schmalere bekommt rechts leere Linien), damit ihre Noten gleich groß sind. `umbruch: false`: nie umbrechen (quer ist die Karte an der Höhe gebunden, zwei Zeilen wären höher).
// `name(i)`: Beschreibung der i-ten Gruppe. → je Gruppe [{ svg, w, h }]
export function karteGruppenSvg(gruppen, standVon, { px, name = () => "Noten", umbruch = true }) {
  // umbruch: true = nur wo eine Note unter 20 px käme, "alle" = jede Gruppe in zwei Zeilen, alle im selben Maßstab, false = nie
  const teile = gruppen.map((noten) => (umbruch === "alle" ? karteTeilen(noten) : umbruch ? karteUmbruch(noten, px) : [noten])), spalten = gruppen.map(karteSpalte);
  const s = schluesselVon(gruppen[0]?.[0]), breiteBei = (anzahl, spalte) => karteBreite(anzahl, spalte, s);
  const einzeln = Math.max(0, ...teile.map((t, i) => (t.length === 1 ? breiteBei(t[0].length, spalten[i]) : 0)));   // die breiteste der Gruppen, die in einer Zeile bleiben
  const allen = umbruch === "alle" ? Math.max(...teile.map((t, i) => breiteBei(Math.max(...t.map((x) => x.length)), spalten[i]))) : 0;   // alle Zeilen gleich breit: gleicher Maßstab
  return teile.map((t, i) => {
    const breite = allen || (t.length === 1 ? einzeln : breiteBei(Math.max(...t.map((x) => x.length)), spalten[i]));
    return t.map((zeile, j) => karteZeileSvg(zeile, standVon, { breite, spalte: spalten[i], beschreibung: `${name(i)}${t.length > 1 ? `, Zeile ${j + 1} von ${t.length}` : ""}` }));
  });
}
