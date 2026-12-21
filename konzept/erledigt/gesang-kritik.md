# Konzept: Gesangstrainer – Punkte und Manöverkritik

Stand: 2026-12-21 · Status: **umgesetzt** (TD-7, 2026-12-21; Branch `gesang-kritik`; Abweichungen: Abschnitt 11)

## 1 Ziel

Nach jedem Durchgang im Gesangstrainer (`docs/gesang/`) gibt es

- **Punkte von 0 bis 100** und
- eine **Manöverkritik**: was war gut, woran arbeiten – zusammen **3 bis 5 Punkte**, nicht mehr.

Die Kritik kommt ausschließlich aus dem, was gerade über das Mikrofon gemessen wurde – keine Liste üblicher
Anfängerfehler. Jeder Punkt nennt den Ton, den Takt oder die Zahl, auf die er sich stützt. Welche Punkte gezeigt
werden, hängt vom Niveau ab: Wer 10 Punkte hat, braucht andere Hinweise als jemand mit 95.

Leitlinie: **Lieber schweigen als raten.** Ein Hinweis erscheint nur, wenn die Messung eindeutig ist.

## 2 Was sich messen lässt – und was nicht

Der Gesangstrainer misst alle 20 ms Tonhöhe und Pegel (`Analysator` in `docs/js/erkennung.js`). Im Trainer wird
ein Ton vorgespielt und so lange gesungen, bis er 0,5 s (Sequenz, Lied) im grünen Band liegt.
Daraus ergibt sich, was eine ehrliche Kritik sagen kann:

| Messbar (dieses Konzept) | Nicht messbar |
|---|---|
| Wo du einsteigst (wie weit neben dem Ton, in welche Richtung) | Mundöffnung, Vokalform, Klangfarbe – entfällt, siehe 8 |
| Ob du den Ton direkt triffst, anschleifst, suchst, übers Ziel schießt | Haltung, Kiefer, Atemtechnik – sieht nur ein Mensch |
| Wie lange du bis zum Treffer brauchst | Rhythmus – im Gesangstrainer gibt es keinen Takt (dafür die Übungsseite) |
| Wie ruhig der gehaltene Ton steht | Wie der Ton ausklingt – nach dem Treffer geht es sofort weiter |
| Muster über mehrere Töne: Sprünge hinauf/hinunter, Höhe/Tiefe, genereller Zug | |

Ohne Kopfhörer hört das Mikrofon den vorgespielten Ton kurz nach; die ersten 0,35 s nach dem Vorspielen zählen
schon heute nicht (`NACHHALL`). Dabei bleibt es.

## 3 Wo es Punkte gibt

| Übung | Durchgang | Kritik |
|---|---|---|
| Sequenz | eine Tonfolge | nach dem letzten Ton |
| Lied | der gewählte Teil | nach dem letzten Ton |
| Zufall | – | keine (entschieden, E-2) |
| Frei singen | – | keine |

Wird ein Durchgang mit „Stopp“ abgebrochen, gibt es keine Punkte und keine Kritik.

**Änderung im Ablauf:** Die Sequenz läuft heute nach 2,2 s von selbst in die nächste. Künftig bleibt sie nach dem
letzten Ton stehen und zeigt die Kritik; „Start“ (Leertaste) beginnt die nächste Sequenz. Die gesungene Tonfolge
bleibt dabei sichtbar, damit ein Hinweis auf einen Ton zeigen kann.

## 4 Was je Ton aufgezeichnet wird

Von „jetzt du“ bis Treffer oder „auslassen“ je Messpunkt Zeit und Abstand zum Ziel in Cent (Oktave gefaltet wie
bisher) oder „still“. Daraus je Ton diese Merkmale:

