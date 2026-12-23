/** Bonbon-Regen: die Level, der Spielverlauf eines Levels und die Sterne. */

import { makeBoard, playMove, type Board, type Turn } from './candy'
import type { Rng } from './picking'

/** Bonbonsorten – jede mit eigener Form, damit man sie nicht nur an der Farbe erkennt */
export const CANDY_NAMES = ['Herzen', 'Kugeln', 'Sterne', 'Würfel', 'Tropfen', 'Blüten']

export interface CandyLevel {
  id: string
  /** Züge */
  moves: number
  /** So viele Bonbonsorten sind im Spiel */
  colors: number
  /** Punkte, die man braucht */
  score?: number
  /** Bonbons sammeln: Sorte → Anzahl */
  collect?: Record<number, number>
  /** Eisfelder: acht Zeilen, # = Eis */
  ice?: string[]
  /** Punkte für den zweiten und dritten Stern (den ersten gibt es fürs Schaffen) */
  stars: [number, number]
}

const ICE = {
  mitte: ['........', '........', '..####..', '..####..', '..####..', '..####..', '........', '........'],
  streifen: ['........', '........', '........', '########', '########', '........', '........', '........'],
  rauten: ['...##...', '..####..', '.##..##.', '##....##', '##....##', '.##..##.', '..####..', '...##...'],
  boden: ['........', '........', '........', '........', '........', '########', '########', '########'],
  ecken: ['###..###', '##....##', '#......#', '........', '........', '#......#', '##....##', '###..###'],
  rahmen: ['########', '#......#', '#......#', '#......#', '#......#', '#......#', '#......#', '########'],
  herz: ['.##..##.', '########', '########', '########', '.######.', '..####..', '...##...', '........'],
  karo: ['#.#.#.#.', '.#.#.#.#', '#.#.#.#.', '.#.#.#.#', '#.#.#.#.', '.#.#.#.#', '#.#.#.#.', '.#.#.#.#'],
}

/** IDs nie ändern, daran hängen die Sterne. Neue Level hinten anfügen. */
export const CANDY_LEVELS: CandyLevel[] = [
  { id: '1', moves: 15, colors: 5, score: 1500, stars: [2600, 3200] },
  { id: '2', moves: 18, colors: 5, collect: { 0: 18 }, stars: [3000, 3800] },
  { id: '3', moves: 18, colors: 5, score: 2800, stars: [3900, 4700] },
  { id: '4', moves: 20, colors: 5, ice: ICE.mitte, stars: [3400, 4400] },
  { id: '5', moves: 20, colors: 5, collect: { 2: 22, 4: 22 }, stars: [3700, 5000] },
  { id: '6', moves: 20, colors: 5, ice: ICE.streifen, stars: [3800, 5100] },
  { id: '7', moves: 20, colors: 5, score: 4000, stars: [5100, 5600] },
  { id: '8', moves: 22, colors: 5, collect: { 1: 30, 3: 30 }, stars: [4400, 5400] },
  { id: '9', moves: 24, colors: 5, ice: ICE.herz, stars: [5400, 7300] },
  { id: '10', moves: 19, colors: 5, score: 3500, ice: ICE.mitte, stars: [4700, 5500] },
  { id: '11', moves: 21, colors: 5, collect: { 0: 26 }, ice: ICE.streifen, stars: [4300, 5900] },
  { id: '12', moves: 22, colors: 5, score: 5000, stars: [6100, 6900] },
  { id: '13', moves: 21, colors: 5, ice: ICE.rauten, stars: [4600, 5800] },
  { id: '14', moves: 19, colors: 5, collect: { 0: 28, 2: 28, 4: 28 }, stars: [4100, 5300] },
  { id: '15', moves: 26, colors: 5, ice: ICE.boden, stars: [5600, 7200] },
  { id: '16', moves: 24, colors: 6, score: 3000, stars: [3800, 4500] },
  { id: '17', moves: 25, colors: 6, collect: { 1: 24, 5: 24 }, stars: [3500, 4400] },
  { id: '18', moves: 27, colors: 6, ice: ICE.streifen, stars: [3700, 4600] },
  { id: '19', moves: 26, colors: 6, score: 3000, collect: { 3: 24 }, stars: [3900, 4600] },
  { id: '20', moves: 30, colors: 6, ice: ICE.herz, stars: [4300, 5200] },
  { id: '21', moves: 23, colors: 6, collect: { 0: 22, 2: 22, 5: 22 }, stars: [3100, 4000] },
  { id: '22', moves: 30, colors: 6, ice: ICE.rauten, stars: [4300, 5100] },
  { id: '23', moves: 28, colors: 6, score: 4300, stars: [5100, 5800] },
  { id: '24', moves: 32, colors: 6, ice: ICE.boden, collect: { 4: 25 }, stars: [4900, 6000] },
  { id: '25', moves: 34, colors: 6, ice: ICE.karo, stars: [5100, 6200] },
  { id: '26', moves: 28, colors: 6, collect: { 1: 34, 3: 34 }, stars: [4400, 5400] },
  { id: '27', moves: 36, colors: 6, ice: ICE.ecken, stars: [5400, 6500] },
  { id: '28', moves: 28, colors: 6, score: 4700, collect: { 0: 28 }, stars: [5400, 6100] },
  { id: '29', moves: 36, colors: 6, ice: ICE.rahmen, stars: [5600, 6800] },
  { id: '30', moves: 36, colors: 6, score: 5500, ice: ICE.herz, collect: { 0: 30 }, stars: [6500, 7400] },
]

