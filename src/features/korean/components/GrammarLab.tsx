import { useState } from 'react'
import { endingReason } from '../logic/grammar'
import type { GrammarTopic } from '../content/koreanGrammar'
import { speakAuto } from '../speech/speech'
import { cx } from '../../../shared/util'
import { ListenButtons } from './shared'

/**
 * Satz-Labor: Wort und Satzteil umschalten und zusehen, wie sich die Endung ändert.
 * Zum Ausprobieren vor den Lernkarten – ohne Punkte und ohne falsche Antworten.
 */
export default function GrammarLab({ topic }: { topic: GrammarTopic }) {
  const [a, setA] = useState(topic.lab[0].a)
  const [b, setB] = useState(topic.lab[0].b)
  const find = (x: string, y: string) => topic.lab.find((v) => v.a === x && v.b === y)
  const sentence = (find(a, b) ?? topic.lab[0]).sentence

  const choose = (x: string, y: string) => {
    setA(x)
    setB(y)
    const next = find(x, y)
    if (next) speakAuto(next.sentence.ko)
  }

  const row = (label: string, values: string[], current: string, onPick: (v: string) => void, ko: boolean) => (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      <span className="w-16 text-xs font-semibold text-stone-500 dark:text-rose-100/60">{label}</span>
      {values.map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === current}
          onClick={() => onPick(v)}
          className={cx(
            'rounded-xl px-3 py-2 font-bold transition',
            ko ? 'ko text-xl' : 'text-sm',
            v === current ? 'bg-pink-600 text-white shadow' : 'bg-rose-50 hover:bg-rose-100 dark:bg-white/5 dark:hover:bg-white/10',
          )}
        >
          {v}
        </button>
      ))}
    </div>
  )

  return (
    <section className="card space-y-4 p-5" aria-label="Satz-Labor">
      <div>
        <h2 className="font-bold">🧪 Satz-Labor</h2>
        <p className="text-sm text-stone-600 dark:text-rose-100/70">Tausch die Teile aus und achte darauf, was mit der Endung passiert.</p>
      </div>
      {row('Wort', [...new Set(topic.lab.map((v) => v.a))], a, (v) => choose(v, b), true)}
      {row('Satz', [...new Set(topic.lab.map((v) => v.b))], b, (v) => choose(a, v), false)}
      <div className="space-y-2 rounded-2xl bg-rose-50 px-4 py-5 text-center dark:bg-white/5" aria-live="polite">
        <div className="ko flex flex-wrap justify-center gap-x-3 text-4xl font-bold" lang="ko">
          {sentence.tokens.map((t, i) => (
            <span key={i}>
              {t.stem ?? t.ko}
              {t.end && (
                <span key={t.stem! + t.end} className="animate-pop inline-block text-pink-600 dark:text-pink-300">
                  {t.end}
                </span>
              )}
            </span>
          ))}
        </div>
        <div className="text-lg font-semibold">„{sentence.de}“</div>
        {sentence.tokens.map((t) => t.stem && t.end && (
          <div key={t.ko} className="ko text-base text-stone-600 dark:text-rose-100/70">
            💡 {endingReason(t.stem, t.end)}
          </div>
        ))}
        <ListenButtons text={sentence.ko} />
      </div>
    </section>
  )
}
