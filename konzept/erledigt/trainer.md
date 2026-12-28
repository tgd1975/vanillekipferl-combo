# Konzept: Trainer neu – Notenblatt mit Aufnahme und Rückmeldung

Stand: 2026-12-26 · Status: **umgesetzt** (Stufe 1–4, TD-4, 2026-12-20; Branch `trainer-neu`), Stufe 5 nur bei Bedarf – kommt sie, wandert die Datei zurück nach `offen/` · betrifft `docs/trainer/` und `docs/viewer/`

## 1 Ziel

Vorbild ist der Feedback-Modus von Fender Play (Foto vom 2026-12-20): Das **Notenblatt steht ruhig da**, ein Strich
läuft mit, man nimmt sich beim Spielen oder Singen auf, und über jeder Notenzeile liegt danach die **eigene Aufnahme
als Streifen** – grün, wo es gepasst hat, orange und rot, wo nicht – mit einem kurzen Hinweis an der Stelle
(„Ton fehlt – schau in die Tab“). Am Rand eine Handvoll Knöpfe: Aufnehmen, Abspielen, Tempo, Schleife, Stimmgerät,
Stimmen.

Übernommen wird die Arbeitsweise, nicht das Aussehen; die Seite behält die Gestaltung der Combo-Seite.

Nicht Ziel: Videos, Benutzerkonten, Server, Ranglisten. Die Seite bleibt statisch auf GitHub Pages, ohne Build-Schritt.

## 2 Was an der jetzigen Version nicht passt

### 2.1 Unübersichtlich

- Eine Seite zeigt alles gleichzeitig: 7 Bedienelemente in der Leiste, 9 weitere unter „Einstellungen“,
  Laufband, „Jetzt“-Karte, Griffbrett, Stimmgerät-Nadel, Pegel, Auswertung, Hilfe.
- Das Laufband zeigt immer nur zwei Takte und hat mit dem Notenblatt, aus dem am Heiligen Abend gespielt wird,
  nichts zu tun. Wo man im Stück ist und wo die Fehler waren, sieht man nicht auf einen Blick.
- Trainer und Noten-Viewer sind zwei Seiten mit zwei Bedienungen für fast dasselbe.
- Technische Regler (Toleranz in Cent, Latenzausgleich in ms, Empfindlichkeit 1–10) stehen dort, wo ein Kind oder
  die Oma hinschaut.
- Die Rückmeldung ist eine Prozentzahl und ein Farbstreifen. Was falsch war (zu hoch, zu spät, gar nicht gehört),
  sagt sie nicht.

### 2.2 Mikrofon

**Festgestellt am 2026-12-20 (Firefox 160 unter Linux, Meldung „kein Signal – stummgeschaltet oder falsches
Mikrofon?“):** Das Standard-Eingabegerät des Systems ist die Logitech StreamCam, und die ist im System
stummgeschaltet. Firefox nimmt von ihr auf und bekommt digitale Stille. Jabra SPEAK 510 und das eingebaute Mikrofon
wären da, aber der Trainer bietet keine Gerätewahl an und sagt nicht, *welches* Gerät still ist – das ist Befund M-4.
Gegenprobe: Mit Firefox' eingebautem Testton-Mikrofon hört derselbe Trainer im selben Firefox einwandfrei und
erkennt den Ton; M-5 und M-6 treten in Firefox 160 also nicht auf und bleiben nur als Vorsichtsmaßnahme im Unterbau.

Die übrigen Punkte stammen aus dem Code und wirken erst, sobald ein Signal ankommt.

| Nr. | Befund | Wo | Sicherheit |
|---|---|---|---|
| M-1 (Anzeige friert ein) | Nach dem ersten Durchlauf wird das Mikrofon nicht mehr ausgewertet, bis man es aus- und wieder einschaltet: die Leerlauf-Schleife `idleListen` endet beim Start und wird nach dem Stopp nicht neu gestartet. | `trainer.js` Z. 296–301, 215–227 | sicher |
| M-2 (Trainer hört sich selbst) | „Eigene Stimme mitspielen“ ist standardmäßig an. Ohne Kopfhörer hört das Mikrofon genau den richtigen Ton aus dem Lautsprecher – alles wird grün, egal was man tut. | Z. 178–181 | sicher |
| M-3 (Echo-Unterdrückung) | `echoCancellation: true` schaltet die Sprachverarbeitung des Browsers ein. Sie filtert alles weg, was dem Lautsprechersignal ähnelt (also den mitgesungenen Ton), schneidet tiefe Frequenzen ab (E-Bass, Bass-Stimme) und schaltet Handys in den Telefonie-Modus (leise, dumpfe Wiedergabe). | Z. 276–278 | sicher im Code, Wirkung je Gerät |
| M-4 (keine Gerätewahl, irreführender Fehler) | Es wird immer das Standardgerät genommen, auch wenn es stumm ist; der Name des Geräts steht klein am unteren Rand. Jeder Fehler beim Öffnen wird als „Kein Zugriff“ gemeldet, auch wenn der Zugriff erlaubt war. | Z. 276–292 | **bestätigt – Ursache auf dem Linux-Rechner** |
| M-5 (Firefox: Abtastrate) | Firefox verweigert die Verbindung, wenn Mikrofon und Audio-Ausgabe verschiedene Abtastraten haben (z. B. USB-Mikrofon 44,1 kHz, Ausgabe 48 kHz) – erscheint als „Kein Zugriff“. | Z. 279 | in Firefox 160 nicht aufgetreten |
| M-6 (Firefox: Quelle wird freigegeben) | Die Mikrofon-Quelle (`src`) wird nirgends festgehalten; Firefox darf sie wegräumen, dann verstummt das Signal nach einigen Sekunden. | Z. 279–283 | in Firefox 160 nicht aufgetreten |
| M-7 (tiefe Töne) | Für den E-Bass ist das Messfenster kürzer als zwei Schwingungen des tiefsten Tons (41 Hz); eingebaute Mikrofone nehmen den Grundton ohnehin kaum auf. | Z. 311–341 | sicher, betrifft E-Bass |
| M-8 (gezupfte Töne) | Gewertet wird der Anteil der Messungen *während der ganzen Notendauer*. Ein gezupfter Ton klingt ab und gilt dann als „nicht gehört“, obwohl er richtig war. | Z. 387–394, 461–467 | sicher, betrifft Gitarre/Ukulele/E-Bass |
| M-9 (zu leise ohne Pegelautomatik) | `autoGainControl: false` ist für die Tonhöhe richtig, aber Handy-Mikrofone liefern dann sehr wenig Pegel; die feste Schwelle passt nicht für jedes Gerät. | Z. 349–350 | möglich |

Folgerung: Das Mikrofon braucht einen eigenen, prüfbaren Unterbau (Abschnitt 6) und eine Einrichtung, die dem
Menschen in Worten sagt, was los ist (Abschnitt 5.2).

## 3 Leitlinien

1. **Das Notenblatt ist die Übungsfläche.** Geübt wird aus denselben Noten, die auch ausgedruckt am Ständer stehen.
2. **Die Rückmeldung steht an der Stelle, an der der Fehler war** – über dem Takt, nicht in einer Zahl am Ende.
3. **Wenige Knöpfe, immer dieselben**, am Rand; alles andere ist einmal einzurichten (Mikro-Check) und danach
   unsichtbar.
4. **Ohne Mikrofon bleibt alles benutzbar** – dann ist es der Noten-Viewer mit mitlaufendem Strich.
5. Handy und Tablet am Notenständer und Laptop gleichermaßen; helles und dunkles Farbschema.

## 4 Aufbau

### 4.1 Eine Seite statt zwei

Trainer und Noten-Viewer werden **eine Seite**. Grundlage ist der Viewer: Er zeigt die Notenblätter als SVG, kennt zu
jedem Notenkopf den Zeitpunkt (`data-t`) und die Notenzeile (`data-sys`) und rechnet schon heute Zeit ↔ Position um.
Genau das braucht der Rückmelde-Streifen. Das Laufband, die „Jetzt“-Karte, das Griffbrett und die Seitenleiste des
alten Trainers entfallen.

Die Kacheln der Startseite führen direkt auf das Blatt der Stimme (`?part=gitarre`). „Noten ansehen“ ist dieselbe
Seite ohne gewählte Stimme (Partitur).

