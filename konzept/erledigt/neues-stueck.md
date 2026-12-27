# Konzept: Neues Stück anlegen

Stand: 2026-12-27 · Status: **umgesetzt** (Stufen 1–6, TD-16 bis TD-21, Probelauf TD-25, 2026-12-21) · betrifft
`stille-nacht-heilige-nacht-2026/build.py`, `tools/`, `docs/index.html`, `docs/viewer/`, `docs/js/kurs.js`,
`docs/js/bewertung.js`, `docs/js/synth.js`, `docs/gesang/gesang.js`, `docs/handbuch/`, `tests/`, `.claude/`
(Skills, Agenten, Workflows)

## 1 Ziel

Ein weiteres Stück kommt mit wenig Handarbeit auf die Seite: Noten in LilyPond schreiben, eine kurze
Stückbeschreibung ausfüllen, bauen. Startseite, Übungsseite, Lernpfad, Gesangstrainer, Schüttelei-Karte und Tests
ziehen von selbst nach. Stücke in anderen Taktarten und mit Auftakt laufen so gut wie Stille Nacht. Was jemand für
ein Stück einstellt (Tempo, Schleife, Spuren), gilt nur für dieses Stück. Skills, Agenten und Workflows tragen den
ganzen Ablauf (Abschnitt 8).

Nicht Ziel:
- Noten aus anderen Formaten einlesen (MusicXML, MIDI) oder im Browser bearbeiten;
- mehrere Strophen im Trainer;
- Taktart- und Tempowechsel, Wiederholungszeichen, Taktarten wie 5/4 oder 7/8 – der Bau meldet sie und bricht ab.

## 2 Ausgangslage (Review vom 2026-12-21)

Heute ist alles auf „Stille Nacht“ zugeschnitten. Ein neues Stück heißt: Ordner kopieren, in `build.py` rund 15
Stellen anpassen (Kennung, Titel, Herkunft, Tonart, Taktlänge, Stimmen, Teile, Blätter, Dateiname `stille-nacht.ly`
viermal), die Stimmenliste in `trainer.ly` gleich halten, `schuettelei.html` von Hand bauen, Startseite,
`LIEDER` im Gesangstrainer und README von Hand ergänzen. Der Agent `konzept-pruefer` hat die Befunde am Code
bestätigt und ergänzt. Dabei fällt auf:

| Nr. | Befund | Folge |
|---|---|---|
| B-1 (Karte überschrieben) | `build.py` legt die Schüttelei-Karte unter dem festen Namen `docs/viewer/schuettelei.html` ab. | Das zweite Stück ersetzt die Karte von Stille Nacht. |
| B-2 (Speicher je Stimme) | Tempo, Schleife, freies Üben, Spuren, Metronom beim Aufnehmen und Anfangston merkt `viewer.js` je Stimme (`vk.ueben.tempo.sopran`), nicht je Stück. | Sopran startet im neuen Stück mit Tempo und Schleife aus Stille Nacht. |
| B-3 (nur 6/8) | Taktlänge 0,75 und Schlag 0,375 fest in `build.py`; das Tempo wird nur als `4. = …` gefunden, sonst gilt still 50; Metronom, Einzählen und Tippen aufs Blatt rechnen in Dreiergruppen; der Tempo-Regler geht fest von 25 bis 80. | 3/4 oder 4/4: falsche Takte, Teile, Tempo und Metronom; ein Lied mit ♩ = 96 lässt sich nicht im Originaltempo üben. |
| B-4 (kein Auftakt) | Takt *b* beginnt überall bei (*b*−1)·Taktlänge (`viewer.js`, `kurs.js`, `gesang.js`, `bewertung.js`, `build.py`); Metronom und Einrasten zählen von 0. | Bei einem Auftakt (etwa O Tannenbaum) sind Teile, Schleifen, Taktnummern in der Rückmeldung und Betonungen verschoben. |
| B-5 (Werkzeug im Stück) | `build.py` (400 Zeilen) ist Stück und Werkzeug in einem; Blätter werden über Stichworte im Untertitel gefunden, mit Reihenfolge-Tricks; das Löschen alter Blätter (`<kennung>-*.svg`) träfe auch ein Stück `<kennung>-2027`. | Jedes Stück hätte seine eigene Kopie der Logik; ein Fix landet nur in einer. |
| B-6 (Listen von Hand) | Startseite (10 Kacheln, PDF-Link, Seitenliste, „C-Dur, 6/8“), `LIEDER` in `gesang.js` und README-Tabelle von Hand. | Vergessen bleibt unbemerkt – das Stück fehlt dann still im Gesangstrainer. |
| B-7 (Karte von Hand) | Die Karte ist handgeschriebenes HTML; passt die Zahl der Eier nicht zu den Schüttlern, zeigt die Übungsseite still nichts an. | Viel Handarbeit, der Fehler fällt erst beim Üben auf. |
| B-8 (Bundangaben von Hand) | Saite und Bund an jeder Note von Gitarre und Ukulelen. | Größter Schreibaufwand eines neuen Stücks – künftig berechnet und an jede Note geschrieben (E-3 (Bundangaben)). |
| B-9 (Begleitung an Kennungen) | Was im Lernpfad mitklingt, hängt an den Stimmen `klavier` und `e-bass` (`viewer.js`, `kurs.js`); Klang und Lautstärke des Basses an `e-bass` (`synth.js`, `viewer.js`). | Stück ohne Klavier und E-Bass: Sänger hören bei „im Tempo“ gar nichts, auch kein Metronom. |
| B-10 (nur Stille Nacht geprüft) | Tests, `probe.mjs` und Skills kennen nur `stille-nacht`; die Rechnungen von Metronom und Einzählen stehen in `viewer.js`, das sich ohne Browser nicht laden lässt. | Ein neues Stück bleibt ungeprüft; eine Probe dazu wird gegen Stille Nacht ausgewertet. |
| B-11 (feste Vorgaben) | `viewer.js` und `gesang.js` nehmen `stille-nacht`, wenn kein Stück angegeben ist. | Ohne Angabe landet man immer bei Stille Nacht, auch wenn es im neuen Jahr nicht mehr gespielt wird. |

## 3 Ablauf für ein neues Stück (Ziel)

1. Ordner `<titel>-<jahr>/` anlegen – der Skill `neues-stueck` legt ihn aus einer Vorlage an.
2. `noten.ly` schreiben: alle Stimmen, Liedtext, Akkorde; in `global` Tonart, Taktart, Tempo und gegebenenfalls
   `\partial` (Auftakt). Bundangaben für Gitarre und Ukulelen nur dort, wo bewusst anders gegriffen werden soll – den
   Rest schreibt das Werkzeug beim Bauen an die Noten (Abschnitt 4.4).
3. Den Notensatz für den Druck (`notensatz.ly`) und die Übungsblätter (`viewer.ly`) anpassen – Layout wie
   Zeilenumbrüche je Stück, die gemeinsame Technik liegt unter `tools/`.
4. `lied.toml` ausfüllen (Abschnitt 4.2).
5. `tools/lied.py <ordner>` bauen, stempeln, testen, veröffentlichen. Startseite, Gesangstrainer, Karte und Tests
   ziehen nach.

Musikalische Entscheidungen (Tonart, Lage, wer was spielt) stehen wie heute im README des Stück-Ordners. Wer welchen
Schritt macht – Besitzer, Haupt-Chat, Agenten –, steht in Abschnitt 8.

## 4 Werkzeug und Stückbeschreibung

### 4.1 Ein Werkzeug für alle Stücke

- `tools/lied.py <Stück-Ordner>` macht, was heute `build.py` macht; `build.py` im Stück-Ordner entfällt. Schalter:
  - `--web`: nur `docs/` (SVG-Blätter, Daten, Karte), ohne PDF und Chrome – wie heute;
  - `--docs <Ziel>`: schreibt statt nach `docs/` in einen anderen Ordner (Wegwerf-Ordner für Probestück und Tests);
  - `--pruefen`: baut und prüft, schreibt nichts in die Quellen (fehlende Bundangaben sind dann ein Fehler);
  - `--alle`: baut alle Stücke neu – nach jedem Umbau am Werkzeug, damit Stücke früherer Jahre nicht im alten
    Datenformat liegen bleiben; schreibt wie `--pruefen` nichts in die Quellen.
- Was in `viewer.ly` und `trainer.ly` für alle Stücke gleich ist (Zeitmarken je Note, Export der Notenereignisse),
  liegt einmal unter `tools/`. `trainer.ly` entsteht beim Bauen aus der Stimmenliste und liegt nicht mehr im
  Stück-Ordner.
- Titel, Komponist und Dichter liest das Werkzeug aus dem `\header` des Notensatzes, Tonart, Taktart und Auftakt aus
  `noten.ly`; das Tempo meldet LilyPond selbst über den Export der Notenereignisse. Nichts davon steht doppelt.
