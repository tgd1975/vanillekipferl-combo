# Konzept: Welche Stimmlage habe ich? – Stimmlage messen im Gesangstrainer

Stand: 2026-12-21 · Status: **in Diskussion** · betrifft `docs/gesang/`, `docs/js/tonziel.js`, `docs/js/erkennung.js`,
`docs/js/synth.js`, `docs/handbuch/gesang.html`, `tools/layout-pruefen.cjs`, mittelbar `besetzung.toml`

## 1 Ziel

Wer singt, findet im Gesangstrainer heraus, **welche Töne die eigene Stimme wirklich schafft** und welcher Stimmlage
das am ehesten entspricht: tiefster und höchster haltbarer Ton, der bequeme Bereich dazwischen, daneben die
Stimmlagen von Sopran bis Bass und ein Vorschlag („am ehesten Tenor“). Danach übt der Trainer auf Wunsch genau in
diesem Bereich.

Anlass: Die Bassstimme von Stille Nacht ging in Takt 5 und 7 auf das große F – zu tief für den, der sie singt.
Die Lage `F–d` in `besetzung.toml` war nie an einer Stimme gemessen, sondern aus den Noten abgelesen
(geändert am 2026-12-21 auf `G–d`, Takt 5 und 7 auf c).

Nicht Ziel:

- **Klangfarbe und Stimmfach.** Ob eine Stimme dunkel oder hell klingt, wo die Registerwechsel liegen, entscheidet
  eine Gesangslehrerin, kein Mikrofon. Das Ergebnis heißt deshalb „Umfang“ und „am ehesten“, nie „du bist Bass“.
- **Namen in `besetzung.toml`.** Dort steht weiterhin, was eine Stimme kann, nicht wer sie singt. Ein Messergebnis
  kann der Besitzer als Lage einer Stimme übernehmen – von Hand, nicht automatisch.
- **Stimmbildung.** Keine Übungen, um den Umfang zu erweitern.

## 2 Ausgangslage

- Der Gesangstrainer misst alle 20 ms Tonhöhe und Pegel (`Analysator` in `docs/js/erkennung.js`, im Hauptthread,
  `mikro.js`) und kennt vier feste Übungsbereiche (`LAGEN` in `docs/js/tonziel.js`): Sopran c'–e'', Alt g–c'',
  Tenor c–f', Bass F–c'. Bariton und Mezzosopran gibt es nicht.
- Übungen heute: Zufall, Sequenz, Lied, Frei singen. „Frei singen“ zeigt die Tonhöhe ohne Ziel – die Erkennung für
  eine Messung ist also vorhanden.
