---
name: neues-stueck
description: Ein neues Stück für die Vanillekipferl-Combo anlegen – von der Anfrage des Besitzers („neues Stück: …“, mit Klavierheft, Aufnahme, Liedtext, Akkorden) über die Fragen zur Besetzung als Formular, den Workflow `neues-stueck` (Umsetzer, Notenlektor und Prüfer) bis zum Veröffentlichen. Verwenden bei „neues Stück“, „ein weiteres Lied“, „wir spielen heuer auch …“, „leg ein Stück an“, „Stück prüfen lassen“, im Haupt-Chat (Regie).
argument-hint: "<Titel des Stücks>"
---

# Neues Stück anlegen

Konzept: `konzept/erledigt/neues-stueck.md`, Abschnitt 8 (E-6, E-7, E-9). Der Haupt-Chat fragt und entscheidet mit dem
Besitzer und steuert; Noten, Code und Prüfung machen Agenten – er schreibt selbst keine Noten, wie bei jeder
Umsetzung (Skill `regie`). Stück: $ARGUMENTS

## Ablauf

| Schritt | Wer | Was |
|---|---|---|
| 1 Anfrage | Besitzer | „neues Stück: <Titel>“ samt Quellen: Klavierheft als Foto oder PDF, Aufnahme, Liedtext, Akkorde |
| 2 Besetzung klären | Haupt-Chat (Skill `entscheidungsrunde`) | Fragen als Formular (unten); die Antworten kommen ins README des Stück-Ordners; dazu die Ansage, wie lange es dauert |
| 3 Bauen und prüfen | Workflow `neues-stueck` | Umsetzer legt Ordner und Noten an; fehlt dem Trainer etwas, hält der Workflow und die Fähigkeit wird zuerst gebaut; sonst prüfen Notenlektor und Prüfer gleichzeitig; Befunde zurück, höchstens drei Runden |
| 4 Rückfragen | Haupt-Chat | Was ein Agent nicht entscheiden darf, als Formular; danach wieder Schritt 3 mit `weiter` |
| 5 Ausliefern | Haupt-Chat (Skill `veroeffentlichen`) | Beide Prüfer haben freigegeben: Zweig nach `main`, veröffentlichen, Startseite hell und dunkel ansehen |

Testläufe: Während der Arbeit am Stück laufen nur dessen Tests (`VK_NUR`). Vor dem Bericht läuft auf dem gemeldeten
Stand im Workflow einmal die Schranke (`tools/schranke.py`), ohne Workflow nur `--einstufung` – Befehle im Agenten
`umsetzer`.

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
   zuletzt T11–12); die Taktzahl und die Zeilen des Lieds bestimmen die Grenzen. Bliebe am Schluss nur ein einzelner
   neuer Takt, kommt er zum letzten Teil (Faustregel des Besitzers: bei 50 Takten und T46–49 im letzten Teil wird daraus
   T46–50, statt eines eigenen Teils T49–50).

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

Dritte Runde (kurz, mit dem Titel aus Frage 7 im Kopf):

9. **Motiv der Abzeichen.** Ein Emoji, das die Abzeichen dieses Stücks tragen (`abzeichen` in `lied.toml`, Konzept
   `konzept/erledigt/abzeichen.md` 5.3, E-5): in der Mitte jeder Medaille des Stücks. Vorschlag selbst vorbereiten aus Titel und
   Stimmung des Stücks (Stille Nacht ⭐, Canon in D 🔁 – der Kanon kehrt immer wieder; ein Lied vom Schnee ❄️, von
   Glocken 🔔, ein Tanz 💃), mit zwei bis drei Alternativen als Optionen. Zwei Stücke **desselben Jahres** dürfen nicht dasselbe
   Motiv haben: vorher in `docs/songs/index.json` (Feld `abzeichen`) nachsehen, welche vergeben sind; `lied.py --pruefen` bricht bei
   einem doppelten oder fehlenden Motiv ab. Ein Emoji, kein Text; die Antwort steht im README des Stück-Ordners.

Die Antworten stehen mit Datum im README des neuen Stück-Ordners unter „Besetzung und Entscheidungen“ (Vorlage
`tools/vorlage/README.md`) und gehen wörtlich als `entscheidungen` an den Workflow – damit entscheidet kein Agent
noch einmal, was schon entschieden ist.

### Prüfpunkte und Ansage: braucht das Stück etwas Neues?

Zum Abschluss von Schritt 2 (Konzept `konzept/erledigt/neues-stueck-schneller.md`, 3.1) die Quelle und die Antworten mit dem
vergleichen, was Werkzeug und Trainer können:

