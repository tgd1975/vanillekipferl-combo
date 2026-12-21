export const meta = {
  name: 'neues-stueck',
  description: 'Neues Stück anlegen: Umsetzer schreibt Ordner und Noten, Notenlektor und Prüfer prüfen gleichzeitig, Befunde gehen zurück (höchstens drei Runden)',
  whenToUse: 'Schritt 3 von „Neues Stück“ (Skill neues-stueck), nachdem der Besitzer die Besetzung entschieden hat und „los“ gesagt hat. Auch zum Weitermachen nach Rückfragen (args.weiter).',
  phases: [
    { title: 'Umsetzen', detail: 'Umsetzer legt Zweig, Stück-Ordner aus tools/vorlage/ und Noten aus den Quellen an' },
    { title: 'Prüfen', detail: 'Notenlektor (Musik) und Prüfer (Technik) gleichzeitig' },
    { title: 'Nachbessern', detail: 'Umsetzer arbeitet die Befunde im selben Zweig ab' },
  ],
}

// Skill neues-stueck, Konzept konzept/erledigt/neues-stueck.md Abschnitte 8.1 und 8.4. Höchstens 10 Agenten:
// 1 Umsetzer + je Runde 2 Prüfer (3 Runden) + höchstens 2 Nachbesserungen = 9.
//
// args: { kurzname, titel, ordner, kennung, quellen, entscheidungen, geschuetzt?, privat?, weiter? }
//   kurzname        Zweig und Worktree (../vanillekipferl-combo-<kurzname>)
//   titel, ordner   Titel des Stücks und Stück-Ordner <titel>-<jahr>
//   kennung         Kennung in lied.toml
//   quellen         Wo Klavierheft, Liedtext, Akkorde, Aufnahme liegen (Pfade)
//   entscheidungen  Die Antworten des Besitzers aus Schritt 2, wörtlich
//   geschuetzt      true: geschütztes Stück (fremdes Arrangement) – Quellen im privaten Repo, im öffentlichen nur Verschlüsseltes
//                   (Konzept konzept/erledigt/geschuetzte-stuecke.md; Skill neues-stueck, Abschnitt „Ein geschütztes Stück“)
//   privat          nur mit geschuetzt: Pfad des privaten Repos (Vorgabe ../vanillekipferl-combo-privat); der Umsetzer legt dort den
//                   Worktree ../vanillekipferl-combo-privat-<kurzname> auf einem Zweig gleichen Namens an
//   weiter          { worktree, antworten, privatWorktree? } – dasselbe Stück nach Rückfragen weiterführen statt neu anlegen

const MAX_RUNDEN = 3

const a = args || {}
for (const k of ['kurzname', 'titel', 'ordner', 'kennung', 'quellen', 'entscheidungen']) {
  if (!a[k] || typeof a[k] !== 'string') throw new Error(`args.${k} fehlt (Text erwartet) – siehe Skill neues-stueck, Schritt 3`)
}
const WORKTREE = (a.weiter && a.weiter.worktree) || `../vanillekipferl-combo-${a.kurzname}`

