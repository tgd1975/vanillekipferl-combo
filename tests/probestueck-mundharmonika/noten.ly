% ============================================================================
%  Probestück für tools/lied.py: Mundharmonika. 4/4 mit Viertel-Auftakt, Gesang und Mundharmonika (eine Oktave über dem
%  Gesang, Lochzeile), ein Haltebogen über den Taktstrich (Takt 2 -> 3), eine Pause (Takt 4). Erscheint nie auf der Seite;
%  gebaut wird es von tests/probestueck.py in einen Wegwerf-Ordner.
% ============================================================================

\version "2.24.0"
\language "nederlands"

loch = #(define-event-function (n) (string?)
  #{ ^\markup \bold #(string-map (lambda (c) (if (char=? c #\-) #\x2212 c)) n) #})

global = { \key c \major \time 4/4 \partial 4 \tempo "Ruhig" 4 = 80 }

melody = { e'4 |
  g'4 g'4 a'4 g'4 |
  c''2 e''4 c''4~ |
  c''4 d''4 c''4 b'4 |
  c''2 r2 \bar "|." }

harp = { e''4\loch "5" |
  g''4\loch "6" g''4\loch "6" a''4\loch "-6" g''4\loch "6" |
  c'''2\loch "7" e'''4\loch "8" c'''4\loch "7"~ |
  c'''4 d'''4\loch "-8" c'''4\loch "7" b''4\loch "-7" |
  c'''2\loch "7" r2 \bar "|." }

verseOne = \lyricmode { Wir sin -- gen heut ein Lied, so hell und klar, es klingt }
