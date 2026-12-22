% ============================================================================
%  <Titel des Stücks> – Noten aller Stimmen (<Tonart>, <Taktart>)            ← ersetzen
%  Wird eingebunden von notensatz.ly (PDF), viewer.ly (Web-Viewer) und der trainer.ly, die tools/lied.py beim
%  Bauen erzeugt (Web-Trainer).
%
%  Schreibregeln (Skill noten-bauen): Jede Stimme ist eine Variable, deren Name in lied.toml steht. `global` trägt
%  Tonart, Taktart, Tempo mit Metronomangabe (\tempo "Text" 4 = 96) und bei Auftakt \partial. Liedtext in
%  `verseOne`, Silben mit `--`; ein Bindebogen ( ) oder ein Haltebogen ~ fasst Noten zu einer Silbe zusammen.
%  Gitarre/Ukulele: g'8\3\fr "0" = Saite 3 (Kreis), Bund 0 (Zahl); die Gitarre klingt eine Oktave tiefer als
%  notiert: in der Variable steht der Ton eine Oktave höher und `\transpose c c,` setzt ihn herunter (Schlüssel
%  treble_8 im Satz); die Saiten und Bünde gelten für den klingenden Ton. Zweiklänge: <c' e'>4.
%  Schüttler: je eine Note c pro Schlag mit Akzent (c4->), Pausen dazwischen.
%  Statt Bundangaben: Lage und Fingersatz (lied.toml: bund_in_noten = false). Finger -0 … -4 an der Note
%  (fis'4-1 e'4-0), Lage als römische Zahl, wo sie wechselt (fis'4-1 \lage "II"), Halb-Barré als Klammer über die
%  gehaltenen Noten (\halbBarre "VII" vor der ersten Note, \startTextSpan und \stopTextSpan an der ersten und letzten);
%  die Hilfsfunktionen `lage` und `halbBarre` aus tests/probestueck-instrumental/noten.ly hier einfügen.
%  Mundharmonika (Lochzeile statt Noten, Stimme `mundharmonika` in lied.toml): hinter jeder Dauer, vor Bögen, die Lochangabe
%  g''8\loch "6" (pusten) oder d'''8\loch "-8" (ziehen; ein Haltebogen-Ton trägt sie nur am ersten Ton) – die Funktion `loch`
%  aus Stille Nacht (noten.ly) hier einfügen. Die Stimme steht eine Oktave über der Melodie (C-Dur-Harmonika, Löcher 4–9);
%  der Bau prüft jede Angabe gegen die Belegung in besetzung.toml und bricht bei einem Ton ohne Loch ab. Die leichten Takte
%  (grau hinterlegt im Blatt) nennt `leichte_takte` in lied.toml. Beispiel: tests/probestueck-mundharmonika/.
%  Stück ohne Gesang: kein Liedtext und keine Schüttelei, `melodie` in lied.toml ist die Instrumentalstimme.
%  Diese Vorlage ist ein kleines, baubares Lied (4/4, Viertel-Auftakt): Töne, Text und Titel ersetzen, Stimmen
%  ergänzen oder streichen (dann auch in lied.toml und notensatz.ly).
% ============================================================================

\version "2.24.0"
\language "nederlands"

fr = #(define-event-function (n) (string?) #{ ^\markup \bold #n #})

global = { \key g \major \time 4/4 \partial 4 \tempo "Munter" 4 = 96 }

melody = { d'4 |
  g'4 g'4 a'4 b'4 |
  d''2 b'4 g'4 |
  a'4 a'4 b'4 a'4 |
  g'1 \bar "|." }

gtr = \transpose c c, { \override StringNumber.direction = #DOWN d''4\2\fr "3" |
  g''4\1\fr "3" g''4\1\fr "3" a''4\1\fr "5" b''4\1\fr "7" |
  d'''2\1\fr "10" b''4\1\fr "7" g''4\1\fr "3" |
  a''4\1\fr "5" a''4\1\fr "5" b''4\1\fr "7" a''4\1\fr "5" |
  g''1\1\fr "3" \bar "|." }

verseOne = \lyricmode { Ein Lied, das klingt so schön, wir sin -- gen es zu -- sam -- men }

shaker = { r4 | c4-> r c r | c4-> r c r | c4-> r c r | c4-> r r2 \bar "|." }
