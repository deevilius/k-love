/** Mischen und Auswählen: Einträge ziehen, Antworten mit Ablenkern zusammenstellen. */

import { ROUND_SIZE, MAX_LEVEL } from './lessons'
import type { HangulProgress, Difficulty } from './progress'

export type Rng = () => number

export const shuffle = <T>(list: T[], rng: Rng): T[] => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Antworten je Auswahlfrage – je nach Schwierigkeit 3, 4 oder 5.
 * Wird nur während makeRound/makeMix umgestellt (withDifficulty), sonst immer 4.
 */
let optionCount = 4
const OPTION_COUNT: Record<Difficulty, number> = { easy: 3, normal: 4, hard: 5 }

/** max: höchstens so viele Antworten (Schrift-Stufen: 4, damit Hangul in Ruhe sitzen kann) */
export function withDifficulty<T>(d: Difficulty, fn: () => T, max = Infinity): T {
  const before = optionCount
  optionCount = Math.min(max, OPTION_COUNT[d])
  try {
    return fn()
  } finally {
    optionCount = before
  }
}

/** Antwort + verschiedene Ablenker, gemischt. prefer: Ablenker, die auf jeden Fall dabei sein sollen (höchstens zwei) */
export function options(answer: string, pool: string[], rng: Rng, prefer: string[] = []): string[] {
  const n = optionCount
  const preferred = shuffle([...new Set(prefer.filter((x) => x !== answer && pool.includes(x)))], rng).slice(0, Math.min(2, n - 1))
  const rest = shuffle([...new Set(pool.filter((x) => x !== answer && !preferred.includes(x)))], rng)
  return shuffle([answer, ...[...preferred, ...rest].slice(0, n - 1)], rng)
}

/**
 * Zieht Einträge, schwache (niedriger Lernstand) öfter, nie zweimal direkt hintereinander.
 * unique: jeden Eintrag höchstens einmal, solange der Vorrat reicht (für große Listen wie Wörter).
 */
export function pickWeighted<T>(items: T[], idOf: (t: T) => string, p: HangulProgress, count: number, rng: Rng, unique = false): T[] {
  const out: T[] = []
  for (let k = 0; k < count && items.length; k++) {
    const prev = out.length ? idOf(out[out.length - 1]) : undefined
    const used = new Set(out.map(idOf))
    let pool = items.length > 1 ? items.filter((t) => idOf(t) !== prev) : items
    if (unique && pool.some((t) => !used.has(idOf(t)))) pool = pool.filter((t) => !used.has(idOf(t)))
    const weights = pool.map((t) => MAX_LEVEL + 1 - Math.min(MAX_LEVEL, p.items[idOf(t)] ?? 0))
    let r = rng() * weights.reduce((a, b) => a + b, 0)
    let i = 0
    while (i < pool.length - 1 && (r -= weights[i]) >= 0) i++
    out.push(pool[i])
  }
  return out
}

/** Neue Einträge in kleinen Schritten: alle schon geübten, dazu die kürzesten neuen (für Sätze) */
export function gentlePool<T>(items: T[], idOf: (t: T) => string, size: (t: T) => number, p: HangulProgress): T[] {
  const seen = items.filter((t) => p.items[idOf(t)] !== undefined)
  const fresh = items.filter((t) => p.items[idOf(t)] === undefined).sort((a, b) => size(a) - size(b))
  return [...seen, ...fresh.slice(0, Math.max(4, ROUND_SIZE - seen.length))]
}
