# Konzept: Neues Stück anlegen

Stand: 2026-12-21 · Status: **in Diskussion** (Zweitmeinung des Agenten `konzept-pruefer` steht aus) · betrifft
`stille-nacht-heilige-nacht-2026/build.py`, `tools/`, `docs/index.html`, `docs/viewer/`, `docs/js/kurs.js`,
`docs/gesang/gesang.js`, `tests/`, `.claude/` (Skills, Agenten, Workflows)

## 1 Ziel

Ein weiteres Stück kommt mit wenig Handarbeit auf die Seite: Noten in LilyPond schreiben, eine kurze
Stückbeschreibung ausfüllen, bauen. Startseite, Übungsseite, Lernpfad, Gesangstrainer, Schüttelei-Karte und Tests
ziehen von selbst nach. Stücke in anderen Taktarten und mit Auftakt laufen so gut wie Stille Nacht. Was jemand für
ein Stück einstellt (Tempo, Schleife, Spuren), gilt nur für dieses Stück.

Nicht Ziel:
- Noten aus anderen Formaten einlesen (MusicXML, MIDI) oder im Browser bearbeiten;
- mehrere Strophen im Trainer.

## 2 Ausgangslage (Review vom 2026-12-21)

Heute ist alles auf „Stille Nacht“ zugeschnitten. Ein neues Stück heißt: Ordner kopieren, in `build.py` rund 15
Stellen anpassen (Kennung, Titel, Herkunft, Tonart, Taktlänge, Stimmen, Teile, Blätter, Dateiname `stille-nacht.ly`
viermal), die Stimmenliste in `trainer.ly` gleich halten, `schuettelei.html` von Hand bauen, Startseite,
`LIEDER` im Gesangstrainer und README von Hand ergänzen. Dabei fällt auf:

| Nr. | Befund | Folge |
|---|---|---|
| B-1 (Karte überschrieben) | `build.py` legt die Schüttelei-Karte unter dem festen Namen `docs/viewer/schuettelei.html` ab. | Das zweite Stück ersetzt die Karte von Stille Nacht. |
| B-2 (Speicher je Stimme) | Tempo, Schleife, freies Üben, Spuren, Metronom beim Aufnehmen und Anfangston merkt `viewer.js` je Stimme (`tempo.sopran`), nicht je Stück. | Sopran startet im neuen Stück mit Tempo und Schleife aus Stille Nacht. |
| B-3 (nur 6/8) | Taktlänge 0,75 und Schlag 0,375 fest in `build.py`; das Tempo wird nur als `4. = …` gefunden, sonst gilt still 50; Metronom, Einzählen und Tippen aufs Blatt rechnen in Dreiergruppen. | 3/4 oder 4/4: falsche Takte, Teile, Tempo und Metronom. |
| B-4 (kein Auftakt) | Takt *b* beginnt überall bei (*b*−1)·Taktlänge (`viewer.js`, `kurs.js`, `gesang.js`, `build.py`). | Bei einem Auftakt (etwa O Tannenbaum) sind Teile, Schleifen, Taktnummern und Betonungen verschoben. |
| B-5 (Werkzeug im Stück) | `build.py` (400 Zeilen) ist Stück und Werkzeug in einem; Blätter werden über Stichworte im Untertitel gefunden, mit Reihenfolge-Tricks. | Jedes Stück hätte seine eigene Kopie der Logik; ein Fix landet nur in einer. |
| B-6 (Listen von Hand) | Startseite (10 Kacheln, PDF-Link, Seitenliste, „C-Dur, 6/8“), `LIEDER` in `gesang.js` und README-Tabelle von Hand. | Vergessen bleibt unbemerkt – das Stück fehlt dann still im Gesangstrainer. |
| B-7 (Karte von Hand) | Die Karte ist handgeschriebenes HTML; passt die Zahl der Eier nicht zu den Schüttlern, zeigt die Übungsseite still nichts an. | Viel Handarbeit, der Fehler fällt erst beim Üben auf. |
| B-8 (Bundangaben von Hand) | Saite und Bund an jeder Note von Gitarre und Ukulelen. | Größter Schreibaufwand eines neuen Stücks – künftig berechnet und an jede Note geschrieben (E-3 (Bundangaben)). |
| B-9 (Begleitung an Kennungen) | Was im Lernpfad mitklingt, hängt an den Stimmen `klavier` und `e-bass` (`viewer.js`, `kurs.js`). | Stück ohne Klavier und E-Bass: Sänger hören bei „im Tempo“ gar nichts, auch kein Metronom. |
| B-10 (nur Stille Nacht geprüft) | Tests, `probe.mjs` und Skills kennen nur `stille-nacht`. | Ein neues Stück bleibt ungeprüft; eine Probe dazu wird gegen Stille Nacht ausgewertet. |

