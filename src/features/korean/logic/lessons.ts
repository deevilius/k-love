/** Die Lernstufen: Reihenfolge, Voraussetzungen, Bereiche – und was in einer Stufe steckt. */

import {
  CAFE_WORDS,
  CHRISTMAS_DIALOGS,
  CHRISTMAS_SENTENCES,
  CHRISTMAS_WORDS,
  CONTRASTS,
  DAILY_DIALOGS,
  DIALOGS,
  DRAMA_SENTENCES,
  DRAMA_WORDS,
  FAMILY_WORDS,
  FEELING_WORDS,
  FOOD_WORDS,
  HOME_SENTENCES,
  HOME_WORDS,
  NUMBER_WORDS,
  NUMBER_WORDS_2,
  NUMBER_WORDS_3,
  OUTING_SENTENCES,
  POLITE_WORDS,
  SHOPPING_WORDS,
  SINO_WORDS,
  SINO_WORDS_2,
  TENS_WORDS,
  TRAVEL_WORDS,
  WEATHER_WORDS,
  WINTER_DIALOGS,
  WINTER_SENTENCES,
  WINTER_WORDS,
  type Contrast,
  type Dialog,
  type Sentence,
  type Word,
} from '../../../lib/koreanContent'
import { GRAMMAR_TOPICS, type GrammarTopic } from '../../../lib/koreanGrammar'
import { compose, decompose } from './syllables'
import { BASIC_CONSONANTS } from './letters'

// ---------- Lernstufen ----------

export type Lesson =
  | { id: string; title: string; kind: 'letters'; letters: string; requires?: string }
  | { id: string; title: string; kind: 'syllables'; initials: string; vowels: string; finals: string[]; requires?: string }
  | { id: string; title: string; kind: 'words'; requires?: string }
  /** Bedeutung: koreanisches Wort ↔ deutsche Übersetzung */
  | { id: string; title: string; kind: 'meaning'; words: Word[]; requires?: string }
  /** Baukasten: Zeichen zu Silbenblöcken zusammensetzen und zerlegen */
  | { id: string; title: string; kind: 'build'; initials: string; vowels: string; finals: string[]; requires?: string }
  /** Silben antippen: Wörter selbst zusammensetzen */
  | { id: string; title: string; kind: 'spell'; words: Word[]; requires?: string }
  /** Sätze bauen: Wort-Kacheln in die richtige Reihenfolge bringen (distractors: zusätzliche falsche Kacheln) */
  | { id: string; title: string; kind: 'sentences'; sentences: Sentence[]; distractors: number; requires?: string }
  /** Hören: ähnliche Laute unterscheiden (ㄱ/ㅋ/ㄲ …) */
  | { id: string; title: string; kind: 'listen'; contrasts: Contrast[]; requires?: string }
  /** Hören: Wort hören → Schrift oder Bedeutung wählen, dazu Diktat */
  | { id: string; title: string; kind: 'listenWords'; words: Word[]; requires?: string }
  /** Lückensätze: das fehlende Wort einsetzen */
  | { id: string; title: string; kind: 'cloze'; sentences: Sentence[]; requires?: string }
  /** Dialoge: die passende Antwort wählen */
  | { id: string; title: string; kind: 'dialog'; dialogs: Dialog[]; requires?: string }
  /** Nachsprechen (Shadowing): hören, aufnehmen, vergleichen */
  | { id: string; title: string; kind: 'speak'; words: Word[]; sentences: Sentence[]; requires?: string }
  /** Buchstaben-Familien: wie die Zeichen auseinander hervorgehen (Mundstellung, Extrastrich, zweiter Strich) */
  | { id: string; title: string; kind: 'families'; requires?: string }
  /** Silbe hören und aus einzelnen Zeichen bauen */
  | { id: string; title: string; kind: 'listenBuild'; initials: string; vowels: string; finals: string[]; requires?: string }
  /** Grammatik: Endungen an Wörter anhängen, später den ganzen Satz bauen */
  | { id: string; title: string; kind: 'grammar'; topic: GrammarTopic; requires?: string }

const grammar = (id: string) => GRAMMAR_TOPICS.find((t) => t.id === id)!

/**
 * Alle Stufen in der Reihenfolge, in der sie in der Übersicht stehen.
 * Freischaltung und Bestwerte hängen an den IDs. Jede Stufe nennt ihre Voraussetzung ausdrücklich (requires),
 * damit eine neu eingeschobene Stufe nie eine schon freie sperrt. IDs und Voraussetzungen bestehender Stufen nie ändern.
 */
