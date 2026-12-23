/** Wort des Tages, Blitzrunde und Memory. */

import { emojiFor, type Word } from '../../../lib/koreanContent'
import { letter } from './letters'
import { allWords } from './lessons'
import type { HangulProgress } from './progress'
import { shuffle, type Rng } from './picking'
import { splitItem } from './review'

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
