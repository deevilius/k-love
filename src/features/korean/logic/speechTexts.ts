/** Alle Texte, die die App vorliest. */

import { normalizeSpoken } from '../../../lib/clip'
import { DRAMA_WORDS, type Sentence } from '../../../lib/koreanContent'
import type { GrammarSentence } from '../../../lib/koreanGrammar'
import { SCENES } from '../../../lib/koreanScenes'
import { STORIES } from '../../../lib/koreanStories'
import { compose, hasHangul, TABLE_INITIALS, TABLE_VOWELS } from './syllables'
import { LETTERS } from './letters'
import { LESSONS, allBlocks, speakItems } from './lessons'
import { familyCards } from './lessonCards'

/**
 * Alle Texte, die die App vorliest – für die mitgelieferten Aufnahmen (`npm run audio`).
 */
export function spokenTexts(): string[] {
  const out = new Set<string>()
  const add = (t: string) => {
    const s = normalizeSpoken(t)
    if (hasHangul(s)) out.add(s)
  }
  const addSentence = (s: Sentence | GrammarSentence) => (add(s.ko), s.tokens.forEach((t) => add(t.ko)))
  for (const l of LETTERS) add(l.say)
  for (const l of LESSONS) {
    if (l.kind === 'syllables' || l.kind === 'build' || l.kind === 'listenBuild') allBlocks(l).forEach(add)
    if (l.kind === 'families') familyCards().forEach((c) => add(c.say))
    if (l.kind === 'meaning' || l.kind === 'spell' || l.kind === 'listenWords') l.words.forEach((w) => add(w.ko))
    if (l.kind === 'sentences' || l.kind === 'cloze') l.sentences.forEach(addSentence)
    if (l.kind === 'listen') l.contrasts.forEach((c) => c.syllables.forEach(add))
    if (l.kind === 'dialog') l.dialogs.forEach((d) => (add(d.a.ko), add(d.b.ko)))
    if (l.kind === 'speak') speakItems(l).forEach((x) => add(x.ko))
    if (l.kind === 'grammar') [...l.topic.rules.map((r) => r.example), ...l.topic.items, ...l.topic.lab.map((v) => v.sentence)].forEach(addSentence)
  }
  for (const s of STORIES) s.lines.forEach(addSentence)
  for (const s of SCENES) [s.start, s.fallback, ...s.words, ...s.phrases].forEach((x) => add(x.ko))
  DRAMA_WORDS.forEach((w) => add(w.ko))
  for (const row of TABLE_INITIALS) for (const v of TABLE_VOWELS.flatMap((g) => [...g.vowels])) add(compose(row, v))
  return [...out].sort()
}
