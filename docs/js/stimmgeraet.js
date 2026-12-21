// Stimmgerät (Saiteninstrumente: Saite für Saite) und Anfangston (Gesang: Ton anhören und nachsingen).
// Konzept Abschnitt 4.2, Knopf „Stimmen“. Öffnet sich als Dialog im Stil des Mikro-Checks.
import { Analysator, rangeFor, median, kammerton, tonAbweichung } from "./erkennung.js?v=ca07bf37";
import { noteName } from "./bewertung.js?v=ca07bf37";
import { mcStil, skala, skalaHtml } from "./mikrocheck.js?v=ca07bf37";

function el(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }

const CSS = `
.sg-saiten { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; margin: 6px 0 4px; }
.sg-saiten button { min-width: 46px; font: inherit; font-weight: 700; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--mc-line);
  background: transparent; color: var(--mc-ink); cursor: pointer; }
.sg-saiten button.akt { border-color: var(--mc-acc); box-shadow: inset 0 0 0 2px var(--mc-acc); }
.sg-saiten button.ok { background: var(--mc-okbg); color: var(--mc-ok); }
@media (pointer: coarse) { .sg-saiten { gap: 8px; } .sg-saiten button { min-height: 44px; min-width: 46px; } }
`;

/* stimmgeraet({ mikro, part, synth, ton }) – ton: für Gesang der anzusingende Ton (MIDI), sonst egal */
export function stimmgeraet({ mikro, part, synth, ton, titelTon }) {
  mcStil();
  if (!document.getElementById("sg-css")) { const s = document.createElement("style"); s.id = "sg-css"; s.textContent = CSS; document.head.appendChild(s); }
  const saiten = part.kind === "fretted" ? [...part.strings].sort((a, b) => a.m - b.m) : null;
  const dlg = el(`<dialog class="mc"><header><div><h2>${saiten ? "Stimmen" : "Anfangston"}</h2><small>${part.name} · a' = ${kammerton} Hz</small></div>
    <button class="mc-x" aria-label="Schließen">✕</button></header><div class="mc-body">
    ${saiten ? `<p class="mc-big">Eine Saite anzupfen – oder unten eine auswählen.</p><div class="sg-saiten">${saiten.map((s) => `<button data-n="${s.n}">${s.name}</button>`).join("")}</div>`
      : `<p class="mc-big">${titelTon || "Erster Ton"}: <b>${noteName(ton)}</b> – anhören und nachsingen.</p><div class="mc-row"><button class="mc-btn prim" data-a="hoer">▶ Ton anhören</button></div>`}
    <div class="mc-note">–</div>
    ${skalaHtml()}
    <div class="mc-hint"></div>
    <div class="mc-row"><span class="sp"></span><button class="mc-btn prim" data-a="ok">Fertig</button></div></div></dialog>`);
  document.body.appendChild(dlg);
  const noteEl = dlg.querySelector(".mc-note"), hint = dlg.querySelector(".mc-hint");
  // Skala ±50 Cent; die grüne Zone folgt der Toleranz (Saiten ±6 Cent, Gesang ±20 Cent)
  const tol = saiten ? 6 : 20, nadel = skala(dlg, { bereich: 50, tol });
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

  // Für Saiten: Bereich der Saiten (±3 Halbtöne), für Gesang: Stimmumfang
  const range = rangeFor(part);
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
      let ziel, name;
      if (saiten) {
        const s = wahl || saiten.reduce((b, x) => (Math.abs(x.m - m) < Math.abs(b.m - m) ? x : b));
        ziel = s.m; name = `${s.name}-Saite`;
        if (!wahl) dlg.querySelectorAll(".sg-saiten button").forEach((x) => x.classList.toggle("akt", +x.dataset.n === s.n));
        saite = s;
      } else { ziel = ton; name = noteName(ton); }
      const d2 = tonAbweichung(m, ziel, !saiten);      // Gesang: Oktave egal
      const c = Math.round(d2 * 100);
      noteEl.textContent = noteName(Math.round(m));
      nadel.setze(c, Math.abs(c) > 150 ? `${name}: ${Math.abs(c) > 600 ? "ganz anderer Ton" : c > 0 ? "viel zu hoch" : "viel zu tief"}` : `${name} · ${c > 0 ? "+" : ""}${c} Cent`);
      if (Math.abs(c) <= tol) {
        stabil++;
        hint.textContent = stabil > 8 ? "✓ passt" : "passt – halten …"; hint.style.color = "var(--mc-ok)";
        if (saiten && stabil > 8) { gestimmt.add(saite.n); dlg.querySelector(`.sg-saiten button[data-n="${saite.n}"]`).classList.add("ok"); }
      } else if (Math.abs(c) > 150) {
        stabil = 0; hint.style.color = "";
        hint.textContent = saiten ? (wahl ? "weit weg – stimmt die Saite? Sonst langsam drehen und neu anzupfen" : "weit weg – oben die Saite antippen, die du stimmst") : "Ton noch einmal anhören und mitsummen";
      } else {
        stabil = 0; hint.style.color = "";
        hint.textContent = saiten ? (c < 0 ? "zu tief – Wirbel etwas fester drehen" : "zu hoch – Wirbel etwas lockern") : (c < 0 ? "etwas höher singen" : "etwas tiefer singen");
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
