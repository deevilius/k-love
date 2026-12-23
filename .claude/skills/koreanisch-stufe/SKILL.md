---
name: koreanisch-stufe
description: Neue Stufe oder neue koreanische Inhalte (Wörter, Sätze, Dialoge, Grammatik, Geschichten, KI-Szenen) im Koreanisch-Trainer anlegen oder ändern. Verwenden, sobald koreanischer Text in der App dazukommt oder sich ändert.
---

# Koreanisch-Stufe anlegen

Die Trainer-Logik wird umgebaut (`src/lib/hangul.ts` → `src/features/korean/logic/`). Suche die Namen unten deshalb per Grep, statt dich auf Dateien oder Zeilen zu verlassen.

1. **Inhalte** in `src/lib/korean*.ts` anlegen, im Stil der vorhandenen Listen. Reine Daten, keine Logik.
   - Ein Wort hat in allen Stufen dieselbe Übersetzung. Derselbe Satz steht nur in einer Satz-Stufe, dieselbe Dialogzeile nur in einem Dialog. Der Lernstand hängt am koreanischen Text.
   - Neue Themenwörter brauchen ein Bild (`EMOJI`, abgefragt über `emojiFor`).
2. **Stufe** in `LESSONS` eintragen: neue, eindeutige ID und ausdrückliches `requires` auf eine Stufe, die weiter oben steht.
   - **IDs und `requires` bestehender Stufen nie ändern.** Daran hängen Bestwerte und Freischaltung der Nutzer. Auch beim Einschieben bleibt die folgende Stufe, wie sie ist.
3. **Erst erklären, dann abfragen.** Die Einführung (`Intro.tsx`) erklärt die Stufe (Beispiel für die Übersicht in `PREVIEW` ergänzen), und `lessonCards()` liefert Lernkarten zu allem, was das Quiz fragt. Eine neue Stufenart (`kind`) braucht beides. Ausnahme sind Stufen, die nur gelernte Zeichen zusammensetzen: Sie zeigen Beispiele statt Karten.
4. **Vorgelesenes** gehört vollständig in `spokenTexts()`. Bei vorhandenen Stufenarten geschieht das von selbst, bei neuen Arten oder Feldern ergänzen.
5. **Aufnahmen:** `npm run audio` (lädt beim ersten Mal rund 130 MB, im Hintergrund starten). Die Dateien unter `public/audio/ko/` mit committen. Das Skript löscht auch nicht mehr gebrauchte Aufnahmen, also `git status` ansehen.
6. **Tests:** Voraussetzungen und Besonderheiten der neuen Stufe in den Trainer-Tests ergänzen, dann `npm test`.
7. **Agent `koreanisch-pruefer`** über die geänderten Dateien laufen lassen. Klare Fehler beheben, danach Schritt 5 und 6 wiederholen. Unsicheres dem Nutzer als Liste zeigen und in den PR schreiben. Der Nutzer kann kein Koreanisch: Nie behaupten, der Text sei von einem Menschen geprüft.
8. **Changelog** und Abschluss: Skill `aenderung-abschliessen`.
