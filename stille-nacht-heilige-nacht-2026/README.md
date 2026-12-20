# Stille Nacht, heilige Nacht

Melodie: Franz Xaver Gruber (1818) · Text: Joseph Mohr (1816)
Arrangement für die Vanillekipferl-Combo, Weihnachten 2026 – **C-Dur, 6/8**.

## Dateien

| Datei | Inhalt |
|---|---|
| `noten.ly` | **die Noten** aller Stimmen (LilyPond-Variablen) – hier wird geändert |
| `stille-nacht.ly` | Layout der PDF-Ausgabe: Partitur und Einzelstimmen (bindet `noten.ly` ein) |
| `trainer.ly` | Export der Notenereignisse für den Web-Trainer (bindet `noten.ly` ein) |
| `viewer.ly` | Notensatz als SVG mit Zeitmarken je Note für den Web-Viewer (bindet `stille-nacht.ly` ein) |
| `schuettelei.html` | Bildkarte für die Schüttelei (Ei über der Silbe = einmal schütteln) |
| `build.py` | erzeugt die PDFs in `pdf/` sowie `../docs/songs/stille-nacht.json` und `../docs/noten/` für GitHub Pages |
| `pdf/stille-nacht-notensatz.pdf` | fertiger Notensatz zum Ausdrucken |

## Seiten im Notensatz

1–3 Partitur · 4 Gesang (Sopran, Alt 1, Alt 2, Bass) · 5 Gitarre mit Bass-Gesang ·
6 Tenor-Ukulele (hohes g) · 7 Tenor-Ukulele (low G) · 8 E-Bass (Noten + Tab) ·
9 Klavier mit Alt 2 · 10 Schüttelei

## Besetzung und Entscheidungen

- **Tonart C-Dur** – der E-Bass spielt die Basszeile aus dem Klavierheft unverändert (so wurde sie einstudiert).
  Vorher war A-Dur (passend zur Aufnahme der Sopranstimme); C-Dur liegt eine kleine Terz höher, die Melodie geht bis f''.
- **Sopran:** Melodie (c'–f''). **Alt 1:** meist Terz darunter (h–d''). **Alt 2:** liegender Ton c', in C-Dur neu gesetzt,
  damit er in der gemessenen Lage bleibt (h–e'); wird am Klavier mitgesungen. **Bass:** Grundtöne (F–d).
- **Gitarre / Ukulele:** Melodie mit Bundangabe (Zahl = Bund, Kreis = Saite), Akkordsymbole (C, F, G7) und Griffbilder.
  Gitarre komplett in der ersten Lage. Ukulele: Takt 9–10 hoch auf der A-Saite (bis Bund 8); low G spielt das g' auf der E-Saite.
- **E-Bass und Klavier linke Hand:** Basszeile 1:1 aus dem Klavierheft (C-Dur), Takt 11 mit den Zweiklängen.
  Im Trainer zählt beim Zweiklang jeder der beiden Töne als richtig.
- **Schüttelei:** zwei Schüttler pro Takt (punktierte Viertel), Schluss auf „Ruh!“.

## Web-Trainer

Auf GitHub Pages: https://tgd1975.github.io/vanillekipferl-combo/docs/ – Stimme wählen, mitspielen/-singen,
Mikrofon-Feedback zu Tonhöhe bzw. Schüttel-Timing. Die Trainer-Daten (`docs/songs/stille-nacht.json`)
erzeugt `build.py` aus `noten.ly`: LilyPond schreibt über `event-listener.ly` die Notenereignisse jeder
Stimme, Silben kommen aus dem Liedtext, Saite/Bund aus den `\fr`-Angaben (E-Bass wie in der Tab).

## Noten-Viewer

`docs/viewer/` zeigt die Notenblätter im Browser (SVG aus `viewer.ly`) und lässt beim Abspielen einen Strich
mitlaufen. Jeder Notenkopf, jede Pause und jeder Taktstrich trägt im SVG `data-t` (Zeitpunkt) und `data-sys`
(Notenzeile); daraus interpoliert der Viewer die Strich-Position. Antippen der Noten springt an die Stelle.

## PDFs und Trainer-Daten neu erzeugen

```sh
pip install lilypond pypdf     # falls LilyPond nicht installiert ist
python3 build.py
```

Für die Bildkarte wird Chrome/Chromium (headless) verwendet. Nach Änderungen an `noten.ly`
`build.py` laufen lassen und `pdf/` sowie `docs/` mit committen.
