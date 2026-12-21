% ============================================================================
%  Probestück für tools/lied.py (Stufe 2 der Konzept-Umsetzung „Neues Stück anlegen“): 4/4 mit Viertel-Auftakt,
%  Gesang, Gitarre und Schüttelei – ohne Klavier und E-Bass. Erscheint nie auf der Seite; gebaut wird es von
%  tests/probestueck.py in einen Wegwerf-Ordner.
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

gtr = { \override StringNumber.direction = #DOWN d'4\2\fr "3" |
  g'4\1\fr "3" g'4\1\fr "3" a'4\1\fr "5" b'4\1\fr "7" |
  d''2\1\fr "10" b'4\1\fr "7" g'4\1\fr "3" |
  a'4\1\fr "5" a'4\1\fr "5" b'4\1\fr "7" a'4\1\fr "5" |
  g'1\1\fr "3" \bar "|." }

verseOne = \lyricmode { Ein Lied, das klingt so schön, wir sin -- gen es zu -- sam -- men }

shaker = { r4 | c4-> r c r | c4-> r c r | c4-> r c r | c4-> r r2 \bar "|." }
