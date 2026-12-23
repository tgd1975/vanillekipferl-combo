# Bühne des Einführungsfilms

Der gezeichnete Teil von „Drei Tipps genügen“ (Konzept `../../konzept/offen/einfuehrungsfilm.md`): 1080 × 1350,
`await window.zeichne(t)` malt das Bild zur Sekunde `t`, `await window.zeichneVorschau()` das Vorschaubild. Alles ist
allein aus `t` und `../build/film.json` gerechnet (keine Uhr, kein Zufall ohne festen Wert), die Aufrufe dürfen in
beliebiger Reihenfolge kommen. Die Seitenbilder liegen unter `../build/seite/<Szene>/<Bild>.jpg`.

| Datei | Inhalt |
|---|---|
| `js/kern.js` | Rechnen (Schlüsselbilder, Federn, fester Zufall) und Zeichenhilfen |
| `js/daten.js` | `film.json` und Seitenbilder; die Fragen, die eine Szene stellt (Zeilen, Tipps, Stellen; `wische` liest Szene 5 direkt) |
| `js/figur.js`, `js/kipferl.js`, `js/kekserl.js` | Figuren: Haltungen, Gesichter, Münder, Glieder |
| `js/stube.js` | Zimmer, Fenster, Adventkranz, Zuckerlacke |
| `js/handy.js` | Handy mit Seitenbild, Einstellungen *Schirm* und *Nah*, Kamerafahrt, Lichtkegel, Vergrößerungsglas |
| `js/beiwerk.js` | Untertitel und Silben, Sprechblase, Zeichenreihe, Finger (tippt und wischt), Zählzahlen, Staubzucker, Zimtstange |
| `js/buehne.js` | Einstieg; Anschluss zwischen zwei Szenen (Haltung und Zucker gehen weiter) |
| `szenen/<nr>-<name>.js` | je Szene eine Datei: `B.szenen[nr] = { zeichne, figuren, stoesse, zweitesBild }` (die letzten drei nur, wo nötig) |

Handlungen hängen an den Zeiten der Zeilen und Stellen aus `film.json`, nie an festen Sekunden.

## Ansehen

```sh
node film/buehne/bogen.mjs <ziel.jpg> <von> <bis> <schritt> [spalten] [kachelbreite]   # Kontaktbogen
node film/buehne/bogen.mjs <ziel.jpg> 2.5,7.9,11.8                                     # einzelne Zeiten im Bogen
node film/buehne/bogen.mjs --einzeln <ordner> vorschau,2.4,11.8                        # volle Größe
```

Fehlt `film/build/film.json`, nimmt `bogen.mjs` die Probedaten aus `probe/daten/`
(`node film/buehne/probe/aufnehmen.mjs` nimmt sie von der echten Übungsseite auf); `DATEN=…` wählt einen anderen Ordner.
`playwright-core` liegt außerhalb des Repos (`PLAYWRIGHT_CORE=…`).
