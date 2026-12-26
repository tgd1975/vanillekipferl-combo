export const meta = {
  name: 'neues-stueck',
  description: 'Neues Stück anlegen: Umsetzer schreibt Ordner und Noten, Notenlektor und Prüfer prüfen gleichzeitig, Befunde gehen zurück (höchstens drei Runden); fehlt dem Trainer etwas, hält er vor den Prüfern',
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
// Meldet der Umsetzer im Feld `trainerFehlt`, was Werkzeug oder Trainer für das Stück nicht können (Konzept
// konzept/erledigt/neues-stueck-schneller.md, 3.3, E-2), kehrt der Lauf vor den nächsten Prüfern zurück: Die Regie bringt die
// Fähigkeit als eigenen Schritt nach main, holt main in den Zweig des Stücks und setzt mit `weiter` fort.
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
  `privaten Repos liegen. Quellen-Commits gehen ins private Repo, in den öffentlichen Zweig kommen keine .enc-Dateien, keine Liste, keine Startseite (nur die README-Zeile). ` +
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
    trainerFehlt: { type: 'array', items: { type: 'string' }, description: 'Was dem Trainer oder dem Werkzeug für dieses Stück fehlt (etwa Anschläge dichter als erprobt, neue Taktart oder Stimmenart), je Sache mit Stimme, Takt und dem roten Test; leer, wenn nichts fehlt. Gefüllt hält der Workflow vor den Prüfern an.' },
  },
  required: ['zweig', 'worktree', 'bericht', 'fragen', 'trainerFehlt'],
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

// Gilt für jeden Auftrag an den Umsetzer (anlegen, weiterführen, nachbessern)
const GRENZEN = `Grenzen: keine Änderung an tools/, tests/, besetzung.toml, docs/js, docs/css oder anderen Stücken und nichts an den ` +
  `Grenzwerten der Bewertung; das Tempo des Stücks änderst du nie, damit ein Test grün wird (nur auf ein Wort des Besitzers). ` +
  `Besetzung und Lagen aus besetzung.toml sind Vorgabe. Was der Trainer oder das Werkzeug nicht kann, umgehst du nicht und ` +
  `lockerst nichts dafür: melde es im Feld „trainerFehlt“.\n`

const fehltDemTrainer = (u) => ((u && u.trainerFehlt) || []).filter(Boolean)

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
    `Antworten des Besitzers auf die offenen Fragen und was seit dem letzten Lauf dazugekommen ist, wörtlich:\n${a.weiter.antworten || '(keine Antworten angegeben)'}\n\n` +
    `Setze die Antworten in den Noten und im README des Stück-Ordners (${ORDNER_PFAD}) um, baue neu (tools/lied.py), lass gleich die ` +
    `Tests nur für das Stück laufen (VK_NUR, deine Definition), committe, lass die Schranke laufen und melde; was beim letzten Lauf offen blieb ` +
    `(Druckbild, Bilder), holst du nach. Nicht mergen, nicht pushen.\n${GRENZEN}\n` +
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
    `README.md); tools/lied.py baut ohne Abbruch (PDF, Blätter, Daten); gleich nach dem ersten Bau die Tests nur für das Stück ` +
    `(VK_NUR, deine Definition); Bilder von Startseite und Übungsseite hell und dunkel und die Schranke ` +
    `nach Ablauf deiner Definition (nicht stempeln, TODO.md nicht anfassen); eine Zeile im README an der Wurzel (Tabelle der Stücke).\n` +
    GRENZEN +
    `Ein Ton über oder unter der Lage einer Stimme ist eine Frage an den Besitzer, keine ` +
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
let trainerFehlt = fehltDemTrainer(umsetzer)

// ---------------------------------------------------------------- Prüfen und Nachbessern