- Der Bau bricht mit einer Meldung ab, statt still einen Ersatzwert zu nehmen, wenn: das Tempo fehlt; die Silbenzahl
  nicht passt; eine Bundangabe nicht zum Ton passt; ein Blatt keine Kennung hat; Taktart oder Tempo wechseln;
  Wiederholungszeichen vorkommen; die Taktart keine Schlagregel hat (Abschnitt 5.2); die Kennung `index` heißt (die
  ist für die Liederliste vergeben); die Kartenzeilen nicht alle Schüttler abdecken; die Seitenliste nicht zur
  Seitenzahl des PDFs passt (nur beim vollen Bau).
- Beim Neubau löscht das Werkzeug nur Blätter, die genau `<kennung>-<n>.svg` heißen.
- Die Felder `chords` und `lyrics` im JSON liest keine Seite; sie entfallen samt `parse_chords`.

### 4.2 Stückbeschreibung `lied.toml`

Was nicht aus den Noten hervorgeht:

| Angabe | Beispiel Stille Nacht |
|---|---|
| Kennung, Jahr, Reihenfolge auf der Startseite | `stille-nacht`, 2026, 1 |
| Kurztitel (Überschrift der Schüttelei-Karte) | „Stille Nacht“ |
| je Stimme: Kennung, Name, Art (Gesang, Saiten, Tasten, Schüttler), Variable in `noten.ly`; Kachel (Symbol, Unterzeile) und Stimmung bei Saiten mit Vorgabe aus `besetzung.toml` (Abschnitt 8.3) | Sopran: 🎤, „Melodie“ |
| je Stimme: Rolle beim Mitklingen (Begleitung, Bass, übrige) und ob sie für sich übt | Klavier = Begleitung, E-Bass = Bass; Gitarre und Klavier üben für sich |
| Melodie-Stimme und Liedtext-Variable (für Silben und Namen der Teile) | `sopran`, `verseOne` |
| Teile des Lernpfads (Takt von–bis) | T1–3, T3–5 … T11–12 |
| Blätter: Kennung, Name, Stimmen | `ueb-sopran` → Sopran |
| Seitenliste des PDFs für die Startseite | „Seiten 1–3 Partitur · 4 Gesang …“ |
| Schüttelei-Karte: Zeilen (Takt von–bis), Ersatz für Silben, freier Hinweistext, Absatz „Für Erwachsene“ | 6 Zeilen zu je 2 Takten; „Ruh,“ in Zeile 5 → „Ruuuh“ |

- Kennung: kurz (`stille-nacht`). Kommt dasselbe Lied in einem anderen Jahr neu, bekommt die Kennung das Jahr
  (`stille-nacht-2027`) – sonst würden Lernpfad-Stand und Daten der beiden vermischt.
- Blätter tragen ihre Kennung im Notensatz selbst (eine Markierung je Blatt in `viewer.ly`), nicht über Stichworte im
  Untertitel.

### 4.3 Erzeugte Dateien

| Datei | neu oder geändert |
|---|---|
| `docs/songs/<kennung>.json` | dazu Taktart samt Schlag, Länge des Auftakts, Rolle je Stimme, Jahr; ohne `chords` und `lyrics` |
| `docs/songs/index.json` | neu: Liederliste (Kennung, Titel, Jahr, Reihenfolge, Herkunft, Tonart, Taktart, Stimmen mit Kachel, PDF samt Seitenzahl, Seitenliste) |
| `docs/viewer/svg/<kennung>-<n>.svg` | wie heute |
| `docs/viewer/<kennung>-schuettelei.html` | statt `docs/viewer/schuettelei.html`, die alte Datei wird gelöscht (B-1 (Karte überschrieben)) |
| `docs/noten/<kennung>-notensatz.pdf` | wie heute |
| `docs/index.html` | die Blöcke der Stücke zwischen zwei Markierungen, vom Werkzeug geschrieben (Abschnitt 6.1) |
| `noten.ly` im Stück-Ordner | fehlende Bundangaben ergänzt (Abschnitt 4.4) – die einzige Quelle, in die das Werkzeug schreibt |

### 4.4 Bundangaben (E-3 (Bundangaben))

- Beim Bauen eines Stücks berechnet das Werkzeug für Gitarre und Ukulelen Saite und Bund jeder Note, die noch keine
  Angabe hat, und schreibt sie in `noten.ly` an die Note (`\3\fr "0"`), so wie sie heute von Hand dort stehen.
  Danach hat jede Note ihre Angabe – in der Quelle, im Druck und auf der Übungsseite. Der Bau meldet, wie viele
  Angaben er ergänzt hat; die Änderung ist im Diff von `noten.ly` zu sehen. Mit `--pruefen` und `--alle` schreibt
  er nicht, sondern meldet fehlende Angaben als Fehler.
- Vorhandene Angaben bleiben unangetastet. Wer eine Note anders greifen will, ändert ihre Angabe in `noten.ly`; das
  Werkzeug überschreibt sie nie.
- Berechnet wird der niedrigste Bund, auf dem der Ton liegt (Gitarre damit in der ersten Lage). Diese Regel trifft
  alle 138 Angaben von Gitarre und beiden Ukulelen in Stille Nacht (vom Agenten `konzept-pruefer` nachgerechnet).
- Die Stelle in `noten.ly` liefert der Export der Notenereignisse (Zeile und Spalte des Tons); geschrieben wird
  zeichengenau so, wie es heute von Hand steht – direkt nach der Dauer, vor Bögen.
- Passt eine vorhandene Angabe nicht mehr zum Ton (Note geändert, Angabe stehen geblieben), bricht der Bau ab und nennt
  Stimme und Takt; nach dem Löschen der Angabe ergänzt sie der nächste Bau neu.
- Der E-Bass bleibt wie heute: Die Tabulatur rechnet LilyPond selbst, im JSON rechnet das Werkzeug.

## 5 Übungsseite und Lernpfad

Die Rechnungen rund um Takt und Zeit (Taktgitter mit Auftakt, Einzählen, Metronom-Schläge, Einrasten beim Tippen,
Taktnummern) und die Namen der gemerkten Einstellungen samt Übernahme wandern aus `viewer.js` in ein eigenes Modul
ohne Browser, damit sie sich mit `node --test` prüfen lassen.

### 5.1 Einstellungen je Stück (B-2)

- Je Stück und Stimme: Tempo, Schleife (Bereich), freies Üben, Spuren, Metronom beim Aufnehmen, Anfangston – auch für
  den Noten-Viewer ohne Stimme. Je Stück: das zuletzt gewählte Blatt im Noten-Viewer.
- Für alle Stücke gleich bleiben Zoom, „Strich folgen“, Mikrofon, Kopfhörer, Kammerton und Thema. Lernpfad-Stand,
  letzte Aufnahme und die Bestwerte im Gesangstrainer sind schon heute je Stück.
- Übernahme: Beim ersten Laden nach dem Update kopiert die Seite einmal alle alten Schlüssel unter `vk.ueben.`
  (`tempo`, `spuren2`, `aufnMetro`, `anfangston`, `frei`, `bereich` je Stimme, auch für `-` = ohne Stimme, und
  `sheet`) zu Stille Nacht und löscht die alten. Es gibt keinen allgemeinen Rückgriff auf alte Schlüssel – sonst
  erbte ein neues Stück wieder die Werte von Stille Nacht. Niemand verliert seine Einstellungen.
- Das Handbuch sagt an mehreren Stellen „je Stimme gemerkt“ (`ueben.html`, `lernpfad.html`, `index.html`); es wird
  im selben Schritt auf „je Stück und Stimme“ nachgezogen.

### 5.2 Taktart und Tempo (B-3)

- Schlag aus `\time`: 6/8, 9/8 und 12/8 zählen in punktierten Vierteln (zusammengesetzt); sonst ist der Schlag die
  Note des Nenners (2/4, 3/4, 4/4 in Vierteln, 2/2 in Halben, 3/8 in Achteln). Andere Taktarten (5/4, 7/8 …) haben
  keine Schlagregel – der Bau bricht ab.
- Metronom und Einzählen unterteilen den Schlag: in drei bei zusammengesetzten, in zwei bei einfachen Taktarten; die
  Schläge sind betont wie heute. Tippen aufs Blatt rastet auf dieselbe Unterteilung.
- Das Tempo meldet LilyPond (beliebige Notenlänge in `\tempo`: `4 = 96`, `4. = 50`, `2 = 60`); das Werkzeug rechnet
  es auf den Schlag um.
- Der Tempo-Regler reicht vom halben bis zum 1,6-fachen Originaltempo – bei Stille Nacht wie heute 25 bis 80. Das
  Handbuch (`ueben.html`) wird nachgezogen.

### 5.3 Auftakt (B-4)

