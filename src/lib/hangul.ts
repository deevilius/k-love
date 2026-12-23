/**
 * Hangul-Trainer: Zeichen, Lernstufen, Fragen und Fortschritt.
 * Alles hier ist rein (ohne Datenbank), damit es sich testen lässt.
 */

import { localDay } from './util'
import { normalizeSpoken, type SpeechVoice } from './clip'
import { addDays, cardFromLevel, LEVEL_DAYS, levelFor, review, type Grade, type SrsCard } from './srs'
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
  emojiFor,
  type Contrast,
  type Dialog,
  type Sentence,
  type Word,
} from './koreanContent'
import { ENDING_PAIRS, ENDING_ROLE, GRAMMAR_TOPICS, type GrammarItem, type GrammarSentence, type GrammarTopic } from './koreanGrammar'
import { SCENES } from './koreanScenes'
import { STORIES } from './koreanStories'
import type { GameState } from './gamify'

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

// ---------- Wörter ----------

export {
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
  emojiFor,
  type Contrast,
  type Dialog,
  type Sentence,
  type Word,
} from './koreanContent'
export { addDays } from './srs'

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

const BASIC_CONSONANTS = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'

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
const MAX_LEVEL = 5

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
  /** Hörfrage: Die Frage wird nicht gezeigt, nur vorgespielt */
  audio?: boolean
  /** Kleine Zeile unter der Frage (z. B. die Übersetzung) */
  sub?: string
  /** Stimme für say (Dialoge: zwei Stimmen) */
  voice?: SpeechVoice
  /** Nach der Antwort zusätzlich vorlesen (Dialoge: die Antwort mit der anderen Stimme) */
  reply?: { say: string; voice: SpeechVoice }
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
  /** Diktat: Das Wort wird nur vorgespielt, die Bedeutung bleibt verborgen */
  audio?: boolean
}

