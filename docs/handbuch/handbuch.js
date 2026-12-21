// Handbuch: Tabellenzellen bekommen den Namen ihrer Spalte (data-l) – am Handy stehen die Zeilen als Karten
// untereinander, und handbuch.css schreibt den Spaltennamen vor jeden Wert.
document.querySelectorAll(".hb table").forEach((tab) => {
  const kopf = tab.rows[0];
  if (!kopf || [...kopf.cells].some((c) => c.tagName !== "TH")) return;
  kopf.classList.add("spaltenkopf");
  const namen = [...kopf.cells].map((c) => c.textContent.trim());
  for (const tr of [...tab.rows].slice(1)) {
    [...tr.cells].forEach((td, i) => { if (td.tagName === "TD" && i > 0 && namen[i]) td.dataset.l = namen[i]; });
  }
});
