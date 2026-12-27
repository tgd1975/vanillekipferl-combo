---
name: noten-bauen
description: Noten eines Stücks ändern und alles daraus neu erzeugen – PDF-Notensatz, SVG-Notenblätter und Trainer-Daten (JSON) aus den LilyPond-Quellen, mit Tests. Verwenden, wenn an `noten.ly`, `notensatz.ly`, `viewer.ly`, `lied.toml`, `tools/lied.py` oder `tools/lilypond/` etwas geändert wird („Takt 10 im Klavier ändern“, „andere Tonart“, „Bundangabe korrigieren“, „Silbe verschieben“, „PDF neu erzeugen“, „neuer Teil im Lernpfad“).
---

# Noten ändern und neu bauen

Jedes Stück hat seinen Ordner `<titel>-<jahr>/` an der Repo-Wurzel (derzeit `stille-nacht-heilige-nacht-2026/`; das
Probestück für das Werkzeug liegt unter `tests/probestueck/`, die Vorlage für neue Stücke unter `tools/vorlage/` – ein
neues Stück legt der Skill `neues-stueck` an). Alles hier gilt für **jedes** Stück; `<Stück-Ordner>` ist sein Ordner.
Dort wird **nur in den Quellen** geändert; alles unter `pdf/`, `docs/songs/` (auch die Liederliste `index.json`),
`docs/viewer/svg/`, `docs/viewer/<kennung>-schuettelei.html`, `docs/noten/` und die Stück-Blöcke in `docs/index.html`
(zwischen den Markierungen `stuecke:anfang` und `stuecke:ende`) sind erzeugt und werden nie von Hand bearbeitet. Gebaut wird mit **einem** Werkzeug für alle Stücke: `tools/lied.py <Stück-Ordner>`.

| Was soll sich ändern | Datei |
|---|---|
| Töne, Rhythmus, Liedtext, Akkorde, Bundangaben (`\2\fr "3"`, nur bei bewusst anderem Griff – den Rest ergänzt der Bau) oder Lage und Fingersatz (`-1`, `\lage "VII"`, `\halbBarre`), Tonart, Taktart, Auftakt, Tempo (`global`) | `noten.ly` |
| Titel, Komponist, Dichter, Aussehen von Partitur und Einzelstimmen im Druck | `notensatz.ly` (`\header`, `\bookpart`) |
| Notenblätter im Browser (Platz für den Streifen, Übungsblätter) | `viewer.ly` |
| Wer mitspielt (Stimmen, Variable), Teile des Lernpfads, Blätter, Seitenliste, Karte; was in diesem Stück von der Besetzung abweicht | `lied.toml` |
| Name, Kachel, Saiten, Rolle der Stimmen und Lagen der Gesangsstimmen für alle Stücke | `besetzung.toml` an der Repo-Wurzel (Vorgabe für jede `lied.toml`) |
| Schüttelei-Karte: Zeilen, Ersatzsilben, Hinweis, „Für Erwachsene“ | `[karte_inhalt]` in `lied.toml`; die Karte selbst erzeugt das Werkzeug (`tools/karte.py`) aus der Schüttelei-Stimme und dem Liedtext – nie von Hand |
| Zeitmarken für den Viewer, Export der Notenereignisse (für alle Stücke) | `tools/lilypond/` |
| Ein Stück nur für die Combo (fremdes Arrangement): `geschuetzt = true`, auf Wunsch Nennung des Arrangeurs `arrangeur`, `arrangeur_link` | `lied.toml` (siehe „Geschützte Stücke“ unten) |

`trainer.ly` gibt es nicht mehr im Stück-Ordner: das Werkzeug erzeugt sie beim Bauen aus der Stimmenliste in
`lied.toml`. Jedes `\bookpart` trägt im `\header` die Kennung seines Blatts (`vkblatt = "ueb-sopran"`), die in
`lied.toml` unter `[[blatt]]` steht – so wird ein Blatt gefunden, nicht über Stichworte im Untertitel.

