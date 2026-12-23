// Was die Seite von ihrem Zustand sichtbar zeigt, in CSS-Pixeln: je Name eine Box [x, y, w, h] oder null. Die Namen sind
// die Stellen in film.json; welche eine Szene braucht, steht in STELLEN.

export const STELLEN = {
  2: ["kachelSopran", "kacheln", "schritt"],
  3: ["abspielen", "knopfleiste", "strich", "schritt", "spuren", "popup", "klavierZeile", "bassZeile"],
  4: ["weiter", "schritt", "aufnehmen", "mikroEin", "hoereDich", "erkannt", "kopfhoererJa", "klatschPunkte", "klatschGehoert"],
  5: ["fertig", "einzaehlen", "streifen", "rotesFeld", "sprechblase", "zusammenfassung", "sterne", "weiter", "nochmal", "strich"],
  6: ["rotesFeld", "streifen", "sprechblase", "zusammenfassung", "sterne", "weiter", "nochmal", "strich"],
  7: ["nochmal", "weiter", "strich", "streifen", "sterne", "zusammenfassung", "schrittliste", "letzterSchritt"],
  9: ["tonF5", "zielton", "kurve", "hinweis", "getroffen", "tonreihe", "sequenz", "ergebnis", "balken"],
  10: ["bahn", "note", "knoepfe", "knopfG", "knopfA", "knopfE", "zaehler"],
  11: ["frage", "griffbrett", "kreise", "treffer1", "treffer2", "treffer3", "gefunden"],
  12: ["sterne", "medaille"],
};

