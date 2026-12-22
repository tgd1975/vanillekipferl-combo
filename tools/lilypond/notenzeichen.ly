% ============================================================================
%  Notenzeichen für den Notenlesetrainer (docs/lesen/): Violinschlüssel, ganze Note,
%  Kreuz und B in der Schrift Emmentaler. tools/notenzeichen.py setzt diese Datei mit
%  LilyPond und liest die Pfade der Zeichen aus dem SVG – die Reihenfolge ist fest:
%  nach der x-Lage im SVG Schlüssel, Kreuz, Notenkopf, B, Notenkopf (cis'' und des'').
%  Ändert sich diese Datei, ändert sich ihr Stempel im erzeugten Modul docs/js/notenzeichen.js.
% ============================================================================
\version "2.24.0"
\paper { indent = 0 tagline = ##f page-breaking = #ly:one-line-breaking }
\score {
  \new Staff \with { \remove Time_signature_engraver } { \clef treble cis''1 des''1 }
  \layout { }
}
