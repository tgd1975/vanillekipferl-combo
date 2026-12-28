# Konzept: Abzeichen für alles Üben

Stand: 2026-12-25 · Status: **umgesetzt** (Stufe 1–2, TD-54, TD-55, 2026-12-22) · betrifft `docs/index.html` (Startseite), neue Seite `docs/abzeichen/`,
neues Modul `docs/js/abzeichen.js`, `docs/js/kurs.js`, `docs/viewer/` (Übungsseite), `docs/gesang/`, `docs/lagen/`
(Ansicht „Abzeichen“), `docs/handbuch/`, `tools/lied.py` und `tools/vorlage/` (Motiv je Stück), Skill `neues-stueck`,
`tests/`

## 1 Ziel

Abzeichen gibt es bisher nur im Lagentrainer (Stufe 4, `../erledigt/lagentrainer.md` E-7: sechs Meilensteine je
Instrument). Künftig gibt es sie für **alles, was geübt wird**: das eigene Stück auf der Übungsseite, die Sequenzen
und Lieder im Gesangstrainer und – wie bisher – die Lagen am Griffbrett. Vorbild ist das Abzeichen-Regal bei Steam:
**eine Medaille je Sache, die mit dem Können aufsteigt** (Bronze → Silber → Gold), jedes Stück mit eigenem Motiv, auf
der Startseite nur die Medaillen und der Rest beim Darüberfahren. Alle Abzeichen stehen in **einer Liste** auf einer
eigenen Seite, und jeder Trainer meldet ein neues Abzeichen dort, wo es erreicht wurde.

Wer übt, sieht danach auf einen Blick: was habe ich schon geschafft (mit Datum), was ist als Nächstes dran und wie
weit bin ich dort („Silber: bisher 72 %, gebraucht 80 %“).

Nicht Ziel: Benutzerkonten, Server, Ranglisten, Vergleich mit anderen, Tageszähler („7 Tage in Folge“), Abzeichen für
bloßes Anklicken. Die Bedingungen der Lagen-Abzeichen bleiben, wie sie sind – sie bekommen nur das neue Aussehen und
stehen zusätzlich in der gemeinsamen Liste.

## 2 Ausgangslage

Was die Seiten heute schon messen und merken (alles im `localStorage` des Geräts):

| Bereich | Schlüssel | Was drinsteht | Taugt für Abzeichen |
|---|---|---|---|
| Übungsseite, Lernpfad | `vk.kurs.<stück>.<stimme>` | je Schritt `geuebt`, `mitMikro`, `best` (Anteil getroffener Töne), `sterne` (★ ab 60 %, ★★ ab 80 %, ★★★ ab 95 %), `datum`; `n` (Zahl der Schritte), `fertig` (selbst gesetzt) | ja – Teile, ganzes Stück, Bestwert |
| Gesangstrainer, Bestwerte | `vk.gesang.punkte` | `{"sequenz:<seq>:<lage>": Punkte, "lied:<stück>:<stimme>:ganz": Punkte}`, 0–100 | ja – Sequenzen je Niveau, Lied ganz |
| Gesangstrainer, Stimmlage | `vk.gesang.stimmlage` | letzte Messung mit `datum` | ja – eine Medaille, Gold nach der ersten vollständigen Messung (E-14) |
| Gesangstrainer, Töne treffen, frei singen | – | nichts gemerkt | nein |
| Lagentrainer | `vk.lagen` → `instrumente.<i>.abzeichen` | die sechs Abzeichen je Instrument mit Datum | ja, schon da |
| Stimmgerät | `vk.stimmen` | nur die Wahl; „✓ alle n Saiten“ zeigt die Seite, gemerkt wird es nicht | ja – je Instrument Gold fürs Stimmen aller Saiten (E-15) |
| Mikro-Check, Pedal | `vk.mikro` | Einstellungen | nein – Einrichtung, kein Üben |

Zwei Eigenheiten des heutigen Stands:

- **„Geübt ohne Mikrofon“ heißt: der Schritt lief einmal bis zum Ende** (`viewer.js`, `K.eintragen(…, null, …)`) –
  ob dabei jemand gespielt hat, weiß die Seite nicht. Der Lernpfad zählt das als geschafft (`geschafft()` in
  `kurs.js`). Klavier und Schüttelei lassen sich ebenfalls mit Mikrofon bewerten (nur das Timing).
- **Die Punkte im Gesangstrainer hängen von der Genauigkeit ab** (locker 40 Cent, normal 25, streng 12), der
  Bestwert merkt sie aber nicht. Darum zählt für Abzeichen nur „normal“ und „streng“, geprüft im Moment der Kritik
  mit der aktuellen Einstellung; alte Bestwerte ohne Angabe zählen, wie sie sind (E-10).

## 3 Leitlinien

1. **Nur Meilensteine** (wie Lagentrainer E-7): ein Rang steht für etwas, das man beim Auftritt merkt – ein Stück im
   Tempo, ein Niveau Sequenzen, eine Lage am Griffbrett. Keine Abzeichen für Mengen („100 Töne“) oder Anwesenheit.
2. **Jeder Rang mit Datum, einmal erreicht bleibt er** – auch wenn der Bestwert später nicht mehr erreicht wird.
3. **Offene Ränge zeigen, was fehlt** – in Worten und Zahlen („Gold: bisher 88 %, gebraucht 95 %“).
4. **Eine Medaille je Sache, die aufsteigt** (E-4): Bronze, Silber, Gold sind Ränge derselben Medaille, nicht drei
   Medaillen. Ein höherer Rang schließt die niedrigeren ein (E-3). „Rang“ heißt nur das; „Stufe“ bleibt den Stufen der
   Umsetzung, „Niveau“ den Sequenzen (Anfänger, Fortgeschritten, Hobbychor).
