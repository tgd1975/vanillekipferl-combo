// Entschlüsseln geschützter Stücke im Browser (docs/js/schutz.js, Konzept geschuetzte-stuecke.md E-3, E-5) ohne Browser:
// eine vom Bau (tools/schutz.py) verschlüsselte Probedatei, falsches Passwort, verfälschte Dateien, das gemerkte Passwort
// und die Abfrage. Das Passwort hier ist ein Probe-Passwort nur für die Tests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  entschluessle, istVerschluesselt, ladeBytes, ladeText, gemerkt, merke, vergiss, songUrl,
  FalschesPasswort, Abgebrochen, KeinKrypto, verstaendlich, PASSWORT_SCHLUESSEL, KOPF_LAENGE,
} from "../docs/js/schutz.js";

const PROBE = new Uint8Array(readFileSync(new URL("./schutz/probe.txt.enc", import.meta.url)));
const KLAR = "Vanille-Probe: Töne c' d' e' – ✓\n";
const PW = "Probe-Passwort";
const text = (u8) => new TextDecoder().decode(u8);

/** Ein Speicher wie localStorage. */
function speicher(start = {}) {
  const m = new Map(Object.entries(start));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
}
const holenAus = (dateien) => async (url) => { const b = dateien[url.split("?")[0]]; if (!b) throw new Error(`404 ${url}`); return b; };
const kopie = (b) => new Uint8Array(b);

test("Probedatei: Kennung erkannt, mit dem Probe-Passwort lesbar (vom Bau geschrieben, im Browser-Code gelesen)", async () => {
  assert.ok(istVerschluesselt(PROBE));
  assert.ok(!istVerschluesselt(new TextEncoder().encode("<svg></svg>".repeat(10))));
  assert.equal(text(await entschluessle(PROBE, PW)), KLAR);
});

test("falsches Passwort und verfälschte Dateien: FalschesPasswort, nie halber Klartext", async () => {
  await assert.rejects(entschluessle(PROBE, "falsch"), FalschesPasswort);
  await assert.rejects(entschluessle(PROBE, ""), FalschesPasswort);
  for (const stelle of [KOPF_LAENGE + 2, PROBE.length - 1, 30, 10]) {   // Chiffre, Tag, IV, Salz
    const b = kopie(PROBE); b[stelle] ^= 1;
    await assert.rejects(entschluessle(b, PW), FalschesPasswort, `Byte ${stelle} verändert`);
  }
});

test("andere Datei als die Kennung „VKE1“ oder unsinnige Rundenzahl: ein Fehler, aber nicht „falsches Passwort“", async () => {
  const ohne = kopie(PROBE); ohne[0] = 0x00;
  await assert.rejects(entschluessle(ohne, PW), (e) => !(e instanceof FalschesPasswort) && /Format/.test(e.message));
  const viel = kopie(PROBE); new DataView(viel.buffer).setUint32(4, 4_000_000_000);
  await assert.rejects(entschluessle(viel, PW), (e) => !(e instanceof FalschesPasswort) && /beschädigt/.test(e.message));
  await assert.rejects(entschluessle(PROBE.subarray(0, 40), PW), /Format/);
});

test("ladeBytes: offene Dateien kommen unverändert, ohne Abfrage und ohne Passwort", async () => {
  const roh = new TextEncoder().encode("<svg/>");
  const b = await ladeBytes("svg/x-1.svg?v=abcd1234", { holen: holenAus({ "svg/x-1.svg": roh }), speicher: speicher() });
  assert.deepEqual([...b], [...roh]);
});

test("ladeBytes: das gemerkte Passwort öffnet still, ohne Abfrage", async () => {
  const s = speicher({ [PASSWORT_SCHLUESSEL]: PW });
  const t = await ladeText("songs/x.json.enc?v=abcd1234", { holen: holenAus({ "songs/x.json.enc": PROBE }), speicher: s, abfrage: () => assert.fail("fragt nicht") });
  assert.equal(t, KLAR);
  assert.equal(gemerkt(s), PW);
});

test("ladeBytes: ohne gemerktes Passwort und ohne Abfrage: Abgebrochen (so bleibt der Gesangstrainer still)", async () => {
  await assert.rejects(ladeBytes("songs/x.json.enc", { holen: holenAus({ "songs/x.json.enc": PROBE }), speicher: speicher() }), Abgebrochen);
});

test("ladeBytes: Abfrage → falsches Passwort wird gemeldet, danach das richtige; erst das richtige wird gemerkt", async () => {
  const s = speicher();
  const fragen = [];
  const antworten = ["falsch", PW];
  const abfrage = async (fehler) => { fragen.push(fehler); return antworten.shift(); };
  const t = await ladeText("songs/x.json.enc", { holen: holenAus({ "songs/x.json.enc": PROBE }), speicher: s, abfrage });
  assert.equal(t, KLAR);
  assert.deepEqual(fragen, [null, "Falsches Passwort."], "beim zweiten Mal steht der Fehler dabei");
  assert.equal(gemerkt(s), PW);
});

test("ladeBytes: Abbrechen der Abfrage: Abgebrochen, nichts gemerkt", async () => {
  const s = speicher();
  await assert.rejects(ladeBytes("songs/x.json.enc", { holen: holenAus({ "songs/x.json.enc": PROBE }), speicher: s, abfrage: async () => null }), Abgebrochen);
  assert.equal(gemerkt(s), null);
});

