# Einführungsfilm „Drei Tipps genügen“

Das Werkzeug, das den Film aus dem Drehbuch baut. Konzept: [`konzept/offen/einfuehrungsfilm.md`](../konzept/offen/einfuehrungsfilm.md).
Stand: die Probeszene (Szene 5 und 6).

## Bauen

```sh
NODE_PATH=<Ordner mit playwright-core> node film/bauen.mjs
```

- `--szene 6` rechnet nur die Bilder (und die MP4) dieser Szene neu; Ton und `film.json` gelten immer für alles.
- `--entwurf` kleinere Bilder und MP4, zum Beurteilen.
- `--parallel 4` so viele Chrome-Seiten rechnen nebeneinander (höchstens die halbe Zahl der Kerne).
- `--vorschau` nur das Vorschaubild `docs/film/vorschau.jpg` (braucht nur die Bühne); ein voller Lauf macht es mit.
  Hat es sich geändert: `python3 tools/stempel.py`.

Es braucht Chrome (`CHROME`, sonst `/usr/bin/google-chrome`), `playwright-core` von außerhalb des Repos (wie
`tools/layout-pruefen.cjs`), `ffmpeg`, `fluidsynth` mit `FluidR3_GM.sf2` und Python ab 3.11.

Der technische Durchlauf der anderen Stationen (Mikro-Check, Gesangs-, Noten- und Lagentrainer, je Station ein Foto):

```sh
NODE_PATH=<Ordner mit playwright-core> node film/durchlauf.mjs
```

## Die Stimmen

Die gesprochenen Sätze kommen von Microsoft Azure. Der Schlüssel liegt außerhalb des Repos in
`~/.config/vanillekipferl-film/azure.toml` (Felder `schluessel`, `region`); nur `sprache.py` liest ihn. Jeder Satz wird
unter `~/.cache/vanillekipferl-film/` gemerkt, nur neue oder geänderte gehen hinaus. Ohne Schlüssel baut der Film,
solange alle Sätze gemerkt sind.

## Aufbau

| Datei | Was |
|---|---|
| `drehbuch.toml` | Szenen, Wortlaut, Zeiten, Handlungen auf der Seite – die einzige Stelle dafür |
| `drehbuch.mjs` | liest und prüft das Drehbuch, schreibt die Übergabe an die Bühne (Test: `tests/film.test.mjs`) |
| `sprache.py` | die gesprochenen Sätze |
| `filmuhr.js` | ersetzt im Browser Zeit, Zufall, Ton-Uhr und Mikrofon: die echte Seite läuft Bild für Bild |
| `seite.mjs`, `szenen.mjs` | Server, Chrome, was in Szene 5 und 6 auf der Seite passiert |
| `ton.mjs`, `mischen.mjs` | Gesang (Vokal und Flöte), Klänge, Mischung auf −16 LUFS |
| `video.mjs` | Bühne abfotografieren und zu MP4 machen |
| `durchlauf.mjs` | der technische Durchlauf |
| `buehne/` | Figuren, Stube, Handyrahmen, Untertitel: `index.html` mit `await window.zeichne(t)` |

Alles Erzeugte liegt unter `build/` (nicht im Repo):

- `build/seite/<Szene>/<Bild>.jpg` die Übungsseite im Handyformat (390 × 780 CSS-Pixel, Faktor 2,77), 30 Bilder je Sekunde
- `build/film.json` Szenen, Zeilen, Silben, Tipps, Wische, Orte auf der Seite und Mundbewegungen (Zeiten in Sekunden ab
  Anfang)
- `build/ton-vokal.wav`, `build/ton-floete.wav` die Mischung in beiden Fassungen des Gesangs (E-5 ist offen)
- `build/probe-<Fassung>.mp4` 1080 × 1350, 30 Bilder je Sekunde, H.264 High (yuv420p, BT.709) und AAC 160 kbit/s; die
  Einzelbilder dazu liegen verlustfrei unter `build/buehne-bilder/`

## Die Probeseite

`docs/film/probe.html` zeigt beide Fassungen nebeneinander; nichts verlinkt darauf. Die MP4 liegen nicht im Repo, sondern
im GitHub-Release `film` als `probe-vokal.mp4` und `probe-floete.mp4`; der Browser holt sie erst beim Antippen.

Die Seite unter `docs/` wird nie geändert: Zeigt sie etwas anderes, als das Drehbuch erwartet (`[szene.erwartet]`,
fehlendes Element, andere Zeiten), bricht der Bau mit dem Namen der Szene ab. Zwei Läufe mit denselben Angaben ergeben
dieselben Bilder und, bis auf das letzte Bit, denselben Ton.
