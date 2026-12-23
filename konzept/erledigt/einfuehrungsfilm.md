# Konzept: Einführungsfilm „Drei Tipps genügen“

Stand: 2026-12-23 · Status: **umgesetzt** (Stufe 1–2, TD-76 bis TD-79 und TD-81, 2026-12-23; Stufe 3 nur bei Bedarf) · betrifft neu `film/` (Drehbuch, Bühne, Werkzeug) und `docs/film/`
(Seite mit dem Film), dazu `docs/index.html` (eine Karte), `docs/handbuch/`, `GESTALTUNG.md`, `README.md`, `tools/stempel.py`, `tests/kopf.test.mjs`
und den Skill `veroeffentlichen` (ein Satz)

## 1 Ziel

Der Besitzer hat beobachtet: Die Möglichkeiten der Seite überwältigen die Leute. Ein Film von knapp drei Minuten
nimmt ihnen das ab. Danach weiß jede und jeder:

- **Ich brauche nur drei Tipps:** meine Stimme, ▶ Abspielen, ⏺ Aufnehmen. Dazwischen bringt mich „weiter ▶“ von einem
  Schritt des Lernpfads zum nächsten.
- Rot ist nicht schlimm. Zwei Sterne reichen.
- Es gibt noch Gesangstrainer, Notenlesetrainer und Lagentrainer – wenn ich einmal Lust darauf habe.

Der Film entsteht vollständig am Rechner: keine Kamera, keine Stimme des Besitzers. Eine gezeichnete Figur führt durch.

Nicht Ziel:

- **Keine Funktionsschau.** Ein Film, der alles zeigt, überfordert wie die Seite selbst. Bewusst nicht vorkommen: Tempo,
  Schleife, Fußpedal, Stimmgerät, PDF, Challenge und Blitzrunde, Einstellungen, geschützte Stücke 🔒. Sie stehen im
  Handbuch. „♫ Spuren“ kommt kurz vor, als Teil von Tipp 2 (E-13), nicht als vierter Tipp.
- Kein Umbau der Startseite. Ob sie beim ersten Besuch weniger zeigen soll, wäre ein eigenes Konzept; der Film ersetzt
  diese Frage nicht.

## 2 Leitlinien

1. **Das Nötige zuerst.** Nach nicht ganz zwei Minuten ist alles Nötige gesagt; wer dann aufhört, hat nichts
   versäumt. Der Rest heißt im Film „Zuckerguss“.
2. **Eine Geschichte, keine Anleitung.** Das Kekserl will Stille Nacht singen, wird von Knöpfen verschüttet, trifft einen Ton
   nicht, versucht es noch einmal und singt am Ende mit der ganzen Combo.
3. **Was man sieht, ist echt.** Alle Bildschirme sind die wirkliche Seite, und der Trainer bewertet im Film wirklich, was
   das Kekserl singt (Abschnitt 5). Nachgezeichnet ist nur das Erlaubnisfenster des Browsers.
4. **Ohne Ton verständlich.** Untertitel sind fest im Bild – am Handy schauen viele stumm.
5. **Ein Gedanke je Szene,** kurze Sätze. Gesprochen wird höchstens drei Viertel einer Szene, der Rest gehört Bild und Musik.

## 3 Figuren und Aussehen

| Figur | Wer | Aussehen | Wie sie sich mitteilt |
|---|---|---|---|
| **Das Kipferl** | führt durch den Film, trocken-freundlich | ein Vanillekipferl, die Spitzen nach oben, sodass schon die Form lacht; fröhliches Gesicht mit Mund und roten Wangen, Arme und Beine; staubt bei jeder Bewegung Zucker | gesprochene Stimme und Untertitel |
| **Das Kekserl** | will nur singen – es ist das Publikum | ein rundes Butterkekserl mit Zackenrand, Pudelhaube und Schal, Handy in der Hand | Sprechblasen, dazu gesprochen (vier kurze Ausrufe), und Gesang |
| **Die Combo** | nur im Finale | elf Kekse, einer je Stimme von „Stille Nacht“ (E-12), jeder eine andere Sorte (Szene 12): vorn das Kekserl als Sopran, die übrigen einfacher gezeichnet | singt und spielt |

- Warum zwei: Das Kipferl kann erklären, ohne dass das Kekserl belehrt wirkt; es darf erschrecken und Fehler machen wie
  das Publikum. Beide sind Kekse, niemand aus der Combo ist gemeint.
- Flache Zeichnung in den Farben der Seite (Kipferl-Braun, Creme, Dunkelbraun), eine Keksstube mit Fenster, draußen Schnee.
  Notenblätter bleiben schwarz auf weiß, Grün, Orange und Rot bleiben der Rückmeldung vorbehalten (`GESTALTUNG.md` 1 und 3).
- Der Film zeigt das helle Schema. Seite, Karte und Vorschaubild werden in hell und dunkel geprüft.
- `GESTALTUNG.md` sagt „keine Bilder als Schmuck, keine Animation ohne Zweck“. Der Film ist Inhalt, kein Schmuck; die
  Richtlinie bekommt dafür einen Satz. Kipferl und Kekserl kommen sonst nirgends auf die Seite.

**Bildformat: 4:5 hochkant, 1080 × 1350 (E-1).** Am Handy füllt es die Breite, am Rechner passt es auch. Die Seite ist im
Film rund drei Viertel so groß wie am eigenen Handy; gezeigt wird der Ausschnitt, um den es gerade geht, darunter ist
Platz für Figuren und Untertitel.

## 4 Drehbuch

Gesamt 2:55. **K** = Kipferl, **KE** = Kekserl. Die Zeiten sind mit den endgültigen Stimmen Satz für Satz gemessen und mit dem
Tempo der Seite gerechnet. Beschriftungen in „…“ stehen wörtlich so auf der Seite.

