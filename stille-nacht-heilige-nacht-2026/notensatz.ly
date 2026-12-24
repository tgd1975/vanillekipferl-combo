% ============================================================================
%  Stille Nacht, heilige Nacht – Die Vanillekipferl-Combo, Weihnachten 2026
%  Layout der PDF-Ausgabe. Die Noten selbst stehen in noten.ly.
%  PDFs erzeugen: python3 tools/lied.py stille-nacht-heilige-nacht-2026   (an der Repo-Wurzel)
%
%  Jedes \bookpart trägt im \header die Kennung seines Blatts (vkblatt = "…"); sie steht in lied.toml. Im Druck
%  bleibt das Feld unsichtbar, für den Web-Viewer macht tools/lilypond/zeitmarken.ily eine Marke daraus.
%
%  \bookpart je Ausgabe: Partitur, Partitur (reduziert: Sopran, Gitarre, E-Bass, Klavier), Gesang, je ein Blatt für Sopran, Alt 1, Alt 2 und Bass,
%  Gitarre, Ukulele (hohes g / low G), E-Bass, Klavier
% ============================================================================

\version "2.24.0"
\include "noten.ly"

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

% Strophe 2 und 3, unter den Gesangsblättern und den Partituren
strophen = \markup \fill-line { \null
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

% Einzelblatt je Gesangsstimme zum Ausdrucken: nur die eigene Stimme mit Text, vier Takte pro Zeile
einzelblatt = #(define-music-function (voice music) (string? ly:music?)
  #{
    <<
      \new ChordNames \chordNames
      \new Devnull { s2.*4 \break s2.*4 \break s2.*4 }
      \new Staff { \global \new Voice = #voice $music }
      \new Lyrics \lyricsto #voice \verseOne
    >>
  #})

\bookpart {
  \header { subtitle = "Partitur" vkblatt = "partitur" }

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
    \new Staff \with { instrumentName = \markup \center-column { "Mundharmonika" \small "(Loch)" } shortInstrumentName = "Mh." }
      { \global \clef "treble^8" \harp }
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

\markup \strophen
}

\bookpart {
  \header { subtitle = "Partitur (reduziert) – Sopran, Gitarre, E-Bass, Klavier" vkblatt = "partitur-reduziert" }

\score {
  <<
    \new ChordNames \chordNames
    \new Devnull { s2.*4 \break s2.*4 \break s2.*4 }
    \new Staff \with { instrumentName = \markup \center-column { "Sopran" "(Melodie)" } shortInstrumentName = "S." }
      { \global \new Voice = "mel" \melody }
    \new Lyrics \lyricsto "mel" \verseOne
    \new Staff \with { instrumentName = "Gitarre" shortInstrumentName = "Git." }
      { \global \clef "treble_8" \gtr }
    \new TabStaff \with { instrumentName = \markup \center-column { "E-Bass" \small \line { "G D A E" } } shortInstrumentName = "E-B."
        \override TabNoteHead.font-size = #1
        stringTunings = #bass-tuning }
      { \tabFullNotation \global \bassMusic }
    \new PianoStaff \with { instrumentName = "Klavier" shortInstrumentName = "Klav." } <<
      \new Staff { \global \pianoRH }
      \new Staff { \global \pianoLH }
    >>
  >>
  \layout {
    #(layout-set-staff-size 14) indent = 20\mm short-indent = 9\mm
    % Notengröße 14 und enge Abstände: alle drei Zeilen samt Strophe 2 und 3 auf einer A4-Seite (bei 14,5 läuft die Strophe auf die nächste)
    \context { \Score
      \override StaffGrouper.staff-staff-spacing = #'((basic-distance . 7) (minimum-distance . 5) (padding . 1) (stretchability . 5))
      \override StaffGrouper.staffgroup-staff-spacing = #'((basic-distance . 7) (minimum-distance . 5) (padding . 1) (stretchability . 5))
    }
    \context { \Lyrics \override VerticalAxisGroup.nonstaff-relatedstaff-spacing = #'((basic-distance . 3) (padding . 0.5)) }
  }
}

\markup \strophen
}

\bookpart {
  \header { subtitle = "Gesang – Sopran (Melodie), Alt 1, Alt 2, Bass" vkblatt = "gesang" }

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

\markup \strophen
}

\bookpart {
  \header { subtitle = \markup \fontsize #5 "Sopran (Melodie)" vkblatt = "sopran" }
  \paper {
    system-system-spacing = #'((basic-distance . 22) (minimum-distance . 18) (padding . 9) (stretchability . 0))
    score-markup-spacing = #'((basic-distance . 18) (padding . 8) (stretchability . 0))
  }
  \score { \einzelblatt "mel" \melody \layout { #(layout-set-staff-size 23) indent = 0 short-indent = 0 } }
  \markup \fontsize #2 \strophen
}

\bookpart {
  \header { subtitle = \markup \fontsize #5 "Alt 1" vkblatt = "alt1" }
  \paper {
    system-system-spacing = #'((basic-distance . 22) (minimum-distance . 18) (padding . 9) (stretchability . 0))
    score-markup-spacing = #'((basic-distance . 18) (padding . 8) (stretchability . 0))
  }
  \score { \einzelblatt "alt" \alto \layout { #(layout-set-staff-size 23) indent = 0 short-indent = 0 } }
  \markup \fontsize #2 \strophen
}

\bookpart {
  \header { subtitle = \markup \fontsize #5 "Alt 2" vkblatt = "alt2" }
  \paper {
    system-system-spacing = #'((basic-distance . 22) (minimum-distance . 18) (padding . 9) (stretchability . 0))
    score-markup-spacing = #'((basic-distance . 18) (padding . 8) (stretchability . 0))
  }
  \score { \einzelblatt "altzwei" \altoTwo \layout { #(layout-set-staff-size 23) indent = 0 short-indent = 0 } }
  \markup \fontsize #2 \strophen
}

\bookpart {
  \header { subtitle = \markup \fontsize #5 "Bass" vkblatt = "bass" }
  \paper {
    system-system-spacing = #'((basic-distance . 22) (minimum-distance . 18) (padding . 9) (stretchability . 0))
    score-markup-spacing = #'((basic-distance . 18) (padding . 8) (stretchability . 0))
  }
  \score { \einzelblatt "maenner" \mvoice \layout { #(layout-set-staff-size 23) indent = 0 short-indent = 0 } }
  \markup \fontsize #2 \strophen
}

\bookpart {
  \header { subtitle = "Gitarre (mit Bass-Gesang zum Mitsingen)" vkblatt = "gitarre" }
\markup \override #'(size . 1.6) \fill-line { \null
  \center-column { \bold "C" \fret-diagram-terse "x;3;2;o;1;o;" }
  \center-column { \bold "F (leicht)" \fret-diagram-terse "x;x;3;2;1;1;" }
  \center-column { \bold "G7" \fret-diagram-terse "3;2;o;o;o;1;" }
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
  \header { subtitle = "Tenor-Ukulele – normale Stimmung (hohes g)" vkblatt = "uke-high" }
\markup \override #'(fret-diagram-details . ((string-count . 4) (fret-count . 4))) \override #'(size . 1.6)
\fill-line { \null
  \center-column { \bold "C" \fret-diagram-terse "o;o;o;3;" }
  \center-column { \bold "F" \fret-diagram-terse "2;o;1;o;" }
  \center-column { \bold "G7" \fret-diagram-terse "o;2;1;2;" }
  \null }
\score {
  <<
    \new ChordNames \chordNames
    \new Devnull { s2.*4 \break s2.*4 \break s2.*4 }
    \new Staff \with { instrumentName = \markup \center-column { "Ukulele" "(hohes g)" } shortInstrumentName = "Uk." }
      { \global \ukeHigh }
  >>
  \layout { #(layout-set-staff-size 23) }
}

\markup \small \italic \justify {
  Stimmung g' c' e' a' (normal, hohe g-Saite). Zahl über der Note = Bund (0 = leere Saite).
  Zahl im Kreis = Saite (1 = A, 2 = E, 3 = C, 4 = g). Das g' wird auf der leeren hohen g-Saite gespielt.
  Takt 9–10 liegen hoch auf der A-Saite (bis Bund 8). Begleiten geht auch: Akkordsymbole über den Noten. }
}

\bookpart {
  \header { subtitle = "Tenor-Ukulele – low G" vkblatt = "uke-low" }
\markup \override #'(fret-diagram-details . ((string-count . 4) (fret-count . 4))) \override #'(size . 1.6)
\fill-line { \null
  \center-column { \bold "C" \fret-diagram-terse "o;o;o;3;" }
  \center-column { \bold "F" \fret-diagram-terse "2;o;1;o;" }
  \center-column { \bold "G7" \fret-diagram-terse "o;2;1;2;" }
  \null }
\score {
  <<
    \new ChordNames \chordNames
    \new Devnull { s2.*4 \break s2.*4 \break s2.*4 }
    \new Staff \with { instrumentName = \markup \center-column { "Ukulele" "(low G)" } shortInstrumentName = "Uk.G" }
      { \global \ukeLow }
  >>
  \layout { #(layout-set-staff-size 23) }
}

\markup \small \italic \justify {
  Stimmung G c' e' a' (low G, tiefe G-Saite). Zahl über der Note = Bund, Zahl im Kreis = Saite
  (1 = A, 2 = E, 3 = C, 4 = G). Unterschied zur normalen Stimmung: das g' liegt auf der E-Saite, Bund 3
  (die tiefe G-Saite wird für die Melodie nicht gebraucht). Takt 9–10 hoch auf der A-Saite (bis Bund 8).
  Begleiten geht auch: Akkordsymbole über den Noten. }
}

\bookpart {
  \header { subtitle = "E-Bass (Noten und Tabulatur)" vkblatt = "e-bass" }

\score {
  <<
    \new ChordNames \chordNames
    \new Devnull { s2.*4 \break s2.*4 \break s2.*4 }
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
  Basslinie unverändert aus dem Klavierheft (linke Hand, C-Dur), Takt 11 mit den Zweiklängen wie im Heft.
  Oben Noten (Bass klingt wie üblich eine Oktave tiefer als notiert), unten Tab: oberste Linie = G-Saite, unterste = E-Saite,
  Zahl = Bund. Takt 9–10 auf der G-Saite bis Bund 9. }
}

\bookpart {
  \header { subtitle = "Klavier (mit Alt 2 zum Mitsingen)" vkblatt = "klavier" }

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
