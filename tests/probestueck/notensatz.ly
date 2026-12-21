% Layout der PDF-Ausgabe des Probestücks. Jedes \bookpart trägt im \header die Kennung seines Blatts (vkblatt).
\version "2.24.0"
\include "noten.ly"

#(set-global-staff-size 19)
\paper {
  #(set-paper-size "a4")
  top-margin = 12\mm bottom-margin = 12\mm left-margin = 14\mm right-margin = 14\mm
  print-page-number = ##f
  tagline = ##f
}
\header {
  dedication = \markup \italic "Probestück für das Werkzeug"
  title = "Probestück"
  composer = "Melodie: Testfall (2026)"
  poet = "Text: Testfall (2026)"
  tagline = ##f
}

\bookpart {
  \header { subtitle = "Partitur" vkblatt = "partitur" }
  \score {
    <<
      \new Staff \with { instrumentName = "Gesang" }
        { \global \new Voice = "mel" \melody }
      \new Lyrics \lyricsto "mel" \verseOne
      \new Staff \with { instrumentName = "Gitarre" } { \global \clef "treble_8" \transpose c c' \gtr }
      \new RhythmicStaff \with { instrumentName = "Ei" }
        { \global \override NoteHead.style = #'cross \shaker }
    >>
    \layout { indent = 20\mm }
  }
}

\bookpart {
  \header { subtitle = "Gitarre" vkblatt = "gitarre" }
  \score {
    <<
      \new Staff \with { instrumentName = "Gitarre" } { \global \clef "treble_8" \transpose c c' \gtr }
    >>
    \layout { }
  }
}