### 4.2 Die Übungsseite

```
┌────┬─────────────────────────────────────────────────────┐
│ ←  │  Stille Nacht · Gitarre            🎙 ●     [fertig] │
├────┼─────────────────────────────────────────────────────┤
│    │  Schritt 4 von 15 · Teil 2 langsam  ★★☆  [weiter ▶] │
├────┼─────────────────────────────────────────────────────┤
│ ⏺  │                                                     │
│Aufn│   ▂▃▅▇▅▃▂▂▃▅▇▆▃▂▁▂▄▆▇▅▃▂▂▃▅▆▄▂   ← deine Aufnahme     │
│ ▶  │   ━━━━━━━━━━━━━━━━━━━━━━━━━━━   (grün/orange/rot)    │
│Absp│                  ┌─────────────────────────┐        │
│ 🐢 │                  │ Ton fehlt – H-Saite, 1. │        │
│Temp│                  └───────────▼─────────────┘        │
│ ↻  │   𝄞 ───♩───♪──♩────♩.────────♩───♪──♩────♩.──       │
│Schl│   T ───0───2──0────────3─────0───2──0───────        │
│ 🎚 │   A ─────────────────────────────────────────       │
│Stim│   B     Stil - le  Nacht,    hei - li - ge  Nacht   │
│ ♫  │                                                     │
│Spur│   ▂▃▅▇▅▃▂ …  (nächste Notenzeile mit ihrem Streifen)│
└────┴─────────────────────────────────────────────────────┘
```

**Randleiste** (am Laptop links, am Handy im Hochformat unten), sechs Knöpfe:

| Knopf | Was er tut |
|---|---|
| ⏺ Aufnehmen | Ein Takt Einzählen, dann läuft der Strich, die Begleitung spielt, das Mikrofon hört mit. Der Streifen wächst hinter dem Strich mit und färbt sich sofort. Nochmal drücken = Stopp. |
| ▶ Abspielen | Zuhören ohne Bewertung (wie der Viewer heute). Nach einer Aufnahme: die **eigene Aufnahme** zusammen mit der Begleitung anhören. |
| 🐢 Tempo | Öffnet den stufenlosen Regler (25–80 Schläge pro Minute, Original markiert). Ein Schritt des Lernpfads stellt ihn passend ein. |
| ↻ Schleife | Bereich wählen durch Antippen von Anfangs- und Endtakt im Blatt (oder „diese Zeile“); der Bereich ist im Blatt hinterlegt. Aufnehmen und Abspielen laufen dann nur dort, auf Wunsch wiederholt. |
| 🎚 Stimmen (Stimmgerät) | Saiteninstrumente: Saite für Saite mit Nadel, die Saiten kommen aus den Daten der Stimme. Gesang: Anfangston anhören und nachsingen. |
| ♫ Spuren | Was mitklingt, je Stimme ein Schalter mit Lautstärke: eigene Stimme als Leitstimme, Klavier, E-Bass, übrige Stimmen, Metronom. |

**Kopfzeile:** zurück, Titel und Stimme, Mikrofon-Ampel (grün = höre dich, gelb = zu leise, rot = Problem,
grau = aus; Antippen öffnet den Mikro-Check), „fertig“ (hakt das Stück für diese Stimme auf der Startseite ab –
eigene Einschätzung, wie „Mark as complete“).

Antippen einer Note setzt wie bisher den Strich an diese Stelle; von dort wird aufgenommen oder abgespielt.

### 4.3 Der Rückmelde-Streifen

Über jeder Notenzeile ist Platz für einen Streifen; er erscheint, sobald dort aufgenommen wurde.

- **Form:** die Hüllkurve der eigenen Aufnahme – man sieht, wo man gespielt oder gesungen hat und wo es still war.
- **Farbe** je Note, über deren Dauer: **grün** = im Takt und richtig · **orange** = knapp zu früh oder zu spät, bzw.
  Ton knapp daneben · **rot** = ab einem halben Schlag daneben, falscher Ton oder nicht gespielt · **grau** = dort wurde
  nicht aufgenommen. Jede Note hat zwei Urteile (Zeit, Ton); die Farbe zeigt das schlechtere. Dazu je Note ein kleines
  Zeichen unter dem Streifen (✓, ⏱, ↑, ↓, –; ⏱ und Pfeil zugleich, wenn beides daneben ist), damit es nicht allein an
  der Farbe hängt. *(Geändert am 2026-12-26, E-7 und E-8 – vorher ein Urteil je Note, „zu früh / zu spät“ immer orange.)*
- **Pause:** jede Lücke in den Noten hat ein eigenes Feld – hohl und gestrichelt mit Pausenbalken, nie gefüllt wie eine
  Note: **grün ✓** = still, **rot, schraffiert, ✕** = da war etwas zu hören, **grau ohne Zeichen** = nicht gewertet. Die
  Note davor endet im Streifen an der Pause. Auf der Schüttelei-Karte steht das Zeichen beim Feld „still!“. (E-9)
- **Gesang zusätzlich:** eine dünne Linie im Streifen zeigt den gesungenen Tonverlauf relativ zum Soll (Mitte =
  richtig, darüber = zu hoch, darunter = zu tief). So sieht man Anschleifen und Absacken.
- **Hinweis an der Stelle:** Der Strich hält nicht an; nach der Aufnahme steht bei der schlechtesten Stelle jeder
  Zeile eine Sprechblase. Antippen jeder anderen Stelle zeigt deren Hinweis. Texte, je Urteil einer:

  | Urteil | Gitarre / Ukulele / E-Bass | Gesang | Schüttelei |
  |---|---|---|---|
  | nicht gehört | „Ton fehlt – H-Saite, Bund 1“ | „hier warst du nicht zu hören“ | „Schüttler fehlt“ |
  | falscher Ton | „G-Saite Bund 2 gehört – gemeint ist Bund 0“ | „einen Ganzton zu tief“ | – |
  | knapp daneben | „etwas zu tief – Saite nachstimmen?“ | „etwas zu hoch“ | – |
  | knapp zu früh / zu spät | „zu früh – warte auf den Schlag“ / „zu spät“ | „Einsatz zu spät“ | „zu früh“ / „zu spät“ |
  | ab einem halben Schlag | „eine Viertel zu spät“ | „eine halbe Note zu früh“ | „eine Achtel zu spät“ |
  | kein neuer Ton angesetzt | – | „kein neuer Einsatz zu hören“ | – |
  | Zeit und Ton daneben | „zu spät, etwas zu tief – …“ (Timing zuerst) | ebenso | – |
  | Pause verletzt | „Pause – hier still sein: Saiten abdämpfen“ | „Pause – hier still sein“ | „Pause – hier still sein“ |
  | Pause still / nicht gewertet | „Pause: still ✓“ / „Pause – zu kurz, um sie zu prüfen“ (bzw. „das Metronom klingt mit“, „der Ton davor kam zu spät“, „der Ton danach kam zu früh“) | ebenso | ebenso |

- **Zusammenfassung** unter der Kopfzeile nach jeder Aufnahme: „14 von 17 Tönen ganz richtig (gesamt 86 %) ·
  schwierigste Stelle: Takt 4 [üben]“, darunter „Rhythmus 90 % · Töne 79 %“ (Klavier und Schüttelei nur „Rhythmus“,
  ohne „gesamt“). „ganz richtig“ zählt die Noten, bei denen Zeit und Ton passen (vorher „getroffen“ – das widersprach „Töne 100 %“). „üben“ setzt die Schleife auf diesen Takt
  und das Tempo auf 70 % des Originals.
- Sprechblasen von selbst: **eine je Notenzeile** (entschieden, E-4).
- Eine neue Aufnahme ersetzt den Streifen im aufgenommenen Bereich; der Rest bleibt stehen. So lässt sich eine
  Stelle ausbessern, bis die Zeile grün ist.

### 4.4 Welches Blatt je Stimme

