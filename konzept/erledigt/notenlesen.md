# Konzept: Notenlesetrainer – die vorderste Note benennen

Stand: 2026-12-22 · Status: **umgesetzt** (Stufe 1–6, TD-61 bis TD-65 und TD-69, 2026-12-22) (alle Fragen als Annahme beantwortet und
am 2026-12-22 bestätigt, Abschnitt 11; Zweitmeinung des Agenten `konzept-pruefer` eingearbeitet) · betrifft `docs/lesen/` (neu), `docs/js/` (neue
Module), `docs/index.html`, `docs/abzeichen/` und `docs/js/abzeichen.js`, `docs/handbuch/`, `GESTALTUNG.md`, `tests/`,
`tools/` (Notenzeichen aus LilyPond, Stempel, Layout-Prüfung), `README.md`

## 1 Ziel

Auftrag des Besitzers (2026-12-22): „ich mag die idee von noten die von rechts nach links wandern und du musst die
linkeste note benennen ... es gibt bonus wenn dus schnell schaffst ... im lernmodus gehts nur um korrektheit
(bonuspunkte fürs goldabzeichen) ... im challangemodues kommen zufällig die noten daher und du hast immer kürzer zeit
zu antworten. bei einem timeout ists aus das spiel. mehrere sets ... noten ohne vorzeichen, noten mit rauten (cis
etc.) noten mit b (des etc.), note mit vorzeichen (nix, rauten, b). es gibt zuerst nur die kernoktave und dann noch
oben eine und dann nach unten eine und dann alle zusammen. ... so in etwa ... denk dir was schönes aus.“

Wer in der Combo Noten liest, erkennt danach jede Note im Violinschlüssel auf einen Blick – auch mit Kreuz oder B und
auf Hilfslinien –, ohne Linien abzuzählen. Geübt wird am Bildschirm, ohne Instrument, als Spiel:

- Auf einer Notenzeile **wandern Noten von rechts nach links** auf den Schlüssel zu. Benannt wird immer die
  **vorderste** (die linkeste); ist sie benannt, ist die nächste dran. Was danach kommt, sieht man schon – wie beim
  Blattspielen, wo das Auge dem Spiel vorausliest.
- **Lernrunde:** 20 Noten; es zählt, ob die Antwort stimmt. Wer schnell ist, sammelt Zeitbonus – den braucht die
  goldene Medaille. Kommt eine Note am Schlüssel an, wartet sie.
- **Challenge:** Die Noten kommen zufällig und immer schneller. Kommt eine Note am Schlüssel an, ist das Spiel aus.
- **Sets:** Vorzeichen (ohne · Kreuz · B · gemischt) mal Bereich (Kernoktave · mit der Oktave darüber · mit der
  Oktave darunter · alle drei Oktaven) – 16 Sets.

Der Trainer steht für sich wie der Lagentrainer (`../erledigt/lagentrainer.md`): Er lehrt Notenbild → Name, ohne Stück.

Nicht Ziel:

- **Tonarten.** Keine Vorzeichen am Schlüssel; jede Note trägt ihr Vorzeichen selbst.
- **Seltene Namen.** Eis, His, Ces, Fes, Doppelkreuz und Doppel-B kommen nicht vor.
- **Oktavlage benennen.** Die Antwort ist der Name („Cis“), nicht die Oktave („cis''“).
- **Rhythmus, Takt, Intervalle, Akkorde.**
- **Mikrofon, Instrument in der Hand** – spätere Idee (Abschnitt 10).
- **Konten, Bestenliste über Geräte.** Der Stand liegt wie überall auf der Seite am Gerät.

## 2 Musik und Begriffe

- **Tonnamen deutsch, genau wie geschrieben** (E-1): Stammtöne C D E F G A H; mit Kreuz Cis Dis Fis Gis Ais; mit B
  Des Es Ges As B. Cis und Des sind zwei verschiedene Antworten, weil sie verschieden aussehen. (Im Lagentrainer heißt
  ein Knopf „Fis / Ges“ – dort legt kein Notenbild die Schreibweise fest.)
- **Kreuz** heißt auf der Seite wie bisher „Kreuz“, das Zeichen ♯ (E-16; der Besitzer sagt „Raute“); **B** das Zeichen ♭.
- **Jede Note für sich:** ganze Noten, jede in ihrem eigenen Takt, dünne Taktstriche dazwischen. So gilt ein Kreuz nur
  für seine Note – nach der Regel „ein Vorzeichen gilt bis zum Taktstrich“ wäre ein C hinter einem Cis im selben Takt
  sonst ein Cis.
- **Bereiche** im Violinschlüssel, aufbauend (E-3): Jeder Bereich nimmt die Kernoktave mit und legt eine Oktave dazu;
  „alle drei“ ist alles zusammen.

