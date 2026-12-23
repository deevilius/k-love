---
name: release
description: Neue Version von K-Love veröffentlichen, mit Vorschau und Freigabe durch den Nutzer.
argument-hint: "[patch|minor|major]"
disable-model-invocation: true
---

# Release

Veröffentlicht wird immer der Stand von main auf GitHub, nicht der lokale Ordner. Gewünschter Versionssprung (leer = aus dem Changelog): $ARGUMENTS

1. **Vorschau:** `npm run release -- --dry-run`, bei gewünschtem Sprung mit `patch`, `minor` oder `major` dahinter. Bricht das Skript ab (z. B. „Unveröffentlicht“ ist leer), die Meldung weitergeben und aufhören.
2. **Zeigen:** alte und neue Version, die Release-Notes im Wortlaut, offene PRs und Commits, die nicht enthalten sind. Das Skript lässt Dependabot-PRs weg, `gh pr list` zeigt alle.
3. **Freigabe abwarten.** Fragen, ob genau diese Version veröffentlicht werden soll, und die Antwort abwarten. Der Aufruf von `/release` allein ist keine Freigabe. Hat sich main seit der Vorschau geändert, wieder bei 1 beginnen.
4. **Starten:** `npm run release -- --yes`, mit demselben Sprung wie in der Vorschau. Das dauert mehrere Minuten, also im Hintergrund ausführen. Nie ein zweites Mal starten, solange unklar ist, ob der erste Lauf noch läuft (`gh run list --workflow release.yml`).
5. **Ergebnis prüfen:** `gh release view v<version>` zeigt drei Dateien: `K-Love-Setup-<version>.exe`, die zugehörige `.blockmap` und `latest.yml`. Ohne `latest.yml` finden installierte Apps das Update nicht. Den Link nennen.

Schlägt der Lauf fehl: `gh run view <id> --log-failed` lesen, prüfen, ob Tag, Release-PR oder Release schon entstanden sind, und berichten. Nichts davon ohne Rückfrage löschen. Versionen und Versionsabschnitte nie von Hand anlegen.
