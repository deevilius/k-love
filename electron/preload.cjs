const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('klove', {
  getVersion: () => ipcRenderer.invoke('klove:version'),
  checkForUpdates: () => ipcRenderer.invoke('klove:check-updates'),
  diagnostics: () => ipcRenderer.invoke('klove:diagnostics'),
  adblock: {
    get: () => ipcRenderer.invoke('klove:adblock-get'),
    set: (enabled) => ipcRenderer.invoke('klove:adblock-set', !!enabled),
  },
  youtube: {
    findOst: (title) => ipcRenderer.invoke('klove:youtube-find-ost', title),
    playlistItems: (listId) => ipcRenderer.invoke('klove:youtube-playlist-items', listId),
  },
  update: {
    getState: () => ipcRenderer.invoke('klove:update-get-state'),
    download: () => ipcRenderer.invoke('klove:update-download'),
    install: () => ipcRenderer.invoke('klove:update-install'),
    onState: (cb) => {
      const handler = (_e, state) => cb(state)
      ipcRenderer.on('klove:update-state', handler)
      return () => ipcRenderer.removeListener('klove:update-state', handler)
    },
  },
  // Lokale Datenbank: nur benannte Operationen, kein freies SQL
  db: {
    all: (table) => ipcRenderer.invoke('klove:db-all', table),
    get: (table, id) => ipcRenderer.invoke('klove:db-get', table, id),
    songsByDrama: (dramaId) => ipcRenderer.invoke('klove:db-songsByDrama', dramaId),
    apply: (ops) => ipcRenderer.invoke('klove:db-apply', ops),
    status: () => ipcRenderer.invoke('klove:db-status'),
    importLegacy: (payload) => ipcRenderer.invoke('klove:db-importLegacy', payload),
    abortImport: () => ipcRenderer.invoke('klove:db-abortImport'),
    exportAll: () => ipcRenderer.invoke('klove:db-exportAll'),
    snapshots: () => ipcRenderer.invoke('klove:db-snapshots'),
    readSnapshot: (name) => ipcRenderer.invoke('klove:db-readSnapshot', name),
    snapshotNow: (reason) => ipcRenderer.invoke('klove:db-snapshotNow', reason),
    integrity: () => ipcRenderer.invoke('klove:db-integrity'),
    onChange: (cb) => {
      const handler = (_e, topics) => cb(topics)
      ipcRenderer.on('klove:db-changed', handler)
      return () => ipcRenderer.removeListener('klove:db-changed', handler)
    },
  },
  backup: {
    config: () => ipcRenderer.invoke('klove:backup-config'),
    setEnabled: (enabled) => ipcRenderer.invoke('klove:backup-set-enabled', enabled),
    chooseDir: () => ipcRenderer.invoke('klove:backup-choose-dir'),
    openDir: () => ipcRenderer.invoke('klove:backup-open-dir'),
    list: () => ipcRenderer.invoke('klove:backup-list'),
    read: (name) => ipcRenderer.invoke('klove:backup-read', name),
    write: (json, kind, force) => ipcRenderer.invoke('klove:backup-write', json, kind, !!force),
    /** Hauptprozess bittet vor dem Beenden um eine Sicherung */
    onRequest: (cb) => {
      const handler = async () => {
        try {
          await cb()
        } finally {
          ipcRenderer.send('klove:backup-done')
        }
      }
      ipcRenderer.on('klove:backup-now', handler)
      return () => ipcRenderer.removeListener('klove:backup-now', handler)
    },
  },
})
