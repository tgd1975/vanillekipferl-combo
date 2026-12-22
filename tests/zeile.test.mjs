// Notenlesetrainer: das Zeichnen (docs/lesen/zeile.js) ohne Browser – jede Note jedes Bereichs sitzt im SVG auf ihrem Platz,
// mit ihren Hilfslinien und dem Vorzeichen; die Farben kommen nie aus dem SVG (nur aus lesen.css), damit Noten nie gefärbt sind.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as N from "../docs/js/notenlesen.js";
import { LS, HALB, TAKT, ZIEL_X, KOPF_BREITE, bahnGeometrie, TEMPO_REIHE, bereichPlaetze, noteSvg, platzSvg, bahnSvg, zeilenSvg, rueckSvg, liniernSvg, geometrie, reichtBis } from "../docs/lesen/zeile.js";
import { NOTENZEICHEN } from "../docs/js/notenzeichen.js";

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

// ---------------------------------------------------------------- Karte „Meine Noten“ (Stufe 5)
import { karteGruppenSvg, karteUmbruch, karteZeileSvg, karteSpalte, KARTE_MIN_PX, MARKEN_ZEICHEN } from "../docs/lesen/zeile.js";
const STAENDE = ["sitzt", "geht", "unsicher", "neu"];
const reihum = (n) => STAENDE[(n.platz + 100 + (n.vz + 1) * 3) % 4];   // von der Note abhängig, aber nicht von ihrem Platz allein
const gruppen = () => N.karteNoten().map((g) => g.noten);

test("Karte: jede der 52 Noten steht auf ihrem Platz, mit ihrem Vorzeichen, und hat genau eine Marke darunter", () => {
  const alle = karteGruppenSvg(gruppen(), reihum, { px: 820, umbruch: false });
  assert.equal(alle.length, 3);
  let zahl = 0;
  alle.forEach((zeilen, g) => {
    assert.equal(zeilen.length, 1);
    const svg = zeilen[0].svg, noten = gruppen()[g];
    assert.equal([...svg.matchAll(/class="note"/g)].length, noten.length, `Gruppe ${g}: eine Note je Spalte`);
    assert.equal([...svg.matchAll(/<g class="k-(sitzt|geht|unsicher|neu)"/g)].length, noten.length, `Gruppe ${g}: eine Marke je Note`);
    const hoehe = zeilen[0].h;
    for (const n of noten) {
      zahl++;
      const mark = new RegExp(`<g class="k-(\\w+)" transform="translate\\((-?[\\d.]+) (-?[\\d.]+)\\)" data-id="${n.id.replace(/'/g, "'")}">`).exec(svg);
      assert.ok(mark, `Marke für ${n.id}`);
      assert.equal(mark[1], reihum(n), `${n.id}: der Stand der Marke`);
      assert.ok(+mark[3] > hoehe - 3.5 * LS && +mark[3] < hoehe, `${n.id}: die Marke steht unter der Zeile`);
    }
  });
  assert.equal(zahl, 52);
  // Spalten: Note und Marke einer Note stehen genau untereinander, die Spalten sind gleich breit und liegen in der Reihenfolge der Noten
  const svg = alle[1][0].svg, noten = gruppen()[1], spalte = karteSpalte(noten);
  const gruppenX = [...svg.matchAll(/<g transform="translate\((-?[\d.]+) 0\)"><g class="note"/g)].map((m) => +m[1]);
  const markenX = noten.map((n) => +new RegExp(`transform="translate\\((-?[\\d.]+) -?[\\d.]+\\)" data-id="${n.id}"`).exec(svg)[1]);
  assert.deepEqual(gruppenX, markenX, "Note und Marke in einer Spalte");
  gruppenX.slice(1).forEach((x, i) => nah(x - gruppenX[i], spalte, `Spalte ${i + 1}`));
});