## 3 Ablauf für ein neues Stück (Ziel)

1. Ordner `<titel>-<jahr>/` anlegen – der Skill `neues-stueck` legt ihn aus einer Vorlage an.
2. `noten.ly` schreiben: alle Stimmen, Liedtext, Akkorde; in `global` Tonart, Taktart, Tempo und gegebenenfalls
   `\partial` (Auftakt). Bundangaben für Gitarre und Ukulelen nur dort, wo bewusst anders gegriffen werden soll – den
   Rest schreibt das Werkzeug beim Bauen an die Noten (Abschnitt 4.4).
3. Den Notensatz für den Druck (`notensatz.ly`) und die Übungsblätter (`viewer.ly`) anpassen – nur Layout, die
   gemeinsame Technik liegt unter `tools/`.
4. `lied.toml` ausfüllen (Abschnitt 4.2).
5. `tools/lied.py <ordner>` bauen, stempeln, testen, veröffentlichen. Startseite, Gesangstrainer, Karte und Tests
   ziehen nach.

Musikalische Entscheidungen (Tonart, Lage, wer was spielt) stehen wie heute im README des Stück-Ordners. Wer welchen
Schritt macht – Besitzer, Haupt-Chat, Agenten –, steht in Abschnitt 8.

## 4 Werkzeug und Stückbeschreibung

### 4.1 Ein Werkzeug für alle Stücke

- `tools/lied.py <Stück-Ordner> [--web]` macht, was heute `build.py` macht; `build.py` im Stück-Ordner entfällt.
  `tools/lied.py --alle` baut alle Stücke neu – nach jedem Umbau am Werkzeug, damit Stücke früherer Jahre nicht im
  alten Datenformat liegen bleiben.
- Was in `viewer.ly` und `trainer.ly` für alle Stücke gleich ist (Zeitmarken je Note, Export der Notenereignisse),
  liegt einmal unter `tools/`. `trainer.ly` entsteht beim Bauen aus der Stimmenliste und liegt nicht mehr im
  Stück-Ordner.
- Titel, Komponist und Dichter liest das Werkzeug aus dem `\header` des Notensatzes; Tonart, Taktart, Tempo und
  Auftakt aus `noten.ly`. Nichts davon steht doppelt.
- Fehlt eine Angabe oder passt etwas nicht (Tempo nicht gefunden, Silbenzahl, Bundangaben, Blatt ohne Kennung), bricht
  der Bau mit einer Meldung ab, statt still einen Ersatzwert zu nehmen.

### 4.2 Stückbeschreibung `lied.toml`

Was nicht aus den Noten hervorgeht:

| Angabe | Beispiel Stille Nacht |
|---|---|
| Kennung, Jahr, Reihenfolge auf der Startseite | `stille-nacht`, 2026, 1 |
| je Stimme: Kennung, Name, Art (Gesang, Saiten, Tasten, Schüttler), Variable in `noten.ly`, Kachel (Symbol, Unterzeile), Stimmung bei Saiten – Kachel und Stimmung mit Vorgabe aus `besetzung.toml` (Abschnitt 8.3) | Sopran: 🎤, „Melodie“ |
| je Stimme: Rolle beim Mitklingen (Begleitung, Bass, übrige) und ob sie für sich übt | Klavier = Begleitung, E-Bass = Bass; Gitarre und Klavier üben für sich |
| Melodie-Stimme und Liedtext-Variable (für Silben und Namen der Teile) | `sopran`, `verseOne` |
| Teile des Lernpfads (Takt von–bis) | T1–3, T3–5 … T11–12 |
| Blätter: Kennung, Name, Stimmen | `ueb-sopran` → Sopran |
| Seitenliste des PDFs für die Startseite | „Seiten 1–3 Partitur · 4 Gesang …“ |
| Schüttelei-Karte: Zeilen (Takt von–bis), Hinweis unten, Absatz „Für Erwachsene“ | 6 Zeilen zu je 2 Takten |

