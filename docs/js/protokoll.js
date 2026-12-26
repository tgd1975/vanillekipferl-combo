// Protokoll: schreibt mit, was auf der Seite und am Mikrofon geschieht (Seite sichtbar/versteckt, Mikrofon verloren,
// Wake Lock, Blockstatistik, Pegel- und Tonspur je Aufnahme …), damit sich am echten Gerät ohne Fachwissen zeigen lässt,
// was passiert. Der Besitzer kopiert es mit „Protokoll kopieren“ in den Chat. Es enthält nur Ereignisse, Zahlen,
// Gerätebezeichnung und Browserkennung – keine Abtastwerte, keine Aufnahme.
//
// Ein Ringpuffer aus Textzeilen (höchstens MAX_ZEILEN Zeilen und MAX_ZEICHEN Zeichen, das Älteste fällt hinaus), im
// localStorage (`vk.protokoll`), damit er ein Neuladen oder einen vom Handy weggeräumten Tab übersteht. Geschrieben wird
// gebündelt (alle SPEICHER_MS und bei pagehide/„versteckt“), nie je Audioblock. Speicher, Uhren und Zeitgeber sind austauschbar,
// damit alles ohne Browser testbar ist (tests/protokoll.test.mjs). Das Protokoll verändert nie das Verhalten der Seite.

export const SCHLUESSEL = "vk.protokoll";
export const MAX_ZEILEN = 600;
export const MAX_ZEICHEN = 40000;
export const MAX_ZEILE = 600;
export const SPEICHER_MS = 2000;
export const BEREICH_BREIT = 7;

const zwei = (n) => String(n).padStart(2, "0");
export const uhrzeit = (epochMs) => { const d = new Date(epochMs); return `${zwei(d.getHours())}:${zwei(d.getMinutes())}:${zwei(d.getSeconds())}`; };
export const seitenzeit = (ms) => `+${(Math.max(0, ms) / 1000).toFixed(3).padStart(7, "0")}`;

// Eine Zeile: „12:03:41 +083.412 mikro   verloren: …“
export function zeile(epochMs, ms, bereich, text) {
  return `${uhrzeit(epochMs)} ${seitenzeit(ms)} ${String(bereich).padEnd(BEREICH_BREIT)} ${String(text).replace(/\s*[\r\n]+\s*/g, " ")}`.slice(0, MAX_ZEILE);
}

// Die jüngsten Zeilen, die in die Grenzen passen
export function begrenze(zeilen) {
  let n = 0, zeichen = 0;
  for (let i = zeilen.length - 1; i >= 0 && n < MAX_ZEILEN; i--) {
    zeichen += zeilen[i].length + 1;
    if (zeichen > MAX_ZEICHEN) break;
    n++;
  }
  return n >= zeilen.length ? zeilen : zeilen.slice(zeilen.length - n);
}

const unref = (t) => { if (t && typeof t.unref === "function") t.unref(); return t; };
const standardZeitgeber = {
  set: (f, ms) => unref(setTimeout(f, ms)), clear: (t) => clearTimeout(t),
  wiederhole: (f, ms) => unref(setInterval(f, ms)), beende: (t) => clearInterval(t),
};

export class Protokoll {
  // speicher: { getItem, setItem } (Vorgabe: localStorage, erst beim Zugriff geholt); uhr: ms seit Seitenstart;
  // datum: Epoch-ms für die Uhrzeit; zeitgeber: { set, clear, wiederhole, beende }
  constructor({ speicher = null, uhr = null, datum = null, zeitgeber = null } = {}) {
    this._speicher = speicher;
    this._uhr = uhr || (() => (typeof performance !== "undefined" ? performance.now() : Date.now()));
    this._datum = datum || (() => Date.now());
    this._zeit = zeitgeber || standardZeitgeber;
    this.ausstehend = [];
    this._geplant = null;
    this._drosseln = new Map();
    this._angebunden = false;
  }

  get speicher() {
    if (this._speicher) return this._speicher;
    try { return globalThis.localStorage || null; } catch { return null; }
  }

  jetzt() { return this._uhr(); }

