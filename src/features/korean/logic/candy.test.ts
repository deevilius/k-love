import { describe, expect, it } from 'vitest'
import { CELLS, RAINBOW, SIZE, addSpecial, boardOf, canSwap, findMatches, makeBoard, playMove, possibleMoves, reshuffle, swapCells, type Board, type Special } from './candy'
import { CANDY_LEVELS, CANDY_NAMES, JAR_SIZE, applyTurn, candyUnlocked, goalsMet, moveIn, startRun, starsFor } from './candyLevels'
import { candyQuestion } from './candyQuestions'
import { seededRng, simulate } from './candySim'
import { applyActivity, gameOf } from './gamify'
import { emptyProgress, type HangulProgress } from './progress'

/** Brett ohne Treffer und ohne Züge aus Farben 10–14, darauf einzelne Felder setzen */
function board(set: Record<number, number> = {}, special: Record<number, Special> = {}): Board {
  const b = boardOf(Array.from({ length: CELLS }, (_, i) => set[i] ?? 10 + (((i % SIZE) + 2 * Math.floor(i / SIZE)) % 5)))
  for (const [i, s] of Object.entries(special)) b[Number(i)] = { ...b[Number(i)], special: s, color: s === 'rainbow' ? RAINBOW : b[Number(i)].color }
  return b
}
const at = (r: number, c: number) => r * SIZE + c
const rng = () => seededRng(7)

describe('Bonbon-Regen: Brett', () => {
  it('neue und gemischte Bretter haben keinen fertigen Treffer, aber einen Zug', () => {
    const r = rng()
    for (let k = 0; k < 60; k++) {
      const b = makeBoard(5 + (k % 2), r)
      for (const x of [b, reshuffle(b, 5 + (k % 2), r)]) {
        expect(findMatches(x)).toEqual([])
        expect(possibleMoves(x).length).toBeGreaterThan(0)
      }
    }
  })

  it('das Testbrett ist ohne Zug, und ein Tausch ohne Treffer zählt nicht', () => {
    expect(findMatches(board())).toEqual([])
    expect(possibleMoves(board())).toEqual([])
    expect(playMove(board(), 0, 1, 5, rng())).toBeUndefined()
  })

  it('nur Nachbarn lassen sich tauschen, auch nicht über den Rand', () => {
    const b = board({}, { 7: 'rainbow' })
    expect(canSwap(b, 7, 8)).toBe(false)
    expect(canSwap(b, 7, 6)).toBe(true)
  })

  it('findet genau die Züge, die einen Treffer ergeben', () => {
    const b = makeBoard(5, rng())
    const slow: [number, number][] = []
    for (let i = 0; i < CELLS; i++)
      for (const j of [i + 1, i + SIZE]) if (j < CELLS && !(j === i + 1 && j % SIZE === 0) && findMatches(swapCells(b, i, j)).length) slow.push([i, j])
    expect(possibleMoves(b)).toEqual(slow)
  })

  it('Kaskaden enden auch, wenn immer die gleiche Farbe nachkommt', () => {
    const b = board({ [at(7, 0)]: 0, [at(7, 1)]: 0, [at(6, 2)]: 0 })
    let n = 0
    const r = seededRng(3)
    const turn = playMove(b, at(6, 2), at(7, 2), 5, () => (n++ < 2000 ? 0 : r()))!
    expect(turn.steps.length).toBeLessThan(60)
    expect(findMatches(turn.board)).toEqual([])
  })
})