| Bereich | Töne | Stammtöne | mit Kreuz | mit B | gemischt | Hilfslinien höchstens |
|---|---|---|---|---|---|---|
| Kernoktave | c'–c'' | 8 | 5 | 5 | 18 | 1 unten (c') |
| Kern + darüber | c'–c''' | 15 | 10 | 10 | 35 | 1 unten, 2 oben (a'', c''') |
| Kern + darunter | c–c'' | 15 | 10 | 10 | 35 | 4 unten (c', a, f, d; das c hängt darunter) |
| alle drei | c–c''' | 22 | 15 | 15 | 52 | 4 unten, 2 oben |

- **Sets** = Vorzeichen × Bereich. Tonvorrat je Vorzeichen (E-2): **ohne** = die Stammtöne; **Kreuz** = nur Noten mit
  Kreuz; **B** = nur Noten mit B; **gemischt** = Noten ohne, mit Kreuz und mit B zu je einem Drittel (Abschnitt 4).
  Ein Cis über dem c'' gehört nicht mehr zur Kernoktave (der Bereich endet beim c'').
- **Wörter:** „Set“ (wie der Besitzer), „Bereich“, „Rang“ für Bronze, Silber, Gold (wie `../erledigt/abzeichen.md`,
  Leitlinie 4), „Stufe“ nur für die Stufen der Umsetzung; die Abschnitte der Challenge heißen „Tempo“, ein Schritt
  des Stroms um eine Note heißt „Takt“.

## 3 Die Seite

Eigene Seite `docs/lesen/`, erreichbar über einen Block „👀 Notenlesetrainer“ in der Gruppe „🎯 Trainer“ der
Startseite (nach dem Lagentrainer) und einen Eintrag „Notenlesetrainer“ in der Inhaltsangabe (E-10). Aufbau wie der
Lagentrainer: Kopfleiste („Notenlesetrainer“, Untertitel „Noten auf einen Blick“, „?“ zum Handbuch-Kapitel),
Einstellungen eingeklappt mit ihrer Wahl in einer Zeile, darunter Startbild oder Runde.

- **Hochkant** steht alles ohne Scrollen im Bild (390×844 und 375×667). Während einer Runde ist die Zeile der
  Einstellungen ausgeblendet – die Leiste nennt das Set –, damit auch am kleinen iPhone mit den Leisten von Safari
  (rund 560 px) Bahn und drei Reihen Antworten Platz haben.
- **Quer** (844×390) in zwei Spalten: links die Bahn (sie nimmt den Rest der Breite, rund 450 px), rechts Leiste,
  Zeitbonus und Antworten. Bahn und Antworten liegen ganz im Bild – das misst die Layout-Prüfung, auch mit dem größten
  Set („gemischt · alle drei“). Eine Spalte untereinander ginge quer nicht: Für die Bahn blieben 80–100 px, bei „alle
  drei“ rund 8 px je Linienabstand.

```
 ←  Notenlesetrainer                           ?  ☾    Kopfleiste
 Kreuz · Kern · Note 7 von 20 · 92 Punkte  ⏸ ✕         Leiste (während der Runde ohne Zeile der Einstellungen)
 4 in Folge
 ┌────────────────────────────────────────────────┐
 │ Schlüssel ┃ ♯o   │   ♯o   │    ♯o   │   ♯o    │    Bahn: vier Takte, die Noten wandern nach links
 │           ┃ ▲    │        │         │         │    Band und ▲: die vorderste Note
 └───────────┸────────────────────────────────────┘
          Ziellinie
 Zeitbonus ▓▓▓▓▓▓▓░░░                                  wie im Lagentrainer (E-29 dort)
 Cis   Dis    ·    Fis   Gis   Ais    ·                Antworten (Set „Kreuz“: nur die obere Reihe)
```

### 3.1 Startbild

Vor jeder Runde (wie Lagentrainer E-22): der Name des Sets („Kreuz · Kernoktave“), sein Rang und was zum nächsten
fehlt (in Stufe 1 als Text, ab Stufe 4 als Medaille), der Bestwert der Challenge (ab Stufe 3), „💡 Merkhilfe“ (zu),
der Hauptknopf „Lernrunde starten“ und ein zweiter Knopf „⚡ Challenge“ (ab Stufe 3). Ab Stufe 4 steht darüber die
Übersicht der Sets (6.2).

### 3.2 Die Bahn

- **Farben des Notenblatts:** hell Schwarz auf Weiß, dunkel Weiß auf Schwarz (dieselben Werte wie `--u-page` und
  `--u-note` der Übungsseite). Schlüssel, Noten, Vorzeichen, Hilfslinien und Taktstriche sind **immer** rein schwarz
  bzw. weiß – nie gefärbt, auch nicht die vorderste Note und nicht bei richtig oder falsch (`GESTALTUNG.md` 1.1,
  `../erledigt/kontrast.md` E-6). Rückmeldung geben nur Bedienhilfen auf der Notenzeile: Band, Ziellinie, Zeichen ✓ ✗,
  Namen.
- **Ziellinie:** ein senkrechter Strich gleich rechts vom Schlüssel, in der Farbe des Wiedergabe-Strichs der
  Übungsseite.
- **Vier Takte lang, überall:** Die Bahn hält auf jedem Gerät vier Takte – am Rechner größer gezeichnet, nicht länger
  –, damit eine Note überall gleich lang zur Ziellinie braucht und die Challenge auf jedem Gerät gleich schwer ist.
  Ihre Höhe richtet sich nach dem Bereich (Platz für die tiefste und höchste Note mit ihren Hilfslinien) und bleibt
  während der Runde gleich.
- **Die vorderste Note** trägt ein Band (in der Farbe des geübten Abschnitts der Übungsseite) und darunter ein ▲.
- **Richtig:** Das Band blitzt grün mit ✓, die Note hüpft kurz und verschwindet, ihr Ton erklingt (Klavierklang in
  der geschriebenen Höhe, `synth.js`), über ihr steht kurz „+14“.
- **Falsch in der Lernrunde** (E-14): Der Strom steht. Das Band zeigt ✗ in Rot, unter der Note steht ihr Name („Cis“),
  der gedrückte Knopf zeigt ✗, der richtige leuchtet. Weiter geht es nur mit dem richtigen Knopf – das Nachtippen
  verbindet Bild und Namen. Die Note zählt als falsch.
- **Falsch in der Challenge:** Abschnitt 5.
- **Bewegung** gleitend; bei „Bewegung reduzieren“ (`prefers-reduced-motion`) rücken die Noten in kleinen Schritten
  vor, das Spiel bleibt gleich. Ist die Seite nicht sichtbar (anderer Tab, Bildschirm aus), steht alles – wie die Uhr
  im Lagentrainer.

### 3.3 Antworten

Drei Reihen, jede Spalte ein Stammton (E-6):

```
 Kreuz    Cis   Dis    ·    Fis   Gis   Ais    ·
 ohne     C     D      E    F     G     A      H
 B        ·     Des    Es   ·     Ges   As     B
```

- Ein Set zeigt nur seine Reihen: „ohne“ die mittlere, „Kreuz“ die obere, „B“ die untere, „gemischt“ alle drei. Jeder
  Knopf bleibt in seiner Spalte; so findet die Hand ihn in jedem Set an derselben Stelle wieder, und oben/unten passt
  zu erhöht/erniedrigt.
- Knöpfe 44 px hoch, so breit, wie der Platz hergibt (mindestens 40 px), 8 px Luft – wie die Tasten des Lagentrainers;
  die Layout-Prüfung braucht dafür keine Ausnahme.
- **Am Rechner:** Buchstabe = Stammton. Im Set „Kreuz“ oder „B“ genügt der Buchstabe (C heißt dort Cis, H heißt B).
  Bei „gemischt“ kommt das Vorzeichen zuerst, wie in den Noten: „#“ oder „+“ (oder Umschalt + Buchstabe, wie im
  Lagentrainer) für Kreuz, „-“ für B; die Taste B allein ist das B. Eine Taste für einen Namen, den das Set nicht hat,
  zählt nicht.

### 3.4 Einstellungen

| Einstellung | Auswahl | Vorgabe |
|---|---|---|
| Vorzeichen | ohne · ♯ Kreuz · ♭ B · gemischt | ohne |
| Bereich | Kern · + darüber · + darunter · alle drei (gesperrte blass, 3.5) | Kern |
| Klang | an · aus | an |
| Stand (ab Stufe 5) | „Stand zurücksetzen“, Rückfrage im Seitentext wie im Lagentrainer | – |

Die Zeile der eingeklappten Einstellungen: „Kreuz · Kern + darüber“. Ab Stufe 6 kommt der Schlüssel dazu.

### 3.5 Freischalten

„Es gibt zuerst nur die Kernoktave“ (E-4): In jedem Vorzeichen ist die Kernoktave offen; **Bronze in einem Bereich
öffnet den nächsten** – Kern → + darüber → + darunter → alle drei. Die vier Vorzeichen sind von Anfang an offen.

- **Gesperrt** heißt: blass und nicht wählbar, darunter steht, was öffnet („öffnet sich mit Bronze in Kreuz · Kern +
  darüber“). Kein 🔒 – das Schloss steht auf der Seite für geschützte Stücke (`GESTALTUNG.md` 8).
- Die Challenge eines Sets ist offen, sobald seine Lernrunde offen ist. **Einmal offen, bleibt offen.**
- Woher „Bronze“ kommt: bis Stufe 4 aus `vk.lesen`, danach aus `vk.abzeichen` (dort führt dann der Rang).
  „Stand zurücksetzen“ (Stufe 5) löscht nie Ränge und nie Freigeschaltetes.
- Ist der Speicher gesperrt (privates Fenster, strenger Browser), gilt der Stand im Speicher der Seite bis zum
  Neuladen – wie im Lagentrainer –, sonst käme dort niemand über die Kernoktave hinaus.
- Eine abgebrochene Runde (✕) zählt nicht: kein Rang, nichts geöffnet.

## 4 Lernrunde

- **20 Noten**, die Noten auf der Bahn beim Start mitgezählt.
- **Der Strom** (gilt auch für die Challenge, dort mit ihrem Tempo):
  - Die Noten stehen immer einen Takt auseinander. Rechts kommt eine neue nach, bis alle Noten der Runde gezogen sind;
    gegen Ende leert sich die Bahn.
  - **Grundtempo** gemächlich: ein Takt alle 4 s (Startwert).
  - **Zügig nachrücken:** Steht die vorderste Note noch in der rechten Hälfte der Bahn (mehr als zwei Takte vor der
    Ziellinie), rücken alle Noten viermal so schnell wie im Grundtempo. Wer schneller benennt, als der Strom fließt,
    wartet also nicht – auch beim Start rücken die ersten Noten so herein.
  - **Ankommen:** Eine Note ist angekommen, wenn ihre Mitte die Ziellinie erreicht. In der Lernrunde bleibt der Strom
    dann stehen und wartet auf die Antwort.
  - **Pause** (⏸): hält Strom und Uhr an; in der Lernrunde bleibt die Bahn zu sehen.
- **Auswahl:** Zuerst stehen die Anteile fest – bei „gemischt“ in 20 Noten 7 ohne, 7 mit Kreuz, 6 mit B (welche Gruppe
  eine weniger hat, wechselt von Runde zu Runde). Innerhalb jeder Gruppe zieht der Trainer wie aus einem gemischten
  Kartenstapel: jede Note einmal, bevor eine zum zweiten Mal kommt. Nie zweimal hintereinander dieselbe Note. Ab Stufe 5
  zieht er innerhalb der Gruppe nach Gewicht statt nach Stapel; Anteile und „nicht hintereinander“ bleiben.
- **Punkte je Note** (höchstens 15): 10 für richtig, 0 für falsch; dazu bis zu 5 fürs Tempo – voll bis 1,5 s, bis 4 s
  linear auf 0. Die Uhr einer Note läuft ab dem Augenblick, in dem sie die vorderste und ganz zu sehen ist. Falsch gibt
  kein Tempo. Eine Runde hat höchstens 300 Punkte.