  // Wirft nie: das Protokoll darf nichts abbrechen (ein Eintrag, der sich nicht in Text wandeln lässt, geht verloren)
  schreibe(bereich, text) {
    try {
      this.ausstehend.push(zeile(this._datum(), this._uhr(), bereich, text));
      if (this.ausstehend.length > MAX_ZEILEN) this.ausstehend.splice(0, this.ausstehend.length - MAX_ZEILEN);
      if (!this._geplant) this._geplant = this._zeit.set(() => { this._geplant = null; this.speichern(); }, SPEICHER_MS);
    } catch { /* egal */ }
  }

  // Darf eine Zeile mit diesem Schlüssel jetzt geschrieben werden (höchstens eine je `ms`)? Merkt sich den Zeitpunkt.
  drossel(schluessel, ms) {
    const j = this._uhr(), l = this._drosseln.get(schluessel);
    if (l !== undefined && j - l < ms) return false;
    this._drosseln.set(schluessel, j);
    return true;
  }

  _lesen(s) {
    try {
      const o = JSON.parse(s.getItem(SCHLUESSEL));
      return o && Array.isArray(o.z) ? o.z.filter((x) => typeof x === "string") : [];
    } catch { return []; }   // leer, kaputt oder ein anderes Format: still verworfen
  }

  // Wartende Zeilen zu den gespeicherten hängen und schreiben (liest vorher neu: zwei Tabs überschreiben einander nicht)
  speichern() {
    try {
      if (this._geplant) { this._zeit.clear(this._geplant); this._geplant = null; }
      if (!this.ausstehend.length) return true;
      const s = this.speicher;
      if (!s) return false;
      const alle = begrenze(this._lesen(s).concat(this.ausstehend));
      for (const z of [alle, alle.slice(Math.floor(alle.length / 2))]) {   // voll? dann mit der halben Menge
        try { s.setItem(SCHLUESSEL, JSON.stringify({ v: 1, z })); this.ausstehend = []; return true; } catch { /* nächster Versuch */ }
      }
    } catch { /* egal */ }
    return false;
  }

  zeilen() {
    try {
      const s = this.speicher;
      return begrenze((s ? this._lesen(s) : []).concat(this.ausstehend));
    } catch { return [...this.ausstehend]; }
  }
  text() { return this.zeilen().join("\n"); }

  // Kopfzeile eines Seitenstarts
  start({ pfad = "", stempel = "", ua = "", fenster = "", zustand = "" } = {}) {
    this.schreibe("seite", `Seitenstart ${pfad} · Stempel ${stempel || "–"} · ${ua} · ${new Date(this._datum()).toISOString()} · Fenster ${fenster}${zustand ? ` · ${zustand}` : ""}`);
  }

