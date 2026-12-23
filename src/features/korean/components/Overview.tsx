import { useEffect, useMemo, useRef, useState } from 'react'
import { saveSettings, updateHangul, useSettings } from '../../../db/repo'
import { BOSS_SIZE, dueCount, groupPassed, openMistakes } from '../logic/review'
import {
  DAILY_GOAL,
  HANGUL_BASE,
  HANGUL_READY_COUNT,
  hangulGap,
  waitsForHangul,
  isUnlocked,
  nextOpenLesson,
  knownLetters,
  rankFor,
  todayPoints,
  type HangulProgress,
} from '../logic/progress'
import { KNOWN_LEVEL, LESSONS, PASS_SCORE, ROUND_SIZE, lessonGroup, CORE_LESSONS, SPECIAL_LESSONS, type Lesson, type LessonGroup } from '../logic/lessons'
import { LETTERS, letter } from '../logic/letters'
import { candyStars } from '../logic/candyLevels'
import { practicedCards, wordOfDay } from '../logic/games'
import { skillLevels, SKILLS } from '../logic/skills'
import { TABLE_INITIALS, TABLE_VOWELS, compose, decompose, romanizeSyllable, syllableLevel, syllableSeen } from '../logic/syllables'
import { CHAT_REQUIRES, chatUnlocked } from '../logic/chat'
import { SCENES } from '../content/koreanScenes'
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
} from '../logic/gamify'
import { CORE_STORIES, XMAS_STORIES, type Story } from '../content/koreanStories'
import { TIERS, XP_PER_TIER, isBehind, seasonAt, tierOf, tierProgress } from '../logic/seasons'
import { setSpeechVoice, speakKorean, useSpeech } from '../speech/speech'
import { DEFAULT_SPEECH_VOICE, type SpeechVoice } from '../speech/clip'
import { useChristmas } from '../../../shared/christmas'
import { giftReady } from '../logic/giftBelt'
import { cx, today } from '../../../shared/util'
import { confirmDialog } from '../../../shared/Dialogs'
import { preview } from './Intro'
import { ListenButtons, useCardTheme } from './shared'
import { Bar, Toggle } from './ui'

const GROUPS: [LessonGroup, string, string][] = [
  ['read', 'Hangul lesen', ''],
  ['understand', 'Wörter verstehen', 'Wird frei, sobald du die Stufe „Drama-Wörter“ geschafft hast.'],
  ['drama', 'Dramen verstehen', 'Ganze Sätze aus Dramen – wird frei, sobald du „Was heißt das?“ geschafft hast.'],
  ['grammar', 'Sätze verstehen & bauen', 'Endungen ausprobieren und selbst anhängen – wird frei, sobald du „Erste Drama-Sätze“ geschafft hast.'],
  ['hear', 'Hören & Sprechen', 'Laute unterscheiden, Wörter am Klang erkennen und nachsprechen – wird mit den Doppelkonsonanten und „Was heißt das?“ frei.'],
]

const BOSS: Record<LessonGroup, { name: string; emoji: string }> = {
  read: { name: 'Hangul-Boss', emoji: '🐉' },
  understand: { name: 'Wörter-Boss', emoji: '🦊' },
  drama: { name: 'Drama-Boss', emoji: '🎭' },
  grammar: { name: 'Satz-Boss', emoji: '🐯' },
  hear: { name: 'Hör-Boss', emoji: '🦇' },
}

export interface OverviewActions {
  onOpen: (l: Lesson) => void
  onMix: () => void
  onMistakes: () => void
  /** Runde „Hangul festigen“ (Grundzeichen sicher machen) */
  onHangul: () => void
  onBoss: (g: LessonGroup) => void
  onBlitz: () => void
  onMemory: () => void
  /** Bonbon-Regen (Drei gewinnt mit Koreanisch-Fragen) */
  onCandy: () => void
  /** Weihnachtsspiel „Geschenke-Fließband“ */
  onGifts: () => void
  onStory: (s: Story) => void
  /** Gespräche mit der lokalen KI */
  onScenes: () => void
  onSeason: () => void
}

export type OverviewTab = 'learn' | 'practice' | 'progress'

