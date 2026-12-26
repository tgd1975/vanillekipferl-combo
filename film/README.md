# Einführungsfilm „Drei Tipps genügen“

Das Werkzeug, das den Film aus dem Drehbuch baut. Konzept: [`konzept/erledigt/einfuehrungsfilm.md`](../konzept/erledigt/einfuehrungsfilm.md).
Stand: der ganze Film, alle zwölf Szenen (2:55): Bilder der echten Seite, Sprache, Ton und die gezeichnete Bühne
(`buehne/`). Die Regeln für Bild, Ton und Text stehen in [`GESTALTUNG.md`](GESTALTUNG.md); wie ein Änderungswunsch bis zum
Film online läuft, im Skill `film-drehen`.

## Bauen

```sh
node film/bauen.mjs
```

Ein voller Bau dauert auf einem ruhigen Rechner rund 12 min, rund 16 min, wenn daneben etwas läuft – Schweres (Tests,
Layout-Prüfung, ein zweiter Bau) darum davor oder danach.

- `--skizze` der ganze Film als Bögen, zwei Bilder je Sekunde, in rund 3½ min: alle Läufe, Ton und `film.json`, aber nur jedes
  15. Foto und keine MP4. Sie schreibt nur unter `build/skizze/`: Bögen unter `build/skizze/boegen/` (`szene-NN.jpg` oder
  `szene-NN-k.jpg`) und je geänderter Szene `vergleich-szene-NN.jpg` (alt | neu gegen den letzten Bau); der Vergleich steht
  auch als Zeile je Szene in der Ausgabe. Verglichen werden die Bilder der Seite, nicht die Zeichnung der Bühne. Vor jedem
  vollen Bau.
- `--holen` kopiert den letzten Bau (`~/.cache/vanillekipferl-film/letzter-bau`, er gehört zum Film online; rund 4 GB) nach
  `build/`. Ein vorhandener Bau wird nicht überschrieben. Fehlt dem letzten Bau `stand.json`, wird sie aus `film/online.json`
  ergänzt, wenn er der Film online ist. Wann sich `--holen` lohnt: Skill `film-drehen`, „Der Weg“.
- `--ablegen` legt `build/` geprüft als letzten Bau ab. Es nimmt nur den Film, der online ist (Prüfsumme wie in
  `film/online.json`), also erst nach `--hoch`; vorher weigert es sich.
- `--floete` baut zusätzlich die Fassung mit Flöte (`einfuehrung-floete.mp4`, `ton-floete.wav`).
- `--szene 6` rechnet nur die Bilder (und die MP4) dieser Szene neu; Ton und `film.json` gelten immer für alles. Ohne
  `--entwurf` folgt darauf immer `--nur-film`, erst dann wird geprüft und hochgeladen.
- `--entwurf` kleinere Bilder und MP4, zum Beurteilen; eine Szene dauert knapp 3 min. Er schreibt alles unter
  `build/entwurf/` und lässt einen vollen Bau in Ruhe (wie die Skizze).
- `--parallel 4` so viele Chrome-Seiten rechnen nebeneinander (höchstens die halbe Zahl der Kerne; ohne Angabe 4 für die
  Seitenläufe und 6 für die Bühnenbilder, die Seitenläufe nie mehr als 4).
- `--frisch` singt auch die Schrittliste für Szene 7 neu (sonst gemerkt unter `build/cache/`, neu, sobald sich die Seite
  oder das Stück ändert).
- `--buehne <Seite>` eine andere Bühnenseite als `buehne/index.html`.
- `--nur-film` nur Bühne und MP4 aus dem, was unter `build/` schon liegt (Seitenbilder, `film.json`, `ton-*.wav`; nach
  `--holen` auch in einem frischen Worktree), etwa nach einer Änderung an der Bühne. Passt die Länge in `film.json` nicht
  zum Drehbuch, bricht es ab; geänderter Wortlaut oder Ton braucht den vollen Bau.
