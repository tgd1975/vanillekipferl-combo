# Konzept: Filmwerkstatt

Stand: 2026-12-23 · Status: **in Umsetzung (Stufe 1 bis 3 gleichzeitig)** · betrifft `film/`, `.claude/`, `tests/`

## 1 Ziel

Eine Änderung am Einführungsfilm soll ohne selbst gestrickte Prüfungen und mit **einem** vollen Bau fertig werden. Wer an
der Website arbeitet, soll in Sekunden bis wenigen Minuten wissen, ob der Film noch stimmt. Und wer fragt, wie weit der
Bau ist, bekommt eine Antwort mit Restzeit.

Nicht Ziel: ein zweiter Film oder Kurzclips. Das Werkzeug ist auf diesen einen Film zugeschnitten (Läufe und Bühne sind
nach Szenennummern gebaut); ein weiterer Film braucht zuerst ein eigenes Konzept (Abschnitt 6).

## 2 Was die Auswertung ergab

Grundlage: die Protokolle der Filmsitzung vom 22./23. Dezember 2026 (11 Agenten, 155 Befehle der Regie) und Messungen am
gespeicherten Bau.

**Dauer.** Probeszene knapp 2 Stunden, ganzer Film 3 Stunden, die Spuren-Stelle (10 Sekunden Film) 2 Stunden 4 Minuten,
davon 73 Minuten für zwei volle Durchgänge.

| Schritt | gemessen im Trubel | auf ruhigem Rechner |
|---|---|---|
| Seitenläufe mit 4650 Fotos | 15 bis 17 min | rund 6 min (37 ms je Foto, wenn drei Seiten gleichzeitig laufen) |
| Ton, zwei Fassungen | 1 bis 2 min | rund 1 min |
| Bühne, 5250 Bilder | 8 bis 14 min | 3 min (33 ms je Bild) |
| MP4, zwei Fassungen | 5 bis 10 min | gut 4 min |
| zusammen | 29 und 44 min | rund 15 min (gerechnet) |

- Der Bau war so langsam, weil daneben Tests, Layout-Prüfung und andere Bauten liefen. Mehr Browser oder Seiten helfen
  nicht, der Rechner ist mit drei bis sechs Seiten ausgelastet.
- Die Flöten-Fassung wird seit E-5 (Klang) nicht mehr gebraucht, kostet aber bei jedem Bau rund 3½ Minuten.
- Der zweite volle Durchgang war nötig, weil erst die fertige MP4 zeigte, dass die Seite ab Szene 4 anders gescrollt war.
  Ein schneller Blick auf den ganzen Film fehlte: Entwürfe gibt es nur je Szene.
- Die Bühne zeichnet aus gleichen Eingaben dieselben Bilder (15 von 15 Stichproben aufs Pixel gleich). Darum lässt sich
  exakt sagen, welche Bilder sich gegenüber dem letzten Bau geändert haben.

**Handarbeit, die sich wiederholt hat** (Zahl der Befehle): Bögen der Bühne 192, `film.json` lesen 126, Plattenplatz 50,
Bögen aus der MP4 33, `ffprobe` 22, Fortschritt zusammensuchen 22, alt gegen neu vergleichen 16, Lautheit 15, Release 14.
Die Kontrolle der veröffentlichten Filmseite wurde dreimal neu geschrieben. Der Besitzer fragte siebenmal nach dem Stand.

**Fehler, die passiert sind:** Der letzte Bau ging beim Aufräumen eines Worktrees verloren. Ein Lauf brach ab, weil `/tmp`
voll war. Die Regeln fürs Bild (Kipferl nie traurig, Finger bei jedem Tipp, keine halben Zeilen) standen nur in
Aufträgen; `umsetzer` und `pruefer` kennen sie nicht.

## 3 Werkzeuge

Alle Befehle laufen von der Wurzel des Repos. `<Bau>` ist `film/build`, der *letzte Bau* liegt unter
`~/.cache/vanillekipferl-film/letzter-bau` und gehört immer zu dem Film, der online ist.

