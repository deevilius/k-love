/**
 * Gesprächslogik für die lokale KI – ohne Oberfläche und ohne KI testbar:
 * Anweisung und Verlauf, Prüfung der Antworten, Ziele der Szene, Hinweise zu falschen Endungen.
 */
import type { KiAnfrage, KiAntwort } from '../../../electron'
import * as content from '../content/koreanContent'
import { ENDING_PAIRS, GRAMMAR_TOPICS } from '../content/koreanGrammar'
import { PASS_SCORE } from './lessons'
import { decompose } from './syllables'
import { endingReason, endsWithConsonant } from './grammar'
import type { HangulProgress } from './progress'
import type { LessonCard } from './lessonCards'
import { SCENES, type ChatLine, type Scene } from '../content/koreanScenes'

export const MAX_TURNS = 12
/** Längste eigene Nachricht */
export const MAX_INPUT = 120

/** Frei mit der ersten Stufe von „Sätze verstehen & bauen“ */
export const CHAT_REQUIRES = 'gram-ist'
export const chatUnlocked = (p: HangulProgress) => !!p.unlockAll || (p.best[CHAT_REQUIRES] ?? 0) >= PASS_SCORE

export interface ChatTurn {
  who: 'ki' | 'user'
  ko: string
  de?: string
  /** Vorschläge für die nächste Nachricht (nur bei der KI) */
  suggestions?: ChatLine[]
}

export const hasKorean = (s: string) => /[가-힣]/.test(s)

export const sceneCards = (s: Scene): LessonCard[] => [
  ...s.words.map((x) => ({ key: x.ko, ko: x.ko, rom: x.rom, de: x.de, say: x.ko })),
  ...s.phrases.map((x) => ({ key: x.ko, ko: x.ko, de: x.de, say: x.ko })),
]

/** Das Gespräch beginnt die KI mit einem festen Satz */
export const startTurn = (s: Scene): ChatTurn => ({ who: 'ki', ...s.start, suggestions: s.phrases.slice(0, 3) })

// ---------- Anweisung und Verlauf ----------

/** Wörter, mit denen Anfänger auskommen – die KI soll möglichst dabei bleiben */
const CORE = (
  '네, 아니요, 저, 제, 이거, 여기, 저기, 오늘, 내일, 지금, 같이, 너무, 정말, 어디, 뭐, 얼마, 언제, 집, 물, 빵, 커피, 차, 밥, 친구, 한국, 서울, 시간, 영화, 음식, 날씨, ' +
  '있어요, 없어요, 좋아요, 좋아해요, 괜찮아요, 맛있어요, 예뻐요, 비싸요, 가요, 와요, 먹어요, 마셔요, 봐요, 만나요, 해요, 살아요, 추워요, 더워요, 피곤해요, 배고파요, 고마워요, 주세요'
).split(', ')

export function systemPrompt(s: Scene): string {
  const words = [...new Set([...s.words.map((x) => x.ko), ...CORE])]
  return [
    'Du bist Gesprächspartner in einer App, mit der deutschsprachige Anfänger Koreanisch lernen.',
    s.role,
    'Regeln:',
    '- Bleib in deiner Rolle und antworte passend auf die letzte Nachricht.',
    '- "ko": deine Antwort auf Koreanisch, höchstens zwei kurze, einfache Sätze, immer höflich mit der Endung -요. Nur Hangul, keine lateinischen oder chinesischen Zeichen, keine Emojis.',
    '- "de": genaue, natürliche deutsche Übersetzung von "ko".',
    '- "vorschlaege": drei verschiedene kurze Sätze, die der NUTZER dir als Nächstes sagen könnte, jeweils mit "ko" (höflich, -요) und "de".',
    '- Schreibt der Nutzer Deutsch oder macht er Fehler, verstehe ihn trotzdem und antworte normal auf Koreanisch.',
    `- Benutze möglichst nur Wörter aus dieser Liste (Endungen darfst du anpassen): ${words.join(', ')}`,
    `- Beispiele für gute Sätze in dieser Szene: ${s.examples.join(' / ')}`,
  ].join('\n')
}

