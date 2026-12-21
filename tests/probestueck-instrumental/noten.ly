% ============================================================================
%  Probestück „ohne Gesang“ für tools/lied.py (Konzept geschuetzte-stuecke.md, E-7 und E-8): zwei Gitarren, keine
%  Gesangsstimme, kein Liedtext, keine Bundangaben (\N\fr) in den Noten. Die Melodie-Gitarre trägt ihren Fingersatz
%  LilyPond-eigen: Lage als römische Zahl (\lage "VII") an der Note, Finger 0–4 als -0 … -4, ein Halb-Barré als
%  Klammer über den gehaltenen Noten (\halbBarre "VII", \startTextSpan … \stopTextSpan). Erscheint nie auf der Seite;
%  gebaut wird es von tests/probestueck.py in einen Wegwerf-Ordner.
% ============================================================================

\version "2.24.0"
\language "nederlands"

% Lage: römische Zahl über der Note, dort wo die Lage wechselt
lage = #(define-event-function (n) (string?) #{ ^\markup \bold #n #})

% Halb-Barré: Text „½C <Lage>“ am Anfang, Klammerstrich über die gehaltenen Noten, Haken am Ende
halbBarre = #(define-music-function (n) (string?)
  #{
    \once \override TextSpanner.style = #'solid
    \once \override TextSpanner.bound-details.left.text = \markup \bold \concat { "½C " #n }
    \once \override TextSpanner.bound-details.right.text = \markup { \draw-line #'(0 . -1) }
    \once \override TextSpanner.bound-details.left.stencil-align-dir-y = #CENTER
  #})

global = { \key d \major \time 4/4 \tempo "Ruhig" 4 = 72 }

% Gitarre 1 (Melodie): Lage II, dann Lage VII mit Halb-Barré, zurück in Lage II. Ziffern = Finger (0 = leere Saite).
% Die Töne stehen in Klanghöhe; der Satz setzt sie mit \clef "treble_8" eine Oktave höher.
gtrEins = {
  fis'4-1 \lage "II" g'4-2 a'4-4 g'4-2 |
  fis'4-1 e'4-0 fis'2-1 |
  \halbBarre "VII" b'4-1 \lage "VII" \startTextSpan d''4-4 b'4-1 a'4-4 |
  fis'4-1 b'2-1 \stopTextSpan r4 |
  g'4-2 \lage "II" fis'4-1 e'4-0 d'4-2 |
  cis'4-1 d'4-2 e'4-0 fis'4-1 |
  g'4-2 fis'4-1 e'4-0 fis'4-1 |
  d'1-2 \bar "|." }

% Gitarre 2 (Begleitung): ohne jede Fingersatz-Angabe
gtrZwei = {
  d2 a2 | b,2 fis2 | g2 d'2 | g2 a2 |
  d2 a2 | b,2 fis2 | g2 d'2 | d1 \bar "|." }
