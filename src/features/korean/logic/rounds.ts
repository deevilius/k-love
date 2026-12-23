/** Eine Runde einer Stufe zusammenstellen. */

import { DRAMA_WORDS, type Word } from '../../../lib/koreanContent'
import { letter, FAMILY_ITEMS } from './letters'
import { LESSONS, isSpecial, lessonGroup, ROUND_SIZE, PASS_SCORE, allBlocks, speakItems, contrastSyllables, type Lesson } from './lessons'
import { difficultyFor, type HangulProgress, type Difficulty } from './progress'
import type { Question } from './questionTypes'
import { shuffle, withDifficulty, pickWeighted, gentlePool, type Rng } from './picking'
import {
  earlierLetters,
  letterQuestion,
  familyQuestion,
  syllableQuestion,
  buildQuestion,
  readingQuestion,
  meaningQuestion,
  tilesQuestion,
  pairsQuestion,
  orderQuestion,
  listenQuestion,
  listenWordQuestion,
  dictationQuestion,
  listenBuildQuestion,
  clozeQuestion,
  dialogQuestion,
  speakQuestion,
} from './questions'
import { grammarRound } from './grammar'

/** Bedeutungs-Runden wechseln die Formate: meist Auswählen, dazu Antippen und eine Paare-Karte */
function meaningRound(lesson: Extract<Lesson, { kind: 'meaning' }>, p: HangulProgress, rng: Rng, d: Difficulty): Question[] {
  const words = lesson.words
  const picked = pickWeighted(words, (w) => `m:${w.ko}`, p, ROUND_SIZE - 1, rng, true)
  const level = (w: Word) => p.items[`m:${w.ko}`] ?? 0
  // Schwerer: mehr selbst bauen (Abrufen statt Wiedererkennen); leichter: mehr auswählen.
  // Selbst bauen nur bei Wörtern, die man schon sicher wiedererkennt – neue erst auswählen.
  const canBuild = shuffle([...picked.keys()], rng).filter((i) => level(picked[i]) >= 2)
  const tilesAt = new Set(canBuild.slice(0, d === 'hard' ? 4 : d === 'easy' ? 0 : 2))
  const qs: Question[] = picked.map((w, i) => (tilesAt.has(i) ? tilesQuestion(w, words, rng) : meaningQuestion(w, words, rng, level(w))))
  const pairWords = pickWeighted(words, (w) => `m:${w.ko}`, p, 5, rng, true)
  // Die Paare-Karte nie als allererste Frage
  qs.splice(1 + Math.floor(rng() * qs.length), 0, pairsQuestion(pairWords))
  return qs
}

/** Eine Runde mit ROUND_SIZE Fragen für diese Stufe – die Schwierigkeit passt sich der Trefferquote an */
export function makeRound(lesson: Lesson, p: HangulProgress, rng: Rng = Math.random): Question[] {
  const d = difficultyFor(p)
  return withDifficulty(d, () => mixInReview(buildRound(lesson, p, rng, d), lesson, p, rng), lessonGroup(lesson) === 'read' ? 4 : Infinity)
}

/** So viele Fragen einer Runde wiederholen die vorige Stufe desselben Bereichs – weiche Übergänge */
export const REVIEW_PER_ROUND = 2

/**
 * Zwei Fragen der Runde durch Fragen aus der zuletzt bestandenen Stufe davor (gleicher Bereich) ersetzen.
 * Zeichen-Stufen wiederholen schon selbst; die erste Frage und Paare-Karten bleiben unberührt.
 */
function mixInReview(qs: Question[], lesson: Lesson, p: HangulProgress, rng: Rng): Question[] {
  if (lesson.kind === 'letters') return qs
  const group = lessonGroup(lesson)
  const prev = LESSONS.slice(0, LESSONS.indexOf(lesson))
    .reverse()
    .find((l) => lessonGroup(l) === group && isSpecial(l) === isSpecial(lesson) && l.kind !== 'families' && (p.best[l.id] ?? 0) >= PASS_SCORE)
  if (!prev) return qs
  const ids = new Set(qs.map((q) => q.itemId))
  const review = buildRound(prev, p, rng, 'easy')
    .filter((q) => q.type !== 'pairs' && q.type !== 'speak' && !ids.has(q.itemId))
    .filter((q, k, all) => all.findIndex((x) => x.itemId === q.itemId) === k)
    .slice(0, REVIEW_PER_ROUND)
  const slots = shuffle(
    qs.map((_, k) => k).filter((k) => k > 0 && qs[k].type !== 'pairs'),
    rng,
  ).slice(0, review.length)
  const out = [...qs]
  slots.forEach((k, n) => (out[k] = review[n]))
  return out
}

