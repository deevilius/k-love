/** Fortschritt: Lernstände, Wiederholung, Herzen, Freischaltung und Fehlerheft. */

import { localDay } from '../../../shared/util'
import { addDays, cardFromLevel, LEVEL_DAYS, levelFor, review, type Grade, type SrsCard } from './srs'
import type { GameState } from './gamify'
import { LETTERS } from './letters'
import { LESSONS, isSpecial, CORE_LESSONS, SPECIAL_LESSONS, lessonGroup, ROUND_SIZE, PASS_SCORE, KNOWN_LEVEL, MAX_LEVEL, type Lesson } from './lessons'

// ---------- Fortschritt ----------

export interface Mistake {
  /** Eintrag (wie in items) */
  id: string
  /** Was man geantwortet hat */
  given: string
  /** Wann (JJJJ-MM-TT) */
  day: string
}

export interface HangulProgress {
  /** Zeichen/Silbe/Wort → Lernstand 0–5 (abgeleitet aus der Stabilität in srs) */
  items: Record<string, number>
  /** Bestes Rundenergebnis je Stufe */
  best: Record<string, number>
  /** Tage (JJJJ-MM-TT), an denen geübt wurde – die letzten 60 */
  days: string[]
  /** „Ich kann schon etwas“: alle Stufen frei */
  unlockAll?: boolean
  /** Gesammelte Herzen: +1 je richtige Antwort, Bonus für perfekte Runden */
  points?: number
  /** Herzen am heutigen Tag (für das Tagesziel) */
  today?: { day: string; points: number }
  /** Alte Leitner-Wiederholung: Eintrag → Tag, ab dem er wieder dran ist (nur noch für Einträge ohne srs) */
  due?: Record<string, string>
  /** Adaptive Wiederholung je Eintrag */
  srs?: Record<string, SrsCard>
  /** Fehlerheft: falsche Antworten, die noch nicht an einem späteren Tag richtig waren */
  mistakes?: Mistake[]
  /** Trefferquote (0–1) der letzten Runden – für die Schwierigkeit */
  recent?: number[]
  /** XP, Quests, Abzeichen, Season … (gamify.ts) */
  game?: GameState
}

export const emptyProgress = (): HangulProgress => ({ items: {}, best: {}, days: [], points: 0 })

/**
 * Lernstände von vor den Herzen bekommen ihre Herzen nachträglich: die Bestwerte aller Runden
 * plus der Lernstand jedes Zeichens. So startet niemand, der schon geübt hat, bei null.
 */
const pointsFromHistory = (p: Partial<HangulProgress>) =>
  Object.values(p.best ?? {}).reduce((a, b) => a + b, 0) + Object.values(p.items ?? {}).reduce((a, b) => a + b, 0)

export function normalizeProgress(p: Partial<HangulProgress> | undefined): HangulProgress {
  return {
    items: p?.items ?? {},
    best: p?.best ?? {},
    days: p?.days ?? [],
    unlockAll: p?.unlockAll,
    points: p?.points ?? pointsFromHistory(p ?? {}),
    today: p?.today,
    due: p?.due,
    srs: p?.srs,
    mistakes: p?.mistakes,
    recent: p?.recent,
    game: p?.game,
  }
}

// ---------- Verteilte Wiederholung (adaptiv, srs.ts) ----------

/** Abstand bis zur nächsten Wiederholung je Lernstand – nur noch für Einträge aus der Zeit vor der adaptiven Wiederholung */
export const INTERVALS = LEVEL_DAYS

/**
 * Ab wann ein Eintrag wieder dran ist. Einträge von vor der Wiederholungs-Funktion haben kein Datum:
 * Sie zählen ab dem letzten Übungstag – so wird nichts vergessen und nicht alles auf einmal fällig.
 */
