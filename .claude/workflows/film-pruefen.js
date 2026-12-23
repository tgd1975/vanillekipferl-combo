export const meta = {
  name: 'film-pruefen',
  description: 'Fertigen Einführungsfilm prüfen: Filmkritiker (Bild) und Prüfer (Technik) gleichzeitig; ändert nichts',
  whenToUse: 'Auf das Wort des Besitzers, etwa vor dem Verschicken des Links oder nach einem Bau (Skill film-drehen).',
  phases: [
    { title: 'Prüfen', detail: 'Filmkritiker und Prüfer sehen denselben Film gleichzeitig, jeder nur lesend' },
  ],
}

// Skill film-drehen. Zwei Agenten, eine Runde, nichts wird geändert, gebaut oder hochgeladen.
//
// args: { bau?, worktree?, zweig?, schwerpunkt? }
//   bau          Ordner eines fertigen Baus; ohne Angabe film/build des Worktrees, sonst der letzte Bau (der Film online)
//   worktree     Worktree des Zweigs, falls es einen gibt
//   zweig        Zweig, der zum Bau gehört (Standard: main)
//   schwerpunkt  Worauf besonders zu achten ist, z. B. "Szene 3, Spuren"

const a = args || {}
const zweig = a.zweig || 'main'
const LETZTER = '~/.cache/vanillekipferl-film/letzter-bau'
const BAU = a.bau || (a.worktree ? `${a.worktree}/film/build` : LETZTER)

const BEFUND = {
  type: 'object',
  properties: {
    gewicht: { type: 'string', enum: ['blockiert', 'sollte', 'Kleinigkeit'] },
    stelle: { type: 'string', description: 'bei Bild und Ton Szene und Filmzeit, sonst Datei:Zeile' },
    text: { type: 'string', description: 'bei Bild und Ton mit der verletzten Regel aus film/GESTALTUNG.md' },
    vorschlag: { type: 'string' },
    bau: { type: 'string', enum: ['voll', 'buehne', 'keiner'], description: 'Was die Behebung braucht: vollen Bau, nur die Bühne (--nur-film) oder keinen Bau' },
  },
  required: ['gewicht', 'stelle', 'text', 'bau'],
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

const kopf = `Einführungsfilm prüfen: Zweig ${zweig}${a.worktree ? `, Worktree ${a.worktree}` : ''}. Fertiger Film: Bau ${BAU}` +
  `${BAU === LETZTER ? ' (der letzte Bau – er gehört zum Film, der online ist)' : ''}. Kein Konzept-Schritt, keine Änderung: du prüfst den ` +
  `Film, wie er ist; nichts committen, nichts neu bauen, nichts ins Release laden. Die Werkzeuge arbeiten auf film/build des Checkouts, in dem ` +
  `du sie aufrufst. Liegt der Bau woanders, sieh seine Bögen unter ${BAU}/boegen/ an; einen vorhandenen Bau überschreibst du nie. ` +
  `Je Befund im Feld „bau“, was die Behebung braucht.` +
  (a.schwerpunkt ? `\nSchwerpunkt: ${a.schwerpunkt}` : '') +
  `\nUnterlagen: film/GESTALTUNG.md, film/README.md, konzept/erledigt/einfuehrungsfilm.md, Skill film-drehen.`

phase('Prüfen')
const rs = await parallel([
  () => agent(`${kopf}\nSieh den ganzen Film an und gib dein Urteil. Fehlen Bögen und ist film/build leer, holt node film/bauen.mjs --holen den ` +
    `letzten Bau; sonst nenne unter „nichtGeprueft“, was du nicht sehen konntest.`,
    { agentType: 'filmkritiker', phase: 'Prüfen', label: 'Filmkritiker', schema: URTEIL }),
  () => agent(`${kopf}\nPrüfe technisch nach deinem Abschnitt „Film“: Prüfergebnis des Baus (pruefung.json), passt er zum Zweigstand, Filmseite ` +
    `und Vorschaubild, Tests. Du holst keinen Bau. Das Bild prüft der Filmkritiker.`,
    { agentType: 'pruefer', phase: 'Prüfen', label: 'Prüfer', schema: URTEIL }),
])
const kritik = rs[0]
const pruefer = rs[1]
log(`Filmkritiker: ${kritik ? kritik.urteil : 'ohne Ergebnis'}, Prüfer: ${pruefer ? pruefer.urteil : 'ohne Ergebnis'}`)
return {
  bau: BAU,
  zweig,
  freigabe: !!kritik && !!pruefer && kritik.urteil === 'Freigabe' && pruefer.urteil === 'Freigabe',
  filmkritiker: kritik,
  pruefer,
  offeneFragen: [...new Set([...(kritik ? kritik.fragen : []), ...(pruefer ? pruefer.fragen : [])])],
}
