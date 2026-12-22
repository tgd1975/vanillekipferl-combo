// Notenlesetrainer: das Zeichnen (docs/lesen/zeile.js) ohne Browser – jede Note jedes Bereichs sitzt im SVG auf ihrem Platz,
// mit ihren Hilfslinien und dem Vorzeichen; die Farben kommen nie aus dem SVG (nur aus lesen.css), damit Noten nie gefärbt sind.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as N from "../docs/js/notenlesen.js";
import { NOTENZEICHEN } from "../docs/js/notenzeichen.js";
import { LS, HALB, TAKT, ZIEL_X, KOPF_BREITE, bahnGeometrie, TEMPO_REIHE, bereichPlaetze, noteSvg, platzSvg, bahnSvg, zeilenSvg, rueckSvg, liniernSvg, geometrie } from "../docs/lesen/zeile.js";

const zahlen = (s, re) => [...s.matchAll(re)].map((m) => +m[1]);
const kopf = (svg) => { const m = /class="nkopf" transform="translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(svg); return { x: +m[1], y: +m[2] }; };
const vz = (svg) => { const m = /<path class="vz" transform="translate\((-?[\d.]+) (-?[\d.]+)\)[^"]*" d="([^"]*)"/.exec(svg); return m && { x: +m[1], y: +m[2], d: m[3] }; };
const nah = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.011, `${msg}: ${a} ≠ ${b}`);
const alleNoten = () => [...N.bereichNoten("alle", 0), ...N.bereichNoten("alle", 1), ...N.bereichNoten("alle", -1)];

test("jede Note jedes Bereichs sitzt auf ihrem Platz in der Zeile", () => {
  for (const bereich of N.BEREICHE) {
    const geo = bahnGeometrie(bereich), y0 = geo.y(0);
    for (const vzNr of [0, 1, -1]) for (const n of N.bereichNoten(bereich, vzNr)) {
      const svg = noteSvg(n, geo), k = kopf(svg);
      nah(k.y, y0 - n.platz * HALB, `${bereich} ${n.id} ${n.antwort}`);      // ein Platz = ein halber Linienabstand über der untersten Linie
      assert.ok(k.y - LS > 0 && k.y + LS < geo.hoehe, `${bereich} ${n.id} liegt in der Zeichenfläche`);
    }
  }
});

test("die Noten der Konzept-Randfälle: c' auf der ersten Hilfslinie, g' auf der zweiten Linie, c''' auf der zweiten Hilfslinie oben, c unter der vierten", () => {
  const geo = bahnGeometrie("alle"), nach = (id) => N.bereichNoten("alle").find((n) => n.id === id);
  const linie = (nr) => geo.y(2 * (nr - 1));            // Linie 1 = unterste
  const hl = (svg) => zahlen(svg, /<line class="hl"[^>]*y1="(-?[\d.]+)"/g);
  let svg = noteSvg(nach("c'"), geo);
  nah(kopf(svg).y, geo.y(-2), "c' Kopf"); assert.deepEqual(hl(svg).map((y) => +y.toFixed(2)), [+geo.y(-2).toFixed(2)]);
  nah(kopf(svg).y - linie(1), HALB * 2, "c' liegt einen Linienabstand unter der untersten Linie");
  svg = noteSvg(nach("g'"), geo); nah(kopf(svg).y, linie(2), "g' auf der zweiten Linie"); assert.equal(hl(svg).length, 0);
  svg = noteSvg(nach("c'''"), geo); nah(kopf(svg).y, geo.y(12), "c''' Kopf");
  assert.deepEqual(hl(svg).map((y) => +y.toFixed(2)), [+geo.y(10).toFixed(2), +geo.y(12).toFixed(2)]);
  nah(kopf(svg).y, linie(5) - 2 * LS, "c''' zwei Linienabstände über der obersten Linie");
  svg = noteSvg(nach("c"), geo);
  assert.deepEqual(hl(svg).map((y) => +y.toFixed(2)), [-2, -4, -6, -8].map((p) => +geo.y(p).toFixed(2)), "vier Hilfslinien");
  nah(kopf(svg).y, geo.y(-9), "c hängt unter der vierten Hilfslinie"); assert.ok(kopf(svg).y > geo.y(-8));
});

test("Hilfslinien: so viele wie die Logik sagt, im Abstand eines Linienabstands, nie auf einem Platz dazwischen", () => {
  for (const n of alleNoten()) {
    const geo = bahnGeometrie("alle"), ys = zahlen(noteSvg(n, geo), /<line class="hl"[^>]*y1="(-?[\d.]+)"/g);
    assert.equal(ys.length, n.hilfslinien.n, `${n.id} ${n.antwort}`);
    ys.forEach((y, i) => nah(y, n.hilfslinien.richtung < 0 ? geo.y(-2 - 2 * i) : geo.y(10 + 2 * i), `${n.id} Hilfslinie ${i + 1}`));
    if (ys.length) { // die Note liegt auf der letzten oder direkt daneben, nie weiter als eine Linie weg
      const k = kopf(noteSvg(n, geo)).y, letzte = ys[ys.length - 1];
      assert.ok(Math.abs(k - letzte) <= HALB + 0.01, `${n.id} ${n.antwort}`);
    }
  }
});

test("Vorzeichen: Kreuz und B stehen links vom Kopf auf seiner Höhe, mit den Zeichen aus LilyPond", () => {
  const geo = bahnGeometrie("alle");
  for (const n of alleNoten()) {
    const svg = noteSvg(n, geo), v = vz(svg), k = kopf(svg);
    if (n.vz === 0) { assert.equal(v, null, `${n.id} ohne Vorzeichen`); continue; }
    assert.ok(v, `${n.id} ${n.antwort}`);
    assert.equal(v.d, NOTENZEICHEN[n.vz > 0 ? "kreuz" : "be"].d, `${n.id} ${n.antwort}`);
    nah(v.y, k.y, `${n.antwort}: Vorzeichen auf der Höhe der Note`); assert.ok(v.x < k.x, `${n.antwort}: links vom Kopf`);
  }
  // Cis und Des sehen verschieden aus (Kreuz auf C, B auf D), liegen aber auf verschiedenen Plätzen
  const cis = noteSvg(N.note(-2, 1), geo), des = noteSvg(N.note(-1, -1), geo);
  assert.notEqual(vz(cis).d, vz(des).d); assert.notEqual(kopf(cis).y, kopf(des).y);
});

test("die Bahn: fünf Linien, Schlüssel auf der G-Linie, Ziellinie, Taktstriche; die Höhe hängt am Bereich, nicht an den Noten", () => {
  for (const bereich of N.BEREICHE) {
    const geo = bahnGeometrie(bereich);
    const noten = N.ziehen({ satz: { vorzeichen: "ohne", bereich }, zufall: () => 0.3 });
    const svg = bahnSvg(bereich, noten);
    assert.equal(svg.match(/<line class="linie"/g).length, 5);
    assert.deepEqual(zahlen(svg, /<line class="linie"[^>]*y1="(-?[\d.]+)"/g).map((y) => +y.toFixed(2)), [0, 2, 4, 6, 8].map((p) => +geo.y(p).toFixed(2)));
    assert.equal(svg.match(/class="takt"/g).length, 20);
    assert.equal(svg.match(/class="platz"/g).length, 20);
    assert.match(svg, new RegExp(`<line class="ziel" x1="${ZIEL_X}" x2="${ZIEL_X}"`));
    assert.match(svg, new RegExp(`viewBox="0 0 ${+geo.breite.toFixed(2)} ${+geo.hoehe.toFixed(2)}"`));
    assert.equal(bahnSvg(bereich, []).match(/viewBox="[^"]*"/)[0], svg.match(/viewBox="[^"]*"/)[0], "gleiche Höhe mit und ohne Noten");
    for (const id of ["band", "strom", "marken", "rueck"]) assert.match(svg, new RegExp(`id="${id}"`));
    const sch = /<path class="schluessel" transform="translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(svg);
    nah(+sch[2], geo.y(2), "Schlüssel auf der G-Linie");
    // die k-te Note steht k Takte hinter der ersten
    assert.deepEqual(zahlen(svg, /class="platz" transform="translate\((-?[\d.]+) 0\)"/g).slice(0, 3), [0, TAKT, 2 * TAKT]);
  }
  // höher Bereich = höhere Zeile
  assert.ok(bahnGeometrie("alle").hoehe > bahnGeometrie("darueber").hoehe && bahnGeometrie("darueber").hoehe > bahnGeometrie("kern").hoehe - 0.01);
  assert.deepEqual(bereichPlaetze("kern"), { min: -2, max: 5 }); assert.deepEqual(bereichPlaetze("alle"), { min: -9, max: 12 });
});

test("die Zeichnung kennt keine Farben: Linien, Schlüssel und Noten tragen nur Klassen (lesen.css färbt rein schwarz oder weiß)", () => {
  const noten = alleNoten();
  for (const svg of [bahnSvg("alle", noten), zeilenSvg(noten), noteSvg(noten[0], bahnGeometrie("alle")), liniernSvg(geometrie({ min: -2, max: 5, breite: 100 })), rueckSvg("kern", 14)])
    assert.ok(!/#[0-9a-fA-F]{3,6}\b|rgba?\(|\bfill=|\bstroke=|\bstyle=|\bcolor=/.test(svg), "keine Farben im SVG");
});

test("kleine Zeilen: Namen unter den Noten, bei vielen Noten mehrere Zeilen mit Schlüssel", () => {
  const noten = N.bereichNoten("alle");
  const svg = zeilenSvg(noten, { proZeile: 8 }), zeilen = svg.match(/<svg /g).length;
  assert.equal(zeilen, 3);   // 22 Noten zu je 8
  assert.equal((svg.match(/class="schluessel"/g) || []).length, 3);
  for (const n of noten) assert.ok(svg.includes(`>${n.name}</text>`), n.name);
  assert.equal(zeilenSvg([]), "");
  assert.ok(!zeilenSvg(noten.slice(0, 3), { namen: false }).includes("class=\"name\""));
  assert.match(zeilenSvg(noten.slice(0, 2)), /aria-label="[^"]*C, D"/);
});

test("Rückmeldung: Band, Haken und die Punkte der Note", () => {
  const s = rueckSvg("kern", 14);
  assert.match(s, /✓/); assert.match(s, />\+14</); assert.match(s, /class="band blitz"/);
});

test("die Karte „Das noch nicht“ zeichnet genau die Töne der Runde, jeden auf seinem Platz", () => {
  const noten = N.bereichNoten("kern"), erg = [];
  for (let i = 0; i < 20; i++) { const note = noten[(i * 3) % noten.length]; erg.push({ note, richtig: i % 4 !== 0, sek: 1, punkte: 0 }); }
  const a = N.rundeAuswerten(erg), svg = zeilenSvg(a.nochNicht.slice(0, 8), { proZeile: 8, namen: true });
  const ys = zahlen(svg, /class="nkopf" transform="translate\(-?[\d.]+ (-?[\d.]+)\)/g);
  const soll = a.nochNicht.slice(0, 8);
  assert.equal(ys.length, soll.length, "ein Notenkopf je Ton mit Fehler");
  assert.ok(soll.length >= 2);
  for (let i = 1; i < soll.length; i++) nah(ys[0] - ys[i], (soll[i].platz - soll[0].platz) * HALB, `Platz von ${soll[i].id} gegenüber ${soll[0].id}`);
  assert.deepEqual([...svg.matchAll(/class="name"[^>]*>([^<]+)</g)].map((m) => m[1]), soll.map((n) => n.name));
});

test("Stufe 2: die Merkhilfe zeichnet ein Set mit Kreuz und B – jede Note mit ihrem Zeichen und Namen unter sich", () => {
  const vorrat = N.tonvorrat({ vorzeichen: "gemischt", bereich: "alle" }).sort((a, b) => a.platz - b.platz || a.vz - b.vz);
  assert.equal(vorrat.length, 52);
  const svg = zeilenSvg(vorrat, { proZeile: 9, namen: true });
  assert.equal([...svg.matchAll(/class="nkopf"/g)].length, 52, "ein Kopf je Note");
  assert.equal([...svg.matchAll(/class="vz"/g)].length, 30, "15 Kreuze und 15 B");
  const kreuz = NOTENZEICHEN.kreuz.d, be = NOTENZEICHEN.be.d;
  assert.equal(svg.split(`d="${kreuz}"`).length - 1, 15); assert.equal(svg.split(`d="${be}"`).length - 1, 15);
  for (const n of vorrat) assert.ok(svg.includes(`>${n.name}</text>`), `${n.name} steht unter seiner Note`);
  assert.ok(!/#[0-9a-fA-F]{3,6}\b|rgba?\(|\bfill=|\bstroke=|\bstyle=|\bcolor=/.test(svg), "keine Farben im SVG");
});

// Die Ränder jeder Note einer kleinen Zeile aus dem SVG gelesen: Kopf, Vorzeichen, Hilfslinien (absolute x der Zeile)
function randlagen(svg) {
  const aus = [];
  for (const zeile of svg.split("</svg>")) {
    const noten = [...zeile.matchAll(/<g transform="translate\((-?[\d.]+) 0\)">(<g class="note".*?)<text/g)].map((m) => {
      const cx = +m[1], g = m[2];
      const v = /<path class="vz" transform="translate\((-?[\d.]+) [^)]*\) scale\(([\d.]+)/.exec(g), vd = /<path class="vz"[^>]*d="([^"]*)"/.exec(g);
      const hl = [...g.matchAll(/<line class="hl" x1="(-?[\d.]+)" x2="(-?[\d.]+)"/g)].map((h) => [cx + +h[1], cx + +h[2]]);
      const kopf = [cx - KOPF_BREITE / 2, cx + KOPF_BREITE / 2];
      let vzL = null, vzR = null;
      if (v) { const name = vd[1] === NOTENZEICHEN.kreuz.d ? "kreuz" : "be", sk = +v[2]; vzL = cx + +v[1] + NOTENZEICHEN[name].box[0] * sk; vzR = cx + +v[1] + NOTENZEICHEN[name].box[2] * sk; }
      const links = Math.min(kopf[0], vzL ?? Infinity, ...hl.map((h) => h[0])), rechts = Math.max(kopf[1], ...hl.map((h) => h[1]));
      return { cx, kopf, vzL, vzR, hl, links, rechts };
    });
    if (noten.length) aus.push(noten);
  }
  return aus;
}

test("Stufe 2: auf den kleinen Zeilen bleibt vor jedem Vorzeichen Luft zum Kopf davor, und die Hilfslinien benachbarter Noten laufen nie zusammen", () => {
  const halb = KOPF_BREITE / 2;
  for (const bereich of N.BEREICHE) for (const vorzeichen of N.VORZEICHEN) {
    const vorrat = N.tonvorrat({ vorzeichen, bereich }).sort((a, b) => a.platz - b.platz || a.vz - b.vz);
    for (const proZeile of [5, 7, 8]) {
      const reihen = randlagen(zeilenSvg(vorrat, { proZeile, namen: true }));
      assert.equal(reihen.flat().length, vorrat.length);
      for (const zeile of reihen) for (let i = 1; i < zeile.length; i++) {
        const a = zeile[i - 1], b = zeile[i], was = `${bereich} ${vorzeichen} ${proZeile}/Zeile, Note ${i}`;
        assert.ok(b.links - a.rechts >= halb - 0.02, `${was}: zwischen den Rändern nur ${(b.links - a.rechts).toFixed(1)} statt ${halb.toFixed(1)}`);
        if (b.vzL !== null) assert.ok(b.vzL - a.kopf[1] >= halb - 0.02, `${was}: das Vorzeichen stößt an den Kopf davor (${(b.vzL - a.kopf[1]).toFixed(1)})`);
        if (a.hl.length && b.hl.length) assert.ok(b.hl[0][0] - a.hl[0][1] >= halb - 0.02, `${was}: die Hilfslinien laufen zusammen`);
        assert.ok(b.cx - a.cx >= 3.9 * LS - 0.02, `${was}: Mitte zu Mitte mindestens 3,9 Linienabstände`);
      }
    }
  }
});

test("Stufe 2: Zeilen mit und ohne Vorzeichen haben denselben Maßstab (gleich breit), und ohne Vorzeichen bleibt der Abstand wie bisher", () => {
  const vorrat = N.tonvorrat({ vorzeichen: "gemischt", bereich: "alle" }).sort((a, b) => a.platz - b.platz || a.vz - b.vz);
  const breiten = [...zeilenSvg(vorrat, { proZeile: 7 }).matchAll(/viewBox="0 0 ([\d.]+) /g)].map((m) => +m[1]);
  assert.ok(breiten.length > 1 && new Set(breiten).size === 1, "alle Zeilen gleich breit");
  const stamm = N.bereichNoten("kern", 0).slice(0, 6), mitten = randlagen(zeilenSvg(stamm, { proZeile: 8 }))[0].map((x) => x.cx);
  for (let i = 1; i < mitten.length; i++) nah(mitten[i] - mitten[i - 1], 3.9 * LS, "Stammtöne wie bisher im Abstand 3,9");
});

test("Stufe 3: die Bahn der Challenge hat eine eigene Reihe für die Tempoangabe (mit „accel.“), die der Lernrunde nicht; ein Platz trägt Strich und Note", () => {
  const noten = N.bereichNoten("kern").slice(0, 3);
  const lern = bahnSvg("kern", noten), chal = bahnSvg("kern", noten, { tempo: true });
  assert.ok(!lern.includes('id="tempoName"')); assert.ok(chal.includes('id="tempoName"') && chal.includes('id="accel"'));
  const hoehe = (svg) => +/data-h="([\d.]+)"/.exec(svg)[1];
  nah(hoehe(chal) - hoehe(lern), TEMPO_REIHE, "die Reihe der Tempoangabe kommt oben dazu");
  // ein nachgehängter Platz sieht aus wie einer der Bahn: ein Strich hinter der Note, die Note an Stelle k
  noten.forEach((n, k) => { assert.ok(chal.includes(platzSvg(n, k, "kern", true)), `Platz ${k}`); assert.ok(lern.includes(platzSvg(n, k, "kern")), `Platz ${k} (Lernrunde)`); });
  const p = platzSvg(noten[0], 5, "kern"); assert.match(p, /<line class="takt" data-k="5" x1="330"/); assert.match(p, /<g class="platz" transform="translate\(300 0\)" data-k="5">/);
  // die Tempoangabe sitzt ganz oben, über den Zeichen ✓ ✗ der Noten, und trägt keine Farbe
  const y = +/<text id="tempoAngabe"[^>]* y="([\d.]+)"/.exec(chal)[1], zeichen = +/<text class="m-zeichen"[^>]* y="([\d.]+)"/.exec(chal)[1];
  assert.ok(y < zeichen - LS, `Tempoangabe (y ${y}) über der Reihe der Zeichen (${zeichen})`); assert.ok(zeichen < bahnGeometrie("kern", true).y(8), "die Zeichen über der obersten Linie");
  assert.ok(!/<text id="tempoAngabe"[^>]*(fill|stroke|style)=/.test(chal));
  nah(zeichen - +/<text class="m-zeichen"[^>]* y="([\d.]+)"/.exec(lern)[1], TEMPO_REIHE, "die Zeichen rücken um die Reihe nach unten");
});

test("Stufe 3: richtig in der Challenge – Band und Haken ohne Punkte", () => {
  const mit = rueckSvg("kern", 14), ohne = rueckSvg("kern", null, true);
  assert.ok(mit.includes("+14") && !ohne.includes("m-plus") && ohne.includes("m-haken") && ohne.includes("band blitz"));
});