- `--vorschau` nur die Vorschaubilder (brauchen nur die Bühne): `docs/film/vorschau.jpg` für die Filmseite und
  `docs/film/vorschau-quer.jpg` (640 × 360, derselbe Entwurf ohne die Titeltafel) für den Block auf der Startseite; kein
  anderer Lauf schreibt sie. Nach einer Änderung am Bild also `--vorschau` aufrufen (gestempelt wird erst auf `main`, `tools/uebernehmen.py`).
- `--filmseite` nur, was die Filmseite aus dem Drehbuch zeigt (ohne Chrome, Sprache und Ton); jeder volle Lauf macht es
  mit (außer `--vorschau`). Nach einer Änderung am Wortlaut oder an den Zeiten nötig – `tests/film.test.mjs` erinnert daran.

Jeder Lauf, der am vollen Bau in `build/` schreibt, löscht zu Beginn `pruefung.json`: nach jedem Bau neu prüfen.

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

## Stand, Aktuell und Prüfen

| Befehl | Was er tut | Dauer |
|---|---|---|
| `node film/stand.mjs` | welche Bauten laufen: Schritt n von m, seit wann, noch rund wie lange | sofort |
| `node film/aktuell.mjs` | zeigt der Film noch die Seite, wie sie ist? Rückgabe 0 aktuell, 1 anders (mit Szene, Filmzeit und Bogen alt \| neu unter `build/aktuell/boegen/`), 2 nicht feststellbar | unter 1 s, wenn sich seit der letzten Prüfung nichts geändert hat (gemerkt in `~/.cache/vanillekipferl-film/geprueft.json`), sonst 1½ bis 3 min |
| `node film/aktuell.mjs --passt` | nach „anders“, wenn der Bogen angesehen und kein neuer Film nötig ist: merkt Fotos und Prüfsummen dieses Laufs (`~/.cache/vanillekipferl-film/angesehen/`), danach wird nur gemeldet, was neu anders ist | sofort |
| `node film/pruefen.mjs` | prüft die fertige MP4 (Technik, Ton, Bild, Vergleich mit dem letzten Bau), Ergebnis in `pruefung.json`, Bögen `film-NN`, `tipps-NN`, `grenzen-NN`, `untertitel-NN` unter `boegen/`; Rückgabe 0 in Ordnung, 1 mindestens ein ✗, 2 gar nicht prüfbar | rund ½ min |

`aktuell.mjs` sieht auch neue Farben großer Flächen; ob sich der Ton der Seite geändert hat, vergleicht es nicht und sagt
das dazu. `--passt` weigert sich (Rückgabe 2) ohne einen Lauf mit „anders“, bei einem anderen Film online, wenn sich seither
wieder etwas geändert hat und wenn Drehbuch oder Bühne neuer sind; es gilt für den letzten Lauf im selben Worktree.

Schalter von `pruefen.mjs`: `--bau <Ordner>` (sonst `build/`), `--szene n` (nur dichte Bögen `szene-NN-MM`, keine Prüfung;
aus dem Entwurf der Szene unter `<bau>/entwurf/`, wenn er neuer ist als der ganze Film), `--gegen <Ordner>` (Vergleich mit
einem anderen Bau), `--ziel <Ordner>` (wohin Ergebnis und Bögen kommen; nötig beim letzten Bau und bei `release-alt/`, die nur gelesen werden), `--ohne-boegen`.

## Veröffentlichen

Der Film liegt nicht im Repo, sondern im GitHub-Release `film` (als Vorabversion markiert), der Link bleibt gleich.
Hochladen darf nur die Regie, nie ein Agent; die Reihenfolge steht im Skill `film-drehen`.

| Befehl | Was er tut |
|---|---|
| `node film/veroeffentlichen.mjs --hoch` | lädt den Film ins Release (bei einem Fehlschlag bis zu dreimal), sichert vorher den bisherigen unter `release-alt/`, vergleicht die Prüfsumme bei GitHub und schreibt `film/online.json`. Es weigert sich ohne fehlerfreie, vollständige Prüfung genau dieser MP4 (jedes ✗, jeder offene Punkt), ohne `stand.json`, wenn Drehbuch oder Bühne seit dem Bau anders sind und wenn die Filmseite nicht zum Drehbuch passt. `--bau <Ordner>` nimmt einen anderen Bau |
| `node film/veroeffentlichen.mjs --zurueck` | liegt im Release ein anderer oder kein Film, als `online.json` nennt, stellt es diesen wieder her; sonst holt es den vorigen |
| `node film/veroeffentlichen.mjs --live` | öffnet die Filmseite (Handy hell, Rechner dunkel): kein fremder Abruf vor dem Antippen, Film startet, Dauer stimmt, Springen geht; dazu der Vergleich des Release mit `online.json`. Rückgabe 0 nur, wenn auch der gelungen ist |

