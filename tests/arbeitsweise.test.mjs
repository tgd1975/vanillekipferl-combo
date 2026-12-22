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
  for (const f of ["lied.toml", "noten.ly", "notensatz.ly", "viewer.ly", "README.md"]) {
    assert.ok(existsSync(join(WURZEL, "tools", "vorlage", f)), `tools/vorlage/${f}`);
  }
  assert.match(lies(".claude", "skills", "neues-stueck", "SKILL.md"), /tools\/vorlage\//);
});

// ---------------------------------------------------------------- Geschützte Stücke (Konzept geschuetzte-stuecke.md, Stufe 1)

/** Läuft das Skript eines Workflows mit künstlichen Agenten; gibt Ergebnis und alle Aufträge (Text, Agent-Art, Schema) zurück.
 *  `antwort(art, nr)` kann das Ergebnis des nr-ten Auftrags dieser Art (ab 1) überschreiben. */
async function workflowLaufen(datei, args, antwort = () => ({})) {
  const quelle = lies(".claude", "workflows", datei).replace(/^export const meta/m, "const meta");
  const auftraege = [];
  const agent = async (text, opt) => {
    auftraege.push({ text, art: opt.agentType, schema: opt.schema });
    const ueber = antwort(opt.agentType, auftraege.filter((x) => x.art === opt.agentType).length);
    if (opt.agentType === "umsetzer") return { zweig: args.kurzname, worktree: `../vanillekipferl-combo-${args.kurzname}`, bericht: "ok", fragen: [], trainerFehlt: [], ...ueber };
    return { urteil: "Freigabe", befunde: [], fragen: [], ...ueber };
  };
  const lauf = new AsyncFunction("agent", "parallel", "pipeline", "log", "phase", "args", "budget", "workflow", quelle);
  const ergebnis = await lauf(agent, (fs) => Promise.all(fs.map((f) => f())), null, () => {}, () => {}, args, null, null);
  return { ergebnis, auftraege };
}

const ARGS = { kurzname: "stueck-canon", titel: "Canon in D", ordner: "canon-in-d-2026", kennung: "canon-in-d", quellen: "Scans", entscheidungen: "nur zwei Gitarren" };

test("Workflow neues-stueck, geschütztes Stück: Quellen im privaten Worktree, Bau mit cryptography, Passwort tabu", async () => {
  const { ergebnis, auftraege } = await workflowLaufen("neues-stueck.js", { ...ARGS, geschuetzt: true });
  assert.equal(ergebnis.privatWorktree, "../vanillekipferl-combo-privat-stueck-canon");
  assert.equal(ergebnis.freigabe, true);
  assert.deepEqual(auftraege.map((x) => x.art), ["umsetzer", "notenlektor", "pruefer"]);
  for (const x of auftraege) {
    assert.ok(x.text.includes("../vanillekipferl-combo-privat-stueck-canon/canon-in-d-2026"), `${x.art}: Pfad im privaten Worktree`);
    assert.match(x.text, /GESCHÜTZTES STÜCK/);
    assert.match(x.text, /--with cryptography/);
    assert.match(x.text, /Passwort \(geheim\.toml\) liest, nennt und schreibst du nie/);
    // E-9: lokal nur in einen Scratch-Ordner, veröffentlicht wird über die CI des privaten Repos
    assert.match(x.text, /--docs <Scratchpad>/, `${x.art}: Bau nur in einen Scratch-Ordner`);
    assert.match(x.text, /CI des privaten Repos/, `${x.art}: veröffentlicht die CI`);
    assert.ok(!/schreibt nach docs\/ nur \.enc/.test(x.text), `${x.art}: kein Bau mehr nach docs/`);
  }
  assert.match(auftraege[0].text, /git -C|Worktree ..\/vanillekipferl-combo-privat-stueck-canon/);
  // anderer Ort des privaten Repos
  const r2 = await workflowLaufen("neues-stueck.js", { ...ARGS, geschuetzt: true, privat: "/daten/privat" });
  assert.equal(r2.ergebnis.privatWorktree, "/daten/privat-stueck-canon");
  assert.ok(r2.auftraege[0].text.includes("/daten/privat-stueck-canon/canon-in-d-2026"));
});

test("Workflow neues-stueck, öffentliches Stück: nichts vom privaten Repo, Ordner wie bisher", async () => {
  const { ergebnis, auftraege } = await workflowLaufen("neues-stueck.js", ARGS);
  assert.equal(ergebnis.privatWorktree, null);
  for (const x of auftraege) {
    assert.ok(!/GESCHÜTZT|vanillekipferl-combo-privat|cryptography/.test(x.text), `${x.art}: erwähnt Geschütztes`);
    assert.ok(x.text.includes("canon-in-d-2026/"));
  }
  await assert.rejects(workflowLaufen("neues-stueck.js", { ...ARGS, privat: "../x" }), /geschuetzt: true/);
});

