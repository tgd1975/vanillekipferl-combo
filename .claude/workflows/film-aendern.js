export const meta = {
  name: 'film-aendern',
  description: 'Einführungsfilm ändern: Umsetzer macht Entwurf und Skizze, Filmkritiker und Prüfer sehen sie gleichzeitig an (höchstens zwei Runden), dann ein einziger voller Bau mit Prüfung; veröffentlicht nichts',
  whenToUse: 'Nachdem der Besitzer den Vorschlag mit „umsetzen“ bestätigt und den Workflow verlangt hat (Skill film-drehen). Auch zum Weitermachen nach Rückfragen (args.weiter).',
  phases: [
    { title: 'Entwurf', detail: 'Umsetzer: Entwurf der Szenen und Skizze des ganzen Films, kein voller Bau' },
    { title: 'Kritik', detail: 'Filmkritiker (Bild) und Prüfer (Technik) gleichzeitig' },
    { title: 'Nachbessern', detail: 'Umsetzer arbeitet die Befunde im selben Zweig ab, wieder Entwurf und Skizze' },
    { title: 'Voller Bau', detail: 'ein Umsetzer allein: letzte Befunde, ein Bau, pruefen.mjs' },
    { title: 'Schlussprüfung', detail: 'Filmkritiker an den Bögen des fertigen Films' },
  ],
}

// Skill film-drehen, Konzept konzept/offen/filmwerkstatt.md Abschnitt 4. Höchstens 8 Agenten:
// 1 Entwurf + 2 Runden zu je 2 Prüfern + 1 Nachbesserung + 1 voller Bau + 1 Schlussprüfung.
// Hat der Umsetzer eine Frage, die nur der Besitzer beantworten kann, kehrt der Lauf sofort zurück (Fortsetzen mit `weiter`).
// Ins Release geladen wird hier nichts: Das macht nur die Regie.
//
// args: { kurzname, auftrag, szenen, entscheidungen?, weiter? }
//   kurzname        Zweig und Worktree (../vanillekipferl-combo-<kurzname>)
//   auftrag         Was sich ändern soll: der vom Besitzer bestätigte Vorschlag (Tabelle Zeit, Bild, Ton, Text)
//   szenen          Nummern der betroffenen Szenen, z. B. [3]
//   entscheidungen  Antworten des Besitzers, wörtlich
//   weiter          { worktree, antworten } – nach Rückfragen im selben Worktree weiterführen

const MAX_RUNDEN = 2

const a = args || {}
for (const k of ['kurzname', 'auftrag']) {
  if (!a[k] || typeof a[k] !== 'string') throw new Error(`args.${k} fehlt (Text erwartet) – siehe Skill film-drehen`)
}
if (!Array.isArray(a.szenen) || !a.szenen.length || !a.szenen.every(Number.isInteger)) {
  throw new Error('args.szenen fehlt (Liste der Szenennummern, z. B. [3]) – siehe Skill film-drehen')
}
const WORKTREE = (a.weiter && a.weiter.worktree) || `../vanillekipferl-combo-${a.kurzname}`
const SZENEN = a.szenen.join(', ')
const ENTSCHIEDEN = a.entscheidungen ? `Entschieden vom Besitzer, nicht neu aufrollen:\n${a.entscheidungen}\n` : ''
const ANTWORTEN = a.weiter ? `Antworten des Besitzers auf die offenen Fragen und Stand seit dem letzten Lauf, wörtlich:\n${a.weiter.antworten || '(keine Antworten angegeben)'}\n` : ''
const UNTERLAGEN = `Unterlagen: film/GESTALTUNG.md (Regeln für Bild, Ton und Text), Skill film-drehen, film/README.md (Befehle), ` +
  `konzept/erledigt/einfuehrungsfilm.md (Drehbuch und Entscheidungen E-1 bis E-13).`
const GRENZEN = `Grenzen: Den gesprochenen Wortlaut änderst du nur so, wie er im Auftrag oder in den Entscheidungen steht. Die Seite unter docs/ ` +
  `änderst du nicht für den Film (nur was die Werkzeuge schreiben: die Filmseite beim Bau, die Vorschaubilder nur mit node film/bauen.mjs --vorschau). ` +
  `Nicht mergen, nicht pushen, nichts ins Release laden ` +
  `(das macht nur die Regie). Keine eigenen Prüfskripte. Den Worktree mit dem Bau stehen lassen. Was nur der Besitzer beantworten kann (neuer ` +
  `Wortlaut, Aussehen einer Figur), rätst du nicht: nenne es im Feld „fragen“ – dann hält der Workflow.\n`

