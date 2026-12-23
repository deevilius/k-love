/**
 * Spielerisches drumherum: XP, Quests, Abzeichen, Streak-Schutz, Wochenvergleich und Seasonpass-Fortschritt.
 * Herzen (hangul.ts) bleiben die Währung für Rang und Tagesziel; XP sind ein zweiter Zähler für Quests und Seasonpass.
 * Rein und ohne Datenbank – die Seite ruft applyActivity am Ende jeder Runde in einem Schritt mit dem Lernstand auf.
 */

import { LESSONS, type LessonGroup } from './lessons'
import { LETTERS } from './letters'
import { groupPassed } from './review'
import { candyStars } from './candyLevels'
import { hashString, practicedCards } from './games'
import { isUnlocked, knownLetters, type HangulProgress } from './progress'
import { sureWords } from './skills'
import { localDay } from '../../../shared/util'
import { CORE_STORIES } from '../content/koreanStories'
import { addDays, daysBetween } from './srs'
import { ARCHIVE_RATE, isBehind, rewardFor, seasonAt, seasonById, tierOf, type Reward, type SeasonState } from './seasons'

// ---------- Zustand ----------

/** Zähler für Quests, Abzeichen und XP */
export type Metric =
  | 'rounds'
  | 'answers'
  | 'correct'
  | 'due'
  | 'listen'
  | 'speak'
  | 'tiles'
  | 'perfect'
  | 'fixed'
  | 'maxCombo'
  | 'blitz'
  | 'blitzBest'
  | 'memory'
  | 'stories'
  /** Gespräche mit der KI */
  | 'chats'
  /** Geschaffte Level im Bonbon-Regen */
  | 'candy'
  | 'bosses'
  | 'days'
  | 'season'
  | 'night'
  | 'early'
  | 'quests'
  /** Zusätzliche XP (z. B. Punkte aus der Blitzrunde) */
  | 'bonus'

export type Activity = Partial<Record<Metric, number>>

/** Diese Zähler merken sich den Höchstwert statt der Summe */
const MAX_METRICS = new Set<Metric>(['maxCombo', 'blitzBest'])

export interface QuestSlot {
  id: string
  progress: number
  done: boolean
}

export interface QuestState {
  day: string
  daily: QuestSlot[]
  /** Heute schon eine Quest getauscht */
  rerolled: boolean
  week: string
  weekly: QuestSlot[]
}

export interface Cosmetics {
  /** Gesammelte Sticker (doppelte zählen mit) */
  stickers: string[]
  titles: string[]
  themes: string[]
  /** Freigespielte Bonus-Geschichten */
  stories: string[]
  /** Gewählter Titel unter dem Rang */
  title?: string
  /** Gewähltes Kartendesign */
  theme?: string
}

export interface GameState {
  xp: number
  stats: Activity
  /** Abzeichen → Tag, an dem es verdient wurde */
  badges: Record<string, string>
  quests?: QuestState
  /** Verdiente Pause-Tage (Streak-Schutz), höchstens MAX_FREEZES */
  freezes: number
  /** Tage, die ein Pause-Tag überbrückt hat */
  freezeDays: string[]
  /** Letzter Tag mit Aktivität (für „einmal am Tag“) */
  lastActive?: string
  /** XP je Woche (JJJJ-Www) – für den Vergleich mit der Vorwoche */
  weeks: Record<string, number>
  /** Kronen aus Boss-Runden (Gruppen) */
  crowns: string[]
  /** Beste Punktzahl je Geschichte */
  stories: Record<string, number>
  /** Meiste erreichte Ziele je KI-Szene */
  chats: Record<string, number>
  /** Sterne je Level im Bonbon-Regen */
  candy: Record<string, number>
  season?: SeasonState
  /** Vergangene Seasons zum Nachholen */
  archive: Record<string, SeasonState>
  /** Im Archiv weiterspielen: diese Season bekommt halbe XP dazu */
  archiveFocus?: string
  cosmetics: Cosmetics
  /** Bester Blitz-Wert dieser Woche */
  blitzWeek?: { week: string; best: number }
}

export const MAX_FREEZES = 2