**Vorgabe aus `besetzung.toml`:** eine Stimme in `lied.toml` nennt `kennung` und `variable`; Name, Art, Kachel,
`saiten`, `saitennamen`, `bund_in_noten`, `rolle`, `allein` und `kurzname` (Titel der Kopfleiste am Handy, wo der Name zu lang ist:
„Ukulele“ statt „Tenor-Ukulele“; im JSON `short`) kommen aus dem Eintrag gleichen Namens in
`besetzung.toml` (`[gesang.<kennung>]`, `[instrument.<kennung>]`), oder aus dem Eintrag, den `vorgabe = "<name>"` nennt.
Was die Stimme selbst nennt, gilt vor der Vorgabe (etwa andere `saiten` für ein verstimmtes Instrument). Eine
Stimme ohne Eintrag nennt alles selbst. Die Lagen (`lage`) der Gesangsstimmen liest nur der Agent `notenlektor`.

**Rolle je Stimme** (Vorgabe, überschreibbar in `lied.toml`): `rolle = "begleitung"` (Klavier) oder `"bass"` (E-Bass) bestimmt, was bei den
Spuren mitklingt und welchen Klang der Bass hat; `allein = true` für Instrumente, die für sich üben (Gitarre, Klavier).
Ein Stück ohne Begleitung und Bass ist erlaubt – dort gibt das Metronom bei „im Tempo“ den Takt.

**Liederliste und Startseite:** jeder Bau trägt sein Stück in `docs/songs/index.json` ein (ein Einzelbau ersetzt nur den Eintrag
seines Stücks, `--alle` schreibt die Liste neu) und schreibt die Blöcke aller Stücke der Liste in `docs/index.html`. Die Überschrift
trägt das Jahr nur bei Stücken früherer Jahre oder bei gleichem Titel in zwei Jahren; frühere Jahre stehen eingeklappt unter
„Frühere Jahre“. Jede Stimme braucht `symbol`, `kachel` und `unterzeile` (aus `besetzung.toml` oder selbst), das Stück `seiten`.

## Schreibregeln für `noten.ly`

Der Bau liest `noten.ly` mit LilyPond und mit einigen Prüfungen; diese Regeln hält jedes Stück ein (Vorlage:
`tools/vorlage/noten.ly`, Beispiel: Stille Nacht):

- **Variablen und `global`:** jede Stimme ist eine Variable, deren Name in `lied.toml` steht (`melody`, `alto`,
  `gtr`, `bassMusic`, `shaker` …; Tasten haben zwei, rechte und linke Hand). `global` trägt `\key`, genau ein `\time`,
  genau ein `\tempo` mit Metronomangabe (`\tempo "Ruhig" 4. = 50`) und bei Auftakt `\partial`; Wechsel von Taktart
  oder Tempo und Wiederholungszeichen (`\repeat`, `\alternative`) gibt es nicht – Takte ausschreiben. Jede Stimme
  schließt wie in Stille Nacht mit `\bar "|."`.
- **Länge des Stücks und Pause am Schluss:** das Stück reicht bis zum Ende des letzten Tons **oder der letzten Pause**
  irgendeiner Stimme (`r`, `R`, auch die unsichtbare `s`). Pausen am Schluss also ausschreiben, der letzte Takt ist
  vollständig; aufgerundet wird nicht, ein verkürzter Schlusstakt (Stück mit Auftakt) bleibt kurz. Ein ganzer Takt Pause
  am Schluss gehört zum Stück und muss in `teile` stehen. Der Trainer wertet die Pause nach dem letzten Ton mit.
- **Silben und Bindebögen:** der Liedtext steht in der Variable, die `text` in `lied.toml` nennt (`verseOne`),
  `\lyricmode`, Silben mit ` -- `, Haltezeichen ` __ `. Der Bau zählt: Noten außerhalb von Bindebögen `( )` gegen
  Silben – eine Silbe je Note, ein Bogen `( )` (Legatobogen) fasst Noten auf eine Silbe zusammen; ein Haltebogen
  `~` verschmilzt gleiche Töne im Trainer zu einer Note. Weniger **und** mehr Silben als Noten sind ein Fehler.
  Eine Strophe.
- **Zweiklänge:** `<c' e'>4.` in der Klavier- und Bass-Stimme; im Trainer zählt jeder der beiden Töne als richtig.
  Alle Töne eines Zweiklangs haben dieselbe Dauer.
