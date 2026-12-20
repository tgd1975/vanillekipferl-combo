# TODO – Vanillekipferl-Combo

Nächste Kennung: TD-6

Aufbau: jede Zeile `- [ ] TD-<n> - **Was:** Befehl oder Link – warum. *(Chat)*`. Kennungen werden hochgezählt und nie
wiederverwendet. Erledigtes wird mit Datum abgehakt und wandert nach „## Erledigt“ (neueste zuerst), nie gelöscht.
Überschriften ohne offene Zeile entfallen.

## Für dich

- [ ] TD-4 - **Neuen Trainer freigeben:** Branch `trainer-neu` in `main` zusammenführen und pushen – dann ist er auf der Website (Stufe 1–4 fertig, im Browser geprüft). *(Trainer-Konzept)*
- [ ] TD-5 - **Mit echten Instrumenten ausprobieren:** nach TD-4 auf https://tgd1975.github.io/vanillekipferl-combo/docs/ eine Stimme wählen, Mikro-Check durchlaufen, einen Schritt aufnehmen; bei Fehlbewertung die Diagnosezeile aus dem Mikro-Check und „Probe aufnehmen“ (WAV) in den Chat – bisher nur mit künstlichen Tönen getestet. *(Trainer-Konzept)*
- [ ] TD-3 - **Mikrofon für Firefox wählen:** im neuen Mikro-Check (Ampel oben rechts) die Jabra auswählen, oder die StreamCam im System wieder einschalten (`wpctl set-mute @DEFAULT_AUDIO_SOURCE@ 0`) oder ein anderes Gerät zum Standard machen (Jabra: `wpctl set-default 156`, Nummer laut `wpctl status`) – das Standardgerät ist stummgeschaltet, deshalb „kein Signal“. *(Trainer-Konzept)*

## Erledigt

- [x] TD-2 - **Trainer-Konzept entscheiden:** E-1 (Eine Seite) bis E-6 (Lernpfad) per Fragebogen entschieden, eingetragen in [konzept/trainer.md](konzept/trainer.md) Abschnitt 8. [2026-12-20]
- [x] TD-1 - **Mikrofon-Fehlerbild nennen:** Firefox unter Linux, „kein Signal – stummgeschaltet oder falsches Mikrofon?“; Ursache gefunden: Standardgerät StreamCam im System stumm, Trainer ohne Gerätewahl (M-4 in [konzept/trainer.md](konzept/trainer.md) Abschnitt 2.2). [2026-12-20]
