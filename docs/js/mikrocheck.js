// Mikro-Check: einmal pro Gerät – erlauben, Gerät und Pegel, Ton erkennen, Kopfhörer und Verzögerung.
// Konzept Abschnitt 5.2. Öffnet sich als Dialog über der Seite; Ergebnis landet in einstellungen (mikro.js).
import { Analysator, rangeFor, noiseFloor, median, klickZuordnung, naechsterKlick, tonAbweichung, peak, verzoegerungMessen, KLICK } from "./erkennung.js?v=d48d14c7";
import { noteName, lochText } from "./bewertung.js?v=d48d14c7";
import { einstellungen, fehlerText, geraete, gemerkteKennung, merkeWahl, probeGeraet, wav, standardVerzoegerung } from "./mikro.js?v=d48d14c7";
import { protokoll as P, knopfAnbinden, dB, KNOPF_TEXT } from "./protokoll.js?v=d48d14c7";
import { hoerSchwelle, diagnoseZeile } from "./mikroinfo.js?v=d48d14c7";

/* Die drei Wege in Schritt 4. kopfhoerer: was gemerkt wird (entscheidet, ob beim Aufnehmen Begleitung klingt).
 * mitspielen: Einzählen, dann jeden Klick selbst mitspielen, mit der Toleranz fürs Mitspielen; sonst misst das Mikrofon die
 * Klicks aus dem Lautsprecher. „kabel“: ein angestecktes Instrument hört diese Klicks nie, also auch dort mitspielen. */
const WEGE = {
  kopfhoerer: { name: "Kopfhörer", kopfhoerer: true, mitspielen: true, tun: "Klatsch oder zupf", tunMitten: "klatsch oder zupf" },
  kabel: { name: "Kabel", kopfhoerer: false, mitspielen: true, tun: "Zupf", tunMitten: "zupf" },
  lautsprecher: { name: "Lautsprecher", kopfhoerer: false, mitspielen: false },
};

