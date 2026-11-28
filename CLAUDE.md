# K-Love – Hinweise für die Arbeit am Projekt

Electron-Desktop-App (React + Vite, Windows). Kommunikation, Commits, PRs und Changelog auf Deutsch.

## Ablauf einer Änderung
- **Ein Branch pro Änderung, immer frisch von main:** `npm run neu -- <kurzer-name>`. Alte Branches (z. B. `verbesserungen`) nicht wiederverwenden, nach einem Release liegen sie hinter main.
- **Vor jedem Push:** `npm run check`. Das sind dieselben Prüfungen wie in CI: Typen, Tests, Build und Syntax der Electron-Skripte.
- **main ist geschützt:** Änderungen nur per PR, und der Check `check` muss grün sein.
- **CHANGELOG.md:** Was Nutzer merken, kommt im selben PR unter `## Unveröffentlicht`, und zwar im Stil aus dem Kommentar oben in der Datei (kundenorientiert, Du-Form, keine Technik). Abschnitte veröffentlichter Versionen nie ändern, der Changelog-Wächter in CI lehnt das ab. Rein interne Änderungen (Workflows, Refactoring, Tests) gehören nicht hinein.
- **Koreanisch-Trainer:** Jede Stufe erklärt erst und hat Lernkarten vor dem Quiz. Neue koreanische Inhalte brauchen Aufnahmen: `npm run audio`.

## Release
- `npm run release` (ggf. `-- patch|minor|major`, `--dry-run`). Das Skript startet den Workflow „Release (Windows)“, wartet darauf und holt danach main.
- Den Versionssprung bestimmt der Changelog: `### ✨ Neu` oder `### 👋 Entfernt` ergibt minor, sonst patch.
- Nie selbst Versionen in `package.json` oder Versionsabschnitte im Changelog anlegen. Das macht nur der Workflow.
- Ein Release nur starten, wenn der Nutzer es ausdrücklich möchte.

## Befehle
| Befehl | Zweck |
|---|---|
| `npm run dev` | Vite + Electron mit Hot-Reload |
| `npm run check` | alles prüfen wie CI |
| `npm test` | Vitest (`src/**`, `electron/*.test.mjs`, `scripts/*.test.mjs`) |
| `npm run changelog:check` | Changelog-Wächter lokal gegen origin/main |
| `npm run neu -- <name>` | neuer Branch und Aufräumen |
| `npm run release` | Release |
| `npm run audio` | Aussprache-Aufnahmen erzeugen |

## Aufbau
- `src/`: React-App. `electron/`: Hauptprozess (CommonJS). Die Daten liegen in einer lokalen SQLite-Datenbank (`electron/db.cjs`, `node:sqlite`).
- `scripts/`: Entwicklungs- und Release-Skripte. `site/`: Download-Seite (GitHub Pages).
- `.github/workflows/`: `ci.yml` (Prüfen), `release.yml`, `pages.yml`.