- **Zeitbonus-Balken** unter der Bahn, gebaut wie im Lagentrainer (dort E-29): voll bis 1,5 s, dann kürzer, leer bei
  4 s – kein Zeitlimit, nur der Bonus läuft ab. Die Schwellen sind kürzer als dort (2 s und 6 s), weil eine Note zu
  lesen schneller geht, als eine Stelle am Griffbrett auszurechnen.
- **Serie:** ab drei richtigen in Folge „3 in Folge“, „4 in Folge“ …; ein Fehler setzt sie zurück. Keine Punkte, nur
  Ansporn; die längste steht im Ergebnis.
- **Ränge** – dieselbe Skala wie die Sterne und „Lied gesungen“ (`../erledigt/abzeichen.md` E-12), Gold dazu mit Tempo
  (E-8; Startwerte; einmal erreicht, bleibt ein Rang – dort Leitlinie 2):

| Rang | Wann |
|---|---|
| Bronze | mindestens 60 % richtig (12 von 20) |
| Silber | mindestens 80 % richtig (16 von 20) |
| Gold | mindestens 95 % richtig (19 von 20) und in derselben Runde mindestens 75 von 100 Tempo-Punkten |

- **Fortschritt** zum nächsten Rang, aus dem Gemerkten (9): „Silber: bisher 14 von 20, gebraucht 16“; für Gold zählt
  das Tempo nur aus Runden mit 19 richtigen: „Gold: Tempo bisher 72, gebraucht 75“ – gab es noch keine solche Runde,
  „Gold: bisher 17 von 20, gebraucht 19 und Tempo 75“.
- **Ende der Runde:** die Punkte mit Aufschlüsselung („Antworten 190 von 200 · Tempo 72 von 100“) und der Regel in
  einer Zeile als Link ins Handbuch; der **Rang dieser Runde** und was zum nächsten fehlt (Stufe 1 als Text, ab
  Stufe 4 als Medaille); „das saß“ und „das noch nicht“ (die Noten mit Fehlern klein auf einer Notenzeile, mit Namen);
  Knöpfe „Noch einmal“ und „Nächstes Set ▶“ (Reihenfolge wie der Auftrag: in der Kernoktave ohne → Kreuz → B →
  gemischt, dann dasselbe in „+ darüber“, „+ darunter“, „alle drei“; gesperrte werden übersprungen).
- **Abbrechen:** „✕“ in der Leiste beendet die Runde ohne Wertung und führt zum Startbild.

## 5 Challenge

- **Zufall:** gleich verteilt über den Tonvorrat des Sets, nie zweimal hintereinander dieselbe; bei „gemischt“ zuerst
  die Gruppe (ohne, Kreuz, B je ein Drittel), dann die Note in der Gruppe.
- **Tempo:** Der Strom gibt das Tempo vor und wird **nach je 10 richtig benannten Noten schneller**. Jedes Tempo hat
  seinen Namen; er steht über der Notenzeile, wo im Notenblatt die Tempoangabe steht, und beim Wechsel erscheint kurz
  „accel.“ (E-9). Startwerte:

| Richtig benannt | Tempo | Noten pro Minute | ein Takt dauert |
|---|---|---|---|
| 0–9 | Adagio | 20 | 3,0 s |
| 10–19 | Andante | 30 | 2,0 s |
| 20–29 | Moderato | 40 | 1,5 s |
| 30–39 | Allegro | 50 | 1,2 s |
| 40–49 | Vivace | 60 | 1,0 s |
| 50–59 | Presto | 75 | 0,8 s |
| ab 60 | Prestissimo | 90, danach alle 10 Noten 15 mehr | 0,67 s und weniger |

- **Vorsprung** (E-13): Wie in der Lernrunde rücken die Noten zügig nach, solange die vorderste mehr als zwei Takte
  vor der Ziellinie steht. Wer mithält, hat so für jede Note einen Takt Zeit und zwei Takte Vorsprung; ein Hänger
  kostet Vorsprung, erst wenn er aufgebraucht ist, ist das Spiel aus. „Immer kürzer Zeit zu antworten“ heißt: Der Takt
  wird mit jedem Tempo kürzer.
- **Aus:** Kommt die vorderste Note an der Ziellinie an (ihre Mitte), ist das Spiel aus: Über der Bahn steht „Fine.“
  (wie am Ende eines Stücks), die Note zeigt ihren Namen, darunter das Ergebnis.
- **Fehler** (E-7): Die Note bleibt und muss noch benannt werden; der Strom macht einen Satz um einen halben Takt nach
  vorn. Steht sie schon näher als einen halben Takt an der Ziellinie, ist das Spiel aus. Kein Name, keine Hilfe –
  sonst lohnte Raten.
- **Ergebnis:** „37 Noten – bis ins Allegro“, der Bestwert des Sets (Noten und Tempo, mit Datum; „neuer Bestwert!“),
  „Noch einmal“. Gezählt werden die richtig benannten Noten; einen Zeitbonus gibt es hier nicht – das Tempo ist der
  Gegner.
- **Pause** (E-15): „⏸“ in der Leiste. Während der Pause ist die Bahn zugedeckt („Pause – weiter mit ▶“), damit
  niemand in Ruhe vorausliest. Ist die Seite nicht sichtbar, pausiert das Spiel von selbst.

## 6 Medaillen (Stufe 4)

### 6.1 Eine Medaille je Set

Nach dem Muster von `../erledigt/abzeichen.md` (eine Medaille, die aufsteigt; E-4 dort) – E-8:

- **Je Set eine Medaille**, Kennung `lesen.<schlüssel>.<vorzeichen>.<bereich>` (etwa `lesen.violin.kreuz.kern`), Ränge
  wie Abschnitt 4; ein höherer Rang schließt die niedrigeren ein (E-3 dort). Datum und Uhrzeit in `vk.abzeichen`
  (wie Gesang und Stimmgerät).
- **Motiv 👀, Zeichen unten rechts Vorzeichen und Bereich** (E-17): ♯, ♭, ♯♭ oder nichts für das Vorzeichen; nichts
  für die Kernoktave, ↑ für „+ darüber“, ↓ für „+ darunter“, ↕ für „alle drei“ – „♯↑“ ist Kreuz · Kern + darüber. So
  lassen sich die Medaillen auch in der Reihe der Startseite unterscheiden. Titel „Notenlesen · Kreuz · Kern +
  darüber“, Rang „Silber“.
- **Fortschritt** in der Sprechblase wie in Abschnitt 4.
- **Melden** am Ende der Lernrunde: „🏅 Neues Abzeichen: Notenlesen · Kreuz · Kernoktave – Silber“.
- **Die Challenge gibt keine Medaille,** nur ihren Bestwert – wie die Blitzrunde im Lagentrainer.

### 6.2 In der Liste und im Trainer

- **Seite „Abzeichen“:** neue Gruppe „Notenlesetrainer“ nach „Lagentrainer“, je Schlüssel ein Raster mit den Zeilen
  ohne, Kreuz, B, gemischt und den Spalten Kern, + darüber, + darunter, alle drei. **Es zeigt nur Sets, die offen
  sind** (nach `../erledigt/abzeichen.md` Leitlinie 6 „nur, was man übt, zählt mit“: gezeigt wird, was man jetzt
  üben kann) – am Anfang die vier
  Kernoktaven, mit jedem Bronze eine Medaille mehr; „n von m“ zählt nur die gezeigten. Die Gruppe erscheint, sobald
  eine Lernrunde mit diesem Schlüssel zu Ende gespielt ist.
- **Startseite:** in der Medaillen-Reihe wie alle anderen (die zuletzt gestiegene links).
- **Im Trainer:** das ganze Raster 4 × 4 als **Übersicht der Sets** im Startbild, je Feld die Medaille und der
  Bestwert der Challenge, gesperrte Felder blass mit dem, was sie öffnet; Antippen wählt ein offenes Set. So sieht
  man, was schon sitzt und was als Nächstes dran ist.

## 7 Merkhilfe

Ein aufklappbarer Kasten „💡 Merkhilfe“ im Startbild und am Ende der Runde; während einer Runde ist er nicht
erreichbar (wie Lagentrainer E-17). Inhalt:

- **Die Noten des Sets** auf einer kleinen Notenzeile, jede mit ihrem Namen – gezeichnet mit derselben Funktion wie
  die Bahn (wie das beschriftete Griffbrett, Lagentrainer E-33).
- **Merksätze und Anker** (E-12), Wortlaut:

| Für | Text |
|---|---|
| jeden Bereich | Der Violinschlüssel heißt auch G-Schlüssel: Er kringelt sich um die Linie des G (zweite Linie von unten). Linien von unten: E · G · H · D · F – „Es Geht Hurtig Durch Fleiß“. Zwischenräume von unten: F · A · C · E – wie das englische „face“ (Gesicht). |
| Kernoktave | Das C unter der Notenzeile sitzt auf einer eigenen Hilfslinie, das C eine Oktave höher im dritten Zwischenraum. |
| + darüber | Über der Notenzeile: das G gleich über der obersten Linie, das A auf der ersten Hilfslinie, das C auf der zweiten. |
| + darunter | Unter der Notenzeile: das C auf der ersten Hilfslinie, das A auf der zweiten, das F auf der dritten, das D auf der vierten – dazwischen hängen H, G, E und das tiefe C. |
| mit Vorzeichen | Kreuz: Name und „is“ – C wird Cis, F wird Fis. B: Name und „es“ – D wird Des, G wird Ges; Ausnahmen: E wird Es, A wird As, H wird B. (Eis, His, Ces und Fes kommen hier nicht vor.) |

Alle Namen und Plätze liefert die Logik (kein von Hand getippter Tonname im Seitentext), damit Merkhilfe und Bahn nie
auseinanderlaufen – wie beim Lagentrainer.

## 8 Stand und Karte (Stufe 5)

Wie „Mein Griffbrett“ im Lagentrainer (E-11):

- **Stand je Note** – je Schreibweise und Höhe („cis''“), gemeinsam für alle Sets, in denen sie vorkommt – aus ihren
  letzten drei Antworten: **sitzt** (alle drei richtig, im Schnitt unter 2 s), **geht** (die letzten zwei richtig,
  oder die erste und bisher einzige), **unsicher** (alles andere), **neu** (noch nie gefragt). Die Challenge zählt mit
  (wie die Blitzrunde dort, E-26).
- **Die Lernrunde zieht nach Gewicht** (neu 3, unsicher 4, geht 2, sitzt 1) innerhalb der Anteile aus Abschnitt 4,
  weiter ohne direkte Wiederholung – so kommt das Unsichere von selbst öfter. Die Challenge bleibt reiner Zufall.
- **„Meine Noten“:** drei Notenzeilen untereinander (ohne, Kreuz, B), je von c bis c''' alle Noten. Die Noten bleiben
  schwarz bzw. weiß; der Stand steht als kleine Scheibe mit Zeichen darunter (✓ sitzt, ~ geht, ! unsicher, leer neu)
  – nie als Farbe der Note. Hat eine Note weniger als 20 px Breite (am Handy hochkant die 22 Stammtöne), bricht die
  Zeile in zwei um (c bis h', c'' bis c'''). Darüber eine Zeile „31 von 52 Noten sitzen“. Nur zum Ansehen, ganz im Bild.
- **„Stand zurücksetzen“** löscht den Stand je Note und die Bestwerte der Challenge; Ränge und Freigeschaltetes bleiben
  (3.5).

## 9 Technik

- **Logik ohne Browser** in `docs/js/notenlesen.js`: Tonvorrat je Set (Name, Schreibweise, MIDI-Ton, Platz auf der
  Zeile in halben Linienabständen, Zahl der Hilfslinien), Ziehen (Anteile, Kartenstapel, Zufall als Parameter),
  Punkte und Zeitbonus, Ränge und Fortschritt, Tempi der Challenge, Freischalten, ab Stufe 5 der Stand – und **der
  Strom als reine Schrittfunktion** (Zustand und vergangene Zeit hinein, neuer Zustand heraus: Lage der Noten,
  Nachrücken, Ankommen, Aus, Pause), damit sich Lernrunde und Challenge mit simulierter Uhr prüfen lassen. Lesen und
  Schreiben von `vk.lesen` über Funktionen, die den Speicher als Parameter bekommen (wie `kurs.js`). Tests
  `tests/lesen.test.mjs`.
- **Zeichnen** in `docs/lesen/zeile.js` als SVG: Notenzeile, Schlüssel, ganze Noten, Hilfslinien, Vorzeichen,
  Taktstriche, Ziellinie, Band. Dieselbe Funktion zeichnet die kleinen Zeilen der Merkhilfe, des Ergebnisses und der
  Karte. Bewegung mit `requestAnimationFrame` über `transform`; die Spielzeit kommt aus der Uhr des Browsers, nicht aus
  der Zahl der Bilder.
- **Notenzeichen aus LilyPond:** Schlüssel, Kreuz, B und der Kopf der ganzen Note als SVG-Pfade aus der Schrift
  Emmentaler – so sehen sie aus wie auf unseren Notenblättern, deren SVGs diese Pfade schon heute enthalten. Ein
  kleines Werkzeug unter `tools/` setzt eine feste kleine LilyPond-Datei (Zeichen in fester Reihenfolge), ruft LilyPond
  auf demselben Weg wie `tools/lied.py` auf (`lilypond.executable()`) und schreibt die Pfade samt LilyPond-Version in
  ein Modul unter `docs/js/`, das eingecheckt wird; ein Test gleicht das Modul mit dem Werkzeug ab (erzeugte Dateien
  nie von Hand). Kein Webfont (`GESTALTUNG.md` 1.5) und keine Unicode-Notenzeichen (𝄞 fehlt auf manchen Handys);
  `GESTALTUNG.md` bekommt dazu einen Halbsatz: Notenzeichen als Pfade sind kein Icon-Satz.
- **Farben:** eigene Variablen in `lesen.css` für Blatt, Noten, Band der vordersten Note und Ziellinie, hell und
  dunkel mit den Werten der Übungsseite (`--u-page`, `--u-note`, `--band`, `--cursor` in `viewer.css`) – nicht die
  Namen übernehmen: `--band` heißt im Gesangstrainer etwas anderes. Band in Grün und Rot (Rückmeldung) aus den
  Flächen-Tönen. Alles in `GESTALTUNG.md` 3 eintragen, Kontrast-Paare in `tests/kontrast.test.mjs`.
- **Klang** über `synth.js` (Klavierklang); bei „Klang aus“ still.
- **Speicher** unter **einem** Schlüssel `vk.lesen` mit Versionsnummer: die Wahl (Vorzeichen, Bereich, Klang); je Set
  die beste Zahl richtiger Antworten einer Lernrunde, das beste Tempo aus Runden mit mindestens 19 richtigen, die
  Ränge mit Datum und Uhrzeit (Stufe 4 übernimmt sie nach `vk.abzeichen`) und der Bestwert der Challenge (Noten,
  Tempo, Datum); ab Stufe 5 der Stand je Note. Ist der Speicher gesperrt, gilt der Speicher der Seite bis zum Neuladen.
- **Medaillen:** `abzeichen.js` bekommt die Gruppe Notenlesen (Katalog, Fortschritt aus `vk.lesen`, Meldung); der
  Trainer trägt den Rang am Rundenende über eine Funktion dort ein (wie `sequenzGesungen`). Die Kennung hat vier Teile
  (`lesen.violin.kreuz.kern`) – `stimmeZu`, `rangDef` und `meldungText` erwarten heute drei und müssen sie kennen. Die
  Seite „Abzeichen“ (`docs/abzeichen/abzeichen.js`, `abzeichen.css`) bekommt das Raster mit Zeilen- und
  Spaltenbeschriftung und den Link der Gruppe auf `lesen/`. Ränge aus Stufe 1 bis 3 übernimmt Stufe 4 nachträglich mit
  ihrem Datum (wie `../erledigt/abzeichen.md` 7.3).
- **Prüflisten erweitern:**
  - `tools/stempel.py`: `lesen/*` in `INHALT` und `QUELLEN`.
  - `tests/startseite.test.mjs`: die Ziele der Inhaltsangabe und die Reihenfolge der Blöcke (der neue Block mit eigener
    Klasse, nicht `lagentrainer`).
  - `tests/kopf.test.mjs`: `lesen/index.html` in die Seitenliste und den Touch-Test, „?“ zum Kapitel.
  - `tests/kontrast.test.mjs`: `lesen.css` in die Listen der Stylesheets, die Paare der Bahn.
  - `tools/layout-pruefen.cjs`: Seite in 390×844, 375×667 und 844×390 (hochkant ohne Scrollen; quer Bahn und
    Antworten im Bild, mit dem Set „gemischt · alle drei“), 44 px; das Handbuch-Kapitel.
  - Handbuch: Kapitel `docs/handbuch/lesen.html` und sein Eintrag in der Navigation **aller** Kapitel und in
    `handbuch/index.html`; `vk.lesen` in die Liste dessen, was die Seite merkt („Rechtliches“), und in „Einstellungen“.
  - `GESTALTUNG.md`: Symbol 👀 (Abschnitt 8), Baustein „Notenbahn“ (Abschnitt 7), die Farben (Abschnitt 3).
  - Abschnitt im `README.md`.

