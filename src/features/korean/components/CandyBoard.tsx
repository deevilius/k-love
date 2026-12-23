import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { RAINBOW, SIZE, colOf, rowOf, type Board, type Candy, type Special } from '../logic/candy'
import { CANDY_NAMES } from '../logic/candyLevels'
import { cx } from '../../../shared/util'
import { useExerciseKeys } from './shared'

/** Farbe und Form je Sorte – die Form allein reicht zum Unterscheiden */
const LOOKS: { fill: string; edge: string; path: string }[] = [
  { fill: '#f43f5e', edge: '#9f1239', path: 'M50 86C20 64 10 48 10 33 10 20 20 12 31 12c8 0 15 4 19 12 4-8 11-12 19-12 11 0 21 8 21 21 0 15-10 31-40 53Z' },
  { fill: '#fb923c', edge: '#9a3412', path: 'M50 10a40 40 0 1 1 0 80 40 40 0 0 1 0-80Z' },
  { fill: '#facc15', edge: '#a16207', path: 'M50 7l12.5 27 29.5 3.5-22 20 6 29.5-26-15-26 15 6-29.5-22-20 29.5-3.5Z' },
  { fill: '#22c55e', edge: '#166534', path: 'M26 13h48a13 13 0 0 1 13 13v48a13 13 0 0 1-13 13H26a13 13 0 0 1-13-13V26a13 13 0 0 1 13-13Z' },
  { fill: '#38bdf8', edge: '#075985', path: 'M50 7C66 30 82 44 82 61a32 32 0 0 1-64 0C18 44 34 30 50 7Z' },
  { fill: '#a855f7', edge: '#6b21a8', path: 'M50 24c4-20 32-16 28 6 21-4 25 24 5 28 13 16-9 34-22 20-2 20-20 20-22 0-13 14-35-4-22-20-20-4-16-32 5-28-4-22 24-26 28-6Z' },
]

const SPECIAL_NAMES: Record<Special, string> = { row: 'Streifenbonbon, räumt die Reihe', col: 'Streifenbonbon, räumt die Spalte', bomb: 'Bombe', rainbow: 'Regenbogen' }

