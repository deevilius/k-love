import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SPEECH_VOICES, clipDir, clipId, normalizeSpoken } from './clip'
import { DRAMA_SENTENCES } from '../content/koreanContent'
import { LESSONS } from '../logic/lessons'
import { LETTERS } from '../logic/letters'
import { compose } from '../logic/syllables'
import { lessonCards } from '../logic/lessonCards'
import { makeRound } from '../logic/rounds'
import { spokenTexts } from '../logic/speechTexts'

/** Reproduzierbarer Zufall (mulberry32) */
function seeded(seed = 1) {
  let a = seed * 0x9e3779b9
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('clipId', () => {
  it('ist stabil und ignoriert Leerzeichen am Rand und doppelte', () => {
    expect(clipId('사랑해')).toMatch(/^[0-9a-f]{8}$/)
    expect(clipId('사랑해')).toBe(clipId(' 사랑해 '))
    expect(clipId('가지  마')).toBe(clipId('가지 마'))
    expect(clipId('가지 마')).not.toBe(clipId('가지마'))
    expect(normalizeSpoken('  보고   싶어 ')).toBe('보고 싶어')
  })

  it('ist für alle gesprochenen Texte eindeutig', () => {
    const texts = spokenTexts()
    expect(texts.length).toBeGreaterThan(1000)
    expect(new Set(texts.map(clipId)).size).toBe(texts.length)
  })
})

describe('Aufnahmen decken alles ab, was vorgelesen wird', () => {
  const spoken = new Set(spokenTexts())

  it('jede Frage aller Stufen', () => {
    const missing = new Set<string>()
    const need = (t: string | undefined) => t && !spoken.has(normalizeSpoken(t)) && missing.add(t)
    for (const l of LESSONS)
      for (let s = 1; s <= 15; s++)
        for (const q of makeRound(l, { items: {}, best: {}, days: [] }, seeded(s))) {
          need(q.say)
          if (q.type === 'order') q.gloss.forEach((g) => need(g.ko))
          if (q.type === 'pairs') q.pairs.forEach((p) => need(p.ko))
        }
    expect([...missing]).toEqual([])
  })

  it('Lernkarten: jede Stufe mit festen Einträgen hat Karten, alles darauf ist eingesprochen', () => {
    for (const l of LESSONS) {
      const cards = lessonCards(l)
      if (l.kind !== 'syllables' && l.kind !== 'build' && l.kind !== 'listenBuild') expect(cards.length, `${l.id} braucht Lernkarten`).toBeGreaterThan(0)
      // Alles, was die Runde abfragt, kam vorher auf einer Karte vor (Zeichen-Stufen wiederholen zusätzlich frühere Zeichen)
      if (l.kind === 'meaning' || l.kind === 'spell' || l.kind === 'words') {
        const shown = new Set(cards.map((c) => c.ko))
        for (let s = 1; s <= 5; s++)
          for (const q of makeRound(l, { items: {}, best: {}, days: [] }, seeded(s)))
            if (q.say) expect(shown.has(q.say), `${q.say} fehlt auf den Karten von ${l.id}`).toBe(true)
      }
      for (const c of cards) {
        expect(spoken.has(normalizeSpoken(c.say)), `${c.say} (${l.id}) hat keine Aufnahme`).toBe(true)
        c.gloss?.forEach((g) => expect(spoken.has(normalizeSpoken(g.say ?? g.ko)), `${g.say ?? g.ko} (${l.id}) hat keine Aufnahme`).toBe(true))
      }
    }
  })

  it('Hangul-Tafel, Einführungen und Sätze', () => {
    for (const l of LETTERS) expect(spoken.has(l.say)).toBe(true)
    // Beispiele aus den Einführungen (Blocks in Hangul.tsx)
    const blocks: [string, string, string?][] = [
      ['ㄱ', 'ㅏ'], ['ㄴ', 'ㅓ'], ['ㅁ', 'ㅣ'], ['ㄱ', 'ㅗ'], ['ㄷ', 'ㅜ'], ['ㅅ', 'ㅡ'], ['ㅇ', 'ㅏ'], ['ㅇ', 'ㅜ'],
      ['ㄱ', 'ㅏ', 'ㄴ'], ['ㅂ', 'ㅏ', 'ㅂ'], ['ㄱ', 'ㅗ', 'ㅇ'], ['ㅇ', 'ㅣ', 'ㄹ'], ['ㅎ', 'ㅏ', 'ㄴ'], ['ㄱ', 'ㅡ', 'ㄹ'], ['ㅂ', 'ㅗ', 'ㅁ'],
    ]
    for (const [i, v, f] of blocks) expect(spoken.has(compose(i, v, f))).toBe(true)
    expect(spoken.has('나는 너를 좋아해')).toBe(true)
    for (const s of DRAMA_SENTENCES) expect(spoken.has(s.ko)).toBe(true)
  })

  it.each(SPEECH_VOICES)('Stimme %s: index.json enthält für jeden Text eine Aufnahme', (voice) => {
    const dir = path.join(process.cwd(), 'public', clipDir(voice))
    const index = path.join(dir, 'index.json')
    expect(fs.existsSync(index), `${clipDir(voice)}/index.json fehlt – bitte \`npm run audio\` ausführen`).toBe(true)
    const ids = new Set<string>(JSON.parse(fs.readFileSync(index, 'utf8')))
    const missing = [...spoken].filter((t) => !ids.has(clipId(t)))
    expect(missing, 'Neue Texte ohne Aufnahme – bitte `npm run audio` ausführen').toEqual([])
    for (const id of ids) expect(fs.existsSync(path.join(dir, `${id}.mp3`)), `${id}.mp3 fehlt`).toBe(true)
  })
})
