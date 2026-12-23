import { useEffect, useState } from 'react'
import type { LessonCard } from '../logic/lessonCards'
import { speakAuto, speakKorean } from '../speech/speech'
import { cx } from '../../../shared/util'
import { ListenButtons, useExerciseKeys } from './shared'

/**
 * Lernkarten vor dem Quiz: jede Karte einzeln, wird beim Zeigen vorgelesen.
 * Erst wer alle Karten gesehen hat, kommt zur ersten Runde.
 * Tasten: → / Leertaste = weiter, ← = zurück, R = nochmal anhören, Esc = zurück zur Einführung.
 */
export default function LearnCards({
  title,
  cards,
  onDone,
  onBack,
  doneLabel,
}: {
  title: string
  cards: LessonCard[]
  onDone: () => void
  onBack: () => void
  /** Beschriftung der letzten Taste */
  doneLabel?: string
}) {
  const [i, setI] = useState(0)
  const card = cards[i]
  const last = i === cards.length - 1

  // Jede neue Karte einmal vorlesen
  useEffect(() => {
    if (card) speakAuto(card.say)
  }, [card])

  const next = () => (last ? onDone() : setI(i + 1))
  const prev = () => i > 0 && setI(i - 1)

  useExerciseKeys(true, (e) => {
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      next()
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      prev()
    } else if (e.key.toLowerCase() === 'r') speakKorean(card.say)
    else if (e.key.toLowerCase() === 'l') speakKorean(card.say, { slow: true })
    else if (e.key === 'Escape') onBack()
  })

  if (!card) return null
  const big = card.ko.length <= 2

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <button type="button" className="btn-ghost -ml-3" onClick={onBack} title="Zurück zur Einführung (Esc)">
          ✕
        </button>
        <div className="flex-1">
          <div className="text-sm font-semibold">
            Lernkarten: {title}
          </div>
          <div className="mt-1 flex gap-1" aria-label={`Karte ${i + 1} von ${cards.length}`}>
            {cards.map((c, k) => (
              <span key={c.key} className={cx('h-1.5 flex-1 rounded-full', k <= i ? 'bg-pink-500' : 'bg-rose-100 dark:bg-white/10')} />
            ))}
          </div>
        </div>
        <span className="text-sm font-bold text-stone-500 tabular-nums dark:text-rose-100/60">
          {i + 1}/{cards.length}
        </span>
      </div>

      <div key={card.key} className="card animate-pop flex flex-col items-center gap-3 px-6 py-10 text-center">
        {card.emoji && (
          <div className="text-5xl" aria-hidden>
            {card.emoji}
          </div>
        )}
        <button
          type="button"
          onClick={() => speakKorean(card.say)}
          className={cx('ko font-bold text-pink-700 dark:text-pink-300', big ? 'text-8xl' : card.ko.length > 10 ? 'text-4xl leading-tight' : 'text-6xl leading-tight')}
          title="Nochmal anhören (R)"
          lang="ko"
        >
          {card.ko}
        </button>
        {card.rom && <div className="text-xl font-extrabold tracking-wide">{card.rom}</div>}
        {card.de && <div className="text-2xl font-semibold">{card.de}</div>}
        {card.hint && <div className="max-w-md rounded-xl bg-rose-50 px-4 py-2 text-sm text-stone-700 dark:bg-white/5 dark:text-rose-100/80">💡 {card.hint}</div>}
        {card.gloss && (
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {card.gloss.map((g, k) => (
              <button key={k} type="button" onClick={() => speakKorean(g.say ?? g.ko)} className="rounded-xl bg-rose-50 px-3 py-2 dark:bg-white/5">
                <span className="ko block text-xl font-bold">{g.ko}</span>
                <span className="block text-xs text-stone-600 dark:text-rose-100/70">{g.de}</span>
              </button>
            ))}
          </div>
        )}
        <ListenButtons text={card.say} />
      </div>

      <div className="flex items-center justify-between gap-2">
        <button type="button" className="btn-ghost" onClick={prev} disabled={i === 0}>
          ← Zurück
        </button>
        <span className="hidden text-xs text-stone-500 sm:inline dark:text-rose-100/60">Laut mitsprechen hilft beim Merken.</span>
        <button type="button" className="btn-primary" onClick={next} autoFocus>
          {last ? (doneLabel ?? "Jetzt üben – 10 Fragen") : 'Weiter →'}
        </button>
      </div>
    </div>
  )
}