/** Verlauf für die KI. Der Startsatz steht als ihre erste Antwort da und zeigt ihr zugleich das Format. */
export function chatRequest(s: Scene, turns: ChatTurn[]): KiAnfrage {
  return {
    system: systemPrompt(s),
    verlauf: [
      { wer: 'nutzer', text: '(Gespräch beginnt)' },
      ...turns.map((t) =>
        t.who === 'user' ? { wer: 'nutzer' as const, text: t.ko } : { wer: 'ki' as const, text: JSON.stringify({ ko: t.ko, de: t.de, vorschlaege: t.suggestions ?? [] }) },
      ),
    ],
  }
}

// ---------- Endungen ----------

/** Wörter, die nur so aussehen wie Nomen + falsche Endung */
const WHOLE_WORDS = new Set(['차이', '물가', '눈가', '사이', '나이', '아이', '오이', '종이', '가을', '마을', '노을', '비는', '차는', '사은'])

/** Einwortige Nomen aus Lernstoff und Szenen (deutsche Bedeutung großgeschrieben) */
const NOUNS = new Set(
  [
    ...Object.values(content)
      .filter((x): x is content.Word[] => Array.isArray(x) && x.every((v) => v && typeof v === 'object' && 'rom' in v && 'de' in v))
      .flat(),
    ...SCENES.flatMap((s) => s.words),
  ]
    .filter((x) => /^[가-힣]+$/.test(x.ko) && !/(요|다|해|야)$/.test(x.ko) && /^[A-ZÄÖÜ][a-zäöüß]+(, [A-ZÄÖÜ][a-zäöüß]+)*$/.test(x.de))
    .map((x) => x.ko)
    .concat(GRAMMAR_TOPICS.flatMap((t) => t.items.flatMap((i) => i.tokens.flatMap((k) => (k.stem && k.end && ENDING_PAIRS.flat().includes(k.end) ? [k.stem] : []))))),
)
/** Orte und Tätigkeiten, bei denen 에 und 에서 eindeutig sind */
const PLACE = '집|방|카페|시장|역|학교|식당|공원|화장실|여기|저기|거기|어디|서울|한국'
const ACTION = '만나요|만날까요|먹어요|먹을까요|마셔요|마실까요|쉬어요|공부해요|일해요|놀아요'

export interface EndingHint {
  wrong: string
  right: string
  why: string
}

/** Falsche Endungen an bekannten Wörtern. Lieber einen Fehler übersehen als einen richtigen Satz bemängeln. */
export function endingHints(text: string): EndingHint[] {
  const out: EndingHint[] = []
  const add = (wrong: string, right: string, why: string) => out.some((h) => h.wrong === wrong) || out.push({ wrong, right, why })
  for (const word of text.normalize('NFC').match(/[가-힣]+/g) ?? []) {
    if (WHOLE_WORDS.has(word) || NOUNS.has(word)) continue
    if (/^아니(예요|이에요)$/.test(word)) add(word, '아니에요', '„ist nicht“ schreibt man immer 아니에요')
    for (const [afterConsonant, afterVowel] of ENDING_PAIRS) {
      const end = [afterConsonant, afterVowel].find((e) => word.endsWith(e) && NOUNS.has(word.slice(0, -e.length)))
      if (!end) continue
      const stem = word.slice(0, -end.length)
      const right = endsWithConsonant(stem) ? afterConsonant : afterVowel
      if (right !== end) add(word, stem + right, endingReason(stem, right))
      break
    }
  }
  const t = text.normalize('NFC')
  for (const m of t.matchAll(new RegExp(`(?<![가-힣])(${PLACE})에서\\s+(있어요|없어요)`, 'g'))) add(`${m[1]}에서`, `${m[1]}에`, 'Wo etwas ist, zeigt 에. 에서 steht dort, wo du etwas tust.')
  for (const m of t.matchAll(new RegExp(`(?<![가-힣])(${PLACE})에\\s+(${ACTION})`, 'g'))) add(`${m[1]}에`, `${m[1]}에서`, 'Wo du etwas tust, zeigt 에서. 에 steht dort, wo etwas ist oder wohin es geht.')
  return out
}

// ---------- Antworten der KI prüfen ----------

const sentences = (s: string) => s.split(/(?<=[.!?~])\s*/).filter(hasKorean)
const POLITE = /(요|니다|니까|죠)[\s.!?~]*$/
const SHORT = /^(네|아니요|아|와|정말|그럼|저기)[\s,.!?~]*$/

