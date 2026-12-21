---
name: neues-stueck
description: Ein neues Stück für die Vanillekipferl-Combo anlegen – von der Anfrage des Besitzers („neues Stück: …“, mit Klavierheft, Aufnahme, Liedtext, Akkorden) über die Fragen zur Besetzung als Formular, den Workflow `neues-stueck` (Umsetzer, Notenlektor und Prüfer) bis zum Veröffentlichen. Verwenden bei „neues Stück“, „ein weiteres Lied“, „wir spielen heuer auch …“, „leg ein Stück an“, „Stück prüfen lassen“, im Haupt-Chat (Regie).
argument-hint: "<Titel des Stücks>"
---

# Neues Stück anlegen

Konzept: `konzept/offen/neues-stueck.md`, Abschnitt 8 (E-6, E-7, E-9). Der Haupt-Chat fragt und entscheidet mit dem
Besitzer und steuert; Noten, Code und Prüfung machen Agenten – er schreibt selbst keine Noten, wie bei jeder
Umsetzung (Skill `regie`). Stück: $ARGUMENTS

## Ablauf

| Schritt | Wer | Was |
|---|---|---|
| 1 Anfrage | Besitzer | „neues Stück: <Titel>“ samt Quellen: Klavierheft als Foto oder PDF, Aufnahme, Liedtext, Akkorde |
| 2 Besetzung klären | Haupt-Chat (Skill `entscheidungsrunde`) | Fragen als Formular (unten); die Antworten kommen ins README des Stück-Ordners |
| 3 Bauen und prüfen | Workflow `neues-stueck` | Umsetzer legt Ordner und Noten an; Notenlektor und Prüfer prüfen gleichzeitig; Befunde zurück, höchstens drei Runden |
| 4 Rückfragen | Haupt-Chat | Was ein Agent nicht entscheiden darf, als Formular; danach wieder Schritt 3 mit `weiter` |
| 5 Ausliefern | Haupt-Chat (Skill `veroeffentlichen`) | Beide Prüfer haben freigegeben: Zweig nach `main`, veröffentlichen, Startseite hell und dunkel ansehen |

Ohne Quellen anfangen gilt nicht: fehlt etwas (Liedtext, Akkorde, die Noten selbst), zuerst danach fragen.

## Schritt 2: die Fragen

Vorher lesen: `besetzung.toml` (Lagen je Gesangsstimme, Instrumente), das README von Stille Nacht
(`stille-nacht-heilige-nacht-2026/README.md`, Abschnitt „Besetzung und Entscheidungen“ – so sehen die Antworten
später aus) und die Quelle. Dann als Formular (`AskUserQuestion`, nach Skill `entscheidungsrunde`: höchstens vier
Fragen je Formular, die empfohlene Antwort zuerst, „Du entscheidest“ als Option). Empfehlungen selbst vorbereiten –
der Besitzer soll meist nur bestätigen.

Erste Runde (Musikalisches, bestimmt alles Weitere):