| Stimme | Blatt heute | Für den Trainer |
|---|---|---|
| Gitarre, Ukulele (beide), E-Bass | eigenes Blatt mit Noten und Bund bzw. Tab | passt; der Streifen liegt über der Zeile |
| Sopran, Alt 1, Alt 2, Bass | gemeinsames Blatt „Gesang“ mit vier Zeilen | je Stimme ein **eigenes einzeiliges Blatt mit Text** (neu aus `viewer.ly`) – groß genug fürs Handy, Streifen eindeutig; siehe E-2 (Gesangsblätter) |
| Klavier | eigenes Blatt | passt; Rückmeldung siehe 6.5 |
| Schüttelei | Bildkarte (HTML, Eier über den Silben) | die Karte bekommt Zeitmarken je Ei; der Streifen liegt über jeder Zeile der Karte |

### 4.5 Lernpfad

Zwischen Kopfzeile und Blatt liegt eine **Schrittzeile**: Name des aktuellen Schritts, seine Sterne, „weiter“.
Antippen des Namens klappt die Liste aller Schritte auf. Ein Schritt ist nichts anderes als eine Voreinstellung der
Übungsseite – Bereich (Schleife), Tempo, Spuren – plus ein Ergebnis in Sternen. Wer lieber frei übt, klappt die
Schrittzeile zu („frei üben“) und stellt alles selbst ein.

| Abschnitt | Schritt | Bereich | Tempo | Spuren |
|---|---|---|---|---|
| Kennenlernen | Anhören (ohne Aufnahme) | ganzes Stück | Original | eigene Stimme laut, Begleitung leise |
| Langsam | je Teil | die Takte des Teils | 70 % | Leitstimme + Klavier |
| Langsam | je Gruppe aus drei Teilen (Zusammensetzen) | die Takte der Gruppe | 70 % | Leitstimme + Klavier |
| Langsam | das ganze Stück | alles | 70 % | Leitstimme + Klavier |
| Im Tempo | je Teil | die Takte des Teils | Original | Klavier + E-Bass, keine Leitstimme |
| Im Tempo | je Gruppe aus drei Teilen (Zusammensetzen) | die Takte der Gruppe | Original | Klavier + E-Bass, keine Leitstimme |
| Im Tempo | das ganze Stück | alles | Original | Klavier + E-Bass, keine Leitstimme |
| ~~Auftritt~~ | ~~ganzes Stück~~ | ~~alles~~ | ~~Original~~ | ~~alle anderen Stimmen~~ |

*(Geändert am 2026-12-25 – erst alles langsam (Teile und ganzes Stück), dann alles im Tempo; Grund: Wunsch des Besitzers,
„zuerst muss das ganze stück in langsam sitzen, bevor wir es auf schneller probieren können“. Vorher je Teil langsam und
gleich im Tempo, danach die Zeilen, dann das ganze Stück langsam und im Tempo. Kennungen der Schritte und gespeicherte
Sterne bleiben.)*

*(Geändert am 2026-12-25 – beide Durchgänge haben denselben Aufbau, und zusammengesetzt wird in Gruppen aus je drei Teilen
des Lieds statt je Notenzeile des Blatts (1–3, 3–5, …; bleibt ein Rest, zuletzt die letzten drei; bei höchstens drei Teilen
keine; notengleiche Gruppen einer Stimme zusammengelegt; eine Gruppe über das ganze Stück entfällt); Grund: Wunsch des
Besitzers, „zusammensetzen sollte vielleicht ein bischen mehr auf einmal zusammen setzen … so ist fast weniger als in einem
schritte geübt wird … das ist ein wiederholen“ und „wir brauchen alles im gleichen tempo … also auch zusammensetzen“.
Kennungen `zusammen<k>-langsam` und `zusammen<k>-tempo`; Ergebnisse der alten `zeile<n>` verfallen. Sind Teile einer Stimme
zusammengelegt, heißen die Gruppen nach ihren Takten („Takt 1–7“) statt nach Teil-Nummern. Die Zahl der Schritte für die
Kachel trägt die Übungsseite beim nächsten Öffnen neu ein; bis dahin steht dort keine.)*

*(Geändert am 2026-12-21 – „Auftritt“ wird zu „Ganzes Stück“ langsam und im Tempo, ohne die übrigen Stimmen; Grund: „Schritt 17 von 17
Auftritt – das ist sinnlos … Auftritt ist hier nicht das Thema … der Block [Kacheln] ist das Üben, und drunter sollten
die Noten sein, also die Gesamtsicht, das PDF und die einzelnen Blätter (wie im PDF) als Webview mit optionalem
Taktbalken“, dann: „und wo ist bitte das ganze Stück im Übungsmodus?“. Dazu „Noten“ auf der Startseite – je Blatt
des PDFs ein Knopf in den Viewer ohne Stimme, dort „│ Strich“ zum Ausblenden. Gespeicherte Ergebnisse von „Auftritt“
verfallen.)*

*(Geändert am 2026-12-26 – deckt ein einziger Teil das ganze Stück ab (die Lagenübungen), entfallen „je Teil“ in beiden
Abschnitten; alte Ergebnisse von „Teil 1“ gehen beim Öffnen der Übungsseite an „Das ganze Stück“; Grund: Wunsch des
Besitzers, „wenn die teil 1 geich dem ganzen stück ist, dann entfernen wir doch bitte teil 1“.)*

*(Geändert am 2026-12-28 – die Lagenübungen haben nicht mehr vier Lernpfade, sondern **einen über alle Lagen**: Anhören
(0. Lage), dann je Tempo das ganze Stück in der 0., II., V. und VII. Lage; 9 Schritte, ohne Teile und Gruppen, nichts
zusammengelegt. Der Schritt bestimmt Lage, Blatt, Griffhilfe und Bewertung. Eine Kachel je Stück, `part=lagen`, Stand unter
`vk.kurs.<stück>.lagen`, die alten Stände je Lage werden übernommen. Grund: Wunsch des Besitzers, „das mit vier
unterschiedlichen, nicht zusammenhängenden sets macht keinen sinn … ich will zuerst lage 0 langsam, dann lage x langsam, dann
lage y langsam … dann das ganze schnell“.)*

*(Geändert am 2026-12-28 – die Lagenübungen haben eine eigene Übungsart **„Ton für Ton“**, zwischen „Anhören“ und
„Langsam“, ein Schritt je Lage, zusammen 13 Schritte: Aufnehmen hört ohne Einzählen und ohne Tempo zu, der Strich steht auf der
erwarteten Note und springt erst beim richtigen Ton (mit Oktave) weiter, darüber steht, wie viele falsche es bei dieser Note
waren. Geschafft, sobald das Ende erreicht ist; keine Sterne, keine Bewertung, sperrt nichts. Eigene Einstellungen der
Erkennung nur in diesen Schritten (`js/tonfuerton.js`), die übrigen Übungsarten hören und werten wie bisher. Die Lage ist nicht
zu hören. Grund: Wunsch des Besitzers, „ich hätte gerne vorher ein ‚eventgetriggertes‘ modul … also dass ich die noten spiele und
jedesmal wenn eine erkannt wurde, hüpft der strich zur nächsten note … wenn eine falsche gespielt wird oben einen counter
anzeigen, wie oft ich mich vertan habe, bis ich die richtige note hatte“.)*

*(Geändert am 2026-12-27 – der Lernpfad überspringt nichts mehr: Jeder Teil und jede Zusammensetz-Gruppe ist ein eigener
Schritt an seiner Stelle, mit eigener Nummer, Kennung und eigenem Stand. Zusammengelegt (mit Verweisen wie unten beschrieben)
wird nur noch bei Stimmen, in denen **mehr als die Hälfte** der Teile des Lieds notengleich mit einem früheren ist; diese eine
Bedingung je Stimme gilt für Teile und Gruppen und wird aus den Noten berechnet (kein Feld in `lied.toml` oder im JSON). Im
eigenen Schritt, dessen Noten schon vorkamen, sagt das nur die Zeile unter dem Namen („Dieselben Noten wie Teil 2 (T5–9)“).
Bei zusammenlegenden Stimmen sind die übrigen Takte im Lernpfad auch im Blatt und auf der Schüttelei-Karte grau
hinterlegt und beschriftet („wie Teil 1 (T1–5)“). Gespeicherte Ergebnisse von Stimmen, die nicht mehr zusammenlegen,
wandern beim ersten Öffnen der Übungsseite mit den Nummern; der neu eigene Schritt beginnt leer. Grund: Wunsch des
Besitzers, „wenn es einen Teil schon mal gab … ich will ihn üben, an der Stelle, wo er ist“ und „ich war nur irritiert …
ich wusste nicht, warum diese Takte übersprungen werden“.)*