- Kennung: kurz (`stille-nacht`). Kommt dasselbe Lied in einem anderen Jahr neu, bekommt die Kennung das Jahr
  (`stille-nacht-2027`) – sonst würden Lernpfad-Stand und Daten der beiden vermischt.
- Blätter tragen ihre Kennung im Notensatz selbst (eine Markierung je Blatt in `viewer.ly`), nicht über Stichworte im
  Untertitel.

### 4.3 Erzeugte Dateien

| Datei | neu oder geändert |
|---|---|
| `docs/songs/<kennung>.json` | dazu Taktart samt Schlag, Auftakt, Rolle je Stimme, Jahr |
| `docs/songs/index.json` | neu: Liederliste (Kennung, Titel, Jahr, Reihenfolge, Herkunft, Tonart, Taktart, Stimmen mit Kachel, PDF samt Seitenzahl, Seitenliste) |
| `docs/viewer/svg/<kennung>-<n>.svg` | wie heute |
| `docs/viewer/<kennung>-schuettelei.html` | statt `docs/viewer/schuettelei.html` (B-1 (Karte überschrieben)) |
| `docs/noten/<kennung>-notensatz.pdf` | wie heute |
| `docs/index.html` | die Blöcke der Stücke zwischen zwei Markierungen, vom Werkzeug geschrieben (Abschnitt 6.1) |
| `noten.ly` im Stück-Ordner | fehlende Bundangaben ergänzt (Abschnitt 4.4) – die einzige Quelle, in die das Werkzeug schreibt |

### 4.4 Bundangaben (E-3 (Bundangaben))

- Beim Bauen berechnet das Werkzeug für Gitarre und Ukulelen Saite und Bund jeder Note, die noch keine Angabe hat, und
  schreibt sie in `noten.ly` an die Note (`\3\fr "0"`), so wie sie heute von Hand dort stehen. Danach hat jede Note
  ihre Angabe – in der Quelle, im Druck und auf der Übungsseite. Der Bau meldet, wie viele Angaben er ergänzt hat;
  die Änderung ist im Diff von `noten.ly` zu sehen.
- Vorhandene Angaben bleiben unangetastet. Wer eine Note anders greifen will, ändert ihre Angabe in `noten.ly`; das
  Werkzeug überschreibt sie nie.
- Berechnet wird der niedrigste Bund, auf dem der Ton liegt (Gitarre damit in der ersten Lage wie bei Stille Nacht).
- Passt eine vorhandene Angabe nicht mehr zum Ton (Note geändert, Angabe stehen geblieben), bricht der Bau ab und nennt
  Stimme und Takt; nach dem Löschen der Angabe ergänzt sie der nächste Bau neu.
- Der E-Bass bleibt wie heute: Die Tabulatur rechnet LilyPond selbst, im JSON rechnet das Werkzeug.

## 5 Übungsseite und Lernpfad

### 5.1 Einstellungen je Stück (B-2)

Tempo, Schleife, freies Üben, Spuren, Metronom beim Aufnehmen, Anfangston und das zuletzt gewählte Blatt gelten je
Stück und Stimme. Für alle Stücke gleich bleiben Zoom, „Strich folgen“, Mikrofon, Kopfhörer, Kammerton und Thema.
Lernpfad-Stand und letzte Aufnahme sind schon heute je Stück. Was bisher gemerkt ist, gehört nach dem Update zu Stille
Nacht – niemand verliert seine Einstellungen.

