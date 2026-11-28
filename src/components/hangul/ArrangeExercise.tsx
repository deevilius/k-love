import { useState, type ReactNode } from 'react'
import { compose, type OrderQuestion, type TilesQuestion } from '../../lib/hangul'
import { speakKorean } from '../../lib/speech'
import { cx } from '../../lib/util'
import { ListenButtons, PromptCard, Tile, useAutoListen, useExerciseKeys, type AnswerExtra, type ExerciseProps } from './shared'

/**
 * Kacheln in die richtige Reihenfolge bringen – für Wörter (Silben antippen) und Sätze (Sätze bauen).
 * Antippen setzt eine Kachel, Antippen einer gesetzten nimmt sie zurück. Tasten: 1–9, Rücktaste, Enter.
 */
function Arrange({
  tiles,
  answer,
  answered,
  onAnswer,
  joiner,
  renderBuilt,
}: {
  tiles: string[]
  answer: string[]
  answered: boolean
  onAnswer: (ok: boolean, results?: undefined, extra?: AnswerExtra) => void
  /** '' für Silben, ' ' für Wörter */
  joiner: string
  /** Zusätzliche Anzeige über der Zeile (z. B. der fertige Silbenblock) */
  renderBuilt?: (built: string[]) => ReactNode
}) {
  const [picked, setPicked] = useState<number[]>([])
  const [result, setResult] = useState<boolean | null>(null)
  const built = picked.map((i) => tiles[i])
  const full = picked.length === answer.length

  const pick = (i: number) => {
    if (answered || picked.includes(i) || full) return
    setPicked([...picked, i])
  }
  const unpick = (pos: number) => {
    if (answered) return
    setPicked(picked.filter((_, k) => k !== pos))
  }
  const check = () => {
    if (answered || !full) return
    // Vergleich über den Text: gleiche Kacheln (z. B. 심심해) sind austauschbar
    const ok = built.join(joiner) === answer.join(joiner)
    setResult(ok)
    onAnswer(ok, undefined, { given: built.join(joiner) })
  }

  useExerciseKeys(!answered, (e) => {
    const n = Number(e.key)
    if (n >= 1 && n <= tiles.length) {
      e.preventDefault()
      pick(n - 1)
    } else if (e.key === 'Backspace') {
      e.preventDefault()
      setPicked((p) => p.slice(0, -1))
    } else if (e.key === 'Enter' && full) {
      e.preventDefault()
      check()
    }
  })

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
        {renderBuilt?.(built)}
        {joiner === ''
          ? // Silben: feste Plätze
            answer.map((_, pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => unpick(pos)}
                disabled={answered || built[pos] === undefined}
                className={cx(
                  'ko grid h-14 min-w-14 place-items-center rounded-xl px-2 text-3xl font-bold',
                  built[pos] === undefined ? 'bg-rose-100/60 dark:bg-white/5' : 'animate-pop bg-white shadow-sm dark:bg-white/10',
                )}
              >
                {built[pos] ?? ''}
              </button>
            ))
          : // Wörter: wachsende Zeile
            (built.length ? built : ['']).map((t, pos) => (
              <button
                key={`${pos}-${t}`}
                type="button"
                onClick={() => t && unpick(pos)}
                disabled={answered || !t}
                className={cx('ko rounded-xl px-3 py-2 text-2xl font-bold', t ? 'animate-pop bg-white shadow-sm dark:bg-white/10' : 'text-base font-normal text-stone-400')}
              >
                {t || 'Tippe die Wörter in der richtigen Reihenfolge an'}
              </button>
            ))}
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {tiles.map((t, i) => (
          <Tile key={i} label={t} n={i + 1} onClick={() => pick(i)} disabled={answered || picked.includes(i) || full} />
        ))}
      </div>

      {!answered && (
        <div className="flex justify-center gap-2">
          <button type="button" className="btn-ghost" onClick={() => setPicked((p) => p.slice(0, -1))} disabled={!picked.length} title="Letzte Kachel zurück (Rücktaste)">
            ↶ Zurück
          </button>
          <button type="button" className="btn-primary" onClick={check} disabled={!full} title="Prüfen (Enter)">
            Prüfen
          </button>
        </div>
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
export function TilesExercise({ q, header, answered, onAnswer }: ExerciseProps<TilesQuestion>) {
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
export function OrderExercise({ q, header, answered, onAnswer }: ExerciseProps<OrderQuestion>) {
  return (
    <>
      <PromptCard header={header} caption={q.caption}>
        <div className="text-3xl leading-snug font-bold">„{q.prompt}“</div>
      </PromptCard>
      <Arrange tiles={q.tiles} answer={q.answer} answered={answered} onAnswer={onAnswer} joiner=" " />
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
