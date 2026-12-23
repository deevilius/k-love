import { useEffect, useState, type ReactNode } from 'react'
import { compareTiles } from '../logic/mistakes'
import { compose } from '../logic/syllables'
import type { OrderQuestion, TilesQuestion } from '../logic/questionTypes'
import { speakKorean } from '../speech/speech'
import { cx } from '../../../shared/util'
import { ListenButtons, PromptCard, Tile, useAutoListen, useExerciseKeys, type AnswerExtra, type ExerciseProps } from './shared'
import { DragGhost, useTileDrag } from './useTileDrag'

/** So viele Tipps gibt es bei einer Kachel-Aufgabe: alle Plätze bis auf einen */
export const arrangeHints = (answer: string[]) => Math.max(0, answer.length - 1)

/**
 * Kacheln auf feste Plätze bringen – für Wörter (Silben) und Sätze (Wörter).
 * Ziehen: Kachel auf einen beliebigen Platz, von Platz zu Platz (tauscht) oder zurück in den Vorrat.
 * Antippen: setzt die Kachel auf den gewählten Platz, sonst auf den ersten freien. Ein belegter Platz gibt seine Kachel zurück.
 * Tasten: 1–9 Kachel, ←/→ Platz wählen, Rücktaste, Enter. Tipps setzen eine richtige Kachel fest.
 */
