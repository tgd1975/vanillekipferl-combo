// Stimmgerät (Saiteninstrumente: Saite für Saite) und Anfangston (Gesang: Ton anhören und nachsingen).
// Konzept Abschnitt 4.2, Knopf „Stimmen“. Öffnet sich als Dialog im Stil des Mikro-Checks.
import { Analysator, median, kammerton, tonAbweichung, midiToHz, rangeFor } from "./erkennung.js?v=ce45cf3e";
import { noteName } from "./bewertung.js?v=ce45cf3e";
import { mcStil, skala, skalaHtml } from "./mikrocheck.js?v=ce45cf3e";

function el(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }

// ------------------------------------------------------------------ Kern ohne Browser (Test tests/stimmen.test.mjs)
// Die Instrumente der eigenen Seite „Stimmgerät“ (docs/stimmen/): Stimmung wie in besetzung.toml (Saite 1 zuerst, MIDI),
// der Test vergleicht beides. Die Übungsseite nimmt stattdessen die Saiten der gewählten Stimme.
export const STIMM_INSTRUMENTE = [
  { id: "gitarre", name: "Gitarre", wahl: "Gitarre", symbol: "🎸", saiten: [64, 59, 55, 50, 45, 40], namen: ["e", "H", "G", "D", "A", "E"] },
  { id: "uke-high", name: "Ukulele (hohes g)", wahl: "Ukulele hohes g", symbol: "🪕", saiten: [69, 64, 60, 67], namen: ["A", "E", "C", "g"] },
  { id: "uke-low", name: "Ukulele (low G)", wahl: "Ukulele low G", symbol: "🪕", saiten: [69, 64, 60, 55], namen: ["A", "E", "C", "G"] },
  { id: "e-bass", name: "E-Bass", wahl: "E-Bass", symbol: "🎸", rolle: "bass", saiten: [43, 38, 33, 28], namen: ["G", "D", "A", "E"] },
];
export const STIMM_TOL = 6;          // Cent: so nah heißt „gestimmt“
export const STIMM_HALTEN = 8;       // so viele Messpunkte (je 20 ms) in Folge in der Toleranz, dann wird die Saite grün

// Wahl der Seite: „vk.stimmen“ = {v: 1, instrument}; ?instrument=… in der Adresse geht vor (Kacheln der Startseite).
// Unbekanntes oder Kaputtes wird still zur Gitarre.
export const STIMMEN_KEY = "vk.stimmen";
export function stimmWahlLesen(roh, ausAdresse = null) {
  const bekannt = (id) => STIMM_INSTRUMENTE.some((x) => x.id === id);
  if (bekannt(ausAdresse)) return { instrument: ausAdresse };
  try { const w = JSON.parse(roh); if (w && bekannt(w.instrument)) return { instrument: w.instrument }; } catch { /* kaputt */ }
  return { instrument: STIMM_INSTRUMENTE[0].id };
}
export const stimmWahlText = (id, hz) => `${stimmInstrument(id).name} · a' = ${hz} Hz`;
export const gestimmtText = (n, von) => (n === 0 ? "" : n === von ? `✓ alle ${von} Saiten` : `✓ ${n} von ${von} Saiten`);
export const stimmInstrument = (id) => STIMM_INSTRUMENTE.find((x) => x.id === id) || STIMM_INSTRUMENTE[0];
// Eine „Stimme“ wie aus der Liederliste (kind, role, strings), damit Klang und Mikro-Check sie verstehen
export function stimmPart(id) {
  const i = stimmInstrument(id);
  const strings = i.saiten.map((m, k) => ({ n: k + 1, name: i.namen[k], m }));
  return { id: `stimmen-${i.id}`, name: i.name, kind: "fretted", role: i.rolle, strings, notes: strings.map((s) => ({ m: s.m })) };
}
// Reihenfolge der Knöpfe: wie die Saiten am Instrument, von der obersten (beim Spielen dem Kinn nächsten) zur untersten –
// Gitarre E A D G H e, E-Bass E A D G, Ukulele g C E A bzw. G C E A (die hohe g-Saite steht vorne, obwohl sie höher klingt)
export const saitenReihe = (strings) => [...strings].sort((a, b) => b.n - a.n);
// Tonbereich der Erkennung: eine Quart unter der tiefsten bis eine Quart über der höchsten Saite, damit auch eine weit
// verstimmte Saite erkannt wird (nie unter 30 Hz)
export function stimmBereich(strings) {
  const ms = strings.map((s) => s.m);
  return { fmin: Math.max(30, midiToHz(Math.min(...ms) - 5) * 0.95), fmax: midiToHz(Math.max(...ms) + 5) * 1.05 };
}
export const naechsteSaite = (m, strings) => strings.reduce((b, x) => (Math.abs(x.m - m) < Math.abs(b.m - m) ? x : b));
/* Urteil zu einem gehörten Ton m (MIDI, Kommazahl): welche Saite (gewählt oder die nächste), wie viele Cent daneben,
 * Zustand ok | tief | hoch | weit (mehr als 150 Cent) und die Texte unter der Nadel. */
