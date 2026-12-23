import { useEffect, useRef, useState } from 'react'
import { updateHangul } from '../../../db/repo'
import { addSpecial, possibleMoves } from '../logic/candy'
import {
  CANDY_LEVELS,
  JAR_SIZE,
  RESCUE_MOVES,
  applyTurn,
  candyStars,
  candyUnlocked,
  finalScore,
  goalsMet,
  moveIn,
  rewardKind,
  startRun,
  starsFor,
  type CandyLevel,
  type CandyRun,
} from '../logic/candyLevels'
import { candyQuestion, type AskState } from '../logic/candyQuestions'
import { gameOf, type Activity, type ActivityResult } from '../logic/gamify'
import { isDue, isOldMistake, saveAnswer, type HangulProgress } from '../logic/progress'
import { fastMs, isListening, type ChoiceQuestion } from '../logic/questionTypes'
import { gradeFor } from '../logic/srs'
import { playPop, playSfx } from '../speech/sfx'
import { canSpeak, speakAuto } from '../speech/speech'
import { cx, today } from '../../../shared/util'
import CandyBoard, { CandyIcon } from './CandyBoard'
import ChoiceExercise from './ChoiceExercise'
import { GameHeader, GameOver, finishGame } from './Games'
import { ListenButtons, useExerciseKeys } from './shared'

const REWARD_TEXT = { stripe: 'ein Streifenbonbon', bomb: 'eine Bombe', rainbow: 'einen Regenbogen' }

/** Bonbon-Regen: Levelkarte und Level */
export function CandyGame({ progress, onBack, onSeason }: { progress: HangulProgress; onBack: () => void; onSeason: () => void }) {
  const [play, setPlay] = useState<{ index: number; round: number }>()
  const open = (index: number) => setPlay((p) => ({ index, round: (p?.round ?? 0) + 1 }))
  if (!play) return <LevelMap stars={gameOf(progress).candy} onOpen={open} onBack={onBack} />
  return (
    <Level
      key={play.round}
      level={CANDY_LEVELS[play.index]}
      number={play.index + 1}
      progress={progress}
      onAgain={() => open(play.index)}
      onNext={play.index + 1 < CANDY_LEVELS.length ? () => open(play.index + 1) : undefined}
      onBack={() => setPlay(undefined)}
      onSeason={onSeason}
    />
  )
}

const Stars = ({ n }: { n: number }) => (
  <span className="tracking-tight" aria-hidden>
    {'⭐'.repeat(n)}
    <span className="opacity-25 grayscale">{'⭐'.repeat(3 - n)}</span>
  </span>
)