- Takt 1 ist wie im Druck der erste volle Takt. Der Auftakt gehört zu Teil 1: Teil 1 beginnt mit dem Auftakt und
  heißt weiter „… (T1–3)“; die späteren Teile beginnen wie heute am Taktstrich (die Überlappung von einem Takt
  enthält einen Auftakt in der Mitte des Stücks ohnehin).
- Einzählen (E-8 (Einzählen)): ein Takt, der Auftakt ist sein Ende. 4/4 mit Viertel-Auftakt: „1 2 3“, der Auftakt
  kommt auf 4. 6/8 mit Achtel-Auftakt: fünf Achtel, der Auftakt auf der sechsten. Beginnt eine Aufnahme später im
  Stück, wird wie heute ein voller Takt eingezählt.
- Metronom, Betonung, Einrasten, freies Aufnehmen ab Taktanfang und alle Taktnummern (Schleife, Lernpfad,
  Gesangstrainer, „schwierigste Stelle“ in der Bewertung) zählen ab dem Ende des Auftakts; das JSON trägt dessen Länge.
- Töne im Auftakt heißen in der Rückmeldung „Auftakt“ (E-13 (Auftakt-Name)): „Auftakt: zu früh“, „schwierigste
  Stelle: Auftakt“.

### 5.4 Was mitklingt (B-9)

Die Spuren-Gruppen heißen weiter „Leitstimme“, „Begleitung“, „Bass“, „übrige“, werden aber über die Rolle in
`lied.toml` belegt statt über die Kennungen `klavier` und `e-bass`; ebenso Klang und Lautstärke des Basses. Im
Spuren-Fenster steht der Name der Stimme („Klavier“, „E-Bass“); fehlt eine Rolle im Stück, fehlt ihr Regler. Hat ein
Stück weder Begleitung noch Bass, gibt bei „im Tempo“ und „Zusammensetzen“ das Metronom den Takt – wie heute schon bei
Gitarre und Klavier, die für sich üben.

### 5.5 Ohne Angabe eines Stücks (B-11)

Übungsseite und Gesangstrainer nehmen ohne Angabe das erste Stück der Liederliste (neuestes Jahr, Reihenfolge aus
`lied.toml`) statt fest `stille-nacht`.

## 6 Startseite, Gesangstrainer, Schüttelei-Karte

### 6.1 Startseite (E-1 (Startseite))

- Je Stück ein Block: Überschrift mit Titel und Jahr („Stille Nacht, heilige Nacht (2026)“), Herkunft · Tonart ·
  Taktart, Kacheln der Stimmen, Noten-Knöpfe mit Seitenzahl des PDFs, Seitenliste. Die Blöcke schreibt das Werkzeug
  aus der Liederliste in `docs/index.html` – die Seite braucht dafür kein JavaScript.
- Der Übe-Hinweis („Du übst am Notenblatt: Schritt für Schritt, Teil für Teil …“) *(entfällt – Layout E-9 hat ihn gestrichen, Stufe 3 setzt ihn nicht wieder ein)* steht einmal über allen Stücken,
  gleich unter der Überschrift der Seite (E-12 (Übe-Hinweis)).
- Stücke des neuesten Jahrs stehen offen oben, in der Reihenfolge aus `lied.toml`. Stücke früherer Jahre liegen
  darunter eingeklappt unter „Frühere Jahre“. *(Ergänzt 2026-12-27, TD-121:)* Die Inhaltsangabe oben nennt in der Spalte
  „Stücke“ auch sie, immer sichtbar unter der Zwischenüberschrift „Frühere Jahre“ als „Kurztitel (Jahr)“; ein Sprung zu einem
  davon klappt den Aufklapper auf (`docs/js/inhalt.js`).
- Ein neues Stück erscheint, sobald es veröffentlicht ist – ohne Entwurfsstufe (E-7 (Veröffentlichen)).
- Der Satz beim Gesangstrainer lautet künftig (E-11 (Satz Gesangstrainer)): „Mit Sequenzen vom Anfänger bis zum
  Hobbychor, den Tönen deiner Stimme in einem unserer Lieder der Reihe nach, oder frei singen und sehen, welcher Ton
  es ist und wie sauber.“

### 6.2 Gesangstrainer

Die Lied-Auswahl liest die Liederliste statt `LIEDER`: alle Stücke mit Gesangsstimmen, neuestes Jahr zuerst. Ohne
gemerkte Wahl ist das erste Lied der Liste vorgewählt. Kommt ein Titel in zwei Jahren vor, steht das Jahr dahinter
(„Stille Nacht, heilige Nacht (2027) – Sopran“).

### 6.3 Schüttelei-Karte (E-2 (Schüttelei-Karte), E-10 (Kartentexte))

Das Werkzeug erzeugt die Karte aus der Schüttelei-Stimme und dem Liedtext der Melodie; Aussehen wie heute:

- Überschrift „<Kurztitel> – Schüttelei“; Unterzeile für alle Stücke gleich: „Die Vanillekipferl-Combo · Bildkarte
  für den Ei-Chef“; Regel-Kasten („Wenn über einem Wort ein Ei ist: einmal schütteln!“).
- Eine nummerierte Zeile je Kartenzeile aus `lied.toml`, eine Zelle je Silbe; ein Ei über jeder Silbe, auf die ein
  Schüttler fällt, die Silbe dann groß; fällt ein Schüttler in eine gehaltene Silbe, eine Zelle „…“ mit Ei. Ersatz
  für Silben aus `lied.toml` (Stille Nacht: „Ruuuh“ statt „Ruh,“ in Zeile 5 – bewusst gedehnt). Ein Schüttler im
  Auftakt gehört zu Zeile 1. Vier Farben im Wechsel wie heute (rot, orange, blau, grün). Hat eine Zeile mehr als
  zehn Zellen, warnt der Bau (die Zeile bricht nicht um).
- Am Schluss die Hand ✋ mit „still!“. Darunter der Hinweis: Den Satz mit den Zahlen rechnet das Werkzeug – haben alle
  Zeilen gleich viele Eier „Jede Zeile hat n Eier“, weicht nur die letzte ab „– nur die letzte hat m“, sonst die Zahl
  je Zeile –, dann „dann Ei ganz still halten“; der Rest des Hinweises und der Absatz „Für Erwachsene“ sind freier
  Text aus `lied.toml`.

Hat ein Stück keine Schüttelei-Stimme, gibt es weder Kachel noch Karte. Die Übungsseite findet die Eier wie heute;
weil die Karte aus denselben Noten entsteht, passt die Zahl immer.

## 7 Prüfen (B-10)

- `node --test` läuft über alle Stücke unter `docs/songs/` (außer `index.json`): Aufbau (Stimmen, Blätter, Teile),
  Karte (Zahl der Eier = Zahl der Schüttler, Text je Zelle = Silbe oder Ersatz) und künstliche Aufnahme je Stimme
  wie heute für Stille Nacht. Was nur für Stille Nacht gilt (Namen der Teile, Zweiklänge im E-Bass), bleibt ein
  eigener Test. Dazu die Tests des Moduls aus Abschnitt 5 (Taktgitter, Einzählen, Übernahme der Einstellungen).
- Ein kleines Probestück unter `tests/` (4/4 mit Viertel-Auftakt, Gesang, Gitarre, Schüttelei, ohne Klavier und
  E-Bass) wird mit `tools/lied.py --pruefen --docs <Wegwerf-Ordner>` gebaut und geprüft; es erscheint nie auf der
  Seite. Weil das LilyPond braucht, läuft es nicht in `node --test`, sondern bei jedem Umbau am Werkzeug (Skill
  `noten-bauen`) und in jedem Lauf des Agenten `pruefer`.
- `probe.mjs` nimmt das Stück als Angabe.

## 8 Arbeitsweise für Claude (E-6 (Arbeitsweise))

Ein neues Stück wird von Skills, Agenten und Workflows getragen. Der Haupt-Chat fragt und entscheidet mit dem
Besitzer und steuert; Noten, Code und Prüfung machen Agenten. Er schreibt selbst keine Noten, wie bei jeder Umsetzung.

### 8.1 Ablauf

| Schritt | Wer | Was |
|---|---|---|
| 1 Anfrage | Besitzer | „neues Stück: <Titel>“ samt Quellen: Klavierheft als Foto oder PDF, Aufnahme, Liedtext, Akkorde |
| 2 Besetzung klären | Haupt-Chat mit den Skills `neues-stueck` und `entscheidungsrunde` | Fragen als Formular: Tonart (gegen die Lagen aus `besetzung.toml`), wer singt und spielt was, Tempo, Teile des Lernpfads, Schüttelei-Muster, Abweichungen von der Quelle. Die Antworten kommen ins README des neuen Stück-Ordners unter „Besetzung und Entscheidungen“. |
| 3 Bauen und prüfen | Workflow `neues-stueck` | Der Agent `umsetzer` legt den Ordner aus der Vorlage an und schreibt `noten.ly`, Notensatz, Übungsblätter und `lied.toml`. Danach prüfen gleichzeitig der Agent `notenlektor` (musikalisch) und der Agent `pruefer` (technisch). Ihre Befunde gehen an den Umsetzer zurück, höchstens drei Runden. Ergebnis: ein Zweig, beide Urteile und offene Fragen. |
| 4 Rückfragen | Haupt-Chat | Was ein Agent nicht entscheiden darf (Musikalisches, Wortlaut), stellt der Haupt-Chat als Formular; danach geht es mit Schritt 3 weiter. |
| 5 Ausliefern | Haupt-Chat mit dem Skill `veroeffentlichen` | Haben beide Prüfer freigegeben: den Zweig nach `main` übernehmen, veröffentlichen, die Startseite hell und dunkel ansehen. Das Stück steht damit gleich auf der Startseite (E-7 (Veröffentlichen)); der Bericht an den Besitzer nennt die Adresse zum Anhören. |

