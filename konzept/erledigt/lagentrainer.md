# Konzept: Lagentrainer – die Töne am Griffbrett

Stand: 2026-12-22 · Status: **umgesetzt** (Stufe 1–7, TD-35 bis TD-38, TD-42, TD-44, TD-51, 2026-12-22) · betrifft `docs/lagen/` (neu), `docs/js/` (neues Modul), `docs/index.html`,
`docs/handbuch/`, `tests/`, `tools/` (Stempel, Layout-Prüfung), `README.md`

## 1 Ziel

Wer Gitarre spielt, weiß danach in jeder Lage ohne Nachrechnen, **wo welcher Ton liegt** – zuerst in der 0., 2., 5.
und 7. Lage, dann in den übrigen. Geübt wird am Bildschirm, ohne Instrument, in Runden von ein bis zwei Minuten:

- **„Wo ist überall ein A?“** – die Lage ist als Griffbrett-Ausschnitt zu sehen, du tippst alle Stellen an.
- **„Welcher Ton ist das?“** – eine Stelle ist markiert („VII. Lage · 3. Saite · Bund 10“), du wählst den Tonnamen.

Punkte, Sterne und eine Landkarte des Griffbretts zeigen, was schon sitzt und was nicht, und der Trainer fragt das
Unsichere öfter.

Der Trainer steht für sich: Er lehrt Lage × Saite × Bund → Ton und zurück, unabhängig von einem Stück. Wie ein Stück
seine Lagen und Finger schreibt (Canon in D: `geschuetzte-stuecke.md`, E-8), bleibt Sache des Stücks.

Nicht Ziel:

- **Andere Stimmungen und Instrumente.** Die Gitarre in Normalstimmung E–A–D–G–H–e (`besetzung.toml`,
  `instrument.gitarre`); in Stufe 5 dazu E-Bass und Ukulele in der Stimmung aus `besetzung.toml` (Abschnitt 6a).
  Keine anderen Stimmungen (Drop D, Fünfsaiter-Bass, Bariton-Ukulele).
- **Fingersatz.** Der Trainer fragt Saite und Bund, nie den Finger.
- **Akkorde, Tonleitern, Intervalle.** Nur einzelne Töne.
- **Konten, Bestenliste über Geräte.** Der Stand liegt wie überall auf der Seite am Gerät.

## 2 Begriffe und Musik

- **Saiten** zählen wie in den Noten: 1 = hohes e, 6 = tiefes E. Leere Saiten als MIDI-Töne 64, 59, 55, 50, 45, 40
  (aus `besetzung.toml`).
- **Lage n** (n = 1 … 12): die vier Bünde n bis n + 3. **Bünde zählen immer vom Sattel** (E-1): Die 7. Lage sind
  die Bünde 7–10; „VII. Lage · 3. Saite · Bund 10“ ist die G-Saite am Bund 10 = **F**.
- **0. Lage**: die leeren Saiten und die Bünde 1–4 (E-2). Die 1. Lage sind dieselben Bünde ohne leere Saiten.
- In jeder Lage kommen alle zwölf Töne mindestens einmal vor; die Stammtöne ein- bis dreimal. Beispiel 2. Lage: A
  liegt dreimal (6. Saite Bund 5, 3. Saite Bund 2, 1. Saite Bund 5).
- **Tonnamen deutsch**: C D E F G A H, B ist das erniedrigte H. Die Oktave spielt keine Rolle – jedes A ist „A“.
- **Vorzeichen**: ein Knopf je Ton mit beiden Namen („Fis / Ges“), gefragt wird im Wechsel mit einem der beiden
  (E-3); die Rückmeldung zeigt „Fis = Ges“. Die übrige Seite bleibt bei Kreuz und B.
- **Stellen**: Bund 0 bis 15 sind 96 Stellen, 59 davon tragen einen Stammton (0. Lage 18 von 30, 2. Lage 15 von 24,
  5. Lage 16 von 24, 7. Lage 17 von 24).

## 3 Die Seite

Eigene Seite `docs/lagen/` neben dem Gesangstrainer, von der Startseite über einen Block „🎸 Lagentrainer“ erreichbar.
Aufbau wie der Gesangstrainer: Kopfleiste, Einstellungen eingeklappt mit ihrer Wahl in einer Zeile, darunter die
Aufgabe. Am Handy hochkant steht alles ohne Scrollen im Bild.

### 3.1 Griffbrett

- Waagrechter Ausschnitt: sechs Saiten, die vier Bünde der Lage (0. Lage: Sattel, leere Saiten als Kreise links
  davon, Bünde 1–4). Ausrichtung wie die Tabulatur: hohes e oben, tiefes E unten, Sattel links (E-9).
- Über dem Ausschnitt die Lage römisch: „**V. Lage** · Bund 5–8“. Unter jedem Bund seine Nummer vom Sattel
  (5, 6, 7, 8); die Saiten sind links mit Nummer und Name beschriftet („3 · G“).
- Jede Stelle (Saite × Bund) ist eine Tippfläche von mindestens 44px. Punkteinlagen (Bund 3, 5, 7, 9, 12, 15) sind als
  blasse Punkte eingezeichnet, damit der Ausschnitt wie das eigene Griffbrett aussieht.
- Gezeichnet als SVG mit den Farben aus `GESTALTUNG.md` (hell und dunkel); Rückmeldung in den vorhandenen
  Rückmeldefarben, immer mit Symbol (✓, ✗), nie nur über Farbe.

### 3.2 Aufgabe „Wo ist überall …?“ (Finden)

1. Frage: „Wo ist überall ein **A**?“ Dazu die Zahl der Stellen als leere Kästchen („○ ○ ○“), damit klar ist, wann
   man fertig ist (E-10); sie füllen sich beim Finden.
2. Tippen: Richtige Stelle wird grün mit ✓ und dem Tonnamen, der Ton erklingt (`synth.js`, Zupfklang). Falsche
   Stelle wird rot mit ✗ und zeigt, welcher Ton dort wirklich liegt – der Fehler lehrt gleich etwas.
3. Sind alle gefunden, geht es nach kurzer Pause von selbst weiter. „Zeig’s mir“ löst auf (zählt als nicht gewusst).

### 3.3 Aufgabe „Welcher Ton ist das?“ (Benennen)

