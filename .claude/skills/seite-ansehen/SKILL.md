---
name: seite-ansehen
description: Die Website (Startseite, Übungsseite mit Notenblatt, Mikro-Check, Schüttelei-Karte) lokal starten und im hellen und dunklen Schema ansehen – per Bildschirmfoto aus Chrome ohne Fenster oder im Browser des Besitzers. Verwenden nach jeder Änderung unter `docs/` an HTML, CSS, JS oder den Notenblättern, für „schau dir die Seite an“, „starte die Seite“, „wie sieht das im dunklen Schema aus“, und bevor veröffentlicht wird.
---

# Seite lokal ansehen

Die Seite besteht aus ES-Modulen und lädt JSON – sie läuft nur über HTTP, nicht als `file://`. **Das Stück ist eine
Angabe:** `<kennung>` steht für die Kennung des Stücks, das gerade geändert oder geprüft wird (`kennung` in dessen
`lied.toml`, auch der Dateiname unter `docs/songs/`; derzeit `stille-nacht`). Bei einer Änderung, die alle Stücke
betrifft, mindestens das neueste Stück und eines mit anderer Taktart oder Auftakt ansehen (Probestück, unten).

## Starten

An der Repo-Wurzel, im Hintergrund, und am Ende nur diesen einen Prozess wieder beenden:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

| Seite | Adresse |
|---|---|
| Startseite (ein Block je Stück, Kacheln je Stimme) | `http://127.0.0.1:8765/docs/` |
| Üben am Notenblatt | `http://127.0.0.1:8765/docs/viewer/?song=<kennung>&part=<stimme>` |
| Noten-Viewer ohne Stimme | `http://127.0.0.1:8765/docs/viewer/?song=<kennung>` |
| Schüttelei (Bildkarte) | `…/docs/viewer/?song=<kennung>&part=schuettelei` |

Das Probestück (4/4 mit Auftakt, ohne Klavier und E-Bass) liegt nicht in `docs/`; dasselbe gilt für ein neues Stück,
das noch nicht gebaut ist – `tools/lied.py <Stück-Ordner> --web --docs …` baut jedes Stück so in eine Kopie. Zum Ansehen `docs/` in den
Scratchpad kopieren, das Probestück dorthin bauen und dort servern (`--docs` schreibt nur in diesen Ordner; der Bau trägt das Stück
in die Liederliste der Kopie ein und schreibt seinen Block in deren `index.html` – so stehen zwei Blöcke da):

```sh
S=<Scratchpad>; mkdir -p $S/seite && cp -r docs $S/seite/docs
uv run --with lilypond --with pypdf python tools/lied.py tests/probestueck --web --docs $S/seite/docs 2>&1 | cat
(cd $S/seite && python3 -m http.server <eigener Port> --bind 127.0.0.1)    # …/docs/viewer/?song=probestueck&part=gesang
```

**Geschützte Stücke** (`geschuetzt = true`, Quellen im privaten Repo): in `docs/` liegen nur verschlüsselte Dateien (die die Action des privaten Repos dort ablegt, E-9), die Seite
fragt beim Öffnen nach dem Passwort. Zum Ansehen – vor der Veröffentlichung, an der offenen Scratch-Fassung – baut man die Kopie mit einem **Probe-Passwort** statt dem der Combo – eine Datei `<Scratchpad>/geheim-probe.toml` mit
`passwort = "Probe-Passwort-nur-fuer-Tests"` – und tippt dieses im Browser ein; das echte Passwort kommt nie in Bilder, Skripte oder Protokolle:

```sh
uv run --with lilypond --with pypdf --with cryptography python tools/lied.py <Stück-Ordner im privaten Repo> --pruefen --docs $S/seite/docs --geheim $S/geheim-probe.toml 2>&1 | cat
```

Stimmen: die Kennungen aus `lied.toml` des Stücks (Stille Nacht: `sopran`, `alt1`, `alt2`, `bass`, `gitarre`,
`uke-high`, `uke-low`, `e-bass`, `klavier`, `mundharmonika`, `schuettelei`; Vorgaben in `besetzung.toml`). Sie stehen für fünf Arten mit eigener Darstellung – wer das Layout ändert, schaut je eine an: Gesang (`sopran`),
Saiten mit Bund (`gitarre`), Tasten (`klavier`, nur Timing), Mundharmonika (Lochzeile, Zahlen und Striche statt Noten), Schüttelei.

## Bildschirmfotos in hell und dunkel

`tools/bilder.cjs` macht alle Bilder in einem Aufruf – **kein eigenes Playwright- oder Chrome-Skript schreiben**. Es startet
seinen Server selbst auf einem freien Port und beendet ihn wieder (der Server von oben ist dafür nicht nötig), findet Playwright
und Chrome selbst und installiert nichts. An der Repo-Wurzel:

```sh
node tools/bilder.cjs --geaendert --ziel <Scratchpad>/bilder-<kurzname>                                # nur, was der Zweig unter docs/ berührt
node tools/bilder.cjs <kennung> --ziel <Scratchpad>/bilder-<kurzname>                                  # aus docs/
node tools/bilder.cjs <kennung> --docs <Scratchpad>/seite/docs --ziel <Scratchpad>/bilder-<kurzname>   # aus einer Kopie (geschützte Stücke, Probestück)
```

Ohne weitere Angaben: **Startseite** (erster Bildschirm `start-…`, der Block des Stücks als Ausschnitt `block-…`) und die
**Übungsseite** je einer Stimme jeder Art, die das Stück hat (`uebung-<stimme>-…` erster Bildschirm, `uebung-<stimme>-ganz-…` ganze
Seite) – alles hell und dunkel, groß (1280×900) und am Handy (390×844). Die Namen enden auf `-gross|handy-hell|dunkel.png`.
Für „ganz“ wird das Fenster vergrößert: Was von der Fensterhöhe abhängt (z. B. die Kurve in `gesang/`), ist deshalb nur im ersten
Bildschirm maßgeblich.

**Zuerst den Bogen ansehen:** Jeder Aufruf legt je Schema `bogen-hell.png` und `bogen-dunkel.png` mit allen Bildern beschriftet an
(bei vielen Bildern `bogen-hell-1.png` …) – meist reichen diese zwei; einzelne Bilder nur, wo etwas auffällt oder zu klein ist.
Sehr hohe Bilder stehen darin in höchstens drei Spalten („nur der Anfang“: das Ganze im Einzelbild).

**`--geaendert [<Basis>]`** (Vorgabe `main`) wählt die Seiten selbst: alles, was der Diff seit dem gemeinsamen Stand unter
`docs/` berührt, auch nicht Committetes. Eine Datei betrifft jede Seite, die sie lädt (`style.css`, `kopf.css`, `js/…` also
viele), die Daten eines Stücks die Startseite samt seinem Block, die Übungsseite und den Gesangstrainer (bei geändertem
gemeinsamem Code kommt die Übungsseite zusätzlich an einem offenen Stück mit allen Arten); reine
Versionsstempel zählen nicht. Ändert sich nichts Sichtbares, sagt es das und macht keine Bilder. Zustände nach einem Klick
(Popup, Dialog) zeigt es nicht (`--seite` mit `--klick` dazu). Verglichen wird immer `docs/` des Repos, auch mit `--docs`:
was nur in einer Kopie anders ist, zeigt `<kennung> --docs <Kopie>`.

| Angabe | Wirkung |
|---|---|
| `--geaendert [<Basis>]` | die vom Diff berührten Seiten (ohne `<kennung>`, `--stimmen`, `--blatt`; `--seite` kommt dazu) |
| `--stimmen alt1,e-bass` | diese Stimmen statt je einer pro Art (`keine`: keine Übungsseite) |
| `--blatt` · `--blatt partitur` | dazu das Notenblatt ohne Stimme |
| `--seite gesang/` (mehrfach) | dazu diese Seite, Pfad ab `docs/`, mit `?…&…` in Anführungszeichen; ohne `<kennung>` nur diese Seiten |
| `--nur dunkel,handy` | nur diese Schemata (`hell`, `dunkel`) und Größen (`gross`, `handy`; nur wenn genannt `quer` 844×390, `flach` 800×360, `breit` 2080×1100, `klein` 375×667, `querklein` 667×375, `laptop` 1280×800) |
| `--ziel <Ordner>` | dorthin die Bilder; ohne: ein neuer Ordner im Temp-Verzeichnis |

Die Ausgabe nennt Konsolenfehler, fehlende Dateien, einen fehlenden Block, dann die Pfade der Bilder. Rückgabewert 0: in Ordnung;
1: die Seite hat Fehler (beheben, nicht übergehen); 2: Aufruf oder Einrichtung. Fehlt Playwright (der Zwischenspeicher von `npx` ist
flüchtig), nennt die Meldung den Befehl zum Holen. Den Passwortdialog geschützter Stücke füllt das Werkzeug mit dem Probe-Passwort
aus, nur damit; aus `docs/` selbst lassen sich deren Übungsseiten darum nicht ansehen (Kopie bauen, oben).

Dann die Bilder mit Read ansehen – das Werkzeug urteilt nicht. Worauf schauen:

- Noten, Liedtext und Akkorde lesbar, im dunklen Schema nichts schwarz auf dunkel
- der Platz für den Rückmelde-Streifen liegt über **jeder** Notenzeile und verdeckt nichts
- der orange Strich steht an der ersten Note
- Kopfzeile, Schritt-Zeile und Knopfleiste überlappen nicht
- Startseite: jedes Stück hat seinen Block (Titel – das Jahr steht nur bei früheren Jahren und bei gleichem Titel in zwei Jahren –, Kacheln der Stimmen, Noten-Knöpfe; frühere Jahre eingeklappt unter „Frühere Jahre“), die Reihenfolge
  stimmt, nichts fehlt, was `lied.toml` nennt; hell und dunkel lesbar