- **Teile** sind die Textzeilen des Stücks, je um einen Takt verlängert, damit sich benachbarte Teile überlappen (bei
  „Stille Nacht“ sechs Teile: „Stille Nacht, heilige Nacht“ T1–3, „Alles schläft, einsam wacht“ T3–5, …, zuletzt T11–12
  bis zum Schluss). Der Name ist der Text der Zeile, die im Teil beginnt (die ersten zwei Takte). Sie stehen im
  Lied-JSON (`phrases`: Name, Takt von–bis), eingetragen einmal je Stück in `build.py`. Bei Stimmen, die zusammenlegen
  (oben, 2026-12-27), werden notengleiche Teile zu einem Schritt (ebenso notengleiche Zusammensetz-Gruppen); an ihrer Stelle im
  Stück steht in der Schrittliste ein Verweis ohne Nummer und ohne eigene Kennung („T49–53: dieselben Noten wie Teil 2
  (T5–9)“, aufeinanderfolgende mit demselben Vorbild in einer Zeile mit je einem Knopf), der den gemeinsamen Schritt dort
  üben lässt, und der Schritt danach nennt die übersprungenen Takte und das Vorbild. „weiter“ und am Pedal „zurück“ zählen
  von der Stelle im Stück aus; „gilt auch für …“ im Namen fasst zusammenhängende Bereiche zusammen („T5–53“).
  *(Geändert am 2026-12-25 – vorher standen die zusammengelegten Takte nur im Namen des ersten Teils („gilt auch für …“,
  jeder Bereich einzeln); Grund: Meldung des Besitzers, „es fehlen zwischen teil 12 und teil 13 noch die takte 50, 51,
  52“. Zahl der Schritte, Kennungen und gespeicherte Sterne bleiben.)* *(Geändert am 2026-12-21 – vorher: sechs Zweitakter, T1–2,
  T3–4, …, ohne Überlappung; Grund: „sind die nicht ein bisschen kurz? T1-3, T3-5, T5-7, T7-9, … wäre besser – auch
  wegen der Überlappung“. Gespeicherte Sterne der alten Teile verfallen; Zeilen, „Anhören“ und „Auftritt“ bleiben.)*
- Die Spuren der Tabelle gelten fürs Abspielen und, mit Kopfhörern, fürs Aufnehmen. Ohne Kopfhörer klingt beim
  Aufnehmen nichts mit außer dem Einzählen; das Metronom ist zuschaltbar (E-3, geändert am 2026-12-21). Ob Kopfhörer
  auf sind, stellt man im Mikro-Check oder direkt unter „Spuren“ ein; **ohne ausdrückliche Angabe gilt „ohne
  Kopfhörer“**. *(Geändert am 2026-12-21 – vorher: unbekannt zählte als „mit Kopfhörern“; Grund: „ich geh auf das ganze
  Stück und hab schon wieder alles mit Musik … default sollte von keinen Kopfhörern ausgehen“.)*
- **Anfangston:** Wahlweise spielt der Trainer vor dem Einzählen den ersten eigenen Ton (bei Akkorden den ersten
  Anschlag) 1,2 s lang vor; er gilt nicht als Aufnahme. Voreinstellung: an für Gesang, aus für Instrumente.
- **Sterne** nach jeder Aufnahme eines Schritts: ★ ab 60 %, ★★ ab 80 %, ★★★ ab 95 % (Startwerte) vom **Gesamtwert**
  (2 × Rhythmus + Töne) / 3, siehe 6.3; es zählt das beste Ergebnis. Bereits erreichte Sterne, Bestwerte und Abzeichen
  bleiben. *(Geändert am 2026-12-26, E-7 – vorher der Anteil getroffener Töne.)* Mit ★★ gilt der Schritt als geschafft, „weiter“ wird dann der hervorgehobene Knopf,
  sonst „nochmal“. Ohne Mikrofon gibt es statt Sternen ein Häkchen „geübt“.
- Kein Schritt ist gesperrt; „weiter“ führt zum ersten Schritt ohne ★★. (Annahme von mir – sag es, wenn du
  Sperren willst.) *(Geändert am 2026-12-25, Wunsch des Besitzers: „weiter“ führt zum nächsten offenen Schritt nach dem
  aktuellen; solange ein langsamer Schritt offen ist, nur zu langsamen (sonst zum ersten offenen davor), im einzigen
  noch offenen langsamen bleibt man mit einem Hinweis. In der Liste bleibt jeder Schritt wählbar.)*
- Die Startseite zeigt auf jeder Kachel den Stand der Stimme („7 von 17 Schritten“, bzw. ✓ bei „fertig“).
- Das Ergebnis eines Schritts ist die Zusammenfassung aus 4.3 mit den Sternen davor; der Streifen bleibt stehen.

### 4.6 Was vom alten Trainer bleibt

Die Klangerzeugung (`synth.js`), die Song-Daten, die Tonhöhen-Erkennung als Ausgangspunkt (überarbeitet, Abschnitt 6)
und die Idee „Takt antippen, um ihn zu üben“. Die laufende Tonhöhen-Anzeige (Ring und Punkt) lebt im Stimmgerät
und als Linie im Gesangs-Streifen weiter.

## 5 Mikrofon aus Sicht des Menschen

### 5.1 Was er sieht

Nur die Ampel in der Kopfzeile und der Mikro-Check. Toleranz, Empfindlichkeit und Latenz gibt es nicht mehr als
Regler; die Werte kommen aus dem Mikro-Check und aus der Stimme (Abschnitt 6.3).

### 5.2 Mikro-Check (vier kurze Schritte, einmal pro Gerät)

1. **Erlauben.** Ein Knopf „Mikrofon einschalten“. Bei Fehlern steht der wahre Grund in Worten da: nicht erlaubt
   (mit Anleitung für den jeweiligen Browser), kein Mikrofon gefunden, Gerät von anderem Programm belegt, technischer
   Fehler (mit dem Originaltext zum Abschreiben).
2. **Gerät und Pegel.** Auswahlliste der Mikrofone (gemerkt), großer Pegelbalken. „Sag etwas oder spiel einen Ton“ –
   der Trainer misst das Grundrauschen und den Pegel und legt die Schwelle selbst fest. Liefert ein Gerät digitale
   Stille, steht da: „‚StreamCam‘ ist stumm – im System stummgeschaltet? Nimm ein anderes:“ mit den übrigen Geräten
   als Knöpfe, jeder mit eigenem kleinen Pegel, damit man das lebendige sofort sieht.
3. **Ton erkennen.** Der Trainer zeigt einen Ton der eigenen Stimme („Zupf die leere A-Saite“ / „sing diesen Ton
   nach“), und man sieht, dass er erkannt wird. Bei der Schüttelei: dreimal schütteln.
4. **Kopfhörer und Verzögerung.** Frage „Übst du mit Kopfhörern?“.
   - Mit Kopfhörern: achtmal zum Klick klatschen; daraus ergibt sich die Verzögerung (wichtig bei Bluetooth). Die
     Kopfhörer ans Mikrofon zu halten geht auch und ist genauer.
   - Ohne Kopfhörer: der Trainer spielt Klicks über den Lautsprecher und misst sie selbst. Voreinstellung beim
     Aufnehmen sind dann nur Einzählen und Metronom. Begleitung und Leitstimme lassen sich unter „Spuren“ trotzdem
     einschalten (entschieden, E-3); solange sie laufen, steht an der Ampel „Begleitung wird mit aufgenommen –
     Rückmeldung ungenauer“.

   Gemessen werden 20 bis 900 ms (Klicks alle 1,2 s, zugeordnet von 0,15 s davor bis 1,0 s danach, mindestens fünf von
   acht, die Abstände bis auf 80 ms – Klatschen: 150 ms – beieinander). Was nicht sein kann oder nicht eindeutig ist
   (unter 10 ms, um einen Klickabstand verschoben, zu ungleichmäßig), wird nicht angenommen; ein früher gespeicherter
   „gemessener“ Wert von 0 ms zählt nicht, es gilt die Schätzung.

Der Mikro-Check zeigt am Ende eine Zeile Diagnose (Browser, Gerät, Abtastraten, gemessene Verzögerung, Rauschpegel)
mit „Kopieren“ – damit lässt sich ein Problem melden, ohne zu raten.

