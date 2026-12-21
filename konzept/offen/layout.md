# Konzept: Layout – Übersicht und Bedienung

Stand: 2026-12-21 · Status: **in Diskussion** (Zweitmeinung des Agenten `konzept-pruefer` steht aus) · betrifft
`docs/index.html`, `docs/style.css`, `docs/viewer/` (`index.html`, `viewer.css`, `viewer.js`), `docs/gesang/`
(`index.html`, `gesang.css`, `gesang.js`), `docs/handbuch/`, `GESTALTUNG.md`

## 1 Ziel

Jede Seite zeigt auf den ersten Blick, was man hier tut und wo man weitermacht; die Hauptsache (Notenblatt,
Tonkurve, Stimmwahl) steht oben, ohne Scrollen, auch am Handy hochkant und quer. Alles lässt sich mit dem Daumen
treffen. Vorgabe des Besitzers: „usability und übersicht sind hier extrem wichtig“.

Nicht Ziel:
- Farben und Kontrast – [`kontrast.md`](kontrast.md) (entschieden); die Noten bleiben reines Schwarz/Weiß
  (dort E-6);
- Ablauf des Lernpfads, Bewertung, Mikro-Check – [`../erledigt/trainer.md`](../erledigt/trainer.md);
- Erzeugen der Startseite aus der Stückbeschreibung – [`neues-stueck.md`](neues-stueck.md). Dieses Konzept legt
  fest, **wie** die Startseite mit mehreren Stücken aussieht; `neues-stueck.md` baut sie dann aus den Daten.

## 2 Ausgangslage

Angesehen am 2026-12-21 per Bildschirmfoto: 1280×900, Handy hochkant 390×844, Handy quer 844×390, hell und
dunkel. Am Handy gemessen: Bedienflächen unter 44px Höhe (empfohlene Mindestgröße für Finger).

