// Lagentrainer: die Merkhilfe je Lage, ohne Browser (Konzept konzept/offen/lagentrainer.md, Abschnitt 5a, E-16 bis E-18).
// Jeder Tonname kommt aus der Stimmung (`saiten`, Vorgabe: die Gitarre aus griffbrett.js), nie aus einem getippten Text – so laufen
// Merkhilfe und Fragen nicht auseinander (tests/merkhilfe.test.mjs vergleicht jede Zeile mit der Stelle am Griffbrett). Fest sind
// nur Sätze wie „Eine Alte Dame Geht Heute Einkaufen“ und „die nächste leere Saite“. Die Seite (docs/lagen/merkhilfe-kasten.js)
// zeigt den Kasten nur, wo er erreichbar ist (`erreichbar`).
import { SAITEN, STAMMTOENE, GEMISCHT, klasse, istStammton, tonName, tonPaar, saiteName, lageBuende, lageName } from "./griffbrett.js?v=84caad5f";

export const MERKSATZ = "Eine Alte Dame Geht Heute Einkaufen";   // E A D G H E: die leeren Saiten der Gitarre, 6. → 1. Saite

// Der Ton an einer Stelle der Stimmung `saiten` (MIDI der leeren Saiten, Saite 1 zuerst), als Tonklasse 0–11
const tonBei = (saiten, saite, bund) => klasse(saiten[saite - 1] + bund);

// Alle Töne eines Bunds, von der tiefsten Saite zur höchsten (6. → 1.)
export function toeneAmBund(bund, saiten = SAITEN) {
  const liste = [];
  for (let saite = saiten.length; saite >= 1; saite--) {
    const k = tonBei(saiten, saite, bund);
    liste.push({ saite, bund, ton: k, name: tonName(k) });
  }
  return liste;
}

// ---------------------------------------------------------------- Regeln für jede Lage
// Oktave: von einer Stelle zwei Saiten dünner und ein paar Bünde weiter liegt derselbe Ton eine Oktave höher.
// → [{ von: tiefere Saite, nach: dünnere Saite, bunde }], je tiefer Saite mit einer dünneren zwei Saiten weiter
export function oktavSchritte(saiten = SAITEN) {
  const schritte = [];
  for (let von = saiten.length; von >= 3; von--) {
    const nach = von - 2;
    schritte.push({ von, nach, bunde: saiten[von - 1] + 12 - saiten[nach - 1] });
  }
  return schritte;
}
// Die Saite, die den Halbton „verschiebt“: Zwischen ihr und der nächsttieferen liegen nicht fünf Bünde (Gitarre: die H-Saite)
export function verschobeneSaiten(saiten = SAITEN) {
  const liste = [];
  for (let s = saiten.length; s >= 2; s--) {
    const abstand = saiten[s - 2] - saiten[s - 1];
    if (abstand !== 5) liste.push({ tief: s, duenn: s - 1, bund: abstand });
  }
  return liste;
}
export const ersteLetzteGleich = (saiten = SAITEN) => klasse(saiten[0]) === klasse(saiten[saiten.length - 1]);
// Die Stammton-Paare, die nur einen Bund auseinander liegen: E–F und H–C
export function halbtonPaare() {
  const paare = [];
  for (let i = 0; i < STAMMTOENE.length; i++) {
    const a = STAMMTOENE[i], b = STAMMTOENE[(i + 1) % STAMMTOENE.length];
    if ((b - a + 12) % 12 === 1) paare.push([a, b]);
  }
  return paare;
}

const aufzaehlung = (liste) => (liste.length > 1 ? `${liste.slice(0, -1).join(", ")} und ${liste[liste.length - 1]}` : liste.join(""));
const zahlWort = ["null", "einen", "zwei", "drei", "vier", "fünf"];   // „einen Bund“, „zwei Bünde“ … (4. Fall)
const bundWort = (n) => `${zahlWort[n] ?? n} ${n === 1 ? "Bund" : "Bünde"}`;

