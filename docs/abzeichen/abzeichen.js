// Seite „Abzeichen“ (Konzept Abzeichen 6.2): die Medaillen nach Gruppen als Raster, unter jeder der Rang mit Datum oder der Fortschritt, die Einzelheiten in
// der Sprechblase. Gruppen ohne jeden Stand erscheinen nicht. Die Seite schreibt nichts in `vk.lagen`; sie trägt nur Nachträgliches in `vk.abzeichen` ein
// (beim Öffnen, 7.3) und merkt sich den Blick (`gesehen`), damit „neu“ danach verschwindet.
import { holeMedaillen, feldEl, speicher } from "../js/medaille.js?v=2a2b635b";
import { gruppen, zaehlen, istNeu, gesehenSetzen } from "../js/abzeichen.js?v=2a2b635b";

const neu = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
const ICON = { stuecke: "🎼", frueher: "📚", gesang: "🎤", lagen: "🎸", stimmen: "🎚" };

const { liste, stand } = await holeMedaillen("../");
const host = document.getElementById("abzGruppen"), z = zaehlen(liste);
const raster = (medaillen) => {
  const ul = neu("ul", "abz-raster");
  for (const m of medaillen) ul.append(feldEl(m, { neu: istNeu(m, stand.gesehen), basis: "../" }));
  return ul;
};
const weg = (href, text) => { const p = neu("p", "abz-weg"), a = neu("a", null, `${text} ›`); a.href = href; p.append(a); return p; };

for (const g of gruppen(liste)) {
  const s = neu("section", "abz-gruppe"), n = zaehlen(g.medaillen), stuecke = g.gruppe.id === "stuecke" || g.gruppe.id === "frueher";
  s.id = `gruppe-${g.gruppe.id}`;
  const h = neu("h2"); h.append(`${ICON[g.gruppe.id] || "🏅"} ${g.gruppe.titel}`, neu("span", "abz-zahl", `${n.n} von ${n.von}`));
  const inhalt = [];
  if (g.untergruppen.length) {   // Lagentrainer: je Instrument eine Zeile; Stücke: je Stück ein Block mit den Medaillen seiner Stimmen
    for (const u of g.untergruppen) {
      const u3 = neu("div", "abz-unter-gruppe"), h3 = neu("h3", null, u.titel), k = zaehlen(u.medaillen);
      if (stuecke) h3.append(neu("span", "abz-zahl", `${k.n} von ${k.von}`));
      u3.append(h3, raster(u.medaillen), stuecke ? weg(`../#${u.stueck}`, `${u.titel} auf der Startseite`) : weg(`../lagen/?instrument=${u.instrument}`, `${u.titel} im Lagentrainer üben`));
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