const TABS: { id: OverviewTab; label: string; icon: string }[] = [
  { id: 'learn', label: 'Lernen', icon: '📚' },
  { id: 'practice', label: 'Üben & Spiele', icon: '🎮' },
  { id: 'progress', label: 'Fortschritt', icon: '🏆' },
]

export default function Overview({
  progress,
  tab,
  onTab,
  ...on
}: { progress: HangulProgress; tab: OverviewTab; onTab: (t: OverviewTab) => void } & OverviewActions) {
  const day = today()
  const g = gameOf(progress)
  const allPassed = CORE_LESSONS.every((l) => (progress.best[l.id] ?? 0) >= PASS_SCORE)
  const season = seasonAt(day)
  const rewards = claimable({ ...g, season: seasonState(progress, day) }, season.id).length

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
      <Hero title={g.cosmetics.title} />
      <Tabs tab={tab} onTab={onTab} badge={{ progress: rewards }} />

      {tab === 'learn' && (
        <div className="space-y-6" role="tabpanel" aria-label="Lernen">
          <StatusStrip progress={progress} onOpen={() => onTab('progress')} />
          <NextUp progress={progress} on={on} />
          <XmasSpecial progress={progress} on={on} />
          <LearningPath progress={progress} on={on} />
          {!progress.unlockAll && !allPassed && (
            <div className="text-center">
              <button type="button" className="btn-ghost text-xs" onClick={unlockAll}>
                Ich kann schon etwas Hangul – alle Stufen freischalten
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'practice' && (
        <div className="space-y-6" role="tabpanel" aria-label="Üben & Spiele">
          <section className="grid gap-3 lg:grid-cols-3">
            <WordOfDay day={day} />
            <Games cards={practicedCards(progress).length} blitzBest={g.blitzWeek?.best} onBlitz={on.onBlitz} onMemory={on.onMemory} candyStars={candyStars(g.candy)} onCandy={on.onCandy} />
            <Stories progress={progress} onStory={on.onStory} />
          </section>
          {window.klove?.ki && <ChatCard progress={progress} onOpen={on.onScenes} />}
          <SyllableTable progress={progress} />
        </div>
      )}

      {tab === 'progress' && (
        <div className="space-y-6" role="tabpanel" aria-label="Fortschritt">
          <SeasonBar progress={progress} onOpen={on.onSeason} />
          <section className="grid gap-3 sm:grid-cols-2">
            <RankCard progress={progress} />
            <Ghost progress={progress} />
          </section>
          <Quests progress={progress} />
          <Skills progress={progress} />
          <HangulTable progress={progress} />
          <Badges progress={progress} />
        </div>
      )}
    </div>
  )
}

// ---------- Kopf und Reiter ----------

function Hero({ title }: { title?: string }) {
  const theme = useCardTheme()
  return (
    <section className="card relative z-20 flex items-center gap-4 p-5">
      <div className={cx('ko grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-3xl font-bold text-white shadow', theme)}>한글</div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <h1 className="h-display text-2xl font-bold">Koreanisch lernen</h1>
        {title && <div className="text-sm font-semibold text-purple-700 dark:text-purple-300">🏷️ {title}</div>}
        <p className="text-sm text-stone-600 dark:text-rose-100/70">Erst lernen, dann üben, dann im richtigen Abstand wiederholen.</p>
      </div>
      <SoundMenu />
    </section>
  )
}

/** Stimme und Töne – selten gebraucht, darum eingeklappt */
function SoundMenu() {
  const speech = useSpeech()
  const settings = useSettings()
  const ref = useRef<HTMLDetailsElement>(null)
  // Beim Klick daneben wieder schließen
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false
    }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])
  return (
    <details ref={ref} className="relative shrink-0 self-start">
      <summary className="btn-ghost cursor-pointer list-none px-3 text-xl [&::-webkit-details-marker]:hidden" title="Stimme und Töne" aria-label="Stimme und Töne">
        ⚙️
      </summary>
      <div className="card absolute right-0 z-20 mt-2 w-64 space-y-3 bg-white/95 p-4 shadow-lg backdrop-blur dark:bg-stone-900/95">
        {speech.audio && <VoicePicker />}
        <div className="flex flex-wrap gap-1.5">
          <Toggle on={settings.koSfx !== false} onChange={(on) => void saveSettings({ koSfx: on })} label="Töne" icon="🔔" />
          <Toggle on={settings.koAutoplay !== false} onChange={(on) => void saveSettings({ koAutoplay: on })} label="Automatisch vorlesen" icon="🔊" />
        </div>
      </div>
    </details>
  )
}

