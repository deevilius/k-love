import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestBridge } from './testBridge'
import { getStore, setStore, sqliteStore } from './store'
import {
  addSong,
  deleteDrama,
  emptyDrama,
  episodeChanges,
  exportBackup,
  getSettings,
  getTombstones,
  kvGet,
  mergeTombstones,
  moveSong,
  removeRatingCategory,
  restoreBackup,
  saveDrama,
  saveSettings,
  stepEpisode,
  undoRestore,
  updateHangul,
  validateBackup,
  type Backup,
} from './repo'
import type { Drama, Song } from '../types'
import type { HangulProgress } from '../features/korean/logic/progress'

const backup = (b: Partial<Backup>): Backup => ({ app: 'k-love', version: 1, exportedAt: new Date().toISOString(), dramas: [], songs: [], playlists: [], settings: {}, ...b })
const drama = (p: Partial<Drama>) => emptyDrama({ title: 'Test', ...p })
const put = (table: 'dramas' | 'songs', value: object) => getStore().apply([{ op: 'put', table, value }])
const getDrama = (id: string) => getStore().get<Drama>('dramas', id)

let bridge: ReturnType<typeof createTestBridge>
beforeEach(() => {
  bridge = createTestBridge()
  setStore(sqliteStore(bridge.api))
})
afterEach(() => bridge.dispose())

describe('episodeChanges', () => {
  it('startet „Schaue gerade“ und setzt das Startdatum', () => {
    const c = episodeChanges(drama({ status: 'watchlist' }), 1, '2026-01-02')
    expect(c).toMatchObject({ currentEpisode: 1, status: 'watching', startedAt: '2026-01-02', watchLog: { '2026-01-02': 1 } })
  })

  it('setzt nach der letzten Folge „Fertig“', () => {
    const c = episodeChanges(drama({ status: 'watching', episodes: 16, currentEpisode: 15, startedAt: '2026-01-01' }), 1, '2026-02-01')
    expect(c).toMatchObject({ currentEpisode: 16, status: 'completed', finishedAt: '2026-02-01' })
  })

  it('geht nicht über die letzte Folge hinaus und nicht unter 0', () => {
    expect(episodeChanges(drama({ episodes: 16, currentEpisode: 16, status: 'watching' }), 1)).toEqual({})
    expect(episodeChanges(drama({ currentEpisode: 0 }), -1)).toEqual({})
  })

  it('−1 nimmt den Tageseintrag zurück und macht aus „Fertig“ wieder „Schaue gerade“', () => {
    const d = drama({ status: 'completed', episodes: 10, currentEpisode: 10, watchLog: { '2026-03-03': 1 } })
    const c = episodeChanges(d, -1, '2026-03-03')
    expect(c.currentEpisode).toBe(9)
    expect(c.status).toBe('watching')
    expect(c.watchLog).toEqual({})
  })
})

describe('Schreiben ohne verlorene Änderungen', () => {
  it('schnelle Doppelklicks zählen beide', async () => {
    const d = drama({ episodes: 16 })
    await saveDrama(d)
    await Promise.all([stepEpisode(d.id, 1), stepEpisode(d.id, 1), stepEpisode(d.id, 1)])
    expect((await getDrama(d.id))?.currentEpisode).toBe(3)
  })

  it('Einstellungen und Lernfortschritt überschreiben sich nicht gegenseitig', async () => {
    const answer = (p: HangulProgress) => ({ ...p, points: (p.points ?? 0) + 1 })
    await Promise.all([updateHangul(answer), saveSettings({ autoOst: false }), updateHangul(answer), saveSettings({ koAutoplay: true })])
    const s = await getSettings()
    expect(s.autoOst).toBe(false)
    expect(s.koAutoplay).toBe(true)
    expect((await kvGet<HangulProgress>('hangul'))?.points).toBe(2)
    // in Sicherungen steht der Lernstand weiterhin unter settings.hangul
    expect((await exportBackup()).settings.hangul?.points).toBe(2)
  })

  it('Songs verschieben ordnet neu', async () => {
    const d = drama({})
    await saveDrama(d)
    for (const t of ['A', 'B', 'C']) await addSong({ dramaId: d.id, title: t, url: 'u', source: 'other' })
    const [a] = await getStore().songsByDrama(d.id)
    await moveSong(d.id, a.id, 1)
    expect((await getStore().songsByDrama(d.id)).map((s: Song) => s.title)).toEqual(['B', 'A', 'C'])
  })
})

