// Was eine Auswertung in den Stand der Aufnahme schreibt (die Streifen der Übungsseite), was davon gemerkt wird und wann ein
// Lauf noch einmal auswerten muss. Reine Funktionen ohne Browser (Test tests/lastwaechter.test.mjs). `stand`: urteile
// (Notennummer → Urteil), pausen und bereiche (bis wohin Streifen gelten, in Song-Zeit).

// Nur Bereiche, die eine Länge haben: beim Einzählen endet die Auswertung vor dem Anfang des Laufs, und ältere gemerkte
// Stände enthalten solche Einträge noch
export const echteBereiche = (b) => (Array.isArray(b) ? b : []).filter((x) => Array.isArray(x) && x[1] > x[0] + 1e-6);

// Das Ergebnis `r` (bewerte) eines Laufs `from`–`to`, ausgewertet bis `bis`, ersetzt, was in diesem Bereich stand
export function ersetzeBereich(stand, noten, r, { from, to, bis }) {
  const drin = (t) => t >= from - 1e-6 && t < to - 1e-6;
  for (const i of [...stand.urteile.keys()]) if (drin(noten[i].t)) stand.urteile.delete(i);
  for (const x of r.noten) stand.urteile.set(noten.indexOf(x.n), { urteil: x.urteil, stufe: x.stufe, zeichen: x.zeichen, hinweis: x.hinweis, dt: x.dt, cents: x.cents,
    gewicht: x.punkte.ton === null ? x.punkte.zeit : (2 * x.punkte.zeit + x.punkte.ton) / 3 });
  stand.pausen = stand.pausen.filter((q) => q.bis <= from + 1e-6 || q.von >= to - 1e-6).concat(r.pausen).sort((a, b) => a.von - b.von);
  stand.bereiche = echteBereiche(stand.bereiche.filter(([a, b]) => b <= from + 1e-6 || a >= to - 1e-6).concat([[from, Math.min(bis, to)]]));
}

// Was je Stimme gemerkt wird (localStorage vk.aufn.…): Urteile ohne Ton, Bereiche, Pausen
export const merkForm = (stand) => {
  const u = {};
  for (const [i, r] of stand.urteile) u[i] = [r.stufe, r.zeichen, r.hinweis];
  return { u, b: stand.bereiche, p: stand.pausen.map((q) => [q.von, q.bis, q.stufe, q.zeichen, q.hinweis]) };
};

// Der laufende Lauf muss neu auswerten und alles neu zeichnen – etwa weil die Wertung der vorigen Aufnahme erst jetzt kommt
// und seinen Bereich überschrieben hat: gilt als noch nie ausgewertet, dann kommt das in jeder Laststufe gleich
export function wiederAuswerten(L) { L.gezeichnet = false; L.lastEval = 0; L.standBis = undefined; }
