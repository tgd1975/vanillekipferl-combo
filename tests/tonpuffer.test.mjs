// Größerer Tonpuffer nach Aussetzern (docs/js/tonpuffer.js, konzept/erledigt/auslastung.md, Stufe 3): die Regel, die
// eingerechnete Verzögerung, das Umstellen auf einen neuen AudioContext (nachgestellt) samt Mikrofon.
import { test } from "node:test";
import assert from "node:assert/strict";
import { umgebung } from "./mikro-attrappe.mjs";
import { Tonpuffer, pufferRegel, anfang, zusatzLatenz, PUFFER } from "../docs/js/tonpuffer.js";
import { Mikro, standardVerzoegerung } from "../docs/js/mikro.js";
import { Analysator, rangeFor } from "../docs/js/erkennung.js";
import { bewerte } from "../docs/js/bewertung.js";
import { render } from "./klang.mjs";

const lauf = (aussetzer, gross, sek = 10) => ({ aussetzer, gross, sek });
const durchgaenge = (stand, n, l) => { for (let i = 0; i < n; i++) stand = pufferRegel(stand, l); return stand; };

test("Regel: nach Aussetzern bekommt der nächste den größeren Puffer, eine einzelne Spitze stellt nicht dauerhaft um", () => {
  let s = anfang();
  assert.equal(pufferRegel(s, lauf(0, false)).gross, false);
  s = pufferRegel(s, lauf(1, false));
  assert.equal(s.gross, true);
  s = durchgaenge(s, PUFFER.ruhig - 1, lauf(0, true));
  assert.equal(s.gross, true, "noch nicht genug ruhige");
  assert.equal(pufferRegel(s, lauf(0, true)).gross, false);
});

test("Regel: Aussetzer auch mit dem großen Puffer zählen die ruhigen von vorn", () => {
  let s = pufferRegel(anfang(), lauf(3, false));
  s = durchgaenge(s, PUFFER.ruhig - 1, lauf(0, true));
  s = pufferRegel(s, lauf(2, true));
  s = durchgaenge(s, PUFFER.ruhig - 1, lauf(0, true));
  assert.equal(s.gross, true);
});

test("Regel: kein Hin und Her – jeder Rückfall braucht doppelt so viele ruhige, höchstens zwölf", () => {
  let s = anfang();
  const gebraucht = [];
  for (let k = 0; k < 4; k++) {
    s = pufferRegel(s, lauf(1, false));
    let n = 0;
    while (s.gross) { s = pufferRegel(s, lauf(0, true)); n++; }
    gebraucht.push(n);
  }
  assert.deepEqual(gebraucht, [3, 6, 12, 12]);
  // bleibt es auch ohne den großen lange ruhig, ist die Vorgeschichte vergessen
  s = durchgaenge(s, s.noetig, lauf(0, false));
  assert.deepEqual(s, anfang());
});

test("Regel: ein kurz abgebrochener Durchgang und einer, der noch mit dem alten Puffer lief, zählen nicht als ruhig", () => {
  const s = pufferRegel(anfang(), lauf(1, false));
  assert.deepEqual(pufferRegel(s, lauf(0, true, 1)), s);
  assert.deepEqual(pufferRegel(s, lauf(0, false)), s);
  assert.equal(pufferRegel(anfang(), lauf(1, false, 1)).gross, true, "Aussetzer zählen auch in einem kurzen");
});

test("Regel: ohne Zähler (Firefox) ändert sich nichts", () => {
  assert.deepEqual(durchgaenge(anfang(), 5, lauf(null, false)), anfang());
});

test("Zusatz: Unterschied der Ausgabe-Verzögerung im Median, nie negativ, ohne Proben nichts", () => {
  assert.ok(Math.abs(zusatzLatenz([0.36, 0.48, 0.41], [0.04, 0.05, 0.044]) - (0.41 - 0.044)) < 1e-12);
  assert.equal(zusatzLatenz([0.02], [0.05]), 0);
  assert.equal(zusatzLatenz([], [0.05]), 0);
});

