/**
 * Geschenke-Fließband (Weihnachtsspiel): Ein Wunschzettel zeigt, was gewünscht ist – als deutsche Bedeutung
 * oder nur zum Hören. Auf dem Band fahren Geschenke mit koreanischen Wörtern vorbei. Wer das richtige
 * anklickt, bevor es vom Band fällt, packt es in den Schlitten. Fehlgriffe und verpasste Wünsche kosten ein Leben.
 * Hier nur die Regeln (rein und testbar), die Darstellung steht in Games.tsx.
 */
import { CHRISTMAS_WORDS } from '../content/koreanContent'
import type { GameCard } from './games'
import type { Rng } from './picking'

export const GIFT_LIVES = 3
/** Mindestabstand zwischen zwei Geschenken (Anteil der Bandlänge) */
export const GIFT_GAP = 0.24
/** Spätestens jedes so-vielte Geschenk ist das gewünschte */
export const MAX_SINCE_WISH = 3
/** Ab so vielen gepackten Geschenken gibt es auch Wünsche nur zum Hören */
export const LISTEN_FROM = 5

export const GIFT_COLORS = ['from-red-500 to-rose-600', 'from-emerald-500 to-green-600', 'from-amber-400 to-yellow-500', 'from-sky-500 to-indigo-500', 'from-fuchsia-500 to-pink-600']

const XMAS = new Set(CHRISTMAS_WORDS.map((w) => w.ko))

/**
 * Geübte Karten fürs Spiel: lieber Wörter als einzelne Zeichen (wenn es genug gibt),
 * Weihnachtswörter zählen doppelt, damit sie öfter auf dem Band liegen.
 */
export function giftPool(cards: GameCard[]): GameCard[] {
  // Einzelne Zeichen (ㄱ, ㅏ …) sind keine Geschenke – einsilbige Wörter wie 눈 schon
  const words = cards.filter((c) => !/^[\u3131-\u318e]$/.test(c.ko))
  const base = words.length >= 6 ? words : cards
  return base.flatMap((c) => (XMAS.has(c.ko) ? [c, c] : [c]))
}

/** Genug Geübtes zum Spielen? (mindestens vier verschiedene Bedeutungen) */
export const giftReady = (cards: GameCard[]) => new Set(cards.map((c) => c.de)).size >= 4

/** Tempo in Bandlängen pro Sekunde – wird mit jedem gepackten Geschenk etwas schneller */
export const beltSpeed = (score: number) => Math.min(0.24, 0.085 + score * 0.006)

export interface Wish {
  card: GameCard
  /** Nur hören: Der Wunschzettel zeigt kein Wort, das Wort wird vorgelesen */
  listen: boolean
}

/** Nächster Wunsch: nicht derselbe wie eben, ab LISTEN_FROM jeder zweite zum Hören */
export function nextWish(pool: GameCard[], score: number, prev: GameCard | undefined, rng: Rng, canListen = true): Wish {
  const choices = pool.filter((c) => c.de !== prev?.de)
  const card = (choices.length ? choices : pool)[Math.floor(rng() * (choices.length || pool.length))]
  return { card, listen: canListen && score >= LISTEN_FROM && rng() < 0.5 }
}

/**
 * Welches Geschenk kommt als Nächstes aufs Band?
 * Liegt das gewünschte nicht schon drauf, kommt es spätestens nach MAX_SINCE_WISH anderen.
 * Andere Geschenke haben nie dieselbe Bedeutung wie der Wunsch (sonst wären zwei richtig).
 */
export function nextGift(pool: GameCard[], wish: GameCard, wishOnBelt: boolean, sinceWish: number, rng: Rng): GameCard {
  if (!wishOnBelt && (sinceWish >= MAX_SINCE_WISH - 1 || rng() < 0.4)) return wish
  const others = pool.filter((c) => c.de !== wish.de)
  return others.length ? others[Math.floor(rng() * others.length)] : wish
}

/** Ist dieses Geschenk das gewünschte? (gleiche Bedeutung zählt – z. B. zwei Wörter für „Danke“) */
export const fitsWish = (gift: GameCard, wish: GameCard) => gift.ko === wish.ko || gift.de === wish.de
