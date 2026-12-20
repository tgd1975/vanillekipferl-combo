# Stille Nacht, heilige Nacht

Melodie: Franz Xaver Gruber (1818) · Text: Joseph Mohr (1816)
Arrangement für die Vanillekipferl-Combo, Weihnachten 2026 – **A-Dur, 6/8**.

## Dateien

| Datei | Inhalt |
|---|---|
| `noten.ly` | **die Noten** aller Stimmen (LilyPond-Variablen) – hier wird geändert |
| `stille-nacht.ly` | Layout der PDF-Ausgabe: Partitur und Einzelstimmen (bindet `noten.ly` ein) |
| `trainer.ly` | Export der Notenereignisse für den Web-Trainer (bindet `noten.ly` ein) |
| `e-bass-vergleich.ly` | E-Bass: Basszeile aus dem Klavierheft (C-Dur) vs. angepasste Fassung (A-Dur), mit Tabs |
| `schuettelei.html` | Bildkarte für die Schüttelei (Ei über der Silbe = einmal schütteln) |
| `build.py` | erzeugt die PDFs in `pdf/` sowie `../docs/songs/stille-nacht.json` und `../docs/noten/` für GitHub Pages |
| `pdf/stille-nacht-notensatz.pdf` | fertiger Notensatz zum Ausdrucken |
| `pdf/e-bass-vergleich.pdf` | Vergleichsblatt E-Bass |

## Seiten im Notensatz

1–3 Partitur · 4 Gesang (Sopran, Alt 1, Alt 2, Bass) · 5 Gitarre mit Bass-Gesang ·
6 Tenor-Ukulele (hohes g) · 7 Tenor-Ukulele (low G) · 8 E-Bass (Noten + Tab) ·
9 Klavier mit Alt 2 · 10 Schüttelei

## Besetzung und Entscheidungen

- **Tonart A-Dur** – passend zur Stimmlage der Sopranstimme (Melodie a–d'').
- **Sopran:** Melodie. **Alt 1:** meist Terz darunter (gis–h'). **Alt 2:** Grundtöne/Quinten (gis–e'), wird am Klavier mitgesungen. **Bass:** Grundtöne (E–d).
- **Gitarre / Ukulele:** Melodie mit Bundangabe (Zahl = Bund, Kreis = Saite), Akkordsymbole und Griffbilder zum Begleiten.
  Ukulele mit hohem g spielt die letzten zwei Töne eine Oktave höher; low G in Originallage.
- **E-Bass und Klavier linke Hand:** Basszeile aus dem Klavierheft, von C-Dur nach A-Dur transponiert;
  Takt 11 beim E-Bass nur der tiefe Ton der Zweiklänge.
- **Schüttelei:** zwei Schüttler pro Takt (punktierte Viertel), Schluss auf „Ruh!“.

## Web-Trainer

Auf GitHub Pages: https://tgd1975.github.io/vanillekipferl-combo/ – Stimme wählen, mitspielen/-singen,
Mikrofon-Feedback zu Tonhöhe bzw. Schüttel-Timing. Die Trainer-Daten (`docs/songs/stille-nacht.json`)
erzeugt `build.py` aus `noten.ly`: LilyPond schreibt über `event-listener.ly` die Notenereignisse jeder
Stimme, Silben kommen aus dem Liedtext, Saite/Bund aus den `\fr`-Angaben (E-Bass wie in der Tab).

## PDFs und Trainer-Daten neu erzeugen

```sh
pip install lilypond pypdf     # falls LilyPond nicht installiert ist
python3 build.py
```

Für die Bildkarte wird Chrome/Chromium (headless) verwendet. Nach Änderungen an `noten.ly`
`build.py` laufen lassen und `pdf/` sowie `docs/` mit committen.