| Prüfpunkt | Schon erprobt | Sonst |
|---|---|---|
| Taktart | die acht aus Frage 3 (2/4, 3/4, 4/4, 2/2, 3/8, 6/8, 9/8, 12/8), ohne Wechsel | Neues |
| Wiederholungszeichen | keine, Takte sind ausgeschrieben | ausschreiben, nichts Neues |
| Stimmen | alle Arten aus `besetzung.toml` | Neues |
| kürzester Abstand zweier Anschläge im Originaltempo | Saiten 0,115 s, alle anderen Stimmen 0,2 s | wahrscheinlich Neues |

Eine Sechzehntel dauert 15 ÷ Tempo Sekunden (Tempo in Vierteln), bei ♩ = 100 also 0,15 s.

Dann dem Besitzer in **einem Satz** sagen, womit er rechnen kann: „Nichts Neues, rund 1 Stunde bis online.“ oder „Braucht
zuerst <was>, eher 2 Stunden und mehr.“

**Braucht das Stück etwas Neues, wird es gleich gebaut, nicht erst gefragt** (E-2), auch wenn sich dadurch die Bewertung
ändert: Die Regie sagt in einem Satz, was dazukommt und wie viel länger es dauert, und lässt die Fähigkeit als eigenen
Schritt mit eigenem Prüfer bauen (Skill `regie`) und nach `main` bringen. Dann kommt `main` in den Zweig des Stücks, erst
danach prüfen Notenlektor und Prüfer. Muss sich an der Bewertung etwas ändern, gilt das nur für die neue Art von Noten:
Vorhandene Stücke werden bewertet wie vorher, und die Änderung steht in `konzept/erledigt/trainer.md` und in der Meldung an
den Besitzer.

## Ein geschütztes Stück (fremdes Arrangement, nur für die Combo)

Dürfen die Noten nicht öffentlich sein (Titelseite: „Verbreitung auf anderen Websites untersagt“), liegt das Stück **nicht** im
öffentlichen Repo: Quellen im privaten Repo `vanillekipferl-combo-privat` (neben diesem ausgecheckt, `../vanillekipferl-combo-privat/<titel>-<jahr>/`),
verschlüsselte Ausgabe in `docs/`, die allein die Action des privaten Repos erzeugt (E-9) – Konzept `konzept/erledigt/geschuetzte-stuecke.md`, Werkzeug `tools/schutz.py`. Beim Entscheiden
kommt dazu, ob Arrangeur oder Heft genannt werden – keine Pflicht, nur auf Wunsch (Besitzer, 2026-12-22); wenn genannt, bleibt es sichtbar: `arrangeur`, `arrangeur_link` in `lied.toml`. Das Passwort der Combo
steht nur in `geheim.toml` im privaten Repo; **kein Agent und kein Chat liest es** – das Werkzeug liest es selbst.

Der Workflow bekommt dafür zwei Felder mehr: `"geschuetzt": true` und (nur wenn das private Repo woanders liegt) `"privat": "<Pfad>"`;
`ordner` bleibt der Name `<titel>-<jahr>`. Der Umsetzer legt dann **zwei** Worktrees auf Zweigen gleichen Namens an – den öffentlichen
`../vanillekipferl-combo-<kurzname>` und den privaten `../vanillekipferl-combo-privat-<kurzname>` – und legt den Stück-Ordner im privaten an; Quellen-Commits
gehen ins private Repo; in den öffentlichen Zweig kommen keine `.enc`-Dateien (gebaut wird zum Prüfen nur in einen Scratch-Ordner, `--docs`), nur die Zeile im
README. Notenlektor und Prüfer lesen den privaten Worktree. Das Ergebnis des Workflows nennt beide Worktrees (`privatWorktree`). Nach der Freigabe übernimmt die Regie
**beide** Zweige (Skill `regie`: privat `git merge`, öffentlich `python3 tools/uebernehmen.py <kurzname>`): das private Repo zuerst – der Push auf dessen `main` **ist** die Veröffentlichung, die Action dort liefert das Stück
verschlüsselt ins öffentliche `main` (`gh run watch -R tgd1975/vanillekipferl-combo-privat`) –, den öffentlichen Zweig danach (Skill `veroeffentlichen`).

```json
{
  "kurzname": "stueck-canon", "titel": "Canon in D", "ordner": "canon-in-d-2026", "kennung": "canon-in-d",
  "quellen": "…", "entscheidungen": "…",
  "geschuetzt": true
}
```

## Die Vorlage