export function stimmUrteil(m, strings, wahl = null, tol = STIMM_TOL) {
  const saite = wahl || naechsteSaite(m, strings);
  const cent = Math.round(tonAbweichung(m, saite.m) * 100);
  const a = Math.abs(cent), name = `${saite.name}-Saite`;
  const zustand = a <= tol ? "ok" : a > 150 ? "weit" : cent < 0 ? "tief" : "hoch";
  const beschriftung = zustand === "weit" ? `${name}: ${a > 600 ? "ganz anderer Ton" : cent > 0 ? "viel zu hoch" : "viel zu tief"}`
    : `${name} · ${cent > 0 ? "+" : cent < 0 ? "−" : "±"}${a} Cent`;
  const rat = zustand === "ok" ? "passt – halten …"
    : zustand === "weit" ? (wahl ? "weit weg – stimmt die Saite? Sonst langsam drehen und neu anzupfen" : "weit weg – oben die Saite antippen, die du stimmst")
    : zustand === "tief" ? "zu tief – Wirbel etwas fester drehen" : "zu hoch – Wirbel etwas lockern";
  return { saite, cent, zustand, beschriftung, rat };
}


const CSS = `
.sg-saiten { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; margin: 6px 0 4px; }
.sg-saiten button { min-width: 46px; font: inherit; font-weight: 700; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--mc-line);
  background: transparent; color: var(--mc-ink); cursor: pointer; }
.sg-saiten button.akt { border-color: var(--mc-acc); box-shadow: inset 0 0 0 2px var(--mc-acc); }
.sg-saiten button.ok { background: var(--mc-okbg); color: var(--mc-ok); }
.sg-abz { margin: 8px 0 0; padding: 4px 10px; text-align: center; border: 1px solid var(--mc-acc); border-radius: 10px; font-weight: 700; }
.sg-abz[hidden] { display: none; }
@media (pointer: coarse) { .sg-saiten { gap: 8px; } .sg-saiten button { min-height: 44px; min-width: 46px; } }
`;

