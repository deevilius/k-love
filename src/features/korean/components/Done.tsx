import { useEffect } from 'react'
import { PASS_SCORE, type Lesson } from '../logic/lessons'
import { PERFECT_BONUS, rankFor } from '../logic/progress'
import { TIERS } from '../logic/seasons'
import { playSfx } from '../speech/sfx'
import { Confetti } from './ui'
import type { RoundResult } from './Quiz'

export default function Done({
  result,
  practice,
  next,
  onAgain,
  onNext,
  onOverview,
  onSeason,
}: {
  result: RoundResult
  /** Keine Stufe (Wiederholung, Fehlerheft, Boss): nichts freizuschalten */
  practice: boolean
  next?: Lesson
  onAgain: () => void
  onNext: (l: Lesson) => void
  onOverview: () => void
  onSeason: () => void
}) {
  const { score, total, passedNow, game, boss } = result
  const passed = practice || score >= PASS_SCORE
  const earned = result.pointsAfter - result.pointsBefore
  const rankBefore = rankFor(result.pointsBefore).rank
  const rankAfter = rankFor(result.pointsAfter).rank
  const ratio = total ? score / total : 0
  const hearts = Math.round(ratio * 5)
  const tierUp = !!game && game.tierAfter > game.tierBefore
  const celebrate = score === total || rankAfter !== rankBefore || !!game?.badges.length || tierUp || !!boss?.won

  useEffect(() => {
    if (celebrate) playSfx('levelup')
  }, [celebrate])

  const msg = boss
    ? boss.won
      ? 'Boss besiegt! Die Krone gehört dir. 👑'
      : 'Der Boss war diesmal stärker – die schwachen Stellen kommen jetzt öfter dran.'
    : score === total
      ? 'Perfekt! 대박! 🎉'
      : ratio >= 0.8
        ? 'Super gemacht! 화이팅!'
        : ratio >= 0.5
          ? 'Gut dabei – noch eine Runde, dann sitzt es.'
          : 'Aller Anfang ist schwer. Schau dir alles nochmal in Ruhe an.'

  return (
    <div className="mx-auto max-w-md space-y-3">
      {celebrate && <Confetti />}
      <div className="card flex flex-col items-center gap-3 px-6 py-10 text-center">
        <div className="text-5xl tabular-nums">
          <b>{score}</b>
          <span className="text-2xl text-stone-400">/{total}</span>
        </div>
        <div className="text-2xl" aria-hidden>
          {'♥'.repeat(hearts)}
          <span className="text-rose-200 dark:text-white/15">{'♥'.repeat(5 - hearts)}</span>
        </div>
        <p className="ko font-semibold">{msg}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {earned > 0 && (
            <span className="chip animate-pop font-bold">
              +{earned} 💗{score === total ? ` (inkl. ${PERFECT_BONUS} Perfekt-Bonus)` : ''}
            </span>
          )}
          {game && game.xp > 0 && (
            <span className="chip animate-pop font-bold text-purple-700 dark:text-purple-200">
              +{game.seasonXp} XP{game.catchUp ? ' (×2 Aufholbonus)' : ''}
            </span>
          )}
        </div>
        {rankAfter !== rankBefore && (
          <p className="animate-pop rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 px-4 py-2 font-bold text-white shadow">
            {rankAfter.emoji} Aufgestiegen: {rankAfter.name} <span className="ko font-normal">{rankAfter.ko}</span>
          </p>
        )}
        {passedNow && next && <p className="chip">🔓 Neu freigeschaltet: {next.title}</p>}
        {!passed && <p className="text-sm text-stone-500 dark:text-rose-100/70">Ab {PASS_SCORE} richtigen Antworten wird die nächste Stufe frei.</p>}
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {!practice && passed && next ? (
            <button type="button" className="btn-primary" onClick={() => onNext(next)} autoFocus>
              Weiter: {next.title}
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={onAgain} autoFocus>
              Nochmal
            </button>
          )}
          {!practice && passed && next && (
            <button type="button" className="btn-outline" onClick={onAgain}>
              Nochmal
            </button>
          )}
          <button type="button" className="btn-ghost" onClick={onOverview}>
            Übersicht
          </button>
        </div>
      </div>

      {game && <GameNews game={game} onSeason={onSeason} />}
    </div>
  )
}

/** Was es sonst noch gab: Quests, Abzeichen, Pass-Stufen, Pause-Tage */
export function GameNews({ game, onSeason }: { game: NonNullable<RoundResult['game']>; onSeason: () => void }) {
  const tierUp = game.tierAfter > game.tierBefore
  if (!game.quests.length && !game.badges.length && !tierUp && !game.freezeUsed.length && !game.freezeEarned) return null
  return (
    <div className="card space-y-2 p-4 text-sm">
      {game.quests.map((q) => (
        <div key={q.id} className="animate-pop flex items-center gap-2">
          <span aria-hidden>{q.emoji}</span>
          <span className="flex-1">
            Quest geschafft: <b>{q.text}</b>
          </span>
          <span className="font-bold text-purple-700 dark:text-purple-200">+{q.xp} XP</span>
        </div>
      ))}
      {game.badges.map((b) => (
        <div key={b.id} className="animate-pop flex items-center gap-2">
          <span className="text-xl" aria-hidden>
            {b.emoji}
          </span>
          <span className="flex-1">
            Neues Abzeichen: <b>{b.name}</b> – {b.text}
          </span>
        </div>
      ))}
      {tierUp && (
        <button type="button" onClick={onSeason} className="animate-pop flex w-full items-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-3 py-2 text-left font-bold text-white shadow">
          <span aria-hidden>🎟️</span>
          <span className="flex-1">
            Seasonpass: Stufe {game.tierAfter}
            {game.tierAfter >= TIERS ? ' – komplett!' : ''} erreicht
          </span>
          <span>Belohnung abholen →</span>
        </button>
      )}
      {game.freezeUsed.length > 0 && (
        <div className="flex items-center gap-2">
          <span aria-hidden>🧊</span>
          <span>
            {game.freezeUsed.length === 1 ? 'Ein Pause-Tag hat' : `${game.freezeUsed.length} Pause-Tage haben`} deine Serie gerettet.
          </span>
        </div>
      )}
      {game.freezeEarned && (
        <div className="flex items-center gap-2">
          <span aria-hidden>🧊</span>
          <span>Eine Woche geschafft – du hast einen Pause-Tag für deine Serie verdient.</span>
        </div>
      )}
    </div>
  )
}