describe('Löschungen und Zusammenführen', () => {
  it('merkt sich gelöschte Dramen samt Songs', async () => {
    const d = drama({})
    await saveDrama(d)
    await addSong({ dramaId: d.id, title: 'Song', url: 'https://youtu.be/abc', source: 'youtube' })
    await deleteDrama(d.id)
    const t = await getTombstones()
    expect(t.filter((x) => x.kind === 'drama').map((x) => x.id)).toEqual([d.id])
    expect(t.filter((x) => x.kind === 'song')).toHaveLength(1)
    expect(await getStore().all('songs')).toEqual([])
  })

  it('holt ein hier gelöschtes Drama beim Zusammenführen nicht zurück', async () => {
    const d = drama({ updatedAt: '2026-01-01T00:00:00.000Z' })
    const old = backup({ dramas: [d] })
    await saveDrama(d)
    await deleteDrama(d.id)
    const r = await restoreBackup(old, 'merge')
    expect(r.added).toBe(0)
    expect(await getDrama(d.id)).toBeUndefined()
  })

  it('übernimmt ein Drama, das nach dem Löschen in der Sicherung geändert wurde', async () => {
    const d = drama({})
    await saveDrama(d)
    await deleteDrama(d.id)
    const newer = { ...d, updatedAt: new Date(Date.now() + 60_000).toISOString() }
    const r = await restoreBackup(backup({ dramas: [newer] }), 'merge')
    expect(r.added).toBe(1)
  })

  it('löscht hier, was in der Sicherung später gelöscht wurde', async () => {
    const d = drama({ updatedAt: '2026-01-01T00:00:00.000Z' })
    await put('dramas', d)
    const r = await restoreBackup(backup({ deleted: [{ kind: 'drama', id: d.id, at: new Date().toISOString() }] }), 'merge')
    expect(r.removed).toBe(1)
    expect(await getDrama(d.id)).toBeUndefined()
    // und Rückgängig holt es wieder
    await undoRestore()
    expect(await getDrama(d.id)).toBeDefined()
  })

  it('aktualisiert Songs, wenn die Sicherung neuer ist', async () => {
    const d = drama({})
    await put('dramas', d)
    await put('songs', { id: 's1', dramaId: d.id, title: 'Alt', url: 'u', source: 'other', order: 0, updatedAt: '2026-01-01T00:00:00.000Z' })
    const r = await restoreBackup(
      backup({ dramas: [d], songs: [{ id: 's1', dramaId: d.id, title: 'Neu', url: 'u', source: 'other', order: 0, updatedAt: '2026-02-01T00:00:00.000Z' }] }),
      'merge',
    )
    expect(r.songsUpdated).toBe(1)
    expect((await getStore().get<Song>('songs', 's1'))?.title).toBe('Neu')
  })

  it('Ersetzen übernimmt Lernstand und Oberflächen-Einstellungen, Rückgängig holt den alten Stand zurück', async () => {
    await saveDrama(drama({ id: 'hier' }))
    await updateHangul((p) => ({ ...p, points: 7 }))
    const b = backup({ dramas: [drama({ id: 'dort' })], settings: { hangul: { points: 99 } as HangulProgress }, ui: { 'klove.sort': '"title"' } })
    await restoreBackup(b, 'replace')
    expect((await getStore().all<Drama>('dramas')).map((d) => d.id)).toEqual(['dort'])
    expect((await kvGet<HangulProgress>('hangul'))?.points).toBe(99)
    expect(await kvGet('ui')).toEqual({ 'klove.sort': '"title"' })
    await undoRestore()
    expect((await getStore().all<Drama>('dramas')).map((d) => d.id)).toEqual(['hier'])
    expect((await kvGet<HangulProgress>('hangul'))?.points).toBe(7)
  })

  it('übernimmt denselben Song unter anderer ID nicht doppelt und biegt Playlists um', async () => {
    const d = drama({})
    await put('dramas', d)
    await put('songs', { id: 'hier', dramaId: d.id, title: 'OST', url: 'https://youtu.be/x', source: 'youtube', order: 0 })
    const r = await restoreBackup(
      backup({
        dramas: [d],
        songs: [
          { id: 'dort', dramaId: d.id, title: 'OST', url: 'https://youtu.be/x', source: 'youtube', order: 0 },
          { id: 'neu', dramaId: d.id, title: 'Anderer', url: 'https://youtu.be/y', source: 'youtube', order: 1 },
        ],
        playlists: [{ id: 'p', name: 'Liste', songIds: ['dort', 'neu'], createdAt: '', updatedAt: '' }],
      }),
      'merge',
    )
    expect(r).toMatchObject({ songsAdded: 1, songsSame: 1 })
    expect((await getStore().all<Song>('songs')).map((s) => s.id).sort()).toEqual(['hier', 'neu'])
    expect((await getStore().get<{ songIds: string[] }>('playlists', 'p'))?.songIds).toEqual(['hier', 'neu'])
  })

  it('exportiert Löschungen in der Sicherung', async () => {
    const d = drama({})
    await saveDrama(d)
    await deleteDrama(d.id)
    const b = await exportBackup()
    expect(validateBackup(JSON.parse(JSON.stringify(b))).deleted?.some((t) => t.id === d.id)).toBe(true)
  })

  it('mergeTombstones behält den jüngsten Zeitpunkt und wirft Altes weg', () => {
    const now = new Date().toISOString()
    const old = new Date(Date.now() - 400 * 86400000).toISOString()
    const m = mergeTombstones([{ kind: 'drama', id: 'a', at: '2026-01-01T00:00:00.000Z' }], [{ kind: 'drama', id: 'a', at: now }], [{ kind: 'song', id: 'x', at: old }])
    expect(m).toEqual([{ kind: 'drama', id: 'a', at: now }])
  })
})

describe('Bewertungskategorien', () => {
  it('entfernt die Noten einer gelöschten Kategorie aus allen Dramen', async () => {
    const d = drama({ ratings: { story: 8, c_x: 4 } })
    await put('dramas', d)
    await removeRatingCategory('c_x')
    expect((await getDrama(d.id))?.ratings).toEqual({ story: 8 })
  })
})
