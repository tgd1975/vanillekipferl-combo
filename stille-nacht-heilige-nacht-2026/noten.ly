% ============================================================================
%  Stille Nacht, heilige Nacht – Noten aller Stimmen (C-Dur, 6/8)
%  Wird eingebunden von notensatz.ly (PDF), viewer.ly (Web-Viewer) und der trainer.ly, die tools/lied.py beim
%  Bauen erzeugt (Web-Trainer).
%
%  Tonart C-Dur, weil der E-Bass die Basszeile aus dem Klavierheft unverändert spielt.
%  Gitarre/Ukulele: g'8\3\fr "0" = Saite 3 (Kreis), Bund 0 (Zahl darüber).
%  Gitarre in Klanghöhe (eine Oktave tiefer als notiert, Schlüssel treble_8).
%  E-Bass (bassMusic) in Klanghöhe; die Notenzeile wird eine Oktave höher dargestellt.
%  pianoLH und bassMusic = linke Hand aus dem Klavierheft.
%  Mundharmonika (harp, C-Dur, 10 Kanäle, Richter): die Melodie des Soprans eine Oktave höher (klingend c''–f'''),
%  Löcher 4 bis 9; \loch "6" = Loch 6 pusten, \loch "-6" = Loch 6 ziehen. Der Bau prüft jede Lochangabe gegen die
%  Belegung in besetzung.toml. Die leichten Takte (grau hinterlegt auf dem Blatt der Mundharmonika) stehen in lied.toml.
% ============================================================================

\version "2.24.0"
\language "nederlands"

% Bundangabe über der Note: e'8\4\fr "2"  =  Saite 4 (Kreis), Bund 2 (fett darüber)
fr = #(define-event-function (n) (string?) #{ ^\markup \bold #n #})

% Lochangabe der Mundharmonika über der Note: g''8\loch "6" = Loch 6 pusten, d'''8\loch "-8" = Loch 8 ziehen.
% In der Quelle steht der Bindestrich, im Satz das echte Minuszeichen (U+2212).
loch = #(define-event-function (n) (string?)
  #{ ^\markup \bold #(string-map (lambda (c) (if (char=? c #\-) #\x2212 c)) n) #})

global = { \key c \major \time 6/8 \tempo "Ruhig" 4. = 50 }

melody = { g'8.( a'16) g'8 e'4. |
  g'8. a'16 g'8 e'4. |
  d''4 d''8 b'4. |
  c''4 c''8 g'4. |
  a'4 a'8 c''8. b'16 a'8 |
  g'8. a'16 g'8 e'4. |
  a'4 a'8 c''8. b'16 a'8 |
  g'8. a'16 g'8 e'4. |
  d''4 d''8 f''8. d''16 b'8 |
  c''4.( e''4) r8 |
  c''8( g'8) e'8 g'8. f'16 d'8 |
  c'2. \bar "|." }

gtr = \transpose c c, { \override StringNumber.direction = #DOWN g'8.\3\fr "0"( a'16\3\fr "2") g'8\3\fr "0" e'4.\4\fr "2" |
  g'8.\3\fr "0" a'16\3\fr "2" g'8\3\fr "0" e'4.\4\fr "2" |
  d''4\2\fr "3" d''8\2\fr "3" b'4.\2\fr "0" |
  c''4\2\fr "1" c''8\2\fr "1" g'4.\3\fr "0" |
  a'4\3\fr "2" a'8\3\fr "2" c''8.\2\fr "1" b'16\2\fr "0" a'8\3\fr "2" |
  g'8.\3\fr "0" a'16\3\fr "2" g'8\3\fr "0" e'4.\4\fr "2" |
  a'4\3\fr "2" a'8\3\fr "2" c''8.\2\fr "1" b'16\2\fr "0" a'8\3\fr "2" |
  g'8.\3\fr "0" a'16\3\fr "2" g'8\3\fr "0" e'4.\4\fr "2" |
  d''4\2\fr "3" d''8\2\fr "3" f''8.\1\fr "1" d''16\2\fr "3" b'8\2\fr "0" |
  c''4.\2\fr "1"( e''4\1\fr "0") r8 |
  c''8\2\fr "1"( g'8\3\fr "0") e'8\4\fr "2" g'8.\3\fr "0" f'16\4\fr "3" d'8\4\fr "0" |
  c'2.\5\fr "3" \bar "|." }

ukeHigh = { \override StringNumber.direction = #DOWN g'8.\4\fr "0"( a'16\1\fr "0") g'8\4\fr "0" e'4.\2\fr "0" |
  g'8.\4\fr "0" a'16\1\fr "0" g'8\4\fr "0" e'4.\2\fr "0" |
  d''4\1\fr "5" d''8\1\fr "5" b'4.\1\fr "2" |
  c''4\1\fr "3" c''8\1\fr "3" g'4.\4\fr "0" |
  a'4\1\fr "0" a'8\1\fr "0" c''8.\1\fr "3" b'16\1\fr "2" a'8\1\fr "0" |
  g'8.\4\fr "0" a'16\1\fr "0" g'8\4\fr "0" e'4.\2\fr "0" |
  a'4\1\fr "0" a'8\1\fr "0" c''8.\1\fr "3" b'16\1\fr "2" a'8\1\fr "0" |
  g'8.\4\fr "0" a'16\1\fr "0" g'8\4\fr "0" e'4.\2\fr "0" |
  d''4\1\fr "5" d''8\1\fr "5" f''8.\1\fr "8" d''16\1\fr "5" b'8\1\fr "2" |
  c''4.\1\fr "3"( e''4\1\fr "7") r8 |
  c''8\1\fr "3"( g'8\4\fr "0") e'8\2\fr "0" g'8.\4\fr "0" f'16\2\fr "1" d'8\3\fr "2" |
  c'2.\3\fr "0" \bar "|." }

ukeLow = { \override StringNumber.direction = #DOWN g'8.\2\fr "3"( a'16\1\fr "0") g'8\2\fr "3" e'4.\2\fr "0" |
  g'8.\2\fr "3" a'16\1\fr "0" g'8\2\fr "3" e'4.\2\fr "0" |
  d''4\1\fr "5" d''8\1\fr "5" b'4.\1\fr "2" |
  c''4\1\fr "3" c''8\1\fr "3" g'4.\2\fr "3" |
  a'4\1\fr "0" a'8\1\fr "0" c''8.\1\fr "3" b'16\1\fr "2" a'8\1\fr "0" |
  g'8.\2\fr "3" a'16\1\fr "0" g'8\2\fr "3" e'4.\2\fr "0" |
  a'4\1\fr "0" a'8\1\fr "0" c''8.\1\fr "3" b'16\1\fr "2" a'8\1\fr "0" |
  g'8.\2\fr "3" a'16\1\fr "0" g'8\2\fr "3" e'4.\2\fr "0" |
  d''4\1\fr "5" d''8\1\fr "5" f''8.\1\fr "8" d''16\1\fr "5" b'8\1\fr "2" |
  c''4.\1\fr "3"( e''4\1\fr "7") r8 |
  c''8\1\fr "3"( g'8\2\fr "3") e'8\2\fr "0" g'8.\2\fr "3" f'16\2\fr "1" d'8\3\fr "2" |
  c'2.\3\fr "0" \bar "|." }

alto = { e'8.( f'16) e'8 c'4. | e'8. f'16 e'8 c'4. |
  b'4 b'8 f'4. | e'4 e'8 e'4. |
  f'4 f'8 a'8. g'16 f'8 | e'8. f'16 e'8 c'4. |
  f'4 f'8 a'8. g'16 f'8 | e'8. f'16 e'8 c'4. |
  b'4 b'8 d''8. b'16 g'8 | g'4.( c''4) r8 |
  g'8( e') c' d'8. d'16 b8 | e'2. \bar "|."  }

altoTwo = { c'8.~ c'16 c'8 c'4. | c'8. c'16 c'8 c'4. |
  d'4 d'8 d'4. | c'4 c'8 c'4. |
  c'4 c'8 c'8. c'16 c'8 | c'8. c'16 c'8 c'4. |
  c'4 c'8 c'8. c'16 c'8 | c'8. c'16 c'8 c'4. |
  d'4 d'8 d'8. d'16 d'8 | c'4.( e'4) r8 |
  e'8( c') c' b8. b16 b8 | c'2. \bar "|."  }

mvoice = { \clef bass c8.~ c16 c8 c4. | c8. c16 c8 c4. |
  d4 d8 g,4. | c4 c8 c4. |
  c4 c8 c8. c16 c8 | c8. c16 c8 c4. |
  c4 c8 c8. c16 c8 | c8. c16 c8 c4. |
  g,4 g,8 g,8. g,16 g,8 | g,4.( c4) r8 |
  c8~ c c g,8. g,16 g,8 | c2. \bar "|."  }

harp = { g''8.\loch "6"( a''16\loch "-6") g''8\loch "6" e''4.\loch "5" |
  g''8.\loch "6" a''16\loch "-6" g''8\loch "6" e''4.\loch "5" |
  d'''4\loch "-8" d'''8\loch "-8" b''4.\loch "-7" |
  c'''4\loch "7" c'''8\loch "7" g''4.\loch "6" |
  a''4\loch "-6" a''8\loch "-6" c'''8.\loch "7" b''16\loch "-7" a''8\loch "-6" |
  g''8.\loch "6" a''16\loch "-6" g''8\loch "6" e''4.\loch "5" |
  a''4\loch "-6" a''8\loch "-6" c'''8.\loch "7" b''16\loch "-7" a''8\loch "-6" |
  g''8.\loch "6" a''16\loch "-6" g''8\loch "6" e''4.\loch "5" |
  d'''4\loch "-8" d'''8\loch "-8" f'''8.\loch "-9" d'''16\loch "-8" b''8\loch "-7" |
  c'''4.\loch "7"( e'''4\loch "8") r8 |
  c'''8\loch "7"( g''8\loch "6") e''8\loch "5" g''8.\loch "6" f''16\loch "-5" d''8\loch "-4" |
  c''2.\loch "4" \bar "|." }

chordNames = \chordmode { c2. c2. g2.:7 c2. f2. c2. f2. c2. g2.:7 c2. c4. g4.:7 c2. }

verseOne = \lyricmode {
  Stil -- le Nacht, hei -- li -- ge Nacht! Al -- les schläft, ein -- sam wacht
  nur das trau -- te hoch -- hei -- li -- ge Paar.
  Hol -- der Kna -- be im lo -- cki -- gen Haar,
  schlaf in himm -- li -- scher Ruh, __ schlaf __ in himm -- li -- scher Ruh!
}

bassMusic = \transpose c c, { e8. f16 e8 c8 d c | e8. f16 e8 c8 b, a, |
  g,8 b, d g4 f8 | e8 g e c d e |
  f4 f8 a8 g f | e8 f e c d e |
  f4 f8 a8 g f | e8 f e c e g |
  b8 d' b g b d' | g8 c' e'~ e' c' g |
  <g c'>4. <g b>4. | c2. \bar "|." }

pianoRH = { g'8.( a'16) g'8 <c' e'>4. | g'8. a'16 g'8 <c' e'>4. |
  <f' d''>4 d''8 <f' b'>4. | <e' c''>4 c''8 <e' g'>4. |
  <f' a'>4 a'8 c''8. b'16 a'8 | g'8. a'16 g'8 <c' e'>4. |
  <f' a'>4 a'8 c''8. b'16 a'8 | g'8. a'16 g'8 <c' e'>4. |
  <f' d''>4 d''8 f''8. d''16 b'8 | c''4.( <g' e''>4) r8 |
  c''8( g') e' g'8. f'16 d'8 | <c' e' g'>2. \bar "|."  }

pianoLH = { \clef bass e8. f16 e8 c8 d c | e8. f16 e8 c8 b, a, | g,8 b, d g4 f8 | e8 g e c d e |
  f4 f8 a8 g f | e8 f e c d e | f4 f8 a8 g f | e8 f e c e g |
  b8 d' b g b d' | g8 c' e'~ e' c' g | <g c'>4. <g b>4. | c2. \bar "|."  }

shaker = { c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> r4. \bar "|." }