// Die Regeln, die in jeder Lage gelten: [{ kopf, text }]
export function regelnJedeLage(saiten = SAITEN) {
  const regeln = [];
  const schritte = oktavSchritte(saiten);
  if (schritte.length) {
    const norm = schritte[0].bunde;                                   // die erste (tiefste) Saite gibt die Regel vor
    const ausnahmen = schritte.filter((s) => s.bunde !== norm);
    let text = `zwei Saiten dünner, ${bundWort(norm)} weiter`;
    if (ausnahmen.length) {
      const namen = ausnahmen.map((s) => saiteName(s.von));            // „D- und G-Saite“
      text += ` – von der ${namen.length > 1 ? `${namen.slice(0, -1).join("-, ")}- und ${namen[namen.length - 1]}` : namen[0]}-Saite aus ${bundWort(ausnahmen[0].bunde)}`;
      const verschoben = verschobeneSaiten(saiten);
      if (verschoben.length === 1) text += ` (die ${saiteName(verschoben[0].duenn)}-Saite ist einen Halbton „verschoben“)`;
    }
    regeln.push({ kopf: "Oktave", text: text + "." });
  }
  if (ersteLetzteGleich(saiten)) regeln.push({ kopf: `1. und ${saiten.length}. Saite`, text: "heißen gleich – an jedem Bund derselbe Ton." });
  const paare = halbtonPaare().map(([a, b]) => `${tonName(a)}–${tonName(b)}`);
  regeln.push({ kopf: "Halbtöne", text: `Nur ${aufzaehlung(paare)} liegen einen Bund auseinander, alle anderen benachbarten Stammtöne zwei.` });
  return regeln;
}

// ---------------------------------------------------------------- Der Anker einer Lage
// Liegt ein Bund mit lauter Stammtönen in der Lage (Bund 0, 5, 10 oder 12), ist er der Anker; sonst der Bund mit den meisten
// Stammtönen (bei Gleichstand der kleinere), z. B. I. Lage Bund 3 (G · C · F · B · D · G), VI. Lage Bund 7.
export function ankerBund(lage, saiten = SAITEN) {
  const { von, bis, leer } = lageBuende(lage);
  const bunde = [];
  for (let b = leer ? 0 : von; b <= bis; b++) bunde.push(b);
  const stamm = (b) => toeneAmBund(b, saiten).filter((t) => istStammton(t.ton)).length;
  for (const b of [0, 5, 10, 12]) if (bunde.includes(b) && stamm(b) === saiten.length) return b;
  return bunde.reduce((beste, b) => (stamm(b) > stamm(beste) ? b : beste), bunde[0]);
}

// Eine Zeile „In dieser Lage“: { bund, vorsatz, toene: [{ saite, bund, ton, name }], nachsatz }; Text: zeileText
// Die Teile einer Zeile für die Anzeige: Vorsatz, die Töne („H · E · A“) und der Schluss („.“ bzw. ein Satz nach dem Punkt, der
// Merksatz nach einem Gedankenstrich) – „Bund 7: H · E · A · D · Fis · H.“
// `doppelt` (mit allen zwölf Tönen): ein Ton mit Vorzeichen steht mit beiden Namen da, „Fis/Ges“ – gefragt wird im Wechsel mit beiden (E-3)
export const zeileTeile = (z, doppelt = false) => ({
  vorsatz: z.vorsatz,
  toene: z.toene.map((t) => (doppelt ? tonPaar(t.ton) : t.name)).join(" · "),
  schluss: z.nachsatz ? (z.nachsatz.startsWith("–") ? " " : ". ") + z.nachsatz : ".",
});
export const zeileText = (z, doppelt = false) => { const t = zeileTeile(z, doppelt); return `${t.vorsatz} ${t.toene}${t.schluss}`; };

