import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { createTestBridge } from './testBridge'
import { db as legacyDb } from './db'
import { boot, getBootNotices } from './boot'
import { getStore } from './store'
import { dumpToBackup, exportBackup, kvGet } from './repo'
import type { Drama, Playlist, Song } from '../types'

type Bridge = ReturnType<typeof createTestBridge>
let bridge: Bridge
let written: { kind: string; json: string }[]
let profiles: Record<string, string>

function installWindow(api: Bridge['api']) {
  ;(globalThis as { window?: unknown }).window = {
    klove: {
      db: api,
      backup: {
        write: vi.fn(async (json: string, kind: string) => (written.push({ kind, json }), { name: kind, dir: '', skipped: false })),
        read: vi.fn(async (name: string) => {
          if (!(name in profiles)) throw new Error('nicht da')
          return profiles[name]
        }),
      },
    },
  }
}

/** Realistischer Bestand wie auf einem echten Rechner */
async function seedLegacy() {
  const dramas: Drama[] = Array.from({ length: 130 }, (_, i) => ({
    id: `d${i}`,
    title: `Drama ${i} – 사랑`,
    genres: ['Romanze'],
    actors: [],
    status: i % 3 ? 'completed' : 'watching',
    ratings: { story: i % 10, acting: 7 },
    favorite: i % 7 === 0,
    tags: [],
    watchLog: { '2026-05-01': 2 },
    notes: i === 5 ? 'Zeile 1\nZeile 2 "Anführung" \\ Backslash 🎬' : undefined,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: `2026-02-${String((i % 28) + 1).padStart(2, '0')}T10:00:00.000Z`,
  }))
  const songs: Song[] = Array.from({ length: 1791 }, (_, i) => ({
    id: `s${i}`,
    dramaId: `d${i % 130}`,
    title: `Song ${i}`,
    url: `https://www.youtube.com/watch?v=${i}`,
    source: 'youtube',
    order: Math.floor(i / 130),
    updatedAt: '2026-03-01T00:00:00.000Z',
  }))
  const playlists: Playlist[] = [{ id: 'p1', name: 'Lieblinge', songIds: ['s1', 's2', 's3'], createdAt: '2026-01-01', updatedAt: '2026-01-02' }]
  await legacyDb.dramas.bulkPut(dramas)
  await legacyDb.songs.bulkPut(songs)
  await legacyDb.playlists.bulkPut(playlists)
  await legacyDb.kv.bulkPut([
    {
      key: 'settings',
      value: { autoOst: true, lastBackupAt: '2026-11-01T00:00:00.000Z', hangul: { points: 42, srs: { ga: { s: 3, d: 5, lapses: 0, reps: 4 } }, items: { ga: 3 } } },
    },
    { key: 'tombstones', value: [{ kind: 'drama', id: 'weg', at: new Date().toISOString() }] },
    { key: 'discover.days.v2', value: { '2026-11-01': [1, 2, 3] } },
  ])
}

const legacySnapshot = async () => ({
  dramas: await legacyDb.dramas.toArray(),
  songs: await legacyDb.songs.toArray(),
  playlists: await legacyDb.playlists.toArray(),
  kv: await legacyDb.kv.toArray(),
})
const strip = <T extends { exportedAt: string }>(b: T) => ({ ...b, exportedAt: '' })

beforeEach(async () => {
  written = []
  profiles = {}
  await Promise.all([legacyDb.dramas.clear(), legacyDb.songs.clear(), legacyDb.playlists.clear(), legacyDb.kv.clear()])
  bridge = createTestBridge()
  installWindow(bridge.api)
})
afterEach(() => bridge.dispose())