test("Karte: die Noten sind dieselben wie auf der Bahn und nie gefärbt – der Stand steht nur in den Marken, nicht in den Noten", () => {
  karteGruppenSvg(gruppen(), reihum, { px: 820, umbruch: false }).forEach((zeilen, g) => {
    const svg = zeilen[0].svg, noten = gruppen()[g], ps = noten.map((n) => n.platz);
    assert.doesNotMatch(svg, /(fill|stroke|color)=|style="[^"]*(fill|stroke|color)/, "keine Farben im SVG außer den Schriftgrößen der Marken");
    // alles in den Noten (Gruppe .note) ist ein Pfad der Schrift oder eine Hilfslinie – ohne Klasse des Stands
    for (const note of svg.match(/<g class="note"[\s\S]*?<\/g><\/g>/g)) assert.doesNotMatch(note, /k-(sitzt|geht|unsicher|neu)|style=/);
    // das Notenbild gleicht dem der Bahn: dieselbe Funktion, dieselben Pfade für Kopf, Kreuz und B
    const geo = geometrie({ min: Math.min(...ps), max: Math.max(...ps), oben: 0.4 * LS, unten: 0, breite: 1, ...reichtBis(noten) });
    for (const n of noten) assert.ok(svg.includes(noteSvg(n, geo)), `${n.id}: dieselbe Note wie auf der Bahn`);
  });
  assert.deepEqual(MARKEN_ZEICHEN, { sitzt: "✓", geht: "~", unsicher: "!", neu: "" });
  const eine = karteZeileSvg(N.bereichNoten("kern"), reihum, { breite: 400, spalte: 34, beschreibung: "x" }).svg;
  assert.equal((eine.match(/>✓</g) || []).length + (eine.match(/>~</g) || []).length + (eine.match(/>!</g) || []).length + (eine.match(/<g class="k-neu"/g) || []).length, 8, "jede Note ein Zeichen oder ein leerer Ring");
  assert.ok(!/k-neu"[^>]*>(?:(?!<\/g>).)*<text/.test(eine), "neu ist ein leerer Ring ohne Zeichen");
});

test("Karte: hat eine Note weniger als 20 px Breite, bricht die Zeile um (c bis h', c'' bis c'''); sonst bleibt sie eine Zeile", () => {
  const [ohne, kreuz, be] = gruppen();
  assert.equal(KARTE_MIN_PX, 20);
  // am Handy hochkant: die 22 Stammtöne brechen um, mit Kreuz und B (15) bleibt es bei einer Zeile
  for (const px of [335, 344, 352]) {
    const u = karteUmbruch(ohne, px);
    assert.equal(u.length, 2, `ohne bei ${px}px`); assert.deepEqual(u.map((z) => z.length), [14, 8]);
    assert.equal(u[0][0].id, "c"); assert.equal(u[0][13].id, "h'"); assert.equal(u[1][0].id, "c''"); assert.equal(u[1][7].id, "c'''");
    assert.equal(karteUmbruch(kreuz, px).length, 1, `Kreuz bei ${px}px`); assert.equal(karteUmbruch(be, px).length, 1, `B bei ${px}px`);
  }
  assert.equal(karteUmbruch(ohne, 820).length, 1, "am Rechner steht alles in einer Zeile");
  // die Grenze: genau 20 px je Note bricht nicht um
  const breite = (noten) => { const z = karteGruppenSvg([noten], reihum, { px: 1000, umbruch: false })[0][0]; return z.w; };
  const grenze = (noten) => (KARTE_MIN_PX * breite(noten)) / karteSpalte(noten);
  assert.equal(karteUmbruch(ohne, grenze(ohne) + 0.5).length, 1); assert.equal(karteUmbruch(ohne, grenze(ohne) - 0.5).length, 2);
  assert.equal(karteUmbruch(kreuz, grenze(kreuz) + 0.5).length, 1); assert.equal(karteUmbruch(kreuz, grenze(kreuz) - 0.5).length, 2);
  const kreuzUm = karteUmbruch(kreuz, 200); assert.deepEqual(kreuzUm.map((z) => z.length), [10, 5], "auch mit Vorzeichen bricht es bei c'' um");
  // die beiden Zeilen einer Gruppe haben denselben Maßstab (gleiche Breite), und alle 22 Noten sind da
  const zeilen = karteGruppenSvg(gruppen(), reihum, { px: 335 });
  assert.equal(zeilen[0].length, 2); assert.equal(zeilen[1].length, 1); assert.equal(zeilen[2].length, 1);
  assert.equal(zeilen[0][0].w, zeilen[0][1].w);
  assert.equal(zeilen[0].reduce((a, z) => a + (z.svg.match(/class="note"/g) || []).length, 0), 22);
  assert.match(zeilen[0][0].svg, /Zeile 1 von 2/); assert.match(zeilen[0][1].svg, /Zeile 2 von 2/);
  // Gruppen, die in einer Zeile bleiben, sind gleich breit: dieselbe Notengröße (Kreuz und B)
  assert.equal(zeilen[1][0].w, zeilen[2][0].w);
  const quer = karteGruppenSvg(gruppen(), reihum, { px: 400, umbruch: false });   // quer nie umbrechen (an der Höhe gebunden)
  assert.deepEqual(quer.map((z) => z.length), [1, 1, 1]); assert.equal(quer[0][0].w, quer[1][0].w); assert.equal(quer[1][0].w, quer[2][0].w);
});

