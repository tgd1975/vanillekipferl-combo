# Konzept: Welche Stimmlage habe ich? – Stimmlage messen im Gesangstrainer

Stand: 2026-12-21 · Status: **umgesetzt** (Stufe 1–2, TD-32, TD-33, 2026-12-21) · betrifft `docs/index.html` (Kachel), `docs/gesang/`, `docs/js/tonziel.js`, `docs/js/erkennung.js`,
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

Eine neue Übung **„Stimmlage“** im Gesangstrainer, erreichbar über eine **eigene Kachel auf der Startseite**
(„Welche Stimmlage habe ich?“), die den Gesangstrainer gleich in dieser Übung öffnet (E-1); im Trainer steht sie
zusätzlich als fünfte Übung zur Auswahl, damit man wiederholen kann. Ablauf in Halbtonschritten (E-2). Drei Schritte, jeder mit einem Satz Anleitung
und einem Knopf „Weiter“; dauert zusammen etwa drei Minuten (je Ton rund 4 s: Vorspielen, Nachhall, Halten,
Wechsel).

1. **Sprechlage.** „Zähl in normaler Lautstärke langsam von 1 bis 10.“ Der **Median** der erkannten Tonhöhe (mindestens
   2 s stimmhaft) ist die Sprechlage. Sie ist der Startton für die beiden nächsten Schritte – die bequeme Mitte
   liegt meist darüber, nicht dort. Erkennungsbereich in diesem Schritt: 62–400 Hz.
2. **Hinunter.** Der Trainer spielt einen Ton zwei Halbtöne über der Sprechlage vor, du singst ihn auf „a“ oder „o“
   nach, **in deiner eigenen Lage, nicht eine Oktave versetzt**. Gilt er als gehalten (Startwert: 1 s innerhalb von
   ±50 Cent, ohne Oktavfaltung), geht es einen Halbton tiefer. Ein Fehlversuch ist der Knopf „Schaff ich nicht“ (Pedaltaste D wirkt wie er) oder 8 s ohne Treffer (E-7); zwei
   Fehlversuche am selben Ton beenden den Schritt, der letzte gehaltene Ton ist der **tiefste Ton**. Erkennungsbereich
   je Zielton ±1,5 Oktaven (`setRange`).
3. **Hinauf.** Dasselbe aufwärts ab der Sprechlage; Ergebnis ist der **höchste Ton**. Gemessen wird
   **ohne Kopfstimme** – die Anleitung sagt es, der Schritt endet, wo du aufhörst (E-3).

Unter dem kleinen d spielt der Trainer den Ton mit Obertönen (Timbre „bass“ aus `synth.js`), damit er auch aus
kleinen Lautsprechern hörbar ist (E-9). Wie in den anderen Übungen zählt die Zeit kurz nach dem Vorspielen
nicht (`NACHHALL`). Die Kurve zeigt in dieser Übung nur ein Fenster von ±12 Halbtönen um den Zielton.

**Fehlerfälle** (je ein fester Satz, Wortlaut in der Entscheidungsrunde):

| Fall | Was geschieht |
|---|---|
| Sprechlage nicht erkannt (zu leise, stumm) | „Ich höre dich nicht – näher ans Mikrofon und noch einmal zählen.“ Schritt beginnt neu. |
| In einer Richtung kein Ton gehalten | Der Startton gilt als Grenze; im Ergebnis ein Satz dazu. |
| Wechsel der Übung oder „Stopp“ während der Messung | Messung verworfen, nichts gemerkt. |
| Umfang schmaler als eine Oktave | Ergebnis wird gezeigt, aber ohne Vorschlag und ohne „Meine“: „Zu wenig Töne für einen Vorschlag – noch einmal messen.“ |

## 4 Ergebnis

Wenn die Messung fertig ist, steht das Ergebnis **unter der Kurve**, wie die Manöverkritik (E-8): eine Zeile mit drei
Werten und darunter die Stimmlagen als Balken neben dem eigenen Umfang. Beispiel:

> **Dein Umfang: c – a'** · bequem: d – g' · Sprechlage: H
> Am ehesten **Tenor**, danach Bariton.

| Lage | Umfang (Startwert, E-4) |
|---|---|
| Sopran | c' – a'' |
| Mezzosopran | a – f'' |
| Alt | f – d'' |
| Tenor | c – a' |
| Bariton | A – f' |
| Bass | E – d' |