test("Workflow neues-stueck: fehlt dem Trainer etwas, hält er vor den Prüfern – auch nach `weiter` und nach dem Nachbessern", async () => {
  const fehlt = ["Gitarre, Takt 9: Anschläge dichter als erprobt, trainer.test.mjs rot"];
  const halt = (r, arten, runden) => {
    assert.deepEqual(r.auftraege.map((x) => x.art), arten);
    assert.deepEqual(r.ergebnis.trainerFehlt, fehlt);
    assert.equal(r.ergebnis.freigabe, false);
    assert.equal(r.ergebnis.runden, runden);
    assert.match(r.ergebnis.hinweis, /eigenen Schritt mit eigenem Prüfer nach main/);
    assert.match(r.ergebnis.hinweis, /main in den Zweig stueck-canon holen/);
    assert.match(r.ergebnis.hinweis, /args\.weiter/);
  };
  const meldet = (art) => (art === "umsetzer" ? { trainerFehlt: fehlt, fragen: ["Tempo?"] } : {});
  const neu = await workflowLaufen("neues-stueck.js", ARGS, meldet);
  halt(neu, ["umsetzer"], 0);
  assert.deepEqual(neu.ergebnis.offeneFragen, ["Tempo?"]);
  const weiter = { ...ARGS, weiter: { worktree: "../vanillekipferl-combo-stueck-canon", antworten: "Die Fähigkeit ist auf main" } };
  halt(await workflowLaufen("neues-stueck.js", weiter, meldet), ["umsetzer"], 0);
  // Der Prüfer findet es: Der Umsetzer meldet es erst beim Nachbessern, danach keine weitere Prüfung
  const spaet = await workflowLaufen("neues-stueck.js", ARGS, (art, nr) => {
    if (art === "pruefer") return { urteil: "keine Freigabe", befunde: [{ gewicht: "blockiert", stelle: "Takt 9", text: "Trainer hört es nicht" }] };
    return art === "umsetzer" && nr === 2 ? { trainerFehlt: fehlt, fragen: ["Neu?"] } : {};
  });
  halt(spaet, ["umsetzer", "notenlektor", "pruefer", "umsetzer"], 1);
  assert.deepEqual(spaet.ergebnis.offeneFragen, ["Neu?"]);
  // Die Grenzen stehen in allen drei Aufträgen an den Umsetzer, und das Feld ist Pflicht
  for (const x of [neu.auftraege[0], (await workflowLaufen("neues-stueck.js", weiter)).auftraege[0], spaet.auftraege[3]]) {
    for (const wort of ["tools/", "tests/", "docs/js", "Grenzwerten", "Tempo", "trainerFehlt"]) assert.ok(x.text.includes(wort), `Auftrag an den Umsetzer nennt „${wort}“`);
    assert.ok(x.schema.required.includes("trainerFehlt"));
  }
  // nichts fehlt: der Lauf geht zu den Prüfern wie bisher
  const ohne = await workflowLaufen("neues-stueck.js", ARGS);
  assert.deepEqual(ohne.ergebnis.trainerFehlt, []);
  assert.equal(ohne.ergebnis.freigabe, true);
});

test("Workflow stueck-pruefen, geschütztes Stück: beide Prüfer bekommen den Hinweis auf das private Repo und das Passwort-Verbot", async () => {
  const args = { ordner: "../vanillekipferl-combo-privat/canon-in-d-2026", geschuetzt: true };
  const { auftraege } = await workflowLaufen("stueck-pruefen.js", { ...args, kurzname: "x" });
  assert.deepEqual(auftraege.map((x) => x.art).sort(), ["notenlektor", "pruefer"]);
  for (const x of auftraege) {
    assert.match(x.text, /GESCHÜTZTES STÜCK/);
    assert.match(x.text, /nie geheim\.toml/);
    assert.ok(x.text.includes("../vanillekipferl-combo-privat/canon-in-d-2026"));
  }
  const offen = await workflowLaufen("stueck-pruefen.js", { ordner: "stille-nacht-heilige-nacht-2026", kurzname: "x" });
  for (const x of offen.auftraege) assert.ok(!/GESCHÜTZT/.test(x.text));
});

test("Agenten und Skills kennen Stück-Ordner im privaten Repo und das Passwort-Verbot", () => {
  for (const a of ["umsetzer", "notenlektor", "pruefer"]) {
    const t = lies(".claude", "agents", a + ".md");
    assert.match(t, /vanillekipferl-combo-privat/, `Agent ${a}: privates Repo`);
    assert.match(t, /geheim\.toml/, `Agent ${a}: Passwort`);
    assert.match(t, /cryptography/, `Agent ${a}: Bau mit cryptography`);
  }
  assert.match(lies(".claude", "agents", "umsetzer.md"), /zwei Repos auf Zweigen gleichen Namens/);
  // E-9: Quellen auf main des privaten Repos + grüne Action = veröffentlicht; kein lokales Verschlüsseln ins öffentliche docs/
  for (const f of [["agents", "umsetzer.md"], ["agents", "pruefer.md"], ["agents", "notenlektor.md"], ["skills", "veroeffentlichen", "SKILL.md"], ["skills", "regie", "SKILL.md"],
                   ["skills", "noten-bauen", "SKILL.md"], ["skills", "neues-stueck", "SKILL.md"]]) {
    assert.match(lies(".claude", ...f), /CI des privaten Repos|Action/, `${f.join("/")}: nennt die CI als Veröffentlichung`);
  }
  for (const s of ["veroeffentlichen", "regie"]) assert.match(lies(".claude", "skills", s, "SKILL.md"), /gh run watch/, `Skill ${s}: Lauf der Action ansehen`);
  for (const s of ["neues-stueck", "noten-bauen", "veroeffentlichen", "regie", "seite-ansehen"]) {
    assert.match(lies(".claude", "skills", s, "SKILL.md"), /geschütz|geschuetzt/i, `Skill ${s}`);
  }
  assert.match(lies(".claude", "skills", "neues-stueck", "SKILL.md"), /"geschuetzt": true/);
});
