% ============================================================================
%  Stille Nacht, heilige Nacht – Noten aller Stimmen (A-Dur, 6/8)
%  Wird eingebunden von stille-nacht.ly (PDF) und trainer.ly (Web-Trainer).
%
%  Gitarre/Ukulele: e'8\4\fr "2" = Saite 4 (Kreis), Bund 2 (Zahl darüber).
%  Gitarre in Klanghöhe (eine Oktave tiefer als notiert, Schlüssel treble_8).
%  E-Bass (bassMusic) in Klanghöhe; die Notenzeile wird eine Oktave höher dargestellt.
%  pianoRH/pianoLH: in C-Dur notiert, per \transpose c a, nach A-Dur
%  (linke Hand = Basszeile aus dem Klavierheft).
% ============================================================================

\version "2.24.0"
\language "nederlands"

% Bundangabe über der Note: e'8\4\fr "2"  =  Saite 4 (Kreis), Bund 2 (fett darüber)
fr = #(define-event-function (n) (string?) #{ ^\markup \bold #n #})

global = { \key a \major \time 6/8 \tempo "Ruhig" 4. = 50 }

melody = { e'8.( fis'16) e'8 cis'4. |
  e'8. fis'16 e'8 cis'4. |
  b'4 b'8 gis'4. |
  a'4 a'8 e'4. |
  fis'4 fis'8 a'8. gis'16 fis'8 |
  e'8. fis'16 e'8 cis'4. |
  fis'4 fis'8 a'8. gis'16 fis'8 |
  e'8. fis'16 e'8 cis'4. |
  b'4 b'8 d''8. b'16 gis'8 |
  a'4.( cis''4) r8 |
  a'8( e'8) cis'8 e'8. d'16 b8 |
  a2. \bar "|." }

gtr = \transpose c c, { \override StringNumber.direction = #DOWN e'8.\4\fr "2"( fis'16\4\fr "4") e'8\4\fr "2" cis'4.\5\fr "4" |
  e'8.\4\fr "2" fis'16\4\fr "4" e'8\4\fr "2" cis'4.\5\fr "4" |
  b'4\2\fr "0" b'8\2\fr "0" gis'4.\3\fr "1" |
  a'4\3\fr "2" a'8\3\fr "2" e'4.\4\fr "2" |
  fis'4\4\fr "4" fis'8\4\fr "4" a'8.\3\fr "2" gis'16\3\fr "1" fis'8\4\fr "4" |
  e'8.\4\fr "2" fis'16\4\fr "4" e'8\4\fr "2" cis'4.\5\fr "4" |
  fis'4\4\fr "4" fis'8\4\fr "4" a'8.\3\fr "2" gis'16\3\fr "1" fis'8\4\fr "4" |
  e'8.\4\fr "2" fis'16\4\fr "4" e'8\4\fr "2" cis'4.\5\fr "4" |
  b'4\2\fr "0" b'8\2\fr "0" d''8.\2\fr "3" b'16\2\fr "0" gis'8\3\fr "1" |
  a'4.\3\fr "2"( cis''4\2\fr "2") r8 |
  a'8\3\fr "2"( e'8\4\fr "2") cis'8\5\fr "4" e'8.\4\fr "2" d'16\4\fr "0" b8\5\fr "2" |
  a2.\5\fr "0" \bar "|." }

ukeHigh = { \override StringNumber.direction = #DOWN e'8.\2\fr "0"( fis'16\2\fr "2") e'8\2\fr "0" cis'4.\3\fr "1" |
  e'8.\2\fr "0" fis'16\2\fr "2" e'8\2\fr "0" cis'4.\3\fr "1" |
  b'4\1\fr "2" b'8\1\fr "2" gis'4.\4\fr "1" |
  a'4\1\fr "0" a'8\1\fr "0" e'4.\2\fr "0" |
  fis'4\2\fr "2" fis'8\2\fr "2" a'8.\1\fr "0" gis'16\4\fr "1" fis'8\2\fr "2" |
  e'8.\2\fr "0" fis'16\2\fr "2" e'8\2\fr "0" cis'4.\3\fr "1" |
  fis'4\2\fr "2" fis'8\2\fr "2" a'8.\1\fr "0" gis'16\4\fr "1" fis'8\2\fr "2" |
  e'8.\2\fr "0" fis'16\2\fr "2" e'8\2\fr "0" cis'4.\3\fr "1" |
  b'4\1\fr "2" b'8\1\fr "2" d''8.\1\fr "5" b'16\1\fr "2" gis'8\4\fr "1" |
  a'4.\1\fr "0"( cis''4\1\fr "4") r8 |
  a'8\1\fr "0"( e'8\2\fr "0") cis'8\3\fr "1" e'8.\2\fr "0" d'16\3\fr "2" b'8\1\fr "2" |
  a'2.\1\fr "0" \bar "|." }

