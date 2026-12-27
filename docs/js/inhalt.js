// Inhaltsangabe der Startseite, Spalte „Stücke“: je Stück ein Sprunglink mit dem Kurztitel, zuerst die dieses Jahres, dann unter
// „Frühere Jahre“ die aus dem Aufklapper `details.fruehere`, mit Jahr. Ein Sprungziel dort öffnet den Aufklapper selbst – beim
// Antippen, beim Aufruf mit #kennung und beim Zurück/Vor; darauf, dass der Browser das tut, verlässt sich die Seite nicht.

/** Öffnet den Aufklapper „Frühere Jahre“, wenn das Element `id` darin liegt; gibt dann das Element zurück, sonst null. */
export function oeffneZiel(doc, id) {
  const ziel = id ? doc.getElementById(id) : null;
  const aufklapper = ziel?.closest("details.fruehere");
  if (!aufklapper) return null;
  aufklapper.open = true;
  return ziel;
}

/** Die Einträge in `liste` schreiben. Ohne früheres Stück gibt es auch keine Zwischenüberschrift. */
export function fuelleInhalt(doc, liste) {
  const kurz = (b) => b.dataset.kurztitel || b.querySelector("h2").textContent;
  const eintrag = (block, text) => {
    const a = doc.createElement("a");
    a.href = "#" + block.id;
    a.textContent = text;
    liste.appendChild(a);
    return a;
  };
  for (const b of doc.querySelectorAll("#stuecke > .song[data-song]")) eintrag(b, kurz(b));
  const fruehere = [...doc.querySelectorAll("#stuecke details.fruehere .song[data-song]")];
  if (!fruehere.length) return;
  const unter = doc.createElement("span");
  unter.className = "inh-unter";
  unter.textContent = "Frühere Jahre";
  liste.appendChild(unter);
  for (const b of fruehere) {
    const jahr = /\((\d{4})\)\s*$/.exec(b.querySelector("h2").textContent)?.[1];   // steht bei früheren Jahren immer in der Überschrift
    // nur öffnen: hingesprungen wird durch den Link, sonst merkte sich der Verlauf für „Zurück“ die falsche Stelle
    eintrag(b, jahr ? `${kurz(b)} (${jahr})` : kurz(b)).addEventListener("click", () => oeffneZiel(doc, b.id));
  }
}

/** Einträge schreiben und auf das Sprungziel in der Adresse achten. Erst aufrufen, wenn alles darüber eingeblendet ist. */
export function inhaltEinrichten(doc = document, fenster = window) {
  fuelleInhalt(doc, doc.getElementById("inhaltStuecke"));
  const ausAdresse = () => oeffneZiel(doc, fenster.location.hash.slice(1))?.scrollIntoView();
  fenster.addEventListener("hashchange", ausAdresse);
  ausAdresse();
}
