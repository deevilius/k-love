import { useEffect, useMemo, useState } from 'react'
import { saveSettings, updateHangul, useSettings } from '../../db/repo'
import {
  BOSS_SIZE,
  DAILY_GOAL,
  KNOWN_LEVEL,
  LESSONS,
  LETTERS,
  PASS_SCORE,
  ROUND_SIZE,
  dueCount,
  groupPassed,
  isUnlocked,
  itemLabel,
  knownLetters,
  lessonGroup,
  letter,
  openMistakes,
  practicedCards,
  rankFor,
  skillLevels,
  SKILLS,
  titleCards,
  todayPoints,
  wordOfDay,
  type HangulProgress,
  type Lesson,
  type LessonGroup,
} from '../../lib/hangul'
import {
  BADGES,
  DAILY_QUESTS,
  claimable,
  currentStreak,
  gameOf,
  ghost,
  questDef,
  questsFor,
  questsStale,
  ensureQuests,
  rerollQuest,
  seasonState,
  MAX_FREEZES,
} from '../../lib/gamify'
import { STORIES, type Story } from '../../lib/koreanStories'
import { TIERS, XP_PER_TIER, isBehind, seasonAt, tierOf, tierProgress } from '../../lib/seasons'
import { setSpeechVoice, speakKorean, useSpeech } from '../../lib/speech'
import { DEFAULT_SPEECH_VOICE, type SpeechVoice } from '../../lib/clip'
import { cx, today } from '../../lib/util'
import { confirmDialog } from '../Dialogs'
import { preview } from './Intro'
import { ListenButtons, useCardTheme } from './shared'
import { Bar, Toggle } from './ui'

type LibraryTitle = { title: string; originalTitle?: string }

const GROUPS: [LessonGroup, string, string][] = [
  ['read', 'Hangul lesen', ''],
  ['understand', 'Wörter verstehen', 'Wird frei, sobald du die Stufe „Drama-Wörter“ geschafft hast.'],
  ['drama', 'Dramen verstehen', 'Ganze Sätze aus Dramen – wird frei, sobald du „Was heißt das?“ geschafft hast.'],
  ['hear', 'Hören & Sprechen', 'Laute unterscheiden, Wörter am Klang erkennen und nachsprechen – wird mit den Doppelkonsonanten und „Was heißt das?“ frei.'],
]

const BOSS: Record<LessonGroup, { name: string; emoji: string }> = {
  read: { name: 'Hangul-Boss', emoji: '🐉' },
  understand: { name: 'Wörter-Boss', emoji: '🦊' },
  drama: { name: 'Drama-Boss', emoji: '🎭' },
  hear: { name: 'Hör-Boss', emoji: '🦇' },
}

export interface OverviewActions {
  onOpen: (l: Lesson) => void
  onMix: () => void
  onMistakes: () => void
  onBoss: (g: LessonGroup) => void
  onBlitz: () => void
  onMemory: () => void
  onStory: (s: Story) => void
  onSeason: () => void
}