| Szene | Zeit | Was hängen bleibt |
|---|---|---|
| 1 (Lawine) | 0:00–0:15 | Es ist nicht nur dir zu viel. |
| 2 (Tipp 1: Stimme) | 0:15–0:23 | 🎤 Stimme antippen |
| 3 (Tipp 2: Zuhören) | 0:23–0:45 | ▶ Abspielen, dem orangen Strich folgen; unter „♫ Spuren“ einstellen, was mitklingt |
| 4 (Mikrofon) | 0:45–1:01 | „weiter ▶“, dann ⏺; das Mikrofon erlauben |
| 5 (Tipp 3: Singen) | 1:01–1:21 | Ton, Einzählen, singen |
| 6 (Der rote Fleck) | 1:21–1:32 | Rot ist harmlos, zwei Sterne reichen |
| 7 (Nochmal) | 1:32–1:44 | Teil für Teil mit „weiter ▶“ |
| 8 (Das war’s) | 1:44–1:49 | Mehr braucht es nicht. |
| 9 (Gesangstrainer) | 1:49–2:08 | für einzelne Töne und die Stimmlage |
| 10 (Notenlesetrainer) | 2:08–2:19 | für alle, die keine Noten lesen |
| 11 (Lagentrainer) | 2:19–2:32 | für die Gitarre, auch unterwegs |
| 12 (Finale) | 2:32–2:55 | So klingt es am Ende. |

### 4.1 Regeln für alle Szenen

- **Drei Einstellungen:** *Stube* – das ganze Zimmer, Figuren groß. *Schirm* – das Handy füllt die oberen zwei Drittel, die
  Figuren stehen darunter. *Nah* – ein Ausschnitt der Seite über die ganze Breite, die Figuren schauen vom Rand herein.
- **Zeichenreihe:** Am oberen Rand sammeln sich 🎤, ▶, ein kleines „weiter“ und ⏺. Jedes Zeichen bringt einen Glockenton mit:
  c', e', g' (das „weiter“ nur ein Holzklick). In Szene 8 und im Schlussbild klingen sie zusammen als Dreiklang.
- **Licht statt Pfeile:** Der Knopf, um den es geht, steht im Lichtkegel, der Rest der Leiste ist abgedunkelt. So sieht man
  auch im Film nie zehn Knöpfe auf einmal.
- **Untertitel:** Was das Kipferl sagt, steht unten im dunklen Balken, höchstens zwei Zeilen. Das Kekserl hat Sprechblasen.
  Beim Singen laufen die Silben im Balken mit.
- **Staubzucker:** Das Kipferl staubt bei jeder Bewegung, und was liegen bleibt, bleibt liegen: Die Lacke aus Szene 4 bringt
  das Kekserl in Szene 5 zum Ausrutschen.
- **Übergänge** kommen aus der Handlung (Zucker rieselt, ein Türchen geht auf), keine Blenden mit Effekt.

### 4.2 Teil 1: Drei Tipps (0:00–1:49)

#### Szene 1 – Lawine (0:00–0:15)

*Stube*, Abend. Am Fenster Eisblumen, draußen Schnee. Das Kekserl sitzt am Sofa, Pudelhaube auf, Handy in der Hand.

| Zeit | Bild | Ton | Text |
|---|---|---|---|
| 0:00 | In den Eisblumen steht der Titel „Drei Tipps genügen“ und taut weg. | gezupfte Gitarre, Anfang von „Stille Nacht“ | |
| 0:02 | Das Kekserl tippt aufs Handy. Eine einzelne Kachel ploppt heraus und fällt ihm in den Schoß. Es schaut neugierig. | Plopp | |
| 0:04 | Noch eine, dann alle: Kacheln, Medaillen und die Knöpfe „Tempo“, „Schleife“, „Spuren“, „Anfangston“, „Mehr“ quellen heraus und begraben Sofa und Kekserl. Nur die Haubenquaste schaut heraus. | Klappern, die Gitarre stolpert und hört auf | |
| 0:07 | Stille. Die Quaste zittert. | dumpf aus dem Haufen | **KE:** „Ich wollte doch nur Stille Nacht singen!“ |
| 0:09 | Das Kipferl hebt von hinten eine Kachel hoch wie einen Kanaldeckel, schaut hinein und winkt. Zucker rieselt auf die Quaste. | Gitarre setzt leise wieder ein | **K:** „Servus! Ich bin das Kipferl. Keine Sorge, du brauchst nur drei Tipps.“ |

#### Szene 2 – Tipp 1: Stimme (0:15–0:23)

*Schirm:* die echte Startseite bei „Stille Nacht, heilige Nacht“, „wähle deine Stimme:“.

| Zeit | Bild | Ton | Text |
|---|---|---|---|
| 0:15 | Das Kipferl bläst die Backen auf und pustet: Der Haufen rieselt als Zucker davon. Übrig bleibt das Handy mit elf Kacheln. | Pusten, Rieseln | |
| 0:17 | Lichtkegel auf „🎤 Sopran“. Das Kekserl tippt. Das 🎤 springt in die Zeichenreihe. | Glocke c' | **K:** „Tipp eins: deine Stimme.“ |
| 0:19 | Das Notenblatt geht auf: „Schritt 1 von 18 · Anhören“. Das Kekserl zieht den Schal zurecht und räuspert sich. | leises Klavier | **K:** „Das Kekserl singt Sopran.“ |

#### Szene 3 – Tipp 2: Zuhören (0:23–0:45)

*Schirm:* das Notenblatt, unten die Knopfleiste, nur ▶ im Licht.

| Zeit | Bild | Ton | Text |
|---|---|---|---|
| 0:23 | Das Kekserl will schon lossingen, das Kipferl hält ihm sanft den Mund zu und zeigt auf ▶. | Klavier hört auf | **K:** „Tipp zwei: Abspielen. Einfach zuhören.“ |
| 0:27 | Tipp auf ▶. Der orange Strich läuft durch Takt 1 und 2. Beide wippen nebeneinander mit, das Kekserl immer einen Hauch zu spät. ▶ springt in die Zeichenreihe. | Glocke e', dann spielt die Seite Takt 1–2 im Tempo | |
| 0:32 | *Nah* auf den Strich in Takt 3. Das Kipferl läuft unter den Noten mit ihm mit. | die Seite, etwas leiser | **K:** „Der orange Strich zeigt, wo du bist.“ |
| 0:35 | Neben dem Handy spielen die Windbäckerei (Klavier) und das Nussstangerl (E-Bass) eifrig mit. Das Kekserl schaut ratlos hin und her. | Melodie, Klavier und Bass der Seite | **KE:** „Und was davon sing ich?“ |
| 0:37 | Lichtkegel auf „♫ Spuren“, das Kekserl tippt. Das echte Fenster „Spuren – was mitklingt“ geht auf. | wie oben | **K:** „Tipp auf Spuren. Da stellst du ein, was mitklingt.“ |
| 0:41 | Häkchen bei „Klavier“ weg: Die Windbäckerei erstarrt mitten im Akkord. Häkchen bei „E-Bass“ weg: Das Nussstangerl auch. Das Kekserl strahlt und wippt mit. | erst fällt das Klavier weg, dann der Bass, es bleibt nur die Melodie | **K:** „Klavier weg, Bass weg: Das bist du!“ |
| 0:44 | Die zwei schleichen auf Zehenspitzen aus dem Bild. Das Fenster geht zu. | Melodie klingt aus | |

