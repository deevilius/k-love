/** Einfacher Testspieler für die Schwierigkeit der Level (nur für Tests und zum Einstellen) */

import { addSpecial, type Board } from './candy'
import { JAR_SIZE, RESCUE_MOVES, applyTurn, finalScore, goalsMet, moveIn, rewardKind, startRun, type CandyLevel } from './candyLevels'
import { possibleMoves } from './candy'
import type { Rng } from './picking'

/** Zufall mit festem Startwert */
export const seededRng = (seed: number): Rng => {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Spielt ein Level: schaut sich ein paar Züge an und nimmt den, der dem Ziel am meisten hilft. 80 % der Fragen richtig. */
export function simulate(l: CandyLevel, rng: Rng, look = 5): { won: boolean; score: number; questions: number } {
  let run = startRun(l, rng)
  let streak = 0
  let questions = 0
  let rescued = false
  while (!goalsMet(l, run)) {
    if (run.moves === 0) {
      if (rescued) break
      rescued = true
      questions++
      if (rng() > 0.8) break
      run = { ...run, moves: RESCUE_MOVES }
    }
    const moves = possibleMoves(run.board as Board)
    let best = { value: -1, run }
    for (let k = 0; k < look; k++) {
      const [a, b] = moves[Math.floor(rng() * moves.length)]
      const turn = moveIn(l, run, a, b, rng)!
      // Bewertet wird nur, was man vorher sieht: der erste Schritt
      const s = turn.steps[0]
      const need = Object.entries(l.collect ?? {}).reduce((n, [c, goal]) => n + ((run.collected[Number(c)] ?? 0) < goal ? (s.colors[Number(c)] ?? 0) : 0), 0)
      const value = s.points / 10 + s.created * 5 + need * 4 + s.cleared.filter((i) => run.ice.includes(i)).length * 5
      if (value > best.value) best = { value, run: applyTurn(run, turn) }
    }
    run = best.run
    if (run.jar >= JAR_SIZE && !goalsMet(l, run)) {
      questions++
      run = { ...run, jar: run.jar - JAR_SIZE }
      if (rng() < 0.8) run = { ...run, board: addSpecial(run.board, rewardKind(++streak), rng).board }
      else streak = 0
    }
  }
  return { won: goalsMet(l, run), score: finalScore(run), questions }
}
