import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { clipId, SPEECH_VOICES } from '../features/korean/speech/clip'
import { DRAMA_WORDS, FEELING_WORDS, POLITE_WORDS } from '../features/korean/content/koreanContent'
import { greetingFor, partOfDay, wordOfDay } from './greeting'

describe('Begrüßung', () => {
  it('passt zur Tageszeit', () => {
    expect([4, 5, 10, 11, 16, 17, 21, 22, 0].map(partOfDay)).toEqual([
      'night', 'morning', 'morning', 'day', 'day', 'evening', 'evening', 'night', 'night',
    ])
    expect(greetingFor(8, '2026-11-28').title).toBe('Guten Morgen')
  })

  it('bleibt über den Tag gleich', () => {
    expect(greetingFor(18, '2026-11-28')).toEqual(greetingFor(21, '2026-11-28'))
    expect(wordOfDay('2026-11-28')).toEqual(wordOfDay('2026-11-28'))
  })

  it('grüßt im Weihnachtszauber festlich', () => {
    expect(greetingFor(8, '2026-12-04', true).title).toBe('Schöne Adventszeit')
    expect(greetingFor(20, '2026-12-24', true).title).toBe('Frohe Weihnachten')
    expect(greetingFor(20, '2026-12-31', true).title).toBe('Guten Rutsch')
    expect(greetingFor(10, '2027-01-02', true).title).toBe('Frohes neues Jahr')
    expect(greetingFor(8, '2026-12-04').title).toBe('Guten Morgen')
  })

  it('jedes Wort des Tages hat Aufnahmen in beiden Stimmen', () => {
    for (const v of SPEECH_VOICES) {
      const ids = new Set(JSON.parse(readFileSync(`public/audio/ko/${v}/index.json`, 'utf8')) as string[])
      for (const w of [...DRAMA_WORDS, ...POLITE_WORDS, ...FEELING_WORDS]) expect(ids.has(clipId(w.ko)), `${w.ko} (${v})`).toBe(true)
    }
  })
})
