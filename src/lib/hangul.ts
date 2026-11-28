/**
 * Hangul-Trainer: Zeichen, Lernstufen, Fragen und Fortschritt.
 * Alles hier ist rein (ohne Datenbank), damit es sich testen lässt.
 */

import { localDay } from './util'
import { normalizeSpoken } from './clip'
import { DRAMA_SENTENCES, DRAMA_WORDS, FEELING_WORDS, FOOD_WORDS, NUMBER_WORDS, POLITE_WORDS, emojiFor, type Sentence, type Word } from './koreanContent'

// ---------- Silbenblöcke zerlegen und zusammensetzen (Unicode-Arithmetik) ----------

const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const VOWELS = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
const FINALS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']

/** Revidierte Romanisierung, Anlaut / Vokal / Auslaut (einzeln gesprochene Silbe) */
const ROM_INITIAL = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h']
const ROM_VOWEL = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i']
const ROM_FINAL = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't']

const BASE = 0xac00

export function compose(initial: string, vowel: string, final = ''): string {
  const l = INITIALS.indexOf(initial)
  const v = VOWELS.indexOf(vowel)
  const t = FINALS.indexOf(final)
  if (l < 0 || v < 0 || t < 0) throw new Error(`Kein gültiger Silbenblock: ${initial}${vowel}${final}`)
  return String.fromCharCode(BASE + (l * 21 + v) * 28 + t)
}

export function decompose(syllable: string): { initial: string; vowel: string; final: string } | null {
  const code = syllable.charCodeAt(0) - BASE
  if (syllable.length !== 1 || code < 0 || code > 11171) return null
  return { initial: INITIALS[Math.floor(code / 588)], vowel: VOWELS[Math.floor((code % 588) / 28)], final: FINALS[code % 28] }
}

/** Romanisierung einer einzeln gesprochenen Silbe, z. B. 간 → gan, 응 → eung */
export function romanizeSyllable(syllable: string): string {
  const p = decompose(syllable)
  if (!p) return syllable
  return ROM_INITIAL[INITIALS.indexOf(p.initial)] + ROM_VOWEL[VOWELS.indexOf(p.vowel)] + ROM_FINAL[FINALS.indexOf(p.final)]
}

export const hasHangul = (s: string | undefined) => !!s && /[가-힣]/.test(s)

// ---------- Die Zeichen ----------

export interface Letter {
  ch: string
  /** Romanisierung, wie sie in den Antworten steht */
  rom: string
  /** Wird für die Aussprache vorgelesen (ein einzelnes Zeichen liest die Sprachausgabe als Namen) */
  say: string
  hint: string
  kind: 'vowel' | 'consonant'
}

const L = (ch: string, rom: string, say: string, hint: string, kind: Letter['kind']): Letter => ({ ch, rom, say, hint, kind })