## Was so nicht geht

- **Klicks, Aufnahme, Mikro-Check:** `tools/bilder.cjs` zeigt nur den Anfangszustand. Für Abläufe Claude in Chrome
  verwenden (Skill `anthropic-skills:chrome-browser`) – oder der Besitzer probiert es selbst; dann als Zeile in den
  Block „Für dich“.
- **Mikrofon:** Chrome ohne Fenster hat keines. Ob die Erkennung stimmt, prüfen die Tests
  (`node tools/tests.mjs`) mit künstlichen Aufnahmen und der Skill `probe-auswerten` mit echten.
- **Gemerkter Stand:** Lernpfad, Aufnahmen und Mikrofon-Einstellungen liegen im `localStorage` des Browsers
  (Schlüssel `vk.…`). `tools/bilder.cjs` beginnt jede Seite leer; im Browser des Besitzers nichts davon löschen, ohne
  zu fragen.
- **Firefox:** das ist der Browser des Besitzers. Verhält sich etwas nur dort anders, lässt es sich mit Chrome nicht
  nachstellen – das sagen, statt es für erledigt zu erklären.

## Layout messen: Daumengröße, Kopf, „Start“ im Bild

`tools/layout-pruefen.cjs` (Konzept `konzept/erledigt/layout.md`, Abschnitt 5) öffnet alle Seiten – Startseite, Übung mit
und ohne Stimme samt Popups, Schrittliste und Mikro-Check, die Übungen des Gesangstrainers, alle Handbuch-Seiten – bei
390×844, 375×667 (kleines iPhone) und 844×390 mit Touch (`pointer: coarse`). Es startet seinen eigenen Server für `docs/`, braucht also keinen
laufenden. Playwright und Chrome findet es wie `tools/bilder.cjs` selbst (`tools/browser.cjs`: `NODE_PATH`, sonst der
Zwischenspeicher von `npx`; Chrome: `CHROME=<Pfad>` (dann nur dieses), sonst Playwrights eigenes, sonst `/usr/bin/google-chrome`, `/usr/bin/chromium`):

```sh
node tools/layout-pruefen.cjs [--nur hochkant|hochkant-klein|quer|quer-klein] [--seite <Teil des Namens>]
node tools/layout-pruefen.cjs --geaendert            # nur die Seiten, die der Diff gegen main unter docs/ berührt
```

Die Schranke (`python3 tools/schranke.py`) ruft sie für die berührten Seiten selbst auf. Läuft bei einem Zustand die
Wartezeit ab, wird genau er einmal allein wiederholt und am Ende als „erst im zweiten Anlauf“ genannt.

Es misst mehrere Zustände gleichzeitig, jeden in einem eigenen Kontext (nichts gemerkt: was ein Zustand braucht, setzt er in
`SEITEN` selbst), und gibt sie in der Reihenfolge der Liste aus. Ein ganzer Lauf (ohne `--nur`, `--seite`; mit `--geaendert` ab mehr als 20 Zuständen) steht am Rechner an
wie die ganze Testsuite (`tools/tests.mjs`): höchstens ein schwerer Lauf gleichzeitig.

Je Seite eine Zeile mit Höhe von Kopf, Kopf plus Schritt-Zeile und Leiste unten, „Titel 1 Zeile“, „Start im Bild“, Kacheln im
Bild (Startseite hochkant, auch mit gemerktem `vk.zuletzt`: „weiter üben“ bzw. erste Kachelreihe im ersten Bild, Ende der Kacheln je Stück); darunter jede antippbare Fläche unter 44px Höhe und jedes Paar nebeneinanderliegender Flächen mit weniger als 8px
Abstand (Segmente einer Wahl `.seg` zählen als eines, Fließtext-Links im Handbuch gar nicht). Im Gesangstrainer (hochkant, Einstellungen eingeklappt) meldet es zusätzlich, wenn „Start“ oder die ganze Kurve nicht im Bild ist, die Zeile der
Wahl länger als zwei Zeilen wird oder die Reihenfolge Anzeige – Knöpfe – Kurve – Rückmeldung nicht stimmt. Rückgabewert 1, wenn etwas
gemeldet wird. Vor jeder sichtbaren Änderung an Knöpfen, Popups oder Listen laufen lassen; neue Seite oder neuer Zustand
(Popup, Dialog) kommt in die Liste `SEITEN` im Skript. Auch die Streifen über den Notenzeilen (`canvas.streifen`, Tippfläche mit unsichtbarem
Polster) zählen als Fläche. Nicht erfasst: Tippen ins Notenblatt und in die Kurve. Quer (844×390) steht „Kopfbereich+Leiste“ für Kopfleiste,
Schritt-Zeile und Leiste zusammen – Vorgabe höchstens 100px (Stufe 3 des Konzepts; Kopfleiste und Schritt-Zeile sind dort eine Zeile).
