# K-Love 💗 – Meine K-Dramen

Windows-App zum Sammeln, Bewerten und Verfolgen von K-Dramen – mit Empfehlungen passend zu den eigenen Bewertungen (Entdecken), OST-Player (YouTube/Spotify), eigenen Musik-Playlists, koreanischem Radio, Statistiken und einem Koreanisch-Trainer mit eingesprochener Aussprache.

Beim Eintragen schlägt K-Love passende Serien vor und füllt Poster, Originaltitel, Staffeln, Folgen, Genres und Hauptdarsteller aus, auch bei Suche nach dem deutschen Titel. Ist ein Drama schon in der Liste, weist K-Love schon beim Tippen darauf hin. Die Infos stammen aus den freien Datenbanken [TVmaze](https://www.tvmaze.com/api) und Wikidata, ganz ohne Konto oder API-Schlüssel.

## Installieren

1. Auf **[deevilius.github.io/k-love](https://deevilius.github.io/k-love/)** auf „Für Windows herunterladen“ klicken (oder unter **Releases** die neueste `K-Love-Setup-x.y.z.exe` laden) und die Datei starten.
2. Windows zeigt beim ersten Mal evtl. „Der Computer wurde durch Windows geschützt“ (die App ist nicht kostenpflichtig signiert): **Weitere Informationen → Trotzdem ausführen**.
3. K-Love installiert sich ohne Admin-Rechte und legt eine Desktop-Verknüpfung an.

## Updates

Die App prüft beim Start und alle 4 Stunden, ob es eine neue Version gibt. Wenn ja, zeigt sie den **Changelog** und du entscheidest:

- **Jetzt aktualisieren** – lädt das Update, legt eine Sicherung an und startet neu
- **Morgen erinnern** / **In einer Woche**
- **Diese Version überspringen**

Ohne Zustimmung wird nichts geladen oder installiert. Unter Einstellungen → App findest du ein verfügbares Update jederzeit wieder.

## Deine Daten

Alle Dramen, Songs, Playlists, Einstellungen und dein Koreanisch-Lernstand liegen in **einer Datenbank** auf deinem Rechner (`%APPDATA%\K-Love\k-love.sqlite`) – ohne Cloud, ohne weitere Dateien.

- **Absturzsicher:** Jede Änderung wird ganz oder gar nicht gespeichert, auch bei Stromausfall.
- **Sicherungen:** Kurz nach Änderungen (höchstens alle 10 Minuten), beim Beenden und vor Updates entsteht eine vollständige, geprüfte Kopie in `Dokumente\K-Love\Sicherungen`. Behalten werden die letzten 10 sowie je eine pro Tag (7), Woche (4) und Monat (12). Die neuesten 3 liegen zusätzlich bei den App-Daten.
- **Selbstheilung:** Ist die Datenbank beschädigt, legt K-Love sie beiseite (nichts wird gelöscht) und spielt beim Start die neueste lesbare Sicherung ein.
- **Wiederherstellen:** unter Einstellungen → Daten & Sicherung → Sicherungen. Beim **Zusammenführen** gewinnt die jeweils neuere Fassung; was auf einem Rechner gelöscht wurde, kommt nicht zurück (K-Love merkt sich Löschungen ein Jahr lang). Jede Wiederherstellung lässt sich rückgängig machen.
- **Neuer Rechner:** „Sicherung speichern unter …“ erzeugt eine einzelne `.sqlite`-Datei, „Sicherung laden …“ liest sie (oder eine alte `.json`-Sicherung) wieder ein. Liegt der Sicherungsordner auf OneDrive, bietet K-Love auf einem neuen Rechner ohne Daten an, die neueste Sicherung zu laden.

Den Sicherungsordner kannst du in den Einstellungen ändern, z. B. auf OneDrive.

**Umstieg von älteren Versionen:** Beim ersten Start werden die bisherigen Daten einmalig übernommen und geprüft – aus dem App-Speicher und aus der früheren Profildatei `k-love-profil.json` (zusammengeführt, die neuere Fassung gewinnt). Die alten Dateien (`k-love-profil*.json`, `Verlauf\`, `prefs.json`, `backup-config.json`) bleiben unverändert liegen und werden danach nicht mehr benutzt; du kannst sie löschen, wenn du magst.

Poster werden beim ersten Anzeigen lokal zwischengespeichert (`%APPDATA%\K-Love\poster-cache`) und sind danach auch offline da – das ist nur ein Zwischenspeicher, keine Daten.

## Neue Version veröffentlichen

Releases entstehen **nur auf Knopfdruck**, nicht durch Pushes oder Tags. Veröffentlicht wird immer der Stand von `main` auf GitHub.

1. Jede Änderung, die Nutzer merken, steht schon im PR unter **„Unveröffentlicht“** in `CHANGELOG.md` (dieser Text erscheint in der App vor dem Update).
2. Lokal:

```powershell
npm run release
```

Das Skript zeigt die Release-Notes und die neue Versionsnummer, fragt nach und startet dann die Action „Release (Windows)“. Es wartet, bis sie fertig ist, und holt danach `main` auf deinen Rechner. Der Versionssprung ergibt sich aus dem Changelog: Steht dort `### ✨ Neu` oder `### 👋 Entfernt`, wird es `minor`, sonst `patch`. Selbst festlegen geht mit `npm run release -- major` (oder `patch`/`minor`). `npm run release -- --dry-run` zeigt nur an, was passieren würde. Voraussetzung ist die angemeldete [GitHub CLI](https://cli.github.com/) (`gh auth login`).

Die Action prüft alles wie `npm run check`, erhöht die Version, macht aus „Unveröffentlicht“ den Abschnitt der neuen Version, baut den Installer und startet die fertige App einmal zur Probe. Erst danach lädt sie das Release als Entwurf hoch, bringt den Versions-Commit per Release-PR auf `main` (das ist geschützt), taggt `vX.Y.Z` und veröffentlicht den Entwurf. Ist „Unveröffentlicht“ leer, bricht sie nach wenigen Sekunden ab. Ohne Terminal geht es auch auf GitHub über **Actions → „Release (Windows)“ → „Run workflow“**.

### Wenn ein Release hängen bleibt

- **Vor dem Merge gescheitert:** Entwurf und Release-Branch werden automatisch entfernt. Ursache beheben und `npm run release` erneut starten.
- **Nach dem Merge gescheitert** (die neue Version steht schon auf `main`): Der fertige Entwurf liegt unter **Releases** bereit und muss nur noch veröffentlicht werden, auf GitHub oder so:

```powershell
gh release edit vX.Y.Z --draft=false --latest
```

## Download-Seite

Die Landingpage liegt in `site/` (reines HTML, kein Build). Bei jedem Push auf `main`, der `site/` ändert, veröffentlicht die Action „Download-Seite (GitHub Pages)“ sie neu. Der Download-Button fragt die GitHub-API nach dem neuesten Release – nach einem neuen Release muss an der Seite also nichts geändert werden.

## Entwickeln

```powershell
npm install
```

```powershell
npm run dev
```

| Befehl | Was passiert |
|---|---|
| `npm run neu -- <name>` | Neuen Branch für eine Änderung vom aktuellen `main` anlegen, erledigte Branches aufräumen |
| `npm run dev` | Vite-Dev-Server + Electron mit Hot-Reload |
| `npm start` | App bauen und starten wie installiert |
| `npm run dist` | Installer lokal bauen (`release/`), ohne Veröffentlichung |
| `npm run smoke` | Gebaute App zur Probe starten, mit leerem Datenordner (vorher `npm run dist`) |
| `npm test` | Tests (Vitest) |
| `npm run typecheck` | TypeScript prüfen |
| `npm run lint` | Code auf typische Fehler prüfen (oxlint) |
| `npm run check` | Alles prüfen wie CI: Typen, Linter, Tests, Build, Electron-Skripte |
| `npm run changelog:check` | Changelog-Wächter lokal: veröffentlichte Versionen unverändert? Release-Notes-Vorschau |
| `npm run release` | Neue Version veröffentlichen (siehe oben) |
| `npm run audio` | Aussprache-Aufnahmen für den Koreanisch-Trainer erzeugen (siehe unten) |

So läuft eine Änderung:

1. `npm run neu -- kurzer-name`: ein Branch pro Änderung, immer frisch von `main`. Alte Branches nicht weiterverwenden.
2. Ändern, unter „Unveröffentlicht“ in `CHANGELOG.md` eintragen, was Nutzer davon merken, und vor dem Push `npm run check` ausführen.
3. Pull Request öffnen. Die Action „Prüfen“ führt `npm run check` aus und den Changelog-Wächter: Er lehnt Änderungen an schon veröffentlichten Versionen ab und zeigt in der Zusammenfassung des Laufs die Release-Notes, wie sie im Update-Dialog erscheinen. `main` ist geschützt: nur per PR und nur mit grünem „check“.
4. Nach dem Merge löscht GitHub den Branch. Der nächste `npm run neu` räumt ihn auch lokal weg.

Update-Dialog testen (ohne echtes Release):

```powershell
$env:KLOVE_FAKE_UPDATE = '1'; npm run dev
```

Großen Versionssprung testen (tut so, als wäre 0.1.0 installiert, und lädt die echten Release-Notizen von GitHub nach):

```powershell
$env:KLOVE_FAKE_UPDATE = 'old'; npm run dev
```

### Aussprache-Aufnahmen

Der Koreanisch-Trainer liest jedes Zeichen, Wort und jeden Satz mit mitgelieferten Aufnahmen vor (`public/audio/ko`), damit niemand eine Windows-Stimme installieren muss. Kommen neue Wörter oder Sätze dazu, schlägt ein Test fehl, bis die Aufnahmen erzeugt sind:

```powershell
npm run audio
```

Das Skript lädt beim ersten Lauf das freie Sprachmodell [Supertonic 3](https://github.com/supertone-inc/supertonic) (~130 MB, aus den [sherpa-onnx-Releases](https://github.com/k2-fsa/sherpa-onnx)) nach `.cache/tts`. Danach erzeugt es offline für beide Stimmen (`public/audio/ko/w` weiblich, `public/audio/ko/m` männlich; Zuordnung in `VOICES` im Skript) nur die fehlenden Aufnahmen und löscht nicht mehr gebrauchte. `npm run audio -- --voice m` erzeugt nur eine Stimme. Ein Konto oder Schlüssel ist nicht nötig. `npm run audio -- --sample` legt Stimmproben aller Stimmen nach `.cache/tts/samples` (zum Anhören `index.html` öffnen). Lizenz: Modell OpenRAIL-M, Beispielcode MIT, siehe `public/audio/ko/LICENSE.txt`. Eigene Drama-Titel haben keine Aufnahme; die liest K-Love nur vor, wenn die KI für koreanische Gespräche heruntergeladen oder die koreanische Windows-Stimme installiert ist.

## Technik

Vite · React · TypeScript · Tailwind CSS 4 · SQLite (`node:sqlite` im Electron-Hauptprozess) · Recharts · Vitest · Electron + electron-builder + electron-updater · GitHub Actions

Datenquellen: TVmaze (Serien, Poster, Besetzung), Wikidata (deutsche Titel, Klassiker), Wikipedia (Poster als Reserve), YouTube (OSTs). Dexie (IndexedDB) dient nur noch dazu, Daten älterer Versionen einmalig zu übernehmen, und als Rückfall, falls dieser Umzug nicht bestätigt werden kann.
