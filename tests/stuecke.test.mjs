// Aufbau und Karte jedes Stücks unter docs/songs/ (Konzept „Neues Stück“, Abschnitt 7): Stimmen, Blätter, Teile des
// Lernpfads und die Schüttelei-Karte. Was nur für Stille Nacht gilt, steht in stille-nacht.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { stuecke, DOCS, karteInhalt, karteLesen, taktNr, lesenText } from "./stuecke.mjs";

const ARTEN = ["voice", "fretted", "keys", "shaker", "harmonica"];
const ROLLEN = ["begleitung", "bass", "uebrige"];

test("es gibt mindestens ein Stück, und jedes steht in seinem Dateinamen", () => {
  assert.ok(stuecke.length >= 1);
  assert.equal(new Set(stuecke.map((s) => s.id)).size, stuecke.length);
});

for (const song of stuecke) {
  const N = (text) => `${song.id}: ${text}`;
  const schuettler = song.parts.find((p) => p.kind === "shaker");

  test(N("Taktart, Schlag, Tempo und Stimmen sind stimmig"), () => {
    assert.equal(song.barLength, song.time[0] / song.time[1]);
    assert.ok(song.beatLength > 0 && Math.abs(song.barLength / song.beatLength - Math.round(song.barLength / song.beatLength)) < 1e-9, "ein Takt = ganze Schläge");
    assert.ok([2, 3].includes(song.subdivision));
    assert.ok(song.tempo > 0 && song.pickup >= 0 && song.pickup < song.barLength);
    assert.ok(song.title && song.key && Number.isInteger(song.year));
    assert.equal(new Set(song.parts.map((p) => p.id)).size, song.parts.length, "Stimmen-Kennungen doppelt");
    assert.ok(song.parts.some((p) => p.kind !== "shaker"), "keine Melodiestimme (Gesang, Saiten oder Tasten)");   // ein Stück ohne Gesang ist erlaubt (E-7)
    assert.ok(song.parts.filter((p) => p.kind === "shaker").length <= 1, "mehr als eine Schüttelei-Stimme");
    for (const p of song.parts) {
      assert.ok(ARTEN.includes(p.kind), `${p.id}: Art ${p.kind}`);
      assert.ok(ROLLEN.includes(p.role), `${p.id}: Rolle ${p.role}`);
      assert.ok(p.name && p.notes.length > 0, `${p.id}: Name oder Noten fehlen`);
      for (let i = 1; i < p.notes.length; i++) assert.ok(p.notes[i].t >= p.notes[i - 1].t, `${p.id}: Noten nicht der Zeit nach`);
      for (const n of p.notes) assert.ok(n.d > 0 && n.t >= 0 && Number.isInteger(n.m), `${p.id}: Note bei t=${n.t}`);
      if (p.kind === "harmonica") {       // Belegung und Lochangaben (Konzept mundharmonika-stimme.md): jede Angabe ergibt den notierten Ton
        assert.ok(p.holes && p.holes.length >= 1 && Array.isArray(p.range), `${p.id}: Belegung (holes) oder Umfang (range) fehlt`);
        for (const n of p.notes) {
          const k = p.holes.find((h) => h.n === Math.abs(n.hole));
          assert.ok(Number.isInteger(n.hole) && n.hole !== 0 && k, `${p.id}: Loch ${n.hole} gibt es nicht (t=${n.t})`);
          assert.equal(n.hole > 0 ? k.blow : k.draw, n.m, `${p.id}: Loch ${n.hole} ergibt nicht MIDI ${n.m} (t=${n.t})`);
        }
      }
      if (p.kind === "fretted") {
        for (const n of p.notes) {
          const sa = p.strings.find((s) => s.n === n.s);
          assert.ok(sa && sa.m + n.f === n.m && n.f >= 0, `${p.id}: Saite ${n.s} Bund ${n.f} passt nicht zu MIDI ${n.m} (t=${n.t})`);
        }
      }
    }
  });

  test(N("Blätter: Seiten und Karte liegen vor, Stimmen gibt es, jede Stimme hat ein Blatt"), () => {
    assert.equal(new Set(song.sheets.map((s) => s.id)).size, song.sheets.length, "Blatt-Kennungen doppelt");
    for (const b of song.sheets) {
      assert.ok(b.title);
      assert.ok((b.pages && b.pages.length) || b.html, `${b.id}: weder Seiten noch Karte`);
      for (const seite of b.pages || []) assert.ok(existsSync(join(DOCS, "viewer", seite)), `${b.id}: ${seite} fehlt`);
      if (b.html) assert.ok(existsSync(join(DOCS, "viewer", b.html)), `${b.id}: ${b.html} fehlt`);
      for (const id of b.parts || []) assert.ok(song.parts.some((p) => p.id === id), `${b.id}: Stimme ${id} gibt es nicht`);
    }
    for (const p of song.parts) {
      assert.ok(song.sheets.some((b) => !b.parts || b.parts.includes(p.id)), `${p.id}: kein Blatt`);
    }
  });

  test(N("Teile des Lernpfads: im Stück, Name vorhanden, aneinander mit einem Takt Überlappung"), () => {
    assert.ok(song.phrases.length >= 1);
    let vorher = null;
    for (const t of song.phrases) {
      assert.ok(t.from >= 1 && t.to >= t.from && t.name && !/\s$/.test(t.name), JSON.stringify(t));
      if (vorher) assert.ok(t.from <= vorher.to && t.from > vorher.from, `Teil ${t.from}–${t.to} schließt nicht an ${vorher.from}–${vorher.to} an`);
      vorher = t;
    }
    assert.equal(song.phrases[0].from, 1, "der erste Teil beginnt mit Takt 1 (samt Auftakt)");
    const ende = song.pickup + song.phrases.at(-1).to * song.barLength;
    assert.ok(song.length <= ende + 1e-6 && song.length > ende - song.barLength, "der letzte Teil endet mit dem Stück");
  });

  if (!schuettler) {
    test(N("ohne Schüttelei-Stimme: keine Karte"), () => {
      assert.ok(!song.sheets.some((b) => b.id === "schuettelei" || b.html));
    });
    continue;
  }

  test(N("Karte: ein Ei je Schüttler, Text je Zelle = Silbe oder Ersatz, ✋ am Schluss"), async () => {
    const blatt = song.sheets.find((b) => b.id === "schuettelei");
    assert.ok(blatt && blatt.html.replace(/\.enc$/, "") === `${song.id}-schuettelei.html` && blatt.parts[0] === schuettler.id);
    const karte = karteLesen(await lesenText(`viewer/${blatt.html}`));
    const { zeilen, ersatz } = karteInhalt(song);
    assert.equal(karte.length, zeilen.length, "eine Karten-Zeile je Eintrag in lied.toml");
    const eier = karte.flatMap((z) => z.zellen).filter((z) => z.ei).length;
    const schuettlerNoten = schuettler.notes.filter((n) => !n.x);
    assert.equal(eier, schuettlerNoten.length, "Zahl der Eier = Zahl der Schüttler");
    assert.ok(karte.every((z, i) => z.nr === i + 1 && z.hand === (i === karte.length - 1)), "nummeriert, ✋ nur in der letzten Zeile");
    // Silben der Gesangsstimme je Zeile (Auftakt zählt zu Zeile 1); Ersatz aus lied.toml
    const gesang = song.parts.find((p) => p.kind === "voice");
    zeilen.forEach(([a, b], i) => {
      const erwartet = gesang.notes.filter((n) => n.syl && taktNr(song, n.t) >= a && taktNr(song, n.t) <= b)
        .map((n) => { const s = n.syl.replace(/-$/, ""); return (ersatz[i + 1] || {})[s] ?? s; });
      const zellen = karte[i].zellen.filter((z) => z.text !== "…").map((z) => z.text);
      assert.deepEqual(zellen, erwartet, `Zeile ${i + 1}`);
      assert.ok(karte[i].zellen.every((z) => z.gross === z.ei), `Zeile ${i + 1}: groß genau mit Ei`);
      const von = a === 1 ? 0 : song.pickup + (a - 1) * song.barLength, bis = song.pickup + b * song.barLength;
      const soll = schuettlerNoten.filter((n) => n.t >= von - 1e-6 && n.t < bis - 1e-6).length;
      assert.equal(karte[i].zellen.filter((z) => z.ei).length, soll, `Zeile ${i + 1}: Eier = Schüttler dieser Takte`);
    });
  });
}
