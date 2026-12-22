// Geschützte Stücke (Konzept geschuetzte-stuecke.md, E-3 und Stufe 1): ohne Passwort ist in docs/ von ihren Noten nichts
// lesbar – keine Tonhöhen und Notenereignisse, keine SVG-Pfade, kein PDF-Klartext, keine Quelle. Der Test schaut in docs/
// (oder VK_DOCS, wie tests/probestueck.py es mit dem gebauten geschützten Probestück tut) und braucht kein Passwort; mit dem
// Probe-Passwort (VK_PASSWORT) prüft er zusätzlich, dass die verschlüsselten Dateien wirklich Noten enthalten und keine
// offene Datei etwas daraus (Proben aus den Noten: jede Seite jedes Stücks, dazu die ersten Töne jeder Stimme). Ohne geschütztes
// Stück in der Liste prüft er nur, dass in docs/ keine Quelle liegt. Mit VK_NUR=<kennung> entschlüsselt er nur dieses Stück; alles
// ohne Passwort prüft er weiter für alle.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { DOCS, NUR, PASSWORT, WURZEL } from "./stuecke.mjs";
import { entschluessle, istVerschluesselt } from "../docs/js/schutz.js";

const liste = JSON.parse(readFileSync(join(DOCS, "songs", "index.json"), "utf8")).stuecke;
const geschuetzte = liste.filter((e) => e.protected);

function dateien(ordner) {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? dateien(join(ordner, d.name)) : [join(ordner, d.name)]));
}
const alle = dateien(DOCS);
const rel = (p) => relative(DOCS, p);
const bytes = (p) => new Uint8Array(readFileSync(p));

/** Längste Folge druckbarer ASCII-Zeichen (so liest ein Mensch mit `strings` Klartext aus einer Datei). */
function laengsterText(b) {
  let best = 0, lauf = 0;
  for (const x of b) { lauf = x >= 0x20 && x < 0x7f ? lauf + 1 : 0; if (lauf > best) best = lauf; }
  return best;
}
// Was in einer lesbaren Fassung der Noten vorkäme: Notenereignisse im JSON, SVG, PDF, die Karte, LilyPond
const KLARTEXT = ["\"notes\"", "\"syl\"", "\"m\":", "\"strings\"", "<svg", "<path", "data-t=", "%PDF", "\\version", "\\relative", "<html", "class=\"egg\""];
const gehoertZu = (e) => (p) => {
  const r = rel(p).replaceAll("\\", "/");
  return [`songs/${e.id}.`, `noten/${e.id}-`, `viewer/${e.id}-`, `viewer/svg/${e.id}-`].some((a) => r.startsWith(a));
};

test("docs/ enthält keine Quelle: weder LilyPond noch lied.toml noch geheim.toml", () => {
  const quellen = alle.filter((p) => /\.(ly|ily|toml)$/.test(p) || /geheim/i.test(p));
  assert.deepEqual(quellen.map(rel), []);
});

// Im Git-Verlauf darf zu keinem Zeitpunkt eine offene Fassung gelegen haben (auch nicht kurz, auch nicht von einem Probebau):
// nur im echten docs/ geprüft, nicht in einem Wegwerf-Ordner (VK_DOCS)
test("Git-Verlauf: nie eine offene Datei eines geschützten Stücks unter docs/", { skip: (!!process.env.VK_DOCS || !existsSync(join(WURZEL, ".git"))) && "kein Repo oder Wegwerf-Ordner" }, () => {
  const r = spawnSync("git", ["log", "--all", "--name-only", "--format="], { cwd: WURZEL, encoding: "utf8", maxBuffer: 1 << 28 });
  assert.equal(r.status, 0, r.stderr);
  const verlauf = new Set(r.stdout.split("\n").filter(Boolean));
  for (const e of geschuetzte) {
    const offen = [...verlauf].filter((f) => f.startsWith("docs/") && !f.endsWith(".enc") &&
      [`docs/songs/${e.id}.json`, `docs/noten/${e.id}-notensatz.pdf`, `docs/viewer/${e.id}-schuettelei.html`].includes(f) ||
      new RegExp(`^docs/viewer/svg/${e.id}-\\d+\\.svg$`).test(f));
    assert.deepEqual(offen, [], `${e.id}: offene Dateien im Verlauf`);
  }
});

