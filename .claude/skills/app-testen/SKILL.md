---
name: app-testen
description: K-Love starten und eine Änderung ansehen, als Oberfläche im Browser, als echte Electron-App mit eigenem Datenordner oder mit simuliertem Update-Dialog. Verwenden, wenn eine Änderung sichtbar geprüft werden soll.
---

# App testen

Nimm den kleinsten Weg, der die Änderung zeigt. Fehlen Pakete, zuerst `npm ci` in diesem Ordner.

## 1. Oberfläche (reicht meistens)
Über `.claude/launch.json` starten:
- `k-love`: Vite-Server auf Port 5173
- `k-love-build`: gebaute Fassung auf Port 4173, mit Content-Security-Policy. Vorher `npm run build`.
- `site`: Download-Seite auf Port 5180

Im Browser gibt es `window.klove` nicht. Die Daten liegen dort in IndexedDB; SQLite, Sicherungen, lokale KI und Updates fehlen. Dafür braucht es die echte App.

## 2. Echte App
**Immer mit eigenem Datenordner.** `npm start` arbeitet sonst mit der echten Datenbank des Nutzers. `npm run dev` hat zwar eine eigene Datenbank (Unterordner `Entwicklung`), teilt sich ohne die Variable aber den übrigen Datenordner und startet nicht, solange die installierte App läuft. `KLOVE_USER_DATA` leitet auch „Dokumente“ mit den Sicherungen um (siehe `electron/main.cjs`).

```powershell
$env:KLOVE_USER_DATA = "$env:TEMP\klove-test"; npm run dev
```

- Im Hintergrund starten. Beenden: App-Fenster schließen, dann endet auch der Server.
- Ist Port 5173 belegt, nimmt `npm run dev` den nächsten freien. Fremde Server nicht beenden, sie können zu einer anderen Sitzung gehören.
- `npm start` baut zuerst und startet dann die gebaute Oberfläche.
- Ein leerer Ordner zeigt den ersten Start. Eine Kopie der echten Daten nur nehmen, wenn der Nutzer zustimmt. Sie gehört direkt in den Ordner und wird dann mit `npm start` geöffnet. Nie den echten Ordner angeben.

## 3. Update-Dialog
Geht nur in der nicht installierten App und ebenfalls nur mit eigenem Datenordner, denn „installieren“ legt eine Sicherung an. Der Dialog kommt nach etwa drei Sekunden.

```powershell
$env:KLOVE_USER_DATA = "$env:TEMP\klove-test"; $env:KLOVE_FAKE_UPDATE = '1'; npm run dev
```

- `1`: erfundenes Update 9.9.9
- `old`: tut so, als wäre 0.1.0 installiert, und lädt die echten Release-Notes von GitHub

Beide Variablen gelten bis zum Ende der PowerShell-Sitzung. Danach entfernen: `Remove-Item Env:KLOVE_USER_DATA, Env:KLOVE_FAKE_UPDATE`.

## Ergebnis
Konsole auf Fehler prüfen und einen Screenshot zeigen. Klar sagen, welcher Weg benutzt wurde und was damit nicht geprüft ist.
