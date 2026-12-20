% ============================================================================
%  Stille Nacht, heilige Nacht – Die Vanillekipferl-Combo, Weihnachten 2026
%  Notensatz-Quelle (LilyPond). PDFs erzeugen: python3 build.py
%
%  Tonart A-Dur, 6/8. Aufbau dieser Datei:
%    1. Kopf, Papier, globale Einstellungen
%    2. Stimmen als Variablen (melody, alto, altoTwo, mvoice, gtr, ukeHigh,
%       ukeLow, bassMusic, pianoRH/LH, shaker) + Akkorde, Liedtext
%    3. \bookpart je Ausgabe: Partitur, Gesang, Gitarre, Ukulele x2,
%       E-Bass, Klavier
%
%  Gitarre/Ukulele: e'8\4\fr "2" = Saite 4 (Kreis), Bund 2 (Zahl darüber).
%  E-Bass (bassMusic) ist in Klanghöhe notiert; die Notenzeile wird für die
%  übliche Bass-Schreibweise eine Oktave höher dargestellt.
%  pianoRH/pianoLH sind in C-Dur notiert und werden per \transpose c a,
%  nach A-Dur gesetzt (die linke Hand ist die Basszeile aus dem Klavierheft).
% ============================================================================

\version "2.24.0"
\language "nederlands"
#(set-global-staff-size 19)
\paper {
  #(set-paper-size "a4")
  top-margin = 12\mm bottom-margin = 12\mm left-margin = 14\mm right-margin = 14\mm
  print-page-number = ##f
  tagline = ##f
  markup-system-spacing.padding = #3
}
\header {
  dedication = \markup \italic "Die Vanillekipferl-Combo · Weihnachten 2026"
  title = "Stille Nacht, heilige Nacht"
  composer = "Melodie: Franz Xaver Gruber (1818)"
  poet = "Text: Joseph Mohr (1816)"
  tagline = ##f
}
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

