// Liederliste (Konzept neues-stueck.md 4.3, 5.5, 6.1, 6.2): die reinen Funktionen in docs/js/liste.js und die Daten, die
// tools/lied.py schreibt – docs/songs/index.json und die Blöcke der Startseite müssen zueinander passen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { erstesStueck, gesangsStuecke, liedTitel, kopfName, liedOptionen } from "../docs/js/liste.js";
import { lagenVon } from "../docs/js/kurs.js";
import { DOCS, WURZEL, NUR, lesenText } from "./stuecke.mjs";   // VK_DOCS lenkt um (probestueck.py); geschützte Stücke nur mit VK_PASSWORT lesbar

const lesen = (p) => readFileSync(join(DOCS, p), "utf8");
const liste = JSON.parse(lesen("songs/index.json"));

const st = (id, title, year, kinds) => ({ id, title, year, parts: kinds.map((kind, i) => ({ id: `p${i}`, name: `P${i}`, kind })) });
const kuenstlich = { stuecke: [
  st("neu", "Alle Jahre wieder", 2027, ["voice", "fretted"]),
  st("nur-gitarre", "Instrumental", 2027, ["fretted", "keys"]),
  st("stille-nacht-2027", "Stille Nacht", 2027, ["voice"]),
  st("stille-nacht", "Stille Nacht", 2026, ["voice", "shaker"]),
] };

test("erstes Stück: das erste der Liste, ohne Liste keines", () => {
  assert.equal(erstesStueck(kuenstlich), "neu");
  assert.equal(erstesStueck({ stuecke: [] }), null);
  assert.equal(erstesStueck(null), null);
});

test("Gesangstrainer: nur Stücke mit Gesangsstimmen, Reihenfolge der Liste", () => {
  assert.deepEqual(gesangsStuecke(kuenstlich).map((s) => s.id), ["neu", "stille-nacht-2027", "stille-nacht"]);
  assert.deepEqual(gesangsStuecke({}), []);
});

test("Liedname: das Jahr steht nur dahinter, wenn derselbe Titel in zwei Jahren vorkommt", () => {
  const [neu, , s27, s26] = kuenstlich.stuecke;
  assert.equal(liedTitel(neu, kuenstlich), "Alle Jahre wieder");
  assert.equal(liedTitel(s27, kuenstlich), "Stille Nacht (2027)");
  assert.equal(liedTitel(s26, kuenstlich), "Stille Nacht (2026)");
});

test("Kopfleiste: am Handy der Kurzname, sonst der Name ohne Klammer; die Klammer steht klein daneben", () => {
  assert.deepEqual(kopfName({ name: "Tenor-Ukulele (hohes g)", short: "Ukulele" }), { voll: "Tenor-Ukulele (hohes g)", name: "Tenor-Ukulele", klammer: "hohes g", kurz: "Ukulele" });
  assert.deepEqual(kopfName({ name: "Sopran (Melodie)" }), { voll: "Sopran (Melodie)", name: "Sopran", klammer: "Melodie", kurz: "Sopran" });
  assert.deepEqual(kopfName({ name: "Klavier" }), { voll: "Klavier", name: "Klavier", klammer: null, kurz: "Klavier" });
  assert.equal(kopfName(null).kurz, "Noten", "Noten-Viewer ohne Stimme");
});

test("Liederliste von Stille Nacht: Titel, Jahr, Stimmen mit Kachel, PDF und Seitenliste", () => {
  assert.ok(liste.stuecke.length >= 1);
  const e = liste.stuecke.find((s) => s.id === "stille-nacht");
  assert.equal(e.title, "Stille Nacht, heilige Nacht");
  assert.equal(e.year, 2026);
  assert.deepEqual(e.time, [6, 8]);
  assert.equal(e.parts.length, 11);
  assert.deepEqual(e.parts[0], { id: "sopran", name: "Sopran (Melodie)", kind: "voice", tile: { icon: "🎤", title: "Sopran", sub: "Melodie" } });
  assert.deepEqual(e.pdf, { file: "noten/stille-nacht-notensatz.pdf", pages: 16 });
  assert.equal(e.pages.length, 2);
  // Blätter wie im PDF (für „Noten“ auf der Startseite), ohne die Übungsblätter
  assert.deepEqual(e.sheets.map((b) => b.id), ["partitur", "partitur-reduziert", "gesang", "sopran", "alt1", "alt2", "bass", "gitarre", "uke-high", "uke-low", "e-bass", "klavier", "mundharmonika", "schuettelei"]);
  assert.equal(gesangsStuecke(liste).length >= 1, true);
});

