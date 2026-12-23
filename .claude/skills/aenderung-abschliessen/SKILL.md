---
name: aenderung-abschliessen
description: Fertige Änderung an K-Love prüfen, committen und als Pull Request öffnen. Verwenden, wenn die Arbeit an einem Branch fertig ist oder der Nutzer einen Commit oder PR möchte.
---

# Änderung abschließen

1. **Prüfen:** `npm run check` muss grün sein. Meldet der erste Schritt fehlende Pakete, zuerst `npm ci`. Sichtbare Änderungen zusätzlich mit dem Skill `app-testen` ansehen.
2. **Changelog:** Nur wenn Nutzer etwas merken, unter `## Unveröffentlicht` in `CHANGELOG.md` eintragen. Den Stil gibt der Kommentar oben in der Datei vor: kundenorientiert, Du-Form, keine Technik. Interne Änderungen bekommen keinen Eintrag. Abschnitte veröffentlichter Versionen nie anfassen.
3. **Review:** `/code-review` ausführen und echte Funde beheben. Danach erneut `npm run check`.
4. **Commit** auf Deutsch, auf dem eigenen Branch, nie auf main. Vorher `git status` ansehen und nur zugehörige Dateien aufnehmen. Danach `npm run changelog:check` (vergleicht den Stand mit origin/main).
5. **PR** auf Deutsch: `git push -u origin <branch>`, dann `gh pr create`. Beschreibung: was sich ändert, warum, wie geprüft wurde und was offen ist.
6. **CI:** Der Check `check` muss grün sein. Bei Rot das Log lesen und die Ursache beheben.
7. **Merge nur auf ausdrückliches Ja des Nutzers** zu genau diesem PR. „Mach fertig“ oder ein grüner Check reichen nicht. Auch kein Auto-Merge einschalten.

Ein Merge ist noch kein Release. Das startet nur der Nutzer mit `/release`.
