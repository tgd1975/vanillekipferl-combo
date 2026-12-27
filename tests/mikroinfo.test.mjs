// Was Einstellungsseite, Stimmgerät und Mikro-Check über das Mikrofon sagen (docs/js/mikroinfo.js): welches Gerät, wann der
// Hinweis „ist nicht da“ kommt, gemessene Werte ohne erfundene Vorgaben, Track-Einstellungen und die Zeile zum Kopieren.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as I from "../docs/js/mikroinfo.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const lies = (p) => readFileSync(join(ROOT, p), "utf8");
const geraet = (deviceId, label, benannt = true) => ({ deviceId, label, benannt });

test("Mikrofon-Zeile: läuft, gemerkt, oder noch keines gewählt", () => {
  assert.equal(I.mikroName({ an: true, laufend: "USB Mikrofon", gemerkt: "anderes" }), "Läuft: USB Mikrofon");
  assert.equal(I.mikroName({ an: false, gemerkt: "USB Mikrofon" }), "Gemerkt: USB Mikrofon");
  assert.equal(I.mikroName({ an: false, gemerkt: "" }), "Noch keines gewählt – der Browser nimmt sein Standardmikrofon");
});

test("Hinweis: nur wenn ein anderes läuft als das gewählte – „Default - …“ und „Standard – …“ zählen nicht als anderes", () => {
  assert.equal(I.mikroHinweis({ gewaehlt: "", laufend: "X" }), "");
  assert.equal(I.mikroHinweis({ gewaehlt: "USB Mikrofon", laufend: "USB Mikrofon" }), "");
  assert.equal(I.mikroHinweis({ gewaehlt: "USB Mikrofon", laufend: "Default - USB Mikrofon" }), "");
  assert.equal(I.mikroHinweis({ gewaehlt: "Standard – USB Mikrofon", laufend: "USB Mikrofon" }), "");
  assert.equal(I.mikroHinweis({ gewaehlt: "Default - USB Mikrofon", laufend: "Standard - USB Mikrofon" }), "");
  assert.equal(I.mikroHinweis({ gewaehlt: "USB Mikrofon", laufend: "Eingebaut", liste: [geraet("b", "Eingebaut")] }),
    "„USB Mikrofon“ ist nicht da – es läuft „Eingebaut“");
  // es steckt, aber ein anderes läuft (nach dem Wiedereinstecken): nicht „ist nicht da“ behaupten
  assert.equal(I.mikroHinweis({ gewaehlt: "USB Mikrofon", laufend: "Eingebaut", liste: [geraet("b", "Eingebaut"), geraet("a2", "USB Mikrofon")] }),
    "Gewählt war „USB Mikrofon“ – es läuft „Eingebaut“");
});

test("Standard des Systems gemerkt („default“): vorgewählt und geöffnet ist er, wie er auch heißt; kein Hinweis", () => {
  const gemerkt = { deviceId: "default", label: "Default - USB Mikrofon" };
  const liste = [geraet("default", "Default - Eingebaut"), geraet("a", "Eingebaut"), geraet("b", "USB Mikrofon")];
  assert.equal(I.geraeteAuswahl({ liste, an: false, gemerkt }).gewaehlt, "default");
  assert.equal(I.oeffnenKennung(liste, gemerkt), "default");
  assert.equal(I.oeffnenKennung(liste.slice(1), gemerkt), "b", "ohne „default“ in der Liste gilt der Name");
  assert.equal(I.oeffnenKennung(liste, { deviceId: "b", label: "USB Mikrofon" }), "b", "ein bestimmtes Gerät bleibt");
  const hinweis = (gewaehltId, laufendId) => I.mikroHinweis({ gewaehlt: gemerkt.label, gewaehltId, laufend: "Default - Eingebaut", laufendId, liste });
  assert.equal(hinweis("default", "default"), "");
  assert.match(hinweis("x", "default"), /^Gewählt war/);
  assert.match(hinweis("default", "a"), /^Gewählt war/);
});