- **Gitarre eine Oktave höher notiert:** `gtr = \transpose c c, { … }` – in der Variable steht der Ton eine Oktave über
  dem klingenden, die Zeile im Satz bekommt `\clef "treble_8"`. Saite und Bund gelten für den **klingenden** Ton
  (Gitarre `saiten` in `besetzung.toml`: e H G D A E). Ukulele und E-Bass stehen in Klanghöhe (E-Bass im Satz mit
  `\transpose c c'` auf der Notenzeile, ohne Bundangaben).
- **Bundangaben** (`g'8\3\fr "0"` = Saite 3, Bund 0): für Gitarre und Ukulele an jeder Note, gleich hinter der
  Dauer, vor Bögen (`g'8.\3\fr "0"( a'16\3\fr "2")`). Beim Schreiben der Noten genügt es, sie wegzulassen: das Werkzeug ergänzt
  sie beim Bauen (siehe Ablauf, Schritt 2); eine vorhandene bleibt, wie sie ist. Ein Stück mit Gitarre oder Ukulele
  also erst ohne Schalter bauen und `noten.ly` mit committen.
- **Mundharmonika** (Konzept `mundharmonika-stimme.md`): die Stimme (`kennung = "mundharmonika"`, `variable`) steht in Klanghöhe eine
  Oktave über der Melodie, jede Note trägt gleich hinter der Dauer, vor Bögen, ihre Lochangabe `g''8\loch "6"` (pusten) oder
  `d'''8\loch "-8"` (ziehen; ASCII-Bindestrich in der Quelle, im Satz das echte Minuszeichen U+2212 – die Funktion `loch`
  aus Stille Nacht oder `tests/probestueck-mundharmonika/noten.ly` in `noten.ly` einfügen); ein Haltebogen-Ton trägt sie nur am ersten Ton.
  Der Bau prüft jede Angabe gegen die Belegung (`blasen`/`ziehen` in `besetzung.toml`) und bricht ab bei einem Ton ohne Bending, einer
  fehlenden oder nicht passenden Angabe (die Meldung nennt das richtige `\loch`), bei einem Akkord und bei Noten, die nicht unmittelbar in der
  Variable stehen (keine Wiederholungen, keine wiederverwendeten Variablen). Der Liedtext liegt wie beim Gesang an den Tönen (abschaltbar: `silben = false`).
  **Das Blatt der Stimme ist die Lochzeile**: `tools/lochzeile.py` erzeugt sie beim Bau als SVG mit Zeitmarken (Viewer) und als PDF-Seite
  hinter den Notenseiten (vor der Schüttelei-Karte) – ohne `[[blatt]]` in `lied.toml`, in `seiten` mit eigener Seitenzahl. Die Partitur
  trägt die Stimme als Notenzeile (`\clef "treble^8"`, Lochangabe über jeder Note). `leichte_takte = [1, 2, 6, 8]` (lied.toml, oberste Ebene)
  hinterlegt diese Takte der Lochzeile grau, `atem_nach = [2, 4]` setzt ein Atemzeichen (Komma am Taktstrich) nach diesen Takten, `lochzeile_hinweis = "Bei Strophe 2 und 3 dieselben Löcher."` einen Satz in den Kopf. Für schmale Bildschirme (Handy) erzeugt der Bau dieselbe Lochzeile mit einem Takt je Zeile (`pagesNarrow` im Blatt); die Übungsseite wählt sie nach der Breite. Eine neue Belegung: `besetzung.toml` (`art = "mundharmonika"`); die Bewertung steht in `REGELN.harmonica` (`bewertung.js`).
- **Stück ohne Gesang** (Konzept `geschuetzte-stuecke.md`, E-7): `melodie` in `lied.toml` darf eine Instrumentalstimme sein
  (Gitarre, Klavier …), `text` entfällt dann, und es gibt keine Gesangsstimme im Stück. Die Teile des Lernpfads heißen
  ohne Liedtext „Takt a–b“ („Takt 5–9“, bei einem einzelnen Takt „Takt 5“). Eine Schüttelei-Karte gibt es dann nicht
  (sie zeigt die Silben des Liedtexts): ohne Gesang keine Schüttelei-Stimme. Mit Gesangsstimme ist `text` Pflicht.
