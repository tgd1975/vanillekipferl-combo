\version "2.24.0"
\language "nederlands"
#(set-global-staff-size 19)
\paper { #(set-paper-size "a4") tagline = ##f print-page-number = ##f
  top-margin = 15\mm left-margin = 15\mm right-margin = 15\mm }
\header {
  title = "Stille Nacht – E-Bass-Zeile im Vergleich"
  subtitle = "oben: Original aus dem Klavierheft (C-Dur) · unten: angepasste Fassung (A-Dur)"
  tagline = ##f
}
origA = { e8. f16 e8 c8 d c | e8. f16 e8 c8 b, a, | g,8 b, d g4 f8 | e8 g e c d e |
  f4 f8 a8 g f | e8 f e c d e | f4 f8 a8 g f | e8 f e c e g |
  b8 d' b g b d' | g8 c' e'~ e' c' g | }
origEnd = { <g c'>4. <g b>4. | c2. \bar "|." }
angEnd  = { g4. g4. | c2. \bar "|." }
\score {
  <<
    \new Devnull { s2.*4 \break s2.*4 \break s2.*4 }
    \new ChordNames \chordmode { c2. c2. g2.:7 c2. f2. c2. f2. c2. g2.:7 c2. c4. g4.:7 c2. }
    \new Staff \with { instrumentName = \markup \center-column { "Original" "(C-Dur)" } shortInstrumentName = "Orig." }
      { \key c \major \time 6/8 \clef bass \origA \origEnd }
    \new TabStaff \with { stringTunings = #bass-tuning instrumentName = "Tab" shortInstrumentName = "Tab" }
      { \tabFullNotation \time 6/8 \transpose c c, { \origA \origEnd } }
    \new Staff \with { instrumentName = \markup \center-column { "Angepasst" "(A-Dur)" } shortInstrumentName = "Angep." }
      { \key a \major \time 6/8 \clef bass \transpose c a, { \origA \angEnd } }
    \new TabStaff \with { stringTunings = #bass-tuning instrumentName = "Tab" shortInstrumentName = "Tab" }
      { \tabFullNotation \time 6/8 \transpose c a,, { \origA \angEnd } }
    \new ChordNames \chordmode { a2. a2. e2.:7 a2. d2. a2. d2. a2. e2.:7 a2. a4. e4.:7 a2. }
  >>
  \layout { indent = 22\mm short-indent = 14\mm
  }
}
\markup \vspace #2
\markup \small \italic \justify {
  Unterschiede: (1) Transponiert von C-Dur nach A-Dur – jeder Ton 3 Halbtöne (kleine Terz) tiefer, Rhythmus und Verlauf identisch.
  (2) Takt 11: Zweiklänge des Originals auf den jeweils tieferen Ton reduziert.
  Akkordsymbole: oberhalb für das Original, unterhalb für die angepasste Fassung. Tab: oberste Linie = G-Saite, unterste = E-Saite, Zahl = Bund; Bass klingt eine Oktave tiefer als notiert. Im Original liegen Takt 9–11 hoch (G-Saite bis Bund 9).
}