test("Auswahlliste: ohne Namen (keine Erlaubnis) keine Liste aus „Mikrofon 1, 2“", () => {
  const liste = [geraet("", "Mikrofon 1", false), geraet("", "Mikrofon 2", false)];
  assert.equal(I.geraeteAuswahl({ liste, an: false, gemerkt: { label: "USB Mikrofon" } }), null);
  assert.equal(I.geraeteAuswahl({ liste: [], an: false }), null);
});

test("Auswahlliste: läuft es, ist das laufende gewählt (auch wenn es nicht in der Liste steht)", () => {
  const liste = [geraet("a", "A"), geraet("b", "B")];
  assert.equal(I.geraeteAuswahl({ liste, an: true, deviceId: "b", label: "B" }).gewaehlt, "b");
  const a = I.geraeteAuswahl({ liste, an: true, deviceId: "c", label: "C" });
  assert.deepEqual(a.optionen[0], { wert: "c", text: "C" });
  assert.equal(a.gewaehlt, "c");
});

test("Auswahlliste bei Mikrofon aus: das gemerkte, auch mit neuer Kennung; fehlt es, steht das in der Liste", () => {
  const liste = [geraet("a", "A"), geraet("neu", "USB Mikrofon")];
  assert.equal(I.geraeteAuswahl({ liste, an: false, gemerkt: { deviceId: "alt", label: "USB Mikrofon" } }).gewaehlt, "neu");
  const weg = I.geraeteAuswahl({ liste, an: false, gemerkt: { deviceId: "x", label: "Headset" } });
  assert.deepEqual(weg.optionen[0], { wert: "", text: "„Headset“ – gerade nicht da", gesperrt: true });
  assert.equal(weg.gewaehlt, "");
  assert.equal(I.geraeteAuswahl({ liste, an: false, gemerkt: {} }).optionen[0].text, "Standardmikrofon des Browsers");
});

test("Zustand in Worten", () => {
  assert.deepEqual(["hoert", "leise", "stumm", "weg", "verbindet", "aus"].map((z) => I.zustandText(z).wort),
    ["hört", "leise", "stumm", "getrennt", "getrennt", "aus"]);
});

test("Gemessen: ohne Werte überall „noch nicht gemessen“ – kein Vorgabewert", () => {
  for (const z of I.messZeilen({})) {
    assert.equal(z.wert, "noch nicht gemessen", z.name);
    assert.ok(z.erklaerung.length > 20, z.name);
  }
});

test("Gemessen: Rauschen, „Ich höre dich“, Verzögerung gemessen und geschätzt, Datum österreichisch", () => {
  const w = (e) => I.messZeilen(e).map((z) => z.wert);
  assert.deepEqual(w({ noise: 0.002, latency: 0.083, latencyGemessen: true, geprueft: "2026-01-05" }),
    ["-54 dBFS", "-44 dBFS", "83 ms (gemessen)", "5. Jänner 2026"]);
  assert.equal(w({ latency: 0.05, latencyGemessen: false })[2], "50 ms (geschätzt)");
  assert.equal(w({ latency: 0, latencyGemessen: true })[2], "0 ms (gemessen)");
  assert.equal(I.datumText("2026-12-25"), "25. Dezember 2026");
  assert.equal(I.datumText("kaputt"), "");
});

test("Technik: was der Browser nicht meldet, heißt so und nicht „aus“", () => {
  const { zeilen, warnung } = I.technikZeilen({ settings: {}, ausgabeRate: 44100, eigenerKontext: false });
  const w = Object.fromEntries(zeilen.map((z) => [z.name, z.wert]));
  assert.equal(w["Echounterdrückung"], "meldet der Browser nicht");
  assert.equal(w["Kanäle"], "meldet der Browser nicht");
  assert.equal(w["Abtastrate des Mikrofons"], "meldet der Browser nicht");
  assert.equal(w["Abtastrate der Ausgabe"], "44100 Hz");
  assert.equal(w["Eigener Audio-Kontext fürs Mikrofon"], "nein");
  assert.equal(warnung, "");
});