export const LESSONS: Lesson[] = [
  { id: 'vokale1', title: 'Grundvokale', kind: 'letters', letters: 'ㅏㅓㅗㅜㅡㅣ' },
  { id: 'konsonanten1', title: 'Erste Konsonanten', kind: 'letters', letters: 'ㄱㄴㄷㄹㅁㅂㅅㅇ', requires: 'vokale1' },
  { id: 'silben1', title: 'Erste Silben', kind: 'syllables', initials: 'ㄱㄴㄷㄹㅁㅂㅅㅇ', vowels: 'ㅏㅓㅗㅜㅡㅣ', finals: [''], requires: 'konsonanten1' },
  { id: 'hoerbau1', title: 'Silben hören & bauen', kind: 'listenBuild', initials: 'ㄱㄴㄷㄹㅁㅂㅅㅇ', vowels: 'ㅏㅓㅗㅜㅡㅣ', finals: [''], requires: 'silben1' },
  { id: 'konsonanten2', title: 'Behauchte Konsonanten', kind: 'letters', letters: 'ㅈㅊㅋㅌㅍㅎ', requires: 'silben1' },
  { id: 'vokale2', title: 'Vokale mit j', kind: 'letters', letters: 'ㅑㅕㅛㅠㅐㅔ', requires: 'konsonanten2' },
  { id: 'familien', title: 'Buchstaben-Familien', kind: 'families', requires: 'vokale2' },
  { id: 'batchim', title: 'Schlusskonsonanten', kind: 'syllables', initials: BASIC_CONSONANTS, vowels: 'ㅏㅓㅗㅜㅡㅣㅑㅕㅛㅠㅐㅔ', finals: [...'ㄱㄴㄹㅁㅂㅇ'], requires: 'vokale2' },
  {
    id: 'hoerbau2',
    title: 'Hören & bauen mit Schlusskonsonant',
    kind: 'listenBuild',
    initials: BASIC_CONSONANTS,
    vowels: 'ㅏㅓㅗㅜㅡㅣㅑㅕㅛㅠㅐㅔ',
    finals: ['', ...'ㄱㄴㄹㅁㅂㅇ'],
    requires: 'batchim',
  },
  { id: 'woerter', title: 'Drama-Wörter', kind: 'words', requires: 'batchim' },
  { id: 'doppelt', title: 'Doppelkonsonanten', kind: 'letters', letters: 'ㄲㄸㅃㅆㅉ', requires: 'batchim' },
  { id: 'vokale3', title: 'Zusammengesetzte Vokale', kind: 'letters', letters: 'ㅒㅖㅘㅙㅚㅝㅞㅟㅢ', requires: 'doppelt' },
  { id: 'bauen', title: 'Silben-Baukasten', kind: 'build', initials: 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅎ', vowels: 'ㅏㅓㅗㅜㅡㅣㅑㅕㅛㅠ', finals: ['', ...'ㄱㄴㄹㅁㅂㅇ'], requires: 'batchim' },
  { id: 'bedeutung', title: 'Was heißt das?', kind: 'meaning', words: DRAMA_WORDS, requires: 'woerter' },
  { id: 'hoeflich', title: 'Höflich & Alltag', kind: 'meaning', words: POLITE_WORDS, requires: 'bedeutung' },
  { id: 'essen', title: 'Essen & Trinken', kind: 'meaning', words: FOOD_WORDS, requires: 'bedeutung' },
  { id: 'gefuehle', title: 'Gefühle', kind: 'meaning', words: FEELING_WORDS, requires: 'bedeutung' },
  { id: 'zahlen', title: 'Zählen 1–10', kind: 'meaning', words: NUMBER_WORDS, requires: 'bedeutung' },
  { id: 'zahlen2', title: 'Zählen 11–20', kind: 'meaning', words: NUMBER_WORDS_2, requires: 'zahlen' },
  { id: 'zahlen3', title: 'Zehner bis 100', kind: 'meaning', words: TENS_WORDS, requires: 'zahlen2' },
  { id: 'zahlen4', title: 'Zählen 21–99', kind: 'meaning', words: NUMBER_WORDS_3, requires: 'zahlen3' },
  { id: 'sino1', title: 'Geld & Datum: 1–10', kind: 'meaning', words: SINO_WORDS, requires: 'zahlen' },
  { id: 'sino2', title: 'Geld & Datum: 11–100', kind: 'meaning', words: SINO_WORDS_2, requires: 'sino1' },
  { id: 'antippen', title: 'Wörter schreiben', kind: 'spell', words: DRAMA_WORDS, requires: 'woerter' },
  { id: 'saetze1', title: 'Erste Drama-Sätze', kind: 'sentences', sentences: DRAMA_SENTENCES.filter((s) => s.tokens.length <= 3), distractors: 0, requires: 'bedeutung' },
  { id: 'saetze2', title: 'Längere Sätze', kind: 'sentences', sentences: DRAMA_SENTENCES.filter((s) => s.tokens.length >= 4), distractors: 1, requires: 'saetze1' },
  { id: 'hoeren1', title: 'Laute unterscheiden', kind: 'listen', contrasts: CONTRASTS, requires: 'doppelt' },
  { id: 'hoeren2', title: 'Wörter hören', kind: 'listenWords', words: DRAMA_WORDS, requires: 'bedeutung' },
  { id: 'cafe', title: 'Café & Alltag', kind: 'meaning', words: CAFE_WORDS, requires: 'hoeflich' },
  { id: 'familie', title: 'Familie & Anrede', kind: 'meaning', words: FAMILY_WORDS, requires: 'bedeutung' },
  { id: 'reisen', title: 'Reisen & Wege', kind: 'meaning', words: TRAVEL_WORDS, requires: 'bedeutung' },
  { id: 'einkaufen', title: 'Einkaufen & Kleidung', kind: 'meaning', words: SHOPPING_WORDS, requires: 'reisen' },
  { id: 'wetter', title: 'Wetter & Natur', kind: 'meaning', words: WEATHER_WORDS, requires: 'bedeutung' },
  { id: 'zuhause', title: 'Zuhause & Tagesablauf', kind: 'meaning', words: HOME_WORDS, requires: 'wetter' },
  { id: 'winter', title: 'Winter & Dates', kind: 'meaning', words: WINTER_WORDS, requires: 'bedeutung' },
  { id: 'luecken', title: 'Lückensätze', kind: 'cloze', sentences: DRAMA_SENTENCES, requires: 'saetze1' },
  { id: 'dialoge1', title: 'Dialoge', kind: 'dialog', dialogs: DIALOGS, requires: 'saetze1' },
  { id: 'gram-ist', title: '„Das ist …“', kind: 'grammar', topic: grammar('gram-ist'), requires: 'saetze1' },
  { id: 'gram-thema', title: 'Worüber rede ich?', kind: 'grammar', topic: grammar('gram-thema'), requires: 'gram-ist' },
  { id: 'gram-subjekt', title: 'Wer oder was?', kind: 'grammar', topic: grammar('gram-subjekt'), requires: 'gram-thema' },
  { id: 'gram-objekt', title: 'Womit tue ich etwas?', kind: 'grammar', topic: grammar('gram-objekt'), requires: 'gram-subjekt' },
  { id: 'gram-ort', title: 'Wo und wohin?', kind: 'grammar', topic: grammar('gram-ort'), requires: 'gram-objekt' },
  { id: 'saetze3', title: 'Sätze: Unterwegs & Einkaufen', kind: 'sentences', sentences: OUTING_SENTENCES, distractors: 0, requires: 'einkaufen' },
  { id: 'saetze4', title: 'Sätze: Wetter & Zuhause', kind: 'sentences', sentences: HOME_SENTENCES, distractors: 0, requires: 'zuhause' },
  { id: 'dialoge2', title: 'Alltagsdialoge', kind: 'dialog', dialogs: DAILY_DIALOGS, requires: 'saetze4' },
  { id: 'wintersaetze', title: 'Sätze: Winter zu zweit', kind: 'sentences', sentences: WINTER_SENTENCES, distractors: 0, requires: 'winter' },
  { id: 'winterdialoge', title: 'Winterdialoge', kind: 'dialog', dialogs: WINTER_DIALOGS, requires: 'wintersaetze' },
  {
    id: 'nachsprechen',
    title: 'Nachsprechen',
    kind: 'speak',
    words: POLITE_WORDS,
    sentences: DRAMA_SENTENCES.filter((s) => s.tokens.length <= 3),
    requires: 'hoeflich',
  },
  // Weihnachtsspecial: bleibt das ganze Jahr, in der Weihnachtszeit hervorgehoben (XMAS_LESSONS)
  { id: 'weihnachten', title: 'Weihnachten', kind: 'meaning', words: CHRISTMAS_WORDS, requires: 'bedeutung' },
  { id: 'weihnachtssaetze', title: 'Weihnachtsgrüße', kind: 'sentences', sentences: CHRISTMAS_SENTENCES, distractors: 0, requires: 'weihnachten' },
  { id: 'weihnachtsdialoge', title: 'Weihnachtsdialoge', kind: 'dialog', dialogs: CHRISTMAS_DIALOGS, requires: 'weihnachtssaetze' },
  // Schreiben: ohne die ganz langen Wörter (화이트 크리스마스), sonst passen die Kacheln nicht
  { id: 'weihnachtsschreiben', title: 'Weihnachtswörter schreiben', kind: 'spell', words: CHRISTMAS_WORDS.filter((w) => w.ko.replace(/ /g, '').length <= 7), requires: 'weihnachten' },
  { id: 'weihnachtshoeren', title: 'Weihnachtswörter hören', kind: 'listenWords', words: CHRISTMAS_WORDS, requires: 'weihnachten' },
  { id: 'weihnachtsluecken', title: 'Weihnachts-Lückensätze', kind: 'cloze', sentences: CHRISTMAS_SENTENCES, requires: 'weihnachtssaetze' },
]

/**
 * Die Stufen des Weihnachtsspecials. Sie stehen nicht im normalen Lernweg, sondern im eigenen Bereich
 * „Weihnachtsspecial“, der nur in der Weihnachtszeit zu sehen ist. Darum zählen sie nicht für Bereiche,
 * Boss, Abzeichen und „Als Nächstes“ – so ändert sich nichts, wenn der Bereich ausgeblendet ist. Bestwerte bleiben gespeichert.
 */
export const XMAS_LESSONS = ['weihnachten', 'weihnachtssaetze', 'weihnachtsdialoge', 'weihnachtsschreiben', 'weihnachtshoeren', 'weihnachtsluecken']

/** Gehört die Stufe zu einem Special (eigener Bereich, nicht im Lernweg)? */
export const isSpecial = (l: Lesson) => XMAS_LESSONS.includes(l.id)

/** Die Stufen des normalen Lernwegs */
export const CORE_LESSONS = LESSONS.filter((l) => !isSpecial(l))

/** Die Stufen des Weihnachtsspecials, in Lernreihenfolge */
export const SPECIAL_LESSONS = LESSONS.filter(isSpecial)

export type LessonGroup = 'read' | 'understand' | 'drama' | 'grammar' | 'hear'

/** Stufen zum Lesen (Zeichen, Silben, Wörter), zum Verstehen (Wörter), für ganze Drama-Sätze, Grammatik und zum Hören & Sprechen */
export const lessonGroup = (l: Lesson): LessonGroup =>
  l.kind === 'sentences' || l.kind === 'cloze' || l.kind === 'dialog'
    ? 'drama'
    : l.kind === 'meaning' || l.kind === 'spell'
      ? 'understand'
      : l.kind === 'listen' || l.kind === 'listenWords' || l.kind === 'speak'
        ? 'hear'
        : l.kind === 'grammar'
          ? 'grammar'
          : 'read'

export const ROUND_SIZE = 10
/** So viele richtige Antworten in einer Runde schalten die nächste Stufe frei */
export const PASS_SCORE = 8
/** Ab dieser Stufe gilt ein Zeichen als „sicher“ */
export const KNOWN_LEVEL = 3
export const MAX_LEVEL = 5

// ---------- Was in einer Stufe steckt ----------

type BlockLesson = Extract<Lesson, { kind: 'syllables' | 'build' | 'listenBuild' }>

export const allBlocks = (l: BlockLesson) => {
  const all: string[] = []
  for (const i of l.initials) for (const v of l.vowels) for (const f of l.finals) all.push(compose(i, v, f))
  return all
}

export const inBlocks = (l: BlockLesson, s: string) => {
  const d = decompose(s)
  return !!d && l.initials.includes(d.initial) && l.vowels.includes(d.vowel) && l.finals.includes(d.final)
}

/** Blöcke, die sich in genau einem Bestandteil unterscheiden */
export function blockVariants(s: string, l: BlockLesson): string[] {
  const p = decompose(s)!
  const variants = new Set<string>()
  for (const i of l.initials) variants.add(compose(i, p.vowel, p.final))
  for (const v of l.vowels) variants.add(compose(p.initial, v, p.final))
  for (const f of [...l.finals, '']) variants.add(compose(p.initial, p.vowel, f))
  variants.delete(s)
  return [...variants]
}

export const speakItems = (l: Extract<Lesson, { kind: 'speak' }>) => [...l.words, ...l.sentences.map((s) => ({ ko: s.ko, de: s.de }))]
export const contrastSyllables = (l: Extract<Lesson, { kind: 'listen' }>) => l.contrasts.flatMap((c) => c.syllables.map((syl) => ({ syl, c })))

export const lessonsOf = <K extends Lesson['kind']>(kind: K) => LESSONS.filter((l): l is Extract<Lesson, { kind: K }> => l.kind === kind)

export const allWords = (): Word[] => {
  const seen = new Map<string, Word>()
  for (const w of [...DRAMA_WORDS, ...LESSONS.flatMap((l) => ('words' in l ? l.words : []))]) if (!seen.has(w.ko)) seen.set(w.ko, w)
  return [...seen.values()]
}