## 10 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Lernrunde) | Seite `docs/lesen/` mit Bahn und Violinschlüssel, Stammtöne in allen vier Bereichen mit Freischalten; Lernrunde mit 20 Noten, Strom, Pause, Punkten, Zeitbonus-Balken, Aufschlüsselung, Rang der Runde und Fortschritt als Text (gemerkt in `vk.lesen`); Antwortknöpfe und Tasten; Merkhilfe; Klang; Block auf der Startseite und Eintrag in der Inhaltsangabe; Handbuch-Kapitel `lesen.html`; Notenzeichen-Werkzeug. | Tests: jede Note jedes Bereichs auf ihrem Platz (c' auf der ersten Hilfslinie unten, g' auf der zweiten Linie, c''' auf der zweiten Hilfslinie oben, c unter der vierten Hilfslinie unten), Punkte = Antworten + Tempo, Ränge an ihren Grenzen, Kartenstapel ohne direkte Wiederholung, Freischalten (auch mit gesperrtem Speicher), Strom mit simulierter Uhr (Nachrücken, Ankommen, Pause), Notenzeichen-Modul gleich der Ausgabe des Werkzeugs; alle Prüflisten aus Abschnitt 9 erweitert und grün; Layout-Prüfung ohne Befund; Stempel gesetzt; eine Runde am Handy hochkant und quer und am Rechner in hell und dunkel gespielt. |
| Stufe 2 (Vorzeichen) | Sets Kreuz, B, gemischt; Kreuz und B gezeichnet; Antworten in drei Reihen; Tasten für Vorzeichen; Merkhilfe mit den Namensregeln. | Tests: jede Note mit Vorzeichen auf ihrem Platz mit dem richtigen Zeichen; Cis und Des sind verschiedene Antworten; „gemischt“ zieht 7/7/6 und wechselt die kleine Gruppe (fester Zufall); drei Reihen am kleinen iPhone ohne Scrollen und quer im Bild, hell und dunkel. |
| Stufe 3 (Challenge) | Challenge mit Tempi, „accel.“, Vorsprung, Fehler als Satz nach vorn, „Fine.“, Pause mit zugedeckter Bahn, Bestwert je Set. | Tests mit simulierter Uhr: Tempo-Wechsel nach je 10 richtigen, aus genau beim Ankommen, ein Fehler verkürzt um einen halben Takt (und endet das Spiel, wenn weniger übrig ist), Pause und unsichtbare Seite halten die Uhr; am Handy bis „Fine.“ gespielt. |
| Stufe 4 (Medaillen) | Medaille je Set in `abzeichen.js`, Gruppe in der Liste (nur offene Sets), Startseiten-Reihe, Meldung am Rundenende, Übersicht der Sets im Startbild; Ränge aus Stufe 1–3 nachträglich, Freischalten liest danach `vk.abzeichen`. | Tests für jeden Rang und Fortschrittstext, für die Kennung mit vier Teilen, für das Nachträgliche und dafür, dass ein Rang nicht verschwindet; Liste, Startseite und Übersicht in hell und dunkel am kleinen iPhone angesehen; ein Rang aus einer Lernrunde erscheint in Liste und Startseite. |
| Stufe 5 (Stand und Karte) | Stand je Note, Unsicheres öfter, „Meine Noten“, Stand zurücksetzen. | Nach zwei Runden mit absichtlichen Fehlern auf einer Note kommt sie nachweislich öfter (fester Zufall); die Karte überlebt das Neuladen; auf der Karte bleiben die Noten schwarz bzw. weiß, der Stand steht nur in den Zeichen darunter; Zurücksetzen lässt Ränge und Freigeschaltetes stehen. |
| Stufe 6 (Bassschlüssel) | Bassschlüssel mit eigenen Bereichen (Kernoktave c–c', + darüber bis c'', + darunter bis C), eigenen Medaillen und Merksätzen („Geh Heim Du Fauler Affe“ für die Linien G H D F A, „Alle Cowboys Essen Gras“ für die Zwischenräume A C E G); Schlüssel in den Einstellungen und als Knöpfe im Block der Startseite. | Tests: jede Note im Bassschlüssel auf ihrem Platz (c' auf der ersten Hilfslinie oben, C auf der zweiten unten); hell und dunkel, Handy hochkant ohne Scrollen, quer im Bild. |

Jede Stufe führt das Handbuch-Kapitel und den Abschnitt im README mit.

**Stufe 1 – bei der Umsetzung entschieden und abgewichen (2026-12-22):**

- *Abweichungen:* Die Ziellinie ist ein fester Farbton (hell `#d96a00`, dunkel `#ffaa3c`) statt einer halbtransparenten Farbe, damit der Kontrast
  von 3:1 im Test messbar ist (3,49:1); die Noten bleiben rein schwarz und weiß. Dazu zwei Variablen `--lesen-ok-ink` und `--lesen-bad-ink` für Grün und
  Rot als Schrift auf dem getönten Band (sonst nur 3,5 und 3,9:1). Die Seite stellt einen Testhaken `globalThis.VKN` bereit (Layout-Prüfung,
  Bildschirmfotos). Der Platz jeder Note im SVG ist gegen eine Tabelle geprüft, nicht gegen eine LilyPond-Ausgabe; der Test des Notenzeichen-Moduls läuft nur,
  wo LilyPond vorhanden ist.
- *Gewählte Spielwerte (bis zum Einwand des Besitzers):* Die erste Note steht beim Start 4,5 Takte vor der Ziellinie (außerhalb der Bahn); eine Antwort
  zählt erst, wenn die vorderste Note höchstens 4 Takte von der Ziellinie entfernt ist; die angekommene Note wartet in der Lernrunde an der Ziellinie;
  Grundtempo 1 Takt je 4 s, viermal so schnell, solange die vorderste mehr als 2 Takte vor der Linie steht; „Das saß“ nennt jeden Namen einmal und
  keinen, der in einer anderen Oktave danebenging (wie im Lagentrainer), „Das noch nicht“ zeigt bis zu 8 Noten klein auf einer Notenzeile.

**Stufe 2 – bei der Umsetzung entschieden und abgewichen (2026-12-22):**

- *Abweichungen:* keine vom Konzept. Logik (`notenlesen.js`: Tonvorrat, Anteile 7/7/6, Reihen, Tasten, Freischalten je Vorzeichen) und Zeichnung (`zeile.js`) waren seit Stufe 1 fertig und getestet;
  Stufe 2 schaltet das Angebot ein (`VORZEICHEN_ANGEBOT` = alle vier) und ergänzt Tests, Seite, Layout-Prüfung und Handbuch.
- *Gewählt (bis zum Einwand des Besitzers):* Die Knöpfe der Einstellung „Vorzeichen“ heißen „ohne · ♯ Kreuz · ♭ B · gemischt“ (wie Abschnitt 3.4), überall sonst „Kreuz“ und „B“ (E-16).
  Bei „gemischt“ steht nach „#“, „+“ oder „-“ unter der Bahn „Kreuz gewählt – jetzt den Buchstaben tippen.“ (bzw. „B gewählt …“), bis der Buchstabe kommt oder ein Knopf getippt wird – das vorgemerkte Vorzeichen
  gilt nur für die nächste Taste. Im größten Ende (gemischt, lange Namen in „Das saß“) verliert die Notenzeile „Das noch nicht“ am kleinen iPhone quer (667×375) 18 px Höhe (78 statt 96 px), damit alles ohne Scrollen
  im Bild bleibt. Die kleinen Zeilen (Merkhilfe, „Das noch nicht“) legen den Abstand nach dem, was an den Noten hängt: zwischen dem rechten Rand einer Note (Kopf oder Hilfslinie) und dem linken Rand der
  nächsten (Vorzeichen, Hilfslinie oder Kopf) bleibt mindestens eine halbe Kopfbreite (`zeilenMitten` in `zeile.js`, Test `tests/zeile.test.mjs`); die Merkhilfe setzt höchstens 7 Noten in eine Zeile. Die Layout-Prüfung zieht die Noten mit festem Zufall, damit jeder Lauf dasselbe misst, und kennt je Set die Zahl der Antwortknöpfe (7 · 5 · 5 · 17 in 1 · 1 · 1 · 3 Reihen).

