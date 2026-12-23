/** Grammatik: Endungen erklären und abfragen. */

import { ENDING_PAIRS, ENDING_ROLE, GRAMMAR_TOPICS, type GrammarItem, type GrammarSentence, type GrammarTopic } from '../../../lib/koreanGrammar'
import { decompose } from './syllables'
import { ROUND_SIZE, type Lesson } from './lessons'
import type { HangulProgress } from './progress'
import type { ChoiceQuestion, OrderQuestion, AttachQuestion, Question } from './questionTypes'
import { shuffle, pickWeighted, gentlePool, type Rng } from './picking'

/** Endet das Wort auf einen Schlusskonsonanten? */
export const endsWithConsonant = (word: string) => !!decompose(word[word.length - 1])?.final

const endingPair = (end: string) => ENDING_PAIRS.find((x) => x.includes(end))

/** Warum gehört diese Endung an dieses Wort? „물 endet auf einen Konsonanten → 을“ */
export function endingReason(stem: string, end: string): string {
  if (!endingPair(end)) return `${end} ${ENDING_ROLE[end]}`
  return `${stem} endet auf einen ${endsWithConsonant(stem) ? 'Konsonanten' : 'Vokal'} → ${end}`
}

/** Warum passt die gewählte Endung nicht? Falsche Form oder falsche Aufgabe. Warum die richtige passt, steht in explain (endingReason). */
export function endingMistake(stem: string, given: string, right: string): string {
  const pair = endingPair(right)
  if (pair?.includes(given)) return `${stem}${given}: ${given} steht nach einem ${pair[0] === given ? 'Konsonanten' : 'Vokal'}.`
  const wrong = `${stem}${given}: ${given} ${ENDING_ROLE[given]}.`
  return pair ? `${wrong} Gesucht ist ${right} – das ${ENDING_ROLE[right]}.` : wrong
}

/** Fehler in einem gebauten Satz: das erste Wort mit einer anderen Endung */
export function sentenceMistake(s: GrammarSentence, given: string): string | undefined {
  const words = given.split(' ')
  for (const t of s.tokens) {
    if (!t.stem || !t.end || words.includes(t.ko)) continue
    const end = words.find((w) => w.startsWith(t.stem!) && ENDING_ROLE[w.slice(t.stem!.length)])?.slice(t.stem.length)
    if (end) return endingMistake(t.stem, end, t.end)
  }
  return undefined
}

export const grammarId = (topic: GrammarTopic, s: GrammarSentence) => `gr:${topic.id}/${s.ko}`
export const gapsOf = (s: GrammarSentence) => s.tokens.filter((t) => t.end !== undefined)

export function findGrammar(key: string): { topic: GrammarTopic; item: GrammarItem } | undefined {
  const slash = key.indexOf('/')
  const topic = GRAMMAR_TOPICS.find((t) => t.id === key.slice(0, slash))
  const item = topic?.items.find((s) => s.ko === key.slice(slash + 1))
  return topic && item && { topic, item }
}

/** Ab diesem Lernstand baut man den ganzen Satz statt nur die Endung anzuhängen */
export const GRAMMAR_ORDER_LEVEL = 2
/** So viele Auswahlfragen gibt es höchstens zum Einstieg in eine Runde */
export const GRAMMAR_MAX_CHOICE = 2

/** Endungen anhängen – und sobald sie sitzen, den ganzen Satz bauen (Ablenker: dasselbe Wort mit falscher Endung) */
export function grammarQuestion(topic: GrammarTopic, s: GrammarItem, level: number, rng: Rng): AttachQuestion | OrderQuestion {
  const gaps = gapsOf(s)
  const base = { itemId: grammarId(topic, s), prompt: s.de, sentence: s.ko, gloss: s.tokens.map(({ ko, de }) => ({ ko, de })), say: s.ko, explain: gaps.map((t) => endingReason(t.stem!, t.end!)).join(' · ') }
  if (level >= GRAMMAR_ORDER_LEVEL && s.tokens.length > 1) {
    const answer = s.tokens.map((t) => t.ko)
    // Zu jedem Wort die andere Form desselben Paars (커피을 neben 커피를), sonst eine der falschen Endungen
    const extra = gaps.map((t) => t.stem! + (endingPair(t.end!)?.find((e) => e !== t.end) ?? s.wrong[0]))
    return { ...base, type: 'order', answer, tiles: shuffle([...answer, ...extra], rng), caption: 'Bau den Satz – achte auf die Endungen' }
  }
  const answer = gaps.map((t) => t.end!)
  return {
    ...base,
    type: 'attach',
    words: s.tokens.map((t) => ({ ko: t.stem ?? t.ko, gap: t.end !== undefined })),
    answer,
    tiles: shuffle([...answer, ...s.wrong], rng),
    caption: gaps.length > 1 ? 'Häng die passenden Endungen an' : 'Häng die passende Endung an',
  }
}

/** Zum Einstieg: die Endung nur auswählen (Sätze mit einer Lücke) */
function grammarChoice(topic: GrammarTopic, s: GrammarItem, rng: Rng): ChoiceQuestion {
  const [gap] = gapsOf(s)
  return {
    type: 'choice',
    itemId: grammarId(topic, s),
    prompt: s.tokens.map((t) => (t === gap ? `${t.stem}＿` : t.ko)).join(' '),
    promptLang: 'ko',
    sub: `„${s.de}“`,
    options: shuffle([gap.end!, ...s.wrong], rng),
    optionLang: 'ko',
    answer: gap.end!,
    say: s.ko,
    explain: endingReason(gap.stem!, gap.end!),
    caption: 'Welche Endung passt?',
  }
}

export function grammarRound(lesson: Extract<Lesson, { kind: 'grammar' }>, p: HangulProgress, rng: Rng): Question[] {
  const idOf = (s: GrammarItem) => grammarId(lesson.topic, s)
  let choices = 0
  return pickWeighted(gentlePool(lesson.topic.items, idOf, (s) => s.tokens.length + gapsOf(s).length, p), idOf, p, ROUND_SIZE, rng, true).map((s) => {
    const level = p.items[idOf(s)]
    if (level === undefined && gapsOf(s).length === 1 && choices < GRAMMAR_MAX_CHOICE) {
      choices++
      return grammarChoice(lesson.topic, s, rng)
    }
    return grammarQuestion(lesson.topic, s, level ?? 0, rng)
  })
}
