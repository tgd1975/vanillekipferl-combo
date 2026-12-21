---
name: noten-bauen
description: Noten eines Stücks ändern und alles daraus neu erzeugen – PDF-Notensatz, SVG-Notenblätter und Trainer-Daten (JSON) aus den LilyPond-Quellen, mit Versionsstempel und Tests. Verwenden, wenn an `noten.ly`, `stille-nacht.ly`, `viewer.ly`, `trainer.ly`, `schuettelei.html` oder `build.py` etwas geändert wird („Takt 10 im Klavier ändern“, „andere Tonart“, „Bundangabe korrigieren“, „Silbe verschieben“, „PDF neu erzeugen“, „neuer Teil im Lernpfad“).
---

# Noten ändern und neu bauen

Jedes Stück hat seinen Ordner (derzeit nur `stille-nacht-heilige-nacht-2026/`). Dort wird **nur in den Quellen**
geändert; alles unter `pdf/`, `docs/songs/`, `docs/viewer/svg/`, `docs/viewer/<kennung>-schuettelei.html` und `docs/noten/` ist
erzeugt und wird nie von Hand bearbeitet.

| Was soll sich ändern | Datei |
|---|---|
| Töne, Rhythmus, Liedtext, Akkorde, Bundangaben (`\2\fr "3"`) | `noten.ly` |
| Aussehen von Partitur und Einzelstimmen im Druck | `stille-nacht.ly` |
| Notenblätter im Browser (Platz für den Streifen, Übungsblätter) | `viewer.ly` |
| Welche Stimmen der Trainer kennt | `trainer.ly` und `PARTS` in `build.py` |
| Teile des Lernpfads (Takt von–bis) | `PHRASES` in `build.py` |
| Zuordnung Notenseite → Blatt im Viewer | `SHEETS` in `build.py` |
| Schüttelei-Karte | `schuettelei.html` im Stück-Ordner (die Kopie in `docs/viewer/` entsteht beim Bauen) |

## Ablauf

1. Quelle ändern. Musikalische Entscheidungen (Tonart, Lage, wer was spielt) stehen im README des Stück-Ordners unter
   „Besetzung und Entscheidungen“ – eine neue dort nachtragen.
2. Bauen, im Stück-Ordner (uv ist hier ein Snap, deshalb immer `| cat`):

   ```sh
   uv run --with lilypond python build.py --web 2>&1 | cat; echo "exit ${PIPESTATUS[0]}"                  # nur docs/, ca. 50 s
   uv run --with lilypond --with pypdf python build.py 2>&1 | cat; echo "exit ${PIPESTATUS[0]}"         # alles mit PDF, braucht Chrome
   ```

   Ändert sich etwas am Druckbild (Noten, Layout, Schüttelei-Karte), immer den vollen Lauf – sonst passen PDF und
   Website nicht mehr zusammen. `--web` reicht nur für `viewer.ly`, `PHRASES`, `SHEETS` und Ähnliches.
3. Versionsstempel setzen und prüfen, an der Repo-Wurzel:

   ```sh
   python3 tools/stempel.py
   node --test tests/*.test.mjs      # ca. 25 s
   ```
4. `git status` ansehen: erwartet sind die Quelle, `pdf/`, `docs/noten/`, `docs/songs/*.json`, `docs/viewer/svg/` und
   die gestempelten Dateien. Ein Lauf ohne Quelländerung erzeugt keinen Unterschied – taucht trotzdem einer auf, war
   der Stand im Repo veraltet; das im Bericht sagen.
5. Ergebnis ansehen: das PDF (Seite der betroffenen Stimme) und das Blatt im Browser mit dem Skill `seite-ansehen`.
6. Quelle und Erzeugtes gehören in denselben Commit.

## Wenn der Bau abbricht

`build.py` prüft die Noten gegen sich selbst; diese Fehler heißen, dass `noten.ly` nicht stimmig ist – dort
beheben, nicht die Prüfung lockern:

- **„Silbenzahl passt nicht: k von n verteilt“** – der Liedtext (`verseOne`) hat mehr oder weniger Silben als die
  Melodie Noten außerhalb von Bindebögen. Meist fehlt ein Bogen `( )` oder ein `--`.
- **„x Bundangaben für y Noten“** – in `gtr`, `ukeHigh` oder `ukeLow` hat nicht jede Note ihr `\Saite\fr "Bund"`.
- **`AssertionError` mit Stimme und Note** – Saite plus Bund ergibt nicht den notierten Ton (Stimmungen in `TUNINGS`).
- **„Seite n: kein Blatt-Untertitel gefunden“** – ein neues Blatt hat einen `subtitle`, den `SHEETS` nicht kennt.
- LilyPond-Fehler sind in `export_viewer`/`export_trainer` stummgeschaltet: für die Meldung LilyPond direkt aufrufen,
  `uv run --with lilypond lilypond -o <Scratchpad>/x viewer.ly 2>&1 | cat`.

## Stolpersteine

- Der E-Bass hat keine Bundangaben in `noten.ly`; `build.py` verteilt die Töne wie die LilyPond-Tabulatur. Beim
  Zweiklang zählt im Trainer jeder der beiden Töne als richtig (`alt`).
- Die Tests rechnen mit künstlichen Aufnahmen **aller** Stimmen aus dem JSON. Fallen sie nach einer Notenänderung
  durch, zuerst prüfen, ob der neue Ton außerhalb des Bereichs liegt, den `rangeFor` in `docs/js/erkennung.js` der
  Stimme zutraut.
- Deutsche Tonnamen im JSON (`CHORD_NAMES`: LilyPond `b` = H, `bes` = B).
