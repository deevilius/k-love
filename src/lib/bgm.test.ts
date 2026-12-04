import { describe, expect, it, vi } from 'vitest'

const started: string[] = []
const stopped: string[] = []
vi.mock('./lofi', () => {
  const LOFI = { name: 'lofi' }
  const XMAS = { name: 'xmas' }
  return {
    LOFI,
    XMAS,
    startLofi: (_end: () => void, _level: number, song: { name: string }) => {
      started.push(song.name)
      return { stop: () => stopped.push(song.name), setLevel: () => {} }
    },
  }
})

describe('Hintergrundmusik im Weihnachtszauber', () => {
  it('startet gleich mit dem Weihnachtslied und wechselt ohne Doppelung', async () => {
    const bgm = await import('./bgm')
    bgm.setXmasMusic(true)
    bgm.startBgmOnStartup()
    expect(started).toEqual(['xmas'])
    bgm.setXmasMusic(false)
    expect(stopped).toEqual(['xmas'])
    expect(started).toEqual(['xmas', 'lofi'])
  })
})