| Merkmal | Bestimmung |
|---|---|
| **Gehaltene Stellen** | Folgen stimmhafter Messpunkte (Lücke ≤ 0,12 s), die mindestens 0,12 s lang innerhalb von 60 Cent bleiben; Wert = Median |
| **Nachklang des vorigen Tons** | Beginnt der Ton mit einer gehaltenen Stelle auf dem vorigen, getroffenen Ton (±60 Cent, Beginn ≤ 0,3 s), wird sie übergangen – gebunden gesungen ist kein Fehler. Dauert sie über 1,5 s: **geblieben** |
| **Einstieg** | Wert der ersten gehaltenen Stelle danach (Cent, + = zu hoch) |
| **Anschleifen** | Nur wenn die Stimme aus der Stille kommt: Die ersten zwei Messpunkte liegen mindestens 80 Cent unter (oder über) der ersten gehaltenen Stelle, und diese liegt höchstens 100 Cent neben dem Ziel |
| **Anläufe** | Zahl der gehaltenen Stellen bis zum Treffer, die sich um mindestens 50 Cent von der vorigen unterscheiden |
| **Übers Ziel** | Gehaltene Stellen auf beiden Seiten des Ziels, jeweils außerhalb der Toleranz |
| **Falsche Richtung** | Schritt zum Ton mindestens ein Ganzton, der Einstieg liegt aber mindestens einen Halbton auf der anderen Seite des vorigen Tons |
| **Ruhe** | Streuung (Standardabweichung, Cent) über die Haltezeit vor dem Treffer |
| **Sitz** | Median über dieselbe Haltezeit (wo im grünen Band) |
| **Zeit** | Sekunden von „jetzt du“ bis zum Treffer |
| **Nachgehört** | wie oft „Ton nochmal“ gedrückt wurde |
| **Status** | getroffen oder ausgelassen |

Dazu vom Trainer: Zielton, voriger Zielton (das Intervall), ob vorgespielt, im Lied Silbe und Takt.

## 5 Punkte

Je Ton 0 bis 100; die Punkte des Durchgangs sind der gerundete Mittelwert. `tol` ist die gewählte Genauigkeit
(locker 40, normal 25, streng 12 Cent), `halt` die Haltezeit (0,5 s).

| Teil | Höchstwert | Voll bei | Null bei | dazwischen |
|---|---|---|---|---|
| Einstieg | 50 | Betrag ≤ `tol` | ≥ 200 Cent | linear |
| Zeit | 30 | ≤ `halt` + 1,5 s | ≥ `halt` + 9 s | linear |
| Ruhe | 20 | Streuung ≤ max(6, 0,25·`tol`) | ≥ max(18, 0,75·`tol`) | linear |

- Ausgelassen: 0 Punkte.
- Je „Ton nochmal“ 10 Punkte Abzug, höchstens 20; nie unter 0.

Damit sind 100 Punkte erreichbar: jeden Ton auf Anhieb, zügig, ruhig. Die Schwierigkeit der Übung fließt nicht
ein – 100 Punkte beim Ganzton sind leichter als beim Septakkord; der Bestwert wird je Übung gemerkt (siehe 7).

## 6 Manöverkritik

### 6.1 Niveau

| Punkte | Niveau | Was zählt |
|---|---|---|
| unter 40 | Grundlagen | Töne überhaupt finden; Feinheiten werden nicht gezeigt |
| 40 bis 79 | Aufbau | Muster bei Sprüngen und Lagen, einzelne schwierige Töne |
| ab 80 | Feinschliff | Einstieg, Sitz, Ruhe, Tempo |

### 6.2 Auswahl

1. Alle Befunde aus 6.3 und 6.4 bestimmen, deren Bedingung erfüllt ist.
2. **Gut:** die bis zu zwei mit dem höchsten Gewicht.
3. **Daran arbeiten:** auffüllen auf höchstens 5 Punkte insgesamt, höchstens 3; ab 95 Punkten höchstens einer,
   bei 100 keiner. Gewicht = Anteil der betroffenen Töne (ein einzelner Ton zählt mindestens 0,2) × Faktor:

   | Niveau | grob | mittel | fein |
   |---|---|---|---|
   | Grundlagen | 3 | 1 | 0 (nicht gezeigt) |
   | Aufbau | 2 | 2 | 1 |
   | Feinschliff | 1 | 1 | 1 |

4. Kein Ton wird in zwei Punkten genannt. Beschreiben zwei Befunde dasselbe (genereller Zug neben einem Muster
   mit gleichem Vorzeichen), bleibt der mit dem höheren Gewicht.