1. **Tonart.** Die Melodie der Quelle gegen die Lagen aus `besetzung.toml` legen (Sopran c'–f'', Alt 1 h–d'', Alt 2
   h–e', Bass F–d – die Startwerte; der Besitzer kann sie ändern). Empfehlung: die Tonart der Quelle, wenn alle
   Stimmen darin bleiben; sonst die nächstliegende, in der sie bleiben (mit dem Ton, der sonst überschritten würde).
   Liegt ein Ton trotzdem über oder unter der Lage, ist das eine Frage, kein Fehler: mit Takt, Stimme und Ton stellen.
2. **Wer singt und spielt was.** Welche Stimmen aus `besetzung.toml` kommen vor (Empfehlung: wie Stille Nacht –
   Sopran, Alt 1, Alt 2, Bass, Gitarre, beide Ukulelen, E-Bass, Klavier, Schüttelei), wer fehlt (ein Stück ohne
   Klavier und E-Bass ist erlaubt), wer die Melodie hat, wer mit wem übt (`allein`), welche Blätter es gibt.
3. **Taktart, Auftakt, Tempo.** Aus der Quelle; unterstützt sind 2/4, 3/4, 4/4, 2/2, 3/8, 6/8, 9/8, 12/8, ohne
   Taktart-/Tempowechsel und ohne Wiederholungszeichen (Takte ausschreiben). Tempo als Metronomangabe (`4 = 96`).
4. **Teile des Lernpfads.** Vorschlag: je zwei bis drei Takte mit einem Takt Überlappung (Stille Nacht: T1–3, T3–5 …,
   zuletzt T11–12); die Taktzahl und die Zeilen des Lieds bestimmen die Grenzen.

Zweite Runde (nach den Antworten der ersten):

5. **Schüttelei-Muster.** Auf welchen Schlägen schüttelt das Ei (Stille Nacht: auf beide Hauptschläge des 6/8-Takts),
   wie endet es (Schluss auf dem letzten Ton, dann still), Ersatzsilben für gehaltene Töne („Ruuuh“).
6. **Abweichungen von der Quelle.** Gekürzt, vereinfacht, umgesetzt, nur eine Strophe (mehrere Strophen gibt es im
   Trainer nicht), Akkorde ersetzt – alles, was der Besitzer anders will als die Vorlage.
7. **Titel, Kennung, Jahr, Reihenfolge, Herkunft.** Titel samt Komponist und Dichter (`\header`), Kennung kurz
   (`stille-nacht`; kommt ein Lied in einem anderen Jahr neu, mit Jahr: `stille-nacht-2027`; `index` und die Namen
   gemerkter Einstellungen sind gesperrt), Jahr, Reihenfolge auf der Startseite, Ordnername `<titel>-<jahr>/`.
8. **Texte der Karte.** Hinweis für den Ei-Chef und Absatz „Für Erwachsene“ (freier Text je Stück; der Satz mit der
   Zahl der Eier wird gerechnet), Wortlaut dem Besitzer vorlegen.

Die Antworten stehen mit Datum im README des neuen Stück-Ordners unter „Besetzung und Entscheidungen“ (Vorlage
`tools/vorlage/README.md`) und gehen wörtlich als `entscheidungen` an den Workflow – damit entscheidet kein Agent
noch einmal, was schon entschieden ist.

## Die Vorlage

`tools/vorlage/` ist ein kleines, baubares Stück (4/4, Viertel-Auftakt, Sopran, Gitarre, Schüttelei) mit allen
Dateien eines Stück-Ordners: `noten.ly` (mit den Schreibregeln im Kopf, Skill `noten-bauen`), `notensatz.ly`,
`viewer.ly`, `lied.toml`, `README.md` (die Schüttelei-Karte erzeugt das Werkzeug aus den Noten). Der Umsetzer kopiert sie nach `<titel>-<jahr>/` und ersetzt
Titel, Töne, Text, Stimmen, Teile, Blätter und Karte; was „ÄNDERN“ heißt, muss neu sein. Name, Kachel, Saiten und Rolle
jeder Stimme kommen aus `besetzung.toml` – in `lied.toml` stehen nur Kennung und Variable. Die Vorlage selbst baut:
`uv run --with lilypond --with pypdf python tools/lied.py tools/vorlage --pruefen --docs <Scratchpad>/x 2>&1 | cat`.
Ändert sich die Struktur eines Stück-Ordners (neue Datei, neues Pflichtfeld), die Vorlage im selben Zweig nachziehen.

## Schritt 3: den Workflow starten

Workflows starten mehrere Agenten auf einmal und laufen deshalb **nur auf das Wort des Besitzers** („los“, „Workflow
neues-stueck starten“) – nie von selbst. Den Besitzer vorab sagen, dass ein Lauf etwa 20 bis 40 Minuten braucht und
höchstens zehn Agenten startet. Dann das Werkzeug `Workflow` mit `name: "neues-stueck"` und `args`:

```json
{
  "kurzname": "stueck-weiss-sind-die-wolken",
  "titel": "Weiß sind die Wolken",
  "ordner": "weiss-sind-die-wolken-2026",
  "kennung": "weiss-sind-die-wolken",
  "quellen": "Klavierheft als Foto: /pfad/heft.jpg; Liedtext: /pfad/text.txt; Aufnahme: …",
  "entscheidungen": "Die Antworten aus Schritt 2, wörtlich, mit Datum"
}
```

Zum Weitermachen nach Schritt 4: dieselben `args` plus `"weiter": {"worktree": "../vanillekipferl-combo-<kurzname>",
"antworten": "Antworten des Besitzers auf die offenen Fragen, wörtlich"}`. Das Ergebnis des Workflows: Zweig,
Worktree, beide Urteile, offene Fragen. Ist der Zweig freigegeben, weiter nach `regie` Abschnitt 3 und 4 (selbst
gegenlesen, dann übernehmen) und nach Skill `veroeffentlichen`; Stück auf der Seite ansehen (Skill `seite-ansehen`)
und dem Besitzer die Adresse zum Anhören nennen:
`https://tgd1975.github.io/vanillekipferl-combo/docs/viewer/?song=<kennung>&part=<stimme>`.

Der Workflow `stueck-pruefen` (Notenlektor und Prüfer gleichzeitig über ein vorhandenes Stück, ändert nichts) läuft
genauso nur auf das Wort des Besitzers, etwa nach größeren Notenänderungen oder vor dem Auftritt:
`args: {"ordner": "stille-nacht-heilige-nacht-2026"}`.

## Ohne Workflow: mit den Agenten einzeln

Ohne Workflow geht derselbe Weg mit den Agenten einzeln (Skill `regie`): `umsetzer` mit dem Auftrag „Stück
<titel> anlegen“, danach `notenlektor` und `pruefer` – gleichzeitig in einer Nachricht, wenn der Besitzer es erlaubt.
Auch ein einzelnes Lied lässt sich so machen; für die Reihenfolge der Schritte und die Befunde gilt dasselbe.