## 6 Technik

### 6.1 Zerlegung

`trainer.js` (808 Zeilen, alles in einer Datei) geht in `viewer.js` und in Modulen auf, weiterhin ohne Build-Schritt
(ES-Module):

| Modul | Aufgabe | Hängt am Browser? |
|---|---|---|
| `js/erkennung.js` | Tonhöhe, Einsätze, Pegel, Hüllkurve aus Abtastwerten – reine Funktionen | nein |
| `js/bewertung.js` | Soll-Noten + erkannte Ereignisse → Urteil und Hinweistext je Note, Zusammenfassung – reine Funktionen | nein |
| `js/kurs.js` | Lernpfad aus Lied-JSON erzeugen, Sterne und Stand lesen/schreiben | nur `localStorage` |
| `js/mikro.js` | Gerät öffnen, Audio-Worklet, Aufnahme im Speicher, Fehlertexte, Kalibrierung | ja |
| `js/synth.js` | Klang (bleibt) | ja |
| `viewer/viewer.js` | Blatt, Strich, Randleiste, Schleife | ja |
| `viewer/streifen.js` | Rückmelde-Streifen und Sprechblasen über den Notenzeilen | ja |
| `viewer/stimmgeraet.js`, `viewer/mikrocheck.js` | die beiden Nebenansichten | ja |

Die alte Adresse `trainer/?part=…` leitet auf die neue Seite weiter.

Die Trennung ist der Kern der Mikrofon-Reparatur: `erkennung.js` und `bewertung.js` laufen ohne Browser und werden
mit `node --test` geprüft – mit künstlichen Tönen aus dem eigenen Synthesizer (jede Stimme, jeder Ton des Stücks,
mit Rauschen und mit Begleitung dazugemischt) und mit echten Aufnahmen der Familieninstrumente (je Instrument rund
zehn Sekunden, über einen Knopf „Probe aufnehmen“ im Mikro-Check gespeichert). „Das Mikrofon funktioniert“ ist
damit eine Prüfung, die bei jeder Änderung läuft, und keine Vermutung.

### 6.2 Mikrofon-Unterbau (behebt M-1 bis M-9)

- **Rohsignal:** `echoCancellation`, `noiseSuppression`, `autoGainControl` alle aus; gewähltes Gerät per
  `deviceId`. (M-3, M-4)
- **Audio-Worklet statt Bildschirm-Takt:** Die Abtastwerte laufen durchgehend, mit Zeitstempel der Audio-Uhr, in
  einen Ringpuffer; ausgewertet wird alle 20 ms unabhängig davon, ob gerade gezeichnet wird oder ein Stück läuft.
  Damit gibt es keine zweite Schleife, die einfrieren kann, und Einsätze werden auf wenige Millisekunden genau
  datiert. (M-1)
- **Abtastrate:** Der Audio-Kontext wird mit der Rate des Mikrofons angelegt; schlägt die Verbindung trotzdem fehl,
  zweiter Versuch mit eigenem Kontext nur fürs Mikrofon. Die Quelle wird festgehalten. (M-5, M-6)
- **Schwelle aus der Messung:** Rauschpegel aus dem Mikro-Check, laufend nachgeführt; Software-Verstärkung statt
  fester Schwelle. (M-9)
  Zwei Schwellen aus dem Rauschen: die Tonhöhensuche beginnt ab dem **1,6-fachen** (mindestens 0,0005; `tonGate`) –
  Rauschen fällt bei der Periodensuche ohnehin durch –, Einsätze brauchen weiter das 2,5-fache (mindestens 0,0008;
  `gate`). Ampel und Pegelbalken nehmen `hoerGate` (mit Tonhöhensuche `tonGate`, sonst `gate`), der Mikro-Check sagt
  „Ich höre dich“ ab dem **Dreifachen** des Rauschens (mindestens 0,0015). Die Rauschschätzung steigt nur, wenn es
  nirgends leiser war: Messpunkte ohne Tonhöhe nach 5 s, solche mit Tonhöhe erst nach 20 s (ein gehaltener oder
  gebundener Ton ist kein Rauschen, ein bleibendes Brummen schon); digitale Stille zählt in keiner Richtung.
- **Fenster nach Tonlage:** mindestens vier Schwingungen des tiefsten erwarteten Tons (E-Bass: 100 ms). Für den
  E-Bass zusätzlich Erkennung über die Obertöne, weil kleine Mikrofone den Grundton nicht liefern. (M-7)
- **Eigenes Signal:** Mit Kopfhörern kein Problem. Ohne Kopfhörer spielt der Trainer während der Bewertung in der
  nichts Tonhaltiges, höchstens auf Wunsch das Metronom (E-3). (M-2)
- **Fehler** werden nach ihrem Namen unterschieden (`NotAllowedError`, `NotFoundError`, `NotReadableError`, …) und
  nie per `alert` gemeldet. (M-4)

### 6.3 Bewertung je Note

Aus dem Signal entstehen **Ereignisse**: Einsatz (Zeitpunkt), Tonhöhenverlauf, Ende. Jede Soll-Note bekommt das
beste passende Ereignis:

| Urteil | Gesang | Gezupft (Gitarre, Ukulele, E-Bass) | Schüttelei |
|---|---|---|---|
| Zeitfenster „im Takt“ | Einsatz ±200 ms | Einsatz ±120 ms | Einsatz ±120 ms |
| „zu früh / zu spät“ | bis ±400 ms | bis ±300 ms | bis ±300 ms |
| Tonhöhe | Median über den gehaltenen Teil, ±50 Cent | Median der ersten 300 ms nach dem Einsatz, ±40 Cent | – |
| Oktave | egal (jede Oktave zählt) | muss stimmen | – |
| Zweiklang, Akkord (zugleich gezupft) | – | ein Anschlag; jeder der Töne zählt | – |

Urteile je Note, **zwei getrennte** (keines verdeckt das andere): zur **Zeit** (im Takt, zu früh, zu spät) und zum **Ton**
(richtig, knapp, falsch), dazu **nicht gehört**. „Knapp daneben“ (orange) ist ein Ton bis zum Doppelten der Toleranz. Gezupfte Töne müssen nicht
bis zum Notenende klingen (M-8). Die Fenster sind Startwerte; sie werden an den Aufnahmen aus 6.1 nachgestellt.

**Zugleich gezupfte Töne** (Bass und Melodie, Akkorde; E-Bass T11 bei „Stille Nacht“): sie sind **ein** Anschlag, und jeder
der zugleich klingenden Töne zählt als richtiger Ton. „Falsch“ heißt er, wenn keiner davon stimmt; „fehlt“ und „zu spät“
wie bei einzelnen Tönen. Nur ein Teil gezupft (Bass ohne Melodieton oder umgekehrt) merkt der Trainer damit nicht. Die
Periodensuche liefert für die Summe zweier Saiten oft nichts oder einen Unterton, darum bestimmt der Analysator für
Saitenstimmen mit Zweiklängen (`akkordeFuer`) zu jedem Anschlag die neu dazugekommenen Töne aus dem Spektrum
(`anschlagToene`: rund 0,2 s danach gegen 0,2 s davor, Obertöne tieferer Töne zählen nicht als eigene). Ein Ton, der eine
Oktave oder Duodezime über einem anderen gezupften liegt, wird so nicht eigens gehört. Der E-Bass bleibt bei der
Periodensuche samt Untertönen: seine Grundtöne liefert ein kleines Mikrofon kaum.

**Punkte und Gesamtwert** (E-7). Rhythmus je Note: im Takt 1, knapp daneben 0,5, ab einem halben Schlag oder nicht gehört 0.
Töne je Note: richtig 1, knapp 0,5, falsch oder nicht gehört 0. Noten ohne Tonhöhenurteil (Klavier, Schüttelei,
Saitennoten über einem klingenden Ton) gehen nicht in „Töne“ ein. Gesamt = (2 × Rhythmus + Töne) / 3, gibt es keine Töne,
der Rhythmus allein. Ein falscher Ton im Takt hat den vollen Rhythmuspunkt. „Schwierigste Stelle“ ist der Takt mit dem
meisten Verlust (je Note (2 × Zeit + Ton) / 3). Folge aus E-7, dem Besitzer gesagt: Alle Töne falsch, aber im Takt, ergibt
67 % (★) – beim Singen nur, wenn jeder Ton auch angesetzt wird: gleiche falsche Töne, gebunden aneinandergehängt, verlieren
auch den Rhythmuspunkt.