`--probe` (bei `--hoch` und `--zurueck`) prüft und sagt, was geschähe; es schreibt und lädt nichts.

`film/online.json` hält fest, welcher Film online ist (Prüfsumme, Größe, Dauer, Datum, Commit und die Prüfsummen von
Drehbuch, Werkzeug und den geladenen Dateien unter `docs/`); daran misst `aktuell.mjs`.

Im Release liegt nur `einfuehrung.mp4`, die Fassung mit dem gesungenen Vokal (E-5). Die Flöten-Fassung entsteht nur noch
mit `--floete` und wird nicht hochgeladen. Ändern sich Wortlaut oder Zeiten, gehören Film und Filmseite (`--filmseite`)
zusammen veröffentlicht.

## Die Stimmen

Die gesprochenen Sätze kommen von Microsoft Azure. Der Schlüssel liegt außerhalb des Repos in
`~/.config/vanillekipferl-film/azure.toml` (Felder `schluessel`, `region`); nur `sprache.py` liest ihn. Jeder Satz wird
unter `~/.cache/vanillekipferl-film/` gemerkt, nur neue oder geänderte gehen hinaus. Ohne Schlüssel baut der Film,
solange alle Sätze gemerkt sind.

## Aufbau

| Datei | Was |
|---|---|
| `drehbuch.toml` | Szenen, Wortlaut, Zeiten, Handlungen auf der Seite – die einzige Stelle dafür |
| `GESTALTUNG.md` | die Regeln für Bild, Ton und Text |
| `bauen.mjs` | baut den Film, die Skizze, einen Entwurf; holt und legt den letzten Bau ab (oben) |
| `stand.mjs` | welche Bauten laufen und wie weit sie sind |
| `aktuell.mjs` | vergleicht den Film online mit der Seite, wie sie ist |
| `pruefen.mjs` | prüft die fertige MP4 und macht Bögen |
| `veroeffentlichen.mjs` | Release, Kontrolle der Filmseite, voriger Film zurück |
| `pruef-mess.mjs`, `pruef-boegen.mjs`, `pruef-vergleich.mjs` | Messungen, Bögen und Vergleich für `pruefen.mjs` |
| `live-seite.mjs` | die Filmseite online ansehen (`--live`) |
| `ablage.mjs` | der letzte Bau: `--holen` und `--ablegen` |
| `fortschritt.mjs` | Restzeit und Stand der Bauten |
| `laeufe.mjs` | Sprache, Seitenläufe und Ton für Bau, Skizze und `aktuell.mjs` |
| `seitenstand.mjs` | Prüfsummen dessen, woraus ein Film entstanden ist |
| `vergleich.mjs` | Seitenbilder eines neuen Laufs gegen den letzten Bau |
| `online.json` | welcher Film online ist |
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
| `filmseite.mjs` | Dauer und Text zum Nachlesen in `docs/film/index.html` |
| `durchlauf.mjs` | der technische Durchlauf |
| `buehne/` | Figuren, Stube, Handyrahmen, Untertitel: `index.html` mit `await window.zeichne(t)` |

Alles Erzeugte liegt unter `build/` (nicht im Repo):

- `build/seite/<Szene>/<Bild>.jpg` die Übungsseite im Handyformat (390 × 780 CSS-Pixel, Faktor 2,77), 30 Bilder je Sekunde
- `build/film.json` die Übergabe an die Bühne (unten)
- `build/ton-vokal.wav` die Mischung (E-5: Gesang als Vokal); mit `--floete` dazu `build/ton-floete.wav`
- `build/stand.json` Prüfsummen von Drehbuch, Bühne, Werkzeug und allem, was die Seite geladen hat, zur ganzen MP4. Läufe
  ohne neue ganze MP4 (`--szene n` in voller Größe, ein abgebrochener Bau) schreiben nach `build/stand-laeufe.json`; die
  nächste ganze MP4 (`--nur-film` oder voller Bau) übernimmt sie