test("Liederliste: neuestes Jahr zuerst, dann Reihenfolge aus lied.toml; jedes Stück hat seine Daten", async () => {
  const s = liste.stuecke;
  for (let i = 1; i < s.length; i++) {
    assert.ok(s[i - 1].year > s[i].year || (s[i - 1].year === s[i].year && s[i - 1].order <= s[i].order), "Reihenfolge");
  }
  for (const e of s) {
    if (e.protected) {   // verschlüsselt: ohne Probe-Passwort nur, dass die Datei da ist
      assert.ok(e.pdf.file.endsWith(".pdf.enc"), `${e.id}: das PDF eines geschützten Stücks heißt .enc`);
      if (NUR && e.id !== NUR) continue;   // fremde Stücke nicht entschlüsseln
      const text = await lesenText(`songs/${e.id}.json.enc`);
      if (text === null) continue;
      assert.equal(JSON.parse(text).title, e.title);
      continue;
    }
    const song = JSON.parse(lesen(`songs/${e.id}.json`));
    assert.equal(song.title, e.title);
    assert.deepEqual(song.parts.map((p) => p.id), e.parts.map((p) => p.id), `${e.id}: Stimmen wie im Stück`);
    assert.deepEqual(song.parts.map((p) => p.kind), e.parts.map((p) => p.kind));
  }
});

test("Kurzname im Stück-JSON: die beiden Ukulelen heißen am Handy „Ukulele“", () => {
  const song = JSON.parse(lesen("songs/stille-nacht.json"));
  for (const id of ["uke-high", "uke-low"]) assert.equal(song.parts.find((p) => p.id === id).short, "Ukulele");
  assert.equal(song.parts.find((p) => p.id === "sopran").short, undefined);
});