### 5.2 Taktart und Tempo (B-3)

- Taktlänge und Schlag kommen aus `\time`: zusammengesetzte Taktarten (6/8, 9/8, 12/8) zählen in punktierten
  Vierteln, einfache (2/4, 3/4, 4/4) in Vierteln, 2/2 in Halben.
- Metronom und Einzählen unterteilen den Schlag: in drei bei zusammengesetzten, in zwei bei einfachen Taktarten; die
  Schläge sind betont wie heute. Tippen aufs Blatt rastet auf dieselbe Unterteilung.
- Das Tempo steht in `\tempo` mit beliebiger Notenlänge (`4 = 96`, `4. = 50`, `2 = 60`) und wird auf den Schlag
  umgerechnet.

### 5.3 Auftakt (B-4)

- Takt 1 ist wie im Druck der erste volle Takt. Der Auftakt gehört zu Teil 1: Teil 1 beginnt mit dem Auftakt; die
  späteren Teile beginnen wie heute am Taktstrich (die Überlappung von einem Takt enthält einen Auftakt in der Mitte
  des Stücks ohnehin).
- Eingezählt wird ein voller Takt; der Auftakt setzt auf seiner Zählzeit ein (4/4 mit Viertel-Auftakt:
  „1 2 3 4 1 2 3“, dann der Auftakt auf 4).
- Taktnummern in Schleife, Lernpfad und Gesangstrainer zählen ab dem ersten vollen Takt; das JSON trägt die Länge
  des Auftakts.

### 5.4 Was mitklingt (B-9)

Die Spuren-Gruppen heißen weiter „Leitstimme“, „Begleitung“, „Bass“, „übrige“, werden aber über die Rolle in
`lied.toml` belegt statt über die Kennungen `klavier` und `e-bass`. Im Spuren-Fenster steht der Name der Stimme
(„Klavier“, „E-Bass“); fehlt eine Rolle im Stück, fehlt ihr Regler. Hat ein Stück weder Begleitung noch Bass, gibt bei
„im Tempo“ und „Zusammensetzen“ das Metronom den Takt – wie heute schon bei Gitarre und Klavier, die für sich üben.

## 6 Startseite, Gesangstrainer, Schüttelei-Karte

### 6.1 Startseite (E-1 (Startseite))

- Je Stück ein Block wie heute: Titel, Herkunft · Tonart · Taktart, Kacheln der Stimmen, Hinweis, Noten-Knöpfe mit
  Seitenzahl des PDFs, Seitenliste. Die Blöcke schreibt das Werkzeug aus der Liederliste in `docs/index.html` – die
  Seite braucht dafür kein JavaScript.
- Stücke des neuesten Jahrs stehen offen oben, in der Reihenfolge aus `lied.toml`. Stücke früherer Jahre liegen
  darunter eingeklappt unter „Frühere Jahre“.
- Überschrift eines Blocks: Titel mit Jahr, „Stille Nacht, heilige Nacht (2026)“ – wie in der Vorschau des Formulars.
- Der Text beim Gesangstrainer nennt heute „Stille Nacht“; Wortlaut künftig: **offen** (Abschnitt 10).

### 6.2 Gesangstrainer

Die Lied-Auswahl liest die Liederliste statt `LIEDER`: alle Stücke mit Gesangsstimmen, neuestes Jahr zuerst. Ohne
gemerkte Wahl ist das erste Lied der Liste vorgewählt.

### 6.3 Schüttelei-Karte (E-2 (Schüttelei-Karte))

Das Werkzeug erzeugt die Karte aus der Schüttelei-Stimme und dem Liedtext der Melodie; Aussehen wie heute:

- Überschrift „<Kurztitel> – Schüttelei“, Unterzeile, Regel-Kasten („Wenn über einem Wort ein Ei ist: einmal
  schütteln!“);
- eine nummerierte Zeile je Kartenzeile aus `lied.toml`, eine Zelle je Silbe; ein Ei über jeder Silbe, auf die ein
  Schüttler fällt, die Silbe dann groß; fällt ein Schüttler in eine gehaltene Silbe, eine Zelle „…“ mit Ei; eine
  Farbe je Zeile im Wechsel wie heute;
