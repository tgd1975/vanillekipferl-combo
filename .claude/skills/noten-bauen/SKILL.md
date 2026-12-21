---
name: noten-bauen
description: Noten eines Stücks ändern und alles daraus neu erzeugen – PDF-Notensatz, SVG-Notenblätter und Trainer-Daten (JSON) aus den LilyPond-Quellen, mit Versionsstempel und Tests. Verwenden, wenn an `noten.ly`, `notensatz.ly`, `viewer.ly`, `lied.toml`, `schuettelei.html`, `tools/lied.py` oder `tools/lilypond/` etwas geändert wird („Takt 10 im Klavier ändern“, „andere Tonart“, „Bundangabe korrigieren“, „Silbe verschieben“, „PDF neu erzeugen“, „neuer Teil im Lernpfad“).
---

# Noten ändern und neu bauen

Jedes Stück hat seinen Ordner (derzeit `stille-nacht-heilige-nacht-2026/`; das Probestück für das Werkzeug liegt unter
`tests/probestueck/`). Dort wird **nur in den Quellen** geändert; alles unter `pdf/`, `docs/songs/`,
`docs/viewer/svg/`, `docs/viewer/<kennung>-schuettelei.html` und `docs/noten/` ist erzeugt und wird nie von Hand
bearbeitet. Gebaut wird mit **einem** Werkzeug für alle Stücke: `tools/lied.py <Stück-Ordner>`.

| Was soll sich ändern | Datei |
|---|---|
| Töne, Rhythmus, Liedtext, Akkorde, Bundangaben (`\2\fr "3"`), Tonart, Taktart, Auftakt, Tempo (`global`) | `noten.ly` |
| Titel, Komponist, Dichter, Aussehen von Partitur und Einzelstimmen im Druck | `notensatz.ly` (`\header`, `\bookpart`) |
| Notenblätter im Browser (Platz für den Streifen, Übungsblätter) | `viewer.ly` |
| Stimmen (Name, Art, Variable, Rolle, Saiten), Teile des Lernpfads, Blätter, Seitenliste | `lied.toml` |
| Schüttelei-Karte | `schuettelei.html` im Stück-Ordner (die Kopie in `docs/viewer/` entsteht beim Bauen) |
| Zeitmarken für den Viewer, Export der Notenereignisse (für alle Stücke) | `tools/lilypond/` |

`trainer.ly` gibt es nicht mehr im Stück-Ordner: das Werkzeug erzeugt sie beim Bauen aus der Stimmenliste in
`lied.toml`. Jedes `\bookpart` trägt im `\header` die Kennung seines Blatts (`vkblatt = "ueb-sopran"`), die in
`lied.toml` unter `[[blatt]]` steht – so wird ein Blatt gefunden, nicht über Stichworte im Untertitel.

**Rolle je Stimme** (`lied.toml`): `rolle = "begleitung"` (Klavier) oder `"bass"` (E-Bass) bestimmt, was bei den
Spuren mitklingt und welchen Klang der Bass hat; `allein = true` für Instrumente, die für sich üben (Gitarre, Klavier).
Ein Stück ohne Begleitung und Bass ist erlaubt – dort gibt das Metronom bei „im Tempo“ den Takt.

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
   Ähnliches. Weitere Schalter: `--docs <Ziel>` schreibt statt nach `docs/` in einen Wegwerf-Ordner, `--pruefen`
   baut und prüft ohne etwas in die Quellen zu schreiben, `--alle` baut alle Stücke neu.
3. **Nach jedem Umbau am Werkzeug** (`tools/lied.py`, `tools/lilypond/`): erst das Probestück, dann alle Stücke –
   damit auch Stücke früherer Jahre nicht im alten Datenformat liegen bleiben:

   ```sh
   uv run --with lilypond --with pypdf python tests/probestueck.py 2>&1 | cat; echo "exit ${PIPESTATUS[0]}"   # ca. 15 s, muss „Probestück: alles ok“ melden
   uv run --with lilypond --with pypdf python tools/lied.py --alle 2>&1 | cat; echo "exit ${PIPESTATUS[0]}"
   ```
4. Versionsstempel setzen und prüfen, an der Repo-Wurzel:

   ```sh
   python3 tools/stempel.py
   node --test tests/*.test.mjs      # ca. 25 s
   ```
5. `git status` ansehen: erwartet sind die Quelle, `pdf/`, `docs/noten/`, `docs/songs/*.json`, `docs/viewer/svg/` und
   die gestempelten Dateien. Ein Lauf ohne Quelländerung erzeugt keinen Unterschied – taucht trotzdem einer auf, war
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
- **„kein Tempo gefunden“, „das Tempo wechselt“, „Taktartwechsel“, „keine Schlagregel“, „Wiederholungszeichen“** –
  `global` braucht genau ein `\tempo 4 = 96` (mit Metronomangabe) und eine Taktart aus 2/4, 3/4, 4/4, 2/2, 3/8, 6/8,
  9/8, 12/8; Wechsel und Wiederholungen werden nicht unterstützt (Takte ausschreiben).
- **„ein Blatt hat keine Kennung“ / „kommt zweimal vor“ / „steht nicht in lied.toml“** – ein `\bookpart` braucht
  `vkblatt = "…"` im `\header`, einmalig und passend zu `[[blatt]]` in `lied.toml`.
- **„Kennung … ist vergeben“** – `index` und die Namen gemerkter Einstellungen (`tempo`, `spuren2`, `frei` …, gelesen
  aus `docs/js/uebung.js`) sind als Stück-Kennung gesperrt.
- **„Schüttler in Takt n liegt in keiner Kartenzeile“, „das PDF hat n Seiten“** – `karte_inhalt.zeilen` bzw. `seiten`
  in `lied.toml` passen nicht zu den Noten bzw. zum PDF.
- LilyPond-Fehler gibt das Werkzeug mit den letzten Zeilen der Ausgabe wieder; die ganze Meldung gibt LilyPond
  direkt: `uv run --with lilypond lilypond -I <Stück-Ordner> -I tools/lilypond -o <Scratchpad>/x <Stück-Ordner>/viewer.ly 2>&1 | cat`.

## Stolpersteine

- Der E-Bass (`bund_in_noten = false`) hat keine Bundangaben in `noten.ly`; das Werkzeug verteilt die Töne wie die
  LilyPond-Tabulatur. Beim Zweiklang zählt im Trainer jeder der beiden Töne als richtig (`alt`).
- Die Tests rechnen mit künstlichen Aufnahmen **aller** Stimmen aus dem JSON. Fallen sie nach einer Notenänderung
  durch, zuerst prüfen, ob der neue Ton außerhalb des Bereichs liegt, den `rangeFor` in `docs/js/erkennung.js` der
  Stimme zutraut.
- Die Blatt-Marke (`<a xlink:href="vkblatt:…">`) steht nur im Rohexport von LilyPond; das Werkzeug entfernt sie aus
  den SVG-Seiten. Ein Blatt, das auf derselben Seite wie das vorige beginnt, geht nicht – jedes `\bookpart` beginnt
  auf einer neuen Seite.
