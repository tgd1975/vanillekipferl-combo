// Einführungsfilm (Konzept einfuehrungsfilm.md): das Drehbuch film/drehbuch.toml stimmt in sich und mit dem Stück – zwölf
// Szenen lückenlos in 2:45, kein Satz länger als seine Zeile, gesungen wird nur, was in den Noten steht – und die Übergabe
// an die Bühne nimmt die Zeiten von dort. Ohne Chrome, Netz und Schlüssel; braucht python3 (tomllib).
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { laden, pruefen, auswahl, anfaenge, gesamtDauer, filmSekunden, satzId, gesprochen, filmDaten, KLANG_ARTEN } from "../film/drehbuch.mjs";
import { liedLaden, stimmNoten, singNoten, vokalVon } from "../film/szenen.mjs";
import { Film, Sitzung } from "../film/dreh.mjs";
import { STELLEN } from "../film/stellen.mjs";
import { GERAEUSCHE } from "../film/geraeusche.mjs";
import { COMBO, klangNoten } from "../film/mischen.mjs";
import { SR } from "../film/ton.mjs";
import { filmSeite, teil1Ende, leseZeilen, uhr } from "../film/filmseite.mjs";
import { teil1Gesehen } from "../docs/js/film.js";

const d = laden();
const kopie = () => structuredClone(d);
const song = liedLaden(d.stueck);
const szene = (nr) => d.szene.find((s) => s.nr === nr);
const toene = (z) => z.silben.reduce((a, s) => a + s[1], 0);
const silbenZeilen = (nr) => szene(nr).zeile.filter((z) => z.wer === "silben");
// gemerkte Längen der gesprochenen Sätze (~/.cache/vanillekipferl-film); ohne sie gilt `laenge` aus dem Drehbuch
const gemerkt = JSON.parse(execFileSync("python3", [fileURLToPath(new URL("../film/sprache.py", import.meta.url)), "--cache"], { encoding: "utf8" }));
const laengen = Object.fromEntries(Object.entries(gemerkt).map(([k, v]) => [k, v.dauer]));

test("Drehbuch: in sich stimmig, mit den gemerkten und mit den eingetragenen Längen", () => {
  assert.deepEqual(pruefen(d, laengen), []);
  assert.deepEqual(pruefen(d), []);
});

