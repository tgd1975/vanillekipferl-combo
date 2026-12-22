# Konzept: Mundharmonika als Stimme

Stand: 2026-12-22 · Status: **umgesetzt** (Stufe 1, TD-69, 2026-12-22) · betrifft `besetzung.toml`,
`tools/lied.py`, `tools/lilypond/`, `stille-nacht-heilige-nacht-2026/`, `docs/` (Startseite, Übungsseite, Trainer,
Abzeichen, Handbuch), `tests/`

## 1 Ziel

Die Combo bekommt eine Mundharmonika: eine diatonische Mundharmonika in C mit zehn Kanälen (Richter-Stimmung) spielt
bei „Stille Nacht“ die Melodie mit – gleichberechtigt mit den anderen Stimmen, also mit eigener Kachel, eigenem
Blatt, Lernpfad, Trainer und Abzeichen. Gespielt wird sie von jemandem, der keine Noten liest: ihr Blatt zeigt Löcher
statt Noten.

Nicht Ziel: Bending, andere Tonarten der Mundharmonika, chromatische Mundharmonika, Akkordspiel.

## 2 Das Instrument

| Loch | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| pusten | c' | e' | g' | c'' | e'' | g'' | c''' | e''' | g''' | c'''' |
| ziehen | d' | g' | h' | d'' | f'' | a'' | h'' | d''' | f''' | a''' |

- Die Belegung steht **einmal als Daten** bei der Besetzung; eine andere Tonart wäre eine andere Tabelle.
- Jeder Ton der Löcher 4 bis 10 hat genau eine Stelle, die Lochangabe lässt sich also aus dem Ton rechnen und gegen
  den Ton prüfen. Nur g' gibt es zweimal (Loch 2 ziehen, Loch 3 pusten).
- Ein Ton, den das Instrument ohne Bending nicht hat, ist ein Fehler beim Prüfen des Stücks.

## 3 Die Schreibweise („Lochzeile“)

Wie in gängigen Lehrbüchern für Kinder: **die Zahl ist das Loch, ein Minus davor heißt ziehen, ohne Minus pusten**
(`6` und `−6`). Die Länge des Strichs unter der Zahl ist die Länge des Tons; darunter steht die Silbe des Liedtexts.

- Das Blatt der Stimme (PDF-Einzelstimme und Viewer) ist diese Lochzeile mit **großen** Zahlen – keine Notenlinien,
  keine Notenköpfe, keine Akkordnamen. Takte sind erkennbar getrennt und nummeriert.
- Schwarzweiß druckbar: Pusten und Ziehen unterscheidet allein das Minus, keine Farbe.
- Ein Stück kann Takte als „leichte Takte“ nennen; sie sind auf dem Blatt grau hinterlegt, damit Anfänger nur diese
  spielen und sonst mitsingen.
- In der Partitur steht die Stimme als gewöhnliche Notenzeile mit der Lochangabe über jeder Note (wie die
  Bundangaben der Gitarre).

## 4 Stille Nacht