// Geschütztes Stück: Quellen im privaten Repo (eigener Worktree dort); die verschlüsselte Ausgabe erzeugt nur die CI des privaten Repos (E-9)
const GESCHUETZT = a.geschuetzt === true
if (a.privat !== undefined && (!GESCHUETZT || typeof a.privat !== 'string')) throw new Error('args.privat gibt es nur zusammen mit geschuetzt: true (Text erwartet)')
const PRIVAT = a.privat || '../vanillekipferl-combo-privat'
const PRIVAT_WORKTREE = (a.weiter && a.weiter.privatWorktree) || `${PRIVAT}-${a.kurzname}`
const ORDNER_PFAD = GESCHUETZT ? `${PRIVAT_WORKTREE}/${a.ordner}` : `${a.ordner}/`
const SCHUTZ = !GESCHUETZT ? '' :
  `\nGESCHÜTZTES STÜCK (Konzept konzept/erledigt/geschuetzte-stuecke.md, Abschnitt „Ein geschütztes Stück“ deiner Definition): ` +
  `lied.toml trägt geschuetzt = true. Die Quellen liegen NICHT im öffentlichen Repo, sondern im privaten (${PRIVAT}, Worktree ${PRIVAT_WORKTREE} ` +
  `auf einem Zweig ${a.kurzname}); der Stück-Ordner ist ${ORDNER_PFAD}. Gebaut wird aus dem öffentlichen Worktree – nur in einen Scratch-Ordner, nie nach docs/: ` +
  `uv run --with lilypond --with pypdf --with cryptography python tools/lied.py ${ORDNER_PFAD} --pruefen --docs <Scratchpad>/seite/docs 2>&1 | cat – das Werkzeug liest das Passwort ` +
  `selbst und schreibt nur .enc-Dateien; ohne --docs bricht es ab: geschützte Stücke veröffentlicht die CI des privaten Repos (E-9), sobald die Quellen auf main des ` +
  `privaten Repos liegen. Quellen-Commits gehen ins private Repo, in den öffentlichen Zweig kommen keine .enc-Dateien, keine Liste, keine Startseite (nur README-Zeile und TODO.md). ` +
  `Das Passwort (geheim.toml) liest, nennt und schreibst du nie – nicht in Befehle, Berichte, Bilder; Tests und Bilder laufen mit einem ` +
  `Probe-Passwort (--geheim <Scratchpad>/geheim-probe.toml, Kopie von docs/ im Scratchpad). Nichts von den Noten in das öffentliche Repo.\n`

const UMSETZER = {
  type: 'object',
  properties: {
    zweig: { type: 'string', description: 'Name des Zweigs' },
    worktree: { type: 'string', description: 'Pfad des Worktrees' },
    commits: { type: 'string', description: 'z. B. "3 Commits (abc123..def456)"' },
    privatWorktree: { type: 'string', description: 'nur bei einem geschützten Stück: Pfad des Worktrees im privaten Repo' },
    bericht: { type: 'string', description: 'Bericht in der Form der Definition des Agenten umsetzer' },
    fragen: { type: 'array', items: { type: 'string' }, description: 'Fragen an den Besitzer (Musikalisches, Wortlaut, unlesbare Stellen der Quelle); leer, wenn keine' },
  },
  required: ['zweig', 'worktree', 'bericht', 'fragen'],
}

const BEFUND = {
  type: 'object',
  properties: {
    gewicht: { type: 'string', enum: ['blockiert', 'sollte', 'Kleinigkeit'] },
    stelle: { type: 'string', description: 'Datei:Zeile oder Takt und Stimme' },
    text: { type: 'string' },
    vorschlag: { type: 'string' },
  },
  required: ['gewicht', 'stelle', 'text'],
}

const URTEIL = {
  type: 'object',
  properties: {
    urteil: { type: 'string', enum: ['Freigabe', 'keine Freigabe'] },
    befunde: { type: 'array', items: BEFUND },
    fragen: { type: 'array', items: { type: 'string' }, description: 'Fragen an den Besitzer, jede für sich verständlich' },
    nichtGeprueft: { type: 'string' },
  },
  required: ['urteil', 'befunde', 'fragen'],
}

const UNTERLAGEN = `Unterlagen: konzept/erledigt/neues-stueck.md (Abschnitte 3, 4, 8 und 10), Skills neues-stueck und noten-bauen, ` +
  `besetzung.toml (Lagen und Instrumente), tools/vorlage/ (Vorlage des Stück-Ordners).` + SCHUTZ

function befundeText(l, p) {
  const zeilen = []
  for (const [wer, r] of [['Notenlektor', l], ['Prüfer', p]]) {
    if (!r) continue
    for (const b of r.befunde) zeilen.push(`- (${wer}, ${b.gewicht}) ${b.stelle}: ${b.text}${b.vorschlag ? ` – Vorschlag: ${b.vorschlag}` : ''}`)
  }
  return zeilen.join('\n')
}

function einmalig(listen) {
  return [...new Set(listen.flat().filter(Boolean))]
}

// ---------------------------------------------------------------- Umsetzen

