// Einführungsfilm (Konzept einfuehrungsfilm.md, Stufe 1): das Drehbuch film/drehbuch.toml stimmt in sich – Zeiten
// lückenlos, kein Satz länger als seine Zeile – und die Übergabe an die Bühne nimmt die Zeiten von dort. Ohne Chrome,
// Netz und Schlüssel; braucht python3 (tomllib).
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { laden, pruefen, anfaenge, gesamtDauer, satzId, gesprochen, filmDaten } from "../film/drehbuch.mjs";

const d = laden();
const kopie = () => structuredClone(d);
// gemerkte Längen der gesprochenen Sätze (~/.cache/vanillekipferl-film); ohne sie gilt `laenge` aus dem Drehbuch
const gemerkt = JSON.parse(execFileSync("python3", [fileURLToPath(new URL("../film/sprache.py", import.meta.url)), "--cache"], { encoding: "utf8" }));
const laengen = Object.fromEntries(Object.entries(gemerkt).map(([k, v]) => [k, v.dauer]));

test("Drehbuch: in sich stimmig, mit den gemerkten und mit den eingetragenen Längen", () => {
  assert.deepEqual(pruefen(d, laengen), []);
  assert.deepEqual(pruefen(d), []);
});

test("Drehbuch: Probeszene sind Szene 5 und 6, zusammen 31 Sekunden", () => {
  assert.deepEqual(d.szene.map((s) => s.nr), [5, 6]);
  assert.deepEqual(anfaenge(d), [0, 20]);
  assert.equal(gesamtDauer(d), 31);
});

test("Drehbuch: ein zu langer Satz, eine Lücke und falsche Silben fallen auf", () => {
  const lang = kopie();
  assert.match(pruefen(lang, { [satzId(lang.szene[0], 0)]: 4.5 }).join("\n"), /Szene 5, Zeile 1 .*dauert 4\.50 s/);
  const luecke = kopie();
  luecke.szene[1].film = "1:12";
  assert.match(pruefen(luecke).join("\n"), /schließt nicht an Szene 5 an/);
  const spaet = kopie();
  spaet.szene[0].zeile[0].t = 0.5;
  assert.match(pruefen(spaet).join("\n"), /erste Zeile beginnt nicht bei 0/);
  const silben = kopie();
  silben.szene[0].zeile.find((z) => z.wer === "silben").silben.pop();
  assert.match(pruefen(silben).join("\n"), /Silben ergeben nicht den Text/);
  const wisch = kopie();
  wisch.szene[0].handlung.find((h) => h.schiebe).t = 19.8;   // fertig wäre erst nach dem Ende der Szene
  assert.match(pruefen(wisch).join("\n"), /Handlung unvollständig/);
  const rueck = kopie();
  rueck.szene[0].zeile[2].t = rueck.szene[0].zeile[1].t;
  assert.match(pruefen(rueck).join("\n"), /Zeiten steigen nicht/);
});

test("Übergabe an die Bühne: Zeiten ab Filmanfang, Silben aus den gesungenen Tönen, nur Zeilen mit Sprecher", () => {
  // künstlicher Lauf: je Silbe die Zahl ihrer Töne, jeder eine halbe Sekunde
  const anzahl = d.szene.flatMap((s) => s.zeile).filter((z) => z.wer === "silben").flatMap((z) => z.silben).reduce((a, s) => a + s[1], 0);
  const lauf = { T0: 8.2, noten: Array.from({ length: anzahl }, (_, i) => ({ t: i * 0.5, d: 0.5 })),
    tipps: [[{ t: 2.83333, ziel: "fertig", x: 1, y: 2 }], []], wische: [[{ t: 19.2, dauer: 0.5, x0: 120, y: 400, x1: 224 }], []], stellen: [{ fertig: [{ ab: 0, x: 1, y: 2, w: 3, h: 4 }] }, {}] };
  const f = filmDaten(d, lauf, {}, { K: [], KE: [], gesang: [] });
  assert.equal(f.fps, 30);
  assert.equal(f.dauer, 31);
  assert.deepEqual(f.szenen.map((s) => [s.nr, s.start, s.ende, s.bilder]), [[5, 0, 20, 600], [6, 20, 31, 330]]);
  const alle = f.szenen.flatMap((s) => s.zeilen);
  assert.equal(alle.length, d.szene.flatMap((s) => s.zeile).filter((z) => gesprochen(z) || z.wer === "silben").length);
  assert.equal(f.szenen[1].zeilen[0].t, 20);
  const stille = f.szenen[0].zeilen.find((z) => z.wer === "silben");
  assert.deepEqual(stille.silben[0], { t: 8.2, dauer: 1, text: "Stil-" });   // „Stil-“ hat zwei Töne
  assert.deepEqual(stille.silben[1], { t: 9.2, dauer: 0.5, text: "le " });
  assert.equal(f.szenen[0].tipps[0].t, 2.833);
  assert.equal(f.szenen[0].wische[0].x1, 224);
});