test("Technik: ein Filter, der trotz Bitte an ist, wird hervorgehoben", () => {
  const settings = { sampleRate: 48000, channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: false };
  const { zeilen, warnung } = I.technikZeilen({ settings, ausgabeRate: 48000, eigenerKontext: true });
  assert.deepEqual(zeilen.filter((z) => z.warnen).map((z) => [z.name, z.wert]), [["Rauschunterdrückung", "an"]]);
  assert.match(warnung, /^Rauschunterdrückung ist an.*stört die Tonerkennung/);
  assert.match(I.technikZeilen({ settings: { echoCancellation: true, autoGainControl: true } }).warnung, /und Automatische Verstärkung sind an/);
});

test("Diagnosezeile: Format wie im Mikro-Check (Skill probe-auswerten), Zeile zum Kopieren enthält alles", () => {
  const ua = "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0";
  const d = I.diagnoseZeile({ ua, geraet: "USB Mikrofon", micRate: 48000, ausgabeRate: 44100, eigenerKontext: true, latenzS: 0.083,
    latenzGemessen: true, noise: 0.002, headphones: false, klicks: 7 });
  assert.equal(d, "Firefox 140 · Linux · Gerät: USB Mikrofon · Mikro 48000 Hz, Ausgabe 44100 Hz (eigener Kontext) · Verzögerung 83 ms (gemessen) · Rauschen -54 dBFS · Kopfhörer: nein · Klicks gehört 7/8");
  const leer = I.diagnoseZeile({ ua, geraet: "x", latenzS: null });
  assert.match(leer, /Mikro \? Hz, Ausgabe \? Hz · Verzögerung noch nicht gemessen · Rauschen – · Kopfhörer: \?$/);
  const technik = I.technikZeilen({ settings: { channelCount: 1, noiseSuppression: false }, ausgabeRate: 44100 });
  const alle = I.alleZeile({ diagnose: d, e: { noise: 0.002, geprueft: "2026-12-25" }, technik, kammerton: 443, stempel: "abcd1234" });
  assert.ok(alle.startsWith(d));
  for (const t of ["„Ich höre dich“ ab -44 dBFS", "geprüft 2026-12-25", "Kammerton 443 Hz", "Kanäle 1", "Rauschunterdrückung aus", "Echounterdrückung meldet der Browser nicht", "Stand abcd1234"]) assert.ok(alle.includes(t), t);
  assert.ok(!/[\r\n]/.test(alle), "eine Zeile");
});

test("„Mikrofon an“: neue Kennung, gleicher Name -> das namensgleiche Gerät; ohne Treffer die gemerkte", () => {
  const liste = [{ deviceId: "a", label: "Default - USB Mikrofon", benannt: true }, { deviceId: "neu", label: "USB Mikrofon", benannt: true }];
  assert.equal(I.oeffnenKennung(liste, { deviceId: "alt", label: "USB Mikrofon" }), "neu");
  assert.equal(I.oeffnenKennung(liste, { deviceId: "neu", label: "USB Mikrofon" }), "neu");
  assert.equal(I.oeffnenKennung(liste, { deviceId: "alt", label: "Headset" }), "alt");
  assert.equal(I.oeffnenKennung([{ deviceId: "", label: "Mikrofon 1", benannt: false }], { deviceId: "alt", label: "USB Mikrofon" }), "alt");
  assert.equal(I.oeffnenKennung(liste, {}), undefined);
  assert.match(lies("docs/js/mikro.js"), /gemerkteKennung = async \(\) => oeffnenKennung\(await geraete\(\), einstellungen\.laden\(\)\)/);
  for (const js of ["docs/einstellungen/einstellungen.js", "docs/stimmen/stimmen.js", "docs/viewer/viewer.js", "docs/gesang/gesang.js", "docs/js/mikrocheck.js"]) assert.match(lies(js), /gemerkteKennung\(\)/, js);
});

