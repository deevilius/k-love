/**
 * Koreanisch tippen ohne koreanische Tastatur: setzt einzelne Buchstaben zu Silben zusammen, wie es Windows tut.
 * Reine Textfunktionen: Sie bekommen den Text vor dem Cursor und geben den neuen zurück.
 */
import { compose, decompose } from './syllables'

/** Koreanische Standardbelegung (Dubeolsik), Reihen wie auf der Tastatur */
export const KEY_ROWS = ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'].map((r) => [...r])
const SHIFTED: Record<string, string> = { ㅂ: 'ㅃ', ㅈ: 'ㅉ', ㄷ: 'ㄸ', ㄱ: 'ㄲ', ㅅ: 'ㅆ', ㅐ: 'ㅒ', ㅔ: 'ㅖ' }
export const shifted = (jamo: string) => SHIFTED[jamo] ?? jamo

/** Lage auf der Tastatur (KeyboardEvent.code) – unabhängig von der deutschen Beschriftung */
const CODES = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']
const BY_CODE = new Map<string, string>(CODES.flatMap((row, r) => [...row].map((c, i) => [`Key${c}`, KEY_ROWS[r][i]] as const)))
export function jamoForCode(code: string, shift: boolean): string | undefined {
  const j = BY_CODE.get(code)
  return j && shift ? shifted(j) : j
}

const pairs = (s: string) => new Map(s.split(' ').map((x) => [x[0] + x[1], x[2]]))
const VOWEL_PAIRS = pairs('ㅗㅏㅘ ㅗㅐㅙ ㅗㅣㅚ ㅜㅓㅝ ㅜㅔㅞ ㅜㅣㅟ ㅡㅣㅢ')
const FINAL_PAIRS = pairs('ㄱㅅㄳ ㄴㅈㄵ ㄴㅎㄶ ㄹㄱㄺ ㄹㅁㄻ ㄹㅂㄼ ㄹㅅㄽ ㄹㅌㄾ ㄹㅍㄿ ㄹㅎㅀ ㅂㅅㅄ')
const split = (m: Map<string, string>, x: string) => [...m].find(([, v]) => v === x)?.[0]

const isVowel = (c: string) => c >= 'ㅏ' && c <= 'ㅣ'
const isConsonant = (c: string) => c >= 'ㄱ' && c <= 'ㅎ'
/** Diese Buchstaben stehen nie am Silbenende */
const NO_FINAL = 'ㄸㅃㅉ'

/** Einen Buchstaben anfügen */
export function typeJamo(before: string, jamo: string): string {
  const last = before.at(-1) ?? ''
  const head = before.slice(0, -1)
  const s = last ? decompose(last) : null
  if (isVowel(jamo)) {
    if (s?.final) {
      // Der Schlusskonsonant wandert in die neue Silbe: 간 + ㅏ → 가나
      const two = split(FINAL_PAIRS, s.final)
      return head + compose(s.initial, s.vowel, two?.[0] ?? '') + compose(two?.[1] ?? s.final, jamo)
    }
    if (s) {
      const v = VOWEL_PAIRS.get(s.vowel + jamo)
      return v ? head + compose(s.initial, v) : before + jamo
    }
    const v = VOWEL_PAIRS.get(last + jamo)
    if (v) return head + v
    // Doppelte Endkonsonanten wie ㄳ kommen als Anlaut nicht vor
    return isConsonant(last) && !split(FINAL_PAIRS, last) ? head + compose(last, jamo) : before + jamo
  }
  if (s && !s.final && !NO_FINAL.includes(jamo)) return head + compose(s.initial, s.vowel, jamo)
  const f = s?.final && FINAL_PAIRS.get(s.final + jamo)
  return s && f ? head + compose(s.initial, s.vowel, f) : before + jamo
}

/** Löschen wie beim Tippen: erst den letzten Buchstaben, dann den davor */
export function eraseJamo(before: string): string {
  const last = before.at(-1)
  if (!last) return before
  const head = before.slice(0, -1)
  const s = decompose(last)
  if (!s) return head + (split(VOWEL_PAIRS, last)?.[0] ?? '')
  if (s.final) return head + compose(s.initial, s.vowel, split(FINAL_PAIRS, s.final)?.[0] ?? '')
  const v = split(VOWEL_PAIRS, s.vowel)
  return head + (v ? compose(s.initial, v[0]) : s.initial)
}