1. Eine Stelle ist markiert, darüber als Text: „VII. Lage · 3. Saite · Bund 10“; eine leere Saite heißt „0. Lage · 5. Saite · leer“.
2. Antwort über Knöpfe: sieben Stammtöne (C D E F G A H), mit Vorzeichen zwölf. Vorgabe ist der **Notenkreis** (E-30, E-31): die zwölf
   Töne chromatisch wie eine Uhr, C oben, im Uhrzeigersinn Halbton für Halbton (C, Cis/Des, D, Dis/Es, E, F, Fis/Ges, G, Gis/As, A, B/Ais, H);
   mit Stammtönen bleiben die Plätze der Töne mit Vorzeichen leer, damit E–F und H–C als Nachbarn zu sehen sind. Doppelnamen in zwei Zeilen,
   Knöpfe mindestens 44 px, die Rückmeldung steht in der Mitte des Kreises. Die bisherigen Klaviertasten (eine Reihe, mit zwölf Tönen zwei Reihen)
   bleiben in den Einstellungen wählbar. Am Rechner auch über die Tasten C D E F G A H.
3. Richtig: Stelle grün, Ton erklingt, weiter. Falsch: die richtige Antwort erscheint an der Stelle, der gewählte
   Knopf wird rot; weiter mit Tippen.

### 3.4 Einstellungen

| Einstellung | Auswahl | Vorgabe |
|---|---|---|
| Lage | 0. · 2. · 5. · 7. groß nebeneinander; „weitere Lagen“ klappt 1., 3., 4., 6., 8.–12. auf; „gemischt“ (alle, in denen schon ein Stern erreicht ist) | 0. Lage |
| Aufgabe | Finden · Benennen · beides gemischt | beides gemischt |
| Töne | Stammtöne · alle zwölf | Stammtöne |
| Antworten (E-31) | Kreis · Tasten – die Antwortknöpfe bei „Benennen“, für alle Instrumente gleich | Kreis |
| Klang | an · aus | an |

Alle Lagen sind von Anfang an wählbar, nichts ist gesperrt (E-5). Die 12. Lage reicht bis Bund 15 (E-11).

## 4 Runden, Punkte, Sterne

Startwerte; sie werden beim Ausprobieren nachgestellt.

- **Runde**: 10 Fragen in einer Lage. Am Ende: Punkte, Sterne, „das saß“, „das noch nicht“ (die Töne mit Fehlern,
  mit ihren Stellen am Griffbrett), Knöpfe „Noch einmal“ und „Nächste Lage“.
- **Punkte je Frage** (höchstens 15): 10 für eine Antwort ohne Fehler; je Fehltipp 4 weniger (nie unter 0);
  aufgelöst = 0. Dazu bis zu 5 Punkte fürs Tempo: Benennen unter 2 s volle 5, bis 6 s linear auf 0; Finden
  dieselbe Rechnung je gesuchter Stelle (Schnitt über die Stellen).
- **Was bei „Finden“ gezählt wird**: Die Zeit einer Stelle läuft ab der Frage bzw. ab dem letzten richtigen Tipp. Ein
  Fehltipp zählt bei der angetippten Stelle als falsch (dort wurde der Ton verwechselt); die gesuchten Stellen zählen
  als richtig, sobald sie gefunden sind, bei „Zeig’s mir“ als falsch.
- **Zeit**: Ist die Seite nicht sichtbar (anderer Tab, Bildschirm aus), steht die Uhr.
- **Zeitbonus-Balken** (E-29): Während einer Frage („Benennen“ und „Finden“, nicht in der Blitzrunde) steht unter der Leiste ein kleiner Balken
  „Zeitbonus“: voll bis `REGELN.tempoVoll` (2 s), dann linear kürzer, leer bei `REGELN.tempoNull` (6 s) – genau die Kurve von `tempoPunkte()`. **Kein
  Zeitlimit:** die Frage läuft weiter, nur der Balken ist leer. Bei „Finden“ beginnt er nach jeder gefundenen Stelle neu (Zeit je Stelle). Er steht, wenn
  die Uhr steht, und nach der Antwort (leer bei falscher „Benennen“-Antwort und nach „Zeig’s mir“: dort gibt es kein Tempo; bei „Finden“ mit mehreren Stellen das
  Mittel der Anteile aller Stellen – wie es `punkteFrage` für die Punkte rechnet, `G.tempoAnteilFrage`).
- **Aufschlüsselung am Ende** (E-29): Unter den Punkten „Antworten 100 von 100 · Tempo 25 von 50“ (zusammen genau die Punkte; die Rundung steckt im
  Tempo-Anteil), dazu die Regel in einer Zeile („Tempo: voll unter 2 s, ab 6 s keine“) mit Link ins Handbuch (`#runde`). Keine Meldung je Antwort.
- **Keine Frage doppelt** (E-32): In einer Runde kommt keine **identische** Frage zweimal – Benennen dieselbe Stelle (bei „gemischt“ samt Lage), Finden derselbe Ton
  in derselben Lage (Fis und Ges sind dieselbe Frage); derselbe Ton an einer anderen Stelle oder als andere Aufgabe ist erlaubt, und „nicht direkt
  hintereinander derselbe Ton“ bleibt. Reicht der Vorrat nicht (Finden mit sieben Stammtönen bei zehn Fragen, lange Blitzrunden), kommt jede Frage erst einmal,
  dann ein zweites Mal – die am seltensten gefragten zuerst, nie direkt hintereinander, **nie öfter als zweimal** in der Runde mit zehn Fragen; die
  Gewichte nach Stand gelten innerhalb der noch erlaubten Auswahl. Die Blitzrunde folgt derselben Regel (erst alle einmal, dann alle zweimal, erst danach eine
  dritte Runde durch den Vorrat) und wird dafür nicht kürzer. Jede Wahl aus Instrument, Lage, Tonvorrat und Aufgabe hat mindestens sechs verschiedene Fragen (Finden mit
  Stammtönen am E-Bass in einigen Lagen; sonst mehr), zehn Fragen gehen also mit höchstens zwei je Frage.
- **Serie**: Ab der dritten fehlerfreien Antwort in Folge zeigt die Runde „3 in Folge“, „4 in Folge“ …; ein Fehler
  setzt sie zurück. Sie gibt keine Punkte, nur Ansporn (und die längste Serie steht im Ergebnis).