export const LETTERS: Letter[] = [
  // Grundvokale
  L('ㅏ', 'a', '아', 'a wie in „Mama“ – der Strich zeigt nach rechts', 'vowel'),
  L('ㅓ', 'eo', '어', 'offenes o wie in „Post“ – der Strich zeigt nach links', 'vowel'),
  L('ㅗ', 'o', '오', 'geschlossenes o wie in „Ofen“ – der Strich zeigt nach oben', 'vowel'),
  L('ㅜ', 'u', '우', 'u wie in „Hut“ – der Strich zeigt nach unten', 'vowel'),
  L('ㅡ', 'eu', '으', 'ein u mit breit gezogenen Lippen, wie beim Lächeln', 'vowel'),
  L('ㅣ', 'i', '이', 'i wie in „Bibel“ – ein aufrechter Strich', 'vowel'),
  // Erste Konsonanten
  L('ㄱ', 'g / k', '가', 'zwischen g und k – sieht aus wie ein Haken', 'consonant'),
  L('ㄴ', 'n', '나', 'n wie in „Nase“ – die Zunge liegt hinter den Zähnen', 'consonant'),
  L('ㄷ', 'd / t', '다', 'zwischen d und t – ㄴ mit einem Dach', 'consonant'),
  L('ㄹ', 'r / l', '라', 'zwischen r und l – am Silbenende ein l', 'consonant'),
  L('ㅁ', 'm', '마', 'm – ein Viereck wie ein geschlossener Mund', 'consonant'),
  L('ㅂ', 'b / p', '바', 'zwischen b und p – sieht aus wie ein kleiner Eimer', 'consonant'),
  L('ㅅ', 's', '사', 's – wie ein Zelt; vor ㅣ eher „sch“', 'consonant'),
  L('ㅇ', 'stumm / ng', '아', 'am Silbenanfang stumm, am Ende „ng“ wie in „lang“', 'consonant'),
  // Behauchte Konsonanten
  L('ㅈ', 'j', '자', 'ein weiches „dsch“ wie in „Dschungel“', 'consonant'),
  L('ㅊ', 'ch', '차', 'ㅈ mit Strich obendrauf – ein behauchtes „tsch“', 'consonant'),
  L('ㅋ', 'k', '카', 'ㄱ mit Extrastrich – ein k mit Hauch', 'consonant'),
  L('ㅌ', 't', '타', 'ㄷ mit Extrastrich – ein t mit Hauch', 'consonant'),
  L('ㅍ', 'p', '파', 'ein p mit Hauch', 'consonant'),
  L('ㅎ', 'h', '하', 'h wie in „Haus“ – ein Männchen mit Hut', 'consonant'),
  // Vokale mit j
  L('ㅑ', 'ya', '야', 'ㅏ mit zweitem Strich – ein j davor: „ja“', 'vowel'),
  L('ㅕ', 'yeo', '여', 'ㅓ mit zweitem Strich – „jo“ mit offenem o', 'vowel'),
  L('ㅛ', 'yo', '요', 'ㅗ mit zweitem Strich – „jo“', 'vowel'),
  L('ㅠ', 'yu', '유', 'ㅜ mit zweitem Strich – „ju“', 'vowel'),
  L('ㅐ', 'ae', '애', 'ä wie in „Bär“', 'vowel'),
  L('ㅔ', 'e', '에', 'e wie in „Bett“ – klingt heute fast wie ㅐ', 'vowel'),
  // Doppelkonsonanten
  L('ㄲ', 'kk', '까', 'doppeltes ㄱ – ein hartes, angespanntes k ohne Hauch', 'consonant'),
  L('ㄸ', 'tt', '따', 'doppeltes ㄷ – ein hartes, angespanntes t ohne Hauch', 'consonant'),
  L('ㅃ', 'pp', '빠', 'doppeltes ㅂ – ein hartes, angespanntes p ohne Hauch (wie in 오빠)', 'consonant'),
  L('ㅆ', 'ss', '싸', 'doppeltes ㅅ – ein scharfes, gespanntes s', 'consonant'),
  L('ㅉ', 'jj', '짜', 'doppeltes ㅈ – ein hartes „tz“ (wie in 진짜)', 'consonant'),
  // Zusammengesetzte Vokale
  L('ㅒ', 'yae', '얘', 'ㅐ mit zweitem Strich – „jä“', 'vowel'),
  L('ㅖ', 'ye', '예', 'ㅔ mit zweitem Strich – „je“', 'vowel'),
  L('ㅘ', 'wa', '와', 'ㅗ + ㅏ – „wa“', 'vowel'),
  L('ㅙ', 'wae', '왜', 'ㅗ + ㅐ – „wä“ (왜? = warum?)', 'vowel'),
  L('ㅚ', 'oe', '외', 'ㅗ + ㅣ – klingt heute wie „we“', 'vowel'),
  L('ㅝ', 'wo', '워', 'ㅜ + ㅓ – „wo“ mit offenem o', 'vowel'),
  L('ㅞ', 'we', '웨', 'ㅜ + ㅔ – „we“', 'vowel'),
  L('ㅟ', 'wi', '위', 'ㅜ + ㅣ – „wi“', 'vowel'),
  L('ㅢ', 'ui', '의', 'ㅡ + ㅣ – beide schnell hintereinander', 'vowel'),
]

export const letter = (ch: string) => LETTERS.find((l) => l.ch === ch)

// ---------- Wörter und Titel ----------

export { DRAMA_SENTENCES, DRAMA_WORDS, FEELING_WORDS, FOOD_WORDS, NUMBER_WORDS, POLITE_WORDS, emojiFor, type Sentence, type Word } from './koreanContent'

export interface TitleCard {
  ko: string
  title: string
}

/** Bekannte Dramen – für die Titel-Stufe, wenn die eigene Bibliothek zu wenige koreanische Titel hat */
export const FAMOUS_TITLES: TitleCard[] = [
  { ko: '사랑의 불시착', title: 'Crash Landing on You' },
  { ko: '눈물의 여왕', title: 'Queen of Tears' },
  { ko: '도깨비', title: 'Goblin' },
  { ko: '이상한 변호사 우영우', title: 'Extraordinary Attorney Woo' },
  { ko: '이태원 클라쓰', title: 'Itaewon Class' },
  { ko: '사이코지만 괜찮아', title: "It's Okay to Not Be Okay" },
  { ko: '갯마을 차차차', title: 'Hometown Cha-Cha-Cha' },
  { ko: '태양의 후예', title: 'Descendants of the Sun' },
  { ko: '사내맞선', title: 'Business Proposal' },
  { ko: '선재 업고 튀어', title: 'Lovely Runner' },
  { ko: '응답하라 1988', title: 'Reply 1988' },
  { ko: '슬기로운 의사생활', title: 'Hospital Playlist' },
  { ko: '꽃보다 남자', title: 'Boys Over Flowers' },
  { ko: '김비서가 왜 그럴까', title: "What's Wrong with Secretary Kim" },
  { ko: '별에서 온 그대', title: 'My Love from the Star' },
  { ko: '호텔 델루나', title: 'Hotel Del Luna' },
  { ko: '스물다섯 스물하나', title: 'Twenty-Five Twenty-One' },
  { ko: '나의 아저씨', title: 'My Mister' },
  { ko: '동백꽃 필 무렵', title: 'When the Camellia Blooms' },
  { ko: '오징어 게임', title: 'Squid Game' },
]

const normTitle = (s: string) => s.toLowerCase().replace(/[^a-z0-9가-힣]/g, '')

/** Titel aus der Bibliothek (mit koreanischem Originaltitel) und bekannte Dramen, die dort fehlen */
export function titleCards(library: { title: string; originalTitle?: string }[]): { own: TitleCard[]; famous: TitleCard[] } {
  const own: TitleCard[] = []
  for (const d of library) {
    if (!hasHangul(d.originalTitle) || !d.title.trim()) continue
    const card = { ko: d.originalTitle!.trim(), title: d.title.trim() }
    if (!own.some((o) => o.ko === card.ko || o.title === card.title)) own.push(card)
  }
  const seen = new Set(own.flatMap((c) => [normTitle(c.ko), normTitle(c.title)]))
  return { own, famous: FAMOUS_TITLES.filter((f) => !seen.has(normTitle(f.ko)) && !seen.has(normTitle(f.title))) }
}