5. **Je Gerät**, wie aller Stand der Seite (E-1).
6. **Nur, was man übt, zählt mit:** Stimmen, Lieder und Instrumente, die noch nie geöffnet wurden, erscheinen nicht
   als offene Medaillen – sonst stünde da „3 von 60“ für eine Familie, in der jede Person eine Stimme übt. Die Zahl
   „n von m“ wächst darum, sobald man etwas Neues öffnet; das sagt das Handbuch.

## 4 Katalog

Jede Medaille hat eine Kennung, ein Motiv (5.1) und bis zu drei Ränge. Eine Medaille ohne erreichten Rang ist
**offen**.

### 4.1 Stücke (Übungsseite, je Stück und Stimme)

Zwei Medaillen je Stimme, die man auf der Übungsseite geöffnet hat: „im Tempo“ (Kennung `stueck.<stück>.<stimme>`,
die ältere) und – seit 2026-12-25 – „langsam“ (Kennung `langsam.<stück>.<stimme>`, unten). Für „im Tempo“ gilt: **ohne
Mikrofon zählt nur Bronze** (E-2): ein Teil „im Tempo“, der ohne Mikrofon bis zum Ende lief, gilt für „Alle Teile“;
Silber und Gold brauchen eine Aufnahme. **Ein höherer Rang schließt die niedrigeren ein** (E-3): wer Silber erreicht,
bekommt Bronze im selben Augenblick mit.

| Rang | Name des Rangs | Wann | Fortschritt bis dahin |
|---|---|---|---|
| Bronze | Alle Teile | jeder Teil „im Tempo“ des Lernpfads geschafft | „4 von 6 Teilen im Tempo“ |
| Silber | Ganzes Stück | „Das ganze Stück – im Tempo“ mit Mikrofon auf mindestens ★★ (80 %) | „bisher 72 %, gebraucht 80 %“; ohne Aufnahme: „braucht eine Aufnahme mit Mikrofon“ |
| Gold | Auftrittsreif | „Das ganze Stück – im Tempo“ mit Mikrofon auf ★★★ (95 %) | „bisher 88 %, gebraucht 95 %“ |

Titel einer Medaille: Stimme und Stück („Sopran · Stille Nacht“), dazu der Name des Rangs („Silber · Ganzes
Stück“). Stimmen mit gleichem Kacheltitel unterscheidet der Untertitel der Kachel („Ukulele · hohes g“, „Ukulele ·
low G“).

**Die Medaille „langsam“** (2026-12-25, Wunsch des Besitzers: „es sollte schon auch für langsam eine medaillie geben -
nicht nur für im tempo“): eine **eigene** Medaille neben der bisherigen, keine neuen Ränge an ihr. Kennung
`langsam.<stück>.<stimme>` (drei Teile, wie `lied.…`), Titel „Sopran · Stille Nacht · langsam“, unter der Medaille
„Sopran · langsam“, Motiv des Stücks, Zeichen 🐢, Link auf die Übungsseite. Sie erscheint wie die andere für jede
geöffnete Stimme und steht direkt **vor** ihr (Reihenfolge des Lernpfads). Ränge, höher schließt niedriger ein:

| Rang | Name des Rangs | Wann | Fortschritt bis dahin |
|---|---|---|---|
| Bronze | Alle Teile | jeder Teil „langsam“ geschafft (auch „geübt“ ohne Mikrofon) | „4 von 6 Teilen langsam“ |
| Silber | Ganzes Stück | „Das ganze Stück – langsam“ mit Mikrofon auf mindestens ★★ (80 %) | „bisher 72 %, gebraucht 80 %“; ohne Aufnahme: „braucht eine Aufnahme mit Mikrofon („Das ganze Stück – langsam“)“ |
| Gold | Sitzt sicher | „Das ganze Stück – langsam“ mit Mikrofon auf ★★★ (95 %) | „bisher 88 %, gebraucht 95 %“ |

„Auftrittsreif“ bleibt dem Tempo vorbehalten. Die beiden Medaillen sind unabhängig voneinander: ein Rang im Tempo gibt
keinen Rang langsam und umgekehrt. Für „Zweite Stimme“ zählt weiter nur „im Tempo“. Ränge aus dem vorhandenen Stand
werden nachgetragen wie die übrigen (7.3), die Übungsseite meldet sie wie die anderen („🏅 Sopran · Stille Nacht ·
langsam ist jetzt Silber: Ganzes Stück“).

**Lagenstücke** (alle Stimmen `lage<n>`, seit 2026-12-28 mit einem Lernpfad über alle Lagen, `trainer.md`): je Stück **eine**
Medaille im Tempo (`stueck.<stück>.lagen`) und **eine** langsam (`langsam.<stück>.lagen`) statt vier je Tempo; die Lagen zählen
wie Teile. Bronze „Alle Lagen“: alle vier geschafft; Silber „Jede Lage sitzt“: jede mit Mikrofon mindestens 80 %; Gold
„Auftrittsreif“ bzw. „Sitzt sicher“: jede mindestens 95 %. Der Fortschritt nennt die Zahl der Lagen. Ein Rang, den alle vier
früheren Medaillen je Lage schon hatten, behält den jüngsten ihrer Zeitpunkte; die früheren bleiben im Stand, werden aber
nicht mehr gezeigt.