export default function Overview({ progress, library, ...on }: { progress: HangulProgress; library: LibraryTitle[] } & OverviewActions) {
  const speech = useSpeech()
  const settings = useSettings()
  const day = today()
  const g = gameOf(progress)
  const ownTitles = useMemo(() => titleCards(library).own.length, [library])
  const streak = currentStreak(progress, day)
  const known = knownLetters(progress)
  const points = progress.points ?? 0
  const { rank, next: nextRank, progress: rankProgress } = rankFor(points)
  const dayPoints = todayPoints(progress, day)
  const canMix = Object.keys(progress.items).length > 0
  const due = useMemo(() => dueCount(progress, day, library), [progress, library, day])
  const mistakes = useMemo(() => openMistakes(progress, library), [progress, library])
  const cards = useMemo(() => practicedCards(progress), [progress])
  const [selected, setSelected] = useState<string | null>(null)
  const sel = selected ? letter(selected) : undefined
  const allPassed = LESSONS.every((l) => (progress.best[l.id] ?? 0) >= PASS_SCORE)

  // Quests für heute einmal festlegen (damit sie den Tag über gleich bleiben)
  const stale = questsStale(progress, day)
  useEffect(() => {
    if (stale) void updateHangul((p) => ensureQuests(p, day))
  }, [stale, day])

  const unlockAll = async () => {
    const ok = await confirmDialog('Alle Stufen freischalten? Dein bisheriger Lernstand bleibt erhalten.', { confirmLabel: 'Freischalten' })
    if (ok) await updateHangul((p) => ({ ...p, unlockAll: true }))
  }

  return (
    <div className="space-y-6">
      <Hero progress={progress} streak={streak.count} paused={streak.paused.length > 0} known={known} freezes={g.freezes} title={g.cosmetics.title}>
        <div className="flex shrink-0 flex-col gap-2 sm:items-end">
          {speech.audio && <VoicePicker />}
          <div className="flex flex-wrap gap-1.5 sm:justify-end">
            <Toggle on={settings.koSfx !== false} onChange={(on) => void saveSettings({ koSfx: on })} label="Töne" icon="🔔" />
            <Toggle on={settings.koAutoplay !== false} onChange={(on) => void saveSettings({ koAutoplay: on })} label="Automatisch vorlesen" icon="🔊" />
          </div>
        </div>
      </Hero>

      <SeasonBar progress={progress} onOpen={on.onSeason} />

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="card flex items-center gap-4 p-4">
          <span className="text-4xl" aria-hidden>
            {rank.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-bold">
                {rank.name} <span className="ko font-normal text-stone-500 dark:text-rose-100/60">{rank.ko}</span>
              </span>
              <span className="text-sm font-bold text-pink-700 tabular-nums dark:text-pink-300">{points} 💗</span>
            </div>
            <Bar value={rankProgress} className="from-pink-500 to-purple-500" />
            <div className="mt-1 text-xs text-stone-500 dark:text-rose-100/60">
              {nextRank ? `Noch ${nextRank.min - points} 💗 bis ${nextRank.emoji} ${nextRank.name}` : 'Höchster Rang erreicht – 대박!'}
            </div>
          </div>
        </div>
        <div className="card flex items-center gap-4 p-4">
          <span className="text-4xl" aria-hidden>
            {dayPoints >= DAILY_GOAL ? '🏆' : '🎯'}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-bold">Tagesziel</span>
              <span className="text-sm font-bold tabular-nums">
                {Math.min(dayPoints, DAILY_GOAL)}/{DAILY_GOAL} 💗
              </span>
            </div>
            <Bar value={dayPoints / DAILY_GOAL} className="from-amber-400 to-emerald-500" />
            <div className="mt-1 text-xs text-stone-500 dark:text-rose-100/60">
              {dayPoints >= DAILY_GOAL ? 'Geschafft! Bis morgen – 잘 했어!' : dayPoints > 0 ? 'Gut angefangen – noch eine Runde?' : 'Schon eine Runde zählt. Etwa zwei, dann ist es geschafft.'}
            </div>
          </div>
        </div>
        <Ghost progress={progress} />
      </section>

      <Quests progress={progress} />

      <div className="grid gap-3 sm:grid-cols-2">
        {canMix && (
          <button
            type="button"
            onClick={on.onMix}
            className="card flex w-full items-center gap-4 border-pink-200 bg-gradient-to-r from-pink-50 to-purple-50 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md dark:border-pink-500/30 dark:from-pink-500/10 dark:to-purple-500/10"
          >
            <span className="text-3xl" aria-hidden>
              {due > 0 ? '🔁' : '🎉'}
            </span>
            <span className="flex-1">
              <span className="block font-bold">{due > 0 ? `Heute dran: ${due} ${due === 1 ? 'Wiederholung' : 'Wiederholungen'}` : 'Alles wiederholt!'}</span>
              <span className="block text-sm text-stone-600 dark:text-rose-100/70">
                {due > 0
                  ? 'Gemischt über alle Stufen – was du gerade zu vergessen beginnst, kommt jetzt dran.'
                  : 'Für heute ist nichts fällig. Lust auf eine freie Runde mit deinen Wackelkandidaten?'}
              </span>
            </span>
            <span className="btn-primary pointer-events-none">{due > 0 ? 'Wiederholen' : 'Üben'}</span>
          </button>
        )}
        {mistakes.length > 0 && (
          <button
            type="button"
            onClick={on.onMistakes}
            className="card flex w-full items-center gap-4 border-amber-200 bg-gradient-to-r from-amber-50 to-rose-50 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md dark:border-amber-500/30 dark:from-amber-500/10 dark:to-rose-500/10"
          >
            <span className="text-3xl" aria-hidden>
              📕
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">
                Fehlerheft: {mistakes.length} {mistakes.length === 1 ? 'Eintrag' : 'Einträge'}
              </span>
              <span className="ko block truncate text-sm text-stone-600 dark:text-rose-100/70">
                {mistakes
                  .slice(0, 6)
                  .map((m) => itemLabel(m.id))
                  .join(' · ')}
              </span>
              <span className="block text-xs text-stone-500 dark:text-rose-100/60">Fehler sind Lerngelegenheiten: An einem späteren Tag richtig, und der Eintrag verschwindet (+3 XP).</span>
            </span>
            <span className="btn-outline pointer-events-none">Üben</span>
          </button>
        )}
      </div>

      <section className="grid gap-3 lg:grid-cols-3">
        <WordOfDay day={day} />
        <Games cards={cards.length} blitzBest={g.blitzWeek?.best} onBlitz={on.onBlitz} onMemory={on.onMemory} />
        <Stories progress={progress} onStory={on.onStory} />
      </section>

      <Skills progress={progress} />

      {GROUPS.map(([group, heading, note]) => {
        const lessons = LESSONS.filter((l) => lessonGroup(l) === group)
        return (
          <section key={group}>
            <h2 className="h-display mb-3 text-lg font-bold">{heading}</h2>
            {note && !lessons.some((l) => isUnlocked(l, progress)) && <p className="-mt-2 mb-3 text-sm text-stone-500 dark:text-rose-100/60">{note}</p>}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {lessons.map((l, i) => (
                <LessonCard key={l.id} lesson={l} n={i + 1} progress={progress} onOpen={on.onOpen} />
              ))}
              <BossCard group={group} progress={progress} onStart={() => on.onBoss(group)} />
            </div>
          </section>
        )
      })}

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="h-display text-lg font-bold">Hangul-Tafel</h2>
          <p className="text-sm text-stone-500 dark:text-rose-100/70">Grün = sicher (über mehrere Tage gewusst). Tippe ein Zeichen an für Aussprache und Merkhilfe.</p>
        </div>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10">
          {LETTERS.map((l) => {
            const level = progress.items[l.ch] ?? 0
            return (
              <button
                key={l.ch}
                type="button"
                onClick={() => {
                  setSelected(l.ch)
                  speakKorean(l.say)
                }}
                aria-label={`${l.ch}: ${l.rom}`}
                className={cx(
                  'ko aspect-square rounded-xl text-2xl font-bold transition hover:scale-105',
                  level >= KNOWN_LEVEL
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                    : level > 0
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                      : 'bg-rose-50 text-stone-500 dark:bg-white/5 dark:text-rose-100/60',
                  selected === l.ch && 'ring-2 ring-pink-500',
                )}
              >
                {l.ch}
              </button>
            )
          })}
        </div>
        {sel && (
          <div className="flex items-center gap-4 rounded-xl bg-rose-50 p-3 dark:bg-white/5" aria-live="polite">
            <span className="ko text-4xl font-bold">{sel.ch}</span>
            <div className="flex-1 text-sm">
              <div className="font-extrabold">{sel.rom}</div>
              <div className="text-stone-600 dark:text-rose-100/70">{sel.hint}</div>
            </div>
            <ListenButtons text={sel.say} />
          </div>
        )}
        {!speech.voice && ownTitles > 0 && (
          <p className="text-xs text-stone-500 dark:text-rose-100/60">
            🔈 Alle Zeichen, Wörter und Sätze sind eingesprochen. Optional: Damit K-Love auch die koreanischen Titel deiner eigenen Dramen vorliest, kannst du in Windows die
            koreanische Stimme hinzufügen (Einstellungen → Zeit und Sprache → Sprache und Region → Koreanisch mit „Text-in-Sprache“).
          </p>
        )}
      </section>

      <Badges progress={progress} />

      {!progress.unlockAll && !allPassed && (
        <div className="text-center">
          <button type="button" className="btn-ghost text-xs" onClick={unlockAll}>
            Ich kann schon etwas Hangul – alle Stufen freischalten
          </button>
        </div>
      )}
    </div>
  )
}

// ---------- Kopf ----------

function Hero({
  progress,
  streak,
  paused,
  known,
  freezes,
  title,
  children,
}: {
  progress: HangulProgress
  streak: number
  paused: boolean
  known: number
  freezes: number
  title?: string
  children: React.ReactNode
}) {
  const theme = useCardTheme()
  const practicedToday = progress.days.includes(today())
  return (
    <section className="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
      <div className={cx('ko grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-4xl font-bold text-white shadow', theme)}>한글</div>
      <div className="flex-1 space-y-1">
        <h1 className="h-display text-2xl font-bold">Koreanisch lernen</h1>
        {title && <div className="text-sm font-semibold text-purple-700 dark:text-purple-300">🏷️ {title}</div>}
        <p className="text-sm text-stone-600 dark:text-rose-100/70">
          Erst lernen, dann üben, dann im richtigen Abstand wiederholen. Zehn Fragen pro Runde – schon eine Runde am Tag hält dich in Übung.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <span className="chip" title={paused ? 'Ein Pause-Tag hat deine Serie gerettet – pro Woche darf ein Tag ausfallen.' : undefined}>
            {streak > 0 ? `🔥 ${streak} ${streak === 1 ? 'Tag' : 'Tage'} in Folge${paused ? ' (mit Pause-Tag)' : ''}` : '🔥 Heute schon geübt?'}
            {streak > 0 && !practicedToday && ' – heute noch offen'}
          </span>
          <span className="chip" title="Verdiente Pause-Tage retten deine Serie, wenn du mal länger aussetzt. Einen gibt es alle 7 Tage am Stück. Dazu darf pro Woche ein einzelner Tag ausfallen.">
            🧊 {freezes}/{MAX_FREEZES} Pause-Tage
          </span>
          <span className="chip">
            ✅ {known} von {LETTERS.length} Zeichen sicher
          </span>
        </div>
      </div>
      {children}
    </section>
  )
}

const VOICE_OPTIONS = [
  { id: 'w', label: 'Weiblich', icon: '👩' },
  { id: 'm', label: 'Männlich', icon: '👨' },
] as const

/** Stimme der Aussprache wählen – mit kurzer Hörprobe */
function VoicePicker() {
  const current = useSettings().koVoice ?? DEFAULT_SPEECH_VOICE
  const choose = (v: SpeechVoice) => {
    void saveSettings({ koVoice: v })
    // Hörprobe erst, wenn die Aufnahmen der neuen Stimme bekannt sind
    void setSpeechVoice(v).then(() => speakKorean('안녕하세요'))
  }
  return (
    <div className="space-y-1 sm:text-right">
      <div className="text-xs font-semibold text-stone-500 dark:text-rose-100/60">🔊 Stimme</div>
      <div className="inline-flex rounded-full bg-rose-100 p-1 dark:bg-white/10" role="radiogroup" aria-label="Stimme der Aussprache">
        {VOICE_OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={current === o.id}
            onClick={() => choose(o.id)}
            className={cx(
              'rounded-full px-3 py-1 text-sm font-semibold transition',
              current === o.id ? 'bg-white text-pink-700 shadow-sm dark:bg-pink-600 dark:text-white' : 'text-stone-600 hover:text-pink-700 dark:text-rose-100/70',
            )}
          >
            <span aria-hidden>{o.icon}</span> {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

// ---------- Seasonpass ----------

function SeasonBar({ progress, onOpen }: { progress: HangulProgress; onOpen: () => void }) {
  const day = today()
  const season = seasonAt(day)
  const state = seasonState(progress, day)
  const tier = tierOf(state.xp)
  const open = claimable({ ...gameOf(progress), season: state }, season.id).length
  const behind = isBehind(state, season)
  return (
    <button
      type="button"
      onClick={onOpen}
      className="card flex w-full flex-col gap-2 border-purple-200 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md sm:flex-row sm:items-center sm:gap-4 dark:border-purple-500/30"
    >
      <span className="text-4xl" aria-hidden>
        {season.theme.emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-bold">
            Season {season.number}: {season.theme.title}
          </span>
          <span className="text-sm font-bold text-purple-700 tabular-nums dark:text-purple-300">
            Stufe {tier}/{TIERS}
          </span>
        </span>
        <Bar value={tierProgress(state.xp)} className="from-purple-500 to-pink-500" />
        <span className="mt-1 flex flex-wrap gap-x-3 text-xs text-stone-500 dark:text-rose-100/60">
          <span>{tier >= TIERS ? 'Pass komplett!' : `Noch ${XP_PER_TIER - (state.xp % XP_PER_TIER)} XP bis Stufe ${tier + 1}`}</span>
          <span>
            ⏳ noch {season.daysLeft} {season.daysLeft === 1 ? 'Tag' : 'Tage'}
          </span>
          {behind && <span className="font-semibold text-amber-600 dark:text-amber-300">⚡ Aufholhilfe: doppelte XP</span>}
        </span>
      </span>
      <span className={cx('shrink-0', open ? 'btn-primary animate-pop pointer-events-none' : 'btn-outline pointer-events-none')}>
        {open ? `🎁 ${open} abholen` : 'Seasonpass'}
      </span>
    </button>
  )
}

// ---------- Wochenvergleich ----------

function Ghost({ progress }: { progress: HangulProgress }) {
  const { thisWeek, lastWeek } = ghost(progress, today())
  const max = Math.max(thisWeek, lastWeek, 1)
  const ahead = thisWeek >= lastWeek
  return (
    <div className="card space-y-2 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-bold">👻 Du gegen dich</span>
        <span className="text-xs text-stone-500 dark:text-rose-100/60">XP diese vs. letzte Woche (ohne Bonus)</span>
      </div>
      <div className="space-y-1 text-xs">
        <div className="flex items-center gap-2">
          <span className="w-16 shrink-0">Diese</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-rose-100 dark:bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-pink-500 to-purple-500 transition-all duration-700" style={{ width: `${(thisWeek / max) * 100}%` }} />
          </div>
          <span className="w-12 text-right font-bold tabular-nums">{thisWeek}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-16 shrink-0 text-stone-500 dark:text-rose-100/60">Letzte</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-rose-100 dark:bg-white/10">
            <div className="h-full rounded-full bg-stone-300 dark:bg-white/30" style={{ width: `${(lastWeek / max) * 100}%` }} />
          </div>
          <span className="w-12 text-right tabular-nums">{lastWeek}</span>
        </div>
      </div>
      <div className="text-xs text-stone-500 dark:text-rose-100/60">
        {lastWeek === 0 ? 'Nächste Woche trittst du gegen dich selbst an.' : ahead ? 'Du liegst vorn – weiter so!' : `Noch ${lastWeek - thisWeek} XP, dann hast du dich eingeholt.`}
      </div>
    </div>
  )
}

// ---------- Quests ----------

function Quests({ progress }: { progress: HangulProgress }) {
  const day = today()
  const q = questsFor(progress, day)
  const [showWeek, setShowWeek] = useState(false)
  const row = (s: { id: string; progress: number; done: boolean }, i: number, daily: boolean) => {
    const def = questDef(s.id, day)
    if (!def) return null
    return (
      <li key={s.id} className={cx('flex items-center gap-3', s.done && 'opacity-60')}>
        <span className="text-xl" aria-hidden>
          {s.done ? '✅' : def.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <div className={cx('text-sm font-semibold', s.done && 'line-through')}>{def.text}</div>
          <Bar value={Math.min(1, s.progress / def.target)} className="from-amber-400 to-pink-500" thin />
        </div>
        <span className="text-xs font-bold text-stone-500 tabular-nums dark:text-rose-100/60">
          {Math.min(s.progress, def.target)}/{def.target}
        </span>
        <span className="w-14 text-right text-xs font-bold text-purple-700 dark:text-purple-300">+{def.xp} XP</span>
        {daily && !s.done && !q.rerolled && DAILY_QUESTS.length > 3 && (
          <button type="button" className="btn-ghost px-2 text-sm" title="Diese Quest tauschen (einmal am Tag)" onClick={() => void updateHangul((p) => rerollQuest(p, day, i))}>
            🔄
          </button>
        )}
      </li>
    )
  }
  const doneToday = q.daily.filter((s) => s.done).length
  return (
    <section className="card space-y-3 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="h-display text-lg font-bold">📋 Quests für heute</h2>
        <span className="text-xs text-stone-500 dark:text-rose-100/60">
          {doneToday}/{q.daily.length} geschafft · eine darfst du täglich tauschen
        </span>
      </div>
      <ul className="space-y-3">{q.daily.map((s, i) => row(s, i, true))}</ul>
      <button type="button" className="text-xs font-semibold text-pink-700 hover:underline dark:text-pink-300" onClick={() => setShowWeek(!showWeek)} aria-expanded={showWeek}>
        {showWeek ? '▾' : '▸'} Wochenquests ({q.weekly.filter((s) => s.done).length}/{q.weekly.length})
      </button>
      {showWeek && <ul className="space-y-3">{q.weekly.map((s, i) => row(s, i, false))}</ul>}
    </section>
  )
}

// ---------- Wort des Tages, Spiele, Geschichten ----------

function WordOfDay({ day }: { day: string }) {
  const w = wordOfDay(day)
  return (
    <div className="card flex flex-col items-center gap-1 p-4 text-center">
      <div className="text-xs font-bold tracking-widest text-stone-500 uppercase dark:text-rose-100/60">Wort des Tages</div>
      {w.emoji && (
        <div className="text-4xl" aria-hidden>
          {w.emoji}
        </div>
      )}
      <button type="button" onClick={() => speakKorean(w.ko)} className="ko text-3xl font-bold text-pink-700 dark:text-pink-300" lang="ko">
        {w.ko}
      </button>
      <div className="text-sm font-extrabold tracking-wide">{w.rom}</div>
      <div className="text-sm">{w.de}</div>
      {w.hint && <div className="text-xs text-stone-500 dark:text-rose-100/60">💡 {w.hint}</div>}
      <ListenButtons text={w.ko} />
    </div>
  )
}

function Games({ cards, blitzBest, onBlitz, onMemory }: { cards: number; blitzBest?: number; onBlitz: () => void; onMemory: () => void }) {
  const ready = cards >= 6
  return (
    <div className="card space-y-3 p-4">
      <h2 className="h-display text-lg font-bold">🎮 Zwischendurch</h2>
      <button type="button" disabled={!ready} onClick={onBlitz} className="flex w-full items-center gap-3 rounded-xl bg-rose-50 p-3 text-left transition enabled:hover:bg-rose-100 disabled:opacity-50 dark:bg-white/5 dark:enabled:hover:bg-white/10">
        <span className="text-2xl" aria-hidden>
          ⚡
        </span>
        <span className="flex-1">
          <span className="block font-bold">Blitzrunde</span>
          <span className="block text-xs text-stone-500 dark:text-rose-100/60">60 Sekunden: stimmt die Übersetzung?{blitzBest ? ` Rekord diese Woche: ${blitzBest}` : ''}</span>
        </span>
      </button>
      <button type="button" disabled={!ready} onClick={onMemory} className="flex w-full items-center gap-3 rounded-xl bg-rose-50 p-3 text-left transition enabled:hover:bg-rose-100 disabled:opacity-50 dark:bg-white/5 dark:enabled:hover:bg-white/10">
        <span className="text-2xl" aria-hidden>
          🃏
        </span>
        <span className="flex-1">
          <span className="block font-bold">Memory</span>
          <span className="block text-xs text-stone-500 dark:text-rose-100/60">Koreanisch und Bedeutung aufdecken – mit Ton</span>
        </span>
      </button>
      {!ready && <p className="text-xs text-stone-500 dark:text-rose-100/60">Wird frei, sobald du ein paar Zeichen oder Wörter geübt hast.</p>}
    </div>
  )
}

export const storyUnlocked = (s: Story, p: HangulProgress) => {
  const lesson = LESSONS.find((l) => l.id === s.requires)
  const lessonOk = !!lesson && (p.unlockAll || (p.best[lesson.id] ?? 0) >= PASS_SCORE)
  return lessonOk && (!s.season || gameOf(p).cosmetics.stories.includes(s.id))
}

function Stories({ progress, onStory }: { progress: HangulProgress; onStory: (s: Story) => void }) {
  const g = gameOf(progress)
  return (
    <div className="card space-y-2 p-4">
      <h2 className="h-display text-lg font-bold">📖 Mini-Geschichten</h2>
      {STORIES.map((s) => {
        const open = storyUnlocked(s, progress)
        const best = g.stories[s.id]
        const lesson = LESSONS.find((l) => l.id === s.requires)
        return (
          <button
            key={s.id}
            type="button"
            disabled={!open}
            onClick={() => onStory(s)}
            className="flex w-full items-center gap-3 rounded-xl bg-rose-50 p-2.5 text-left transition enabled:hover:bg-rose-100 disabled:opacity-50 dark:bg-white/5 dark:enabled:hover:bg-white/10"
            title={open ? undefined : s.season ? `Bonus-Geschichte aus dem Seasonpass (Season ${s.season.slice(1)}, Stufe 10)` : `Wird frei mit „${lesson?.title}“`}
          >
            <span className="text-xl" aria-hidden>
              {open ? s.emoji : '🔒'}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{s.title}</span>
              <span className="block truncate text-xs text-stone-500 dark:text-rose-100/60">
                {open ? (best !== undefined ? `Bestes: ${best}/${s.questions.length}` : 'Neu') : s.season ? '🎟️ Seasonpass-Belohnung' : `nach „${lesson?.title}“`}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ---------- Fähigkeiten ----------

function Skills({ progress }: { progress: HangulProgress }) {
  const levels = skillLevels(progress)
  return (
    <section className="card space-y-3 p-5">
      <div>
        <h2 className="h-display text-lg font-bold">Deine Fähigkeiten</h2>
        <p className="text-sm text-stone-500 dark:text-rose-100/70">Wie gut alles sitzt, was es in jedem Bereich zu lernen gibt. Wer alle vier übt, lernt am schnellsten.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {levels.map((l) => {
          const info = SKILLS.find((s) => s.skill === l.skill)!
          return (
            <div key={l.skill}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-bold">
                  {info.emoji} {info.label}
                </span>
                <span className="text-xs text-stone-500 tabular-nums dark:text-rose-100/60">
                  {l.sure}/{l.total} sicher
                </span>
              </div>
              <Bar value={l.value} className="from-sky-400 to-purple-500" />
            </div>
          )
        })}
      </div>
    </section>
  )
}

// ---------- Stufen und Boss ----------

function LessonCard({ lesson: l, n, progress, onOpen }: { lesson: Lesson; n: number; progress: HangulProgress; onOpen: (l: Lesson) => void }) {
  const open = isUnlocked(l, progress)
  const best = progress.best[l.id]
  const passed = (best ?? 0) >= PASS_SCORE
  const focus = seasonAt(today()).theme.focus.includes(l.id)
  return (
    <button
      type="button"
      disabled={!open}
      onClick={() => onOpen(l)}
      className={cx(
        'card relative flex items-center gap-4 p-4 text-left transition',
        open ? 'hover:-translate-y-0.5 hover:shadow-md' : 'opacity-55',
        passed && 'border-emerald-200 dark:border-emerald-500/30',
      )}
      title={open ? undefined : 'Erst die vorige Stufe mit mindestens 8 von 10 schaffen'}
    >
      {focus && open && (
        <span className="absolute -top-2 right-3 rounded-full bg-purple-600 px-2 py-0.5 text-[10px] font-bold text-white shadow" title="Zählt für die Season-Aufgabe dieser Woche">
          {seasonAt(today()).theme.emoji} Season
        </span>
      )}
      <span
        className={cx(
          'grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-extrabold',
          passed ? 'bg-emerald-500 text-white' : open ? 'bg-pink-600 text-white' : 'bg-stone-200 text-stone-500 dark:bg-white/10 dark:text-stone-400',
        )}
      >
        {passed ? '✓' : open ? n : '🔒'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{l.title}</span>
        <span className="ko block truncate text-lg text-stone-500 dark:text-rose-100/70">{preview(l)}</span>
      </span>
      {best !== undefined && (
        <span className="text-right text-xs font-bold text-stone-500 tabular-nums dark:text-rose-100/60">
          Bestes
          <br />
          {best}/{ROUND_SIZE}
        </span>
      )}
    </button>
  )
}

function BossCard({ group, progress, onStart }: { group: LessonGroup; progress: HangulProgress; onStart: () => void }) {
  const boss = BOSS[group]
  const ready = groupPassed(group, progress)
  const crowned = gameOf(progress).crowns.includes(group)
  return (
    <button
      type="button"
      disabled={!ready}
      onClick={onStart}
      className={cx(
        'card flex items-center gap-4 border-dashed p-4 text-left transition',
        ready ? 'border-amber-300 bg-gradient-to-r from-amber-50 to-rose-50 hover:-translate-y-0.5 hover:shadow-md dark:from-amber-500/10 dark:to-rose-500/10' : 'opacity-55',
      )}
      title={ready ? undefined : 'Erst alle Stufen dieses Bereichs schaffen'}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-400 text-xl" aria-hidden>
        {crowned ? '👑' : ready ? boss.emoji : '🔒'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{boss.name}</span>
        <span className="block text-xs text-stone-500 dark:text-rose-100/60">
          {crowned ? 'Krone gewonnen – jederzeit nochmal herausfordern' : `${BOSS_SIZE} gemischte Fragen, 3 Leben – gewinne eine Krone`}
        </span>
      </span>
    </button>
  )
}

// ---------- Abzeichen ----------

function Badges({ progress }: { progress: HangulProgress }) {
  const g = gameOf(progress)
  const [all, setAll] = useState(false)
  const earned = BADGES.filter((b) => g.badges[b.id])
  const list = all ? BADGES : earned.length ? earned : BADGES.slice(0, 6)
  return (
    <section className="card space-y-3 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="h-display text-lg font-bold">🏅 Abzeichen</h2>
        <button type="button" className="text-xs font-semibold text-pink-700 hover:underline dark:text-pink-300" onClick={() => setAll(!all)}>
          {earned.length}/{BADGES.length} · {all ? 'nur verdiente' : 'alle zeigen'}
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {list.map((b) => {
          const has = !!g.badges[b.id]
          return (
            <div
              key={b.id}
              className={cx('flex flex-col items-center gap-1 rounded-xl p-2 text-center', has ? 'bg-amber-50 dark:bg-amber-500/10' : 'bg-stone-50 opacity-50 grayscale dark:bg-white/5')}
              title={`${b.name}: ${b.text}${has ? ` (seit ${new Date(`${g.badges[b.id]}T12:00:00`).toLocaleDateString('de-DE')})` : ''}`}
            >
              <span className="text-3xl" aria-hidden>
                {b.emoji}
              </span>
              <span className="text-xs leading-tight font-semibold">{b.name}</span>
            </div>
          )
        })}
      </div>
      {!earned.length && !all && <p className="text-xs text-stone-500 dark:text-rose-100/60">Noch keine – die ersten gibt es schon nach der ersten Runde.</p>}
    </section>
  )
}
