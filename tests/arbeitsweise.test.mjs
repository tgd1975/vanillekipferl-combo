// Prüft die Arbeitsweise für Claude statisch (Konzept neues-stueck, Abschnitt 8): Workflows unter .claude/workflows/
// sind gültige Skripte mit Kopf und passenden Phasen, die Agenten und Skills, die sie nennen, gibt es, Skills und
// Agenten tragen ihren Dateinamen als `name`, und die Pfade, die sie in Backticks nennen, existieren. Der Probelauf
// eines Workflows ist kein Test – er braucht das Wort des Besitzers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const WURZEL = new URL("..", import.meta.url).pathname;
const lies = (...p) => readFileSync(join(WURZEL, ...p), "utf8");
const eintraege = (...p) => readdirSync(join(WURZEL, ...p));

const skills = eintraege(".claude", "skills");
const agenten = eintraege(".claude", "agents").map((f) => f.replace(/\.md$/, ""));
const workflows = existsSync(join(WURZEL, ".claude", "workflows")) ? eintraege(".claude", "workflows") : [];
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const BUILTIN = ["general-purpose", "Explore", "Plan", "claude"];

function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(m, "Kopf (---) fehlt");
  return Object.fromEntries(m[1].split("\n").filter((z) => /^[a-z-]+:/.test(z)).map((z) => [z.split(":")[0], z.slice(z.indexOf(":") + 1).trim()]));
}

test("Skills und Agenten tragen ihren Dateinamen als name und eine description", () => {
  for (const s of skills) {
    const fm = frontmatter(lies(".claude", "skills", s, "SKILL.md"));
    assert.equal(fm.name, s, `Skill ${s}`);
    assert.ok(fm.description && fm.description.length > 40, `Skill ${s}: description`);
  }
  for (const a of agenten) {
    const fm = frontmatter(lies(".claude", "agents", a + ".md"));
    assert.equal(fm.name || a, a, `Agent ${a}`);
    assert.ok(fm.description && fm.description.length > 40, `Agent ${a}: description`);
  }
});

test("Skills und Agenten der Stückanlage sind da", () => {
  for (const s of ["neues-stueck", "noten-bauen", "seite-ansehen", "veroeffentlichen", "probe-auswerten", "regie"]) assert.ok(skills.includes(s), `Skill ${s}`);
  for (const a of ["notenlektor", "umsetzer", "pruefer"]) assert.ok(agenten.includes(a), `Agent ${a}`);
  assert.ok(workflows.includes("neues-stueck.js") && workflows.includes("stueck-pruefen.js"), "Workflows neues-stueck und stueck-pruefen");
});

for (const datei of workflows) {
  test(`Workflow ${datei}: gültiges Skript, Kopf, Phasen, Agenten`, () => {
    const quelle = lies(".claude", "workflows", datei);
    const m = quelle.match(/^export const meta = (\{[\s\S]*?\n\})\n/m);
    assert.ok(m, "export const meta = {…} fehlt");
    const meta = new Function("return " + m[1])();
    assert.equal(meta.name, datei.replace(/\.js$/, ""), "meta.name = Dateiname");
    assert.ok(meta.description, "meta.description");
    const titel = (meta.phases || []).map((p) => p.title);
    for (const t of [...quelle.matchAll(/phase\('([^']+)'\)/g)].map((x) => x[1])) assert.ok(titel.includes(t), `Phase „${t}“ steht nicht in meta.phases`);
    // der Rumpf läuft in einer asynchronen Funktion (Rückgabe auf oberster Ebene erlaubt)
    new AsyncFunction("agent", "parallel", "pipeline", "log", "phase", "args", "budget", "workflow", quelle.replace(/^export const meta/m, "const meta"));
    for (const t of new Set([...quelle.matchAll(/agentType: '([^']+)'/g)].map((x) => x[1]))) {
      assert.ok(agenten.includes(t) || BUILTIN.includes(t), `Agent „${t}“ gibt es nicht`);
    }
    for (const s of new Set([...quelle.matchAll(/Skill(?:s)? (?:`)?([a-z-]+)(?:`)?/g)].map((x) => x[1]))) {
      if (skills.includes(s)) continue;
      assert.ok(!/^(neues|noten|seite|veroeff|probe|regie|konzept|entscheidungs)/.test(s), `Skill „${s}“ gibt es nicht`);
    }
  });
}

test("Pfade, die Skills und Agenten in Backticks nennen, gibt es", () => {
  const dateien = [
    ...skills.map((s) => join(".claude", "skills", s, "SKILL.md")),
    ...agenten.map((a) => join(".claude", "agents", a + ".md")),
  ];
  const WURZELN = /^(tools|tests|docs\/(?:js|css|handbuch|gesang)|konzept\/|besetzung\.toml|README\.md|TODO\.md|GESTALTUNG\.md|\.claude)/;
  const ZIELE = ["tests/proben/"];   // Ablage für künftige echte Proben, noch ohne Datei im Repo
  const fehlend = [];
  for (const d of dateien) {
    for (const [, pfad] of lies(d).matchAll(/`([^`\s]+)`/g)) {
      if (!WURZELN.test(pfad) || /[<>*…{}$]/.test(pfad) || /^\.\.\//.test(pfad) || ZIELE.includes(pfad)) continue;
      if (!existsSync(join(WURZEL, pfad))) fehlend.push(`${d}: ${pfad}`);
    }
  }
  assert.deepEqual(fehlend, []);
});

test("Skill neues-stueck nennt die Vorlage, und die Vorlage hat alle Dateien eines Stück-Ordners", () => {
  for (const f of ["lied.toml", "noten.ly", "notensatz.ly", "viewer.ly", "schuettelei.html", "README.md"]) {
    assert.ok(existsSync(join(WURZEL, "tools", "vorlage", f)), `tools/vorlage/${f}`);
  }
  assert.match(lies(".claude", "skills", "neues-stueck", "SKILL.md"), /tools\/vorlage\//);
});