test("Drehbuch: zwölf Szenen, zusammen 2:45, jede beginnt, wo die Tabelle im Konzept sagt", () => {
  assert.deepEqual(d.szene.map((s) => s.nr), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.equal(gesamtDauer(d), 165);
  assert.deepEqual(anfaenge(d), d.szene.map((s) => filmSekunden(s.film)));
  assert.deepEqual(d.szene.map((s) => s.film), ["0:00", "0:15", "0:23", "0:35", "0:51", "1:11", "1:22", "1:34", "1:39", "1:58", "2:09", "2:22"]);
});

test("Probeszene: Szene 5 und 6, zusammen 31 Sekunden, ab 0 gezählt", () => {
  const p = auswahl(d, [5, 6]);
  assert.deepEqual(anfaenge(p), [0, 20]);
  assert.equal(gesamtDauer(p), 31);
  assert.deepEqual(pruefen(p, laengen), []);
});

test("Drehbuch: ein zu langer Satz, eine Lücke, falsche Silben und ein unbekannter Klang fallen auf", () => {
  const lang = kopie();
  const s5 = lang.szene.find((s) => s.nr === 5);
  assert.match(pruefen(lang, { [satzId(s5, 0)]: 4.5 }).join("\n"), /Szene 5, Zeile 1 .*dauert 4\.50 s/);
  const luecke = kopie();
  luecke.szene[5].film = "1:12";
  assert.match(pruefen(luecke).join("\n"), /schließt nicht an Szene 5 an/);
  const spaet = kopie();
  spaet.szene[4].zeile[0].t = 0.5;
  assert.match(pruefen(spaet).join("\n"), /erste Zeile beginnt nicht bei 0/);
  const silben = kopie();
  silben.szene[4].zeile.find((z) => z.wer === "silben").silben.pop();
  assert.match(pruefen(silben).join("\n"), /Silben ergeben nicht den Text/);
  const wisch = kopie();
  wisch.szene[4].handlung.find((h) => h.schiebe).t = 19.8;   // fertig wäre erst nach dem Ende der Szene
  assert.match(pruefen(wisch).join("\n"), /Handlung unvollständig/);
  const rueck = kopie();
  rueck.szene[4].zeile[2].t = rueck.szene[4].zeile[1].t;
  assert.match(pruefen(rueck).join("\n"), /Zeiten steigen nicht/);
  const klang = kopie();
  klang.szene[0].klang[0].art = "trompete";
  assert.match(pruefen(klang).join("\n"), /den Klang „trompete“ gibt es nicht/);
});

test("Gesungen wird, was in den Noten steht: Silben decken die Töne der Takte", () => {
  const takt = song.barLength;
  assert.equal(silbenZeilen(5).reduce((a, z) => a + toene(z), 0), singNoten(d, song).noten.length);
  assert.equal(toene(silbenZeilen(7)[0]), stimmNoten(song, d.stimme, { von: 2 * takt, bis: 3 * takt, tempo: d.gesang.tempo }).noten.length);
  const [a, b] = silbenZeilen(12);
  assert.equal(toene(a), stimmNoten(song, d.stimme, { von: 8 * takt, bis: 10 * takt, tempo: song.tempo }).noten.length);
  assert.equal(toene(b), stimmNoten(song, d.stimme, { von: 10 * takt, bis: 12 * takt, tempo: song.tempo }).noten.length);
  assert.equal(a.dauer + b.dauer, 4 * takt * 60 / song.tempo / song.beatLength);   // Takt 9–12 im Tempo: 9,6 s
});

test("Finale: 3 bis 9 falsche Töne, alle in Takt 1–8, sonst gibt es kein ★★☆ und kein Silber", () => {
  const noten = song.parts.find((p) => p.id === d.stimme).notes;
  const f = d.finale.falsch;
  assert.ok(f.length >= 3 && f.length <= 9);
  assert.equal(new Set(f.map((x) => x[0])).size, f.length);
  for (const [i, halb] of f) { assert.ok(noten[i - 1].t < 8 * song.barLength - 1e-6, `Ton ${i} liegt nach Takt 8`); assert.notEqual(halb, 0); }
  const s = stimmNoten(song, d.stimme, { tempo: song.tempo, falsch: f });
  assert.equal(s.noten.length, 46);
  assert.equal(s.noten[f[0][0] - 1].m, noten[f[0][0] - 1].m + f[0][1]);
});

test("Vokale der Silben, wie sie gesungen werden", () => {
  assert.deepEqual(["Stil-", "hei-", "schläft,", "Ruh!", "Holz"].map(vokalVon), ["i", "a", "ä", "u", "o"]);
});

test("Im Finale spielen alle elf Stimmen des Stücks; jeder Klang aus dem Drehbuch hat Töne oder ein Geräusch", () => {
  assert.deepEqual(Object.keys(COMBO).sort(), song.parts.map((p) => p.id).sort());
  for (const s of d.szene) for (const kl of s.klang || []) {
    assert.ok(KLANG_ARTEN.includes(kl.art));
    if (GERAEUSCHE[kl.art] || kl.art === "brumm") continue;
    const n = klangNoten(song, kl);
    assert.ok(n.length > 0, `Szene ${s.nr}, ${kl.art}: keine Töne`);
    assert.ok(n.every((x) => Number.isInteger(x.m) && x.t >= 0 && x.d > 0), `Szene ${s.nr}, ${kl.art}`);
  }
});

test("Geräusche: zwei Kanäle, Spitze 1, so lang wie bestellt und jedes Mal gleich", () => {
  for (const [name, machen] of Object.entries(GERAEUSCHE)) {
    const [l, r] = machen(1.2), [l2] = machen(1.2);
    let s = 0;
    for (const v of l) s = Math.max(s, Math.abs(v));
    for (const v of r) s = Math.max(s, Math.abs(v));
    assert.ok(Math.abs(s - 1) < 1e-6, `${name}: Spitze ${s}`);
    assert.ok(l.length === r.length && l.length >= 0.09 * SR && l.length <= 1.2 * SR + 1, `${name}: Länge`);
    assert.deepEqual(l.slice(0, 2000), l2.slice(0, 2000), `${name}: nicht wiederholbar`);
  }
});

test("Dreh: Ton der Seite nur, wo Film und Seite gemeinsam weiterlaufen", () => {
  const film = new Film(d);
  const z = new Sitzung(film, null);
  const bild = (f, tau, stumm = false) => z.bilder.push({ f, tau, stumm });
  for (let i = 0; i < 30; i++) bild(300 + i, 5 + i / 30);
  for (let i = 30; i < 60; i++) bild(300 + i, 20 + i / 30);             // Sprung auf der Seite
  for (let i = 60; i < 72; i++) bild(300 + i, 30 + (i * 12) / 30, true);   // Zeitraffer
  const s = z.stuecke();
  assert.equal(s.length, 2);
  assert.deepEqual([s[0].t, s[0].tau, s[0].dauer], [10, 5, 1]);
  assert.deepEqual([s[1].t, Math.round(s[1].tau * 1000) / 1000, s[1].dauer], [11, 21, 1]);
  assert.equal(z.filmZeit(5.5), 10.5);
  assert.equal(Math.round(z.filmZeit(21.5) * 1000) / 1000, 11.5);
  assert.equal(z.filmZeit(12), null);
});

test("Stellen: jede Szene mit Seitenbildern hat ihre Namen (Schnittstelle zur Bühne)", () => {
  assert.deepEqual(Object.keys(STELLEN).map(Number), [2, 3, 4, 5, 6, 7, 9, 10, 11, 12]);
  assert.ok(STELLEN[2].includes("kachelSopran") && STELLEN[12].includes("medaille"));
});

test("Übergabe an die Bühne: Zeiten ab Filmanfang, Silben aus den gesungenen Tönen, nur Zeilen mit Sprecher", () => {
  const p = auswahl(d, [5, 6]);
  // künstlicher Lauf: je Silbe die Zahl ihrer Töne, jeder eine halbe Sekunde
  const anzahl = p.szene.flatMap((s) => s.zeile).filter((z) => z.wer === "silben").reduce((a, z) => a + toene(z), 0);
  const lauf = { T0: 8.2, noten: Array.from({ length: anzahl }, (_, i) => ({ t: i * 0.5, d: 0.5 })),
    tipps: [[{ t: 2.83333, ziel: "fertig", x: 1, y: 2 }], []], wische: [[{ t: 19.2, dauer: 0.5, x0: 120, y: 400, x1: 224 }], []], stellen: [{ fertig: [{ ab: 0, x: 1, y: 2, w: 3, h: 4 }] }, {}],
    ansichten: [[{ ab: 0, id: "blatt" }], []], ereignisse: [[{ t: 1.00049, art: "klick", nr: 5 }], []] };
  const f = filmDaten(p, lauf, {}, { K: [], KE: [], gesang: [] });
  assert.equal(f.fps, 30);
  assert.equal(f.dauer, 31);
  assert.deepEqual(f.szenen.map((s) => [s.nr, s.start, s.ende, s.bilder]), [[5, 0, 20, 600], [6, 20, 31, 330]]);
  const alle = f.szenen.flatMap((s) => s.zeilen);
  assert.equal(alle.length, p.szene.flatMap((s) => s.zeile).filter((z) => gesprochen(z) || z.wer === "silben").length);
  assert.equal(f.szenen[1].zeilen[0].t, 20);
  const stille = f.szenen[0].zeilen.find((z) => z.wer === "silben");
  assert.deepEqual(stille.silben[0], { t: 8.2, dauer: 1, text: "Stil-" });   // „Stil-“ hat zwei Töne
  assert.deepEqual(stille.silben[1], { t: 9.2, dauer: 0.5, text: "le " });
  assert.equal(f.szenen[0].tipps[0].t, 2.833);
  assert.equal(f.szenen[0].wische[0].x1, 224);
  assert.deepEqual(f.szenen[0].ansichten, [{ ab: 0, id: "blatt" }]);
  // aus dem Lauf und aus dem Drehbuch (Klänge mit Bewegung: Saite und Klavier sind Musik und kein Ereignis), nach der Zeit
  assert.deepEqual(f.szenen[0].ereignisse, [{ t: 1, art: "klick", nr: 5 }]);
  assert.deepEqual(f.szenen[1].ereignisse.map((e) => [e.t, e.art]), [[28.45, "glocke"]]);
});

test("Filmseite: Dauer, Ende von Teil 1 und Text zum Nachlesen stimmen mit dem Drehbuch überein", () => {
  const seite = readFileSync(new URL("../docs/film/index.html", import.meta.url), "utf8");
  assert.equal(filmSeite(seite, d), seite, "die Filmseite ist veraltet: node film/bauen.mjs --filmseite, dann python3 tools/stempel.py");
  assert.equal(teil1Ende(d), filmSekunden(szene(9).film), "Teil 2 beginnt mit dem Gesangstrainer");
  assert.match(seite, /<meta name="vk-film-teil1" content="99">/);
  // jeder gesprochene Satz steht zum Lesen da
  for (const s of d.szene) for (const z of s.zeile) if (gesprochen(z)) assert.ok(seite.includes(`</b> ${z.text}</p>`), `„${z.text}“ fehlt`);
  // „Jetzt deine Stimme wählen“ führt zu den Kacheln des Stücks
  assert.match(seite, new RegExp(`href="\\.\\./#${d.stueck}"`));
  assert.match(readFileSync(new URL("../docs/index.html", import.meta.url), "utf8"), new RegExp(`id="${d.stueck}"`));
});

test("Filmseite: gesungene Zeilen werden zu lesbarem Text, ohne Silbenstriche", () => {
  assert.deepEqual(leseZeilen(szene(12)).slice(0, 1), [{ wer: "Gesang", text: "Schlaf in himmlischer Ruh, schlaf in himmlischer Ruh!" }]);
  assert.equal(uhr(99), "1:39");
});

test("Film gesehen: erst am Ende von Teil 1, und Vorspulen allein zählt nicht", () => {
  const gespielt = (...a) => ({ length: a.length, start: (i) => a[i][0], end: (i) => a[i][1] });
  assert.equal(teil1Gesehen(gespielt([0, 98]), 99, 98), false, "noch nicht dort");
  assert.equal(teil1Gesehen(gespielt([0, 99.2]), 99, 99.2), true);
  assert.equal(teil1Gesehen(gespielt([150, 160]), 99, 160), false, "gleich nach hinten gespult");
  assert.equal(teil1Gesehen(gespielt([0, 30], [90, 100]), 99, 100), false, "weniger als die Hälfte davor");
  assert.equal(teil1Gesehen(gespielt([0, 45], [90, 100]), 99, 100), true);
});