- **Sterne je Runde** nach dem Anteil fehlerfrei beantworteter Fragen, mit derselben Regel wie im Lernpfad (`sterne`
  in `bewertung.js`: ab 60 % ★, ab 80 % ★★, ab 95 % ★★★ – bei 10 Fragen
  heißt ★★★ fehlerfrei, E-12). Gemerkt wird je Lage, Aufgabe und Tonvorrat das beste
  Ergebnis.
- **Stand je Stelle** aus ihren letzten drei Antworten: **sitzt** = alle drei richtig, im Schnitt unter 3 s;
  **geht** = die letzten zwei richtig, oder die erste und bisher einzige Antwort richtig (E-19); **unsicher** = alles andere; **neu** = noch nie gefragt.
- **Auswahl der Fragen**: Gewicht je Stelle: neu 3, unsicher 4, geht 2, sitzt 1. „Benennen“ zieht eine Stelle nach
  Gewicht; „Finden“ zieht einen Ton, sein Gewicht ist das höchste seiner Stellen in der Lage. Nie zweimal
  hintereinander dieselbe Stelle bzw. derselbe Ton. So kommt das Unsichere von selbst öfter.

## 5 Anreize über die Runde hinaus

- **Landkarte**: Unter „Mein Griffbrett“ das ganze Griffbrett von Bund 0 bis 15, jede Stelle gefärbt nach Stand:
  noch nie gefragt (leer) · unsicher · geht · sitzt (Stand wie in Abschnitt 4), dazu eine Legende. Die Karte ist nur
  zum Ansehen und passt am Handy ganz ins Bild (E-6); Einzelheiten stehen bei den Lagen-Kacheln. Darüber eine Zeile,
  gezählt **je Tonvorrat** (E-4): mit Stammtönen „47 von 59 Stellen sitzen“, mit allen Tönen „von 96“; Stellen
  außerhalb des Tonvorrats bleiben blass. Die Karte ganz zu füllen heißt, das Griffbrett zu können.
- **Lagen-Übersicht**: Die Lagen als Kacheln mit ihren Sternen (bis zu 3 je Aufgabe); die vier Fokus-Lagen zuerst
  und größer.
- **Blitzrunde**: 60 Sekunden, so viele Benennen-Fragen wie möglich in einer Lage; ein Fehler kostet 3 Sekunden.
  Eigener Bestwert je Lage und Tonvorrat („Bestwert: 23“).
- **Abzeichen** – nur Meilensteine (E-7), jedes mit Datum, zu sehen bei der Lagen-Übersicht: „0. Lage sitzt“ (alle
  Stellen der Lage im gewählten Tonvorrat sitzen); „Vier Lagen“ (0., 2., 5., 7. sitzen); „Mit Vorzeichen“ (eine Lage
  mit allen zwölf Tönen auf ★★★); „Ganzes Griffbrett“ (alle 96 Stellen sitzen). Die einzelnen Lagen zeigen ihre
  Sterne.

Bewusst nicht: Ranglisten, Leben, Zeitdruck in der normalen Runde, gesperrte Lagen (E-5), Zähler „Tage in Folge“ (E-8).

## 5a Merkhilfe je Lage

Ein aufklappbarer Kasten „💡 Merkhilfe“ unter der Lagenwahl und am Rundenende (E-16, E-17). Während einer Frage ist
er zu und nicht erreichbar – er verrät Töne. Inhalt: was in **dieser** Lage hilft, darunter die Regeln, die in
**jeder** Lage gelten. Alle Töne sind gegen die Stimmung aus `besetzung.toml` nachgerechnet; die Logik liefert sie
(kein von Hand getippter Tonname im Seitentext), damit Merkhilfe und Fragen nie auseinanderlaufen.

**In jeder Lage** (für die Gitarre):

- **Oktave:** zwei Saiten dünner, zwei Bünde weiter – von der D- und G-Saite aus drei Bünde (die H-Saite ist einen
  Halbton „verschoben“). Passt immer in den Ausschnitt einer Lage: Wer ein A gefunden hat, findet so das nächste.
- **1. und 6. Saite heißen gleich** – an jedem Bund derselbe Ton.
- **Halbtöne:** Nur E–F und H–C liegen einen Bund auseinander, alle anderen benachbarten Stammtöne zwei.

**In dieser Lage** – Wortlaut für die Fokus-Lagen:

| Lage | Text |
|---|---|
| 0. Lage | Leere Saiten (6. → 1.): E · A · D · G · H · E – „Eine Alte Dame Geht Heute Einkaufen“. |
| II. Lage | Bund 2 = ein Ganzton über der leeren Saite: Fis · H · E · A · Cis · Fis. Bund 5 = die nächste leere Saite: A · D · G · C · E · A. Auf der G-Saite liegt das H schon auf Bund 4 (E-23). |
| V. Lage | Bund 5 = die nächste leere Saite: A · D · G · C · E · A (6. → 1. Saite). Auf der G-Saite liegt das H schon auf Bund 4 – außerhalb der Lage. |
| VII. Lage | Bund 7: H · E · A · D · Fis · H. Bund 10: D · G · C · F · A · D. |

Die übrigen Lagen (mit Stufe 3) bekommen ihren Anker nach einer Regel: Liegt ein Bund mit lauter Stammtönen in der Lage
(Bund 0, 5, 10 oder 12), ist er der Anker, sonst der Bund mit den meisten Stammtönen (I. Lage Bund 3: G · C · F · B · D · G;
VI. Lage Bund 7). Die XII. Lage sagt dazu: „wie die 0. Lage, eine Oktave höher – Bund 12 = leere Saite“.

**Beschriftetes Griffbrett** (E-33, Stufe 7): Unter Regeln und Anker zeigt der Kasten das Griffbrett genau der Bünde dieser Lage (in der 0. Lage mit den leeren Saiten)
mit Saitenzahl und Stimmung des gewählten Instruments, an jeder Stelle der Tonname – alle zwölf Töne, die Stammtöne kräftig, die Töne mit Vorzeichen blass und mit
dem Namen, den die Seite sonst zuerst zeigt (Kreuz und B), dazu eine Zeile mit den zweiten Namen. Gezeichnet mit derselben Funktion wie das Spielbrett (`docs/lagen/brett.js`);
es steht nur im Kasten, der während einer Frage nicht erreichbar ist (E-17) – so verrät es nie die Lösung. Bei „gemischt“ gibt es kein Brett.

