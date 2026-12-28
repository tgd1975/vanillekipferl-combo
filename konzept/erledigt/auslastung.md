# Konzept: Trainer bei ausgelastetem Rechner

Stand: 2026-12-28 · Status: **umgesetzt** (Stufe 1–3, TD-118 bis TD-120, 2026-12-28) · betrifft `docs/viewer/`, `docs/gesang/`, `docs/js/`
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

### Umgesetzt am 2026-12-28: Stufe 1 (Eigener Faden)

- **Wo:** `docs/js/erkenner.js` (Dienst auf der Seite), `erkenner-kern.js` (die Nachrichten, ohne Browser prüfbar),
  `erkenner-worker.js`. Benutzt von der Übungsseite und vom Gesangstrainer; Stimmgerät und Mikro-Check rechnen wie bisher.
- **Gleiche Messpunkte:** `tests/erkenner.test.mjs` vergleicht den Weg über die Nachrichten mit `Analysator.feed()` direkt,
  dazu Rückstand, Ende und Rückfall. Ausnahme Rückfall mitten im Lauf: Der Analysator der Seite kennt die Rauschgeschichte
  (5 s und 20 s) nicht – ist das Rauschen im Raum lauter als beim Mikro-Check, können einzelne Messpunkte danach abweichen.
- **Rückfall:** Kann der Browser keinen Modul-Worker, lädt er nicht, meldet er einen Fehler oder antwortet er 3 s lang nicht,
  rechnet die Seite weiter. Sie füttert dafür die letzten 0,7 s noch einmal ein und holt die offenen Blöcke nach; es entsteht
  keine Lücke. Die Protokollzeile „erkennung“ nennt den Weg.
- **Ende:** Gewertet wird, wenn die Blöcke bis zum Ende des Laufs erkannt sind – gewartet wird, solange der Worker antwortet,
  nie wird ohne den Rest gewertet. Nur wenn er 3 s lang schweigt, rechnet die Seite den Rest selbst. Dauert das Warten länger
  als eine halbe Sekunde, steht dort, wo das Ergebnis erscheint, „wird ausgewertet …“ (Annahme zum Wortlaut) – auf der
  Übungsseite und im Gesangstrainer an der Stelle der Manöverkritik. Wird die Seite verlassen, rechnet sie den Rest sofort
  selbst (`sofort()`, bei `pagehide`), damit Sterne, Streifen, Bestwert und Abzeichen nicht verloren gehen. „Streifen
  löschen“ während des Wartens: die Sterne zählen, Streifen und Zusammenfassung kommen nicht wieder. Ein neuer Lauf wartet nicht: seine Vorgängerin zählt noch für Sterne und Bestwert, mit Schritt und Länge der
  Liste vom Ende der Aufnahme (auch wenn inzwischen die Tempi umgestellt wurden), ihre Zusammenfassung wird nicht mehr gezeigt.
- **Unter Rückstand:** Fristen, die das Alter eines Messpunkts mit der Uhr vergleichen, zählen den Rückstand mit (Anzeige
  und Kurve im Gesangstrainer, Versuch und Pause beim Messen der Stimmlage); der Nachlauf der Übungsseite schließt nur nach
  einer Auswertung, die bis ans Ende gehört hat.
- **Für Stufe 2:** Der Rückstand steht als `rueckstand` am Dienst (Sekunden Ton, die noch nicht erkannt sind); das Protokoll
  nennt am Ende jedes Laufs den größten.
- **Messung unter Volllast in Firefox (2026-12-28):** Weil auf dem Rechner zugleich anderes lief, war die Volllast eingesperrt: alles
  mit `taskset -c 12-15` auf 4 gleichartige Kerne (bei allen Firefox-Prozessen nachgesehen), dort 8 rechnende Prozesse –
  je Kern so viele wie in 2. `main` (ce03825), Zweig und leere Seite gleichzeitig, je 8 s Aufnahme, Reihenfolge der Starts
  gewechselt, gefälschtes Mikrofon, Browser ohne Fenster.

  | Durchgang | `main`: Bilder / Lücken über 50 ms | Zweig | leere Seite |
  |---|---|---|---|
  | 1 | 90 / 75 | 355 / 19 | 224 / 19 |
  | 2 | 103 / 72 | 361 / 19 | 466 / 2 |
  | 3 | 163 / 61 | 347 / 28 | 477 / 0 |

  Der Zweig zeichnet 2 bis 4 Mal so viele Bilder wie `main`, rund drei Viertel der leeren Seite (der Wert der leeren Seite in
  Durchgang 1 ist ein Ausreißer mit einer Lücke von 1,6 s). Größter Rückstand der Erkennung: 171, 320 und 363 ms.

