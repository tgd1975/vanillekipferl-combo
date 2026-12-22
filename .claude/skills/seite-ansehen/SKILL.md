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

Für Bildschirmfotos mit entsperrter Seite oder dem Dialog reicht Chrome ohne Fenster nicht (das Passwort wird im Browser gemerkt): ein kleines Skript mit
`playwright-core` (siehe unten, Layout messen) öffnet die Adresse, füllt das Feld `#sa-pw` und drückt „Öffnen“ (`dialog.sa button.prim`).

Stimmen: die Kennungen aus `lied.toml` des Stücks (Stille Nacht: `sopran`, `alt1`, `alt2`, `bass`, `gitarre`,
`uke-high`, `uke-low`, `e-bass`, `klavier`, `mundharmonika`, `schuettelei`; Vorgaben in `besetzung.toml`). Sie stehen für fünf Arten mit eigener Darstellung – wer das Layout ändert, schaut je eine an: Gesang (`sopran`),
Saiten mit Bund (`gitarre`), Tasten (`klavier`, nur Timing), Mundharmonika (Lochzeile, Zahlen und Striche statt Noten), Schüttelei.

## Bildschirmfotos in hell und dunkel

Beide Schemata prüfen, ohne dass danach gefragt wird (`prefers-color-scheme`; im dunklen Schema werden die
Notenblätter hell auf dunkel umgefärbt):

```sh
S=<Scratchpad>
URL="http://127.0.0.1:8765/docs/viewer/?song=<kennung>&part=<stimme>"
google-chrome --headless=new --disable-gpu --window-size=1280,900 --virtual-time-budget=5000 \
  --screenshot=$S/hell.png "$URL" 2>$S/chrome.log
google-chrome --headless=new --disable-gpu --force-dark-mode --window-size=1280,900 --virtual-time-budget=5000 \
  --screenshot=$S/dunkel.png "$URL" 2>>$S/chrome.log
```

Dann beide Bilder mit Read ansehen. Für das Handy-Layout `--window-size=390,844`. Worauf schauen:

- Noten, Liedtext und Akkorde lesbar, im dunklen Schema nichts schwarz auf dunkel
- der Platz für den Rückmelde-Streifen liegt über **jeder** Notenzeile und verdeckt nichts
- der orange Strich steht an der ersten Note
- Kopfzeile, Schritt-Zeile und Knopfleiste überlappen nicht
- Startseite: jedes Stück hat seinen Block (Titel – das Jahr steht nur bei früheren Jahren und bei gleichem Titel in zwei Jahren –, Kacheln der Stimmen, Noten-Knöpfe; frühere Jahre eingeklappt unter „Frühere Jahre“), die Reihenfolge
  stimmt, nichts fehlt, was `lied.toml` nennt; hell und dunkel lesbar

## Was so nicht geht

- **Klicks, Aufnahme, Mikro-Check:** ein Bildschirmfoto zeigt nur den Anfangszustand. Für Abläufe Claude in Chrome
  verwenden (Skill `anthropic-skills:chrome-browser`) – oder der Besitzer probiert es selbst; dann als Zeile in den
  Block „Für dich“.
- **Mikrofon:** Chrome ohne Fenster hat keines. Ob die Erkennung stimmt, prüfen die Tests
  (`node --test tests/*.test.mjs`) mit künstlichen Aufnahmen und der Skill `probe-auswerten` mit echten.
- **Gemerkter Stand:** Lernpfad, Aufnahmen und Mikrofon-Einstellungen liegen im `localStorage` des Browsers
  (Schlüssel `vk.…`). Chrome ohne Fenster beginnt jedes Mal leer; im Browser des Besitzers nichts davon löschen, ohne
  zu fragen.
- **Firefox:** das ist der Browser des Besitzers. Verhält sich etwas nur dort anders, lässt es sich mit Chrome nicht
  nachstellen – das sagen, statt es für erledigt zu erklären.

## Layout messen: Daumengröße, Kopf, „Start“ im Bild

`tools/layout-pruefen.cjs` (Konzept `konzept/erledigt/layout.md`, Abschnitt 5) öffnet alle Seiten – Startseite, Übung mit
und ohne Stimme samt Popups, Schrittliste und Mikro-Check, die Übungen des Gesangstrainers, alle Handbuch-Seiten – bei
390×844, 375×667 (kleines iPhone) und 844×390 mit Touch (`pointer: coarse`). Es startet seinen eigenen Server für `docs/`, braucht also keinen
laufenden. Playwright kommt von außerhalb (das Projekt hat kein `package.json`): `NODE_PATH` auf den Ordner mit
`playwright-core` setzen, Chrome über `CHROME=<Pfad>` (sonst `/usr/bin/google-chrome`, `/usr/bin/chromium`):

```sh
NODE_PATH=<Ordner mit playwright-core> node tools/layout-pruefen.cjs [--nur hochkant|hochkant-klein|quer] [--seite <Teil des Namens>]
```

Je Seite eine Zeile mit Höhe von Kopf, Kopf plus Schritt-Zeile und Leiste unten, „Titel 1 Zeile“, „Start im Bild“, Kacheln im
Bild (Startseite hochkant, auch mit gemerktem `vk.zuletzt`: „weiter üben“ bzw. erste Kachelreihe im ersten Bild, Ende der Kacheln je Stück); darunter jede antippbare Fläche unter 44px Höhe und jedes Paar nebeneinanderliegender Flächen mit weniger als 8px
Abstand (Segmente einer Wahl `.seg` zählen als eines, Fließtext-Links im Handbuch gar nicht). Im Gesangstrainer (hochkant, Einstellungen eingeklappt) meldet es zusätzlich, wenn „Start“ oder die ganze Kurve nicht im Bild ist, die Zeile der
Wahl länger als zwei Zeilen wird oder die Reihenfolge Anzeige – Knöpfe – Kurve – Rückmeldung nicht stimmt. Rückgabewert 1, wenn etwas
gemeldet wird. Vor jeder sichtbaren Änderung an Knöpfen, Popups oder Listen laufen lassen; neue Seite oder neuer Zustand
(Popup, Dialog) kommt in die Liste `SEITEN` im Skript. Auch die Streifen über den Notenzeilen (`canvas.streifen`, Tippfläche mit unsichtbarem
Polster) zählen als Fläche. Nicht erfasst: Tippen ins Notenblatt und in die Kurve. Quer (844×390) steht „Kopfbereich+Leiste“ für Kopfleiste,
Schritt-Zeile und Leiste zusammen – Vorgabe höchstens 100px (Stufe 3 des Konzepts; Kopfleiste und Schritt-Zeile sind dort eine Zeile).
