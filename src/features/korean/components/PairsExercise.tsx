import { useEffect, useState } from 'react'
import type { PairsQuestion } from '../logic/questionTypes'
import { speakKorean } from '../speech/speech'
import { cx } from '../../../shared/util'
import { PromptCard, type ExerciseProps } from './shared'

type Side = 'ko' | 'de'

const shuffled = <T,>(list: T[]) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Paare finden: links Koreanisch, rechts Deutsch – nacheinander antippen.
 * Ein Wort, das einmal falsch zugeordnet wurde, zählt als falsch (und kommt so öfter dran).
 */
export default function PairsExercise({ q, header, answered, onAnswer }: ExerciseProps<PairsQuestion>) {
  const [left] = useState(() => shuffled(q.pairs))
  const [right] = useState(() => shuffled(q.pairs))
  const [selected, setSelected] = useState<{ side: Side; id: string } | null>(null)
  const [matched, setMatched] = useState<string[]>([])
  const [mistakes, setMistakes] = useState<string[]>([])
  const [wrong, setWrong] = useState<string[]>([])
  const [start] = useState(() => Date.now())
  const [seconds, setSeconds] = useState(0)
  const done = matched.length === q.pairs.length

  // Kleine Uhr – ohne Zeitdruck, nur zum Mitfiebern
  useEffect(() => {
    if (done) return
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => clearInterval(t)
  }, [done, start])

  const tap = (side: Side, id: string) => {
    if (answered || matched.includes(id)) return
    if (side === 'ko') speakKorean(q.pairs.find((p) => p.itemId === id)!.ko)
    if (!selected || selected.side === side) {
      setSelected({ side, id })
      return
    }
    setSelected(null)
    if (selected.id === id) {
      const next = [...matched, id]
      setMatched(next)
      if (next.length === q.pairs.length) onAnswer(mistakes.length === 0, q.pairs.map((p) => ({ itemId: p.itemId, ok: !mistakes.includes(p.itemId) })))
      return
    }
    // Falsch: das koreanische Wort aus dem Versuch wird markiert
    const koId = side === 'ko' ? id : selected.id
    if (!mistakes.includes(koId)) setMistakes([...mistakes, koId])
    setWrong([`${selected.side}:${selected.id}`, `${side}:${id}`])
    setTimeout(() => setWrong([]), 500)
  }

  const cell = (side: Side, p: PairsQuestion['pairs'][number]) => {
    const isMatched = matched.includes(p.itemId)
    const isSelected = selected?.side === side && selected.id === p.itemId
    const isWrong = wrong.includes(`${side}:${p.itemId}`)
    return (
      <button
        key={p.itemId}
        type="button"
        onClick={() => tap(side, p.itemId)}
        disabled={isMatched || answered}
        className={cx(
          'card flex min-h-14 w-full items-center justify-center gap-2 px-3 py-2 text-center font-bold transition',
          side === 'ko' ? 'ko text-2xl' : 'text-sm',
          isMatched && 'animate-pop border-emerald-300 bg-emerald-50 text-emerald-700 opacity-70 dark:bg-emerald-500/15 dark:text-emerald-200',
          isSelected && 'border-2 border-pink-500 bg-pink-50 dark:bg-pink-500/20',
          isWrong && 'animate-shake border-rose-400 bg-rose-50 dark:bg-rose-500/20',
          !isMatched && !isSelected && 'hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md',
        )}
      >
        {side === 'de' && p.emoji && <span aria-hidden>{p.emoji}</span>}
        {side === 'ko' ? p.ko : p.de}
      </button>
    )
  }

  return (
    <>
      <PromptCard header={header} caption={q.caption}>
        <div className="flex items-center gap-3 text-sm font-semibold text-stone-500 tabular-nums dark:text-rose-100/60">
          <span>
            {matched.length}/{q.pairs.length} Paare
          </span>
          <span>⏱ {seconds} s</span>
          {mistakes.length > 0 && <span className="text-rose-500">✗ {mistakes.length}</span>}
        </div>
      </PromptCard>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">{left.map((p) => cell('ko', p))}</div>
        <div className="space-y-2">{right.map((p) => cell('de', p))}</div>
      </div>
    </>
  )
}