/** Nachsprechen: hören, selbst sprechen, vergleichen und sich selbst bewerten */
export interface SpeakQuestion extends QuestionBase {
  type: 'speak'
  ko: string
  rom?: string
  de: string
  say: string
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

/** Endungen anhängen: Kacheln an die Wörter im Satz setzen */
export interface AttachQuestion extends QuestionBase {
  type: 'attach'
  /** Deutscher Satz */
  prompt: string
  sentence: string
  /** Wörter des Satzes; gap: an dieses Wort gehört eine Endung (ko ist dann das Wort ohne Endung) */
  words: { ko: string; gap: boolean }[]
  /** Richtige Endungen, in der Reihenfolge der Lücken */
  answer: string[]
  tiles: string[]
  /** Jedes Wort mit Bedeutung – für die Auflösung */
  gloss: { ko: string; de: string }[]
}

export type Question = ChoiceQuestion | TilesQuestion | PairsQuestion | OrderQuestion | SpeakQuestion | AttachQuestion

/** Lösung als Text, z. B. für „Richtig wäre: …“ */
export const answerText = (q: Question): string =>
  q.type === 'choice' ? q.answer : q.type === 'tiles' ? q.word : q.type === 'order' || q.type === 'attach' ? q.sentence : q.type === 'speak' ? q.ko : ''

/** Selbst bauen oder sprechen (Abrufen statt Wiedererkennen) – zählt mehr */
export const isProduction = (q: Question) => q.type === 'tiles' || q.type === 'order' || q.type === 'attach' || q.type === 'speak'

/** Herzen für eine richtige Antwort: Selbst-Zusammensetzen ist schwerer als Auswählen */
export const pointsFor = (q: Question) => (isProduction(q) ? 2 : 1)

/** Hörfragen (für Fähigkeit, Quests und XP) */
export const isListening = (q: Question) => (q.type === 'choice' || q.type === 'tiles') && !!q.audio

/** Bis zu dieser Antwortzeit gilt eine richtige Antwort als schnell und sicher (srs.ts) */
export const fastMs = (q: Question) => (q.type === 'tiles' || q.type === 'attach' ? 7000 : q.type === 'order' ? 10000 : 3000) + (isListening(q) ? 1500 : 0)

export type Rng = () => number

const shuffle = <T>(list: T[], rng: Rng): T[] => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Antworten je Auswahlfrage – je nach Schwierigkeit 3, 4 oder 5.
 * Wird nur während makeRound/makeMix umgestellt (withDifficulty), sonst immer 4.
 */
let optionCount = 4
const OPTION_COUNT: Record<Difficulty, number> = { easy: 3, normal: 4, hard: 5 }

/** max: höchstens so viele Antworten (Schrift-Stufen: 4, damit Hangul in Ruhe sitzen kann) */
function withDifficulty<T>(d: Difficulty, fn: () => T, max = Infinity): T {
  const before = optionCount
  optionCount = Math.min(max, OPTION_COUNT[d])
  try {
    return fn()
  } finally {
    optionCount = before
  }
}

/** Antwort + verschiedene Ablenker, gemischt. prefer: Ablenker, die auf jeden Fall dabei sein sollen (höchstens zwei) */
function options(answer: string, pool: string[], rng: Rng, prefer: string[] = []): string[] {
  const n = optionCount
  const preferred = shuffle([...new Set(prefer.filter((x) => x !== answer && pool.includes(x)))], rng).slice(0, Math.min(2, n - 1))
  const rest = shuffle([...new Set(pool.filter((x) => x !== answer && !preferred.includes(x)))], rng)
  return shuffle([answer, ...[...preferred, ...rest].slice(0, n - 1)], rng)
}

/** Zeichen, die man leicht verwechselt – kommen als Ablenker bevorzugt dran (Kontrast schärft den Blick) */
const CONFUSABLE = ['ㄱㅋㄲ', 'ㄷㅌㄸ', 'ㅂㅍㅃ', 'ㅈㅊㅉ', 'ㅅㅆ', 'ㄴㄹ', 'ㅓㅗ', 'ㅜㅡ', 'ㅏㅓ', 'ㅐㅔ', 'ㅑㅕ', 'ㅕㅛ', 'ㅛㅠ', 'ㅒㅖ', 'ㅙㅚㅞ', 'ㅘㅝ']
export const confusables = (ch: string) => [...new Set(CONFUSABLE.filter((g) => g.includes(ch)).flatMap((g) => [...g]))].filter((c) => c !== ch)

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

// ---------- Buchstaben-Familien ----------

/** Eine Konsonanten-Familie: Zeichen, die an derselben Stelle im Mund entstehen */
export interface ConsonantFamily {
  /** Grundform – sie zeigt die Mundstellung */
  base: string
  /** Alle Zeichen der Familie (Grundstufe, ohne Doppelkonsonanten) */
  members: string
  /** Wo im Mund, kurz (auch Antwort im Quiz) */
  place: string
  /** Was die Grundform abbildet */
  picture: string
}

export const CONSONANT_FAMILIES: ConsonantFamily[] = [
  { base: 'ㄱ', members: 'ㄱㅋ', place: 'Zunge hinten', picture: 'ㄱ zeigt die Zunge von der Seite: Hinten hebt sie sich an den Gaumen.' },
  { base: 'ㄴ', members: 'ㄴㄷㅌㄹ', place: 'Zungenspitze', picture: 'ㄴ zeigt die Zungenspitze, die oben hinter die Zähne tippt. ㄹ gehört dazu, sieht aber eigen aus.' },
  { base: 'ㅁ', members: 'ㅁㅂㅍ', place: 'Lippen', picture: 'ㅁ ist der geschlossene Mund.' },
  { base: 'ㅅ', members: 'ㅅㅈㅊ', place: 'Zähne', picture: 'ㅅ ist ein Zahn – die Luft zischt daran vorbei.' },
  { base: 'ㅇ', members: 'ㅇㅎ', place: 'Rachen', picture: 'ㅇ ist der offene Rachen.' },
]

/** Wie ein Zeichen aus einem anderen entsteht */
export interface LetterStep {
  from: string
  to: string
  /** Was dazukommt, z. B. „ein Strich“ */
  add: string
  /** Was das am Klang ändert */
  effect: string
}

export const LETTER_STEPS: LetterStep[] = [
  { from: 'ㄱ', to: 'ㅋ', add: 'ein Strich', effect: 'mit Hauch' },
  { from: 'ㄴ', to: 'ㄷ', add: 'ein Strich obendrauf', effect: 'die Zunge schließt kurz ab' },
  { from: 'ㄷ', to: 'ㅌ', add: 'ein Strich', effect: 'mit Hauch' },
  { from: 'ㅁ', to: 'ㅂ', add: 'zwei Striche nach oben', effect: 'die Lippen springen auf' },
  { from: 'ㅂ', to: 'ㅍ', add: 'ein Strich', effect: 'mit Hauch' },
  { from: 'ㅅ', to: 'ㅈ', add: 'ein Strich obendrauf', effect: 'aus „s“ wird „dsch“' },
  { from: 'ㅈ', to: 'ㅊ', add: 'ein Strich', effect: 'mit Hauch' },
  { from: 'ㅇ', to: 'ㅎ', add: 'ein Hut', effect: 'aus dem Rachen kommt ein Hauch: h' },
  { from: 'ㅏ', to: 'ㅑ', add: 'ein zweiter Strich', effect: 'ein j davor: ja' },
  { from: 'ㅓ', to: 'ㅕ', add: 'ein zweiter Strich', effect: 'ein j davor: jo (offen)' },
  { from: 'ㅗ', to: 'ㅛ', add: 'ein zweiter Strich', effect: 'ein j davor: jo' },
  { from: 'ㅜ', to: 'ㅠ', add: 'ein zweiter Strich', effect: 'ein j davor: ju' },
  { from: 'ㅏ', to: 'ㅐ', add: 'ein ㅣ dahinter', effect: 'aus a wird ä' },
  { from: 'ㅓ', to: 'ㅔ', add: 'ein ㅣ dahinter', effect: 'aus offenem o wird e' },
]

/** Doppelkonsonanten: doppelt geschrieben = hart und angespannt (für Einführung und Tafel, nicht im Familien-Quiz) */
export const DOUBLE_STEPS: [string, string][] = [
  ['ㄱ', 'ㄲ'],
  ['ㄷ', 'ㄸ'],
  ['ㅂ', 'ㅃ'],
  ['ㅅ', 'ㅆ'],
  ['ㅈ', 'ㅉ'],
]

export const familyOf = (ch: string) => CONSONANT_FAMILIES.find((f) => f.members.includes(ch))
const stepTo = (ch: string) => LETTER_STEPS.find((s) => s.to === ch)

/** Alles, was die Familien-Stufe abfragt: jeder Konsonant (Mundstellung) und jedes abgeleitete Zeichen */
export const FAMILY_ITEMS: string[] = [...new Set([...CONSONANT_FAMILIES.flatMap((f) => [...f.members]), ...LETTER_STEPS.map((s) => s.to)])]

const BASIC_LETTERS = [...BASIC_CONSONANTS, ...'ㅏㅓㅗㅜㅡㅣㅑㅕㅛㅠㅐㅔ']

const stepText = (s: LetterStep) => `${s.from} + ${s.add} = ${s.to}: ${s.effect}.`

/**
 * Frage zu einem Zeichen der Familien-Stufe (Eintrag „f:ㅋ“). Je nach Zeichen und Zufall:
 * Was entsteht aus ㄱ + Strich? · Aus welchem Zeichen ist ㅋ entstanden? · Wo im Mund entsteht ㅋ?
 */
function familyQuestion(ch: string, rng: Rng): ChoiceQuestion {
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

/** Lernkarten der Familien-Stufe: je Konsonanten-Familie eine, dazu die Vokal-Regeln */
function familyCards(): LessonCard[] {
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

type BlockLesson = Extract<Lesson, { kind: 'syllables' | 'build' | 'listenBuild' }>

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

/** Bedeutung: meist Koreanisch → Deutsch, manchmal umgekehrt */
function meaningQuestion(w: Word, words: Word[], rng: Rng, level = 1): ChoiceQuestion {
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

// ---------- Hören, Lückensätze, Dialoge, Nachsprechen ----------

/** Hörfrage zu ähnlichen Lauten: Silbe hören → die richtige wählen */
function listenQuestion(syl: string, c: Contrast, rng: Rng): ChoiceQuestion {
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
function listenWordQuestion(w: Word, words: Word[], rng: Rng): ChoiceQuestion {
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
function dictationQuestion(w: Word, pool: Word[], rng: Rng): TilesQuestion {
  return { ...tilesQuestion(w, pool, rng), itemId: `d:${w.ko}`, audio: true, emoji: undefined, explain: `„${w.de}“ – ${w.rom}`, caption: 'Hör zu und setz das Wort zusammen' }
}

/** Ein Satz ohne Satzzeichen am Wortende – zum Vergleichen von Lückenwörtern */
const bare = (s: string) => s.replace(/[.,!?]/g, '')

/**
 * Silbe hören und aus einzelnen Zeichen bauen (Eintrag „hb:간“).
 * Ablenker sind ähnliche Zeichen (ㄱ/ㅋ, ㅓ/ㅗ …) – so muss man genau hinhören.
 */
function listenBuildQuestion(s: string, lesson: Extract<Lesson, { kind: 'listenBuild' }>, rng: Rng): TilesQuestion {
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
function clozeQuestion(s: Sentence, all: Sentence[], rng: Rng): ChoiceQuestion {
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
function dialogQuestion(d: Dialog, all: Dialog[], rng: Rng): ChoiceQuestion {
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

function speakQuestion(item: { ko: string; rom?: string; de: string }): SpeakQuestion {
  return { type: 'speak', itemId: `sp:${item.ko}`, ko: item.ko, rom: item.rom, de: item.de, say: item.ko, caption: 'Hör zu und sprich nach' }
}

// ---------- Grammatik: Endungen ----------

/** Endet das Wort auf einen Schlusskonsonanten? */
export const endsWithConsonant = (word: string) => !!decompose(word[word.length - 1])?.final

const endingPair = (end: string) => ENDING_PAIRS.find((x) => x.includes(end))

/** Warum gehört diese Endung an dieses Wort? „물 endet auf einen Konsonanten → 을“ */
export function endingReason(stem: string, end: string): string {
  if (!endingPair(end)) return `${end} ${ENDING_ROLE[end]}`
  return `${stem} endet auf einen ${endsWithConsonant(stem) ? 'Konsonanten' : 'Vokal'} → ${end}`
}

/** Warum passt die gewählte Endung nicht? Falsche Form oder falsche Aufgabe. Warum die richtige passt, steht in explain (endingReason). */
function endingMistake(stem: string, given: string, right: string): string {
  const pair = endingPair(right)
  if (pair?.includes(given)) return `${stem}${given}: ${given} steht nach einem ${pair[0] === given ? 'Konsonanten' : 'Vokal'}.`
  const wrong = `${stem}${given}: ${given} ${ENDING_ROLE[given]}.`
  return pair ? `${wrong} Gesucht ist ${right} – das ${ENDING_ROLE[right]}.` : wrong
}

/** Fehler in einem gebauten Satz: das erste Wort mit einer anderen Endung */
function sentenceMistake(s: GrammarSentence, given: string): string | undefined {
  const words = given.split(' ')
  for (const t of s.tokens) {
    if (!t.stem || !t.end || words.includes(t.ko)) continue
    const end = words.find((w) => w.startsWith(t.stem!) && ENDING_ROLE[w.slice(t.stem!.length)])?.slice(t.stem.length)
    if (end) return endingMistake(t.stem, end, t.end)
  }
  return undefined
}

const grammarId = (topic: GrammarTopic, s: GrammarSentence) => `gr:${topic.id}/${s.ko}`
const gapsOf = (s: GrammarSentence) => s.tokens.filter((t) => t.end !== undefined)

function findGrammar(key: string): { topic: GrammarTopic; item: GrammarItem } | undefined {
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
function grammarQuestion(topic: GrammarTopic, s: GrammarItem, level: number, rng: Rng): AttachQuestion | OrderQuestion {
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

function grammarRound(lesson: Extract<Lesson, { kind: 'grammar' }>, p: HangulProgress, rng: Rng): Question[] {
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

const speakItems = (l: Extract<Lesson, { kind: 'speak' }>) => [...l.words, ...l.sentences.map((s) => ({ ko: s.ko, de: s.de }))]
const contrastSyllables = (l: Extract<Lesson, { kind: 'listen' }>) => l.contrasts.flatMap((c) => c.syllables.map((syl) => ({ syl, c })))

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

/** Neue Einträge in kleinen Schritten: alle schon geübten, dazu die kürzesten neuen (für Sätze) */
function gentlePool<T>(items: T[], idOf: (t: T) => string, size: (t: T) => number, p: HangulProgress): T[] {
  const seen = items.filter((t) => p.items[idOf(t)] !== undefined)
  const fresh = items.filter((t) => p.items[idOf(t)] === undefined).sort((a, b) => size(a) - size(b))
  return [...seen, ...fresh.slice(0, Math.max(4, ROUND_SIZE - seen.length))]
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

// ---------- Wiederholung über alle Stufen ----------

const lessonsOf = <K extends Lesson['kind']>(kind: K) => LESSONS.filter((l): l is Extract<Lesson, { kind: K }> => l.kind === kind)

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

// ---------- Fehler verstehen ----------

const allWords = (): Word[] => {
  const seen = new Map<string, Word>()
  for (const w of [...DRAMA_WORDS, ...LESSONS.flatMap((l) => ('words' in l ? l.words : []))]) if (!seen.has(w.ko)) seen.set(w.ko, w)
  return [...seen.values()]
}

/**
 * Warum war die Antwort falsch? Ein kurzer Satz zur gewählten Antwort – Fehler werden zur Lerngelegenheit.
 * Undefiniert, wenn es nichts Hilfreiches zu sagen gibt.
 */
export function whyWrong(q: Question, given: string | undefined): string | undefined {
  if (!given || given === answerText(q)) return undefined
  const [prefix, key] = splitItem(q.itemId)
  if (prefix === 'gr') {
    const item = findGrammar(key)?.item
    if (!item) return undefined
    if (q.type !== 'choice') return sentenceMistake(item, given)
    const [gap] = gapsOf(item)
    return endingMistake(gap.stem!, given, gap.end!)
  }
  if (q.type === 'choice') {
    // Silbe lesen: Welche Silbe hat man gelesen, und welcher Teil ist anders?
    if (prefix === '' && !letter(key)) {
      const lesson = lessonsOf('syllables').find((x) => inBlocks(x, key))
      const read = lesson && blockVariants(key, lesson).find((v) => romanizeSyllable(v) === given)
      return read && `${given} wäre ${read}. ${key}: ${partDiff(read, key)}.`
    }
    // Baukasten: gewählter Block oder gewählte Teile
    if (prefix === 'b') {
      const parts = given.split(' + ')
      const block = decompose(given) ? given : parts.length >= 2 ? tryBlock(parts) : undefined
      return block && block !== key ? `${q.answer === key ? `Richtig ist ${key}` : `${given} ergibt ${block}`}: ${partDiff(block, key)}.` : undefined
    }
    if (prefix === '' && letter(q.itemId)) {
      const l = LETTERS.find((x) => x.ch === given || x.rom === given)
      // Die Wahl selbst steht schon daneben – hier nur, was sie bedeutet
      return l && `${l.ch} = ${l.rom}: ${l.hint}`
    }
    if (prefix === 'h') {
      const l = LETTERS.find((x) => x.say === given)
      if (q.optionLang === 'ko' && decompose(given)) return `${given} klingt „${romanizeSyllable(given)}“${l ? ` – ${l.hint}` : ''}`
    }
    if (prefix === 'f') {
      const l = LETTERS.find((x) => x.ch === given)
      if (l) return `${l.ch} = ${l.rom}${familyOf(l.ch) ? ` – Familie ${[...familyOf(l.ch)!.members].join(' ')} (${familyOf(l.ch)!.place})` : ''}`
      const f = CONSONANT_FAMILIES.find((x) => x.place === given)
      return f && `${f.place}: ${[...f.members].join(' ')}`
    }
    if (prefix === 'g') {
      const d = lessonsOf('dialog')
        .flatMap((l) => l.dialogs)
        .find((x) => x.b.ko === given)
      return d && `„${given}“ heißt „${d.b.de}“ – das passt zu „${d.a.ko}“.`
    }
    if (prefix === 'c') {
      const t = DRAMA_SENTENCES.flatMap((s) => s.tokens).find((x) => x.ko === given)
      return t && `${given} heißt „${t.de}“.`
    }
    const words = allWords()
    const byKo = words.find((w) => w.ko === given)
    if (byKo) return `${given} heißt „${byKo.de}“.`
    const byDe = words.find((w) => w.de === given)
    if (byDe) return `„${given}“ wäre ${byDe.ko} (${byDe.rom}).`
    const byRom = words.find((w) => w.rom === given)
    if (byRom) return `${given} wäre ${byRom.ko}.`
    return undefined
  }
  return undefined
}

const tryBlock = (parts: string[]) => {
  try {
    return compose(parts[0], parts[1], parts[2] ?? '')
  } catch {
    return undefined
  }
}

const jamoName = (c: string) => `${c} (${letter(c)?.rom.split(' / ')[0] ?? c})`

/**
 * Was unterscheidet zwei Silbenblöcke? Aus Sicht der richtigen Silbe:
 * „Vokal ㅓ (eo), nicht ㅗ (o)“ – mehrere Unterschiede mit „ · “ getrennt.
 */
export function partDiff(given: string, right: string): string {
  const a = decompose(given)
  const b = decompose(right)
  if (!a || !b) return ''
  const out: string[] = []
  if (a.initial !== b.initial) out.push(`Anlaut ${jamoName(b.initial)}, nicht ${jamoName(a.initial)}`)
  if (a.vowel !== b.vowel) out.push(`Vokal ${jamoName(b.vowel)}, nicht ${jamoName(a.vowel)}`)
  if (a.final !== b.final)
    out.push(!b.final ? `kein Schlusskonsonant (nicht ${jamoName(a.final)})` : !a.final ? `Schlusskonsonant ${jamoName(b.final)} fehlt` : `Schlusskonsonant ${jamoName(b.final)}, nicht ${jamoName(a.final)}`)
  return out.join(' · ')
}

/** Kacheln Platz für Platz vergleichen – über den Text, gleiche Kacheln sind austauschbar */
export const compareTiles = (given: (string | undefined)[], answer: string[]): boolean[] => answer.map((t, i) => given[i] === t)

/** Kurze Beschriftung eines Eintrags (für das Fehlerheft) */
export function itemLabel(itemId: string): string {
  const [prefix, key] = splitItem(itemId)
  return prefix === 'gr' ? key.slice(key.indexOf('/') + 1) : key
}

// ---------- Fortschritt je Fähigkeit ----------

export interface SkillLevel {
  skill: Skill
  /** 0–1: mittlerer Lernstand über alles, was es in dieser Fähigkeit zu lernen gibt */
  value: number
  /** So viele Einträge sitzen schon (Lernstand ≥ KNOWN_LEVEL) */
  sure: number
  total: number
}

/** Alle Einträge einer Fähigkeit, die sich lernen lassen (ohne die riesige Menge an Silbenblöcken) */
function skillPool(skill: Skill): string[] {
  const ids = new Set<string>()
  // Ohne Specials: Sonst sänke ein neues Special die Fähigkeits-Balken
  for (const l of CORE_LESSONS) {
    if (skill === 'read') {
      if (l.kind === 'letters') [...l.letters].forEach((c) => ids.add(c))
      if (l.kind === 'words') DRAMA_WORDS.forEach((w) => ids.add(`w:${w.ko}`))
    }
    if (skill === 'understand') {
      if (l.kind === 'meaning') l.words.forEach((w) => ids.add(`m:${w.ko}`))
      if (l.kind === 'sentences') l.sentences.forEach((s) => ids.add(`o:${s.ko}`))
      if (l.kind === 'dialog') l.dialogs.forEach((d) => ids.add(`g:${d.a.ko}`))
      if (l.kind === 'grammar') l.topic.items.forEach((s) => ids.add(grammarId(l.topic, s)))
    }
    if (skill === 'listen') {
      if (l.kind === 'listen') l.contrasts.forEach((c) => c.syllables.forEach((s) => ids.add(`h:${s}`)))
      if (l.kind === 'listenWords') l.words.forEach((w) => ids.add(`h:${w.ko}`))
    }
    if (skill === 'speak' && l.kind === 'speak') speakItems(l).forEach((x) => ids.add(`sp:${x.ko}`))
  }
  return [...ids]
}

export const SKILLS: { skill: Skill; label: string; emoji: string }[] = [
  { skill: 'read', label: 'Lesen', emoji: '👀' },
  { skill: 'listen', label: 'Hören', emoji: '👂' },
  { skill: 'understand', label: 'Verstehen', emoji: '💬' },
  { skill: 'speak', label: 'Sprechen', emoji: '🗣️' },
]

export function skillLevels(p: HangulProgress): SkillLevel[] {
  return SKILLS.map(({ skill }) => {
    const pool = skillPool(skill)
    const levels = pool.map((id) => Math.min(MAX_LEVEL, p.items[id] ?? 0))
    return {
      skill,
      value: pool.length ? levels.reduce((a, b) => a + b, 0) / (pool.length * MAX_LEVEL) : 0,
      sure: levels.filter((l) => l >= KNOWN_LEVEL).length,
      total: pool.length,
    }
  })
}

/** So viele Wörter sitzen (Bedeutung oder Lesen, Lernstand ≥ KNOWN_LEVEL) – für Abzeichen */
export function sureWords(p: HangulProgress): number {
  const words = new Set<string>()
  for (const [id, level] of Object.entries(p.items)) {
    const [prefix, key] = splitItem(id)
    if ((prefix === 'm' || prefix === 'w' || prefix === 's') && level >= KNOWN_LEVEL) words.add(key)
  }
  return words.size
}

// ---------- Wort des Tages ----------

/** Einfacher Hash über einen Text (für Auswahlen, die je Tag gleich bleiben) */
export function hashString(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Jeden Tag ein anderes Wort – mit Bild, Aussprache und Merkhilfe */
export function wordOfDay(day: string): Word & { emoji?: string } {
  const words = allWords()
  const w = words[hashString(`wort:${day}`) % words.length]
  return { ...w, emoji: emojiFor(w.ko) }
}

// ---------- Spiele: Blitzrunde und Memory ----------

export interface GameCard {
  ko: string
  de: string
  emoji?: string
}

/** Alles Geübte, das sich als Paar Koreanisch ↔ Deutsch zeigen lässt: Wörter (Bedeutung) und Zeichen (Umschrift) */
export function practicedCards(p: HangulProgress): GameCard[] {
  const out = new Map<string, GameCard>()
  const words = allWords()
  for (const id of Object.keys(p.items)) {
    const [prefix, key] = splitItem(id)
    if (prefix === '' && letter(key)) out.set(key, { ko: key, de: letter(key)!.rom })
    if (prefix === 'm' || prefix === 'w' || prefix === 's' || prefix === 'h' || prefix === 'd') {
      const w = words.find((x) => x.ko === key)
      if (w) out.set(w.ko, { ko: w.ko, de: w.de, emoji: emojiFor(w.ko) })
    }
  }
  return [...out.values()]
}

export interface BlitzItem {
  ko: string
  de: string
  /** Stimmt die Übersetzung? */
  ok: boolean
}

/** Blitzrunde: Wort + Übersetzung, die Hälfte davon vertauscht */
export function makeBlitz(cards: GameCard[], count: number, rng: Rng = Math.random): BlitzItem[] {
  if (cards.length < 4) return []
  const out: BlitzItem[] = []
  for (let i = 0; i < count; i++) {
    const c = cards[Math.floor(rng() * cards.length)]
    const ok = rng() < 0.5
    if (ok) out.push({ ko: c.ko, de: c.de, ok })
    else {
      // Vertauschte Übersetzung von derselben Art (Zeichen ↔ Zeichen, Wort ↔ Wort)
      const sameKind = cards.filter((x) => x !== c && x.de !== c.de && (x.ko.length === 1) === (c.ko.length === 1))
      const other = (sameKind.length ? sameKind : cards.filter((x) => x.de !== c.de))[Math.floor(rng() * Math.max(1, sameKind.length || cards.length - 1))]
      out.push(other ? { ko: c.ko, de: other.de, ok: false } : { ko: c.ko, de: c.de, ok: true })
    }
  }
  return out
}

/** Memory: so viele Paare je Spiel */
export const MEMORY_PAIRS = 6

export function makeMemory(cards: GameCard[], rng: Rng = Math.random): GameCard[] {
  const words = cards.filter((c) => c.ko.length > 1)
  return shuffle(words.length >= MEMORY_PAIRS ? words : cards, rng).slice(0, MEMORY_PAIRS)
}

// ---------- Silbentabelle ----------

/** Zeilen der Silbentabelle: alle Anlaute in Lernreihenfolge */
export const TABLE_INITIALS = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㄲㄸㅃㅆㅉ'
/** Spalten der Silbentabelle, in Gruppen zum Umschalten */
export const TABLE_VOWELS: { id: string; label: string; vowels: string }[] = [
  { id: 'basic', label: 'Grundvokale', vowels: 'ㅏㅓㅗㅜㅡㅣ' },
  { id: 'j', label: 'Mit j, ㅐ und ㅔ', vowels: 'ㅑㅕㅛㅠㅐㅔ' },
  { id: 'mixed', label: 'Zusammengesetzt', vowels: 'ㅒㅖㅘㅙㅚㅝㅞㅟㅢ' },
]

/** Wie gut sitzt eine Silbe? Das Beste aus Lesen, Baukasten und Hören & bauen (0–5) */
export const syllableLevel = (p: HangulProgress, s: string) => Math.max(p.items[s] ?? 0, p.items[`b:${s}`] ?? 0, p.items[`hb:${s}`] ?? 0)

/** Hat man diese Silbe schon geübt (irgendwo)? */
export const syllableSeen = (p: HangulProgress, s: string) => [s, `b:${s}`, `hb:${s}`].some((id) => p.items[id] !== undefined)

// ---------- Aussprache ----------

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