- **Erkennung über die ganze Spanne** (Prüfung durch den Agenten `konzept-pruefer`, 2026-12-21, künstliche Töne):
  vom großen C bis c''' (MIDI 36–84, 65–1047 Hz) erkennt `yin` jeden Halbton ohne Oktavfehler, auch mit schwachem
  Grundton, Brummen und Rauschen. Die Rechenzeit ist das Problem: über die ganze Spanne fest gesetzt 4,7 ms je
  Frame (23 % eines Kerns am Rechner), mit der Formel von `gesang.js` (Umfang ±14 Halbtöne) 61 ms – unbrauchbar.
  Am Handy (geschätzt 3–5× langsamer) reicht auch die feste Spanne nicht. Deshalb setzt die Messung den Bereich je
  Schritt (Abschnitt 3). Echte Stimme mit Knarren, Atem und Registerwechsel ist noch nicht geprüft.
- Im Trainer wird ein Ton, der eine Oktave neben dem Ziel liegt, in die Zieloktave „gefaltet“ (`falte` in
  `gesang.js`). Für die Messung wäre das falsch – wer oben eine Oktave tiefer singt, hätte sonst „getroffen“.
- Das Vorspiel-Timbre „voice“ (`synth.js`) ist fast ein Sinus; unter etwa G (100 Hz) geben Handy- und
  Laptoplautsprecher davon kaum etwas ab (Lautsprecher-Eigenschaft, nicht gemessen).

## 3 Ablauf der Messung

Eine neue Übung **„Stimmlage“** im Gesangstrainer (Ort: Frage F-1). Drei Schritte, jeder mit einem Satz Anleitung
und einem Knopf „Weiter“; dauert zusammen etwa drei Minuten (je Ton rund 4 s: Vorspielen, Nachhall, Halten,
Wechsel).

1. **Sprechlage.** „Zähl in normaler Lautstärke langsam von 1 bis 10.“ Der **Median** der erkannten Tonhöhe (mindestens
   2 s stimmhaft) ist die Sprechlage. Sie ist der Startton für die beiden nächsten Schritte – die bequeme Mitte
   liegt meist darüber, nicht dort. Erkennungsbereich in diesem Schritt: 62–400 Hz.
2. **Hinunter.** Der Trainer spielt einen Ton zwei Halbtöne über der Sprechlage vor, du singst ihn auf „a“ oder „o“
   nach, **in deiner eigenen Lage, nicht eine Oktave versetzt**. Gilt er als gehalten (Startwert: 1 s innerhalb von
   ±50 Cent, ohne Oktavfaltung), geht es einen Halbton tiefer. Was als Fehlversuch zählt: Frage F-7; zwei
   Fehlversuche am selben Ton beenden den Schritt, der letzte gehaltene Ton ist der **tiefste Ton**. Erkennungsbereich
   je Zielton ±1,5 Oktaven (`setRange`).
3. **Hinauf.** Dasselbe aufwärts ab der Sprechlage; Ergebnis ist der **höchste Ton**. Ob Kopfstimme mitzählt:
   Frage F-3.

Unter dem kleinen d spielt der Trainer den Ton mit Obertönen (Timbre „bass“ aus `synth.js`), damit er auch aus
kleinen Lautsprechern hörbar ist (Frage F-9). Wie in den anderen Übungen zählt die Zeit kurz nach dem Vorspielen
nicht (`NACHHALL`). Die Kurve zeigt in dieser Übung nur ein Fenster von ±12 Halbtönen um den Zielton.

**Fehlerfälle** (je ein fester Satz, Wortlaut in der Entscheidungsrunde):

| Fall | Was geschieht |
|---|---|
| Sprechlage nicht erkannt (zu leise, stumm) | „Ich höre dich nicht – näher ans Mikrofon und noch einmal zählen.“ Schritt beginnt neu. |
| In einer Richtung kein Ton gehalten | Der Startton gilt als Grenze; im Ergebnis ein Satz dazu. |
| Wechsel der Übung oder „Stopp“ während der Messung | Messung verworfen, nichts gemerkt. |
| Umfang schmaler als eine Oktave | Ergebnis wird gezeigt, aber ohne Vorschlag und ohne „Meine“: „Zu wenig Töne für einen Vorschlag – noch einmal messen.“ |

## 4 Ergebnis

Wenn die Messung fertig ist, steht das Ergebnis an der Stelle der Kurve (Anordnung: Frage F-8): eine Zeile mit drei
Werten und darunter die Stimmlagen als Balken neben dem eigenen Umfang. Beispiel:

> **Dein Umfang: c – a'** · bequem: d – g' · Sprechlage: H
> Am ehesten **Tenor**, danach Bariton.

| Lage | Umfang (Startwert, Frage F-4) |
|---|---|
| Sopran | c' – a'' |
| Mezzosopran | a – f'' |
| Alt | f – d'' |
| Tenor | c – a' |
| Bariton | A – f' |
| Bass | E – d' |

- **Bequem** heißt: der gemessene Umfang ohne die äußersten zwei Halbtöne an jedem Ende (Startwert).
- **Vorschlag** (Regel: Frage F-5, Vorschlag des Prüfers): Für jede Lage zählt, wie gut sie und der bequeme Bereich
  übereinstimmen – gemeinsame Halbtöne geteilt durch die Halbtöne beider zusammen. Im Beispiel (bequem d–g'): Tenor
  0,81, Bariton 0,68, Alt 0,58. Die beste Lage ist der Vorschlag, die zweitbeste steht als „danach“. Liegen die zwei
  besten höchstens 0,05 auseinander, heißt es „zwischen Tenor und Bariton“.
- **Hinweis unter dem Ergebnis**, immer: „Gemessen wird, welche Töne du heute schaffst – nicht, wie deine Stimme
  klingt. Tiefe Töne gehen am Morgen und ohne Einsingen oft schlechter; miss an zwei, drei Tagen.“

Die Ergebnistabelle zeigt **weite Chorlagen**; `LAGEN` im Trainer bleiben **bequeme Übungsbereiche** und sind
schmaler. Das Handbuch sagt den Unterschied in einem Satz.

## 5 Was mit dem Ergebnis geschieht

- Gemerkt im `localStorage` unter `vk.gesang.stimmlage`: eine Liste der letzten Messungen (je tiefster, höchster Ton
  als MIDI, Sprechlage, Datum), wie viele: Frage F-6. Ältere Einträge fallen heraus; ein fehlender oder kaputter
  Eintrag heißt „noch nicht gemessen“.
- **Bariton** kommt als feste Lage zu `LAGEN` (Startwert A–e', MIDI 45–64, überbrückt Tenor und Bass; Frage F-4).
  Alte gemerkte Einstellungen bleiben gültig, Bestwerte bekommen den neuen Schlüssel `sequenz:<Stufe>:bariton`.
- Auf Wunsch (Frage F-5) erscheint in der Auswahl „Stimmlage“ von Zufall und Sequenz ein Eintrag **„Meine“**, der
  den bequemen Bereich als Übungsbereich nimmt. Technik: alle Zugriffe auf `LAGEN[cfg.lage]` gehen über eine
  Funktion, die „Meine“ aus dem Speicher auflöst und ohne Messung auf „Alt“ zurückfällt; Mindestbreite 14 Halbtöne
  (schmaler: Frage F-10); der Bestwert trägt den Bereich im Schlüssel (`sequenz:<Stufe>:meine:<lo>-<hi>`), damit
  Rekorde über verschiedene Bereiche nicht verglichen werden.
- Das Handbuch (`docs/handbuch/gesang.html`, `einstellungen.html`) beschreibt die Übung im selben Commit;
  `tools/layout-pruefen.cjs` und der Aufbau-Test kennen die fünfte Übung.

## 6 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Messen) | Übung „Stimmlage“ mit den drei Schritten, Fehlerfällen (Abschnitt 3) und dem Ergebnis (Abschnitt 4); nur Anzeige, nichts gemerkt. Bariton in `LAGEN`. Handbuch. | Tests mit künstlichen Tönen (gleitend und gestuft, großes C bis c''') liefern tiefsten und höchsten Ton ohne Oktavfehler; Rechenzeit je Frame im Test unter 3 ms am Rechner; Layout-Prüfung am Handy ohne Scrollen; Seite hell und dunkel angesehen; Probe des Besitzers mit eigener Stimme am Handy und am Laptop (tiefe Töne hörbar, Umfang passt zum Eindruck). |
| Stufe 2 (Meine Lage) | Ergebnis gemerkt; „Meine“ in der Lagenauswahl von Zufall und Sequenz. Handbuch. | Nach einer Messung und Neuladen übt Zufall im bequemen Bereich; ohne Messung erscheint „Meine“ nicht; schmale Messung wie in F-10 entschieden; Tests grün. |