#### Szene 4 – Mikrofon (0:45–1:01)

*Schirm:* dieselbe Seite, dann der Mikro-Check darüber. Das Erlaubnisfenster des Browsers ist gezeichnet (Hinweise, 4.4).

| Zeit | Bild | Ton | Text |
|---|---|---|---|
| 0:45 | Tipp auf „weiter ▶“, oben steht jetzt „Schritt 2 von 18 · Teil 1 langsam“. Das kleine „weiter“ hüpft in die Zeichenreihe. | Holzklick | **K:** „Dann weiter zum ersten Teil.“ |
| 0:47 | Tipp auf ⏺, das dritte Zeichen springt hinauf. Der Mikro-Check geht auf, das Kekserl weicht einen Schritt zurück. | Glocke g' | **K:** „Tipp drei: Aufnehmen.“ |
| 0:49 | Tipp auf „Mikrofon einschalten“. Das Handy fragt; der Finger des Kekserls schwebt unschlüssig zwischen „Zulassen“ und „Ablehnen“. | | **K:** „Beim ersten Mal fragt dein Handy, ob die Seite zuhören darf.“ |
| 0:53 | Das Kipferl nickt so heftig, dass es staubt. Tipp auf „Zulassen“. | | **K:** „Sag ja!“ |
| 0:54 | Zeitraffer durch die Schritte 2 bis 4: „✓ Ich höre dich.“, ein gesungener Ton, „✓ erkannt“, „ja, mit Kopfhörern“. Das Kekserl setzt die Kopfhörer über die Haube. | ein gesungenes g' | **K:** „Dann stellt sie sich in vier kurzen Schritten auf dich ein.“ |
| 0:57 | Die letzten vier Klicks in Echtzeit: Das Kekserl klatscht mit, „👏 Klatscher gehört“, Punkt um Punkt wird grün. Das Kipferl klatscht auch, und mit jedem Klatscher wird die Zuckerwolke größer, bis es darin verschwindet. | Klicks und Klatschen | |
| 0:59 | Nur noch die Wolke. Zucker sinkt zu Boden und bleibt als Lacke liegen. | hustend aus der Wolke | **K:** „Das machst du nur einmal.“ |

#### Szene 5 – Tipp 3: Singen (1:01–1:21)

*Schirm*, ab dem Einzählen *Nah* auf den Streifen über den Noten. Alles läuft in Echtzeit: Anfangston, ein Takt Einzählen, Takt
1–3 langsam (Tempo 35).

| Zeit | Bild | Ton | Text |
|---|---|---|---|
| 1:01 | „Fertig – das Mikrofon ist eingerichtet.“ Tipp auf „Fertig“, die Aufnahme startet von selbst. ♪ groß im Bild. | Anfangston g' (ab 1:04) | **K:** „Danach geht es gleich los: Du hörst deinen ersten Ton, …“ |
| 1:05 | Groß „1“, dann „2“. Das Kipferl hebt eine Zimtstange als Taktstock. Das Kekserl holt so tief Luft, dass der Schal wegsteht. | Einzählklicks | **K:** „… die Seite zählt ein, und du singst.“ |
| 1:09 | Takt 1: Das Kekserl singt mit geschlossenen Augen. Der Streifen wächst grün mit. | Gesang, Begleitung der Seite leise | *Stil-le Nacht,* |
| 1:12 | Takt 2: Bei „hei-“ rutscht es auf der Zuckerlacke aus. Die Kurve sackt ab, das Feld wird rot. Es fängt sich, die nächsten Töne sind wieder grün. | der eine Ton einen Ganzton zu tief | *hei-li-ge Nacht!* |
| 1:16 | Takt 3: Es singt weiter und schielt dabei auf den roten Fleck. | Gesang | *Al-les schläft,* |
| 1:19 | Der Strich bleibt stehen, die Zusammenfassung klappt auf. | Stille | |

#### Szene 6 – Der rote Fleck (1:21–1:32)

*Nah* auf den Streifen, dann *Schirm* wie im Probebild.

| Zeit | Bild | Ton | Text |
|---|---|---|---|
| 1:21 | Die Sprechblase der Seite: „T2: einen Ganzton zu tief“. Das Kekserl zieht sich die Haube über die Augen. | eine einzelne tiefe Saite | **KE:** „Oje. Rot!“ |
| 1:23 | Das Kipferl schiebt die Haube mit der Zimtstange wieder hoch. | leises Klavier | **K:** „Rot ist keine Note im Zeugnis.“ |
| 1:26 | Es hält ein Vergrößerungsglas über den Fleck. Darin ist er auch nur ein kleines rotes Feld zwischen zehn grünen. | | **K:** „Rot heißt nur: Da schauen wir noch einmal hin.“ |
| 1:29 | Schwenk auf „★★☆ 10 von 11 Tönen getroffen (91 %)“, „weiter ▶“ leuchtet braun. Das Kekserl atmet aus. | zwei Glockentöne für zwei Sterne | **K:** „Zwei Sterne reichen schon.“ |

#### Szene 7 – Nochmal (1:32–1:44)

*Schirm*, dann *Stube* mit einem Adventkalender an der Wand.