const CSS = `
.mc { border: 0; border-radius: 16px; padding: 0; width: min(560px, 94vw); max-height: 92vh;
  background: var(--mc-bg); color: var(--mc-ink); box-shadow: 0 10px 40px rgba(0,0,0,.35); }
.mc::backdrop { background: rgba(20,14,8,.55); }
.mc { --mc-bg: #fffdf8; --mc-ink: #2b2118; --mc-muted: #6c5d4c; --mc-line: #e6dccb; --mc-acc: #a85b17; --auf-akzent: #fff;
  --mc-ok: #1f7a3d; --mc-okbg: #dcf3e2; --mc-warn: #8a5a00; --mc-warnbg: #fff3d6; --mc-bad: #9b2a21; --mc-badbg: #fbe0dd;
  --mc-bar: #f0e8da; }
:root[data-thema="dunkel"] .mc { --mc-bg: #241d17; --mc-ink: #f1e8da; --mc-muted: #b4a48f; --mc-line: #3d3229;
  --mc-acc: #e39a52; --auf-akzent: #1a120b; --mc-ok: #7fdc9b; --mc-okbg: #1d3a26; --mc-warn: #f3c66b; --mc-warnbg: #3d3016; --mc-bad: #ff9a8f;
  --mc-badbg: #45201c; --mc-bar: #3a3028; }
.mc header { display: flex; align-items: center; justify-content: space-between; padding: 14px 18px 6px; }
.mc header h2 { margin: 0; font-size: 1.15rem; }
.mc header small { color: var(--mc-muted); }
.mc .mc-x { background: none; border: 0; font-size: 1.4rem; color: var(--mc-muted); cursor: pointer; padding: 2px 8px; }
.mc .mc-body { padding: 6px 18px 18px; }
.mc p { margin: 8px 0; }
.mc .mc-big { font-size: 1.15rem; font-weight: 600; }
.mc button.mc-btn { font: inherit; font-weight: 600; padding: 10px 16px; border-radius: 10px; border: 1px solid var(--mc-line);
  background: transparent; color: var(--mc-ink); cursor: pointer; }
.mc button.mc-btn.prim { background: var(--mc-acc); border-color: var(--mc-acc); color: var(--auf-akzent); }
.mc button.mc-btn:disabled { opacity: .45; cursor: default; }
.mc .mc-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 12px; }
.mc .mc-row .sp { flex: 1; }
.mc .mc-box { border-radius: 10px; padding: 10px 12px; margin: 10px 0; }
.mc .mc-box.ok { background: var(--mc-okbg); color: var(--mc-ok); }
.mc .mc-box.warn { background: var(--mc-warnbg); color: var(--mc-warn); }
.mc .mc-box.bad { background: var(--mc-badbg); color: var(--mc-bad); }
.mc select { font: inherit; padding: 8px; border-radius: 8px; border: 1px solid var(--mc-line); background: var(--mc-bg); color: var(--mc-ink); width: 100%; }
.mc .mc-level { position: relative; height: 22px; border-radius: 11px; background: var(--mc-bar); overflow: hidden; margin: 10px 0 4px; }
.mc .mc-level i { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: var(--mc-muted); transition: width .06s linear; }
.mc .mc-level i.on { background: var(--mc-ok); }
.mc .mc-note { font-size: 2.4rem; font-weight: 800; text-align: center; margin: 8px 0 0; min-height: 1.2em; }
.mc .mc-hint { text-align: center; color: var(--mc-muted); min-height: 1.4em; }
.mc .mc-list { list-style: none; padding: 0; margin: 8px 0; }
.mc .mc-list li { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--mc-line); }
.mc .mc-list li span { flex: 1; }
.mc .mc-diag { font: .8rem/1.4 ui-monospace, monospace; background: var(--mc-bar); padding: 8px 10px; border-radius: 8px; word-break: break-word; }
.mc .mc-muted { color: var(--mc-muted); font-size: .9rem; }
.mc .mc-dots { display: flex; gap: 6px; justify-content: center; margin: 12px 0; }
.mc .mc-dots b { width: 18px; height: 18px; border-radius: 50%; background: var(--mc-bar); }
.mc .mc-dots b.hit { background: var(--mc-ok); }
.mc .mc-dots b.now { outline: 3px solid var(--mc-acc); }
.mc .mc-ping { text-align: center; font-weight: 600; padding: 6px 10px; border-radius: 10px; background: var(--mc-bar); color: var(--mc-muted);
  transition: background .25s, color .25s; }
.mc .mc-ping.an { background: var(--mc-ok); color: var(--mc-bg); transition: none; }
.sg-skala { position: relative; height: 54px; margin: 10px 4px 2px; }
.sg-skala .bahn { position: absolute; left: 0; right: 0; top: 24px; height: 6px; border-radius: 3px; background: var(--mc-bar); }
.sg-skala .mitte { position: absolute; left: 50%; top: 10px; width: 2px; height: 34px; margin-left: -1px; background: var(--mc-ok); }
.sg-skala .zone { position: absolute; left: 45%; width: 10%; top: 20px; height: 14px; border-radius: 7px; background: var(--mc-okbg); }
.sg-skala .nadel { position: absolute; top: 4px; width: 6px; height: 46px; margin-left: -3px; border-radius: 3px; background: var(--mc-muted); transition: left .08s linear; left: 50%; }
.sg-skala .nadel.ok { background: var(--mc-ok); }
.sg-skala .nadel.daneben { background: var(--mc-warn); }
.sg-skala .nadel.leer { opacity: .25; }
.sg-skala .l, .sg-skala .r { position: absolute; top: 34px; font-size: .75rem; color: var(--mc-muted); }
.sg-skala .l { left: 0; } .sg-skala .r { right: 0; }
.sg-cent { text-align: center; color: var(--mc-muted); font-size: .9rem; min-height: 1.3em; }
/* Touch: Daumengröße (Leitlinie 3, Konzept Layout) – auch für das Stimmgerät, das diesen Stil mitbenutzt */
@media (pointer: coarse) {
  .mc button.mc-btn { min-height: 44px; }
  .mc .mc-x { min-width: 44px; min-height: 44px; }
  .mc select { min-height: 44px; }
}
`;

// Stil der Dialoge (auch vom Stimmgerät benutzt)
export function mcStil() {
  if (!document.getElementById("mc-css")) { const s = document.createElement("style"); s.id = "mc-css"; s.textContent = CSS; document.head.appendChild(s); }
}

/* Stimmgerät-Anzeige: Nadel um die Mitte, links zu tief, rechts zu hoch; grün innerhalb von ±tol Cent.
 * Auch im Stimmgerät benutzt (stimmgeraet.js). skalaHtml() liefert das Gerüst, skala(wurzel, …) macht es beweglich. */
export const skalaHtml = () => `<div class="sg-skala"><div class="bahn"></div><div class="zone"></div><div class="mitte"></div><div class="nadel leer"></div><span class="l">zu tief</span><span class="r">zu hoch</span></div><div class="sg-cent"></div>`;
export function skala(wurzel, { bereich = 50, tol = 6 } = {}) {
  const sk = wurzel.querySelector(".sg-skala"), nadel = sk.querySelector(".nadel"), zone = sk.querySelector(".zone"), text = wurzel.querySelector(".sg-cent");
  const br = Math.min(100, tol / bereich * 100);
  zone.style.left = `${50 - br / 2}%`; zone.style.width = `${br}%`;
  return {
    // c: Abweichung in Cent (null = nichts zu hören); beschriftung: Text unter der Skala
    setze(c, beschriftung = "") {
      if (c === null) { nadel.className = "nadel leer"; nadel.style.left = "50%"; text.textContent = ""; return; }
      nadel.style.left = `${50 + Math.max(-bereich, Math.min(bereich, c)) / bereich * 50}%`;
      nadel.className = `nadel ${Math.abs(c) <= tol ? "ok" : "daneben"}`;
      text.textContent = beschriftung;
    },
  };
}

