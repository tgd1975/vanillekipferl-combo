// Lagentrainer: die Merkhilfe je Lage, ohne Browser (Konzept konzept/erledigt/lagentrainer.md, Abschnitt 5a, E-16 bis E-18).
// Jeder Tonname kommt aus der Stimmung (`stimmung`, Vorgabe: die Gitarre aus griffbrett.js; seit Stufe 5 auch E-Bass und Ukulele; eine Liste
// leerer Saiten als MIDI-Töne geht auch), nie aus einem getippten Text – so laufen
// Merkhilfe und Fragen nicht auseinander (tests/merkhilfe.test.mjs vergleicht jede Zeile mit der Stelle am Griffbrett). Fest sind
// nur Sätze wie „Eine Alte Dame Geht Heute Einkaufen“ und „die nächste leere Saite“. Die Seite (docs/lagen/merkhilfe-kasten.js)
// zeigt den Kasten nur, wo er erreichbar ist (`erreichbar`).
import { GITARRE, STAMMTOENE, GEMISCHT, klasse, istStammton, tonName, tonPaar, lageBuende, lageName } from "./griffbrett.js?v=7223fbe5";

export const MERKSATZ = "Eine Alte Dame Geht Heute Einkaufen";   // E A D G H E: die leeren Saiten der Gitarre, 6. → 1. Saite
export const MERKSATZ_BASS = "Eddie Ate Dynamite, Good-Bye";       // E A D G: die leeren Saiten des E-Basses, 4. → 1. Saite (E-28)
export const MERKSATZ_UKE = "My Dog Has Fleas";                    // die bekannte Stimm-Melodie der Ukulele (keine Anfangsbuchstaben): g C E A bzw. G C E A (E-28)

// Eine Stimmung: { id, saiten (MIDI der leeren Saiten, Saite 1 zuerst), namen }; eine bloße Liste von Saiten wird zur Stimmung mit den Namen der
// Gitarre (wenn es sechs sind) – so rechnen die Tests auch mit erfundenen Stimmungen
const alsStimmung = (x) => (Array.isArray(x) ? { id: "frei", saiten: x, namen: x.length === GITARRE.saiten.length ? GITARRE.namen : x.map((_, i) => `${i + 1}`) } : x ?? GITARRE);

// Der Ton an einer Stelle der Stimmung `saiten` (MIDI der leeren Saiten, Saite 1 zuerst), als Tonklasse 0–11
const tonBei = (saiten, saite, bund) => klasse(saiten[saite - 1] + bund);

