import { useEffect, useRef, useState } from 'react'
import { updateHangul } from '../../db/repo'
import {
  BOSS_LIVES,
  PASS_SCORE,
  PERFECT_BONUS,
  answerText,
  fastMs,
  finishPractice,
  finishRound,
  isDue,
  isListening,
  isOldMistake,
  isProduction,
  makeBossRound,
  makeMistakesRound,
  makeMix,
  makeRound,
  pointsFor,
  recordAnswer,
  recordMistake,
  requeue,
  whyWrong,
  type HangulProgress,
  type Lesson,
  type LessonGroup,
  type Question,
} from '../../lib/hangul'
import { applyActivity, hourNow, type Activity, type ActivityResult } from '../../lib/gamify'
import { seasonAt } from '../../lib/seasons'
import { gradeFor, type Grade } from '../../lib/srs'
import { playSfx } from '../../lib/sfx'
import { speakAuto, speakKorean, useSpeech } from '../../lib/speech'
import { cx, today } from '../../lib/util'
import ChoiceExercise from './ChoiceExercise'
import { OrderExercise, TilesExercise } from './ArrangeExercise'
import PairsExercise from './PairsExercise'
import SpeakExercise from './SpeakExercise'
import type { AnswerExtra } from './shared'

/** Was gerade geübt wird */
export type Session = { kind: 'lesson'; lesson: Lesson } | { kind: 'mix' } | { kind: 'mistakes' } | { kind: 'boss'; group: LessonGroup }

export const sessionLesson = (s: Session) => (s.kind === 'lesson' ? s.lesson : null)

export interface RoundResult {
  score: number
  total: number
  passedNow: boolean
  /** Herzen vor und nach der Runde */
  pointsBefore: number
  pointsAfter: number
  game?: Omit<ActivityResult, 'p'>
  boss?: { won: boolean; livesLeft: number }
}

type LibraryTitle = { title: string; originalTitle?: string }

const PRAISE = ['Richtig!', '잘 했어! Gut gemacht!', 'Genau!', '좋아! Super!', 'Stimmt!', '대박!']

/** Eine beantwortete Frage, die beim Weitergehen gespeichert wird (bis dahin lässt sich „geraten“ noch setzen) */
interface Pending {
  q: Question
  ok: boolean
  itemResults?: { itemId: string; ok: boolean }[]
  grade?: Grade
  given?: string
  guessed: boolean
}

function buildQueue(session: Session, p: HangulProgress, library: LibraryTitle[]): Question[] {
  switch (session.kind) {
    case 'lesson':
      return makeRound(session.lesson, p, Math.random, library)
    case 'mix':
      return makeMix(p, Math.random, library, today())
    case 'mistakes':
      return makeMistakesRound(p, Math.random, library)
    case 'boss':
      return makeBossRound(session.group, p, Math.random, library)
  }
}