### Umgesetzt am 2026-12-28: Stufe 2 (Lastwächter)

- **Wo:** `docs/js/lastwaechter.js` – die Regel (Klasse `Lastwaechter`) und was eine Stufe spart, ohne Browser; benutzt von
  der Übungsseite und vom Gesangstrainer. Der Nachlauf der Übungsseite steht jetzt ohne Browser in `docs/js/nachlauf.js`.
  Was eine Auswertung in den Stand der Aufnahme schreibt und was davon gemerkt wird, steht in `docs/js/aufnahme.js`.
  Test `tests/lastwaechter.test.mjs`.
- **Eingestellte Zahlen** (`GRENZEN`, an Spuren unter Volllast in Firefox nachgespielt):
  - Ruckler: Abstand zweier Bilder über 40 ms **und** über dem 2,2-Fachen des Takts des Bildschirms (zehntes Perzentil der
    letzten 120 Abstände, höchstens 34 ms) – ein 30- oder 50-Hz-Bildschirm ist keine Last. Schneller gilt der Takt gleich,
    länger wird er nur bei „Voll“ aus einem Fenster ohne Ruckler: Gleichmäßige Langsamkeit wird nicht als Takt gelernt.
    Grenze: Ein Bildschirm unter 25 Hz (Abstände über 40 ms) gälte dauernd als Last.
  - Fenster von 500 ms: eng ab 2 Rucklern oder wenn der Rückstand der Erkennung in der Hälfte seiner Bilder über 150 ms liegt;
    eng auch, wenn die Ruckler mehr als die Hälfte seiner Zeit ausmachen (sehr langsame Bilder, je Fenster nur eines);
    2 enge Fenster in Folge (rund 1 s) → eine Stufe hinunter. Ein einzelner Hänger macht höchstens ein Fenster eng.
  - Nach einem Wechsel zählt 1,5 s nichts, ebenso nach Start und Rückkehr; eine Lücke über 2 s ist keine Last.
  - Hinauf nach 10 s ohne Ruckler (ein Fenster mit einem Ruckler zählt nicht mit, setzt aber nicht zurück), eine Stufe auf
    einmal. Ein einzelner langer Hänger setzt das Warten nicht zurück. Geht es binnen 15 s nach einem Hinauf wieder
    hinunter, verdoppelt sich die Wartezeit (höchstens 60 s), bis ein Hinauf 15 s gehalten hat: kein Hin und Her.
  - Schleife: Der nächste Durchgang misst ohne neuen Anlauf weiter, nur die Zeit je Stufe beginnt neu.
  - Zwischen zwei Läufen bleibt die Stufe; nach mehr als 30 s ohne Messung beginnt es wieder bei „Voll“.
- **Was die Stufen sparen:**
  - Sparsam: während der Aufnahme höchstens einmal je Sekunde ausgewertet (Farben, Pausen, Tonkurve), das Blatt springt
    beim Blättern, statt zu gleiten. Gesangstrainer: Kurve höchstens alle 50 ms.
  - Nur das Nötigste: ausgewertet erst, wenn eine Notenzeile ganz gehört ist (Schüttelei-Karte: je Takt); dazu der Hinweis
    „Rechner ausgelastet“. Gesangstrainer: Kurve höchstens alle 160 ms. Tonanzeige, Rückmeldung in Worten und „Gehörter
    Ton“ laufen in jeder Stufe wie bisher.
  - Die erste Auswertung eines Laufs kommt in jeder Stufe sofort: Sie räumt den alten Stand in seinem Bereich weg, auch
    wenn gleich wieder gestoppt wird. Ebenso, wenn die Wertung der vorigen Aufnahme erst im nächsten Lauf kommt.
  - Sobald der Lauf am Ende ist, auch im Nachlauf, wird wie bei „Voll“ ausgewertet. Erkennung, `REGELN` und Schwellen sind
    unverändert; der Test stellt für Sopran und Gitarre Läufe in allen drei Stufen nach (auch mit Nachlauf): gleiche Urteile,
    gleiches Ergebnis. Er stoppt auch mittendrin und vergleicht den gemerkten Stand.
