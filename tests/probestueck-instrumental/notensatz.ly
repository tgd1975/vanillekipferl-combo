% Layout der PDF-Ausgabe des Probestücks ohne Gesang. Jedes \bookpart trägt im \header die Kennung seines Blatts (vkblatt).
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
  title = "Probestück ohne Gesang"
  composer = "Musik: Testfall (2026)"
  tagline = ##f
}

\bookpart {
  \header { subtitle = "Partitur" vkblatt = "partitur" }
  \score {
    <<
      \new Staff \with { instrumentName = "Gitarre 1" } { \global \clef "treble_8" \gtrEins }
      \new Staff \with { instrumentName = "Gitarre 2" } { \global \clef "treble_8" \gtrZwei }
    >>
    \layout { indent = 20\mm }
  }
}

\bookpart {
  \header { subtitle = "Gitarre 1 (Melodie)" vkblatt = "gitarre1" }
  \score {
    <<
      \new Staff \with { instrumentName = "Gitarre 1" } { \global \clef "treble_8" \gtrEins }
    >>
    \layout { }
  }
  \markup \small \wordwrap {
    Römische Zahl über der Note = Lage. Zahl über der Note = Finger in der Lage (0 = leere Saite).
    „½C“ mit Klammer = Halb-Barré über die gehaltenen Noten.
  }
}

\bookpart {
  \header { subtitle = "Gitarre 2 (Begleitung)" vkblatt = "gitarre2" }
  \score {
    <<
      \new Staff \with { instrumentName = "Gitarre 2" } { \global \clef "treble_8" \gtrZwei }
    >>
    \layout { }
  }
}
