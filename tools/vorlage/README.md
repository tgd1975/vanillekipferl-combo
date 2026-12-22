# <Titel des Stücks>

Melodie: <Name> (<Jahr>) · Text: <Name> (<Jahr>)
Arrangement für die Vanillekipferl-Combo, <Anlass und Jahr> – **<Tonart>, <Taktart>**.

## Dateien

| Datei | Inhalt |
|---|---|
| `noten.ly` | **die Noten** aller Stimmen (LilyPond-Variablen) – hier wird geändert; `global` trägt Tonart, Taktart, Auftakt und Tempo |
| `notensatz.ly` | Layout der PDF-Ausgabe: Partitur und Einzelstimmen (bindet `noten.ly` ein); der `\header` liefert Titel, Komponist und Dichter, jedes `\bookpart` die Kennung seines Blatts (`vkblatt`) |
| `viewer.ly` | Notensatz als SVG mit Zeitmarken je Note für den Web-Viewer, dazu die Übungsblätter |
| `lied.toml` | Stückbeschreibung: Kennung, Motiv der Abzeichen (`abzeichen`, ein Emoji), Stimmen (Variable; alles andere als Vorgabe aus `besetzung.toml`), Teile des Lernpfads, Blätter, Seitenliste, Texte der Schüttelei-Karte (`karte_inhalt`; die Karte selbst erzeugt `tools/lied.py` aus den Noten) |
| `pdf/<kennung>-notensatz.pdf` | fertiger Notensatz zum Ausdrucken (erzeugt von `tools/lied.py`) |

## Seiten im Notensatz

<Seitenliste wie in `lied.toml`, `seiten`; eine Mundharmonika steht mit ihrer Lochzeile als eigene Seite darin, vor der Schüttelei-Karte>

## Besetzung und Entscheidungen

Hier steht, was beim Anlegen mit dem Besitzer geklärt wurde (Skill `neues-stueck`, Schritt 2) – jede Entscheidung
mit Datum, damit sie nicht noch einmal aufgerollt wird:

- **Quelle:** <Klavierheft, Aufnahme, Liedtext, Akkorde – woher die Noten stammen, Abweichungen davon>
- **Tonart <…>** – <Grund; Lagen gegen `besetzung.toml` geprüft>
- **Wer singt und spielt was:** <Sopran, Alt 1, Alt 2, Bass, Gitarre, Ukulele, E-Bass, Klavier, Schüttelei>
- **Tempo:** <`\tempo` in `global`>
- **Motiv der Abzeichen:** <Emoji, `abzeichen` in `lied.toml` (Konzept abzeichen.md 5.3) – Vorschlag aus Titel und Stimmung, vom Besitzer bestätigt; in einem Jahr nie zwei gleiche>
- **Teile des Lernpfads:** <`teile` in `lied.toml`>
- **Mundharmonika:** <Lochangaben `\loch` in `noten.ly`, Lage (eine Oktave über dem Sopran, Löcher 4–9), `leichte_takte` in `lied.toml`>
- **Schüttelei:** <Muster>
- **Lage überschritten:** <Ton, Stimme, Entscheidung des Besitzers>

## PDFs und Trainer-Daten neu erzeugen

```sh
# an der Repo-Wurzel
uv run --with lilypond --with pypdf python tools/lied.py <Stück-Ordner> | cat    # alles (PDF braucht Chrome/Chromium)
uv run --with lilypond python tools/lied.py <Stück-Ordner> --web | cat           # nur docs/
```

Nach Änderungen an `noten.ly` `tools/lied.py` laufen lassen und `pdf/` sowie `docs/` mit committen.