- **Mitgenommen:** Beim Einzählen wurden Bereiche ohne Länge gemerkt; sie entstehen nicht mehr und werden beim Laden
  verworfen.
- **Hinweis** (Annahmen, der Besitzer war nicht da): Wortlaut „Rechner ausgelastet“; in der Kopfleiste an der Stelle des
  Untertitels, am Handy und quer klein unter dem Namen, bei Bedarf zweizeilig. Die Leiste bleibt gleich hoch, verdeckt wird
  nichts. Er steht nur während Abspielen oder Aufnahme in „Nur das Nötigste“.
- **Protokoll:** jeder Wechsel als Zeile „last“ mit Grund; am Ende jedes Laufs die Zeit je Stufe. `?laststufe=1` oder `=2`
  in der Adresse hält eine Stufe fest (Ausprobieren, Messen).
- **Was nichts brachte:** Seltener auswerten allein (mit weiter gleitendem Blatt) brachte nichts Messbares; es wirkt erst
  zusammen mit dem Springen (weniger Lücken über 25 ms). Die Live-Auswertung kostet je Lauf zusammen nur 10 bis 65 ms.
- **Messung in Firefox unter Volllast (2026-12-28):** wie bei Stufe 1 (`taskset -c 12-15`, 8 rechnende Prozesse, Browser ohne
  Fenster, gefälschtes Mikrofon), `main` (mit Stufe 1) und Zweig gleichzeitig, je 4 Durchgänge mit wechselnder Reihenfolge,
  nach 10 s Anlauf 10 s gemessen. Auf dem Rechner lief zugleich anderes, darum zweimal gemessen. Gemessen vor den
  Nachbesserungen aus der Prüfung (Takt, enge Fenster nach Zeit, Wartezeit, Schleife); diese sind nur nachgestellt.

  | Messung | `main`: Bilder je s / Lücken über 40 ms / über 50 ms | Zweig |
  |---|---|---|
  | Übungsseite, 1 | 51,4 / 27 / 12 | 54,4 / 15 / 9 |
  | Übungsseite, 2 | 51,9 / 34 / 16 | 54,2 / 19 / 5 |
  | Gesangstrainer, 1 | 54,4 / 14 / 7 | 55,2 / 11 / 3 |
  | Gesangstrainer, 2 | 51,6 / 27 / 13 | 54,3 / 28 / 8 |

  Der Gewinn ist viel kleiner als der von Stufe 1: etwas mehr Bilder, weniger lange Lücken (über 50 ms grob halbiert). Der
  Lastwächter griff unter Last in beiden Seiten (meist „Sparsam“, im Gesangstrainer auch „Nur das Nötigste“). Bei mäßiger
  Last sind die Ruckler nicht dicht, dann dauert es 3 bis 15 s bis zur ersten Stufe statt rund 1 s. Ohne die 8 Prozesse:
  59,9 Bilder je s, immer „Voll“.
- **Nicht gemessen:** Chrome, Handy, ein Fenster am Bildschirm statt ohne Fenster.

### Umgesetzt am 2026-12-28: Stufe 3 (Tonpuffer)

- **Wo:** `docs/js/tonpuffer.js` (Regel und Umstellen), `synth.js` (`bauen`, `nimm`), `mikro.js` (`umziehen`),
  `docs/viewer/` (Übungsseite samt „Gehörter Ton“). Test `tests/tonpuffer.test.mjs`.