- `build/skizze/` die Skizze (Fotos, `film.json`, `boegen/`), `build/entwurf/` alles aus einem Entwurf,
  `build/aktuell/boegen/` von `aktuell.mjs`, `build/boegen/` und `build/pruefung.json` von `pruefen.mjs`
- `build/pegel.json` je Fassung Lautheit, Spitze, je Szene die Pegel der Spuren und je Zeile der Abstand der Sprache zu
  Musik und Geräusch
- `build/einfuehrung.mp4` (mit `--floete` dazu `build/einfuehrung-floete.mp4`), sobald die Bühne alle Szenen zeichnen kann.
  1080 × 1350, 30 Bilder
  je Sekunde, H.264 High Stufe 4.0 (yuv420p, BT.709, höchstens 1,9 Mbit/s) und AAC 160 kbit/s; die Einzelbilder dazu
  liegen verlustfrei unter `build/buehne-bilder/` (mehrere GB)

## Die Filmseite

`docs/film/index.html` zeigt den Film aus dem GitHub-Release `film` (`einfuehrung.mp4`, Gesang als Vokal, E-5). Darunter der
Text zum Nachlesen, erzeugt aus dem Drehbuch. Die Seite merkt sich nichts. Verlinkt ist sie auf der Startseite (Block mit
Vorschaubild und Inhaltsangabe) und im Handbuch; den Block dort blendet nur „Nicht mehr anzeigen“ aus (`vk.film` =
`aus`, `docs/js/film.js`). Die Läufe des Baus setzen den Wert, damit der Block nicht im Film steht.

Die Seite unter `docs/` wird nie geändert: Zeigt sie etwas anderes, als das Drehbuch erwartet (`[szene.erwartet]`,
fehlendes Element, andere Zeiten), bricht der Bau mit dem Namen der Szene ab. Zwei Läufe mit denselben Angaben ergeben
dieselben Bilder und, bis auf das letzte Bit, denselben Ton – mit einer Ausnahme: Gemessen sind zwei volle Bauten
desselben Films in 10 von 12 Szenen Byte für Byte gleich; nur in Szene 10 (47 von 330 Fotos) und Szene 11 (6 von 390) fallen
einzelne Übergänge der Seite je nach Last anders aus (Skizze und `aktuell.mjs` rechnen das heraus).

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
| 3 | `abspielen`, `knopfleiste`, `strich`, `schritt`, `spuren`, `popup`, `klavierZeile`, `bassZeile` |
| 4 | `weiter`, `schritt`, `aufnehmen`, `mikroEin`, `hoereDich`, `erkannt`, `kopfhoererJa`, `klatschPunkte`, `klatschGehoert` |
| 5 | `fertig`, `einzaehlen`, `streifen`, `rotesFeld`, `sprechblase`, `zusammenfassung`, `sterne`, `weiter`, `nochmal`, `strich` |
| 6 | `rotesFeld`, `streifen`, `sprechblase`, `zusammenfassung`, `sterne`, `weiter`, `nochmal`, `strich` |
| 7 | `nochmal`, `weiter`, `strich`, `streifen`, `sterne`, `zusammenfassung`, `schrittliste`, `letzterSchritt` |
| 9 | `tonF5`, `zielton`, `kurve`, `hinweis`, `getroffen`, `tonreihe`, `sequenz`, `ergebnis`, `balken` |
| 10 | `bahn`, `note` (je Bild), `knoepfe`, `knopfG`, `knopfA`, `knopfE`, `zaehler` |
| 11 | `frage`, `griffbrett`, `kreise`, `treffer1`, `treffer2`, `treffer3`, `gefunden` |
| 12 | `sterne`, `medaille` |

Fehlt der Bühne eine Stelle, nimmt sie eine vernünftige Vorgabe und bricht nicht ab.