Workflows starten mehrere Agenten auf einmal und laufen deshalb nur auf das Wort des Besitzers („los“, „Workflow
neues-stueck starten“). Ein Lauf von `neues-stueck` braucht höchstens zehn Agenten.

### 8.2 Skills

| Skill | neu oder geändert | Inhalt |
|---|---|---|
| `neues-stueck` | neu | Ablauf 8.1, die Fragen von Schritt 2, die Vorlage des Stück-Ordners, Start des Workflows |
| `noten-bauen` | geändert | für jedes Stück, mit `tools/lied.py` und dem Ergänzen der Bundangaben (Abschnitt 4.4), Bau des Probestücks bei Umbauten am Werkzeug; dazu die Schreibregeln für `noten.ly`: Variablen und `global`, Silben und Bindebögen, Zweiklänge, Gitarre eine Oktave höher notiert, Schüttler-Noten |
| `seite-ansehen`, `veroeffentlichen`, `probe-auswerten` | geändert | das Stück als Angabe statt fest `stille-nacht` |
| `regie` | geändert | verweist für ein neues Stück auf den Skill `neues-stueck` und den Workflow |

Die Bau-Befehle in `noten-bauen`, `pruefer`, `umsetzer` und den READMEs werden schon mit dem Werkzeug geändert
(Stufe 2), damit Umsetzer und Prüfer der folgenden Stufen mit gültigen Anweisungen arbeiten; der Rest kommt in
Stufe 6.

### 8.3 Agenten und Besetzung

| Agent | neu oder geändert | Aufgabe |
|---|---|---|
| `notenlektor` | neu | Liest ein Stück musikalisch gegen Quelle und Besetzung: Tonumfang jeder Gesangsstimme gegen ihre Lage, Silben unter den richtigen Noten, Akkorde passend zu Melodie und Bass, jeder Takt vollständig, Griffe spielbar (Lagenwechsel, Sprünge), Schüttler auf den Schlägen, Abweichungen von der Quelle. Ändert nichts, liefert nummerierte Befunde mit Takt und Stimme und ein Urteil „Freigabe“ oder „keine Freigabe“. Geht eine Stimme über ihre Lage hinaus, ist das eine Frage an den Besitzer, kein Fehler. |
| `umsetzer` | geändert | legt einen Stück-Ordner aus der Vorlage an und überträgt Noten aus Quellen (Bild, PDF, Text) nach `noten.ly` |
| `pruefer` | geändert | für jedes Stück: baut es, baut das Probestück, prüft Daten, Blätter, Karte und Tests und sieht Startseite und Übungsseite hell und dunkel an |

`besetzung.toml` an der Repo-Wurzel beschreibt die Combo einmal; `lied.toml` nennt nur, wer mitspielt und was
abweicht. Es lesen sie das Werkzeug und der Notenlektor.

- Lagen je Gesangsstimme (E-9 (Stimmlagen)), ohne Namen von Personen, Startwerte von Stille Nacht: Sopran c'–f'',
  Alt 1 h–d'', Alt 2 h–e', Bass F–d. Der Besitzer kann sie jederzeit ändern.
- Instrumente mit Stimmung und Kachel (Symbol, Unterzeile) als Vorgabe für jedes Stück.
- Die Übungsbereiche des Gesangstrainers (`LAGEN` in `docs/js/tonziel.js`) bleiben getrennt – sie sind zum Üben
  gedacht, nicht als Lage der Combo.

### 8.4 Workflows

Gespeichert unter `.claude/workflows/` (der Ordner entsteht in Stufe 6):

| Workflow | Ablauf |
|---|---|
| `neues-stueck` | Schritt 3 aus 8.1: Umsetzer, dann Notenlektor und Prüfer gleichzeitig, Befunde zurück, bis beide freigeben oder drei Runden um sind |
| `stueck-pruefen` | Notenlektor und Prüfer gleichzeitig über ein vorhandenes Stück, etwa nach größeren Notenänderungen oder vor dem Auftritt; ändert nichts |

## 9 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert. Nach jeder Stufe sieht und klingt Stille Nacht wie
vorher.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Fehler) | B-1 Karte je Stück, B-2 Einstellungen je Stück mit Übernahme und Handbuch, B-3 Taktart, Tempo und Tempo-Regler, B-4 Auftakt mit Einzählen (E-8) und „Auftakt“ in der Rückmeldung (E-13); das Modul ohne Browser (Abschnitt 5) – noch mit `build.py` im Stück-Ordner | `node --test` prüft das Modul mit 6/8 ohne Auftakt (wie heute), 4/4 mit Viertel-Auftakt und 6/8 mit Achtel-Auftakt: Taktgrenzen, Taktnummern samt „Auftakt“, Einzählschläge, Metronom-Betonung, Einrasten; die Übernahme mit nachgebildetem Speicher (alte Werte landen bei Stille Nacht, die alten Schlüssel sind weg, ein zweites Stück erbt nichts); `build.py` erzeugt für Stille Nacht dieselben Daten bis auf die neuen Felder; Seite hell und dunkel unverändert |
| Stufe 2 (Werkzeug) | `tools/lied.py` mit `--web`, `--docs`, `--pruefen`, `--alle`; `lied.toml` für Stille Nacht; gemeinsame LilyPond-Teile; Blätter mit Kennung; Rolle je Stimme samt Bass-Klang (B-9); Probestück unter `tests/`; Bau-Befehle in Skills, Agenten und READMEs | Stille Nacht baut mit `tools/lied.py` dieselben Daten, Blätter und dasselbe PDF wie vorher (bis auf die neuen und entfallenen Felder); das Probestück baut in einen Wegwerf-Ordner mit richtigem Auftakt, Takt und Tempo, und bei „im Tempo“ gibt für Sänger das Metronom den Takt |
| Stufe 3 (Liederliste) | `docs/songs/index.json`, Startseite aus der Liste (E-1, E-11, E-12), Gesangstrainer liest die Liste, Vorgabe erstes Stück (B-11) | Startseite sieht mit einem Stück aus wie heute bis auf den Hinweis oben und den neuen Satz, hell und dunkel; mit dem Probestück im Wegwerf-Ordner stehen zwei Blöcke da; Gesangstrainer bietet dieselben Lieder wie vorher |
| Stufe 4 (Bundangaben) | Fehlende Bundangaben berechnen und in `noten.ly` schreiben (E-3, Abschnitt 4.4) | Aus einer Kopie von `noten.ly` von Stille Nacht ohne Bundangaben schreibt der Bau eine Datei, die Zeichen für Zeichen dem Original gleicht; mit allen Angaben bleibt sie unverändert; eine falsche Angabe bricht den Bau mit Stimme und Takt ab; `--pruefen` und `--alle` schreiben nichts |
| Stufe 5 (Karte und Prüfen) | Karte erzeugt (E-2, E-10), Tests über alle Stücke, `probe.mjs`, README | Die erzeugte Karte von Stille Nacht hat dieselben 6 Zeilen, 23 Eier auf denselben Silben und dieselben Texte wie die heutige (samt „Ruuuh“), Seite 10 des PDFs sieht gleich aus; `node --test` prüft jedes Stück |
| Stufe 6 (Arbeitsweise) | `besetzung.toml` (E-9), Skill `neues-stueck`, geänderte Skills, Agent `notenlektor`, geänderte Agenten `umsetzer` und `pruefer`, Workflows `neues-stueck` und `stueck-pruefen` (Abschnitt 8) | Einmalige Abnahme, kein wiederholbarer Test: Probelauf in einem Wegwerf-Zweig – der Workflow `neues-stueck` legt aus dem PDF des Probestücks, in dem ein Ton absichtlich über der Alt-Lage liegt, ein Stück an; der Notenlektor meldet den Ton als Frage; der Prüfer gibt frei; veröffentlicht wird nichts |

**Stufe 1 (Fehler) umgesetzt am 2026-12-21** (Zweig `stueck-fehler`). Abweichungen und Einzelheiten:

- Das Modul heißt `docs/js/uebung.js`, die Tests `tests/uebung.test.mjs` (Taktgitter, Einzählen, Metronom, Einrasten für
  6/8 ohne Auftakt, 4/4 mit Viertel-Auftakt und 6/8 mit Achtel-Auftakt; Übernahme mit nachgebildetem Speicher; dazu
  Anwendung in Lernpfad, Bewertung und Gesangskritik).
- `build.py` liest Taktart, Auftakt und Tempo mit einem regulären Ausdruck aus `global` in `noten.ly` und rechnet das
  Tempo auf den Schlag um; der Export über LilyPond (Abschnitt 4.1) kommt erst mit `tools/lied.py` in Stufe 2. Schon
  jetzt bricht der Bau ab, wenn `global` nicht genau ein `\time`, ein `\tempo` und höchstens ein `\partial` hat oder die
  Taktart keine Schlagregel hat (vorher galt still 50). Die Schlagregel steht doppelt (`schlag_regel` in `build.py`,
  `schlagRegel` im Modul) – in Stufe 2 fällt die Python-Seite mit dem Werkzeug zusammen.
- Neue Felder im JSON: `subdivision` (3 oder 2) und `pickup` (Länge des Auftakts in ganzen Noten, 0 ohne); `time`,
  `barLength` und `beatLength` gab es schon. `chords` und `lyrics` bleiben bis Stufe 2.
- Zeiten bleiben wie im Export (t = 0 ist der Anfang des Auftakts; mit einer Mini-Probe bestätigt: ein `\partial 4` in
  4/4 liefert die Auftaktnote bei t = 0 und den ersten vollen Takt ab t = 0,25).
- Schleifen und Bereiche, die bei Takt 1 beginnen, beginnen mit dem Auftakt davor (wie Teil 1); „schwierigste Stelle:
  Auftakt“ stellt genau den Auftakt als Schleife ein. Ein Tipp in den Auftakt wählt beim Schleife-Wählen Takt 1.
- Das große Einzählen erscheint nur noch bei Aufnahmen (vorher blitzte beim Abspielen für einen Augenblick eine Zahl auf).
- Das Handbuch ist nachgezogen: „je Stück und Stimme“, Tempo-Regler, Einzählen mit Auftakt, „Auftakt“ in der
  Rückmeldung und im Lernpfad.
- Nicht geprüft: ein Stück mit Auftakt auf der echten Seite (Stille Nacht hat keinen; das Probestück kommt in Stufe 2) –
  die Rechnungen sind getestet, der Strich und die Notenzeilen im Blatt mit Auftakt nicht gesehen. Versionsstempel
  nicht gesetzt (setzt die Regie nach dem Merge auf `main`).

**Stufe 2 (Werkzeug) umgesetzt am 2026-12-21** (Zweig `stueck-werkzeug`). Abweichungen und Einzelheiten:

- `tools/lied.py <Stück-Ordner>` mit `--web`, `--docs <Ziel>`, `--pruefen`, `--alle`; `build.py` und `trainer.ly` sind aus
  dem Stück-Ordner weg. Weil Quellen erst in Stufe 4 beschrieben werden, hat `--pruefen` heute keine eigene Wirkung
  (das Werkzeug schreibt nie in die Quellen); mit `--docs` schreibt der volle Bau das PDF nur nach `<Ziel>/noten/`,
  nicht nach `<Stück-Ordner>/pdf/`.
- Feste Dateinamen im Stück-Ordner: `stille-nacht.ly` heißt jetzt `notensatz.ly` (wie in Abschnitt 3), dazu `noten.ly`,
  `viewer.ly`, `lied.toml`, `schuettelei.html`. Die Namen von Notensatz, Viewer und Karte stehen trotzdem in `lied.toml`.
- Gemeinsames LilyPond unter `tools/lilypond/`: `zeitmarken.ily` (Zeitmarken und Blatt-Marke) und `export.ily` (Export der
  Notenereignisse). `export.ily` ist ein eigener, kleiner Export statt des mitgelieferten `event-listener.ly`: dessen
  `tempo`-Zeile liefert `Zahl ÷ Länge` statt der Länge der Schlagnote und taugt nicht zum Umrechnen; dazu gibt der eigene
  Export Zeile und Spalte jeder Note aus (für die Bundangaben in Stufe 4). `trainer.ly` entsteht beim Bauen in einem
  Wegwerf-Ordner.
- Blatt-Kennung: jedes `\bookpart` trägt im `\header` `vkblatt = "<kennung>"` – bei den Blättern aus dem Druck in
  `notensatz.ly` (das Feld ist im PDF unsichtbar), bei den Übungsblättern in `viewer.ly`; das Konzept sagte „je Blatt in
  `viewer.ly`“, aber die Blätter aus dem Druck stehen nun einmal in `notensatz.ly`. Der Titelblock des Viewers
  (`zeitmarken.ily`) schreibt daraus einen unsichtbaren Link `<a xlink:href="vkblatt:…">` ins SVG; das Werkzeug liest und
  entfernt ihn wieder – die SVG-Seiten von Stille Nacht sind byte-gleich wie vorher. Fehlt das Feld, bricht der Bau ab.
  Das Feld `subtitle` der Blätter im JSON entfällt (keine Seite liest es).
- `lied.toml` enthält neben den Angaben dieser Stufe schon die für Stufe 3 (Kachel mit Symbol, Titel und Unterzeile,
  Reihenfolge, Seitenliste) und Stufe 5 (`karte_inhalt`: Zeilen, Ersatzsilben, Hinweis, Absatz „Für Erwachsene“); gelesen und
  geprüft werden davon heute nur die Seitenliste (gegen die Seitenzahl des PDFs, nur beim vollen Bau) und die Kartenzeilen
  (decken sie alle Schüttler ab?). Die Saiten stehen vorerst je Stimme in `lied.toml`; `besetzung.toml` kommt in Stufe 6.
- Aus dem Notensatz gelesen: Titel, Komponist und Dichter (`\header`), Tonart („C-Dur“, „a-Moll“), Taktart und Auftakt
  (`global` in `noten.ly`); das Tempo kommt aus dem Export von LilyPond (`4 = 96`, `4. = 50`, `2 = 60`). Die Regex aus
  Stufe 1 ist weg; `schlag_regel` steht weiter doppelt (Python und `uebung.js`), die Python-Seite lebt jetzt nur noch im
  Werkzeug.
- Abbrüche mit Meldung nach 4.1: Tempo fehlt oder wechselt, Taktartwechsel, Taktart ohne Schlagregel, Wiederholungszeichen
  (`\repeat`, `\alternative`, Taktstriche mit `:`), Vorschlagnoten, Silbenzahl, Bundangabe passt nicht zum Ton (mit Stimme und
  Takt), Blatt ohne oder mit doppelter oder unbekannter Kennung, Kartenzeilen ohne Schüttler, Seitenliste gegen PDF,
  gesperrte Kennungen: `index` und die Namen aus `JE_STIMME`, `JE_STUECK` und `FUER_ALLE` in `docs/js/uebung.js` (das Werkzeug
  liest sie von dort, es gibt keine zweite Liste). Verschärft gegenüber `build.py`: weniger Silben als Noten ist jetzt
  auch ein Fehler (vorher blieben die letzten Noten still ohne Silbe).
- Löschen alter Blätter nur genau `<kennung>-<n>.svg`. `chords`, `lyrics` und `parse_chords` sind weg (keine Seite las sie).
- Rolle je Stimme: im JSON `role` (`begleitung`, `bass`, `uebrige`) und `alone` (übt für sich, nur wenn wahr), dazu `year`
  am Stück. Die Spuren-Gruppen in `viewer.js`, `kurs.js` und `synth.js` hängen daran. Die Gruppe heißt intern jetzt
  `begleitung` statt `klavier`; ein gemerktes `klavier` in `vk.ueben.spuren2…` wird als `begleitung` gelesen. Der Name im
  Spuren-Fenster ist der Name der Stimme oder, bei mehreren, ihre Namen mit „ + “; fehlt die Rolle im Stück, fehlt der
  Regler. `spurenFuer(part, name, song)` nimmt das Stück als dritte Angabe: ohne Begleitung und Bass gibt bei „im Tempo“ und
  „Zusammensetzen“ das Metronom den Takt (Test `tests/spuren.test.mjs`).
- Probestück `tests/probestueck/` (4/4, Viertel-Auftakt, `\tempo 4 = 96`, G-Dur, Gesang, Gitarre, Schüttelei) mit
  `tests/probestueck.py`: baut voll in einen Wegwerf-Ordner und prüft Takt, Auftakt, Tempo, Tonart, Rollen, Blätter, das
  Löschen, alle Abbrüche und – mit Node – Einzählen, Taktgitter und Metronom. Läuft nach jedem Umbau am Werkzeug (Skill
  `noten-bauen`), nicht in `node --test`.