- am Schluss die Hand ✋ mit „still!“; darunter der Hinweis und der Absatz „Für Erwachsene“ aus `lied.toml`.

Hat ein Stück keine Schüttelei-Stimme, gibt es weder Kachel noch Karte. Die Übungsseite findet die Eier wie heute;
weil die Karte aus denselben Noten entsteht, passt die Zahl immer.

## 7 Prüfen (B-10)

- Die Tests laufen über alle Stücke unter `docs/songs/`: Aufbau (Stimmen, Blätter, Teile, Karte passt zu den
  Schüttlern) und künstliche Aufnahme je Stimme wie heute für Stille Nacht. Was nur für Stille Nacht gilt (Namen der
  Teile, Zweiklänge im E-Bass), bleibt ein eigener Test.
- Ein kleines Probestück unter `tests/` (4/4 mit Auftakt, ohne Klavier und E-Bass) wird in jedem Testlauf in einen
  Wegwerf-Ordner gebaut und geprüft; es erscheint nie auf der Seite.
- `probe.mjs` nimmt das Stück als Angabe.

## 8 Arbeitsweise für Claude (E-6 (Arbeitsweise))

Ein neues Stück wird von Skills, Agenten und Workflows getragen. Der Haupt-Chat fragt und entscheidet mit dem
Besitzer und steuert; Noten, Code und Prüfung machen Agenten. Er schreibt selbst keine Noten, wie bei jeder Umsetzung.

### 8.1 Ablauf

| Schritt | Wer | Was |
|---|---|---|
| 1 Anfrage | Besitzer | „neues Stück: <Titel>“ samt Quellen: Klavierheft als Foto oder PDF, Aufnahme, Liedtext, Akkorde |
| 2 Besetzung klären | Haupt-Chat mit den Skills `neues-stueck` und `entscheidungsrunde` | Fragen als Formular: Tonart (gegen die gemessenen Lagen der Stimmen), wer singt und spielt was, Tempo, Teile des Lernpfads, Schüttelei-Muster, Abweichungen von der Quelle. Die Antworten kommen ins README des neuen Stück-Ordners unter „Besetzung und Entscheidungen“. |
| 3 Bauen und prüfen | Workflow `neues-stueck` | Der Agent `umsetzer` legt den Ordner aus der Vorlage an und schreibt `noten.ly`, Notensatz, Übungsblätter und `lied.toml`. Danach prüfen gleichzeitig der Agent `notenlektor` (musikalisch) und der Agent `pruefer` (technisch). Ihre Befunde gehen an den Umsetzer zurück, höchstens drei Runden. Ergebnis: ein Zweig, beide Urteile und offene Fragen. |
| 4 Rückfragen | Haupt-Chat | Was ein Agent nicht entscheiden darf (Musikalisches, Wortlaut), stellt der Haupt-Chat als Formular; danach geht es mit Schritt 3 weiter. |
| 5 Ausliefern | Haupt-Chat mit dem Skill `veroeffentlichen` | Haben beide Prüfer freigegeben: den Zweig nach `main` übernehmen, veröffentlichen, die Startseite hell und dunkel ansehen. |

Workflows starten mehrere Agenten auf einmal und laufen deshalb nur auf das Wort des Besitzers („los“, „Workflow
neues-stueck starten“). Ein Lauf von `neues-stueck` braucht höchstens zehn Agenten.

### 8.2 Skills

| Skill | neu oder geändert | Inhalt |
|---|---|---|
| `neues-stueck` | neu | Ablauf 8.1, die Fragen von Schritt 2, die Vorlage des Stück-Ordners, Start des Workflows |
| `noten-bauen` | geändert | für jedes Stück, mit `tools/lied.py` und dem Ergänzen der Bundangaben (Abschnitt 4.4); dazu die Schreibregeln für `noten.ly`: Variablen und `global`, Silben und Bindebögen, Zweiklänge, Gitarre eine Oktave höher notiert, Schüttler-Noten |
| `seite-ansehen`, `veroeffentlichen`, `probe-auswerten` | geändert | das Stück als Angabe statt fest `stille-nacht` |
| `regie` | geändert | verweist für ein neues Stück auf den Skill `neues-stueck` und den Workflow |