Dazu je Stück eine Medaille über die Stimmen hinweg (E-9):

| Kennung | Titel | Wann |
|---|---|---|
| `stueck.<stück>.zweite` | Zweite Stimme | ein Rang, Silber: in einem Stück zwei Stimmen **verschiedener Art** (Gesang, Saiten, Klavier, Schüttelei; `kind` in `index.json`) auf Silber – wer singt *und* spielt; Alt 1 + Alt 2 oder beide Ukulelen zählen nicht |

### 4.2 Gesang (Gesangstrainer)

| Kennung | Titel | Bronze | Silber | Gold | Fortschritt |
|---|---|---|---|---|---|
| `gesang.sequenzen` | Sequenzen | die drei Anfänger-Sequenzen | die vier Fortgeschrittenen-Sequenzen | die vier Hobbychor-Sequenzen | „Silber: 1 von 4 Sequenzen“ |
| `lied.<stück>.<stimme>` | Lied gesungen · Sopran · Stille Nacht | ganzes Lied ab 60 Punkten | ab 80 | ab 95 (E-12) | „Silber: bisher 64 Punkte, gebraucht 80“ |

Eine Sequenz zählt, wenn sie einmal mit mindestens 80 Punkten gesungen wurde (E-12), in irgendeiner Lage, mit der
Genauigkeit „normal“ oder „streng“ (E-10). Bei
den Sequenzen ist jeder Rang eine andere Übung: Silber setzt Bronze nicht voraus, die Medaille zeigt den höchsten
erreichten Rang.

Dazu eine Medaille **„Stimmlage“** (`gesang.stimmlage`, E-14): nur ein Rang, **Gold**, sobald die Messung „Welche
Stimmlage habe ich?“ einmal vollständig durchgelaufen ist (Sprechlage, tiefster und höchster Ton, Ergebnis mit
Vorschlag – das, was `vk.gesang.stimmlage` speichert). Offen sagt sie „Miss einmal deine Stimmlage (etwa 3 Minuten)“
mit Link auf `gesang/?uebung=stimmlage`. Eine schon gespeicherte Messung gibt sie nachträglich, mit dem Datum dieser
Messung.

„Lied gesungen“ gilt je Stück und Gesangsstimme und erscheint nur für Lieder, die man im Gesangstrainer schon
gesungen hat. Es steht in der Liste beim Stück, nicht bei „Gesang“ (6.2).

### 4.3 Lagentrainer (Bedingungen unverändert)

Die sechs Abzeichen je Instrument aus `../erledigt/lagentrainer.md` (E-4, E-7) bleiben mit Bedingung und Speicher.
In der gemeinsamen Liste werden sie zu drei Medaillen je Instrument (E-11):

| Medaille | Bronze | Silber | Gold |
|---|---|---|---|
| Griffbrett · Stammtöne | 0. Lage sitzt · Stammtöne | Vier Lagen · Stammtöne | – |
| Griffbrett · alle zwölf | 0. Lage sitzt · alle zwölf | Vier Lagen · alle zwölf | Ganzes Griffbrett |
| Mit Vorzeichen | – | eine Lage mit allen zwölf Tönen auf ★★★ | – |

Der Rang trägt das Datum des Lagen-Abzeichens, das ihn gibt. In der Liste erscheinen nur Instrumente, für die es einen
Stand gibt. „Stand zurücksetzen“ im Lagentrainer löscht dessen Abzeichen wie bisher – die Zahl in der Liste fällt
dann; das sagt das Handbuch.

### 4.3a Stimmgerät

Je Instrument des Stimmgeräts eine Medaille **„Gestimmt“** (`stimmen.<instrument>`, E-15), nur ein Rang, **Gold**:
sobald alle Saiten einmal grün waren – der Augenblick, in dem das Stimmgerät „✓ alle n Saiten“ zeigt (`gestimmtText`,
±6 Cent gehalten, `STIMM_TOL`, `STIMM_HALTEN` in `stimmgeraet.js`). Das gilt auf der Seite `stimmen/` und im Dialog
„🎚 Stimmen“ der Übungsseite. Instrumente wie die Kacheln des Stimmgeräts: Gitarre, Ukulele hohes g, Ukulele low G,
E-Bass – jedes erscheint erst, wenn es einmal im Stimmgerät gewählt war (Leitlinie 6). Offen sagt die Sprechblase
„Stimme einmal alle Saiten“ mit Link auf `stimmen/?instrument=…`. Nachträglich gibt es nichts (gemerkt wurde bisher
nichts).

### 4.4 Bewusst ohne Abzeichen

- **Töne treffen, frei singen:** keine Bewertung, nichts gemerkt; ein Abzeichen wäre ein Mengenzähler.
- **Mikro-Check, Pedal, Kammerton:** Einrichtung, kein Üben (E-14). Ausnahmen sind die Stimmlage (4.2) und das
  Stimmgerät (4.3a).
- **„fertig“ in der Kopfleiste der Übungsseite:** setzt man selbst; ein Abzeichen dafür wäre ein Abzeichen fürs
  Anklicken.
- **Tageszähler, Ranglisten** (wie Lagentrainer E-8).
- **Programm des Jahres** (alle Stücke eines Jahres): gestrichen (E-8).

### 4.5 Anzahl

Für eine Person, die in Stille Nacht Sopran singt, im Canon Gitarre 1 spielt, den Gesangstrainer und den Lagentrainer
mit der Gitarre benutzt: 4 (Stücke: je Stimme „langsam“ und „im Tempo“) + 1 (Sequenzen) + 1 (Stimmlage) +
1 (Lied gesungen) + 3 (Lagen) = **10 Medaillen** mit zusammen bis zu 25 Rängen. Wer mehr öffnet, sieht mehr – aber nie Medaillen für Stimmen, die man nicht übt.

