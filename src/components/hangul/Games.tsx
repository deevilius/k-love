import { useEffect, useMemo, useRef, useState } from 'react'
import { updateHangul } from '../../db/repo'
import { makeBlitz, makeMemory, markPracticed, practicedCards, type GameCard, type HangulProgress } from '../../lib/hangul'
import { applyActivity, gameOf, hourNow, weekId, type Activity, type ActivityExtra, type ActivityResult } from '../../lib/gamify'
import type { Story } from '../../lib/koreanStories'
import { playSfx } from '../../lib/sfx'
import { speakKorean } from '../../lib/speech'
import { cx, today } from '../../lib/util'
import { GameNews } from './Done'
import { ListenButtons, PromptCard, useExerciseKeys } from './shared'
import { Confetti } from './ui'

/** Spiel beenden: Übungstag merken, XP und Quests einrechnen */
async function finishGame(activity: Activity, extra?: ActivityExtra): Promise<ActivityResult> {
  const day = today()
  let result: ActivityResult | undefined
  await updateHangul((p) => {
    result = applyActivity(markPracticed(p, day), activity, day, hourNow(), extra)
    return result.p
  })
  return result!
}

function GameHeader({ title, onBack, right }: { title: string; onBack: () => void; right?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <button type="button" className="btn-ghost -ml-3" onClick={onBack} title="Zurück (Esc)">
        ✕
      </button>
      <h1 className="h-display flex-1 text-xl font-bold">{title}</h1>
      {right}
    </div>
  )
}

function GameOver({
  emoji,
  title,
  text,
  result,
  onAgain,
  onBack,
  onSeason,
}: {
  emoji: string
  title: string
  text: string
  result?: ActivityResult
  onAgain?: () => void
  onBack: () => void
  onSeason: () => void
}) {
  useEffect(() => playSfx('levelup'), [])
  return (
    <div className="mx-auto max-w-md space-y-3">
      <Confetti count={16} />
      <div className="card flex flex-col items-center gap-3 px-6 py-10 text-center">
        <div className="text-5xl" aria-hidden>
          {emoji}
        </div>
        <h2 className="h-display text-2xl font-bold">{title}</h2>
        <p className="text-sm text-stone-600 dark:text-rose-100/70">{text}</p>
        {result && result.xp > 0 && (
          <span className="chip animate-pop font-bold text-purple-700 dark:text-purple-200">
            +{result.seasonXp} XP{result.catchUp ? ' (×2 Aufholbonus)' : ''}
          </span>
        )}
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {onAgain && (
            <button type="button" className="btn-primary" onClick={onAgain} autoFocus>
              Nochmal
            </button>
          )}
          <button type="button" className={onAgain ? 'btn-ghost' : 'btn-primary'} onClick={onBack}>
            Übersicht
          </button>
        </div>
      </div>
      {result && <GameNews game={result} onSeason={onSeason} />}
    </div>
  )
}

// ---------- Blitzrunde ----------

export const BLITZ_SECONDS = 60

/**
 * Blitzrunde: 60 Sekunden, Wort und Übersetzung – stimmt das? Schnelles Abrufen von Geübtem (← falsch, → stimmt).
 * Keine Wertung im Lernstand: Es geht um Tempo und Spaß.
 */
export function BlitzRound({ progress, onBack, onSeason }: { progress: HangulProgress; onBack: () => void; onSeason: () => void }) {
  const [round, setRound] = useState(0)
  const cards = useMemo(() => practicedCards(progress), [progress])
  return <Blitz key={round} cards={cards} progress={progress} onAgain={() => setRound((r) => r + 1)} onBack={onBack} onSeason={onSeason} />
}