| Nr. | Befund | Wo | Folge |
|---|---|---|---|
| L-1 (Gesang Handy) | Die sechs Einstellungs-Zeilen (Übung, Stimmlage, Bereich, Sprünge, Genauigkeit, Kammerton) und der Hinweis füllen den ganzen ersten Bildschirm. Anzeige, Kurve und „Start“ beginnen erst nach einer Bildschirmhöhe, „Start“ liegt bei rund 1150px. | `docs/gesang/index.html`, `.wahl` | Wer üben will, scrollt jedes Mal; während des Singens ist die Kurve oft halb aus dem Bild. |
| L-2 (Kopfleiste Handy) | Der Titel bricht um („Sopran / (Melodie)“, „Stille Nacht, / heilige Nacht“, „Töne treffen – / Zufall, / Sequenzen, Lied“); der Hell/Dunkel-Knopf mit Text braucht 84px. Die Kopfleiste wird drei Zeilen hoch. | Übung, Gesang | Weniger Platz für das Blatt; Titel schwer lesbar. |
| L-3 (Übung quer) | Kopfleiste, Schritt-Zeile und Leiste unten nehmen zusammen rund 45 % der Höhe; sichtbar ist eine Notenzeile. | `viewer.css`, Medienabfrage `max-height: 500px` | Beim Mitspielen im Querformat – der natürlichen Lage am Notenständer – sieht man nicht, was als Nächstes kommt. |
| L-4 (kleine Ziele) | Am Handy unter 44px: Zurück-Pfeil (33×26), Hell/Dunkel (33 hoch), Ampel (30), „fertig“ (29), Schritt-Name (23), „weiter ▶“ (33); im Gesangstrainer alle Segment-Knöpfe (33); auf der Startseite der Link „📖 Handbuch“ (20). | alle Seiten | Fehltipper, vor allem „fertig“ direkt neben der Ampel. |
| L-5 (Startseite lang) | Am Handy: Titel zweizeilig groß, zehn Kacheln in fünf Reihen, ein Absatz Erklärung, PDF-Liste; der Gesangstrainer beginnt nach rund zwei Bildschirmhöhen. Mit einem zweiten Stück (`neues-stueck.md`) verdoppelt sich das. | `docs/index.html`, `style.css` | Wer seine Stimme sucht, scrollt; der Gesangstrainer wird übersehen. |
| L-6 (Wiedereinstieg) | Die Startseite weiß, wer was zuletzt geübt hat (Stand je Kachel, `standText` aus `kurs.js`), bietet aber keinen direkten Weg „weiter, wo ich war“. | `docs/index.html` | Jedes Mal Stimme suchen, obwohl jeder fast immer dieselbe übt. |
| L-7 (leere Streifenplätze) | Über jeder Notenzeile liegt schon vor der ersten Aufnahme eine graue Leiste (Platz für den Rückmelde-Streifen). | `docs/viewer/streifen.js`, `--st-bg` | Beim Anhören sieht das Blatt unruhig aus; Neue halten die Leisten für einen Ladefehler. |
| L-8 (Kopf uneinheitlich) | Übung und Gesang haben eine dunkle Kopfleiste mit „←“, Startseite und Handbuch nicht (Handbuch: „← Startseite“ als Link, Startseite: Knopf schwebt oben rechts). | alle Seiten | Man findet „zurück“ und Hell/Dunkel nicht immer an derselben Stelle. |
| L-9 (Hilfe versteckt) | Das Handbuch ist von der Übungsseite nur über „⋯ Mehr“ erreichbar, vom Gesangstrainer gar nicht (nur „So funktioniert's“ ganz unten). | `viewer.js` (Popup „Mehr“), `docs/gesang/index.html` | Wer nicht weiterweiß, findet die Erklärung nicht. |

Was gut ist und bleibt: das ruhige Blatt mit Randleiste am Rechner, die Leiste unten am Handy hochkant, der
Lernpfad in einer Zeile, die Kacheln als großer erster Schritt, die Gruppierung im Gesangstrainer am Rechner.

## 3 Leitlinien

1. **Die Hauptsache oben.** Auf jeder Seite ist ohne Scrollen sichtbar: Startseite – die eigene Stimme bzw.
   „weiter üben“; Übung – mindestens zwei Notenzeilen (hochkant) bzw. eine ganze Notenzeile samt Anfang der
   nächsten (quer); Gesang – Anzeige, Kurve und „Start“.
2. **Selten Benötigtes eine Ebene tiefer.** Was man einmal einstellt (Kammerton, Genauigkeit, Hell/Dunkel), steht
   nicht dauerhaft im Blick, bleibt aber mit einem Tipp erreichbar und zeigt seinen Wert.
3. **Daumengröße.** Auf Touch-Geräten (`pointer: coarse`) ist jede Bedienfläche mindestens 44px hoch; nebeneinander
   liegende Knöpfe mit verschiedener Wirkung haben mindestens 8px Abstand.
4. **Überall derselbe Kopf.** Gleiche Kopfleiste auf allen Seiten: links zurück, dann Titel (eine Zeile, notfalls
   gekürzt), rechts Hilfe, Hell/Dunkel und was die Seite braucht (Ampel, „fertig“).
5. **Nichts Neues zu lernen.** Bedienung, Symbole und Wortlaut des Lernpfads bleiben; verschoben wird, nicht
   umgebaut. Das Handbuch zieht in jeder Stufe nach.

## 4 Aufbau je Seite

### 4.1 Kopfleiste (alle Seiten; L-2, L-4, L-8, L-9)

- Eine dunkle Leiste wie heute auf Übung und Gesang, auch auf Startseite und Handbuch.
- Titel einzeilig: „Sopran · Stille Nacht, heilige Nacht“, bei Platzmangel mit „…“ gekürzt; die Startseite trägt
  „Die Vanillekipferl-Combo“.
- Rechts, in dieser Reihenfolge: „?“ (Hilfe: öffnet das passende Handbuch-Kapitel – Übung → `ueben.html`, Gesang →
  `gesang.html`, Startseite → Überblick), Hell/Dunkel, dann Ampel und „fertig“, wo vorhanden.
- Hell/Dunkel am Handy nur als Symbol (☾/☀) mit Beschriftung für Vorleser; am Rechner wie heute mit Wort (F-4).
- Am Handy jede Fläche mindestens 44px hoch; zwischen Ampel und „fertig“ mindestens 8px.

### 4.2 Startseite (L-5, L-6)

Von oben nach unten:

1. **Weiter üben** (F-2): eine Karte mit der zuletzt geübten Stimme und dem Stück, dem Stand („Schritt 7 von 15“)
   und einem großen Knopf „weiter üben“. Erscheint nur, wenn schon geübt wurde.
2. **Je Stück eine Karte**: Titel, eine Metazeile, die Kacheln der Stimmen. Am Handy drei Kacheln je Reihe statt
   zwei, Kachel niedriger (Symbol kleiner, Zusatztext bleibt). Die Erklärung „Du übst am Notenblatt …“ entfällt
   hier (sie steht im Handbuch, Link über „?“). Noten ansehen und PDF als zwei Knöpfe unter den Kacheln; die
   Seitenliste des PDFs wandert in ein aufklappbares „Was steht im PDF?“.
3. **Gesangstrainer** als schmale Karte mit einem Satz und dem Knopf.

Bei mehreren Stücken: das aktuelle Jahr oben, ältere Stücke darunter (F-3).

### 4.3 Übungsseite (L-3, L-7)

- **Hochkant:** wie heute, mit dem einzeiligen Kopf (4.1) – das gibt rund eine halbe Notenzeile mehr Platz.
- **Quer** (`max-height: 500px`, F-6): Die Leiste wandert an den rechten Rand, senkrecht, nur Symbole (Beschriftung
  für Vorleser); Kopfleiste und Schritt-Zeile werden eine Zeile („← Sopran · Schritt 3 von 17 · Teil 1 im Tempo ▾ …
  weiter ▶“). So bleibt rund 80 % der Höhe für das Blatt.
- **Leere Streifenplätze** (F-5): Vor der ersten Aufnahme einer Zeile bleibt ihr Platz frei, aber ohne graue
  Leiste; das Blatt springt nicht, wenn der Streifen erscheint.

### 4.4 Gesangstrainer (L-1)

- **Einstellungen eingeklappt** (F-1): Eine Zeile zeigt die Wahl („Zufall · Alt · ganzer Umfang · Sprünge klein“)
  und einen Knopf „ändern ▾“. Beim ersten Besuch offen, danach eingeklappt, solange nichts geändert wird. Übung und
  Stimmlage bleiben auch eingeklappt direkt wählbar (Segment in der Zeile), weil sie am häufigsten wechseln.
- **Genauigkeit und Kammerton** in das Aufgeklappte, unter „mehr“.
- **„Start“ über der Kurve**, direkt unter der Anzeige Ziel/Ist; „Ton nochmal“ und „nächster Ton“ daneben.
- Kurve in der Höhe so, dass Anzeige, Knöpfe und Kurve zusammen auf einen Handy-Bildschirm passen.

### 4.5 Handbuch

Kopf nach 4.1; Kapitel-Navigation bleibt. Jede Stufe passt Skizzen und Texte an das neue Layout an
(`ueben.html`-Skizze, `gesang.html`).

## 5 Prüfung

- Bildschirmfotos aller Seiten in 1280×900, 390×844 und 844×390, hell und dunkel, vorher und nachher (Skill
  `seite-ansehen`).
- Ein Test mit Playwright (vorhanden in der Umgebung) misst am Handy-Maß die Höhe aller sichtbaren Knöpfe und Links
  der Kopfleisten und Bedienleisten (≥ 44px) und prüft je Seite, dass die Hauptsache (Leitlinie 1) ohne Scrollen
  im Bild liegt. Läuft er nicht in `node --test` ohne Browser, ist er ein eigenes Skript unter `tools/`.
- Der Besitzer probiert jede Stufe am eigenen Handy (Zeile „Für dich“ in `TODO.md`, wenn die Umsetzung beginnt).

## 6 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert; das Handbuch zieht in derselben Stufe nach.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Kopf und Daumen) | 4.1 auf allen Seiten, 44px-Regel (Leitlinie 3) | Messung: keine Fläche unter 44px in Kopf- und Bedienleisten am Handy; Titel einzeilig bei 390px |
| Stufe 2 (Gesang) | 4.4 | Bei 390×844 liegen Anzeige, „Start“ und die ganze Kurve ohne Scrollen im Bild |
| Stufe 3 (Übung quer) | 4.3 Querformat und leere Streifenplätze | Bei 844×390 ist eine ganze Notenzeile mit Liedtext und der Anfang der nächsten sichtbar |
| Stufe 4 (Startseite) | 4.2 | Bei 390×844 sind „weiter üben“ bzw. alle Kacheln eines Stücks ohne Scrollen sichtbar; Vorlage für `neues-stueck.md` |

Stufe 4 sollte vor der Stufe von `neues-stueck.md` kommen, die die Startseite erzeugt – sonst wird die alte Seite
erst als Vorlage gebaut und dann umgebaut.

## 7 Offene Fragen

| Nr. | Frage | Vorschlag |
|---|---|---|
| F-1 (Gesang-Einstellungen) | Einstellungen im Gesangstrainer eingeklappt als eine Zeile (Übung und Stimmlage direkt wählbar), Rest unter „ändern ▾“? | **Ja** – Kurve und „Start“ rücken nach oben. |
| F-2 (Weiter üben) | Oben auf der Startseite eine Karte „weiter üben“ mit der zuletzt geübten Stimme? | **Ja** – ein Tipp statt Suchen. |
| F-3 (mehrere Stücke) | Bei mehreren Stücken: je Stück eine Karte mit Kacheln (aktuelles Jahr oben) – oder erst die Stimme wählen, dann das Stück? | **Je Stück eine Karte** – die Familie übt pro Jahr ein, zwei Stücke; „weiter üben“ fängt den häufigsten Weg ab. |
| F-4 (Hell/Dunkel) | Am Handy nur Symbol ☾/☀ in der Kopfleiste – oder ganz ins „Mehr“-Menü? | **Nur Symbol** – bleibt auf jeder Seite an derselben Stelle. |
| F-5 (leere Streifenplätze) | Graue Leisten vor der ersten Aufnahme weglassen (Platz bleibt frei)? | **Ja** – ruhigeres Blatt beim Anhören. |
| F-6 (Übung quer) | Im Querformat Leiste rechts senkrecht und Kopf mit Schritt-Zeile zusammengelegt? | **Ja** – doppelt so viel Blatt sichtbar. |
| F-7 (Hilfe) | „?“ in jeder Kopfleiste zum passenden Handbuch-Kapitel? | **Ja**; „So funktioniert's“ im Gesangstrainer bleibt zusätzlich. |
| F-8 (Erklärtext Startseite) | Der Absatz „Du übst am Notenblatt …“ unter den Kacheln entfällt (steht im Handbuch)? | **Ja** – die Kacheln rücken zusammen; wer Hilfe braucht, tippt „?“. |

## 8 Entscheidungen

Noch keine. Die Fragen in Abschnitt 7 gehen nach der Zweitmeinung über den Skill `entscheidungsrunde` an den
Besitzer.
