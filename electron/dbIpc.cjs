// Verbindet die lokale Datenbank (db.cjs) mit der Oberfläche und plant die Sicherungen.
const path = require('node:path')
const { openStore } = require('./db.cjs')

/** Sicherung kurz nach einer Änderung … */
const AFTER_CHANGE = 5 * 1000
/** … aber höchstens so oft */
const MIN_GAP = 10 * 60 * 1000
/** Vollständige Prüfung der Datenbank */
const FULL_CHECK_EVERY = 7 * 86400000
/** Aus dem Netz geladene Zwischenspeicher – keine Nutzerdaten */
const isCacheTopic = (t) => t.startsWith('kv:discover.')

/**
 * @param {{ ipcMain: Electron.IpcMain, userData: string, snapshotDirs: () => string[], send: (channel: string, ...args: unknown[]) => void }} deps
 */
function setupDatabase({ ipcMain, userData, snapshotDirs, send }) {
  const store = openStore(userData, { snapshotDirs })
  let dirty = false
  let timer = null
  let lastSnapshotAt = Date.parse(store.status().lastSnapshot?.at ?? '') || 0
  let lastError = null
  let closed = false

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
      if (dirty) {
        try {
          snapshotNow('auto')
        } catch {
          /* vermerkt in lastError, nächster Versuch bei der nächsten Änderung */
        }
      }
    }, wait)
  }

  // Wöchentliche vollständige Prüfung (die schnelle Prüfung läuft bei jedem Start)
  const lastFull = store.status().lastCheck
  if (!lastFull?.full || Date.now() - Date.parse(lastFull.at) > FULL_CHECK_EVERY) setTimeout(() => store.integrity(true), 30 * 1000)
  else store.integrity(false)

  function applyAndNotify(ops) {
    const topics = store.apply(ops)
    if (topics.length) {
      send('klove:db-changed', topics)
      // Zwischenspeicher für Entdecken (aus dem Netz geladen) brauchen keine eigene Sicherung
      if (topics.some((t) => !isCacheTopic(t))) schedule()
    }
  }

  const handlers = {
    all: (table) => store.all(table),
    get: (table, id) => store.get(table, id),
    songsByDrama: (dramaId) => store.songsByDrama(dramaId),
    apply: (ops) => void applyAndNotify(ops),
    status: () => ({ ...store.status(), snapshotError: lastError }),
    importLegacy: (payload) => {
      const back = store.importLegacy(payload)
      send('klove:db-changed', ['dramas', 'songs', 'playlists', 'kv'])
      try {
        snapshotNow('nach-umzug')
      } catch {
        /* JSON-Profil und IndexedDB bleiben als Rückfall */
      }
      return back
    },
    abortImport: () => {
      const kept = store.abortImport()
      send('klove:db-changed', ['dramas', 'songs', 'playlists', 'kv'])
      return kept
    },
    exportAll: () => store.exportAll(),
    snapshots: () => store.snapshots(),
    readSnapshot: (name) => store.readSnapshot(name),
    snapshotNow: (reason) => snapshotNow(typeof reason === 'string' ? reason.slice(0, 30) : 'manuell'),
    integrity: () => store.integrity(true),
  }

  for (const [name, fn] of Object.entries(handlers)) {
    ipcMain.handle(`klove:db-${name}`, (_e, ...args) => fn(...args))
  }

  return {
    store,
    /** Vor Update/Wiederherstellung: Sicherung erzwingen (Fehler werden gemeldet, nicht geworfen) */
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

/** Zielordner der Sicherungen: im Profilordner (wenn aktiv), sonst bei den App-Daten. Gesucht wird in beiden. */
function snapshotDirsFor(cfg, userData) {
  const inProfile = path.join(cfg.dir, 'Sicherungen')
  const local = path.join(userData, 'Sicherungen')
  return cfg.enabled ? [inProfile, local] : [local, inProfile]
}

module.exports = { setupDatabase, snapshotDirsFor }