| Zeit | Bild | Ton | Text |
|---|---|---|---|
| 1:32 | Das Kipferl zeigt auf „weiter ▶“, das Kekserl tippt trotzdem auf „nochmal“. Vorher wischt es die Lacke weg. | | **KE:** „Nochmal!“ |
| 1:33 | Schnitt auf Takt 3 (3,4 s, Echtzeit): alles grün. | Gesang | *Al-les schläft,* |
| 1:37 | „★★★ 11 von 11“. Das Kipferl wirft Staubzucker wie Konfetti. | drei Glockentöne | **K:** „Na bitte!“ |
| 1:38 | Zeitraffer: Links gehen am Adventkalender Türchen auf, rechts kommen in der echten Schrittliste Sterne dazu. In drei Türchen singt das Kekserl weiter: unter der Dusche mit Regenschirm, am Schlitten, im Schlaf. | je „weiter“ ein Holzklick, Klavier doppelt so schnell | **K:** „Und dann nur noch: weiter, weiter, weiter.“ |
| 1:41 | Türchen 23 ist offen, 24 noch zu. In der Liste ist nur der letzte Schritt leer: „Ganzes Stück im Tempo“. | Klavier kommt zur Ruhe | **K:** „Teil für Teil, bis das Lied sitzt.“ |

#### Szene 8 – Das war’s (1:44–1:49)

*Stube*, leerer Hintergrund.

| Zeit | Bild | Ton | Text |
|---|---|---|---|
| 1:44 | Die Zeichenreihe fällt groß in die Mitte: 🎤 ▶ weiter ⏺. Das Kekserl zählt an der Hand mit. | Dreiklang c'–e'–g' | **K:** „Mehr musst du nicht wissen.“ |
| 1:46 | Das Kipferl zieht hinter dem Rücken einen Spritzsack hervor, der größer ist als es selbst, und kippt fast um. | Klavier bricht neugierig nach oben auf | **K:** „Alles andere ist Zuckerguss.“ |

### 4.3 Teil 2: Zuckerguss (1:49–2:55)

Jede Szene beginnt gleich: Das Kipferl spritzt ein Zeichen aus Zuckerguss (🎤, 👀, 🎸), und daraus geht das Bild auf.

#### Szene 9 – Gesangstrainer (1:49–2:08)

*Stube* und *Schirm* im Wechsel. Auf der Seite: „Lied · Stille Nacht · Sopran“, das f'' in der Tonreihe angetippt.

| Zeit | Bild | Ton | Text |
|---|---|---|---|
| 1:49 | Zuckerguss-🎤. Das f'' von „himm-lischer“ hängt als Christbaumkugel an der Decke. Das Kekserl streckt sich, es fehlt eine Handbreit. | Spritzgeräusch | **K:** „Ein Ton will nicht?“ |
| 1:51 | *Schirm:* „Zielton f''“. Die Kurve kommt von unten, darunter „einen Halbton zu tief – höher singen“, „etwas höher“, „passt – halten …“. Bei „✓ getroffen“ hat das Kekserl in der *Stube* die Kugel in der Hand. | die Seite gibt f'' vor, das Kekserl zieht hinauf | **K:** „Im Gesangstrainer hörst du ihn, singst ihn nach und siehst, ob du drüber bist oder drunter.“ |
| 1:56 | Die Tonreihe des Lieds, Ton für Ton grün. Schnitt auf „Sequenz“, zugeklappt „Sequenz · Sopran · Fünf Töne (Dur)“: Das Kekserl hüpft fünf Lebkuchenstufen hinauf und hinunter. | fünf Töne auf und ab | **K:** „Ton für Ton durchs Lied, oder mit Tonfolgen zum Einsingen.“ |
| 2:00 | Das echte Ergebnis der Messung: „Am ehesten Sopran, danach Mezzosopran.“, darunter „Du“ und die sechs Lagen als Balken; so weit gescrollt, dass die Abzeichen-Zeile nicht im Bild ist. | leises Klavier | **K:** „Und welche Stimmlage du hast, misst die Seite in drei Minuten.“ |
| 2:04 | Das Kipferl will auch, brummt, und zwar so tief, dass die Christbaumkugeln klirren. Das Kekserl hält sich die Kopfhörer zu. | tiefes Brummen, Klirren | |

#### Szene 10 – Notenlesetrainer (2:08–2:19)

*Schirm:* die Bahn mit „Note 1 von 20“, darunter die Knöpfe C bis H. Der Zufall ist so gesetzt, dass die Runde mit G–A–G–E
beginnt.

| Zeit | Bild | Ton | Text |
|---|---|---|---|
| 2:08 | Zuckerguss-👀. Auf einem Notenblatt krabbeln die Noten wie Ameisen durcheinander, das Kekserl kratzt sich an der Haube. | Trippeln | **K:** „Lauter Punkte auf Linien?“ |
| 2:10 | Die Bahn: Das G kommt, das Kekserl tippt „G“, grün. Das Kipferl läuft auf der Notenzeile daneben her. | g' | **K:** „Im Notenlesetrainer wandern die Noten vorbei, und du sagst, wie sie heißen.“ |
| 2:15 | A, G, E – jedes Mal richtig, immer schneller. Beim E stolpert das Kipferl über die eigenen Füße. | a', g', e' | |
| 2:18 | Beide halten inne und schauen einander an: Das war doch „Stil-le Nacht“! | kurze Stille | |

#### Szene 11 – Lagentrainer (2:19–2:32)

Straßenbahn am Abend, Lichter ziehen vorbei. Das Kipferl hängt mit seiner Krümmung an der Haltestange, das Kekserl hält sich an
ihm fest. *Schirm:* „Gitarre · V. Lage“, „Bund 5–8“.

| Zeit | Bild | Ton | Text |
|---|---|---|---|
| 2:19 | Zuckerguss-🎸. Das Kekserl greift in die Luft, die Gitarre ist daheim. Es nimmt das Handy. | Straßenbahn | |
| 2:20 | „Wo ist überall ein A?“, darunter drei leere Kreise und das leere Griffbrett. | gezupfte Gitarre, leise | **K:** „Und auf der Gitarre: Wo ist überall ein A, sagen wir in der fünften Lage?“ |
| 2:25 | Drei Tipps, drei grüne Punkte, von tief nach hoch: E-Saite Bund 5, D-Saite Bund 7, hohe e-Saite Bund 5. „✓ Alle 3 gefunden!“ | A – a – a' | **K:** „Der Lagentrainer fragt, du tippst.“ |
| 2:28 | Die Straßenbahn bremst, alles schwingt nach vorn, das Kekserl tippt unbeirrt weiter. | Bremsen, Glocke auf a' | **K:** „Ganz ohne Gitarre, sogar in der Straßenbahn.“ |
| 2:31 | Die Tür geht auf, dahinter Licht: Es ist das Türchen 24. | | |