phase('Umsetzen')
let zweig = a.kurzname
let umsetzer
if (a.weiter) {
  umsetzer = await agent(
    `Schritt: Neues Stück „${a.titel}“ weiterführen – Zweig ${a.kurzname}, Worktree ${WORKTREE} (existiert schon; nicht neu anlegen).\n` +
    `Der Besitzer hat die offenen Fragen beantwortet, wörtlich:\n${a.weiter.antworten || '(keine Antworten angegeben)'}\n\n` +
    `Setze die Antworten in den Noten und im README des Stück-Ordners (${ORDNER_PFAD}) um, baue neu (tools/lied.py), stempele, ` +
    `teste, committe, und melde. Nicht mergen, nicht pushen.\n\n` +
    `Die ursprünglichen Entscheidungen:\n${a.entscheidungen}\n\nQuellen: ${a.quellen}\n${UNTERLAGEN}\n` +
    `Kurzname für Zweig und Worktree: ${a.kurzname}`,
    { agentType: 'umsetzer', phase: 'Umsetzen', label: 'Umsetzer: weiterführen', schema: UMSETZER })
} else {
  umsetzer = await agent(
    `Schritt: Neues Stück „${a.titel}“ anlegen (Kennung ${a.kennung}, Ordner ${ORDNER_PFAD}) – ohne Konzept-Stufe; es gilt der ` +
    `Abschnitt „Ein neues Stück anlegen“ deiner Definition und konzept/erledigt/neues-stueck.md, Abschnitte 3 und 8.\n\n` +
    `Quellen (mit Read ansehen): ${a.quellen}\n\n` +
    `Entschieden vom Besitzer, nicht neu aufrollen (gehört wörtlich mit Datum ins README des Stück-Ordners unter ` +
    `„Besetzung und Entscheidungen“):\n${a.entscheidungen}\n\n` +
    `Ziel – fertig, wenn: Stück-Ordner ${ORDNER_PFAD} aus tools/vorlage/ angelegt und ausgefüllt (noten.ly, notensatz.ly, viewer.ly, lied.toml, ` +
    `README.md); tools/lied.py baut ohne Abbruch (PDF, Blätter, Daten); Stempel, Tests und Bilder von Startseite ` +
    `und Übungsseite hell und dunkel nach Ablauf deiner Definition; eine Zeile im README an der Wurzel (Tabelle der Stücke).\n` +
    `Grenzen: keine Änderung an tools/, besetzung.toml, docs/js, docs/css oder anderen Stücken; Besetzung und Lagen aus ` +
    `besetzung.toml sind Vorgabe. Ein Ton über oder unter der Lage einer Stimme ist eine Frage an den Besitzer, keine ` +
    `Eigenmächtigkeit: nicht umsetzen, im Bericht unter „Offene Fragen“ nennen. Dasselbe für unlesbare Stellen der Quelle.\n` +
    `Bericht: im Feld „fragen“ jede offene Frage einzeln, jede für sich verständlich.\n${UNTERLAGEN}\n` +
    `Kurzname für Zweig und Worktree: ${a.kurzname}`,
    { agentType: 'umsetzer', phase: 'Umsetzen', label: 'Umsetzer: Stück anlegen', schema: UMSETZER })
}
if (!umsetzer) throw new Error('Der Umsetzer hat kein Ergebnis geliefert – Lauf abgebrochen (Worktree prüfen: ' + WORKTREE + ')')
zweig = umsetzer.zweig || zweig
const worktree = umsetzer.worktree || WORKTREE
const privatWorktree = GESCHUETZT ? (umsetzer.privatWorktree || PRIVAT_WORKTREE) : null
let agenten = 1
let fragen = [...umsetzer.fragen]

// ---------------------------------------------------------------- Prüfen und Nachbessern

