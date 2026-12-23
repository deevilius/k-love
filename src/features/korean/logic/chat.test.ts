import { describe, expect, it, vi } from 'vitest'
import type { KiAntwort } from '../../../electron'
import { askKi, chatRequest, chatUnlocked, checkReply, endingHints, goalsDone, hasKorean, sceneCards, startTurn, systemPrompt, type ChatTurn } from './chat'
import { emptyProgress } from './progress'
import { spokenTexts } from './speechTexts'
import { eraseJamo, jamoForCode, shifted, typeJamo } from './hangulKeyboard'
import { SCENES } from '../content/koreanScenes'

const cafe = SCENES[0]
const v = (ko: string, de = 'Etwas') => ({ ko, de })
const good: KiAntwort = { ko: '네, 커피 드릴까요?', de: 'Ja, möchten Sie Kaffee?', vorschlaege: [v('네, 주세요.'), v('얼마예요?'), v('물 있어요?')] }
const user = (ko: string): ChatTurn => ({ who: 'user', ko })

describe('Koreanische Tastatur', () => {
  const type = (s: string) => [...s].reduce((t, c) => (c === '<' ? eraseJamo(t) : c === ' ' ? t + c : typeJamo(t, c)), '')
  it('setzt Silben zusammen wie Windows', () => {
    expect(type('ㅋㅓㅍㅣ ㅈㅜㅅㅔㅇㅛ')).toBe('커피 주세요')
    expect(type('ㄱㅏㄴㅏ')).toBe('가나')
    expect(type('ㅇㅓㄴㅈㅓ')).toBe('언저')
    expect(type('ㅇㅏㄴㅈㅇㅏㅇㅛ')).toBe('앉아요')
    expect(type('ㅇㅣㅆㅇㅓㅇㅛ')).toBe('있어요')
    expect(type('ㅇㅗㅏㅇㅛ')).toBe('와요')
    expect(type('ㅇㅡㅣㅅㅏ')).toBe('의사')
    expect(type('ㅇㅏㅃㅏ')).toBe('아빠')
    expect(type('ㅏㄱㄱㅏ')).toBe('ㅏㄱ가')
  })
  it('löscht Buchstabe für Buchstabe', () => {
    expect(type('ㅇㅏㄴㅈ<')).toBe('안')
    expect(type('ㅇㅏㄴ<')).toBe('아')
    expect(type('ㅇㅗㅏ<')).toBe('오')
    expect(type('ㅇㅗ<')).toBe('ㅇ')
    expect(type('ㅇ<')).toBe('')
    expect(eraseJamo('Tee')).toBe('Te')
    expect(eraseJamo('')).toBe('')
  })
  it('kommt mit jedem festen Text der Szenen zurecht', () => {
    for (const s of SCENES)
      for (const p of s.phrases) {
        const keys = p.ko.normalize('NFD')
        expect(hasKorean(keys)).toBe(false)
        // Tippen: jede Silbe in ihre Buchstaben zerlegt
        let t = ''
        for (const c of p.ko) {
          if (!hasKorean(c)) t += c
          else {
            const n = c.charCodeAt(0) - 0xac00
            t = typeJamo(typeJamo(t, 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor(n / 588)]), 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'[Math.floor((n % 588) / 28)])
            const f = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'][n % 28]
            if (f) t = typeJamo(t, f)
          }
        }
        expect(t).toBe(p.ko)
      }
  })
  it('ordnet die Tasten nach ihrer Lage zu', () => {
    expect(jamoForCode('KeyR', false)).toBe('ㄱ')
    expect(jamoForCode('KeyR', true)).toBe('ㄲ')
    expect(jamoForCode('KeyZ', false)).toBe('ㅋ')
    expect(jamoForCode('Digit1', false)).toBeUndefined()
    expect(shifted('ㅏ')).toBe('ㅏ')
  })
})

describe('Endungshinweise', () => {
  it('findet die typischen Fehler und erklärt sie', () => {
    const fix = (s: string) => endingHints(s).map((h) => h.right)
    expect(endingHints('커피을 주세요')).toEqual([{ wrong: '커피을', right: '커피를', why: '커피 endet auf einen Vokal → 를' }])
    expect(fix('모자이 예뻐요')).toEqual(['모자가'])
    expect(fix('손가 차가워요')).toEqual(['손이'])
    expect(fix('비이 와요?')).toEqual(['비가'])
    expect(fix('저는 드라마을 좋아해요')).toEqual(['드라마를'])
    expect(fix('화장실에서 있어요?')).toEqual(['화장실에'])
    expect(fix('어디에 만나요?')).toEqual(['어디에서'])
    expect(fix('저는 방에 쉬어요')).toEqual(['방에서'])
    expect(fix('아니예요')).toEqual(['아니에요'])
  })
  it('bemängelt keinen Satz aus dem Trainer', () => {
    for (const t of [...spokenTexts(), ...SCENES.flatMap((s) => s.examples)]) expect(endingHints(t), t).toEqual([])
    for (const t of ['가을이 좋아요', '차이가 뭐예요?', '오이 주세요', '아이가 있어요', '제가 할게요', '토요일에 만나요', '집에 가요']) expect(endingHints(t), t).toEqual([])
  })
})