Die Melodie des Soprans eine Oktave höher (klingend c''–f'''), Löcher 4 bis 9:

| Takt | Löcher |
|---|---|
| 1 | `6 −6 6 5` |
| 2 | `6 −6 6 5` |
| 3 | `−8 −8 −7` |
| 4 | `7 7 6` |
| 5 | `−6 −6 7 −7 −6` |
| 6 | `6 −6 6 5` |
| 7 | `−6 −6 7 −7 −6` |
| 8 | `6 −6 6 5` |
| 9 | `−8 −8 −9 −8 −7` |
| 10 | `7 8` |
| 11 | `7 6 5 6 −5 −4` |
| 12 | `4` |

Leichte Takte: 1, 2, 6 und 8 (viermal dieselben vier Töne). Schwer sind die Takte 3 und 9 (Löcher 8 und 9 gezogen)
und der Lauf in Takt 11.

## 5 Website und Trainer

- Kachel „Mundharmonika“ auf der Startseite, Übungsseite mit Lernpfad wie jede Melodiestimme, Abzeichen je Stück und
  Stimme.
- Der Trainer bewertet die Tonhöhe über das Mikrofon wie bei den anderen Melodiestimmen, mit dem Suchbereich des
  Instruments. Ein falscher Ton darf nie als richtig gelten.
- Die Erkennung ist nur mit künstlichen Tönen geprüft. Nach dem Veröffentlichen folgt eine Probe mit dem echten
  Instrument (Mikro-Check „Probe aufnehmen“, Skill `probe-auswerten`); was sie zeigt – etwa zwei Löcher zugleich oder
  die höhere Stimmung von Mundharmonikas –, wird danach nachgeschärft.

## 6 Stufen der Umsetzung

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Stimme und Lochzeile) | Stimmenart mit Belegung, Lochzeile als Blatt, Zeile in der Partitur, Stille Nacht, Kachel, Lernpfad, Trainer, Abzeichen, Handbuch | Die Lochzeile zeigt alle zwölf Takte mit großer Lochzahl, Minus, Strichlänge und Silbe, die leichten Takte hinterlegt; jede Lochangabe ergibt nach der Belegung den notierten Ton (Test); ein falscher Ton wird nicht als richtig gewertet (Test mit künstlichen Tönen); Probestück und alle Stücke bauen; die geschützten Stücke bauen in der Action des privaten Repos |

## 7 Entscheidungen

Entschieden am 2026-12-22 (im Chat und Formular im Chat). E-6 bis E-9 kamen nach der ersten Umsetzung dazu (Formular im Chat, 2026-12-22). Offen ist nichts mehr.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Umfang) | Nur ein Blatt oder eine ganze Stimme? | **Gleichberechtigt** – „wir fügen sie gleichberechtigt hinzu“; in einer Stufe. |
| E-2 (Blatt) | Notenblatt mit Lochzahlen oder Lochzeile ohne Noten? | **Lochzeile wie im Lehrbuch** (Abschnitt 3). |
| E-3 (Takte) | Alle Takte oder nur die leichten? | **Alle, die leichten markiert.** |
| E-4 (Lage) | In welcher Lage spielt sie? | **Eine Oktave über dem Sopran**, Löcher 4 bis 9 – dort liegt die Melodie in C ohne Bending. |
| E-5 (Name) | Wie heißt die Stimme? | **„Mundharmonika“** – wie überall in der Besetzung steht, was die Stimme ist, nicht wer sie spielt. |
| E-6 (Atemzeichen) | Sollen Atemzeichen aufs Blatt? | **„Ja, nach 2, 4, 6, 8“** – ein kleines Komma am Taktstrich nach den Takten 2, 4, 6 und 8 von Stille Nacht; die Pause in Takt 10 bleibt dort die Atemstelle. Wo sie stehen, gehört ins Stück (`atem_nach` in `lied.toml`, wie `leichte_takte`); die Legende erklärt es in einem Satz; `--pruefen` lehnt Takte ab, die es nicht gibt. |
| E-7 (Strophen) | Was steht für Strophe 2 und 3? | **„Hinweis im Kopf“** – ein Satz im Kopf des Blatts: „Bei Strophe 2 und 3 dieselben Löcher.“ Er steht als Angabe im Stück (`lochzeile_hinweis` in `lied.toml`), nicht aus der Strophenzahl abgeleitet (der Liedtext führt nur eine Strophe). |
| E-8 (Handy) | Soll die Lochzeile am Handy anders umbrechen? | **„Ein Takt je Zeile am Handy“** – auf schmalen Bildschirmen (unter 700 px, hochkant und quer) zeigt die Übungsseite die Lochzeile mit einem Takt je Zeile, ohne seitliches Wischen; Tablet und PDF bleiben bei zwei Takten je Zeile. |
| E-9 (Symbol) | Welches Symbol trägt die Kachel? | **„🎵 Note“** statt 🎶 (ein Mundharmonika-Emoji gibt es nicht; 🎶 wirkte auf dem orangen Grund blass). |

## Umgesetzt am 2026-12-22

Stufe 1 (Stimme und Lochzeile) ist umgesetzt. Abweichungen von der Planung (alle technisch):

- **Die Lochzeile entsteht nicht in LilyPond**, sondern in Python (`tools/lochzeile.py`): ein LilyPond-Versuch (Notenhälse und Hilfslinien, ein Abstand nach
  Notenwert, überlappende Sechzehntel, graue Takte nur mit Mühe) war unordentlich. Das SVG trägt dieselben Zeitmarken (`data-t`, `data-k`, `data-sys`) wie ein
  LilyPond-Blatt, die PDF-Seite druckt Chrome aus demselben SVG (wie bei der Schüttelei-Karte). Die Partitur setzt die Stimme weiter mit LilyPond.
- **Die Lochangaben stehen von Hand in den Noten** (`g''8\loch "6"`); der Bau prüft jede gegen die Belegung und schlägt bei einer falschen oder fehlenden das richtige
  `\loch` vor, trägt aber nichts selbst ein (anders als die Bundangaben).
- **`leichte_takte`** steht in `lied.toml` (oberste Ebene), nicht in `noten.ly`.
- **Seitenreihenfolge im PDF:** Partitur 1–3, Stimmen 4–9, Mundharmonika-Lochzeile 10, Schüttelei-Karte 11; die Stimme steht auf der Startseite vor der Gitarre, in der Partitur nach dem Bass-Gesang.
- **`range` der Stimme** (Suchbereich der Tonerkennung) kommt aus der Belegung: c′ bis c′′′′ (MIDI 60–96); `erkennung.js` ändert nur `rangeFor`.
- **Bewertung:** die Mundharmonika wird wie der Gesang nach gehaltener Tonhöhe beurteilt, aber ohne Oktavfreiheit und mit `knapp: 75` Cent (ein Halbton daneben ist „falsch“, nicht „knapp“);
  `bewertung.js` bricht bei einer unbekannten Stimmenart ab, statt still die Tasten-Regel zu nehmen.
- **Klang:** ein neues Klangbild „Zungen“ (`reed`, zwei leicht verstimmte Sägezähne mit Tiefpass) in `synth.js`; die Kachel trägt das Symbol 🎵 (E-9).
- **Der Anfangston ist bei der Mundharmonika vorgewählt** (wie beim Gesang, `viewer.js`, Spuren-Dialog „Anfangston vor dem Einzählen“); der Knopf „Stimmgerät/Anfangston“ bleibt Gesang und Saiten vorbehalten.
- Das Werkzeug prüft zusätzlich: Ton ohne Bending, Lochangabe fehlt oder passt nicht, Akkord, `leichte_takte` außerhalb der Takte oder ohne Mundharmonika-Stimme, `[[blatt]]` mit der Kennung der Mundharmonika; dazu das dritte Probestück `tests/probestueck-mundharmonika/`.
- **E-6 bis E-9 (Aussehen):** Das Atemzeichen ist ein fettes Komma (Schrift 40) links oben am Taktstrich, innerhalb der Zeile – über der Zeile liegt die Lücke für den Rückmelde-Streifen. Der Satz zu Strophe 2 und 3 und die Legende umbrechen nach Breite; der Kopf wird entsprechend höher. Die schmale Fassung erzeugt der Bau mit (`pagesNarrow` im Blatt des Lied-JSON, ein Takt je Zeile, auch der Auftakt eine Zeile); der Viewer lädt beim Drehen des Geräts die passende Fassung nach (stoppt dabei ein laufendes Abspielen) und nimmt ohne gemerkte Größe die Vorgabe der neuen Breite. Die Schritte „Zeile n“ des Lernpfads zählen immer die Zeilen der breiten Fassung (`lines` im Blatt), damit Fortschritt und Zahl der Schritte auf jedem Gerät dieselben sind.