test("Karte: jede Marke hat einen Namen für Screenreader und Mausanzeige (Note und Stand), die Zeile eine Beschreibung", () => {
  const z = karteGruppenSvg(gruppen(), reihum, { px: 820, umbruch: false, name: (i) => `Zeile ${i}` })[0][0].svg;
  assert.match(z, /<title>C klein: (sitzt|geht|unsicher|noch nie gefragt)<\/title>/); assert.match(z, /role="img" aria-label="Zeile 0: C klein /);
  assert.match(z, /<title>H zweigestrichen: /); assert.match(z, /<title>C dreigestrichen: /);
  const k = karteGruppenSvg(gruppen(), reihum, { px: 820, umbruch: false })[1][0].svg, b = karteGruppenSvg(gruppen(), reihum, { px: 820, umbruch: false })[2][0].svg;
  assert.match(k, /<title>Cis eingestrichen: /); assert.match(b, /<title>Des zweigestrichen: /); assert.doesNotMatch(k + b + z, /<title>[^<]*'/, "kein „cis'“ im Titel");
  assert.equal([...z.matchAll(/<title>/g)].length, 22);
});

test("Karte: dieselben Abstände wie auf den kleinen Zeilen – kein Kreuz und kein B stößt an den Kopf davor, die Hilfslinien laufen nie zusammen (alle drei Gruppen, ein- und zweizeilig)", () => {
  const halb = KOPF_BREITE / 2;
  for (const px of [335, 820]) for (const umbruch of [true, false, "alle"]) {
    karteGruppenSvg(gruppen(), reihum, { px, umbruch }).forEach((zeilen, g) => zeilen.forEach((z, j) => {
      const reihe = randlagen(z.svg.replace(/<\/g><\/g><\/g>(?=<g transform|<g class="marken-reihe")/g, "</g></g><text></text></g>"))[0];   // `randlagen` liest bis zum Namen unter der Note; die Karte hat keinen, also ein leeres Textstück als Marke
      assert.ok(reihe.length >= 5);
      for (let i = 1; i < reihe.length; i++) {
        const a = reihe[i - 1], b = reihe[i], was = `Gruppe ${g}, Zeile ${j}, Note ${i}, ${px}px`;
        assert.ok(b.links - a.rechts >= halb - 0.02, `${was}: zwischen den Rändern nur ${(b.links - a.rechts).toFixed(1)} statt ${halb.toFixed(1)}`);
        if (b.vzL !== null) assert.ok(b.vzL - a.kopf[1] >= halb - 0.02, `${was}: das Vorzeichen stößt an den Kopf davor`);
        if (a.hl.length && b.hl.length) assert.ok(b.hl[0][0] - a.hl[0][1] >= halb - 0.02, `${was}: die Hilfslinien laufen zusammen`);
        assert.ok(b.cx - a.cx >= 3.9 * LS - 0.02, `${was}: Mitte zu Mitte mindestens 3,9 Linienabstände`);
      }
    }));
  }
  // die Marken überlappen einander nie: ihr Durchmesser ist kleiner als die Spalte
  for (const noten of gruppen()) { const svg = karteGruppenSvg([noten], reihum, { px: 820, umbruch: false })[0][0].svg; const xs = [...svg.matchAll(/transform="translate\((-?[\d.]+) [\d.]+\)" data-id/g)].map((m) => +m[1]); xs.slice(1).forEach((x, i) => assert.ok(x - xs[i] >= karteSpalte(noten) - 0.02)); }
});

test("Karte: auf Wunsch (hochkant mit Platz) stehen alle drei Gruppen in zwei Zeilen – bis h' und ab c'' – im selben Maßstab", () => {
  const z = karteGruppenSvg(gruppen(), reihum, { px: 335, umbruch: "alle" });
  assert.deepEqual(z.map((g) => g.length), [2, 2, 2]);
  assert.deepEqual(z.map((g) => g.map((r) => (r.svg.match(/class="note"/g) || []).length)), [[14, 8], [10, 5], [10, 5]]);
  const breiten = z.flat().map((r) => r.w); assert.ok(breiten.every((w) => w === breiten[0]), "alle Zeilen gleich breit: gleicher Maßstab");
  // ohne den Wunsch bleibt es bei der Regel „unter 20 px“: Kreuz und B in einer Zeile
  assert.deepEqual(karteGruppenSvg(gruppen(), reihum, { px: 335 }).map((g) => g.length), [2, 1, 1]);
  assert.deepEqual(karteGruppenSvg(gruppen(), reihum, { px: 335, umbruch: false }).map((g) => g.length), [1, 1, 1]);
});

// ---------------------------------------------------------------- Bassschlüssel (Stufe 6)
import { schluesselRechts, karteTeilen, tonName } from "../docs/lesen/zeile.js";
const bassNoten = () => N.karteNoten("bass").map((g) => g.noten);

test("Bass: der Schlüssel sitzt auf der f-Linie (zweite von oben), seine Punkte um diese Linie; Bahn, Zeilen und Karte zeichnen ihn", () => {
  for (const bereich of N.BEREICHE) {
    const geo = bahnGeometrie(bereich, false, "bass"), noten = N.ziehen({ satz: { vorzeichen: "ohne", bereich, schluessel: "bass" }, zufall: () => 0.3 });
    const svg = bahnSvg(bereich, noten, { schluessel: "bass" });
    const sch = /<path class="schluessel" transform="translate\((-?[\d.]+) (-?[\d.]+)\)[^"]*" d="([^"]*)"/.exec(svg);
    nah(+sch[2], geo.y(6), "Bassschlüssel auf der zweiten Linie von oben");
    assert.equal(sch[3], NOTENZEICHEN.bassschluessel.d);
    assert.match(svg, /aria-label="Notenzeile im Bassschlüssel"/);
    for (const n of noten) assert.ok(svg.includes(noteSvg(n, geo)), `${n.id}: auf seinem Platz`);
  }
  assert.deepEqual(bereichPlaetze("kern", "bass"), { min: 3, max: 10 }); assert.deepEqual(bereichPlaetze("alle", "bass"), { min: -4, max: 17 });
  const zeile = zeilenSvg(N.bereichNoten("kern", 0, "bass"), { proZeile: 8 });
  assert.ok(zeile.includes(NOTENZEICHEN.bassschluessel.d) && !zeile.includes(NOTENZEICHEN.schluessel.d));
  assert.match(zeile, /aria-label="Noten im Bassschlüssel/);
  const karte = karteGruppenSvg(bassNoten(), reihum, { px: 820, umbruch: false })[0][0].svg;
  assert.ok(karte.includes(NOTENZEICHEN.bassschluessel.d) && !karte.includes(NOTENZEICHEN.schluessel.d));
});

test("Bass: auf den kleinen Zeilen und der Karte stößt nichts an – vor jedem Vorzeichen Luft, Hilfslinien getrennt, die erste Note rechts vom Schlüssel", () => {
  const halb = KOPF_BREITE / 2;
  const pruefe = (reihen, was) => {
    for (const zeile of reihen) {
      assert.ok(zeile[0].links > schluesselRechts("bass"), `${was}: die erste Note steht rechts vom Schlüssel`);
      for (let i = 1; i < zeile.length; i++) {
        const a = zeile[i - 1], b = zeile[i];
        assert.ok(b.links - a.rechts >= halb - 0.02, `${was}, Note ${i}: zwischen den Rändern nur ${(b.links - a.rechts).toFixed(1)}`);
        if (b.vzL !== null) assert.ok(b.vzL - a.kopf[1] >= halb - 0.02, `${was}, Note ${i}: das Vorzeichen stößt an den Kopf davor`);
        if (a.hl.length && b.hl.length) assert.ok(b.hl[0][0] - a.hl[0][1] >= halb - 0.02, `${was}, Note ${i}: die Hilfslinien laufen zusammen`);
        assert.ok(b.cx - a.cx >= 3.9 * LS - 0.02, `${was}, Note ${i}: Mitte zu Mitte mindestens 3,9 Linienabstände`);
      }
    }
  };
  for (const bereich of N.BEREICHE) for (const vorzeichen of N.VORZEICHEN) {
    const vorrat = N.tonvorrat({ vorzeichen, bereich, schluessel: "bass" }).sort((a, b) => a.platz - b.platz || a.vz - b.vz);
    for (const proZeile of [5, 7, 8]) pruefe(randlagen(zeilenSvg(vorrat, { proZeile, namen: true })), `${bereich} ${vorzeichen} ${proZeile}/Zeile`);
  }
  for (const px of [335, 820]) for (const umbruch of [true, false, "alle"]) {
    karteGruppenSvg(bassNoten(), reihum, { px, umbruch }).forEach((zeilen, g) => zeilen.forEach((z, j) => pruefe(randlagen(z.svg.replace(/<\/g><\/g><\/g>(?=<g transform|<g class="marken-reihe")/g, "</g></g><text></text></g>")), `Karte Gruppe ${g}, Zeile ${j}, ${px}px`)));
  }
});

test("Bass: die Karte hat 52 Noten, bricht bei c' um (14 + 8, 10 + 5) und nennt sie groß, klein, eingestrichen", () => {
  const gr = bassNoten();
  assert.deepEqual(gr.map((n) => n.length), [22, 15, 15]);
  const [ohne, kreuz] = gr;
  assert.deepEqual(karteUmbruch(ohne, 340).map((z) => z.length), [14, 8]);
  assert.deepEqual(karteTeilen(kreuz).map((z) => z.length), [10, 5]);
  assert.equal(karteTeilen(ohne)[0][13].id, "h"); assert.equal(karteTeilen(ohne)[1][0].id, "c'");
  assert.equal(tonName(ohne[0]), "C groß"); assert.equal(tonName(ohne[7]), "C klein"); assert.equal(tonName(ohne[21]), "C zweigestrichen");
  const svg = karteGruppenSvg(gr, reihum, { px: 820, umbruch: false })[0][0].svg;
  for (const n of ohne) assert.ok(svg.includes(`data-id="${n.id.replace(/'/g, "'")}"`), n.id);
});

// ---------------------------------------------------------------- Kein Zeichen ragt aus dem Bild (Kopf und Vorzeichen, Außenmaß aus notenzeichen.js)
// Die Zeichen eines SVG mit ihren Kanten in SVG-Einheiten (die Verschiebungen der Gruppen zählen mit)
function zeichenKanten(svg) {
  const stapel = [{ x: 0, y: 0 }], aus = [];
  for (const [, zu, g, gx, gy, x, y, sx, sy, d] of svg.matchAll(/(<\/g>)|(<g\b)(?:[^>]*?transform="translate\(([-\d.]+) ([-\d.]+)\)")?[^>]*>|<path\b[^>]*?transform="translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+) ([-\d.]+)\)" d="([^"]*)"/g)) {
    const o = stapel[stapel.length - 1];
    if (zu) stapel.pop();
    else if (g) stapel.push({ x: o.x + +(gx || 0), y: o.y + +(gy || 0) });
    else {
      const name = Object.keys(NOTENZEICHEN).find((k) => NOTENZEICHEN[k].d === d), box = NOTENZEICHEN[name].box;
      aus.push({ name, links: o.x + +x + box[0] * sx, rechts: o.x + +x + box[2] * sx, oben: o.y + +y + box[3] * sy, unten: o.y + +y + box[1] * sy });
    }
  }
  return aus;
}
const bilder = (html) => [...html.matchAll(/<svg [^>]*viewBox="0 0 ([\d.]+) ([\d.]+)"[\s\S]*?<\/svg>/g)].map(([svg, w, h]) => ({ svg, w: +w, h: +h }));
function imBild(z, b, was, { unten = b.h, quer = true } = {}) {
  assert.ok(z.oben >= -0.01, `${was}: ${z.name} ragt oben hinaus (${z.oben.toFixed(2)})`);
  assert.ok(z.unten <= unten + 0.01, `${was}: ${z.name} ragt unten hinaus (${z.unten.toFixed(2)} über ${unten.toFixed(2)})`);
  if (quer) assert.ok(z.links >= -0.01 && z.rechts <= b.w + 0.01, `${was}: ${z.name} ragt seitlich hinaus`);
}

for (const schluessel of N.SCHLUESSEL) {
  test(`Kein Zeichen ragt aus der viewBox, keines in die Namen: alle Sets (${schluessel})`, () => {
    for (const satz of N.alleSaetze(schluessel)) {
      const vorrat = N.tonvorrat(satz).sort((a, b) => a.platz - b.platz || a.vz - b.vz), was = N.satzKey(satz);
      // die Merkhilfe (höchstens 7 je Zeile) und jede Note allein in ihrer Zeile – so hoch, wie nur sie es braucht („Das noch nicht“ mischt beliebig)
      const rows = Math.ceil(vorrat.length / 7);
      for (const html of [zeilenSvg(vorrat, { proZeile: Math.ceil(vorrat.length / rows) }), ...vorrat.map((n) => zeilenSvg([n], { proZeile: 1 }))])
        for (const b of bilder(html)) {
          const namen = [...b.svg.matchAll(/class="name" x="0" y="([\d.]+)"/g)].map((m) => +m[1]);
          assert.ok(namen.length);
          for (const z of zeichenKanten(b.svg)) imBild(z, b, was, { unten: namen[0] - 11 });   // die Namen sind 11 Einheiten hoch
        }
      for (const tempo of [false, true]) for (const b of bilder(bahnSvg(satz.bereich, vorrat, { schluessel, tempo }))) for (const z of zeichenKanten(b.svg)) imBild(z, b, `${was} (Bahn)`, { quer: false });   // die Noten rechts warten außerhalb
    }
  });
  test(`Kein Zeichen ragt aus der viewBox, keines in die Marken: die Karte „Meine Noten“ (${schluessel})`, () => {
    const gruppen = N.karteNoten(schluessel).map((g) => g.noten);
    for (const umbruch of [true, "alle", false]) for (const px of [300, 360, 800])
      for (const { svg, w, h } of karteGruppenSvg(gruppen, () => "sitzt", { px, umbruch }).flat()) {
        const marken = [...svg.matchAll(/class="k-sitzt" transform="translate\([\d.]+ ([\d.]+)\)"[\s\S]*?<circle r="([\d.]+)"/g)].map((m) => m[1] - m[2]);
        assert.ok(marken.length);
        const zeichen = zeichenKanten(svg);
        assert.ok(zeichen.some((z) => z.name === "ganze"));
        for (const z of zeichen) imBild(z, { w, h }, `Karte ${umbruch} ${px}`, { unten: z.name === "schluessel" || z.name === "bassschluessel" ? h : Math.min(...marken) });
      }
  });
}
