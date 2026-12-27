# Konzept: Trainer bei ausgelastetem Rechner

Stand: 2026-12-27 · Status: **in Umsetzung (Stufe 1 von 3 umgesetzt)** · betrifft `docs/viewer/`, `docs/gesang/`, `docs/js/`
(`erkennung.js`, `mikro.js`, `synth.js`, `wiedergabe.js`, neue Module), `docs/handbuch/`, `tests/`

## 1 Ziel

Wer übt, während der Rechner mit anderem beschäftigt ist, sieht einen flüssigen Strich und hört eine Begleitung ohne
Aussetzer. Der Trainer merkt selbst, dass es eng wird, und spart bei dem, was warten kann. Gewertet wird immer gleich genau.

Nicht Ziel:
- andere Programme bremsen (Testsuite, Bauläufe): sie laufen mit voller Kraft weiter (E-1);
- die Prozessorlast des Systems auslesen: Firefox bietet Webseiten dafür nichts an (Compute Pressure gibt es nur in Chrome).

## 2 Ausgangslage

Gemessen am 2026-12-27 am Rechner des Besitzers (18 Kerne, 36 rechnende Prozesse als Volllast), „Stille Nacht“, Sopran,
Aufnahme, Browser ohne Fenster, gefälschtes Mikrofon, je ein Durchgang – die Richtung ist belegt, die genaue Zahl nicht.

| Firefox, 8 s unter Volllast | Bilder | Lücken über 50 ms |
|---|---|---|
| wie heute | 259 | 47 |
| ohne Auswertung während der Aufnahme | 261 | 51 |
| dazu ohne Tonerkennung | 451 | 2 |
| leere Seite (Obergrenze) | 513 | 0 |

- **Der Bremser ist die Tonerkennung** (`Analysator.feed`) samt dem, was an ihren Messpunkten hängt: sie rechnet im selben
  Faden, der Strich und Blatt zeichnet. Die Auswertung allein seltener zu machen, bringt fast nichts.
- **Vom Mikrofon kommt auch unter Volllast fast alles an** (341 bis 355 Blöcke in 9 s Chrome, 328 bis 343 Firefox).
- **Ton:** Chrome zählte unter Volllast 82 Unterläufe in 9 s, mit einem Puffer von 0,1 s keinen; die Ausgabe-Latenz stieg
  dabei von rund 0,03 auf 0,27 s. Firefox zählt Unterläufe nicht, dort ist der Ton nicht gemessen.

## 3 Leitlinien

- **Die Wertung hängt nie von der Last ab.** Schrittweite, Fenster und Regeln der Erkennung bleiben in jeder Laststufe gleich;
  gespart wird nur bei Anzeige und Zeitpunkt. Die Zeitstempel stammen aus der Audio-Uhr, Verspätung verschiebt kein Urteil.
- **Am Ende wird gewartet, bis alles erkannt ist,** dann erst gewertet – auch bei Stopp, Schleife und Mikrofonverlust.
- **Gemessen wird an den eigenen Symptomen:** Abstand der Bilder, Rückstand der Erkennung, Aussetzer der Ausgabe.
- **Ohne Last sieht alles aus wie bisher.**

## 4 Lastwächter

| Laststufe | Wann | Was sich ändert |
|---|---|---|
| Voll | alles flüssig | wie bisher |
| Sparsam | rund 1 s lang Ruckler oder Rückstand | Farben und Tonkurve seltener, das Blatt springt, statt zu gleiten |
| Nur das Nötigste | ruckelt trotzdem weiter | Strich und Ton laufen, Rückmeldung erst am Zeilenende; kleiner Hinweis „Rechner ausgelastet“ |

Hinunter schnell, hinauf erst nach rund 10 ruhigen Sekunden, eine Stufe auf einmal. Alle Zahlen sind Startwerte und werden
nach Stufe 1 an neuen Messungen eingestellt. Lücken im versteckten Tab zählen nicht. Jeder Wechsel steht im Protokoll.