5. Muster brauchen mindestens 2 betroffene Töne und mindestens die Hälfte der in Frage kommenden – sonst
   schweigt der Trainer.
6. Erfüllt gar nichts die Bedingungen, bleibt die Liste kürzer; es wird nichts aufgefüllt.

Ein Punkt, der einen bestimmten Ton nennt, ist antippbar und springt zu diesem Ton (Sequenz, Lied).

### 6.3 Daran arbeiten

`{Ton}` ist der Notenname, im Lied mit Takt und Silbe („Takt 7, „schläft“ (d'')“). Intervalle in Worten wie
bisher („Quint hinauf“), Abstände wie bisher („einen Ganzton zu tief“).

| Nr. | Stufe | Bedingung | Text |
|---|---|---|---|
| K-1 (Ausgelassen) | grob | mindestens ein Ton ausgelassen | „{n} Töne ausgelassen: {bis zu 3 Töne}. Nimm dir einen davon einzeln vor, bis er sitzt.“ |
| K-2 (Falsche Richtung) | grob | Merkmal „falsche Richtung“ | „{Ton}: Hier geht es {Intervall}, du bist {hinauf/hinunter} gegangen.“ |
| K-3 (Geblieben) | grob | Merkmal „geblieben“ | „{Ton}: Du bist auf dem vorigen Ton ({voriger}) geblieben – der neue liegt {Intervall}.“ |
| K-4 (Weit daneben) | grob | Einstieg bei mindestens der Hälfte der Töne ≥ 150 Cent daneben | „Du steigst meist weit neben dem Ton ein (im Schnitt {Abstand}). Hör den Ton zu Ende, summ ihn innerlich nach und setz erst dann an.“ |
| K-5 (Suchen) | grob | bei mindestens der Hälfte 3 oder mehr Anläufe | „Du tastest dich an die Töne heran (im Schnitt {n} Anläufe). Einmal ansetzen und dann langsam schieben, bis die Linie im grünen Band liegt.“ |
| K-6 (Sprung hinauf zu klein) | mittel | Schritte ab einer kleinen Terz hinauf: Einstieg im Median mehr als 40 Cent zu tief | „Sprünge hinauf singst du zu klein: bei {Intervall} auf {Ton} bist du {Abstand} gelandet.“ |
| K-7 (Sprung hinauf zu groß) | mittel | wie K-6, zu hoch | „Sprünge hinauf singst du zu groß: …“ |
| K-8 (Hinunter zu weit) | mittel | Schritte ab einer kleinen Terz hinunter: Einstieg im Median mehr als 40 Cent zu tief | „Hinunter fällst du zu weit: bei {Intervall} auf {Ton} bist du {Abstand} gelandet.“ |
| K-9 (Hinunter zu wenig) | mittel | wie K-8, zu hoch | „Hinunter gehst du nicht weit genug: …“ |
| K-10 (Höhe) | mittel | Umfang des Durchgangs mindestens eine Quart; im obersten Drittel Einstieg im Median mehr als 40 Cent zu tief, darunter nicht | „In der Höhe (ab {Ton}) steigst du zu tief ein – weiter unten sitzen die Töne.“ |
| K-11 (Tiefe) | mittel | wie K-10 für das unterste Drittel, zu hoch | „In der Tiefe (bis {Ton}) steigst du zu hoch ein – weiter oben sitzen die Töne.“ |
| K-12 (Halbton daneben) | mittel | Einstieg 70 bis 130 Cent neben dem Ziel | nicht vorgespielt: „{Ton}: {gesungenes Intervall} statt {richtiges Intervall} gesungen.“ – vorgespielt: „{Ton}: einen Halbton zu {hoch/tief} eingestiegen.“ |
| K-13 (Übers Ziel) | mittel | Merkmal „übers Ziel“ bei mindestens 2 Tönen | „Bei {Töne} bist du über das Ziel hinaus und wieder zurück – beim Annähern langsamer werden.“ |
| K-14 (Schwierigster Ton) | mittel | der Ton mit den wenigsten Punkten, unter 50 | „Am meisten Mühe: {Ton} – {Zeit} s, eingestiegen {Abstand}.“ |
| K-15 (Genereller Zug) | fein | Einstieg im Median mehr als 15 Cent neben dem Ziel, mindestens 70 % der Töne auf derselben Seite | „Du steigst fast immer etwas zu {tief/hoch} ein (im Schnitt {x} Cent).“ |
| K-16 (Sitz) | fein | Sitz im Median jenseits der halben Toleranz, mindestens 70 % auf derselben Seite | „Du hältst die Töne am {unteren/oberen} Rand des grünen Bands (im Schnitt {x} Cent zu {tief/hoch}) – eine Spur {höher/tiefer} denken.“ |
| K-17 (Anschleifen) | fein | mindestens 2 Töne angeschliffen und mindestens ein Drittel der Töne, die aus der Stille beginnen | „{n} Töne von {unten/oben} angeschliffen, z. B. {Ton} um {Abstand}. Den Ton vorher denken und direkt ansetzen.“ |
| K-18 (Unruhig) | fein | Ruhe bei mindestens der Hälfte der Töne über zwei Drittel der Null-Grenze aus 5 | „Die gehaltenen Töne wackeln (um ±{x} Cent, am stärksten {Ton}) – gleichmäßiger Luftstrom.“ |
| K-19 (Zögern) | fein | Zeit im Median über `halt` + 3 s, Einstieg bei mindestens der Hälfte innerhalb der Toleranz | „Die Töne stimmen, aber du brauchst im Schnitt {x} s. Trau dich, gleich nach dem Hören anzusetzen.“ |

