---
name: konzept
description: Ein Konzept in vanillekipferl-combo anlegen, führen und abschließen – Datei unter `konzept/offen/`, Gerüst mit Ziel, Entscheidungen E-n und Stufen der Umsetzung, Konzeptphase bis „umsetzen“, danach `erledigt/` oder `verworfen/`. Verwenden bei „wir machen ein Konzept“, „Konzept dazu“, „schreib das auf, bevor wir es bauen“, „das Konzept ist fertig umgesetzt“, „das verwerfen wir“, „wo liegt das Konzept“, und immer, wenn ein Konzept die Ablage wechselt.
argument-hint: "<Kurzname> [anlegen|führen|abschließen|verwerfen]"
---

# Konzepte

Ein Konzept ist die Diskussionsgrundlage für etwas, das größer ist als eine Kleinigkeit: mehrere Stufen, mehrere
Ermessensfragen, Folgen für Aussehen, Wortlaut oder Bedienung. Es hat ein kurzes Leben und liegt je nach Phase in
einem von drei Ordnern. Auftrag: $ARGUMENTS

| Ordner | Phase | Was darin liegt |
|---|---|---|
| `konzept/offen/` | Diskussion bis zur laufenden Umsetzung | Konzepte, über die noch gesprochen wird, und solche, die gerade umgesetzt werden |
| `konzept/erledigt/` | umgesetzt | Das Konzept samt „Umgesetzt am …“ und den Abweichungen – als Begründung dessen, was die Seite tut |
| `konzept/verworfen/` | verworfen | Was der Besitzer nicht will, mit seinem Grund – damit es nicht noch einmal aufgerollt wird |

Die Ordner liegen bewusst unter `konzept/`, nicht unter `docs/`: `docs/` ist die Website, und jede Änderung dort
braucht einen Versionsstempel. Ein Konzept ist ein Dokument, kein Teil der Seite.

## 1. Anlegen

Datei `konzept/offen/<kurzname>.md` (Kurzname klein, mit Bindestrichen, wie `gesang-kritik`). Das Gerüst ist aus
den beiden ersten Konzepten (`erledigt/trainer.md`, `offen/gesang-kritik.md`) abgeleitet:

```markdown
# Konzept: <Titel>

Stand: <JJJJ-MM-TT> · Status: **in Diskussion** · betrifft <Ordner oder Seiten, die es berührt>

## 1 Ziel

Was die Spielenden danach können oder sehen, in wenigen Sätzen. Nicht Ziel: was ausdrücklich draußen bleibt.

## 2 … (Ausgangslage, Leitlinien, Aufbau, Technik – je nach Thema, nummeriert)

## n-1 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Kurzname) | … | … |

## n Entscheidungen

Entschieden am <Datum> (<wie: Formular im Chat>). Offen ist <nichts mehr | was>.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Kurzname) | Die Frage, wie sie gestellt wurde | **Die Antwort**, mit Grund in den Worten des Besitzers. |
```

- **Statuszeile** immer in dieser Form: `Stand: <Datum> · Status: **<Phase>**`. Phasen: `in Diskussion`,
  `entschieden (Abschnitt n), noch nicht umgesetzt`, `in Umsetzung (Stufe 2 von 4, Zweig …)`, `umgesetzt`,
  `verworfen`. Das Datum ist das der letzten inhaltlichen Änderung.
- **Entscheidungen** heißen E-1, E-2 … je Konzept, fortlaufend, nie wiederverwendet. Eine geänderte Entscheidung
  behält ihre Nummer und trägt kursiv dazu: *(Geändert am <Datum> – vorher: …; Grund)*.
- **Stufen**: jede für sich benutzbar, einzeln auslieferbar, mit einer Spalte „Fertig, wenn“, die man prüfen kann
  (Test, Blick auf die Seite, Probe mit echtem Instrument). Kann eine Stufe nicht allein ausgeliefert werden, ist der
  Schnitt falsch.
- **Was ins Konzept gehört:** was die Seite tut und warum, Wortlaut der Texte, Grenzwerte als Startwerte,
  Aufteilung in Module. **Was nicht:** Versionsstempel, Testbefehle, fertiger Code – das ist Sache der Umsetzung
  (Agent `umsetzer`).
- Verweise auf andere Konzepte mit Ordner, z. B. `../erledigt/trainer.md`.

