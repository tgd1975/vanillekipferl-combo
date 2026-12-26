export const meta = {
  name: 'stueck-pruefen',
  description: 'Vorhandenes Stück prüfen: Notenlektor (Musik) und Prüfer (Technik) gleichzeitig; ändert nichts',
  whenToUse: 'Nach größeren Notenänderungen oder vor dem Auftritt, auf das Wort des Besitzers (Skill neues-stueck).',
  phases: [
    { title: 'Prüfen', detail: 'Notenlektor und Prüfer lesen dasselbe Stück gleichzeitig, jeder nur lesend' },
  ],
}

// Konzept konzept/erledigt/neues-stueck.md, Abschnitt 8.4. Zwei Agenten, eine Runde, nichts wird geändert.
//
// args: { ordner, zweig?, worktree?, quellen?, geschuetzt?, privatWorktree? }
//   ordner    Stück-Ordner an der Repo-Wurzel, z. B. "stille-nacht-heilige-nacht-2026"; bei einem geschützten Stück der Pfad im privaten Repo,
//             z. B. "../vanillekipferl-combo-privat/canon-in-d-2026" (Konzept konzept/erledigt/geschuetzte-stuecke.md)
//   geschuetzt      true bei einem geschützten Stück: die Quellen liegen im privaten Repo, in docs/ nur Verschlüsseltes
//   privatWorktree  Worktree des privaten Repos, wenn der Zweig dort liegt (statt im Haupt-Checkout)
//   zweig     Zweig, der geprüft wird (Standard: main)
//   worktree  Worktree dieses Zweigs, falls es einen gibt
//   quellen   Pfade der Quellen (Klavierheft, Liedtext, Akkorde), wenn sie vorliegen – ohne sie prüft der Notenlektor
//             Takte, Silben, Griffe und Lage, aber keine Abweichungen von der Quelle

const a = args || {}
if (!a.ordner || typeof a.ordner !== 'string') throw new Error('args.ordner fehlt (Stück-Ordner, z. B. "stille-nacht-heilige-nacht-2026") – siehe Skill neues-stueck')
const zweig = a.zweig || 'main'
const GESCHUETZT = a.geschuetzt === true
const SCHUTZ = !GESCHUETZT ? '' :
  `\nGESCHÜTZTES STÜCK: die Quellen liegen im privaten Repo (${a.privatWorktree ? `Worktree ${a.privatWorktree}` : 'Haupt-Checkout ../vanillekipferl-combo-privat'}), ` +
  `in docs/ nur .enc-Dateien, die die CI des privaten Repos dort ablegt. Gebaut wird mit uv run --with lilypond --with pypdf --with cryptography python tools/lied.py <Stück-Ordner> --pruefen --docs <Scratchpad>/neu – ` +
  `nur in einen Scratch-Ordner (ohne --docs bricht das Werkzeug ab); es liest das Passwort selbst; du liest, nennst und kopierst es nie (nie geheim.toml ausgeben). Der Bau ist bestimmt: die .enc-Dateien müssen ` +
  `Byte für Byte denen in docs/ gleichen (sonst hat die CI den Stand noch nicht veröffentlicht: gh run list -R tgd1975/vanillekipferl-combo-privat). Der Prüfer führt außerdem node tools/tests.mjs tests/geschuetzt.test.mjs aus; der Notenlektor liest die Quellen im privaten Repo.`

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

const kopf = `Stück-Ordner ${a.ordner}/ auf Zweig ${zweig}${a.worktree ? `, Worktree ${a.worktree}` : ''}. Kein Konzept-Schritt, ` +
  `keine Änderung: du prüfst das Stück, wie es ist, und änderst nichts (keine Dateien, keine Commits).` +
  (a.quellen ? `\nQuellen: ${a.quellen}` : '\nQuellen liegen nicht vor – Abweichungen von der Quelle kannst du nicht beurteilen; sag es unter „nichtGeprueft“.') +
  `\nUnterlagen: das README des Stück-Ordners (Besetzung und Entscheidungen), besetzung.toml, Skill noten-bauen, ` +
  `konzept/erledigt/neues-stueck.md (Abschnitt 8).` + SCHUTZ

phase('Prüfen')
const rs = await parallel([
  () => agent(`${kopf}\nPrüfe musikalisch (Lage, Silben, Takte, Akkorde, Griffe, Schüttler) und gib dein Urteil.`,
    { agentType: 'notenlektor', phase: 'Prüfen', label: 'Notenlektor', schema: URTEIL }),
  () => agent(`${kopf}\nPrüfe technisch: baue das Stück in einer Kopie im Scratchpad (tools/lied.py <Stück-Ordner> --web, kein Unterschied zu docs/songs ` +
    `und docs/viewer), das Probestück, Stempel und Tests, Startseite und Übungsseite hell und dunkel. Ob die Musik stimmt, prüft der Notenlektor.`,
    { agentType: 'pruefer', phase: 'Prüfen', label: 'Prüfer', schema: URTEIL }),
])
const lektor = rs[0]
const pruefer = rs[1]
log(`Notenlektor: ${lektor ? lektor.urteil : 'ohne Ergebnis'}, Prüfer: ${pruefer ? pruefer.urteil : 'ohne Ergebnis'}`)
return {
  stueck: a.ordner,
  zweig,
  freigabe: !!lektor && !!pruefer && lektor.urteil === 'Freigabe' && pruefer.urteil === 'Freigabe',
  notenlektor: lektor,
  pruefer,
  offeneFragen: [...new Set([...(lektor ? lektor.fragen : []), ...(pruefer ? pruefer.fragen : [])])],
}