export default function Quiz({
  session,
  progress,
  library,
  onCancel,
  onDone,
}: {
  session: Session
  progress: HangulProgress
  library: LibraryTitle[]
  onCancel: () => void
  onDone: (result: RoundResult) => void
}) {
  const speech = useSpeech()
  const lesson = sessionLesson(session)
  const boss = session.kind === 'boss'
  // Die Runde wird einmal erzeugt; der Lernstand ändert sich währenddessen
  const [queue, setQueue] = useState<Question[]>(() => buildQueue(session, progress, library))
  const originalLength = useRef(queue.length)
  const start = useRef({
    best: lesson ? (progress.best[lesson.id] ?? 0) : 0,
    points: progress.points ?? 0,
    day: today(),
    progress,
  })
  const earned = useRef(0)
  const activity = useRef<Activity>({})
  const maxCombo = useRef(0)
  const pending = useRef<Pending | null>(null)
  const shownAt = useRef(Date.now())
  const finishing = useRef(false)
  const [index, setIndex] = useState(0)
  const [outcome, setOutcome] = useState<{ ok: boolean; points: number; missed: number; why?: string } | null>(null)
  const [guessed, setGuessed] = useState(false)
  const [results, setResults] = useState<boolean[]>([])
  const [lives, setLives] = useState(BOSS_LIVES)
  const q = queue[index]
  const answered = outcome !== null
  const isRetry = index >= originalLength.current
  const focus = new Set(seasonAt(start.current.day).theme.focus)

  useEffect(() => {
    shownAt.current = Date.now()
  }, [index])

  /** Antwort speichern (Lernstand, Wiederholung, Fehlerheft) */
  const commit = () => {
    const pd = pending.current
    pending.current = null
    if (!pd) return Promise.resolve()
    const day = today()
    return updateHangul((p) => {
      let next = p
      if (pd.itemResults) {
        next = pd.itemResults.reduce((acc, r) => recordAnswer(acc, r.itemId, r.ok, day), next)
        for (const r of pd.itemResults) if (!r.ok) next = recordMistake(next, r.itemId, '', day)
      } else {
        next = recordAnswer(next, pd.q.itemId, pd.ok, day, pointsFor(pd.q), pd.guessed ? 1 : pd.grade)
        if (!pd.ok) next = recordMistake(next, pd.q.itemId, pd.given ?? '', day)
      }
      return next
    })
  }

  // Abbrechen oder Verlassen: die letzte Antwort trotzdem speichern
  const commitRef = useRef(commit)
  commitRef.current = commit
  useEffect(() => () => void commitRef.current(), [])

  const finish = async (livesLeft: number) => {
    if (finishing.current) return
    finishing.current = true
    await commit()
    const total = originalLength.current
    const score = results.slice(0, total).filter(Boolean).length
    const perfect = total > 0 && score === total
    const won = boss && livesLeft > 0
    const day = today()
    let game: ActivityResult | undefined
    await updateHangul((p) => {
      const base = lesson ? finishRound(p, lesson.id, score, day, total) : finishPractice(p, score, total, day)
      game = applyActivity(
        base,
        { ...activity.current, rounds: 1, perfect: perfect ? 1 : 0, maxCombo: maxCombo.current, bosses: won ? 1 : 0 },
        day,
        hourNow(),
        { crown: won && session.kind === 'boss' ? session.group : undefined },
      )
      return game.p
    })
    const { p: _p, ...gameInfo } = game!
    void _p
    onDone({
      score,
      total,
      passedNow: !!lesson && score >= PASS_SCORE && start.current.best < PASS_SCORE,
      pointsBefore: start.current.points,
      pointsAfter: start.current.points + earned.current + (perfect ? PERFECT_BONUS : 0),
      game: gameInfo,
      boss: boss ? { won, livesLeft } : undefined,
    })
  }

  const next = async () => {
    if (boss && lives <= 0) return finish(0)
    if (index + 1 < queue.length) {
      await commit()
      setIndex(index + 1)
      setOutcome(null)
      setGuessed(false)
      return
    }
    return finish(lives)
  }

  const answer = (ok: boolean, itemResults?: { itemId: string; ok: boolean }[], extra?: AnswerExtra) => {
    if (answered) return
    const day = start.current.day
    const first = !isRetry
    const ms = Date.now() - shownAt.current
    const grade = extra?.grade ?? (itemResults ? undefined : gradeFor(ok, ms, fastMs(q)))
    pending.current = { q, ok, itemResults, grade, given: extra?.given, guessed: false }

    // Zähler für XP und Quests – nur der erste Versuch zählt
    const a = activity.current
    const add = (k: keyof Activity, n = 1) => (a[k] = (a[k] ?? 0) + n)
    let points: number
    if (itemResults) {
      points = itemResults.filter((r) => r.ok).length
      if (first) {
        add('answers', itemResults.length)
        add('correct', points)
        for (const r of itemResults) if (r.ok && isOldMistake(start.current.progress, r.itemId, day)) add('fixed')
      }
    } else {
      points = ok ? pointsFor(q) : 0
      if (first) {
        add('answers')
        if (q.type === 'speak') add('speak')
        if (ok) {
          add('correct')
          if (isProduction(q) && q.type !== 'speak') add('tiles')
          if (isListening(q)) add('listen')
          const sp = start.current.progress
          if (sp.items[q.itemId] !== undefined && isDue(sp, q.itemId, day)) add('due')
          if (isOldMistake(sp, q.itemId, day)) add('fixed')
          if (lesson && focus.has(lesson.id)) add('season')
        }
      }
    }
    earned.current += points

    const newResults = [...results, ok]
    let combo = 0
    for (let i = newResults.length - 1; i >= 0 && newResults[i]; i--) combo++
    maxCombo.current = Math.max(maxCombo.current, combo)
    playSfx(ok ? (combo === 5 || combo === 10 ? 'combo' : 'correct') : 'wrong')

    setOutcome({ ok, points, missed: itemResults ? itemResults.filter((r) => !r.ok).length : 0, why: ok ? undefined : whyWrong(q, extra?.given) })
    setResults(newResults)
    if (!ok) {
      if (boss) setLives((l) => l - 1)
      // Fehler nochmal: am Ende der Runde ein zweites Mal
      else setQueue((cur) => requeue(cur, index, originalLength.current))
    }
    // Nach der Antwort vorlesen: Dialoge mit der Antwort in der zweiten Stimme
    if (q.type === 'choice' && q.reply) speakKorean(q.reply.say, { voice: q.reply.voice })
    else if (q.say && q.type !== 'pairs' && q.type !== 'speak') speakAuto(q.say, { voice: q.type === 'choice' ? q.voice : undefined })
  }

  const toggleGuessed = () => {
    if (!pending.current) return
    pending.current.guessed = !pending.current.guessed
    setGuessed(pending.current.guessed)
  }

  // Die Rückmeldung bleibt stehen, bis man selbst weitergeht (Weiter oder Enter) – auch bei richtigen Antworten
  const nextRef = useRef(next)
  nextRef.current = next

  // Enter = weiter, Esc = abbrechen, G = geraten (die Übungen haben eigene Tasten)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('[aria-modal="true"]')) return
      if (e.key === 'Enter' && answered) {
        e.preventDefault()
        void nextRef.current()
      } else if (e.key === 'Escape') onCancel()
      else if (e.key.toLowerCase() === 'g' && answered && outcome?.ok) toggleGuessed()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!q) return null
  // Richtige Antworten in Folge (für die Combo-Anzeige)
  let combo = 0
  for (let i = results.length - 1; i >= 0 && results[i]; i--) combo++
  const canGuess = outcome?.ok && q.type !== 'pairs' && q.type !== 'speak'
  const bossOver = boss && lives <= 0

  const chip =
    session.kind === 'boss' ? null : isRetry ? '🔁 Nochmal' : session.kind === 'mix' ? '🔁 Wiederholung' : session.kind === 'mistakes' ? '📕 Fehlerheft' : null
  const header = (
    <>
      {chip && <span className="chip absolute top-3 left-3 text-xs">{chip}</span>}
      {boss && (
        <span className="chip absolute top-3 left-3 text-xs" aria-label={`${lives} Leben`}>
          👹 Boss {'❤️'.repeat(Math.max(0, lives))}
          <span className="opacity-30">{'🖤'.repeat(BOSS_LIVES - Math.max(0, lives))}</span>
        </span>
      )}
      {combo >= 3 && (
        <span key={combo} className="chip animate-pop absolute top-3 right-3 font-bold text-orange-600 dark:text-orange-300">
          🔥 {combo}er-Combo
        </span>
      )}
    </>
  )
  const props = { header, answered, onAnswer: answer }
  const solution = answerText(q)

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <button type="button" className="btn-ghost -ml-3" onClick={onCancel} title="Abbrechen (Esc)">
          ✕
        </button>
        <div className="flex flex-1 gap-1" aria-label={`Frage ${index + 1} von ${queue.length}`}>
          {queue.map((_, i) => (
            <span
              key={i}
              className={cx(
                'h-2 flex-1 rounded-full',
                results[i] === true ? 'bg-emerald-500' : results[i] === false ? 'bg-rose-500' : i === index ? 'bg-pink-300 dark:bg-pink-500/50' : 'bg-rose-100 dark:bg-white/10',
                i >= originalLength.current && results[i] === undefined && i !== index && 'bg-amber-200 dark:bg-amber-500/30',
              )}
            />
          ))}
        </div>
        <span className="text-sm font-bold text-stone-500 tabular-nums dark:text-rose-100/60">
          {index + 1}/{queue.length}
        </span>
      </div>

      {q.type === 'choice' && <ChoiceExercise key={index} q={q} {...props} />}
      {q.type === 'tiles' && <TilesExercise key={index} q={q} {...props} />}
      {q.type === 'order' && <OrderExercise key={index} q={q} {...props} />}
      {q.type === 'pairs' && <PairsExercise key={index} q={q} {...props} />}
      {q.type === 'speak' && <SpeakExercise key={index} q={q} {...props} />}

      {outcome && (
        <div
          className={cx('card flex flex-wrap items-center gap-3 p-4', outcome.ok ? 'border-emerald-200 dark:border-emerald-500/30' : 'border-rose-200 dark:border-rose-500/30')}
          aria-live="polite"
        >
          <span className={cx('text-2xl', outcome.ok && 'animate-pop')} aria-hidden>
            {outcome.ok ? '💗' : '💡'}
          </span>
          <div className="min-w-48 flex-1 text-sm">
            <div className="font-bold">
              {outcome.ok
                ? `${PRAISE[index % PRAISE.length]} +${outcome.points} 💗`
                : q.type === 'pairs'
                  ? `Alle gefunden! ${outcome.missed === 1 ? 'Ein Wort üben' : `${outcome.missed} Wörter üben`} wir bald nochmal.${outcome.points ? ` +${outcome.points} 💗` : ''}`
                  : q.type === 'speak'
                    ? 'Kein Problem – das üben wir bald nochmal.'
                    : `Richtig wäre: ${solution}`}
            </div>
            {outcome.why && <div className="ko text-stone-700 dark:text-rose-100/80">↳ {outcome.why}</div>}
            {q.explain && <div className="ko text-stone-600 dark:text-rose-100/70">{q.explain}</div>}
            {!outcome.ok && !isRetry && !boss && q.type !== 'pairs' && (
              <div className="text-xs text-stone-500 dark:text-rose-100/60">Die Frage kommt am Ende der Runde nochmal – und steht im Fehlerheft.</div>
            )}
            {bossOver && <div className="text-xs font-semibold text-rose-600 dark:text-rose-300">Keine Leben mehr – beim nächsten Mal klappt’s!</div>}
            {canGuess && (
              <button
                type="button"
                onClick={toggleGuessed}
                className={cx('mt-1 rounded-full px-2 py-0.5 text-xs font-semibold transition', guessed ? 'bg-amber-200 text-amber-900 dark:bg-amber-500/30 dark:text-amber-100' : 'text-stone-500 hover:bg-stone-100 dark:text-rose-100/60 dark:hover:bg-white/10')}
                title="Nur geraten? Dann kommt es früher wieder (G)"
                aria-pressed={guessed}
              >
                🎲 {guessed ? 'Geraten – kommt früher wieder' : 'War nur geraten?'}
              </button>
            )}
          </div>
          {q.say && q.type !== 'speak' && speech.canSpeak(q.say) && (
            <>
              <button type="button" className="btn-ghost text-lg" onClick={() => speakKorean(q.say!, { voice: q.type === 'choice' ? q.voice : undefined })} aria-label="Nochmal anhören">
                🔊
              </button>
              <button type="button" className="btn-ghost text-lg" onClick={() => speakKorean(q.say!, { slow: true, voice: q.type === 'choice' ? q.voice : undefined })} aria-label="Langsam anhören">
                🐢
              </button>
            </>
          )}
          <button type="button" className="btn-primary" onClick={() => void next()} autoFocus>
            {bossOver ? 'Auswertung' : 'Weiter'}
          </button>
        </div>
      )}
    </div>
  )
}
