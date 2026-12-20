# Die Vanillekipferl-Combo

Notensätze der Familien-Weihnachtsband.

**Website mit Noten und Übungs-Trainer:** https://tgd1975.github.io/vanillekipferl-combo/docs/

| Stück | Ordner |
|---|---|
| Stille Nacht, heilige Nacht | [`stille-nacht-heilige-nacht-2026/`](stille-nacht-heilige-nacht-2026/) |

Jeder Ordner enthält die Notensatz-Quelle (LilyPond, `.ly`), ein `build.py` zum Erzeugen der PDFs
und die fertigen PDFs unter `pdf/`. `docs/` ist die GitHub-Pages-Seite (Startseite, Trainer, Noten-Viewer, PDFs,
Trainer-Daten unter `docs/songs/`).

## Trainer prüfen

Erkennung und Bewertung des Mikrofon-Trainers (`docs/js/erkennung.js`, `docs/js/bewertung.js`) laufen ohne Browser
und werden mit künstlichen Aufnahmen aller Stimmen geprüft:

```sh
node --test tests/*.test.mjs
```

Echte Proben (im Mikro-Check „Probe aufnehmen“, Datei `probe-<stimme>-<ton>.wav`) unter `tests/proben/` ablegen –
sie werden dann mitgeprüft. Konzept: [`konzept/trainer.md`](konzept/trainer.md).
