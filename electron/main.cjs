// K-Love Desktop – Electron-Hauptprozess
const { app, BrowserWindow, protocol, net, shell, session, dialog, ipcMain, nativeTheme, screen, utilityProcess } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const { createImageCache } = require('./imageCache.cjs')
const { setupDatabase } = require('./dbIpc.cjs')
const { setupKi } = require('./ki.cjs')
const { setupAdblock } = require('./adblock.cjs')
const { setupYoutube } = require('./youtube.cjs')
const { setupUpdater } = require('./updater.cjs')
const { setupWindow } = require('./window.cjs')

const SCHEME = 'app'
const HOST = 'k-love'
const DIST = path.join(__dirname, '..', 'dist')
const DEV_URL = process.env.VITE_DEV_SERVER_URL

// Feste Herkunft (app://k-love) → IndexedDB bleibt über Updates erhalten
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
  // Poster-Zwischenspeicher (siehe imageCache.cjs)
  { scheme: 'klove-img', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
])

// Nur für Probeläufe: eigener Datenordner (z. B. eine Kopie der echten Daten), die installierte App bleibt unberührt.
// Auch „Dokumente“ umleiten: Dort liegen die Sicherungen, ein Probelauf darf sie weder lesen noch ergänzen oder aufräumen.
if (process.env.KLOVE_USER_DATA) {
  app.setPath('userData', process.env.KLOVE_USER_DATA)
  app.setPath('documents', path.join(process.env.KLOVE_USER_DATA, 'Dokumente'))
}

/** App-Fenster (siehe window.cjs) */
let mainWindow = null
/** Lokale Datenbank (siehe dbIpc.cjs) */
let database = null

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => mainWindow?.focus())
  app.whenReady().then(start)
}

function start() {
  protocol.handle(SCHEME, (req) => {
    const { pathname } = new URL(req.url)
    let file = path.normalize(path.join(DIST, decodeURIComponent(pathname)))
    if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(DIST, 'index.html')
    }
    return net.fetch(pathToFileURL(file).toString())
  })

  const images = createImageCache(path.join(app.getPath('userData'), 'poster-cache'), (url) => net.fetch(url))
  protocol.handle('klove-img', images.handle)
  setTimeout(() => void images.prune(), 60 * 1000)

  // YouTube verweigert Einbettungen ohne Referer (Fehler 153)
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://*.youtube-nocookie.com/*', 'https://*.youtube.com/*', 'https://*.googlevideo.com/*', 'https://*.ytimg.com/*'] },
    (details, cb) => {
      details.requestHeaders.Referer = 'https://k-love.app/'
      cb({ requestHeaders: details.requestHeaders })
    },
  )

  // Mikrofon nur für die eigenen Seiten (Nachsprechen im Koreanisch-Trainer) und nur Ton – keine Kamera, keine fremden Seiten.
  // Alle anderen Berechtigungen bleiben wie bisher (Electron-Standard).
  const devOrigin = DEV_URL ? new URL(DEV_URL).origin : undefined
  const isAppPage = (url) => !!url && (url.startsWith(`${SCHEME}://${HOST}`) || (!!devOrigin && url.startsWith(devOrigin)))
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb, details) => {
    if (permission !== 'media') return cb(true)
    const audioOnly = (details.mediaTypes ?? []).every((t) => t === 'audio')
    cb(isAppPage(details.requestingUrl) && audioOnly)
  })
  session.defaultSession.setPermissionCheckHandler((_wc, permission, origin) => permission !== 'media' || isAppPage(origin))

  const youtube = setupYoutube({ ipcMain, session })
  ipcMain.handle('klove:version', () => app.getVersion())
  // Für „Feedback senden“ – bewusst ohne Pfade oder Benutzernamen, das Issue ist öffentlich
  ipcMain.handle('klove:diagnostics', () => ({
    version: app.getVersion(),
    os: `Windows ${process.getSystemVersion()} (${process.arch})`,
    hasData: !!database?.hasData(),
    youtubeIssue: youtube.issue(),
  }))
  // Lokale Datenbank (SQLite) – der einzige Speicher. Ohne sie startet die App nicht,
  // damit nie auf einem leeren Stand gearbeitet wird.
  try {
    // Entwicklung (Vite-Server, andere Herkunft → andere IndexedDB) bekommt eine eigene Datenbank samt Sicherungen,
    // damit ein Testlauf nie den Umzug oder die Sicherungen der installierten App berührt
    const userData = app.getPath('userData')
    database = setupDatabase({
      ipcMain,
      dialog,
      shell,
      getWindow: () => mainWindow?.get() ?? null,
      dbDir: DEV_URL ? path.join(userData, 'Entwicklung') : userData,
      userData,
      documents: app.getPath('documents'),
      dev: !!DEV_URL,
    })
  } catch (e) {
    dialog.showErrorBox(
      'K-Love kann die Daten nicht öffnen',
      `${e?.message ?? e}\n\nEs wurde nichts gelöscht. Deine Sicherungen liegen im Ordner „Sicherungen“ (Dokumente\\K-Love) und bei den App-Daten.`,
    )
    app.exit(1)
    return
  }
  setupAdblock({ ipcMain, net, session, userData: app.getPath('userData'), database })
  app.on('will-quit', () => database?.shutdown())
  // Lokale KI (siehe ki.cjs) – ohne Klick des Nutzers passiert hier nichts
  const ki = setupKi({
    ipcMain,
    dir: path.join(app.getPath('userData'), 'ki'),
    fetchFn: (url, opts) => net.fetch(url, opts),
    starteProzess: (file) => utilityProcess.fork(file, [], { serviceName: 'K-Love KI' }),
    senden: (stand) => mainWindow?.send('klove:ki-stand', stand),
  })
  app.on('will-quit', () => void ki.shutdown())

  mainWindow = setupWindow({ BrowserWindow, nativeTheme, screen, shell, database, appOrigin: `${SCHEME}://${HOST}`, devUrl: DEV_URL })
  mainWindow.create()
  setupUpdater({
    app,
    ipcMain,
    net,
    send: mainWindow.send,
    beforeInstall: () => database.snapshotIfNeeded('vor-update', true),
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) mainWindow.create()
  })
}
