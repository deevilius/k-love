// Verbindet die lokale Datenbank (db.cjs) mit der Oberfläche und plant die Sicherungen.
// Die Datenbank ist der EINZIGE Speicher: auch Geräte-Einstellungen (Werbeblocker, Sicherungsordner)
// und die Fensterposition liegen darin. Alte Dateien werden nur einmalig gelesen (legacyFiles.cjs).
const path = require('node:path')
const fs = require('node:fs')
const { openStore, dumpFile } = require('./db.cjs')
const { readLegacyProfile, readLegacyPrefs, legacyProfileDir } = require('./legacyFiles.cjs')

/** Sicherung kurz nach einer Änderung … */
const AFTER_CHANGE = 5 * 1000
/** … aber höchstens so oft */
const MIN_GAP = 10 * 60 * 1000
/** Vollständige Prüfung der Datenbank */
const FULL_CHECK_EVERY = 7 * 86400000
/** Aus dem Netz geladene Zwischenspeicher – keine Nutzerdaten */
const isCacheTopic = (t) => t.startsWith('kv:discover.')
/**
 * Geräte-Einstellungen (gehören zu diesem Rechner): liegen in der internen Tabelle „meta“, nicht bei den
 * Nutzerdaten – so gilt eine frische Datenbank weiter als leer und der Umzug aus IndexedDB läuft.
 */
const DEVICE_KEY = 'device'

const pad = (n) => String(n).padStart(2, '0')
const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/**
 * @param {{
 *   ipcMain: Electron.IpcMain,
 *   dialog: Electron.Dialog,
 *   shell: Electron.Shell,
 *   getWindow: () => Electron.BrowserWindow | null,
 *   dbDir: string,
 *   userData: string,
 *   documents: string,
 *   dev: boolean,
 * }} deps
 */