Für E-Bass und Ukulele (mit Stufe 5) gelten eigene Regeln, aus ihrer Stimmung gerechnet: Beim Bass liegen alle Saiten
fünf Bünde auseinander (Bund 5 = nächste leere Saite, ohne Ausnahme); bei der Ukulele ist zwischen C- und E-Saite
Bund 4 die Ausnahme. Die Oktav-Regel und „1. und 6. Saite“ entfallen dort, wo sie nicht stimmen.

## 6 Technik

- **Logik ohne Browser** in einem neuen Modul `docs/js/griffbrett.js`: Ton einer Stelle, Stellen einer Lage, Stellen
  eines Tons in einer Lage, Tonnamen deutsch, Frage ziehen nach Gewicht (Zufall als Parameter, damit prüfbar),
  Punkte, Sterne, Stand je Stelle, Abzeichen. Tests `tests/lagen.test.mjs`.
  Die Sternregel kommt als eigene kleine Funktion mit denselben Grenzen – ein Import aus `bewertung.js` zöge
  Erkennung und Übungslogik mit.
- **Seite** `docs/lagen/index.html`, `lagen.css`, `lagen.js` (Zeichnen, Tippen, Ablauf); Kopfleiste, Thema und Klang
  aus den vorhandenen Modulen (`kopf.css`, `thema.js`, `synth.js`).
- **Stand** in `localStorage` unter **einem** Schlüssel `vk.lagen` mit Versionsnummer (`{v: 1, …}`): je Stelle die
  letzten drei Antworten (richtig, Zeit), Bestwerte, Abzeichen. Lesen und Schreiben über Funktionen, die den
  Speicher als Parameter bekommen (wie `kurs.js`, so ohne Browser prüfbar); ist der Speicher gesperrt, läuft die
  Runde und der Stand gilt bis zum Neuladen. Spätere Stufen erweitern das Format, ohne den Stand zu verlieren.
  „Stand zurücksetzen“ in den Einstellungen mit Rückfrage im Seitentext (zweiter Knopf „Wirklich löschen“), kein
  Browser-Dialog.
- **Prüflisten erweitern**, damit die neue Seite erfasst wird: `tools/stempel.py` (`lagen/*`), `tests/kopf.test.mjs`
  (Seitenliste, „?“ zum Handbuch-Kapitel), `tests/kontrast.test.mjs` (`lagen.css`, Sterne), `tools/layout-pruefen.cjs`
  (Seite und Kapitel: ohne Scrollen, 44px). Der Block auf der Startseite bekommt eine eigene Klasse, nicht
  `gesangstrainer` (`tests/startseite.test.mjs` erwartet genau einen solchen).
- **Stufe 7:** Das Zeichnen des Griffbretts liegt in `docs/lagen/brett.js` (Spielbrett und Merkhilfe), die Plätze im Kreis rechnet `kreisPlatz` in `griffbrett.js`,
  der Balken folgt `tempoAnteil`, die Aufschlüsselung `punkteAufgeteilt` / `rundeAuswerten`, die Auswahl ohne Doppelte `neueFrage({ schon })`. `vk.lagen` bekommt das Feld
  `antworten` („kreis“ | „tasten“); Stände ohne das Feld lesen sich als Kreis, Unbekanntes wird still ersetzt. Tests `tests/lagen-kreis.test.mjs`.
- Kein Mikrofon, kein Fußpedal, keine Liederliste – die Seite steht für sich.
- **Stand je Instrument** schon ab Stufe 2: In `vk.lagen` liegt der Stand unter dem Instrument (`gitarre`), damit
  Stufe 5 nichts umbauen muss.

## 6a E-Bass und Ukulele (Stufe 5)

- **Stimmungen** aus `besetzung.toml`: E-Bass `e-bass` (G–D–A–E, MIDI 43, 38, 33, 28), Ukulele `uke-high`
  (A–E–C–g) und `uke-low` (A–E–C–G). Das Modul `griffbrett.js` bekommt die Stimmung als Parameter statt der festen
  Gitarrensaiten; Bund 0–15 und Lagen 0–12 gelten für alle drei.
- **Musikalisch:** Der E-Bass hat an jeder Stelle denselben Ton wie die vier tiefen Gitarrensaiten (eine Oktave
  tiefer). Hohes g und low G haben an jeder Stelle denselben Ton; nur die 4. Saite klingt eine Oktave anders.
- **Eine Ukulele** (E-14): ein Instrument „Ukulele“, Stand gemeinsam; „hohes g / low G“ ist eine Einstellung, die
  nur Klang und Beschriftung der 4. Saite ändert („4 · g“ bzw. „4 · G“).
- **Griffbrett** mit vier Saiten, Ausrichtung wie die Tabulatur (E-9): 1. Saite oben – beim Bass G, bei der
  Ukulele A. Die Tippflächen dürfen höher werden.
- **Zugang** (E-13): eine Seite für alle; der Block „🎸 Lagentrainer“ auf der Startseite bekommt je Instrument einen
  Knopf (Gitarre · E-Bass · Ukulele), die Seite öffnet mit diesem Instrument; in den Einstellungen ist das Instrument
  ebenfalls wählbar und steht in der Zeile („E-Bass · V. Lage · beides …“).
- **Stand, Sterne, Bestwerte, Abzeichen** je Instrument; die Zahlen auf Karte und Abzeichen nach Saitenzahl
  (Bund 0–15: Gitarre 96 Stellen, E-Bass und Ukulele je 64). Fokus-Lagen 0, 2, 5, 7 für alle.
- **Klang** in der Lage des Instruments (`synth.js`); der E-Bass klingt eine Oktave unter der Gitarre.