// Ein geschütztes Stück gehört ins private Repo: stünde seine lied.toml im öffentlichen, lägen auch seine Quellen (.ly) offen
// (tools/lied.py bricht dann schon beim Bauen ab; das hier fängt ein Stück, das gar nicht gebaut wurde). Geprüft: alles, was
// Git kennt oder was neu und nicht ignoriert ist.
test("öffentliches Repo: kein lied.toml mit geschuetzt = true, keine geheim.toml", { skip: !existsSync(join(WURZEL, ".git")) && "kein Repo" }, () => {
  const r = spawnSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: WURZEL, encoding: "utf8", maxBuffer: 1 << 26 });
  assert.equal(r.status, 0, r.stderr);
  const dateienGit = r.stdout.split("\n").filter((f) => f && existsSync(join(WURZEL, f)));
  assert.ok(dateienGit.some((f) => f.endsWith("lied.toml")), "es gibt Stücke im Repo (sonst prüft der Test nichts)");
  const geschuetztLied = dateienGit.filter((f) => /(^|\/)lied\.toml$/.test(f) && /^\s*geschuetzt\s*=\s*true\b/m.test(readFileSync(join(WURZEL, f), "utf8")));
  assert.deepEqual(geschuetztLied, [], "diese Stücke gehören ins private Repo");
  assert.deepEqual(dateienGit.filter((f) => /(^|\/)geheim[^/]*\.toml$/i.test(f)), [], "das Passwort gehört nicht ins öffentliche Repo");
});

test("Liste: ein geschütztes Stück nennt sein PDF mit .enc, nichts von den Noten selbst", () => {
  for (const e of geschuetzte) {
    assert.ok(e.pdf.file.endsWith(".pdf.enc"), `${e.id}: PDF-Name`);
    const text = JSON.stringify(e);
    for (const k of KLARTEXT) assert.ok(!text.includes(k), `${e.id}: Eintrag der Liste enthält ${k}`);
    assert.ok(e.parts.length >= 1 && e.pages.length >= 1, `${e.id}: Kacheln und Seitenliste bleiben sichtbar`);
  }
});

/** Proben aus den Noten eines Notenblatts: je drei Notengruppen am Stück (data-k="n", samt ihrer Lage auf der Seite), über die
 *  ganze Seite. Der Anfang der Datei taugt nicht: Kopf und Stil sind bei allen Stücken gleich und enthalten keine Note. */
function notenProben(svg) {
  const von = [...svg.matchAll(/<g class="vk" [^>]*data-k="n"[^>]*>/g)].map((m) => m.index);
  const schluss = "</g>\n</g>";
  const proben = [];
  for (let i = 0; i < von.length; i += 3) {
    const erste = Math.max(0, Math.min(i, von.length - 3));   // am Seitenende die letzten drei
    const ab = von[Math.min(erste + 2, von.length - 1)], bis = svg.indexOf(schluss, ab);
    proben.push(svg.slice(von[erste], bis < 0 ? ab + 300 : bis + schluss.length));
  }
  return proben;
}
/** Zahlen und Leerraum vereinheitlicht: tools/lied.py schreibt die Daten eingerückt und mit „0.0“. */
const knapp = (t) => t.replace(/\s+/g, "").replace(/(\d)\.0(?=[,}\]])/g, "$1");
// die offenen Dateien, einmal gelesen
let offene = null;
const offeneDateien = () => (offene ||= alle.filter((x) => !x.endsWith(".enc") && /\.(html|json|js|css|svg|txt|md)$/.test(x))
  .map((p) => { const t = readFileSync(p, "utf8"); return { p, t, k: p.endsWith(".json") ? knapp(t) : null }; }));