export function dueDay(p: HangulProgress, itemId: string): string | undefined {
  const level = p.items[itemId]
  if (level === undefined) return undefined
  const card = p.srs?.[itemId]
  if (card?.due) return card.due
  const stored = p.due?.[itemId]
  if (stored) return stored
  const last = p.days[p.days.length - 1]
  return last ? addDays(last, INTERVALS[Math.min(level, MAX_LEVEL)]) : ''
}

export const isDue = (p: HangulProgress, itemId: string, today: string) => {
  const d = dueDay(p, itemId)
  return d !== undefined && d <= today
}

/** Die Wiederholungs-Karte eines Eintrags – alte Einträge bekommen eine aus ihrem Lernstand */
export function cardOf(p: HangulProgress, itemId: string): SrsCard | undefined {
  const card = p.srs?.[itemId]
  if (card) return card
  const level = p.items[itemId]
  if (level === undefined) return undefined
  return cardFromLevel(level, dueDay(p, itemId) || undefined, p.days[p.days.length - 1])
}

/** So viele Herzen am Tag sind das Tagesziel (etwa zwei Runden) */
export const DAILY_GOAL = 15
/** Bonus für eine Runde ohne Fehler */
export const PERFECT_BONUS = 5

export const todayPoints = (p: HangulProgress, day: string) => (p.today?.day === day ? p.today.points : 0)

function addPoints(p: HangulProgress, n: number, day: string): HangulProgress {
  if (!n) return p
  return { ...p, points: (p.points ?? 0) + n, today: { day, points: todayPoints(p, day) + n } }
}

export interface Rank {
  min: number
  name: string
  ko: string
  emoji: string
}

/** Ränge nach gesammelten Herzen – vom Neuling bis zum Hallyu-Star */
export const RANKS: Rank[] = [
  { min: 0, name: 'Neuling', ko: '새싹', emoji: '🌱' },
  { min: 30, name: 'Fan', ko: '팬', emoji: '💌' },
  { min: 100, name: 'Trainee', ko: '연습생', emoji: '🎤' },
  { min: 250, name: 'Rookie', ko: '신인', emoji: '⭐' },
  { min: 500, name: 'Idol', ko: '아이돌', emoji: '💖' },
  { min: 1000, name: 'Hallyu-Star', ko: '한류 스타', emoji: '👑' },
]

export function rankFor(points: number): { rank: Rank; next?: Rank; progress: number } {
  let i = 0
  while (i + 1 < RANKS.length && points >= RANKS[i + 1].min) i++
  const rank = RANKS[i]
  const next = RANKS[i + 1]
  return { rank, next, progress: next ? (points - rank.min) / (next.min - rank.min) : 1 }
}

export function isUnlocked(lesson: Lesson, p: HangulProgress): boolean {
  if (p.unlockAll) return true
  const i = LESSONS.indexOf(lesson)
  const req = lesson.requires ?? LESSONS[i - 1]?.id
  if (req && (p.best[req] ?? 0) < PASS_SCORE) return false
  return !behindHangulGate(lesson) || hangulGateOpen(p)
}

// ---------- Hangul-Tor: erst die Schrift, dann Wörter und Sätze ----------

/** Die Grundzeichen, die sitzen sollen, bevor es mit Wörtern und Sätzen losgeht */
export const HANGUL_BASE: string[] = ['vokale1', 'konsonanten1', 'konsonanten2', 'vokale2'].flatMap((id) => {
  const l = LESSONS.find((x) => x.id === id)
  return l?.kind === 'letters' ? [...l.letters] : []
})
/** Ab diesem Lernstand gilt ein Zeichen fürs Tor als sicher … */
export const SURE_LEVEL = 2
/** … und wenn es mindestens so oft geübt wurde (ein schneller Zufallstreffer reicht nicht) */
export const SURE_REPS = 3