gtr = { \override StringNumber.direction = #DOWN e'8.\4\fr "2"( fis'16\4\fr "4") e'8\4\fr "2" cis'4.\5\fr "4" |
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

\bookpart {
  \header { subtitle = "Partitur" }

\score {
  <<
    \new ChordNames \chordNames
    \new Devnull { s2.*4 \break s2.*4 \break s2.*4 }
    \new Staff \with { instrumentName = \markup \center-column { "Sopran" "(Melodie)" } shortInstrumentName = "S." }
      { \global \new Voice = "mel" \melody }
    \new Lyrics \lyricsto "mel" \verseOne
    \new Staff \with { instrumentName = "Alt 1" shortInstrumentName = "A1" }
      { \global \new Voice = "alt" \alto }
    \new Lyrics \lyricsto "alt" \verseOne
    \new Staff \with { instrumentName = "Alt 2" shortInstrumentName = "A2" }
      { \global \new Voice = "altzwei" \altoTwo }
    \new Lyrics \lyricsto "altzwei" \verseOne
    \new Staff \with { instrumentName = "Bass" shortInstrumentName = "B." }
      { \global \new Voice = "maenner" \mvoice }
    \new Lyrics \lyricsto "maenner" \verseOne
    \new Staff \with { instrumentName = "Gitarre" shortInstrumentName = "Git." }
      { \global \clef "treble_8" \gtr }
    \new Staff \with { instrumentName = \markup \center-column { "Ukulele" "(hohes g)" } shortInstrumentName = "Uk." }
      { \global \ukeHigh }
    \new Staff \with { instrumentName = \markup \center-column { "Ukulele" "(low G)" } shortInstrumentName = "Uk.G" }
      { \global \ukeLow }
    \new TabStaff \with { instrumentName = \markup \center-column { "E-Bass" \small \line { "G D A E" } } shortInstrumentName = "E-B."
        \override TabNoteHead.font-size = #1
        stringTunings = #bass-tuning }
      { \tabFullNotation \global \bassMusic }
    \new PianoStaff \with { instrumentName = "Klavier" shortInstrumentName = "Klav." } <<
      \new Staff { \global \pianoRH }
      \new Staff { \global \pianoLH }
    >>
    \new RhythmicStaff \with { instrumentName = "Schüttelei" shortInstrumentName = "Ei" }
      { \global \override NoteHead.style = #'cross \shaker }
  >>
  \layout { #(layout-set-staff-size 15) indent = 20\mm short-indent = 9\mm }
}

\markup \fill-line { \null
  \column { \line { \bold "2." "Stille Nacht, heilige Nacht!" }
            \line { \hspace #2 "Hirten erst kundgemacht," }
            \line { \hspace #2 "durch der Engel Halleluja" }
            \line { \hspace #2 "tönt es laut von fern und nah:" }
            \line { \hspace #2 "Christ, der Retter, ist da!" }
            \line { \hspace #2 "Christ, der Retter, ist da!" } }
  \null
  \column { \line { \bold "3." "Stille Nacht, heilige Nacht!" }
            \line { \hspace #2 "Gottes Sohn, o wie lacht" }
            \line { \hspace #2 "Lieb' aus deinem göttlichen Mund," }
            \line { \hspace #2 "da uns schlägt die rettende Stund'," }
            \line { \hspace #2 "Christ, in deiner Geburt!" }
            \line { \hspace #2 "Christ, in deiner Geburt!" } }
  \null }
}

\bookpart {
  \header { subtitle = "Gesang – Sopran (Melodie), Alt 1, Alt 2, Bass" }

\score {
  <<
    \new ChordNames \chordNames
    \new Devnull { s2.*4 \break s2.*4 \break s2.*4 }
    \new Staff \with { instrumentName = \markup \center-column { "Sopran" "(Melodie)" } shortInstrumentName = "S." }
      { \global \new Voice = "mel" \melody }
    \new Lyrics \lyricsto "mel" \verseOne
    \new Staff \with { instrumentName = "Alt 1" shortInstrumentName = "A1" }
      { \global \new Voice = "alt" \alto }
    \new Lyrics \lyricsto "alt" \verseOne
    \new Staff \with { instrumentName = "Alt 2" shortInstrumentName = "A2" }
      { \global \new Voice = "altzwei" \altoTwo }
    \new Lyrics \lyricsto "altzwei" \verseOne
    \new Staff \with { instrumentName = "Bass" shortInstrumentName = "B." }
      { \global \new Voice = "maenner" \mvoice }
    \new Lyrics \lyricsto "maenner" \verseOne
  >>
  \layout { #(layout-set-staff-size 15.5) }
}

\markup \fill-line { \null
  \column { \line { \bold "2." "Stille Nacht, heilige Nacht!" }
            \line { \hspace #2 "Hirten erst kundgemacht," }
            \line { \hspace #2 "durch der Engel Halleluja" }
            \line { \hspace #2 "tönt es laut von fern und nah:" }
            \line { \hspace #2 "Christ, der Retter, ist da!" }
            \line { \hspace #2 "Christ, der Retter, ist da!" } }
  \null
  \column { \line { \bold "3." "Stille Nacht, heilige Nacht!" }
            \line { \hspace #2 "Gottes Sohn, o wie lacht" }
            \line { \hspace #2 "Lieb' aus deinem göttlichen Mund," }
            \line { \hspace #2 "da uns schlägt die rettende Stund'," }
            \line { \hspace #2 "Christ, in deiner Geburt!" }
            \line { \hspace #2 "Christ, in deiner Geburt!" } }
  \null }
}

\bookpart {
  \header { subtitle = "Gitarre (mit Bass-Gesang zum Mitsingen)" }
\markup \override #'(size . 1.6) \fill-line { \null
  \center-column { \bold "A" \fret-diagram-terse "x;o;2;2;2;o;" }
  \center-column { \bold "D" \fret-diagram-terse "x;x;o;2;3;2;" }
  \center-column { \bold "E7" \fret-diagram-terse "o;2;o;1;o;o;" }
  \null }
\score {
  <<
    \new ChordNames \chordNames
    \new Staff \with { instrumentName = "Bass" shortInstrumentName = "B." }
      { \global \new Voice = "maenner" \mvoice }
    \new Lyrics \lyricsto "maenner" \verseOne
    \new Staff \with { instrumentName = "Gitarre" shortInstrumentName = "Git." }
      { \global \clef "treble_8" \gtr }
  >>
  \layout { #(layout-set-staff-size 21) }
}

\markup \small \italic \justify {
  Gitarre klingt eine Oktave tiefer als notiert. Zahl über der Note = Bund (0 = leere Saite).
  Zahl im Kreis unter der Note = Saite (1 = dünne hohe e-Saite … 6 = tiefe E-Saite).
  Wer lieber begleitet: Akkordsymbole über den Noten, Griffe oben. }
}

\bookpart {
  \header { subtitle = "Tenor-Ukulele – normale Stimmung (hohes g)" }
\markup \override #'(fret-diagram-details . ((string-count . 4) (fret-count . 4))) \override #'(size . 1.6)
\fill-line { \null
  \center-column { \bold "A" \fret-diagram-terse "2;1;o;o;" }
  \center-column { \bold "D" \fret-diagram-terse "2;2;2;o;" }
  \center-column { \bold "E7" \fret-diagram-terse "1;2;o;2;" }
  \null }
\score {
  <<
    \new ChordNames \chordNames
    \new Staff \with { instrumentName = \markup \center-column { "Ukulele" "(hohes g)" } shortInstrumentName = "Uk." }
      { \global \ukeHigh }
  >>
  \layout { #(layout-set-staff-size 23) }
}

\markup \small \italic \justify {
  Stimmung g' c' e' a' (normal, hohe g-Saite). Zahl über der Note = Bund (0 = leere Saite).
  Zahl im Kreis = Saite (1 = A, 2 = E, 3 = C, 4 = g). Die letzten zwei Töne (h, a) liegen für die normale
  Ukulele zu tief – sie sind eine Oktave höher notiert. Begleiten geht auch: Akkordsymbole über den Noten. }
}

\bookpart {
  \header { subtitle = "Tenor-Ukulele – low G" }
\markup \override #'(fret-diagram-details . ((string-count . 4) (fret-count . 4))) \override #'(size . 1.6)
\fill-line { \null
  \center-column { \bold "A" \fret-diagram-terse "2;1;o;o;" }
  \center-column { \bold "D" \fret-diagram-terse "2;2;2;o;" }
  \center-column { \bold "E7" \fret-diagram-terse "1;2;o;2;" }
  \null }
\score {
  <<
    \new ChordNames \chordNames
    \new Staff \with { instrumentName = \markup \center-column { "Ukulele" "(low G)" } shortInstrumentName = "Uk.G" }
      { \global \ukeLow }
  >>
  \layout { #(layout-set-staff-size 23) }
}

\markup \small \italic \justify {
  Stimmung G c' e' a' (low G, tiefe G-Saite). Zahl über der Note = Bund, Zahl im Kreis = Saite
  (1 = A, 2 = E, 3 = C, 4 = G). Unterschied zur normalen Stimmung: der Schluss (h, a) wird in echter Lage auf
  der tiefen G-Saite gespielt (Bund 4 und 2). Begleiten geht auch: Akkordsymbole über den Noten. }
}

\bookpart {
  \header { subtitle = "E-Bass (Noten und Tabulatur)" }

\score {
  <<
    \new ChordNames \chordNames
    \new Staff \with { instrumentName = "E-Bass" }
      { \global \clef bass \transpose c c' \bassMusic }
    \new TabStaff \with { instrumentName = \markup \center-column { "E-Bass" \small \line { "G D A E" } } shortInstrumentName = "E-B."
        \override TabNoteHead.font-size = #1
        stringTunings = #bass-tuning }
      { \tabFullNotation \global \bassMusic }
  >>
  \layout { #(layout-set-staff-size 21) }
}

\markup \small \italic \justify {
  Basslinie wie im Klavierheft (linke Hand), von C-Dur nach A-Dur transponiert – gleicher Verlauf, nur 3 Halbtöne tiefer.
  Oben Noten (Bass klingt wie üblich eine Oktave tiefer als notiert), unten Tab: oberste Linie = G-Saite, unterste = E-Saite,
  Zahl = Bund. Takt 9–10 auf der G-Saite bis Bund 6. Takt 11: von den Zweiklängen im Heft jeweils der tiefe Ton. }
}

\bookpart {
  \header { subtitle = "Klavier (mit Alt 2 zum Mitsingen)" }

\score {
  <<
    \new ChordNames \chordNames
    \new Staff \with { instrumentName = "Alt 2" shortInstrumentName = "A2" }
      { \global \new Voice = "altzwei" \altoTwo }
    \new Lyrics \lyricsto "altzwei" \verseOne
    \new PianoStaff \with { instrumentName = "Klavier" shortInstrumentName = "Klav." } <<
      \new Staff { \global \pianoRH }
      \new Staff { \global \pianoLH }
    >>
  >>
  \layout { #(layout-set-staff-size 20) }
}


}