describe('Bonbon-Regen: Spezialbonbons', () => {
  const first = (cells: number[]) => findMatches(board(Object.fromEntries(cells.map((c) => [c, 0]))))[0]

  it('vier, fünf und Winkel ergeben Streifen, Regenbogen und Bombe', () => {
    expect(first([0, 1, 2]).special).toBeUndefined()
    expect(first([0, 1, 2, 3]).special).toBe('col')
    expect(first([0, 8, 16, 24]).special).toBe('row')
    expect(first([0, 1, 2, 3, 4]).special).toBe('rainbow')
    expect(first([0, 1, 2, 8, 16])).toMatchObject({ special: 'bomb', at: 0 })
  })

  it('das Spezialbonbon entsteht dort, wo getauscht wurde', () => {
    const b = board({ [at(7, 0)]: 0, [at(7, 1)]: 0, [at(7, 3)]: 0, [at(6, 2)]: 0 })
    const turn = playMove(b, at(6, 2), at(7, 2), 5, rng())!
    expect(turn.steps[0].created).toBe(1)
    expect(turn.steps[0].board[at(7, 2)]).toMatchObject({ color: 0, special: 'col' })
  })

  it('ein Streifen in der Reihe räumt die ganze Spalte', () => {
    const b = board({ [at(7, 0)]: 0, [at(7, 1)]: 0, [at(6, 2)]: 0 }, { [at(7, 1)]: 'col' })
    const { cleared } = playMove(b, at(6, 2), at(7, 2), 5, rng())!.steps[0]
    for (let r = 0; r < SIZE; r++) expect(cleared).toContain(at(r, 1))
  })

  const combo = (a: Special, b: Special | undefined) => playMove(board({}, { [at(3, 3)]: a, ...(b && { [at(3, 4)]: b }) }), at(3, 3), at(3, 4), 5, rng())!.steps[0]

  it('getauschte Spezialbonbons lösen beide aus', () => {
    expect(combo('row', 'col').cleared).toHaveLength(15)
    expect(combo('row', 'row').cleared).toHaveLength(8)
    expect(combo('bomb', 'bomb').cleared).toHaveLength(12)
    expect(combo('rainbow', 'rainbow').cleared).toHaveLength(CELLS)
  })

  it('der Regenbogen räumt genau die Farbe des Nachbarn', () => {
    const b = board({}, { [at(3, 3)]: 'rainbow' })
    const color = b[at(3, 4)].color
    const s = playMove(b, at(3, 3), at(3, 4), 5, rng())!.steps[0]
    expect(s.colors).toEqual({ [RAINBOW]: 1, [color]: b.filter((x) => x.color === color).length })
  })

  it('die Belohnung ersetzt ein gewöhnliches Bonbon', () => {
    const b = board({}, { 0: 'bomb' })
    const { board: next, at: i } = addSpecial(b, 'rainbow', () => 0)
    expect(i).toBe(1)
    expect(next[1]).toMatchObject({ color: RAINBOW, special: 'rainbow' })
    expect(next[0]).toBe(b[0])
  })
})

describe('Bonbon-Regen: Level', () => {
  it('Daten passen: eindeutige IDs, Ziele mit vorhandenen Sorten, steigende Sterne', () => {
    expect(CANDY_LEVELS).toHaveLength(30)
    expect(new Set(CANDY_LEVELS.map((l) => l.id)).size).toBe(30)
    for (const l of CANDY_LEVELS) {
      expect(l.score || l.collect || l.ice, l.id).toBeTruthy()
      expect(l.colors).toBeLessThanOrEqual(CANDY_NAMES.length)
      for (const c of Object.keys(l.collect ?? {})) expect(Number(c)).toBeLessThan(l.colors)
      if (l.ice) expect(l.ice.map((x) => x.length)).toEqual(Array(SIZE).fill(SIZE))
      expect(l.stars[1]).toBeGreaterThan(l.stars[0])
      expect(l.stars[0]).toBeGreaterThan(l.score ?? 0)
    }
  })

  it('jedes Level ist schaffbar', () => {
    for (const l of CANDY_LEVELS) {
      const won = Array.from({ length: 12 }, (_, i) => simulate(l, seededRng(i * 31 + 5))).filter((x) => x.won).length
      expect(won, `Level ${l.id}`).toBeGreaterThanOrEqual(3)
    }
  })

  it('ein Zug zählt Punkte, Farben, Eis und Glas', () => {
    const l = { ...CANDY_LEVELS[3], collect: { 0: 3 } }
    const run = { ...startRun(l, rng()), board: board({ [at(3, 2)]: 0, [at(3, 3)]: 0, [at(2, 4)]: 0 }) }
    const turn = moveIn(l, run, at(2, 4), at(3, 4), rng())!
    const next = applyTurn(run, turn, 1)
    expect(next).toMatchObject({ moves: l.moves - 1, score: 30, jar: 3, collected: { 0: 3 } })
    expect(next.ice).toHaveLength(run.ice.length - 3)
    expect(goalsMet(l, next)).toBe(false)
    expect(goalsMet(l, { ...next, ice: [] })).toBe(true)
    expect(applyTurn({ ...run, jar: 2 * JAR_SIZE - 1 }, turn).jar).toBeLessThan(2 * JAR_SIZE)
  })

  it('Sterne und Freischaltung', () => {
    const [a, b] = CANDY_LEVELS[0].stars
    expect([0, a, b].map((s) => starsFor(CANDY_LEVELS[0], s))).toEqual([1, 2, 3])
    expect([0, 1, 2].map((i) => candyUnlocked({ '1': 1 }, i))).toEqual([true, true, false])
  })
})

