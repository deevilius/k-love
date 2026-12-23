/** Einzelne Fragen zu Zeichen, Silben, Wörtern, Sätzen und Dialogen. */

import { DRAMA_WORDS, emojiFor, type Contrast, type Dialog, type Sentence, type Word } from '../../../lib/koreanContent'
import { romanizeSyllable, jamoOf, blockParts } from './syllables'
import { letter, confusables, CONSONANT_FAMILIES, familyOf, stepTo, BASIC_LETTERS, stepText, type Letter } from './letters'
import { LESSONS, blockVariants, type Lesson } from './lessons'
import type { ChoiceQuestion, TilesQuestion, SpeakQuestion, PairsQuestion, OrderQuestion } from './questionTypes'
import { shuffle, options, type Rng } from './picking'

// ---------- Zeichen ----------

/** Zeichen aller Buchstaben-Stufen vor dieser */
export function earlierLetters(lesson: Lesson): Letter[] {
  const i = LESSONS.indexOf(lesson)
  const chars = LESSONS.slice(0, i).flatMap((l) => (l.kind === 'letters' ? [...l.letters] : []))
  return chars.map((c) => letter(c)!)
}

export function letterQuestion(l: Letter, pool: Letter[], rng: Rng): ChoiceQuestion {
  const sameKind = pool.filter((x) => x.kind === l.kind)
  const distract = sameKind.length >= 4 ? sameKind : pool
  const base = { type: 'choice' as const, itemId: l.ch, say: l.say, explain: l.hint }
  const similar = confusables(l.ch)
  if (rng() < 0.35)
    return {
      ...base,
      prompt: l.rom,
      promptLang: 'latin',
      options: options(l.ch, distract.map((x) => x.ch), rng, similar),
      optionLang: 'ko',
      answer: l.ch,
      caption: 'Welches Zeichen ist das?',
    }
  return {
    ...base,
    prompt: l.ch,
    promptLang: 'ko',
    options: options(l.rom, distract.map((x) => x.rom), rng, similar.map((c) => letter(c)!.rom)),
    optionLang: 'latin',
    answer: l.rom,
    caption: 'Wie klingt dieses Zeichen?',
  }
}

// ---------- Familien, Silben, Wörter, Sätze ----------

/**
 * Frage zu einem Zeichen der Familien-Stufe (Eintrag „f:ㅋ“). Je nach Zeichen und Zufall:
 * Was entsteht aus ㄱ + Strich? · Aus welchem Zeichen ist ㅋ entstanden? · Wo im Mund entsteht ㅋ?
 */
export function familyQuestion(ch: string, rng: Rng): ChoiceQuestion {
  const step = stepTo(ch)
  const family = familyOf(ch)
  const l = letter(ch)!
  const sameKind = BASIC_LETTERS.filter((c) => letter(c)!.kind === l.kind)
  const base = { type: 'choice' as const, itemId: `f:${ch}`, say: l.say }
  const r = rng()
  // Grundformen (ㄱ, ㄴ, ㅁ, ㅅ, ㅇ) und ㄹ haben keinen Vorgänger: nur die Mundstellung
  if (step && (family ? r < 0.4 : r < 0.5))
    return {
      ...base,
      prompt: `${step.from} + ${step.add}`,
      promptLang: 'ko',
      options: options(ch, sameKind, rng, [...confusables(ch), ...(family ? [...family.members] : [])]),
      optionLang: 'ko',
      answer: ch,
      explain: stepText(step),
      caption: 'Welches Zeichen entsteht daraus?',
    }
  if (step && (!family || r < 0.7))
    return {
      ...base,
      prompt: ch,
      promptLang: 'ko',
      options: options(step.from, sameKind.filter((c) => c !== ch), rng, [...confusables(step.from), ...(family ? [...family.members] : [])]),
      optionLang: 'ko',
      answer: step.from,
      explain: stepText(step),
      caption: 'Aus welchem Zeichen ist es entstanden?',
    }
  const f = family!
  return {
    ...base,
    prompt: ch,
    promptLang: 'ko',
    options: options(f.place, CONSONANT_FAMILIES.map((x) => x.place), rng),
    optionLang: 'latin',
    answer: f.place,
    explain: `${ch} gehört zur Familie ${[...f.members].join(' ')} (${f.place}). ${f.picture}`,
    caption: 'Wo im Mund entsteht dieser Laut?',
  }
}

