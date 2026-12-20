% ============================================================================
%  Export für den Web-Trainer (keine Druckausgabe).
%  build.py rendert diese Datei; event-listener.ly schreibt pro Stimme eine
%  Datei trainer-<instrumentName>.notes mit Zeitpunkt, Tonhöhe und Dauer.
% ============================================================================
\version "2.24.0"
\include "event-listener.ly"
\include "noten.ly"

\score {
  <<
    \new Staff \with { instrumentName = "sopran" }   { \global \melody }
    \new Staff \with { instrumentName = "alt1" }     { \global \alto }
    \new Staff \with { instrumentName = "alt2" }     { \global \altoTwo }
    \new Staff \with { instrumentName = "bass" }     { \global \mvoice }
    \new Staff \with { instrumentName = "gitarre" }  { \global \gtr }
    \new Staff \with { instrumentName = "uke-high" } { \global \ukeHigh }
    \new Staff \with { instrumentName = "uke-low" }  { \global \ukeLow }
    \new Staff \with { instrumentName = "e-bass" }   { \global \bassMusic }
    \new Staff \with { instrumentName = "piano-rh" } { \global \pianoRH }
    \new Staff \with { instrumentName = "piano-lh" } { \global \pianoLH }
    \new Staff \with { instrumentName = "schuettelei" } { \global \shaker }
  >>
  \layout { }
}