## 7 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Fragen) | Seite mit Griffbrett, beide Aufgaben, Lagen 0, 2, 5, 7, Stammtöne, Runde mit 10 Fragen, Punkte und Sterne am Ende (nicht gemerkt), Klang, Block auf der Startseite, kurzes Handbuch-Kapitel `docs/handbuch/lagen.html` (das „?“ der Kopfleiste zeigt dorthin). | Alle Tests und die Layout-Prüfung laufen mit der neuen Seite in ihren Listen (jede Stelle der vier Lagen hat den richtigen Ton, Beispiel „VII · 3. Saite · Bund 10 = F“), Stempel gesetzt; eine Runde am Handy hochkant und am Rechner in hell und dunkel durchgespielt, ohne Scrollen. |
| Stufe 2 (Stand und Landkarte) | Stand je Stelle gemerkt, Fragen nach Gewicht, Sterne je Lage und Aufgabe, Lagen-Übersicht, „Mein Griffbrett“, Zurücksetzen. | Nach zwei Runden mit absichtlichen Fehlern auf einem Ton kommt dieser Ton nachweislich öfter (Test mit festem Zufall); Karte und Sterne überleben das Neuladen. |
| Stufe 3 (Alle Töne, alle Lagen) | Vorzeichen mit Doppelnamen, Lagen 1, 3, 4, 6, 8–12, „gemischt“. | Tests: jede Stelle Bund 0–15 mit beiden Namen; „Wo ist ein Ges?“ und „Wo ist ein Fis?“ verlangen dieselben Stellen. |
| Stufe 4 (Blitzrunde und Abzeichen) | Blitzrunde mit Bestwert, Abzeichen. | Tests für die Abzeichen (je Tonvorrat); Blitzrunde am Handy gespielt. |
| Stufe 6 (Merkhilfen) – kommt gleich nach Stufe 2 (E-18) | Aufklappbare Merkhilfe vor und nach der Runde, Regeln für jede Lage und Text für die Lagen 0, 2, 5, 7 (Abschnitt 5a); Stufe 3 und 5 führen sie für ihre Lagen und Instrumente mit. | Tests: jeder Tonname der Merkhilfe stimmt mit der Stelle am Griffbrett überein, die Oktav-Regel trifft in jeder Lage 0–12 nur Stellen mit demselben Ton; während einer Frage ist die Merkhilfe nicht erreichbar; hell und dunkel, Handy hochkant ohne Scrollen (zugeklappt). |
| Stufe 5 (E-Bass und Ukulele) | Stimmung als Parameter, Griffbrett mit vier Saiten, Instrument in den Einstellungen, Knöpfe je Instrument auf der Startseite, Stand je Instrument, hohes g / low G (Abschnitt 6a). | Tests: jede Stelle Bund 0–15 für E-Bass und beide Ukulelen gegen `besetzung.toml`; hohes g und low G verlangen dieselben Stellen; ein Gitarrenstand aus Stufe 2–4 bleibt erhalten; Seite mit vier Saiten am Handy hochkant in hell und dunkel ohne Scrollen. |

| Stufe 7 (Tempo-Balken und Notenkreis) – Nachtrag nach der Rückmeldung des Besitzers | Zeitbonus-Balken, Aufschlüsselung der Punkte am Ende (E-29), Antwortknöpfe im Notenkreis als Vorgabe, Tasten wählbar (E-30, E-31), keine Frage doppelt (E-32), beschriftetes Brett in der Merkhilfe (E-33). | Tests: Balken und `tempoPunkte` stimmen überein, Antworten + Tempo = Punkte (auch mit krummen Zeiten), alle Kombinationen aus Instrument, Lage, Tonvorrat und Aufgabe ohne identische Frage; Layout-Prüfung der Seite Lagen in 390×844, 375×667 und 844×390 ohne Befund; Kreis mit 7 und 12 Tönen. |

Jede Stufe führt das Handbuch-Kapitel und den Abschnitt im README mit.

Spätere Ideen, keine Stufen dieses Konzepts (jede bräuchte eine eigene Entscheidungsrunde): **vom Notenbild** – eine
Note im Violinschlüssel der Gitarre, du tippst die Stelle in der Lage; **mit der Gitarre** – „Spiel ein A in der
V. Lage“, das Mikrofon hört die Tonhöhe (`erkennung.js`), kann aber nur die Oktave unterscheiden, nicht die Saite.

## 8 Entscheidungen