  // Ereignisse der Seite: Sichtbarkeit, pagehide/pageshow, freeze/resume, Fenster-Fokus, Fehler, Geräteliste, Hauptthread-Takt.
  // Einmal je Seite aufrufen; win/doc/nav sind austauschbar.
  // Wirft nie.
  anbinden(opt = {}) {
    try { this._anbinden(opt); } catch { /* egal */ }
    return this;
  }
  _anbinden({ win = globalThis.window, doc = globalThis.document, nav = globalThis.navigator, stempel = "" } = {}) {
    if (this._angebunden || !win || !doc) return this;
    this._angebunden = true;
    const on = (ziel, art, fn) => { if (ziel && ziel.addEventListener) ziel.addEventListener(art, (e) => { try { return fn(e); } catch { /* egal */ } }); };
    const sicht = () => doc.visibilityState || "?";
    const loc = win.location || {};
    this.start({
      pfad: `${loc.pathname || ""}${loc.search ? loc.search.replace(/[?&]v=[0-9a-f]{8}/, "") : ""}`, stempel, ua: nav && nav.userAgent || "?",
      fenster: `${win.innerWidth}x${win.innerHeight}${win.devicePixelRatio ? ` (Pixel ${win.devicePixelRatio})` : ""}`, zustand: sicht(),
    });
    let takt = this._uhr();
    on(doc, "visibilitychange", () => {
      takt = this._uhr();
      this.schreibe("seite", `visibilitychange: ${sicht()}`);
      if (sicht() === "hidden") this.speichern();
    });
    on(win, "pagehide", (e) => { this.schreibe("seite", `pagehide (persisted ${!!(e && e.persisted)})`); this.speichern(); });
    on(win, "pageshow", (e) => this.schreibe("seite", `pageshow (persisted ${!!(e && e.persisted)}, ${sicht()})`));
    on(doc, "freeze", () => { this.schreibe("seite", "freeze (Seite eingefroren)"); this.speichern(); });
    on(doc, "resume", () => { takt = this._uhr(); this.schreibe("seite", "resume (Seite aufgetaut)"); });
    on(win, "focus", () => this.schreibe("seite", "Fenster focus"));
    on(win, "blur", () => this.schreibe("seite", "Fenster blur"));
    on(win, "error", (e) => this.schreibe("fehler", `${e && e.message || "Fehler"} (${e && e.filename || "?"}:${e && e.lineno || "?"}:${e && e.colno || "?"})`));
    on(win, "unhandledrejection", (e) => {
      const g = e && e.reason;
      this.schreibe("fehler", `unhandledrejection: ${g && g.name ? `${g.name}: ` : ""}${g && g.message || String(g)}`);
    });
    const md = nav && nav.mediaDevices;
    if (md) on(md, "devicechange", async () => {
      try {
        const alle = await md.enumerateDevices();
        const liste = (art) => { const l = alle.filter((d) => d.kind === art); return `${l.length}${l.length ? ` [${l.map((d) => d.label || "ohne Namen").join("; ")}]` : ""}`; };
        this.schreibe("seite", `devicechange: Eingänge ${liste("audioinput")}, Ausgänge ${liste("audiooutput")}`);
      } catch (e) { this.schreibe("seite", `devicechange: Liste nicht lesbar (${e && e.name})`); }
    });
    // Hauptthread: kommt der Takt mehr als 700 ms zu spät, stand er; nicht im Hintergrund, höchstens eine Zeile je Sekunde
    this._zeit.wiederhole(() => {
      try {
        const j = this._uhr(), luecke = j - takt;
        takt = j;
        if (sicht() === "hidden") return;
        if (luecke - 250 > 700 && this.drossel("hauptthread", 1000)) this.schreibe("haupt", `Hauptthread stand ${Math.round(luecke)} ms`);
      } catch { /* egal */ }
    }, 250);
    return this;
  }
}

// Das eine Protokoll der Seite; unter einem Symbol an globalThis, damit alle Module (auch mit verschiedenem ?v=) dasselbe sehen
export const protokoll = globalThis[Symbol.for("vk.protokoll")] || (globalThis[Symbol.for("vk.protokoll")] = new Protokoll());

// Versionsstempel der Seite aus der Adresse dieses Moduls („?v=3efe1c93“)
export const seitenStempel = () => { try { return (new URL(import.meta.url).search.match(/v=([0-9a-f]{8})/) || [, ""])[1]; } catch { return ""; } };

// ------------------------------------------------------------------ Blockstatistik
// Zählt je Audioblock nur ein paar Zahlen (kein Speicher, kein Zugriff aufs localStorage); die Sammelzeile alle 10 s.
export const SPRUNG_S = 0.005;      // so viel Lücke in der Abtastwert-Nummer zwischen zwei Blöcken gilt als Sprung (fehlende Werte)
export const LUECKE_MS = 500;       // ab so viel Abstand zwischen zwei Blöcken am Hauptthread sofort eine Zeile
export const SAMMEL_MS = 10000;

export const dB = (x) => (x > 0 ? `${(20 * Math.log10(x)).toFixed(1)} dBFS` : "–∞ dBFS");
const rund = (x) => Math.round(x);
const vz = (x) => `${x >= 0 ? "+" : "−"}${Math.abs(Math.round(x * 10) / 10)}`;

export class Blockstatistik {
  constructor() { this.reset(true); }

  // neuer Strom (open): Fenster und Blockfolge von vorn; mit `alles` auch die Basiswerte der Uhren
  reset(alles = false) {
    this.fenster();
    this.letzterZeit = 0; this.naechsteT = null;
    if (alles) { this.uhrBasis = null; this.uhrLetzt = null; this.abgleichBasis = null; }
  }
  fenster() { this.n = 0; this.maxLuecke = 0; this.spruenge = 0; this.sprungMs = 0; this.still = 0; this.maxPeak = 0; this.summeRms = 0; this.leer = 0; }