## 5 Aussehen

### 5.1 Die Medaille

Jede Medaille ist **rund, 44 px** (Tippfläche wie überall, mindestens 8 px Abstand): in der Mitte das **Motiv**, unten
rechts am Ring ein kleines **Zeichen** (etwa 18 px), außen der **Ring in der Farbe des Rangs**.

| Teil | Mit Rang | Offen | Neu (Rang seit dem letzten Blick in die Liste) |
|---|---|---|---|
| Motiv und Zeichen | farbig | grau und blass (Graustufen, halbe Deckkraft) | farbig |
| Ring | 4 px in der Farbe des Rangs, die Scheibe leicht getönt | 2 px gestrichelt, Linienfarbe | wie mit Rang, dazu Akzent-Umriss wie heute `.abz.frisch` und ein kleines „neu“ |

Motiv und Zeichen (E-5: Emoji, kein gezeichnetes Bild):

| Medaille | Motiv (Mitte) | Zeichen (unten rechts) |
|---|---|---|
| Stück und Stimme, im Tempo | das Motiv des Stücks (`abzeichen` in `lied.toml`, 5.3) | die Stimme aus ihrer Kachel (`tile.icon`: 🎤 🎸 🪕 🎹 🥚) |
| Stück und Stimme, langsam | das Motiv des Stücks | 🐢 |
| Lied gesungen | das Motiv des Stücks | 🎶 |
| Zweite Stimme | das Motiv des Stücks | „2“ |
| Sequenzen | 🎼 | – |
| Stimmlage | 📏 (wie die Karte auf der Startseite) | – |
| Gestimmt | 🎚 | das Instrument (🎸, 🪕; bei der Ukulele „g“ bzw. „G“ daneben) |
| Lagentrainer | 🎸 bzw. 🪕 (Instrument) | „7“ (Stammtöne), „12“ (alle zwölf), ♯ (Mit Vorzeichen) |

Der Rang steht **nicht nur in der Farbe**: Bronze, Silber, Gold heißen für Vorleser so, und im Ring steht oben ein
kleiner Punkt, zwei oder drei (kein Stern – Sterne sind schon die Bewertung einer Runde).

Farben, gemessen gegen `--card` (weiß) und `--bg` (`#fbf7ef`) bzw. den dunklen Grund (`#15110d`), alle über 3:1 wie
für Symbole in `../erledigt/kontrast.md` verlangt (gleicher Farbton, im hellen Schema dunkler, kontrast.md E-3):

| Rang | hell | Kontrast hell | dunkel | Kontrast dunkel |
|---|---|---|---|---|
| Bronze | `#b0703a` | 4,0 / 3,8 | `#d08a4e` | 6,6 |
| Silber | `#6f7b88` | 4,3 / 4,0 | `#b6c0cb` | 10,2 |
| Gold | `#94741a` | 4,4 / 4,1 | `#e6c24a` | 10,9 |

Bronze liegt nahe am Kipferl-Braun der Seite; das stört nicht, weil der Ring immer um ein Motiv steht. Die grauen
offenen Medaillen und die Emoji in Graustufen (besonders 🪕 und 🥚) sind in beiden Schemata anzusehen.

### 5.2 Sprechblase

Darüberfahren mit der Maus, Antippen am Handy oder der Fokus mit der Tastatur zeigt eine kleine **Sprechblase** an
der Medaille (E-6): Titel, erreichter Rang mit Datum, und was zum nächsten Rang fehlt –

> **Sopran · Stille Nacht** · Silber „Ganzes Stück“ seit 21.12.2026 · Gold: bisher 88 %, gebraucht 95 %

Am Handy schließt ein zweites Tippen oder ein Tippen daneben sie; es ist immer nur eine offen. Kein `title`-Tooltip
(der geht am Handy nicht und ist für Vorleser zu knapp); die Medaille ist ein Knopf mit `aria-describedby` auf die
Blase. Das Datum steht als Zahl wie im Lagentrainer („21.12.2026“, `datumText`), damit kein Monatsname falsch
abgekürzt wird.

### 5.3 Motiv je Stück

Jedes Stück trägt in `lied.toml` ein Feld `abzeichen` mit einem Emoji, das `tools/lied.py` nach
`docs/songs/index.json` übernimmt. Der Skill `neues-stueck` fragt es beim Anlegen im Formular zur Besetzung ab (mit
einem Vorschlag aus Titel und Stimmung des Stücks), die Vorlage `tools/vorlage/lied.toml` hat das Feld, und
`lied.py --pruefen` verlangt es. Für die vorhandenen Stücke schlägt die Umsetzung vor: Stille Nacht ⭐, Canon in D 🔁
(der Kanon kehrt immer wieder) – der Besitzer kann sie ändern. Zwei Stücke desselben Jahres dürfen nicht dasselbe
Motiv haben (`--pruefen`).

## 6 Wo die Abzeichen zu sehen sind

### 6.1 Startseite

Die Startseite ist gegliedert (auf `main` seit 960bcc4): Titel → „Weiter üben“ → Inhaltsangabe (`nav.inhalt`, drei
Kästchen mit Beschriftung `span.inh-titel` und Einträgen als Links in `span.inh-liste`) → die Gruppen „🎼 Stücke“
(`#stuecke`, Kipferl-Braun), „🎯 Trainer“ (`#trainer`: Gesangstrainer, Lagentrainer; Nachtblau `--gr-trainer`) und
„🔧 Werkzeuge“ (`#werkzeuge`: Stimmgerät, „Stimmlage messen“; Pflaume `--gr-werkzeug`). `tools/layout-pruefen.cjs`
misst, dass „weiter üben“ im ersten Bild steht.