**Stufe 3 – bei der Umsetzung entschieden und abgewichen (2026-12-22):**

- *Abweichungen:* keine vom Konzept. Der Strom blieb die eine reine Schrittfunktion (`schritt`, `art: "challenge"`: ankommen = aus); dazu kamen `neueChallenge`, `challengeRichtig`, `challengeFalsch`, `tempoNach`, `uhrSchritt` und die
  Bestwert-Funktionen in `notenlesen.js` (Tests `tests/lesen.test.mjs`, „Challenge: …“, mit simulierter Uhr). Der Eintrag `vk.lesen` trägt jetzt `v: 2` (je Satz optional `challenge: {noten, npm, datum}`); Version 1 wird weiter gelesen, ein beschädigter Bestwert still verworfen.
- *Gewählt (bis zum Einwand des Besitzers):* **Eine Note, an der ein Fehler war, zählt nicht** – auch nicht, wenn sie danach richtig benannt wird (wie in der Lernrunde); sie bringt das Tempo nicht voran. Ein falscher Tipp lässt den Strom weiterlaufen (kein Halt wie in der Lernrunde),
  das Band blitzt kurz rot mit ✗ und der gedrückte Knopf zeigt ✗, die Zeile unter der Bahn sagt „Falsch – der Strom ist einen halben Takt vorgerückt.“ – ohne Namen. Steht die Note genau einen halben Takt vor der Ziellinie, ist nach dem Satz „angekommen“ und damit aus.
  Der Strom hat sieben Noten im Vorrat (die Bahn zeigt höchstens fünf). Ein Bestwert braucht mindestens eine richtige Note und wird nur von einem höheren Wert ersetzt (bei gleichem Wert bleibt das ältere Datum); er steht als „Bestwert: 17 Noten – bis ins Moderato · 21.12.2026“ im Startbild
  und am Ende („neuer Bestwert! Bisher: 17 Noten.“); ab dem Prestissimo steht die Zahl dazu („bis ins Prestissimo (105/min)“). Die Tempoangabe („Adagio · 20/min“, dazu kurz „accel.“, am Ende „Fine.“) steht links in einer eigenen Reihe über der Notenzeile (nur in der Challenge; die Bahn ist dort um diese Reihe höher), damit
  sie nie unter ✓ und ✗ der Noten gerät. Die Pause ist eine Decke über der ganzen Bahn („Pause – weiter mit ▶“, ein Tipp darauf setzt fort); eine unsichtbare Seite pausiert die Challenge von selbst, die Lernrunde hält nur die Uhr an. Am Ende bleibt die Bahn mit der angekommenen Note (Name, ✗) stehen und darunter das Ergebnis
  mit „Noch einmal“ und „Zum Start“ (Merkhilfe und Einstellungen sind dort nicht da; „Zum Start“ führt zu ihnen). Die Challenge steht im Startbild unter „Lernrunde starten“; „Nächstes Set ▶“ gibt es dort nicht.

**Stufe 4 – bei der Umsetzung entschieden und abgewichen (2026-12-22):**

- *Abweichungen:* keine in der Sache (je Set eine Medaille, Kennung mit vier Teilen, Liste nur mit offenen Sets, Reihe der Startseite, Meldung am Rundenende, Übersicht im Startbild, Nachtrag aus `vk.lesen`, Freischalten aus `vk.abzeichen`).
  Die Übersicht der Sets ist im Startbild **zugeklappt** (`🏅 Übersicht der Sets`, wie Einstellungen und Merkhilfe) statt immer offen: aufgeklappt ist sie rund 330 px hoch und brächte das Startbild am kleinen iPhone (375×667) um das Scrollen, das Abschnitt 3 ausschließt –
  hochkant steht sie zugeklappt neben der Merkhilfe in einer Zeile, quer in drei Spalten (Einstellungen, Übersicht, Merkhilfe); aufgeklappt darf die Seite scrollen wie bei den Einstellungen.
- *Gewählt (bis zum Einwand des Besitzers):* **Die Medaille ersetzt im Startbild und am Ende nur den Text „Rang: …“**, der Fortschritt bleibt als Zeile daneben (im Startbild „Silber: bisher 14 von 20, gebraucht 16“, am Ende „Rang dieser Runde: Silber“ und die Fortschrittszeile) und steht zusätzlich in der Sprechblase der Medaille;
  am Ende trägt sie „neu“, wenn die Runde sie aufsteigen ließ, und die Meldung „🏅 Neues Abzeichen: Notenlesen · Kreuz · Kernoktave – Silber“ ersetzt „Neu erreicht: Bronze und Silber“ (je Medaille nur der höchste neue Rang). Die Übersicht zeigt je Feld die Medaille nur als Bild und darunter „⚡ 37“ (Bestwert der Challenge in Noten);
  ein Tipp auf ein gesperrtes Feld schreibt „Kreuz · Kern + darüber: öffnet sich mit Bronze in Kreuz · Kern.“ unter das Raster. Auf der Seite „Abzeichen“ steht unter jeder Medaille „Silber 21.12.“ bzw. „offen“ (der Fortschritt steht in der Sprechblase), die Gruppe erscheint, sobald eine **Lernrunde** zu Ende gespielt ist (nur Challenge genügt nicht) oder ein Rang da ist.
  Die Ränge stehen mit ihrem Datum **in `vk.abzeichen`** (führt); `vk.lesen` (Version 2, unverändert) schreibt sie weiter mit, damit Stufe 1 bis 3 lesbar bleiben – gelesen wird die Vereinigung beider (`mitMedaillen`), ein Rang geht nie verloren. `stimmeZu` in `abzeichen.js` verlangt jetzt genau drei Teile
  (vorher schnitt es einen vierten still ab); die Medaille verlinkt auf `lesen/` ohne bestimmtes Set (der Trainer nimmt keinen Parameter für das Set).

**Stufe 5 – bei der Umsetzung entschieden und abgewichen (2026-12-22):**

- *Abweichungen:* keine in der Sache (Stand je Note, Gewichte, Karte, Zurücksetzen wie in Abschnitt 8).
- *Gewählt (bis zum Einwand des Besitzers):* **Die Challenge zählt je Note einmal:** richtig, wenn der erste Tipp stimmt; der erste Fehler zählt einmal falsch, danach nichts mehr; ein Spiel, das ohne einen Tipp
  endet, schreibt nichts. **Eine abgebrochene Lernrunde (✕) schreibt nichts in den Stand** (wie „kein Rang, nichts geöffnet“). **Das Gewicht ersetzt den Kartenstapel** der Lernrunde (Abschnitt 4: „statt nach Stapel“);
  ohne Stand ist alles gleich schwer (die Tests von Stufe 1 bis 4 laufen unverändert mit dem Stapel). Die Anteile 7/7/6 bei „gemischt“ und „nie dieselbe zweimal hintereinander“ bleiben.
  **„Stand zurücksetzen“** (am Ende der aufgeklappten Einstellungen, mit Rückfrage im Seitentext, kein Browser-Dialog) löscht den Stand je Note und die **Bestwerte der Challenge** aller Sets; beste Runde, Tempo, Zahl der Runden, Ränge,
  Medaillen, Freigeschaltetes, Wahl und Klang bleiben. Der Speicher `vk.lesen` trägt `v: 3` mit `noten` (je Note die letzten drei Antworten `[0|1, Sekunden|null]`); Version 1 und 2 bleiben lesbar.
  **Die Karte** ist eine eigene Ansicht, erreichbar über den Knopf **„Meine Noten“** im Startbild; er teilt sich die Zeile mit der Challenge (das Startbild wird nicht höher). Marken: ✓ sitzt (grün), ~ geht (orange), ! unsicher (rot),
  leerer Ring neu; Farben und Weiß aus den festen Tönen (`--ok-fest`, `--near-fest`, `--bad-fest`, `--auf-fest`), Ring `--muted`; die Noten bleiben schwarz bzw. weiß. Hochkant bricht eine Zeile in zwei um, wenn eine Note unter
  20 px Breite käme (ohne Vorzeichen 14 + 8 an der Oktave, mit Kreuz oder B 10 + 5); **bleibt dabei Höhe übrig, stehen alle drei Gruppen in zwei Zeilen im selben Maßstab** (die Seite entscheidet nach der freien Höhe, nicht nach der Gerätegröße: sie nimmt die Fassung, in der die kleinste Note größer ist – so am 390×844 alle zweizeilig, am 375×667 Kreuz und B einzeilig); quer nicht (die Höhe ist knapp): links eine schmale Spalte mit „← Zurück“, Titel, Zahl und Legende, rechts die drei Zeilen mit der Beschriftung in Kurzform davor; die Karte passt ohne Scrollen, die Marken sind dort mindestens 14 px groß. Die Noten stehen auf der Karte mit denselben Abständen wie auf den kleinen Zeilen der Merkhilfe (Luft vor Kreuz und B, getrennte Hilfslinien); der Name einer Marke (Titel, Bildschirmleser) lautet „Cis eingestrichen: unsicher“. Der kleine
  Hinweistext unter der Legende entfällt bei kleinen Handys hochkant. Die Zeile über der Karte nennt „n von 52 Noten sitzen“.