export const emptyGame = (): GameState => ({
  xp: 0,
  stats: {},
  badges: {},
  freezes: 0,
  freezeDays: [],
  weeks: {},
  crowns: [],
  stories: {},
  chats: {},
  candy: {},
  archive: {},
  cosmetics: { stickers: [], titles: [], themes: [], stories: [] },
})

/** Spielstand mit allen Feldern (ältere Stände haben noch keinen) */
export function gameOf(p: HangulProgress): GameState {
  const g = p.game
  if (!g) return emptyGame()
  const e = emptyGame()
  return { ...e, ...g, cosmetics: { ...e.cosmetics, ...g.cosmetics } }
}

// ---------- Kalender ----------

/** ISO-Woche, z. B. 2026-W48 */
export function weekId(day: string): string {
  const [y, m, dd] = day.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1, dd))
  // Auf den Donnerstag derselben Woche – sein Jahr ist das ISO-Jahr
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7))
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1)
  const week = Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7)
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

// ---------- Streak mit Pause-Tagen ----------

export interface StreakInfo {
  /** Übungstage in Folge (überbrückte Tage zählen nicht mit) */
  count: number
  /** Tage, die der wöchentliche Pause-Tag überbrückt hat */
  paused: string[]
}

/**
 * Tage in Folge, mit Streak-Schutz: Pro Kalenderwoche darf ein einzelner Tag ausfallen (automatischer Pause-Tag),
 * dazu zählen Tage, die ein verdienter Pause-Tag überbrückt hat. Heute darf noch fehlen.
 * So kostet ein kranker Tag nicht die ganze Serie – Gewohnheit statt Schuldgefühl.
 */
export function streakInfo(days: string[], freezeDays: string[], today: string): StreakInfo {
  const set = new Set([...days, ...freezeDays])
  let d = set.has(today) ? today : addDays(today, -1)
  const usedWeeks = new Set<string>()
  const paused: string[] = []
  let count = 0
  for (let guard = 0; guard < 400; guard++) {
    if (set.has(d)) {
      count++
      d = addDays(d, -1)
      continue
    }
    const prev = addDays(d, -1)
    const w = weekId(d)
    if (!usedWeeks.has(w) && set.has(prev)) {
      usedWeeks.add(w)
      paused.push(d)
      d = prev
      continue
    }
    break
  }
  return { count, paused }
}

export const currentStreak = (p: HangulProgress, day: string) => streakInfo(p.days, gameOf(p).freezeDays, day)

/**
 * Erste Aktivität eines Tages: Lücken seit dem letzten Übungstag, die der wöchentliche Pause-Tag nicht abdeckt,
 * mit verdienten Pause-Tagen überbrücken (nur wenn das die Serie wirklich rettet). Alle 7 Tage gibt es einen neuen.
 */
function handleFreezes(g: GameState, days: string[], day: string): { used: string[]; earned: boolean } {
  const before = days.filter((d) => d < day)
  const last = before[before.length - 1]
  const withToday = [...new Set([...before, day])]
  let used: string[] = []
  if (last) {
    const gap: string[] = []
    for (let d = addDays(last, 1); d < day; d = addDays(d, 1)) gap.push(d)
    const want = streakInfo(before, g.freezeDays, last).count + 1
    if (gap.length && want > 1 && streakInfo(withToday, g.freezeDays, day).count < want && g.freezes > 0) {
      const fd = [...g.freezeDays]
      let f = g.freezes
      const spent: string[] = []
      for (const d of [...gap].reverse()) {
        if (f === 0 || streakInfo(withToday, fd, day).count >= want) break
        fd.push(d)
        spent.push(d)
        f--
      }
      if (streakInfo(withToday, fd, day).count >= want) {
        g.freezeDays = fd.sort().slice(-30)
        g.freezes = f
        used = spent
      }
    }
  }
  const count = streakInfo(withToday, g.freezeDays, day).count
  const earned = count > 0 && count % 7 === 0 && g.freezes < MAX_FREEZES
  if (earned) g.freezes++
  return { used, earned }
}

// ---------- Quests ----------

