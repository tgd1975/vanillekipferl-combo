# Bühne des Einführungsfilms

Der gezeichnete Teil von „Drei Tipps genügen“ (Konzept `../../konzept/erledigt/einfuehrungsfilm.md`): 1080 × 1350,
`await window.zeichne(t)` malt das Bild zur Sekunde `t`, `await window.zeichneVorschau()` das Vorschaubild. Alles ist
allein aus `t` und `../build/film.json` gerechnet (keine Uhr, kein Zufall ohne festen Wert), die Aufrufe dürfen in
beliebiger Reihenfolge kommen. Die Seitenbilder liegen unter `../build/seite/<Szene>/<Bild>.jpg`;
die Szenen 1 und 8 zeigen kein Handy und brauchen keine.

| Datei | Inhalt |
|---|---|
| `js/kern.js` | Rechnen (Schlüsselbilder, Federn, fester Zufall) und Zeichenhilfen |
| `js/daten.js` | `film.json` und Seitenbilder; die Fragen, die eine Szene stellt (Zeilen, Tipps, Stellen; `wische` liest Szene 5 direkt) |
| `js/figur.js`, `js/kipferl.js`, `js/kekserl.js` | Figuren: Haltungen, Gesichter, Münder, Glieder |
| `js/stube.js` | Zimmer, Fenster, Adventkranz, Zuckerlacke |
| `js/handy.js` | Handy mit Seitenbild, Einstellungen *Schirm* und *Nah*, Kamerafahrt, Lichtkegel, Vergrößerungsglas; mit `sauber` bleibt am oberen und unteren Rand keine halbe Zeile stehen (Szenen 9–12) |
| `js/beiwerk.js` | Untertitel (ein Satz, der auch zweizeilig zu breit ist, kommt in zwei Teilen nacheinander) und Silben, Sprechblase, Zeichenreihe, Finger (tippt und wischt; zwischen den Tipps zieht er sich zurück), Zählzahlen, Staubzucker, Zimtstange |
| `js/teil1.js` | gemeinsam für die Szenen 1–4, 7, 8: Zeiten aus `film.json` mit Vorgaben aus dem Drehbuch, Hüpfen und der große Satz zum Knopf, Übergang in die nächste Szene, Zeichen, die in die Reihe fliegen |
| `js/kacheln.js` | die Lawine (Kacheln, Medaillen, Knöpfe) mit vorberechneten Fallbahnen |
| `js/requisiten.js`, `js/kalender.js` | Titel in den Eisblumen, Sofa, Zuckerwolke, Erlaubnisfenster; Adventkalender mit den drei Bildern |
| `js/zuckerguss.js` | Teil 2: die Zeichen aus Zuckerguss, Spritzsack, der Wechsel zur neuen Szene, das Lebkuchen-Plättchen oben links |
| `js/orte.js` | Teil 2 und Finale: Christbaumkugeln, Notenblatt mit krabbelnden Noten, Straßenbahn am Abend, Christbaum und Bänke |
| `js/combo.js` | Finale: die zehn Kekse neben dem Kekserl (Mund bzw. Bewegung nach `mund.combo`), Lebkuchenteller, Menschenhand, Girlande |
| `js/buehne.js` | Einstieg; Anschluss zwischen zwei Szenen (Haltung und Zucker gehen weiter) |
| `szenen/<nr>-<name>.js` | je Szene eine Datei: `B.szenen[nr] = { zeichne, figuren, stoesse, kamera, zweitesBild }` (alle außer `zeichne` nur, wo nötig) |

Handlungen hängen an den Zeiten der Zeilen und Stellen aus `film.json`, nie an festen Sekunden. Die Regeln fürs Bild
stehen in [`../GESTALTUNG.md`](../GESTALTUNG.md).

## Ansehen

```sh
node film/buehne/bogen.mjs <ziel.jpg> <von> <bis> <schritt> [spalten] [kachelbreite]   # Kontaktbogen
node film/buehne/bogen.mjs <ziel.jpg> 2.5,7.9,11.8                                     # einzelne Zeiten im Bogen
node film/buehne/bogen.mjs --einzeln <ordner> vorschau,2.4,11.8                        # volle Größe
```

`bogen.mjs` braucht die Daten aus `film/build/`: vorher ein voller Bau oder, wenn sich nur die Zeichnung ändert, der geholte
letzte Bau (siehe `../README.md`), sonst bricht es mit einem Hinweis ab. Nach Skizze oder Entwurf wählt
`DATEN=../build/skizze/` bzw. `DATEN=../build/entwurf/` deren Ordner (von `film/buehne/` aus gerechnet). Bögen des ganzen
Films macht die Skizze, dichte Bögen einer Szene `pruefen.mjs`; mit `bogen.mjs` sieht man nur nach, was diese nicht zeigen.
Ein Einzelbild des fertigen Films oder letzten Baus braucht kein `--einzeln`: Es liegt schon als
`<Bau>/buehne-bilder/NNNNN.png` da (Nummer = Filmsekunde × 30, fünfstellig; 12,5 s → `00375.png`).
`playwright-core` liegt außerhalb des Repos und wird gesucht wie bei `tools/bilder.cjs` (`NODE_PATH`, sonst der
Zwischenspeicher von `npx`; fehlt es: `npx --yes playwright-core --version`).