const FELDER = {
  zweig: { type: 'string', description: 'Name des Zweigs' },
  worktree: { type: 'string', description: 'Pfad des Worktrees' },
  commits: { type: 'string', description: 'z. B. "3 Commits (abc123..def456)"' },
  mp4: { type: 'string', description: 'Pfad der MP4 des vollen Baus; leer, wenn in diesem Schritt nicht voll gebaut wurde' },
  bericht: { type: 'string', description: 'Bericht in der Form der Definition des Agenten umsetzer' },
  fragen: { type: 'array', items: { type: 'string' }, description: 'Fragen, die nur der Besitzer beantworten kann, jede für sich verständlich; leer, wenn keine. Gefüllt hält der Workflow an.' },
}
const UMSETZER = { type: 'object', properties: FELDER, required: ['zweig', 'worktree', 'bericht', 'fragen'] }
const BAU = { type: 'object', properties: FELDER, required: ['zweig', 'worktree', 'bericht', 'fragen', 'mp4'] }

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

function befundeText(k, p) {
  const zeilen = []
  for (const [wer, r] of [['Filmkritiker', k], ['Prüfer', p]]) {
    if (!r) continue
    for (const b of r.befunde) zeilen.push(`- (${wer}, ${b.gewicht}, Bau: ${b.bau}) ${b.stelle}: ${b.text}${b.vorschlag ? ` – Vorschlag: ${b.vorschlag}` : ''}`)
  }
  return zeilen.join('\n')
}

function einmalig(listen) {
  return [...new Set(listen.flat().filter(Boolean))]
}

// Fragen von Filmkritiker und Prüfer für den Auftrag an den Umsetzer; `halt` sagt, was er bei einer dringenden tut
function fragenText(k, p, halt) {
  const f = einmalig([k ? k.fragen : [], p ? p.fragen : []])
  return f.length ? `Fragen von Filmkritiker und Prüfer an den Besitzer:\n${f.map((x) => `- ${x}`).join('\n')}\nGehört eine davon vor den Bau, ${halt}\n` : ''
}

// ---------------------------------------------------------------- Entwurf

phase('Entwurf')
let umsetzer = await agent(
  `Schritt: Einführungsfilm ändern (Szenen ${SZENEN}) – Zweig ${a.kurzname}, Worktree ${WORKTREE} ` +
  (a.weiter ? '(existiert schon; nicht neu anlegen).' : '(neu anlegen, von main).') +
  ` Es gilt der Abschnitt „Film“ deiner Definition.\n\nAuftrag:\n${a.auftrag}\n\n${ENTSCHIEDEN}${ANTWORTEN}` +
  `Ziel dieses Schritts: Drehbuch, Läufe und Bühne ändern, Entwurf der betroffenen Szenen, dann die Skizze des ganzen Films (sie vergleicht ` +
  `selbst mit dem letzten Bau, Bögen unter film/build/skizze/boegen/); die Bögen selbst ansehen, committen, melden. Noch kein voller Bau – der ` +
  `kommt erst nach der Kritik.\n${GRENZEN}${UNTERLAGEN}\n` +
  `Kurzname für Zweig und Worktree: ${a.kurzname}`,
  { agentType: 'umsetzer', phase: 'Entwurf', label: 'Umsetzer: Entwurf und Skizze', schema: UMSETZER })
if (!umsetzer) throw new Error('Der Umsetzer hat kein Ergebnis geliefert – Lauf abgebrochen (Worktree prüfen: ' + WORKTREE + ')')
const zweig = umsetzer.zweig || a.kurzname
const worktree = umsetzer.worktree || WORKTREE
let agenten = 1
let fragen = [...umsetzer.fragen]
let halt = umsetzer.fragen.length > 0   // Fragen des Umsetzers halten an
let abbruch = null

// ---------------------------------------------------------------- Kritik und Nachbessern