**Rot und Notenwerte** (E-8). Rot ab einem halben Schlag Abstand (`ROT_SCHLAG`), nie enger als „im Takt“, mit 20 ms
Spielraum für die Länge eines Messpunkts. Der Hinweis nennt den Abstand als nächstliegenden Notenwert (Sechzehntel bis
ganze Note, auch punktierte; darüber „mehr als eine ganze Note“). Das Suchfenster („zu früh / zu spät“ in der Tabelle)
bleibt; Töne weiter daneben suchen „nachholen“ und, nur wenn eindeutig, `weitNachholen`: ein freier richtiger Ton bis eine
halbe Note daneben (+ 0,25 s), der spätestens 0,8 s nach dem Ende der Note beginnt, zwischen den feststehenden Nachbarn
liegt und den keine andere Note meinen könnte; steht direkt daneben ein falscher Ton, bleibt es beim bisherigen Urteil.

**Einsatz bei Gesang und Mundharmonika.** Hier setzt ein Ton nur an, wenn die Stimme neu beginnt oder den Ton wechselt. Bei
einem falschen oder ohne eigenen Einsatz gefundenen Ton zählt für die Zeit der Beginn des Tons, der die Note überwiegend
trägt, sofern er nicht von der Note davor weiterläuft; ein falscher Ton mit Einsatz im Takt hat so den vollen
Rhythmuspunkt. Ohne neuen Einsatz gibt es 0 Rhythmuspunkte („kein neuer Einsatz zu hören“). Ausnahme: Folgt derselbe
Soll-Ton ohne Pause und war die Note davor richtig, darf gebunden weitergesungen werden (Einsatz im Takt). Ein Dauerton
oder ein beliebiger Rhythmus kommt so nicht auf Sterne für den Takt, den niemand gehalten hat.

**Pausen** (E-9). Pause ist jede Lücke in den Noten der Stimme (keine Note klingt) im aufgenommenen Bereich, ohne Einzählen;
sie wird aus den Notendaten abgeleitet (`luecken`). Still heißt: vom Ende der Note plus Ausklingen bis zum frühesten
Einsatz, der für die nächste Note noch „im Takt“ wäre, ist nichts zu hören.

- **Was zu hören ist:** bei Gesang, Mundharmonika und Saiten ein Ton mit Tonhöhe aus mindestens drei Messpunkten (60 ms) in
  Folge (Atem und Rauschen haben keine), oder der Klang der Note davor, der ohne Einbruch weiterläuft, auch wenn er keine
  erkannte Tonhöhe mehr hat (nach langem Spiel ohne Stille hebt die Erkennung ihr Grundrauschen an). Beim Klavier ein neuer
  Anschlag oder der weiterklingende Akkord, bei der Schüttelei jeder Klang und jeder Anschlag.
- **Wie laut:** ab 30 % (−10 dB) des Pegels, mit dem die Note davor geendet hat (letzte 0,15 s), bei Klavier und Schüttelei
  außerdem ab dem Dreifachen des Grundrauschens aus dem Einzählen.
- **Toleranz fürs Ausklingen:** Gesang, Mundharmonika und Klavier 0,2 s, Saiten und Schüttelei 0,15 s; in kurzen Pausen
  schrumpft sie bis 0,1 s. Gewertet wird, wenn danach noch 60 ms bleiben, also ab 0,36 s (Gesang, Mundharmonika) bzw. 0,28 s
  (Saiten, Klavier, Schüttelei), am Ende ohne folgende Note ab 0,16 s; sonst „zu kurz, um sie zu prüfen“.
- **Keine doppelte Strafe** (Entscheidung der Regie, 2026-12-26): Kam die Note davor zu spät oder die danach zu früh, wandert
  das Fenster um diesen Abstand mit – gezählt ist das schon bei der Note. Bleibt zu wenig übrig, wird die Pause nicht
  gewertet, die Sprechblase nennt die Note als Ursache. Wer zusätzlich im Fenster klingt, bekommt die Pause rot. In kurzen
  Pausen (um 0,4 s bis 0,6 s) heißt das bei einem verspäteten oder verfrühten Nachbarton meist „nicht gewertet“.
- **Nicht gewertet** wird auch, wenn ohne Kopfhörer die Metronom-Klicks das Fenster decken, wenn rundherum nichts gespielt
  wurde oder die Aufnahme dort endet. Damit eine Pause am Ende von Stück, Bereich oder Schleife gewertet wird, hört die
  Aufnahme weiter, bis die um die Verzögerung nachhinkenden Messpunkte das Ende erreichen (höchstens der Nachlauf von 1 s).
- Eine gewertete Pause zählt beim Rhythmus wie eine Note (still 1, sonst 0), an den Urteilen der Noten davor und danach
  ändert sie nichts.

Bei „Stille Nacht“ werden die Pause in Takt 10 (0,40 s im vollen Tempo, 0,57 s bei 70 %) und die der Schüttelei am Schluss
(1,2 s bzw. 1,7 s) in beiden Tempi gewertet.

**Zu spät bleibt zu spät** (`js/zuordnung.js`). Ein richtiger Ton heißt „zu spät“ bzw. „zu früh“, auch wenn er nicht
mehr im Fenster seiner Note liegt:

- **Ganze Aufnahme verschoben:** Gesucht wird ein Versatz (−0,9 bis +1,2 s, größer als „im Takt“). Er gilt nur, wenn er
  wirklich für die ganze Aufnahme gilt:
  - Jeder richtige Ton, der „im Takt“ **begonnen** hat (eigener Anschlag bzw. neuer Ton – dass der vorige gleiche Ton
    noch hereinklingt, zählt nicht), wird auch verschoben von einer Note erklärt. Wandert er dabei zu einer anderen Note,
    braucht seine eigene an der verschobenen Stelle einen eigenen Ton (höchstens einmal je acht erklärte Noten darf sie
    leer ausgehen: Versatz von ungefähr einem Notenabstand neben einer ausgelassenen Note).
  - Er trifft Anfang, Mitte und Ende (je ein Drittel der Noten, die schon zu hören sein müssten).
  - Er erklärt mindestens drei Noten, 60 % des Gespielten und zwei Noten mehr als die Aufnahme, wie sie ist (bei lauter
    gleichen Tönen reicht eine, wenn zur ersten Note nichts gespielt wurde). Verglichen wird nur über die Noten, die um
    den Versatz verschoben schon zu hören sein müssten, damit sich die Bewertung während der Aufnahme nicht umentscheidet.
  - Saiten, Klavier, Schüttelei: je Note ein Anschlag. Gesang, Mundharmonika: zuerst, wo die Töne beginnen; sonst
    mindestens 70 % der gehaltenen Zeit, dann müssen drei Viertel der Tonwechsel auf 0,12 s übereinstimmen.

  Dann wird an der verschobenen Stelle bewertet; „zu spät“ und der gemessene Abstand bleiben – falsche und ausgelassene
  Töne bleiben, was sie sind.
- **Einzelne Töne** (auch wenn nur ein Teil der Aufnahme verspätet ist oder sie allmählich später wird): Was „fehlt“ oder
  „falsch“ wäre, sucht seinen Ton unter den Tönen, die keine andere Note braucht, zwischen den Nachbarnoten, bis 0,45 s
  früher (Schüttelei, Klavier: nur später) und 0,95 s später. Ein zweiter Anschlag desselben Tons innerhalb von 0,15 s
  ist kein weiterer Ton. Nur Eindeutiges zählt, sonst bleibt das Urteil. Was „fehlt“, sucht danach noch weiter weg
  (`weitNachholen`, siehe oben).
- **Gleichmäßiger Versatz** (mindestens sechs richtige Töne mit Einsatz, Median außerhalb „im Takt“, drei Viertel
  höchstens 0,12 s daneben, Anfang, Mitte und Ende ebenso): Unter dem Ergebnis steht das Maß, die wahrscheinliche Ursache
  (die eingestellte Verzögerung) und ein Knopf zum Mikro-Check. Umgerechnet oder verstellt wird nichts. Versatz und
  Streuung stehen im Protokoll. Solche Töne sind **nie rot** (kein Rhythmusfehler), sondern orange ⏱ und zählen halb;
  Pausen werden an der verschobenen Stelle geprüft. (2026-12-26)