function Blitz({ cards, progress, onAgain, onBack, onSeason }: { cards: GameCard[]; progress: HangulProgress; onAgain: () => void; onBack: () => void; onSeason: () => void }) {
  const items = useMemo(() => makeBlitz(cards, 300), [cards])
  const [i, setI] = useState(0)
  const [score, setScore] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null)
  const [left, setLeft] = useState(BLITZ_SECONDS)
  const [started, setStarted] = useState(false)
  const [result, setResult] = useState<ActivityResult>()
  const ended = useRef(false)
  const g = gameOf(progress)
  const weekBest = g.blitzWeek?.week === weekId(today()) ? g.blitzWeek.best : 0

  useEffect(() => {
    if (!started) return
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000)
    return () => clearInterval(t)
  }, [started])

  useEffect(() => {
    if (left > 0 || ended.current) return
    ended.current = true
    void finishGame({ blitz: 1, blitzBest: score, bonus: score }).then(setResult)
  }, [left, score])

  const pick = (says: boolean) => {
    if (!started || left === 0) return
    const item = items[i]
    const ok = item.ok === says
    if (ok) setScore((s) => s + 1)
    else setMistakes((m) => m + 1)
    playSfx(ok ? 'tap' : 'wrong')
    setFlash(ok ? 'ok' : 'bad')
    setTimeout(() => setFlash(null), 180)
    setI((n) => (n + 1) % items.length)
  }

  useExerciseKeys(true, (e) => {
    if (e.key === 'Escape') onBack()
    else if (!started && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      setStarted(true)
    } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'f') {
      e.preventDefault()
      pick(false)
    } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'j') {
      e.preventDefault()
      pick(true)
    }
  })

  if (left === 0)
    return (
      <GameOver
        emoji="⚡"
        title={`${score} Punkte!`}
        text={`${mistakes} ${mistakes === 1 ? 'Fehler' : 'Fehler'}. ${score > weekBest ? 'Neuer Wochenrekord! 🎉' : `Wochenrekord: ${weekBest}`}`}
        result={result}
        onAgain={onAgain}
        onBack={onBack}
        onSeason={onSeason}
      />
    )

  const item = items[i]
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <GameHeader
        title="⚡ Blitzrunde"
        onBack={onBack}
        right={
          <span className="chip font-bold tabular-nums">
            ⏱ {left} s · {score} Punkte
          </span>
        }
      />
      {!started ? (
        <div className="card space-y-4 p-6 text-center">
          <p>
            {BLITZ_SECONDS} Sekunden, so viele wie möglich: Stimmt die Übersetzung? Nur Dinge, die du schon geübt hast.
            {weekBest > 0 && <> Dein Rekord diese Woche: <b>{weekBest}</b>.</>}
          </p>
          <p className="text-sm text-stone-500 dark:text-rose-100/60">← oder F = falsch, → oder J = stimmt</p>
          <button type="button" className="btn-primary" onClick={() => setStarted(true)} autoFocus>
            Los!
          </button>
        </div>
      ) : (
        item && (
          <>
            <PromptCard caption="Stimmt das?">
              <div className={cx('ko font-bold transition', item.ko.length === 1 ? 'text-8xl' : 'text-5xl', flash === 'ok' && 'text-emerald-600', flash === 'bad' && 'animate-shake text-rose-600')} lang="ko">
                {item.ko}
              </div>
              <div className="text-2xl font-semibold">= {item.de}</div>
            </PromptCard>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className="card py-5 text-xl font-bold transition hover:border-rose-300 hover:shadow-md" onClick={() => pick(false)}>
                ✗ Falsch <span className="text-xs text-stone-400">←</span>
              </button>
              <button type="button" className="card py-5 text-xl font-bold transition hover:border-emerald-300 hover:shadow-md" onClick={() => pick(true)}>
                ✓ Stimmt <span className="text-xs text-stone-400">→</span>
              </button>
            </div>
          </>
        )
      )}
    </div>
  )
}

// ---------- Memory ----------

interface MemoryTile {
  id: string
  pair: string
  side: 'ko' | 'de'
  card: GameCard
}

/** Memory: Karten aufdecken und Koreanisch ↔ Bedeutung finden (Bild + Wort + Ton) */
export function MemoryGame({ progress, onBack, onSeason }: { progress: HangulProgress; onBack: () => void; onSeason: () => void }) {
  const [round, setRound] = useState(0)
  const cards = useMemo(() => practicedCards(progress), [progress])
  return <Memory key={round} cards={cards} onAgain={() => setRound((r) => r + 1)} onBack={onBack} onSeason={onSeason} />
}