export interface QuestDef {
  id: string
  text: string
  emoji: string
  metric: Metric
  target: number
  xp: number
  /** Nur anbieten, wenn das schon geht */
  available?: (p: HangulProgress) => boolean
}

const lessonOpen = (id: string) => (p: HangulProgress) => {
  const l = LESSONS.find((x) => x.id === id)
  return !!l && isUnlocked(l, p)
}
const canPlayGames = (p: HangulProgress) => practicedCards(p).length >= 6
const hasReviews = (p: HangulProgress) => Object.keys(p.items).length >= 10

export const DAILY_QUESTS: QuestDef[] = [
  { id: 'd-rounds', text: 'Schaff 2 Runden', emoji: '🎯', metric: 'rounds', target: 2, xp: 30 },
  { id: 'd-correct', text: '20 richtige Antworten', emoji: '✅', metric: 'correct', target: 20, xp: 30 },
  { id: 'd-due', text: '5 fällige Wiederholungen richtig', emoji: '🔁', metric: 'due', target: 5, xp: 35, available: hasReviews },
  { id: 'd-tiles', text: '5 Wörter oder Sätze selbst bauen', emoji: '🧩', metric: 'tiles', target: 5, xp: 35, available: lessonOpen('antippen') },
  { id: 'd-combo', text: 'Schaff eine 5er-Combo', emoji: '🔥', metric: 'maxCombo', target: 5, xp: 30 },
  { id: 'd-perfect', text: 'Eine perfekte Runde', emoji: '✨', metric: 'perfect', target: 1, xp: 40 },
  { id: 'd-listen', text: '5 Hörfragen richtig', emoji: '👂', metric: 'listen', target: 5, xp: 35, available: (p) => lessonOpen('hoeren1')(p) || lessonOpen('hoeren2')(p) },
  { id: 'd-speak', text: '3-mal nachsprechen', emoji: '🎙️', metric: 'speak', target: 3, xp: 35, available: lessonOpen('nachsprechen') },
  { id: 'd-fixed', text: '2 alte Fehler richtig beantworten', emoji: '🩹', metric: 'fixed', target: 2, xp: 40, available: (p) => (p.mistakes?.length ?? 0) >= 2 },
  { id: 'd-blitz', text: 'Spiel eine Blitzrunde', emoji: '⚡', metric: 'blitz', target: 1, xp: 25, available: canPlayGames },
  { id: 'd-memory', text: 'Spiel eine Runde Memory', emoji: '🃏', metric: 'memory', target: 1, xp: 25, available: canPlayGames },
  { id: 'd-candy', text: 'Schaff ein Level im Bonbon-Regen', emoji: '🍬', metric: 'candy', target: 1, xp: 30, available: canPlayGames },
]

export const WEEKLY_QUESTS: QuestDef[] = [
  { id: 'w-days', text: 'An 5 Tagen üben', emoji: '📅', metric: 'days', target: 5, xp: 120 },
  { id: 'w-rounds', text: '15 Runden schaffen', emoji: '🎯', metric: 'rounds', target: 15, xp: 100 },
  { id: 'w-correct', text: '150 richtige Antworten', emoji: '✅', metric: 'correct', target: 150, xp: 100 },
  { id: 'w-due', text: '40 fällige Wiederholungen richtig', emoji: '🔁', metric: 'due', target: 40, xp: 110, available: hasReviews },
  { id: 'w-perfect', text: '3 perfekte Runden', emoji: '✨', metric: 'perfect', target: 3, xp: 100 },
  { id: 'w-listen', text: '30 Hörfragen richtig', emoji: '👂', metric: 'listen', target: 30, xp: 110, available: (p) => lessonOpen('hoeren1')(p) || lessonOpen('hoeren2')(p) },
  { id: 'w-speak', text: '15-mal nachsprechen', emoji: '🎙️', metric: 'speak', target: 15, xp: 110, available: lessonOpen('nachsprechen') },
  { id: 'w-story', text: 'Eine Geschichte lesen', emoji: '📖', metric: 'stories', target: 1, xp: 80, available: lessonOpen('saetze1') },
]