### 6.4 Das war gut

| Nr. | Bedingung | Text |
|---|---|---|
| L-1 (Alle getroffen) | mindestens 3 Töne, keiner ausgelassen | „Alle {n} Töne getroffen, keinen ausgelassen.“ |
| L-2 (Auf Anhieb) | mindestens ein Drittel mit Einstieg innerhalb der Toleranz | „{k} von {n} Tönen auf Anhieb getroffen“ – mit dem größten Sprung darunter: „…, auch {Intervall} auf {Ton}.“ |
| L-3 (Große Sprünge) | mindestens 2 Schritte ab einer Quart, alle auf Anhieb | „Die großen Sprünge sitzen ({bis zu 3 Intervalle}).“ |
| L-4 (Ruhig) | Ruhe im Median im vollen Bereich aus 5 | „Die gehaltenen Töne stehen ruhig (±{x} Cent).“ |
| L-5 (Flott) | Zeit im Median im vollen Bereich aus 5 | „Flott: im Schnitt nach {x} s getroffen.“ |
| L-6 (Bester Ton) | Niveau Grundlagen oder Aufbau; bester Ton mit mindestens 70 Punkten | „Am besten: {Ton} – auf Anhieb und ruhig gehalten.“ (bzw. was davon zutrifft) |
| L-7 (Drangeblieben) | sonst nichts erfüllt, mindestens ein Ton getroffen | „Du bist drangeblieben: {k} Töne getroffen.“ |

Gewicht für die Auswahl: L-3 vor L-2 vor L-1 vor L-4, L-5, L-6; im Niveau Grundlagen L-6 zuerst.

### 6.5 Überschrift zur Punktezahl

| Punkte | Text |
|---|---|
| 100 | „Makellos.“ |
| 95–99 | „Fast makellos.“ |
| 80–94 | „Sehr sauber – jetzt geht es um Feinheiten.“ |
| 60–79 | „Gut unterwegs.“ |
| 40–59 | „Die Richtung stimmt.“ |
| 20–39 | „Da ist noch Luft nach oben – ein Punkt nach dem anderen.“ |
| 0–19 | „Aller Anfang ist schwer – nimm dir nur den ersten Punkt vor.“ |

## 7 Anzeige

Ein Feld „Manöverkritik“ in der Bühne, unter den Knöpfen, erscheint nach dem Durchgang und verschwindet mit dem
nächsten „Start“:

```text
┌──────────────────────────────────────────────────────────┐
│  78 Punkte    Gut unterwegs.              Bestwert: 82   │
│                                                          │
│  Das war gut                                             │
│  ✓ Alle 9 Töne getroffen, keinen ausgelassen.            │
│  ✓ Die gehaltenen Töne stehen ruhig (±5 Cent).           │
│                                                          │
│  Daran arbeiten                                          │
│  → Sprünge hinauf singst du zu klein: bei Quart hinauf   │
│    auf f' bist du einen Halbton zu tief gelandet.        │
│  → Am meisten Mühe: Takt 7, „schläft“ (d'') – 6,2 s,     │
│    eingestiegen einen Ganzton zu tief.                   │
└──────────────────────────────────────────────────────────┘
```

- Farben wie bisher: „gut“ in Grün (`--ok`), „daran arbeiten“ in Orange (`--near`); hell und dunkel.
- **Bestwert** je Übung (Sequenz: je Stufe und Stimmlage; Lied: je Stimme und Teil), gemerkt im `localStorage`
  unter einem neuen Schlüssel `vk.gesang.punkte`; ein übertroffener Bestwert zeigt „Neuer Bestwert!“.
- In der Tonfolge trägt jeder Ton nach dem Durchgang seine Punkte als Tooltip.

## 8 Nicht in diesem Schritt

- **Klangfarbe** (hauchig, dumpf, Mundöffnung): **entfällt, entschieden am 2026-12-21** – zu komplex für dieses
  Projekt (Spektralanalyse, Stimmprobe je Gerät, Vorab-Test mit echten Aufnahmen). Die Kritik bleibt bei
  Tonhöhe, Zeit und Ruhe.
- **Übung „Ton halten“** mit Rückmeldung, während der Ton klingt – dort ließen sich auch Absinken und Ausklang
  messen.
- **Übungsseite** (Singen im Takt zur Begleitung): Dort gibt es Sterne; Punkte und Kritik ließen sich mit
  denselben Regeln ergänzen, zusätzlich mit Rhythmus.

## 9 Technik

- Neues Modul `docs/js/kritik.js`, reine Funktionen ohne Browser wie `tonziel.js`: Merkmale je Ton aus den
  Messpunkten, Punkte je Ton, Auswahl und Texte der Kritik. Tests mit künstlichen Messreihen in `tests/`: je
  Befund eine Reihe, die ihn auslöst, und eine knapp daneben, die ihn nicht auslöst; dieselben Befunde ergeben
  je Niveau eine andere Auswahl.
- `docs/gesang/gesang.js` zeichnet je Ton die Messpunkte auf, ruft am Ende des Durchgangs das Modul und zeigt
  das Feld; die Sequenz bleibt nach dem letzten Ton stehen (siehe 3).
- Alle Grenzwerte aus 4 bis 6 stehen als benannte Konstanten an einer Stelle im Modul – sie sind Startwerte und
  werden nach den ersten echten Durchgängen nachgestellt.

## 10 Entscheidungen

Entschieden am 2026-12-21 (Formular im Chat).

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Sequenz hält an) | Soll die Sequenz nach jedem Durchgang für die Kritik stehen bleiben? | **Ja, stehen bleiben**; „Start“ beginnt die nächste Tonfolge (Abschnitt 3). |
| E-2 (Zufall) | Kritik auch im Zufall bei „Stopp“? | **Nein, nur Sequenz und Lied.** |
| E-3 (Gewichtung) | Woraus setzen sich die Punkte je Ton zusammen? | **Einstieg 50, Zeit 30, Ruhe 20** (Abschnitt 5). |
| E-4 (Wortlaut) | Texte in 6.3 bis 6.5 | **Passen so.** |
| E-5 (Klangfarbe) | Hauchig, dumpf, Mundöffnung messen? | **Entfällt** – zu komplex für dieses Projekt (Abschnitt 8). |

## 11 Umgesetzt am 2026-12-21

Modul `docs/js/kritik.js` (Grenzwerte als `GRENZEN`), Tests `tests/kritik.test.mjs`, Anzeige in `docs/gesang/`,
Bestwerte unter `vk.gesang.punkte` (`{ "<Übung>": Punkte }`, Schlüssel `sequenz:<Stufe>:<Stimmlage>` und
`lied:<Lied:Stimme>:<Teil>`). Unklares, das beim Umsetzen festgelegt wurde (Startwerte wie alles in 4 bis 6):