### 8.3 Agenten

| Agent | neu oder geändert | Aufgabe |
|---|---|---|
| `notenlektor` | neu | Liest ein Stück musikalisch gegen Quelle und Besetzung: Tonumfang jeder Stimme gegen die gemessene Lage, Silben unter den richtigen Noten, Akkorde passend zu Melodie und Bass, jeder Takt vollständig, Griffe spielbar (Lagenwechsel, Sprünge), Schüttler auf den Schlägen, Abweichungen von der Quelle. Ändert nichts, liefert nummerierte Befunde mit Takt und Stimme und ein Urteil „Freigabe“ oder „keine Freigabe“. |
| `umsetzer` | geändert | legt einen Stück-Ordner aus der Vorlage an und überträgt Noten aus Quellen (Bild, PDF, Text) nach `noten.ly` |
| `pruefer` | geändert | für jedes Stück: baut es, prüft Daten, Blätter, Karte und Tests und sieht Startseite und Übungsseite hell und dunkel an |

Die gemessenen Lagen der Stimmen und die Instrumente der Combo (Stimmung, Kachel) stehen einmal in `besetzung.toml`
an der Repo-Wurzel; `lied.toml` nennt nur, wer mitspielt und was abweicht. Notenlektor, Gesangstrainer und Werkzeug
lesen dieselbe Datei.

### 8.4 Workflows

Gespeichert unter `.claude/workflows/`:

| Workflow | Ablauf |
|---|---|
| `neues-stueck` | Schritt 3 aus 8.1: Umsetzer, dann Notenlektor und Prüfer gleichzeitig, Befunde zurück, bis beide freigeben oder drei Runden um sind |
| `stueck-pruefen` | Notenlektor und Prüfer gleichzeitig über ein vorhandenes Stück, etwa nach größeren Notenänderungen oder vor dem Auftritt; ändert nichts |

## 9 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert. Nach jeder Stufe sieht und klingt Stille Nacht wie
vorher.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Fehler) | B-1 Karte je Stück, B-2 Einstellungen je Stück, B-3 Taktart und Tempo, B-4 Auftakt – noch mit `build.py` im Stück-Ordner | Tests mit einem Stück in 4/4 mit Auftakt (Daten von Hand) zeigen richtige Takte, Teile, Metronom-Schläge und Einzählen; ein gemerktes Sopran-Tempo von Stille Nacht ist nach dem Update noch da; Stille Nacht unverändert, hell und dunkel angesehen |
| Stufe 2 (Werkzeug) | `tools/lied.py`, `lied.toml` für Stille Nacht, gemeinsame LilyPond-Teile, Blätter mit Kennung, Rolle je Stimme (B-9) | Stille Nacht baut mit `tools/lied.py` dieselben Daten, Blätter und dasselbe PDF wie vorher (bis auf die neuen Felder); das Probestück baut und spielt bei „im Tempo“ mit Metronom |
| Stufe 3 (Liederliste) | `docs/songs/index.json`, Startseite aus der Liste (E-1), Gesangstrainer liest die Liste | Startseite sieht mit einem Stück aus wie heute, hell und dunkel; mit dem Probestück im Wegwerf-Ordner stehen zwei Blöcke da; Gesangstrainer bietet dieselben Lieder wie vorher |
| Stufe 4 (Bundangaben) | Fehlende Bundangaben berechnen und in `noten.ly` schreiben (E-3, Abschnitt 4.4) | Mit allen Angaben bleibt `noten.ly` von Stille Nacht beim Bauen unverändert; ohne die Angaben schreibt der Bau sie zurück – wo er anders greift als heute, führt der Test die Stelle als bewusste Wahl auf; eine falsche Angabe bricht den Bau mit Stimme und Takt ab |
| Stufe 5 (Karte und Prüfen) | Karte erzeugt (E-2), Tests über alle Stücke, Probestück im Testlauf, `probe.mjs`, README | Die erzeugte Karte von Stille Nacht hat dieselben 6 Zeilen, 25 Eier auf denselben Silben und dieselben Texte wie die heutige, Seite 10 des PDFs sieht gleich aus; `node --test` prüft jedes Stück |
| Stufe 6 (Arbeitsweise) | `besetzung.toml`, Skill `neues-stueck`, geänderte Skills, Agent `notenlektor`, geänderte Agenten `umsetzer` und `pruefer`, Workflows `neues-stueck` und `stueck-pruefen` (Abschnitt 8) | Probelauf in einem Wegwerf-Zweig: Der Workflow `neues-stueck` legt aus der Quelle des Probestücks ein Stück an; der Notenlektor findet einen absichtlich eingebauten Fehler (ein Ton außerhalb der Alt-Lage); der Prüfer gibt frei; veröffentlicht wird nichts |