/** Die themenbezogene Wochenaufgabe der aktuellen Season */
export function seasonQuest(day: string): QuestDef {
  const s = seasonAt(day)
  const titles = s.theme.focus.map((id) => LESSONS.find((l) => l.id === id)?.title).filter(Boolean)
  // Viele Stufen passen nicht in eine Zeile – dann auf die Markierung im Lernweg verweisen
  const where = titles.length > 3 ? `den Stufen mit „${s.theme.emoji} Season“` : titles.join(', ')
  return { id: `season-${s.id}`, text: `Season-Aufgabe: 25 richtige Antworten in ${where}`, emoji: s.theme.emoji, metric: 'season', target: 25, xp: 150 }
}

export const questDef = (id: string, day: string): QuestDef | undefined =>
  id.startsWith('season-') ? seasonQuest(day) : [...DAILY_QUESTS, ...WEEKLY_QUESTS].find((q) => q.id === id)

/** Zufall mit festem Startwert (mulberry32) – gleiche Quests für denselben Tag */
function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pickQuests(pool: QuestDef[], p: HangulProgress, seed: string, n: number): QuestDef[] {
  const rng = seeded(hashString(seed))
  const open = pool.filter((q) => !q.available || q.available(p))
  const order = open.map((q) => ({ q, r: rng() })).sort((a, b) => a.r - b.r)
  return order.slice(0, n).map((x) => x.q)
}

const slot = (q: QuestDef): QuestSlot => ({ id: q.id, progress: 0, done: false })

/** Quests für heute und diese Woche – neu ausgewählt, sobald ein neuer Tag bzw. eine neue Woche beginnt */
export function questsFor(p: HangulProgress, day: string): QuestState {
  const cur = gameOf(p).quests
  const week = weekId(day)
  const daily = cur?.day === day ? cur : { day, daily: pickQuests(DAILY_QUESTS, p, `tag:${day}`, 3).map(slot), rerolled: false }
  const weekly = cur?.week === week ? cur.weekly : [...pickQuests(WEEKLY_QUESTS, p, `woche:${week}`, 3), seasonQuest(day)].map(slot)
  return { day, daily: daily.daily, rerolled: daily.rerolled, week, weekly }
}

export const questsStale = (p: HangulProgress, day: string) => {
  const q = gameOf(p).quests
  return !q || q.day !== day || q.week !== weekId(day)
}

export function ensureQuests(p: HangulProgress, day: string): HangulProgress {
  if (!questsStale(p, day)) return p
  return { ...p, game: { ...gameOf(p), quests: questsFor(p, day) } }
}

/** Einmal am Tag eine offene Tagesquest gegen eine andere tauschen (Autonomie: du entscheidest mit) */
export function rerollQuest(p: HangulProgress, day: string, index: number): HangulProgress {
  const q = questsFor(p, day)
  const target = q.daily[index]
  if (q.rerolled || !target || target.done) return p
  const taken = new Set(q.daily.map((s) => s.id))
  const next = pickQuests(DAILY_QUESTS, p, `tausch:${day}`, DAILY_QUESTS.length).find((x) => !taken.has(x.id))
  if (!next) return p
  const daily = q.daily.map((s, i) => (i === index ? slot(next) : s))
  return { ...p, game: { ...gameOf(p), quests: { ...q, daily, rerolled: true } } }
}

// ---------- XP ----------

/** XP für eine Aktivität: Runden, richtige Antworten und vor allem das, was beim Lernen am meisten bringt */
export function xpFor(a: Activity): number {
  const n = (m: Metric) => a[m] ?? 0
  return (
    n('rounds') * 10 +
    n('correct') * 2 +
    n('tiles') + // selbst bauen statt auswählen
    n('listen') +
    n('speak') * 2 +
    n('due') + // pünktlich wiederholt
    n('fixed') * 3 + // alter Fehler sitzt jetzt
    n('perfect') * 10 +
    n('bosses') * 50 +
    n('stories') * 20 +
    n('chats') * 20 +
    n('memory') * 15 +
    n('candy') * 15 +
    n('bonus')
  )
}

// ---------- Abzeichen ----------

export interface BadgeDef {
  id: string
  emoji: string
  name: string
  text: string
  check: (c: { p: HangulProgress; g: GameState; streak: number }) => boolean
}

