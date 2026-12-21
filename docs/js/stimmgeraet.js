// Stimmgerät (Saiteninstrumente: Saite für Saite) und Anfangston (Gesang: Ton anhören und nachsingen).
// Konzept Abschnitt 4.2, Knopf „Stimmen“. Öffnet sich als Dialog im Stil des Mikro-Checks.
import { Analysator, rangeFor, median, kammerton } from "./erkennung.js?v=dad5dea3";
import { noteName } from "./bewertung.js?v=dad5dea3";
import { mcStil } from "./mikrocheck.js?v=dad5dea3";

function el(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }

const CSS = `
.sg-saiten { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; margin: 6px 0 4px; }
.sg-saiten button { min-width: 46px; font: inherit; font-weight: 700; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--mc-line);
  background: transparent; color: var(--mc-ink); cursor: pointer; }
.sg-saiten button.akt { border-color: var(--mc-acc); box-shadow: inset 0 0 0 2px var(--mc-acc); }
.sg-saiten button.ok { background: var(--mc-okbg); color: var(--mc-ok); }
.sg-skala { position: relative; height: 54px; margin: 10px 4px 2px; }
.sg-skala .bahn { position: absolute; left: 0; right: 0; top: 24px; height: 6px; border-radius: 3px; background: var(--mc-bar); }
.sg-skala .mitte { position: absolute; left: 50%; top: 10px; width: 2px; height: 34px; margin-left: -1px; background: var(--mc-ok); }
.sg-skala .zone { position: absolute; left: 45%; width: 10%; top: 20px; height: 14px; border-radius: 7px; background: var(--mc-okbg); }
.sg-skala .nadel { position: absolute; top: 4px; width: 6px; height: 46px; margin-left: -3px; border-radius: 3px; background: var(--mc-muted); transition: left .08s linear; left: 50%; }
.sg-skala .nadel.ok { background: var(--mc-ok); }
.sg-skala .nadel.daneben { background: var(--mc-warn); }
.sg-skala .l, .sg-skala .r { position: absolute; top: 34px; font-size: .75rem; color: var(--mc-muted); }
.sg-skala .l { left: 0; } .sg-skala .r { right: 0; }
.sg-cent { text-align: center; color: var(--mc-muted); font-size: .9rem; min-height: 1.3em; }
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
    <div class="sg-skala"><div class="bahn"></div><div class="zone"></div><div class="mitte"></div><div class="nadel"></div><span class="l">zu tief</span><span class="r">zu hoch</span></div>
    <div class="sg-cent"></div>
    <div class="mc-hint"></div>
    <div class="mc-row"><span class="sp"></span><button class="mc-btn prim" data-a="ok">Fertig</button></div></div></dialog>`);
  document.body.appendChild(dlg);
  const noteEl = dlg.querySelector(".mc-note"), nadel = dlg.querySelector(".nadel"), cent = dlg.querySelector(".sg-cent"), hint = dlg.querySelector(".mc-hint");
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
  function vorspielen() { taubBis = performance.now() + 2200; stabil = 0; last.length = 0; noteEl.textContent = "–"; cent.textContent = ""; hint.style.color = ""; hint.textContent = "Hör zu …"; }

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
      let d2 = m - ziel;
      if (!saiten) d2 = ((((d2 + 6) % 12) + 12) % 12) - 6;      // Gesang: Oktave egal
      const c = Math.round(d2 * 100);
      noteEl.textContent = noteName(Math.round(m));
      const pos = Math.max(-50, Math.min(50, c));
      nadel.style.left = `${50 + pos}%`;
      const tol = saiten ? 6 : 20;
      nadel.className = `nadel ${Math.abs(c) <= tol ? "ok" : "daneben"}`;
      cent.textContent = Math.abs(c) > 150 ? `${name}: ${Math.abs(c) > 600 ? "ganz anderer Ton" : c > 0 ? "viel zu hoch" : "viel zu tief"}` : `${name} · ${c > 0 ? "+" : ""}${c} Cent`;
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