## 10 Entscheidungen

Entschieden am 2026-12-21 (Formular im Chat, nach dem Review des Codes). Offen ist der Wortlaut beim Gesangstrainer
auf der Startseite (Abschnitt 6.1).

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Startseite) | Wie sollen mehrere Stücke auf der Startseite stehen? | **Je Stück ein Block, aus der Liederliste erzeugt; das neueste Jahr oben, frühere Jahre eingeklappt unter „Frühere Jahre“** (Abschnitt 6.1) – statt Stückwahl-Knöpfen mit den Kacheln darunter, statt allen Stücken gleichrangig ohne Einklappen. Formular, ohne Kommentar. |
| E-2 (Schüttelei-Karte) | Wie soll die Karte für ein neues Stück entstehen? | **Aus Noten und Liedtext erzeugt, Aussehen wie heute** (Abschnitt 6.3) – statt weiter von Hand mit Prüfung der Eierzahl. Formular, ohne Kommentar. |
| E-3 (Bundangaben) | Saite und Bund bei Gitarre und Ukulelen: automatisch oder von Hand? | **Automatisch berechnet und an jede Note in `noten.ly` geschrieben; vorhandene Angaben bleiben** (Abschnitt 4.4). Besitzer: „schon automatisch berechnen – aber dann zu jeder Note dazu schreiben“ – statt Angaben nur dort, wo anders gegriffen wird. *(Geändert am 2026-12-21 – vorher: weiter jede Note von Hand, im Formular gewählt.)* |
| E-4 (Umfang) | Wie weit soll für neue Stücke umgebaut werden? | **Konzept, Umsetzung in Stufen** (Abschnitt 9) – statt nur die Fehler zu beheben oder nur eine Checkliste. Formular, ohne Kommentar. Die im Formular genannte Stufe 2 ist hier in Stufe 2 (Werkzeug) und Stufe 3 (Liederliste) geteilt, damit jede Stufe einzeln prüfbar bleibt; mit der geänderten E-3 kommt Stufe 4 (Bundangaben) dazu, mit E-6 Stufe 6 (Arbeitsweise). |
| E-5 (Technik) | Von Claude entschieden, vor dem Formular im Chat genannt; der Besitzer kann widersprechen | **Karte je Stück (B-1), Einstellungen je Stück mit Übernahme (B-2), Taktart und Tempo aus `noten.ly` (B-3), Auftakt zu Teil 1 und Takt 1 = erster voller Takt (B-4), ein Werkzeug `tools/lied.py` mit `lied.toml` (B-5), Rolle je Stimme statt fester Kennungen (B-9), Tests über alle Stücke und Skill `neues-stueck` (B-10).** |
| E-6 (Arbeitsweise) | Ohne Frage, vom Besitzer verlangt | **Ein neues Stück wird von Workflows, Agenten und Skills getragen** (Abschnitt 8). Besitzer: „das ganze soll natürlich durch workflows, agents, skills unterstützt werden“. Die Aufteilung hat Claude gewählt: Skill `neues-stueck`, Agent `notenlektor`, Workflows `neues-stueck` und `stueck-pruefen`, `besetzung.toml`. |