function Memory({ cards, onAgain, onBack, onSeason }: { cards: GameCard[]; onAgain: () => void; onBack: () => void; onSeason: () => void }) {
  const tiles = useMemo(() => {
    const picked = makeMemory(cards)
    const all: MemoryTile[] = picked.flatMap((c) => [
      { id: `ko:${c.ko}`, pair: c.ko, side: 'ko' as const, card: c },
      { id: `de:${c.ko}`, pair: c.ko, side: 'de' as const, card: c },
    ])
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[all[i], all[j]] = [all[j], all[i]]
    }
    return all
  }, [cards])
  const [open, setOpen] = useState<string[]>([])
  const [found, setFound] = useState<string[]>([])
  const [moves, setMoves] = useState(0)
  const [result, setResult] = useState<ActivityResult>()
  const pairs = tiles.length / 2
  const done = found.length === pairs && pairs > 0

  useEffect(() => {
    if (!done) return
    // Bonus für wenige Züge
    void finishGame({ memory: 1, bonus: Math.max(0, 10 - (moves - pairs)) }).then(setResult)
  }, [done, moves, pairs])

  useExerciseKeys(true, (e) => e.key === 'Escape' && onBack())

  const flip = (t: MemoryTile) => {
    if (open.length === 2 || open.includes(t.id) || found.includes(t.pair)) return
    if (t.side === 'ko') speakKorean(t.card.ko)
    const next = [...open, t.id]
    setOpen(next)
    if (next.length < 2) return
    setMoves((m) => m + 1)
    const [a, b] = next.map((id) => tiles.find((x) => x.id === id)!)
    if (a.pair === b.pair) {
      playSfx('correct')
      setFound((f) => [...f, a.pair])
      setOpen([])
    } else setTimeout(() => setOpen([]), 900)
  }

  if (done) return <GameOver emoji="🃏" title="Alle Paare gefunden!" text={`${moves} Züge für ${pairs} Paare.`} result={result} onAgain={onAgain} onBack={onBack} onSeason={onSeason} />

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <GameHeader
        title="🃏 Memory"
        onBack={onBack}
        right={
          <span className="chip font-bold tabular-nums">
            {found.length}/{pairs} Paare · {moves} Züge
          </span>
        }
      />
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {tiles.map((t) => {
          const shown = open.includes(t.id) || found.includes(t.pair)
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => flip(t)}
              className={cx(
                'card flex aspect-[4/3] flex-col items-center justify-center gap-1 p-2 text-center font-bold transition',
                shown ? 'animate-pop' : 'bg-gradient-to-br from-pink-400 to-purple-500 text-white hover:-translate-y-0.5 hover:shadow-md',
                found.includes(t.pair) && 'border-emerald-300 bg-emerald-50 opacity-70 dark:bg-emerald-500/15',
              )}
              aria-label={shown ? (t.side === 'ko' ? t.card.ko : t.card.de) : 'Verdeckte Karte'}
            >
              {shown ? (
                t.side === 'ko' ? (
                  <span className="ko text-2xl" lang="ko">
                    {t.card.ko}
                  </span>
                ) : (
                  <>
                    {t.card.emoji && <span className="text-2xl">{t.card.emoji}</span>}
                    <span className="text-xs leading-tight">{t.card.de}</span>
                  </>
                )
              ) : (
                <span className="ko text-2xl opacity-80">한</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ---------- Mini-Geschichten ----------

/**
 * Mini-Geschichte: erst lesen und hören (jedes Wort antippbar), dann drei Verständnisfragen.
 * Verständlicher Input aus bekannten Wörtern plus wenigen neuen.
 */
export function StoryReader({ story, onBack, onSeason }: { story: Story; onBack: () => void; onSeason: () => void }) {
  const [phase, setPhase] = useState<'read' | 'quiz' | 'done'>('read')
  const [shownWord, setShownWord] = useState<string | null>(null)
  const [shownLines, setShownLines] = useState<number[]>([])
  const [qi, setQi] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [result, setResult] = useState<ActivityResult>()
  const playing = useRef(false)

  const playAll = (from = 0) => {
    if (from >= story.lines.length) {
      playing.current = false
      return
    }
    playing.current = true
    speakKorean(story.lines[from].ko, { voice: from % 2 ? 'w' : 'm', onEnd: () => playing.current && setTimeout(() => playAll(from + 1), 400) })
  }

  useExerciseKeys(true, (e) => e.key === 'Escape' && onBack())

  const q = story.questions[qi]
  const answer = (opt: string) => {
    if (chosen) return
    setChosen(opt)
    const ok = opt === q.answer
    playSfx(ok ? 'correct' : 'wrong')
    if (ok) setScore((s) => s + 1)
  }
  const nextQuestion = () => {
    if (qi + 1 < story.questions.length) {
      setQi(qi + 1)
      setChosen(null)
      return
    }
    setPhase('done')
    void finishGame({ stories: 1, correct: score }, { story: { id: story.id, score } }).then(setResult)
  }

  if (phase === 'done')
    return (
      <GameOver
        emoji={story.emoji}
        title={`${score} von ${story.questions.length} verstanden`}
        text={score === story.questions.length ? 'Alles verstanden – 대박!' : 'Lies die Geschichte ruhig nochmal und tippe die Wörter an, die du nicht kennst.'}
        result={result}
        onBack={onBack}
        onSeason={onSeason}
      />
    )

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <GameHeader title={`${story.emoji} ${story.title}`} onBack={onBack} />
      {phase === 'read' ? (
        <>
          <p className="text-sm text-stone-600 dark:text-rose-100/70">Hör zu und lies mit. Tippe ein Wort an, um seine Bedeutung zu sehen – die deutsche Übersetzung des ganzen Satzes gibt es mit „Übersetzung“.</p>
          <div className="card space-y-4 p-5">
            {story.lines.map((line, li) => (
              <div key={li} className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ListenButtons text={line.ko} voice={li % 2 ? 'w' : 'm'} />
                  {line.tokens.map((t, ti) => {
                    const key = `${li}:${ti}`
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setShownWord(shownWord === key ? null : key)
                          speakKorean(t.ko)
                        }}
                        className={cx('rounded-lg px-1.5 py-0.5 text-left transition', shownWord === key ? 'bg-pink-100 dark:bg-pink-500/20' : 'hover:bg-rose-50 dark:hover:bg-white/5')}
                      >
                        <span className="ko block text-2xl font-bold" lang="ko">
                          {t.ko}
                        </span>
                        {shownWord === key && <span className="animate-pop block text-xs text-pink-700 dark:text-pink-300">{t.de}</span>}
                      </button>
                    )
                  })}
                </div>
                <button
                  type="button"
                  className="ml-1 text-xs font-semibold text-stone-500 hover:text-pink-700 dark:text-rose-100/60"
                  onClick={() => setShownLines((s) => (s.includes(li) ? s.filter((x) => x !== li) : [...s, li]))}
                >
                  {shownLines.includes(li) ? `„${line.de}“` : 'Übersetzung'}
                </button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-outline" onClick={() => playAll(0)}>
              🔊 Alles anhören
            </button>
            <button type="button" className="btn-primary" onClick={() => setPhase('quiz')}>
              Zu den Fragen →
            </button>
          </div>
        </>
      ) : (
        <>
          <PromptCard caption={`Frage ${qi + 1} von ${story.questions.length}`}>
            <div className="text-2xl leading-snug font-bold">{q.q}</div>
          </PromptCard>
          <div className="grid gap-3 sm:grid-cols-2">
            {q.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => answer(opt)}
                disabled={!!chosen && opt !== q.answer && opt !== chosen}
                className={cx(
                  'card min-h-14 px-4 py-3 font-bold transition',
                  !chosen && 'hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md',
                  chosen && opt === q.answer && 'border-2 border-emerald-400 bg-emerald-100 text-emerald-800 dark:bg-emerald-500/35 dark:text-white',
                  chosen === opt && opt !== q.answer && 'animate-shake border-2 border-rose-400 bg-rose-100 text-rose-700 dark:bg-rose-500/35 dark:text-white',
                  chosen && opt !== q.answer && opt !== chosen && 'opacity-40',
                )}
              >
                {opt}
              </button>
            ))}
          </div>
          {chosen && (
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setPhase('read')}>
                Nochmal lesen
              </button>
              <button type="button" className="btn-primary" onClick={nextQuestion} autoFocus>
                {qi + 1 < story.questions.length ? 'Weiter' : 'Fertig'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