  // Ein Block: jetzt = performance.now(), t0 = Zeit des ersten Werts (s, Uhr des Kontexts), n Werte, sr Abtastrate,
  // p Spitze, r RMS, still = digitale Stille. Liefert den Abstand zum vorigen Block in ms (0 beim ersten).
  block(jetzt, t0, n, sr, p, r, still) {
    let luecke = 0;
    if (this.letzterZeit) { luecke = jetzt - this.letzterZeit; if (luecke > this.maxLuecke) this.maxLuecke = luecke; }
    this.letzterZeit = jetzt;
    if (this.naechsteT !== null) { const d = t0 - this.naechsteT; if (d > SPRUNG_S) { this.spruenge++; this.sprungMs += d * 1000; } }
    this.naechsteT = t0 + n / sr;
    this.n++; if (p > this.maxPeak) this.maxPeak = p;
    this.summeRms += r; if (still) this.still++;
    return luecke;
  }

  // Sammelzeile des letzten Fensters (und neues Fenster). extra: Zusatz für die Uhren.
  zeileUndNeu(jetzt, extra = "") {
    const seit = this.letzterZeit ? `${rund(jetzt - this.letzterZeit)} ms` : "nie";
    const t = this.n
      ? `Blöcke ${this.n}, größte Lücke ${rund(this.maxLuecke)} ms, Sprünge ${this.spruenge} (${rund(this.sprungMs)} ms fehlen), digital still ${rund(this.still / this.n * 100)} %, ` +
        `Spitze ${dB(this.maxPeak)}, Ø RMS ${dB(this.summeRms / this.n)}`
      : "Blöcke 0";
    const z = `${t}, leere Worklet-Schritte ${this.leer}, letzter Block vor ${seit}${extra ? `; ${extra}` : ""}`;
    this.fenster();
    return z;
  }

  // Audio-Uhr gegen Wanduhr: audioMs = ctx.currentTime * 1000, wandMs = performance.now(). Rückstand > 0 = Audio-Uhr bleibt zurück.
  uhrText(audioMs, wandMs) {
    const abstand = audioMs - wandMs;
    if (this.uhrBasis === null) { this.uhrBasis = abstand; this.uhrLetzt = abstand; }
    const gesamt = this.uhrBasis - abstand, fenster = this.uhrLetzt - abstand;
    this.uhrLetzt = abstand;
    return `Audio-Uhr Rückstand ${vz(gesamt)} ms seit Beginn (${vz(fenster)} ms in 10 s)`;
  }

  // Uhrabgleich des eigenen Mikrofon-Kontexts: Median-Abstand (s), Veränderung seit dem Beginn, Streuung der Einzelwerte
  abgleichText(median, werte) {
    const ms = median * 1000;
    const basis = this.abgleichBasis === null ? "Basis noch offen" : `Δ ${vz(ms - this.abgleichBasis * 1000)} ms seit Beginn`;
    const streu = werte.length > 1 ? (Math.max(...werte) - Math.min(...werte)) * 1000 : 0;
    return `Uhrabgleich Median ${vz(ms)} ms (${basis}, Streuung ${Math.round(streu * 10) / 10} ms über ${werte.length} Werte)`;
  }
}

// ------------------------------------------------------------------ Aufnahme auswerten (reine Funktionen)
// Aus den Messpunkten des Analysators ({t, tl, rms, m, …}) und den Urteilen von bewerte(): wo, warum fehlt ein Ton –
// digitale Stille, Pegel unter der Schwelle, Pegel da aber keine Tonhöhe, oder keine Blöcke/Messpunkte?

export const STILL_RMS = 1e-6;   // darunter ist ein Messpunkt digital still
const med = (a) => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y), i = b.length >> 1; return b.length % 2 ? b[i] : (b[i - 1] + b[i]) / 2; };
// Die Schwelle der Tonhöhensuche des Analysators aus seiner Rauschschätzung (wie `Analysator.tonGate`: knapp über dem
// Grundrauschen). Mit ihr rechnen „unter der Schwelle“, die Tonspur und die „fehlt“-Zeilen – sie entscheidet, ob überhaupt
// nach einem Ton gesucht wird.
export const tonGateAusNoise = (noise) => Math.max(noise * 1.6, 0.0005);
// Die Schwelle zur Zeit t (Sekunden der Audio-Uhr) aus dem Verlauf der einmal je Sekunde festgehaltenen Proben [{ t, noise }]:
// der zeitlich nächste Wert (bei Gleichstand der frühere). Ohne Verlauf: null.
export function schwelleBei(verlauf, t) {
  if (!verlauf.length) return null;
  let lo = 0, hi = verlauf.length - 1;   // der Verlauf ist nach t sortiert: erstes Element mit p.t >= t suchen
  while (lo < hi) { const mid = (lo + hi) >> 1; if (verlauf[mid].t < t) lo = mid + 1; else hi = mid; }
  const nach = verlauf[lo], vor = lo > 0 ? verlauf[lo - 1] : null;
  const best = nach.t >= t && vor && t - vor.t <= nach.t - t ? vor : nach;   // nach.t < t: alle früher, der letzte ist der nächste
  return tonGateAusNoise(best.noise);
}
// gate darf eine Zahl oder eine Funktion (Messpunkt -> Schwelle zu dessen Zeit) sein
const gateFn = (g) => (typeof g === "function" ? g : () => g);
const prozent = (a, n) => (n ? `${Math.round(a / n * 100)} %` : "–");