describe('Umzug IndexedDB → lokale Datenbank', () => {
  it('übernimmt einen echten Bestand vollständig und unverändert', async () => {
    await seedLegacy()
    const before = await legacySnapshot()
    await boot()
    expect(getStore().kind).toBe('sqlite')
    // gleicher Inhalt wie vorher (im Sicherungsformat verglichen)
    expect(strip(await exportBackup())).toEqual(strip(JSON.parse(JSON.stringify(dumpToBackup(before)))))
    // Lernstand liegt jetzt unter eigenem Schlüssel, Einstellungen ohne ihn
    expect((await kvGet<{ points: number }>('hangul'))?.points).toBe(42)
    expect(await kvGet<Record<string, unknown>>('settings')).not.toHaveProperty('hangul')
    // Zwischenspeicher sind mit umgezogen
    expect(await kvGet('discover.days.v2')).toEqual({ '2026-11-01': [1, 2, 3] })
    // Kopie vor dem Umzug geschrieben
    const copy = written.find((w) => w.kind === 'pre-migration')
    expect(JSON.parse(copy!.json).dramas).toHaveLength(130)
    // IndexedDB unangetastet
    expect(await legacySnapshot()).toEqual(before)
    expect(await bridge.api.status()).toMatchObject({ migrated: true, counts: { dramas: 130, songs: 1791, playlists: 1 } })
  })

  it('zieht beim nächsten Start nicht noch einmal um', async () => {
    await seedLegacy()
    await boot()
    await legacyDb.dramas.put({ ...(await legacyDb.dramas.get('d1'))!, title: 'Später in IndexedDB geändert' })
    await boot()
    expect((await getStore().get<Drama>('dramas', 'd1'))?.title).toBe('Drama 1 – 사랑')
  })

  it('verwirft den Umzug bei einer Abweichung und arbeitet mit IndexedDB weiter', async () => {
    await seedLegacy()
    const before = await legacySnapshot()
    const real = bridge.api.importLegacy
    bridge.api.importLegacy = async (p) => {
      const back = await real(p)
      ;(back.dramas[3] as Drama).title = 'verfälscht'
      return back
    }
    const n = getBootNotices().length
    await boot()
    expect(getStore().kind).toBe('indexeddb')
    expect(getBootNotices().length).toBe(n + 1)
    expect(await bridge.api.status()).toMatchObject({ migrated: false, empty: true })
    expect(await legacySnapshot()).toEqual(before)
    expect(fs.readdirSync(bridge.dir).some((f) => f.startsWith('k-love.fehlgeschlagen-'))).toBe(true)
  })

  it('zieht nicht um, wenn ein Wert nicht verlustfrei gespeichert werden kann', async () => {
    await seedLegacy()
    await legacyDb.dramas.put({ ...(await legacyDb.dramas.get('d2'))!, startedAt: new Date() as unknown as string })
    const before = await legacySnapshot()
    await boot()
    expect(getStore().kind).toBe('indexeddb')
    expect(await bridge.api.status()).toMatchObject({ migrated: false, empty: true })
    expect(await legacySnapshot()).toEqual(before)
  })

  it('Neuinstallation: nichts umzuziehen, nur vermerkt', async () => {
    await boot()
    expect(getStore().kind).toBe('sqlite')
    expect(await bridge.api.status()).toMatchObject({ migrated: true, empty: true })
    expect(written).toEqual([])
  })

  it('nach einer Reparatur ohne Datenbank-Sicherung wird das JSON-Profil eingespielt', async () => {
    await seedLegacy()
    await boot()
    profiles['k-love-profil.json'] = JSON.stringify(await exportBackup())
    // Datenbank zerstören, keine Sicherungen vorhanden
    bridge.store.close()
    fs.rmSync(path.join(bridge.dir, 'Sicherungen'), { recursive: true, force: true })
    fs.writeFileSync(path.join(bridge.dir, 'k-love.sqlite'), 'kaputt'.repeat(500))
    for (const ext of ['-wal', '-shm']) fs.rmSync(path.join(bridge.dir, `k-love.sqlite${ext}`), { force: true })
    const dir = bridge.dir
    bridge = createTestBridge(dir)
    installWindow(bridge.api)
    await boot()
    expect(getStore().kind).toBe('sqlite')
    expect((await getStore().all('dramas')).length).toBe(130)
    expect((await kvGet<{ points: number }>('hangul'))?.points).toBe(42)
  })
})
