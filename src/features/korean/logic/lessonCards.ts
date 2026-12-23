/** Lernkarten (vor dem Quiz). */

import { DRAMA_WORDS, emojiFor, type Sentence, type Word } from '../../../lib/koreanContent'
import { letter, CONSONANT_FAMILIES, LETTER_STEPS, stepText } from './letters'
import type { Lesson } from './lessons'

// ---------- Buchstaben-Familien ----------

/** Lernkarten der Familien-Stufe: je Konsonanten-Familie eine, dazu die Vokal-Regeln */
export function familyCards(): LessonCard[] {
  const say = (chars: string) => [...chars].map((c) => letter(c)!.say).join(' ')
  const gloss = (chars: string) => [...chars].map((c) => ({ ko: c, de: letter(c)!.rom, say: letter(c)!.say }))
  const consonants: LessonCard[] = CONSONANT_FAMILIES.map((f) => {
    const steps = LETTER_STEPS.filter((s) => f.members.includes(s.to))
    return {
      key: `f:${f.base}`,
      ko: [...f.members].join(' '),
      de: f.place,
      hint: [f.picture, ...steps.map(stepText)].join(' '),
      say: say(f.members),
      gloss: gloss(f.members),
    }
  })
  const vowelJ = LETTER_STEPS.filter((s) => s.add === 'ein zweiter Strich')
  const vowelI = LETTER_STEPS.filter((s) => s.add === 'ein ㅣ dahinter')
  return [
    ...consonants,
    {
      key: 'f:vokale',
      ko: 'ㅡ ㅣ ㅏ ㅗ',
      de: 'Erde, Mensch und Himmel',
      hint: 'Alle Vokale bestehen aus drei Bausteinen: dem flachen Strich ㅡ (die Erde), dem aufrechten ㅣ (der Mensch) und einem kurzen Strich (die Sonne am Himmel). Steht der kurze Strich rechts oder oben (ㅏ ㅗ), klingt der Vokal hell, links oder unten (ㅓ ㅜ) dunkler.',
      say: say('ㅡㅣㅏㅗ'),
      gloss: gloss('ㅡㅣㅏㅓㅗㅜ'),
    },
    {
      key: 'f:j',
      ko: vowelJ.map((s) => `${s.from}→${s.to}`).join(' '),
      de: 'Zweiter Strich = j davor',
      hint: vowelJ.map(stepText).join(' '),
      say: say(vowelJ.map((s) => s.to).join('')),
      gloss: gloss(vowelJ.map((s) => s.to).join('')),
    },
    {
      key: 'f:i',
      ko: vowelI.map((s) => `${s.from}+ㅣ=${s.to}`).join(' '),
      de: 'ㅣ dahinter = ä und e',
      hint: vowelI.map(stepText).join(' '),
      say: say(vowelI.map((s) => s.to).join('')),
      gloss: gloss(vowelI.map((s) => s.to).join('')),
    },
  ]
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
  /** Sätze: jedes Wort mit Bedeutung (say: was beim Antippen vorgelesen wird, sonst ko) */
  gloss?: { ko: string; de: string; say?: string }[]
}

const wordCard = (w: Word): LessonCard => ({ key: w.ko, ko: w.ko, rom: w.rom, de: w.de, hint: w.hint, emoji: emojiFor(w.ko), say: w.ko })
const sentenceCard = (s: Sentence): LessonCard => ({ key: s.ko, ko: s.ko, de: s.de, say: s.ko, gloss: s.tokens })

/**
 * Alles, was eine Stufe abfragt – zum Lernen vor der ersten Runde.
 * Silben-, Baukasten- und Hören-&-bauen-Stufen haben keine Karten: Sie setzen nur gelernte Zeichen zusammen und werden mit Beispielen erklärt.
 */
export function lessonCards(lesson: Lesson): LessonCard[] {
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
    case 'listenWords':
      return lesson.words.map(wordCard)
    case 'sentences':
    case 'cloze':
      return lesson.sentences.map(sentenceCard)
    case 'listen':
      return lesson.contrasts.map((c) => ({
        key: c.syllables.join(''),
        ko: c.syllables.join(' · '),
        hint: c.hint,
        say: c.syllables[0],
        gloss: c.syllables.map((s, i) => ({ ko: s, de: c.notes[i] })),
      }))
    case 'dialog':
      return lesson.dialogs.map((d) => ({ key: d.a.ko, ko: d.a.ko, de: d.a.de, say: d.a.ko, gloss: [d.a, d.b] }))
    case 'speak':
      return [...lesson.words.map(wordCard), ...lesson.sentences.map(sentenceCard)]
    case 'families':
      return familyCards()
    case 'grammar':
      return [
        ...lesson.topic.rules.map((r) => ({ key: `regel:${r.form}`, ko: `-${r.form}`, de: r.de, hint: r.hint, say: r.example.ko, gloss: r.example.tokens })),
        ...lesson.topic.items.map(sentenceCard),
      ]
    default:
      return []
  }
}
