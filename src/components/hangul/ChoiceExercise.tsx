import { useState } from 'react'
import type { ChoiceQuestion } from '../../lib/hangul'
import { cx } from '../../lib/util'
import { PromptCard, useExerciseKeys, type ExerciseProps } from './shared'

/** Auswählen aus vier Antworten (Tasten 1–4) */
export default function ChoiceExercise({ q, header, answered, onAnswer }: ExerciseProps<ChoiceQuestion>) {
  const [chosen, setChosen] = useState<string | null>(null)
  const bigKo = q.prompt.length === 1

  const choose = (opt: string) => {
    if (answered || chosen !== null) return
    setChosen(opt)
    onAnswer(opt === q.answer)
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
        <div
          className={cx(
            'font-bold',
            q.promptLang === 'ko' ? cx('ko', bigKo ? 'text-8xl' : 'text-5xl leading-tight') : q.prompt.length > 12 ? 'text-3xl leading-snug' : 'text-5xl tracking-wide',
          )}
          lang={q.promptLang === 'ko' ? 'ko' : undefined}
        >
          {q.prompt}
        </div>
      </PromptCard>

      <div className="grid grid-cols-2 gap-3">
        {q.options.map((opt, i) => {
          const isAnswer = opt === q.answer
          const isChosen = opt === chosen
          return (
            <button
              key={opt}
              type="button"
              onClick={() => choose(opt)}
              disabled={answered && !isAnswer && !isChosen}
              className={cx(
                'card relative flex min-h-16 items-center justify-center px-4 py-3 text-center font-bold transition',
                q.optionLang === 'ko' ? 'ko text-4xl' : 'text-lg',
                !answered && 'hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md',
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