- **Gehaltene Stelle:** „innerhalb von 60 Cent“ heißt: größter minus kleinster Wert höchstens 60 Cent. Eine Stelle von
  70 Cent Abstand (Halbton daneben) ist so von der richtigen getrennt; liegen zwei Stellen weniger als 60 Cent
  auseinander, sind sie eine. Findet sich bei einem Treffer keine Stelle (sehr starkes Vibrato), gilt der Sitz als Einstieg.
- **Nachklang** gilt nur, wenn die Stimme ohne Pause weiterklingt (erster Messpunkt stimmhaft) – wer aus der Stille
  ansetzt, singt nicht mehr den vorigen Ton, auch wenn der neue Ton nahe daran liegt. **Anschleifen** nur aus der
  Stille, und der erste Messpunkt liegt höchstens 0,4 s vor der ersten Stelle.
- **„Ton nochmal“:** die Zeit bis zum Treffer zählt nur die Strecken, in denen gesungen wird, und läuft nach dem
  Nachhören weiter; ein neuer Anlauf nach dem Hören erzeugt eine Lücke (still) in den Messpunkten.
- **Anläufe** zählen die erste Stelle mit (1 = auf Anhieb). **Einstieg-Muster** (K-6 bis K-11) lassen Töne mit falscher
  Richtung oder „geblieben“ weg, die haben ihre eigenen Hinweise.
- **K-1** in der Einzahl: „Ein Ton ausgelassen: {Ton}. Nimm dir den Ton einzeln vor, bis er sitzt.“ **K-6 bis K-9:**
  „bei großer Terz hinauf“ statt „bei große Terz hinauf“ (kleine/große Terz im Dativ). **L-7:** „1 Ton“ statt „1 Töne“.
- **K-10/K-11** nennen eine Tonhöhe (Notenname), auch im Lied; die anderen Hinweise nennen im Lied Takt und Silbe.
  **K-14** betrachtet nur getroffene Töne (ein ausgelassener steht schon in K-1). **L-2** nennt den größten Sprung ab
  einer kleinen Terz. **L-4, L-5** brauchen mindestens 2 Töne. **L-6** erscheint nur, wenn „auf Anhieb“ oder „ruhig
  gehalten“ zutrifft. **K-1 bis K-3, K-12, K-14** nennen bei mehreren Treffern den Ton mit den wenigsten Punkten.
- **Kein Ton in zwei Punkten** gilt auch zwischen „gut“ und „daran arbeiten“; „Muster“ mit gleichem Vorzeichen wie ein
  genereller Zug sind K-6 bis K-11 (K-16 nicht).
- **Nach dem Antippen eines Tons in der Tonfolge** (Sequenz, Lied) wird der Durchgang mit den neuen und den alten
  Aufzeichnungen ausgewertet; übersprungene Töne zählen nicht. Antippen eines Hinweises markiert die Töne (springt nicht).
- **Entscheidung des Besitzers (2026-12-21):** K-15 gilt nur bei einem Zug von über 15 bis höchstens 70 Cent
  (`ZUG_MAX`); darüber sprechen K-12 und K-4 – „etwas zu tief“ bei 111 Cent passte nicht. Text unverändert. Der Hinweis
  „Bei gis' und g' …“ nennt in Sequenzen nur den Notennamen; die Markierung beim Antippen zeigt den richtigen Ton („Ton 4“
  im Text ist nicht nötig, ebenfalls Entscheidung des Besitzers).
- **Ruhe nicht messbar** (weniger als 3 Messpunkte in der Haltezeit): volle 20 Punkte, kein Abzug.
  **K-16** zählt nur Töne, die selbst jenseits der halben Toleranz liegen (zusätzlich zum Median). **K-19** braucht
  mindestens 2 getroffene Töne.
- **Zum Nachstellen mit echten Durchgängen (TD-7):** Die Spannweite von 60 Cent zerlegt langsames Gleiten (z. B. von
  −300 nach 0 über 1,5 s) in mehrere Stellen: etwa 5 Anläufe, Einstieg ≈ −270. Das kann K-4 und K-5 fälschlich
  auslösen; dann `STELLE_BAND` oder die Zusammenfassung benachbarter Stellen überdenken.

