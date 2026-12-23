# Einführungsfilm „Drei Tipps genügen“

Das Werkzeug, das den Film aus dem Drehbuch baut. Konzept: [`konzept/offen/einfuehrungsfilm.md`](../konzept/offen/einfuehrungsfilm.md).
Stand: der ganze Film, alle zwölf Szenen (2:45): Bilder der echten Seite, Sprache, Ton und die gezeichnete Bühne
(`buehne/`).

## Bauen

```sh
node film/bauen.mjs
```

- `--szene 6` rechnet nur die Bilder (und die MP4) dieser Szene neu; Ton und `film.json` gelten immer für alles.
- `--probe` nur die Probeszene (Szene 5 und 6), für sich gezählt ab 0:00. Schreibt Seitenbilder, `film.json` und
  `ton-*.wav` unter `build/` neu – vor einem `--nur-film` des ganzen Films dann wieder voll bauen.
- `--entwurf` kleinere Bilder und MP4, zum Beurteilen.
- `--parallel 4` so viele Chrome-Seiten rechnen nebeneinander (höchstens die halbe Zahl der Kerne; ohne Angabe 4 für die
  Seitenläufe und 6 für die Bühnenbilder, die Seitenläufe nie mehr als 4).
- `--frisch` singt auch die Schrittliste für Szene 7 neu (sonst gemerkt unter `build/cache/`, neu, sobald sich die Seite
  oder das Stück ändert).
- `--buehne <Seite>` eine andere Bühnenseite als `buehne/index.html`.
- `--nur-film` nur Bühne und MP4 aus dem, was unter `build/` schon liegt (Seitenbilder, `film.json`, `ton-*.wav`), etwa
  nach einer Änderung an der Bühne. Passt die Länge in `film.json` nicht zum Drehbuch, bricht es ab; geänderter Wortlaut
  oder Ton braucht den vollen Bau.
- `--vorschau` nur das Vorschaubild `docs/film/vorschau.jpg` (braucht nur die Bühne); sonst schreibt es nur ein
  `--probe`-Lauf mit MP4 (ohne `--szene` und `--entwurf`). Nach einer Änderung an seinem Bild also `--vorschau`
  aufrufen, danach `python3 tools/stempel.py`.
- `--filmseite` nur, was die Filmseite aus dem Drehbuch zeigt (ohne Chrome, Sprache und Ton); jeder volle Lauf macht es
  mit (außer `--probe` und `--vorschau`). Nach einer Änderung am Wortlaut oder an den Zeiten nötig – `tests/film.test.mjs` erinnert daran.

Ein voller Bau braucht rund 4 GB unter `build/` (Bilder der Seite rund 1 GB, Bilder der Bühne rund 3 GB; Ton und
MP4 sind dagegen klein). `build/` darf man jederzeit löschen. Browser-Profile und Zwischendateien liegen unter
`~/.cache/vanillekipferl-film/tmp`, weil `/tmp` dafür oft zu klein ist.

Es braucht Chrome (`CHROME`, sonst `/usr/bin/google-chrome`), `playwright-core` von außerhalb des Repos (gesucht wie bei
`tools/bilder.cjs`: `NODE_PATH`, sonst im Zwischenspeicher von `npx`; einmal holen mit
`npx --yes playwright-core --version`), `ffmpeg`, `fluidsynth` mit `FluidR3_GM.sf2` und Python ab 3.11.

Der technische Durchlauf der anderen Stationen (Mikro-Check, Gesangs-, Noten- und Lagentrainer, je Station ein Foto):

```sh
node film/durchlauf.mjs
```

## Veröffentlichen

Der Film liegt nicht im Repo, sondern im GitHub-Release `film` (als Vorabversion markiert). Hochladen oder ersetzen –
der Link bleibt gleich:

```sh
gh release upload film film/build/einfuehrung.mp4 --clobber
```

`einfuehrung.mp4` ist die Vorgabe (Gesang als Vokal). Soll es die Flöte sein, vorher
`cp film/build/einfuehrung-floete.mp4 film/build/einfuehrung.mp4` (der Name im Release muss `einfuehrung.mp4` bleiben).
Ändern sich Wortlaut oder Zeiten, gehören Film und Filmseite (`--filmseite`) zusammen veröffentlicht. Die Probeszene:

```sh
gh release upload film film/build/probe-vokal.mp4 film/build/probe-floete.mp4 --clobber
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
| `seite.mjs`, `szenen.mjs` | Server, Chrome, Lieddaten und gemeinsame Wege auf der Seite (Mikro-Check) |
| `dreh.mjs` | Film und Sitzung: Bild für Bild aufnehmen, Zeitraffer und Schnitte, Ton der Seite einsammeln |
| `haupt.mjs` | Szene 2 bis 7 und 12: Startseite, Übungsseite mit Lernpfad, Schrittliste, Finale |
| `trainer.mjs` | Szene 9 (Gesangstrainer und Stimmlage), 10 (Notenlesen), 11 (Lagen) |
| `stellen.mjs` | Orte auf der Seite, auf die Bühne und Zeiger zeigen |
| `ton.mjs`, `geraeusche.mjs`, `mischen.mjs` | Gesang (Vokal und Flöte), Instrumente, Geräusche, Mischung auf −16 LUFS |
| `video.mjs` | Bühne abfotografieren und zu MP4 machen |
| `filmseite.mjs` | Dauer, Ende von Teil 1 und Text zum Nachlesen in `docs/film/index.html` |
| `durchlauf.mjs` | der technische Durchlauf |
| `buehne/` | Figuren, Stube, Handyrahmen, Untertitel: `index.html` mit `await window.zeichne(t)` |

Alles Erzeugte liegt unter `build/` (nicht im Repo):

- `build/seite/<Szene>/<Bild>.jpg` die Übungsseite im Handyformat (390 × 780 CSS-Pixel, Faktor 2,77), 30 Bilder je Sekunde
- `build/film.json` die Übergabe an die Bühne (unten)
- `build/ton-vokal.wav`, `build/ton-floete.wav` die Mischung in beiden Fassungen des Gesangs (E-5 ist offen); die Vorgabe
  ist `vokal`
- `build/pegel.json` je Fassung Lautheit, Spitze, je Szene die Pegel der Spuren und je Zeile der Abstand der Sprache zu
  Musik und Geräusch
- `build/einfuehrung-vokal.mp4` und `build/einfuehrung-floete.mp4`, dazu `build/einfuehrung.mp4` (die Vorgabe, gleich
  `vokal`), sobald die Bühne alle Szenen zeichnen kann; mit `--probe` `build/probe-<Fassung>.mp4`. 1080 × 1350, 30 Bilder
  je Sekunde, H.264 High Stufe 4.0 (yuv420p, BT.709, höchstens 1,9 Mbit/s) und AAC 160 kbit/s; die Einzelbilder dazu
  liegen verlustfrei unter `build/buehne-bilder/` (mehrere GB)

## Die Filmseite

`docs/film/index.html` zeigt den Film aus dem GitHub-Release `film` (`einfuehrung.mp4`; der Gesang als Vokal – soll er
Flöte sein, kommt `einfuehrung-floete.mp4` unter demselben Namen hinein, die Seite bleibt, wie sie ist). Darunter der
Text zum Nachlesen, erzeugt aus dem Drehbuch. Sobald Teil 1 gesehen ist, merkt sich die Seite `vk.film`
(`docs/js/film.js`) – dann verschwindet die Karte auf der Startseite. Verlinkt ist die Seite dort und im Handbuch.

## Die Probeseite

`docs/film/probe.html` zeigt beide Fassungen der Probeszene nebeneinander; nichts verlinkt darauf. Sie bleibt, bis E-5
(Klang des Gesangs) entschieden ist, dann kommt sie samt ihren Dateien im Release weg. Die MP4 liegen nicht im
Repo, sondern im GitHub-Release `film` als `probe-vokal.mp4` und `probe-floete.mp4`; der Browser holt sie erst beim
Antippen.

Die Seite unter `docs/` wird nie geändert: Zeigt sie etwas anderes, als das Drehbuch erwartet (`[szene.erwartet]`,
fehlendes Element, andere Zeiten), bricht der Bau mit dem Namen der Szene ab. Zwei Läufe mit denselben Angaben ergeben
dieselben Bilder und, bis auf das letzte Bit, denselben Ton – mit einer Ausnahme: Beim Notenlesetrainer (Szene 10) und
beim Lagentrainer (Szene 11) erwischen einzelne Bilder die CSS-Übergänge der Seite in einem etwas anderen Augenblick
(im Vergleich zweier Läufe 41 von 4950 Bildern, beim Abspielen nicht zu sehen).

## Übergabe an die Bühne

Zeiten in Sekunden ab Filmbeginn, Orte in CSS-Pixeln der 390 × 780-Seite.

- `build/film.json`: `fps`, `dauer`, `szenen[]` mit `nr`, `start`, `ende`, `bilder`, `zeilen`, `tipps`, `wische`,
  `stellen`, `ansichten`, `ereignisse`; dazu `mund` über den ganzen Film.
- `build/seite/<Szene>/<Bild>.jpg`: für Szene 2, 3, 4, 5, 6, 7, 9, 10, 11 und 12 je ein Bild über die ganze Dauer der
  Szene, Bild n gehört zur Filmzeit `start + n/30`. Zeitraffer (Szene 4 und 7) sind eingerechnet. Szene 1 und 8 haben
  keine Seitenbilder.
- `ansichten: [{ ab, id }]`: welche Seite gerade zu sehen ist (`start`, `blatt`, `mikrocheck`, `erlaubnis`,
  `schrittliste`, `lied`, `sequenz`, `stimmlage`, `bahn`, `lagen`, `meldung`). Bei `erlaubnis` wartet die Seite auf das
  Mikrofon; das Erlaubnisfenster zeichnet die Bühne.
- `ereignisse: [{ t, art, … }]`: hörbare Zeitpunkte, an denen das Bild hängt: `glocke` (`zeichen`: `mikro`, `play`,
  `aufnahme`), `holz`, `klick` (`nr`), `klatsch` (`nr`), `plopp`, `stern` (`nr`), `ton` (`midi`, `wer`), `brumm`,
  `klirr`, `bremse`, `puste`, dazu die übrigen Geräusche aus dem Drehbuch.
- `mund`: `K`, `KE`, `gesang` (0 bis 1 je Bild), dazu `brumm` (Kipferl in Szene 9) und `combo` je Stimme aus
  `docs/songs/stille-nacht.json` (Finale).
- `stellen` je Szene, Name: `[{ ab, x, y, w, h }]`:

| Szene | Namen |
|---|---|
| 2 | `kachelSopran`, `kacheln`, `schritt` |
| 3 | `abspielen`, `knopfleiste`, `strich`, `schritt` |
| 4 | `weiter`, `schritt`, `aufnehmen`, `mikroEin`, `hoereDich`, `erkannt`, `kopfhoererJa`, `klatschPunkte`, `klatschGehoert` |
| 5 | `fertig`, `einzaehlen`, `streifen`, `rotesFeld`, `sprechblase`, `zusammenfassung`, `sterne`, `weiter`, `nochmal`, `strich` |
| 6 | `rotesFeld`, `streifen`, `sprechblase`, `zusammenfassung`, `sterne`, `weiter`, `nochmal`, `strich` |
| 7 | `nochmal`, `weiter`, `strich`, `streifen`, `sterne`, `zusammenfassung`, `schrittliste`, `letzterSchritt` |
| 9 | `tonF5`, `zielton`, `kurve`, `hinweis`, `getroffen`, `tonreihe`, `sequenz`, `ergebnis`, `balken` |
| 10 | `bahn`, `note` (je Bild), `knoepfe`, `knopfG`, `knopfA`, `knopfE`, `zaehler` |
| 11 | `frage`, `griffbrett`, `kreise`, `treffer1`, `treffer2`, `treffer3`, `gefunden` |
| 12 | `sterne`, `medaille` |

Fehlt der Bühne eine Stelle, nimmt sie eine vernünftige Vorgabe und bricht nicht ab.