- **Lage und Fingersatz statt Bundangaben** (E-8): eine Saitenstimme kann ohne `\N\fr`-Angaben auskommen – in `lied.toml`
  `bund_in_noten = false` (wie beim E-Bass), dann schreibt `tools/lied.py` nichts in `noten.ly`, und Saite und Bund, die
  der Trainer intern braucht, rechnet es wie die LilyPond-Tabulatur selbst. Mit `griff_nennen = false` in der Stimme
  nennen die Hinweise des Trainers auch keine Saite und keinen Bund (nur den Ton; im JSON `noGrip`), weil die Noten dort
  Lage und Finger zeigen. Der Fingersatz steht LilyPond-eigen in `noten.ly`; Schreibweise (Beispiel:
  `tests/probestueck-instrumental/noten.ly`, die Hilfsfunktionen `lage` und `halbBarre` dort kopieren):
  - **Finger innerhalb der Lage:** LilyPond-Fingersatz `-0` … `-4` an der Note (`fis'4-1 g'4-2 e'4-0`), steht über der
    Note; 0 = leere Saite, 1–4 = Bund innerhalb der Lage. Keine Saitenkreise.
  - **Lage:** römische Zahl als `^\markup` an der Note, wo die Lage wechselt: `fis'4-1 \lage "II"` mit
    `lage = #(define-event-function (n) (string?) #{ ^\markup \bold #n #})`.
  - **Halb-Barré:** Text „½C VII“ mit Klammer über die gehaltenen Noten: `\halbBarre "VII"` *vor* der ersten Note,
    `\startTextSpan` an der ersten, `\stopTextSpan` an der letzten (TextSpanner, Hilfsfunktion `halbBarre` im `noten.ly`).
  Nichts davon ist eine Note für den Export: Fingersatz, Lage und Spanner landen weder in den Trainer-Daten noch stören sie
  den Bau. Zwei Gitarren in einem Stück: Kennungen `gitarre1` und `gitarre2` mit `vorgabe = "gitarre"`, je eigener
  `name`, `kachel` und `unterzeile` in `lied.toml`.
- **Schüttler-Noten:** die Variable `shaker` hat eine Note `c` mit Akzent (`c4.->`) für jeden Schüttler und eine
  Pause für jeden Schlag ohne Ei; die Notenzeile im Druck ist eine `RhythmicStaff`. Muster und Schluss entscheidet
  der Besitzer (README des Stücks).
- **Nur eine Quelle je Wert:** Titel, Komponist, Dichter im `\header` von `notensatz.ly`, Tonart, Taktart und Auftakt
  nur in `global`, Tempo nur dort – nichts doppelt in `lied.toml`.

## Geschützte Stücke

Ein Stück mit `geschuetzt = true` in `lied.toml` liegt im **privaten Repo** (`../vanillekipferl-combo-privat/<titel>-<jahr>/`, ein Worktree
davon beim Arbeiten auf einem Zweig) – nie im öffentlichen. Gebaut wird trotzdem mit dem Werkzeug dieses Repos, aus dem öffentlichen Checkout, mit dem Pfad
des Stück-Ordners; zusätzlich braucht der Bau das Paket `cryptography`. **Lokal nur zum Ansehen und Prüfen, in einen Scratch-Ordner** (E-9) – ins öffentliche `docs/`
schreibt ein geschütztes Stück allein die Action des privaten Repos (`--ci-veroeffentlichen`, nur mit `GITHUB_ACTIONS=true`); ohne `--docs` bricht das Werkzeug ab
(„geschützte Stücke veröffentlicht die CI des privaten Repos – Quellen nach main des privaten Repos pushen; zum Ansehen mit --docs <Scratch-Ordner> bauen“):

```sh
uv run --with lilypond --with pypdf --with cryptography python tools/lied.py ../vanillekipferl-combo-privat/<Stück-Ordner> --pruefen --docs $S/seite/docs 2>&1 | cat; echo "exit ${PIPESTATUS[0]}"
```

