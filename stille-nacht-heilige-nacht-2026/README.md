# Stille Nacht, heilige Nacht

Melodie: Franz Xaver Gruber (1818) · Text: Joseph Mohr (1816)
Arrangement für die Vanillekipferl-Combo, Weihnachten 2026 – **C-Dur, 6/8**.

## Dateien

| Datei | Inhalt |
|---|---|
| `noten.ly` | **die Noten** aller Stimmen (LilyPond-Variablen) – hier wird geändert; `global` trägt Tonart, Taktart, Auftakt und Tempo |
| `notensatz.ly` | Layout der PDF-Ausgabe: Partitur und Einzelstimmen (bindet `noten.ly` ein); der `\header` liefert Titel, Komponist und Dichter, jedes `\bookpart` die Kennung seines Blatts (`vkblatt`) |
| `viewer.ly` | Notensatz als SVG mit Zeitmarken je Note für den Web-Viewer (bindet `notensatz.ly` und `tools/lilypond/zeitmarken.ily` ein), dazu die Übungsblätter |
| `lied.toml` | Stückbeschreibung: Kennung, leichte Takte der Mundharmonika (`leichte_takte`), Stimmen (nur Kennung und Variable – Name, Rolle, Saiten und Kachel kommen als Vorgabe aus `besetzung.toml` an der Repo-Wurzel), Teile des Lernpfads, Blätter, Seitenliste, Texte der Schüttelei-Karte (`karte_inhalt`) |
| `pdf/stille-nacht-notensatz.pdf` | fertiger Notensatz zum Ausdrucken (erzeugt von `tools/lied.py`) |

## Seiten im Notensatz

1–3 Partitur · 4 Partitur reduziert (Sopran, Gitarre, E-Bass, Klavier) · 5 Gesang (Sopran, Alt 1, Alt 2, Bass) ·
6 Sopran · 7 Alt 1 · 8 Alt 2 · 9 Bass (je eine Gesangsstimme) ·
10 Gitarre mit Bass-Gesang · 11 Tenor-Ukulele (hohes g) · 12 Tenor-Ukulele (low G) · 13 E-Bass (Noten + Tab) ·
14 Klavier mit Alt 2 · 15 Mundharmonika (Lochzeile) · 16 Schüttelei

## Besetzung und Entscheidungen

- **Ein Zettel je Gesangsstimme** (2026-12-24): Seiten 6–9 zum Austeilen, je eine A4-Seite nur mit der eigenen Stimme (Text der
  1. Strophe, Akkorde, große Noten), darunter Strophe 2 und 3; der Name der Stimme steht groß im Untertitel. Das gemeinsame
  Gesangsblatt bleibt. Im Viewer die Blätter „Sopran“, „Alt 1“, „Alt 2“, „Bass“; beim Üben ist weiter das Übungsblatt vorgewählt.
- **Reduzierte Partitur** (2026-12-22): eine eigene Seite direkt nach der vollen Partitur mit nur Sopran (Melodie, Text), Gitarre,
  E-Bass (Noten und Tab) und Klavier, Strophe 2 und 3 darunter – für alle, die nur diese vier Stimmen im Blick haben wollen. Der E-Bass ist
  das Instrument, nicht der Bass-Gesang. Notengröße 14 (die volle Partitur hat 15), damit alles auf eine A4-Seite passt. Im Viewer als
  Blatt „Partitur (reduziert)“ (`partitur-reduziert`, für alle Stimmen sichtbar wie die volle Partitur).
- **Üben an Gitarre und Klavier: nur das eigene Instrument** (2026-12-21) – die Übungsseite zeigt ein Übungsblatt ohne
  die Gesangsstimme zum Mitsingen (Gitarre ohne Bass, Klavier ohne Alt 2), und es klingt nur die eigene Stimme; wo sie
  schweigt (alle Schritte im Tempo, auch beim Zusammensetzen), gibt das Metronom den Takt. Im Druck bleiben die Mitsing-Stimmen.
- **Tonart C-Dur** – der E-Bass spielt die Basszeile aus dem Klavierheft unverändert (so wurde sie einstudiert).
  Vorher war A-Dur (passend zur Aufnahme der Sopranstimme); C-Dur liegt eine kleine Terz höher, die Melodie geht bis f''.