let kritik = null
let pruefer = null
let runde = 0
while (!halt && runde < MAX_RUNDEN) {
  runde++
  phase('Kritik')
  const kopf = `Zweig ${zweig}, Worktree ${worktree}. Schritt: Änderung am Einführungsfilm, Szenen ${SZENEN} – kein Konzept-Schritt, du prüfst ` +
    `gegen den Auftrag:\n${a.auftrag}\n${ENTSCHIEDEN}${ANTWORTEN}` +
    `Stand: Entwurf (film/build/entwurf/) und Skizze, noch kein voller Bau (Absicht). Die Bögen der Skizze liegen unter ${worktree}/film/build/skizze/boegen/, je ` +
    `geänderter Szene auch vergleich-szene-NN.jpg (alt | neu gegen den letzten Bau). Eine ganze MP4 unter film/build/ stammt, falls vorhanden, ` +
    `aus einem früheren Lauf und ist nicht der neue Stand. Du änderst nichts. Je Befund im Feld „bau“, was die Behebung braucht.\n${UNTERLAGEN}`
  const rs = await parallel([
    () => agent(`${kopf}\nSieh den Film an: zuerst Szene ${SZENEN}, dann die Nachbarn, dann den ganzen Film; dichte Bögen aus dem Entwurf mit ` +
      `node film/pruefen.mjs --bau film/build/entwurf --szene n --ziel <Scratchpad>/film im Worktree. Gib dein Urteil.`,
      { agentType: 'filmkritiker', phase: 'Kritik', label: `Filmkritiker, Runde ${runde}`, schema: URTEIL }),
    () => agent(`${kopf}\nPrüfe technisch nach deinem Abschnitt „Film“ (Auftrag, Drehbuch und Code, Tests, Filmseite und Vorschaubild, ` +
      `Projektregeln). Das Bild prüft der Filmkritiker, die dichten Bögen macht er. Gib dein Urteil.`,
      { agentType: 'pruefer', phase: 'Kritik', label: `Prüfer, Runde ${runde}`, schema: URTEIL }),
  ])
  agenten += 2
  kritik = rs[0]
  pruefer = rs[1]
  fragen = einmalig([fragen, kritik ? kritik.fragen : [], pruefer ? pruefer.fragen : []])
  if (!kritik || !pruefer) { abbruch = 'Ein Prüfer hat kein Ergebnis geliefert – kein Weiterbauen auf unvollständiger Grundlage.'; break }
  log(`Runde ${runde}: Filmkritiker ${kritik.urteil}, Prüfer ${pruefer.urteil}`)
  if ((kritik.urteil === 'Freigabe' && pruefer.urteil === 'Freigabe') || runde === MAX_RUNDEN) break

  phase('Nachbessern')
  umsetzer = await agent(
    `Schritt: Einführungsfilm, Runde ${runde + 1} – Zweig ${zweig}, Worktree ${worktree} (existiert; arbeite dort weiter).\n` +
    `Filmkritiker und Prüfer haben Folgendes gefunden. Behebe es gesammelt im selben Zweig, dann Entwurf und Skizze noch einmal, committen ` +
    `und melden. Noch kein voller Bau.\n${befundeText(kritik, pruefer) || '(keine Befunde)'}\n` +
    `${fragenText(kritik, pruefer, 'nenne sie im Feld „fragen“ – dann hält der Lauf.')}\n` +
    `Der Auftrag:\n${a.auftrag}\n${ENTSCHIEDEN}${ANTWORTEN}${GRENZEN}${UNTERLAGEN}\nKurzname für Zweig und Worktree: ${a.kurzname}`,
    { agentType: 'umsetzer', phase: 'Nachbessern', label: 'Umsetzer: Nachbessern', schema: UMSETZER })
  agenten += 1
  if (!umsetzer) { abbruch = 'Der Umsetzer hat beim Nachbessern kein Ergebnis geliefert.'; break }
  fragen = einmalig([fragen, umsetzer.fragen])
  halt = umsetzer.fragen.length > 0
}

// ---------------------------------------------------------------- Voller Bau und Schlussprüfung

