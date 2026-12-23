// Seite „Abzeichen“ (Konzept Abzeichen 6.2): die Medaillen nach Gruppen als Raster, unter jeder der Rang mit Datum oder der Fortschritt, die Einzelheiten in
// der Sprechblase. Gruppen ohne jeden Stand erscheinen nicht. Die Seite schreibt nichts in `vk.lagen`; sie trägt nur Nachträgliches in `vk.abzeichen` ein
// (beim Öffnen, 7.3) und merkt sich den Blick (`gesehen`), damit „neu“ danach verschwindet.
import { holeMedaillen, feldEl, speicher } from "../js/medaille.js?v=a9dab9e2";
import { gruppen, zaehlen, istNeu, gesehenSetzen } from "../js/abzeichen.js?v=a9dab9e2";
import { BEREICHE, BEREICH_KNOPF, VORZEICHEN, VORZEICHEN_NAMEN } from "../js/notenlesen.js?v=a9dab9e2";

const neu = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
const ICON = { stuecke: "🎼", frueher: "📚", gesang: "🎤", lagen: "🎸", lesen: "👀", stimmen: "🎚" };

const { liste, stand } = await holeMedaillen("../");
const host = document.getElementById("abzGruppen"), z = zaehlen(liste);
const raster = (medaillen) => {
  const ul = neu("ul", "abz-raster");
  for (const m of medaillen) ul.append(feldEl(m, { neu: istNeu(m, stand.gesehen), basis: "../" }));
  return ul;
};
// Notenlesetrainer (Konzept notenlesen.md 6.2): je Schlüssel ein Raster mit den Zeilen ohne, Kreuz, B, gemischt und den Spalten Kern, + darüber, + darunter, alle drei.
// Gezeigt werden nur offene Sets (Leitlinie 6): ein Set, das noch gesperrt ist, hat ein leeres Feld.
function lesenRaster(medaillen) {
  const t = neu("table", "abz-lesen"), kopf = neu("tr"), korpus = neu("tbody");
  t.createCaption().textContent = `Sets des Notenlesetrainers, ${medaillen[0]?.schluessel === "bass" ? "Bassschlüssel" : "Violinschlüssel"}: Zeilen Vorzeichen, Spalten Bereich`;
  t.caption.className = "nur-lesen";
  kopf.append(neu("td"));
  for (const b of BEREICHE) { const th = neu("th", null, BEREICH_KNOPF[b]); th.scope = "col"; kopf.append(th); }
  t.createTHead().append(kopf);
  for (const v of VORZEICHEN) {
    const tr = neu("tr"), th = neu("th", null, VORZEICHEN_NAMEN[v]);
    th.scope = "row"; tr.append(th);
    for (const b of BEREICHE) {
      const td = neu("td"), m = medaillen.find((x) => x.satz.vorzeichen === v && x.satz.bereich === b);
      if (m) { const feld = neu("div", "abz-feld"); feld.append(...feldEl(m, { neu: istNeu(m, stand.gesehen), basis: "../", name: false }).childNodes); td.append(feld); }
      tr.append(td);
    }
    korpus.append(tr);
  }
  t.append(korpus);
  return t;
}
const weg = (href, text) => { const p = neu("p", "abz-weg"), a = neu("a", null, `${text} ›`); a.href = href; p.append(a); return p; };

for (const g of gruppen(liste)) {
  const s = neu("section", "abz-gruppe"), n = zaehlen(g.medaillen), stuecke = g.gruppe.id === "stuecke" || g.gruppe.id === "frueher", lesen = g.gruppe.id === "lesen";
  s.id = `gruppe-${g.gruppe.id}`;
  const h = neu("h2"); h.append(`${ICON[g.gruppe.id] || "🏅"} ${g.gruppe.titel}`, neu("span", "abz-zahl", `${n.n} von ${n.von}`));
  const inhalt = [];
  if (g.untergruppen.length) {   // Lagentrainer: je Instrument eine Zeile; Stücke: je Stück ein Block mit den Medaillen seiner Stimmen; Notenlesetrainer: je Schlüssel ein Raster
    for (const u of g.untergruppen) {
      const u3 = neu("div", "abz-unter-gruppe"), h3 = neu("h3", null, u.titel), k = zaehlen(u.medaillen);
      if (stuecke) h3.append(neu("span", "abz-zahl", `${k.n} von ${k.von}`));
      u3.append(h3, lesen ? lesenRaster(u.medaillen) : raster(u.medaillen), lesen ? weg(`../lesen/?schluessel=${u.medaillen[0].schluessel}`, `${u.titel} im Notenlesetrainer üben`) : stuecke ? weg(`../#${u.stueck}`, `${u.titel} auf der Startseite`) : weg(`../lagen/?instrument=${u.instrument}`, `${u.titel} im Lagentrainer üben`));
      inhalt.push(u3);
    }
  } else {
    inhalt.push(raster(g.medaillen), weg(`../${g.gruppe.link}`, g.gruppe.linkText));
  }
  if (g.gruppe.id === "frueher") {   // Frühere Jahre: eingeklappt (wie auf der Startseite)
    const d = neu("details", "abz-gruppe abz-frueher"), sm = neu("summary");
    d.id = s.id; sm.append(h); d.append(sm, ...inhalt); host.append(d);
  } else { s.append(h, ...inhalt); host.append(s); }
}
document.getElementById("abzSumme").textContent = liste.length
  ? `${z.n} von ${z.von} Medaillen mit einem Rang. Tippe auf eine Medaille: dort steht, was sie bedeutet und was zum nächsten Rang fehlt.`
  : "Noch keine Abzeichen.";
gesehenSetzen(speicher());   // erst nach dem Zeichnen: „neu“ gilt bis zu diesem Blick