- Belege für „dasselbe wie vorher“: die 16 SVG-Seiten und beide PDFs von Stille Nacht sind im Repo unverändert (Dateien byte-gleich; Text und
  Seitenbilder der PDFs auch einzeln verglichen), die Karte ändert sich nur im Kommentar mit dem Bau-Befehl; das JSON unterscheidet sich nur durch `year`,
  `role`/`alone` je Stimme und die entfallenen Felder `chords`, `lyrics` und `sheets[].subtitle`.
- Bau-Befehle in den Skills `noten-bauen`, `seite-ansehen`, `veroeffentlichen`, den Agenten `pruefer` und `umsetzer`, `regie` und
  den READMEs auf `tools/lied.py` umgestellt (Rest der Skills und Agenten bleibt für Stufe 6).
- Nicht geprüft: Klang und Takt beim echten Abspielen im Browser (nur Rechnung und Gruppenzuordnung getestet), ein
  Aufnahmelauf mit dem Probestück, Firefox und Handy. Versionsstempel nicht gesetzt (setzt die Regie nach dem Merge).

**Stufe 4 (Bundangaben) umgesetzt am 2026-12-21** (Zweig `stueck-bund`, aufgesetzt auf `stueck-werkzeug`). Abweichungen und
Einzelheiten:

- Der Bau (`assign_frets` in `tools/lied.py`) liest für jede Note von Gitarre und Ukulelen ihre Stelle aus dem Export
  (Zeile, Spalte, Datei), prüft die Angabe dahinter und schreibt fehlende (niedrigster Bund, bei Gleichstand die Saite mit
  der kleineren Nummer – kommt bei den Stimmungen hier nicht vor) einmal je Bau in `noten.ly`, bevor Blätter und PDF
  entstehen; die melden also schon den ergänzten Stand. Gemeldet wird „Bundangaben: 138 ergänzt in noten.ly (Gitarre 46,
  …)“, sonst „nichts zu ergänzen“. Schreiben ohne Zeichenumwandlung (Zeilenenden bleiben).
- `export.ily` gibt die Spalte jetzt als Zeichen ab 0 in der Zeile aus (vorher mit Tabulator-Erweiterung, die für die
  Stelle in der Quelle falsch läge) und hängt den Dateinamen der Quelle als achte Angabe an; der Bau bricht ab, wenn ein
  Ton nicht aus `noten.ly` stammt oder nicht unmittelbar in der Variable der Stimme steht (Töne über andere Variablen oder
  Wiederholungen); zwei Töne an einer Stelle sind ebenfalls ein Abbruch, weil sich eine Angabe dort nicht eindeutig setzen
  ließe.
- Eine Angabe zählt nur, wenn sie unmittelbar hinter dem Ton steht (nach der Dauer, vor Bögen). Stehen in der Variable
  mehr Angaben als so gefundene – etwa an der Fortsetzung eines Haltebogens oder am Akkord –, bricht der Bau ab, statt
  sie still zu übergehen (mit der alten Zählung wäre das auch ein Fehler gewesen). Bei einem Haltebogen trägt nur der erste Ton
  die Angabe. Bundangaben an Akkorden sind nicht geprüft.
- `--pruefen` und `--alle` schreiben nie; fehlende Angaben sammelt der Bau über alle Stimmen und bricht dann mit einer
  Zeile je Stimme (Zahl, erste Stelle) ab. Eine falsche Angabe bricht schon vorher mit Stimme und Takt ab, ohne dass
  etwas geschrieben wird. `--docs` allein verhindert das Schreiben nicht (es lenkt nur die Ausgabe um).
- Es gibt keine Obergrenze für den Bund: Ein Ton hoch über den Saiten bekommt einen hohen Bund, nur ein Ton unter der
  tiefsten leeren Saite bricht ab (so wie die Tabulatur-Rechnung).
- Abnahme (wiederholbar in `tests/probestueck.py`, Abschnitt „Bundangaben“): Probestück ohne Angaben → der Bau schreibt
  `noten.ly` zeichengleich wie das Original und meldet 13; mit allen Angaben unverändert und dasselbe JSON; eine fehlende
  Angabe, eine abweichend gesetzte, ein Haltebogen, eine falsche (Abbruch, nichts geschrieben), Angabe an der Haltebogen-
  Fortsetzung (Abbruch); `--pruefen` und `--alle` (mit einer Kopie des Werkzeugs und eigener Wurzel, damit `--alle` nur
  das Probestück findet) schreiben nichts. Mit Stille Nacht von Hand geprüft: 138 Angaben entfernt (Kommentare bleiben),
  der Bau schreibt `noten.ly` Zeichen für Zeichen zurück und erzeugt dieselben Daten und Blätter wie vorher; `noten.ly`
  von Stille Nacht ist im Zweig unverändert.

**Stufe 6 (Arbeitsweise) umgesetzt am 2026-12-21** (Zweig `stueck-arbeit`, aufgesetzt auf `stueck-werkzeug`). Abweichungen und Einzelheiten:

- `besetzung.toml` an der Repo-Wurzel hat `[gesang.<kennung>]` (Name, Art, `lage = [tiefster, höchster Ton]` mit deutschen
  Tonnamen, Kachel) und `[instrument.<kennung>]` (Name, Art, Kachel, Saiten, `bund_in_noten`, Rolle, `allein`). `tools/lied.py`
  liest sie in einer Funktion (`besetzung_vorgaben`, eine Zeile in `lade_stueck`): eine Stimme sucht ihren Eintrag unter ihrer
  Kennung oder unter `vorgabe = "…"`, was sie selbst nennt, gilt vor der Vorgabe, eine Stimme ohne Eintrag nennt alles selbst
  (so bleibt das Probestück unverändert). In `lied.toml` von Stille Nacht stehen nur noch Kennung und Variable je Stimme;
  Daten und Blätter sind byte-gleich wie vorher (`diff -r` gegen einen Bau vor der Änderung). Die Lagen liest das Werkzeug nicht,
  nur der Notenlektor.
- Die Vorlage `tools/vorlage/` ist ein baubares kleines Stück (4/4, Viertel-Auftakt, Sopran, Gitarre, Schüttelei) statt einer
  Datei mit Platzhaltern – so prüft jeder Umbau am Werkzeug auch sie (`tools/lied.py tools/vorlage --pruefen --docs …`).
  Stellen zum Ersetzen heißen „ÄNDERN“ oder `<…>`. Die Gitarre steht dort wie in Stille Nacht (eine Oktave höher notiert,
  `\transpose c c,`); das Probestück schreibt sie noch in Klanghöhe – beides baut.
- Skills: `neues-stueck` neu; `noten-bauen` mit Schreibregeln und der Beschreibung, wie der Bau fehlende Bundangaben ergänzt
  (so, wie Stufe 4 es gebaut hat);
  `seite-ansehen`, `veroeffentlichen`, `probe-auswerten` mit dem Stück als Angabe (`probe.mjs` liest bis Stufe 5 fest
  `stille-nacht.json`, das steht im Skill); `regie` verweist auf `neues-stueck`. Der Skill `neues-stueck` und `seite-ansehen`
  nennen Startseite und Blöcke je Stück so, wie sie nach Stufe 3 aussehen.
- Agenten: `notenlektor` neu (nur Lesen, Urteil „Freigabe“ oder „keine Freigabe“; Fragen an den Besitzer – etwa eine Lage-Überschreitung –
  stehen getrennt von den Befunden und blockieren die Freigabe nicht); `umsetzer` mit dem Abschnitt „Ein neues Stück anlegen“;
  `pruefer` baut jedes betroffene Stück, das Probestück und die Vorlage und sieht Startseite und Übungsseite an.
- Workflows `.claude/workflows/neues-stueck.js` und `stueck-pruefen.js` (Format nach dem Skill `workflow-authoring`: `export const meta`,
  `agent`, `parallel`, `phase`). `neues-stueck` nimmt `args` mit `kurzname`, `titel`, `ordner`, `kennung`, `quellen` und `entscheidungen`
  (Antworten aus Schritt 2) und ruft die Agenten über `agentType` auf. Ein Workflow-Agent kann keinem anderen Agenten Nachrichten
  schicken: Die Befunde gehen deshalb an einen **neuen** Umsetzer, der im vorhandenen Zweig und Worktree weiterarbeitet. Höchstens
  3 Prüfrunden und neun Agenten (1 Umsetzer, 3 × 2 Prüfer, 2 × Nachbessern). `args.weiter` (`worktree`, `antworten`) führt den Zweig nach
  Schritt 4 (Rückfragen) fort. `stueck-pruefen` nimmt `ordner` (und optional `zweig`, `worktree`, `quellen`).