test("Merken von selbst: nur, wenn noch nichts gemerkt ist oder das gemerkte läuft – nie das Ersatzgerät, nie „default“ darüber", () => {
  const usb = { deviceId: "a", label: "USB Mikrofon" };
  assert.equal(I.darfMerken({}, usb), true);
  assert.equal(I.darfMerken({ noise: 0.002, geprueft: "2026-01-05" }, usb), true, "Messwerte ohne Gerät");
  assert.equal(I.darfMerken(usb, usb), true);
  assert.equal(I.darfMerken(usb, { deviceId: "neu", label: "USB Mikrofon" }), true, "neue Kennung, gleicher Name");
  assert.equal(I.darfMerken(usb, { deviceId: "a", label: "2- USB Mikrofon" }), true, "gleiche Kennung, neuer Name");
  assert.equal(I.darfMerken(usb, { deviceId: "b", label: "Eingebaut" }), false);
  assert.equal(I.darfMerken({ deviceId: "a" }, { deviceId: "a", label: "USB Mikrofon" }), true, "alter Eintrag ohne Namen");
  assert.equal(I.darfMerken({ deviceId: "a" }, { deviceId: "b", label: "Eingebaut" }), false);
  assert.equal(I.darfMerken(usb, { deviceId: "default", label: "Default - USB Mikrofon" }), false);
  assert.equal(I.darfMerken({ deviceId: "default", label: "Default - USB Mikrofon" }, { deviceId: "default", label: "Default - Eingebaut" }), true,
    "der Standard ist gemerkt: sein Name darf sich ändern");
  assert.equal(I.darfMerken({ deviceId: "", label: "USB Mikrofon" }, { deviceId: "", label: "Eingebaut" }), false, "zwei leere Kennungen sind nicht gleich");
});

test("Seiten: eine gemeinsame Aufbereitung, Kennungen im HTML, Gerätenamen nie als HTML, Mikrofon nur auf Tipp", () => {
  for (const [js, html] of [["docs/einstellungen/einstellungen.js", "docs/einstellungen/index.html"], ["docs/stimmen/stimmen.js", "docs/stimmen/index.html"]]) {
    const code = lies(js), seite = lies(html);
    assert.match(code, /from "\.\.\/js\/mikroinfo\.js/, js);
    for (const [, id] of code.matchAll(/\$\("(\w+)"\)/g)) assert.match(seite, new RegExp(`id="${id}"`), `${html}: #${id}`);
    assert.ok(!/innerHTML[^\n]*(label|\.text\b)/.test(code), `${js}: Gerätename mit innerHTML`);
  }
  const e = lies("docs/einstellungen/einstellungen.js");
  assert.ok(!/innerHTML/.test(e));
  assert.match(e, /\$\("startBtn"\)\.onclick = \(\) => \(an\(\) \|\| unterwegs\(\) \? mikAus\(\) : mikEin\(\)\)/);
  assert.ok(!/^\s*mikEin\(\);/m.test(e), "das Mikrofon geht nie von selbst an");
  assert.match(lies("docs/js/mikrocheck.js"), /diagnoseZeile\(\{/);
  assert.match(lies("docs/js/mikrocheck.js"), /part\.kind === "clap"\) return \{ onsets: 3, text: "Mach dreimal ein kurzes Geräusch: Saite zupfen, Taste anschlagen oder klatschen\." \}/);
});

test("Wege dorthin: Startseite, Übungsseite, Gesangstrainer, Stimmgerät", () => {
  assert.match(lies("docs/index.html"), /<a href="#einstellungen">Einstellungen<\/a>[\s\S]*<a class="btn" href="einstellungen\/">Einstellungen<\/a>/);
  assert.match(lies("docs/viewer/viewer.js"), /href="\.\.\/einstellungen\/">Einstellungen</);
  assert.match(lies("docs/gesang/index.html"), /href="\.\.\/einstellungen\/">Einstellungen</);
  assert.match(lies("docs/stimmen/index.html"), /href="\.\.\/einstellungen\/">alle Einstellungen</);
});
