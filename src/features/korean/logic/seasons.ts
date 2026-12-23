/**
 * Seasonpass: Alle 4 Wochen beginnt eine neue Season mit eigenem Thema, 30 Stufen und Belohnungen.
 * Nur ein Gratis-Pass – nichts zu kaufen, keine Zufallsbelohnungen. Wer hinterherhängt, bekommt doppelte XP
 * (Aufholhilfe); verpasste Belohnungen lassen sich später im Archiv langsamer nachholen.
 * Rein und ohne Datenbank.
 */

import { addDays, daysBetween } from './srs'

export const SEASON_DAYS = 28
/** Der erste Tag von Season 1 (ein Montag) */
export const SEASON_EPOCH = '2026-11-23'
export const TIERS = 30
export const XP_PER_TIER = 150
/** Bis zu diesem Tag der Season sollte der Pass geschafft sein – danach bleibt eine Woche Puffer */
const TARGET_DAYS = 21
/** Im Archiv zählt jede XP nur halb */
export const ARCHIVE_RATE = 0.5

export interface CardTheme {
  id: string
  name: string
  /** Tailwind-Verlauf (vollständige Klassen, damit Tailwind sie findet) */
  gradient: string
}

export const CARD_THEMES: CardTheme[] = [
  { id: 'rose', name: 'Rosé (Standard)', gradient: 'from-pink-500 to-purple-500' },
  { id: 'latte', name: 'Latte', gradient: 'from-amber-500 to-rose-400' },
  { id: 'frost', name: 'Frost', gradient: 'from-sky-400 to-indigo-500' },
  { id: 'lantern', name: 'Laterne', gradient: 'from-red-500 to-amber-400' },
  { id: 'blossom', name: 'Kirschblüte', gradient: 'from-pink-300 to-rose-500' },
  { id: 'ocean', name: 'Ozean', gradient: 'from-cyan-400 to-blue-600' },
  { id: 'moon', name: 'Vollmond', gradient: 'from-yellow-300 to-orange-500' },
]

export const cardTheme = (id: string | undefined) => CARD_THEMES.find((t) => t.id === id) ?? CARD_THEMES[0]

export interface SeasonTheme {
  title: string
  ko: string
  emoji: string
  /** Stufen, um die es in dieser Season geht (Season-Wochenaufgabe) */
  focus: string[]
  /** Sticker für das Album */
  stickers: string[]
  /** Kartendesign, das man in dieser Season freischaltet */
  theme: string
  /** Bonus-Geschichte (koreanStories.ts), freigespielt auf Stufe 10 */
  story?: string
}

/** Themen in fester Reihenfolge; danach beginnen sie von vorn */
export const SEASON_THEMES: SeasonTheme[] = [
  { title: 'Café in Seoul', ko: '서울의 카페', emoji: '☕', focus: ['cafe', 'hoeflich', 'essen'], stickers: ['☕', '🧋', '🍰', '🥐', '🧁', '🍩', '🥤', '🍪', '🫖', '🧇'], theme: 'latte', story: 'cafe-date' },
  { title: 'Winterliebe', ko: '겨울 사랑', emoji: '❄️', focus: ['winter', 'wintersaetze', 'winterdialoge', 'gefuehle', 'saetze1', 'dialoge1', 'zahlen3', 'zahlen4', 'sino1', 'sino2'], stickers: ['❄️', '⛄', '🧣', '🧤', '🎄', '🔥', '🍵', '🌨️', '💝', '🕯️'], theme: 'frost', story: 'erster-schnee' },
  { title: 'Neujahr – Seollal', ko: '설날', emoji: '🧧', focus: ['familie', 'zahlen', 'hoeflich', 'zahlen3', 'zahlen4'], stickers: ['🧧', '🎎', '🥟', '🪁', '🎍', '🍚', '🏮', '🎉', '🙇', '🍶'], theme: 'lantern' },
  { title: 'Kirschblüte', ko: '벚꽃', emoji: '🌸', focus: ['saetze2', 'luecken', 'gefuehle'], stickers: ['🌸', '🌷', '🌺', '🦋', '🐝', '🌼', '🍡', '🧺', '🌿', '💐'], theme: 'blossom' },
  { title: 'Sommer am Meer', ko: '여름 바다', emoji: '🌊', focus: ['hoeren2', 'nachsprechen', 'essen'], stickers: ['🌊', '🏖️', '🍉', '🐚', '🦀', '🕶️', '🍧', '🌞', '🐬', '🩴'], theme: 'ocean' },
  { title: 'Chuseok-Vollmond', ko: '추석', emoji: '🌕', focus: ['familie', 'dialoge1', 'bedeutung'], stickers: ['🌕', '🍂', '🍁', '🌰', '🍐', '🥮', '🎑', '🦊', '🍄', '🌾'], theme: 'moon' },
]