export function syllableQuestion(s: string, lesson: Extract<Lesson, { kind: 'syllables' }>, rng: Rng): ChoiceQuestion {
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
export function buildQuestion(s: string, lesson: Extract<Lesson, { kind: 'build' }>, rng: Rng): ChoiceQuestion {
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

export function readingQuestion(w: Word, rng: Rng): ChoiceQuestion {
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

/** Bedeutung: meist Koreanisch → Deutsch, manchmal umgekehrt */
export function meaningQuestion(w: Word, words: Word[], rng: Rng, level = 1): ChoiceQuestion {
  const base = { type: 'choice' as const, itemId: `m:${w.ko}`, say: w.ko }
  // Deutsch → Koreanisch (schwerer) erst, wenn man das Wort schon einmal richtig hatte
  if (level >= 1 && rng() < 0.3)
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
export function tilesQuestion(w: Word, pool: Word[], rng: Rng): TilesQuestion {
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

export function pairsQuestion(words: Word[]): PairsQuestion {
  return {
    type: 'pairs',
    itemId: `p:${words.map((w) => w.ko).join('|')}`,
    pairs: words.map((w) => ({ itemId: `m:${w.ko}`, ko: w.ko, de: w.de, emoji: emojiFor(w.ko) })),
    caption: 'Finde die Paare',
  }
}

export function orderQuestion(s: Sentence, all: Sentence[], distractors: number, rng: Rng): OrderQuestion {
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

// ---------- Hören, Lückensätze, Dialoge, Nachsprechen ----------

/** Hörfrage zu ähnlichen Lauten: Silbe hören → die richtige wählen */
export function listenQuestion(syl: string, c: Contrast, rng: Rng): ChoiceQuestion {
  const i = c.syllables.indexOf(syl)
  return {
    type: 'choice',
    itemId: `h:${syl}`,
    prompt: '',
    promptLang: 'ko',
    audio: true,
    options: shuffle(c.syllables, rng),
    optionLang: 'ko',
    answer: syl,
    say: syl,
    explain: `${syl}: ${c.notes[i]}. ${c.hint}`,
    caption: 'Welche Silbe hörst du?',
  }
}

/** Hörfrage zu einem Wort: meist die Schrift wählen, manchmal die Bedeutung */
export function listenWordQuestion(w: Word, words: Word[], rng: Rng): ChoiceQuestion {
  const base = { type: 'choice' as const, itemId: `h:${w.ko}`, prompt: '', promptLang: 'ko' as const, audio: true, say: w.ko }
  if (rng() < 0.6)
    return {
      ...base,
      options: options(w.ko, words.map((x) => x.ko), rng),
      optionLang: 'ko',
      answer: w.ko,
      explain: `${w.rom} – „${w.de}“`,
      caption: 'Welches Wort hörst du?',
    }
  return {
    ...base,
    options: options(w.de, words.map((x) => x.de), rng),
    optionLang: 'latin',
    answer: w.de,
    explain: `${w.ko} – ${w.rom}`,
    caption: 'Was bedeutet das Wort, das du hörst?',
  }
}

/** Diktat: Wort hören und aus Silben zusammensetzen */
export function dictationQuestion(w: Word, pool: Word[], rng: Rng): TilesQuestion {
  return { ...tilesQuestion(w, pool, rng), itemId: `d:${w.ko}`, audio: true, emoji: undefined, explain: `„${w.de}“ – ${w.rom}`, caption: 'Hör zu und setz das Wort zusammen' }
}

/** Ein Satz ohne Satzzeichen am Wortende – zum Vergleichen von Lückenwörtern */
const bare = (s: string) => s.replace(/[.,!?]/g, '')

/**
 * Silbe hören und aus einzelnen Zeichen bauen (Eintrag „hb:간“).
 * Ablenker sind ähnliche Zeichen (ㄱ/ㅋ, ㅓ/ㅗ …) – so muss man genau hinhören.
 */
export function listenBuildQuestion(s: string, lesson: Extract<Lesson, { kind: 'listenBuild' }>, rng: Rng): TilesQuestion {
  const answer = jamoOf(s)
  const near = [...new Set(answer.flatMap(confusables))].filter((c) => BASIC_LETTERS.includes(c) && !answer.includes(c))
  const fill = [...new Set([...lesson.initials, ...lesson.vowels, ...lesson.finals.filter(Boolean)])].filter((c) => !answer.includes(c) && !near.includes(c))
  const extra = [...shuffle(near, rng).slice(0, 2), ...shuffle(fill, rng)].slice(0, 3)
  return {
    type: 'tiles',
    itemId: `hb:${s}`,
    prompt: `${s} – ${romanizeSyllable(s)}`,
    word: s,
    answer,
    tiles: shuffle([...answer, ...extra], rng),
    audio: true,
    say: s,
    explain: `${blockParts(s)} = ${s}`,
    caption: 'Hör zu und bau die Silbe aus den Zeichen',
  }
}

/** Lückensatz: ein Wort fehlt, das passende wählen */
export function clozeQuestion(s: Sentence, all: Sentence[], rng: Rng): ChoiceQuestion {
  // Lieber Inhaltswörter als die erste Anrede ausblenden
  const candidates = s.tokens.map((_, i) => i).filter((i) => s.tokens.length < 3 || i > 0)
  const gap = candidates[Math.floor(rng() * candidates.length)]
  const token = s.tokens[gap]
  const pool = all
    .filter((x) => x !== s)
    .flatMap((x) => x.tokens.map((t) => t.ko))
    .filter((t) => bare(t) !== bare(token.ko) && !s.tokens.some((o) => bare(o.ko) === bare(t)))
  return {
    type: 'choice',
    itemId: `c:${s.ko}`,
    prompt: s.tokens.map((t, i) => (i === gap ? '＿＿' : t.ko)).join(' '),
    promptLang: 'ko',
    sub: `„${s.de}“`,
    options: options(token.ko, pool, rng),
    optionLang: 'ko',
    answer: token.ko,
    say: s.ko,
    explain: `${token.ko} = „${token.de}“`,
    caption: 'Welches Wort fehlt?',
  }
}

/** Dialog: Satz hören und lesen, die passende Antwort wählen – zwei Stimmen */
export function dialogQuestion(d: Dialog, all: Dialog[], rng: Rng): ChoiceQuestion {
  return {
    type: 'choice',
    itemId: `g:${d.a.ko}`,
    prompt: d.a.ko,
    promptLang: 'ko',
    sub: `„${d.a.de}“`,
    options: options(d.b.ko, all.map((x) => x.b.ko), rng),
    optionLang: 'ko',
    answer: d.b.ko,
    say: d.a.ko,
    voice: 'm',
    reply: { say: d.b.ko, voice: 'w' },
    explain: `${d.b.ko} – „${d.b.de}“`,
    caption: 'Was antwortest du?',
  }
}

export function speakQuestion(item: { ko: string; rom?: string; de: string }): SpeakQuestion {
  return { type: 'speak', itemId: `sp:${item.ko}`, ko: item.ko, rom: item.rom, de: item.de, say: item.ko, caption: 'Hör zu und sprich nach' }
}