**Stufe 6 – bei der Umsetzung entschieden und abgewichen (2026-12-22):**

- *Abweichungen:* Nur der Bassschlüssel; der Violinschlüssel mit 8 für die Gitarre entfällt, auch ohne Hinweis in der Merkhilfe (E-5).
- *Gewählt (bis zum Einwand des Besitzers):* **Je Schlüssel ein eigener Stand** (Freischalten, Ränge, Bestwerte, Stand je Note, Medaillen); Vorzeichen, Bereich und Klang sind eine Wahl für beide – ist der Bereich im anderen Schlüssel noch zu,
  zeigt die Seite dort die Kernoktave; gemerkt bleibt der gewählte Bereich, bis jemand selbst einen anderen wählt (`mitWunschBereich`). Ein Set oder eine Note ohne `schluessel` gehört zum Violinschlüssel; `vk.lesen` trägt `v: 4`, der Bass liegt unter `bass: {saetze, noten}`, der Violin-Stand bleibt, wie er war (Version 1 bis 3 bleiben lesbar).
  **Wahl:** „Schlüssel: Violine / Bass“ als eigene Reihe zuoberst in den Einstellungen; die eingeklappte Zeile nennt nur den Bass („Bass · ohne · Kern · Klang an“). Die zwei Knöpfe der Startseite öffnen mit `lesen/?schluessel=violin` bzw. `bass`, die Seite merkt sich den Schlüssel und
  nimmt den Parameter aus der Adresse, ein unsinniger Wert wird ignoriert; auch die Links der Medaillen und der Seite „Abzeichen“ nennen ihren Schlüssel (beim Violinschlüssel vorher `lesen/`).
  **Klang:** der ganze Bassschlüssel mit dem Bass-Klang der Synthese (wie beim E-Bass im Lagentrainer). **„Stand zurücksetzen“** gilt für den gewählten Schlüssel, die Rückfrage nennt ihn („Im Bassschlüssel werden … Der andere Schlüssel bleibt, wie er ist.“).
  **Medaillen:** `lesen.bass.<vorzeichen>.<bereich>`, Titel „Notenlesen · Bassschlüssel · …“, im Schildchen vor dem Zeichen ein kleiner Bassschlüssel; je Schlüssel ein Raster, das erst mit einer Lernrunde (oder einem Rang) in diesem Schlüssel erscheint.
  **Zeichnung:** Die Bahn ist in beiden Schlüsseln gleich hoch (kein Springen beim Wechsel); die kleinen Zeilen im Bass enden unten an der untersten Linie, damit die Namen an der Zeile bleiben. Die Karte bricht im Bass bei c' um.
  **Merkhilfe Bass** (Merksätze im Wortlaut des Besitzers, Namen aus der Logik): „Der Bassschlüssel heißt auch F-Schlüssel: Seine zwei Punkte stehen um die Linie des F (zweite Linie von oben). Linien von unten: G · H · D · F · A – ‚Geh Heim Du Fauler Affe‘.
  Zwischenräume von unten: A · C · E · G – ‚Alle Cowboys Essen Gras‘.“ · Kernoktave: „Das C sitzt im zweiten Zwischenraum, das C eine Oktave höher über der Notenzeile auf einer eigenen Hilfslinie.“ · + darüber: „Über der Notenzeile: das H gleich über der obersten Linie, das C auf der ersten Hilfslinie,
  das E auf der zweiten, das G auf der dritten, das H auf der vierten – und das hohe C gleich darüber.“ · + darunter: „Unter der Notenzeile: das F gleich unter der untersten Linie, das E auf der ersten Hilfslinie, das tiefe C auf der zweiten – dazwischen hängt das D.“ · mit Vorzeichen wie im Violinschlüssel.

Spätere Ideen, keine Stufen dieses Konzepts (jede bräuchte eine eigene Entscheidungsrunde):

- **Mit dem Instrument antworten:** Note sehen, auf dem Instrument spielen, das Mikrofon hört die Tonhöhe
  (`erkennung.js`). Cis und Des klingen gleich – die Schreibweise prüft dann nur das Auge; die Gitarre klingt eine
  Oktave tiefer, als sie geschrieben wird.
- **Die eigene Stimme lesen:** Die Töne der eigenen Stimme eines Stücks wandern der Reihe nach vorbei (aus den
  Trainer-Daten; ein geschütztes Stück mit Passwort).
- **Tonarten:** Vorzeichen am Schlüssel (in G-Dur ist jedes F ein Fis).
- **Seltene Namen:** Eis, His, Ces, Fes, Doppelkreuz, Doppel-B.
- **Klaviersystem:** zwei Zeilen, Violin- und Bassschlüssel gemischt.

## 11 Entscheidungen

