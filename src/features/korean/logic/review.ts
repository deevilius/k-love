/** Wiederholung über alle Stufen: „Heute dran“, Fehlerheft-Runde, Hangul festigen und Boss. */

import { DRAMA_WORDS, type Word } from '../../../lib/koreanContent'
import { letter, FAMILY_ITEMS } from './letters'
import { CORE_LESSONS, lessonGroup, ROUND_SIZE, PASS_SCORE, inBlocks, speakItems, lessonsOf, type LessonGroup } from './lessons'
import { dueDay, isDue, isUnlocked, difficultyFor, type Mistake, type HangulProgress } from './progress'
import type { Question } from './questionTypes'
import { shuffle, withDifficulty, pickWeighted, type Rng } from './picking'
import {
  earlierLetters,
  letterQuestion,
  familyQuestion,
  syllableQuestion,
  buildQuestion,
  readingQuestion,
  meaningQuestion,
  tilesQuestion,
  orderQuestion,
  listenQuestion,
  listenWordQuestion,
  dictationQuestion,
  listenBuildQuestion,
  clozeQuestion,
  dialogQuestion,
  speakQuestion,
} from './questions'
import { findGrammar, grammarQuestion } from './grammar'

/** Präfix und Schlüssel eines Eintrags: „m:사랑해“ → ['m', '사랑해'], „ㄱ“ → ['', 'ㄱ'] */
export function splitItem(itemId: string): [string, string] {
  const colon = itemId.indexOf(':')
  return colon < 0 ? ['', itemId] : [itemId.slice(0, colon), itemId.slice(colon + 1)]
}

/** Eine Frage zu einem schon geübten Eintrag – in dem Format, in dem er geübt wurde. level: Lernstand (Grammatik: ab wann man ganze Sätze baut) */
export function questionForItem(itemId: string, rng: Rng = Math.random, level = 0): Question | undefined {
  const [prefix, key] = splitItem(itemId)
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
    case 'h': {
      for (const l of lessonsOf('listen')) {
        const c = l.contrasts.find((x) => x.syllables.includes(key))
        if (c) return listenQuestion(key, c, rng)
      }
      const found = findWord(lessonsOf('listenWords'))
      return found && listenWordQuestion(found.w, found.words, rng)
    }
    case 'd': {
      const found = findWord(lessonsOf('listenWords'))
      return found && dictationQuestion(found.w, found.words, rng)
    }
    case 'c': {
      const lesson = lessonsOf('cloze').find((x) => x.sentences.some((s) => s.ko === key))
      const s = lesson?.sentences.find((x) => x.ko === key)
      return lesson && s && clozeQuestion(s, lesson.sentences, rng)
    }
    case 'g': {
      const lesson = lessonsOf('dialog').find((x) => x.dialogs.some((d) => d.a.ko === key))
      const d = lesson?.dialogs.find((x) => x.a.ko === key)
      return lesson && d && dialogQuestion(d, lesson.dialogs, rng)
    }
    case 'sp': {
      for (const l of lessonsOf('speak')) {
        const item = speakItems(l).find((x) => x.ko === key)
        if (item) return speakQuestion(item)
      }
      return undefined
    }
    case 'gr': {
      const found = findGrammar(key)
      return found && grammarQuestion(found.topic, found.item, level, rng)
    }
    case 'f':
      return FAMILY_ITEMS.includes(key) ? familyQuestion(key, rng) : undefined
    case 'hb': {
      const lesson = lessonsOf('listenBuild').find((x) => inBlocks(x, key))
      return lesson && listenBuildQuestion(key, lesson, rng)
    }
  }
}

/** Alle geübten Einträge, zu denen es (noch) eine Frage gibt */
function practicedItems(p: HangulProgress): string[] {
  return Object.keys(p.items).filter((id) => questionForItem(id, () => 0.5))
}

/** So viele Einträge sind heute zur Wiederholung dran */
export function dueCount(p: HangulProgress, today: string): number {
  return practicedItems(p).filter((id) => isDue(p, id, today)).length
}

/** Fähigkeit eines Eintrags – zum Mischen und für die Fortschrittsbalken */
export type Skill = 'read' | 'listen' | 'understand' | 'speak'

export function skillOf(itemId: string): Skill {
  const [prefix] = splitItem(itemId)
  if (prefix === 'h' || prefix === 'd' || prefix === 'hb') return 'listen'
  if (prefix === 'sp') return 'speak'
  if (prefix === 'm' || prefix === 's' || prefix === 'o' || prefix === 'c' || prefix === 'g' || prefix === 'gr') return 'understand'
  return 'read'
}

/**
 * Verschachteln (Interleaving): Einträge so ordnen, dass möglichst nie zwei derselben Art
 * (gleiches Präfix, z. B. zwei Bedeutungsfragen) direkt aufeinander folgen.
 */