let lektor = null
let pruefer = null
let runde = 0
let freigabe = false
while (runde < MAX_RUNDEN) {
  runde++
  phase('Prüfen')
  const kopf = `Zweig ${zweig}, Worktree ${worktree}${GESCHUETZT ? `, privater Zweig ${zweig}, privater Worktree ${privatWorktree}` : ''}. ` +
    `Schritt: Neues Stück „${a.titel}“ (Stück-Ordner ${ORDNER_PFAD}, Kennung ${a.kennung}); ` +
    `kein Konzept-Schritt – du prüfst gegen den Auftrag: die Quellen (${a.quellen}) und die Entscheidungen des Besitzers:\n${a.entscheidungen}\n` +
    (a.weiter ? `Spätere Antworten des Besitzers:\n${a.weiter.antworten}\n` : '') +
    `Du änderst nichts.\n${UNTERLAGEN}`
  const rs = await parallel([
    () => agent(`${kopf}\nPrüfe musikalisch (Lage, Silben, Takte, Akkorde, Griffe, Schüttler, Abweichungen von der Quelle) und gib dein Urteil.`,
      { agentType: 'notenlektor', phase: 'Prüfen', label: `Notenlektor, Runde ${runde}`, schema: URTEIL }),
    () => agent(`${kopf}\nPrüfe technisch (Bau, Probestück, Erzeugtes, Stempel, Tests, Startseite und Übungsseite hell und dunkel, Projektregeln) und gib dein Urteil. ` +
      `Ob die Musik stimmt, prüft der Notenlektor.`,
      { agentType: 'pruefer', phase: 'Prüfen', label: `Prüfer, Runde ${runde}`, schema: URTEIL }),
  ])
  agenten += 2
  lektor = rs[0]
  pruefer = rs[1]
  fragen = einmalig([umsetzer.fragen, lektor ? lektor.fragen : [], pruefer ? pruefer.fragen : []])
  log(`Runde ${runde}: Notenlektor ${lektor ? lektor.urteil : 'ohne Ergebnis'}, Prüfer ${pruefer ? pruefer.urteil : 'ohne Ergebnis'}, ${fragen.length} offene Fragen`)
  freigabe = !!lektor && !!pruefer && lektor.urteil === 'Freigabe' && pruefer.urteil === 'Freigabe'
  if (freigabe) break
  if (!lektor || !pruefer) { log('Ein Prüfer hat kein Ergebnis geliefert – kein Nachbessern auf unvollständiger Grundlage; Ergebnis geht an die Regie.'); break }
  if (runde === MAX_RUNDEN) { log(`Nach ${MAX_RUNDEN} Runden noch keine Freigabe – Befunde gehen an die Regie.`); break }

  phase('Nachbessern')
  const text = befundeText(lektor, pruefer)
  umsetzer = await agent(
    `Schritt: Neues Stück „${a.titel}“, Runde ${runde + 1} – Zweig ${zweig}, Worktree ${worktree}${GESCHUETZT ? `, privater Worktree ${privatWorktree}` : ''} (existiert; arbeite dort weiter).\n` +
    `Notenlektor und Prüfer haben Folgendes gefunden. Behebe es im selben Zweig (Quelle ändern, neu bauen, stempeln, testen, ` +
    `committen), außer es verlangt eine Entscheidung des Besitzers – dann nicht raten, sondern im Feld „fragen“ nennen:\n${text || '(nur Fragen)'}\n\n` +
    `Offene Fragen an den Besitzer bleiben offen; setze sie nicht eigenmächtig um.\n` +
    `Die Entscheidungen des Besitzers:\n${a.entscheidungen}\nQuellen: ${a.quellen}\n${UNTERLAGEN}\n` +
    `Kurzname für Zweig und Worktree: ${a.kurzname}`,
    { agentType: 'umsetzer', phase: 'Nachbessern', label: `Umsetzer: Nachbessern ${runde}`, schema: UMSETZER })
  agenten += 1
  if (!umsetzer) { log('Der Umsetzer hat beim Nachbessern kein Ergebnis geliefert – Ergebnis geht an die Regie.'); break }
}

log(`${agenten} Agenten eingesetzt (Obergrenze 10)`)
return {
  zweig,
  worktree,
  privatWorktree,
  freigabe,
  runden: runde,
  agenten,
  notenlektor: lektor,
  pruefer,
  offeneFragen: fragen,
  umsetzerBericht: umsetzer ? umsetzer.bericht : null,
  hinweis: freigabe
    ? 'Beide haben freigegeben. Offene Fragen (falls vorhanden) zuerst dem Besitzer stellen; dann gegenlesen, übernehmen und veröffentlichen (Skill regie, Skill veroeffentlichen)' +
      (GESCHUETZT ? ' – bei einem geschützten Stück den privaten Zweig nach main des privaten Repos (die CI dort veröffentlicht verschlüsselt: gh run watch -R tgd1975/vanillekipferl-combo-privat), den öffentlichen für sich.' : '.')
    : 'Keine Freigabe: Befunde und Fragen auswerten, dem Besitzer nur stellen, was er entscheiden muss, danach mit args.weiter fortsetzen.',
}
