import { describe, expect, it, vi } from 'vitest'

const started: string[] = []
const stopped: string[] = []
const fake = (name: string) => () => {
  started.push(name)
  return { stop: () => void stopped.push(name), setLevel: () => {} }
}
vi.mock('./lofi', () => ({ startLofi: fake('lofi') }))
vi.mock('./xmasSong', () => ({ startXmasSong: fake('xmas') }))

describe('Hintergrundmusik im Weihnachtszauber', () => {
  it('startet gleich mit dem Weihnachtssong und wechselt ohne Doppelung', async () => {
    const bgm = await import('./bgm')
    bgm.setXmasMusic(true)
    bgm.startBgmOnStartup()
    expect(started).toEqual(['xmas'])
    bgm.setXmasMusic(false)
    expect(stopped).toEqual(['xmas'])
    expect(started).toEqual(['xmas', 'lofi'])
  })
})