function Arrange({
  tiles,
  answer,
  answered,
  onAnswer,
  joiner,
  hints = 0,
  renderBuilt,
}: {
  tiles: string[]
  answer: string[]
  answered: boolean
  onAnswer: (ok: boolean, results?: undefined, extra?: AnswerExtra) => void
  /** '' für Silben, ' ' für Wörter */
  joiner: string
  hints?: number
  /** Zusätzliche Anzeige in der Zeile (z. B. der fertige Silbenblock) */
  renderBuilt?: (built: string[]) => ReactNode
}) {
  /** Je Platz: welche Kachel (Index in tiles) dort liegt */
  const [slots, setSlots] = useState<(number | null)[]>(() => answer.map(() => null))
  /** Plätze, die ein Tipp festgelegt hat */
  const [locked, setLocked] = useState<number[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [result, setResult] = useState<boolean | null>(null)
  const built = slots.map((i) => (i === null ? undefined : tiles[i]))
  const full = slots.every((i) => i !== null)
  const marks = answered && result !== null ? compareTiles(built, answer) : null

  /** Kachel i auf Platz k legen; liegt sie schon woanders, tauschen die beiden Plätze */
  const move = (i: number, k: number) => {
    if (answered || locked.includes(k)) return
    setSlots((cur) => {
      const from = cur.indexOf(i)
      if (from >= 0 && locked.includes(from)) return cur
      const next = [...cur]
      if (from >= 0) next[from] = cur[k]
      next[k] = i
      return next
    })
    setSelected(null)
  }
  const unplace = (k: number) => {
    if (answered || locked.includes(k)) return
    setSlots((cur) => cur.map((x, n) => (n === k ? null : x)))
  }
  const pick = (i: number) => {
    if (answered || slots.includes(i)) return
    const target = selected !== null && !locked.includes(selected) ? selected : slots.findIndex((x, n) => x === null && !locked.includes(n))
    if (target < 0) return
    move(i, target)
  }
  const tapSlot = (k: number) => {
    if (answered || locked.includes(k)) return
    if (slots[k] !== null) {
      unplace(k)
      setSelected(k)
    } else setSelected(selected === k ? null : k)
  }

  // Tipp: die erste noch falsche Stelle mit der richtigen Kachel belegen und festhalten
  useEffect(() => {
    if (!hints || answered) return
    const k = answer.findIndex((t, n) => !locked.includes(n) && (slots[n] === null || tiles[slots[n]!] !== t))
    if (k < 0) return
    // Eine passende Kachel, die nicht schon an einer richtigen oder festen Stelle liegt
    const fixed = new Set(slots.filter((x, n): x is number => x !== null && (locked.includes(n) || tiles[x] === answer[n])))
    const i = tiles.findIndex((t, n) => t === answer[k] && !fixed.has(n))
    if (i < 0) return
    const next = [...slots]
    const from = next.indexOf(i)
    if (from >= 0) next[from] = null
    next[k] = i
    setSlots(next)
    setLocked([...locked, k])
    setSelected(null)
    // nur, wenn ein neuer Tipp dazukommt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hints])

  const check = () => {
    if (answered || !full) return
    // Vergleich über den Text: gleiche Kacheln (z. B. 심심해) sind austauschbar
    const text = built.join(joiner)
    const ok = text === answer.join(joiner)
    setResult(ok)
    onAnswer(ok, undefined, { given: text })
  }

  useExerciseKeys(!answered, (e) => {
    const n = Number(e.key)
    if (n >= 1 && n <= tiles.length) {
      e.preventDefault()
      pick(n - 1)
    } else if (e.key === 'Backspace') {
      e.preventDefault()
      const last = slots.map((x, k) => (x !== null && !locked.includes(k) ? k : -1)).filter((k) => k >= 0).pop()
      if (last !== undefined) unplace(last)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const step = e.key === 'ArrowLeft' ? -1 : 1
      setSelected((s) => (s === null ? (step > 0 ? 0 : answer.length - 1) : (s + step + answer.length) % answer.length))
    } else if (e.key === 'Enter' && full) {
      e.preventDefault()
      check()
    }
  })

  const { ghost, over, startDrag, clickAllowed } = useTileDrag(!answered, (i, target) => {
    if (target !== 'pool') return move(i, target)
    const from = slots.indexOf(i)
    if (from >= 0) unplace(from)
  })

  // Bis zur ersten Lücke zusammensetzen (für den fertigen Silbenblock)
  const prefix = built.slice(0, built.includes(undefined) ? built.indexOf(undefined) : built.length) as string[]
  const words = joiner !== ''

  return (
    <div className="space-y-4">
      <div
        className={cx(
          'card flex min-h-20 flex-wrap items-center justify-center gap-2 border-2 border-dashed p-3',
          result === true && 'border-emerald-400 bg-emerald-50 dark:bg-emerald-500/15',
          result === false && 'animate-shake border-rose-400 bg-rose-50 dark:bg-rose-500/15',
        )}
        aria-label="Deine Antwort"
      >
        {renderBuilt?.(prefix)}
        {slots.map((i, k) => {
          const isLocked = locked.includes(k)
          const mark = marks?.[k]
          return (
            <button
              key={k}
              type="button"
              onClick={() => clickAllowed() && tapSlot(k)}
              disabled={answered || isLocked}
              data-slot={k}
              onPointerDown={i !== null && !isLocked ? startDrag(i) : undefined}
              aria-label={i === null ? `Platz ${k + 1}, frei` : `Platz ${k + 1}: ${tiles[i]}`}
              className={cx(
                'ko relative grid h-14 touch-none place-items-center rounded-xl font-bold transition select-none',
                ghost && i === ghost.i && 'opacity-40',
                words ? 'min-w-20 px-3 text-2xl' : 'min-w-14 px-2 text-3xl',
                i === null ? 'bg-rose-100/60 dark:bg-white/5' : 'animate-pop bg-white shadow-sm dark:bg-white/10',
                !answered && i !== null && !isLocked && 'cursor-grab active:cursor-grabbing',
                selected === k && 'ring-2 ring-pink-500',
                over === k && 'ring-2 ring-pink-400 ring-offset-2 dark:ring-offset-transparent',
                isLocked && !answered && 'bg-amber-50 ring-1 ring-amber-300 dark:bg-amber-500/15',
                mark === true && 'bg-emerald-100 text-emerald-800 ring-2 ring-emerald-400 dark:bg-emerald-500/30 dark:text-white',
                mark === false && 'bg-rose-100 text-rose-700 ring-2 ring-rose-400 dark:bg-rose-500/30 dark:text-white',
              )}
            >
              {isLocked && <span className="absolute -top-1.5 -right-1.5 text-xs" aria-hidden>💡</span>}
              {i === null ? <span className="font-sans text-xs font-normal text-stone-400">{k + 1}</span> : tiles[i]}
            </button>
          )
        })}
      </div>

      {marks && result === false && (
        <div className="flex flex-wrap items-center justify-center gap-2" aria-label="Richtige Lösung">
          <span className="text-sm font-semibold text-stone-500 dark:text-rose-100/60">Richtig:</span>
          {answer.map((t, k) => (
            <span
              key={k}
              className={cx(
                'ko rounded-xl px-3 py-1.5 font-bold',
                words ? 'text-xl' : 'text-2xl',
                marks[k] ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-100' : 'bg-emerald-200 text-emerald-900 ring-2 ring-emerald-500 dark:bg-emerald-500/40 dark:text-white',
              )}
            >
              {t}
            </span>
          ))}
        </div>
      )}

      {!answered && (
        <>
          <div
            className={cx('flex min-h-16 flex-wrap justify-center gap-2 rounded-2xl p-1 transition', over === 'pool' && 'bg-pink-50 ring-2 ring-pink-300 dark:bg-pink-500/10')}
            data-pool
          >
            {tiles.map((t, i) => {
              const used = slots.includes(i)
              return (
                <div
                  key={i}
                  onPointerDown={used ? undefined : startDrag(i)}
                  className={cx('touch-none select-none', !used && 'cursor-grab active:cursor-grabbing', ghost?.i === i && 'opacity-40')}
                >
                  <Tile label={t} n={i + 1} onClick={() => clickAllowed() && pick(i)} disabled={used} />
                </div>
              )
            })}
          </div>
          <DragGhost ghost={ghost} tiles={tiles} />
          <p className="text-center text-xs text-stone-500 dark:text-rose-100/60">Zieh die Kacheln auf einen Platz oder tippe sie an – in jeder Reihenfolge. Tippe erst einen Platz an, um genau ihn zu füllen.</p>
          <div className="flex justify-center gap-2">
            <button type="button" className="btn-primary" onClick={check} disabled={!full} title="Prüfen (Enter)">
              Prüfen
            </button>
          </div>
        </>
      )}
    </div>
  )
}

/** Zeichen zu einem Silbenblock zusammensetzen, wenn es geht (ㄷ ㅜ ㄹ → 둘) */
function tryCompose(parts: string[]): string | undefined {
  if (parts.length < 2 || parts.length > 3) return
  try {
    return compose(parts[0], parts[1], parts[2] ?? '')
  } catch {
    return undefined
  }
}

/** Silben antippen: Bedeutung (mit Emoji) sehen und das koreanische Wort zusammensetzen */
export function TilesExercise({ q, header, answered, onAnswer, hints }: ExerciseProps<TilesQuestion>) {
  const jamo = q.answer.length !== [...q.word.replace(/\s/g, '')].length
  // Diktat: nur hören, die Bedeutung kommt erst nach der Antwort
  useAutoListen(q.audio ? q.say : undefined, true)
  return (
    <>
      <PromptCard header={header} caption={q.caption}>
        {q.audio && q.say ? (
          <>
            <ListenButtons text={q.say} big className="py-2" />
            {answered && <div className="animate-pop text-xl font-semibold">{q.prompt}</div>}
          </>
        ) : (
          <>
            {q.emoji && (
              <div className="text-6xl" aria-hidden>
                {q.emoji}
              </div>
            )}
            <div className="text-3xl leading-snug font-bold">{q.prompt}</div>
          </>
        )}
      </PromptCard>
      <Arrange
        tiles={q.tiles}
        answer={q.answer}
        answered={answered}
        onAnswer={onAnswer}
        joiner=""
        hints={hints}
        renderBuilt={
          jamo
            ? (built) => {
                const block = tryCompose(built)
                return block && <span className="ko animate-pop order-last ml-2 text-4xl font-bold text-pink-700 dark:text-pink-300">= {block}</span>
              }
            : undefined
        }
      />
    </>
  )
}

/** Sätze bauen: deutschen Satz sehen, Wort-Kacheln ordnen. Danach jedes Wort mit Bedeutung. */
export function OrderExercise({ q, header, answered, onAnswer, hints }: ExerciseProps<OrderQuestion>) {
  return (
    <>
      <PromptCard header={header} caption={q.caption}>
        <div className="text-3xl leading-snug font-bold">„{q.prompt}“</div>
      </PromptCard>
      <Arrange tiles={q.tiles} answer={q.answer} answered={answered} onAnswer={onAnswer} joiner=" " hints={hints} />
      {answered && (
        <div className="card animate-pop space-y-2 p-4">
          <div className="text-xs font-semibold text-stone-500 dark:text-rose-100/60">Wort für Wort – tippe ein Wort an, um es zu hören:</div>
          <div className="flex flex-wrap gap-2">
            {q.gloss.map((g, i) => (
              <button key={i} type="button" onClick={() => speakKorean(g.ko)} className="rounded-xl bg-rose-50 px-3 py-2 text-left dark:bg-white/5">
                <span className="ko block text-xl font-bold text-pink-700 dark:text-pink-300">{g.ko}</span>
                <span className="block text-xs text-stone-600 dark:text-rose-100/70">{g.de}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
