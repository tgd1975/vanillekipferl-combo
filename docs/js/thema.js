// Hell/Dunkel: ohne eigene Wahl folgt die Seite dem Gerät; der Knopf (data-thema-knopf) legt die Wahl fest und merkt sie.
// Klassisches Skript im <head>, damit die Seite nie in der falschen Farbe aufblitzt. Alle Stylesheets schauen auf
// <html data-thema="hell|dunkel">; wer Farben in Canvas zeichnet, hört auf das Ereignis "vk-thema".
(function () {
  var KEY = "vk.thema", root = document.documentElement, mq = window.matchMedia("(prefers-color-scheme: dark)");
  function gemerkt() { try { var t = localStorage.getItem(KEY); return t === "hell" || t === "dunkel" ? t : null; } catch (e) { return null; } }
  function aktuell() { return gemerkt() || (mq.matches ? "dunkel" : "hell"); }
  function knoepfe() {
    var t = root.dataset.thema, dunkel = t === "dunkel";
    document.querySelectorAll("[data-thema-knopf]").forEach(function (b) {
      // kurze Form (nur Symbol, am Handy) und lange Form (Symbol und Wort, am Rechner); kopf.css blendet eine davon aus.
      // Den Namen für Vorleser trägt aria-label, die beiden Spans sind aria-hidden.
      var sym = dunkel ? "☀" : "☾", wort = dunkel ? "Hell" : "Dunkel";
      b.innerHTML = '<span class="t-kurz" aria-hidden="true">' + sym + '</span><span class="t-lang" aria-hidden="true">' + sym + " " + wort + "</span>";
      b.title = dunkel ? "Zur hellen Ansicht wechseln (schwarz auf weiß)" : "Zur dunklen Ansicht wechseln (weiß auf schwarz)";
      b.setAttribute("aria-label", b.title);
    });
  }
  function setze(t) {
    root.dataset.thema = t; root.style.colorScheme = t === "dunkel" ? "dark" : "light";
    knoepfe(); document.dispatchEvent(new CustomEvent("vk-thema", { detail: t }));
  }
  setze(aktuell());
  mq.addEventListener("change", function () { if (!gemerkt()) setze(aktuell()); });
  document.addEventListener("click", function (e) {
    if (!e.target.closest || !e.target.closest("[data-thema-knopf]")) return;
    var neu = root.dataset.thema === "dunkel" ? "hell" : "dunkel";
    try { localStorage.setItem(KEY, neu); } catch (err) { /* Speicher gesperrt: gilt dann nur für diese Seite */ }
    setze(neu);
  });
  document.addEventListener("DOMContentLoaded", knoepfe);
})();