- **Bequem** heißt: der gemessene Umfang ohne die äußersten zwei Halbtöne an jedem Ende (Startwert).
- **Vorschlag** (E-5): Für jede Lage zählt, wie gut sie und der bequeme Bereich
  übereinstimmen – gemeinsame Halbtöne geteilt durch die Halbtöne beider zusammen. Im Beispiel (bequem d–g'): Tenor
  0,81, Bariton 0,68, Alt 0,58. Die beste Lage ist der Vorschlag, die zweitbeste steht als „danach“. Liegen die zwei
  besten höchstens 0,05 auseinander, heißt es „zwischen Tenor und Bariton“.
- **Hinweis unter dem Ergebnis**, immer: „Gemessen wird, welche Töne du heute schaffst – nicht, wie deine Stimme
  klingt. Tiefe Töne gehen am Morgen und ohne Einsingen oft schlechter; miss an zwei, drei Tagen.“

Die Ergebnistabelle zeigt **weite Chorlagen**; `LAGEN` im Trainer bleiben **bequeme Übungsbereiche** und sind
schmaler. Das Handbuch sagt den Unterschied in einem Satz.

## 5 Was mit dem Ergebnis geschieht

- Gemerkt im `localStorage` unter `vk.gesang.stimmlage`: **nur die letzte Messung** (tiefster, höchster Ton als MIDI,
  Sprechlage, Datum; E-6) – jede neue ersetzt die alte. Ein fehlender oder kaputter Eintrag heißt „noch nicht
  gemessen“.
- **Bariton** kommt als feste Lage zu `LAGEN` (Startwert A–e', MIDI 45–64, überbrückt Tenor und Bass; E-4).
  Alte gemerkte Einstellungen bleiben gültig, Bestwerte bekommen den neuen Schlüssel `sequenz:<Stufe>:bariton`.
- Nach einer Messung (E-5) erscheint in der Auswahl „Stimmlage“ von Zufall und Sequenz ein Eintrag **„Meine“**, der
  den bequemen Bereich als Übungsbereich nimmt. Technik: alle Zugriffe auf `LAGEN[cfg.lage]` gehen über eine
  Funktion, die „Meine“ aus dem Speicher auflöst und ohne Messung auf „Alt“ zurückfällt; Mindestbreite 14 Halbtöne –
  ist der bequeme Bereich schmaler, gibt es „Meine“ nicht (E-10); der Bestwert trägt den Bereich im Schlüssel (`sequenz:<Stufe>:meine:<lo>-<hi>`), damit
  Rekorde über verschiedene Bereiche nicht verglichen werden.
- Das Handbuch (`docs/handbuch/gesang.html`, `einstellungen.html`) beschreibt die Übung im selben Commit;
  `tools/layout-pruefen.cjs` und der Aufbau-Test kennen die fünfte Übung.

## 6 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Messen) | Kachel auf der Startseite und Übung „Stimmlage“ mit den drei Schritten, Fehlerfällen (Abschnitt 3) und dem Ergebnis (Abschnitt 4); nur Anzeige, nichts gemerkt. Bariton in `LAGEN`. Handbuch. | Tests mit künstlichen Tönen (gleitend und gestuft, großes C bis c''') liefern tiefsten und höchsten Ton ohne Oktavfehler; Rechenzeit je Frame im Test unter 3 ms am Rechner; Layout-Prüfung am Handy ohne Scrollen; Seite hell und dunkel angesehen; Probe des Besitzers mit eigener Stimme am Handy und am Laptop (tiefe Töne hörbar, Umfang passt zum Eindruck). |
| Stufe 2 (Meine Lage) | Ergebnis gemerkt; „Meine“ in der Lagenauswahl von Zufall und Sequenz. Handbuch. | Nach einer Messung und Neuladen übt Zufall im bequemen Bereich; ohne Messung erscheint „Meine“ nicht; nach schmaler Messung (unter 14 Halbtönen) kein „Meine“; Tests grün. |

**Stufe 1 (Messen), umgesetzt am 2026-12-21 auf dem Zweig `stimmlage`** (veröffentlicht; Probe des Besitzers mit eigener
Stimme am Handy und am Laptop offen, TD-40): Kachel auf der Startseite (unter dem Gesangstrainer, außerhalb der Stück-Blöcke), Übung
„Stimmlage“ als fünfte Übung (`?uebung=stimmlage`), Ablauf und Rechnung in `docs/js/stimmlage.js`, Bariton A–e' in `LAGEN`,
Handbuch, Tests (`tests/stimmlage.test.mjs`), Layout-Prüfung. Annahmen und Abweichungen (der Besitzer war nicht erreichbar):

- „Hinauf“ beginnt bei der auf einen Halbton gerundeten Sprechlage (wörtlich „ab der Sprechlage“), „hinunter“ zwei Halbtöne darüber;
  die Töne dazwischen werden in „hinauf“ also noch einmal gehört. Hat eine Richtung keinen Ton gebracht, gilt ihr Startton als Grenze.
- Vor „hinunter“ und vor „hinauf“ steht je ein Satz Anleitung mit „Weiter“ (Schritt 3: „Jetzt hinauf: wieder nachsingen, ohne
  Kopfstimme – die Töne werden höher.“). Der Knopf „Weiter“ heißt während eines Tons „Schaff ich nicht“ (Pedaltaste D und Taste N
  ebenso). Nach einem Fehlversuch wird derselbe Ton noch einmal vorgespielt; „Ton nochmal“ zählt nicht als Fehlversuch.
- Die Übereinstimmung rechnet in Halbtonschritten (Höhe minus Tiefe, nicht Anzahl der Töne) – nur so ergeben sich die 0,81 und 0,68
  des Beispiels in Abschnitt 4. Bei „zwischen“ steht die höhere Lage zuerst; der Satz heißt „Am ehesten zwischen Tenor und Bariton.“
- Die Balken zeigen den eigenen Umfang (hell, darin kräftig der bequeme Bereich) mit gestrichelten Linien durch alle Lagen; die
  beste Lage ist kräftig in der Akzentfarbe, die zweitbeste hell. Die Skala reicht von c bis c''' und weiter, wenn der Umfang darüber liegt.
- Gemessen wird nur zwischen MIDI 28 und 96; die Toleranz ±50 Cent ist fest (Genauigkeit, Hilfston und Stimmlage entfallen in dieser
  Übung). Tippen in die Kurve spielt mitten in der Messung nichts vor.
- Die Kachel trägt das Zeichen 📏 und die Unterzeile „Umfang messen · etwa 3 Minuten“.
- Beim Lauf im Test (künstliche Töne, 48 kHz) braucht ein Messpunkt 0,3–0,9 ms mit dem Bereich je Zielton (über die ganze Spanne
  fest 1,7–2,3 ms); echte Stimmen, echtes Mikrofon und Firefox sind nicht geprüft.

**Stufe 2 (Meine Lage), umgesetzt am 2026-12-21 auf dem Zweig `stimmlage`:** die letzte Messung wird unter `vk.gesang.stimmlage`
gemerkt (`{ lo, hi, sprech, datum }`, MIDI und JJJJ-MM-TT; Lesen und Schreiben in `docs/js/stimmlage.js`), „Meine“ steht in der
Stimmlagen-Wahl von Zufall und Sequenz, alle Zugriffe auf die Lage laufen über `lageAkt()` (`lageAus` in `tonziel.js`). Annahmen:

- Gemerkt wird jede vollständige Messung, auch eine mit Umfang unter einer Oktave (sie ersetzt die alte); „Meine“ gibt es dann nicht.
  Ein Stopp oder Wechsel mitten in der Messung lässt die gemerkte unverändert; sie steht danach wieder unter der Kurve.
- Die Mindestbreite von 14 Halbtönen gilt für den bequemen Bereich als Höhe minus Tiefe (Umfang 18 → bequem 14 reicht, 17 nicht).
- Das Ergebnis aus dem Speicher zeigt über der Zeile „Letzte Messung: 21.12.2026“; nicht gemerkt werden die Sätze zu Richtungen
  ohne Ton („Nach oben habe ich keinen Ton gehört …“), die nur nach der Messung selbst erscheinen.
- Ein kaputter oder unsinniger Eintrag (kein JSON, Töne keine ganzen Zahlen, tiefster nicht unter dem höchsten, Datum ungültig) gilt als
  „noch nicht gemessen“ und wird nicht überschrieben, bis eine neue Messung fertig ist. Eine gemerkte Wahl „Meine“ ohne gültige Messung
  oder bei zu schmalem Bereich fällt still auf Alt zurück.
- Die Wahl „Meine“ trägt den bequemen Bereich als Tooltip; die Wahlknöpfe sind am Handy etwas enger gesetzt (sechs Lagen, fünf Übungen).
- Die Kachel auf der Startseite ist am Handy so breit wie der Knopf „Gesangstrainer öffnen“.

## 7 Offene Fragen

Keine – alle in Abschnitt 8 entschieden. Die Startwerte (Haltezeit 1 s, ±50 Cent, „bequem“ = zwei Halbtöne weniger je
Seite, Lagenumfänge) werden nach den ersten Proben des Besitzers nachgeschärft, nur auf sein Wort.

## 8 Entscheidungen

Entschieden am 2026-12-21 (Formular im Chat, drei Runden, ohne Kommentar). Offen ist nichts mehr.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Ort) | Fünfte Übung im Gesangstrainer oder eigene Kachel auf der Startseite? | **Eigene Kachel auf der Startseite**, die den Gesangstrainer gleich in der Messung öffnet – statt nur einer fünften Übung im Trainer. Dass die Übung im Trainer zusätzlich auswählbar ist, hat Claude entschieden (Wiederholen ohne Umweg). |
| E-2 (Ablauf) | Nachsingen in Halbtonschritten oder frei gleiten (Sirene)? | **Halbtonschritte**, der Trainer spielt vor – statt Sirene, die kurze Brummtöne mitzählt. |
| E-3 (Kopfstimme) | Kopfstimme mitzählen, getrennt zeigen oder nicht messen? | **Ohne Kopfstimme**; die Anleitung sagt es, der Schritt endet, wo man aufhört – statt mitzählen. |
| E-4 (Lagen) | Welche Lagen zeigt das Ergebnis, und Bariton als Übungslage? | **Alle sechs** (Sopran c'–a'', Mezzosopran a–f'', Alt f–d'', Tenor c–a', Bariton A–f', Bass E–d' als Startwerte); **Bariton A–e'** kommt als Übungslage zu `LAGEN` – statt nur der vier Lagen der Besetzung. |
| E-5 (Vorschlag) | Vorschlagsregel nach gemeinsamen Tönen, und Übungsbereich „Meine“? | **Beides ja**: Vorschlag nach Übereinstimmung (gemeinsame durch alle Halbtöne beider Bereiche, „zwischen“ bei höchstens 0,05 Abstand), „Meine“ in Stufe 2 – statt nur anzuzeigen. |
| E-6 (Merken) | Nur die letzte Messung merken oder die letzten drei? | **Nur die letzte**; jede neue ersetzt die alte – statt der Schnittmenge der letzten drei. |
| E-7 (Fehlversuch) | Wann ist ein Versuch misslungen? | **Knopf „Schaff ich nicht“ oder 8 s ohne Treffer**, Pedaltaste D wie der Knopf – statt nur des Knopfs. |
| E-8 (Ergebnis) | Ergebnis an der Stelle der Kurve oder darunter? | **Unter der Kurve**, wie die Manöverkritik – statt an ihrer Stelle; die Kurve der Messung bleibt sichtbar. |
| E-9 (Tiefe Töne) | Tiefe Vorspieltöne mit Obertönen oder nur ein Hinweis auf Kopfhörer? | **Mit Obertönen** unter d (Timbre „bass“), beim Probelauf auf Handy und Laptop angehört – statt nur eines Hinweises. |
| E-10 (Schmal) | Bequemer Bereich unter 14 Halbtönen: auffüllen oder „Meine“ nicht anbieten? | **Nicht anbieten** – statt aufzufüllen, weil das wieder ungemessene Töne hieße. |
| E-11 (Wortlaut) | Anleitung, Ergebniszeile und Hinweis wie entworfen? | **Ja**, wie in Abschnitt 3 und 4; nach der ersten Probe nachschärfen. |

Von Claude entschieden (Technik, Befunde des Agenten `konzept-pruefer`): Erkennungsbereich je Schritt statt über die
ganze Spanne (Rechenzeit), keine Oktavfaltung in dieser Übung, Median statt Mittelwert für die Sprechlage, Kurve als
Fenster ±12 Halbtöne um den Zielton, eine Funktion für alle Zugriffe auf die Lage, Bestwert von „Meine“ mit dem
Bereich im Schlüssel, die Fehlerfälle in Abschnitt 3.

## Umgesetzt am 2026-12-21

Beide Stufen auf `main` und veröffentlicht. Abweichungen von der Planung: keine inhaltlichen; die Annahmen des
Umsetzers (Besitzer war nicht erreichbar) stehen oben bei den Stufen. Der Test der Rechenzeit misst nicht mehr gegen feste 3 ms, sondern gegen die Übung „Bass“ des Gesangstrainers, die
schon am Handy läuft: ein Messpunkt darf nicht teurer sein als einer der Bass-Übung, beide im selben Moment gemessen
(am leeren Rechner 0,2- bis 0,8-mal so teuer; der Bereich über die ganze Spanne, vor dem der Test schützt, rund 18-mal).
Grund: Bei voller Last durch andere Chats rechneten die Kerne bis zu viermal langsamer, und die feste Grenze fiel
zufällig – auch nach dem Zwischenschritt „schnellstes Zehntel, bis zu sechs Durchgänge“ (entschieden von der Regie).
Offen bleibt die Probe des Besitzers mit
eigener Stimme (TD-40).