// läuft in der Seite (page.evaluate): darum ohne Bezug auf etwas außerhalb
export function stellenImBild({ namen, falschIndex = -1, tonKnopf = -1 }) {
  const r = (x) => Math.round(x * 10) / 10;
  const kasten = (x, y, w, h) => (w > 0 && h > 0 ? [r(x), r(y), r(w), r(h)] : null);
  const von = (el) => { if (!el || el.hidden) return null; const b = el.getBoundingClientRect(); return kasten(b.left, b.top, b.width, b.height); };
  const q = (s) => document.querySelector(s);
  const dlg = q("dialog.mc[open]");
  const seite = (s) => (dlg ? null : von(q(s)));          // liegt der Mikro-Check darüber, ist die Seite dahinter keine Stelle
  const imCheck = (s) => (dlg ? von(dlg.querySelector(s)) : null);
  const mit = (el, text) => (el && el.textContent.includes(text) ? von(el) : null);
  const stelle = (saite, bund) => von(q(`#brett .stelle[data-saite="${saite}"][data-bund="${bund}"]`));
  const V = globalThis.VKV;
  const system = !dlg && V && V.systems ? V.systems.find((x) => x.canvas) : null;

  const wie = {
    fertig: () => von(dlg && dlg.querySelector("[data-a=ok]")),
    einzaehlen: () => {
      const ez = q("#einzaehlen");
      if (!ez || ez.hidden || !ez.textContent) return null;
      const g = document.createRange(); g.selectNodeContents(ez);
      const b = g.getBoundingClientRect(); return kasten(b.left, b.top, b.width, b.height);
    },
    streifen: () => {
      if (!system) return null;
      const c = system.canvas, b = c.getBoundingClientRect(), oben = parseFloat(c.style.paddingTop) || 0;
      return kasten(b.left, b.top + oben, system.cw, system.ch);
    },
    rotesFeld: () => {
      if (!system || falschIndex < 0) return null;
      const s = system, c = s.canvas, b = c.getBoundingClientRect(), oben = parseFloat(c.style.paddingTop) || 0;
      const u = V.aufn.urteile.get(falschIndex);
      if (!(u && u.stufe === "bad" && u.zeichen !== "–")) return null;
      const p = s.pts, xAt = (t) => {
        if (t <= p[0].t) return p[0].x;
        for (let i = 0; i < p.length - 1; i++) if (t < p[i + 1].t) return p[i].x + (p[i + 1].x - p[i].x) * (t - p[i].t) / (p[i + 1].t - p[i].t);
        return p[p.length - 1].x;
      };
      const n = V.part.notes[falschIndex], next = V.part.notes[falschIndex + 1];
      const x0 = (xAt(n.t) - s.lane.x0) * s.W, x1 = (xAt(next ? next.t : n.t + n.d) - s.lane.x0) * s.W - 1.5;
      // wie viewer/streifen.js: die Mitte liegt bei 42 %, die Hüllkurve reicht 36 % der Höhe nach oben und unten
      return kasten(b.left + x0, b.top + oben + s.ch * 0.06, x1 - x0, s.ch * 0.72);
    },
    sprechblase: () => seite(".blase:not([hidden])"),
    zusammenfassung: () => seite("#zusammenfassung"),
    sterne: () => { const z = q("#zusammenfassung"); return dlg || !z || z.hidden ? null : von(z.querySelector(".sterne")); },
    medaille: () => { const z = q("#zusammenfassung"); return dlg || !z || z.hidden ? null : von(z.querySelector(".abz-meldung")); },
    weiter: () => seite("#weiterBtn"),
    nochmal: () => seite("#nochmalBtn"),
    strich: () => seite(".cursor:not([hidden]):not(.aus)"),
    schritt: () => seite("#schrittName"),
    aufnehmen: () => seite("#recBtn"),
    abspielen: () => seite("#playBtn"),
    knopfleiste: () => seite(".randleiste"),
    spuren: () => seite("#spurenBtn"),
    popup: () => seite("#pop"),
    klavierZeile: () => seite('#pop input[data-k="begleitung"]') && von(q('#pop input[data-k="begleitung"]').closest(".zeile")),
    bassZeile: () => seite('#pop input[data-k="bass"]') && von(q('#pop input[data-k="bass"]').closest(".zeile")),
    schrittliste: () => seite("#schrittListe"),
    letzterSchritt: () => { const l = q("#schrittListe"); return !l || l.hidden ? null : von(l.querySelector("li:last-child button")); },
    kachelSopran: () => von(q('#stille-nacht a.tile[href*="part=sopran"]')),
    kacheln: () => von(q("#stille-nacht .tiles")),
    mikroEin: () => imCheck("[data-a=ein]"),
    hoereDich: () => mit(dlg && dlg.querySelector(".mc-box.ok"), "höre"),
    erkannt: () => mit(dlg && dlg.querySelector(".mc-hint"), "erkannt"),
    kopfhoererJa: () => imCheck("[data-a=kh]"),
    klatschPunkte: () => imCheck(".mc-dots"),
    klatschGehoert: () => imCheck(".mc-ping.an"),
    tonF5: () => von(q(`#reihe button[data-i="${tonKnopf}"]`)),
    zielton: () => { const n = q("#zielName"); return n ? von(n.parentElement) : null; },
    kurve: () => von(q("#kurve")),
    hinweis: () => von(q("#rat")),
    getroffen: () => mit(q("#rat"), "✓"),
    tonreihe: () => von(q("#reihe")),
    sequenz: () => mit(q("#wahlZeile"), "Sequenz"),
    ergebnis: () => von(q("#lagen .sl-vorschlag")),
    balken: () => von(q("#lagen .sl-chart")),
    bahn: () => von(q("#bahn")),
    note: () => { const b = q("#band"); return b && !b.hasAttribute("hidden") ? von(b) : null; },
    knoepfe: () => von(q("#tasten")),
    knopfG: () => von(q('#tasten button[data-name="G"]')),
    knopfA: () => von(q('#tasten button[data-name="A"]')),
    knopfE: () => von(q('#tasten button[data-name="E"]')),
    zaehler: () => von(q("#stand")),
    frage: () => von(q("#frage")),
    griffbrett: () => von(q("#brett")),
    kreise: () => von(q("#kaestchen")),
    treffer1: () => stelle(6, 5),
    treffer2: () => stelle(4, 7),
    treffer3: () => stelle(1, 5),
    gefunden: () => mit(q("#rat"), "Alle 3 gefunden"),
  };
  return Object.fromEntries(namen.map((n) => [n, wie[n] ? wie[n]() : null]));
}