for (const e of geschuetzte) {
  const mein = alle.filter(gehoertZu(e));

  test(`${e.id}: keine offene Fassung neben der verschlüsselten (Daten, Blätter, Karte, PDF)`, () => {
    for (const p of mein) assert.ok(p.endsWith(".enc"), `${rel(p)} liegt offen`);
    assert.ok(existsSync(join(DOCS, "songs", `${e.id}.json.enc`)), "Daten fehlen");
    assert.ok(existsSync(join(DOCS, e.pdf.file)), "PDF fehlt");
    assert.ok(mein.some((p) => /viewer\/svg\//.test(rel(p))), "keine Notenblätter");
  });

  test(`${e.id}: verschlüsselt – Kennung VKE1, kein lesbarer Text, kein Notenereignis, kein SVG, kein PDF`, () => {
    for (const p of mein) {
      const b = bytes(p);
      assert.ok(istVerschluesselt(b), `${rel(p)}: keine verschlüsselte Datei`);
      assert.ok(laengsterText(b.subarray(36)) < 24, `${rel(p)}: lesbare Textstellen (${laengsterText(b.subarray(36))} Zeichen am Stück)`);
      const roh = Buffer.from(b).toString("latin1");
      for (const k of KLARTEXT) assert.ok(!roh.includes(k), `${rel(p)} enthält ${k}`);
    }
  });

  test(`${e.id}: Startseite und Liste nennen kein Notenereignis`, { skip: !existsSync(join(DOCS, "index.html")) && "keine Startseite in diesem docs" }, () => {
    const start = readFileSync(join(DOCS, "index.html"), "utf8");
    const block = start.slice(start.indexOf(`id="${e.id}"`));
    const eigen = block.slice(0, block.indexOf("</section>"));
    for (const k of KLARTEXT) assert.ok(!eigen.includes(k), `Block von ${e.id} enthält ${k}`);
    assert.ok(eigen.includes("🔒"), "Kacheln ohne 🔒");
  });

  const ueberspringen = (!PASSWORT && "kein Probe-Passwort (VK_PASSWORT)") || (!!NUR && e.id !== NUR && `VK_NUR: nur Stück ${NUR}`);
  test(`${e.id}: mit dem Probe-Passwort lesbar, und keine offene Datei enthält etwas daraus`, { skip: ueberspringen }, async () => {
    const lies = async (p) => entschluessle(bytes(p), PASSWORT);
    const text = async (p) => new TextDecoder().decode(await lies(p));
    const song = JSON.parse(await text(join(DOCS, "songs", `${e.id}.json.enc`)));
    assert.equal(song.id, e.id);
    assert.ok(song.parts.every((p) => p.notes.length > 0), "Noten in den Stimmen");
    const svgs = mein.filter((p) => p.endsWith(".svg.enc"));
    assert.ok(svgs.length >= 1);
    const pdf = await lies(join(DOCS, e.pdf.file));
    assert.equal(Buffer.from(pdf.subarray(0, 5)).toString("latin1"), "%PDF-");
    // Proben aus dem Klartext: so müssten sie in einer offenen Datei vorkommen
    const toene = song.parts.map((p) => JSON.stringify(p.notes.slice(0, 4)));
    const blaetter = [];
    for (const p of svgs) {
      const svg = await text(p);
      assert.ok(svg.includes("<svg"), `${rel(p)}: kein Notenblatt`);
      const proben = notenProben(svg);   // eine Seite nur mit Text (Erklärung zu den Griffen) hat keine Noten
      assert.ok(proben.length >= 1 || !svg.includes('data-k="n"'), `${rel(p)}: Noten, aber keine Probe daraus`);
      blaetter.push(...proben);
    }
    assert.ok(blaetter.length >= 1, "keine Note in den Blättern für eine Probe gefunden");
    for (const { p, t, k } of offeneDateien()) {
      const leck = blaetter.some((probe) => t.includes(probe)) || toene.some((probe) => t.includes(probe) || (k !== null && k.includes(knapp(probe))));
      assert.ok(!leck, `${rel(p)} enthält Klartext aus ${e.id}`);
    }
  });
}