// ---------- Lernstufen ----------

export type Lesson =
  | { id: string; title: string; kind: 'letters'; letters: string; requires?: string }
  | { id: string; title: string; kind: 'syllables'; initials: string; vowels: string; finals: string[]; requires?: string }
  | { id: string; title: string; kind: 'words' | 'titles'; requires?: string }
  /** Bedeutung: koreanisches Wort ↔ deutsche Übersetzung */
  | { id: string; title: string; kind: 'meaning'; words: Word[]; requires?: string }
  /** Baukasten: Zeichen zu Silbenblöcken zusammensetzen und zerlegen */
  | { id: string; title: string; kind: 'build'; initials: string; vowels: string; finals: string[]; requires?: string }
  /** Silben antippen: Wörter selbst zusammensetzen */
  | { id: string; title: string; kind: 'spell'; words: Word[]; requires?: string }
  /** Sätze bauen: Wort-Kacheln in die richtige Reihenfolge bringen (distractors: zusätzliche falsche Kacheln) */
  | { id: string; title: string; kind: 'sentences'; sentences: Sentence[]; distractors: number; requires?: string }

const BASIC_CONSONANTS = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'

export const LESSONS: Lesson[] = [
  { id: 'vokale1', title: 'Grundvokale', kind: 'letters', letters: 'ㅏㅓㅗㅜㅡㅣ' },
  { id: 'konsonanten1', title: 'Erste Konsonanten', kind: 'letters', letters: 'ㄱㄴㄷㄹㅁㅂㅅㅇ' },
  { id: 'silben1', title: 'Erste Silben', kind: 'syllables', initials: 'ㄱㄴㄷㄹㅁㅂㅅㅇ', vowels: 'ㅏㅓㅗㅜㅡㅣ', finals: [''] },
  { id: 'konsonanten2', title: 'Behauchte Konsonanten', kind: 'letters', letters: 'ㅈㅊㅋㅌㅍㅎ' },
  { id: 'vokale2', title: 'Vokale mit j', kind: 'letters', letters: 'ㅑㅕㅛㅠㅐㅔ' },
  { id: 'batchim', title: 'Schlusskonsonanten', kind: 'syllables', initials: BASIC_CONSONANTS, vowels: 'ㅏㅓㅗㅜㅡㅣㅑㅕㅛㅠㅐㅔ', finals: [...'ㄱㄴㄹㅁㅂㅇ'] },
  { id: 'woerter', title: 'Drama-Wörter', kind: 'words', requires: 'batchim' },
  { id: 'titel', title: 'Drama-Titel', kind: 'titles', requires: 'batchim' },
  { id: 'doppelt', title: 'Doppelkonsonanten', kind: 'letters', letters: 'ㄲㄸㅃㅆㅉ', requires: 'batchim' },
  { id: 'vokale3', title: 'Zusammengesetzte Vokale', kind: 'letters', letters: 'ㅒㅖㅘㅙㅚㅝㅞㅟㅢ', requires: 'doppelt' },
  // Neue Stufen nur hinten anhängen: Freischaltung und Bestwerte hängen an den IDs, so bleibt jeder Lernstand gültig
  { id: 'bauen', title: 'Silben-Baukasten', kind: 'build', initials: 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅎ', vowels: 'ㅏㅓㅗㅜㅡㅣㅑㅕㅛㅠ', finals: ['', ...'ㄱㄴㄹㅁㅂㅇ'], requires: 'batchim' },
  { id: 'bedeutung', title: 'Was heißt das?', kind: 'meaning', words: DRAMA_WORDS, requires: 'woerter' },
  { id: 'hoeflich', title: 'Höflich & Alltag', kind: 'meaning', words: POLITE_WORDS, requires: 'bedeutung' },
  { id: 'essen', title: 'Essen & Trinken', kind: 'meaning', words: FOOD_WORDS, requires: 'bedeutung' },
  { id: 'gefuehle', title: 'Gefühle', kind: 'meaning', words: FEELING_WORDS, requires: 'bedeutung' },
  { id: 'zahlen', title: 'Zählen 1–10', kind: 'meaning', words: NUMBER_WORDS, requires: 'bedeutung' },
  { id: 'antippen', title: 'Wörter schreiben', kind: 'spell', words: DRAMA_WORDS, requires: 'woerter' },
  { id: 'saetze1', title: 'Erste Drama-Sätze', kind: 'sentences', sentences: DRAMA_SENTENCES.filter((s) => s.tokens.length <= 3), distractors: 0, requires: 'bedeutung' },
  { id: 'saetze2', title: 'Längere Sätze', kind: 'sentences', sentences: DRAMA_SENTENCES.filter((s) => s.tokens.length >= 4), distractors: 1, requires: 'saetze1' },
]

/** Stufen zum Lesen (Zeichen, Silben, Titel), zum Verstehen (Wörter) und für ganze Drama-Sätze */
export const lessonGroup = (l: Lesson): 'read' | 'understand' | 'drama' =>
  l.kind === 'sentences' ? 'drama' : l.kind === 'meaning' || l.kind === 'spell' ? 'understand' : 'read'

export const ROUND_SIZE = 10
/** So viele richtige Antworten in einer Runde schalten die nächste Stufe frei */
export const PASS_SCORE = 8
/** Ab dieser Stufe gilt ein Zeichen als „sicher“ */
export const KNOWN_LEVEL = 3
const MAX_LEVEL = 5

// ---------- Fortschritt ----------

export interface HangulProgress {
  /** Zeichen/Silbe/Wort → Lernstand 0–5 (richtig +1, falsch → 0) */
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
  /** Verteilte Wiederholung: Eintrag → Tag (JJJJ-MM-TT), ab dem er wieder dran ist */
  due?: Record<string, string>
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
  }
}

