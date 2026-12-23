/**
 * Adaptive verteilte Wiederholung (vereinfachtes FSRS).
 *
 * Jeder Eintrag hat eine Stabilität (in Tagen: so lange bleibt er etwa im Gedächtnis) und eine Schwierigkeit (1–10).
 * - Richtig: Die Stabilität wächst – je leichter der Eintrag für dich ist, desto stärker.
 * - Schnell und sicher: wächst noch mehr. Nur geraten: wächst kaum.
 * - Falsch: Die Stabilität halbiert sich (höchstens 3 Tage), der Eintrag wird schwerer und ist sofort wieder dran.
 * - Wer früher wiederholt als nötig (z. B. dreimal am selben Tag), bekommt nur einen kleinen Zuwachs – Abstand wirkt, Pauken kaum.
 *
 * Rein und ohne Datenbank, damit es sich testen lässt.
 */

import { localDay } from '../../../shared/util'

/** 0 = falsch, 1 = richtig, aber geraten, 2 = richtig, 3 = richtig und schnell */
export type Grade = 0 | 1 | 2 | 3

export interface SrsCard {
  /** Stabilität in Tagen */
  s: number
  /** Schwierigkeit 1 (leicht) – 10 (schwer) */
  d: number
  /** Ab diesem Tag (JJJJ-MM-TT) wieder dran */
  due?: string
  /** Zuletzt geübt (JJJJ-MM-TT) */
  last?: string
  /** So oft falsch, nachdem er schon einmal richtig war */
  lapses: number
  /** So oft geübt */
  reps: number
}

/** Stabilität nach der allerersten Antwort, je Bewertung */
const INITIAL_STABILITY = [0, 0.5, 1, 2]
const START_DIFFICULTY = 5
/** Längster Abstand zwischen zwei Wiederholungen */
const MAX_INTERVAL = 365
/** Nach einem Fehler höchstens so viele Tage Stabilität – das Wort soll bald wiederkommen */
const LAPSE_CAP = 3

/** Ab dieser Stabilität gilt welcher Lernstand (0–5) – passend zu den früheren Leitner-Fächern 0, 1, 2, 4, 7, 14 Tage */
const LEVEL_STABILITY = [1, 2, 4, 7, 14]
export const LEVEL_DAYS = [0, 1, 2, 4, 7, 14]

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00`)
  d.setDate(d.getDate() + n)
  return localDay(d)
}

/** Ganze Tage von a bis b (b später → positiv) */
export function daysBetween(a: string, b: string): number {
  return Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86_400_000)
}

/** Lernstand 0–5 aus der Stabilität (für die Hangul-Tafel und „sicher“) */
export const levelFor = (s: number) => LEVEL_STABILITY.filter((t) => s >= t).length

/** Karte für einen Eintrag aus der Zeit vor dieser Wiederholung: Stabilität aus dem alten Lernstand */
export const cardFromLevel = (level: number, due?: string, last?: string): SrsCard => ({
  s: LEVEL_DAYS[clamp(Math.round(level), 0, 5)],
  d: START_DIFFICULTY,
  due,
  last,
  lapses: 0,
  reps: level,
})

/** Abstand in Tagen bis zur nächsten Wiederholung */
export const intervalFor = (s: number, grade: Grade) => (grade === 0 ? 0 : clamp(Math.round(s), 1, MAX_INTERVAL))

/** Wie stark ein Eintrag bei richtiger Antwort wächst: leichte Einträge schneller */
const easeFor = (d: number) => 1 + (10 - d) * 0.25

/**
 * Eine Antwort einrechnen. day: heute (ohne Tag – z. B. in Tests – gilt die Wiederholung als pünktlich).
 */
export function review(card: SrsCard | undefined, grade: Grade, day?: string): SrsCard {
  if (!card || card.reps === 0) {
    const s = INITIAL_STABILITY[grade]
    const d = clamp(START_DIFFICULTY + (grade === 0 ? 1.5 : grade === 1 ? 0.5 : grade === 3 ? -1 : 0), 1, 10)
    return { s, d, due: day && addDays(day, intervalFor(s, grade)), last: day, lapses: 0, reps: 1 }
  }
  const d = clamp(card.d + (grade === 0 ? 1.5 : grade === 1 ? 0.6 : grade === 2 ? -0.3 : -0.8), 1, 10)
  let s: number
  if (grade === 0) {
    s = Math.max(0, Math.min(card.s / 2, LAPSE_CAP))
  } else {
    // Wie pünktlich: zu früh wiederholt wächst wenig, überfällig und gewusst zählt voll
    const elapsed = day && card.last ? daysBetween(card.last, day) : card.s
    const timing = card.s > 0 ? clamp(elapsed / card.s, 0.15, 1) : 1
    const ease = easeFor(d) * (grade === 3 ? 1.3 : 1)
    const growth = grade === 1 ? 1 + (ease - 1) * 0.35 * timing : 1 + (ease - 1) * timing
    // Wer nach langer Pause noch weiß, hat mehr behalten als gedacht
    const base = Math.max(card.s, card.s + Math.max(0, elapsed - card.s) * 0.5, grade === 1 ? 0.5 : 1)
    s = Math.min(MAX_INTERVAL, base * growth)
  }
  return {
    s: Math.round(s * 100) / 100,
    d: Math.round(d * 100) / 100,
    due: day && addDays(day, intervalFor(s, grade)),
    last: day ?? card.last,
    lapses: card.lapses + (grade === 0 ? 1 : 0),
    reps: card.reps + 1,
  }
}

/**
 * Bewertung aus Richtigkeit, Antwortzeit und „geraten“.
 * fastMs: bis zu dieser Zeit zählt eine richtige Antwort als schnell.
 */
export function gradeFor(correct: boolean, ms: number, fastMs: number, guessed = false): Grade {
  if (!correct) return 0
  if (guessed) return 1
  return ms > 0 && ms <= fastMs ? 3 : 2
}
