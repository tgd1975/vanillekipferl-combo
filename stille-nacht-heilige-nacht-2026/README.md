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
| `build.py` | erzeugt die PDFs in `pdf/` sowie `../docs/songs/stille-nacht.json`, `../docs/noten/` und die Kopie der Karte `../docs/viewer/stille-nacht-schuettelei.html` für GitHub Pages; Taktart, Schlag, Auftakt (`\partial`) und Tempo liest es aus `global` in `noten.ly` und bricht ab, wo etwas fehlt oder keine Schlagregel hat |
| `pdf/stille-nacht-notensatz.pdf` | fertiger Notensatz zum Ausdrucken |

## Seiten im Notensatz

1–3 Partitur · 4 Gesang (Sopran, Alt 1, Alt 2, Bass) · 5 Gitarre mit Bass-Gesang ·
6 Tenor-Ukulele (hohes g) · 7 Tenor-Ukulele (low G) · 8 E-Bass (Noten + Tab) ·
9 Klavier mit Alt 2 · 10 Schüttelei

## Besetzung und Entscheidungen

- **Üben an Gitarre und Klavier: nur das eigene Instrument** (2026-12-21) – die Übungsseite zeigt ein Übungsblatt ohne
  die Gesangsstimme zum Mitsingen (Gitarre ohne Bass, Klavier ohne Alt 2), und es klingt nur die eigene Stimme; wo sie
  schweigt („im Tempo“, „Zusammensetzen“), gibt das Metronom den Takt. Im Druck bleiben die Mitsing-Stimmen.
- **Tonart C-Dur** – der E-Bass spielt die Basszeile aus dem Klavierheft unverändert (so wurde sie einstudiert).
  Vorher war A-Dur (passend zur Aufnahme der Sopranstimme); C-Dur liegt eine kleine Terz höher, die Melodie geht bis f''.
- **Sopran:** Melodie (c'–f''). **Alt 1:** meist Terz darunter (h–d''). **Alt 2:** liegender Ton c', in C-Dur neu gesetzt,
  damit er in der gemessenen Lage bleibt (h–e'); wird am Klavier mitgesungen. **Bass:** Grundtöne (F–d).
- **Gitarre / Ukulele:** Melodie mit Bundangabe (Zahl = Bund, Kreis = Saite), Akkordsymbole (C, F, G7) und Griffbilder.
  Gitarre komplett in der ersten Lage. Ukulele: Takt 9–10 hoch auf der A-Saite (bis Bund 8); low G spielt das g' auf der E-Saite.
- **E-Bass und Klavier linke Hand:** Basszeile 1:1 aus dem Klavierheft (C-Dur), Takt 11 mit den Zweiklängen.
  Im Trainer zählt beim Zweiklang jeder der beiden Töne als richtig.
- **Teile des Lernpfads** (2026-12-21): je drei Takte mit einem Takt Überlappung – T1–3, T3–5, T5–7, T7–9, T9–11, zuletzt
  T11–12 (`PHRASES` in `build.py`). Der Name ist der Text der Zeile, die im Teil beginnt.
- **Schüttelei:** zwei Schüttler pro Takt (punktierte Viertel), Schluss auf „Ruh!“.

## Üben im Browser (Trainer und Noten-Viewer)

Auf GitHub Pages: https://tgd1975.github.io/vanillekipferl-combo/docs/ – Stimme wählen, dann am Notenblatt üben
(`docs/viewer/?part=<stimme>`): Lernpfad Teil für Teil, Aufnehmen mit Rückmelde-Streifen über jeder Notenzeile,
Spuren, Tempo, Schleife, Stimmgerät bzw. Anfangston. Die Schüttelei übt auf ihrer Bildkarte (das Ei, das dran ist,
leuchtet; nach dem Aufnehmen steht über jedem Ei ✓, ⏱ oder –). Ohne Stimme ist es der Noten-Viewer. Konzept: [`../konzept/erledigt/trainer.md`](../konzept/erledigt/trainer.md).

Die Daten erzeugt `build.py` aus `noten.ly`:
- `docs/songs/stille-nacht.json` – Notenereignisse jeder Stimme (über `trainer.ly` und `event-listener.ly`), Silben aus
  dem Liedtext, Saite/Bund aus den `\fr`-Angaben (E-Bass wie in der Tab), die Teile des Lernpfads (`PHRASES`), Taktart
  mit Schlag (`time`, `barLength`, `beatLength`, `subdivision`), Länge des Auftakts (`pickup`, 0 ohne) und Tempo in Schlägen
- `docs/viewer/svg/` – die Notenblätter aus `viewer.ly`: derselbe Satz wie im Druck, aber mit Platz über jeder
  Notenzeile für den Streifen und mit einem eigenen Übungsblatt je Gesangsstimme sowie für Gitarre und Klavier. Jeder Notenkopf, jede Pause und jeder
  Taktstrich trägt `data-t` (Zeitpunkt) und `data-sys` (Notenzeile); daraus berechnet die Seite Strich und Streifen.

## PDFs und Trainer-Daten neu erzeugen

```sh
uv run --with lilypond --with pypdf python build.py   # alles (PDF braucht Chrome/Chromium)
uv run --with lilypond python build.py --web          # nur docs/ (SVG-Blätter und Trainer-JSON)
```

Für die Bildkarte wird Chrome/Chromium (headless) verwendet. Nach Änderungen an `noten.ly`
`build.py` laufen lassen und `pdf/` sowie `docs/` mit committen.
