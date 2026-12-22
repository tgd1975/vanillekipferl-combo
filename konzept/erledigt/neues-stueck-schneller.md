# Konzept: Ein neues Stück schneller fertig

Stand: 2026-12-23 · Status: **umgesetzt** (Stufe 1–3, TD-73 bis TD-75, 2026-12-23) · betrifft `tests/`, `tools/`, `.claude/agents/`, `.claude/skills/`,
`.claude/workflows/`, `README.md` (nichts an der Seite)

## 1 Ziel

Ein neues Stück ist ohne Umwege online, und ob es länger dauert, weiß der Besitzer vorher. Braucht ein Stück etwas,
das der Trainer noch nicht kann, zeigt sich das nach dem ersten Bau und nicht erst beim Prüfer. Die Agenten schreiben
sich keine Foto-Skripte mehr selbst und warten nicht auf Tests, die mit ihrer Änderung nichts zu tun haben.

Nicht Ziel: weniger prüfen. Notenlektor und Prüfer lesen weiter jedes Stück, und die ganze Testsuite (ohne `VK_NUR`) läuft
weiter vor jedem Commit unter `docs/`. Auch das Abschreiben der Noten aus einem Foto bleibt, wie es ist.

## 2 Ausgangslage (gemessen am 2026-12-22)

Grundlage sind die Protokolle von Canon in D, Milonga und den fünf Lagenübungen.

| Stück | Anfrage bis online | Grund für die Dauer |
|---|---|---|
| Canon in D | 5 h 15 min | geschützte Stücke, Instrumentalstück und CI mitgebaut; 1 h 54 min Stillstand durch das Nutzungslimit |
| Milonga | 2 h 6 min | 53 min Agentenzeit für die Erkennung schneller Noten, Bedarf erst vom Prüfer bemerkt |
| fünf Lagenübungen | 44 min | nichts Neues nötig |

Ein Stück ohne Neues braucht also etwa 45 bis 70 Minuten: die Lagenübungen 44, die Milonga 65 bis zur ersten Freigabe. Drei
Bremsen lassen sich beheben:

- **Der Trainer-Test des neuen Stücks läuft beim Umsetzer nicht.** Bei einem geschützten Stück baut er mit dem
  Probe-Passwort in eine Kopie von `docs/`. Dort liegen aber auch die anderen geschützten Stücke, verschlüsselt mit dem
  echten Passwort. `tests/stuecke.mjs` scheitert an ihnen, und jede Testdatei über alle Stücke bricht nach 0,3 s ab
  (nachgestellt). Der Milonga-Umsetzer hat den Abbruch gesehen und nicht weiter verfolgt. Der einzige Ausweg ist,
  alle geschützten Stücke neu zu bauen: 81 s statt 8 s, und mit jedem Stück mehr.
- **Jeder Agent baut sich sein Foto-Werkzeug.** In den Protokollen stehen 173 selbst geschriebene Playwright-Befehle von
  55 Agenten. Wo Playwright liegt, steht nirgends; die Stück-Agenten haben elfmal die ganze Platte abgesucht (7 min).
- **Tests laufen öfter als nötig.** Die ganze Suite dauerte allein 25 s, und so lang brauchte schon eine einzige Datei:
  `mikro-dauer.test.mjs` wartete (vor Stufe 3) in echter Zeit. Die elf Stück-Agenten haben die Suite 31-mal gestartet.

Dazu kommt ein falscher Alarm: `geschuetzt.test.mjs` meldet auf diesem Rechner „stille-nacht-1.svg enthält Klartext aus
canon“. Verglichen werden die ersten 400 Zeichen des Notenblatts, und die sind bei beiden Stücken gleich: Kopf, Stil und
die Stelle der ersten Textzeile, keine Noten. In der Action des privaten Repos tritt der Alarm nicht auf. Der
Milonga-Umsetzer hat den Test deshalb viermal wiederholt.

## 3 Neues früh erkennen

### 3.1 Ansage in der Fragerunde

In Schritt 2 des Skills `neues-stueck` vergleicht der Haupt-Chat die Quelle mit dem, was Werkzeug und Trainer können:

| Prüfpunkt | Schon erprobt | Sonst |
|---|---|---|
| Taktart | die acht Taktarten aus dem Skill, ohne Wechsel | Neues |
| Wiederholungszeichen | keine, Takte sind ausgeschrieben | ausschreiben, nichts Neues |
| Stimmen | alle Arten aus `besetzung.toml` | Neues |
| kürzester Abstand zweier Anschläge im Originaltempo | Saiten 0,115 s, alle anderen Stimmen 0,2 s | wahrscheinlich Neues |

