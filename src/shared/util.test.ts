import { describe, expect, it } from 'vitest'
import { avgRating, localDay } from './util'

describe('localDay', () => {
  it('nimmt das lokale Datum, nicht UTC', () => {
    // 00:30 Uhr Ortszeit ist in Deutschland in UTC noch der Vortag
    expect(localDay(new Date(2026, 5, 1, 0, 30))).toBe('2026-06-01')
    expect(localDay(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })
})

describe('avgRating', () => {
  it('mittelt alle Kategorien, auch eigene', () => {
    expect(avgRating({ ratings: { story: 8, c_abc: 6 } })).toBe(7)
    expect(avgRating({ ratings: { story: 7, acting: 8, ending: 8 } })).toBe(7.7)
    expect(avgRating({ ratings: {} })).toBeUndefined()
  })
})