## 7 Offene Fragen

| Nr. | Frage | Vorschlag |
|---|---|---|
| F-1 | Wo liegt die Messung: als fünfte Übung im Gesangstrainer neben Zufall, Sequenz, Lied, Frei singen – oder als eigene Kachel auf der Startseite? | Fünfte Übung; Erkennung und Mikrofon sind dort schon eingerichtet. |
| F-2 | Nachsingen in Halbtonschritten (Trainer spielt vor) – oder frei gleiten wie eine Sirene, und der Trainer merkt sich den tiefsten und höchsten gehaltenen Ton? | Halbtonschritte: verlässlicher, auch ohne Übung; Gleiten verführt zu kurzen Brummtönen. |
| F-3 | Kopfstimme (Falsett): mitzählen, getrennt zeigen oder nicht messen? | Per Mikrofon nicht unterscheidbar; Anleitung „ohne Kopfstimme“, der Schritt endet, wo du aufhörst. |
| F-4 | Welche Lagen zeigt das Ergebnis (alle sechs oder die vier der Besetzung), mit welchen Umfängen; und Bariton in `LAGEN` als A–e'? | Alle sechs mit den Werten aus Abschnitt 4; Bariton A–e'. |
| F-5 | Vorschlagsregel wie in Abschnitt 4 (Übereinstimmung, „zwischen“ bei ≤ 0,05) – und das Ergebnis als Übungsbereich „Meine“ (Stufe 2)? | Beides ja. |
| F-6 | Mehrere Messungen: nur die letzte merken – oder die letzten drei und den Bereich zeigen, der in allen gelang? | Die letzten drei, Ergebnis aus dem, was in allen gelang. |
| F-7 | Wann ist ein Versuch misslungen: Knopf „Schaff ich nicht“ plus 8 s ohne Treffer (Pedaltaste D = derselbe Knopf) – oder nur der Knopf? | Knopf plus 8 s: wer am Rand singt, tippt ungern. |
| F-8 | Wo steht das Ergebnis: an der Stelle der Kurve – oder darunter wie die Manöverkritik? | An der Stelle der Kurve; am Handy bleibt so alles ohne Scrollen im Bild. |
| F-9 | Tiefe Vorspieltöne (unter d) mit Obertönen (Timbre „bass“) – oder nur ein Hinweis „für die Tiefe Kopfhörer“? | Obertöne; beim Probelauf auf Handy und Laptop anhören. |
| F-10 | Bequemer Bereich schmaler als 14 Halbtöne: auf 14 auffüllen (gleich viel nach oben und unten) – oder „Meine“ dann nicht anbieten? | Nicht anbieten; aufgefüllt hieße wieder Töne, die nicht gemessen sind. |
| F-11 | Wortlaut: Anleitungssätze (Abschnitt 3), Fehlersätze, Ergebniszeile und Hinweis (Abschnitt 4) wie entworfen? | Ja, nach der ersten Probe nachschärfen. |

## 8 Entscheidungen

Noch keine. Offen ist alles in Abschnitt 7.