function buildRound(lesson: Lesson, p: HangulProgress, rng: Rng, d: Difficulty): Question[] {
  switch (lesson.kind) {
    case 'letters': {
      const own = [...lesson.letters].map((c) => letter(c)!)
      const earlier = earlierLetters(lesson)
      const pool = [...earlier, ...own]
      // Wiederholungen aus früheren Stufen an zufälligen Stellen (verschachtelt üben), der Rest neu
      const review = earlier.length ? pickWeighted(earlier, (l) => l.ch, p, d === 'hard' ? 4 : 3, rng) : []
      const picked = pickWeighted(own, (l) => l.ch, p, ROUND_SIZE - review.length, rng)
      for (const r of review) picked.splice(Math.floor(rng() * (picked.length + 1)), 0, r)
      return picked.map((l) => letterQuestion(l, pool, rng))
    }
    case 'syllables':
      return pickWeighted(shuffle(allBlocks(lesson), rng), (s) => s, p, ROUND_SIZE, rng).map((s) => syllableQuestion(s, lesson, rng))
    case 'build':
      return pickWeighted(shuffle(allBlocks(lesson), rng), (s) => `b:${s}`, p, ROUND_SIZE, rng, true).map((s) => buildQuestion(s, lesson, rng))
    case 'meaning':
      return meaningRound(lesson, p, rng, d)
    case 'spell':
      return pickWeighted(lesson.words, (w) => `s:${w.ko}`, p, ROUND_SIZE, rng, true).map((w) => tilesQuestion(w, lesson.words, rng))
    case 'sentences': {
      const pool = gentlePool(lesson.sentences, (s) => `o:${s.ko}`, (s) => s.tokens.length, p)
      // Ablenker-Kacheln erst, wenn es gut läuft
      const distractors = d === 'easy' ? 0 : lesson.distractors
      return pickWeighted(pool, (s) => `o:${s.ko}`, p, ROUND_SIZE, rng, true).map((s) => orderQuestion(s, lesson.sentences, distractors, rng))
    }
    case 'words':
      return pickWeighted(DRAMA_WORDS, (w) => `w:${w.ko}`, p, ROUND_SIZE, rng, true).map((w) => readingQuestion(w, rng))
    case 'listen':
      return pickWeighted(contrastSyllables(lesson), (x) => `h:${x.syl}`, p, ROUND_SIZE, rng).map((x) => listenQuestion(x.syl, x.c, rng))
    case 'listenWords': {
      const dictation = d === 'hard' ? 4 : d === 'easy' ? 2 : 3
      const picked = pickWeighted(lesson.words, (w) => `h:${w.ko}`, p, ROUND_SIZE, rng, true)
      // Diktat nur für Wörter, die man am Klang schon einmal erkannt hat
      const known = (w: Word) => (p.items[`h:${w.ko}`] ?? 0) >= 1 || p.items[`d:${w.ko}`] !== undefined
      const at = new Set(shuffle([...picked.keys()], rng).filter((i) => known(picked[i])).slice(0, dictation))
      return picked.map((w, i) => (at.has(i) ? dictationQuestion(w, lesson.words, rng) : listenWordQuestion(w, lesson.words, rng)))
    }
    case 'cloze':
      return pickWeighted(gentlePool(lesson.sentences, (s) => `c:${s.ko}`, (s) => s.tokens.length, p), (s) => `c:${s.ko}`, p, ROUND_SIZE, rng, true).map((s) => clozeQuestion(s, lesson.sentences, rng))
    case 'dialog':
      return pickWeighted(lesson.dialogs, (x) => `g:${x.a.ko}`, p, ROUND_SIZE, rng, true).map((x) => dialogQuestion(x, lesson.dialogs, rng))
    case 'speak':
      return pickWeighted(speakItems(lesson), (x) => `sp:${x.ko}`, p, ROUND_SIZE, rng, true).map(speakQuestion)
    case 'families':
      return pickWeighted(FAMILY_ITEMS, (c) => `f:${c}`, p, ROUND_SIZE, rng, true).map((c) => familyQuestion(c, rng))
    case 'grammar':
      return grammarRound(lesson, p, rng)
    case 'listenBuild':
      return pickWeighted(shuffle(allBlocks(lesson), rng), (s) => `hb:${s}`, p, ROUND_SIZE, rng, true).map((s) => listenBuildQuestion(s, lesson, rng))
  }
}
