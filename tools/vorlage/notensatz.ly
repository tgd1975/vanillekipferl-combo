% Layout der PDF-Ausgabe (Vorlage). Jedes \bookpart trägt im \header die Kennung seines Blatts (vkblatt).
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
  dedication = \markup \italic "Vorlage – Hinweis oder Widmung ersetzen oder streichen"
  title = "Titel des Stücks"
  composer = "Melodie: Name (Jahr)"
  poet = "Text: Name (Jahr)"
  tagline = ##f
}

\bookpart {
  \header { subtitle = "Partitur" vkblatt = "partitur" }
  \score {
    <<
      \new Staff \with { instrumentName = "Sopran" }
        { \global \new Voice = "mel" \melody }
      \new Lyrics \lyricsto "mel" \verseOne
      \new Staff \with { instrumentName = "Gitarre" } { \global \clef "treble_8" \gtr }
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
      \new Staff \with { instrumentName = "Gitarre" } { \global \clef "treble_8" \gtr }
    >>
    \layout { }
  }
}