Zwischen „Weiter üben“ und der Inhaltsangabe steht **eine Reihe Medaillen ohne Text** (E-7), rund 60 px hoch:
„🏅“, die Medaillen mit Rang, die zuletzt gestiegene links, so viele wie in eine Zeile passen, dahinter „alle ›“ zur
Seite „Abzeichen“. Jede Medaille hat ihre Sprechblase (5.2). Die Reihe bleibt versteckt, bis der erste Rang erreicht
ist (wie „Weiter üben“). Dazu ein Eintrag **„🏅 Abzeichen“ im Kästchen „Trainer“** der Inhaltsangabe, ebenso
versteckt. Kein Knopf in der Kopfleiste (dort ist am Handy kein Platz, `../erledigt/layout.md` 4.1).

```
[ Weiter üben: Sopran · Stille Nacht · Schritt 7 von 15   (weiter üben) ]
🏅 (⭐🎤)(⭐🎸)(🔁🎸)(🎼)(🎸7)(🎸12)  alle ›
       └─ Sprechblase: „Sopran · Stille Nacht · Silber ‚Ganzes Stück‘ seit 21.12.2026 · Gold: bisher 88 %“
┌ 🎼 Stücke ┐ ┌ 🎯 Trainer ┐ ┌ 🔧 Werkzeuge ┐
```

### 6.2 Seite „Abzeichen“ (`docs/abzeichen/`)

Kopfleiste wie alle Seiten („Abzeichen“, „?“ → Handbuch-Kapitel, Hell/Dunkel). Darunter in dieser Reihenfolge, je
Gruppe eine Überschrift mit „n von m“ (Medaillen mit Rang von allen gezeigten):

1. **Die Stücke des aktuellen Jahres**: je Stück ein Block (Reihenfolge wie auf der
   Startseite) mit den Medaillen der geübten Stimmen, „Lied gesungen“ und „Zweite Stimme“.
2. **Gesang**: die Medaillen „Sequenzen“ und „Stimmlage“.
3. **Lagentrainer**, je Instrument mit Stand eine Zeile mit seinen drei Medaillen.
3a. **Stimmgerät**: die Medaillen „Gestimmt“ der Instrumente, die man im Stimmgerät gewählt hat.
4. **Frühere Jahre**, eingeklappt: die Stücke früherer Jahre (wie `../erledigt/neues-stueck.md` E-1 auf der
   Startseite).

Die Medaillen stehen als Raster; **unter jeder** steht sichtbar der erreichte Rang mit Datum oder, wenn offen, der
Fortschritt zum nächsten (E-6) – „Silber 21.12.“, „Bronze: 4 von 6“ –, die Sprechblase (5.2) bringt die Einzelheiten.

```
Stille Nacht                                    2 von 3
  (⭐🎤)            (⭐🎸)            (⭐🎶)
  Sopran          Gitarre          Lied · Sopran
  Silber 21.12.   Bronze: 4 von 6  Silber 22.12.
```

Gruppen ohne jeden Stand erscheinen nicht; ganz unten ein Satz: „Weitere Abzeichen erscheinen, sobald du eine Stimme,
ein Lied oder ein Instrument übst.“ Jede Gruppe verlinkt dorthin, wo man sie übt (Stimme → Übungsseite mit dieser
Stimme, Gesang → Gesangstrainer „Sequenz“, Lagentrainer → `lagen/?instrument=…`).

Am Handy hochkant darf die Seite scrollen (sie ist eine Liste, keine Übungsfläche).

### 6.3 In den Trainern, beim Erreichen

| Trainer | Wann geprüft | Wo gemeldet |
|---|---|---|
| Übungsseite | nach jeder bewerteten Aufnahme und nach einem Durchgang ohne Mikrofon (der zählt nur für Bronze, E-2) | in der Schrittzeile (`schrittHinweis`) und, nach einer Aufnahme, in der Zusammenfassung: „🏅 Sopran · Stille Nacht ist jetzt Silber: Ganzes Stück“ |
| Gesangstrainer | nach jeder Sequenz und jedem Lied mit Punkten | in der Manöverkritik unter den Punkten, ebenso |
| Stimmgerät | wenn „✓ alle n Saiten“ erscheint | darunter „🏅 Neues Abzeichen: Gestimmt – Gold“ |
| Lagentrainer | wie heute (nach jeder Antwort, am Rundenende) | wie heute am Rundenende („🏅 Neues Abzeichen: …“) |

Ein Link zur Liste steht nur, wo nichts läuft: auf der Übungsseite nach dem Ende der Aufnahme, im Lagentrainer in der
Ansicht „🏅 Abzeichen“ nur außerhalb einer Runde (die Ansicht selbst bleibt, E-13, und bekommt die Medaillen aus 5.1 als drei Lagen-Medaillen mit Sprechblase).

### 6.4 Handbuch

Neues Kapitel `handbuch/abzeichen.html` mit dem ganzen Katalog (Abschnitt 4 in Worten), wie „geschafft“ zählt, dass
Abzeichen je Gerät gelten, dass „n von m“ mit jeder neuen Stimme wächst und dass „Stand zurücksetzen“ im Lagentrainer
dessen Abzeichen löscht. Das Kapitel „Lagen“ verweist für die Liste dorthin; der neue Schlüssel `vk.abzeichen` kommt
in die Liste dessen, was die Seite merkt („Impressum und Datenschutz“), und in „Einstellungen“.

