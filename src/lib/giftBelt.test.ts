import { describe, expect, it } from 'vitest'
import { GIFT_LIVES, LISTEN_FROM, MAX_SINCE_WISH, beltSpeed, fitsWish, giftPool, giftReady, nextGift, nextWish } from './giftBelt'
import type { GameCard } from './hangul'

const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

const cards: GameCard[] = [
  { ko: '선물', de: 'Geschenk' },
  { ko: '눈', de: 'Schnee' },
  { ko: '트리', de: 'Weihnachtsbaum' },
  { ko: '사랑해', de: 'Ich liebe dich' },
  { ko: '고마워', de: 'Danke' },
  { ko: '라면', de: 'Instantnudeln' },
  { ko: '캐럴', de: 'Weihnachtslied' },
  { ko: 'ㄱ', de: 'g/k' },
]

describe('Geschenke-Fließband', () => {
  it('nimmt Wörter statt Zeichen und lässt Weihnachtswörter öfter vorkommen', () => {
    const pool = giftPool(cards)
    expect(pool.some((c) => c.ko === 'ㄱ')).toBe(false)
    expect(pool.filter((c) => c.ko === '선물')).toHaveLength(2)
    expect(pool.filter((c) => c.ko === '라면')).toHaveLength(1)
    expect(pool.filter((c) => c.ko === '눈')).toHaveLength(2)
    // Mit wenigen Wörtern kommen die Zeichen dazu
    expect(giftPool(cards.slice(4)).some((c) => c.ko === 'ㄱ')).toBe(true)
  })

  it('braucht mindestens vier verschiedene Bedeutungen', () => {
    expect(giftReady(cards.slice(0, 3))).toBe(false)
    expect(giftReady(cards.slice(0, 4))).toBe(true)
  })

  it('der Wunsch kommt spätestens nach ein paar anderen Geschenken, andere passen nie zum Wunsch', () => {
    const pool = giftPool(cards)
    const rng = seeded(7)
    for (let round = 0; round < 50; round++) {
      const wish = nextWish(pool, round, undefined, rng).card
      let since = 0
      let seen = false
      for (let i = 0; i < MAX_SINCE_WISH && !seen; i++) {
        const g = nextGift(pool, wish, false, since, rng)
        if (fitsWish(g, wish)) seen = true
        else since++
      }
      expect(seen).toBe(true)
      // Liegt der Wunsch schon auf dem Band, kommen nur andere
      for (let i = 0; i < 10; i++) expect(fitsWish(nextGift(pool, wish, true, 0, rng), wish)).toBe(false)
    }
  })

  it('Wünsche wechseln, Hör-Wünsche erst später, Tempo steigt bis zu einer Grenze', () => {
    const pool = giftPool(cards)
    const rng = seeded(3)
    let prev: GameCard | undefined
    for (let i = 0; i < 40; i++) {
      const w = nextWish(pool, 0, prev, rng)
      expect(w.card.de).not.toBe(prev?.de)
      expect(w.listen).toBe(false)
      prev = w.card
    }
    const later = Array.from({ length: 40 }, () => nextWish(pool, LISTEN_FROM, undefined, rng))
    expect(later.some((w) => w.listen)).toBe(true)
    expect(later.some((w) => !w.listen)).toBe(true)
    expect(nextWish(pool, 99, undefined, rng, false).listen).toBe(false)
    expect(beltSpeed(10)).toBeGreaterThan(beltSpeed(0))
    expect(beltSpeed(1000)).toBe(beltSpeed(2000))
    expect(GIFT_LIVES).toBe(3)
  })
})