- **Nicht ausgeführt: die Abnahme.** Workflows laufen nur auf das Wort des Besitzers; der Probelauf im Wegwerf-Zweig mit dem Ton über der
  Alt-Lage steht noch aus. Statt seiner prüft `tests/arbeitsweise.test.mjs` statisch (Teil von `node --test`): die Workflow-Skripte sind
  gültige Skripte mit Kopf und passenden Phasen, die Agenten (`agentType`) und Skills, die sie nennen, gibt es, jede Skill- und Agent-Datei
  trägt ihren Namen, die Pfade in Backticks existieren, die Vorlage ist vollständig. Mit nachgebildeten `agent()`/`parallel()` einmal
  durchgespielt (Freigabe in Runde 1: 3 Agenten; nie Freigabe: 9 Agenten, 3 Runden; `weiter`; fehlende `args`).
- `tests/probestueck.py` kopiert für den `--alle`-Abschnitt (Stufe 4) auch `besetzung.toml` in die Wurzel der Werkzeugkopie.
- Nicht geprüft: ob die Agenten mit den neuen Anweisungen ein echtes Stück sauber anlegen (kein Probelauf); ob `agentType` für selbst
  definierte Agenten im Workflow-Werkzeug wie erwartet aufgelöst wird.

**Stufe 5 (Karte und Prüfen) umgesetzt am 2026-12-21** (Zweig `stueck-karte`, aufgesetzt auf `stueck-bund`, danach `main` mit Stufe 6 eingemergt).
Abweichungen und Einzelheiten:

- Die Karte baut `tools/karte.py` (reine Funktionen: `karte_html`, Fehler als `KarteFehler`, Warnungen als Liste); `tools/lied.py` ruft sie
  nach dem Export der Notenereignisse auf und schreibt `docs/viewer/<kennung>-schuettelei.html`, auch bei `--web`. Das PDF druckt
  Chrome aus derselben erzeugten Datei (Seite 10). `schuettelei.html` im Stück-Ordner, die Vorlage und das Probestück sowie das Feld `karte` in
  `lied.toml` sind weg; `karte` in einer `lied.toml` ist ein Abbruch („`karte` entfällt“). Ein Stück braucht `[karte_inhalt]` mit `zeilen`
  nur, wenn es eine Schüttelei-Stimme hat; mehr als eine Schüttelei-Stimme ist ein Abbruch.
- Zellen: je Silbe der Melodie (Trennstrich weg) eine Zelle, ein Schüttler auf dem Einsatz einer Silbe setzt das Ei und macht sie groß, jeder
  andere Schüttler (gehaltene Silbe, aber auch Pause der Melodie) eine Zelle „…“ mit Ei an seiner Stelle. Ersatz gilt für alle Zellen mit dieser
  Silbe in der Zeile; ein Ersatz, der zu keiner Silbe passt, ist ein Abbruch. Silben in Takten, die in keiner Kartenzeile liegen, fehlen auf der Karte
  (nur ein Schüttler dort ist ein Abbruch). Der zweite Ton eines Zweiklangs im Schüttler zählt nicht doppelt.
- Der Satz mit den Zahlen (Wortlaut vom Konzept nicht ganz festgelegt, so gewählt): alle Zeilen gleich → „Jede Zeile hat n Eier, dann Ei ganz still
  halten.“; nur die letzte weicht ab → „Jede Zeile hat n Eier – nur die letzte hat m, dann …“ (wie heute); sonst „Die Zeilen haben a, b, c Eier, dann …“.
  „1 Ei“ im Singular. Die Warnung bei mehr als zehn Zellen zählt die Hand ✋ der letzten Zeile mit.
- Belege „dasselbe wie vorher“: die erzeugte Karte von Stille Nacht unterscheidet sich von der handgeschriebenen nur im Kommentar am Anfang (jetzt
  „erzeugt … nicht von Hand ändern“) und in den Zeilenumbrüchen im Absatz „Für Erwachsene“ (lied.toml hat ihn als einen Absatz); gerendert ist sie
  Pixel für Pixel gleich (Chrome, 900 × 1250), beide PDFs sind byte-gleich wie vorher, also auch Seite 10. 6 Zeilen, 23 Eier, „Ruuuh“.
- Tests: `tests/stuecke.mjs` (Stücke, Karte lesen, kleiner Leser für `karte_inhalt` in `lied.toml`), `tests/stuecke.test.mjs` (Aufbau, Blätter,
  Teile, Karte je Stück), `tests/trainer.test.mjs` und der Lernpfad-Test in `tests/kurs.test.mjs` laufen über alle Stücke unter `docs/songs/`
  (außer `index.json`); `tests/stille-nacht.test.mjs` hat, was nur dort gilt (Namen der Teile, Zweiklänge im E-Bass, Karte mit „Ruuuh“, drei
  Sonderfälle der Bewertung). `tests/probestueck.py` prüft die Karte des Probestücks (Zellen, Ersatz, Ei, „…“, Auftakt, Warnung, ohne Schüttelei,
  Abbrüche) und lässt `stuecke.test.mjs` und `trainer.test.mjs` mit `VK_DOCS` und `VK_STUECKE` gegen das gebaute Probestück laufen.
- `probe.mjs` nimmt `--stueck <kennung>` (ohne Angabe das einzige Stück; bei mehreren ist sie Pflicht); der Skill `probe-auswerten` nennt den neuen
  Aufruf. Weitere Stellen in `.claude/`, die `schuettelei.html` im Stück-Ordner nannten (`noten-bauen`, `neues-stueck`, `pruefer`, Workflow
  `neues-stueck`), sind nachgezogen. README und Stück-README beschreiben die erzeugte Karte.
- Nicht geprüft: das echte Üben auf der Karte mit Aufnahme im Browser (die Seite findet die Eier wie vorher, gesehen nur das Bild), Firefox und Handy.
  Versionsstempel nicht gesetzt (er hängt am Inhalt von `viewer/*.html` und ist nach dem Merge ohnehin zu erneuern).

**Stufe 3 (Liederliste) umgesetzt am 2026-12-21** (Zweig `stueck-liste`, aufgesetzt auf `layout-start`, danach `main` mit Stufe 5 und dem Pedal eingemergt). Abweichungen und Einzelheiten:

- `tools/lied.py` schreibt `docs/songs/index.json` (`{"stuecke": […]}`; je Eintrag `id`, `title`, `kurztitel`, `year`, `order`, `credits`, `key`,
  `time`, `parts` mit `id`, `name`, `kind` und `tile` (`icon`, `title`, `sub`), `pdf` (`file`, `pages`) und `pages`, die Seitenliste) und die
  Blöcke in `docs/index.html` zwischen `<!-- stuecke:anfang … -->` und `<!-- stuecke:ende -->`; das Markup eines Blocks ist
  Zeichen für Zeichen das von Layout Stufe 4 (der Block von Stille Nacht ist byte-gleich wie vorher). Das Schreiben liegt in eigenen
  Funktionen (`listeneintrag`, `liederliste_schreiben`, `startseite_schreiben` …), `bauen()` gibt nur den Eintrag zurück; geschrieben wird einmal
  am Ende von `main`, nach allen Stücken – ein Abbruch beim Bau lässt Liste und Seite unberührt.
- **Liste und Einzelbau:** ein Einzelbau ersetzt nur den Eintrag seines Stücks und lässt die anderen stehen, soweit ihr `<kennung>.json` im Ziel noch da
  ist; `--alle` schreibt die Liste neu aus den gebauten Stücken. Deshalb stehen im Wegwerf-Ordner `--docs` (eine Kopie von `docs/`) nach dem Bau
  des Probestücks zwei Blöcke da. Fehlt `index.html` im Ziel (Wegwerf-Ordner ohne Seite), wird die Seite übergangen; in `docs/` ist das ein Fehler.
  Auch fehlende Markierungen sind ein Abbruch; die Seite bleibt dann unverändert.
- **Überschrift mit Jahr:** Abschnitt 6.1 nennt „Stille Nacht, heilige Nacht (2026)“, die Abnahme dieser Stufe verlangt aber, dass die Startseite mit einem Stück
  aussieht wie vorher. Annahme: das Jahr steht in der Überschrift nur bei Stücken früherer Jahre und wenn derselbe Titel in zwei Jahren vorkommt (wie im
  Gesangstrainer, 6.2); das neueste Jahr bleibt ohne. Zum Umstellen: `titel_mit_jahr` in `tools/lied.py`.
- **Frühere Jahre:** `<details class="pdf-liste fruehere"><summary>Frühere Jahre</summary> …`, ohne neue CSS-Regel (dieselbe Gestalt wie „Was steht im PDF?“).
- **Übe-Hinweis:** steht nicht über den Stücken, weil Layout E-9 den Absatz „Du übst am Notenblatt …“ gestrichen hat (E-12 sagt nur, wo er stünde).
  Der Satz beim Gesangstrainer lautet wörtlich nach E-11.
- **Neue Pflichtangaben:** jede Stimme braucht `symbol`, `kachel` und `unterzeile` (aus `besetzung.toml` oder selbst), das Stück `seiten` (nicht leer); der Eintrag
  in der Liste nimmt die Zahl der PDF-Seiten aus der Seitenliste, die beim vollen Bau gegen das PDF geprüft wird.