/* stimmgeraet({ mikro, part, synth, ton }) – ton: für Gesang der anzusingende Ton (MIDI), sonst egal */
export function stimmgeraet({ mikro, part, synth, ton, titelTon, beiAlle }) {
  mcStil();
  if (!document.getElementById("sg-css")) { const s = document.createElement("style"); s.id = "sg-css"; s.textContent = CSS; document.head.appendChild(s); }
  const saiten = part.kind === "fretted" ? saitenReihe(part.strings) : null;
  const dlg = el(`<dialog class="mc"><header><div><h2>${saiten ? "Stimmen" : "Anfangston"}</h2><small>${part.name} · a' = ${kammerton} Hz</small></div>
    <button class="mc-x" aria-label="Schließen">✕</button></header><div class="mc-body">
    ${saiten ? `<p class="mc-big">Eine Saite anzupfen – oder unten eine auswählen.</p><div class="sg-saiten">${saiten.map((s) => `<button data-n="${s.n}">${s.name}</button>`).join("")}</div>`
      : `<p class="mc-big">${titelTon || "Erster Ton"}: <b>${noteName(ton)}</b> – anhören und nachsingen.</p><div class="mc-row"><button class="mc-btn prim" data-a="hoer">▶ Ton anhören</button></div>`}
    <div class="mc-note">–</div>
    ${skalaHtml()}
    <div class="mc-hint"></div>
    <p class="sg-abz" role="status" hidden></p>
    <div class="mc-row"><span class="sp"></span><button class="mc-btn prim" data-a="ok">Fertig</button></div></div></dialog>`);
  document.body.appendChild(dlg);
  const noteEl = dlg.querySelector(".mc-note"), hint = dlg.querySelector(".mc-hint");
  // Skala ±50 Cent; die grüne Zone folgt der Toleranz (Saiten ±6 Cent, Gesang ±20 Cent)
  const tol = saiten ? STIMM_TOL : 20, nadel = skala(dlg, { bereich: 50, tol });
  let wahl = null;           // gewählte Saite (null = automatisch nach dem Gehörten)
  const gestimmt = new Set();
  if (saiten) dlg.querySelectorAll(".sg-saiten button").forEach((b) => {
    b.onclick = () => {
      const s = saiten.find((x) => x.n === +b.dataset.n);
      wahl = wahl === s ? null : s;
      dlg.querySelectorAll(".sg-saiten button").forEach((x) => x.classList.toggle("akt", wahl && +x.dataset.n === wahl.n));
      if (wahl) { synth.ensure(); synth.tone(synth.master, synth.ctx.currentTime + 0.05, wahl.m, 1.6, synth.timbreFor(part), 0.9); vorspielen(); }
    };
  });
  const hoer = dlg.querySelector("[data-a=hoer]");
  if (hoer) hoer.onclick = () => { synth.ensure(); synth.tone(synth.master, synth.ctx.currentTime + 0.05, ton, 1.6, "voice", 0.9); vorspielen(); };
  // Solange der vorgespielte Ton klingt (und kurz danach), zählt nichts: sonst stimmt das Mikrofon den Lautsprecher.
  let taubBis = 0;
  function vorspielen() { taubBis = performance.now() + 2200; stabil = 0; last.length = 0; noteEl.textContent = "–"; nadel.setze(null); hint.style.color = ""; hint.textContent = "Hör zu …"; }

  // Für Saiten: von der tiefsten bis zur höchsten Saite, je eine Quart Luft (stimmBereich), für Gesang: Stimmumfang
  const range = saiten ? stimmBereich(saiten) : rangeFor(part);
  const a = new Analysator({ sr: mikro.sr, range });
  const last = [];
  let stabil = 0, saite = null;
  const off = mikro.onBlock((d, t) => {
    const taub = performance.now() < taubBis;
    if (!taub && taubBis) { taubBis = 0; hint.textContent = saiten ? "Jetzt du – zupf die Saite an." : "Jetzt du – sing den Ton nach."; }
    for (const f of a.feed(d, t)) {
      if (taub) continue;
      if (f.m === null) { last.length = 0; continue; }
      last.push(f.m); if (last.length > 6) last.shift();
      if (last.length < 3) continue;
      const m = median(last);
      noteEl.textContent = noteName(Math.round(m));
      if (saiten) {
        const u = stimmUrteil(m, saiten, wahl, tol);
        saite = u.saite;
        if (!wahl) dlg.querySelectorAll(".sg-saiten button").forEach((x) => x.classList.toggle("akt", +x.dataset.n === saite.n));
        nadel.setze(u.cent, u.beschriftung);
        stabil = u.zustand === "ok" ? stabil + 1 : 0;
        hint.textContent = stabil > STIMM_HALTEN ? "✓ passt" : u.rat; hint.style.color = u.zustand === "ok" ? "var(--mc-ok)" : "";
        if (stabil > STIMM_HALTEN) {
          const war = gestimmt.size; gestimmt.add(saite.n); dlg.querySelector(`.sg-saiten button[data-n="${saite.n}"]`).classList.add("ok");
          // „✓ alle n Saiten“: der Aufrufer vergibt das Abzeichen und nennt die Meldung (Konzept Abzeichen 4.3a, 6.3)
          if (gestimmt.size > war && gestimmt.size === saiten.length && beiAlle) { const t = beiAlle(); if (t) { const m = dlg.querySelector(".sg-abz"); m.textContent = t; m.hidden = false; } }
        }
        continue;
      }
      const c = Math.round(tonAbweichung(m, ton, true) * 100);      // Gesang: Oktave egal
      const name = noteName(ton);
      nadel.setze(c, Math.abs(c) > 150 ? `${name}: ${Math.abs(c) > 600 ? "ganz anderer Ton" : c > 0 ? "viel zu hoch" : "viel zu tief"}` : `${name} · ${c > 0 ? "+" : ""}${c} Cent`);
      if (Math.abs(c) <= tol) {
        stabil++;
        hint.textContent = stabil > STIMM_HALTEN ? "✓ passt" : "passt – halten …"; hint.style.color = "var(--mc-ok)";
      } else {
        stabil = 0; hint.style.color = "";
        hint.textContent = Math.abs(c) > 150 ? "Ton noch einmal anhören und mitsummen" : c < 0 ? "etwas höher singen" : "etwas tiefer singen";
      }
    }
  });
  return new Promise((resolve) => {
    dlg.querySelector(".mc-x").onclick = () => dlg.close();
    dlg.querySelector("[data-a=ok]").onclick = () => dlg.close();
    dlg.addEventListener("close", () => { off(); dlg.remove(); resolve([...gestimmt]); });
    dlg.showModal();
  });
}