function Tabs({ tab, onTab, badge }: { tab: OverviewTab; onTab: (t: OverviewTab) => void; badge: Partial<Record<OverviewTab, number>> }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-full bg-rose-100 p-1 sm:inline-flex dark:bg-white/10" role="tablist" aria-label="Bereiche des Trainers">
      {TABS.map((t) => {
        const active = tab === t.id
        const count = badge[t.id] ?? 0
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onTab(t.id)}
            className={cx(
              'relative flex-1 rounded-full px-4 py-1.5 text-sm font-semibold whitespace-nowrap transition sm:flex-none',
              active ? 'bg-white text-pink-700 shadow-sm dark:bg-pink-600 dark:text-white' : 'text-stone-600 hover:text-pink-700 dark:text-rose-100/70',
            )}
          >
            <span aria-hidden>{t.icon}</span> {t.label}
            {count > 0 && (
              <span className="ml-1.5 rounded-full bg-pink-600 px-1.5 py-0.5 text-[10px] font-bold text-white" title={count === 1 ? 'Eine Belohnung abholbereit' : `${count} Belohnungen abholbereit`}>
                🎁 {count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Eine Zeile statt vier Karten: Serie, Tagesziel und Season – mehr unter „Fortschritt“ */
function StatusStrip({ progress, onOpen }: { progress: HangulProgress; onOpen: () => void }) {
  const day = today()
  const streak = currentStreak(progress, day)
  const practicedToday = progress.days.includes(day)
  const dayPoints = todayPoints(progress, day)
  const tier = tierOf(seasonState(progress, day).xp)
  return (
    <button
      type="button"
      onClick={onOpen}
      className="card flex w-full flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-left text-sm transition hover:shadow-md"
      title="Alles zu deinem Fortschritt"
    >
      <span className="font-semibold">
        🔥 {streak.count > 0 ? `${streak.count} ${streak.count === 1 ? 'Tag' : 'Tage'} in Folge${practicedToday ? '' : ' – heute noch offen'}` : 'Heute schon geübt?'}
      </span>
      <span className="flex min-w-40 flex-1 items-center gap-2">
        <span className="font-semibold whitespace-nowrap">
          {dayPoints >= DAILY_GOAL ? '🏆' : '🎯'} Tagesziel {Math.min(dayPoints, DAILY_GOAL)}/{DAILY_GOAL}
        </span>
        <span className="-mt-1.5 flex-1">
          <Bar value={dayPoints / DAILY_GOAL} className="from-amber-400 to-emerald-500" thin />
        </span>
      </span>
      <span className="font-semibold text-purple-700 dark:text-purple-300">
        {seasonAt(day).theme.emoji} Season-Stufe {tier}/{TIERS}
      </span>
    </button>
  )
}

/** Was jetzt dran ist: die nächste Stufe, fällige Wiederholungen, das Fehlerheft */
function NextUp({ progress, on }: { progress: HangulProgress; on: OverviewActions }) {
  const day = today()
  const next = nextOpenLesson(progress)
  const canMix = Object.keys(progress.items).length > 0
  const due = useMemo(() => dueCount(progress, day), [progress, day])
  const mistakes = useMemo(() => openMistakes(progress), [progress])
  const gate = LESSONS.some((l) => waitsForHangul(l, progress))
  const gap = hangulGap(progress)
  const sure = HANGUL_BASE.length - gap.length
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {gate && (
        <button
          type="button"
          onClick={on.onHangul}
          className="card flex w-full items-center gap-4 border-amber-300 bg-gradient-to-r from-amber-50 to-rose-50 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md sm:col-span-2 dark:border-amber-500/40 dark:from-amber-500/10 dark:to-rose-500/10"
        >
          <span className="text-3xl" aria-hidden>
            🏯
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-bold tracking-widest text-amber-700 uppercase dark:text-amber-300">Erst die Schrift festigen</span>
            <span className="block text-lg font-bold">
              {sure} von {HANGUL_READY_COUNT} Grundzeichen sitzen sicher
            </span>
            <span className="block text-sm text-stone-600 dark:text-rose-100/70">Dann geht es mit Wörtern und Sätzen weiter. Noch üben:</span>
            <span className="ko block truncate text-lg text-stone-500 dark:text-rose-100/70">{gap.join(' ')}</span>
            <span className="mt-1 block">
              <Bar value={sure / HANGUL_READY_COUNT} className="from-amber-400 to-rose-400" />
            </span>
          </span>
          <span className="btn-primary pointer-events-none">Hangul festigen</span>
        </button>
      )}
      {next && (
        <button
          type="button"
          onClick={() => on.onOpen(next)}
          className="card flex w-full items-center gap-4 border-pink-300 bg-gradient-to-r from-pink-50 to-purple-50 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md sm:col-span-2 dark:border-pink-500/40 dark:from-pink-500/10 dark:to-purple-500/10"
        >
          <span className="text-3xl" aria-hidden>
            📖
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-bold tracking-widest text-pink-700 uppercase dark:text-pink-300">Als Nächstes</span>
            <span className="block text-lg font-bold">{next.title}</span>
            <span className="ko block truncate text-stone-500 dark:text-rose-100/70">{preview(next)}</span>
          </span>
          <span className="btn-primary pointer-events-none">{progress.best[next.id] !== undefined ? 'Weiter üben' : 'Starten'}</span>
        </button>
      )}
      {canMix && (
        <button type="button" onClick={on.onMix} className="card flex w-full items-center gap-3 px-4 py-3 text-left transition hover:-translate-y-0.5 hover:shadow-md">
          <span className="text-2xl" aria-hidden>
            {due > 0 ? '🔁' : '🎉'}
          </span>
          <span className="flex-1">
            <span className="block font-bold">{due > 0 ? `Heute dran: ${due} ${due === 1 ? 'Wiederholung' : 'Wiederholungen'}` : 'Alles wiederholt!'}</span>
          </span>
          <span className={cx('pointer-events-none px-3 py-1 text-sm', due > 0 ? 'btn-primary' : 'btn-outline')}>{due > 0 ? 'Wiederholen' : 'Üben'}</span>
        </button>
      )}
      {mistakes.length > 0 && (
        <button type="button" onClick={on.onMistakes} className="card flex w-full items-center gap-3 px-4 py-3 text-left transition hover:-translate-y-0.5 hover:shadow-md">
          <span className="text-2xl" aria-hidden>
            📕
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">
              Fehlerheft: {mistakes.length} {mistakes.length === 1 ? 'Eintrag' : 'Einträge'}
            </span>
          </span>
          <span className="btn-outline pointer-events-none px-3 py-1 text-sm">Üben</span>
        </button>
      )}
    </div>
  )
}

// ---------- Weihnachtsspecial ----------

/**
 * Eigener Bereich fürs Weihnachtsspecial: alle Weihnachtsstufen, das Geschenke-Fließband und die Heiligabend-Geschichte.
 * Nur in der Weihnachtszeit zu sehen (Weihnachtszauber, 1.12.–6.1.). Ausgeblendet ändert sich nichts am Lernweg,
 * und Bestwerte bleiben fürs nächste Jahr gespeichert.
 */
function XmasSpecial({ progress, on }: { progress: HangulProgress; on: OverviewActions }) {
  const xmas = useChristmas()
  const cards = useMemo(() => practicedCards(progress), [progress])
  if (!xmas) return null
  const g = gameOf(progress)
  const passed = SPECIAL_LESSONS.filter((l) => (progress.best[l.id] ?? 0) >= PASS_SCORE).length
  const anyOpen = SPECIAL_LESSONS.some((l) => isUnlocked(l, progress))
  const giftsOk = giftReady(cards)
  const tile = 'card flex items-center gap-3 p-3 text-left transition enabled:hover:-translate-y-0.5 enabled:hover:shadow-md disabled:opacity-55'
  return (
    <section className="card space-y-4 border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-red-50 p-4 dark:border-emerald-500/40 dark:from-emerald-500/10 dark:via-transparent dark:to-red-500/10">
      <div className="flex items-center gap-4">
        <span className="text-3xl" aria-hidden>
          🎄
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="h-display text-lg font-bold">Weihnachtsspecial</span>
            <span className="text-xs font-semibold text-stone-500 tabular-nums dark:text-rose-100/60">
              {passed} von {SPECIAL_LESSONS.length} geschafft
            </span>
          </span>
          <span className="mt-1 block">
            <Bar value={passed / SPECIAL_LESSONS.length} className="from-emerald-500 to-red-500" thin />
          </span>
          <span className="mt-1 block text-xs text-stone-500 dark:text-rose-100/60">
            {anyOpen ? 'Nur in der Weihnachtszeit, bis zum 6. Januar. Dein Fortschritt bleibt fürs nächste Jahr gespeichert.' : 'Von 메리 크리스마스 bis 눈사람 – wird frei, sobald du „Was heißt das?“ geschafft hast.'}
          </span>
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {SPECIAL_LESSONS.map((l, i) => (
          <LessonCard key={l.id} lesson={l} n={i + 1} progress={progress} onOpen={on.onOpen} />
        ))}
        <button type="button" disabled={!giftsOk} onClick={on.onGifts} className={tile} title={giftsOk ? undefined : 'Wird frei, sobald du ein paar Wörter geübt hast'}>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-red-500 text-lg" aria-hidden>
            {giftsOk ? '🎁' : '🔒'}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">Geschenke-Fließband</span>
            <span className="block text-xs text-stone-500 dark:text-rose-100/60">Spiel: Pack das gewünschte Geschenk, bevor es vom Band fällt</span>
          </span>
        </button>
        {XMAS_STORIES.map((st) => {
          const open = storyUnlocked(st, progress)
          const best = g.stories[st.id]
          const lesson = LESSONS.find((l) => l.id === st.requires)
          return (
            <button key={st.id} type="button" disabled={!open} onClick={() => on.onStory(st)} className={tile} title={open ? undefined : `Wird frei mit „${lesson?.title}“`}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-600 text-lg" aria-hidden>
                {open ? '📖' : '🔒'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{st.title}</span>
                <span className="block text-xs text-stone-500 dark:text-rose-100/60">
                  Mini-Geschichte · {open ? (best !== undefined ? `Bestes: ${best}/${st.questions.length}` : 'Neu') : `nach „${lesson?.title}“`}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

// ---------- Hangul-Tafel ----------

function HangulTable({ progress }: { progress: HangulProgress }) {
  const [selected, setSelected] = useState<string | null>(null)
  const sel = selected ? letter(selected) : undefined
  const known = knownLetters(progress)
  return (
    <section className="card space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="h-display text-lg font-bold">Hangul-Tafel</h2>
          <p className="text-sm text-stone-500 dark:text-rose-100/70">Grün = sicher (über mehrere Tage gewusst). Tippe ein Zeichen an für Aussprache und Merkhilfe.</p>
        </div>
        <span className="chip">
          ✅ {known} von {LETTERS.length} sicher
        </span>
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
    </section>
  )
}

// ---------- Silbentabelle ----------

/** Alle Silben zum Antippen und Anhören: Anlaute in den Zeilen, Vokale in den Spalten */
function SyllableTable({ progress }: { progress: HangulProgress }) {
  const [group, setGroup] = useState(TABLE_VOWELS[0].id)
  const [selected, setSelected] = useState<string | null>(null)
  const vowels = [...(TABLE_VOWELS.find((g) => g.id === group) ?? TABLE_VOWELS[0]).vowels]
  const learned = (ch: string) => progress.items[ch] !== undefined
  const pick = (s: string) => {
    setSelected(s)
    speakKorean(s)
  }
  const sel = selected ? decomposeParts(selected) : undefined
  return (
    <section className="card space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="h-display text-lg font-bold">🔤 Silbentabelle</h2>
          <p className="text-sm text-stone-500 dark:text-rose-100/70">
            Jede Zeile ein Anlaut, jede Spalte ein Vokal. Tippe eine Silbe an, um sie zu hören. Grün = sitzt, gelb = schon geübt, blass = Zeichen noch nicht gelernt.
          </p>
        </div>
        <div className="inline-flex flex-wrap rounded-full bg-rose-100 p-1 dark:bg-white/10" role="radiogroup" aria-label="Vokale">
          {TABLE_VOWELS.map((g) => (
            <button
              key={g.id}
              type="button"
              role="radio"
              aria-checked={group === g.id}
              onClick={() => setGroup(g.id)}
              className={cx(
                'rounded-full px-3 py-1 text-sm font-semibold transition',
                group === g.id ? 'bg-white text-pink-700 shadow-sm dark:bg-pink-600 dark:text-white' : 'text-stone-600 hover:text-pink-700 dark:text-rose-100/70',
              )}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="ko w-full border-separate border-spacing-1 text-center">
          <thead>
            <tr>
              <th className="w-12" />
              {vowels.map((v) => (
                <th key={v} scope="col" className={cx('text-xl font-bold', !learned(v) && 'opacity-40')}>
                  <button type="button" onClick={() => speakKorean(letter(v)!.say)} title={letter(v)!.rom}>
                    {v}
                    <span className="block font-sans text-[10px] font-semibold text-stone-500 dark:text-rose-100/60">{letter(v)!.rom}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...TABLE_INITIALS].map((c) => (
              <tr key={c}>
                <th scope="row" className={cx('text-xl font-bold', !learned(c) && 'opacity-40')}>
                  <button type="button" onClick={() => speakKorean(letter(c)!.say)} title={letter(c)!.rom}>
                    {c}
                  </button>
                </th>
                {vowels.map((v) => {
                  const s = compose(c, v)
                  const level = syllableLevel(progress, s)
                  const known = learned(c) && learned(v)
                  return (
                    <td key={v}>
                      <button
                        type="button"
                        onClick={() => pick(s)}
                        aria-label={`${s}: ${romanizeSyllable(s)}`}
                        className={cx(
                          'w-full min-w-10 rounded-lg py-1.5 text-xl font-bold transition hover:scale-105',
                          level >= KNOWN_LEVEL
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                            : syllableSeen(progress, s)
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                              : 'bg-rose-50 text-stone-600 dark:bg-white/5 dark:text-rose-100/70',
                          !known && 'opacity-40',
                          selected === s && 'ring-2 ring-pink-500',
                        )}
                      >
                        {s}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected && sel && (
        <div className="flex flex-wrap items-center gap-4 rounded-xl bg-rose-50 p-3 dark:bg-white/5" aria-live="polite">
          <span className="ko text-4xl font-bold">{selected}</span>
          <div className="flex-1 text-sm">
            <div className="font-extrabold">{romanizeSyllable(selected)}</div>
            <div className="ko text-stone-600 dark:text-rose-100/70">
              {sel.map((c) => `${c} (${letter(c)?.rom ?? c})`).join(' + ')} = {selected}
            </div>
          </div>
          <ListenButtons text={selected} />
        </div>
      )}
    </section>
  )
}

/** 가 → [ㄱ, ㅏ] */
const decomposeParts = (s: string) => {
  const d = decompose(s)
  return d ? [d.initial, d.vowel, d.final].filter(Boolean) : undefined
}

// ---------- Rang ----------

function RankCard({ progress }: { progress: HangulProgress }) {
  const g = gameOf(progress)
  const points = progress.points ?? 0
  const { rank, next: nextRank, progress: rankProgress } = rankFor(points)
  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-center gap-4">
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
      <span
        className="chip"
        title="Verdiente Pause-Tage retten deine Serie, wenn du mal länger aussetzt. Einen gibt es alle 7 Tage am Stück. Dazu darf pro Woche ein einzelner Tag ausfallen."
      >
        🧊 {g.freezes}/{MAX_FREEZES} Pause-Tage
      </span>
    </div>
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
      <div className="text-xs font-semibold text-stone-500 dark:text-rose-100/60">🔊 Stimme (KI-erzeugt)</div>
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

function Games({
  cards,
  blitzBest,
  candyStars,
  onBlitz,
  onMemory,
  onCandy,
}: {
  cards: number
  blitzBest?: number
  candyStars: number
  onBlitz: () => void
  onMemory: () => void
  onCandy: () => void
}) {
  const ready = cards >= 6
  return (
    <div className="card space-y-3 p-4">
      <h2 className="h-display text-lg font-bold">🎮 Zwischendurch</h2>
      <button type="button" disabled={!ready} onClick={onCandy} className="flex w-full items-center gap-3 rounded-xl bg-rose-50 p-3 text-left transition enabled:hover:bg-rose-100 disabled:opacity-50 dark:bg-white/5 dark:enabled:hover:bg-white/10">
        <span className="text-2xl" aria-hidden>
          🍬
        </span>
        <span className="flex-1">
          <span className="block font-bold">Bonbon-Regen</span>
          <span className="block text-xs text-stone-500 dark:text-rose-100/60">Drei gleiche Bonbons in eine Reihe, dazu Koreanisch-Fragen{candyStars ? `. Deine Sterne: ${candyStars}` : ''}</span>
        </span>
      </button>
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

/** Gespräche mit der lokalen KI (nur in der Desktop-App) */
function ChatCard({ progress, onOpen }: { progress: HangulProgress; onOpen: () => void }) {
  const open = chatUnlocked(progress)
  const done = SCENES.filter((s) => gameOf(progress).chats[s.id] !== undefined).length
  const lesson = LESSONS.find((l) => l.id === CHAT_REQUIRES)
  return (
    <button type="button" disabled={!open} onClick={onOpen} className="card flex w-full items-center gap-4 p-4 text-left transition enabled:hover:shadow-md disabled:opacity-60">
      <span className="text-3xl" aria-hidden>
        {open ? '💬' : '🔒'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="h-display block text-lg font-bold">Gespräche mit KI</span>
        <span className="block text-sm text-stone-600 dark:text-rose-100/70">
          {open ? 'Bestell im Café, frag nach dem Weg oder mach ein Date aus: Die KI antwortet dir auf Koreanisch, direkt auf deinem PC.' : `Wird frei mit „${lesson?.title}“ unter „Sätze verstehen & bauen“.`}
        </span>
      </span>
      {open && <span className="chip shrink-0">{done ? `${done}/${SCENES.length} Szenen` : 'Neu'}</span>}
    </button>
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
      {CORE_STORIES.map((s) => {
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

// ---------- Lernweg: die Bereiche zum Auf- und Zuklappen ----------

const GROUP_ICON: Record<LessonGroup, string> = { read: '👀', understand: '💬', drama: '🎞️', grammar: '🧩', hear: '🎧' }

/** Gesperrte Stufen, die man auf einmal sieht – der Rest bleibt hinter „weitere zeigen“ */
const LOCKED_PREVIEW = 1

/**
 * Alle Bereiche als aufklappbare Zeilen. Offen ist zuerst nur der Bereich, in dem es gerade weitergeht –
 * so sieht man den eigenen Weg statt dreißig Karten auf einmal.
 */
function LearningPath({ progress, on }: { progress: HangulProgress; on: OverviewActions }) {
  const current = useMemo(() => {
    const next = nextOpenLesson(progress)
    if (LESSONS.some((l) => waitsForHangul(l, progress))) return 'read'
    return next ? lessonGroup(next) : undefined
    // Nur beim ersten Anzeigen – danach entscheidet man selbst, was offen ist
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [open, setOpen] = useState<Set<LessonGroup>>(() => new Set(current ? [current] : []))
  const toggle = (g: LessonGroup) =>
    setOpen((s) => {
      const n = new Set(s)
      if (n.has(g)) n.delete(g)
      else n.add(g)
      return n
    })
  return (
    <section className="space-y-3">
      <h2 className="h-display text-lg font-bold">Dein Lernweg</h2>
      {GROUPS.map(([group, heading, note]) => (
        <GroupSection key={group} group={group} heading={heading} note={note} progress={progress} open={open.has(group)} onToggle={() => toggle(group)} on={on} />
      ))}
    </section>
  )
}

function GroupSection({
  group,
  heading,
  note,
  progress,
  open,
  onToggle,
  on,
}: {
  group: LessonGroup
  heading: string
  note: string
  progress: HangulProgress
  open: boolean
  onToggle: () => void
  on: OverviewActions
}) {
  const [showAll, setShowAll] = useState(false)
  const lessons = CORE_LESSONS.filter((l) => lessonGroup(l) === group)
  const passed = lessons.filter((l) => (progress.best[l.id] ?? 0) >= PASS_SCORE).length
  const anyOpen = lessons.some((l) => isUnlocked(l, progress))
  const crowned = gameOf(progress).crowns.includes(group)
  const next = lessons.find((l) => isUnlocked(l, progress) && (progress.best[l.id] ?? 0) < PASS_SCORE)
  // Gesperrte Stufen: nur die ersten zeigen, der Rest auf Wunsch
  const lockedIds = lessons.filter((l) => !isUnlocked(l, progress)).map((l) => l.id)
  const hidden = showAll ? [] : lockedIds.slice(LOCKED_PREVIEW)
  const visible = lessons.filter((l) => !hidden.includes(l.id))
  const done = passed === lessons.length
  return (
    <div className={cx('card overflow-hidden', !anyOpen && 'opacity-70')}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-4 p-4 text-left transition hover:bg-rose-50/60 dark:hover:bg-white/5">
        <span className="text-2xl" aria-hidden>
          {crowned ? '👑' : anyOpen ? GROUP_ICON[group] : '🔒'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-bold">{heading}</span>
            <span className="text-xs font-semibold text-stone-500 tabular-nums dark:text-rose-100/60">
              {done ? '✓ alle geschafft' : `${passed} von ${lessons.length} geschafft`}
            </span>
          </span>
          <span className="mt-1 block">
            <Bar value={passed / lessons.length} className={done ? 'from-emerald-400 to-emerald-500' : 'from-pink-500 to-purple-500'} thin />
          </span>
          <span className="mt-1 block truncate text-xs text-stone-500 dark:text-rose-100/60">
            {!anyOpen ? note : next ? `Weiter mit: ${next.title}` : done ? (crowned ? 'Krone gewonnen' : 'Der Boss wartet') : ''}
          </span>
        </span>
        <span className={cx('text-stone-400 transition', open && 'rotate-90')} aria-hidden>
          ▸
        </span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-rose-100 p-4 dark:border-white/10">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((l) => (
              <LessonCard key={l.id} lesson={l} n={lessons.indexOf(l) + 1} progress={progress} onOpen={on.onOpen} />
            ))}
            <BossCard group={group} progress={progress} onStart={() => on.onBoss(group)} />
          </div>
          {lockedIds.length > LOCKED_PREVIEW && (
            <button type="button" className="text-xs font-semibold text-pink-700 hover:underline dark:text-pink-300" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
              {showAll ? '▾ Gesperrte Stufen ausblenden' : `▸ ${hidden.length} weitere ${hidden.length === 1 ? 'Stufe' : 'Stufen'} zeigen`}
            </button>
          )}
        </div>
      )}
    </div>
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
        'card relative flex items-center gap-3 p-3 text-left transition',
        open ? 'hover:-translate-y-0.5 hover:shadow-md' : 'opacity-55',
        passed && 'border-emerald-200 dark:border-emerald-500/30',
      )}
      title={open ? undefined : waitsForHangul(l, progress) ? 'Erst die Hangul-Grundzeichen festigen (oben: „Hangul festigen“)' : 'Erst die vorige Stufe mit mindestens 8 von 10 schaffen'}
    >
      {focus && open && (
        <span className="absolute -top-2 right-3 rounded-full bg-purple-600 px-2 py-0.5 text-[10px] font-bold text-white shadow" title="Zählt für die Season-Aufgabe dieser Woche">
          {seasonAt(today()).theme.emoji} Season
        </span>
      )}
      <span
        className={cx(
          'grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-extrabold',
          passed ? 'bg-emerald-500 text-white' : open ? 'bg-pink-600 text-white' : 'bg-stone-200 text-stone-500 dark:bg-white/10 dark:text-stone-400',
        )}
      >
        {passed ? '✓' : open ? n : waitsForHangul(l, progress) ? '🏯' : '🔒'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{l.title}</span>
        <span className="ko block truncate text-base text-stone-500 dark:text-rose-100/70">{preview(l)}</span>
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
  const crowned = gameOf(progress).crowns.includes(group)
  // Wer die Krone schon hat, behält den Boss – auch wenn später neue Stufen dazukommen
  const ready = crowned || groupPassed(group, progress)
  return (
    <button
      type="button"
      disabled={!ready}
      onClick={onStart}
      className={cx(
        'card flex items-center gap-3 border-dashed p-3 text-left transition',
        ready ? 'border-amber-300 bg-gradient-to-r from-amber-50 to-rose-50 hover:-translate-y-0.5 hover:shadow-md dark:from-amber-500/10 dark:to-rose-500/10' : 'opacity-55',
      )}
      title={ready ? undefined : 'Erst alle Stufen dieses Bereichs schaffen'}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-400 text-lg" aria-hidden>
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
