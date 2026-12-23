import { useState } from 'react'
import { updateHangul } from '../../../db/repo'
import type { HangulProgress } from '../logic/progress'
import { claimable, claimRewards, gameOf, MAX_FREEZES, seasonState, setArchiveFocus, setCosmetic } from '../logic/gamify'
import { story } from '../content/koreanStories'
import {
  ARCHIVE_RATE,
  CARD_THEMES,
  TIERS,
  XP_PER_TIER,
  cardTheme,
  expectedTier,
  isBehind,
  rewardFor,
  rewardIcon,
  rewardLabel,
  seasonAt,
  seasonById,
  tierOf,
  tierProgress,
  type Reward,
} from '../logic/seasons'
import { playSfx } from '../speech/sfx'
import { cx, today } from '../../../shared/util'
import { Bar, Confetti } from './ui'

const fmtDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })

/** Seasonpass: Stufen, Belohnungen, Kartendesigns, Titel, Sticker-Album und Archiv */
export default function SeasonPanel({ progress, onBack }: { progress: HangulProgress; onBack: () => void }) {
  const day = today()
  const season = seasonAt(day)
  const state = seasonState(progress, day)
  const g = gameOf(progress)
  const tier = tierOf(state.xp)
  const open = claimable({ ...g, season: state }, season.id)
  const behind = isBehind(state, season)
  const theme = cardTheme(season.theme.theme)
  const [got, setGot] = useState<Reward[]>([])

  const claim = async (seasonId: string, tiers?: number[]) => {
    let rewards: Reward[] = []
    await updateHangul((p) => {
      const r = claimRewards(p, seasonId, day, tiers)
      rewards = r.rewards
      return r.p
    })
    if (rewards.length) {
      playSfx('levelup')
      setGot(rewards)
    }
  }

  // Eine vergangene Season, die noch nicht ins Archiv gewandert ist (seit dem Wechsel nicht geübt), gehört schon dazu
  const stale = g.season && g.season.id !== season.id && g.season.xp > 0 ? [g.season] : []
  const archive = [...Object.values(g.archive), ...stale].sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }))
  const stickerCounts = g.cosmetics.stickers.reduce<Record<string, number>>((m, s) => ({ ...m, [s]: (m[s] ?? 0) + 1 }), {})

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {got.length > 0 && <Confetti />}
      <button type="button" className="btn-ghost -ml-3" onClick={onBack}>
        ← Übersicht
      </button>

      <section className={cx('card relative overflow-hidden bg-gradient-to-br p-6 text-white shadow-lg', theme.gradient)}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="text-6xl" aria-hidden>
            {season.theme.emoji}
          </span>
          <div className="flex-1 space-y-1">
            <div className="text-xs font-bold tracking-widest uppercase opacity-80">Season {season.number} · Seasonpass</div>
            <h1 className="h-display text-3xl font-bold">
              {season.theme.title} <span className="ko text-xl font-normal opacity-90">{season.theme.ko}</span>
            </h1>
            <p className="text-sm opacity-90">
              {fmtDate(season.start)} – {fmtDate(season.end)} · noch {season.daysLeft} {season.daysLeft === 1 ? 'Tag' : 'Tage'}
            </p>
          </div>
          <div className="text-right">
            <div className="text-4xl font-extrabold tabular-nums">
              {tier}
              <span className="text-xl opacity-70">/{TIERS}</span>
            </div>
            <div className="text-xs opacity-80">{state.xp} XP</div>
          </div>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/25">
          <div className="h-full rounded-full bg-white transition-all duration-700" style={{ width: `${Math.round(tierProgress(state.xp) * 100)}%` }} />
        </div>
        <div className="mt-1 flex flex-wrap justify-between gap-2 text-xs opacity-90">
          <span>{tier >= TIERS ? 'Pass komplett – 대박!' : `Noch ${XP_PER_TIER - (state.xp % XP_PER_TIER)} XP bis Stufe ${tier + 1}`}</span>
          {behind && <span className="rounded-full bg-white/25 px-2 font-bold">⚡ Aufholhilfe: doppelte XP bis Stufe {expectedTier(season) - 1}</span>}
        </div>
      </section>

      {got.length > 0 && (
        <div className="card animate-pop flex flex-wrap items-center gap-2 border-purple-200 p-4 dark:border-purple-500/30" aria-live="polite">
          <span className="font-bold">Abgeholt:</span>
          {got.map((r, i) => (
            <span key={i} className="chip">
              {rewardIcon(r)} {rewardLabel(r)}
            </span>
          ))}
        </div>
      )}

      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="h-display text-lg font-bold">Stufen & Belohnungen</h2>
          {open.length > 0 && (
            <button type="button" className="btn-primary animate-pop" onClick={() => void claim(season.id)}>
              🎁 Alle abholen ({open.length})
            </button>
          )}
        </div>
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 lg:grid-cols-10">
          {Array.from({ length: TIERS }, (_, k) => k + 1).map((t) => {
            const r = rewardFor(season, t)
            const claimed = state.claimed.includes(t)
            const ready = !claimed && t <= tier
            return (
              <button
                key={t}
                type="button"
                disabled={!ready}
                onClick={() => void claim(season.id, [t])}
                title={`Stufe ${t}: ${rewardLabel(r)}${claimed ? ' (abgeholt)' : ready ? ' – jetzt abholen' : ''}`}
                className={cx(
                  'relative flex aspect-square flex-col items-center justify-center rounded-xl border text-2xl transition',
                  claimed && 'border-emerald-200 bg-emerald-50 opacity-60 dark:border-emerald-500/30 dark:bg-emerald-500/10',
                  ready && 'animate-pop border-2 border-purple-400 bg-purple-50 shadow-md hover:scale-105 dark:bg-purple-500/20',
                  !claimed && !ready && 'border-rose-100 bg-rose-50/50 grayscale dark:border-white/10 dark:bg-white/5',
                  t % 5 === 0 && !claimed && 'ring-1 ring-amber-300',
                )}
              >
                <span className="absolute top-0.5 left-1.5 text-[10px] font-bold text-stone-400">{t}</span>
                <span aria-hidden>{rewardIcon(r)}</span>
                {claimed && <span className="absolute right-1 bottom-0.5 text-xs">✓</span>}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-stone-500 dark:text-rose-100/60">
          XP gibt es für jede Runde, richtige Antworten, pünktliche Wiederholungen, selbst gebaute Wörter, Nachsprechen, gelöste alte Fehler, Quests, Spiele und Geschichten.
          Nichts zu kaufen, keine Zufallsbelohnungen. Wer hinterherhängt, bekommt doppelte XP – und verpasste Belohnungen lassen sich später im Archiv nachholen.
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="card space-y-3 p-5">
          <h2 className="h-display text-lg font-bold">🏷️ Titel</h2>
          {g.cosmetics.titles.length ? (
            <div className="flex flex-wrap gap-2">
              <TitleChip active={!g.cosmetics.title} onClick={() => void updateHangul((p) => setCosmetic(p, { title: undefined }))} label="Kein Titel" />
              {g.cosmetics.titles.map((t) => (
                <TitleChip key={t} active={g.cosmetics.title === t} onClick={() => void updateHangul((p) => setCosmetic(p, { title: t }))} label={t} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-stone-500 dark:text-rose-100/60">Den ersten Titel gibt es auf Stufe 5. Er erscheint unter deinem Rang.</p>
          )}
        </div>
        <div className="card space-y-3 p-5">
          <h2 className="h-display text-lg font-bold">🎨 Kartendesign</h2>
          <div className="flex flex-wrap gap-2">
            {CARD_THEMES.filter((t) => t.id === 'rose' || g.cosmetics.themes.includes(t.id)).map((t) => {
              const active = (g.cosmetics.theme ?? 'rose') === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void updateHangul((p) => setCosmetic(p, { theme: t.id === 'rose' ? undefined : t.id }))}
                  className={cx('flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold transition', active ? 'border-pink-500 ring-2 ring-pink-300' : 'border-rose-100 dark:border-white/10')}
                  aria-pressed={active}
                >
                  <span className={cx('h-4 w-4 rounded-full bg-gradient-to-br', t.gradient)} aria-hidden />
                  {t.name}
                </button>
              )
            })}
          </div>
          {g.cosmetics.themes.length === 0 && <p className="text-sm text-stone-500 dark:text-rose-100/60">Auf Stufe 15 schaltest du das Design „{theme.name}“ frei.</p>}
        </div>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="h-display text-lg font-bold">📒 Sticker-Album</h2>
        {Object.keys(stickerCounts).length ? (
          <div className="flex flex-wrap gap-2">
            {Object.entries(stickerCounts).map(([s, n]) => (
              <span key={s} className="relative grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-3xl dark:bg-white/5">
                {s}
                {n > 1 && <span className="absolute -top-1 -right-1 rounded-full bg-pink-600 px-1.5 text-[10px] font-bold text-white">×{n}</span>}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-stone-500 dark:text-rose-100/60">Noch leer – auf fast jeder Stufe gibt es einen Sticker zum Thema der Season.</p>
        )}
        <p className="text-xs text-stone-500 dark:text-rose-100/60">
          🧊 Pause-Tage: {g.freezes}/{MAX_FREEZES} · Bonus-Geschichten:{' '}
          {g.cosmetics.stories.length ? g.cosmetics.stories.map((id) => story(id)?.title ?? id).join(', ') : 'noch keine'}
        </p>
      </section>

      {archive.length > 0 && (
        <section className="card space-y-3 p-5">
          <h2 className="h-display text-lg font-bold">🗄️ Archiv</h2>
          <p className="text-sm text-stone-500 dark:text-rose-100/60">
            Vergangene Seasons zum Nachholen: Wähle eine aus, dann bekommt sie zusätzlich {Math.round(ARCHIVE_RATE * 100)} % deiner XP – ohne der aktuellen Season etwas wegzunehmen.
          </p>
          {archive.map((a) => {
            const s = seasonById(a.id)
            const aOpen = claimable(g, a.id)
            const focused = g.archiveFocus === a.id
            return (
              <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-rose-50 p-3 dark:bg-white/5">
                <span className="text-2xl" aria-hidden>
                  {s.theme.emoji}
                </span>
                <div className="min-w-40 flex-1">
                  <div className="font-bold">
                    Season {s.number}: {s.theme.title}
                  </div>
                  <Bar value={tierOf(a.xp) / TIERS} className="from-purple-400 to-pink-400" thin />
                  <div className="text-xs text-stone-500 dark:text-rose-100/60">
                    Stufe {tierOf(a.xp)}/{TIERS}
                  </div>
                </div>
                {aOpen.length > 0 && (
                  <button type="button" className="btn-outline" onClick={() => void claim(a.id)}>
                    🎁 {aOpen.length} abholen
                  </button>
                )}
                {tierOf(a.xp) < TIERS && (
                  <button type="button" className={focused ? 'btn-primary' : 'btn-ghost'} onClick={() => void updateHangul((p) => setArchiveFocus(p, focused ? undefined : a.id))}>
                    {focused ? '✓ Wird nachgeholt' : 'Nachholen'}
                  </button>
                )}
              </div>
            )
          })}
        </section>
      )}
    </div>
  )
}

function TitleChip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx('rounded-full px-3 py-1 text-sm font-semibold transition', active ? 'bg-pink-600 text-white' : 'bg-rose-100 text-stone-700 hover:bg-rose-200 dark:bg-white/10 dark:text-rose-100')}
    >
      {label}
    </button>
  )
}
