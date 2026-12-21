% Web-Viewer des Probestücks ohne Gesang: derselbe Satz wie notensatz.ly als SVG mit Zeitmarken, dazu ein Übungsblatt.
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
  \header { subtitle = "Übungsblatt Gitarre 1" vkblatt = "ueb-gitarre1" }
  \score {
    <<
      \new Staff \with { instrumentName = "Gitarre 1" } { \global \clef "treble_8" \gtrEins }
    >>
    \layout { #(layout-set-staff-size 23) }
  }
}