// ------------------------------------------------------------------ Umstellen, nachgestellt
const AUSGABE = { interactive: { baseLatency: 0.011, outputLatency: 0.03 }, [PUFFER.gross]: { baseLatency: 0.1, outputLatency: 0.31 } };
const REGELN_KURZ = { ...PUFFER, einschwingen: 30, takt: 5, ausklang: 0 };
function klang({ laeuft = true } = {}) {
  const kontexte = [];
  const synth = {
    bauen({ latencyHint: hint }, laut = 0.9) {
      const ctx = { ...AUSGABE[hint], hint, state: laeuft || !kontexte.length ? "running" : "suspended", currentTime: 5, zu: false,
        playbackStats: { underrunEvents: 0, underrunDuration: 0 },
        resume: async () => {}, close: async () => { ctx.zu = true; } };
      kontexte.push(ctx);
      return { ctx, master: { gain: { value: laut } }, noise: {} };
    },
    nimm(t) { Object.assign(synth, t); },
  };
  synth.nimm(synth.bauen({ latencyHint: "interactive" }));
  return { synth, kontexte };
}
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
// ein Durchgang von `sek` Sekunden (die Uhr ist nachgestellt) mit `aussetzer` Unterläufen
async function durchgang(p, uhr, aussetzer, sek = 10) {
  const ton = p.beginne();
  await warte(20);
  uhr.t += sek * 1000;
  p.synth.ctx.playbackStats.underrunEvents += aussetzer;
  p.ende(ton);
  return ton;
}
// `t`: endet der Test mittendrin (rot), bleibt keine Uhr eines Durchgangs übrig – sonst endete die Datei nicht
function puffer(t, opt) {
  const uhr = { t: 0 }, zeilen = [], k = klang(opt);
  const p = new Tonpuffer(k.synth, { regeln: REGELN_KURZ, jetzt: () => (uhr.t += 1), log: (z) => zeilen.push(z) });
  t.after(() => p._stopp());
  return { p, uhr, zeilen, ...k };
}

test("Umstellen: erst zwischen zwei Durchgängen, mit derselben Lautstärke, der alte Kontext geht zu; Protokoll", async (t) => {
  const { p, uhr, zeilen, synth, kontexte } = puffer(t);
  assert.equal(await p.angleichen(null), false);
  synth.master.gain.value = 0.5;
  await durchgang(p, uhr, 2);
  assert.equal(p.gross, false, "das Ende allein stellt noch nichts um");
  assert.equal(p.faellig(), true);
  assert.equal(await p.angleichen(null), true);
  assert.equal(synth.ctx.hint, PUFFER.gross);
  assert.equal(synth.master.gain.value, 0.5);
  assert.equal(p.faellig(), false);
  for (let i = 0; i < 3; i++) await durchgang(p, uhr, 0);
  assert.equal(p.faellig(), true);
  assert.equal(await p.angleichen(null), true);
  assert.equal(synth.ctx.hint, "interactive");
  await warte(1100);
  assert.deepEqual(kontexte.map((c) => c.zu), [true, true, false]);
  assert.match(zeilen.join("\n"), /2 Aussetzer[\s\S]*jetzt größer[\s\S]*3 ruhige[\s\S]*jetzt normal/);
});

test("Umstellen: ohne Aussetzer passiert nichts", async (t) => {
  const { p, uhr, zeilen, kontexte } = puffer(t);
  for (let i = 0; i < 5; i++) await durchgang(p, uhr, 0);
  assert.equal(p.faellig(), false);
  assert.equal(await p.angleichen(null), false);
  assert.equal(kontexte.length, 1);
  assert.deepEqual(zeilen, []);
});

test("Umstellen: der laufende Durchgang zählt schon für die Frage, ob einer fällig ist", async (t) => {
  const { p, synth } = puffer(t);
  const ton = p.beginne();
  synth.ctx.playbackStats.underrunEvents = 1;
  assert.equal(p.faellig(ton), true);
  assert.equal(p.faellig(), false);
  p.ende(ton);
});

test("Umstellen: läuft der neue Kontext nicht oder zieht das Mikrofon nicht mit, bleibt alles", async (t) => {
  for (const [opt, mikro] of [[{ laeuft: false }, null], [{}, { umziehen: async () => false }]]) {
    const { p, uhr, synth, kontexte, zeilen } = puffer(t, opt);
    await durchgang(p, uhr, 1);
    const alt = synth.ctx;
    assert.equal(await p.angleichen(mikro), false);
    assert.equal(synth.ctx, alt);
    assert.equal(p.gross, false);
    assert.equal(kontexte.at(-1).zu, true);
    assert.match(zeilen.at(-1), /bleibt, wie er ist/);
  }
});

test("Mikrofon zieht mit seinem Strom um: kein neues getUserMedia, Blöcke kommen aus dem neuen Kontext", async (t) => {
  const neu = umgebung().ctx, u = umgebung();   // die zuletzt angelegte Umgebung stellt getUserMedia
  const m = new Mikro(u.ctx);
  t.after(() => m.close());
  await m.open(null, { merken: false });
  const zeiten = [];
  m.onBlock((d, t) => zeiten.push(t));
  assert.equal(await m.umziehen(neu), true);
  assert.equal(u.aufrufe.length, 1, "nur das Öffnen selbst");
  assert.equal(u.tracks[0].readyState, "live");
  assert.equal(m.ctx, neu);
  assert.equal(m.offen, true);
  m.node.onaudioprocess({ inputBuffer: { getChannelData: () => new Float32Array(2048).fill(0.1) }, playbackTime: 2 });
  assert.equal(zeiten.length, 1);
  m.close();
});