test("ladeBytes: ein veraltetes gemerktes Passwort wird vergessen und neu erfragt – ohne „falsch“ zu schimpfen", async () => {
  const s = speicher({ [PASSWORT_SCHLUESSEL]: "alt" });
  const fragen = [];
  const t = await ladeText("songs/x.json.enc", { holen: holenAus({ "songs/x.json.enc": PROBE }), speicher: s, abfrage: async (f) => { fragen.push(f); return PW; } });
  assert.equal(t, KLAR);
  assert.deepEqual(fragen, [null]);
  assert.equal(gemerkt(s), PW);
});

test("ladeBytes: mehrere Dateien gleichzeitig fragen nur einmal nach dem Passwort", async () => {
  const s = speicher();
  let n = 0;
  const abfrage = async () => { n++; await new Promise((r) => setTimeout(r, 10)); return PW; };
  const holen = holenAus({ "a.enc": PROBE, "b.enc": PROBE, "c.enc": PROBE });
  const alle = await Promise.all(["a.enc", "b.enc", "c.enc"].map((u) => ladeText(u, { holen, speicher: s, abfrage })));
  assert.deepEqual(alle, [KLAR, KLAR, KLAR]);
  assert.equal(n, 1);
});

test("ladeBytes: eine fehlende Datei ist ein Fehler, keine Passwortfrage", async () => {
  await assert.rejects(ladeBytes("fehlt.enc", { holen: holenAus({}), speicher: speicher(), abfrage: () => assert.fail("fragt nicht") }), /404/);
});

test("gemerktes Passwort: ohne Speicher oder mit kaputtem Speicher kein Absturz; Schlüssel vk.passwort", () => {
  assert.equal(PASSWORT_SCHLUESSEL, "vk.passwort");
  const kaputt = { getItem() { throw new Error("gesperrt"); }, setItem() { throw new Error("gesperrt"); }, removeItem() { throw new Error("gesperrt"); } };
  assert.equal(gemerkt(kaputt), null);
  merke("x", kaputt); vergiss(kaputt);
  const s = speicher();
  merke("x", s); assert.equal(gemerkt(s), "x"); vergiss(s); assert.equal(gemerkt(s), null);
});

test("songUrl: geschützte Stücke der Liste liegen als .json.enc, andere wie bisher", () => {
  assert.equal(songUrl("../", { id: "a", protected: true }, "a", "?v=1"), "../songs/a.json.enc?v=1");
  assert.equal(songUrl("../", { id: "a" }, "a"), "../songs/a.json");
  assert.equal(songUrl("../", undefined, "a"), "../songs/a.json", "ohne Eintrag in der Liste: offen versuchen");
});

// ------------------------------------------------------------------ ohne WebCrypto (http im LAN) und verständliche Meldungen
/** Läuft `f` in einer Umgebung ohne `crypto.subtle`, wie bei einer Seite über http auf einer LAN-Adresse. */
async function ohneKrypto(f) {
  const alt = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", { value: {}, configurable: true });
  try { return await f(); } finally { Object.defineProperty(globalThis, "crypto", alt); }
}

test("ohne crypto.subtle: ein verständlicher Satz, und die Seite fragt gar nicht erst nach dem Passwort", async () => {
  await ohneKrypto(async () => {
    await assert.rejects(entschluessle(PROBE, PW), KeinKrypto);
    let gefragt = 0;
    const optionen = { abfrage: () => { gefragt++; return PW; }, speicher: speicher(), holen: async () => PROBE };
    await assert.rejects(ladeBytes("songs/x.json.enc", optionen), (e) => e instanceof KeinKrypto &&
      e.message === "Zum Entschlüsseln braucht die Seite eine sichere Adresse (https).");
    assert.equal(gefragt, 0);
    // eine offene Datei braucht kein WebCrypto
    assert.equal(text(await ladeBytes("songs/x.json", { speicher: speicher(), holen: async () => new TextEncoder().encode("offen") })), "offen");
  });
  assert.equal(text(await entschluessle(PROBE, PW)), KLAR, "danach ist WebCrypto wieder da");
});

test("verstaendlich: für jede Art Fehler ein ganzer Satz, nie die rohe Meldung des Browsers", () => {
  assert.equal(verstaendlich(new KeinKrypto()), "Zum Entschlüsseln braucht die Seite eine sichere Adresse (https).");
  assert.equal(verstaendlich(new FalschesPasswort()), "Falsches Passwort.");
  assert.match(verstaendlich(new Abgebrochen()), /Ohne Passwort bleiben die Noten zu\./);
  for (const roh of [new TypeError("Failed to fetch"), new Error("songs/x.json.enc nicht geladen (404)")]) {
    const s = verstaendlich(roh);
    assert.match(s, /konnte nicht geladen werden/);
    assert.ok(!/Failed|404|fetch/.test(s), s);
  }
  const s = verstaendlich(new Error("OperationError: The operation failed for an operation-specific reason"));
  assert.ok(/^Das Stück konnte nicht geöffnet werden/.test(s) && !/Operation/.test(s), s);
});