// Messpunkte insgesamt: Anzahl, Anteil mit Tonhöhe, unter der Schwelle, digital still, RMS-Median und -Maximum
export function messpunktStatistik(frames, gate) {
  const n = frames.length, gf = gateFn(gate), schwellen = [];
  let mitTon = 0, unter = 0, still = 0, max = 0;
  for (const f of frames) {
    const g = gf(f); schwellen.push(g);
    if (f.m !== null && f.m !== undefined) mitTon++;
    if (f.rms < g) unter++;
    if (f.rms < STILL_RMS) still++;
    if (f.rms > max) max = f.rms;
  }
  const m = med(frames.map((f) => f.rms));
  const sw = typeof gate === "function" ? `Schwelle zum jeweiligen Zeitpunkt: Median ${dB(med(schwellen))}, ${dB(Math.min(...schwellen))} bis ${dB(Math.max(...schwellen))}` : `Schwelle ${dB(gate)}`;
  return { n, mitTon, unter, still, rmsMedian: m, rmsMax: n ? max : null,
    text: n ? `Messpunkte ${n}: mit Tonhöhe ${prozent(mitTon, n)}, unter der Schwelle ${prozent(unter, n)} (${sw}), digital still ${prozent(still, n)}, RMS-Median ${dB(m)}, RMS-Maximum ${dB(max)}` : "Messpunkte 0" };
}

// Rohblöcke {t, d}: Zahl, Abtastwerte, Zeit des ersten, Lücken (aus Blockzeit t und Länge; kleiner als 5 ms zählt nicht)
export function rohStatistik(roh, sr) {
  let samples = 0, luecken = 0, summeMs = 0, maxMs = 0;
  for (let i = 0; i < roh.length; i++) {
    samples += roh[i].d.length;
    if (i) { const g = (roh[i].t - (roh[i - 1].t + roh[i - 1].d.length / sr)) * 1000; if (g > 5) { luecken++; summeMs += g; if (g > maxMs) maxMs = g; } }
  }
  return { bloecke: roh.length, samples, erster: roh.length ? roh[0].t : null, luecken, lueckenMs: summeMs, maxMs };
}

// Eine Zeile am Ende jedes Laufs im Viewer, fürs Stottern: Verzögerungen und Abtastrate des Ausgangs, die höchste Zahl
// gleichzeitig klingender Töne (angelegt, schon begonnen, noch nicht ausgeklungen – nicht die bis zu 2 s im Voraus angelegten), lange Bilder der Anzeige (Lücke über LANGES_BILD_MS zwischen zwei Bildern) und – wo der
// Browser es kennt (AudioContext.playbackStats, Sekunden) – die Unterläufe der Audio-Ausgabe seit dem Start des Laufs.
// `L` trägt die Zähler von wiedergabe.js, `ctx` ist der AudioContext (oder etwas mit denselben Feldern), `stand0` der
// Stand der Unterläufe beim Start (ausgabeStand).
export function wiedergabeZeile(L, ctx, stand0 = null) {
  const ms = (x) => (typeof x === "number" && Number.isFinite(x) ? `${Math.round(x * 1000)} ms` : "–");
  const t = [`Ausgabe base ${ms(ctx && ctx.baseLatency)}, output ${ms(ctx && ctx.outputLatency)}, Abtastrate ${ctx && ctx.sampleRate ? `${ctx.sampleRate} Hz` : "–"}`,
    `Töne gleichzeitig klingend höchstens ${L.spitze || 0} (angelegt ${L.angelegt || 0}, stumm nicht angelegt ${L.uebersprungen || 0})`,
    `lange Bilder (über 50 ms) ${L.langeBilder || 0} von ${L.bilder || 0}${L.langeBilder ? `, größte Lücke ${Math.round(L.groessteLuecke)} ms` : ""}`];
  const s = ctx && ctx.playbackStats;
  if (stand0 && s && typeof s.underrunEvents === "number") {
    const n = s.underrunEvents - stand0.ereignisse, d = (+s.underrunDuration || 0) - stand0.dauer;
    t.push(`Unterläufe ${Math.max(0, n)} (zusammen ${Math.round(Math.max(0, d) * 1000)} ms)`);
  }
  return `Wiedergabe: ${t.join(", ")}`;
}

