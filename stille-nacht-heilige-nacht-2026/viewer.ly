% ============================================================================
%  Web-Viewer: derselbe Notensatz wie stille-nacht.ly, aber als SVG (eine Datei
%  pro Seite). Jeder Notenkopf, jede Pause und jeder Taktstrich bekommt
%    data-t   = Zeitpunkt im Stück (in ganzen Noten, wie im Trainer-JSON)
%    data-sys = Startzeitpunkt der Notenzeile (System), zu der er gehört
%    data-k   = n (Note), r (Pause), bar (Taktstrich)
%  Daraus berechnet der Viewer die Position des mitlaufenden Strichs.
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
