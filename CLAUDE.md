# K-Love – Hinweise für die Arbeit am Projekt

Electron-Desktop-App (React + Vite, Windows). Kommunikation, Commits, PRs und Changelog auf Deutsch.

## Abläufe
Schritt für Schritt stehen die Abläufe in den Skills unter `.claude/skills/`:

| Skill | Wann |
|---|---|
| `koreanisch-stufe` | koreanische Inhalte oder Stufen anlegen und ändern |
| `app-testen` | App starten und eine Änderung ansehen |
| `aenderung-abschliessen` | prüfen, Changelog, Review, Commit, PR |
| `release` | Version veröffentlichen, startet nur der Nutzer mit `/release` |

Der Agent `koreanisch-pruefer` (`.claude/agents/`) prüft koreanische Texte, ersetzt aber keinen Menschen mit Koreanischkenntnissen.

## Verbindliche Regeln
- **Ein Branch pro Änderung, immer frisch von main:** `npm run neu -- <kurzer-name>`. Alte Branches nicht wiederverwenden, nach einem Release liegen sie hinter main.
- **Eigene Pakete je Worktree:** In einem neuen Worktree zuerst `npm ci`, sonst gelten die veralteten Pakete des Hauptordners.
- **Vor jedem Push:** `npm run check` muss grün sein.
- **main ist geschützt:** Änderungen nur per PR mit grünem Check `check`. Gemergt wird nur auf ausdrückliches Ja des Nutzers.
- **CHANGELOG.md:** Was Nutzer merken, kommt im selben PR unter `## Unveröffentlicht`, im Stil aus dem Kommentar oben in der Datei. Rein interne Änderungen gehören nicht hinein. Abschnitte veröffentlichter Versionen nie ändern, der Changelog-Wächter in CI lehnt das ab.
- **Koreanisch-Trainer:** Jede Stufe erklärt erst und hat Lernkarten vor dem Quiz. IDs und Voraussetzungen bestehender Stufen nie ändern. Neue koreanische Inhalte brauchen Aufnahmen: `npm run audio`.
- **Release** nur starten, wenn der Nutzer es ausdrücklich möchte. Den Versionssprung bestimmt der Changelog: `### ✨ Neu` oder `### 👋 Entfernt` ergibt minor, sonst patch. Nie selbst Versionen in `package.json` oder Versionsabschnitte im Changelog anlegen, das macht nur der Workflow.

## Befehle
| Befehl | Zweck |
|---|---|
| `npm run dev` | Vite + Electron mit Hot-Reload |
| `npm run check` | alles prüfen wie CI: Pakete, Typen, Linter, Tests, Build, Syntax der Electron-Skripte |
| `npm test` | Vitest (`src/**`, `electron/*.test.mjs`, `scripts/*.test.mjs`) |
| `npm run changelog:check` | Changelog-Wächter lokal gegen origin/main |
| `npm run neu -- <name>` | neuer Branch und Aufräumen |
| `npm run release` | Release |
| `npm run audio` | Aussprache-Aufnahmen erzeugen |

## Aufbau
- `src/`: React-App, nach Bereichen sortiert:
  - `app/`: Rahmen, Navigation, Startseite. `shared/`: gemeinsame Bausteine. `db/`: Zugriff auf die Daten.
  - `features/dramas`, `features/music`, `features/korean`, `features/settings`: je Bereich die Seiten oben, Logik in `logic/`.
  - Andere Bereiche nur über deren `index.ts` benutzen. `src/architecture.test.ts` prüft das und die erlaubten Richtungen.
- `electron/`: Hauptprozess (CommonJS). Die Daten liegen in einer lokalen SQLite-Datenbank (`electron/db.cjs`, `node:sqlite`).
- `scripts/`: Entwicklungs- und Release-Skripte. `site/`: Download-Seite (GitHub Pages).
- `.github/workflows/`: `ci.yml` (Prüfen), `release.yml`, `pages.yml`.