// Je Urteil, wie viele Noten
export function urteilSumme(noten) {
  const s = { ok: 0, frueh: 0, spaet: 0, knapp: 0, falsch: 0, fehlt: 0, ohne: 0 };
  for (const r of noten) if (r.urteil in s) s[r.urteil]++;
  return { ...s, text: `Urteile: ok ${s.ok}, früh ${s.frueh}, spät ${s.spaet}, knapp ${s.knapp}, falsch ${s.falsch}, fehlt ${s.fehlt}, ohne Einsatz ${s.ohne}` };
}

// Die Pausen einer Aufnahme (bewerte(): pausen); opt: takt(songzeit) -> Text
export function pausenZeile(pausen, takt = (t) => `t=${t.toFixed(2)}`) {
  if (!pausen.length) return "Pausen: keine im Bereich";
  const s = { ok: 0, bad: 0, offen: 0 };
  for (const p of pausen) s[p.stufe || "offen"]++;
  const wo = pausen.filter((p) => p.stufe !== "ok").map((p) => `${takt(p.von)} ${p.stufe ? "zu hören" : `nicht gewertet (${p.grund})`}`);
  return `Pausen: still ${s.ok}, zu hören ${s.bad}, nicht gewertet ${s.offen}${wo.length ? ` – ${wo.slice(0, 20).join(", ")}` : ""}`;
}

// Gemessener Versatz der Einsätze (bewerte(): versatz, verschoben in Sekunden)
export function versatzZeile(versatz, verschoben = 0) {
  const ms = (x) => `${x > 0 ? "+" : ""}${Math.round(x * 1000)} ms`;
  if (!versatz || versatz.median === null) return "Versatz: nicht messbar (kein Einsatz zu einem richtigen Ton)";
  return `Versatz: Median ${ms(versatz.median)}, Streuung ${Math.round(versatz.streuung * 1000)} ms, ${versatz.n} Einsätze, ` +
    `gleichmäßig ${versatz.gleichmaessig ? "ja" : "nein"}${verschoben ? `, Zuordnung um ${ms(verschoben)} verschoben` : ""}`;
}

// Eine Zeile je Note mit Urteil „fehlt“ (höchstens `max`, danach „… und n weitere“).
// opt: zuSong(sec) -> Song-Zeit, spw (s je ganzer Note), gate, takt(songzeit) -> Text, name(midi) -> Text
export function fehltZeilen(noten, frames, { zuSong, spw, gate, takt = (t) => `t=${t.toFixed(2)}`, name = (m) => String(m), max = 40 }) {
  const out = [], fehlend = noten.filter((r) => r.urteil === "fehlt"), gf = gateFn(gate);
  const st = frames.map((f) => zuSong(f.t));
  fehlend.forEach((r, i) => {
    if (i >= max) return;
    const n = r.n, settle = Math.min(0.1 / spw, n.d / 4), a = n.t + settle, b = n.t + n.d;
    const im = frames.filter((f, k) => st[k] >= a && st[k] < b);
    const mitTon = im.filter((f) => f.m !== null && f.m !== undefined).length, unter = im.filter((f) => f.rms < gf(f)).length, still = im.filter((f) => f.rms < STILL_RMS).length;
    let befund;
    if (!im.length) befund = "keine Messpunkte (keine Blöcke?)";
    else if (still / im.length > 0.7) befund = "digital still";
    else if (unter / im.length > 0.7) befund = "Pegel unter der Schwelle";
    else if (!mitTon) befund = "Pegel da, keine Tonhöhe gefunden";
    else befund = "zu wenig Messpunkte mit Tonhöhe";
    const m = med(im.map((f) => f.rms)), sw = med(im.map((f) => gf(f)));
    out.push(`fehlt ${takt(n.t)} ${n.m !== undefined ? name(n.m) : "?"}: ${(n.d * spw).toFixed(2)} s, Messpunkte ${im.length}, mit Tonhöhe ${mitTon}, unter der Schwelle ${unter}, digital still ${still}, ` +
      `RMS-Median ${im.length ? dB(m) : "–"} (Schwelle während der Note ${im.length ? dB(sw) : "–"}) → ${befund}`);
  });
  if (fehlend.length > max) out.push(`… und ${fehlend.length - max} weitere fehlende Noten`);
  return out;
}