test("Startseite: ein Block je Stück der Liste, in der Reihenfolge der Liste, mit Kacheln und Seitenliste", () => {
  const html = lesen("index.html");
  const von = html.indexOf("<!-- stuecke:anfang"), bis = html.indexOf("<!-- stuecke:ende -->");
  assert.ok(von > 0 && bis > von, "Markierungen");
  const mitte = html.slice(von, bis);
  const ids = [...mitte.matchAll(/<section class="song" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, liste.stuecke.map((s) => s.id));
  for (const e of liste.stuecke) {
    const block = mitte.slice(mitte.indexOf(`id="${e.id}"`));
    const kacheln = [...block.slice(0, block.indexOf("</section>")).matchAll(/part=([^"]+)"><span class="ico">([^<]*)<\/span><b>([^<]+)<\/b><small>([^<]+)<\/small>/g)];
    // Lagenübung: statt des Emoji der Hals; ein ganzes Lagenstück hat eine Kachel für den gemeinsamen Lernpfad
    const erwartet = lagenVon(e.parts) ? [["lagen", "", e.parts[0].name.split(",")[0], "0., II., V. und VII. Lage"]]
      : e.parts.map((p) => [p.id, /^lage\d+$/.test(p.id) ? "" : p.tile.icon, p.tile.title, p.tile.sub]);
    assert.deepEqual(kacheln.map((k) => [k[1], k[2], k[3], k[4]]), erwartet, `${e.id}: Kacheln`);
    assert.ok(block.includes(`🖨️ PDF, ${e.pdf.pages} ${e.pdf.pages === 1 ? "Seite" : "Seiten"}</a>`), `${e.id}: PDF-Knopf mit Seitenzahl`);
    const blaetter = block.slice(0, block.indexOf("</section>")).match(/<div class="links blaetter">([\s\S]*?)<\/div>/)[1];
    assert.deepEqual([...blaetter.matchAll(/sheet=([^"]+)">([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]), e.sheets.map((b) => [b.id, b.title]),
      `${e.id}: im Browser alle Blätter der Liste in ihrer Reihenfolge, mit ihrem Titel (die Partitur wie jedes andere)`);
    assert.equal(block.slice(0, block.indexOf("</section>")).includes("🔒"), !!e.protected, `${e.id}: 🔒 auf den Kacheln genau bei geschützten Stücken`);
    const seiten = block.slice(0, block.indexOf("</section>")).match(/<ul class="pages">([\s\S]*?)<\/ul>/)[1];
    assert.deepEqual([...seiten.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1].replace(/<\/?span>/g, "").replaceAll("&nbsp;", " ")), e.pages,
      `${e.id}: Seitenliste neben dem PDF, Zeile für Zeile wie in der Liste`);
  }
  assert.ok(!/class="[^"]*fruehere/.test(mitte) || liste.stuecke.some((s) => s.year !== liste.stuecke[0].year), "Frühere Jahre nur mit älterem Stück");
});

test("Startseite: Satz beim Gesangstrainer nach E-11 (Wortlaut), kein Hinweis über den Stücken", () => {
  const html = lesen("index.html").replace(/\s+/g, " ");
  assert.ok(html.includes("Mit Sequenzen vom Anfänger bis zum Hobbychor, den Tönen deiner Stimme in einem unserer Lieder der Reihe nach, oder frei singen und sehen, welcher Ton es ist und wie sauber."));
  assert.ok(!html.includes("in „Stille Nacht“ der Reihe nach"));
});

test("Übungsseite und Gesangstrainer nennen kein festes Stück mehr (Vorgabe: erstes der Liste)", () => {
  for (const d of ["viewer/viewer.js", "gesang/gesang.js"]) assert.ok(!/["'`]stille-nacht["'`:]/.test(readFileSync(join(WURZEL, "docs", d), "utf8")), `${d} nennt Stille Nacht fest`);
});

test("Lied-Auswahl des Gesangstrainers: geschützte Lieder stehen mit 🔒 drin, auch ohne geladene Daten", () => {
  const stimmen = (...ids) => ids.map((id) => ({ id, name: id.toUpperCase(), kind: id.startsWith("g") ? "fretted" : "voice" }));
  const liste = { stuecke: [
    { id: "geheim", title: "Geheim", year: 2026, protected: true, parts: stimmen("sopran", "gitarre") },
    { id: "offen", title: "Offen", year: 2025, parts: stimmen("sopran", "alt") },
    { id: "defekt", title: "Defekt", year: 2024, parts: stimmen("sopran") },
    { id: "instr", title: "Instrumental", year: 2026, protected: true, parts: stimmen("gitarre") },
  ] };
  const da = new Set(["offen"]);
  const opts = liedOptionen(liste, (k) => da.has(k));
  assert.deepEqual(opts.map((o) => o.wert), ["geheim:sopran", "offen:sopran", "offen:alt"], "nur Gesangsstimmen; ein offenes Stück ohne Daten fehlt");
  assert.equal(opts[0].text, "🔒 Geheim – SOPRAN");
  assert.equal(opts[1].text, "Offen – SOPRAN");
  assert.deepEqual(opts.map((o) => o.geschuetzt), [true, false, false]);
  assert.deepEqual(opts.map((o) => o.stueck), ["geheim", "offen", "offen"]);
  assert.deepEqual(liedOptionen(liste).map((o) => o.wert).includes("defekt:sopran"), true, "ohne Angabe gelten alle als geladen");
  assert.deepEqual(liedOptionen({}), []);
});