let lektor = null
let pruefer = null
let runde = 0
let freigabe = false
while (!trainerFehlt.length && runde < MAX_RUNDEN) {
  runde++
  phase('Prüfen')
  const kopf = `Zweig ${zweig}, Worktree ${worktree}${GESCHUETZT ? `, privater Zweig ${zweig}, privater Worktree ${privatWorktree}` : ''}. ` +
    `Schritt: Neues Stück „${a.titel}“ (Stück-Ordner ${ORDNER_PFAD}, Kennung ${a.kennung}); ` +
    `kein Konzept-Schritt – du prüfst gegen den Auftrag: die Quellen (${a.quellen}) und die Entscheidungen des Besitzers:\n${a.entscheidungen}\n` +
    (a.weiter ? `Spätere Antworten des Besitzers und Stand seit dem letzten Lauf:\n${a.weiter.antworten}\n` : '') +
    `Du änderst nichts.\nBericht des Umsetzers:\n${umsetzer.bericht}\n${UNTERLAGEN}`
  const rs = await parallel([
    () => agent(`${kopf}\nPrüfe musikalisch (Lage, Silben, Takte, Akkorde, Griffe, Schüttler, Abweichungen von der Quelle) und gib dein Urteil.`,
      { agentType: 'notenlektor', phase: 'Prüfen', label: `Notenlektor, Runde ${runde}`, schema: URTEIL }),
    () => agent(`${kopf}\nPrüfe technisch nach deiner Definition (Block der Schranke im Bericht, Startseite und Übungsseite hell und dunkel, Projektregeln) und gib dein Urteil. ` +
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
    `Notenlektor und Prüfer haben Folgendes gefunden. Behebe es im selben Zweig (Quelle ändern, neu bauen, committen, ` +
    `Schranke), außer es verlangt eine Entscheidung des Besitzers – dann nicht raten, sondern im Feld „fragen“ nennen:\n${text || '(nur Fragen)'}\n\n` +
    GRENZEN +
    `Offene Fragen an den Besitzer bleiben offen; setze sie nicht eigenmächtig um.\n` +
    `Die Entscheidungen des Besitzers:\n${a.entscheidungen}\nQuellen: ${a.quellen}\n${UNTERLAGEN}\n` +
    `Kurzname für Zweig und Worktree: ${a.kurzname}`,
    { agentType: 'umsetzer', phase: 'Nachbessern', label: `Umsetzer: Nachbessern ${runde}`, schema: UMSETZER })
  agenten += 1
  if (!umsetzer) { log('Der Umsetzer hat beim Nachbessern kein Ergebnis geliefert – Ergebnis geht an die Regie.'); break }
  trainerFehlt = fehltDemTrainer(umsetzer)
  if (trainerFehlt.length) fragen = einmalig([fragen, umsetzer.fragen])   // die Schleife endet hier
}
if (trainerFehlt.length) log(`Dem Trainer fehlt etwas – Halt vor den Prüfern: ${trainerFehlt.join('; ')}`)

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
  trainerFehlt,
  umsetzerBericht: umsetzer ? umsetzer.bericht : null,
  hinweis: trainerFehlt.length
    ? `Dem Trainer fehlt etwas (trainerFehlt), ${runde ? 'noch ohne Freigabe' : 'noch ungeprüft'}. Dem Besitzer in einem Satz sagen, was dazukommt und wie viel ` +
      `länger es dauert – gleich bauen, nicht erst fragen (E-2, Skill neues-stueck). Die Fähigkeit als eigenen Schritt mit eigenem Prüfer nach main bringen ` +
      `(Skill regie), dann main in den Zweig ${zweig} holen (git -C ${worktree} merge main) und den Workflow mit args.weiter fortsetzen; in weiter.antworten ` +
      `steht, was dazugekommen ist, samt den Antworten auf offene Fragen.`
    : freigabe
    ? 'Beide haben freigegeben. Offene Fragen (falls vorhanden) zuerst dem Besitzer stellen; dann gegenlesen, übernehmen und veröffentlichen (Skill regie, Skill veroeffentlichen)' +
      (GESCHUETZT ? ' – bei einem geschützten Stück den privaten Zweig nach main des privaten Repos (die CI dort veröffentlicht verschlüsselt: gh run watch -R tgd1975/vanillekipferl-combo-privat), den öffentlichen für sich.' : '.')
    : 'Keine Freigabe: Befunde und Fragen auswerten, dem Besitzer nur stellen, was er entscheiden muss, danach mit args.weiter fortsetzen.',
}