export const SPUR_LEGENDE = "Spur-Legende (ein Zeichen = 100 ms): Pegel a = unter −75 dBFS … z = ab −3 dBFS in 3-dB-Schritten, _ = digital still; " +
  "Ton # = mindestens die Hälfte der Messpunkte mit Tonhöhe, + = einige, - = keiner aber Pegel über der Schwelle, . = alle unter der Schwelle (Schwelle = die der Tonhöhensuche, tonGate), Leerzeichen = kein Messpunkt; " +
  "Soll | = Notenbeginn, = = Note klingt, Leerzeichen = Pause";

export function pegelBuchstabe(rms) {
  if (rms < STILL_RMS) return "_";
  const db = 20 * Math.log10(rms);
  return String.fromCharCode(97 + Math.max(0, Math.min(25, Math.floor((db + 75) / 3) + 1)));
}

// Pegel-, Ton- und Sollspur als Textzeilen (je Zeile `proZeile` Zeichen = 10 s, jede mit Takt und Sekunde des Beginns).
// opt: zuSong, takt(songzeit) -> Text, gate, zelle (s), proZeile, maxZeilen
export function spurZeilen(frames, noten, { zuSong, takt = (t) => `t=${t.toFixed(2)}`, gate, zelle = 0.1, proZeile = 100, maxBloecke = 20 }) {
  const gf = gateFn(gate);
  if (!frames.length) return ["Spuren: keine Messpunkte"];
  const t0 = Math.min(...frames.map((f) => f.t)), tEnde = Math.max(...frames.map((f) => f.t));
  const nZellen = Math.floor((tEnde - t0) / zelle) + 1;
  const rmsMax = new Array(nZellen).fill(-1), anzahl = new Array(nZellen).fill(0), mitTon = new Array(nZellen).fill(0), ueber = new Array(nZellen).fill(0);
  for (const f of frames) {
    const i = Math.min(nZellen - 1, Math.floor((f.t - t0) / zelle));
    anzahl[i]++; if (f.rms > rmsMax[i]) rmsMax[i] = f.rms;
    if (f.m !== null && f.m !== undefined) mitTon[i]++;
    if (f.rms >= gf(f)) ueber[i]++;
  }
  let pegel = "", ton = "", soll = "";
  const ns = noten.map((n) => n.n || n);
  for (let i = 0; i < nZellen; i++) {
    pegel += anzahl[i] ? pegelBuchstabe(rmsMax[i]) : " ";
    ton += !anzahl[i] ? " " : mitTon[i] * 2 >= anzahl[i] ? "#" : mitTon[i] ? "+" : ueber[i] ? "-" : ".";
    const a = zuSong(t0 + i * zelle), b = zuSong(t0 + (i + 1) * zelle);
    soll += ns.some((n) => n.t >= a && n.t < b) ? "|" : ns.some((n) => n.t < b && n.t + n.d > a) ? "=" : " ";
  }
  const out = [], bloecke = Math.ceil(nZellen / proZeile);
  for (let k = 0; k < Math.min(bloecke, maxBloecke); k++) {
    const von = k * proZeile, bis = von + proZeile;
    const kopf = `[${takt(zuSong(t0 + von * zelle))}, ${(von * zelle).toFixed(1)} s]`.padEnd(22);
    out.push(`${kopf} Pegel ${pegel.slice(von, bis)}`, `${"".padEnd(22)} Ton   ${ton.slice(von, bis)}`, `${"".padEnd(22)} Soll  ${soll.slice(von, bis)}`);
  }
  if (bloecke > maxBloecke) out.push(`… Spuren gekürzt, ${bloecke - maxBloecke} weitere Zeilen zu 10 s`);
  return out;
}