/** Sitzt dieses Zeichen? Lernstand 3 (mehrere Tage gehalten) zählt immer, Lernstand 2 erst nach mehreren Antworten */
export function isSure(p: HangulProgress, ch: string): boolean {
  const level = p.items[ch] ?? 0
  if (level > SURE_LEVEL) return true
  return level === SURE_LEVEL && (cardOf(p, ch)?.reps ?? 0) >= SURE_REPS
}
/** So viel der Grundzeichen müssen sicher sein */
export const HANGUL_READY_SHARE = 0.8

/** Wörter, Sätze, Hören: alles außer den reinen Schrift-Stufen, dazu die ersten Drama-Wörter */
export const behindHangulGate = (l: Lesson) => lessonGroup(l) !== 'read' || l.kind === 'words'

/** Grundzeichen, die noch nicht sicher sitzen */
export const hangulGap = (p: HangulProgress) => HANGUL_BASE.filter((ch) => !isSure(p, ch))

/** So viele Grundzeichen müssen sicher sein */
export const HANGUL_READY_COUNT = Math.ceil(HANGUL_BASE.length * HANGUL_READY_SHARE)

export const hangulReady = (p: HangulProgress) => HANGUL_BASE.length - hangulGap(p).length >= HANGUL_READY_COUNT

/**
 * Das Tor ist offen, wenn die Schrift sitzt – oder man schon dahinter geübt hat
 * (Bestandsschutz: wer früher weiter war, verliert keine freigeschaltete Stufe).
 */
export const hangulGateOpen = (p: HangulProgress) => !!p.unlockAll || hangulReady(p) || LESSONS.some((l) => behindHangulGate(l) && p.best[l.id] !== undefined)

/** Wartet diese Stufe nur noch auf das Hangul-Tor (die vorige Stufe ist geschafft)? */
export function waitsForHangul(lesson: Lesson, p: HangulProgress): boolean {
  if (!behindHangulGate(lesson) || hangulGateOpen(p)) return false
  const i = LESSONS.indexOf(lesson)
  const req = lesson.requires ?? LESSONS[i - 1]?.id
  return !req || (p.best[req] ?? 0) >= PASS_SCORE
}

/**
 * Die nächste freie, noch nicht bestandene Stufe.
 * Mit `after`: nur Stufen danach, und falls alle bestanden sind, die direkt folgende freie.
 */
export function nextOpenLesson(p: HangulProgress, after?: Lesson): Lesson | undefined {
  // Im Lernweg nur die normalen Stufen; nach einer Special-Stufe geht es im Special weiter
  const track = after && isSpecial(after) ? SPECIAL_LESSONS : CORE_LESSONS
  const rest = after ? track.slice(track.indexOf(after) + 1) : track
  const open = rest.filter((l) => isUnlocked(l, p))
  return open.find((l) => (p.best[l.id] ?? 0) < PASS_SCORE) ?? (after ? open[0] : undefined)
}

/**
 * day: für Herzen, Tagesziel und nächste Wiederholung.
 * points: Herzen für eine richtige Antwort (Selbst-Zusammensetzen zählt mehr als Auswählen).
 * grade: wie sicher (srs.ts) – ohne Angabe 2 (richtig) bzw. 0 (falsch).
 * Eine richtige Antwort an einem späteren Tag streicht den Eintrag aus dem Fehlerheft.
 */
export function recordAnswer(p: HangulProgress, itemId: string, correct: boolean, day?: string, points = 1, grade?: Grade): HangulProgress {
  const g: Grade = correct ? (grade && grade > 0 ? grade : 2) : 0
  const card = review(cardOf(p, itemId), g, day)
  const next: HangulProgress = { ...p, items: { ...p.items, [itemId]: levelFor(card.s) }, srs: { ...p.srs, [itemId]: card } }
  if (!day) return next
  if (correct && p.mistakes?.some((m) => m.id === itemId && m.day < day)) next.mistakes = p.mistakes.filter((m) => m.id !== itemId)
  return correct ? addPoints(next, points, day) : next
}