const stat = (g: GameState, m: Metric) => g.stats[m] ?? 0
const passed = (p: HangulProgress, id: string) => (p.best[id] ?? 0) >= 8
const maxTier = (g: GameState) => Math.max(tierOf(g.season?.xp ?? 0), ...Object.values(g.archive).map((s) => tierOf(s.xp)))
const GROUPS: LessonGroup[] = ['read', 'understand', 'drama', 'grammar', 'hear']

export const BADGES: BadgeDef[] = [
  { id: 'first', emoji: '🎬', name: 'Los geht’s', text: 'Die allererste Runde geschafft', check: ({ g }) => stat(g, 'rounds') >= 1 },
  { id: 'vowels', emoji: '🔤', name: 'Grundvokale', text: 'Stufe „Grundvokale“ bestanden', check: ({ p }) => passed(p, 'vokale1') },
  { id: 'hangul', emoji: '🏯', name: 'Hangul komplett', text: `Alle ${LETTERS.length} Zeichen sitzen`, check: ({ p }) => knownLetters(p) === LETTERS.length },
  { id: 'group-read', emoji: '📖', name: 'Leseratte', text: 'Alle Stufen in „Hangul lesen“ bestanden', check: ({ p }) => groupPassed('read', p) },
  { id: 'group-understand', emoji: '💬', name: 'Versteher:in', text: 'Alle Stufen in „Wörter verstehen“ bestanden', check: ({ p }) => groupPassed('understand', p) },
  { id: 'group-drama', emoji: '🎞️', name: 'Drama-Profi', text: 'Alle Stufen in „Dramen verstehen“ bestanden', check: ({ p }) => groupPassed('drama', p) },
  { id: 'group-grammar', emoji: '🧩', name: 'Satzbauer:in', text: 'Alle Stufen in „Sätze verstehen & bauen“ bestanden', check: ({ p }) => groupPassed('grammar', p) },
  { id: 'group-hear', emoji: '🎧', name: 'Gutes Gehör', text: 'Alle Stufen in „Hören & Sprechen“ bestanden', check: ({ p }) => groupPassed('hear', p) },
  { id: 'streak3', emoji: '🔥', name: 'Drei am Stück', text: '3 Tage in Folge geübt', check: ({ streak }) => streak >= 3 },
  { id: 'streak7', emoji: '🌟', name: 'Eine Woche', text: '7 Tage in Folge geübt', check: ({ streak }) => streak >= 7 },
  { id: 'streak30', emoji: '🏅', name: 'Gewohnheit', text: '30 Tage in Folge geübt', check: ({ streak }) => streak >= 30 },
  { id: 'correct100', emoji: '💯', name: 'Hundert', text: '100 richtige Antworten', check: ({ g }) => stat(g, 'correct') >= 100 },
  { id: 'correct500', emoji: '🎯', name: 'Treffsicher', text: '500 richtige Antworten', check: ({ g }) => stat(g, 'correct') >= 500 },
  { id: 'correct2000', emoji: '🚀', name: 'Unaufhaltsam', text: '2000 richtige Antworten', check: ({ g }) => stat(g, 'correct') >= 2000 },
  { id: 'perfect1', emoji: '✨', name: 'Fehlerfrei', text: 'Eine perfekte Runde', check: ({ g }) => stat(g, 'perfect') >= 1 },
  { id: 'perfect10', emoji: '💎', name: 'Diamant', text: '10 perfekte Runden', check: ({ g }) => stat(g, 'perfect') >= 10 },
  { id: 'combo10', emoji: '⚡', name: 'Combo-König:in', text: '10 richtige Antworten in Folge', check: ({ g }) => stat(g, 'maxCombo') >= 10 },
  { id: 'words25', emoji: '🌱', name: 'Wortschatz', text: '25 Wörter sitzen', check: ({ p }) => sureWords(p) >= 25 },
  { id: 'words100', emoji: '🌳', name: 'Wortschatz-Baum', text: '100 Wörter sitzen', check: ({ p }) => sureWords(p) >= 100 },
  { id: 'listen50', emoji: '👂', name: 'Ganz Ohr', text: '50 Hörfragen richtig', check: ({ g }) => stat(g, 'listen') >= 50 },
  { id: 'speak10', emoji: '🎙️', name: 'Erste Worte', text: '10-mal nachgesprochen', check: ({ g }) => stat(g, 'speak') >= 10 },
  { id: 'speak50', emoji: '🎤', name: 'Auf der Bühne', text: '50-mal nachgesprochen', check: ({ g }) => stat(g, 'speak') >= 50 },
  { id: 'fixed10', emoji: '🩹', name: 'Aus Fehlern gelernt', text: '10 alte Fehler später richtig beantwortet', check: ({ g }) => stat(g, 'fixed') >= 10 },
  { id: 'boss1', emoji: '👑', name: 'Erste Krone', text: 'Eine Boss-Runde gewonnen', check: ({ g }) => g.crowns.length >= 1 },
  { id: 'bossAll', emoji: '🏆', name: 'Alle Kronen', text: 'Alle fünf Boss-Runden gewonnen', check: ({ g }) => GROUPS.every((x) => g.crowns.includes(x)) },
  { id: 'story1', emoji: '📚', name: 'Leseprobe', text: 'Eine Geschichte gelesen', check: ({ g }) => Object.keys(g.stories).length >= 1 },
  { id: 'storyAll', emoji: '📜', name: 'Bücherwurm', text: 'Alle Geschichten gelesen', check: ({ g }) => CORE_STORIES.every((s) => g.stories[s.id] !== undefined) },
  { id: 'blitz20', emoji: '🌩️', name: 'Blitzmerker:in', text: '20 Punkte in einer Blitzrunde', check: ({ g }) => stat(g, 'blitzBest') >= 20 },
  { id: 'memory1', emoji: '🃏', name: 'Gutes Gedächtnis', text: 'Eine Runde Memory gespielt', check: ({ g }) => stat(g, 'memory') >= 1 },
  { id: 'candy1', emoji: '🍬', name: 'Naschkatze', text: 'Ein Level im Bonbon-Regen geschafft', check: ({ g }) => candyStars(g.candy) >= 1 },
  { id: 'candy30', emoji: '🍭', name: 'Zuckerprofi', text: '30 Sterne im Bonbon-Regen', check: ({ g }) => candyStars(g.candy) >= 30 },
  { id: 'night', emoji: '🦉', name: 'Nachteule', text: 'Nach 22 Uhr geübt', check: ({ g }) => stat(g, 'night') >= 1 },
  { id: 'early', emoji: '🐦', name: 'Frühaufsteher:in', text: 'Vor 7 Uhr geübt', check: ({ g }) => stat(g, 'early') >= 1 },
  { id: 'quests10', emoji: '📋', name: 'Questmeister:in', text: '10 Quests erledigt', check: ({ g }) => stat(g, 'quests') >= 10 },
  { id: 'tier10', emoji: '🎟️', name: 'Season-Fan', text: 'Stufe 10 im Seasonpass', check: ({ g }) => maxTier(g) >= 10 },
  { id: 'tier30', emoji: '🌈', name: 'Pass komplett', text: 'Alle 30 Stufen einer Season', check: ({ g }) => maxTier(g) >= 30 },
  { id: 'idol', emoji: '💖', name: 'Idol', text: 'Rang „Idol“ erreicht', check: ({ p }) => (p.points ?? 0) >= 500 },
]