- **Nachlauf:** Ist am Ende der Aufnahme noch etwas offen (Messpunkte bis ans Ende noch unterwegs, verschoben bewertet,
  oder eine Note der letzten Sekunde ohne ihren Ton), hört das Mikrofon bis zu 1 s weiter; sonst endet sie sofort. Der Knopf zeigt dabei schon „Aufnehmen“;
  er, „weiter ▶“ und die Pedaltasten werten sofort und tun dann das Ihre.

### 6.4 Aufnahme und Merken

Die Aufnahme liegt nur im Arbeitsspeicher des Browsers (Stille Nacht im Originaltempo: rund 30 Sekunden) und ist
nach dem Schließen der Seite weg; sie verlässt das Gerät nie. Gemerkt wird in `localStorage` je Gerät: die
Mikro-Check-Werte, je Stück und Stimme die Urteile des letzten Streifens (ohne Ton), die Sterne je Schritt, Tempo,
Spuren und „fertig“.

### 6.5 Klavier

Mehrstimmiges Spiel lässt sich mit der Einzelton-Erkennung nicht bewerten. Für den Anfang: Aufnahme und Streifen
zeigen Hüllkurve und Timing der Anschläge (zu früh / zu spät / fehlt), aber keine Tonhöhe. Später möglich
(Stufe 5, Klavier-Tonhöhe): gezielt prüfen, ob die *erwarteten* Töne im Klang vorhanden sind.

### 6.6 Farbschema

Helles und dunkles Schema über `prefers-color-scheme`. Die Notenblätter sind schwarz auf weiß gesetzt; im dunklen
Schema werden sie hell auf dunkel dargestellt (Farben im SVG umgestellt), Streifen und Sprechblasen haben je Schema
eigene, geprüfte Farben.

## 7 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Mikrofon-Unterbau) | 6.1 Erkennung und Bewertung als prüfbare Module, 6.2 komplett, Mikro-Check mit Diagnosezeile; noch im alten Trainer eingehängt | Tests mit künstlichen Tönen für alle Stimmen grün; Mikro-Check läuft auf deinen Geräten durch |
| Stufe 2 (Blatt mit Streifen und Lernpfad) | 4.1–4.5: Aufnehmen im Viewer, Streifen mit Farben und Hinweisen, Randleiste mit Aufnehmen, Abspielen, Tempo, Spuren; Bereiche und Schritte des Lernpfads mit Sternen, Stand auf den Kacheln; 6.3; helles/dunkles Schema; Gesangsblätter je Stimme; alter Trainer entfällt | Gitarre, Ukulele, E-Bass und Gesang lassen sich von „Anhören“ bis „Auftritt“ durcharbeiten und werden mit den Proben-Aufnahmen richtig bewertet |
| Stufe 3 (Schleife von Hand und Anhören) | Bereich durch Antippen wählen, „üben“ aus der Zusammenfassung, eigene Aufnahme mit Begleitung anhören, „fertig“ | – |

| Stufe 4 (Stimmgerät und Schüttelei) | Stimmgerät, Anfangston, Zeitmarken und Streifen auf der Schüttelei-Karte | – |
| Stufe 5 (Klavier-Tonhöhe) | 6.5, nur bei Bedarf | – |

Umgesetzt am 2026-12-20: Stufe 1 bis 4. Stufe 4 anders als geplant: Die Schüttelei-Karte bekommt keinen Streifen,
sondern die Rückmeldung direkt am Ei – beim Abspielen leuchtet das Ei, das dran ist, nach dem Aufnehmen steht über
jedem Ei sein Zeichen (✓, ⏱, –); ein Ei antippen springt dorthin. Knopf „Stimmen“ (Saiten: Saite für Saite mit
Zeiger, ±6 Cent) bzw. „Anfangston“ (Gesang: erster Ton ab der aktuellen Stelle, anhören und nachsingen, ±20 Cent,
Oktave egal) in der Randleiste.

Umgesetzt am 2026-12-21 (Nachschärfung zu M-9, Schritt „Leise Töne“): Wer am Handy-Mikrofon nur wenige dB über dem
Rauschen singt (Bass, Stille Nacht, Rauschen −60 dBFS), wurde nicht gehört. Drei Ursachen, mit künstlichem Gesang am
Rechner nachgewiesen: die Schwelle der Tonhöhensuche lag bei 2,5 × Rauschen (8 dB; jetzt 1,6 ×), die Rauschschätzung
stieg bei gebundenem Gesang nach 5 s mit (jetzt 20 s für Messpunkte mit Tonhöhe), und Firefox liefert bei Stille dem Worklet
keine Kanäle, worauf die Wache neu öffnete (jetzt reicht der Worklet Stille weiter). Die Bestätigung am Pixel 9 steht aus.
Bekannte Folgen: Ein Brummen, das erst während der Übung einsetzt (Kühlschrank, Lüfter) und im Tonbereich der Stimme
liegt, zählt bis zu etwa 25 s als Ton (Probe: 100 Hz, 6 dB über dem Rauschen, letzte Tonhöhe bei 24 s); eines, das beim
Mikro-Check schon da war, steckt im gemessenen Rauschen. Gebundenes Spiel ohne jede Pause hebt die Schätzung erst nach 20 s.

Umgesetzt am 2026-12-22 (Nachschärfung zu 6.3, „schnelle Noten“): Sechzehntel-Arpeggien einer Gitarre über einer klingenden
Basshalben (♩ = 70 bis 130, Abstand 0,21 bis 0,115 s) wurden mit künstlicher Aufnahme nicht getragen (♩ = 100: 58 % statt
95 %, späte Töne „im Takt“). Zwei Ursachen. **Einsätze:** der Pegelsprung sieht nur 120 von 225 Anschlägen, weil bei klingenden
Tönen der Gesamtpegel kaum steigt; der Analysator nimmt für solche Stimmen zusätzlich den **spektralen Fluss** (Zuwachs im
gestauchten 20-ms-Spektrum, `Analysator.fluss`, eingeschaltet von `flussFuer(part)` – Saitenstimme, deren Anschläge höchstens
ein Sechzehntel auseinander liegen und über einem klingenden Ton einsetzen; alles andere bleibt bei den Pegelsprüngen). **Zeitfenster:** Bei diesen Stimmen (`flussFuer`) gilt „im Takt“ nur bis 0,4 × Abstand zur Nachbarnote (`TAKT_ANTEIL`, ♩ = 100:
±60 ms statt ±120 ms), sonst hätte eine halb verspätete Sechzehntel (Suchfenster nur bis 65 % des Abstands) nie „zu spät“ heißen
können; auch das Tonhöhen-Fenster einer freien Note lässt dort die letzten 30 ms vor dem nächsten Einsatz weg (es reicht schon in
dessen Anschlag). Alle anderen Stimmen (Stille Nacht, Canon, Gesang, Klavier, Schüttelei) bleiben bei jedem Tempo bei ±120 ms bzw.
±200 ms Gesang. Gemessen nur mit künstlichen Aufnahmen; mit echter Gitarre
steht es aus.

Umgesetzt am 2026-12-27 (Nachschärfung zu 6.3, TD-110, „Bass und Melodie gleichzeitig“): Bei einer Gitarre, die Bass und
Melodie in einem System spielt, wurde der gemeinsame Anschlag im künstlichen Durchlauf nicht erkannt: die Einsätze kamen an,
aber die Periodensuche fand für die Summe keine Tonhöhe („Ton fehlt“) oder einen Unterton („falsch“). Jetzt wie oben
beschrieben. Die weiteren Einsätze, die aus dem Schweben der Akkordtöne entstehen, fallen nach einem solchen Anschlag kurz weg
(höchstens 0,28 s ab dem ersten Einsatz, nie weiter als 0,6 des kleinsten Notenabstands der Stimme; nur dort, wo laut Noten
beim Einsatz ein Zweiklang steht). Gemessen nur mit künstlichen Aufnahmen; mit
echter Gitarre steht es aus. Grenzen: Ist bei so einem Stück die ganze Aufnahme um 0,45 oder 0,6 s verschoben, erkennt der
Trainer den gemeinsamen Versatz nicht (vorher ebenso); und wird ein Anschlag ausgelassen, während derselbe Ton noch klingt,
gilt er wie bei einzelnen Tönen als gespielt. Am Schluss des Canon in D (Gitarre 2, T57) zählt der Akkord jetzt (vorher
„Ton fehlt“, obwohl richtig gespielt); das einzelne D eine Achtel danach bleibt meist „fehlt“ – eine alte Grenze der
Einsatzerkennung, das frühere „zu früh“ dort war der Anschlag des Akkords.