/** Steht der Eintrag im Fehlerheft und wurde an einem früheren Tag falsch beantwortet? */
export const isOldMistake = (p: HangulProgress, itemId: string, day: string) => !!p.mistakes?.some((m) => m.id === itemId && m.day < day)

/** Höchstens so viele Einträge im Fehlerheft */
export const MAX_MISTAKES = 200

/** Falsche Antwort ins Fehlerheft – je Eintrag nur die neueste */
export function recordMistake(p: HangulProgress, id: string, given: string, day: string): HangulProgress {
  const rest = (p.mistakes ?? []).filter((m) => m.id !== id)
  return { ...p, mistakes: [...rest, { id, given, day }].slice(-MAX_MISTAKES) }
}

/** Eine beantwortete Frage speichern: Lernstand, Wiederholung und bei einem Fehler das Fehlerheft */
export function saveAnswer(p: HangulProgress, a: { itemId: string; ok: boolean; given?: string; points?: number; grade?: Grade }, day: string): HangulProgress {
  const next = recordAnswer(p, a.itemId, a.ok, day, a.points, a.grade)
  return a.ok ? next : recordMistake(next, a.itemId, a.given ?? '', day)
}

const markDay = (days: string[], day: string) => (days.includes(day) ? days : [...days, day].sort().slice(-60))
/** Trefferquote einer Runde merken (die letzten sechs) */
const markAccuracy = (p: HangulProgress, score: number, total: number) => (total > 0 ? [...(p.recent ?? []), Math.round((score / total) * 100) / 100].slice(-6) : p.recent)

export function finishRound(p: HangulProgress, lessonId: string, score: number, day: string, total = ROUND_SIZE): HangulProgress {
  const next = {
    ...p,
    best: { ...p.best, [lessonId]: Math.max(p.best[lessonId] ?? 0, score) },
    days: markDay(p.days, day),
    recent: markAccuracy(p, score, total),
  }
  return addPoints(next, score === total ? PERFECT_BONUS : 0, day)
}

/** Ende einer Mix-Runde: zählt als Übungstag, ändert aber keine Stufe */
export function finishPractice(p: HangulProgress, score: number, total: number, day: string): HangulProgress {
  return addPoints({ ...p, days: markDay(p.days, day), recent: markAccuracy(p, score, total) }, total > 0 && score === total ? PERFECT_BONUS : 0, day)
}

/** Nur den Übungstag merken (Spiele, Geschichten) */
export const markPracticed = (p: HangulProgress, day: string): HangulProgress => ({ ...p, days: markDay(p.days, day) })

export type Difficulty = 'easy' | 'normal' | 'hard'

/**
 * Wünschenswerte Schwierigkeit: Am meisten lernt man bei etwa 85 % Treffern.
 * Erst über 95 % in drei Runden werden sie schwerer (mehr Antworten, mehr selbst bauen), unter 80 % leichter.
 */
export function difficultyFor(p: HangulProgress): Difficulty {
  const r = (p.recent ?? []).slice(-3)
  if (r.length < 2) return 'normal'
  const avg = r.reduce((a, b) => a + b, 0) / r.length
  // Schwerer erst, wenn es über drei Runden wirklich sitzt; leichter schon bei den ersten Wacklern
  if (avg < 0.8) return 'easy'
  return r.length >= 3 && avg > 0.95 ? 'hard' : 'normal'
}

/** Tage in Folge geübt – zählt bis heute oder gestern (heute darf noch kommen) */
export function streak(days: string[], today: string): number {
  const set = new Set(days)
  const d = new Date(`${today}T12:00:00`)
  if (!set.has(today)) d.setDate(d.getDate() - 1)
  let n = 0
  while (set.has(localDay(d))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

export const knownLetters = (p: HangulProgress) => LETTERS.filter((l) => (p.items[l.ch] ?? 0) >= KNOWN_LEVEL).length