export function interleave(ids: string[], rng: Rng): string[] {
  const groups = new Map<string, string[]>()
  for (const id of shuffle(ids, rng)) {
    const k = splitItem(id)[0]
    groups.set(k, [...(groups.get(k) ?? []), id])
  }
  const out: string[] = []
  let prev = ''
  while (out.length < ids.length) {
    // Immer aus der größten Gruppe, die nicht gerade dran war – so gehen die Gruppen gleichmäßig auf
    const order = [...groups.entries()].filter(([, v]) => v.length).sort((a, b) => b[1].length - a[1].length)
    const pick = order.find(([k]) => k !== prev) ?? order[0]
    out.push(pick[1].shift()!)
    prev = pick[0]
  }
  return out
}

/**
 * „Heute dran“: zuerst fällige Einträge (verteilte Wiederholung), aufgefüllt mit den schwächsten,
 * verschachtelt über Stufen und Fragearten. Leer, solange noch nichts geübt wurde.
 * Neue, noch nie gelernte Einträge kommen hier nie dran – die lernt man zuerst mit den Lernkarten.
 */
export function makeMix(p: HangulProgress, rng: Rng = Math.random, today?: string): Question[] {
  const ids = practicedItems(p)
  // Die ältesten Fälligkeiten zuerst – was am längsten wartet, droht am ehesten vergessen zu werden
  const due = today
    ? shuffle(ids.filter((id) => isDue(p, id, today)), rng)
        .sort((a, b) => (dueDay(p, a) ?? '').localeCompare(dueDay(p, b) ?? ''))
        .slice(0, ROUND_SIZE)
    : []
  const rest = ids.filter((id) => !due.includes(id))
  const fill = pickWeighted(rest, (id) => id, p, Math.min(ROUND_SIZE - due.length, rest.length), rng, true)
  return withDifficulty(difficultyFor(p), () =>
    interleave([...due, ...fill], rng)
      .map((id) => questionForItem(id, rng, p.items[id]))
      .filter((q): q is Question => !!q),
  )
}

/** Fehlerheft: Einträge, die noch nicht an einem späteren Tag richtig waren (neueste zuerst) */
export function openMistakes(p: HangulProgress): Mistake[] {
  return [...(p.mistakes ?? [])].reverse().filter((m) => questionForItem(m.id, () => 0.5))
}

/** Runde aus dem Fehlerheft – die ältesten Fehler zuerst, höchstens ROUND_SIZE */
export function makeMistakesRound(p: HangulProgress, rng: Rng = Math.random): Question[] {
  const ids = openMistakes(p)
    .reverse()
    .slice(0, ROUND_SIZE)
    .map((m) => m.id)
  return interleave(ids, rng)
    .map((id) => questionForItem(id, rng, p.items[id]))
    .filter((q): q is Question => !!q)
}

/** „Hangul festigen“: zehn Fragen zu den gelernten Zeichen, die schwächsten am häufigsten, höchstens vier Antworten */
export function makeHangulRound(p: HangulProgress, rng: Rng = Math.random): Question[] {
  const learned = lessonsOf('letters').filter((l) => isUnlocked(l, p))
  const pool = [...new Set(learned.flatMap((l) => [...l.letters]))].map((c) => letter(c)!)
  if (!pool.length) return []
  return withDifficulty('easy', () => pickWeighted(pool, (l) => l.ch, p, ROUND_SIZE, rng).map((l) => letterQuestion(l, pool, rng)), 4)
}

/** Fragen je Boss-Runde */
export const BOSS_SIZE = 15
/** So viele Fehler darf man sich in der Boss-Runde leisten (Leben) */
export const BOSS_LIVES = 3

/** Gruppen, deren Stufen alle bestanden sind – dort wartet der Boss */
export const groupPassed = (group: LessonGroup, p: HangulProgress) => CORE_LESSONS.filter((l) => lessonGroup(l) === group).every((l) => (p.best[l.id] ?? 0) >= PASS_SCORE)

/** Boss-Runde: gemischte Prüfung über alle geübten Einträge einer Gruppe, die schwächsten bevorzugt */
export function makeBossRound(group: LessonGroup, p: HangulProgress, rng: Rng = Math.random): Question[] {
  const prefixes: Record<LessonGroup, string[]> = { read: ['', 'b', 'w', 'f', 'hb'], understand: ['m', 's'], drama: ['o', 'c', 'g'], grammar: ['gr'], hear: ['h', 'd', 'sp'] }
  const ids = practicedItems(p).filter((id) => prefixes[group].includes(splitItem(id)[0]))
  const picked = pickWeighted(ids, (id) => id, p, Math.min(BOSS_SIZE, ids.length), rng, true)
  return withDifficulty('normal', () =>
    interleave(picked, rng)
      .map((id) => questionForItem(id, rng, p.items[id]))
      .filter((q): q is Question => !!q),
  )
}

/**
 * Fehler nochmal: Eine falsch beantwortete Frage kommt am Ende der Runde ein zweites Mal –
 * höchstens maxExtra zusätzlich, Wiederholungen selbst nicht noch einmal.
 */
export function requeue<T>(queue: T[], index: number, originalLength: number, maxExtra = 3): T[] {
  if (index >= originalLength || queue.length - originalLength >= maxExtra) return queue
  return [...queue, queue[index]]
}