function el(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }
const pct = (x) => Math.max(0, Math.min(100, (Math.log10(Math.max(x, 1e-5)) + 4) / 4 * 100));   // 1e-4 … 1 logarithmisch

/* mikroCheck({ mikro, part, synth }) – mikro: Mikro-Objekt der Seite, part: gewählte Stimme, synth: SY
 * Liefert ein Promise, das beim Schließen mit den gespeicherten Einstellungen erfüllt wird.
 */
export { hoerSchwelle };   // die Schwelle für „✓ Ich höre dich.“ steht bei den übrigen Werten (mikroinfo.js)

export function mikroCheck({ mikro, part, synth, start = 1 }) {
  mcStil();
  const dlg = el(`<dialog class="mc"><header><div><h2>Mikro-Check</h2><small></small></div><button class="mc-x" title="Schließen" aria-label="Schließen">✕</button></header><div class="mc-body"></div></dialog>`);
  document.body.appendChild(dlg);
  const body = dlg.querySelector(".mc-body"), sub = dlg.querySelector("small");
  let stopLoop = null, offBlock = null;
  const cleanup = () => { if (stopLoop) stopLoop(); stopLoop = null; if (offBlock) offBlock(); offBlock = null; };
  const diag = {};
  let gesehen = false;   // Schritt 1 oder 2 war da, also die Frage nach dem Gerät – beim Einstieg nur zur Verzögerung (Schritt 4) nicht

  const show = (n, html) => { cleanup(); if (n <= 2) gesehen = true; P.schreibe("check", `Schritt ${n}`); sub.textContent = `Schritt ${n} von 4`; body.innerHTML = html; return body; };
  const loop = (fn) => { let on = true; const f = () => { if (!on) return; fn(); requestAnimationFrame(f); }; requestAnimationFrame(f); stopLoop = () => { on = false; }; };

  // ---------------------------------------------------------------- 1 Erlauben
  function schritt1(fehler) {
    const b = show(1, `
      <p class="mc-big">Der Trainer hört über das Mikrofon mit, ob deine Töne passen.</p>
      <p class="mc-muted">Die Aufnahme bleibt auf diesem Gerät und wird nirgends hingeschickt.</p>
      ${fehler ? `<div class="mc-box bad"><b>${fehler.titel}</b><br>${fehler.text}</div>` : ""}
      <div class="mc-row"><span class="sp"></span><button class="mc-btn prim" data-a="ein">🎙️ Mikrofon einschalten</button></div>`);
    b.querySelector("[data-a=ein]").onclick = async (ev) => {
      ev.target.disabled = true; ev.target.textContent = "… einen Moment";
      try { await mikro.open(await gemerkteKennung()); schritt2(); }
      catch (e) { schritt1(fehlerText(e)); }
    };
  }

  // ---------------------------------------------------------------- 2 Gerät und Pegel
  async function schritt2() {
    const b = show(2, `
      <p class="mc-big">Welches Mikrofon?</p>
      <select data-a="dev"></select>
      <div class="mc-level"><i></i></div>
      <div class="mc-box warn" data-a="msg">Bitte kurz still sein – ich messe das Grundrauschen …</div>
      <ul class="mc-list" data-a="liste" hidden></ul>
      <div class="mc-row"><button class="mc-btn" data-a="zur">‹ zurück</button><span class="sp"></span><button class="mc-btn prim" data-a="weiter" disabled>weiter ›</button></div>`);
    const sel = b.querySelector("[data-a=dev]"), bar = b.querySelector(".mc-level i"), msg = b.querySelector("[data-a=msg]");
    const liste = await geraete();
    for (const d of liste) { const o = document.createElement("option"); o.value = d.deviceId; o.textContent = d.label; sel.appendChild(o); }
    if (!liste.some((d) => d.deviceId === mikro.deviceId)) { const o = document.createElement("option"); o.value = mikro.deviceId; o.textContent = mikro.label; sel.prepend(o); }
    sel.value = mikro.deviceId;
    sel.onchange = async () => { merkeWahl(sel.value, sel.selectedOptions[0].textContent); try { await mikro.open(sel.value); } catch (e) { const f = fehlerText(e); msg.className = "mc-box bad"; msg.innerHTML = `<b>${f.titel}</b> ${f.text}`; return; } messen(); };
    b.querySelector("[data-a=zur]").onclick = () => schritt1();
    b.querySelector("[data-a=weiter]").onclick = () => schritt3();
    let werte = [], phase = "still", t0 = performance.now(), laut = 0, noise = 0.002;
    // Nur fürs Protokoll: Pegel und Durchläufe der Phase „laut“ (Schwelle und Ablauf bleiben unberührt)
    let lautLog = null;
    const lautAbschluss = (text) => {
      if (!lautLog) return;
      const l = lautLog, schwelle = hoerSchwelle(noise);
      const m = [...l.pegel].sort((a, b) => a - b), mid = m.length >> 1;
      P.schreibe("check", `Schritt 2, Phase „laut“ zu Ende (${text}): Rauschen ${dB(noise)}, Schwelle ${dB(schwelle)}, ` +
        `mikro.level Median ${m.length ? dB(m.length % 2 ? m[mid] : (m[mid - 1] + m[mid]) / 2) : "–"}, Maximum ${m.length ? dB(m[m.length - 1]) : "–"}, ` +
        `Durchläufe über der Schwelle ${l.ueber} von ${l.durchlaeufe} (${l.durchlaeufe ? Math.round(l.ueber / l.durchlaeufe * 100) : 0} %), digital stille Blöcke ${l.still} von ${l.bloecke} (${l.bloecke ? Math.round(l.still / l.bloecke * 100) : 0} %)`);
      lautLog = null;
    };
    function messen() { b.querySelector("[data-a=liste]").hidden = true; werte = []; phase = "still"; t0 = performance.now(); laut = 0; msg.className = "mc-box warn"; msg.textContent = "Bitte kurz still sein – ich messe das Grundrauschen …"; b.querySelector("[data-a=weiter]").disabled = true; }
    offBlock = mikro.onBlock((d) => {
      if (phase === "still") { let e = 0; for (const v of d) e += v * v; werte.push(Math.sqrt(e / d.length)); }
      if (lautLog) { lautLog.bloecke++; if (peak(d) < 1e-6) lautLog.still++; }
    });
    loop(() => {
      bar.style.width = `${pct(mikro.level)}%`;
      if (phase === "probe") return;           // andere Mikrofone werden gerade ausprobiert
      const z = mikro.zustand(hoerSchwelle(noise));
      bar.classList.toggle("on", z === "hoert" && phase !== "still");
      if (z === "stumm") {
        if (phase !== "stumm") {
          phase = "stumm";
          msg.className = "mc-box bad";
          msg.innerHTML = `<b>„${mikro.label}“ liefert nur Stille</b> – im System stummgeschaltet oder abgedreht? Nimm ein anderes Mikrofon:<div class="mc-row"><button class="mc-btn prim" data-a="probe">andere Mikrofone ausprobieren</button></div>`;
          msg.querySelector("[data-a=probe]").onclick = async (ev) => {
            phase = "probe"; ev.target.disabled = true; ev.target.textContent = "… probiere die anderen Mikrofone";
            const n = await durchprobieren(b, liste, sel, messen);
            ev.target.textContent = n ? "Eines mit „nehmen“ auswählen:" : "Keines liefert Ton.";
            if (!n) { msg.className = "mc-box bad"; msg.innerHTML = "<b>Kein Mikrofon liefert Ton.</b> Ist eines angesteckt und im System eingeschaltet (Ton-Einstellungen → Eingabe)? Danach die Seite neu laden."; }
          };
        }
        return;
      }
      if (phase === "stumm") messen();
      if (phase === "still" && performance.now() - t0 > 1600) {
        noise = Math.max(1e-5, noiseFloor(werte));
        diag.noise = noise;
        P.schreibe("check", `Schritt 2, Rauschmessung: ${dB(noise)} (unteres Zehntel von ${werte.length} Messwerten), digital still ${werte.length ? Math.round(werte.filter((v) => v < 1e-6).length / werte.length * 100) : 0} %`);
        phase = "laut"; t0 = performance.now(); lautLog = { pegel: [], ueber: 0, durchlaeufe: 0, bloecke: 0, still: 0 };
        msg.className = "mc-box warn"; msg.textContent = "Jetzt etwas sagen, singen oder spielen.";
      }
      if (phase === "laut") {
        if (lautLog) { lautLog.pegel.push(mikro.level); lautLog.durchlaeufe++; if (mikro.level > hoerSchwelle(noise)) lautLog.ueber++; }
        if (mikro.level > hoerSchwelle(noise)) laut++; else laut = Math.max(0, laut - 1);
        if (laut > 12) {
          lautAbschluss("„✓ Ich höre dich.“ gezeigt");
          phase = "fertig";
          einstellungen.speichern({ noise });
          msg.className = "mc-box ok"; msg.textContent = "✓ Ich höre dich.";
          b.querySelector("[data-a=weiter]").disabled = false;
        } else if (performance.now() - t0 > 8000 && b.querySelector("[data-a=weiter]").disabled) {
          // nie in der Sackgasse: nach 8 s darf man trotzdem weiter
          lautAbschluss("8-s-Meldung „Ich höre kaum etwas über dem Grundrauschen …“ gezeigt");
          einstellungen.speichern({ noise });   // auch hier das gemessene Rauschen merken, sonst bliebe ein alter oder gar kein Wert stehen
          msg.textContent = "Ich höre kaum etwas über dem Grundrauschen. Näher ans Mikrofon, lauter – oder trotzdem weiter.";
          b.querySelector("[data-a=weiter]").disabled = false;
        }
      }
    });
  }

  async function durchprobieren(b, liste, sel, messen) {
    const ul = b.querySelector("[data-a=liste]"); ul.hidden = false; ul.innerHTML = "";
    let gut = 0;
    const jetzt = mikro.deviceId;
    mikro.close();
    const ctx = mikro.ctx;
    for (const d of liste) {
      const li = el(`<li><span>${d.label}</span><em>prüfe …</em></li>`); ul.appendChild(li);
      const r = await probeGeraet(ctx, d.deviceId);
      const em = li.querySelector("em");
      if (!r.ok) { em.textContent = r.fehler.titel; continue; }
      if (r.peak < 1e-6) { em.textContent = "still (stumm?)"; continue; }
      em.textContent = r.rms > 0.003 ? "hört etwas ✓" : "geht, eher leise"; gut++;
      const btn = el(`<button class="mc-btn">nehmen</button>`);
      btn.onclick = async () => { merkeWahl(d.deviceId, d.label); await mikro.open(d.deviceId); sel.value = d.deviceId; ul.hidden = true; messen(); };
      li.appendChild(btn);
    }
    if (!mikro.offen) { try { await mikro.open(jetzt); } catch { /* */ } }
    return gut;
  }

  // ---------------------------------------------------------------- 3 Ton erkennen
  function ziel() {
    if (part.kind === "fretted") {
      const s = part.strings.find((x) => x.name.toUpperCase() === "A") || part.strings[Math.floor(part.strings.length / 2)];
      return { m: s.m, text: `Zupf die leere ${s.name}-Saite.`, octaveFree: false };
    }
    if (part.kind === "voice") return { m: part.notes[0].m, text: `Sing den ersten Ton deiner Stimme (${noteName(part.notes[0].m)}) – zum Anhören auf ▶ tippen.`, octaveFree: true, anhoeren: true };
    if (part.kind === "harmonica") {
      const n = part.notes[0];
      return { m: n.m, text: `Spiel den ersten Ton deiner Stimme (Loch ${lochText(n.hole)}, ${noteName(n.m)}) – zum Anhören auf ▶ tippen.`, octaveFree: false, anhoeren: true,
        timbre: "reed", jetzt: "Jetzt du – spiel den Ton nach." };
    }
    if (part.kind === "shaker") return { onsets: 3, text: "Schüttel dreimal." };
    if (part.kind === "clap") return { onsets: 3, text: "Mach dreimal ein kurzes Geräusch: Saite zupfen, Taste anschlagen oder klatschen." };   // Einstellungsseite: keine Stimme gewählt
    return { onsets: 3, text: "Schlag dreimal eine Taste an." };
  }

  function schritt3() {
    const z = ziel();
    const b = show(3, `
      <p class="mc-big">${z.text}</p>
      ${z.anhoeren ? `<div class="mc-row"><button class="mc-btn" data-a="hoer">▶ Ton anhören</button></div>` : ""}
      <div class="mc-note">–</div>
      ${z.m ? skalaHtml() : ""}
      <div class="mc-hint"></div>
      ${z.onsets ? `<div class="mc-dots">${"<b></b>".repeat(z.onsets)}</div>` : ""}
      <div class="mc-row"><button class="mc-btn" data-a="zur">‹ zurück</button>
        ${z.m ? `<button class="mc-btn" data-a="probe" title="5 Sekunden aufnehmen und als Datei speichern – hilft, die Erkennung zu verbessern">Probe aufnehmen</button>` : ""}
        <span class="sp"></span><button class="mc-btn" data-a="skip">überspringen</button><button class="mc-btn prim" data-a="weiter" disabled>weiter ›</button></div>`);
    const noteEl = b.querySelector(".mc-note"), hint = b.querySelector(".mc-hint");
    // Anzeige wie im Stimmgerät, Skala ±1 Halbton, grün innerhalb der Toleranz von ±0,5 Halbton
    const nadel = z.m ? skala(b, { bereich: 100, tol: 50 }) : null, letzte = [];
    let still = 0;
    b.querySelector("[data-a=zur]").onclick = () => schritt2();
    b.querySelector("[data-a=skip]").onclick = () => schritt4();
    b.querySelector("[data-a=weiter]").onclick = () => schritt4();
    // Solange der vorgespielte Ton klingt (und kurz danach), zählt nichts: sonst erkennt das Mikrofon den Lautsprecher.
    let taubBis = 0, warTaub = false;
    if (z.anhoeren) b.querySelector("[data-a=hoer]").onclick = () => {
      synth.ensure(); synth.tone(synth.master, synth.ctx.currentTime + 0.05, z.m, 1.4, z.timbre || "voice", 0.9);
      taubBis = performance.now() + 2000; warTaub = true; gut = 0; letzte.length = 0;
      if (!fertig) { noteEl.textContent = "–"; nadel.setze(null); hint.style.color = ""; hint.textContent = "Hör zu …"; }
    };
    const a = new Analysator({ sr: mikro.sr, range: z.m ? rangeFor(part) : null });
    a.setNoise(einstellungen.laden().noise || 0.002);
    let gut = 0, treffer = 0, fertig = false;
    const ok = () => { fertig = true; b.querySelector("[data-a=weiter]").disabled = false; hint.textContent = "✓ erkannt"; hint.style.color = "var(--mc-ok)"; };
    let rec = null;
    offBlock = mikro.onBlock((d, t) => {
      if (rec) { rec.push(new Float32Array(d)); }
      const taub = performance.now() < taubBis;
      if (!taub && warTaub) { warTaub = false; gut = 0; if (!fertig) hint.textContent = z.jetzt || "Jetzt du – sing den Ton nach."; }
      for (const f of a.feed(d, t)) {
        if (fertig || taub) continue;
        if (z.onsets) {
          if (f.onset) { treffer++; b.querySelectorAll(".mc-dots b").forEach((x, i) => x.classList.toggle("hit", i < treffer)); if (treffer >= z.onsets) ok(); }
          continue;
        }
        if (f.m === null) { gut = Math.max(0, gut - 1); if (++still > 15) { letzte.length = 0; nadel.setze(null); } continue; }
        still = 0;
        const d2 = tonAbweichung(f.m, z.m, z.octaveFree);
        // Nadel ruhig halten: Median der letzten fünf Messpunkte
        letzte.push(d2); if (letzte.length > 5) letzte.shift();
        const c = Math.round(median(letzte) * 100);
        nadel.setze(c, Math.abs(c) <= 300 ? `${c > 0 ? "+" : ""}${c} Cent` : "");
        noteEl.textContent = noteName(Math.round(f.m));
        if (Math.abs(d2) <= 0.5) { gut++; hint.textContent = gut > 10 ? "" : "passt – halten …"; }
        else { gut = 0; hint.textContent = Math.abs(d2) < 1.5 ? (d2 > 0 ? "etwas zu hoch" : "etwas zu tief") : `gemeint ist ${noteName(z.m)}`; }
        if (gut > 12) ok();
      }
    });
    if (z.m) {
      b.querySelector("[data-a=probe]").onclick = (ev) => {
        const btn = ev.target; rec = []; btn.disabled = true; let s = 5;
        btn.textContent = `nimmt auf … ${s}`;
        const iv = setInterval(() => {
          s--; btn.textContent = `nimmt auf … ${s}`;
          if (s > 0) return;
          clearInterval(iv);
          const n = rec.reduce((x, y) => x + y.length, 0), all = new Float32Array(n); let o = 0;
          for (const c of rec) { all.set(c, o); o += c.length; }
          rec = null;
          let sp = 0; for (let i = 0; i < all.length; i++) { const a = Math.abs(all[i]); if (a > sp) sp = a; }
          P.schreibe("check", `Probe aufgenommen: probe-${part.id}-${z.m}.wav, ${(all.length / mikro.sr).toFixed(1)} s, Spitzenpegel ${dB(sp)}`);
          const url = URL.createObjectURL(wav(all, mikro.sr));
          const link = document.createElement("a"); link.href = url; link.download = `probe-${part.id}-${z.m}.wav`; link.click();
          btn.textContent = "Probe gespeichert ✓"; setTimeout(() => URL.revokeObjectURL(url), 5000);
        }, 1000);
      };
    }
  }

  // ---------------------------------------------------------------- 4 Kopfhörer und Verzögerung
  function schritt4() {
    const b = show(4, `
      <p class="mc-big">Übst du mit Kopfhörern?</p>
      <p class="mc-muted">Ohne Kopfhörer hört das Mikrofon die Begleitung mit. Dann spielt der Trainer beim Aufnehmen nur Einzählen und Metronom.</p>
      <p class="mc-muted">Gleich danach wird die Verzögerung gemessen.</p>
      <div class="mc-row"><button class="mc-btn prim" data-a="kh">🎧 ja, mit Kopfhörern</button><button class="mc-btn prim" data-a="ls">🔈 nein, Lautsprecher</button></div>
      <p class="mc-muted">Instrument per Kabel angesteckt? Dann hört es die Klicks nicht – zupf stattdessen bei jedem Klick mit.</p>
      <div class="mc-row"><button class="mc-btn" data-a="kabel">🔌 nein, per Kabel</button></div>
      <div data-a="mess"></div>
      <div class="mc-row"><button class="mc-btn" data-a="zur">‹ zurück</button><span class="sp"></span><button class="mc-btn" data-a="skip">überspringen</button></div>`);
    b.querySelector("[data-a=zur]").onclick = () => schritt3();
    b.querySelector("[data-a=skip]").onclick = () => { einstellungen.speichern({ latency: standardVerzoegerung(mikro.ctx), latencyGemessen: false }); fertig(); };
    b.querySelector("[data-a=kh]").onclick = () => messen("kopfhoerer");
    b.querySelector("[data-a=ls]").onclick = () => messen("lautsprecher");
    b.querySelector("[data-a=kabel]").onclick = () => messen("kabel");
    const wegKnoepfe = () => b.querySelectorAll("[data-a=kh],[data-a=ls],[data-a=kabel]");
    function messen(weg) {
      const { name, kopfhoerer, mitspielen, tun, tunMitten } = WEGE[weg];
      einstellungen.speichern({ headphones: kopfhoerer });
      const box = b.querySelector("[data-a=mess]");
      const anweisung = !mitspielen ? "Bitte still sein – ich spiele acht Klicks und messe, wann das Mikrofon sie hört."
        : `${tun} bei jedem Klick mit – nach vier Klicks Einzählen geht's los.${kopfhoerer ? " Oder halte den Kopfhörer ans Mikrofon, das ist genauer." : ""}`;
      box.innerHTML = `<div class="mc-box warn" data-a="msg">${anweisung}</div>
        <div class="mc-level"><i></i></div><div class="mc-ping">${mitspielen ? "✓ gehört" : "🔊 Klick gehört"}</div>
        <div class="mc-dots">${"<b></b>".repeat(8)}</div>`;
      box.scrollIntoView?.({ block: "nearest" });   // auf kleinen Bildschirmen stehen Anweisung und Punkte sonst unter dem Rand
      wegKnoepfe().forEach((x) => { x.disabled = true; });
      synth.ensure();
      const ctx = synth.ctx, iv = KLICK.abstand, start = ctx.currentTime + 0.6, vor = mitspielen ? 4 : 0;
      const g = ctx.createGain(); g.gain.value = mitspielen ? 0.8 : 1; g.connect(synth.master);
      const klicks = [];
      for (let k = 0; k < vor + 8; k++) { const t = start + k * iv; synth.click(g, t, k >= vor && (k - vor) % 4 === 0 || k === 0); if (k >= vor) klicks.push(t); }
      const a = new Analysator({ sr: mikro.sr, range: null });
      a.setNoise(einstellungen.laden().noise || 0.002);
      const ons = [], dots = box.querySelectorAll(".mc-dots b"), bar = box.querySelector(".mc-level i"), ping = box.querySelector(".mc-ping");
      let pingBis = 0, lautest = 0;
      // Jeder erkannte Einsatz ist sofort zu sehen (Anzeige „gehört“), und der Punkt des Klicks leuchtet, sobald ein
      // Einsatz dazu passt – nicht erst am Ende.
      offBlock = mikro.onBlock((d, t) => {
        for (const f of a.feed(d, t)) if (f.onset) {
          ons.push(f.ot); pingBis = performance.now() + 300;
          klickZuordnung(klicks, ons, KLICK).forEach((x, i) => { if (x !== null) dots[i].classList.add("hit"); });
        }
      });
      loop(() => {
        const now = ctx.currentTime;
        klicks.forEach((t, i) => dots[i].classList.toggle("now", now >= t && now < t + iv));
        lautest = Math.max(lautest, mikro.level);
        bar.style.width = `${pct(mikro.level)}%`;
        bar.classList.toggle("on", mikro.level > a.hoerGate);
        ping.classList.toggle("an", performance.now() < pingBis);
      });
      setTimeout(() => {
        cleanup();
        // kopfhoerer heißt in erkennung.js die weitere Toleranz fürs Mitspielen
        const erg = verzoegerungMessen(klicks, ons, { kopfhoerer: mitspielen });
        const diffs = erg.diffs, msg = box.querySelector("[data-a=msg]");
        diag.klicks = diffs.length;
        P.schreibe("check", `Schritt 4 (${name}): ${erg.ok ? "gemessen" : `nicht angenommen (${erg.grund})`}, ` +
          `Abstände ${diffs.map((x) => Math.round(x * 1000)).join(", ") || "–"} ms, Einsätze ${ons.length}`);
        if (erg.ok) {
          const latency = erg.latency;
          einstellungen.speichern({ latency, latencyGemessen: true });
          msg.className = "mc-box ok";
          msg.textContent = `✓ Verzögerung gemessen: ${Math.round(latency * 1000)} ms – wird beim Bewerten abgezogen.`;
          const row = el(`<div class="mc-row"><button class="mc-btn" data-a="nochmal">↻ nochmal</button><span class="sp"></span><button class="mc-btn prim" data-a="weiter">weiter ›</button></div>`);
          row.querySelector("[data-a=nochmal]").onclick = () => messen(weg);
          row.querySelector("[data-a=weiter]").onclick = fertig; box.appendChild(row);
        } else {
          msg.className = "mc-box bad";
          const db = lautest ? `${Math.round(20 * Math.log10(lautest))} dBFS` : "nichts";
          if (erg.grund === "kurz") {
            msg.innerHTML = `<b>Das kann nicht stimmen.</b> Gemessen wären ${Math.round(erg.latency * 1000)} ms – bis ein Klick beim Mikrofon ankommt, vergeht immer etwas Zeit. ${mitspielen
              ? `${tun} mit dem Klick, nicht davor.`
              : "Still sein, während die Klicks spielen."}`;
          } else if (erg.grund === "verschoben") {
            msg.innerHTML = `<b>Die Messung passt nicht zu den Klicks.</b> Beim ersten Klick kam nichts, nach dem letzten noch etwas – ${mitspielen
              ? `${tunMitten} vom ersten Klick nach dem Einzählen an mit und hör mit dem letzten auf.`
              : "die Ausgabe braucht länger als eine Sekunde (etwa über einen entfernten Lautsprecher) oder etwas anderes war zu hören."}`;
          } else if (erg.grund === "ungleich") {
            msg.innerHTML = `<b>Zu ungleichmäßig.</b> Die Abstände zu den Klicks streuen zu weit, daraus lässt sich keine Verzögerung ablesen. ${mitspielen
              ? `${tun} gleichmäßig mit jedem Klick.`
              : "Still sein, während die Klicks spielen."}`;
          } else if (!ons.length) {
            const rat = weg === "kopfhoerer"
              ? "Näher ans Mikrofon klatschen oder spielen (oder den Kopfhörer ans Mikrofon halten). Schlägt die Pegelanzeige beim Klatschen nicht aus, filtert dein System oder Mikrofon Klatscher heraus – dann bei jedem Klick laut „Ta“ sagen, oder überspringen."
              : weg === "kabel"
                ? "Lautstärke am Instrument aufdrehen und prüfen, ob in Schritt 2 das richtige Gerät gewählt ist – oder überspringen."
                : "Lautsprecher lauter drehen und das Mikrofon näher an den Lautsprecher – oder überspringen.";
            msg.innerHTML = `<b>Nichts gehört</b> (lautester Pegel: ${db}). ${rat}`;
          } else {
            const ab = naechsterKlick(klicks, ons).slice(0, 8).map((x) => `${x > 0 ? "+" : ""}${Math.round(x * 1000)}`).join(", ");
            msg.innerHTML = `<b>Nur ${diffs.length} von 8 Klicks gehört</b> – ${ons.length} ${ons.length === 1 ? "Geräusch" : "Geräusche"} erkannt, aber nicht im Takt der Klicks. ${mitspielen ? `${tun} genau bei jedem Klick.` : "Lautsprecher lauter drehen."} Nochmal – oder überspringen.
              <div class="mc-muted">Abstand zum nächsten Klick (ms): ${ab}</div>`;
          }
          const row = el(`<div class="mc-row"><button class="mc-btn prim" data-a="nochmal">↻ nochmal</button></div>`);
          row.querySelector("[data-a=nochmal]").onclick = () => messen(weg); box.appendChild(row);
        }
        wegKnoepfe().forEach((x) => { x.disabled = false; });
      }, (start - ctx.currentTime + (vor + 8) * iv + 0.6) * 1000);
    }
  }

  // ---------------------------------------------------------------- Ende: Diagnose
  function fertig() {
    const e = einstellungen.laden();
    // Bis zum Ende gemacht und das Gerät dabei gesehen: die Messwerte gehören zum laufenden, ab jetzt ist es das gemerkte
    einstellungen.speichern({ geprueft: new Date().toISOString().slice(0, 10), ...(gesehen && mikro.offen ? { deviceId: mikro.deviceId, label: mikro.label } : {}) });
    const text = diagnoseZeile({ ua: navigator.userAgent, geraet: mikro.label, micRate: mikro.micRate, ausgabeRate: mikro.ctx.sampleRate,
      eigenerKontext: !!mikro.eigenerKontext, latenzS: e.latency ?? standardVerzoegerung(mikro.ctx), latenzGemessen: e.latencyGemessen,
      noise: e.noise, headphones: e.headphones, klicks: diag.klicks });
    const b = show(4, `
      <div class="mc-box ok"><b>Fertig – das Mikrofon ist eingerichtet.</b></div>
      <p class="mc-muted">Falls später etwas nicht passt, diese Zeile kopieren und schicken:</p>
      <div class="mc-diag">${text}</div>
      <div class="mc-row"><button class="mc-btn" data-a="copy">Kopieren</button><button class="mc-btn" data-a="prot">${KNOPF_TEXT}</button><span class="sp"></span><button class="mc-btn prim" data-a="ok">Fertig</button></div>`);
    sub.textContent = "eingerichtet";
    P.schreibe("check", `fertig: ${text}`);
    b.querySelector("[data-a=copy]").onclick = async (ev) => { try { await navigator.clipboard.writeText(text); ev.target.textContent = "kopiert ✓"; } catch { ev.target.textContent = "bitte markieren und kopieren"; } };
    knopfAnbinden(b.querySelector("[data-a=prot]"));
    b.querySelector("[data-a=ok]").onclick = () => dlg.close();
  }

  return new Promise((resolve) => {
    dlg.querySelector(".mc-x").onclick = () => dlg.close();
    dlg.addEventListener("close", () => { cleanup(); dlg.remove(); resolve(einstellungen.laden()); });
    dlg.showModal();
    if (start >= 4 && mikro.offen) schritt4(); else if (start >= 2 && mikro.offen) schritt2(); else schritt1();
  });
}