function zeileLeer(saiten) {
  return { bund: 0, vorsatz: `Leere Saiten (${saiten.length}. → 1.):`, toene: toeneAmBund(0, saiten), nachsatz: `– „${MERKSATZ}“.` };
}
function zeileGanzton(bund, saiten) {
  return { bund, vorsatz: `Bund ${bund} = ein Ganzton über der leeren Saite:`, toene: toeneAmBund(bund, saiten), nachsatz: "" };
}
// Bund 5 = die nächste leere Saite – bis auf die Saite, an der der Halbton verschoben ist (Gitarre: auf der G-Saite liegt das H auf Bund 4)
function zeileNaechste(bund, lage, saiten) {
  const { von, bis } = lageBuende(lage);
  const saetze = verschobeneSaiten(saiten).filter((v) => v.tief > 1).map((v) => {
    const aussen = v.bund < Math.max(1, von) || v.bund > bis;
    return `Auf der ${saiteName(v.tief)}-Saite liegt das ${tonName(klasse(saiten[v.duenn - 1]))} schon auf Bund ${v.bund}${aussen ? " – außerhalb der Lage" : ""}.`;
  });
  return { bund, vorsatz: `Bund ${bund} = die nächste leere Saite:`, toene: toeneAmBund(bund, saiten), nachsatz: saetze.join(" ") };
}
function zeileListe(bund, saiten) {
  return { bund, vorsatz: `Bund ${bund}:`, toene: toeneAmBund(bund, saiten), nachsatz: "" };
}
// Bund 12 ist die 0. Lage eine Oktave höher
function zeileOktave(bund, saiten) {
  return { bund, vorsatz: `Wie die ${lageName(0)}, eine Oktave höher – Bund ${bund} = leere Saite:`, toene: toeneAmBund(bund, saiten), nachsatz: "" };
}

// Die Fokus-Lagen haben den Text der Tabelle in Abschnitt 5a; alle anderen bekommen ihren Anker nach der Regel oben
const FOKUS = {
  0: ["leer"],
  2: ["ganzton 2", "naechste 5"],
  5: ["naechste 5"],
  7: ["liste 7", "liste 10"],
};
function zeilenDieseLage(lage, saiten) {
  const plan = FOKUS[lage] ?? (() => {
    const b = ankerBund(lage, saiten);
    return [b === 0 ? "leer" : b === 5 ? "naechste 5" : b === 12 ? "oktave 12" : `liste ${b}`];
  })();
  return plan.map((p) => {
    const [art, b] = p.split(" "), bund = Number(b);
    if (art === "leer") return zeileLeer(saiten);
    if (art === "ganzton") return zeileGanzton(bund, saiten);
    if (art === "naechste") return zeileNaechste(bund, lage, saiten);
    if (art === "oktave") return zeileOktave(bund, saiten);
    return zeileListe(bund, saiten);
  });
}

// Die ganze Merkhilfe einer Lage. „gemischt“ hat keine eigene Lage: nur „In jeder Lage“ (`dieseLage` ist dann null)
export function merkhilfe(lage, saiten = SAITEN) {
  if (lage === GEMISCHT) return { lage, name: lageName(lage), dieseLage: null, jedeLage: { titel: "In jeder Lage", regeln: regelnJedeLage(saiten) } };
  return {
    lage, name: lageName(lage),
    dieseLage: { titel: "In dieser Lage", hinweis: `Töne von der ${saiten.length}. zur 1. Saite`, zeilen: zeilenDieseLage(lage, saiten) },
    jedeLage: { titel: "In jeder Lage", regeln: regelnJedeLage(saiten) },
  };
}

// ---------------------------------------------------------------- Wann der Kasten da ist (E-17)
// Vor und nach der Runde („bereit“, „ende“); während einer Frage – auch in der Pause nach der Antwort – nicht: Er verrät Töne.
export const erreichbar = (phase) => phase === "bereit" || phase === "ende";
// Was die Seite zeigt: sichtbar nur, wo erreichbar; zugeklappt als Vorgabe; während einer Frage gibt es keinen Inhalt
export function kasten(phase, lage, saiten = SAITEN) {
  return erreichbar(phase)
    ? { sichtbar: true, offen: false, inhalt: merkhilfe(lage, saiten) }
    : { sichtbar: false, offen: false, inhalt: null };
}
