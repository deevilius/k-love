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
  // Lokale KI für Gespräche auf Koreanisch
  ki: {
    status: () => ipcRenderer.invoke('klove:ki-status'),
    herunterladen: () => ipcRenderer.invoke('klove:ki-herunterladen'),
    anhalten: () => ipcRenderer.invoke('klove:ki-anhalten'),
    loeschen: () => ipcRenderer.invoke('klove:ki-loeschen'),
    starten: () => ipcRenderer.invoke('klove:ki-starten'),
    vorbereiten: (anfrage) => ipcRenderer.invoke('klove:ki-vorbereiten', anfrage),
    antworten: (anfrage) => ipcRenderer.invoke('klove:ki-antworten', anfrage),
    abbrechen: () => ipcRenderer.invoke('klove:ki-abbrechen'),
    sprechen: (text, stimme) => ipcRenderer.invoke('klove:ki-sprechen', text, stimme),
    tempo: () => ipcRenderer.invoke('klove:ki-tempo'),
    onStand: (cb) => {
      const handler = (_e, stand) => cb(stand)
      ipcRenderer.on('klove:ki-stand', handler)
      return () => ipcRenderer.removeListener('klove:ki-stand', handler)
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
    getFlag: (key) => ipcRenderer.invoke('klove:db-getFlag', key),
    setFlag: (key, value) => ipcRenderer.invoke('klove:db-setFlag', key, value),
    legacyProfile: () => ipcRenderer.invoke('klove:db-legacyProfile'),
    folder: () => ipcRenderer.invoke('klove:db-folder'),
    chooseFolder: () => ipcRenderer.invoke('klove:db-chooseFolder'),
    openFolder: () => ipcRenderer.invoke('klove:db-openFolder'),
    exportTo: () => ipcRenderer.invoke('klove:db-exportTo'),
    openExternal: () => ipcRenderer.invoke('klove:db-openExternal'),
    onChange: (cb) => {
      const handler = (_e, topics) => cb(topics)
      ipcRenderer.on('klove:db-changed', handler)
      return () => ipcRenderer.removeListener('klove:db-changed', handler)
    },
  },
})
