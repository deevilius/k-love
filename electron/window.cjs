// Das App-Fenster: Größe merken, Links nach außen geben, Nachrichten an die Oberfläche
const path = require('node:path')

/** appOrigin: feste Herkunft der gebauten App, devUrl: Vite-Server (nur Entwicklung) */
function setupWindow({ BrowserWindow, nativeTheme, screen, shell, database, appOrigin, devUrl }) {
  let win = null

  /** Zuletzt benutzte Fenstergröße/-position – nur, wenn sie noch auf einen vorhandenen Bildschirm passt */
  function savedBounds() {
    const w = database.getWindowState()
    if (!w || !(w.width > 0) || !(w.height > 0)) return { width: 1280, height: 860 }
    const visible =
      typeof w.x === 'number' &&
      typeof w.y === 'number' &&
      screen.getAllDisplays().some(({ workArea: a }) => w.x < a.x + a.width - 80 && w.x + w.width > a.x + 80 && w.y >= a.y - 20 && w.y < a.y + a.height - 80)
    return visible ? { x: w.x, y: w.y, width: w.width, height: w.height, maximized: !!w.maximized } : { width: w.width, height: w.height, maximized: !!w.maximized }
  }

  function rememberBounds() {
    if (!win || win.isDestroyed() || win.isMinimized()) return
    const b = win.getNormalBounds()
    database.setWindowState({ ...b, maximized: win.isMaximized() })
  }

  function createWindow() {
    const { maximized, ...bounds } = savedBounds()
    win = new BrowserWindow({
      ...bounds,
      minWidth: 380,
      minHeight: 560,
      title: 'K-Love',
      icon: path.join(__dirname, '..', 'build', 'icon.png'),
      backgroundColor: nativeTheme.shouldUseDarkColors ? '#1a1220' : '#fff1f5',
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        sandbox: true,
        // Startmusik ohne vorherigen Klick abspielen
        autoplayPolicy: 'no-user-gesture-required',
      },
    })
    win.removeMenu()
    if (maximized) win.maximize()
    let boundsTimer
    const scheduleBounds = () => {
      clearTimeout(boundsTimer)
      boundsTimer = setTimeout(rememberBounds, 500)
    }
    for (const ev of ['resize', 'move', 'maximize', 'unmaximize']) win.on(ev, scheduleBounds)

    // Links mit target=_blank (YouTube-/Spotify-Suche, TMDB …) im normalen Browser öffnen
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:/i.test(url)) shell.openExternal(url)
      return { action: 'deny' }
    })
    win.webContents.on('will-navigate', (e, url) => {
      const internal = url.startsWith(appOrigin) || (devUrl && url.startsWith(devUrl))
      if (!internal) {
        e.preventDefault()
        if (/^https?:/i.test(url)) shell.openExternal(url)
      }
    })

    win.loadURL(devUrl || `${appOrigin}/index.html`)
    // Die letzte Sicherung macht der Hauptprozess beim Beenden selbst (will-quit → database.shutdown)
    win.on('close', () => {
      clearTimeout(boundsTimer)
      rememberBounds()
    })
    win.on('closed', () => (win = null))
  }

  return {
    get: () => win,
    create: createWindow,
    focus() {
      if (!win) return
      if (win.isMinimized()) win.restore()
      win.focus()
    },
    send(channel, data) {
      if (win && !win.isDestroyed()) win.webContents.send(channel, data)
    },
  }
}

module.exports = { setupWindow }