test("Mikrofon: nimmt der Browser den Strom im neuen Kontext nicht, bleibt es beim alten", async (t) => {
  const u = umgebung(), m = new Mikro(u.ctx);
  t.after(() => m.close());
  await m.open(null, { merken: false });
  const node = m.node, schlecht = { ...u.ctx, createMediaStreamSource: () => { throw new Error("Abtastrate"); } };
  assert.equal(await m.umziehen(schlecht), false);
  assert.equal(m.ctx, u.ctx);
  assert.equal(m.node, node);
  m.close();
});

// ------------------------------------------------------------------ gleiche Urteile bei kleinem und großem Puffer
const SR = 48000, BLOCK = 1024, SPW = 2.4, T0 = 1;   // Sekunden je ganzer Note, Beginn des Stücks auf der Audio-Uhr
const PART = { id: "g", kind: "fretted", role: "melodie", strings: [{ n: 1, name: "e", m: 64 }, { n: 6, name: "E", m: 40 }],
  notes: [64, 67, 69, 71, 72, 71, 69, 67].map((m, i) => ({ t: i / 4, d: 1 / 4, m, s: 1, f: 0 })) };
// richtig, zu spät, zu früh, falsch und ausgelassen – damit sich die Urteile unterscheiden
const SPIEL = [0, 0, 0.3, -0.2, 0, 0.16, 0, null].flatMap((daneben, i) => (daneben === null ? [] :
  [{ t: PART.notes[i].t * SPW + daneben, d: 0.5, m: i === 4 ? 74 : PART.notes[i].m, klang: "saite" }]));
const SIGNAL = render(SPIEL, { sr: SR, dauer: 6, rauschen: 0.0005 });

// Was das Mikrofon bei der Verzögerung `lat` (Ausgabe und Eingang zusammen) zu hören bekommt, als Messpunkte
function messpunkte(lat) {
  const a = new Analysator({ sr: SR, range: rangeFor(PART) });
  a.setNoise(0.0005);
  const punkte = [];
  for (let i = 0; i < SIGNAL.length; i += BLOCK) punkte.push(...a.feed(SIGNAL.subarray(i, i + BLOCK), T0 + lat + i / SR));
  return punkte;
}
const werte = (punkte, lat) => bewerte(PART, punkte, { from: 0, to: 2, spw: SPW, barLength: 1, beatLength: 1 / 4, laenge: 2,
  zuSong: (sec) => (sec - lat - T0) / SPW }).noten.map((n) => `${n.urteil} ${n.zeichen} ${n.dt == null ? "-" : Math.round(n.dt * 1000)}`);

test("gleiche Urteile mit kleinem und großem Puffer – die gemerkte Verzögerung bleibt, wie sie ist", async (t) => {
  const GEMERKT = 0.09;
  const { p, uhr, synth } = puffer(t);
  const klein = await durchgang(p, uhr, 1);
  assert.equal(await p.angleichen(null), true);
  const gross = await durchgang(p, uhr, 0);
  const mehr = (0.1 + 0.31) - (0.011 + 0.03);
  const latKlein = p.latenz(klein, GEMERKT, standardVerzoegerung), latGross = p.latenz(gross, GEMERKT, standardVerzoegerung);
  assert.equal(latKlein, GEMERKT);
  assert.ok(Math.abs(latGross - GEMERKT - mehr) < 1e-9);
  assert.equal(p.latenz(null, GEMERKT, standardVerzoegerung), GEMERKT);
  // ohne gemerkten Wert: die Schätzung des normalen Puffers, nicht die des größeren, plus der Zusatz
  const geschaetzt = standardVerzoegerung(AUSGABE.interactive);
  assert.ok(Math.abs(p.latenz(null, undefined, standardVerzoegerung) - geschaetzt) < 1e-9);
  assert.ok(Math.abs(p.latenz(gross, undefined, standardVerzoegerung) - geschaetzt - mehr) < 1e-9);
  // der Strich
  assert.ok(Math.abs(p.ausgabe(gross) - 0.41) < 1e-9);

  const a = werte(messpunkte(latKlein), latKlein), b = werte(messpunkte(latGross), latGross);
  assert.deepEqual(b, a);
  assert.ok(new Set(a.map((z) => z.split(" ")[0])).size >= 3, `verschiedene Urteile: ${a}`);
  assert.notDeepEqual(werte(messpunkte(latGross), latKlein), a, "ohne den Zusatz wäre alles daneben");

  // zurück auf normal: der frühere Durchgang mit großem Puffer behält seinen Zusatz
  synth.ctx.playbackStats.underrunEvents = 0;
  for (let i = 0; i < 2; i++) await durchgang(p, uhr, 0);
  assert.equal(await p.angleichen(null), true);
  assert.ok(Math.abs(p.latenz(gross, GEMERKT, standardVerzoegerung) - latGross) < 1e-9);
  assert.equal(p.latenz(klein, GEMERKT, standardVerzoegerung), GEMERKT);
});