// ---------- Verteilte Wiederholung (Leitner) ----------

/** Abstand bis zur nächsten Wiederholung in Tagen, je Lernstand 0–5 */
export const INTERVALS = [0, 1, 2, 4, 7, 14]

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00`)
  d.setDate(d.getDate() + n)
  return localDay(d)
}

/**
 * Ab wann ein Eintrag wieder dran ist. Einträge von vor der Wiederholungs-Funktion haben kein Datum:
 * Sie zählen ab dem letzten Übungstag – so wird nichts vergessen und nicht alles auf einmal fällig.
 */
export function dueDay(p: HangulProgress, itemId: string): string | undefined {
  const level = p.items[itemId]
  if (level === undefined) return undefined
  const stored = p.due?.[itemId]
  if (stored) return stored
  const last = p.days[p.days.length - 1]
  return last ? addDays(last, INTERVALS[Math.min(level, MAX_LEVEL)]) : ''
}

export const isDue = (p: HangulProgress, itemId: string, today: string) => {
  const d = dueDay(p, itemId)
  return d !== undefined && d <= today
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
  return !req || (p.best[req] ?? 0) >= PASS_SCORE
}

/**
 * day: für Herzen, Tagesziel und nächste Wiederholung (ohne Tag nur der Lernstand).
 * points: Herzen für eine richtige Antwort (Selbst-Zusammensetzen zählt mehr als Auswählen).
 */
export function recordAnswer(p: HangulProgress, itemId: string, correct: boolean, day?: string, points = 1): HangulProgress {
  const level = correct ? Math.min(MAX_LEVEL, (p.items[itemId] ?? 0) + 1) : 0
  const next = { ...p, items: { ...p.items, [itemId]: level } }
  if (!day) return next
  next.due = { ...p.due, [itemId]: addDays(day, INTERVALS[level]) }
  return correct ? addPoints(next, points, day) : next
}

const markDay = (days: string[], day: string) => (days.includes(day) ? days : [...days, day].sort().slice(-60))

export function finishRound(p: HangulProgress, lessonId: string, score: number, day: string): HangulProgress {
  const next = { ...p, best: { ...p.best, [lessonId]: Math.max(p.best[lessonId] ?? 0, score) }, days: markDay(p.days, day) }
  return addPoints(next, score === ROUND_SIZE ? PERFECT_BONUS : 0, day)
}

/** Ende einer Mix-Runde: zählt als Übungstag, ändert aber keine Stufe */
export function finishPractice(p: HangulProgress, score: number, total: number, day: string): HangulProgress {
  return addPoints({ ...p, days: markDay(p.days, day) }, total > 0 && score === total ? PERFECT_BONUS : 0, day)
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

// ---------- Fragen ----------

interface QuestionBase {
  /** Schlüssel für den Lernstand */
  itemId: string
  /** Wird vorgelesen */
  say?: string
  /** Nach der Antwort: Erklärung */
  explain?: string
  /** Aufgabe über der Frage, z. B. „Wie klingt dieses Zeichen?“ */
  caption: string
}

/** Auswählen aus vier Antworten */
export interface ChoiceQuestion extends QuestionBase {
  type: 'choice'
  prompt: string
  /** 'ko': Hangul groß zeigen, 'latin': Umschrift/Titel */
  promptLang: 'ko' | 'latin'
  options: string[]
  optionLang: 'ko' | 'latin'
  answer: string
}

/** Silben antippen: ein Wort aus Kacheln zusammensetzen */
export interface TilesQuestion extends QuestionBase {
  type: 'tiles'
  /** Deutsche Bedeutung */
  prompt: string
  emoji?: string
  /** Das fertige Wort */
  word: string
  /** Richtige Kachelfolge: Silben, bei einsilbigen Wörtern die Zeichen */
  answer: string[]
  /** Alle Kacheln gemischt, mit Ablenkern */
  tiles: string[]
}

/** Paare finden: Koreanisch ↔ Deutsch zuordnen; jedes Wort wird einzeln gewertet */
export interface PairsQuestion extends QuestionBase {
  type: 'pairs'
  pairs: { itemId: string; ko: string; de: string; emoji?: string }[]
}

/** Sätze bauen: Wort-Kacheln in die richtige Reihenfolge bringen */
export interface OrderQuestion extends QuestionBase {
  type: 'order'
  /** Deutscher Satz */
  prompt: string
  sentence: string
  answer: string[]
  tiles: string[]
  /** Jedes Wort mit Bedeutung – für die Auflösung */
  gloss: { ko: string; de: string }[]
}

export type Question = ChoiceQuestion | TilesQuestion | PairsQuestion | OrderQuestion

/** Lösung als Text, z. B. für „Richtig wäre: …“ */
export const answerText = (q: Question): string =>
  q.type === 'choice' ? q.answer : q.type === 'tiles' ? q.word : q.type === 'order' ? q.sentence : ''

/** Herzen für eine richtige Antwort: Selbst-Zusammensetzen ist schwerer als Auswählen */
export const pointsFor = (q: Question) => (q.type === 'tiles' || q.type === 'order' ? 2 : 1)

export type Rng = () => number

const shuffle = <T>(list: T[], rng: Rng): T[] => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Antwort + bis zu drei verschiedene Ablenker, gemischt */
function options(answer: string, pool: string[], rng: Rng, n = 4): string[] {
  const others = shuffle([...new Set(pool.filter((x) => x !== answer))], rng).slice(0, n - 1)
  return shuffle([answer, ...others], rng)
}

/**
 * Zieht Einträge, schwache (niedriger Lernstand) öfter, nie zweimal direkt hintereinander.
 * unique: jeden Eintrag höchstens einmal, solange der Vorrat reicht (für große Listen wie Wörter).
 */
function pickWeighted<T>(items: T[], idOf: (t: T) => string, p: HangulProgress, count: number, rng: Rng, unique = false): T[] {
  const out: T[] = []
  for (let k = 0; k < count && items.length; k++) {
    const prev = out.length ? idOf(out[out.length - 1]) : undefined
    const used = new Set(out.map(idOf))
    let pool = items.length > 1 ? items.filter((t) => idOf(t) !== prev) : items
    if (unique && pool.some((t) => !used.has(idOf(t)))) pool = pool.filter((t) => !used.has(idOf(t)))
    const weights = pool.map((t) => MAX_LEVEL + 1 - Math.min(MAX_LEVEL, p.items[idOf(t)] ?? 0))
    let r = rng() * weights.reduce((a, b) => a + b, 0)
    let i = 0
    while (i < pool.length - 1 && (r -= weights[i]) >= 0) i++
    out.push(pool[i])
  }
  return out
}

/** Zeichen aller Buchstaben-Stufen vor dieser */
function earlierLetters(lesson: Lesson): Letter[] {
  const i = LESSONS.indexOf(lesson)
  const chars = LESSONS.slice(0, i).flatMap((l) => (l.kind === 'letters' ? [...l.letters] : []))
  return chars.map((c) => letter(c)!)
}

function letterQuestion(l: Letter, pool: Letter[], rng: Rng): ChoiceQuestion {
  const sameKind = pool.filter((x) => x.kind === l.kind)
  const distract = sameKind.length >= 4 ? sameKind : pool
  const base = { type: 'choice' as const, itemId: l.ch, say: l.say, explain: l.hint }
  if (rng() < 0.35)
    return {
      ...base,
      prompt: l.rom,
      promptLang: 'latin',
      options: options(l.ch, distract.map((x) => x.ch), rng),
      optionLang: 'ko',
      answer: l.ch,
      caption: 'Welches Zeichen ist das?',
    }
  return {
    ...base,
    prompt: l.ch,
    promptLang: 'ko',
    options: options(l.rom, distract.map((x) => x.rom), rng),
    optionLang: 'latin',
    answer: l.rom,
    caption: 'Wie klingt dieses Zeichen?',
  }
}

type BlockLesson = Extract<Lesson, { kind: 'syllables' | 'build' }>

const allBlocks = (l: BlockLesson) => {
  const all: string[] = []
  for (const i of l.initials) for (const v of l.vowels) for (const f of l.finals) all.push(compose(i, v, f))
  return all
}

const inBlocks = (l: BlockLesson, s: string) => {
  const d = decompose(s)
  return !!d && l.initials.includes(d.initial) && l.vowels.includes(d.vowel) && l.finals.includes(d.final)
}

/** Blöcke, die sich in genau einem Bestandteil unterscheiden */
function blockVariants(s: string, l: BlockLesson): string[] {
  const p = decompose(s)!
  const variants = new Set<string>()
  for (const i of l.initials) variants.add(compose(i, p.vowel, p.final))
  for (const v of l.vowels) variants.add(compose(p.initial, v, p.final))
  for (const f of [...l.finals, '']) variants.add(compose(p.initial, p.vowel, f))
  variants.delete(s)
  return [...variants]
}

/** 간 → [ㄱ, ㅏ, ㄴ] */
const jamoOf = (s: string) => {
  const p = decompose(s)
  return p ? [p.initial, p.vowel, p.final].filter(Boolean) : []
}

/** 간 → „ㄱ + ㅏ + ㄴ“ */
export const blockParts = (s: string) => jamoOf(s).join(' + ')

function syllableQuestion(s: string, lesson: Extract<Lesson, { kind: 'syllables' }>, rng: Rng): ChoiceQuestion {
  // Ablenker: jeweils ein Bestandteil anders – so lernt man genau hinzusehen
  const answer = romanizeSyllable(s)
  const pool = blockVariants(s, lesson).map(romanizeSyllable).filter((r) => r !== answer)
  const parts = jamoOf(s).map((c) => `${c} ${letter(c)?.rom.split(' / ')[0] ?? ''}`)
  return {
    type: 'choice',
    itemId: s,
    prompt: s,
    promptLang: 'ko',
    options: options(answer, pool, rng),
    optionLang: 'latin',
    answer,
    say: s,
    explain: parts.join(' + '),
    caption: 'Wie liest man diese Silbe?',
  }
}

/** Baukasten: Teile → Block oder Block → Teile */
function buildQuestion(s: string, lesson: Extract<Lesson, { kind: 'build' }>, rng: Rng): ChoiceQuestion {
  const variants = blockVariants(s, lesson)
  const base = {
    type: 'choice' as const,
    itemId: `b:${s}`,
    promptLang: 'ko' as const,
    optionLang: 'ko' as const,
    say: s,
    explain: `${blockParts(s)} = ${s} (${romanizeSyllable(s)})`,
  }
  if (rng() < 0.6) return { ...base, prompt: blockParts(s), options: options(s, variants, rng), answer: s, caption: 'Welcher Block entsteht daraus?' }
  return { ...base, prompt: s, options: options(blockParts(s), variants.map(blockParts), rng), answer: blockParts(s), caption: 'Aus welchen Teilen besteht der Block?' }
}

function readingQuestion(w: Word, rng: Rng): ChoiceQuestion {
  return {
    type: 'choice',
    itemId: `w:${w.ko}`,
    prompt: w.ko,
    promptLang: 'ko',
    options: options(w.rom, DRAMA_WORDS.map((x) => x.rom), rng),
    optionLang: 'latin',
    answer: w.rom,
    say: w.ko,
    explain: `„${w.de}“`,
    caption: 'Wie liest man dieses Wort?',
  }
}

function titleQuestion(c: TitleCard, cards: TitleCard[], rng: Rng): ChoiceQuestion {
  return {
    type: 'choice',
    itemId: `t:${c.ko}`,
    prompt: c.ko,
    promptLang: 'ko',
    options: options(c.title, cards.map((x) => x.title), rng),
    optionLang: 'latin',
    answer: c.title,
    say: c.ko,
    caption: 'Welches Drama ist das?',
  }
}

/** Bedeutung: meist Koreanisch → Deutsch, manchmal umgekehrt */
function meaningQuestion(w: Word, words: Word[], rng: Rng): ChoiceQuestion {
  const base = { type: 'choice' as const, itemId: `m:${w.ko}`, say: w.ko }
  if (rng() < 0.3)
    return {
      ...base,
      prompt: w.de,
      promptLang: 'latin',
      options: options(w.ko, words.map((x) => x.ko), rng),
      optionLang: 'ko',
      answer: w.ko,
      explain: `${w.ko} – ${w.rom}`,
      caption: 'Wie sagt man das auf Koreanisch?',
    }
  return {
    ...base,
    prompt: w.ko,
    promptLang: 'ko',
    options: options(w.de, words.map((x) => x.de), rng),
    optionLang: 'latin',
    answer: w.de,
    explain: w.rom,
    caption: 'Was heißt das?',
  }
}

const syllablesOf = (word: string) => [...word.replace(/\s/g, '')]

/** Höchstens so viele Kacheln, damit die Tasten 1–9 reichen */
export const MAX_TILES = 9

/** Silben antippen: Bedeutung sehen, Wort aus Silben (einsilbig: aus Zeichen) zusammensetzen */
function tilesQuestion(w: Word, pool: Word[], rng: Rng): TilesQuestion {
  const syl = syllablesOf(w.ko)
  const single = syl.length === 1
  const answer = single ? jamoOf(syl[0]) : syl
  const others = pool.filter((x) => x.ko !== w.ko).flatMap((x) => syllablesOf(x.ko))
  const candidates = single ? others.flatMap(jamoOf) : others
  const room = Math.max(2, Math.min(4, MAX_TILES - answer.length))
  const extra = shuffle([...new Set(candidates.filter((t) => !answer.includes(t)))], rng).slice(0, room)
  return {
    type: 'tiles',
    itemId: `s:${w.ko}`,
    prompt: w.de,
    emoji: emojiFor(w.ko),
    word: w.ko,
    answer,
    tiles: shuffle([...answer, ...extra], rng),
    say: w.ko,
    explain: w.rom,
    caption: single ? 'Setz das Wort aus den Zeichen zusammen' : 'Setz das Wort aus den Silben zusammen',
  }
}

function pairsQuestion(words: Word[]): PairsQuestion {
  return {
    type: 'pairs',
    itemId: `p:${words.map((w) => w.ko).join('|')}`,
    pairs: words.map((w) => ({ itemId: `m:${w.ko}`, ko: w.ko, de: w.de, emoji: emojiFor(w.ko) })),
    caption: 'Finde die Paare',
  }
}

function orderQuestion(s: Sentence, all: Sentence[], distractors: number, rng: Rng): OrderQuestion {
  const answer = s.tokens.map((t) => t.ko)
  const pool = all.filter((x) => x !== s).flatMap((x) => x.tokens.map((t) => t.ko))
  const extra = shuffle([...new Set(pool.filter((t) => !answer.includes(t)))], rng).slice(0, distractors)
  let tiles = shuffle([...answer, ...extra], rng)
  // Nie schon fertig sortiert anbieten
  if (tiles.join(' ') === answer.join(' ')) tiles = [...tiles.slice(1), tiles[0]]
  return {
    type: 'order',
    itemId: `o:${s.ko}`,
    prompt: s.de,
    sentence: s.ko,
    answer,
    tiles,
    gloss: s.tokens,
    say: s.ko,
    caption: 'Bau den Satz auf Koreanisch',
  }
}

/** Bedeutungs-Runden wechseln die Formate: meist Auswählen, dazu Antippen und eine Paare-Karte */
function meaningRound(lesson: Extract<Lesson, { kind: 'meaning' }>, p: HangulProgress, rng: Rng): Question[] {
  const words = lesson.words
  const picked = pickWeighted(words, (w) => `m:${w.ko}`, p, ROUND_SIZE - 1, rng, true)
  const tilesAt = new Set(shuffle([...picked.keys()], rng).slice(0, 3))
  const qs: Question[] = picked.map((w, i) => (tilesAt.has(i) ? tilesQuestion(w, words, rng) : meaningQuestion(w, words, rng)))
  const pairWords = pickWeighted(words, (w) => `m:${w.ko}`, p, 5, rng, true)
  // Die Paare-Karte nie als allererste Frage
  qs.splice(1 + Math.floor(rng() * qs.length), 0, pairsQuestion(pairWords))
  return qs
}

/** Eine Runde mit ROUND_SIZE Fragen für diese Stufe */
export function makeRound(lesson: Lesson, p: HangulProgress, rng: Rng = Math.random, library: { title: string; originalTitle?: string }[] = []): Question[] {
  switch (lesson.kind) {
    case 'letters': {
      const own = [...lesson.letters].map((c) => letter(c)!)
      const earlier = earlierLetters(lesson)
      const pool = [...earlier, ...own]
      // Zwei Wiederholungen aus früheren Stufen an zufälligen Stellen, der Rest neu
      const review = earlier.length ? pickWeighted(earlier, (l) => l.ch, p, 2, rng) : []
      const picked = pickWeighted(own, (l) => l.ch, p, ROUND_SIZE - review.length, rng)
      for (const r of review) picked.splice(Math.floor(rng() * (picked.length + 1)), 0, r)
      return picked.map((l) => letterQuestion(l, pool, rng))
    }
    case 'syllables':
      return pickWeighted(shuffle(allBlocks(lesson), rng), (s) => s, p, ROUND_SIZE, rng).map((s) => syllableQuestion(s, lesson, rng))
    case 'build':
      return pickWeighted(shuffle(allBlocks(lesson), rng), (s) => `b:${s}`, p, ROUND_SIZE, rng, true).map((s) => buildQuestion(s, lesson, rng))
    case 'meaning':
      return meaningRound(lesson, p, rng)
    case 'spell':
      return pickWeighted(lesson.words, (w) => `s:${w.ko}`, p, ROUND_SIZE, rng, true).map((w) => tilesQuestion(w, lesson.words, rng))
    case 'sentences':
      return pickWeighted(lesson.sentences, (s) => `o:${s.ko}`, p, ROUND_SIZE, rng, true).map((s) => orderQuestion(s, lesson.sentences, lesson.distractors, rng))
    case 'words':
      return pickWeighted(DRAMA_WORDS, (w) => `w:${w.ko}`, p, ROUND_SIZE, rng, true).map((w) => readingQuestion(w, rng))
    case 'titles': {
      const { own, famous } = titleCards(library)
      const cards = [...own, ...famous]
      // Eigene Dramen bevorzugen: bis zu sieben aus der Bibliothek, der Rest bekannte
      const fromOwn = pickWeighted(own, (c) => `t:${c.ko}`, p, Math.min(7, own.length), rng, true)
      const picked = pickWeighted(famous, (c) => `t:${c.ko}`, p, ROUND_SIZE - fromOwn.length, rng, true)
      // Eigene Titel an zufälligen Stellen einstreuen (beide Listen sind verschieden – nichts doppelt nebeneinander)
      for (const c of fromOwn) picked.splice(Math.floor(rng() * (picked.length + 1)), 0, c)
      return picked.map((c) => titleQuestion(c, cards, rng))
    }
  }
}

// ---------- Wiederholung über alle Stufen ----------

const lessonsOf = <K extends Lesson['kind']>(kind: K) => LESSONS.filter((l): l is Extract<Lesson, { kind: K }> => l.kind === kind)

/** Eine Frage zu einem schon geübten Eintrag – in dem Format, in dem er geübt wurde */
export function questionForItem(itemId: string, rng: Rng = Math.random, library: { title: string; originalTitle?: string }[] = []): Question | undefined {
  const colon = itemId.indexOf(':')
  const prefix = colon < 0 ? '' : itemId.slice(0, colon)
  const key = colon < 0 ? itemId : itemId.slice(colon + 1)
  const findWord = (lessons: { words: Word[] }[]) => {
    for (const l of lessons) {
      const w = l.words.find((x) => x.ko === key)
      if (w) return { w, words: l.words }
    }
  }
  switch (prefix) {
    case '': {
      const l = letter(key)
      if (l) {
        const lesson = lessonsOf('letters').find((x) => x.letters.includes(key))!
        return letterQuestion(l, [...earlierLetters(lesson), ...[...lesson.letters].map((c) => letter(c)!)], rng)
      }
      const lesson = lessonsOf('syllables').find((x) => inBlocks(x, key))
      return lesson && syllableQuestion(key, lesson, rng)
    }
    case 'b': {
      const lesson = lessonsOf('build').find((x) => inBlocks(x, key))
      return lesson && buildQuestion(key, lesson, rng)
    }
    case 'w': {
      const w = DRAMA_WORDS.find((x) => x.ko === key)
      return w && readingQuestion(w, rng)
    }
    case 'm': {
      const found = findWord(lessonsOf('meaning'))
      return found && meaningQuestion(found.w, found.words, rng)
    }
    case 's': {
      const found = findWord([...lessonsOf('spell'), ...lessonsOf('meaning')])
      return found && tilesQuestion(found.w, found.words, rng)
    }
    case 'o': {
      const lesson = lessonsOf('sentences').find((x) => x.sentences.some((s) => s.ko === key))
      const s = lesson?.sentences.find((x) => x.ko === key)
      return lesson && s && orderQuestion(s, lesson.sentences, lesson.distractors, rng)
    }
    case 't': {
      const { own, famous } = titleCards(library)
      const cards = [...own, ...famous]
      const c = cards.find((x) => x.ko === key)
      return c && titleQuestion(c, cards, rng)
    }
  }
}

/** Alle geübten Einträge, zu denen es (noch) eine Frage gibt */
function practicedItems(p: HangulProgress, library: { title: string; originalTitle?: string }[]): string[] {
  return Object.keys(p.items).filter((id) => questionForItem(id, () => 0.5, library))
}

/** So viele Einträge sind heute zur Wiederholung dran */
export function dueCount(p: HangulProgress, today: string, library: { title: string; originalTitle?: string }[] = []): number {
  return practicedItems(p, library).filter((id) => isDue(p, id, today)).length
}

/**
 * „Heute dran“: zuerst fällige Einträge (verteilte Wiederholung), aufgefüllt mit den schwächsten.
 * Leer, solange noch nichts geübt wurde.
 */
export function makeMix(p: HangulProgress, rng: Rng = Math.random, library: { title: string; originalTitle?: string }[] = [], today?: string): Question[] {
  const ids = practicedItems(p, library)
  const due = today ? shuffle(ids.filter((id) => isDue(p, id, today)), rng).slice(0, ROUND_SIZE) : []
  const rest = ids.filter((id) => !due.includes(id))
  const fill = pickWeighted(rest, (id) => id, p, Math.min(ROUND_SIZE - due.length, rest.length), rng, true)
  return shuffle([...due, ...fill], rng)
    .map((id) => questionForItem(id, rng, library))
    .filter((q): q is Question => !!q)
}

/**
 * Fehler nochmal: Eine falsch beantwortete Frage kommt am Ende der Runde ein zweites Mal –
 * höchstens maxExtra zusätzlich, Wiederholungen selbst nicht noch einmal.
 */
export function requeue<T>(queue: T[], index: number, originalLength: number, maxExtra = 3): T[] {
  if (index >= originalLength || queue.length - originalLength >= maxExtra) return queue
  return [...queue, queue[index]]
}

// ---------- Aussprache ----------

/**
 * Alle Texte, die die App vorliest – für die mitgelieferten Aufnahmen (`npm run audio`).
 * Eigene Drama-Titel fehlen absichtlich: Die kennt die App erst beim Nutzen.
 */
export function spokenTexts(): string[] {
  const out = new Set<string>()
  const add = (t: string) => {
    const s = normalizeSpoken(t)
    if (hasHangul(s)) out.add(s)
  }
  for (const l of LETTERS) add(l.say)
  for (const l of LESSONS) {
    if (l.kind === 'syllables' || l.kind === 'build') allBlocks(l).forEach(add)
    if (l.kind === 'meaning' || l.kind === 'spell') l.words.forEach((w) => add(w.ko))
    if (l.kind === 'sentences') l.sentences.forEach((s) => (add(s.ko), s.tokens.forEach((t) => add(t.ko))))
  }
  DRAMA_WORDS.forEach((w) => add(w.ko))
  FAMOUS_TITLES.forEach((t) => add(t.ko))
  return [...out].sort()
}

// ---------- Lernkarten (vor dem Quiz) ----------

export interface LessonCard {
  key: string
  /** Groß gezeigt: Zeichen, Wort oder Satz */
  ko: string
  rom?: string
  de?: string
  hint?: string
  emoji?: string
  /** Wird beim Zeigen vorgelesen */
  say: string
  /** Sätze: jedes Wort mit Bedeutung */
  gloss?: { ko: string; de: string }[]
}

const wordCard = (w: Word): LessonCard => ({ key: w.ko, ko: w.ko, rom: w.rom, de: w.de, hint: w.hint, emoji: emojiFor(w.ko), say: w.ko })

/**
 * Alles, was eine Stufe abfragt – zum Lernen vor der ersten Runde.
 * Silben- und Baukasten-Stufen haben keine Karten: Sie setzen nur gelernte Zeichen zusammen und werden mit Beispielen erklärt.
 */
export function lessonCards(lesson: Lesson, library: { title: string; originalTitle?: string }[] = []): LessonCard[] {
  switch (lesson.kind) {
    case 'letters':
      return [...lesson.letters].map((c) => {
        const l = letter(c)!
        return { key: c, ko: c, rom: l.rom, hint: l.hint, say: l.say }
      })
    case 'words':
      return DRAMA_WORDS.map(wordCard)
    case 'meaning':
    case 'spell':
      return lesson.words.map(wordCard)
    case 'sentences':
      return lesson.sentences.map((s) => ({ key: s.ko, ko: s.ko, de: s.de, say: s.ko, gloss: s.tokens }))
    case 'titles': {
      const { own, famous } = titleCards(library)
      return [...own, ...famous].map((c) => ({ key: c.ko, ko: c.ko, de: c.title, say: c.ko }))
    }
    default:
      return []
  }
}
