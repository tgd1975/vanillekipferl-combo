% ============================================================================
%  Web-Viewer: derselbe Notensatz wie notensatz.ly, aber als SVG (eine Datei pro Seite) mit Zeitmarken
%  (tools/lilypond/zeitmarken.ily, gemeinsam für alle Stücke).
%  Unterschiede zum Druck: mehr Abstand zwischen den Notenzeilen (dort liegt im Trainer der Rückmelde-Streifen) und
%  je Gesangsstimme ein eigenes einzeiliges Übungsblatt, für Gitarre und Klavier eines ohne die Gesangsstimme zum
%  Mitsingen. Jedes Übungsblatt trägt seine Kennung im \header (vkblatt); die der Blätter aus dem Druck stehen in
%  notensatz.ly.
%  Aufruf: python3 tools/lied.py <Stück-Ordner>   (der Bau legt die Include-Pfade)
% ============================================================================
\version "2.24.0"

\include "zeitmarken.ily"
\include "notensatz.ly"

% Platz über jeder Notenzeile für den Rückmelde-Streifen des Trainers
\paper {
  system-system-spacing = #'((basic-distance . 16) (minimum-distance . 14) (padding . 9) (stretchability . 40))
  score-system-spacing = #'((basic-distance . 16) (minimum-distance . 14) (padding . 9) (stretchability . 40))
  markup-system-spacing.padding = #9
  ragged-bottom = ##t
}

% Übungsblätter je Gesangsstimme (nur im Web-Trainer): eine Stimme mit Text, vier Takte pro Zeile
uebungsblatt = #(define-music-function (voice name music) (string? markup? ly:music?)
  #{
    <<
      \new ChordNames \chordNames
      \new Devnull { s2.*4 \break s2.*4 \break s2.*4 }
      \new Staff \with { instrumentName = #name } { \global \new Voice = #voice $music }
      \new Lyrics \lyricsto #voice \verseOne
    >>
  #})

\bookpart { \header { subtitle = "Übungsblatt Sopran (Melodie)" vkblatt = "ueb-sopran" }
  \score { \uebungsblatt "mel" \markup "Sopran" \melody \layout { #(layout-set-staff-size 23) } } }
\bookpart { \header { subtitle = "Übungsblatt Alt 1" vkblatt = "ueb-alt1" }
  \score { \uebungsblatt "alt" \markup "Alt 1" \alto \layout { #(layout-set-staff-size 23) } } }
\bookpart { \header { subtitle = "Übungsblatt Alt 2" vkblatt = "ueb-alt2" }
  \score { \uebungsblatt "altzwei" \markup "Alt 2" \altoTwo \layout { #(layout-set-staff-size 23) } } }
\bookpart { \header { subtitle = "Übungsblatt Männerstimme" vkblatt = "ueb-bass" }
  \score { \uebungsblatt "maenner" \markup "Bass" \mvoice \layout { #(layout-set-staff-size 23) } } }

% Übungsblätter für Gitarre und Klavier (nur im Web-Trainer): nur das Instrument, ohne die Gesangsstimme zum Mitsingen
\bookpart { \header { subtitle = "Übungsblatt Gitarre" vkblatt = "ueb-gitarre" }
  \markup \override #'(size . 1.6) \fill-line { \null
    \center-column { \bold "C" \fret-diagram-terse "x;3;2;o;1;o;" }
    \center-column { \bold "F (leicht)" \fret-diagram-terse "x;x;3;2;1;1;" }
    \center-column { \bold "G7" \fret-diagram-terse "3;2;o;o;o;1;" }
    \null }
  \score {
    <<
      \new ChordNames \chordNames
      \new Staff \with { instrumentName = "Gitarre" } { \global \clef "treble_8" \gtr }
    >>
    \layout { #(layout-set-staff-size 23) }
  } }
\bookpart { \header { subtitle = "Übungsblatt Klavier" vkblatt = "ueb-klavier" }
  \score {
    <<
      \new ChordNames \chordNames
      \new PianoStaff \with { instrumentName = "Klavier" } <<
        \new Staff { \global \pianoRH }
        \new Staff { \global \pianoLH }
      >>
    >>
    \layout { #(layout-set-staff-size 21) }
  } }