Entschieden am 2026-12-21 (Formular im Chat, drei Runden, nach der Zweitmeinung des Agenten `konzept-pruefer`; E-13
bis E-15 in einer vierten Runde während Stufe 1, E-16 bis E-28 in weiteren Runden während Stufe 2, 6, 3, 4 und 5; E-29 bis E-33 am 2026-12-22 nach der Rückmeldung des Besitzers zu Stufe 7). Offen ist nichts mehr.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Bundzählung) | „7. Lage, 4. Bund“: der vierte Bund der Lage oder vom Sattel gezählt? | **Vom Sattel gezählt.** Der Trainer nennt immer die echte Bundnummer („VII. Lage · 3. Saite · Bund 10“); die Lage sagt nur, welcher Ausschnitt gezeigt wird. Statt Bünde 1–4 je Lage. |
| E-2 (0. Lage) | Was ist die 0. Lage? | **Leere Saiten und Bünde 1–4**; die 1. Lage sind dieselben Bünde ohne leere Saiten. Statt leere Saiten + Bund 1–3. |
| E-3 (Namen mit Vorzeichen) | Nur Kreuz und B wie sonst auf der Seite, oder beide Namen? | **Beide Namen im Wechsel**, ein Knopf „Fis / Ges“. Statt nur Cis, Dis, Fis, Gis, B. |
| E-4 (Karte und Tonvorrat) | Zählen Karte, „Lage sitzt“ und Abzeichen je Tonvorrat oder immer alle Stellen? | **Je Tonvorrat** („47 von 59“ mit Stammtönen, „von 96“ mit allen); die übrigen Stellen bleiben blass. |
| E-5 (Freischalten) | Alle Lagen frei wählbar oder nacheinander freischalten? | **Alles frei wählbar**; die vier Fokus-Lagen stehen zuerst und größer. |
| E-6 (Karte am Handy) | Karte antippbar (dann seitlich scrollen) oder nur zum Ansehen? | **Nur ansehen**, ganz im Bild. |
| E-7 (Abzeichen) | Abzeichen je Lage oder nur Meilensteine? | **Nur Meilensteine**: „0. Lage sitzt“, „Vier Lagen“, „Mit Vorzeichen“, „Ganzes Griffbrett“. |
| E-8 (Tage in Folge) | Tageszähler ja oder nein? | **Nein.** Kein Zähler. |
| E-9 (Ausrichtung) | Griffbrett wie die Tabulatur oder wie beim Hinunterschauen? | **Wie die Tabulatur**: hohes e oben, Sattel links. Nicht umschaltbar. |
| E-10 (Zahl der Stellen) | Zeigt „Wo ist überall ein A?“ die Zahl der gesuchten Stellen? | **Ja, als Kästchen.** Statt Knopf „Fertig“. |
| E-11 (Höchste Lage) | Bis zur 9. Lage (Bund 12) oder höher? | **Bis zur 12. Lage** (Bund 15). |
| E-12 (Drei Sterne) | ★★★ nur mit 10 von 10? | **Ja, drei Sterne = fehlerfrei**, gleiche Regel wie im Lernpfad. |
| E-13 (Zugang Bass und Ukulele) | Wie kommt man zum Lagentrainer für E-Bass und Ukulele? | **Knöpfe je Instrument** im Block auf der Startseite (Gitarre · E-Bass · Ukulele), eine Seite für alle, Instrument auch in den Einstellungen. Statt nur über die Einstellungen. |
| E-14 (Ukulele hohes g / low G) | Eine Ukulele oder zwei getrennte? | **Eine Ukulele, Stand gemeinsam**; hohes g / low G nur für Klang und Beschriftung. Statt zwei Instrumente mit eigenem Stand. |
| E-15 (Reihenfolge) | Wann kommen E-Bass und Ukulele? | **Als Stufe 5 am Ende**, nach der fertigen Gitarre. Statt gleich nach Stufe 1. |
| E-16 (Merkhilfe: Inhalt) | Was zeigt die aufklappbare Merkhilfe je Lage? | **Regeln für jede Lage und Anker dieser Lage** (Abschnitt 5a), Wortlaut wie vorgelegt, mit „Eine Alte Dame Geht Heute Einkaufen“. Statt nur Regeln oder nur Anker. |
| E-17 (Merkhilfe: wann) | Wann darf man die Merkhilfe aufklappen? | **Vor und nach der Runde**, während einer Frage zu. Statt jederzeit (mit oder ohne Folgen für die Sterne). |
| E-18 (Merkhilfe: Reihenfolge) | Wann kommt die Merkhilfe? | **Gleich nach Stufe 2**, als Stufe 6 (Merkhilfen); Stufe 3 und 5 führen sie mit. Statt am Ende. |
| E-19 (Erste Antwort) | Wörtlich wäre eine Stelle mit erst einer richtigen Antwort „unsicher“ und käme so oft wie eine falsche. Wie zählt sie? | **Eine richtige Antwort = „geht“** (Gewicht 2), damit Unsicheres wirklich öfter kommt. Statt wörtlich „unsicher“ oder eines eigenen Zustands. *(Präzisiert die Regel in Abschnitt 4.)* |
| E-20 (Zeichen für „geht“) | „geht“ auf der Karte nur als kleinere orange Scheibe – auch ein Zeichen? | **Ja, „~“** in der Scheibe und in der Legende; jeder Zustand ist so auch ohne Farbe erkennbar. |
| E-21 (Knöpfe Lagen und Griffbrett) | Wo sitzen „Lagen“ und „Griffbrett“? | **Rechts oben im Übungsfeld**, neben Frage und Punkten; „← Üben“ führt zurück. Statt nur zwischen den Runden. |
| E-22 (Vor der Runde) | Die Runde beginnt sofort; wie sieht „vor der Runde“ aus (E-17)? | **Startbild mit „Runde starten“**: beim Öffnen und nach jedem Lagenwechsel das Griffbrett der Lage, „💡 Merkhilfe“ (zu) und ein großer Knopf „Runde starten“. Statt Merkhilfe nur am Rundenende oder in der Lagen-Übersicht. |
| E-23 (Merkhilfe II. Lage) | Auch in der II. Lage „Auf der G-Saite liegt das H schon auf Bund 4.“? | **Ja, ergänzen**, weil „Bund 5 = die nächste leere Saite“ auf der G-Saite sonst falsch wirkt. |
| E-24 (Nächste Lage) | In welcher Reihenfolge geht „Nächste Lage ▶“, jetzt wo alle Lagen da sind? | **Erst die Fokus-Lagen 0 → 2 → 5 → 7, dann I., III., IV., VI., VIII.–XII.**, danach wieder die 0. Lage. Statt der Nummer nach oder nur der Fokus-Lagen im Kreis. |
| E-25 (Kleine Kacheln) | Zeigen die Kacheln der weiteren Lagen „n von m sitzen“? | **Nein, so lassen**: römische Zahl, meiste Sterne, Farbbalken; die Zahl steht nur bei den vier großen. Statt „5/24“ unter dem Balken. |
| E-26 (Blitz-Stand) | Fließen die Antworten der Blitzrunde in den Stand je Stelle (und damit in Karte und Abzeichen)? | **Ja, sie zählen mit** – eine schnelle richtige Antwort zeigt echtes Können; eine hastige falsche macht die Stelle „unsicher“. Statt nur richtige zu zählen oder die Blitzrunde nur für den Bestwert. |
| E-27 (Ukulele-Zeile) | Die Einstellungszeile „Ukulele hohes g · …“ bricht am kleinen iPhone um – kürzen? | **„Ukulele (g)“ / „Ukulele (G)“** – klein/groß wie die Beschriftung „4 · g“ / „4 · G“. Statt „Uke hohes g“ oder ausgeschrieben. |
| E-28 (Merksätze Bass und Ukulele) | Merksätze für die leeren Saiten auch bei E-Bass und Ukulele? | **Ja, die verbreiteten englischen**: Bass „Eddie Ate Dynamite, Good-Bye“ (E A D G), Ukulele „My Dog Has Fleas“ (g C E A, die Stimm-Melodie). Statt keiner oder eigener deutscher. |
| E-29 (Punkte erklärt) | Besitzer: „ich hab alles richtig, aber nur 125 von 150 punkten – und keine erklärung warum“. Wo wird erklärt, dass Tempo-Punkte fehlen können? | **Am Ende der Runde, dazu ein Balken während der Frage.** Besitzer: „am ende … aber uu ein kleiner balken der kleiner wird während man nach der antwort sucht … so eine art countdown … halt kein timeout für die antwort, aber timeout für den zeitbonus“. Also (a) ein kleiner Balken „Zeitbonus“ in „Benennen“ und „Finden“ (nicht in der Blitzrunde): voll bis 2 s, linear leer bei 6 s, genau die Kurve von `tempoPunkte()`, kein Zeitlimit der Antwort, bei „Finden“ je Stelle neu; (b) am Ende „Antworten 100 von 100 · Tempo 25 von 50“ mit der Regel in einer Zeile und Link ins Handbuch, keine Meldung je Antwort. Statt nur einer Meldung je Antwort oder nur eines Textes im Handbuch. |
| E-30 (Notenkreis) | Welche Note wäre als Kreis besser (Besitzer: „zur auswahl welche note wäre uu ein kreis besser (einstellbar was)“) – und in welcher Reihenfolge? | **Die Antwortknöpfe bei „Benennen“ im Kreis, chromatisch wie eine Uhr:** C oben, im Uhrzeigersinn Halbton für Halbton; bei Stammtönen bleiben die Plätze der Töne mit Vorzeichen leer (E–F und H–C als Nachbarn, passend zur Merkhilfe „Halbtöne E–F/H–C“); Doppelnamen in zwei Zeilen; Knöpfe mindestens 44 px. Statt Quintenzirkel. |
| E-31 (Kreis oder Tasten) | Was ist voreingestellt, und was ist einstellbar? | **Kreis ist die Vorgabe**, die Klaviertasten bleiben wählbar: neue Zeile „Antworten“ (Kreis · Tasten) in den Einstellungen, gemerkt in `vk.lagen` (Feld `antworten`; alte Stände ohne Feld lesen sich als Kreis), für alle Instrumente gleich. Statt nur Kreis oder nur Tasten. |
| E-32 (Keine Frage doppelt) | Besitzer: „während einer runde soll keine frage doppelt kommen“ – was zählt als doppelt, und was, wenn der Vorrat nicht reicht? | **Doppelt ist die identische Frage** (Besitzer: „es geht um die idente frage … nicht darum, ob ein ton mehrfach teil einer frage sein kann“): Benennen dieselbe Stelle (bei „gemischt“ samt Lage), Finden derselbe Ton in derselben Lage. Reicht der Vorrat nicht: „wenn es nicht anders geht … aber dann keine mehr als doppelt“ – erst jede einmal, dann ein zweites Mal, die seltensten zuerst, nie direkt hintereinander. Blitzrunde (von der Regie entschieden): dieselbe Regel, erst alle einmal, dann alle zweimal, erst danach eine dritte Runde, die Runde wird nicht kürzer. Statt nur „nicht direkt hintereinander“. *(Ergänzt Abschnitt 4.)* |
| E-33 (Beschriftetes Griffbrett) | Besitzer: „bei der merkhilfe auch das komplett beschriftete board für diese lage anzeigen“ – wie? | **Ein kleines Griffbrett der Lage unter Regeln und Anker im Kasten,** alle zwölf Töne beschriftet: Stammtöne kräftig, Töne mit Vorzeichen blass mit dem Namen, den die Seite sonst zuerst zeigt (Kreuz und B); Saiten und Stimmung des Instruments; dieselbe Zeichenfunktion wie das Spielbrett; bei „gemischt“ keines. *(Ergänzt Abschnitt 5a.)* |

