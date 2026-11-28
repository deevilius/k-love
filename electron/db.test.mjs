// Tests für die lokale Datenbank (electron/db.cjs) – echte SQLite-Dateien in einem Temp-Ordner
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { openStore, listSnapshots, snapshotsToKeep, verifyFile, DB_FILE, MARKER } = require('./db.cjs')

let dir, snapDir, store
const open = () => (store = openStore(dir, { snapshotDirs: () => [snapDir] }))
const drama = (id, extra = {}) => ({ id, title: `Drama ${id}`, genres: [], updatedAt: '2026-01-01T00:00:00.000Z', ...extra })

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'klove-db-'))
  snapDir = path.join(dir, 'Sicherungen')
})
afterEach(() => {
  try {
    store?.close()
  } catch {
    /* schon zu */
  }
  store = null
  fs.rmSync(dir, { recursive: true, force: true })
})

describe('Grundfunktionen', () => {
  it('speichert und liest Objekte unverändert', () => {
    open()
    const d = drama('a', { ratings: { story: 8 }, watchLog: { '2026-01-02': 2 }, notes: 'Ümlaute & 한글' })
    store.apply([{ op: 'put', table: 'dramas', value: d }])
    expect(store.get('dramas', 'a')).toEqual(d)
    expect(store.all('dramas')).toEqual([d])
  })

  it('liefert Songs eines Dramas sortiert', () => {
    open()
    store.apply([
      { op: 'put', table: 'songs', value: { id: 's2', dramaId: 'a', order: 1, title: 'B' } },
      { op: 'put', table: 'songs', value: { id: 's1', dramaId: 'a', order: 0, title: 'A' } },
      { op: 'put', table: 'songs', value: { id: 's3', dramaId: 'b', order: 0, title: 'C' } },
    ])
    expect(store.songsByDrama('a').map((s) => s.id)).toEqual(['s1', 's2'])
  })

  it('kv speichert beliebige JSON-Werte', () => {
    open()
    store.apply([{ op: 'put', table: 'kv', value: { key: 'settings', value: { autoOst: true, list: [1, 2] } } }])
    expect(store.get('kv', 'settings')).toEqual({ key: 'settings', value: { autoOst: true, list: [1, 2] } })
  })

  it('meldet geänderte Themen', () => {
    open()
    const topics = store.apply([
      { op: 'put', table: 'dramas', value: drama('a') },
      { op: 'put', table: 'kv', value: { key: 'hangul', value: {} } },
    ])
    expect(topics.sort()).toEqual(['dramas', 'kv:hangul'])
  })

  it('lehnt unbekannte Tabellen und Datensätze ohne ID ab', () => {
    open()
    expect(() => store.apply([{ op: 'put', table: 'sqlite_master', value: { id: 'x' } }])).toThrow(/Unbekannte Tabelle/)
    expect(() => store.apply([{ op: 'put', table: 'dramas', value: { title: 'ohne id' } }])).toThrow(/ohne id/)
    expect(() => store.all('dramas; DROP TABLE dramas')).toThrow(/Unbekannte Tabelle/)
  })
})

describe('Transaktionen', () => {
  it('schreibt bei einem Fehler mittendrin gar nichts', () => {
    open()
    store.apply([{ op: 'put', table: 'dramas', value: drama('alt') }])
    expect(() =>
      store.apply([
        { op: 'del', table: 'dramas', id: 'alt' },
        { op: 'put', table: 'dramas', value: drama('neu') },
        { op: 'put', table: 'dramas', value: { kaputt: true } },
      ]),
    ).toThrow()
    expect(store.all('dramas').map((d) => d.id)).toEqual(['alt'])
  })

  it('Daten überstehen Schließen und Neuöffnen', () => {
    open()
    store.apply([{ op: 'put', table: 'dramas', value: drama('a') }])
    store.close()
    open()
    expect(store.get('dramas', 'a')?.title).toBe('Drama a')
  })
})