- Das Werkzeug liest das Passwort aus `geheim.toml` (im Stück-Ordner, sonst nach oben gesucht – im privaten Repo liegt sie an der Wurzel;
  `--geheim <Datei>` nennt eine andere) und schreibt **nur verschlüsselt**: `songs/<kennung>.json.enc`, `viewer/svg/<kennung>-<n>.svg.enc`,
  `viewer/<kennung>-schuettelei.html.enc`, `noten/<kennung>-notensatz.pdf.enc` (Format in `tools/schutz.py`, AES-256-GCM, Schlüssel aus dem Passwort). Liste und
  Startseite zeigen Titel, Arrangeur, Kacheln (mit 🔒) und Seitenliste weiter offen. Mit `--docs` entsteht kein `pdf/`: das Klartext-PDF für den
  (privaten) Stück-Ordner kommt aus einer Scratch-Fassung mit dem Probe-Passwort (`--geheim`, unten) durch Entschlüsseln – Befehl in
  `.claude/agents/umsetzer.md`, „Ein geschütztes Stück“, Punkt 4.
- Ein Neubau ohne Notenänderung ergibt dieselben Bytes: im Git erscheint kein Unterschied. Wechselt `geschuetzt`, räumt der Bau die jeweils andere Fassung weg.
- **Das Passwort steht nie** in Befehlen, Tests, Commits, Berichten, Bildern – nicht `cat`en, nicht kopieren. Tests und Bilder bauen mit einem Probe-Passwort in eine Kopie
  (`--geheim <Scratchpad>/geheim-probe.toml --docs <Scratchpad>/seite/docs`).
- `--alle` ohne `--docs` lässt geschützte Stücke im öffentlichen `docs/` unverändert (E-9); mit `--docs <Ordner>` baut es die des privaten Repos mit, wenn es neben diesem liegt
  (`--privat <Ordner>` sonst); ohne privates Repo bleiben geschützte Einträge und Dateien unverändert.
- **Veröffentlichen** heißt: Quellen nach `main` des privaten Repos pushen; die Action dort (`gh run list/watch -R tgd1975/vanillekipferl-combo-privat`) baut mit `--ci-veroeffentlichen`
  und legt `.enc`-Dateien, Liste, Startseite und Stempel im öffentlichen `main` ab (Skill `veroeffentlichen`).
- Das Probestück für das Werkzeug samt geschützter Fassung: `uv run --with lilypond --with pypdf --with cryptography python tests/probestueck.py 2>&1 | cat` (ca. 2 Minuten).

## Ablauf

1. Quelle ändern. Musikalische Entscheidungen (Tonart, Lage, wer was spielt) stehen im README des Stück-Ordners unter
   „Besetzung und Entscheidungen“ – eine neue dort nachtragen.
2. Bauen, an der Repo-Wurzel (uv ist hier ein Snap, deshalb immer `| cat`):

   ```sh
   uv run --with lilypond python tools/lied.py <Stück-Ordner> --web 2>&1 | cat; echo "exit ${PIPESTATUS[0]}"            # nur docs/, ca. 30 s
   uv run --with lilypond --with pypdf python tools/lied.py <Stück-Ordner> 2>&1 | cat; echo "exit ${PIPESTATUS[0]}"     # alles mit PDF, braucht Chrome
   ```

   Ändert sich etwas am Druckbild (Noten, Layout, Schüttelei-Karte), immer den vollen Lauf – sonst passen PDF und
   Website nicht mehr zusammen. `--web` reicht nur für `viewer.ly`, die Teile und Blätter in `lied.toml` und
   Ähnliches. **Bundangaben:** Bundangaben von Gitarre und Ukulelen schreibt niemand mehr von Hand: der Bau
   (`tools/lied.py <Stück-Ordner>` ohne `--pruefen` und `--alle`) ergänzt fehlende Angaben selbst in `noten.ly` – der
   niedrigste Bund, auf dem der Ton liegt, bei Gleichstand die kleinere Saitennummer; geschrieben am Ton nach der
   Dauer, vor Bögen, bei einem Haltebogen nur am ersten Ton – und meldet, wie viele er ergänzt hat. Die Änderung steht
   im Diff von `noten.ly` und gehört in den Commit. Vorhandene Angaben überschreibt er nie; passt eine nicht zum Ton,
   bricht er mit Stimme und Takt ab (Angabe löschen, der nächste Bau ergänzt sie; wer anders greifen will, ändert
   die Angabe von Hand). Töne aus Makros oder Wiederholungen und Angaben an Akkorden oder Fortsetzungen eines
   Haltebogens brechen den Bau ab. `--pruefen` und `--alle` schreiben **nie** in Quellen, fehlende Angaben sind dort ein
   Fehler – also erst ohne Schalter bauen, dann prüfen. Weitere Schalter: `--docs <Ziel>` schreibt statt nach `docs/` in einen Wegwerf-Ordner, `--pruefen`
   baut und prüft ohne etwas in die Quellen zu schreiben, `--alle` baut alle Stücke neu.
