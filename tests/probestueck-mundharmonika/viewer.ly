% Web-Viewer des Probestücks Mundharmonika: derselbe Satz wie notensatz.ly als SVG mit Zeitmarken, dazu ein Übungsblatt Gesang.
\version "2.24.0"

\include "zeitmarken.ily"
\include "notensatz.ly"

\paper {
  system-system-spacing = #'((basic-distance . 16) (minimum-distance . 14) (padding . 9) (stretchability . 40))
  score-system-spacing = #'((basic-distance . 16) (minimum-distance . 14) (padding . 9) (stretchability . 40))
  markup-system-spacing.padding = #9
  ragged-bottom = ##t
}

\bookpart {
  \header { subtitle = "Übungsblatt Gesang" vkblatt = "ueb-gesang" }
  \score {
    <<
      \new Staff \with { instrumentName = "Gesang" } { \global \new Voice = "mel" \melody }
      \new Lyrics \lyricsto "mel" \verseOne
    >>
    \layout { #(layout-set-staff-size 23) }
  }
}