## 2. Konzeptphase

Solange der Besitzer nicht „umsetzen“ oder „los“ sagt, wird **nur die Konzeptdatei** geändert – kein Code, keine
Noten, kein `docs/`, keine Zeile in `TODO.md`. Das sagt der Chat in der ersten Statuszeile („Konzeptphase: ändere
nur `konzept/offen/<name>.md`“).

1. Entwurf schreiben, dann den Agenten `konzept-pruefer` darüber lesen lassen (Zweitmeinung: Widersprüche, Lücken,
   technisch Unmögliches mit Beleg aus dem Code).
2. Offene Fragen und Befunde des Prüfers gehen über den Skill `entscheidungsrunde` an den Besitzer; die Antworten
   werden als E-n ins Konzept eingetragen.
3. Ist alles entschieden, steht in der Statuszeile „entschieden (Abschnitt n), noch nicht umgesetzt“. Es bleibt in
   `offen/`.
4. Schritte kommen **erst in `TODO.md`**, wenn die Umsetzung beginnt – eine Stufe, die der Besitzer gestartet hat
   oder die gebaut wird. Ein entschiedenes, aber noch vages Konzept hält seine Stufen in der eigenen Tabelle. Mit
   „umsetzen“ übernimmt der Skill `regie`.

## 3. Ablage wechseln

Immer mit `git mv`, damit die Geschichte der Datei erhalten bleibt, und immer in einem Commit mit der geänderten
Statuszeile und den nachgezogenen Verweisen.

| Von → nach | Wann | Statuszeile |
|---|---|---|
| `offen/` → `erledigt/` | Alle Stufen sind umgesetzt und auf `main`. Das macht die Regie am Ende der Umsetzung (Skill `regie`, Abschnitt „Melden“). | `Status: **umgesetzt** (Stufe 1–n, TD-<n>, <Datum>)`; im Konzept steht „Umgesetzt am <Datum>“ mit den Abweichungen von der Planung |
| `offen/` → `verworfen/` | **Nur auf das Wort des Besitzers.** Nie, weil es lange liegt oder überholt scheint – dann fragen. | `Status: **verworfen am <Datum>**` und der Grund in seinen Worten (ein bis drei Sätze direkt unter der Statuszeile); sonst bleibt der Inhalt unverändert |
| `erledigt/` → `offen/` | Ein umgesetztes Konzept geht wieder auf (eine Stufe, die „nur bei Bedarf“ war, kommt doch). | `Status: **in Umsetzung (Stufe n)**` oder `in Diskussion`, das Datum der Neuaufnahme; „Umgesetzt am …“ bleibt stehen |
| `verworfen/` → `offen/` | Der Besitzer will es doch. Nur auf sein Wort. | `Status: **in Diskussion**`, der alte Grund bleibt als Vermerk stehen |

Bei jedem Verschieben **alle Verweise auf den alten Pfad nachziehen** – ohne dass man weiß, wo sie stehen:

```sh
grep -rn "konzept/[a-z/-]*\.md" . --exclude-dir=.git --exclude-dir=node_modules
```

Treffer in `README.md`, im README des Stück-Ordners, in `TODO.md` (nur der Pfad in den Links, sonst nichts an den
Zeilen; den zieht die Regie nach – ein Umsetzer ändert die Datei nicht und nennt den Link im Bericht), unter `.claude/`
und in Kommentaren im Code. Liegt ein Verweis unter `docs/` (etwa ein Kommentar in
`viewer.js`), ändert sich die Seite: weiter nach Skill `veroeffentlichen`. Relative
Links in der Konzeptdatei selbst (`../…`) prüfen: ein Ordner tiefer heißt eine Ebene mehr.

Wird ein Konzept in einem anderen Zweig umgesetzt, verschiebt man die Datei dort erst zum Schluss – sonst
kollidieren zwei Zweige an derselben Datei. Das Verschieben in `erledigt/` ist der letzte Commit der Umsetzung.

## 4. Was ein Konzept nicht ist

- Kein Auftrag an den Umsetzer: Der Auftrag nennt den Schritt und verweist aufs Konzept; er wiederholt es nicht.
- Kein Protokoll von Gesprächen: Was entschieden ist, steht als E-n, nicht der Weg dorthin.
- Keine To-do-Liste: Aufgaben des Besitzers und laufende Schritte stehen in `TODO.md`.