ukeLow = { \override StringNumber.direction = #DOWN e'8.\2\fr "0"( fis'16\2\fr "2") e'8\2\fr "0" cis'4.\3\fr "1" |
  e'8.\2\fr "0" fis'16\2\fr "2" e'8\2\fr "0" cis'4.\3\fr "1" |
  b'4\1\fr "2" b'8\1\fr "2" gis'4.\2\fr "4" |
  a'4\1\fr "0" a'8\1\fr "0" e'4.\2\fr "0" |
  fis'4\2\fr "2" fis'8\2\fr "2" a'8.\1\fr "0" gis'16\2\fr "4" fis'8\2\fr "2" |
  e'8.\2\fr "0" fis'16\2\fr "2" e'8\2\fr "0" cis'4.\3\fr "1" |
  fis'4\2\fr "2" fis'8\2\fr "2" a'8.\1\fr "0" gis'16\2\fr "4" fis'8\2\fr "2" |
  e'8.\2\fr "0" fis'16\2\fr "2" e'8\2\fr "0" cis'4.\3\fr "1" |
  b'4\1\fr "2" b'8\1\fr "2" d''8.\1\fr "5" b'16\1\fr "2" gis'8\2\fr "4" |
  a'4.\1\fr "0"( cis''4\1\fr "4") r8 |
  a'8\1\fr "0"( e'8\2\fr "0") cis'8\3\fr "1" e'8.\2\fr "0" d'16\3\fr "2" b8\4\fr "4" |
  a2.\4\fr "2" \bar "|." }

alto = { cis'8.( d'16) cis'8 a4. | cis'8. d'16 cis'8 a4. |
  gis'4 gis'8 d'4. | cis'4 cis'8 cis'4. |
  d'4 d'8 fis'8. e'16 d'8 | cis'8. d'16 cis'8 a4. |
  d'4 d'8 fis'8. e'16 d'8 | cis'8. d'16 cis'8 a4. |
  gis'4 gis'8 b'8. gis'16 e'8 | e'4.( a'4) r8 |
  e'8( cis') a b8. b16 gis8 | cis'2. \bar "|."  }

altoTwo = { a8.~ a16 a8 a4. | a8. a16 a8 a4. |
  e'4 e'8 b4. | a4 a8 a4. |
  a4 a8 a8. a16 a8 | a8. a16 a8 a4. |
  a4 a8 a8. a16 a8 | a8. a16 a8 a4. |
  e'4 e'8 e'8. e'16 d'8 | cis'4.( e'4) r8 |
  cis'8( a) a gis8. gis16 gis8 | a2. \bar "|."  }

mvoice = { \clef bass a,8.~ a,16 a,8 a,4. | a,8. a,16 a,8 a,4. |
  b,4 b,8 e,4. | a,4 a,8 a,4. |
  d4 d8 d8. cis16 b,8 | a,8. a,16 a,8 a,4. |
  d4 d8 d8. cis16 b,8 | a,8. a,16 a,8 a,4. |
  e,4 e,8 e,8. e,16 e,8 | a,4.( cis4) r8 |
  a,8~ a, a, e,8. e,16 e,8 | a,2. \bar "|."  }

chordNames = \chordmode { a2. a2. e2.:7 a2. d2. a2. d2. a2. e2.:7 a2. a4. e4.:7 a2. }

verseOne = \lyricmode {
  Stil -- le Nacht, hei -- li -- ge Nacht! Al -- les schläft, ein -- sam wacht
  nur das trau -- te hoch -- hei -- li -- ge Paar.
  Hol -- der Kna -- be im lo -- cki -- gen Haar,
  schlaf in himm -- li -- scher Ruh, __ schlaf __ in himm -- li -- scher Ruh!
}

bassMusic = { cis,8. d,16 cis,8 a,,8 b,, a,, | cis,8. d,16 cis,8 a,,8 gis,, fis,, |
  e,,8 gis,, b,, e,4 d,8 | cis,8 e, cis, a,, b,, cis, |
  d,4 d,8 fis,8 e, d, | cis,8 d, cis, a,, b,, cis, |
  d,4 d,8 fis,8 e, d, | cis,8 d, cis, a,, cis, e, |
  gis,8 b, gis, e, gis, b, | e,8 a, cis~ cis a, e, |
  e,4. e,4. | a,,2. \bar "|." }

pianoRH = \transpose c a, { g'8.( a'16) g'8 <c' e'>4. | g'8. a'16 g'8 <c' e'>4. |
  <f' d''>4 d''8 <f' b'>4. | <e' c''>4 c''8 <e' g'>4. |
  <f' a'>4 a'8 c''8. b'16 a'8 | g'8. a'16 g'8 <c' e'>4. |
  <f' a'>4 a'8 c''8. b'16 a'8 | g'8. a'16 g'8 <c' e'>4. |
  <f' d''>4 d''8 f''8. d''16 b'8 | <e' c''>4.( <g' e''>4) r8 |
  c''8( g') e' g'8. f'16 d'8 | <c' e' g'>2. \bar "|."  }

pianoLH = \transpose c a, { \clef bass e8. f16 e8 c8 d c | e8. f16 e8 c8 b, a, | g,8 b, d g4 f8 | e8 g e c d e |
  f4 f8 a8 g f | e8 f e c d e | f4 f8 a8 g f | e8 f e c e g |
  b8 d' b g b d' | g8 c' e'~ e' c' g | <g c'>4. <g b>4. | c2. \bar "|."  }

shaker = { c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> c4. | c4.-> r4. \bar "|." }