/** Der Reihe nach frei: das erste Level immer, danach sobald das vorige geschafft ist */
export const candyUnlocked = (stars: Record<string, number>, index: number) => index === 0 || (stars[CANDY_LEVELS[index - 1]?.id] ?? 0) > 0
export const candyStars = (stars: Record<string, number>) => CANDY_LEVELS.reduce((n, l) => n + (stars[l.id] ?? 0), 0)

// ---------- Spielverlauf ----------

/** So viele geplatzte Bonbons füllen das Fragenglas */
export const JAR_SIZE = 25
/** Punkte für jeden übrigen Zug */
export const MOVE_BONUS = 150
/** Züge für eine richtige Rettungsfrage */
export const RESCUE_MOVES = 3

export interface CandyRun {
  board: Board
  /** Noch vereiste Felder */
  ice: number[]
  moves: number
  score: number
  collected: Record<number, number>
  jar: number
}

export const startRun = (l: CandyLevel, rng: Rng = Math.random): CandyRun => ({
  board: makeBoard(l.colors, rng),
  ice: [...(l.ice ?? []).join('')].flatMap((ch, i) => (ch === '#' ? [i] : [])),
  moves: l.moves,
  score: 0,
  collected: {},
  jar: 0,
})

/** Einen Zug einrechnen. steps: nur die ersten Schritte (für die Anzeige während der Kaskade) */
export function applyTurn(run: CandyRun, turn: Turn, steps = turn.steps.length): CandyRun {
  const next: CandyRun = { ...run, collected: { ...run.collected }, moves: run.moves - 1, board: steps < turn.steps.length ? turn.steps[steps - 1].board : turn.board }
  let popped = 0
  for (const s of turn.steps.slice(0, steps)) {
    next.score += s.points
    popped += s.cleared.length
    next.ice = next.ice.filter((i) => !s.cleared.includes(i))
    for (const [c, n] of Object.entries(s.colors)) next.collected[Number(c)] = (next.collected[Number(c)] ?? 0) + n
  }
  // Höchstens eine Frage auf Vorrat, sonst folgt nach einer großen Kaskade Frage auf Frage
  next.jar = Math.min(run.jar + popped, 2 * JAR_SIZE - 1)
  return next
}

export const goalsMet = (l: CandyLevel, r: CandyRun) =>
  r.score >= (l.score ?? 0) && r.ice.length === 0 && Object.entries(l.collect ?? {}).every(([c, n]) => (r.collected[Number(c)] ?? 0) >= n)

export const finalScore = (r: CandyRun) => r.score + r.moves * MOVE_BONUS
export const starsFor = (l: CandyLevel, score: number) => 1 + l.stars.filter((s) => score >= s).length

/** Belohnung nach so vielen richtigen Antworten in Folge */
export const rewardKind = (streak: number) => (streak >= 3 ? 'rainbow' : streak === 2 ? 'bomb' : 'stripe') as 'stripe' | 'bomb' | 'rainbow'

/** Zug ausführen, undefined: kein Treffer */
export const moveIn = (l: CandyLevel, r: CandyRun, a: number, b: number, rng?: Rng) => playMove(r.board, a, b, l.colors, rng)