Bestätigt am 2026-12-22 („umsetzen“ – alle Annahmen gelten). Der Besitzer war bei der Ausarbeitung nicht da („afk“); alle Fragen
sind darum als **Annahme (afk)** beantwortet – jede kann er weiterhin mit „E-n anders: …“ umwerfen; dann ändert sich nur, was an dieser
Annahme hängt. E-13 bis E-17 kamen aus der Zweitmeinung des Agenten `konzept-pruefer` dazu.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Namen wie geschrieben) | Muss die Antwort die Schreibweise treffen (Cis ≠ Des) oder reicht der Ton, wie im Lagentrainer („Fis / Ges“, E-3 dort)? | **Annahme (afk): wie geschrieben – Cis und Des sind zwei Antworten.** Der Besitzer trennt die Sets „mit Rauten (cis etc.)“ und „mit B (des etc.)“; Noten lesen heißt, die Note so zu benennen, wie sie dasteht. Statt eines Knopfs „Cis / Des“. |
| E-2 (Kreuz-Set und B-Set) | Enthält das Set „Kreuz“ nur Noten mit Kreuz oder Stammtöne und Noten mit Kreuz gemischt? | **Annahme (afk): nur Noten mit Kreuz** (bzw. nur mit B), wörtlich nach „noten mit rauten (cis etc.)“; das Mischen mit Stammtönen übernimmt „gemischt“ („nix, rauten, b“). Statt Stammtöne und Kreuz gemischt (mehr Aufmerksamkeit fürs Zeichen, aber die Namen lernen sich langsamer). |
| E-3 (Bereiche) | „Zuerst nur die Kernoktave und dann noch oben eine und dann nach unten eine und dann alle zusammen“: jede Oktave für sich oder aufbauend? | **Annahme (afk): aufbauend** – Kernoktave c'–c''; Kern + darüber c'–c'''; Kern + darunter c–c''; alle drei c–c''' („noch oben eine“ = eine dazu). Statt getrennter Oktaven (c''–c''' und c–c' je für sich, dann alle) – gleich gut lesbar; getrennt hätte jedes Set weniger Hilfslinien und nur neue Töne. |
| E-4 (Freischalten) | Sind alle Sets offen oder werden sie nacheinander freigeschaltet? | **Annahme (afk): freischalten** – „es gibt zuerst nur die Kernoktave“: je Vorzeichen öffnet Bronze den nächsten Bereich, die vier Vorzeichen sind von Anfang an offen; gesperrte Bereiche blass mit dem, was sie öffnet, ohne 🔒 (das steht für geschützte Stücke). **Gegen** die Entscheidung im Lagentrainer (E-5 dort: alles frei, keine gesperrten Lagen) – hier sagt der Auftrag „zuerst nur“. Statt „alles frei, die Bereiche nur als Reihenfolge von ‚Nächstes Set‘“; die Regel steht an einer Stelle und lässt sich abschalten. |
| E-5 (Schlüssel) | Nur Violinschlüssel, oder auch Bassschlüssel (Bass, E-Bass, Klavier links) und Violinschlüssel mit 8 (Gitarre)? | **Violin- und Bassschlüssel** (Bassschlüssel als Stufe 6), kein Violinschlüssel mit 8. *(Geändert am 2026-12-22 – vorher: Annahme nur Violinschlüssel, Bass und Violin mit 8 auf Wunsch; Besitzer: „Bassschlüssel ja“, Violin mit 8 nein, weil es fürs Lesen nichts ändert)* |
| E-6 (Antwortknöpfe) | Wie sehen die Antwortknöpfe aus, wenn Cis und Des verschiedene Antworten sind? | **Annahme (afk): drei Reihen** – Kreuz oben, Stammtöne in der Mitte, B unten, jede Spalte ein Stammton (3.3). Statt des Notenkreises aus dem Lagentrainer (zwölf Plätze, für 17 Namen bräuchte er Ringe) oder Klaviertasten (Cis und Des auf derselben Taste). |
| E-7 (Fehler in der Challenge) | Beendet ein Fehler die Challenge wie ein Timeout, kostet er Zeit, oder gibt es drei Leben? | **Annahme (afk): er kostet Zeit** – die Note bleibt, der Strom springt einen halben Takt vor. Der Besitzer nennt nur den Timeout als Ende; ohne Kosten lohnte Raten. Statt „Fehler = aus“ oder drei Leben. |
| E-8 (Medaillen und Ränge) | Eine Medaille je Set (16 je Schlüssel) oder je Vorzeichen eine (4), die über die Bereiche aufsteigt? Mit welchen Grenzen? Und die Challenge? | **Annahme (afk): je Set eine Medaille** – so gibt jede Lernrunde ihren Rang („bonuspunkte fürs goldabzeichen“); die Liste zeigt nur offene Sets (Leitlinie 6 des Abzeichen-Konzepts). Grenzen wie die Sterne und „Lied gesungen“ (Abzeichen E-12): Bronze 60 %, Silber 80 %, Gold 95 % und dazu Tempo ab 75 von 100. Die Challenge hat nur ihren Bestwert, wie die Blitzrunde. Statt vier Medaillen mit Rängen über die Bereiche, eigener Grenzen (80/95) oder einer Challenge-Medaille nach Tempo. |
| E-9 (Tempi mit Namen) | Wird die Challenge stufenlos schneller oder in benannten Tempi? | **Annahme (afk): benannte Tempi** nach je 10 richtigen (Adagio bis Prestissimo) mit „accel.“ beim Wechsel und „Fine.“ am Ende – „denk dir was schönes aus“, und nebenbei lernt man die Tempobezeichnungen. Statt stufenlos ohne Namen. |
| E-10 (Name und Ort) | Wie heißt der Trainer, welches Zeichen, wo steht er? | **Annahme (afk): „Notenlesetrainer“ mit 👀**, Seite `docs/lesen/`, Block in „🎯 Trainer“ nach dem Lagentrainer – passend zu Gesangs- und Lagentrainer; 📖 ist schon das Handbuch, 🎼 die Gruppe „Stücke“. Statt „Notenlesen“ oder eines Spielnamens. |
| E-11 (Stand und Karte) | Soll die Lernrunde Unsicheres öfter bringen und eine Karte „Meine Noten“ zeigen? | **Annahme (afk): ja, als Stufe 5** – wie „Mein Griffbrett“ im Lagentrainer. Fällt weg, wenn der Besitzer es nicht will; Stufe 1–4 hängen nicht davon ab. |
| E-12 (Merksätze) | Welche Merksätze stehen in der Merkhilfe? | **Annahme (afk): „Es Geht Hurtig Durch Fleiß“** (Linien E G H D F), „face“ (Zwischenräume F A C E), die Hilfslinien als Anker (Abschnitt 7) und die Namensregel mit den Ausnahmen Es, As, B. Wortlaut ändert der Besitzer mit einem Satz. |
| E-13 (Vorsprung) | Wie viel Zeit hat man in der Challenge für eine Note – genau einen Takt, oder Spielraum? | **Annahme (afk): ein Takt je Note und zwei Takte Vorsprung** – die vorderste steht höchstens zwei Takte vor der Ziellinie; ein Hänger kostet Vorsprung, aus ist es erst, wenn er aufgebraucht ist. Statt einer festen Zeit je Note (ein Takt, sonst aus). |
| E-14 (Nachtippen) | Wie geht es nach einem Fehler in der Lernrunde weiter? | **Annahme (afk): mit dem richtigen Knopf** – er leuchtet, das Nachtippen verbindet Bild und Namen. Statt von selbst nach 1,2 s (wie die Blitzrunde) oder mit „Weiter“ (wie „Benennen“ im Lagentrainer). |
| E-15 (Pause deckt zu) | Was zeigt die Pause? | **Annahme (afk): In der Challenge ist die Bahn zugedeckt**, damit niemand in Ruhe vorausliest; in der Lernrunde hält die Pause nur an. Statt einer Pause ohne Zudecken. |
| E-16 (Kreuz oder Raute) | Wie heißt ♯ auf der Seite? | **Annahme (afk): „Kreuz“**, wie im Lagentrainer und im Handbuch; „Raute“ ist das Wort des Besitzers im Gespräch. Statt „Raute“. |
| E-17 (Zeichen der Medaille) | Wie unterscheiden sich 16 Medaillen mit demselben Motiv? | **Annahme (afk): Zeichen unten rechts aus Vorzeichen und Bereich** (♯, ♭, ♯♭ oder nichts; nichts, ↑, ↓, ↕) – „♯↑“ ist Kreuz · Kern + darüber. Statt nur des Vorzeichens (dann wären in der Reihe der Startseite vier Medaillen gleich). |

Technik, von Claude entschieden (Widerspruch jederzeit): ganze Noten, jede in ihrem eigenen Takt; die Bahn überall
vier Takte lang; Abstand immer ein Takt, nachgefüllt bis alle Noten gezogen sind; zügig = viermal das Grundtempo;
„angekommen“ = Mitte der Note an der Ziellinie; Grundtempo der Lernrunde ein Takt je 4 s; Tempo-Wechsel zählt
richtig benannte Noten; ein Fehler mit weniger als einem halben Takt Restweg beendet die Challenge; die Uhr des
Zeitbonus läuft, sobald die Note die vorderste und ganz zu sehen ist; Zeitbonus nur in der Lernrunde, Schwellen
1,5 s und 4 s; bei „gemischt“ zuerst die Anteile (7/7/6), dann der Kartenstapel je Gruppe; Strom als Schrittfunktion
in `notenlesen.js`; quer zwei Spalten, hochkant während der Runde ohne Zeile der Einstellungen; Knöpfe 44 px hoch,
mindestens 40 px breit, 8 px Luft; Tasten mit dem Vorzeichen zuerst („#“, „+“, „-“), Umschalt für Kreuz, im reinen
Set der Buchstabe allein; Ziellinie und Band in den Farben der Übungsseite unter eigenen Namen; Notenzeichen aus
LilyPond über ein Werkzeug in ein eingechecktes Modul mit Test; ein Schlüssel `vk.lesen` mit Versionsnummer und dem
Inhalt aus Abschnitt 9; Freischalten liest bis Stufe 4 `vk.lesen`, danach `vk.abzeichen`; „Stand zurücksetzen“
lässt Ränge und Freigeschaltetes stehen; gesperrter Speicher hält den Stand bis zum Neuladen; eine abgebrochene Runde
zählt nicht; in Stufe 1 Rang und Fortschritt als Text, die Medaille ab Stufe 4. Startwerte (20 Noten, 4 s, 1,5 s und
4 s, die Tempi der Challenge, die Grenzen der Ränge) werden beim Ausprobieren nachgestellt; geändert werden die
Grenzen der Ränge nur auf das Wort des Besitzers.

## Umgesetzt am 2026-12-22

Alle sechs Stufen sind umgesetzt. Die wichtigsten Abweichungen von der Planung (Einzelheiten je Stufe in Abschnitt 10):

- **Stufe 6 nur mit dem Bassschlüssel** – der Violinschlüssel mit 8 für die Gitarre entfällt (E-5, geändert am 2026-12-22).
- **Die Übersicht der Sets** ist im Startbild zugeklappt statt immer offen (Stufe 4, sonst müsste man am kleinen iPhone scrollen).
- **Die Karte „Meine Noten“** bricht die Zeilen je nach freier Höhe in zwei um (Stufe 5).
- **Die Ziellinie** ist ein fester Farbton statt einer halbtransparenten Farbe (Stufe 1, Kontrast).