function setupDatabase({ ipcMain, dialog, shell, getWindow, dbDir, userData, documents, dev }) {
  const defaultDir = dev ? dbDir : path.join(documents, 'K-Love')
  /** @type {ReturnType<typeof openStore> | null} */
  let store = null
  const device = () => (store?.getMeta(DEVICE_KEY) ?? {})
  /** Ordner, in dem „Sicherungen“ liegt (wählbar, z. B. OneDrive) */
  const baseDir = () => (dev ? dbDir : device().backupDir || defaultDir)
  const snapshotDir = () => path.join(baseDir(), 'Sicherungen')

  store = openStore(dbDir, {
    // Während der Reparatur ist die Datenbank noch nicht offen → Standardordner und Notfall-Kopie durchsuchen
    snapshotDirs: () => (store ? [snapshotDir(), path.join(defaultDir, 'Sicherungen')] : [path.join(defaultDir, 'Sicherungen')]),
    mirrorDir: path.join(dbDir, 'Sicherungen'),
  })

  const send = (channel, ...args) => getWindow()?.webContents.send(channel, ...args)
  let dirty = false
  let timer = null
  let lastSnapshotAt = Date.parse(store.status().lastSnapshot?.at ?? '') || 0
  let lastError = null
  let closed = false

  // ---------- einmalige Übernahme alter Einstellungsdateien (Dateien bleiben unverändert liegen) ----------
  if (!store.getMeta('import.files')) {
    const prefs = readLegacyPrefs(userData)
    const cfgDir = dev ? null : legacyProfileDir(userData, documents)
    const next = { ...device() }
    if (prefs && typeof prefs.adblock === 'boolean' && next.adblock === undefined) next.adblock = prefs.adblock
    if (cfgDir && cfgDir !== defaultDir && !next.backupDir) next.backupDir = cfgDir
    store.apply([], {
      [DEVICE_KEY]: next,
      'import.files': { at: new Date().toISOString() },
      ...(prefs?.window && !store.getMeta('window') ? { window: prefs.window } : {}),
    })
  }

  function patchDevice(changes) {
    const next = { ...device(), ...changes }
    store.setMeta(DEVICE_KEY, next)
    return next
  }

  function snapshotNow(reason) {
    clearTimeout(timer)
    timer = null
    try {
      const info = store.snapshot(reason)
      lastSnapshotAt = Date.now()
      dirty = false
      lastError = null
      return info
    } catch (e) {
      lastError = String(e?.message ?? e)
      console.error('Datenbank-Sicherung fehlgeschlagen', e)
      throw e
    }
  }

  function schedule() {
    dirty = true
    if (timer) return
    const wait = Math.max(AFTER_CHANGE, lastSnapshotAt + MIN_GAP - Date.now())
    timer = setTimeout(() => {
      timer = null
      if (!dirty) return
      try {
        snapshotNow('auto')
      } catch {
        /* vermerkt in lastError; nächster Versuch bei der nächsten Änderung */
      }
    }, wait)
  }

  // Wöchentliche vollständige Prüfung (die schnelle Prüfung läuft bei jedem Start)
  const lastFull = store.status().lastCheck
  if (!lastFull?.full || Date.now() - Date.parse(lastFull.at) > FULL_CHECK_EVERY) setTimeout(() => !closed && store.integrity(true), 30 * 1000)
  else store.integrity(false)

  function applyAndNotify(ops) {
    const topics = store.apply(ops)
    if (!topics.length) return
    send('klove:db-changed', topics)
    if (topics.some((t) => !isCacheTopic(t))) schedule()
  }

  const ALL = ['dramas', 'songs', 'playlists', 'kv']
  const handlers = {
    all: (table) => store.all(table),
    get: (table, id) => store.get(table, id),
    songsByDrama: (dramaId) => store.songsByDrama(dramaId),
    apply: (ops) => void applyAndNotify(ops),
    status: () => ({ ...store.status(), snapshotError: lastError, snapshotDir: snapshotDir() }),
    importLegacy: (payload) => {
      const back = store.importLegacy(payload)
      send('klove:db-changed', ALL)
      try {
        snapshotNow('nach-umzug')
      } catch {
        /* IndexedDB bleibt als Rückfall unangetastet */
      }
      return back
    },
    abortImport: () => {
      const kept = store.abortImport()
      send('klove:db-changed', ALL)
      return kept
    },
    exportAll: () => store.exportAll(),
    snapshots: () => store.snapshots(),
    readSnapshot: (name) => store.readSnapshot(name),
    snapshotNow: (reason) => snapshotNow(typeof reason === 'string' ? reason.slice(0, 30) : 'manuell'),
    integrity: () => store.integrity(true),
    /** Merker für einmalige Übernahmen (nur Schlüssel „import.…“) */
    getFlag: (key) => (typeof key === 'string' && key.startsWith('import.') ? (store.getMeta(key) ?? null) : null),
    setFlag: (key, value) => {
      if (typeof key !== 'string' || !key.startsWith('import.')) throw new Error('Unbekannter Merker')
      store.setMeta(key, value ?? true)
    },
    /** Altes JSON-Profil (nur lesen, für die einmalige Übernahme) */
    legacyProfile: () => readLegacyProfile(userData, documents),
    // ---------- Sicherungsordner ----------
    folder: () => ({ dir: baseDir(), snapshotDir: snapshotDir(), isDefault: baseDir() === defaultDir }),
    chooseFolder: async () => {
      const r = await dialog.showOpenDialog(getWindow(), {
        title: 'Ordner für deine K-Love-Sicherungen wählen',
        defaultPath: baseDir(),
        properties: ['openDirectory', 'createDirectory'],
      })
      if (!r.canceled && r.filePaths[0] && r.filePaths[0] !== baseDir()) {
        patchDevice({ backupDir: r.filePaths[0] })
        // im neuen Ordner sofort eine Sicherung anlegen
        try {
          snapshotNow('ordner-gewechselt')
        } catch {
          /* wird angezeigt */
        }
      }
      return handlers.folder()
    },
    openFolder: async () => {
      fs.mkdirSync(snapshotDir(), { recursive: true })
      return shell.openPath(snapshotDir())
    },
    /** Sicherung an einen frei gewählten Ort speichern (z. B. für einen neuen Rechner) */
    exportTo: async () => {
      const r = await dialog.showSaveDialog(getWindow(), {
        title: 'K-Love-Sicherung speichern',
        defaultPath: path.join(documents, `k-love-sicherung-${today()}.sqlite`),
        filters: [{ name: 'K-Love-Sicherung', extensions: ['sqlite'] }],
      })
      if (r.canceled || !r.filePath) return null
      return store.exportTo(r.filePath.toLowerCase().endsWith('.sqlite') ? r.filePath : `${r.filePath}.sqlite`)
    },
    /** Sicherung von irgendwo laden: K-Love-Datenbank (.sqlite) oder alte JSON-Sicherung (nur lesen) */
    openExternal: async () => {
      const r = await dialog.showOpenDialog(getWindow(), {
        title: 'K-Love-Sicherung laden',
        defaultPath: baseDir(),
        filters: [{ name: 'K-Love-Sicherung', extensions: ['sqlite', 'json'] }],
        properties: ['openFile'],
      })
      const file = r.filePaths?.[0]
      if (r.canceled || !file) return null
      const name = path.basename(file)
      if (file.toLowerCase().endsWith('.json')) return { name, kind: 'json', text: fs.readFileSync(file, 'utf8') }
      return { name, kind: 'db', dump: dumpFile(file) }
    },
  }

  for (const [name, fn] of Object.entries(handlers)) {
    ipcMain.handle(`klove:db-${name}`, (_e, ...args) => fn(...args))
  }

  return {
    store,
    /** Werbeblocker an/aus (Standard: an) */
    getAdblock: () => device().adblock !== false,
    setAdblock: (on) => patchDevice({ adblock: !!on }).adblock,
    getWindowState: () => store.getMeta('window') ?? null,
    setWindowState: (w) => !closed && store.setMeta('window', w),
    hasData: () => store.counts().dramas > 0,
    snapshotIfNeeded(reason, force = false) {
      if (!force && !dirty) return null
      try {
        return snapshotNow(reason)
      } catch {
        return null
      }
    },
    /** Beim Beenden: letzte Sicherung (falls nötig), WAL zurückschreiben, schließen */
    shutdown() {
      if (closed) return
      closed = true
      clearTimeout(timer)
      try {
        if (dirty) snapshotNow('beenden')
      } catch {
        /* Daten liegen trotzdem sicher in der Datenbank */
      }
      try {
        store.close()
      } catch (e) {
        console.error('Datenbank konnte nicht sauber geschlossen werden', e)
      }
    },
  }
}

module.exports = { setupDatabase }