function newBadges(p: HangulProgress, g: GameState, day: string): BadgeDef[] {
  const streak = streakInfo(p.days, g.freezeDays, day).count
  const earned = BADGES.filter((b) => !g.badges[b.id] && b.check({ p, g, streak }))
  for (const b of earned) g.badges[b.id] = day
  return earned
}

// ---------- Season ----------

/** Aktuelle Season im Spielstand – beim Wechsel wandert die alte ins Archiv */
function ensureSeason(g: GameState, day: string): SeasonState {
  const cur = seasonAt(day)
  if (g.season?.id === cur.id) return g.season
  if (g.season && g.season.xp > 0) g.archive = { ...g.archive, [g.season.id]: g.season }
  if (g.archiveFocus === cur.id) g.archiveFocus = undefined
  g.season = { id: cur.id, xp: 0, claimed: [] }
  return g.season
}

export function seasonState(p: HangulProgress, day: string): SeasonState {
  const g = gameOf(p)
  const cur = seasonAt(day)
  return g.season?.id === cur.id ? g.season : { id: cur.id, xp: 0, claimed: [] }
}

// ---------- Eine Runde (oder ein Spiel) einrechnen ----------

export interface ActivityResult {
  p: HangulProgress
  /** XP für Quests und Gesamtstand */
  xp: number
  /** Davon im Seasonpass gutgeschrieben (mit Aufholhilfe) */
  seasonXp: number
  catchUp: boolean
  quests: QuestDef[]
  badges: BadgeDef[]
  tierBefore: number
  tierAfter: number
  freezeUsed: string[]
  freezeEarned: boolean
}

