import { describe, expect, it } from 'vitest'
import { addDays, cardFromLevel, daysBetween, gradeFor, levelFor, review } from './srs'

describe('Adaptive Wiederholung', () => {
  it('erste Antwort: falsch heute, geraten/richtig morgen, schnell übermorgen', () => {
    expect(review(undefined, 0, '2026-11-28').due).toBe('2026-11-28')
    expect(review(undefined, 1, '2026-11-28').due).toBe('2026-11-29')
    expect(review(undefined, 2, '2026-11-28').due).toBe('2026-11-29')
    expect(review(undefined, 3, '2026-11-28').due).toBe('2026-11-30')
  })

  it('pünktlich gewusst: der Abstand wächst', () => {
    let c = review(undefined, 2, '2026-11-28')
    const intervals: number[] = []
    let day = '2026-11-28'
    for (let i = 0; i < 5; i++) {
      day = c.due!
      const before = c.due!
      c = review(c, 2, day)
      intervals.push(daysBetween(before, c.due!))
    }
    for (let i = 1; i < intervals.length; i++) expect(intervals[i]).toBeGreaterThan(intervals[i - 1])
  })

  it('schnell und sicher wächst stärker als nur richtig, geraten am wenigsten', () => {
    const base = review(review(undefined, 2, '2026-11-01'), 2, '2026-11-02')
    const day = base.due!
    const easy = review(base, 3, day).s
    const good = review(base, 2, day).s
    const hard = review(base, 1, day).s
    expect(easy).toBeGreaterThan(good)
    expect(good).toBeGreaterThan(hard)
    expect(hard).toBeGreaterThanOrEqual(base.s)
  })

  it('am selben Tag wiederholt (Pauken) bringt nur wenig', () => {
    const c = review(review(undefined, 2, '2026-11-01'), 2, '2026-11-02')
    const sameDay = review(c, 2, '2026-11-02')
    const onTime = review(c, 2, c.due!)
    expect(sameDay.s).toBeLessThan(onTime.s)
    expect(sameDay.s).toBeGreaterThan(c.s)
  })

  it('falsch: halbiert (höchstens 3 Tage), wird schwerer, ist sofort dran', () => {
    let c = review(undefined, 2, '2026-11-01')
    for (let i = 0; i < 6; i++) c = review(c, 2, c.due!)
    expect(c.s).toBeGreaterThan(10)
    const lapse = review(c, 0, c.due!)
    expect(lapse.s).toBeLessThanOrEqual(3)
    expect(lapse.d).toBeGreaterThan(c.d)
    expect(lapse.due).toBe(c.due)
    expect(lapse.lapses).toBe(1)
  })

  it('Lernstand 0–5 aus der Stabilität, alte Lernstände übernehmen', () => {
    expect(levelFor(0)).toBe(0)
    expect(levelFor(1)).toBe(1)
    expect(levelFor(4.5)).toBe(3)
    expect(levelFor(30)).toBe(5)
    for (let l = 0; l <= 5; l++) expect(levelFor(cardFromLevel(l).s)).toBe(l)
  })

  it('Bewertung aus Zeit und „geraten“', () => {
    expect(gradeFor(false, 500, 3000)).toBe(0)
    expect(gradeFor(true, 500, 3000)).toBe(3)
    expect(gradeFor(true, 5000, 3000)).toBe(2)
    expect(gradeFor(true, 500, 3000, true)).toBe(1)
  })

  it('Kalender', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysBetween('2026-11-28', '2026-12-05')).toBe(7)
    // Zeitumstellung Ende März
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2)
  })
})