export interface Season {
  /** s1, s2, … */
  id: string
  number: number
  theme: SeasonTheme
  start: string
  /** Letzter Tag */
  end: string
  /** Tag 0 … 27 innerhalb der Season */
  dayIndex: number
  daysLeft: number
}

export function seasonByNumber(n: number, today?: string): Season {
  const start = addDays(SEASON_EPOCH, (n - 1) * SEASON_DAYS)
  const end = addDays(start, SEASON_DAYS - 1)
  const dayIndex = today ? Math.min(SEASON_DAYS - 1, Math.max(0, daysBetween(start, today))) : 0
  return { id: `s${n}`, number: n, theme: SEASON_THEMES[(n - 1) % SEASON_THEMES.length], start, end, dayIndex, daysLeft: SEASON_DAYS - dayIndex }
}

/** Die Season, in der dieser Tag liegt (vor Season 1: Season 1) */
export function seasonAt(day: string): Season {
  const n = Math.max(0, Math.floor(daysBetween(SEASON_EPOCH, day) / SEASON_DAYS)) + 1
  return seasonByNumber(n, day)
}

export const seasonById = (id: string, today?: string) => seasonByNumber(Number(id.slice(1)) || 1, today)

// ---------- Fortschritt im Pass ----------

export interface SeasonState {
  id: string
  xp: number
  /** Abgeholte Stufen */
  claimed: number[]
}

export const tierOf = (xp: number) => Math.min(TIERS, Math.floor(xp / XP_PER_TIER))
/** Fortschritt zur nächsten Stufe (0–1) */
export const tierProgress = (xp: number) => (tierOf(xp) >= TIERS ? 1 : (xp % XP_PER_TIER) / XP_PER_TIER)

/** Diese Stufe sollte man heute etwa erreicht haben */
export const expectedTier = (s: Season) => Math.min(TIERS, Math.floor((TIERS * (s.dayIndex + 1)) / TARGET_DAYS))

/** Aufholhilfe: mehr als eine Stufe hinter dem Soll → doppelte XP, bis man wieder dran ist */
export const isBehind = (state: SeasonState, s: Season) => tierOf(state.xp) < expectedTier(s) - 1

// ---------- Belohnungen ----------

export type Reward =
  | { kind: 'sticker'; value: string }
  | { kind: 'title'; value: string }
  | { kind: 'theme'; value: string }
  | { kind: 'story'; value: string }
  | { kind: 'freeze' }

export function rewardFor(s: Season, tier: number): Reward {
  const t = s.theme
  switch (tier) {
    case 5:
      return { kind: 'title', value: `${t.title}-Fan` }
    case 8:
    case 18:
    case 25:
      return { kind: 'freeze' }
    case 10:
      return t.story ? { kind: 'story', value: t.story } : { kind: 'title', value: `${t.emoji} Entdecker:in` }
    case 15:
      return { kind: 'theme', value: t.theme }
    case 20:
      return { kind: 'title', value: `${t.ko}-Profi` }
    case 30:
      return { kind: 'title', value: `Season-${s.number}-Legende` }
    default:
      return { kind: 'sticker', value: t.stickers[(tier - 1) % t.stickers.length] }
  }
}

export function rewardLabel(r: Reward): string {
  switch (r.kind) {
    case 'sticker':
      return `Sticker ${r.value}`
    case 'title':
      return `Titel „${r.value}“`
    case 'theme':
      return `Kartendesign „${cardTheme(r.value).name}“`
    case 'story':
      return 'Bonus-Geschichte'
    case 'freeze':
      return 'Pause-Tag 🧊'
  }
}

export const rewardIcon = (r: Reward) =>
  r.kind === 'sticker' ? r.value : r.kind === 'title' ? '🏷️' : r.kind === 'theme' ? '🎨' : r.kind === 'story' ? '📖' : '🧊'
