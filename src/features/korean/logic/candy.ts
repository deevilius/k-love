/**
 * Bonbon-Regen: die Spielregeln (Brett, Treffer, Spezialbonbons, Kaskaden).
 * Rein und ohne React. Das Brett ist eine Liste von 64 Bonbons, Reihe für Reihe von oben links.
 */

import { shuffle, type Rng } from './picking'

export const SIZE = 8
export const CELLS = SIZE * SIZE

/** row/col: räumt die Reihe bzw. Spalte, bomb: 3×3 Felder, rainbow: alle Bonbons einer Farbe */
export type Special = 'row' | 'col' | 'bomb' | 'rainbow'

export interface Candy {
  /** Bleibt beim Fallen gleich, damit sich die Bewegung zeigen lässt */
  id: number
  /** Farbe ab 0, Regenbogen: RAINBOW */
  color: number
  special?: Special
}

export type Board = Candy[]

/** „Farbe“ des Regenbogens: passt zu keiner Reihe */
export const RAINBOW = -1

/** Ein Schritt einer Kaskade: erst platzen, dann nachrutschen */
export interface Step {
  /** Felder, auf denen etwas platzt */
  cleared: number[]
  /** Geplatzte Bonbons je Farbe */
  colors: Record<number, number>
  /** Neu entstandene Spezialbonbons */
  created: number
  points: number
  /** Brett nach dem Nachrutschen */
  board: Board
}

export interface Turn {
  /** Brett direkt nach dem Tausch */
  swapped: Board
  steps: Step[]
  /** Danach ging kein Zug mehr: neu gemischtes Brett */
  shuffled?: Board
  /** Brett am Ende des Zugs */
  board: Board
}

/** Nach so vielen Schritten rutscht nur noch nach, was nicht von selbst platzt */
const MAX_CASCADE = 25
const POINTS = 10
const SPECIAL_POINTS = 40

let seq = 0
const candy = (color: number, special?: Special): Candy => ({ id: ++seq, color, special })
/** Brett aus Farben – für neue Bretter und Tests */
export const boardOf = (colors: number[]): Board => colors.map((c) => candy(c))

export const rowOf = (i: number) => Math.floor(i / SIZE)
export const colOf = (i: number) => i % SIZE
export const adjacent = (a: number, b: number) => Math.abs(rowOf(a) - rowOf(b)) + Math.abs(colOf(a) - colOf(b)) === 1

// ---------- Treffer ----------

interface Match {
  cells: number[]
  special?: Special
  /** Wo das Spezialbonbon entsteht */
  at: number
}

/** Alle Dreier- und längeren Reihen in einer Richtung */
function runs(board: Board, horizontal: boolean): number[][] {
  const out: number[][] = []
  for (let line = 0; line < SIZE; line++) {
    let run: number[] = []
    for (let k = 0; k < SIZE; k++) {
      const i = horizontal ? line * SIZE + k : k * SIZE + line
      if (run.length && board[i].color === board[run[0]].color) run.push(i)
      else {
        if (run.length >= 3) out.push(run)
        run = board[i].color === RAINBOW ? [] : [i]
      }
    }
    if (run.length >= 3) out.push(run)
  }
  return out
}

/** Zusammenhängende Treffer mit dem Spezialbonbon, das daraus wird. swapped: die gerade getauschten Felder */
export function findMatches(board: Board, swapped: number[] = []): Match[] {
  const all = [...runs(board, true).map((cells) => ({ cells, h: true })), ...runs(board, false).map((cells) => ({ cells, h: false }))]
  const out: Match[] = []
  const used = new Set<number>()
  all.forEach((_, start) => {
    if (used.has(start)) return
    // Alles einsammeln, was sich ein Feld teilt
    const group = [start]
    used.add(start)
    for (const g of group)
      all.forEach((r, j) => {
        if (used.has(j) || !r.cells.some((c) => all[g].cells.includes(c))) return
        used.add(j)
        group.push(j)
      })
    const parts = group.map((g) => all[g])
    const cells = [...new Set(parts.flatMap((r) => r.cells))]
    const longest = parts.reduce((a, b) => (b.cells.length > a.cells.length ? b : a))
    const special: Special | undefined = longest.cells.length >= 5 ? 'rainbow' : parts.length > 1 ? 'bomb' : longest.cells.length === 4 ? (longest.h ? 'col' : 'row') : undefined
    const crossing = parts.length > 1 ? cells.find((c) => parts.filter((r) => r.cells.includes(c)).length > 1) : undefined
    out.push({ cells, special, at: swapped.find((c) => cells.includes(c)) ?? crossing ?? longest.cells[Math.floor(longest.cells.length / 2)] })
  })
  return out
}