function LevelMap({ stars, onOpen, onBack }: { stars: Record<string, number>; onOpen: (index: number) => void; onBack: () => void }) {
  useExerciseKeys(true, (e) => e.key === 'Escape' && onBack())
  const next = CANDY_LEVELS.findIndex((l, i) => !stars[l.id] && candyUnlocked(stars, i))
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <GameHeader
        title="🍬 Bonbon-Regen"
        onBack={onBack}
        right={
          <span className="chip font-bold tabular-nums">
            ⭐ {candyStars(stars)}/{CANDY_LEVELS.length * 3}
          </span>
        }
      />
      <div className="card space-y-2 p-5 text-sm">
        <p>
          Tausch zwei Nachbarn, damit mindestens drei gleiche Bonbons in einer Reihe liegen. Geplatzte Bonbons füllen das Fragenglas: Ist es voll, kommt eine Koreanisch-Frage, und die
          richtige Antwort bringt dir ein Spezialbonbon.
        </p>
        <p className="text-stone-500 dark:text-rose-100/60">Es kommt nur, was du schon geübt hast. Deine Antworten zählen für deinen Lernstand.</p>
      </div>
      <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 sm:gap-3">
        {CANDY_LEVELS.map((l, i) => {
          const open = candyUnlocked(stars, i)
          return (
            <button
              key={l.id}
              type="button"
              disabled={!open}
              onClick={() => onOpen(i)}
              autoFocus={i === next}
              aria-label={`Level ${i + 1}, ${open ? `${stars[l.id] ?? 0} von 3 Sternen` : 'noch gesperrt'}`}
              className={cx(
                'card flex aspect-square flex-col items-center justify-center gap-1 transition enabled:hover:-translate-y-0.5 enabled:hover:shadow-md disabled:opacity-45',
                i === next && 'border-2 border-pink-400 bg-pink-50 dark:bg-pink-500/20',
              )}
            >
              <span className="text-xl font-bold">{open ? i + 1 : '🔒'}</span>
              <span className="text-[10px] sm:text-xs">
                <Stars n={stars[l.id] ?? 0} />
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Was im Level noch fehlt */
function Goals({ level, run }: { level: CandyLevel; run: CandyRun }) {
  const chip = (key: string, icon: React.ReactNode, left: number, label: string) => (
    <span key={key} className={cx('chip gap-1 text-sm tabular-nums', left === 0 && 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-100')} title={label} aria-label={left ? `${label}: noch ${left}` : `${label}: geschafft`}>
      {icon} {left || '✓'}
    </span>
  )
  const iceTotal = level.ice?.join('').split('#').length
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-bold">Noch:</span>
      {level.score && chip('score', '🎯', Math.max(0, level.score - run.score), 'Punkte')}
      {Object.entries(level.collect ?? {}).map(([c, n]) => chip(c, <CandyIcon color={Number(c)} className="size-5" />, Math.max(0, n - (run.collected[Number(c)] ?? 0)), 'Bonbons sammeln'))}
      {iceTotal && chip('ice', '🧊', run.ice.length, 'Eisfelder')}
    </div>
  )
}

interface Asking {
  q: ChoiceQuestion
  rescue: boolean
  retry: boolean
  since: number
  answer?: { ok: boolean; text: string }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

function Level({
  level,
  number,
  progress,
  onAgain,
  onNext,
  onBack,
  onSeason,
}: {
  level: CandyLevel
  number: number
  progress: HangulProgress
  onAgain: () => void
  onNext?: () => void
  onBack: () => void
  onSeason: () => void
}) {
  const [run, setRun] = useState(() => startRun(level))
  const [popping, setPopping] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState<Asking>()
  const [note, setNote] = useState('')
  const [hint, setHint] = useState<[number, number]>()
  const [end, setEnd] = useState<{ won: boolean; score: number }>()
  const [result, setResult] = useState<ActivityResult>()
  const alive = useRef(true)
  const working = useRef(false)
  const ask = useRef<AskState>({ asked: [], retry: [] })
  const streak = useRef(0)
  const rescued = useRef(false)
  const activity = useRef<Activity>({})
  const settled = useRef(false)
  /** Stand nach dem laufenden Zug, auch wenn die Kaskade noch zu sehen ist */
  const latest = useRef(run)
  /** Einträge, die schon als fällig oder alter Fehler gezählt haben */
  const counted = useRef(new Set<string>())
  /** Lernstand vom Anfang: War etwas fällig oder ein alter Fehler? */
  const before = useRef(progress)

  /** Antworten (und den Sieg) einrechnen, genau einmal */
  const settle = (won?: { stars: number }) => {
    if (settled.current || (!won && !activity.current.answers)) return
    settled.current = true
    const extra: Activity = won ? { candy: 1, bonus: won.stars * 5 } : {}
    void finishGame({ ...activity.current, ...extra }, won && { candy: { id: level.id, score: won.stars } }).then((r) => alive.current && setResult(r))
  }
  const win = (r: CandyRun) => settle({ stars: starsFor(level, finalScore(r)) })
  const settleRef = useRef<() => void>(() => {})
  settleRef.current = () => (goalsMet(level, latest.current) ? win(latest.current) : settle())

  // Abbrechen oder Verlassen: Die Antworten zählen trotzdem, ein Sieg auch mitten in der letzten Kaskade
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      settleRef.current()
    }
  }, [])

  // Nach einer längeren Pause einen möglichen Zug zeigen
  useEffect(() => {
    setHint(undefined)
    if (busy || asking || end) return
    const t = setInterval(() => {
      const moves = possibleMoves(run.board)
      setHint(moves[Math.floor(Math.random() * moves.length)])
      setTimeout(() => alive.current && setHint(undefined), 1000)
    }, 9000)
    return () => clearInterval(t)
  }, [run.board, busy, asking, end])

  const finish = (r: CandyRun, won: boolean) => {
    const score = won ? finalScore(r) : r.score
    if (won) win(r)
    else settle()
    setEnd({ won, score })
  }

  const nextQuestion = (rescue: boolean): boolean => {
    const q = candyQuestion(progress, ask.current, today(), canSpeak)
    if (!q) return false
    const retry = ask.current.retry.includes(q.itemId)
    ask.current = { asked: [...ask.current.asked.filter((x) => x !== q.itemId), q.itemId], retry: ask.current.retry.filter((x) => x !== q.itemId) }
    setAsking({ q, rescue, retry, since: Date.now() })
    return true
  }

  /** Nach Zug oder Frage: gewonnen, neue Frage, Rettung oder verloren */
  const goOn = (r: CandyRun) => {
    if (goalsMet(level, r)) finish(r, true)
    else if (r.jar >= JAR_SIZE && nextQuestion(false)) setRun({ ...r, jar: r.jar - JAR_SIZE })
    else if (r.moves > 0) return
    else if (!rescued.current && nextQuestion(true)) rescued.current = true
    else finish(r, false)
  }

  const swap = async (a: number, b: number) => {
    if (working.current || asking || end) return
    working.current = true
    setBusy(true)
    setNote('')
    const turn = moveIn(level, run, a, b)
    if (!turn) {
      // Kein Treffer: hin und wieder zurück
      const swapped = [...run.board]
      ;[swapped[a], swapped[b]] = [swapped[b], swapped[a]]
      setRun({ ...run, board: swapped })
      playSfx('tap')
      await wait(220)
      setRun(run)
      await wait(150)
    } else {
      const done = applyTurn(run, turn)
      latest.current = done
      setRun({ ...run, board: turn.swapped, moves: run.moves - 1 })
      await wait(220)
      for (let s = 0; s < turn.steps.length && alive.current; s++) {
        setPopping(turn.steps[s].cleared)
        playPop(s)
        await wait(200)
        setPopping([])
        setRun(applyTurn(run, { ...turn, board: turn.steps[s].board }, s + 1))
        if (s === 2) setNote('Kaskade! 🎉')
        await wait(280)
      }
      if (!alive.current) return
      if (turn.shuffled) {
        setNote('Kein Zug mehr möglich, die Bonbons werden gemischt.')
        await wait(500)
        if (!alive.current) return
      }
      setRun(done)
      goOn(done)
    }
    working.current = false
    setBusy(false)
  }

  const answer = (ok: boolean, given: string) => {
    if (!asking || asking.answer) return
    const { q, retry } = asking
    const day = today()
    const grade = gradeFor(ok, Date.now() - asking.since, fastMs(q))
    void updateHangul((p) => saveAnswer(p, { itemId: q.itemId, ok, given, grade }, day))
    // Für XP und Quests zählt nur der erste Versuch
    if (!retry) {
      const a = activity.current
      const add = (k: keyof Activity) => (a[k] = (a[k] ?? 0) + 1)
      add('answers')
      if (ok) {
        add('correct')
        if (isListening(q)) add('listen')
        // Bei wenig Geübtem kommt derselbe Eintrag mehrmals im Level
        if (!counted.current.has(q.itemId)) {
          counted.current.add(q.itemId)
          if (isDue(before.current, q.itemId, day)) add('due')
          if (isOldMistake(before.current, q.itemId, day)) add('fixed')
        }
      }
    }
    if (!ok && !retry) ask.current.retry.push(q.itemId)
    streak.current = ok ? streak.current + 1 : 0
    playSfx(ok ? 'correct' : 'wrong')
    if (q.reply) speakAuto(q.reply.say, { voice: q.reply.voice })
    else if (q.say) speakAuto(q.say, { voice: q.voice })
    const text = ok ? (asking.rescue ? `Du bekommst ${RESCUE_MOVES} Züge dazu.` : `Du bekommst ${REWARD_TEXT[rewardKind(streak.current)]}.`) : asking.rescue || retry ? 'Das üben wir ein andermal.' : 'Das kommt später noch einmal.'
    setAsking({ ...asking, answer: { ok, text } })
  }

  const closeQuestion = () => {
    if (!asking?.answer) return
    const { rescue, answer: a } = asking
    setAsking(undefined)
    let r = run
    if (a.ok && rescue) r = { ...r, moves: RESCUE_MOVES }
    else if (a.ok) {
      const { board, at } = addSpecial(r.board, rewardKind(streak.current))
      r = { ...r, board }
      if (at >= 0) setNote('Dein Spezialbonbon ist auf dem Brett.')
    }
    setRun(r)
    goOn(r)
  }

  useExerciseKeys(true, (e) => {
    if (e.key === 'Escape') onBack()
    else if (e.key === 'Enter' && asking?.answer) {
      e.preventDefault()
      closeQuestion()
    }
  })

  if (end) {
    const stars = end.won ? starsFor(level, end.score) : 0
    return (
      <div className="space-y-3">
        <GameOver
          emoji={end.won ? '⭐'.repeat(stars) : '🍬'}
          title={end.won ? `Level ${number} geschafft!` : 'Knapp daneben!'}
          text={
            end.won
              ? `${end.score} Punkte.${stars < 3 ? ` Für ${stars + 1} Sterne brauchst du ${level.stars[stars - 1]}.` : ' Alle drei Sterne!'}`
              : 'Die Züge sind aufgebraucht. Beim nächsten Mal klappt’s, deine Antworten zählen trotzdem.'
          }
          result={result}
          onAgain={onAgain}
          onNext={end.won ? onNext : undefined}
          onBack={onBack}
          backLabel="Levelkarte"
          celebrate={end.won}
          onSeason={onSeason}
        />
      </div>
    )
  }

  const a = asking?.answer
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <GameHeader
        title={`🍬 Level ${number}`}
        onBack={onBack}
        right={
          <span className="chip text-sm font-bold tabular-nums">
            {run.moves} {run.moves === 1 ? 'Zug' : 'Züge'} · {run.score} Punkte
          </span>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Goals level={level} run={run} />
        <div className="flex items-center gap-2 text-sm" title="Fragenglas: Ist es voll, kommt eine Frage">
          <span aria-hidden>🫙</span>
          <div className="h-3 w-28 overflow-hidden rounded-full bg-rose-100 dark:bg-white/10" role="progressbar" aria-label="Fragenglas" aria-valuenow={Math.min(run.jar, JAR_SIZE)} aria-valuemax={JAR_SIZE}>
            <div className="h-full rounded-full bg-gradient-to-r from-pink-400 to-purple-500 transition-all duration-300" style={{ width: `${Math.min(100, (run.jar / JAR_SIZE) * 100)}%` }} />
          </div>
        </div>
      </div>

      {asking ? (
        <div className="space-y-4">
          <p className="text-center font-bold">
            {asking.rescue ? `Keine Züge mehr! Die richtige Antwort bringt dir ${RESCUE_MOVES} Züge.` : asking.retry ? 'Das Glas ist voll! Diese Frage kennst du schon.' : 'Das Glas ist voll! Hol dir ein Spezialbonbon.'}
          </p>
          <ChoiceExercise key={asking.since} q={asking.q} answered={!!a} onAnswer={(ok, _r, extra) => answer(ok, extra?.given ?? '')} />
          {a && (
            <div className={cx('card flex flex-wrap items-center gap-4 p-4', a.ok ? 'border-emerald-200 dark:border-emerald-500/30' : 'border-rose-200 dark:border-rose-500/30')} aria-live="polite">
              <div className="min-w-48 flex-1">
                <div className="font-bold">
                  {a.ok ? (
                    'Richtig!'
                  ) : (
                    <>
                      Richtig wäre: <span className={cx(asking.q.optionLang === 'ko' && 'ko')}>{asking.q.answer}</span>
                    </>
                  )}
                </div>
                {asking.q.explain && <div className="ko text-stone-600 dark:text-rose-100/70">{asking.q.explain}</div>}
                <div className="text-sm">{a.text}</div>
              </div>
              {asking.q.say && <ListenButtons text={asking.q.say} voice={asking.q.voice} />}
              <button type="button" className="btn-primary" onClick={closeQuestion} autoFocus>
                Weiter
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          <CandyBoard board={run.board} ice={run.ice} popping={popping} hint={hint} locked={busy} onSwap={(x, y) => void swap(x, y)} />
          <p className="min-h-5 text-center text-sm font-semibold text-stone-600 dark:text-rose-100/70" aria-live="polite">
            {note}
          </p>
        </>
      )}
    </div>
  )
}