describe('Sicherungen', () => {
  it('legt eine geprüfte Kopie an und kann sie lesen', () => {
    open()
    store.apply([{ op: 'put', table: 'dramas', value: drama('a') }])
    const info = store.snapshot('test')
    expect(info.counts.dramas).toBe(1)
    expect(verifyFile(path.join(snapDir, info.name))).toMatchObject({ dramas: 1 })
    expect(store.readSnapshot(info.name).dramas).toEqual([drama('a')])
    expect(store.status().lastSnapshot?.name).toBe(info.name)
  })

  it('liest nur Sicherungsdateien', () => {
    open()
    expect(() => store.readSnapshot('../k-love.sqlite')).toThrow(/Ungültiger Dateiname/)
  })

  it('räumt alte Kopien auf, behält aber Tages-, Wochen- und Monatsstände', () => {
    const now = new Date(2026, 10, 28, 12, 0, 0)
    const list = []
    // eine Kopie pro Stunde über 400 Tage
    for (let h = 0; h < 400 * 24; h += 6) {
      const d = new Date(now.getTime() - h * 3600000)
      list.push({ name: `n${h}`, date: d.toISOString() })
    }
    const keep = snapshotsToKeep(list, now)
    expect(keep.size).toBeLessThanOrEqual(10 + 7 + 4 + 12)
    expect(keep.has('n0')).toBe(true)
    // der älteste behaltene Stand ist fast ein Jahr alt
    const oldest = Math.max(...[...keep].map((n) => Number(n.slice(1))))
    expect(oldest).toBeGreaterThan(300 * 24)
  })

  it('löscht keine alte Kopie, wenn die neue nicht bestätigt werden kann', () => {
    open()
    store.apply([{ op: 'put', table: 'dramas', value: drama('a') }])
    for (let i = 0; i < 12; i++) store.snapshot('test', new Date(2026, 0, 1, 10, 0, i))
    const before = listSnapshots(snapDir).map((s) => s.name)
    // Zielordner unbeschreibbar machen: Datei statt Ordner
    const blocked = path.join(dir, 'blockiert')
    fs.writeFileSync(blocked, 'x')
    const s2 = openStore(path.join(dir, 'zweite'), { snapshotDirs: () => [path.join(blocked, 'sub')] })
    expect(() => s2.snapshot('test')).toThrow()
    s2.close()
    expect(listSnapshots(snapDir).map((s) => s.name)).toEqual(before)
  })
})

describe('Selbstheilung', () => {
  it('legt eine beschädigte Datei beiseite und spielt die neueste Sicherung ein', () => {
    open()
    store.apply([{ op: 'put', table: 'dramas', value: drama('a') }, { op: 'put', table: 'dramas', value: drama('b') }])
    store.snapshot('test')
    store.close()
    // Datei zerstören
    const file = path.join(dir, DB_FILE)
    const buf = fs.readFileSync(file)
    buf.fill(0x41, 0, Math.min(buf.length, 4096))
    fs.writeFileSync(file, buf)
    open()
    const st = store.status()
    expect(st.recovered).toMatchObject({ from: expect.stringMatching(/^k-love-/) })
    expect(store.all('dramas').map((d) => d.id).sort()).toEqual(['a', 'b'])
    // die kaputte Datei ist noch da
    expect(fs.readdirSync(dir).some((n) => n.startsWith('k-love.defekt-'))).toBe(true)
  })

  it('startet leer, wenn es keine Sicherung gibt – die kaputte Datei bleibt erhalten', () => {
    fs.writeFileSync(path.join(dir, DB_FILE), 'das ist keine datenbank '.repeat(200))
    open()
    expect(store.status()).toMatchObject({ empty: true, recovered: { from: null } })
    expect(fs.readdirSync(dir).some((n) => n.startsWith('k-love.defekt-'))).toBe(true)
  })
})

describe('Umzug aus IndexedDB', () => {
  const payload = {
    dramas: [drama('a'), drama('b')],
    songs: [{ id: 's1', dramaId: 'a', order: 0, title: 'X' }],
    playlists: [{ id: 'p1', name: 'Liste', songIds: ['s1'] }],
    kv: [
      { key: 'settings', value: { autoOst: true } },
      { key: 'tombstones', value: [] },
    ],
  }

  it('übernimmt alles in einem Schritt und merkt sich den Umzug', () => {
    open()
    expect(store.status()).toMatchObject({ migrated: false, empty: true })
    const back = store.importLegacy(payload)
    expect(back).toEqual(payload)
    expect(store.status()).toMatchObject({ migrated: true, empty: false })
    expect(fs.existsSync(path.join(dir, MARKER))).toBe(true)
  })

  it('verweigert den Umzug in eine nicht leere Datenbank', () => {
    open()
    store.apply([{ op: 'put', table: 'dramas', value: drama('x') }])
    expect(() => store.importLegacy(payload)).toThrow(/nicht leer/)
    expect(store.all('dramas').map((d) => d.id)).toEqual(['x'])
  })

  it('schreibt bei einem kaputten Datensatz gar nichts', () => {
    open()
    expect(() => store.importLegacy({ ...payload, songs: [...payload.songs, { title: 'ohne id' }] })).toThrow()
    expect(store.status()).toMatchObject({ migrated: false, empty: true })
  })

  it('Verwerfen legt die Datei beiseite und beginnt leer', () => {
    open()
    store.importLegacy(payload)
    const kept = store.abortImport()
    expect(kept).toMatch(/^k-love\.fehlgeschlagen-/)
    expect(store.status()).toMatchObject({ migrated: false, empty: true })
    expect(fs.existsSync(path.join(dir, kept))).toBe(true)
  })

  it('nach einer Reparatur ohne Sicherung bleibt der Umzug vermerkt (kein erneuter Import alter Daten)', () => {
    open()
    store.importLegacy(payload)
    store.close()
    fs.writeFileSync(path.join(dir, DB_FILE), 'kaputt'.repeat(1000))
    for (const ext of ['-wal', '-shm']) fs.rmSync(path.join(dir, DB_FILE + ext), { force: true })
    open()
    expect(store.status()).toMatchObject({ migrated: true, empty: true })
  })
})
