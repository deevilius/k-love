// Updates über GitHub Releases
// Nichts passiert ohne Zustimmung: Die App meldet ein Update samt Changelog an die Oberfläche,
// geladen und installiert wird erst nach „Jetzt aktualisieren“.
const { htmlToText, compareVersions } = require('./text.cjs')

const GH_REPO = 'deevilius/k-love'

/** Release-Notizen aus dem Feed: neueste Version zuerst, als reiner Text */
function normalizeNotes(info) {
  const n = info?.releaseNotes
  const list = Array.isArray(n) ? n.map((x) => ({ version: x.version, text: htmlToText(x.note) })) : [{ version: info?.version, text: htmlToText(n) }]
  return list.filter((x) => x.version).sort((a, b) => compareVersions(b.version, a.version))
}

/** send: meldet den Stand an die Oberfläche, beforeInstall: Sicherung direkt vor der Installation */
function setupUpdater({ app, ipcMain, net, send, beforeInstall }) {
  let autoUpdater = null
  let updateState = { status: 'idle' }
  // KLOVE_FAKE_UPDATE=1 → erfundenes Update 9.9.9; =old → tut so, als wäre 0.1.0 installiert, und lädt die echten Notizen nach
  const FAKE = !app.isPackaged && ['1', 'old'].includes(process.env.KLOVE_FAKE_UPDATE) ? process.env.KLOVE_FAKE_UPDATE : false

  function setUpdateState(patch) {
    updateState = { ...updateState, ...patch }
    send('klove:update-state', updateState)
  }

  function onUpdateAvailable(info) {
    if (updateState.status === 'downloading' || updateState.status === 'ready') return
    const notes = normalizeNotes(info)
    setUpdateState({ status: 'available', version: info.version, releaseDate: info.releaseDate, notes, notesIncomplete: false, percent: 0, message: undefined })
    // GitHubs Release-Feed enthält nur die letzten 10 Releases. Ist er voll, fehlen bei großen Sprüngen ältere Versionen.
    if (notes.length >= FEED_LIMIT) void completeNotes(info.version, notes)
  }

  const FEED_LIMIT = FAKE === 'old' ? 1 : 10
  const currentVersion = () => (FAKE === 'old' ? '0.1.0' : app.getVersion())

  /** Fehlende ältere Release-Notizen über die GitHub-API nachladen (ohne Anmeldung, 60 Abrufe/Stunde reichen) */
  async function completeNotes(latest, notes) {
    const current = currentVersion()
    const have = new Set(notes.map((n) => n.version))
    try {
      const res = await net.fetch(`https://api.github.com/repos/${GH_REPO}/releases?per_page=100`, { headers: { Accept: 'application/vnd.github+json' } })
      if (!res.ok) throw new Error(`GitHub antwortet mit ${res.status}`)
      const releases = await res.json()
      const extra = releases
        .filter((r) => !r.draft && !r.prerelease)
        .map((r) => ({ version: String(r.tag_name).replace(/^v/, ''), text: htmlToText(r.body) }))
        // have wächst mit, damit doppelte Releases desselben Tags nur einmal erscheinen
        .filter((n) => /^\d+\.\d+\.\d+$/.test(n.version) && !have.has(n.version) && have.add(n.version))
        .filter((n) => compareVersions(n.version, current) > 0 && compareVersions(n.version, latest) <= 0)
      if (updateState.version !== latest) return // inzwischen ist ein anderes Update gemeldet
      const all = [...notes, ...extra].sort((a, b) => compareVersions(b.version, a.version))
      // Bei 100 Releases kann auch die API-Seite voll sein
      setUpdateState({ notes: all, notesIncomplete: releases.length >= 100 })
    } catch (e) {
      console.error('Ältere Release-Notizen nicht geladen:', e?.message ?? e)
      if (updateState.version === latest) setUpdateState({ notesIncomplete: true })
    }
  }

  async function checkForUpdates(_manual) {
    if (FAKE === 'old') {
      onUpdateAvailable({
        version: app.getVersion(),
        releaseDate: new Date().toISOString(),
        releaseNotes: [{ version: app.getVersion(), note: '<p>Nur dieser Eintrag kam aus dem Feed, die älteren werden nachgeladen.</p>' }],
      })
      return { status: 'available', version: app.getVersion() }
    }
    if (FAKE) {
      onUpdateAvailable({
        version: '9.9.9',
        releaseDate: new Date().toISOString(),
        releaseNotes: [
          { version: '9.9.9', note: '<ul><li>✨ Testversion: neuer Update-Dialog</li><li>🐛 Fehler behoben</li></ul>' },
          { version: '9.9.8', note: '<p>Ältere Version, die du übersprungen hättest &amp; mehr.</p>' },
        ],
      })
      return { status: 'available', version: '9.9.9' }
    }
    if (!autoUpdater) return { status: 'dev' }
    if (updateState.status === 'downloading' || updateState.status === 'ready') return { status: 'available', version: updateState.version }
    try {
      const r = await autoUpdater.checkForUpdates()
      if (r?.isUpdateAvailable) return { status: 'available', version: r.updateInfo?.version }
      if (updateState.status === 'available') setUpdateState({ status: 'idle' })
      return { status: 'current' }
    } catch (e) {
      return { status: 'error', message: String(e?.message ?? e) }
    }
  }

  async function downloadUpdate() {
    if (updateState.status !== 'available' && updateState.status !== 'error') return
    setUpdateState({ status: 'downloading', percent: 0, message: undefined })
    if (FAKE) {
      for (let p = 10; p <= 100; p += 10) {
        await new Promise((r) => setTimeout(r, 250))
        setUpdateState({ percent: p })
      }
      setUpdateState({ status: 'ready' })
      return
    }
    try {
      await autoUpdater.downloadUpdate()
    } catch (e) {
      setUpdateState({ status: 'error', message: String(e?.message ?? e) })
    }
  }

  async function installUpdate() {
    if (updateState.status !== 'ready') return
    beforeInstall()
    if (FAKE) {
      console.log('[KLOVE_FAKE_UPDATE] Sicherung angelegt, jetzt würde installiert und neu gestartet.')
      app.quit()
      return
    }
    // still installieren und danach K-Love wieder starten
    autoUpdater.quitAndInstall(true, true)
  }

  ipcMain.handle('klove:check-updates', () => checkForUpdates(true))
  ipcMain.handle('klove:update-get-state', () => ({ ...updateState, currentVersion: currentVersion() }))
  ipcMain.handle('klove:update-download', () => downloadUpdate())
  ipcMain.handle('klove:update-install', () => installUpdate())

  if (FAKE) {
    setTimeout(() => checkForUpdates(false), 3000)
    return
  }
  if (!app.isPackaged) return
  try {
    autoUpdater = require('electron-updater').autoUpdater
  } catch (e) {
    console.error('electron-updater fehlt', e)
    return
  }
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false
  autoUpdater.fullChangelog = true

  autoUpdater.on('update-available', onUpdateAvailable)
  autoUpdater.on('download-progress', (p) => setUpdateState({ status: 'downloading', percent: Math.round(p.percent ?? 0) }))
  autoUpdater.on('update-downloaded', () => setUpdateState({ status: 'ready', percent: 100 }))
  autoUpdater.on('error', (err) => {
    console.error('Update-Fehler:', err?.message ?? err)
    // Fehler beim Prüfen im Hintergrund nicht anzeigen, nur beim Herunterladen
    if (updateState.status === 'downloading') setUpdateState({ status: 'error', message: String(err?.message ?? err) })
  })

  checkForUpdates(false)
  setInterval(() => checkForUpdates(false), 4 * 60 * 60 * 1000)
}

module.exports = { setupUpdater, normalizeNotes }