Technik, von Claude entschieden (Widerspruch jederzeit): Handbuch-Kapitel schon in Stufe 1; Prüflisten für die neue
Seite erweitern; ein Schlüssel `vk.lagen` mit Versionsnummer; Zählweise bei „Finden“ und Gewichte (Abschnitt 4);
eigene Sternfunktion statt Import; Rückfrage beim Zurücksetzen im Seitentext; Notenbild und Mikrofon nur als spätere
Ideen; Stand ab Stufe 2 je Instrument abgelegt; Bestwerte Sterne und Punkte je für sich (Maximum je Lage, Aufgabe, Tonvorrat), Lagen-Kacheln mit drei Sternzeilen (Finden, Benennen, Beides); die Uhr steht auch in den Ansichten „Lagen“ und „Griffbrett“; ein Fehltipp auf einen Ton außerhalb des Tonvorrats wird gemerkt, bleibt auf der Karte aber blass; Stand zurücksetzen in den Einstellungen; „gemischt“ zählt einen Stern in irgendeiner Aufgabe und mit irgendeinem Tonvorrat und zieht die Lage nach dem mittleren Stellengewicht; Tastatur für Vorzeichen: Umschalt + Buchstabe = Kreuz, B = B; Blitzrunde: zweiter Knopf „⚡ Blitzrunde“ im Startbild, immer „Benennen“, nicht bei „gemischt“, gezählt werden richtige Antworten, keine Sterne, eine bei Zeitablauf offene Frage zählt nicht; sechs Abzeichen („0. Lage sitzt“ und „Vier Lagen“ je Tonvorrat, „Vier Lagen“ zählt die überlappenden Stellen je einmal: 42 bzw. 66), hinter dem Knopf „🏅 Abzeichen“ in der Lagen-Übersicht; in der Blitzrunde geht es nach einer richtigen Antwort nach 0,25 s weiter, nach einer falschen zeigt sie 1,2 s den richtigen Ton bei stehender Uhr, ohne „Weiter“ und „Zeig’s mir“; ein Abzeichen, das der Stand schon hergibt, kommt mit der nächsten Antwort und dem Datum dieses Tages; Fokus-Lagen 0, 2, 5, 7 auch für E-Bass und Ukulele; bei „Benennen“ gibt eine falsche Antwort 6 Punkte ohne Tempo (sonst lohnte schnelles Raten), bei „Finden“ zählt das Tempo auch nach einem Fehltipp; schon Stufe 1 merkt Lage, Aufgabe und Klang unter `vk.lagen`; Stufe 7: das Zeichnen des Griffbretts liegt in `brett.js` (eine Funktion für Spielbrett und Merkhilfe), der Zeitbonus-Balken zeigt nach einer falschen „Benennen“-Antwort und nach „Zeig’s mir“ leer (dort gibt es kein Tempo), die Zeile der Einstellungen nennt die Wahl der Antworten nicht (sie ist keine Wahl der Übung), der Kreis ist am kleinen iPhone (niedriger als 700 px) mit 4 px statt 8 px Luft zwischen den Knöpfen gezeichnet und ist in der Layout-Prüfung wie `.seg` ein Bedienelement (gemessen wird der Abstand der Kreisränder), die Zeile „Griffbrett“ über dem Brett entfällt am kleinen iPhone, solange der Kreis da ist.

## Umgesetzt am 2026-12-21