#### Szene 12 – Finale (2:32–2:55)

*Stube* am 24. Dezember, Christbaum, Kerzen. Das Kekserl steht vorn, das Kipferl dirigiert mit der Zimtstange. Am Notenständer
lehnt das Handy mit dem letzten Schritt, „Ganzes Stück im Tempo“.

Die Combo, eine Kekssorte je Stimme:

| Stimme | Keks | Stimme | Keks |
|---|---|---|---|
| Sopran | das Kekserl | Ukulelen (hohes g, low G) | zwei Husarenkrapferl, Zwillinge |
| Alt 1 | Linzer Auge | Gitarre | Florentiner |
| Alt 2 | Zimtstern | E-Bass | Nussstangerl |
| Bass (Gesang) | Ischler Törtchen | Klavier | Windbäckerei |
| Mundharmonika | Eisenbahner | Schüttelei | Kokosbusserl |

| Zeit | Bild | Ton | Text |
|---|---|---|---|
| 2:32 | Die Kamera fährt durchs Türchen in die Stube. Takt 9: Das Kekserl streckt sich, das f'' sitzt, diesmal ohne Handbreit. | alle elf Stimmen, Takt 9–12 im Tempo (9,6 s) | *Schlaf in himm-li-scher Ruh,* |
| 2:37 | Langsam an allen elf vorbei. Das Kokosbusserl schüttelt mit dem ganzen Körper. | | *schlaf in himm-li-scher Ruh!* |
| 2:42 | *Nah* aufs Handy: „★★☆“ und „🏅 Sopran · Stille Nacht ist jetzt Silber: Ganzes Stück“. Das Kekserl jubelt ohne Ton. | der Schlussakkord klingt aus | |
| 2:43 | Die Zeichenreihe senkt sich als Girlande über den Christbaum: 🎤 ▶ weiter ⏺, darunter die Adresse. | bei „Stimme“, „Abspielen“ und „aufnehmen“ je ein Glockenton | **K:** „Also: Stimme. Abspielen. Weiter und aufnehmen. Den Rest zeigt dir die Seite.“ |
| 2:50 | Von oben kommt langsam eine Menschenhand und schwebt suchend über der Combo. Alle Kekse erstarren und ducken sich. | alles still | **KE:** „Uns nicht!“ |
| 2:53 | Die Hand nimmt einen Lebkuchen vom Teller und verschwindet. Aufatmen, Zucker rieselt. Das Schlussbild bleibt stehen. | Dreiklang c'–e'–g' | |

### 4.4 Hinweise zum Drehbuch

- Der Mikro-Check hat eine eigene Szene, weil er beim ersten Mal genau dort aufgeht, wo jemand zum ersten Mal mutig ist.
  Wer ihn im Film gesehen hat, erschrickt nicht. Der Text verspricht kein Klatschen: Wer ohne Kopfhörer übt, muss
  stattdessen still sein.
- „weiter“ gehört dazu (E-8): Wer nach dem Anhören gleich ⏺ drückt, nimmt das ganze Lied im vollen Tempo auf.
- Das Erlaubnisfenster in Szene 4 gehört dem Browser, nicht der Seite, und sieht auf jedem Handy anders aus. Es ist als
  Einziges gezeichnet, schlicht und ohne Marke.
- In Szene 5 ist genau **ein** Ton falsch, damit Sprechblase und „schwierigste Stelle“ denselben Takt nennen.
- Sterne im Zeitraffer und die Medaille sind echt: Die künstliche Stimme singt für den Film wirklich alle Schritte durch,
  den letzten im Finale. Dort singt sie in Takt 1–8 absichtlich einige der 46 Töne daneben (3 bis 9), sonst gäbe es Gold.
- Musik: nur Motive aus „Stille Nacht“, leises Klavier und gezupfte Gitarre, unter der Sprache abgesenkt; im Finale
  klingt der volle Satz mit allen elf Stimmen. Das Lied ist gemeinfrei (Gruber 1818, Mohr 1816). Aus geschützten Stücken kommt nichts vor.

## 5 Technik

### 5.1 Was ausprobiert ist

Am 2026-12-22 auf diesem Rechner getestet, außerhalb des Repos:

| Nr. | Befund | Folge |
|---|---|---|
| B-1 (Trainer hört zu) | Eine künstliche Stimme (`tests/klang.mjs`) sang Teil 1 über ein nachgebildetes Mikrofon in die echte Übungsseite. Mit einem falschen Ton: ★★☆, 10 von 11, Sprechblase „T2: einen Ganzton zu tief“, „schwierigste Stelle: Takt 2“. Fehlerfrei: ★★★, 11 von 11. | Rückmeldung und Sterne im Film sind echt; kein Eingriff in den Code der Seite nötig. |
| B-2 (Mitfilmen ruckelt) | In Echtzeit mitgeschnitten kommen nur 14 bis 25 Bilder je Sekunde, ungleichmäßig. | Nicht mitfilmen, sondern Bild für Bild rechnen. |
| B-3 (Filmuhr) | Ein Skript ersetzt im Browser die Uhr (Bildtakt, Zeitgeber, Audio-Uhr, Mikrofonblöcke) und stellt sie je Bild um 1/30 s weiter. Bei zwei falschen Tönen urteilt der Trainer in Echtzeit und mit Filmuhr gleich (9 von 11). 40 bis 210 ms je Bild in 1920 × 1080. | Ruckelfrei und wiederholbar. Der ganze Film (rund 5000 Bilder) rechnet in etwa 3 bis 17 Minuten, szenenweise parallel kürzer. |
| B-4 (Sprache) | Piper mit der deutschen Stimme „Thorsten“ läuft lokal und schneller als Echtzeit. Stimme und Trainingsdaten sind CC0. | Klingt nach Deutschland, deshalb nicht im Film (E-2). Nur Ersatz, falls Azure einmal nicht erreichbar ist. |
| B-5 (Azure) | Microsoft führt für de-AT die Stimmen „Jonas“ und „Ingrid“. Die freie Stufe (F0) enthält 500.000 Zeichen im Monat, das Drehbuch hat rund 1400. Der Schlüssel liegt (Region Schweden, `swedencentral`), beide Stimmen haben das ganze Drehbuch gesprochen: Satz für Satz gemessen 82 s, ohne die Pausen, die Azure von selbst zwischen Sätze setzt. Der Verhaltenskodex verlangt, künstliche Stimmen offenzulegen. | Kostenlos machbar. Auf der Filmseite steht „Stimmen künstlich erzeugt“. Jeder Satz wird einzeln erzeugt und auf seine Zeit gelegt; die Pausen bestimmt das Drehbuch. |
| B-6 (Film aus dem Release) | Ein mp4 aus einem GitHub-Release läuft in einem `<video>` auf einer fremden Seite: Chrome und Firefox spielen und springen. GitHub liefert es als Download aus (`application/octet-stream`, `attachment`), über eine Adresse, die nur kurz gilt. | Der Film muss nicht ins Repo. iPhone (Safari) ist dabei heikel und hier nicht prüfbar – das zeigt die Probeszene. |
| B-7 (Bildschirme) | Alle Seiten des Drehbuchs in Handygröße aufgerufen, von der Startseite bis zum Lagentrainer. Mit festem Zufall beginnt der Notenlesetrainer mit G–A–G–E. | Beschriftungen und Reihenfolge im Drehbuch stimmen mit der Seite überein. Gesungen wurde dabei nicht; das prüft Stufe 1. |