- **Regel:** Ein Durchgang mit mindestens einem Unterlauf stellt den nächsten auf `latencyHint` 0,1 um. Zurück nach 3 ruhigen
  Durchgängen (je mindestens 3 s) mit dem großen Puffer, nach jedem Rückfall nach doppelt so vielen, höchstens 12; bleibt es
  danach auch klein so lange ruhig, ist die Vorgeschichte vergessen. Jede Runde einer Schleife zählt als Durchgang.
- **Umstellen:** nur beim Start eines Durchgangs, mit neuem AudioContext; das Mikrofon hängt seinen laufenden Strom um (keine
  neue Rückfrage). Der erste Start mit großem Puffer dauert einmal rund 0,7 bis 0,9 s. Zurück auf klein wartet, bis der eben
  beendete Durchgang ausgeklungen ist (höchstens rund 0,6 s): ein kleiner Kontext, der schon nach 150 ms dazukommt, störte
  dessen Ausklang (Sprünge bis 0,08 bei einem Sinus, dessen größter Schritt 0,009 ist; nach 700 ms und in der anderen Richtung
  keine).
- **Während des Umstellens:** der Knopf zeigt schon „Stopp“ bzw. „Pause“; was einen laufenden Durchgang beendet (Stopp,
  Pedal, Schritt, Sprung im Blatt, Tempo, Blatt, Mikro-Check, Stimmgerät, Seite verlassen), verwirft auch den wartenden Start.
  Ein weiterer Start wartet das Umstellen ab. Solange ein Durchgang läuft, wird nie umgestellt. Lässt sich für den Mikro-Check
  nicht auf klein zurückstellen (zweiter Versuch mit geschlossenem Mikrofon), bittet die Seite ums Neuladen.
- **Verzögerung:** `vk.mikro` bleibt, wie es ist. Dazugerechnet wird der Unterschied von `outputLatency + baseLatency` (Median
  über die Durchgänge) zwischen beiden Puffern; der Mikro-Check stellt vorher auf klein. Beim großen Puffer nimmt auch der
  Strich den Median – Chromes Angabe springt dort um ±60 ms.

**Messungen** (2026-12-28, Browser ohne Fenster, „Stille Nacht“, Sopran; alles mit `taskset -c 8-11` auf 4 gleichartige Kerne,
Ton in einen stummen Null-Ausgang, dessen Mitschnitt die Aussetzer zeigt; auf dem Rechner liefen zugleich fremde Testläufe):

| `latencyHint` | Chrome `baseLatency` / `outputLatency` | Firefox `baseLatency` / `outputLatency` |
|---|---|---|
| „interactive“ | 11 / 11–35 ms | 0 / 29–44 ms |
| 0,05 | 51 / 176 ms | 0 / 32 ms |
| 0,1 | 101 / 250–400 ms | 0 / 30–37 ms |
| 0,2 | 171 / 576 ms | 0 / 43 ms |
| „playback“ | 21 / 51–83 ms | 0 / 32–39 ms |

- **Firefox:** `latencyHint` wirkt nicht – der Ausgabestrom hat bei jedem Wert 900 Werte je Takt (`pw-top`, geprüft bis 0,5).
  Aussetzer gibt es unter Volllast trotz Stufe 1 (8 Lastprozesse, je 14 s: einmal keiner, einmal 8 zu meist 11 ms), und sie wären
  zu erkennen: `performance.now()` minus Audio-Uhr steigt um die Stille (rund 110 ms bei 107 ms Stille), ohne Aussetzer schwankt
  der Abstand nur um einige ms. **Gebaut ist trotzdem nichts:** es gibt nichts umzustellen.
- **Chrome, wie oft noch nach Stufe 1** (Unterläufe in 14 s Volllast, Messsonde wie oben):

  | Lastprozesse auf 4 Kernen | „interactive“ | 0,1 |
  |---|---|---|
  | 8 | 663 / 0 / 0 (die 663, als zugleich fremde Läufe den Rechner füllten) | 0 |
  | 16 | 85 / 1 | 0 / 0 |
  | 24 | 305 / 579 / 751 | 79 / 29 / 39 |

  Bei der Volllast wie in 2 (8 Prozesse) und doppelt so viel gibt es mit 0,1 keine Unterläufe mehr, beim Dreifachen bleiben
  welche, rund ein Zehntel. „playback“ reicht nicht (123 bei 8 Prozessen).
