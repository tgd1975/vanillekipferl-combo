// Die Filmseite docs/film/index.html: Was aus dem Drehbuch kommt – Dauer, Ende von Teil 1 und der Text zum Nachlesen –,
// steht dort zwischen `<!-- drehbuch-…:anfang … -->` und `<!-- drehbuch-…:ende -->`. bauen.mjs schreibt es (auch allein
// mit --filmseite), tests/film.test.mjs hält Seite und Drehbuch beisammen. Reine Funktion, ohne Chrome und Sprache.
import { anfaenge, gesamtDauer, gesprochen } from "./drehbuch.mjs";

const NAMEN = { K: "Kipferl", KE: "Kekserl" };
const TEILE = ["Teil 1: Drei Tipps", "Teil 2: Zuckerguss"];
const html = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const uhr = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// Sekunde, mit der Teil 2 beginnt (die Szene `teil2_ab` im Drehbuch)
export function teil1Ende(d) {
  const k = d.szene.findIndex((s) => s.nr === d.teil2_ab);
  if (k < 1) throw new Error("Drehbuch: teil2_ab nennt keine Szene nach der ersten");
  return anfaenge(d)[k];
}

/* Die Zeilen einer Szene zum Lesen: gesprochene je für sich, aufeinanderfolgende gesungene in einer; Silbenstriche fallen weg */
export function leseZeilen(szene) {
  const aus = [];
  let gesang = null;
  for (const z of szene.zeile) {
    if (z.wer === "silben") {
      const text = z.text.replace(/-(?=\p{L})/gu, "");
      if (gesang) gesang.text += ` ${text}`;
      else aus.push((gesang = { wer: "Gesang", text }));
    } else if (gesprochen(z)) { aus.push({ wer: NAMEN[z.wer], text: z.text }); gesang = null; }
  }
  return aus;
}

function leseText(d) {
  const starts = anfaenge(d), aus = [];
  d.szene.forEach((s, k) => {
    if (k === 0) aus.push(`<h3>${TEILE[0]}</h3>`);
    if (s.nr === d.teil2_ab) aus.push(`<h3>${TEILE[1]}</h3>`);
    aus.push(`<h4>${html(s.name)} <span>${uhr(starts[k])}</span></h4>`);
    for (const z of leseZeilen(s)) aus.push(`<p><b>${z.wer}:</b> ${html(z.text)}</p>`);
  });
  return aus;
}

// die Marke `name` samt ihrem Kommentar bleibt, dazwischen kommt `zeilen`
function fuellen(seite, name, zeilen) {
  const m = new RegExp(`^([ \\t]*)(<!-- ${name}:anfang[^\\n]*-->\\n)[\\s\\S]*?([ \\t]*<!-- ${name}:ende -->)`, "m");
  if (!m.test(seite)) throw new Error(`Filmseite: die Marken „${name}“ fehlen`);
  return seite.replace(m, (_, ein, anfang, ende) => `${ein}${anfang}${zeilen.map((z) => `${ein}${z}\n`).join("")}${ende}`);
}

export function filmSeite(seite, d) {
  seite = fuellen(seite, "drehbuch-teil1", [`<meta name="vk-film-teil1" content="${teil1Ende(d)}">`]);
  seite = fuellen(seite, "drehbuch-dauer", [`<span>${uhr(gesamtDauer(d))} Minuten</span>`]);
  return fuellen(seite, "drehbuch-text", leseText(d));
}