Eine Sechzehntel dauert 15 ÷ Tempo Sekunden, bei ♩ = 100 also 0,15 s. Die 0,115 s stammen aus `schnelle-noten.test.mjs`, die 0,2 s
aus Stille Nacht.

Danach sagt er in einem Satz, womit zu rechnen ist: „Nichts Neues, rund 1 Stunde bis online.“ oder „Braucht zuerst <was>, eher
2 Stunden und mehr.“ Das ersetzt im Skill die „20 bis 40 Minuten“, die nur den Workflow meinen.

### 3.2 Trainer-Test gleich nach dem ersten Bau

Der Umsetzer lässt die Tests nur für das neue Stück laufen, noch vor Druckbild und Fotos. Das sind `stuecke`, `trainer`, `kurs`,
`ueberlappung`, `schnelle-noten`, `liste` und `geschuetzt`.

- **`VK_NUR=<kennung>`** beschränkt die Tests über alle Stücke auf dieses eine. Andere Stücke werden nicht entschlüsselt, das
  Probe-Passwort reicht also. Gemessen am Trainer-Test: Milonga 15 s, Morgengruß 8 s, Canon 40 s (alle Stücke: 84 s).
- **Nie grün ohne Stück:** Ist genau dieses Stück nicht geladen, bricht der Test ab, egal ob die Kennung falsch ist, das Passwort
  fehlt oder `VK_DOCS` vergessen wurde. Sonst nennt die Ausgabe „nur Stück <kennung>“.
- **Prüfungen ohne Passwort bleiben für alle Stücke:** `liste` und `geschuetzt` überspringen mit `VK_NUR` nur das Entschlüsseln
  fremder Stücke. Dass nirgends eine offene Fassung liegt, auch nicht im Verlauf, prüfen sie weiter für alle.
- **`leise.test.mjs`** braucht Stille Nacht und lädt sie unabhängig vom Filter.
- **Falsches Passwort ohne `VK_NUR`:** Die Meldung nennt das Stück und den Ausweg, statt nur abzubrechen.
- Bei einem geschützten Stück mit Schüttelei-Karte gehört `VK_STUECKE` dazu; das steht heute nirgends in der Anleitung.
- Die Action des privaten Repos setzt `VK_NUR` nie, dort laufen immer alle Stücke mit dem echten Passwort. `tests/probestueck.py` gibt
  die Variable nicht an seine Testläufe weiter.

### 3.3 Wenn der Trainer etwas nicht kann

Der Workflow kennt heute keinen Zwischenbericht: Nach dem Umsetzer starten sofort Notenlektor und Prüfer. Künftig meldet der
Umsetzer im Ergebnis eigens, was dem Trainer fehlt. Dann hält der Workflow vor den Prüfern an, und die Regie ist am Zug. Weiter geht
es mit `weiter`, wie nach Rückfragen. Am Test, an den Grenzwerten und am Tempo des Stücks ändert der Umsetzer nichts; das steht dann auch
im Auftrag zum Nachbessern, wo es heute fehlt.

Die Regie lässt die fehlende Fähigkeit gleich bauen und sagt dem Besitzer in einem Satz, was dazukommt und wie viel länger es dauert
(E-2). Sie kommt als eigener Schritt mit eigenem Prüfer nach `main`, dann wird `main` in den Zweig des Stücks geholt, dann prüfen
Notenlektor und Prüfer. Muss sich dafür an der Bewertung etwas ändern, gilt das nur für die neue Art von Noten: Vorhandene Stücke werden
bewertet wie vorher, und die Änderung steht in `../erledigt/trainer.md` und in der Meldung an den Besitzer.

### 3.4 Falscher Alarm im Leck-Test

Statt des Anfangs der ersten Seite vergleicht der Test mehrere Proben aus den Noten selbst, von jeder Seite jedes geschützten
Stücks. Das ist strenger als heute, denn die bisherige Probe enthält gar keine Note. Der Gegentest legt ein Stück Noten in eine
fremde offene Datei und muss mit der Meldung „Klartext aus“ rot werden; die vorhandenen Gegentests schlagen über andere Prüfungen an.

## 4 Foto-Skript

Ein Werkzeug `tools/bilder.cjs` macht die Bilder, die Umsetzer und Prüfer bei jedem Stück brauchen, in einem Aufruf:

- **Startseite:** erster Bildschirm und dazu der Block des Stücks als Ausschnitt; das neue Stück steht weit unten.
- **Übungsseite:** je eine Stimme jeder Art, die das Stück hat, als erster Bildschirm und als ganze Seite. Andere Seiten, andere Stimmen
  und das Notenblatt ohne Stimme lassen sich angeben.
- Alles hell und dunkel, groß (1280×900) und am Handy (390×844).
- Es startet seinen Server selbst auf einem freien Port, auch für eine Kopie von `docs/`, und beendet ihn wieder.
- Bei geschützten Stücken füllt es den Passwortdialog mit dem Probe-Passwort aus. Ein anderes lässt sich nicht angeben.
- Es meldet Fehler aus der Konsole der Seite und fehlende Dateien und nennt am Ende die Pfade der Bilder.
- Playwright und Chrome findet es selbst: zuerst `NODE_PATH`, dann der Zwischenspeicher von `npx`. Der ist flüchtig; fehlt
  Playwright, nennt die Meldung den Befehl zum Holen. Server und Suche teilt es sich mit `layout-pruefen.cjs` und
  `mikro-pruefen.cjs`. Für Firefox braucht `mikro-pruefen.cjs` weiter `puppeteer-core`.

Ansehen und beurteilen muss die Bilder weiter der Agent. Der Prüfer macht seine eigenen, mit demselben Werkzeug.

## 5 Gezielter testen

- **Während der Arbeit** laufen nur die Testdateien, die zur Änderung gehören; bei einem Stück die über alle Stücke mit
  `VK_NUR`. Die ganze Suite läuft ohne `VK_NUR` vor jedem Commit unter `docs/` und noch einmal nach einem Merge von `main`, wie bisher.
- **`mikro-dauer.test.mjs` ist auf mehrere Dateien aufgeteilt.** Node lässt Dateien gleichzeitig laufen; danach sollen
  `mundharmonika.test.mjs` und `trainer.test.mjs` mit rund 15 s die Dauer der Suite bestimmen (gemessen: unten). Kein Testfall entfällt, keine Wartezeit wird
  gekürzt. Arbeiten mehrere Agenten gleichzeitig, ist der Gewinn kleiner.
- Für den Prüfer ändert sich nichts: Er baut und testet weiter alles, was der Zweig betrifft.

Zu holen sind hier nur wenige Minuten je Stück. Die 10 bis 15 Minuten aus der ersten Auswertung waren zu hoch gegriffen,
weil dort andere Arbeit im selben Befehl mitgezählt war.

## 6 Nach dem Nutzungslimit weitermachen (keine Stufe)

Am 2026-12-21 hat das 5-Stunden-Limit drei Chats um 16:07 gestoppt. Es endete um 16:20, weiter ging es in allen dreien erst
um 18:02 mit dem „cont“ des Besitzers. Von selbst weitergemacht hat keiner. Was die Dokumentation von Claude Code hergibt:

| Weg | Stand |
|---|---|
| Chat wartet und macht nach dem Limit selbst weiter | für interaktive Sitzungen dokumentiert, in VS Code am 2026-12-21 nicht passiert |
| Kästchen „Auto-continue when limits reset“ | dokumentiert, aber nur für die Desktop-App |
| Wecker im Chat (`CronCreate`, etwa alle 30 min) | läuft nur bei offenem, untätigem Chat; was er während eines Limits tut, ist nicht dokumentiert |
| Hook beim Abbruch (`StopFailure`) | erkennt das Limit, kann den Chat aber nicht wieder anstoßen |
| Abgebrochene Agenten fortsetzen | geht, ihr Verlauf bleibt erhalten |

Ausprobieren lässt sich der Wecker nur an einem echten Limit. Gehören würde er in den Skill `afk`, der für alle Projekte
gilt, nicht in dieses Repo. Die Stufen 1 bis 3 hängen nicht davon ab. Der Besitzer will den Versuch (E-3); der Wecker steht seit 2026-12-22 im Skill
`afk`, was er taugt, zeigt das nächste Limit.

