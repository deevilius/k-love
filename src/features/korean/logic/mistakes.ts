/** Fehler verstehen: Warum war die Antwort falsch? */

import { DRAMA_SENTENCES } from '../../../lib/koreanContent'
import { compose, decompose, romanizeSyllable } from './syllables'
import { LETTERS, letter, CONSONANT_FAMILIES, familyOf } from './letters'
import { inBlocks, blockVariants, lessonsOf, allWords } from './lessons'
import { answerText, type Question } from './questionTypes'
import { endingMistake, sentenceMistake, gapsOf, findGrammar } from './grammar'
import { splitItem } from './review'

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