- **Sopran:** Melodie (c'–f''). **Alt 1:** meist Terz darunter (h–d''). **Alt 2:** liegender Ton c', in C-Dur neu gesetzt,
  damit er in der gemessenen Lage bleibt (h–e'); wird am Klavier mitgesungen. **Bass:** Grundtöne (G–d); in Takt 5 und 7 statt des tiefen F das c (Quint des F-Akkords, den Grundton spielen E-Bass und Klavier) – 2026-12-21, das F lag unter der Lage.
- **Gitarre / Ukulele:** Melodie mit Bundangabe (Zahl = Bund, Kreis = Saite), Akkordsymbole (C, F, G7) und Griffbilder.
  Gitarre komplett in der ersten Lage. Ukulele: Takt 9–10 hoch auf der A-Saite (bis Bund 8); low G spielt das g' auf der E-Saite.
- **E-Bass und Klavier linke Hand:** Basszeile 1:1 aus dem Klavierheft (C-Dur), Takt 11 mit den Zweiklängen.
  Im Trainer zählt beim Zweiklang jeder der beiden Töne als richtig.
- **Mundharmonika** (2026-12-22, Konzept `konzept/erledigt/mundharmonika-stimme.md`): gleichberechtigte Stimme, C-Dur-Harmonika, die Melodie des
  Sopran **eine Oktave höher** (Löcher 4–9, c''–f'''; der Sopran selbst bleibt unverändert). Jede der 46 Noten trägt ihre Lochangabe in
  `noten.ly` (`g''8\loch "6"` = Loch 6 pusten, `\loch "-6"` = ziehen; der Bau prüft sie gegen die Belegung in `besetzung.toml`). Das Blatt ist
  die **Lochzeile** (große Zahl je Ton, Minus = ziehen, Strich = Tondauer, Silbe darunter, ohne Notenlinien; schwarz-weiß druckbar), erzeugt von
  `tools/lochzeile.py` – im PDF Seite 15, im Viewer das Blatt der Stimme; die Partitur zeigt die Stimme als Notenzeile mit der Lochangabe über jeder Note.
  Atemzeichen (Komma am Taktstrich) stehen nach den Takten 2, 4, 6 und 8 (`atem_nach`, `lochzeile_hinweis` = „Bei Strophe 2 und 3 dieselben Löcher.“ im Kopf); am Handy zeigt die Übungsseite einen Takt je Zeile (`pagesNarrow`). Alle Takte stehen drin, die **leichten Takte 1, 2, 6 und 8** (viermal dieselben vier Töne 6 −6 6 5) sind grau hinterlegt (`leichte_takte` in
  `lied.toml`); die Takte 3 und 9 brauchen die Löcher 8 und 9 gezogen und sind die schweren. Der Trainer hört die Töne wie beim Gesang (eine Oktave daneben zählt als falsch).
- **Teile des Lernpfads** (2026-12-21): je drei Takte mit einem Takt Überlappung – T1–3, T3–5, T5–7, T7–9, T9–11, zuletzt
  T11–12 (`teile` in `lied.toml`). Der Name ist der Text der Zeile, die im Teil beginnt. Zusammengesetzt wird in Gruppen zu
  drei Teilen (2026-12-25): T1–7, T5–11 und T7–12, langsam und im Tempo.
- **Schüttelei:** zwei Schüttler pro Takt (punktierte Viertel), Schluss auf „Ruh!“.
- **Motiv der Abzeichen: ⭐** (`abzeichen` in `lied.toml`, Konzept abzeichen.md 5.3, 2026-12-22) – Vorschlag der Umsetzung (der Stern von Betlehem); der Besitzer kann es ändern.

## Üben im Browser (Trainer und Noten-Viewer)

Auf GitHub Pages: https://tgd1975.github.io/vanillekipferl-combo/docs/ – Stimme wählen, dann am Notenblatt üben
(`docs/viewer/?part=<stimme>`): Lernpfad Teil für Teil, Aufnehmen mit Rückmelde-Streifen über jeder Notenzeile,
Spuren, Tempo, Schleife, Stimmgerät bzw. Anfangston. Die Schüttelei übt auf ihrer Bildkarte (das Ei, das dran ist,
leuchtet; nach dem Aufnehmen steht über jedem Ei ✓, ⏱ oder –). Ohne Stimme ist es der Noten-Viewer. Konzept: [`../konzept/erledigt/trainer.md`](../konzept/erledigt/trainer.md).

Die Daten erzeugt `tools/lied.py` aus den Quellen dieses Ordners (Konzept [`../konzept/erledigt/neues-stueck.md`](../konzept/erledigt/neues-stueck.md)):
- `docs/songs/stille-nacht.json` – Notenereignisse jeder Stimme (über eine beim Bauen erzeugte `trainer.ly` und
  `tools/lilypond/export.ily`), Silben aus dem Liedtext, Saite/Bund aus den `\fr`-Angaben (E-Bass wie in der Tab),
  die Teile des Lernpfads (`teile` in `lied.toml`), Titel, Komponist und Dichter aus dem `\header` von `notensatz.ly`,
  Tonart, Taktart mit Schlag (`time`, `barLength`, `beatLength`, `subdivision`) und Länge des Auftakts (`pickup`, 0 ohne)
  aus `global` in `noten.ly`, Tempo in Schlägen (meldet LilyPond), Rolle je Stimme (`role`: Begleitung, Bass, übrige;
  `alone`: übt für sich) aus `lied.toml`. Bricht ab, wo etwas fehlt oder nicht passt (kein Tempo, Taktart- oder
  Tempowechsel, Wiederholungszeichen, Silbenzahl, Bundangabe, Blatt ohne Kennung …).
- `docs/songs/index.json` und die Blöcke auf der Startseite (`docs/index.html`, zwischen den Markierungen `stuecke:anfang` und
  `stuecke:ende`) – die Liederliste mit Titel, Jahr, Stimmen samt Kachel, PDF und Seitenliste, aus `lied.toml` und `besetzung.toml`.
- `docs/viewer/stille-nacht-schuettelei.html` – die Schüttelei-Karte, erzeugt von `tools/karte.py` aus der Schüttelei-Stimme
  (`shaker` in `noten.ly`) und dem Liedtext der Melodie: eine nummerierte Zeile je Eintrag in `karte_inhalt.zeilen`
  (`lied.toml`), eine Zelle je Silbe, ein Ei über jeder Silbe, auf die ein Schüttler fällt, ein „…“ mit Ei, wo er in eine
  gehaltene Silbe fällt; „Ruuuh“ statt „Ruh,“ in Zeile 5 steht unter `karte_inhalt.ersatz`. Dieselbe Datei druckt Chrome
  als Seite 16 des PDFs. Zeilen, Ersatz und die freien Texte ändert man in `lied.toml`, nie die HTML-Datei.
- `docs/viewer/svg/stille-nacht-23.svg` (die Nummer folgt auf die Blätter aus `viewer.ly`) – das Blatt der Mundharmonika, die Lochzeile, von `tools/lochzeile.py`
  aus den Tönen mit Lochangabe erzeugt (nicht aus LilyPond); es trägt dieselben Zeitmarken (`data-t`, `data-sys`) wie die Notenblätter. Dieselbe Zeichnung druckt Chrome als Seite 15 des PDFs.
- `docs/viewer/svg/` – die Notenblätter aus `viewer.ly`: derselbe Satz wie im Druck, aber mit Platz über jeder
  Notenzeile für den Streifen und mit einem eigenen Übungsblatt je Gesangsstimme sowie für Gitarre und Klavier. Jeder Notenkopf, jede Pause und jeder
  Taktstrich trägt `data-t` (Zeitpunkt) und `data-sys` (Notenzeile); daraus berechnet die Seite Strich und Streifen.

## PDFs und Trainer-Daten neu erzeugen

```sh
# an der Repo-Wurzel
uv run --with lilypond --with pypdf python tools/lied.py stille-nacht-heilige-nacht-2026 | cat    # alles (PDF braucht Chrome/Chromium)
uv run --with lilypond python tools/lied.py stille-nacht-heilige-nacht-2026 --web | cat           # nur docs/ (SVG-Blätter und Trainer-JSON)
```

Für die Karte im PDF wird Chrome/Chromium (headless) verwendet. Nach Änderungen an `noten.ly`
`tools/lied.py` laufen lassen und `pdf/` sowie `docs/` mit committen.