describe('Szenen', () => {
  it('sind vollständig, höflich und haben erreichbare Ziele', () => {
    expect(SCENES.length).toBe(8)
    expect(new Set(SCENES.map((s) => s.id)).size).toBe(8)
    for (const s of SCENES) {
      expect(s.phrases.length, s.id).toBeGreaterThanOrEqual(3)
      expect(sceneCards(s).length).toBe(new Set(sceneCards(s).map((c) => c.key)).size)
      expect(systemPrompt(s).length).toBeLessThan(6000)
      // Jedes Ziel lässt sich mit den Sätzen der Lernkarten erreichen – aber keines mit allem
      expect(goalsDone(s, s.phrases.map((p) => user(p.ko))), s.id).toEqual(s.goals.map(() => true))
      for (const p of s.phrases) expect(goalsDone(s, [user(p.ko)]).every(Boolean), p.ko).toBe(false)
      // Fester Startsatz und Ersatzantwort bestehen die eigene Prüfung
      for (const line of [s.start, s.fallback]) expect(checkReply(s, [], { ...line, vorschlaege: s.phrases }), line.ko).not.toBeNull()
    }
  })
  it('zählt nur koreanische Nachrichten des Nutzers', () => {
    expect(goalsDone(cafe, [startTurn(cafe), { who: 'ki', ko: '얼마예요?' }, user('Was kostet das? 감사')])).toEqual([false, false, true])
    expect(goalsDone(cafe, [user('Danke')])).toEqual([false, false, false])
  })
  it('wird mit der ersten Satz-Stufe frei', () => {
    const p = emptyProgress()
    expect(chatUnlocked(p)).toBe(false)
    expect(chatUnlocked({ ...p, unlockAll: true })).toBe(true)
    expect(chatUnlocked({ ...p, best: { 'gram-ist': 8 } })).toBe(true)
  })
})

describe('Antworten der KI', () => {
  const turns = [startTurn(cafe), user('커피 주세요.')]
  it('nimmt gute Antworten an', () => {
    expect(checkReply(cafe, turns, good)).toMatchObject({ who: 'ki', ko: good.ko, suggestions: good.vorschlaege })
  })
  it('entfernt eine verirrte Klammer aus der Übersetzung', () => {
    const r = checkReply(cafe, turns, { ...good, de: 'Es ist heiß. (', vorschlaege: [v('더워요.', 'Es ist heiß. ( '), v('네.', 'Ja (höflich)')] })!
    expect([r.de, r.suggestions![0].de, r.suggestions![1].de]).toEqual(['Es ist heiß.', 'Es ist heiß.', 'Ja (höflich)'])
  })
  it('lehnt Fremdzeichen, Hangul in der Übersetzung, Unhöfliches und falsche Endungen ab', () => {
    for (const ko of ['coffee 드릴까요?', '커피 드릴까요? 😊', '커피 줘.', '咖啡 있어요.', '', 'Ja', '커피을 드릴게요.', '네. 좋아요. 있어요. 가요. 와요.']) expect(checkReply(cafe, turns, { ...good, ko }), ko).toBeNull()
    for (const de of ['커피?', '', 'Ja, 네']) expect(checkReply(cafe, turns, { ...good, de }), de).toBeNull()
    expect(checkReply(cafe, turns, { ...good, ko: cafe.start.ko })).toBeNull()
    expect(checkReply(cafe, turns, null as unknown as KiAntwort)).toBeNull()
  })
  it('ersetzt doppelte oder schlechte Vorschläge durch gelernte Sätze', () => {
    const r = checkReply(cafe, turns, { ...good, vorschlaege: [v('얼마예요?'), v('얼마예요'), v('커피 주세요'), v('줘')] })
    expect(r!.suggestions!.map((x) => x.ko)).toEqual(['얼마예요?', '케이크 있어요?', '감사합니다.'])
  })
  it('fragt einmal neu und nimmt dann den vorbereiteten Satz', async () => {
    const ask = vi.fn().mockResolvedValueOnce({ ...good, ko: '커피 줘.' }).mockResolvedValueOnce(good)
    expect((await askKi(ask, cafe, [startTurn(cafe)], '커피 주세요.', 7)).ko).toBe(good.ko)
    expect(ask.mock.calls.map(([a]) => a.seed)).toEqual([7, 8])
    const bad = vi.fn().mockRejectedValueOnce(new Error('Unexpected end of JSON input')).mockResolvedValue({ ...good, de: '' })
    const r = await askKi(bad, cafe, [startTurn(cafe)], '커피 주세요.', 1)
    expect(r.ko).toBe(cafe.fallback.ko)
    expect(r.suggestions!.length).toBe(3)
    expect(bad).toHaveBeenCalledTimes(2)
  })
  it('gibt Abstürze und Abbrüche weiter', async () => {
    await expect(askKi(vi.fn().mockRejectedValue(new Error('Die KI wurde beendet')), cafe, [], 'x', 1)).rejects.toThrow('beendet')
  })
  it('baut den Verlauf mit festem Anfang', () => {
    const r = chatRequest(cafe, turns)
    expect(r.verlauf!.map((x) => x.wer)).toEqual(['nutzer', 'ki', 'nutzer'])
    expect(JSON.parse(r.verlauf![1].text)).toMatchObject({ ko: cafe.start.ko, vorschlaege: cafe.phrases.slice(0, 3) })
  })
})
