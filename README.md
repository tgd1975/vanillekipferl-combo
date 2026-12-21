# Die Vanillekipferl-Combo

Notensätze der Familien-Weihnachtsband.

**Website mit Noten und Übungs-Trainer:** https://tgd1975.github.io/vanillekipferl-combo/docs/

| Stück | Ordner |
|---|---|
| Stille Nacht, heilige Nacht | [`stille-nacht-heilige-nacht-2026/`](stille-nacht-heilige-nacht-2026/) |

Jeder Ordner enthält die Notensatz-Quelle (LilyPond, `.ly`), ein `build.py` zum Erzeugen der PDFs
und die fertigen PDFs unter `pdf/`. `docs/` ist die GitHub-Pages-Seite (Startseite, Trainer, Noten-Viewer, PDFs,
Trainer-Daten unter `docs/songs/`) samt Gesangstrainer `docs/gesang/` (Töne treffen: Zufall, Sequenzen vom Anfänger bis zum Hobbychor, die Töne
einer Liedstimme der Reihe nach; Logik in `docs/js/tonziel.js`, die Lieder in `LIEDER` in `docs/gesang/gesang.js`).
Nach einer Sequenz oder einem Lied gibt es Punkte (0–100) und eine Manöverkritik aus den Messpunkten; Berechnung,
Grenzwerte und Texte in `docs/js/kritik.js`, Konzept [`konzept/erledigt/gesang-kritik.md`](konzept/erledigt/gesang-kritik.md). Der Kammerton (a' = 440 oder 443 Hz) gilt für alle Seiten und steht in `docs/js/erkennung.js`.

Das **Fußpedal** (AwesomeStudioPedal, ein Bluetooth-Pedal mit vier Tasten, das sich als Tastatur meldet) steuert Übungsseite (mit Stimme)
und Gesangstrainer: Bild auf, Pos1, Leertaste, Bild ab und Ende (Doppeldruck auf D). Die Zuordnung Taste → Aktion steht ohne Browser in
`docs/js/pedal.js` (Test `tests/pedal.test.mjs`), die Ereignisse und der Hinweis „▶ Start“ in `docs/js/pedalanzeige.js` und `docs/pedal.css`.
Die fertige Konfiguration fürs Pedal liegt unter [`docs/pedal/vanillekipferl-combo.json`](docs/pedal/vanillekipferl-combo.json), geprüft gegen
eine Kopie des Schemas des Pedal-Projekts (`tests/profiles.schema.json`, kleiner Prüfer in `tests/jsonschema.mjs`); Handbuch-Kapitel
`docs/handbuch/pedal.html`. Konzept [`konzept/offen/pedal.md`](konzept/offen/pedal.md).

## Trainer prüfen

Erkennung und Bewertung des Mikrofon-Trainers (`docs/js/erkennung.js`, `docs/js/bewertung.js`) laufen ohne Browser
und werden mit künstlichen Aufnahmen aller Stimmen geprüft:

```sh
node --test tests/*.test.mjs
```

Die Rechnungen um Takt und Zeit der Übungsseite (Takt 1 = erster voller Takt, „Auftakt“, Einzählen, Metronom-Betonung,
Einrasten, Tempo-Bereich) und die Schlüssel der gemerkten Einstellungen je Stück und Stimme samt einmaliger Übernahme
der alten stehen in `docs/js/uebung.js` (ohne Browser, Tests in `tests/uebung.test.mjs`).

Vor jedem Commit, der etwas unter `docs/` ändert: `python3 tools/stempel.py`. Das hängt an alle Verweise auf Skripte,
Stylesheets und Daten einen Versionsstempel (`?v=…`), damit Browser nach einem Update nicht alte und neue Dateien
mischen (GitHub Pages lässt sie 10 Minuten zwischenspeichern). Die Tests schlagen fehl, wenn der Stempel veraltet ist.

Echte Proben (im Mikro-Check „Probe aufnehmen“, Datei `probe-<stimme>-<ton>.wav`) unter `tests/proben/` ablegen –
sie werden dann mitgeprüft. Konzept: [`konzept/erledigt/trainer.md`](konzept/erledigt/trainer.md).

## Gestaltung

Farben, Schrift, Bausteine, Hell/Dunkel, Handy-Layout und Textregeln der Seite: [`GESTALTUNG.md`](GESTALTUNG.md) –
samt Abweichungen im Bestand (G-1 bis G-10; G-1 bis G-5, G-7 und G-8 behoben, Letzteres soweit es Kontrast betrifft) und einer Prüfliste für jede sichtbare Änderung.
Die Kopfleiste aller Seiten steht in `docs/kopf.css`; Layout und Daumengröße (44px) misst `tools/layout-pruefen.cjs` (Konzept [`konzept/offen/layout.md`](konzept/offen/layout.md), Skill `seite-ansehen`).
`tests/kontrast.test.mjs` prüft Kontrastpaare der Stylesheets (Konzept [`konzept/erledigt/kontrast.md`](konzept/erledigt/kontrast.md)).

## Konzepte

Größere Vorhaben werden erst als Konzept beschrieben, bevor sie gebaut werden. Die Dateien liegen unter `konzept/`
(nicht unter `docs/`, das ist die Seite) und wechseln mit ihrer Phase den Ordner:

- [`konzept/offen/`](konzept/offen/): in Diskussion oder in Umsetzung – derzeit [`neues-stueck.md`](konzept/offen/neues-stueck.md),
  [`layout.md`](konzept/offen/layout.md), [`pedal.md`](konzept/offen/pedal.md);
- [`konzept/erledigt/`](konzept/erledigt/): umgesetzt, samt „Umgesetzt am …“ und Abweichungen – derzeit [`trainer.md`](konzept/erledigt/trainer.md), [`gesang-kritik.md`](konzept/erledigt/gesang-kritik.md), [`kontrast.md`](konzept/erledigt/kontrast.md);
- [`konzept/verworfen/`](konzept/verworfen/): vom Besitzer verworfen, mit seinem Grund.

Arbeitsweise für Claude (`.claude/`): Skill `konzept` (anlegen, führen, Ablage wechseln), Skill `entscheidungsrunde`
(offene Fragen als nummerierte Befunde, Entscheidungen E-n ins Konzept), Agent `konzept-pruefer` (liest ein Konzept
unvoreingenommen gegen Code und Regeln), danach Skill `regie` mit den Agenten `umsetzer` und `pruefer` für die
Umsetzung.