export interface ActivityExtra {
  /** Boss-Runde gewonnen: Krone für diese Gruppe */
  crown?: LessonGroup
  /** Geschichte gelesen: Punkte */
  story?: { id: string; score: number }
  /** KI-Gespräch geführt: erreichte Ziele */
  chat?: { id: string; score: number }
  /** Level im Bonbon-Regen geschafft: Sterne */
  candy?: { id: string; score: number }
}

/**
 * Rechnet eine Runde ein: Zähler, Quests, XP, Season, Streak-Schutz, Abzeichen.
 * hour: Uhrzeit (für Nachteule/Frühaufsteher).
 */
export function applyActivity(p0: HangulProgress, activity: Activity, day: string, hour: number, extra: ActivityExtra = {}): ActivityResult {
  const p = ensureQuests(p0, day)
  const g: GameState = structuredClone(gameOf(p))
  const act: Activity = { ...activity }
  let freezeUsed: string[] = []
  let freezeEarned = false
  if (g.lastActive !== day) {
    act.days = 1
    ;({ used: freezeUsed, earned: freezeEarned } = handleFreezes(g, p.days, day))
    g.lastActive = day
  }
  if (act.rounds && hour >= 22) act.night = 1
  if (act.rounds && hour < 7) act.early = 1

  // Zähler
  for (const [k, v] of Object.entries(act) as [Metric, number][]) {
    if (!v) continue
    g.stats[k] = MAX_METRICS.has(k) ? Math.max(g.stats[k] ?? 0, v) : (g.stats[k] ?? 0) + v
  }
  if (act.blitzBest) {
    const week = weekId(day)
    g.blitzWeek = { week, best: Math.max(act.blitzBest, g.blitzWeek?.week === week ? g.blitzWeek.best : 0) }
  }
  if (extra.crown && !g.crowns.includes(extra.crown)) g.crowns = [...g.crowns, extra.crown]
  if (extra.story) g.stories = { ...g.stories, [extra.story.id]: Math.max(g.stories[extra.story.id] ?? 0, extra.story.score) }

  if (extra.chat) g.chats = { ...g.chats, [extra.chat.id]: Math.max(g.chats[extra.chat.id] ?? 0, extra.chat.score) }
  if (extra.candy) g.candy = { ...g.candy, [extra.candy.id]: Math.max(g.candy[extra.candy.id] ?? 0, extra.candy.score) }

  // Quests
  let xp = xpFor(act)
  const done: QuestDef[] = []
  const quests = g.quests!
  for (const s of [...quests.daily, ...quests.weekly]) {
    if (s.done) continue
    const def = questDef(s.id, day)
    if (!def) continue
    const v = act[def.metric] ?? 0
    s.progress = MAX_METRICS.has(def.metric) ? Math.max(s.progress, v) : s.progress + v
    if (s.progress >= def.target) {
      s.done = true
      xp += def.xp
      done.push(def)
    }
  }
  if (done.length) g.stats.quests = (g.stats.quests ?? 0) + done.length

  // Season und Wochen-XP
  const season = ensureSeason(g, day)
  const tierBefore = tierOf(season.xp)
  const catchUp = xp > 0 && isBehind(season, seasonAt(day))
  const seasonXp = catchUp ? xp * 2 : xp
  season.xp += seasonXp
  if (g.archiveFocus && g.archive[g.archiveFocus]) {
    const a = g.archive[g.archiveFocus]
    g.archive = { ...g.archive, [g.archiveFocus]: { ...a, xp: a.xp + Math.round(xp * ARCHIVE_RATE) } }
  }
  g.xp += xp
  const week = weekId(day)
  g.weeks = Object.fromEntries(
    Object.entries({ ...g.weeks, [week]: (g.weeks[week] ?? 0) + xp })
      .sort()
      .slice(-8),
  )

  const next = { ...p, game: g }
  const badges = newBadges(next, g, day)
  return { p: next, xp, seasonXp, catchUp, quests: done, badges, tierBefore, tierAfter: tierOf(season.xp), freezeUsed, freezeEarned }
}