## 5 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Eigener Faden) | Die Tonerkennung der Übungsseite und des Gesangstrainers läuft in einem Worker; ohne Worker (alter Browser, Fehler beim Laden) rechnet sie wie bisher auf der Seite. Vor der Wertung wird der Rückstand abgewartet. | gleiche Messpunkte wie bisher (Test), und Firefox zeichnet unter Volllast deutlich mehr Bilder als heute (Messung wie in 2) |
| Stufe 2 (Lastwächter) | Abschnitt 4, auf beiden Seiten; die Regel als reine Funktion | Test für Hinunter, Hinauf und kein Flackern; unter Volllast greift er, ohne Last nie |
| Stufe 3 (Tonpuffer) | Nach Aussetzern bekommt der nächste Durchgang einen größeren Puffer; die zusätzliche Ausgabe-Latenz wird zur gemessenen Verzögerung gerechnet, Strich und Wertung bleiben richtig. In Firefox zuerst messen, ob Aussetzer vorkommen und zu erkennen sind. | Chrome unter Volllast ohne neue Unterläufe; gleiche Urteile mit kleinem und großem Puffer |

## 6 Entscheidungen

Entschieden am 2026-12-27 (im Chat). Offen ist nichts.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Tests bremsen) | Sollen Testsuite und Schranke nachrangig laufen? | **Nein.** „ich will sogar, dass das viben so schnell wie möglich arbeite“; außerdem kommt die Last nicht immer von uns. |
| E-2 (Anpassen) | Fest sparsamer oder nach Bedarf? | **Nach Bedarf:** „eher adaptiver … auf prozessorlast reagierend“. |
| E-3 (Umfang) | Eigener Faden, Lastwächter und Tonpuffer wie vorgeschlagen? | **Ja, alles umsetzen und veröffentlichen**, Reihenfolge nach Wahl der Regie. |

### Umgesetzt am 2026-12-27: Stufe 1 (Eigener Faden)

- **Wo:** `docs/js/erkenner.js` (Dienst auf der Seite), `erkenner-kern.js` (die Nachrichten, ohne Browser prüfbar),
  `erkenner-worker.js`. Benutzt von der Übungsseite und vom Gesangstrainer; Stimmgerät und Mikro-Check rechnen wie bisher.
- **Gleiche Messpunkte:** `tests/erkenner.test.mjs` vergleicht den Weg über die Nachrichten mit `Analysator.feed()` direkt,
  dazu Rückstand, Ende und Rückfall.
- **Rückfall:** Kann der Browser keinen Modul-Worker, lädt er nicht, meldet er einen Fehler oder antwortet er 3 s lang nicht,
  rechnet die Seite weiter. Sie füttert dafür die letzten 0,7 s noch einmal ein und holt die offenen Blöcke nach; es fehlt
  kein Messpunkt. Die Protokollzeile „erkennung“ nennt den Weg.
- **Ende:** Gewertet wird, wenn die Blöcke bis zum Ende des Laufs erkannt sind. Obergrenze 3 s – antwortet der Worker
  danach noch, aber zu langsam, wird ohne den Rest gewertet (steht im Protokoll). Ein neuer Lauf wartet nicht: seine
  Vorgängerin zählt noch für Sterne und Bestwert, ihre Zusammenfassung wird nicht mehr gezeigt.
- **Für Stufe 2:** Der Rückstand steht als `rueckstand` am Dienst (Sekunden Ton, die noch nicht erkannt sind); das Protokoll
  nennt am Ende jedes Laufs den größten.
- **Messung (Firefox, je 8 s Aufnahme, `main` und Zweig gleichzeitig):** ohne zusätzliche Volllast, der Rechner mit anderem
  beschäftigt (Last rund 17 auf 18 Kernen), kein Unterschied: `main` 503, 459, 476 Bilder, Zweig 457, 425, 478, leere Seite
  554, 473, 484. Größter Rückstand der Erkennung 21 bis 43 ms. Die Messung unter Volllast wie in 2 steht noch aus.