// „Gehörter Ton“ der Lagenübungen: beim größeren Puffer kommt der Trainer später aus dem Lautsprecher – so viel länger bleibt
// die Anzeige nach seinem letzten Ton leer. Nachgestellt ist nur, was gehoert.js von der Seite anfasst.
test("Gehörter Ton: nach dem Trainer um den Zusatz des größeren Puffers länger stumm", async (t) => {
  const { gehoerterTon } = await import("../docs/viewer/gehoert.js");
  const el = () => ({ addEventListener() {}, setAttribute() {}, classList: { toggle() {} } });
  globalThis.document = { createElement: () => ({ children: [el(), el(), el()] }), querySelector: () => null };
  globalThis.localStorage = { getItem: () => "an", setItem: () => {} };
  let jetzt = 0;
  t.mock.method(performance, "now", () => jetzt);
  t.mock.timers.enable({ apis: ["setInterval"] });
  for (const mehr of [0, 0.36]) {
    let klingt = true;
    const g = gehoerterTon({ append() {} }, { offen: () => true, oeffnen() {}, klingt: () => klingt, spaeter: () => mehr });
    jetzt = 1000;
    assert.equal(g.stumm(), true);
    klingt = false;
    jetzt = 1000 + 600 + mehr * 1000 - 1;
    assert.equal(g.stumm(), true, `Zusatz ${mehr}`);
    jetzt += 2;
    assert.equal(g.stumm(), false, `Zusatz ${mehr}`);
  }
});

test("Während des Umstellens: wer starten will, wartet es ab und stellt nicht ein zweites Mal um", async (t) => {
  const { p, uhr, synth, kontexte } = puffer(t);
  await durchgang(p, uhr, 1);
  const erstes = p.angleichen(null);
  synth.ctx.playbackStats.underrunEvents = 0;
  assert.equal(p.faellig(), true, "noch nicht umgestellt");
  const zweites = p.angleichen(null);
  assert.deepEqual([await erstes, await zweites], [true, false]);
  assert.equal(kontexte.length, 2);
  assert.equal(p.faellig(), false);
  // auch während des Einschwingens, wenn der neue Kontext schon gilt
  synth.ctx.playbackStats.underrunEvents = 0;
  for (let i = 0; i < 3; i++) await durchgang(p, uhr, 0);
  await p.angleichen(null);
  await durchgang(p, uhr, 1);
  const hin = p.angleichen(null);
  while (synth.ctx.hint !== PUFFER.gross) await warte(2);
  assert.equal(p.gross, true);
  assert.equal(p.faellig(), true);
  await hin;
  assert.equal(p.faellig(), false);
});

test("Nie umstellen, solange ein Durchgang läuft – auch wenn er währenddessen beginnt", async (t) => {
  let laeuft = true;
  const k = klang(), uhr = { t: 0 };
  const p = new Tonpuffer(k.synth, { regeln: REGELN_KURZ, jetzt: () => (uhr.t += 1), darf: () => !laeuft });
  t.after(() => p._stopp());
  await durchgang(p, uhr, 1);
  const alt = k.synth.ctx;
  assert.equal(await p.angleichen(null), false);
  assert.equal(k.kontexte.length, 1);
  // er beginnt, während das Mikrofon umzieht: es zieht zurück
  laeuft = false;
  const umzuege = [];
  const mikro = { umziehen: async (ctx) => { umzuege.push(ctx); laeuft = true; return true; } };
  assert.equal(await p.angleichen(mikro), false);
  assert.equal(k.synth.ctx, alt);
  assert.equal(p.gross, false);
  assert.equal(umzuege.at(-1), alt);
  assert.equal(k.kontexte.at(-1).zu, true);
});