3. **Nach jedem Umbau am Werkzeug** (`tools/lied.py`, `tools/lilypond/`, `besetzung.toml`): erst das Probestück, dann alle
   Stücke – damit auch Stücke früherer Jahre nicht im alten Datenformat liegen bleiben; war die Struktur eines
   Stück-Ordners betroffen, dazu die Vorlage (`tools/lied.py tools/vorlage --pruefen --docs <Scratchpad>/x`):

   ```sh
   uv run --with lilypond --with pypdf --with cryptography python tests/probestueck.py 2>&1 | cat; echo "exit ${PIPESTATUS[0]}"   # ca. 2 min, muss „Probestück: alles ok“ melden
   uv run --with lilypond --with pypdf --with cryptography python tools/lied.py --alle 2>&1 | cat; echo "exit ${PIPESTATUS[0]}"
   ```
4. Prüfen, an der Repo-Wurzel. Solange noch an den Noten gearbeitet wird, reichen die Tests
   des Stücks (`VK_NUR=<kennung>`, Befehl im `README.md` unter „Trainer prüfen“). Am Ende, am committeten Stand, die
   Schranke: Sie baut die betroffenen Stücke noch einmal in einer Kopie, vergleicht und lässt die ganze Suite laufen.
   Direkt auf `main` rufst du sie vor dem Push selbst auf; auf einem Zweig nimmt der Umsetzer, außer bei Film und Workflows,
   nur `--einstufung` (Agent `umsetzer`, Schritt 3), voll prüfen Regie und Übernahme:

   ```sh
   python3 tools/stempel.py          # nur direkt auf main; im Zweig nicht (Skill veroeffentlichen)
   python3 tools/schranke.py         # nach dem Commit (Schritt 7); Umsetzer im Zweig: --einstufung
   ```
5. `git status` ansehen: erwartet sind die Quelle, `pdf/`, `docs/noten/`, `docs/songs/*.json` (samt `index.json`), `docs/viewer/svg/`, die Blöcke in `docs/index.html` und,
   direkt auf `main`, die gestempelten Dateien. Ein Lauf ohne Quelländerung erzeugt keinen Unterschied – taucht trotzdem einer auf, war
   der Stand im Repo veraltet; das im Bericht sagen.
6. Ergebnis ansehen: das PDF (Seite der betroffenen Stimme) und das Blatt im Browser mit dem Skill `seite-ansehen`.
7. Quelle und Erzeugtes gehören in denselben Commit.

## Wenn der Bau abbricht

`tools/lied.py` prüft die Noten gegen sich selbst und bricht mit einer Meldung ab, statt still einen Ersatzwert zu
nehmen. Diese Fehler heißen, dass die Quelle nicht stimmig ist – dort beheben, nicht die Prüfung lockern:

- **„Silbenzahl passt nicht: k Noten außerhalb von Bindebögen, aber n Silben“** – der Liedtext hat mehr oder weniger
  Silben als die Melodie Noten außerhalb von Bindebögen. Meist fehlt ein Bogen `( )` oder ein `--`.
- **„x Bundangaben für y Noten“** – in der Gitarren- oder Ukulelen-Variable hat nicht jede Note ihr `\Saite\fr "Bund"`.
- **„<Stimme>, Takt n: Saite s Bund b passt nicht zum Ton“** – Saite plus Bund ergibt nicht den notierten Ton
  (Saiten in `lied.toml`).