## 7 Technik

### 7.1 Ein Modul

`docs/js/abzeichen.js`, ohne Browser testbar: der Katalog (Abschnitt 4), je Bereich eine Funktion, die aus dem Stand
den Rang jeder Medaille und den Fortschritt zum nächsten rechnet, und das Lesen und Schreiben von `vk.abzeichen`. Die
Sprechblase als kleines gemeinsames Stück, das Startseite, Liste und Lagentrainer benutzen.

Die Bedingungen des Lagentrainers bleiben in `griffbrett.js` (`ABZEICHEN`, `abzeichenLage`, `pruefeAbzeichen`). Die
Seite „Abzeichen“ **schreibt nichts in `vk.lagen`**: Das Datum trägt weiter der Lagentrainer ein. Ein Lagen-Rang, den
der Stand schon hergibt, der aber noch kein Datum hat, zeigt die Liste mit „Datum folgt beim nächsten Lagentraining“.
Die Stimmung für `abzeichenLage` kommt aus `vk.lagen` (`uke` bei der Ukulele).

### 7.2 Speicher

Neuer Schlüssel `vk.abzeichen`:

```
{ v: 1,
  erreicht: { "stueck.stille-nacht.sopran": { "bronze": "2026-12-21T18:03:12", "silber": "2026-12-21T18:03:12" },
              "gesang.sequenzen": { "bronze": "2026-12-20T17:40:05" }, … },
  gesehen: "2026-12-22T18:03:00" }
```

- `erreicht` hält je Medaille die Ränge mit **Datum und Uhrzeit** – alle außer denen des Lagentrainers (die bleiben in
  `vk.lagen`). Die Uhrzeit ordnet die Reihe auf der Startseite auch am selben Tag und macht „neu“ (5.1) zu einem
  Vergleich mit `gesehen`. Nachträglich vergebene Ränge (7.3) bekommen denselben Zeitpunkt; ihre Reihenfolge ist die
  des Katalogs.
- Fortschritt wird **nicht** gespeichert, sondern bei jedem Öffnen aus `vk.kurs.*` und `vk.gesang.punkte` gerechnet –
  eine Kopie könnte veralten (etwa wenn `TEILE_STAND` die Teile neu schneidet).
- Einzig die **Zahl der Teile** einer Stimme kennt nur die Übungsseite (sie hängt an den Notendaten; `n` ist
  3 + 2 × (Teile + Gruppen) und nicht eindeutig umkehrbar; seit 2026-12-26 ist `nTeile` 0, wenn ein einziger Teil das
  ganze Stück wäre und darum entfällt – dann zählt „Das ganze Stück“ als der eine Teil, und `n` ist 3). Die Übungsseite legt sie darum als `nTeile` neben `n` in
  `vk.kurs.<stück>.<stimme>` ab (`merkeAnzahl`). So braucht die Seite „Abzeichen“ keine Notendaten und kein Passwort;
  Titel, Stimmen und Motive stehen im öffentlichen `index.json`.
- Abweichung der Umsetzung (Stufe 1): `vk.abzeichen` führt zwei weitere Felder. `sequenzen` ({Sequenz: Zeitpunkt})
  merkt die Sequenzen, die mit „normal“ oder „streng“ mindestens 80 Punkte hatten – E-10 lässt sich aus den Bestwerten
  (die auch „locker“ enthalten) nicht zurückrechnen; `null` heißt: die alten Bestwerte sind noch nicht übernommen,
  sie werden einmal übernommen und zählen, wie sie sind. `stimmen` ({Instrument: erste Wahl}) merkt, welche
  Instrumente im Stimmgerät gewählt waren (Leitlinie 6, E-15). Beides sind Ereignisse, kein Fortschritt.
- Kaputter oder gesperrter Speicher wird still ersetzt, wie bei allen anderen Schlüsseln.

### 7.3 Nachträglich

Wer schon geübt hat, bekommt die Ränge, die sein Stand hergibt, mit dem Zeitpunkt des Erkennens (wie im Lagentrainer
„mit dem Datum von heute“): Sequenzen, „Lied gesungen“, Silber und Gold der Stücke beim nächsten Öffnen der Seite
„Abzeichen“, der Startseite, des Gesangstrainers oder der Übungsseite (aus `vk.gesang.punkte` und `vk.kurs.*`);
Bronze der Stücke erst, wenn die Übungsseite `nTeile` einmal eingetragen hat – bis dahin sagt die Sprechblase
„Teile: Übungsseite einmal öffnen“.

### 7.4 Zurücksetzen

Kein eigener Knopf: Ränge bleiben (Leitlinie 2). Der Lagentrainer löscht seine wie bisher mit dem Stand. Wer ganz
von vorn will, löscht die Website-Daten im Browser (steht im Handbuch).

### 7.5 Prüfung

- Tests für jeden Rang und jeden Fortschrittstext (auch mit leerem, kaputtem und altem Stand, mit `TEILE_STAND` alt
  und neu), für „höher schließt niedriger ein“, für das Nachträgliche und dafür, dass ein Rang nicht verschwindet;
  `lied.py --pruefen` mit fehlendem und doppeltem Motiv.
- Die Seite „Abzeichen“ und die Startseite in hell und dunkel, am kleinen iPhone (375×667) und am Rechner, die
  Sprechblase mit Maus, Finger und Tastatur; Kontrast der drei Ringfarben und der grauen offenen Medaille;
  Layout-Prüfung der Startseite mit sichtbarer Medaillen-Reihe („weiter üben im Bild“).