test("Verzögerung ohne Durchgang (Hinweis „zu spät“): ohne den Zusatz, auch wenn gerade der große Puffer läuft", async (t) => {
  const { p, uhr } = puffer(t);
  await durchgang(p, uhr, 1);
  await p.angleichen(null);
  assert.ok(p.zusatz() > 0.3);
  assert.equal(p.latenz(undefined, 0.08, standardVerzoegerung), 0.08);
  assert.equal(p.latenz(null, 0.08, standardVerzoegerung), 0.08);
});

test("Zusatz: gemerkt bis zur nächsten Probe, dann neu", async (t) => {
  const { p, uhr, synth } = puffer(t);
  await durchgang(p, uhr, 1);
  await p.angleichen(null);
  // die Proben dieses Durchgangs löst der Test selbst aus: an der echten Uhr kamen unter Last zu wenige
  t.mock.timers.enable({ apis: ["setInterval"] });
  const ton = p.beginne();
  const vorher = p.zusatz(ton);
  synth.ctx.outputLatency += 0.05;
  t.mock.timers.tick(REGELN_KURZ.takt * (ton.proben.length + 1));   // mehr neue als alte Proben: der Median kippt
  assert.ok(Math.abs(p.zusatz(ton) - vorher - 0.05) < 1e-9, `${vorher} -> ${p.zusatz(ton)}`);
  p.ende(ton);
});

test("Mikrofon: scheitert der neue Abgriff, hört der alte weiter", async (t) => {
  const u = umgebung(), m = new Mikro(u.ctx);
  t.after(() => m.close());
  await m.open(null, { merken: false });
  const node = m.node, kommt = node.onaudioprocess;
  const schlecht = { ...u.ctx, createScriptProcessor: () => { throw new Error("kein Abgriff"); } };
  assert.equal(await m.umziehen(schlecht), false);
  assert.equal(m.ctx, u.ctx);
  assert.equal(m.node, node);
  assert.equal(node.onaudioprocess, kommt);
  const zeiten = [];
  m.onBlock((d, t) => zeiten.push(t));
  node.onaudioprocess({ inputBuffer: { getChannelData: () => new Float32Array(2048).fill(0.1) }, playbackTime: 2 });
  assert.equal(zeiten.length, 1);
  m.close();
});

// getUserMedia erst, wenn `los()` gerufen wird (Erlaubnisfrage, langsames Gerät)
function zaeh() {
  const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  let los;
  const warten = new Promise((r) => { los = r; });
  navigator.mediaDevices.getUserMedia = async (o) => { await warten; return g(o); };
  return los;
}
const signal = (u) => u.knoten.at(-1).onaudioprocess({ inputBuffer: { getChannelData: () => new Float32Array(2048).fill(0.1) }, playbackTime: 2 });

test("Mikrofon: ein erstes Öffnen hält das Umstellen nicht auf und landet im neuen Kontext", async (t) => {
  const neu = umgebung(), u = umgebung(), m = new Mikro(u.ctx), los = zaeh();
  t.after(() => m.close());
  const offen = m.open(null, { merken: false });
  assert.equal(await m.umziehen(neu.ctx), true);
  los(); await offen;
  assert.equal(m.offen, true);
  assert.equal(m.inCtx, neu.ctx);
  assert.equal(neu.knoten.length, 1);
  assert.equal(u.knoten.length, 0);
  m.close();
});

test("Mikrofon: zieht der Kontext mitten im Verdrahten um, bleibt kein Abgriff im alten hängen", async (t) => {
  const neu = umgebung(), u = umgebung(), m = new Mikro(u.ctx), quelle = u.ctx.createMediaStreamSource;
  t.after(() => m.close());
  u.ctx.createMediaStreamSource = (s) => { m.umziehen(neu.ctx); return quelle(s); };
  await m.open(null, { merken: false });
  assert.equal(m.offen, false);
  assert.equal(u.tracks.at(-1).readyState, "ended");
});

test("Mikrofon: verbindet es sich gerade neu, wartet das Umstellen darauf", async (t) => {
  const neu = umgebung(), u = umgebung(), m = new Mikro(u.ctx);
  t.after(() => m.close());
  await m.open(null, { merken: false });
  const los = zaeh(), wieder = m.open(null, { merken: false, wieder: true });
  let fertig = null;
  const um = m.umziehen(neu.ctx).then((r) => { fertig = r; });
  await warte(150);
  assert.equal(fertig, null, "wartet");
  los(); await wieder; await um;
  assert.equal(fertig, true);
  assert.equal(m.inCtx, neu.ctx);
  const zeiten = [];
  m.onBlock((d, t) => zeiten.push(t));
  signal(neu);
  assert.equal(zeiten.length, 1);
  m.close();
});