// Alle Töne eines Bunds, von der tiefsten Saite zur höchsten (Gitarre 6. → 1., E-Bass und Ukulele 4. → 1.)
export function toeneAmBund(bund, stimmung = GITARRE) {
  const { saiten } = alsStimmung(stimmung);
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
// Nur, was stimmt: Die Regel gilt, wenn die Zielsaite wirklich eine Oktave höher klingt, die Stelle also `bunde` = 1 bis 5 Bünde weiter liegt. An der
// Ukulele mit hohem g tut sie das von der g-Saite aus nicht (die 4. Saite ist reentrant: g und E-Saite sind um drei Bünde gleich hoch, keine Oktave);
// `alleOktavSchritte` zählt auch diese mit, damit der Text sagen kann, dass die Regel nicht von jeder Saite aus gilt.
export function alleOktavSchritte(stimmung = GITARRE) {
  const { saiten } = alsStimmung(stimmung);
  const schritte = [];
  for (let von = saiten.length; von >= 3; von--) {
    const nach = von - 2;
    schritte.push({ von, nach, bunde: saiten[von - 1] + 12 - saiten[nach - 1] });
  }
  return schritte;
}
export const oktavSchritte = (stimmung = GITARRE) => alleOktavSchritte(stimmung).filter((s) => s.bunde >= 1 && s.bunde <= 5);
// Die Saite, die den Halbton „verschiebt“: Zwischen ihr und der nächsttieferen liegen nicht fünf Bünde (Gitarre: die H-Saite; Ukulele: die E-Saite –
// zwischen C- und E-Saite sind es vier). Gezählt in Halbtönen mod 12: die g-Saite der Ukulele mit hohem g liegt sieben Halbtöne über der C-Saite, ihr
// Bund 5 ist trotzdem der Ton der C-Saite.
export function verschobeneSaiten(stimmung = GITARRE) {
  const { saiten } = alsStimmung(stimmung);
  const liste = [];
  for (let s = saiten.length; s >= 2; s--) {
    const abstand = (((saiten[s - 2] - saiten[s - 1]) % 12) + 12) % 12;
    if (abstand !== 5) liste.push({ tief: s, duenn: s - 1, bund: abstand });
  }
  return liste;
}
export const ersteLetzteGleich = (stimmung = GITARRE) => { const { saiten } = alsStimmung(stimmung); return klasse(saiten[0]) === klasse(saiten[saiten.length - 1]); };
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
// Der Text der Oktav-Regel: gilt sie von jeder Saite aus, steht sie allgemein („zwei Saiten dünner, zwei Bünde weiter“, bei der Gitarre mit der Ausnahme
// der D- und G-Saite); gilt sie nur von einigen, sagt er, von welchen („von der C-Saite aus …“) – und von den übrigen schweigt er.
export function regelnJedeLage(stimmung = GITARRE) {
  const st = alsStimmung(stimmung), { saiten } = st, name = (saite) => st.namen[saite - 1];
  const regeln = [];
  const alle = alleOktavSchritte(st), schritte = oktavSchritte(st);
  if (schritte.length) {
    const norm = schritte[0].bunde;                                   // die erste (tiefste) Saite gibt die Regel vor
    const ausnahmen = schritte.filter((s) => s.bunde !== norm);
    let text;
    if (schritte.length === alle.length) {
      text = `zwei Saiten dünner, ${bundWort(norm)} weiter`;
      if (ausnahmen.length) {
        const namen = ausnahmen.map((s) => name(s.von));               // „D- und G-Saite“
        text += ` – von der ${namen.length > 1 ? `${namen.slice(0, -1).join("-, ")}- und ${namen[namen.length - 1]}` : namen[0]}-Saite aus ${bundWort(ausnahmen[0].bunde)}`;
        const verschoben = verschobeneSaiten(st);
        if (verschoben.length === 1) text += ` (die ${name(verschoben[0].duenn)}-Saite ist einen Halbton „verschoben“)`;
      }
    } else {
      text = schritte.map((s) => `von der ${name(s.von)}-Saite aus zwei Saiten dünner, ${bundWort(s.bunde)} weiter`).join("; ");
    }
    regeln.push({ kopf: "Oktave", text: text + "." });
  }
  if (ersteLetzteGleich(st)) regeln.push({ kopf: `1. und ${saiten.length}. Saite`, text: "heißen gleich – an jedem Bund derselbe Ton." });
  const paare = halbtonPaare().map(([a, b]) => `${tonName(a)}–${tonName(b)}`);
  regeln.push({ kopf: "Halbtöne", text: `Nur ${aufzaehlung(paare)} liegen einen Bund auseinander, alle anderen benachbarten Stammtöne zwei.` });
  return regeln;
}

// ---------------------------------------------------------------- Der Anker einer Lage
// Liegt ein Bund mit lauter Stammtönen in der Lage (Bund 0, 5, 10 oder 12), ist er der Anker; sonst der Bund mit den meisten
// Stammtönen (bei Gleichstand der kleinere), z. B. I. Lage Bund 3 (G · C · F · B · D · G), VI. Lage Bund 7.
export function ankerBund(lage, stimmung = GITARRE) {
  const { saiten } = alsStimmung(stimmung);
  const { von, bis, leer } = lageBuende(lage);
  const bunde = [];
  for (let b = leer ? 0 : von; b <= bis; b++) bunde.push(b);
  const stamm = (b) => toeneAmBund(b, stimmung).filter((t) => istStammton(t.ton)).length;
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

// Der Merksatz der leeren Saiten (E-28): Gitarre „Eine Alte Dame …“, E-Bass „Eddie Ate Dynamite, Good-Bye“ (Anfangsbuchstaben E A D G), Ukulele
// „My Dog Has Fleas“ – dort ist es die Stimm-Melodie, keine Anfangsbuchstaben, darum mit dem Hinweis auf die Töne (g C E A, bei low G: G C E A)
function merksatzLeer(st) {
  if (st.id === GITARRE.id) return `– „${MERKSATZ}“.`;
  if (st.id === "e-bass") return `– „${MERKSATZ_BASS}“.`;
  if (st.id === "uke-high" || st.id === "uke-low") return `– „${MERKSATZ_UKE}“ (die Stimm-Melodie: ${st.id === "uke-low" ? "G" : "g"} C E A).`;
  return "";
}
function zeileLeer(st) {
  return { bund: 0, vorsatz: `Leere Saiten (${st.saiten.length}. → 1.):`, toene: toeneAmBund(0, st), nachsatz: merksatzLeer(st) };
}
function zeileGanzton(bund, st) {
  return { bund, vorsatz: `Bund ${bund} = ein Ganzton über der leeren Saite:`, toene: toeneAmBund(bund, st), nachsatz: "" };
}
// Bund 5 = die nächste leere Saite – bis auf die Saite, an der der Halbton verschoben ist (Gitarre: auf der G-Saite liegt das H auf Bund 4; Ukulele:
// auf der C-Saite liegt das E auf Bund 4; E-Bass: keine Ausnahme). Auf der dünnsten Saite gibt es keine nächste: stimmt ihr Bund-5-Ton mit keiner
// leeren Saite überein (E-Bass: C, Ukulele: D), sagt der Text es, statt es still zu behaupten.
function zeileNaechste(bund, lage, st) {
  const { saiten } = st, name = (saite) => st.namen[saite - 1];
  const { von, bis } = lageBuende(lage);
  const saetze = verschobeneSaiten(st).filter((v) => v.tief > 1).map((v) => {
    const aussen = v.bund < Math.max(1, von) || v.bund > bis;
    return `Auf der ${name(v.tief)}-Saite liegt das ${tonName(klasse(saiten[v.duenn - 1]))} schon auf Bund ${v.bund}${aussen ? " – außerhalb der Lage" : ""}.`;
  });
  const oben = klasse(saiten[0] + bund);
  if (bund === 5 && !saiten.some((m) => klasse(m) === oben)) saetze.push(`Auf der ${name(1)}-Saite gibt es keine dünnere – dort liegt auf Bund ${bund} das ${tonName(oben)}.`);
  return { bund, vorsatz: `Bund ${bund} = die nächste leere Saite:`, toene: toeneAmBund(bund, st), nachsatz: saetze.join(" ") };
}
function zeileListe(bund, st) {
  return { bund, vorsatz: `Bund ${bund}:`, toene: toeneAmBund(bund, st), nachsatz: "" };
}
// Bund 12 ist die 0. Lage eine Oktave höher
function zeileOktave(bund, st) {
  return { bund, vorsatz: `Wie die ${lageName(0)}, eine Oktave höher – Bund ${bund} = leere Saite:`, toene: toeneAmBund(bund, st), nachsatz: "" };
}

// Die Fokus-Lagen haben den Text der Tabelle in Abschnitt 5a; alle anderen bekommen ihren Anker nach der Regel oben
const FOKUS = {
  0: ["leer"],
  2: ["ganzton 2", "naechste 5"],
  5: ["naechste 5"],
  7: ["liste 7", "liste 10"],
};
function zeilenDieseLage(lage, st) {
  const plan = FOKUS[lage] ?? (() => {
    const b = ankerBund(lage, st);
    return [b === 0 ? "leer" : b === 5 ? "naechste 5" : b === 12 ? "oktave 12" : `liste ${b}`];
  })();
  return plan.map((p) => {
    const [art, b] = p.split(" "), bund = Number(b);
    if (art === "leer") return zeileLeer(st);
    if (art === "ganzton") return zeileGanzton(bund, st);
    if (art === "naechste") return zeileNaechste(bund, lage, st);
    if (art === "oktave") return zeileOktave(bund, st);
    return zeileListe(bund, st);
  });
}

// Die ganze Merkhilfe einer Lage. „gemischt“ hat keine eigene Lage: nur „In jeder Lage“ (`dieseLage` ist dann null)
export function merkhilfe(lage, stimmung = GITARRE) {
  const st = alsStimmung(stimmung);
  if (lage === GEMISCHT) return { lage, name: lageName(lage), dieseLage: null, jedeLage: { titel: "In jeder Lage", regeln: regelnJedeLage(st) } };
  return {
    lage, name: lageName(lage),
    dieseLage: { titel: "In dieser Lage", hinweis: `Töne von der ${st.saiten.length}. zur 1. Saite`, zeilen: zeilenDieseLage(lage, st) },
    jedeLage: { titel: "In jeder Lage", regeln: regelnJedeLage(st) },
  };
}

// ---------------------------------------------------------------- Wann der Kasten da ist (E-17)
// Vor und nach der Runde („bereit“, „ende“); während einer Frage – auch in der Pause nach der Antwort – nicht: Er verrät Töne.
export const erreichbar = (phase) => phase === "bereit" || phase === "ende";
// Was die Seite zeigt: sichtbar nur, wo erreichbar; zugeklappt als Vorgabe; während einer Frage gibt es keinen Inhalt
export function kasten(phase, lage, stimmung = GITARRE) {
  return erreichbar(phase)
    ? { sichtbar: true, offen: false, inhalt: merkhilfe(lage, stimmung) }
    : { sichtbar: false, offen: false, inhalt: null };
}