## 8 Offene Fragen

Keine mehr – alle Fragen (F-1 bis F-15; F-1 bis F-8 aus dem Entwurf, F-9 bis F-12 aus der Zweitmeinung des Agenten
`konzept-pruefer`, F-13 bis F-15 aus dem Wunsch „wie bei Steam“) sind in Abschnitt 10 entschieden (E-1 bis E-14).
Grenzwerte (80 Punkte, 60/80/95, ★★ und ★★★) sind Startwerte und werden nur auf das Wort des Besitzers geändert.

## 9 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Liste, Gesang, Lagen) | `abzeichen.js` mit Katalog und Speicher; Medaille und Sprechblase; Seite `docs/abzeichen/` mit den Gruppen Gesang und Lagentrainer; Prüfen und Melden im Gesangstrainer nach jeder Sequenz (damit das Datum das des Erreichens ist); Medaille auch in der Lagentrainer-Ansicht; Medaillen-Reihe auf der Startseite mit Eintrag in der Inhaltsangabe; Handbuch-Kapitel | Tests grün; Seite und Startseite in hell und dunkel, am kleinen iPhone und am Rechner angesehen, Sprechblase mit Maus, Finger und Tastatur; ein vorhandener Lagen- und Gesangsstand zeigt seine Ränge; eine Sequenz über 80 Punkte auf dem Handy gibt die Meldung |
| Stufe 2 (Stücke) | Motiv je Stück (`lied.toml`, `lied.py`, Vorlage, Skill `neues-stueck`); `nTeile` im Lernpfad; Medaillen je Stimme, „Lied gesungen“, „Zweite Stimme“; Meldung auf der Übungsseite | Tests für die Stück-Ränge und das Motiv; eine Aufnahme „Ganzes Stück im Tempo“ auf dem Handy gibt die Meldung und erscheint in Liste und Startseite |

## Umgesetzt am 2026-12-22

Stufe 1 (Liste, Gesang, Lagen; dazu E-14 Stimmlage und E-15 Stimmgerät) und Stufe 2 (Stücke) sind auf `main` und
online. Abweichungen von der Planung:

- `vk.abzeichen` führt neben `erreicht` und `gesehen` drei Felder mit Ereignissen (kein Fortschritt): `sequenzen` und
  `lieder` (was mit Genauigkeit „normal“ oder „streng“ die Grenze erreichte – E-10 lässt sich aus den Bestwerten nicht
  zurückrechnen; `null` = alte Bestwerte noch nicht übernommen, sie werden einmal übernommen und zählen, wie sie sind)
  und `stimmen` (welche Instrumente im Stimmgerät gewählt waren, Leitlinie 6).
- „neu“ zählt bei den Lagen-Rängen nach Tag, weil `vk.lagen` nur das Datum kennt.
- Die Sprechblase ist je Medaille ein eigenes Element; der Link darin steht nur bei offenen Medaillen und fehlt in
  der Lagentrainer-Ansicht. Dort tragen die Medaillen am kleinen iPhone nur den Namen, „alle Abzeichen ›“ sitzt in der
  Kopfzeile.
- Die Meldung im Stimmgerät bleibt stehen, bis das Instrument gewechselt wird (`meldungBehalten`); ebenso auf der
  Übungsseite bis zum nächsten Schritt oder Lauf. Am Handy steht sie dort in einer eigenen Zeile.
- Das Stück heißt in Titeln mit seinem Kurztitel; die Jahreszahl kommt nur dazu, wenn derselbe Kurztitel in zwei
  Jahren vorkommt. Die Gruppe heißt „Stücke <Jahr>“.
- Ein geschütztes Stück, dessen Eintrag in `docs/songs/index.json` noch kein Motiv hat, zeigt 🎵; die Pflicht gilt für
  `lied.toml`.
- „Zweite Stimme“ erscheint, sobald Stimmen zweier Arten geöffnet sind; „Lied gesungen“, sobald es einen Bestwert für
  das Lied gibt.
- Der Skill `neues-stueck` fragt das Motiv in der dritten Runde des Besetzungsformulars.

### Ergänzung am 2026-12-25: die Medaille „langsam“

Seit „zuerst alles langsam“ (`trainer.md`, 4.5) ging leer aus, wer das ganze Stück langsam geschafft hatte. Dazu
gekommen ist je Stück und Stimme die Medaille `langsam.<stück>.<stimme>` (4.1); die Medaille „im Tempo“ mit Kennung,
Bedingungen und gespeicherten Rängen ist unverändert. Folge für das Aussehen: Bei „langsam“ steht 🐢 statt der Stimme
unten rechts – in der Reihe der Startseite, die keinen Text hat, nennt die Stimme dort nur die Sprechblase.

## 10 Entscheidungen