let mp4 = null
let schluss = null
if (!halt && !abbruch) {
  phase('Voller Bau')
  const rest = befundeText(kritik, pruefer)
  umsetzer = await agent(
    `Schritt: Einführungsfilm, voller Bau – Zweig ${zweig}, Worktree ${worktree} (existiert). Du bist allein: kein anderer Agent läuft.\n` +
    (rest ? `Offene Befunde der letzten Runde zuerst beheben, soweit ohne Entscheidung des Besitzers, dann die Skizze noch einmal:\n${rest}\n` : 'Keine offenen Befunde.\n') +
    fragenText(kritik, pruefer, 'nenne sie im Feld „fragen“ und baue nicht (mp4 leer) – dann hält der Lauf.') +
    `Dann der eine volle Bau (node film/bauen.mjs, im Hintergrund – er dauert länger, als ein Befehl im Vordergrund laufen darf; während er ` +
    `läuft, nichts Schweres). Hat sich die Bühne geändert, danach node film/bauen.mjs --vorschau (schreibt nur, wenn sich etwas ändert), dann ` +
    `python3 tools/stempel.py. Dann node film/pruefen.mjs (jedes ✗ und jeden offenen Punkt beheben oder melden) und die Bögen unter ` +
    `film/build/boegen/ ansehen, Filmseite und Stempel, erst dann die Tests; committen und melden. Im Feld „mp4“ der Pfad der fertigen MP4.\n\n` +
    `Der Auftrag:\n${a.auftrag}\n${ENTSCHIEDEN}${ANTWORTEN}${GRENZEN}${UNTERLAGEN}\nKurzname für Zweig und Worktree: ${a.kurzname}`,
    { agentType: 'umsetzer', phase: 'Voller Bau', label: 'Umsetzer: voller Bau', schema: BAU })
  agenten += 1
  if (!umsetzer) {
    abbruch = 'Der Umsetzer hat beim vollen Bau kein Ergebnis geliefert.'
  } else {
    fragen = einmalig([fragen, umsetzer.fragen])
    mp4 = umsetzer.mp4 || null
    if (!mp4 && umsetzer.fragen.length) halt = true
    else if (!mp4) abbruch = 'Der volle Bau hat keine MP4 geliefert.'
  }
}
if (mp4) {
  phase('Schlussprüfung')
  schluss = await agent(
    `Zweig ${zweig}, Worktree ${worktree}. Schlussprüfung des fertigen Films ${mp4} (Szenen ${SZENEN} geändert): Bögen unter ` +
    `${worktree}/film/build/boegen/, Ergebnis von pruefen.mjs in film/build/pruefung.json. Zuerst Szene ${SZENEN}, dann die Nachbarn, dann der ` +
    `ganze Film. Du änderst nichts; je Befund im Feld „bau“, was die Behebung braucht.\n` +
    `Der Auftrag:\n${a.auftrag}\n${ENTSCHIEDEN}${ANTWORTEN}${UNTERLAGEN}`,
    { agentType: 'filmkritiker', phase: 'Schlussprüfung', label: 'Filmkritiker: Schlussprüfung', schema: URTEIL })
  agenten += 1
  fragen = einmalig([fragen, schluss ? schluss.fragen : []])
  if (!schluss) abbruch = 'Die Schlussprüfung hat kein Ergebnis geliefert.'
}

const freigabe = !!schluss && schluss.urteil === 'Freigabe' && !!pruefer && pruefer.urteil === 'Freigabe'
if (abbruch) log(abbruch)
log(`${agenten} Agenten eingesetzt (Obergrenze 8)`)
return {
  zweig,
  worktree,
  mp4,
  freigabe,
  runden: runde,
  agenten,
  filmkritiker: kritik,
  pruefer,
  schlusspruefung: schluss,
  offeneFragen: fragen,
  umsetzerBericht: umsetzer ? umsetzer.bericht : null,
  hinweis: halt
    ? `Der Umsetzer hat eine Frage, die nur der Besitzer beantworten kann (offeneFragen), noch ohne vollen Bau: stellen und den Workflow mit ` +
      `args.weiter { worktree: "${worktree}", antworten } fortsetzen.`
    : abbruch
    ? `${abbruch} Worktree ${worktree} prüfen; wie weiter, steht im Skill film-drehen unter „Wer arbeitet“.`
    : freigabe
    ? 'Filmkritiker und Prüfer geben frei. Freigegeben ist der Film erst, wenn du (Regie) auch das Delta seit der letzten Prüfung und die Bögen ' +
      'selbst gelesen hast. Offene Fragen (falls vorhanden) zuerst dem Besitzer stellen. Dann nach Skill film-drehen veröffentlichen („umsetzen“ ' +
      'schließt das ein) und eine Zeile „Für dich“: den neuen Film mit Ton ansehen. Den Worktree erst nach dem Ablegen des Baus entfernen.'
    : 'Keine volle Freigabe: Befunde von Schlussprüfung und Prüfer auswerten („bau“ sagt, ob ein neuer Bau nötig ist); hat der Prüfer in der ' +
      'letzten Runde nicht freigegeben, das Delta selbst gegenlesen. Dem Besitzer nur stellen, was er entscheiden muss. Nichts ist veröffentlicht.',
}
