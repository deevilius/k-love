import { useState } from 'react'
import type { ChoiceQuestion } from '../logic/questionTypes'
import { cx } from '../../../shared/util'
import { ListenButtons, PromptCard, useAutoListen, useExerciseKeys, type ExerciseProps } from './shared'

/**
 * Auswählen aus 3–6 Antworten (Tasten 1–6).
 * Hörfragen zeigen statt der Frage nur Anhören-Tasten und spielen sie beim Erscheinen ab.
 */
export default function ChoiceExercise({ q, header, answered, onAnswer, hints = 0 }: ExerciseProps<ChoiceQuestion>) {
  const [chosen, setChosen] = useState<string | null>(null)
  // Tipp: die Hälfte der falschen Antworten verschwindet (einmal ausgelost)
  const [hidden] = useState(() => {
    const wrong = q.options.filter((o) => o !== q.answer).sort(() => Math.random() - 0.5)
    return wrong.slice(0, Math.max(1, Math.floor(wrong.length / 2)))
  })
  const isHidden = (opt: string) => hints > 0 && !answered && hidden.includes(opt)
  const bigKo = q.prompt.length === 1
  // Hörfragen und Dialoge: beim Erscheinen vorspielen
  useAutoListen(q.audio || q.voice ? q.say : undefined, true, q.voice)

  const choose = (opt: string) => {
    if (answered || chosen !== null || isHidden(opt)) return
    setChosen(opt)
    onAnswer(opt === q.answer, undefined, { given: opt })
  }

  useExerciseKeys(!answered, (e) => {
    const n = Number(e.key)
    if (n >= 1 && n <= q.options.length) {
      e.preventDefault()
      choose(q.options[n - 1])
    }
  })

  return (
    <>
      <PromptCard header={header} caption={q.caption}>
        {q.audio && q.say ? (
          <>
            <ListenButtons text={q.say} big className="py-2" />
            {answered && (
              <div className="ko animate-pop text-4xl font-bold text-pink-700 dark:text-pink-300" lang="ko">
                {q.say}
              </div>
            )}
          </>
        ) : (
          <div
            className={cx(
              'font-bold',
              q.promptLang === 'ko' ? cx('ko', bigKo ? 'text-8xl' : q.prompt.length > 14 ? 'text-3xl leading-snug' : 'text-5xl leading-tight') : q.prompt.length > 12 ? 'text-3xl leading-snug' : 'text-5xl tracking-wide',
            )}
            lang={q.promptLang === 'ko' ? 'ko' : undefined}
          >
            {q.prompt}
          </div>
        )}
        {q.sub && <div className="text-base text-stone-600 dark:text-rose-100/70">{q.sub}</div>}
      </PromptCard>

      <div className={cx('grid gap-3', q.options.length > 4 ? 'grid-cols-2 sm:grid-cols-3' : q.options.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
        {q.options.map((opt, i) => {
          const isAnswer = opt === q.answer
          const isChosen = opt === chosen
          return (
            <button
              key={opt}
              type="button"
              onClick={() => choose(opt)}
              disabled={(answered && !isAnswer && !isChosen) || isHidden(opt)}
              aria-hidden={isHidden(opt) || undefined}
              className={cx(
                isHidden(opt) && 'cursor-not-allowed line-through opacity-20',
                'card relative flex min-h-16 items-center justify-center px-4 py-3 text-center font-bold transition',
                q.optionLang === 'ko' ? (opt.length > 8 ? 'ko text-2xl' : 'ko text-4xl') : 'text-lg',
                !answered && !isHidden(opt) && 'hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md',
                answered && isAnswer && 'border-2 border-emerald-400 bg-emerald-100 text-emerald-800 dark:bg-emerald-500/35 dark:text-white',
                answered && isChosen && !isAnswer && 'animate-shake border-2 border-rose-400 bg-rose-100 text-rose-700 dark:bg-rose-500/35 dark:text-white',
                answered && !isAnswer && !isChosen && 'opacity-40',
              )}
            >
              <span className="absolute top-1.5 left-2.5 text-[10px] font-bold text-stone-400">{i + 1}</span>
              {opt}
            </button>
          )
        })}
      </div>
    </>
  )
}
