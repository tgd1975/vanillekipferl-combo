% ============================================================================
%  Zeitmarken für den Web-Viewer – gemeinsam für alle Stücke (tools/lied.py bindet die Datei
%  über -I ein: \include "zeitmarken.ily").
%
%  Jeder Notenkopf, jede Pause und jeder Taktstrich bekommt im SVG
%    data-t   = Zeitpunkt im Stück (in ganzen Noten, wie im Trainer-JSON)
%    data-sys = Startzeitpunkt der Notenzeile (System), zu der er gehört
%    data-k   = n (Note), r (Pause), bar (Taktstrich)
%  Daraus berechnet der Viewer die Position des mitlaufenden Strichs.
%
%  Blatt-Kennung: jedes \bookpart trägt im \header ein Feld  vkblatt = "<kennung>".
%  Der Titelblock (bookTitleMarkup) schreibt daraus eine unsichtbare Marke
%  <a xlink:href="vkblatt:<kennung>"> ins SVG; tools/lied.py liest sie und entfernt sie wieder.
%  Fehlt das Feld, steht dort „vkblatt:“ ohne Kennung – der Bau bricht dann ab.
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

% Marke mit der Blatt-Kennung (Größe null, nimmt keinen Platz)
#(define-markup-command (vk-marke layout props) ()
   (interpret-markup layout props
     (markup #:with-url (string-append "vkblatt:" (chain-assoc-get 'header:vkblatt props "")) #:null)))

% der Standard-Titelblock von LilyPond, mit der Marke am Anfang (sie hat keine Ausdehnung)
\paper {
  bookTitleMarkup = \markup {
    \combine \vk-marke #(ly:output-def-lookup $defaultpaper 'bookTitleMarkup)
  }
}