## 7 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert. Stufe 3 baut auf `VK_NUR` aus Stufe 1 auf.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Neues früh erkennen) | `VK_NUR` und klare Meldungen, Halt im Workflow, Ansage im Skill, Leck-Test mit Proben aus den Noten; Umsetzer-Anleitung und README nachgezogen (Abschnitt 3) | in einer Kopie, in der nur die Milonga mit Probe-Passwort gebaut ist, laufen die sieben Testdateien mit `VK_NUR=milonga` grün; mit falscher Kennung, ohne Passwort und ohne `VK_DOCS` sind sie rot; der Leck-Test ist auf diesem Rechner mit Canon grün und im Gegentest rot; alle Tests laufen in einer Kopie so wie in der Action (alle Stücke, ohne `VK_NUR`, nacheinander) grün; `arbeitsweise.test.mjs` prüft den Halt im Workflow |
| Stufe 2 (Foto-Skript) | `tools/bilder.cjs`, gemeinsamer Server und gemeinsame Suche nach Playwright, Skill `seite-ansehen` und beide Agenten verweisen darauf (Abschnitt 4) | ein Aufruf ohne `NODE_PATH` liefert alle Bilder für Stille Nacht und für ein geschütztes Stück in einer Kopie, der Block des Stücks ist zu sehen; `layout-pruefen.cjs` läuft ohne `NODE_PATH` |
| Stufe 3 (Gezielter testen) | `mikro-dauer.test.mjs` aufgeteilt, Regel für Umsetzer und Skills (Abschnitt 5) | gleich viele Tests wie vorher, alle grün; keine der neuen Dateien dauert länger als `mundharmonika.test.mjs`; die Dauer der Suite ist vorher und nachher auf unbelastetem Rechner gemessen |

Die Action des privaten Repos testet erst, wenn sich an einem geschützten Stück etwas ändert. Ihren ersten echten Lauf nach Stufe 1 sieht
sich die Regie deshalb eigens an.

Ob es wirkt, zeigt das nächste neue Stück: Kein Agent sucht mehr nach Playwright, und der Trainer-Test des Stücks läuft vor dem
ersten Bericht des Umsetzers.

### Umgesetzt am 2026-12-22: Stufe 1 (Neues früh erkennen)

`VK_NUR` in `tests/stuecke.mjs`, der Halt im Workflow (Feld `trainerFehlt`), Prüfpunkte und Ansage im Skill, Umsetzer-Anleitung,
README, Leck-Test mit Proben aus den Noten. Abweichungen und Zusätze gegenüber Abschnitt 3:

- **Seiten ohne Noten:** Canon hat eine reine Textseite, von der es keine Probe aus Noten geben kann. Verlangt ist je Stück mindestens
  eine Probe und für jede Seite mit Noten ihre eigenen.
- **Proben aus den Daten:** Die bisherige Probe (erste vier Töne je Stimme als eigene Liste) konnte die Datei, wie `tools/lied.py`
  sie schreibt, nie treffen: Dort ist eingerückt, Zahlen heißen „0.0“, und nach dem vierten Ton geht die Liste weiter. Jetzt wird
  jede offene Datei ohne Leerraum und mit vereinheitlichten Zahlen verglichen, die Probe ohne die schließende Klammer (bei weniger
  als vier Tönen die ganze Liste). Die Schüttelei gibt keine Daten-Probe: Ihr Muster haben Stücke derselben Taktart gemeinsam, mit
  Stille Nacht gäbe es sonst Fehlalarm.
- **Gegentest:** Er braucht ein gebautes Stück und steht deshalb in `tests/probestueck.py`, nicht in `node --test`.
- **Falsches Passwort mit `VK_NUR`** (`VK_DOCS` vergessen): Die Meldung fragt nach `VK_DOCS`.
- **Umsetzer-Anleitung:** Der Bau eines geschützten Stücks zum Prüfen nennt jetzt `--geheim` mit dem Probe-Passwort, sonst
  könnte kein Test die Kopie lesen.

Offen bleibt, wie in Abschnitt 7: der erste echte Lauf der Action des privaten Repos nach dieser Stufe.

### Umgesetzt am 2026-12-23: Stufe 2 (Foto-Skript)

`tools/bilder.cjs`, Server und Suche in `tools/browser.cjs` (auch für `layout-pruefen.cjs` und `mikro-pruefen.cjs`), Test
`tests/browser.test.mjs`, Skill `seite-ansehen`, beide Agenten und README. Gemessen ohne `NODE_PATH`: Stille Nacht 48 Bilder in
20 s, unter Last 28 bis 38 s; die Milonga aus einer Kopie (mit Notenblatt ohne Stimme) 24 Bilder in 9 s. Abweichungen und Zusätze
gegenüber Abschnitt 4:

- **Weitere Angaben:** `--stimmen` und `--nur` (Schema, Größe).
- **Ganze Seite:** Das Fenster wird so hoch wie der Inhalt, der leere Platz zum Mitblättern unten zählt nicht. Mit Playwrights
  Aufnahme der ganzen Seite lag die Knopfleiste am Handy mitten im Bild. Was von der Fensterhöhe abhängt, zeigt darum der erste
  Bildschirm.
- **Chrome:** Die drei Skripte suchen in derselben Reihenfolge; `mikro-pruefen.cjs` nahm vorher nur `/usr/bin/google-chrome`. Ist
  `CHROME` gesetzt, gilt nur dieser Pfad, auch bei `layout-pruefen.cjs`, das sonst still auswich.
- **Mehrere Playwright** im Zwischenspeicher von `npx`: die höchste Version.

### Umgesetzt am 2026-12-23: Stufe 3 (Gezielter testen)

`mikro-dauer.test.mjs` aufgeteilt; die Regel für die Testläufe in der Umsetzer-Anleitung, in den Skills `noten-bauen`,
`neues-stueck` und `probe-auswerten` und im README. Gleich viele Tests wie vorher (dieselben Namen wie auf `main`), alle
grün; keine Wartezeit gekürzt, keine Prüfung gelockert. Abweichungen und Zusätze gegenüber Abschnitt 5:

- **Drei Dateien:** `mikro-dauer.test.mjs` behält die reinen Entscheidungen und den Wake Lock; die Fälle, die in echter Zeit
  warten, stehen in `mikro-wiederverbinden.test.mjs` und `mikro-abbruch.test.mjs`, die Attrappen in `mikro-attrappe.mjs`.
- **Wackler in `protokoll.test.mjs`:** Der Test zur Blocklücke wartet 610 statt 600 ms. Ein Timer hatte 1 ms früher ausgelöst,
  599 ms sind nicht „6xx“. Die Prüfung ist unverändert.
- **Ganze Suite auch ohne `docs/`:** Zweige, die nur `tools/`, `tests/` oder `besetzung.toml` ändern, lassen sie trotzdem
  laufen, spätestens vor dem Bericht und bevor der Zweig übernommen wird.

**Dauer je Datei** – das ist belegt (`node --test` mit nur dieser Datei, Last = 1-Minuten-Wert):

| Datei | Tests | Dauer | Last |
|---|---|---|---|
| `mikro-dauer.test.mjs` vorher | 18 | 24,9 s | 10,7 |
| `mikro-dauer.test.mjs` | 8 | 0,1 s | 10,4 |
| `mikro-wiederverbinden.test.mjs` | 6 | 13,0 s | 10,4 |
| `mikro-abbruch.test.mjs` | 4 | 12,0 s | 8,7 |
| zum Vergleich `mundharmonika.test.mjs` | 25 | 21,5 s | 7,4 |

**Dauer der ganzen Suite** – abwechselnd gemessen, nie zwei zugleich:

| Paar | vorher (`main` 59012b0) | nachher | Last vorher / nachher |
|---|---|---|---|
| 1 | 41,8 s | 29,5 s | 2,4 / 4,9 |
| 2 | 39,7 s | 49,4 s | 4,6 / 4,9 |
| 3 | 43,6 s | 76,2 s | 5,0 / 9,4 |

Der Rechner war nicht unbelastet, andere Arbeit lief mit. **Ein Gewinn für die ganze Suite ist damit nicht belegt**; das
Kriterium „auf unbelastetem Rechner gemessen“ aus Abschnitt 7 ist nicht erfüllt.

## 8 Entscheidungen

Entschieden am 2026-12-22 (E-1 mit „ack“ im Chat, E-2 und E-3 im Formular). Offen ist nichts mehr.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Umfang) | Welche der fünf Vorschläge aus der Auswertung kommen ins Konzept? | **Neues früh erkennen, Foto-Skript und gezielter testen.** Das Weitermachen nach dem Nutzungslimit erst, wenn geklärt ist, ob es geht. MusicXML statt Foto ist nicht dabei. |
| E-2 (Trainer kann etwas nicht) | Braucht ein neues Stück etwas, das der Trainer noch nicht kann: zuerst fragen oder gleich bauen? | **Gleich bauen, nur ansagen**, auch wenn sich dadurch die Bewertung ändert – statt zuerst zu fragen und das Stück so lange warten zu lassen. |
| E-3 (Wecker) | Beim nächsten „bin weg“ einen Wecker ausprobieren, der den Chat etwa alle 30 Minuten weitermachen lässt? | **Ja, ausprobieren**, im Skill `afk`. |