`tools/vorlage/` ist ein kleines, baubares Stück (4/4, Viertel-Auftakt, Sopran, Gitarre, Schüttelei) mit allen
Dateien eines Stück-Ordners: `noten.ly` (mit den Schreibregeln im Kopf, Skill `noten-bauen`), `notensatz.ly`,
`viewer.ly`, `lied.toml`, `README.md` (die Schüttelei-Karte erzeugt das Werkzeug aus den Noten). Der Umsetzer kopiert sie nach `<titel>-<jahr>/` und ersetzt
Titel, Motiv der Abzeichen, Töne, Text, Stimmen, Teile, Blätter und Karte; was „ÄNDERN“ heißt, muss neu sein. Name, Kachel, Saiten und Rolle
jeder Stimme kommen aus `besetzung.toml` – in `lied.toml` stehen nur Kennung und Variable. Die Vorlage selbst baut:
`uv run --with lilypond --with pypdf python tools/lied.py tools/vorlage --pruefen --docs <Scratchpad>/x 2>&1 | cat`.
Ändert sich die Struktur eines Stück-Ordners (neue Datei, neues Pflichtfeld), die Vorlage im selben Zweig nachziehen.

## Schritt 3: den Workflow starten

Workflows starten mehrere Agenten auf einmal und laufen deshalb **nur auf das Wort des Besitzers** („los“, „Workflow
neues-stueck starten“) – nie von selbst. Vorher steht die Ansage aus Schritt 2 (wie lange bis online), und der Besitzer
weiß, dass ein Lauf höchstens zehn Agenten startet. Dann das Werkzeug `Workflow` mit `name: "neues-stueck"` und `args`:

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
"antworten": "Antworten des Besitzers auf die offenen Fragen, wörtlich"}` (bei einem geschützten Stück zusätzlich
`"privatWorktree": "../vanillekipferl-combo-privat-<kurzname>"`). Das Ergebnis des Workflows: Zweig,
Worktree, beide Urteile, offene Fragen.

**Steht im Ergebnis `trainerFehlt`,** hat der Workflow vor den Prüfern gehalten: Der Umsetzer hat gemeldet, was Werkzeug
oder Trainer für dieses Stück nicht können (auch erst beim Nachbessern). Dann wie oben (E-2): Besitzer in einem Satz
informieren, die Fähigkeit als eigenen Schritt (`umsetzer`, eigener `pruefer`) nach `main` bringen, `main` in den Zweig des
Stücks holen (`git -C ../vanillekipferl-combo-<kurzname> merge main`) und den Workflow mit `weiter` fortsetzen; in
`antworten` steht, was dazugekommen ist, samt den Antworten auf offene Fragen.

Ist der Zweig freigegeben, weiter nach `regie` Abschnitt 3 und 4 (selbst
gegenlesen, dann übernehmen) und nach Skill `veroeffentlichen`; Stück auf der Seite ansehen (Skill `seite-ansehen`)
und dem Besitzer die Adresse zum Anhören nennen:
`https://tgd1975.github.io/vanillekipferl-combo/docs/viewer/?song=<kennung>&part=<stimme>`.

Der Workflow `stueck-pruefen` (Notenlektor und Prüfer gleichzeitig über ein vorhandenes Stück, ändert nichts) läuft
genauso nur auf das Wort des Besitzers, etwa nach größeren Notenänderungen oder vor dem Auftritt:
`args: {"ordner": "stille-nacht-heilige-nacht-2026"}`. Bei einem geschützten Stück ist `ordner` der Pfad im privaten Repo
(`"../vanillekipferl-combo-privat/canon-in-d-2026"`) und `"geschuetzt": true` kommt dazu; die Prüfer bauen dann mit dem Passwort, das das
Werkzeug selbst liest, in einen Scratch-Ordner (`--docs`); ein Vergleich mit den verschlüsselten Dateien in `docs/` ist nach dem Lauf der Action möglich
(der Bau ist bestimmt: kein Unterschied).

## Ohne Workflow: mit den Agenten einzeln

Ohne Workflow geht derselbe Weg mit den Agenten einzeln (Skill `regie`): `umsetzer` mit dem Auftrag „Stück
<titel> anlegen“, danach `notenlektor` und `pruefer` – gleichzeitig in einer Nachricht, wenn der Besitzer es erlaubt.
Meldet der Umsetzer in seinem Bericht „Fehlt dem Trainer“, gilt dasselbe wie beim Halt des Workflows: erst die Fähigkeit
nach `main` und `main` in den Zweig holen, dann Notenlektor und Prüfer.
Die volle Schranke läuft dann neben den Prüfern (Skill `regie`, Abschnitt 3).
Auch ein einzelnes Lied lässt sich so machen; für die Reihenfolge der Schritte und die Befunde gilt dasselbe.