const hasMatch = (board: Board) => runs(board, true).length > 0 || runs(board, false).length > 0

// ---------- Züge ----------

export function swapCells(board: Board, a: number, b: number): Board {
  const next = [...board]
  ;[next[a], next[b]] = [next[b], next[a]]
  return next
}

/** Zwei Spezialbonbons oder ein Regenbogen lösen auch ohne Reihe aus */
const isCombo = (a: Candy, b: Candy) => a.special === 'rainbow' || b.special === 'rainbow' || (!!a.special && !!b.special)

/** Liegt dieses Feld in einer Reihe aus mindestens drei gleichen? */
function matchAt(board: Board, i: number): boolean {
  const { color } = board[i]
  if (color === RAINBOW) return false
  const count = (dr: number, dc: number) => {
    let n = 0
    for (let r = rowOf(i) + dr, c = colOf(i) + dc; r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r * SIZE + c].color === color; r += dr, c += dc) n++
    return n
  }
  return count(0, -1) + count(0, 1) >= 2 || count(-1, 0) + count(1, 0) >= 2
}

/** Das Brett selbst ist in Ruhe, deshalb genügen die beiden getauschten Felder */
export function canSwap(board: Board, a: number, b: number): boolean {
  if (!adjacent(a, b)) return false
  if (isCombo(board[a], board[b])) return true
  const next = swapCells(board, a, b)
  return matchAt(next, a) || matchAt(next, b)
}

/** Alle möglichen Züge */
export function possibleMoves(board: Board): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i < CELLS; i++) {
    if (colOf(i) < SIZE - 1 && canSwap(board, i, i + 1)) out.push([i, i + 1])
    if (rowOf(i) < SIZE - 1 && canSwap(board, i, i + SIZE)) out.push([i, i + SIZE])
  }
  return out
}

const playable = (board: Board) => !hasMatch(board) && possibleMoves(board).length > 0

// ---------- Brett füllen ----------

/** Zufällige Farbe, die an dieser Stelle keine Reihe mit den Nachbarn links und oben ergibt */
function quietColor(board: Board, i: number, colors: number, rng: Rng): number {
  const same = (a: number, b: number) => board[a].color === board[b].color
  const bad = new Set<number>()
  if (colOf(i) >= 2 && same(i - 1, i - 2)) bad.add(board[i - 1].color)
  if (rowOf(i) >= 2 && same(i - SIZE, i - 2 * SIZE)) bad.add(board[i - SIZE].color)
  const ok = Array.from({ length: colors }, (_, c) => c).filter((c) => !bad.has(c))
  return ok[Math.floor(rng() * ok.length)]
}

/** Neues Brett: nichts platzt von selbst, mindestens ein Zug geht */
export function makeBoard(colors: number, rng: Rng = Math.random): Board {
  for (let tries = 0; tries < 200; tries++) {
    const board: Board = []
    for (let i = 0; i < CELLS; i++) board.push(candy(quietColor(board, i, colors, rng)))
    if (playable(board)) return board
  }
  // Praktisch unerreichbar: ein Muster, in dem ein Zug sicher geht
  const colorsAt = Array.from({ length: CELLS }, (_, i) => (colOf(i) + 2 * rowOf(i)) % Math.min(colors, 5))
  colorsAt[0] = colorsAt[1] = colorsAt[SIZE + 2]
  return boardOf(colorsAt)
}

/** Neu mischen, Spezialbonbons bleiben erhalten */
export function reshuffle(board: Board, colors: number, rng: Rng = Math.random): Board {
  for (let tries = 0; tries < 200; tries++) {
    const next = shuffle(board, rng)
    if (playable(next)) return next
  }
  return makeBoard(colors, rng)
}

/** Lücken schließen: Bonbons rutschen nach unten, oben kommen neue */
function fall(board: (Candy | null)[], colors: number, rng: Rng, quiet: boolean): Board {
  const next = [...board]
  for (let c = 0; c < SIZE; c++) {
    const left: Candy[] = []
    for (let r = 0; r < SIZE; r++) {
      const x = board[r * SIZE + c]
      if (x) left.push(x)
    }
    const gap = SIZE - left.length
    for (let r = 0; r < SIZE; r++) next[r * SIZE + c] = r < gap ? candy(Math.floor(rng() * colors)) : left[r - gap]
  }
  const full = next as Board
  return quiet && hasMatch(full) ? reshuffle(full, colors, rng) : full
}