### 5.2 Aufbau

```
film/drehbuch.toml   Szenen, Texte, Zeiten – die einzige Stelle für den Wortlaut
      │
      ├─► Sprache   Azure (Jonas, Ingrid) → je Satz eine WAV, ihre Länge bestimmt die Szenenlänge
      ├─► Musik     Töne aus docs/songs/stille-nacht.json → FluidSynth; Gesang des Kekserls aus denselben Tönen
      ├─► Seite     echte Seite in Chrome mit Filmuhr und künstlichem Mikrofon → Bilder und Liste ihrer Klänge
      └─► Bühne     HTML/SVG mit Figuren, Zimmer, Finger, Sprechblasen, Untertiteln; die Seitenbilder liegen darin
                         │
                         ▼
              ffmpeg → einfuehrung.mp4 (H.264/AAC) → GitHub-Release „film“
                       → Vorschaubild → docs/film/
```

- **Ein Befehl** baut alles, `--szene 6` nur eine Szene, `--entwurf` klein und schnell zum Beurteilen.
- **Ton der Seite:** Anfangston, Einzählen, Abspielen, der Zielton im Gesangstrainer und die drei A kommen aus der Seite
  selbst. Sie werden mit ihrer Filmzeit mitgeschrieben und beim Bau gleich klingend nachgerechnet. Was man das Kekserl
  singen hört, ist genau das Signal, das der Trainer bewertet, samt dem falschen Ton.
- **Gleicher Zustand bei jedem Bau:** leerer Speicher, aber `vk.film` gesetzt (sonst stünde die Karte im Film), und feste
  Zufallszahlen, damit Noten- und Lagentrainer genau das fragen, was im Drehbuch steht.
- **Wartung:** Ändert sich die Seite, wird der Film neu gerechnet, nicht neu gedreht. Fehlt ein Knopf, den das Drehbuch
  antippt, bricht der Bau mit dem Namen der Szene ab. Damit er nicht still veraltet, bekommt der Skill `veroeffentlichen`
  neben dem Nachziehen des Handbuchs einen Satz: Ändert sich etwas, das der Film zeigt oder sagt, wird er neu gebaut.
- **Werkzeuge:** ffmpeg, Chrome, Node, Piper und FluidSynth sind da; dazu `playwright-core` wie bei
  `tools/layout-pruefen.cjs`, also außerhalb des Repos. Klänge: FluidR3 (MIT-Lizenz).
- **Stimmen (E-2):** Kipferl = „Jonas“, Kekserl = „Ingrid“, beide in natürlichem Tempo, das Kekserl um 12 % höher gestellt. Der Bau schickt nur die
  Sätze des Drehbuchs an Microsoft, sonst nichts. Der Schlüssel liegt außerhalb des Repos
  (`~/.config/vanillekipferl-film/azure.toml`), nie im Chat und nie im Protokoll. Fertige Sprachdateien werden je Satz
  gemerkt; nur ein geänderter Satz geht noch einmal hinaus. Wer den Film sieht, hat mit Microsoft nichts zu tun.
- **Der Gesang des Kekserls** ist ein künstlicher Vokal, keine Worte; der Text steht als mitlaufende Silben im Untertitel. Ob das
  charmant oder blechern klingt, zeigt die Probeszene (Abschnitt 7). Ausweg: Es „singt“ mit einem Flötenklang.
- **Ablage (E-6):** Der Film ist eine Datei im GitHub-Release mit dem festen Tag `film` (als Vorabversion markiert, damit er
  nicht als „neueste Version“ des Projekts erscheint), nicht im Repo (geschätzt 5 bis 15 MB;
  `docs/` hat heute 7,5 MB, und jede Fassung bliebe in der Git-Geschichte). Eine neue Fassung ersetzt die Datei, der Link
  bleibt. Im Repo liegen nur Drehbuch, Bühne, Werkzeug und das Vorschaubild.
- **Wenn er nicht abspielt:** Die Seite zeigt statt eines leeren Kastens „Film herunterladen“. Scheitert schon die Probeszene am
  iPhone, kommt die Ablage neu zur Entscheidung; festgelegt ist dafür nichts. Möglich wären die Datei doch unter
  `docs/film/` (einfach, bleibt aber mit jeder Fassung in der Git-Geschichte), ein eigenes kleines Repo mit GitHub Pages nur
  für den Film oder Pages über Actions (ändert, wie die ganze Seite veröffentlicht wird).
- **Versionsstempel:** `tools/stempel.py` kennt `docs/film/` noch nicht; die Seite und das Vorschaubild kommen dazu.
- **Verworfen:** YouTube (E-6); ein Film, der live im Browser läuft
  (ruckelt auf schwachen Handys, lässt sich nicht verschicken); KI-Videogeneratoren (erfinden Knöpfe, die es nicht gibt).

## 6 Wo der Film zu finden ist

- **Eigene Seite `docs/film/`:** Kopfleiste und Fußzeile wie überall, der Film mit seiner Dauer, darunter „🎤 Jetzt deine
  Stimme wählen“ (führt zu den Kacheln von „Stille Nacht“) und der Text zum Nachlesen, erzeugt aus `drehbuch.toml`. Das ist
  der Link zum Verschicken. Der Film startet erst auf Tippen und lädt vorher nur das Vorschaubild: Kipferl und Kekserl mit
  dem Titel, zu sehen mit der Probeszene.
