% ============================================================================
%  Export der Notenereignisse für den Web-Trainer – gemeinsam für alle Stücke.
%  tools/lied.py erzeugt beim Bauen eine trainer.ly, die diese Datei einbindet und je Stimme eine Notenzeile mit
%  instrumentName = "<kennung>" setzt. Je Notenzeile entsteht eine Datei <ausgabename>-<instrumentName>.notes,
%  Tabulator-getrennt:
%    <zeit>  note   <midi>  <dauer>  <länge>  <zeile>  <spalte>  <datei>
%                  (zeile ab 1, spalte = Zeichen ab 0 in der Zeile – Tabulatoren zählen als ein Zeichen –, datei = Name
%                   der Quelle: die Stelle des Tons in der Quelle, tools/lied.py ergänzt dort die Bundangaben)
%    <zeit>  rest   <länge>          (Pause, auch ganztaktig R oder unsichtbar s: nur damit ein Schluss ohne Ton
%                                   zur Länge des Stücks zählt)
%    <zeit>  tie
%    <zeit>  slur   <-1 = Anfang, 1 = Ende>
%    <zeit>  tempo  <Schläge × Länge der Schlagnote in ganzen Noten pro Minute>
%    <zeit>  grace  (Vorschlagnoten werden nicht unterstützt, der Bau bricht ab)
%  Zeiten und Längen in ganzen Noten.
% ============================================================================
\version "2.24.0"

#(define (vk-zahl x) (exact->inexact x))

#(define (vk-zeile engraver . werte)
   (let* ((context (ly:translator-context engraver))
          (m (ly:context-current-moment context))
          (name (ly:context-property context 'instrumentName))
          (datei (string-append (ly:parser-output-name) "-" (if (string? name) name "ohne-name") ".notes"))
          (p (open-file datei "a")))
     (display
      (string-append
       (string-join
        (append (list (ly:format "~a" (vk-zahl (ly:moment-main m))))
                (map (lambda (w) (ly:format "~a" w)) werte))
        "\t")
       "\n")
      p)
     (close p)))

#(define (vk-note engraver event)
   (let* ((o (ly:input-file-line-char-column (ly:event-property event 'origin)))
          (pitch (ly:event-property event 'pitch))
          (dauer (ly:event-property event 'duration)))
     (if (ly:pitch? pitch)
         (if (zero? (ly:moment-grace-numerator
                     (ly:context-current-moment (ly:translator-context engraver))))
             (vk-zeile engraver "note" (+ 60 (ly:pitch-semitones pitch))
                       (ly:duration->string dauer)
                       (vk-zahl (ly:moment-main (ly:duration-length dauer)))
                       (cadr o) (caddr o) (basename (car o)))
             (vk-zeile engraver "grace")))))

#(define (vk-pause engraver event)
   (let ((dauer (ly:event-property event 'duration)))
     (if (ly:duration? dauer)
         (vk-zeile engraver "rest" (vk-zahl (ly:moment-main (ly:duration-length dauer)))))))

#(define (vk-tempo engraver event)
   (let ((zahl (ly:event-property event 'metronome-count))
         (einheit (ly:event-property event 'tempo-unit)))
     (if (and (ly:duration? einheit) (or (number? zahl) (pair? zahl)))
         (vk-zeile engraver "tempo"
                   (* (vk-zahl (if (pair? zahl) (/ (+ (car zahl) (cdr zahl)) 2) zahl))
                      (vk-zahl (ly:moment-main (ly:duration-length einheit))))))))

#(define (vk-bogen engraver event)
   (vk-zeile engraver "slur" (ly:event-property event 'span-direction)))

#(define (vk-haltebogen engraver event)
   (vk-zeile engraver "tie"))

#(define vk-export-engraver
   (make-engraver
    (listeners
     (tempo-change-event . vk-tempo)
     (note-event . vk-note)
     (rest-event . vk-pause)
     (multi-measure-rest-event . vk-pause)
     (skip-event . vk-pause)
     (slur-event . vk-bogen)
     (tie-event . vk-haltebogen))))

\layout { \context { \Voice \consists #vk-export-engraver } }
