// Tests für die Anbindung der Datenbank (ohne Electron: ipcMain, dialog und shell sind Attrappen)
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { setupDatabase } = require('./dbIpc.cjs')

let root, userData, documents, handlers, db, dialogAnswer

function setup() {
  handlers = {}
  db = setupDatabase({
    ipcMain: { handle: (ch, fn) => (handlers[ch.replace('klove:db-', '')] = (...a) => fn({}, ...a)) },
    dialog: { showOpenDialog: async () => dialogAnswer, showSaveDialog: async () => dialogAnswer },
    shell: { openPath: async () => '' },
    getWindow: () => null,
    dbDir: userData,
    userData,
    documents,
    dev: false,
  })
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'klove-ipc-'))
  userData = path.join(root, 'AppData')
  documents = path.join(root, 'Dokumente')
  fs.mkdirSync(userData, { recursive: true })
  fs.mkdirSync(documents, { recursive: true })
})
afterEach(() => {
  db?.shutdown()
  fs.rmSync(root, { recursive: true, force: true })
})

describe('Übernahme alter Einstellungsdateien', () => {
  it('übernimmt Werbeblocker, Fensterposition und Profilordner einmalig – die Dateien bleiben unverändert', () => {
    const prefs = JSON.stringify({ adblock: false, window: { x: 10, y: 20, width: 900, height: 700 } })
    const cfg = JSON.stringify({ dir: path.join(root, 'OneDrive', 'K-Love'), enabled: true })
    fs.writeFileSync(path.join(userData, 'prefs.json'), prefs)
    fs.writeFileSync(path.join(userData, 'backup-config.json'), cfg)
    setup()
    expect(db.getAdblock()).toBe(false)
    expect(db.getWindowState()).toMatchObject({ width: 900 })
    expect(handlers.folder().dir).toBe(path.join(root, 'OneDrive', 'K-Love'))
    expect(fs.readFileSync(path.join(userData, 'prefs.json'), 'utf8')).toBe(prefs)
    expect(fs.readFileSync(path.join(userData, 'backup-config.json'), 'utf8')).toBe(cfg)
    // spätere Änderungen landen nur in der Datenbank
    db.setAdblock(true)
    db.shutdown()
    setup()
    expect(db.getAdblock()).toBe(true)
    expect(fs.readFileSync(path.join(userData, 'prefs.json'), 'utf8')).toBe(prefs)
  })

  it('ohne alte Dateien: Werbeblocker an, Sicherungen in Dokumente\\K-Love\\Sicherungen', () => {
    setup()
    expect(db.getAdblock()).toBe(true)
    expect(handlers.folder()).toMatchObject({ snapshotDir: path.join(documents, 'K-Love', 'Sicherungen'), isDefault: true })
  })

  it('schreibt keine JSON-Dateien', () => {
    setup()
    handlers.apply([{ op: 'put', table: 'dramas', value: { id: 'a', title: 'A' } }])
    handlers.snapshotNow('test')
    db.setAdblock(false)
    db.setWindowState({ width: 1 })
    const all = (d) => fs.readdirSync(d, { recursive: true }).map(String)
    expect([...all(userData), ...all(documents)].filter((n) => n.endsWith('.json'))).toEqual([])
  })
})

describe('Altes Profil (nur lesen)', () => {
  it('liefert das alte Profil aus dem früheren Ordner', () => {
    fs.mkdirSync(path.join(documents, 'K-Love'))
    fs.writeFileSync(path.join(documents, 'K-Love', 'k-love-profil.json'), JSON.stringify({ app: 'k-love', version: 1, dramas: [{ id: 'x', title: 'X' }] }))
    setup()
    expect(JSON.parse(handlers.legacyProfile().text).dramas).toHaveLength(1)
  })
})

describe('Sicherung speichern und laden', () => {
  it('speichert eine geprüfte Kopie und lädt sie wieder', async () => {
    setup()
    handlers.apply([{ op: 'put', table: 'dramas', value: { id: 'a', title: 'A' } }])
    const target = path.join(root, 'stick', 'mein-k-love')
    fs.mkdirSync(path.dirname(target))
    dialogAnswer = { canceled: false, filePath: target }
    const r = await handlers.exportTo()
    expect(r).toMatchObject({ file: `${target}.sqlite`, counts: { dramas: 1 } })
    dialogAnswer = { canceled: false, filePaths: [`${target}.sqlite`] }
    const loaded = await handlers.openExternal()
    expect(loaded).toMatchObject({ kind: 'db', name: 'mein-k-love.sqlite' })
    expect(loaded.dump.dramas).toEqual([{ id: 'a', title: 'A' }])
  })

  it('lehnt eine Datei ab, die keine Datenbank ist', async () => {
    setup()
    const f = path.join(root, 'falsch.sqlite')
    fs.writeFileSync(f, 'nein')
    dialogAnswer = { canceled: false, filePaths: [f] }
    await expect(handlers.openExternal()).rejects.toThrow(/keine lesbare K-Love-Datenbank/)
  })

  it('Notfall-Kopie liegt zusätzlich bei den App-Daten', () => {
    setup()
    handlers.apply([{ op: 'put', table: 'dramas', value: { id: 'a', title: 'A' } }])
    const info = handlers.snapshotNow('test')
    expect(fs.existsSync(path.join(documents, 'K-Love', 'Sicherungen', info.name))).toBe(true)
    expect(fs.existsSync(path.join(userData, 'Sicherungen', info.name))).toBe(true)
  })
})

describe('Start mit leerer Datenbank', () => {
  it('die Übernahme alter Einstellungen lässt die Datenbank leer, damit der Umzug aus IndexedDB läuft', () => {
    fs.writeFileSync(path.join(userData, 'prefs.json'), JSON.stringify({ adblock: false, window: { width: 900, height: 700 } }))
    setup()
    expect(handlers.status()).toMatchObject({ empty: true, migrated: false })
    db.setAdblock(true)
    expect(handlers.status()).toMatchObject({ empty: true, migrated: false })
  })
})