/** Du gegen dich letzte Woche (statt Rangliste – es gibt keine Konten) */
export function ghost(p: HangulProgress, day: string): { thisWeek: number; lastWeek: number } {
  const g = gameOf(p)
  return { thisWeek: g.weeks[weekId(day)] ?? 0, lastWeek: g.weeks[weekId(addDays(day, -7))] ?? 0 }
}

/** Uhrzeit für applyActivity */
export const hourNow = () => new Date().getHours()
export const todayStr = () => localDay()

// ---------- Belohnungen abholen ----------

/** Pass-Zustand einer Season – aktuell oder im Archiv */
export function passState(g: GameState, seasonId: string): SeasonState | undefined {
  return g.season?.id === seasonId ? g.season : g.archive[seasonId]
}

function applyReward(g: GameState, r: Reward) {
  const c = g.cosmetics
  const add = (list: string[], v: string) => (list.includes(v) ? list : [...list, v])
  switch (r.kind) {
    case 'sticker':
      c.stickers = [...c.stickers, r.value]
      break
    case 'title':
      c.titles = add(c.titles, r.value)
      break
    case 'theme':
      c.themes = add(c.themes, r.value)
      break
    case 'story':
      c.stories = add(c.stories, r.value)
      break
    case 'freeze':
      g.freezes = Math.min(MAX_FREEZES, g.freezes + 1)
      break
  }
}

/** Alle erreichten, noch nicht abgeholten Stufen einer Season */
export function claimable(g: GameState, seasonId: string): number[] {
  const s = passState(g, seasonId)
  if (!s) return []
  const out: number[] = []
  for (let t = 1; t <= tierOf(s.xp); t++) if (!s.claimed.includes(t)) out.push(t)
  return out
}

/** Belohnungen abholen (tiers leer = alle erreichten) */
export function claimRewards(p: HangulProgress, seasonId: string, day: string, tiers?: number[]): { p: HangulProgress; rewards: Reward[] } {
  const g: GameState = structuredClone(gameOf(p))
  if (seasonAt(day).id === seasonId) ensureSeason(g, day)
  const state = passState(g, seasonId)
  if (!state) return { p, rewards: [] }
  const open = claimable(g, seasonId).filter((t) => !tiers || tiers.includes(t))
  const season = seasonById(seasonId)
  const rewards = open.map((t) => rewardFor(season, t))
  rewards.forEach((r) => applyReward(g, r))
  const claimed = [...state.claimed, ...open].sort((a, b) => a - b)
  if (g.season?.id === seasonId) g.season = { ...state, claimed }
  else g.archive = { ...g.archive, [seasonId]: { ...state, claimed } }
  const next = { ...p, game: g }
  newBadges(next, g, day)
  return { p: next, rewards }
}

export const setCosmetic = (p: HangulProgress, change: Partial<Pick<Cosmetics, 'title' | 'theme'>>): HangulProgress => {
  const g = gameOf(p)
  return { ...p, game: { ...g, cosmetics: { ...g.cosmetics, ...change } } }
}

export const setArchiveFocus = (p: HangulProgress, seasonId: string | undefined): HangulProgress => ({ ...p, game: { ...gameOf(p), archiveFocus: seasonId } })

/** Tage bis zum Ende einer Season (für die Anzeige) */
export const daysLeft = (day: string) => {
  const s = seasonAt(day)
  return daysBetween(day, s.end) + 1
}
