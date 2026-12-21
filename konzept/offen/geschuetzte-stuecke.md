# Konzept: Geschützte Stücke

Stand: 2026-12-21 · Status: **in Umsetzung** (Besitzer: „bau das ganze so“, 2026-12-21) · betrifft `tools/lied.py`,
`docs/index.html`, `docs/viewer/`, `docs/js/`, `tests/`, `.claude/` (Skills, Agenten, Workflows), das private Repo
`vanillekipferl-combo-privat`

## 1 Ziel

Ein Stück, dessen Noten nicht öffentlich sein dürfen (ein fremdes Arrangement, nur für die Combo), läuft auf der
Seite wie jedes andere – Startseite, Übungsseite, Lernpfad, Notenblätter, PDF –, aber nur mit dem Passwort der Combo.
Im öffentlichen Repo und auf GitHub Pages liegt von seinen Noten nichts Lesbares.

Anlass: Canon in D (Pachelbel) im Satz von Ralf Behrens (free-scores.com, Version 2, ©2016): „not Public Domain …
Prohibited distribution on other website“. Das Repo und die Seite sind öffentlich.

Nicht Ziel:
- Schutz gegen jemanden, der das Passwort kennt oder es mit Aufwand errät – es geht darum, dass die Noten nicht
  öffentlich verbreitet werden;
- Benutzerkonten, je Person eigene Passwörter;
- Zugriffsschutz für Pages über GitHub (gibt es nur mit GitHub Enterprise; ein privates Repo mit Pro hat trotzdem
  eine öffentliche Seite).

## 2 Entscheidungen

| Nr. | Entscheidung | Begründung |
|---|---|---|
| E-1 (Privates Repo) | Die Quellen geschützter Stücke liegen im privaten Repo `tgd1975/vanillekipferl-combo-privat`, ausgecheckt neben diesem (`../vanillekipferl-combo-privat/<titel>-<jahr>/`), angelegt 2026-12-21. Gebaut wird mit dem Werkzeug dieses Repos (`tools/lied.py <pfad>`). | Die LilyPond-Quelle ist selbst die Partitur; sie darf nicht ins öffentliche Repo. |
| E-2 (Passwort) | Passwort der Combo: steht nur in `geheim.toml` im privaten Repo (Besitzer, 2026-12-21). Nie im öffentlichen Repo – nicht in Code, Tests, Commits, Doku, Bildern. | Wer das öffentliche Repo liest, kann sonst entschlüsseln. |
| E-3 (Verschlüsselt ausliefern) | Alles, was die Noten eines geschützten Stücks enthält – Trainer-Daten, Notenblätter (SVG), PDF, Schüttelei-Karte –, kommt nur verschlüsselt nach `docs/`. Schlüssel aus dem Passwort (langsame Ableitung), Entschlüsseln im Browser. | Ein Passwortfeld allein schützt nichts: die Dateien lägen lesbar unter ihrer Adresse. |
| E-4 (Sichtbar bleibt) | Titel, Komponist, Arrangeur mit Link, Jahr, Kacheln der Stimmen und Seitenliste bleiben lesbar; die Kacheln tragen ein 🔒. | Die Combo sieht, dass es das Stück gibt; Nennung und Link zum Arrangeur gehören dazu. |
| E-5 (Einmal eingeben) | Beim ersten Öffnen eines geschützten Stücks fragt die Seite nach dem Passwort und merkt es sich im Browser; ein falsches Passwort meldet sie, ohne etwas anzuzeigen. Vorschlag für den Wortlaut: „Dieses Stück ist nur für die Combo. Passwort:“ – Wortlaut ändert der Besitzer. | Üben soll nicht bei jedem Öffnen am Passwort hängen. |
| E-6 (Ohne Passwort bauen) | Wer das private Repo nicht hat, baut alle öffentlichen Stücke wie bisher; die verschlüsselten Dateien im öffentlichen Repo bleiben dann unverändert. Tests verwenden ein eigenes Probe-Passwort mit einem geschützten Probestück. | Das öffentliche Repo bleibt für sich baubar und prüfbar. |
| E-7 (Instrumentalstück) | Ein Stück ohne Gesang ist erlaubt: die Melodie darf eine Instrumentalstimme sein; ohne Liedtext heißen die Teile „Takt a–b“. | Canon in D: nur zwei Gitarren. |
| E-8 (Lage und Finger) | Je Stimme wählbar: Bundangabe relativ zur Lage – nur 0–4 (0 leer, 1–4 Bund innerhalb der Lage), Lagewechsel markiert, keine Saitenkreise (Besitzer, 2026-12-21, für Canon in D: „nur die Bünde 0–4 im Kontext zur Lage, auch wenn ein Lagewechsel ist, keine Saiten“). Bestätigt durch die Scans (2026-12-21, `../vanillekipferl-combo-privat/quellen/canon-in-d/`): römische Zahl über dem System = Lage (dort, wo sie wechselt), Ziffer 0–4 über der Note = Finger bzw. Bund innerhalb der Lage. Saitenkreise im Scan werden nicht übernommen. Barrés (im Scan meist Halb-Barrés, „C VII“, „C II“ mit Strich über die gehaltenen Noten) werden übernommen: als Halb-Barré „½C VII“ mit Klammerstrich über die Noten, wo es gilt (Besitzer, 2026-12-21: „es sind auch manchmal Barrees eingezeichnet (Halb-Barrees)“). | So steht es in der Arbeitsversion des Besitzers. |