// ---------- Auslösen ----------

const line = (i: number, horizontal: boolean) => Array.from({ length: SIZE }, (_, k) => (horizontal ? rowOf(i) * SIZE + k : k * SIZE + colOf(i)))
const ofColor = (board: Board, color: number) => board.flatMap((x, i) => (x.color === color ? [i] : []))

function commonColor(board: Board): number {
  const n = new Map<number, number>()
  for (const x of board) if (x.color !== RAINBOW) n.set(x.color, (n.get(x.color) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0
}

function blast(board: Board, i: number): number[] {
  switch (board[i].special) {
    case 'row':
      return line(i, true)
    case 'col':
      return line(i, false)
    case 'bomb':
      return board.flatMap((_, j) => (Math.abs(rowOf(i) - rowOf(j)) <= 1 && Math.abs(colOf(i) - colOf(j)) <= 1 ? [j] : []))
    case 'rainbow':
      return ofColor(board, commonColor(board))
    default:
      return []
  }
}

/** Getroffene Spezialbonbons lösen weitere Felder aus. spent: hat schon gewirkt */
function chain(board: Board, start: number[], spent: number[] = []): number[] {
  const hit = new Set(start)
  // Ein Set lässt sich beim Durchlaufen erweitern
  for (const i of hit) if (!spent.includes(i)) for (const j of blast(board, i)) hit.add(j)
  return [...hit]
}

/** Welche Felder ein Tausch zweier Spezialbonbons räumt (Brett nach dem Tausch) */
function comboCells(board: Board, a: number, b: number): number[] {
  const rainbows = [a, b].filter((i) => board[i].special === 'rainbow')
  if (rainbows.length === 2) return board.map((_, i) => i)
  if (rainbows.length === 1) {
    const other = rainbows[0] === a ? b : a
    return chain(board, [a, b, ...ofColor(board, board[other].color)], rainbows)
  }
  return chain(board, [a, b])
}

function clear(board: Board, cleared: number[], matches: Match[], depth: number, colors: number, rng: Rng): Step {
  const holes: (Candy | null)[] = [...board]
  const count: Record<number, number> = {}
  for (const i of cleared) {
    count[board[i].color] = (count[board[i].color] ?? 0) + 1
    holes[i] = null
  }
  const made = matches.filter((m) => m.special)
  for (const m of made) holes[m.at] = candy(m.special === 'rainbow' ? RAINBOW : board[m.at].color, m.special)
  return {
    cleared,
    colors: count,
    created: made.length,
    points: cleared.length * POINTS * depth + made.length * SPECIAL_POINTS,
    board: fall(holes, colors, rng, depth >= MAX_CASCADE),
  }
}

/** Zwei Nachbarn tauschen. undefined: ergibt keinen Treffer, der Zug zählt nicht */
export function playMove(board: Board, a: number, b: number, colors: number, rng: Rng = Math.random): Turn | undefined {
  if (!canSwap(board, a, b)) return undefined
  const swapped = swapCells(board, a, b)
  const steps: Step[] = []
  let cur = swapped
  if (isCombo(board[a], board[b])) {
    steps.push(clear(cur, comboCells(cur, a, b), [], 1, colors, rng))
    cur = steps[0].board
  }
  for (;;) {
    const matches = findMatches(cur, steps.length ? [] : [b, a])
    if (!matches.length) break
    const step = clear(cur, chain(cur, matches.flatMap((m) => m.cells)), matches, steps.length + 1, colors, rng)
    steps.push(step)
    cur = step.board
  }
  const shuffled = possibleMoves(cur).length ? undefined : reshuffle(cur, colors, rng)
  return { swapped, steps, shuffled, board: shuffled ?? cur }
}

/** Belohnung für eine richtige Antwort: ein gewöhnliches Bonbon wird zum Spezialbonbon */
export function addSpecial(board: Board, kind: 'stripe' | 'bomb' | 'rainbow', rng: Rng = Math.random): { board: Board; at: number } {
  const plain = board.flatMap((x, i) => (x.special ? [] : [i]))
  const at = plain[Math.floor(rng() * plain.length)]
  if (at === undefined) return { board, at: -1 }
  const special: Special = kind === 'stripe' ? (rng() < 0.5 ? 'row' : 'col') : kind
  const next = [...board]
  next[at] = candy(special === 'rainbow' ? RAINBOW : board[at].color, special)
  return { board: next, at }
}