- **Datenschutz-Text:** Er sagt heute, die Seite binde keine fremden Videos ein. Dazu kommt ein halber Satz: Der eigene Film
  liegt in den Releases desselben GitHub-Projekts und wird erst beim Antippen von dort geladen.
- **Karte auf der Startseite (E-4, E-10):** eine einzige Zeile, „**▶ Zu viele Knöpfe? Drei Tipps genügen.**“ mit „✕“ zum
  Wegtippen. Die Zeile führt zur Filmseite. Sie steht unter der Titelzeile; gibt es „weiter üben“, dann direkt darunter. Sie
  ist kein zweiter Hauptknopf und wird als Baustein in `GESTALTUNG.md` eingetragen.
  - Sie verschwindet mit „✕“ oder sobald jemand den Film bis zum Ende von Teil 1 gesehen hat, und kommt nicht wieder (gemerkt
    als `vk.film`, je Gerät und Browser). Wann Teil 1 endet, schreibt der Bau aus `drehbuch.toml` in die Filmseite.
  - „Gesehen“ heißt: Der Film hat das Ende von Teil 1 (1:49) erreicht, und davon lief mindestens die halbe Zeit wirklich.
    Wer nur nach hinten spult, hat ihn nicht gesehen (Abweichung von „bis zum Ende von Teil 1 gesehen“, 2026-12-23).
  - Sie hängt **nicht** davon ab, ob schon jemand geübt hat: Gerade die Überforderten waren schon einmal da. Deshalb auch
    nicht „Neu hier?“.
  - Solange sie steht, sieht man am Handy (390 × 844) beim ersten Besuch ohne Wischen keine Stimmen-Kachel; heute schaut die
    erste Reihe unten gerade noch herein. Das nimmt der Besitzer in Kauf (Ausnahme zu `../erledigt/layout.md`, Stufe 4).
    „weiter üben“ bleibt im ersten Bild, und ohne Karte gilt die alte Vorgabe.
- **Handbuch:** Link am Anfang von „In fünf Minuten zum ersten Üben“ – so bleibt der Film auffindbar, wenn die Karte weg ist.
  `vk.film` kommt in „Was sich die Seite merkt“ und „Alle Einstellungen“.

**Geändert am 2026-12-23 (Besitzer, nach dem Veröffentlichen):** Statt der einen Zeile steht an derselben Stelle (unter
„weiter üben“, über den Abzeichen) ein Block mit Vorschaubild samt Play-Zeichen (`docs/film/vorschau-quer.jpg`, aus
`bauen.mjs --vorschau`), Titel, einer Zeile und der Checkbox „Nicht mehr anzeigen“ statt „✕“. Er verschwindet nur noch
durch die Checkbox (ab dem nächsten Laden; `vk.film` = `aus` – das frühere `1` zählt nicht mehr), **nicht** mehr von selbst
nach Teil 1; „Gesehen“ samt `vk-film-teil1` ist entfernt. Die Inhaltsangabe nennt unter „Werkzeuge“ zusätzlich
„Einführungsfilm“ und „Hilfe“.

## 7 Stufen der Umsetzung

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Probeszene) | Szene 5 und 6 (31 s): Figuren, Stimmen, Gesang, der rote Fleck, dazu das Vorschaubild. Die Datei liegt schon im Release `film`, auf einer Probeseite `docs/film/probe.html`, auf die nichts verlinkt. Nur technisch, ohne Bühne: Mikro-Check (Szene 4), Gesangs-, Noten- und Lagentrainer (Szene 9 bis 11) laufen mit Filmuhr und künstlichem Mikrofon einmal durch | Der Besitzer hat Ja gesagt und E-5 entschieden; der Link spielt und springt auf einem iPhone, einem Android-Handy, in Chrome und Firefox; der technische Durchlauf zeigt die Bildschirme aus dem Drehbuch |
| Stufe 2 (Film) | Alle zwölf Szenen, Seite `docs/film/`, Karte auf der Startseite, Handbuch-Link, Datenschutz-Text, README. Die Probeseite und ihre Datei kommen weg | Film läuft in Chrome und Firefox und am Handy, ist ohne Ton verständlich; Seite und Startseite in hell und dunkel geprüft, `tools/layout-pruefen.cjs` meldet ohne Karte nichts Neues und mit Karte nur die tieferen Kacheln |
| Stufe 3 (Kurzclips, nur bei Bedarf) | 15 bis 20 s je Thema fürs Handbuch, etwa Schleife, Fußpedal, Mundharmonika | je Clip im passenden Kapitel eingebunden |

**Stufe 1: Stand und Abweichungen** (2026-12-23). Gebaut sind `film/` (Drehbuch, Werkzeug, Bühne), die Probeseite
`docs/film/probe.html` samt Vorschaubild und beide Fassungen als MP4 (`film/build/probe-vokal.mp4` und `probe-floete.mp4`,
1080 × 1350, je rund 10 MB). Nicht geprüft: iPhone,
Android und Firefox. Abweichungen vom Drehbuch: Nach dem Singen steht die Seite waagrecht verschoben – das Kekserl wischt sie
zurück, damit Sprechblase und roter Fleck ganz im Bild sind. Die Einzählklicks sind angehoben und werden nicht abgesenkt,
solange der Satz davor noch läuft, sonst ginge die „1“ unter. Szene 9 (für Stufe 2): Die Bildspalte folgt jetzt dem, was
die Seite zeigt.

**Umgesetzt am 2026-12-23: Stufe 2 (Film)**, online mit Karte auf der Startseite und Handbuch-Link (2ae1c38). Abweichungen: Als „gesehen“ zählt Teil 1, sobald die Stelle 1:49 erreicht ist und mindestens
die halbe Zeit davor wirklich lief (Abschnitt 6). Mit E-5 sind die Probeseite `docs/film/probe.html` und der Lauf
`--probe`, der ihre Dateien baute, entfernt; ihre beiden Dateien im Release `film` sind gelöscht.