Alle sechs Stufen auf `main` und veröffentlicht, in der Reihenfolge 1, 2, 6, 3, 4, 5 (Stufe 6 lief neben Stufe 2,
E-18). Abweichungen von der Planung:

- **Startbild** (E-22): Jede Lage beginnt mit „Bereit für die … Lage?“ und „Runde starten“ – im ersten Entwurf gab
  es kein „vor der Runde“, die Merkhilfe brauchte es.
- **Stand** (E-19): Eine erste richtige Antwort zählt als „geht“; „geht“ trägt auf der Karte ein „~“ (E-20).
- **Abzeichen:** sechs statt vier, weil „0. Lage sitzt“ und „Vier Lagen“ je Tonvorrat getrennt zählen (E-4); bei
  E-Bass und Ukulele mit 64 Stellen statt 96. Sie liegen hinter dem Knopf „🏅 Abzeichen“ in der Lagen-Übersicht.
- **Blitzrunde:** immer „Welcher Ton ist das?“, nicht bei „gemischt“; ihre Antworten zählen für den Stand (E-26).
  Die Prüfung fand, dass die Uhr nach einem Fehler stehen blieb – behoben, mit Test und Layout-Zustand.
- **Merkhilfe:** Zusatz „Auf der G-Saite liegt das H schon auf Bund 4“ auch in der II. Lage (E-23); bei Bass und
  Ukulele ein Satz zur dünnsten Saite und die englischen Merksätze (E-28); beim hohen g nur die Oktav-Regel von der
  C-Saite aus.
- **Instrument aus der Adresse:** Die Knöpfe der Startseite öffnen mit `?instrument=…`; die Seite merkt es und nimmt
  den Parameter aus der Adresse, damit ein Neuladen der Wahl in den Einstellungen folgt.
- **Kleines iPhone (375×667):** in die Layout-Prüfung aufgenommen; am Rundenende darf das Griffbrett (nur zum
  Ansehen) bis auf 20 px je Saite schrumpfen. Quer scrollt die Seite, wie der Gesangstrainer.

Nicht geprüft: echtes Handy mit Bass und Ukulele, Firefox, Klang auf Handylautsprechern. Die Gitarre hat der
Besitzer am Handy ausprobiert (TD-43).

## Umgesetzt am 2026-12-22

Stufe 7 nach der Rückmeldung des Besitzers zu den Punkten („125 von 150 – und keine Erklärung warum“), im Zweig `lagen-kreis`, mit drei Zusätzen des Besitzers
während der Umsetzung (E-32, E-33). Abweichungen und Ergänzungen:

- **Zeitbonus** (E-29): wie beschlossen; zusätzlich steht der Balken nach einer falschen „Benennen“-Antwort und nach „Zeig’s mir“ leer, weil es dort kein Tempo gibt.
  Die Beschriftung „Zeitbonus“ steht links vom Balken, das `title` erklärt die Regel.
- **Aufschlüsselung** (E-29): „Antworten 100 von 100 · Tempo 25 von 50“ (statt nur „Antworten 100“): die Höchstzahl steht immer dabei, so lässt sich auch ein Fehler an der
  Antwort ablesen. Die Regelzeile ist selbst der Link zum Handbuch (44 px hohe Tippfläche, ohne Platz zu kosten).
- **Notenkreis** (E-30, E-31): Die Plätze liegen auf einem Kreis mit 101 px Halbmesser (8 px Luft zwischen den 44-px-Knöpfen), am kleinen iPhone mit 93 px (4 px
  Luft) – anders ginge es dort mit Griffbrett und Frage nicht ohne Scrollen. **Abweichung von Leitlinie 3 des Layout-Konzepts (8 px Abstand):** Die Layout-Prüfung behandelt den Kreis
  wie `.seg` als ein Bedienelement und misst stattdessen den Abstand der Kreisränder (mindestens 4 px, bei hohen Bildschirmen 8 px). Die Rückmeldung steht in der Mitte des
  Kreises, die Zeile „Griffbrett“ über dem Brett entfällt am kleinen iPhone solange er da ist. Am kleinen iPhone hat das Griffbrett bei „Benennen“ dadurch Zeilen von rund 23 px
  statt 44 px (nur zum Ansehen); auch mit den Tasten schrumpft es dort jetzt dem Platz nach, weil der Zeitbonus-Balken 16 px braucht. **Querformat** (844 × 390, Nachbesserung nach der Prüfung): Der Kreis stand zuerst unter der Frage und reichte bis 443 px, ein Drittel der Knöpfe lag unter dem Bildrand. Jetzt hat die Bühne
  quer drei Spalten – Griffbrett, Kreis (230 px, von 129 bis 359 px ganz im Bild), daneben Leiste, Zeitbonus, Frage und „Weiter“ (Leiste: „Frage 1 von 10“ oben, die zwei Knöpfe darunter). Ist
  das Bild schmaler als 800 oder niedriger als 360 px, zeichnet die Seite quer die Tasten (nur die Darstellung, die Einstellung bleibt „Kreis“; `kreisDa()` in `lagen.js`). Die
  Layout-Prüfung verlangt jetzt auch quer, dass Antworten und „Weiter“ im Bild liegen; das Griffbrett darf scrollen (wie bisher). Ausnahme: zwei Reihen Tasten (alle zwölf Töne, Einstellung „Tasten“) schieben „Weiter“ quer
  auf 415 px (schon vor Stufe 7 auf 407 px, 390 px hoch) – nicht Gegenstand dieser Stufe, im Bericht gemeldet.
- **Keine Frage doppelt** (E-32): `neueFrage` bekommt `schon` (alle Fragen der Runde); die Wahl hat in jeder Kombination mindestens sechs verschiedene Fragen (Test über alle
  Instrumente, Lagen 0–12 und „gemischt“, beide Tonvorräte, alle Aufgaben). Die Blitzrunde folgt derselben Regel.
- **Beschriftetes Griffbrett** (E-33): in der Merkhilfe unter den Regeln, Zeichenfunktion in `brett.js` geteilt mit dem Spielbrett.
- **Handbuch:** `lagen.html` (Punkte, Zeitbonus, keine Doppelten, Notenkreis, Merkhilfe, Blitzrunde) und `einstellungen.html` (Zeile „Antworten“).

Nicht geprüft: echtes Handy mit dem Kreis (Treffsicherheit der 44-px-Knöpfe mit 4 px Luft), Firefox, Klang.