| Befehl | Was er tut | Dauer |
|---|---|---|
| `node film/bauen.mjs` | wie bisher, aber nur mit dem gesungenen Vokal; `--floete` baut die zweite Fassung dazu | rund 12 min |
| `node film/bauen.mjs --skizze` | der ganze Film als Bögen, zwei Bilder je Sekunde: alle Läufe, Ton und `film.json`, aber nur jedes 15. Foto und keine MP4. Sagt je Szene, ob die Seite anders aussieht als im letzten Bau | rund 3 min |
| `node film/bauen.mjs --szene 3 --entwurf` | wie bisher: Entwurf einer Szene mit Ton | rund 3 min |
| `node film/bauen.mjs --holen` / `--ablegen` | den letzten Bau nach `<Bau>` kopieren, damit `--nur-film` ohne vollen Bau geht / `<Bau>` geprüft als letzten Bau ablegen | Sekunden |
| `node film/stand.mjs` | welche Bauten laufen: Schritt n von m, seit wann, noch rund wie lange | sofort |
| `node film/aktuell.mjs` | zeigt der Film noch die Seite, wie sie ist? | 1 s, wenn sich keine gezeigte Datei geändert hat, sonst rund 2 min |
| `node film/pruefen.mjs` | prüft die fertige MP4 und macht Bögen daraus | unter 1 min |
| `node film/veroeffentlichen.mjs --hoch` / `--live` / `--zurueck` | Film ins Release, Kontrolle der Filmseite online, voriger Film zurück | je unter 1 min |

**Skizze.** Sie schreibt nur unter `<Bau>/skizze/` (Fotos, `film.json`, Bögen je Szene) und lässt einen vollen Bau in
Ruhe. Der Vergleich mit dem letzten Bau läuft über die Fotos der Seite, nicht über die Bühne: Schnee und Ruhebewegungen
hängen an der Filmzeit und verschieben sich mit jeder Länge, die Seite nicht. Verglichen wird je Szene und Zeit in der
Szene.

**Aktuell.** `film/online.json` hält fest, welcher Film online ist: Prüfsumme, Größe, Dauer, Datum und Commit, dazu die
Prüfsummen von Drehbuch, Werkzeug und aller Dateien unter `docs/`, die die Läufe laden (Versionsstempel `?v=…`
herausgerechnet). `aktuell.mjs` vergleicht zuerst diese Prüfsummen. Hat sich etwas geändert, macht es die Läufe mit jedem
15. Foto und vergleicht mit dem letzten Bau. Rückgabe: 0 aktuell, 1 anders (mit Szene, Filmzeit und Bogen alt | neu),
2 nicht feststellbar. Ob ein Unterschied stört, entscheidet ein Blick auf den Bogen.

**Prüfen.** Eine Zeile je Punkt, Rückgabe 1 bei einem Fehler, Ergebnis samt Prüfsumme der MP4 in `<Bau>/pruefung.json`:

- Technik: Dauer und Bildzahl wie im Drehbuch, H.264 High 4.0, 1080 × 1350, 30 Bilder, yuv420p, BT.709, AAC, faststart,
  fehlerfrei lesbar, unter 50 MB.
- Ton: −16 LUFS, Spitze unter −1 dBFS, Sprache mindestens 8 dB über der Musik (`pegel.json`), Ton der MP4 gegen
  `ton-vokal.wav` um weniger als ein Bild versetzt, keine unerwartete Stille.
- Bild: keine schwarzen oder leeren Bilder, kein Standbild, kein einzelnes Bild, das aus der Reihe fällt.
- Gegen den letzten Bau: je Szene, wie viele Bilder der Bühne und der Seite anders sind (auf das Byte).
- Bögen unter `<Bau>/boegen/`, mit Filmzeit beschriftet und groß genug zum Lesen der Untertitel: der ganze Film (ein Bild
  je Sekunde), jeder Tipp in drei Augenblicken, jede Szenengrenze, jede Untertitelzeile. `--szene n` macht dichte Bögen
  einer Szene, auch aus einem Entwurf.

**Veröffentlichen.** `--hoch` lädt nur einen Film hinauf, dessen Prüfung vorliegt und fehlerfrei ist, legt vorher den
bisherigen unter `release-alt/` ab, vergleicht danach die Prüfsumme bei GitHub und schreibt `film/online.json`; `--probe`
zeigt nur, was geschähe. `--live` öffnet die Filmseite (Handy hell, Rechner dunkel): vor dem Antippen kein fremder Abruf,
Film startet, richtige Dauer, Springen geht. Hochladen darf nur die Regie, nie ein Agent.