**Auch die Spuren-Stelle (E-13)** in Szene 3 ist gebaut, dazu der fehlende Finger beim letzten „weiter ›“ im
Mikro-Check, beides am 2026-12-23. Abweichungen: Die Seite spielt durch die ganze Stelle weiter; am Ende der Szene klingt die Melodie aus, bis
in Szene 4 „weiter“ angetippt ist. Die Szene endet darum auf der ganzen Seite statt nah am Strich, und in den ersten
0,6 s von Szene 4 steht sie ein paar Zeilen weiter; beim Tipp auf „weiter“ kommt sie auf den Stand von früher zurück.
Ruhebewegungen der Figuren und der Schnee hängen an der Filmzeit und laufen nach der Stelle um 10 s versetzt.

Der Film kommt in einem Stück online: Ein erster Teil allein würde Zuckerguss ankündigen, den es noch nicht gibt.
Einen Termin gibt es nicht (E-7).

Der fertige Film ist mit rund 42 MB (42,1 MB, 175 s) deutlich größer als in Abschnitt 5.2 (Aufbau, Ablage) geschätzt
(5 bis 15 MB); er bleibt unter den 45 MB, auf die der Bau die Datenrate begrenzt. Untertitel: Ein Satz, der auch in zwei
Zeilen nicht passt, kommt in zwei Teilen nacheinander (Abschnitt 4.1: höchstens zwei Zeilen).

## 8 Entscheidungen

Entschieden am 2026-12-22 (Formulare im Chat; E-7 bis E-12 nach dem Review). E-5 und E-13 kamen am 2026-12-23 dazu, E-5 am ganzen Film.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Format) | 4:5, 9:16 oder 16:9? | **4:5 hochkant** – gut am Handy und am Rechner, Platz für Figuren und Untertitel (statt 9:16 oder 16:9). |
| E-2 (Stimme) | Wer spricht das Kipferl? | **Eine österreichische Stimme von Microsoft Azure** (statt der lokalen, bundesdeutsch klingenden Stimme „Thorsten“ oder gar keiner Sprache). Braucht ein Azure-Konto des Besitzers. Nach der Hörprobe: **natürliches Sprechtempo** (statt 12 % flotter). |
| E-3 (Drehbuch) | Passen Titel, Geschichte, Texte und Figuren? | **„Kipferl und Kekserl“** – das Kekserl ersetzt die Person „Vroni“. Geschichte und Titel bleiben; „Nachspeise“ wurde „Zuckerguss“, der Schlussgag neu, weil jetzt beide Figuren Kekse sind. Das Kipferl lacht: Im ersten Probebild „schaut es sehr traurig aus“ (Besitzer). |
| E-4 (Ort) | Knopf im Titelbereich, Karte zum Wegtippen oder nur ein Link zum Verschicken? | **Karte zum Wegtippen**, dazu die eigene Seite zum Verschicken (statt eines Knopfs in der Titelzeile; die Kacheln rutschen dafür nach unten). **Geändert am 2026-12-23 vom Besitzer:** Block mit Vorschaubild, weg nur mit „Nicht mehr anzeigen“ (Abschnitt 6). |
| E-5 (Klang des Gesangs) | Künstlicher Vokal oder Flötenklang? | **Der gesungene Vokal**, wie er im Film ist (statt Flöte; entschieden am 2026-12-23 am ganzen Film). |
| E-6 (Ablage) | Eigene Seite, YouTube oder beides? | **Nur die eigene Seite**, auch nicht zusätzlich YouTube. **Die Filmdatei liegt als Release-Artefakt auf GitHub, nicht im Repo** (Vorschlag des Besitzers). Anders als beim Baum-Video von pytree, das nur auf YouTube liegt: Dieser Film ist eine Anleitung und ändert sich mit der Seite. Auf der eigenen Seite bleibt der Link bei jeder neuen Fassung gleich, und daneben stehen keine fremden Vorschläge. Ein eingebetteter Player lüde außerdem Inhalte von Google, was der Datenschutz-Text heute nicht vorsieht. |
| E-7 (Termin) | Soll der Film noch vor dem 24. Dezember online sein? | **Kein Termin** – er entsteht in Ruhe und kommt in einem Stück (statt heuer nur Teil 1). |
| E-8 („weiter“) | Der Film lässt „weiter ▶“ aus, und wer ihm folgt, nimmt gleich das ganze Lied auf. Wie lösen? | **„Drei Tipps“ bleibt, „weiter“ kommt dazu:** gesprochen in Szene 4 und im Finale, klein in der Zeichenreihe (statt „Vier Tipps genügen“ oder einer Änderung an der Übungsseite). |
| E-9 (Mikrofontext) | Was sagt der Film zum Mikro-Check? | **Er nennt die Erlaubnisfrage und die vier Schritte,** im Bild wird mit Kopfhörern geklatscht (statt eines kürzeren Texts oder des Wegs ohne Kopfhörer). |
| E-10 (Karte) | Wohin mit der Karte, was steht darauf, wann verschwindet sie? | **Oben, eine Zeile: „▶ Zu viele Knöpfe? Drei Tipps genügen.“ Weg mit ✕ oder sobald Teil 1 gesehen ist** (statt unter der Inhaltsangabe, nur als Link in der Titelzeile, „Neu hier?“ oder nur mit ✕). **Geändert am 2026-12-23 vom Besitzer:** Block mit Vorschaubild, weg nur mit „Nicht mehr anzeigen“ (Abschnitt 6). |
| E-11 (Medaille) | Silber oder Gold im Finale? | **Silber** – passt zu „Zwei Sterne reichen schon“ (statt Gold). |
| E-12 (Combo) | Wer spielt im Finale? | **Alle elf Stimmen des Stücks,** zu sehen und zu hören (statt nur Gitarre, E-Bass, Klavier und Schüttel-Ei). |
| E-13 (Spuren) | Wo kommt „♫ Spuren“ vor – „das ist auch im Anfang wichtig“ (Besitzer, 2026-12-23)? | **Nach dem Abspielen, noch in Tipp 2 (Szene 3), rund 10 s:** Das Kekserl fragt, was davon es singt; unter ♫ Spuren kommen Klavier und E-Bass weg, übrig bleibt die eigene Stimme. Kein vierter Tipp, kein Zeichen in der Reihe (statt nach dem Aufnehmen: Dort klingt ohne Kopfhörer nichts mit). Der Film wird 2:55 lang. |
