/** Silbenblöcke zerlegen und zusammensetzen (Unicode-Arithmetik), dazu die Silbentabelle. */

import type { HangulProgress } from './progress'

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

// ---------- Bestandteile ----------

/** 간 → [ㄱ, ㅏ, ㄴ] */
export const jamoOf = (s: string) => {
  const p = decompose(s)
  return p ? [p.initial, p.vowel, p.final].filter(Boolean) : []
}

/** 간 → „ㄱ + ㅏ + ㄴ“ */
export const blockParts = (s: string) => jamoOf(s).join(' + ')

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
