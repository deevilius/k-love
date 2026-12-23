// Tests für die aus main.cjs herausgelösten Teile: Updates und YouTube-Auswertung (Electron wird nachgestellt)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { normalizeNotes, setupUpdater } = require('./updater.cjs')
const { setupYoutube } = require('./youtube.cjs')

const fakeIpc = () => {
  const handlers = {}
  return { handle: (name, fn) => (handlers[name] = fn), call: (name, ...args) => handlers[name]({}, ...args) }
}

describe('normalizeNotes', () => {
  it('neueste Version zuerst, als reiner Text', () => {
    const notes = normalizeNotes({ releaseNotes: [{ version: '0.9.0', note: '<p>Alt</p>' }, { version: '0.10.0', note: '<p>Neu &amp; gut</p>' }, { note: 'ohne Version' }] })
    expect(notes).toEqual([{ version: '0.10.0', text: 'Neu & gut' }, { version: '0.9.0', text: 'Alt' }])
  })
  it('einzelner Text und fehlende Angaben', () => {
    expect(normalizeNotes({ version: '1.0.0', releaseNotes: '<p>Hallo</p>' })).toEqual([{ version: '1.0.0', text: 'Hallo' }])
    expect(normalizeNotes(undefined)).toEqual([])
  })
})

describe('Update-Ablauf (KLOVE_FAKE_UPDATE)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubEnv('KLOVE_FAKE_UPDATE', '1')
    vi.spyOn(console, 'log').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('lädt und installiert erst auf Wunsch und sichert vorher', async () => {
    const ipcMain = fakeIpc()
    const ablauf = []
    const send = vi.fn()
    const app = { isPackaged: false, getVersion: () => '1.0.0', quit: () => ablauf.push('beenden') }
    setupUpdater({ app, ipcMain, net: {}, send, beforeInstall: () => ablauf.push('sichern') })

    await ipcMain.call('klove:update-install') // noch nichts geladen → passiert nichts
    expect(ablauf).toEqual([])

    await vi.advanceTimersByTimeAsync(3000)
    expect(ipcMain.call('klove:update-get-state')).toMatchObject({ status: 'available', version: '9.9.9', currentVersion: '1.0.0' })

    const laden = ipcMain.call('klove:update-download')
    await vi.advanceTimersByTimeAsync(3000)
    await laden
    expect(send).toHaveBeenLastCalledWith('klove:update-state', expect.objectContaining({ status: 'ready', percent: 100 }))

    await ipcMain.call('klove:update-install')
    expect(ablauf).toEqual(['sichern', 'beenden'])
  })
})

describe('YouTube', () => {
  const page = (data) => `<script>var ytInitialData = ${JSON.stringify({ contents: data })};</script>`
  const video = (id, title) => ({ videoRenderer: { videoId: id, title: { runs: [{ text: title }] } } })
  const setup = (...pages) => {
    const ipcMain = fakeIpc()
    const fetch = vi.fn(async () => {
      const next = pages.shift()
      return typeof next === 'number' ? { ok: false, status: next } : { ok: true, text: async () => next }
    })
    const youtube = setupYoutube({ ipcMain, session: { fromPartition: () => ({ cookies: { set: async () => {} }, fetch }) } })
    return { ipcMain, fetch, youtube }
  }
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}))
  afterEach(() => vi.restoreAllMocks())

  it('nimmt die erste passende OST-Playlist, altes und neues Format', async () => {
    const alt = setup(page([{ playlistRenderer: { playlistId: 'A', title: { simpleText: 'Goblin Clips' } } }, { playlistRenderer: { playlistId: 'B', title: { simpleText: 'Goblin (도깨비) OST' } } }]))
    expect(await alt.ipcMain.call('klove:youtube-find-ost', 'Goblin')).toEqual({ kind: 'playlist', id: 'B', title: 'Goblin (도깨비) OST' })
    const neu = setup(page({ lockupViewModel: { contentId: 'C', contentType: 'LOCKUP_CONTENT_TYPE_PLAYLIST', metadata: { lockupMetadataViewModel: { title: { content: 'Goblin Soundtrack' } } } } }))
    expect(await neu.ipcMain.call('klove:youtube-find-ost', 'Goblin')).toMatchObject({ id: 'C' })
  })

  it('sonst ein OST-Video, lieber nichts als etwas Falsches', async () => {
    const treffer = setup(page({}), page([video('x', 'Anderes Drama OST'), video('y', 'Goblin OST Part 1')]))
    expect(await treffer.ipcMain.call('klove:youtube-find-ost', 'Goblin')).toMatchObject({ kind: 'video', id: 'y' })
    const nichts = setup(page({}), page([video('x', 'Anderes Drama OST')]))
    expect(await nichts.ipcMain.call('klove:youtube-find-ost', 'Goblin')).toBeNull()
    expect(nichts.youtube.issue()).toBeNull()
  })

  it('merkt sich Probleme für „Fehler melden“', async () => {
    const { ipcMain, youtube } = setup('<html></html>', 429)
    expect(await ipcMain.call('klove:youtube-find-ost', 'Goblin')).toBeNull()
    expect(youtube.issue()).toContain('HTTP 429')
  })

  it('Playlist-Inhalt: ohne Doppelte, ungültige Kennungen werden nicht abgefragt', async () => {
    const eintrag = (id) => ({ playlistVideoRenderer: { videoId: id, title: { simpleText: `Lied ${id}` }, shortBylineText: { simpleText: 'Kanal' } } })
    const { ipcMain, fetch } = setup(page([eintrag('1'), eintrag('1'), eintrag('2')]))
    expect(await ipcMain.call('klove:youtube-playlist-items', '../falsch')).toEqual([])
    expect(fetch).not.toHaveBeenCalled()
    expect(await ipcMain.call('klove:youtube-playlist-items', 'PL1234567890')).toEqual([
      { id: '1', title: 'Lied 1', channel: 'Kanal' },
      { id: '2', title: 'Lied 2', channel: 'Kanal' },
    ])
  })
})