function koreanOk(ko: unknown, max: number): ko is string {
  if (typeof ko !== 'string' || !hasKorean(ko) || ko.length > 90) return false
  if (/[^가-힣0-9\s.,!?~'"“”‘’:%-]/.test(ko)) return false
  const parts = sentences(ko)
  const long = parts.filter((x) => !SHORT.test(x))
  return long.length <= max && parts.every((x) => POLITE.test(x) || SHORT.test(x)) && !endingHints(ko).length
}
const germanOk = (de: unknown): de is string => typeof de === 'string' && /[a-zäöü]/i.test(de) && !/[ㄱ-ㆎ가-힣\u3040-\u30ff\u4e00-\u9fff]/.test(de) && de.length <= 200
/** Das Modell hängt manchmal eine leere Klammer an: „Es ist heiß. (“ */
const cleanGerman = (de: string) => de.replace(/\s*\(\s*\)?\s*$/, '').trim()
const key = (s: string) => s.replace(/[^가-힣0-9]/g, '')

/**
 * Brauchbare Antwort oder null. Schlechte Vorschläge kosten keinen neuen Anlauf:
 * Sie werden durch gelernte Sätze der Szene ersetzt.
 */
export function checkReply(s: Scene, turns: ChatTurn[], a: KiAntwort): ChatTurn | null {
  const ko = typeof a?.ko === 'string' ? a.ko.normalize('NFC').trim() : a?.ko
  if (!koreanOk(ko, 3) || !germanOk(a.de)) return null
  // Wortgleiche Wiederholung: Die KI steckt fest
  const last = turns.filter((t) => t.who === 'ki').at(-1)
  if (last && key(last.ko) === key(ko)) return null
  return { who: 'ki', ko, de: cleanGerman(a.de), suggestions: suggestions(s, turns, ko, Array.isArray(a.vorschlaege) ? a.vorschlaege : []) }
}

function suggestions(s: Scene, turns: ChatTurn[], reply: string, raw: ChatLine[]): ChatLine[] {
  const used = new Set(turns.filter((t) => t.who === 'user').map((t) => key(t.ko)))
  const seen = new Set([key(reply)])
  const out: ChatLine[] = []
  const take = (list: ChatLine[], alsoUsed: boolean) => {
    for (const v of list) {
      if (out.length === 3) return
      if (!v || !koreanOk(v.ko, 2) || !germanOk(v.de)) continue
      const k = key(v.ko)
      if (seen.has(k) || (!alsoUsed && used.has(k))) continue
      seen.add(k)
      out.push({ ko: v.ko.normalize('NFC').trim(), de: cleanGerman(v.de) })
    }
  }
  take(raw, false)
  take(s.phrases, false)
  take(s.phrases, true)
  return out
}

/** So oft wird bei einer unbrauchbaren Antwort neu gefragt */
export const TRIES = 2

/** Antwort holen: prüfen, bei Unbrauchbarem einmal neu fragen, sonst der vorbereitete Satz. Fehler der KI selbst gehen nach außen. */
export async function askKi(ask: (a: KiAnfrage & { text: string; seed: number }) => Promise<KiAntwort>, s: Scene, turns: ChatTurn[], text: string, seed: number, stopped: () => boolean = () => false): Promise<ChatTurn> {
  const request = chatRequest(s, turns)
  const all: ChatTurn[] = [...turns, { who: 'user', ko: text }]
  for (let i = 0; i < TRIES; i++) {
    let raw: KiAntwort | null = null
    try {
      raw = await ask({ ...request, text, seed: seed + i })
    } catch (e) {
      // Abgeschnittenes JSON zählt wie eine unbrauchbare Antwort
      if (stopped() || !/JSON|parse/i.test(String(e))) throw e
    }
    const ok = raw && checkReply(s, all, raw)
    if (ok) return ok
  }
  return { who: 'ki', ...s.fallback, suggestions: suggestions(s, all, s.fallback.ko, []) }
}

// ---------- Ziele ----------

/** Welche Ziele sind erfüllt? Nur koreanische Nachrichten zählen. */
export const goalsDone = (s: Scene, turns: ChatTurn[]): boolean[] =>
  s.goals.map((g) => turns.some((t) => t.who === 'user' && hasKorean(t.ko) && g.match.test(t.ko.normalize('NFC'))))

export const userTurns = (turns: ChatTurn[]) => turns.filter((t) => t.who === 'user').length

/** Unfertige Buchstaben am Ende („커피 주세ㅇ“)? */
export const hasLooseJamo = (s: string) => [...s].some((c) => c >= 'ㄱ' && c <= 'ㅣ' && !decompose(c))