- **„`text` fehlt“ / „`melodie` … ist keine Stimme dieses Stücks“ / „Schüttelei-Karte: … ein Stück ohne Gesang hat keine
  (Silben)“** – mit Gesangsstimme braucht `lied.toml` den Liedtext (`text`); die Melodie ist eine Stimme des Stücks, aber nie
  die Schüttelei; eine Schüttelei-Stimme setzt einen Liedtext voraus (die Karte zeigt die Silben).
- **„kein Tempo gefunden“, „das Tempo wechselt“, „Taktartwechsel“, „keine Schlagregel“, „Wiederholungszeichen“** –
  `global` braucht genau ein `\tempo 4 = 96` (mit Metronomangabe) und eine Taktart aus 2/4, 3/4, 4/4, 2/2, 3/8, 6/8,
  9/8, 12/8; Wechsel und Wiederholungen werden nicht unterstützt (Takte ausschreiben).
- **„Mundharmonika, Takt n: … ohne Bending nicht spielbar“ / „die Lochangabe fehlt“ / „Loch … ergibt nicht den Ton“ / „zwei Töne zugleich“** –
  der Ton hat in der Belegung (`besetzung.toml`) kein Loch, oder `\loch "…"` fehlt oder passt nicht zum Ton; die Meldung nennt das richtige
  Loch. Ein Akkord geht nicht (die Lochzeile spielt einen Ton nach dem anderen). `leichte_takte` darf nur ganze Taktnummern ab 1 nennen,
  höchstens bis zur Taktzahl des Stücks, und nur bei einer Mundharmonika-Stimme; dasselbe gilt für `atem_nach`, und `lochzeile_hinweis` muss ein nicht leerer Text sein.
- **„ein Blatt hat keine Kennung“ / „kommt zweimal vor“ / „steht nicht in lied.toml“** – ein `\bookpart` braucht
  `vkblatt = "…"` im `\header`, einmalig und passend zu `[[blatt]]` in `lied.toml`.
- **„Kennung … ist vergeben“** – `index` und die Namen gemerkter Einstellungen (`tempo`, `spuren2`, `frei` …, gelesen
  aus `docs/js/uebung.js`) sind als Stück-Kennung gesperrt.
- **„Schüttler in Takt n liegt in keiner Kartenzeile“, „das PDF hat n Seiten“** – `karte_inhalt.zeilen` bzw. `seiten`
  in `lied.toml` passen nicht zu den Noten bzw. zum PDF.
- LilyPond-Fehler gibt das Werkzeug mit den letzten Zeilen der Ausgabe wieder; die ganze Meldung gibt LilyPond
  direkt: `uv run --with lilypond lilypond -I <Stück-Ordner> -I tools/lilypond -o <Scratchpad>/x <Stück-Ordner>/viewer.ly 2>&1 | cat`.

## Stolpersteine

- Ein Stück ohne Gesang (`tests/probestueck-instrumental/`), eines mit Mundharmonika (`tests/probestueck-mundharmonika/`) und das Probestück mit Gesang baut `tests/probestueck.py`; die
  Tests über alle Stücke (`tests/stuecke.test.mjs`) verlangen eine Melodiestimme, nicht mehr eine Gesangsstimme.
- Der E-Bass (`bund_in_noten = false`) hat keine Bundangaben in `noten.ly`; das Werkzeug verteilt die Töne wie die
  LilyPond-Tabulatur. Beim Zweiklang zählt im Trainer jeder der beiden Töne als richtig (`alt`).
- Die Tests rechnen mit künstlichen Aufnahmen **aller** Stimmen aus dem JSON. Fallen sie nach einer Notenänderung
  durch, zuerst prüfen, ob der neue Ton außerhalb des Bereichs liegt, den `rangeFor` in `docs/js/erkennung.js` der
  Stimme zutraut.
- Die Blatt-Marke (`<a xlink:href="vkblatt:…">`) steht nur im Rohexport von LilyPond; das Werkzeug entfernt sie aus
  den SVG-Seiten. Ein Blatt, das auf derselben Seite wie das vorige beginnt, geht nicht – jedes `\bookpart` beginnt
  auf einer neuen Seite.