- **Gesangstrainer und Vorgabe:** neues Modul `docs/js/liste.js` (reine Funktionen: `erstesStueck`, `gesangsStuecke`, `liedTitel`, `kopfName`, dazu `ladeListe`; Tests
  `tests/liste.test.mjs`). `LIEDER` in `gesang.js` entfällt; ohne gemerkte Wahl ist das erste Lied der Liste vorgewählt (`lied` ist vorbesetzt mit leer, eine
  schon gemerkte Wahl bleibt gültig). `viewer.js` nimmt ohne `song` das erste Stück der Liste (5.5). Ein Aufruf des Gesangstrainers mit `part` ohne `song` nimmt es auch.
- **Kurzname (Annahme der Regie, Layout L-14):** `kurzname` je Stimme in `besetzung.toml` (dort für beide Ukulelen: „Ukulele“) oder `lied.toml`; im Stück-JSON `short`.
  Die Kopfleiste zeigt am Handy (bis 599px, `matchMedia`) den Kurzname, sonst wie bisher den Namen ohne Klammer; keine CSS-Änderung. Im Tooltip steht weiter der volle Name.
- Probestück-Test (`tests/probestueck.py`, Abschnitt „Liederliste und Startseite“): zwei Blöcke, gleiches Jahr ohne Aufklapper, älteres Jahr unter „Frühere Jahre“,
  gleicher Titel in zwei Jahren, zweiter Bau ändert nichts, Abbruch ohne Markierungen, ohne Kachel, ohne Seitenliste, `--alle` schreibt die Liste frisch.
- Nachgezogen aus der Prüfung der Layout-Stufen 2 und 4 (Handbuch `einstellungen.html`): „zuletzt geöffnete Stimme“ unter „Was gemerkt wird“, Kammerton im Gesangstrainer „unter ‚ändern ▾‘, zuunterst“.
- Nicht geprüft: Firefox und Handy; die Aufklapp-Darstellung „Frühere Jahre“ nur in Chrome (Bild vom Probestück mit Jahr 2025); der Gesangstrainer mit zwei Liedern nur über die
  Optionsliste im DOM (kein Singen). Versionsstempel nicht gesetzt (setzt die Regie nach dem Merge); die neuen Importe von `liste.js` tragen den Stempel von `main`.

## 10 Entscheidungen

Entschieden am 2026-12-21 (drei Formulare im Chat, nach dem Review des Codes und der Zweitmeinung des Agenten
`konzept-pruefer`). Offen ist nichts.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Startseite) | Wie sollen mehrere Stücke auf der Startseite stehen? | **Je Stück ein Block, aus der Liederliste erzeugt; das neueste Jahr oben, frühere Jahre eingeklappt unter „Frühere Jahre“** (Abschnitt 6.1) – statt Stückwahl-Knöpfen mit den Kacheln darunter, statt allen Stücken gleichrangig ohne Einklappen. Formular, ohne Kommentar. |
| E-2 (Schüttelei-Karte) | Wie soll die Karte für ein neues Stück entstehen? | **Aus Noten und Liedtext erzeugt, Aussehen wie heute** (Abschnitt 6.3) – statt weiter von Hand mit Prüfung der Eierzahl. Formular, ohne Kommentar. |
| E-3 (Bundangaben) | Saite und Bund bei Gitarre und Ukulelen: automatisch oder von Hand? | **Automatisch berechnet und an jede Note in `noten.ly` geschrieben; vorhandene Angaben bleiben** (Abschnitt 4.4). Besitzer: „schon automatisch berechnen – aber dann zu jeder Note dazu schreiben“ – statt Angaben nur dort, wo anders gegriffen wird. *(Geändert am 2026-12-21 – vorher: weiter jede Note von Hand, im Formular gewählt.)* |
| E-4 (Umfang) | Wie weit soll für neue Stücke umgebaut werden? | **Konzept, Umsetzung in Stufen** (Abschnitt 9) – statt nur die Fehler zu beheben oder nur eine Checkliste. Formular, ohne Kommentar. Die im Formular genannte Stufe 2 ist hier in Stufe 2 (Werkzeug) und Stufe 3 (Liederliste) geteilt, damit jede Stufe einzeln prüfbar bleibt; mit der geänderten E-3 kommt Stufe 4 (Bundangaben) dazu, mit E-6 Stufe 6 (Arbeitsweise). |
| E-5 (Technik) | Von Claude entschieden, im Chat genannt; der Besitzer kann widersprechen | **Karte je Stück (B-1), Einstellungen je Stück mit einmaliger Übernahme nur für Stille Nacht (B-2), Taktart und Tempo aus LilyPond, Tempo-Regler halbes bis 1,6-faches Originaltempo, Abbruch bei nicht unterstützten Taktarten, Wechseln und Wiederholungen (B-3), Auftakt zu Teil 1 und Takt 1 = erster voller Takt, alle Raster ab dem Ende des Auftakts (B-4), ein Werkzeug `tools/lied.py` mit `lied.toml`, `--docs` und `--pruefen`, Löschen nur genau passender Blätter, Kennung `index` gesperrt, `chords` und `lyrics` entfallen (B-5), Rolle je Stimme samt Bass-Klang (B-9), Rechnungen in einem Modul ohne Browser mit Node-Tests, Probestück ab Stufe 2, Tests über alle Stücke (B-10), erstes Stück der Liste als Vorgabe (B-11), Jahr im Gesangstrainer bei gleichem Titel, `besetzung.toml` nur für Werkzeug und Notenlektor.** Ergänzt nach der Zweitmeinung des Agenten `konzept-pruefer`. |
| E-6 (Arbeitsweise) | Ohne Frage, vom Besitzer verlangt | **Ein neues Stück wird von Workflows, Agenten und Skills getragen** (Abschnitt 8). Besitzer: „das ganze soll natürlich durch workflows, agents, skills unterstützt werden“. Die Aufteilung hat Claude gewählt: Skill `neues-stueck`, Agent `notenlektor`, Workflows `neues-stueck` und `stueck-pruefen`, `besetzung.toml`. |
| E-7 (Veröffentlichen) | Ein neues Stück erst als Entwurf oder gleich auf die Startseite? | **Gleich auf die Startseite**, sobald Notenlektor und Prüfer freigegeben haben; der Bericht nennt die Adresse zum Anhören (Abschnitt 8.1) – statt erst als Entwurf, bis der Besitzer „frei“ sagt (Claudes Empfehlung). Formular, ohne Kommentar. |
| E-8 (Einzählen) | Wie wird vor einem Stück mit Auftakt eingezählt? | **Ein Takt, der Auftakt ist sein Ende** – bei 4/4 mit Viertel-Auftakt „1 2 3“, Auftakt auf 4 (Abschnitt 5.3) – statt eines ganzen Takts und dann bis zum Auftakt. Formular, ohne Kommentar. |
| E-9 (Stimmlagen) | Woher kommen die Lagen, gegen die der Notenlektor prüft? | **Je Gesangsstimme in `besetzung.toml`, Startwerte von Stille Nacht (Sopran c'–f'', Alt 1 h–d'', Alt 2 h–e', Bass F–d), ohne Namen von Personen; darüber hinaus ist eine Frage, kein Fehler** (Abschnitt 8.3) – statt Vorgabe durch den Besitzer oder der Übungsbereiche des Gesangstrainers. Formular, ohne Kommentar. |
| E-10 (Kartentexte) | Wie entstehen die handgeschriebenen Texte der Karte? | **Wie heute: Ersatzsilbe „Ruuuh“ im Stück eingetragen, Unterzeile für alle Stücke gleich, die Zahl der Eier im Hinweis gerechnet, der Rest freier Text je Stück** (Abschnitt 6.3) – statt nur des Liedtexts ohne Ersatzsilben. Formular, ohne Kommentar. |
| E-11 (Satz Gesangstrainer) | Wie lautet der Satz beim Gesangstrainer auf der Startseite? | **„… den Tönen deiner Stimme in einem unserer Lieder der Reihe nach …“** (Abschnitt 6.1) – statt der Titel des neuesten Jahrs. Formular, ohne Kommentar. |
| E-12 (Übe-Hinweis) | Wo steht der Übe-Hinweis bei mehreren Stück-Blöcken? | **Einmal, über allen Stücken** (Abschnitt 6.1) – statt in jedem Block oder nur im ersten. Formular, ohne Kommentar. |
| E-13 (Auftakt-Name) | Wie heißen Töne im Auftakt in Rückmeldung und Lernpfad? | **„Auftakt“** („Auftakt: zu früh“, „schwierigste Stelle: Auftakt“; Teil 1 heißt weiter „… (T1–3)“) (Abschnitt 5.3) – statt „Takt 0“ oder zu Takt 1 gezählt. Formular, ohne Kommentar. |