describe('Bonbon-Regen: Spielstand', () => {
  const win = (p: HangulProgress, score: number) => applyActivity(p, { candy: 1 }, '2026-12-23', 12, { candy: { id: '1', score } })

  it('Sterne sinken nie, alte Spielstände bekommen das Feld', () => {
    const { candy: _c, ...old } = gameOf(emptyProgress())
    void _c
    const p = { ...emptyProgress(), game: old } as HangulProgress
    expect(gameOf(p).candy).toEqual({})
    const first = win(p, 3)
    expect(first.badges.map((b) => b.id)).toContain('candy1')
    expect(gameOf(win(first.p, 1).p).candy).toEqual({ '1': 3 })
  })
})

describe('Bonbon-Regen: Fragen', () => {
  const day = '2026-12-23'
  const p: HangulProgress = {
    ...emptyProgress(),
    days: ['2026-12-22'],
    items: { ㅏ: 3, ㅓ: 3, 'm:물': 2, 's:밥': 1, 'h:물': 2 },
    due: { ㅏ: '2027-01-05', ㅓ: '2026-12-20', 'm:물': '2027-01-05', 's:밥': '2026-12-01', 'h:물': '2027-01-05' },
  }
  const none = { asked: [], retry: [] }

  it('Fälliges zuerst, nur Geübtes, nur zum Auswählen', () => {
    expect(candyQuestion(p, none, day, () => true, rng())?.itemId).toBe('ㅓ')
    const r = rng()
    const seen = new Set<string>()
    for (let i = 0; i < 80; i++) {
      const q = candyQuestion(p, { asked: ['ㅓ'], retry: [] }, day, () => false, r)!
      expect(q.type).toBe('choice')
      expect(q.options).toContain(q.answer)
      seen.add(q.itemId)
    }
    expect([...seen].sort()).toEqual(['m:물', 'ㅏ'])
  })

  it('Fehler kommen wieder, aber nicht direkt hintereinander', () => {
    expect(candyQuestion(p, { asked: ['ㅓ'], retry: ['ㅓ'] }, day, () => true, rng())?.itemId).not.toBe('ㅓ')
    expect(candyQuestion(p, { asked: ['ㅓ', 'ㅏ'], retry: ['ㅓ'] }, day, () => true, rng())?.itemId).toBe('ㅓ')
  })

  it('ist alles gefragt, geht es von vorn los; ohne Geübtes gibt es keine Frage', () => {
    expect(candyQuestion(p, { asked: Object.keys(p.items), retry: [] }, day, () => true, rng())).toBeDefined()
    expect(candyQuestion(emptyProgress(), none, day, () => true, rng())).toBeUndefined()
  })
})
