% ============================================================================
%  Web-Viewer: derselbe Notensatz wie stille-nacht.ly, aber als SVG (eine Datei
%  pro Seite). Jeder Notenkopf, jede Pause und jeder Taktstrich bekommt
%    data-t   = Zeitpunkt im Stück (in ganzen Noten, wie im Trainer-JSON)
%    data-sys = Startzeitpunkt der Notenzeile (System), zu der er gehört
%    data-k   = n (Note), r (Pause), bar (Taktstrich)
%  Daraus berechnet der Viewer die Position des mitlaufenden Strichs.
%  Unterschiede zum Druck: mehr Abstand zwischen den Notenzeilen (dort liegt im Trainer der
%  Rückmelde-Streifen) und je Gesangsstimme ein eigenes einzeiliges Übungsblatt, für Gitarre und Klavier eines
%  ohne die Gesangsstimme zum Mitsingen.
%  Aufruf: lilypond --svg viewer.ly   (macht build.py)
% ============================================================================
\version "2.24.0"

#(define (vk-moment->string m) (number->string (exact->inexact (ly:moment-main m))))

#(define (vk-attributes grob)
   (let* ((sys (ly:grob-system grob))
          (col (and (ly:grob? sys) (ly:spanner-bound sys LEFT)))
          (start (and col (ly:grob-property col 'when #f))))
     (list (cons 'class "vk")
           (cons 'data-t (ly:grob-property grob 'vk-time ""))
           (cons 'data-k (ly:grob-property grob 'vk-kind "n"))
           (cons 'data-sys (if start (vk-moment->string start) "")))))

#(set-object-property! 'vk-time 'backend-type? string?)
#(set-object-property! 'vk-kind 'backend-type? string?)

#(define (vk-tag! context grob kind)
   (ly:grob-set-property! grob 'vk-time (vk-moment->string (ly:context-current-moment context)))
   (ly:grob-set-property! grob 'vk-kind kind)
   (ly:grob-set-property! grob 'output-attributes vk-attributes))

#(define (vk-time-engraver context)
   (make-engraver
    (acknowledgers
     ((rhythmic-head-interface engraver grob source) (vk-tag! context grob "n"))
     ((rest-interface engraver grob source) (vk-tag! context grob "r"))
     ((bar-line-interface engraver grob source) (vk-tag! context grob "bar")))))

\layout { \context { \Score \consists #vk-time-engraver } }

\include "stille-nacht.ly"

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

\bookpart { \header { subtitle = "Übungsblatt Sopran (Melodie)" }
  \score { \uebungsblatt "mel" \markup "Sopran" \melody \layout { #(layout-set-staff-size 23) } } }
\bookpart { \header { subtitle = "Übungsblatt Alt 1" }
  \score { \uebungsblatt "alt" \markup "Alt 1" \alto \layout { #(layout-set-staff-size 23) } } }
\bookpart { \header { subtitle = "Übungsblatt Alt 2" }
  \score { \uebungsblatt "altzwei" \markup "Alt 2" \altoTwo \layout { #(layout-set-staff-size 23) } } }
\bookpart { \header { subtitle = "Übungsblatt Männerstimme" }
  \score { \uebungsblatt "maenner" \markup "Bass" \mvoice \layout { #(layout-set-staff-size 23) } } }

% Übungsblätter für Gitarre und Klavier (nur im Web-Trainer): nur das Instrument, ohne die Gesangsstimme zum Mitsingen
\bookpart { \header { subtitle = "Übungsblatt Gitarre" }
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
\bookpart { \header { subtitle = "Übungsblatt Klavier" }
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