## 3 Stufen der Umsetzung

| Stufe | Inhalt | fertig, wenn |
|---|---|---|
| 1 (Verschlüsselung) | E-1 bis E-6: `lied.py` baut ein Stück aus einem Pfad außerhalb des Repos; `geschuetzt = true` in `lied.toml` verschlüsselt seine Ausgabe; Startseite, Übungsseite, Noten-Viewer und PDF-Link entschlüsseln nach Passworteingabe; Workflows `neues-stueck` und `stueck-pruefen` und die Agenten kennen Stück-Ordner im privaten Repo. | Ein geschütztes Probestück läuft mit dem Probe-Passwort auf allen Seiten; ohne Passwort ist in `docs/` und im Git-Verlauf keine Note lesbar (Test); Stille Nacht unverändert. |
| 2 (Instrumentalstück) | E-7, E-8 in `tools/lied.py`, Vorlage und Skill `noten-bauen`. | Ein Probestück ohne Gesang mit Lagen-Bundangabe baut, Teile „Takt a–b“, Trainer bewertet die Töne richtig. |
| 3 (Canon in D) | Stück im privaten Repo nach Skill `neues-stueck` (Workflow auf das Wort des Besitzers), Gitarre 1 nach den Scans des Besitzers, Gitarre 2 selbst gesetzt. | Freigabe von Notenlektor und Prüfer, auf der Seite mit Passwort spielbar. |

### Umgesetzt: Stufe 2 (Instrumentalstück), 2026-12-21, Zweig `instrumental`

- **E-7:** `melodie` in `lied.toml` darf jede Stimme außer der Schüttelei sein; `text` ist nur mit Gesangsstimme Pflicht;
  ohne Liedtext heißen die Teile „Takt a–b“ (ein einzelner Takt: „Takt a“); eine Schüttelei-Stimme ohne Silben bricht ab
  (die Karte zeigt die Silben). Stille Nacht und das Probestück mit Gesang bauen byte-gleich wie vorher.
- **E-8:** Fingersatz, Lage und Halb-Barré stehen LilyPond-eigen in `noten.ly` (Schreibweise im Skill `noten-bauen`, Hilfsfunktionen
  `lage` und `halbBarre` im Probestück); `bund_in_noten = false` genügt – das Werkzeug rechnet Saite und Bund für den Trainer wie
  beim E-Bass selbst und schreibt nichts in die Quelle; Fingersatz, Lage und Spanner erscheinen nicht in den Trainer-Daten.
- Probestück ohne Gesang `tests/probestueck-instrumental/` (zwei Gitarren), geprüft in `tests/probestueck.py`; Vorlage und Skill
  nennen die Möglichkeit.
- **Abweichung (Technik, nicht im Konzept):** neues Feld `griff_nennen = false` je Stimme in `lied.toml` (JSON `noGrip`,
  `docs/js/bewertung.js`): die Hinweise des Trainers nennen dann nur den Ton, keine (gerechnete, für die Lage falsche)
  Saite und keinen Bund – so setzt es „keine Saiten“ des Besitzers auch für die Rückmeldung um. Test `tests/instrumental.test.mjs`.