Entschieden am 2026-12-22 (Formular im Chat, Runden 1 bis 4; E-14 und E-15 auf das Wort des Besitzers während der
Umsetzung). Offen ist nichts mehr.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (je Gerät) | Die Seite kennt keine Personen; reicht „je Gerät“ oder braucht es eine Wahl „Wer übt?“ (F-1)? | **Je Gerät**, wie aller andere Stand der Seite – statt einer Personenwahl, die jeden Speicher beträfe. |
| E-2 (ohne Mikrofon) | „Geübt ohne Mikrofon“ heißt nur, der Schritt lief bis zum Ende. Was zählt davon (F-2)? | **Nur Bronze** („Alle Teile“); Silber und Gold brauchen eine Aufnahme mit Mikrofon – statt Bronze und Silber wie im Lernpfad oder gar keiner. |
| E-3 (Leiter) | Silber geht auch ohne Bronze. Wie hängen die Ränge zusammen (F-10)? | **Höher schließt niedriger ein**: wer Silber erreicht, bekommt Bronze mit, wer Gold erreicht, beide – statt „jede Medaille für sich“ oder „Silber erst nach Bronze“. |
| E-4 (eine Medaille, die aufsteigt) | Wie bei Steam ein Abzeichen je Stück und Stimme, das mit dem Rang aufsteigt, statt drei Medaillen nebeneinander; ebenso Sequenzen und Lagen (F-15)? | **Eine Medaille, die aufsteigt** (Bronze → Silber → Gold) – statt drei nebeneinander. Aus dem Wunsch des Besitzers „so wie bei Steam“. |
| E-5 (Motiv je Stück) | Eigene Abzeichen je Stück – der Besitzer: „dann bräuchten wir vielleicht viele individuelle Abzeichen … das könnten wir in den ‚neues Stück‘-Agenten einbauen“. Woraus besteht das Motiv (F-14, mit F-3)? | **Ein Emoji je Stück** in `lied.toml`, beim Anlegen vom Skill `neues-stueck` erfragt; die Stimme klein unten rechts am Ring – statt eines gezeichneten SVG je Stück oder keines Motivs. Damit ist auch F-3 entschieden: Emoji, keine eigenen Zeichnungen. |
| E-6 (Sprechblase und Liste) | Startseite nur Medaillen; auf der Seite „Abzeichen“ auch nur Medaillen mit Sprechblase, oder Datum und Fortschritt sichtbar (F-13)? | **In der Liste unter jeder Medaille Rang mit Datum bzw. Fortschritt sichtbar**, Einzelheiten in der Sprechblase – statt nur Medaillen. |
| E-7 (Startseite) | Wie zeigt die Startseite die Abzeichen (F-7)? Der Besitzer: „so wie bei Steam … nur die Abzeichen mit Mouse-over-Effekt“. | **Eine Reihe Medaillen ohne Text zwischen „Weiter üben“ und Inhaltsangabe**, Sprechblase bei Maus, Antippen und Tastatur, „alle ›“ zur Liste, versteckt bis zum ersten Rang, Eintrag „🏅 Abzeichen“ unter „Trainer“ in der Inhaltsangabe – statt einer Textzeile oder einer Karte mit den drei neuesten. |
| E-8 (kein Programm) | „Programm 2026“: welche Stücke zählen – wer nur singt, kann im Canon nichts üben (F-5)? | **Gestrichen** – kein Abzeichen für das Programm eines Jahres; statt „die geöffneten Stücke“ oder „alle Stücke des Jahres“. |
| E-9 (Zweite Stimme) | Zählen für „Zweite Stimme“ auch Alt 1 + Alt 2 oder beide Ukulelen (F-9)? | **Nur Stimmen verschiedener Art** (Gesang, Saiten, Klavier, Schüttelei), ein Rang (Silber) – statt jeder zweiten Stimme oder Streichen. |
| E-10 (Genauigkeit) | Zählt ein Durchgang mit Genauigkeit „locker“ für die Gesangs-Abzeichen (F-11)? | **Nur „normal“ und „streng“**, geprüft im Moment der Kritik; alte Bestwerte ohne Angabe zählen, wie sie sind – statt auch „locker“. |
| E-11 (Lagen als Medaillen) | Die sechs Lagen-Abzeichen als drei aufsteigende Medaillen je Instrument (F-12)? | **Ja**: „Stammtöne“ (Bronze 0. Lage, Silber Vier Lagen), „alle zwölf“ (dasselbe, Gold Ganzes Griffbrett), „Mit Vorzeichen“ (nur Silber) – statt „Mit Vorzeichen“ als Gold. |
| E-12 (Grenzen Gesang) | Sequenz ab 80 Punkten; „Lied gesungen“ aufsteigend Bronze 60, Silber 80, Gold 95 (F-6)? | **Ja, so** – dieselben Grenzen wie die Sterne der Übungsseite, als Startwerte; statt „Lied gesungen“ mit nur einem Rang. |
| E-13 (Lagen-Ansicht) | Die Ansicht „🏅 Abzeichen“ im Lagentrainer behalten oder durch einen Link auf die gemeinsame Seite ersetzen (F-8)? | **Behalten**, mit den neuen Medaillen und der Sprechblase; „alle Abzeichen“ nur außerhalb einer Runde – statt sie durch den Link zu ersetzen. |
| E-14 (erste Schritte) | Abzeichen fürs Einrichten – Mikro-Check, Stimmlage gemessen, erste Aufnahme (F-4)? | **Nur die Stimmlage:** „Stimmlage gibt’s nach erstem vollen Ausführen ein goldenes Abzeichen“ – eine Medaille, ein Rang Gold; Mikro-Check und erste Aufnahme bleiben ohne. *(Geändert am 2026-12-22 – vorher: Nein, keine Abzeichen fürs Einrichten; Wort des Besitzers nach Beginn der Umsetzung.)* |
| E-15 (Stimmgerät) | – (Wunsch des Besitzers während der Umsetzung) | **„Auch fürs erfolgreiche Stimmen eines Instruments gibt’s je ein goldenes“** – je Instrument des Stimmgeräts eine Medaille „Gestimmt“, ein Rang Gold, sobald alle Saiten einmal grün waren (4.3a). |