// Schwellenspur: die Rauschschätzung (noise) und die daraus folgende Schwelle der Tonhöhensuche (tonGate) des Analysators, einmal je
// Sekunde festgehalten (proben: [{ noise, tonGate }]), in derselben Buchstaben-Skala wie die Pegelspur – steigt sie bei durchgehendem Klang über die Stimme?
export function schwellenZeilen(proben, { proZeile = 100, maxBloecke = 20 } = {}) {
  if (!proben.length) return ["Schwellenspur: keine Proben"];
  const r = proben.map((x) => x.noise), g = proben.map((x) => x.tonGate);
  const kleinGross = (a) => `${dB(Math.min(...a))} / ${dB(Math.max(...a))}`;
  const out = [`Schwellenspur (ein Zeichen = 1 s, Buchstaben wie der Pegel): Rauschschätzung noise Anfang ${dB(r[0])}, kleinster/größter ${kleinGross(r)}, Ende ${dB(r.at(-1))}; ` +
    `Schwelle tonGate Anfang ${dB(g[0])}, kleinster/größter ${kleinGross(g)}, Ende ${dB(g.at(-1))}`];
  const rs = r.map(pegelBuchstabe).join(""), gs = g.map(pegelBuchstabe).join(""), bloecke = Math.ceil(proben.length / proZeile);
  for (let k = 0; k < Math.min(bloecke, maxBloecke); k++) {
    const von = k * proZeile, kopf = `[${von} s]`.padEnd(22);
    out.push(`${kopf} Rauschen ${rs.slice(von, von + proZeile)}`, `${"".padEnd(22)} Schwelle ${gs.slice(von, von + proZeile)}`);
  }
  if (bloecke > maxBloecke) out.push(`… Schwellenspur gekürzt, ${bloecke - maxBloecke} weitere Zeilen zu 100 s`);
  return out;
}

// ------------------------------------------------------------------ Knopf „Protokoll kopieren“
// Kopiert das ganze Protokoll in die Zwischenablage; ohne Erlaubnis dafür steht es in einem Textfeld, fertig markiert.
export async function kopieren(p = protokoll, nav = globalThis.navigator) {
  p.speichern();
  const text = p.text(), zeilen = text ? text.split("\n").length : 0;
  try { await nav.clipboard.writeText(text); return { ok: true, text, zeilen }; } catch { return { ok: false, text, zeilen }; }
}

export const KNOPF_TEXT = "Protokoll kopieren";

// Hängt das Kopieren an einen vorhandenen Knopf; das Textfeld (falls nötig) kommt hinter den Knopf. Stößt nichts anderes an.
export function knopfAnbinden(knopf, p = protokoll, doc = globalThis.document, nav = globalThis.navigator) {
  const text0 = knopf.textContent;
  let feld = null, zurueck = null;
  knopf.addEventListener("click", async () => {
    const r = await kopieren(p, nav);
    if (zurueck) clearTimeout(zurueck);
    if (r.ok) {
      knopf.textContent = `kopiert ✓ (${r.zeilen} Zeilen)`;
      if (feld) { feld.remove(); feld = null; }
    } else {
      knopf.textContent = text0;
      if (!feld) {
        feld = doc.createElement("div"); feld.style.cssText = "flex:1 0 100%";
        const satz = doc.createElement("p"); satz.textContent = "bitte markieren und kopieren"; satz.style.cssText = "margin:6px 0 4px;font-size:.85rem";
        const ta = doc.createElement("textarea"); ta.readOnly = true; ta.rows = 8; ta.setAttribute("aria-label", "Protokoll");
        ta.style.cssText = "box-sizing:border-box;width:100%;font:.72rem/1.35 ui-monospace,monospace;color:inherit;background:transparent;border:1px solid;border-radius:8px;padding:6px";
        feld.append(satz, ta);
        knopf.insertAdjacentElement("afterend", feld);
      }
      const ta = feld.querySelector("textarea"); ta.value = r.text; ta.focus(); ta.select();
    }
    zurueck = setTimeout(() => { knopf.textContent = text0; }, 6000);
  });
  return knopf;
}