Umgesetzt am 2026-12-25 (Nachschärfung zu 5.2 und 6.3, TD-90): Wer richtig, aber um 0,35 bis 0,6 s zu spät spielte,
las falsche Töne – jede Note wurde mit dem Ton davor verglichen. Der Mikro-Check nahm eine Verzögerung von 560 bis
600 ms als „0 ms“ an (dem nächsten Klick zugeordnet). Jetzt wie oben beschrieben; beim Aufnehmen läuft das Mikrofon
höchstens eine Sekunde über das Ende hinaus, solange etwas offen ist, damit auch der letzte verspätete Ton noch ankommt.
Mit künstlichen Aufnahmen aller Stimmen von „Stille Nacht“ gegen die vorige Fassung verglichen (Tempo 35, je 30
Zufallsläufe): Im Takt gespielt, auch mit ausgelassenen und falschen Tönen, bekommt jede Stimme Note für Note dieselben
Urteile wie vorher; während der Aufnahme springt kein Urteil einer beendeten Note mehr um. Grenzen:

- Ist nur ein Teil verspätet oder wird es allmählich später, heißt nicht jede späte Note „zu spät“: in kurzen oder
  gleichen Tönen und bei Achteln im Abstand etwa des Versatzes bleibt das Urteil wie vorher.
- Schüttelei und Klavier haben keine Tonhöhe: ein einzelner verspäteter Anschlag dicht (unter 0,15 s) vor dem nächsten
  bleibt „fehlt“, und einzelne verfrühte werden nicht gesucht.
- Selten wird bei allmählichem Nachhinken mit vielen ausgelassenen und falschen Tönen doch ein Gesamtversatz genommen
  (Bass 4 von 150 Läufen); dann können einzelne ausgelassene oder falsche Töne anders heißen.
- Liegen lauter gleiche Töne im Abstand genau eines Versatzes, lässt sich „eine Note zu spät“ nicht von „erste
  ausgelassen“ unterscheiden.

Mit echter Gitarre und echtem Gerät steht die Probe aus.

Umgesetzt am 2026-12-26 (Nachschärfung zu 4.3, 4.5 und 6.3, E-7 bis E-9): zwei Urteile je Note, „Rhythmus … · Töne …“,
Rot mit Notenwerten, Pausen als eigene Felder. Mit künstlichen Aufnahmen aller Arten geprüft; gegen die vorige Fassung
bekommen Aufnahmen im Takt („Stille Nacht“, alle Stimmen, Tempo 35 und 50, auch mit ausgelassenen, falschen und unsauberen
Tönen) Note für Note dieselben Einzelurteile. Grenzen:

- Ist die **ganze** Aufnahme um mehr als den gesuchten Versatz verschoben (ab etwa 1,2 s), werden Noten verwechselt und rot
  statt „zu spät“.
- Ein einzelner Ton weit daneben heißt nur „eine … zu spät“, wenn er eindeutig ist und spätestens 0,8 s nach dem Ende
  seiner Note beginnt; sonst bleibt er „fehlt“ (bei dichten, gleichen Tönen und auf der Schüttelei ohne Tonhöhe oft).
- Ein so weit verspäteter Schüttler, dass er genau auf einem späteren Schlag landet, gilt als dieser.
- Wer beliebig im Rhythmus singt, aber die richtigen Töne in der richtigen Reihenfolge trifft, kann in Stimmen mit vielen
  gleichen Tönen (Alt 2, Bass) noch um 70 % (★) erreichen, beliebiges Schütteln um 60 %: Ein Einsatz bis zu einem halben
  Schlag daneben zählt halb, zusätzliche Einsätze kosten nichts.
- Bei der Schüttelei zählt jedes laute Geräusch in einer Pause, auch Atem oder Raum.
- Eine Pause, in der das Instrument von selbst nachklingt (Resonanz anderer Saiten) oder in der im Raum jemand anderer
  einen Ton macht, kann rot werden; ob die Schwellen fürs Ausklingen zu streng sind, zeigt erst die Probe mit echtem
  Instrument und Mikrofon.

Reihenfolge-Begründung: Zuerst muss das Mikrofon stimmen, sonst färbt der schönste Streifen falsch. Stufe 1
bringt mit Gerätewahl und Diagnosezeile auch die Abhilfe für die am 2026-12-20 gefundene Ursache (stummes Standardgerät).

## 8 Entscheidungen

E-1 bis E-6 entschieden am 2026-12-20, E-7 bis E-9 am 2026-12-26 (Fragebogen im Chat). Offen ist nichts mehr.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Eine Seite) | Trainer und Noten-Viewer zusammenlegen, Laufband entfällt? | **Ja, zusammenlegen.** |
| E-2 (Gesangsblätter) | Eigenes Blatt je Gesangsstimme oder gemeinsames Blatt? | **Eigenes einzeiliges Blatt je Stimme**; das gemeinsame bleibt zum Ansehen und im PDF. |
| E-3 (Ohne Kopfhörer) | Was klingt beim Aufnehmen ohne Kopfhörer mit? | **Beim Aufnehmen klingt nichts mit** außer dem Einzählen, das Metronom ist zuschaltbar; die Spuren gelten fürs Abspielen und fürs Aufnehmen mit Kopfhörern. **Ohne ausdrückliche Angabe (kein Mikro-Check, nichts angehakt) gilt „ohne Kopfhörer“; das gilt für alle Trainer, auch für den Hilfston im Gesangstrainer.** **Der Anfangston vor dem Einzählen bleibt auch ohne Kopfhörer an – er klingt, bevor das Mikrofon bewertet (entschieden vom Besitzer am 2026-12-21: „passt so“).** *(Geändert am 2026-12-21 – vorher: Begleitung beim Aufnehmen einschaltbar, mit Warnhinweis; das war in der Praxis nur störend. Zweite Änderung am selben Tag – vorher: unbekannt zählte als „mit Kopfhörern“; Grund: „ich geh auf das ganze Stück und hab schon wieder alles mit Musik … default sollte von keinen Kopfhörern ausgehen“.)* |
| E-4 (Hinweise) | Wie viele Sprechblasen von selbst? | **Eine je Notenzeile**, die übrigen auf Antippen. |
| E-5 (Tempo) | Stufen oder Regler? | **Nur stufenloser Regler**, keine Stufen. |
| E-6 (Lernpfad) | Geführter Weg mit Sternen? | **Ja, von Anfang an** – Teil von Stufe 2 (Blatt mit Streifen und Lernpfad), siehe 4.5. |
| E-7 (Rhythmus im Ergebnis) | Wie fließt der Rhythmus in Ergebnis und Sterne ein? | **Zwei Werte, Rhythmus doppelt** (2026-12-26): unter dem Ergebnis „Rhythmus 70 % · Töne 95 %“, für die Sterne zählt der Rhythmus doppelt; ein leicht unsauberer Ton im Takt kostet wenig, ein klar verpasster Einsatz viel. |
| E-8 (Abstand) | Unterschied, wie weit ein Einsatz daneben liegt? | **Ja, in Notenwerten** (2026-12-26): knapp daneben bleibt orange und zählt halb; ab etwa einem halben Schlag rot, zählt nicht, der Hinweis nennt den Abstand („eine halbe Note zu spät“). |
| E-9 (Pausen) | Was passiert mit den Pausen? | **Prüfen, anzeigen, mitzählen** (2026-12-26): jede Pause bekommt am Streifen ein eigenes Feld (✓ für still, sonst „Pause – hier still sein“), sie zählt beim Rhythmus wie eine Note; kurzes Ausklingen wird toleriert, bei der Gitarre heißt es abdämpfen. Was schon am Nachbarton gezählt ist (zu spät, zu früh), zählt an der Pause nicht noch einmal (6.3). |