export function CandyIcon({ color, special, className }: { color: number; special?: Special; className?: string }) {
  if (color === RAINBOW)
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden>
        <circle cx="50" cy="50" r="40" fill="#44403c" stroke="#fff" strokeWidth="4" />
        {LOOKS.map((l, i) => (
          <circle key={i} cx={50 + 24 * Math.cos((i * Math.PI) / 3)} cy={50 + 24 * Math.sin((i * Math.PI) / 3)} r="9" fill={l.fill} />
        ))}
        <circle cx="50" cy="50" r="7" fill="#fff" />
      </svg>
    )
  const l = LOOKS[color]
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path d={l.path} fill={l.fill} stroke={l.edge} strokeWidth="4" strokeLinejoin="round" />
      <ellipse cx="38" cy="32" rx="10" ry="6" fill="#fff" opacity=".55" transform="rotate(-30 38 32)" />
      {(special === 'row' || special === 'col') && (
        <g transform={special === 'col' ? 'rotate(90 50 50)' : undefined} stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M22 50h56M32 39 21 50l11 11M68 39l11 11-11 11" stroke={l.edge} strokeWidth="13" />
          <path d="M22 50h56M32 39 21 50l11 11M68 39l11 11-11 11" />
        </g>
      )}
      {special === 'bomb' && (
        <>
          <circle cx="50" cy="52" r="20" fill="#292524" stroke="#fff" strokeWidth="5" />
          <path d="M50 41v22M39 52h22M42 44l16 16M58 44 42 60" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}

const nameOf = (c: Candy) => (c.special === 'rainbow' ? SPECIAL_NAMES.rainbow : `${CANDY_NAMES[c.color]}${c.special ? ` (${SPECIAL_NAMES[c.special]})` : ''}`)

/** Nachbarfeld in einer Richtung, undefined am Rand */
function neighbor(i: number, dx: number, dy: number): number | undefined {
  const c = colOf(i) + dx
  const r = rowOf(i) + dy
  return c < 0 || r < 0 || c >= SIZE || r >= SIZE ? undefined : r * SIZE + c
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

/**
 * Das Spielbrett: ziehen, zwei Nachbarn nacheinander antippen oder Pfeiltasten + Enter.
 * popping: Felder, die gerade platzen. hint: Tipp nach längerer Pause.
 */
export default function CandyBoard({
  board,
  ice,
  popping,
  hint,
  locked,
  onSwap,
}: {
  board: Board
  ice: number[]
  popping: number[]
  hint?: [number, number]
  locked: boolean
  onSwap: (a: number, b: number) => void
}) {
  const [picked, setPicked] = useState<number>()
  const [cursor, setCursor] = useState<number>()
  const drag = useRef<{ i: number; x: number; y: number } | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (locked) setPicked(undefined)
  }, [locked])

  const swap = (a: number, b: number | undefined) => {
    setPicked(undefined)
    if (b !== undefined && !locked) onSwap(a, b)
  }
  const tap = (i: number) => {
    if (picked === undefined) setPicked(i)
    else if (picked === i) setPicked(undefined)
    else if (Math.abs(colOf(i) - colOf(picked)) + Math.abs(rowOf(i) - rowOf(picked)) === 1) swap(picked, i)
    else setPicked(i)
  }

  const cellAt = (e: ReactPointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    const c = Math.floor(((e.clientX - r.left) / r.width) * SIZE)
    const row = Math.floor(((e.clientY - r.top) / r.height) * SIZE)
    return c < 0 || row < 0 || c >= SIZE || row >= SIZE ? undefined : row * SIZE + c
  }
  const down = (e: ReactPointerEvent) => {
    const i = cellAt(e)
    if (locked || e.button !== 0 || i === undefined) return
    setCursor(undefined)
    drag.current = { i, x: e.clientX, y: e.clientY }
    // Auch weiter verfolgen, wenn der Zeiger das Brett verlässt
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: ReactPointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < box.current!.clientWidth / SIZE / 2.5) return
    drag.current = null
    swap(d.i, Math.abs(dx) > Math.abs(dy) ? neighbor(d.i, Math.sign(dx), 0) : neighbor(d.i, 0, Math.sign(dy)))
  }
  const up = () => {
    if (drag.current) tap(drag.current.i)
    drag.current = null
  }

  useExerciseKeys(true, (e) => {
    const dir = ARROWS[e.key]
    if (dir) {
      // Auch während einer Kaskade nicht die Seite scrollen
      e.preventDefault()
      if (picked !== undefined) {
        const to = neighbor(picked, ...dir)
        if (to !== undefined) setCursor(to)
        swap(picked, to)
      } else setCursor(cursor === undefined ? 27 : (neighbor(cursor, ...dir) ?? cursor))
    } else if ((e.key === 'Enter' || e.key === ' ') && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault()
      if (cursor === undefined) setCursor(27)
      else if (!locked) setPicked(picked === undefined ? cursor : undefined)
    }
  })

  const at = (i: number) => ({ width: `${100 / SIZE}%`, height: `${100 / SIZE}%`, transform: `translate(${colOf(i) * 100}%, ${rowOf(i) * 100}%)` })
  // In fester Reihenfolge ausgeben, damit React fallende Bonbons nicht umhängt (sonst bricht die Bewegung ab)
  const candies = board.map((c, i) => ({ c, i })).sort((a, b) => a.c.id - b.c.id)

  return (
    <div className="card mx-auto w-full p-2" style={{ maxWidth: 'min(34rem, max(16rem, calc(100dvh - 17rem)))' }}>
      <div
        ref={box}
        role="application"
        tabIndex={0}
        aria-label="Spielbrett: Pfeiltasten bewegen, Enter wählt ein Bonbon, die nächste Pfeiltaste tauscht"
        className="relative aspect-square touch-none overflow-hidden rounded-xl bg-rose-100/70 outline-none select-none dark:bg-black/25"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => (drag.current = null)}
      >
        {board.map((_, i) => (
          <div key={i} className="absolute top-0 left-0 p-px" style={at(i)}>
            <div className={cx('h-full rounded-lg', ice.includes(i) ? 'border-2 border-sky-400 bg-sky-300 dark:border-sky-300 dark:bg-sky-500/50' : 'bg-white/60 dark:bg-white/5')} />
          </div>
        ))}
        {candies.map(({ c, i }) => (
          <div key={c.id} className="pointer-events-none absolute top-0 left-0 transition-transform duration-200 ease-in motion-reduce:transition-none" style={at(i)}>
            <div className="klove-candy-in h-full">
              <div
                className={cx(
                  'h-full p-[7%] transition duration-200 motion-reduce:transition-none',
                  popping.includes(i) && 'scale-0 rotate-45 opacity-0',
                  picked === i && 'scale-115',
                  hint?.includes(i) && 'animate-shake',
                )}
              >
                <CandyIcon color={c.color} special={c.special} className="h-full w-full drop-shadow" />
              </div>
            </div>
          </div>
        ))}
        {[picked, cursor].map(
          (i, k) =>
            i !== undefined && (
              <div key={k} className="pointer-events-none absolute top-0 left-0" style={at(i)}>
                <div className={cx('h-full rounded-lg', k === 0 ? 'ring-4 ring-pink-500 ring-inset' : 'ring-2 ring-stone-700 ring-inset dark:ring-white')} />
              </div>
            ),
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {cursor !== undefined && `Reihe ${rowOf(cursor) + 1}, Spalte ${colOf(cursor) + 1}: ${nameOf(board[cursor])}${ice.includes(cursor) ? ', Eis' : ''}${picked === cursor ? ', gewählt' : ''}`}
      </p>
    </div>
  )
}