## 4 Arbeitsweise

- **Skill `film-drehen`:** Wunsch → Vorschlag als Tabelle (Zeit, Bild, Ton, Text) → „umsetzen“ → Entwurf und Skizze →
  Kritik → ein voller Bau → Prüfung → Veröffentlichen. Dazu: Stand melden, Film noch aktuell, ein weiterer Film.
- **Agent `filmkritiker`:** sieht den Film Bild für Bild durch wie der `notenlektor` ein Stück, ändert nichts. Technik und
  Repo bleiben beim `pruefer`.
- **`film/GESTALTUNG.md`:** die Regeln für Bild, Ton und Text an einer Stelle; Skill, `umsetzer`, `pruefer` und
  `filmkritiker` verweisen darauf.
- **Workflows** (nur auf das Wort des Besitzers): `film-aendern` (Umsetzer mit Entwurf und Skizze → Filmkritiker und
  Prüfer gleichzeitig → höchstens zwei Runden → ein voller Bau → Schlussprüfung; höchstens acht Agenten) und
  `film-pruefen` (Filmkritiker und Prüfer an einem fertigen Film, ändert nichts).
- **Angepasst:** `veroeffentlichen` (statt „ändert sich etwas, das der Film zeigt“ der Befehl `node film/aktuell.mjs`),
  `regie` (Filmaufträge nach `film-drehen`), `umsetzer` und `pruefer` (Abschnitt zum Film).
- **Während eines vollen Baus läuft sonst nichts Schweres:** Tests, Layout-Prüfung und andere Bauten davor oder danach.

## 5 Stufen der Umsetzung

Die drei Stufen teilen keine Datei und laufen gleichzeitig; zusammengeführt wird in dieser Reihenfolge.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Bauen) | `bauen.mjs` ohne Flöte, `--skizze`, `--holen`, `--ablegen`, Restzeit; `stand.mjs`, `aktuell.mjs` | ein voller Bau liefert dieselben Bilder wie der Film online; ein verschobener Scrollstand fällt in der Skizze auf; `aktuell.mjs` meldet am unveränderten Stand „aktuell“ und nach einer Probe-Änderung an der Übungsseite die richtigen Szenen |
| Stufe 2 (Prüfen und veröffentlichen) | `pruefen.mjs`, `veroeffentlichen.mjs`, `film/online.json` | der Film online läuft fehlerfrei durch; verdorbene Kopien (schwarzes Bild, Standbild, versetzter Ton, zu laut, zu kurz) fallen alle auf; `--live` am echten Stand grün; `--hoch` weigert sich ohne gültige Prüfung |
| Stufe 3 (Arbeitsweise) | Skill, Agent, Workflows, `film/GESTALTUNG.md`, Anpassungen, Anleitung | `tests/arbeitsweise.test.mjs` prüft beide Workflows mit künstlichen Agenten; alle genannten Befehle und Pfade gibt es |

## 6 Entscheidungen

Vom Besitzer war nichts zu entscheiden (Auftrag 2026-12-23: „analysiere und erstelle“). Technisch festgelegt:

| Frage | Festlegung |
|---|---|
| Unveränderte Bilder der Bühne wiederverwenden? | Nein. Die Szenen fragen einander nach vorne und hinten ab (Szene 4 fragt 5, Szene 8 fragt 9), und die ganze Bühne braucht auf ruhigem Rechner nur 3 Minuten. |
| Flöten-Fassung streichen? | Nein, nur nicht mehr bei jedem Bau (`--floete`). |
| Letzten Bau automatisch nach jedem Bau ablegen? | Nein, erst nach dem Veröffentlichen: er soll immer zum Film online gehören. |
| Kurzclips fürs Handbuch (Stufe 3 im Konzept [`einfuehrungsfilm.md`](../erledigt/einfuehrungsfilm.md))? | Bleiben „nur bei Bedarf“. Dafür müssten Läufe, Bühne und Drehbuch je Film getrennt werden; das ist ein eigenes Konzept. |
