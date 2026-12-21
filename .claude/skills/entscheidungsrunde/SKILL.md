---
name: entscheidungsrunde
description: Review oder offene Fragen zu einem Konzept als nummerierte Befunde vorlegen – im Haupt-Chat als Formular –, die Antworten des Besitzers („ad 1 ack, ad 2 …“) auswerten und als Entscheidungen E-n in die Konzeptdatei übernehmen. Verwenden bei „review“, „was ist offen“, „was fehlt“, vor größeren Änderungen mit mehreren Ermessensfragen und immer dann, wenn der Besitzer mit „ad 1 … ad 2 …“ antwortet.
argument-hint: "<Konzept, z. B. gesang-kritik>"
---

# Entscheidungsrunde

So arbeitet der Besitzer am liebsten: Claude legt eine nummerierte Liste vor, er antwortet knapp je Nummer, Claude
trägt ein und setzt (erst nach „umsetzen“) um. Konzept: $ARGUMENTS

## 1. Vorlegen

- Gründlich ansehen, bevor gefragt wird. Eine unabhängige Zweitmeinung liefert der Agent `konzept-pruefer`; seine
  Liste ist die Vorlage dieser Runde. Was er als „Technik“ einstuft, entscheidet Claude selbst (siehe unten) – nur
  was Aussehen, Wortlaut, Musikalisches oder Bedienung berührt, wird gefragt.
- **Nummerierte Liste**, je Punkt:
  - **Befund** in einem Satz (was, wo, mit Bezeichner: Abschnitt 6.3, E-2, `docs/gesang/gesang.js` …)
  - **Folge**, wenn man nichts tut
  - **Vorschlag** mit Empfehlung zuerst; bei echten Alternativen a/b mit je einem Halbsatz Abwägung
- Sortiert nach Gewicht. Keine Liste mit mehr als etwa 10 Punkten; lieber zwei Runden.
- **Im Haupt-Chat als Formular** (`AskUserQuestion`): je Punkt eine Frage mit der empfohlenen Antwort als erster
  Option, dazu „Du entscheidest“ und die Möglichkeit, frei zu antworten. **Höchstens 4 Fragen je Formular**, mehr
  Punkte gehen in weitere Runden – erst die nächste, wenn die vorige beantwortet ist, weil Antworten Folgefragen
  ändern können. Agenten stellen kein Formular: Der Umsetzer gibt Fragen im Bericht an die Regie, die sie stellt.
- **Was Claude selbst entscheiden darf:** Technik ohne Folgen für Aussehen, Wortlaut, Musikalisches und Bedienung
  (Dateiaufteilung, Namen von Funktionen, Reihenfolge der Commits, Art des Tests). Das nicht fragen, sondern als
  „entschieden: …“ ans Ende der Liste stellen, damit der Besitzer widersprechen kann. Grenzwerte der Bewertung
  gehören nicht dazu – sie stehen im Konzept und werden nur auf sein Wort geändert.

## 2. Antworten auswerten

Typische Antworten und was sie heißen:

| Antwort | Bedeutung |
|---|---|
| `ack`, `ja`, `ok`, `do it` | Vorschlag eintragen |
| `mir egal`, `du entscheidest`, `such dir was aus` | Claude entscheidet, begründet kurz und trägt ein |
| `keine ahnung worum es geht` | Punkt verständlicher neu erklären (ohne Fachjargon), nicht eintragen |
| Gegenfrage („wollten wir nicht …?“) | erst beantworten, dann neu vorschlagen; nicht stillschweigend eintragen |
| `… ist muss` | harte Anforderung: weitersuchen statt ausweichen |
| kein Kommentar zu einem Punkt | offen lassen und in der Rückmeldung erwähnen |

## 3. Dokumentieren

- Jede Entscheidung bekommt eine **Nummer E-n** im Abschnitt „Entscheidungen“ der Konzeptdatei
  (`konzept/offen/<name>.md`), im Format der vorhandenen Konzepte: Tabelle mit den Spalten
  `Nr. | Frage | Entscheidung`, die Nummer mit Kurzwort (`E-3 (Gewichtung)`), die Entscheidung **fett**. Nächste
  freie Nummer: `grep -o "E-[0-9]*" konzept/offen/<name>.md | sort -t- -k2 -n -u | tail -1`.
- Inhalt: die Entscheidung, der **Grund in den Worten des Besitzers**, das Datum (über der Tabelle: „Entschieden am
  <Datum>“), die **verworfenen Alternativen** in einem Halbsatz („statt …“). Eine später geänderte Entscheidung
  behält die Nummer und trägt kursiv *(Geändert am … – vorher: …)*.
- Den Text des Konzepts an die Entscheidung angleichen (Abschnitte, Tabellen, Stufen), damit nichts Altes stehen
  bleibt, das ihr widerspricht. Die Statuszeile nachführen (`entschieden (Abschnitt n), noch nicht umgesetzt`, sobald
  nichts mehr offen ist).
- In der Konzeptphase ändert sich **nur die Konzeptdatei** (Skill `konzept`). Nichts in `TODO.md`, kein Code.

## 4. Zurückmelden

Je Nummer eine Zeile: eingetragen (E-n) / entschieden von Claude: … / offen, weil … Umgesetzt wird erst nach
„umsetzen“ oder „los“, dann über den Skill `regie`.