- **In der Übungsseite** (24 Lastprozesse): umgestellt nach 2 Unterläufen, die drei Durchgänge danach 0, dann zurück und bei den
  nächsten 2 Unterläufen wieder groß.
- **Gleiche Urteile:** Der Trainer hörte sich in Chrome selbst (Mitschnitt des Null-Ausgangs als Mikrofon), abwechselnd klein und
  groß: je zweimal 46 von 46, der Versatz unterscheidet sich um 7 bis 13 ms. Echter Weg hin und zurück 77–83 ms klein und
  428–437 ms groß; die Rechnung aus den Angaben des Browsers liegt um höchstens 20 ms daneben.

**Firefox: Trainer weniger rechnen lassen?** (nur gemessen, nichts gebaut; „Stille Nacht“ ganz, alle drei Wege gleichzeitig auf
4 Kernen mit 8 Lastprozessen und fremden Testläufen, 4 Durchgänge zu 28 s, Aussetzer am Mitschnitt je eines stummen
Null-Ausgangs)

| Weg | Aussetzer je Durchgang | gesamt |
|---|---|---|
| wie jetzt | 12 (235 ms) / 1 (11 ms) / 2 (21 ms) / 2 (21 ms) | 17 (288 ms) |
| a) vorgerechnet (OfflineAudioContext), eine Quelle | 1 (96 ms) / 0 / 1 (11 ms) / 0 | 2 (107 ms) |
| b) derselbe Ton als WAV in einem `<audio>`-Element | 0 / 0 / 0 / 0 | 0 |

**Nicht entschieden, Annahme (afk):** a) und b) werden jetzt nicht gebaut.

- **Warten vor dem Start:** Das ganze Stück vorzurechnen dauert ruhig 0,8 bis 1,5 s, unter Volllast 3 bis 8 s (vier Takte 0,2
  bzw. 1,8 bis 3,9 s).
- **Lautstärken im Lauf:** a) bräuchte je Gruppe einen Puffer (rund 6 MB je Puffer, Volllast 10 bis 15 s), bei b) geht das mit
  einem Element gar nicht, und mehrere liefen gegeneinander versetzt.
- **Geschätzte Zeit für die Wertung:** Gegen Web Audio kommt `<audio>` je Durchgang um 3 bis 56 ms später. Aus den Angaben der
  Seite geschätzt liegt man im Median 23 bis 27 ms daneben (einzelne Proben 17 bis 38 ms); auf anderen Geräten unbekannt.
- **Möglicher späterer Schritt**, falls Aussetzer in Firefox beim Üben wirklich stören: `<audio>` nur fürs Abspielen – dort wird
  nichts gewertet, und die Ungenauigkeit fällt nicht ins Gewicht. Vorher ließe sich im Protokoll mitschreiben, ob sie dort
  überhaupt vorkommen (`performance.now()` minus Audio-Uhr traf „wie jetzt“ auf 2 ms, die 96-ms-Lücke bei a) aber nicht).

**Abweichungen und Grenzen:**

- Nur die Übungsseite. Gesangstrainer, Lagentrainer, Notenlesen und Stimmgerät bleiben beim kleinen Puffer: dort wäre es je
  Seite ein eigener Einbau (Unterläufe zählen, Durchgänge, Verzögerung).
- Nur Browser mit `AudioContext.playbackStats` (neues Chrome und Edge); Firefox, Safari und ältere Chrome bleiben unverändert.
- Innerhalb einer laufenden Schleife wird nicht umgestellt, erst beim nächsten Start.
- Nichts wird gespeichert: nach dem Neuladen gilt wieder der kleine Puffer.
- Nicht geprüft: Handy, echte Lautsprecher und Bluetooth, Knacksen am Gerät (nur am Mitschnitt).

