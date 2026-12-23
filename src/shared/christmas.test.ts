import { describe, expect, it } from 'vitest'
import { isChristmasSeason } from './christmas'

describe('Weihnachtszeit', () => {
  it('läuft vom 1. Dezember bis 6. Januar', () => {
    expect(isChristmasSeason('2026-12-01')).toBe(true)
    expect(isChristmasSeason('2026-12-24')).toBe(true)
    expect(isChristmasSeason('2026-12-31')).toBe(true)
    expect(isChristmasSeason('2027-01-01')).toBe(true)
    expect(isChristmasSeason('2027-01-06')).toBe(true)
  })

  it('ist sonst aus', () => {
    expect(isChristmasSeason('2026-11-30')).toBe(false)
    expect(isChristmasSeason('2027-01-07')).toBe(false)
    expect(isChristmasSeason('2027-07-15')).toBe(false)
  })
})
