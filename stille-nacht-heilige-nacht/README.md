# Stille Nacht, heilige Nacht

Melodie: Franz Xaver Gruber (1818) · Text: Joseph Mohr (1816)
Arrangement für die Vanillekipferl-Combo, Weihnachten 2026 – **A-Dur, 6/8**.

## Dateien

| Datei | Inhalt |
|---|---|
| `stille-nacht.ly` | Notensatz-Quelle (LilyPond): Partitur und alle Einzelstimmen |
| `e-bass-vergleich.ly` | E-Bass: Basszeile aus dem Klavierheft (C-Dur) vs. angepasste Fassung (A-Dur), mit Tabs |
| `schuettelei.html` | Bildkarte für die Schüttelei (Ei über der Silbe = einmal schütteln) |
| `build.py` | erzeugt die PDFs in `pdf/` |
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

## PDFs neu erzeugen

```sh
pip install lilypond pypdf     # falls LilyPond nicht installiert ist
python3 build.py
```

Für die Bildkarte wird Chrome/Chromium (headless) verwendet.
