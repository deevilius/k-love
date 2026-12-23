import { describe, expect, it } from 'vitest'
import { DRAMA_WORDS, CHRISTMAS_WORDS, CHRISTMAS_DIALOGS, emojiFor, DRAMA_SENTENCES, DIALOGS, CAFE_WORDS, FAMILY_WORDS } from '../content/koreanContent'
import { CONSONANT_FAMILIES, FAMILY_ITEMS, LETTER_STEPS, LETTERS } from './letters'
import { TABLE_INITIALS, TABLE_VOWELS, syllableLevel, compose, decompose, romanizeSyllable } from './syllables'
import { spokenTexts } from './speechTexts'
import { LESSONS, XMAS_LESSONS, CORE_LESSONS, SPECIAL_LESSONS, PASS_SCORE, ROUND_SIZE, lessonGroup } from './lessons'
import {
  groupPassed,
  dueCount,
  questionForItem,
  requeue,
  makeMix,
  openMistakes,
  makeMistakesRound,
  interleave,
  splitItem,
  makeHangulRound,
  makeBossRound,
} from './review'
import {
  emptyProgress,
  finishRound,
  isUnlocked,
  nextOpenLesson,
  INTERVALS,
  PERFECT_BONUS,
  dueDay,
  isDue,
  RANKS,
  finishPractice,
  normalizeProgress,
  rankFor,
  recordAnswer,
  streak,
  todayPoints,
  recordMistake,
  isOldMistake,
  difficultyFor,
  HANGUL_BASE,
  HANGUL_READY_COUNT,
  SURE_LEVEL,
  isSure,
  hangulGap,
  hangulReady,
  waitsForHangul,
} from './progress'
import { MAX_TILES } from './questions'
import { addDays } from './srs'
import { type Question, answerText } from './questionTypes'
import { makeRound } from './rounds'
import { whyWrong, compareTiles, partDiff, itemLabel } from './mistakes'
import { skillLevels } from './skills'
import { wordOfDay, practicedCards, makeBlitz } from './games'
import { GRAMMAR_MAX_CHOICE, endingReason, endsWithConsonant } from './grammar'
import { lessonCards } from './lessonCards'
import { ENDING_PAIRS, ENDING_ROLE, GRAMMAR_TOPICS } from '../content/koreanGrammar'
import { STORIES } from '../content/koreanStories'

/** Reproduzierbarer Zufall */
function seeded(seed = 1) {
  // mulberry32
  let a = seed * 0x9e3779b9
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const lesson = (id: string) => LESSONS.find((l) => l.id === id)!

describe('Silbenblöcke', () => {
  it('setzt zusammen und zerlegt', () => {
    expect(compose('ㄱ', 'ㅏ')).toBe('가')
    expect(compose('ㅎ', 'ㅏ', 'ㄴ')).toBe('한')
    expect(compose('ㄱ', 'ㅡ', 'ㄹ')).toBe('글')
    expect(decompose('뷁')).toEqual({ initial: 'ㅂ', vowel: 'ㅞ', final: 'ㄺ' })
    expect(decompose('a')).toBeNull()
  })

  it('romanisiert einzelne Silben', () => {
    expect(romanizeSyllable('가')).toBe('ga')
    expect(romanizeSyllable('한')).toBe('han')
    expect(romanizeSyllable('글')).toBe('geul')
    expect(romanizeSyllable('응')).toBe('eung')
    expect(romanizeSyllable('밥')).toBe('bap')
    expect(romanizeSyllable('리')).toBe('ri')
    expect(romanizeSyllable('짜')).toBe('jja')
  })
})

describe('Daten', () => {
  it('jedes Zeichen kommt genau einmal vor und steckt in einer Stufe', () => {
    const chars = LETTERS.map((l) => l.ch)
    expect(new Set(chars).size).toBe(chars.length)
    const inLessons = LESSONS.flatMap((l) => (l.kind === 'letters' ? [...l.letters] : []))
    expect(inLessons.sort()).toEqual([...chars].sort())
  })

  it('Umschriften und Wörter sind eindeutig', () => {
    expect(new Set(LETTERS.map((l) => l.rom)).size).toBe(LETTERS.length)
    expect(new Set(DRAMA_WORDS.map((w) => w.rom)).size).toBe(DRAMA_WORDS.length)
  })

  it('Drama-Sätze: Wörter ergeben den Satz, die Stufen haben genug Sätze', () => {
    for (const s of DRAMA_SENTENCES) expect(s.tokens.map((t) => t.ko).join(' ')).toBe(s.ko)
    expect(new Set(DRAMA_SENTENCES.map((s) => s.ko)).size).toBe(DRAMA_SENTENCES.length)
    for (const id of ['saetze1', 'saetze2']) {
      const l = lesson(id)
      if (l.kind !== 'sentences') throw new Error(id)
      expect(l.sentences.length).toBeGreaterThanOrEqual(ROUND_SIZE)
    }
  })

  it('Bedeutungs-Stufen: Wörter und Übersetzungen sind je Stufe eindeutig', () => {
    for (const l of LESSONS) {
      if (l.kind !== 'meaning') continue
      expect(new Set(l.words.map((w) => w.ko)).size).toBe(l.words.length)
      expect(new Set(l.words.map((w) => w.de)).size).toBe(l.words.length)
    }
  })
})

/** Jede Frage muss lösbar und eindeutig sein */
function expectValid(q: Question) {
  switch (q.type) {
    case 'choice':
      // Laut-Kontraste haben 2–3 Antworten, sonst 3–6 je nach Schwierigkeit
      expect(q.options.length).toBeGreaterThanOrEqual(2)
      expect(q.options.length).toBeLessThanOrEqual(6)
      expect(new Set(q.options).size).toBe(q.options.length)
      expect(q.options).toContain(q.answer)
      break
    case 'tiles':
    case 'order': {
      // Die Lösung lässt sich aus den Kacheln legen, und es gibt Platz für die Tasten 1–9
      const rest = [...q.tiles]
      for (const t of q.answer) {
        const i = rest.indexOf(t)
        expect(i, `Kachel ${t} fehlt`).toBeGreaterThanOrEqual(0)
        rest.splice(i, 1)
      }
      expect(q.tiles.length).toBeLessThanOrEqual(MAX_TILES)
      if (q.type === 'tiles') {
        expect(rest.length).toBeGreaterThanOrEqual(2)
      } else {
        expect(q.answer.join(' ')).toBe(q.sentence)
        expect(q.gloss.map((g) => g.ko)).toEqual(q.answer)
        // nie schon fertig sortiert
        expect(q.tiles.join(' ')).not.toBe(q.sentence)
      }
      break
    }
    case 'attach': {
      // Alle Endungen liegen bereit, dazu mindestens zwei falsche – sonst verriete der Tipp die Lösung
      expect(q.answer.length).toBe(q.words.filter((w) => w.gap).length)
      expect(new Set(q.tiles).size).toBe(q.tiles.length)
      for (const t of q.answer) expect(q.tiles).toContain(t)
      expect(q.tiles.length - q.answer.length).toBeGreaterThanOrEqual(2)
      const ends = [...q.answer]
      expect(q.words.map((w) => (w.gap ? w.ko + ends.shift() : w.ko)).join(' ')).toBe(q.sentence)
      break
    }
    case 'pairs':
      expect(q.pairs).toHaveLength(5)
      expect(new Set(q.pairs.map((x) => x.ko)).size).toBe(5)
      expect(new Set(q.pairs.map((x) => x.de)).size).toBe(5)
      break
  }
}

describe('Wiederholung (Heute dran)', () => {
  it('leer, solange nichts geübt wurde, sonst nur geübte Einträge', () => {
    expect(makeMix(emptyProgress(), seeded(1), '2026-11-28')).toEqual([])
    let p = emptyProgress()
    for (const c of 'ㅏㅓㅗ') p = recordAnswer(p, c, true, '2026-11-28')
    p = recordAnswer(p, 'm:사랑해', false, '2026-11-28')
    p = recordAnswer(p, 'o:나는 너를 좋아해', true, '2026-11-28')
    p = recordAnswer(p, 's:대박', true, '2026-11-28')
    const qs = makeMix(p, seeded(2), '2026-11-28')
    expect(qs.map((q) => q.itemId).sort()).toEqual(['m:사랑해', 'o:나는 너를 좋아해', 's:대박', 'ㅏ', 'ㅓ', 'ㅗ'].sort())
    for (const q of qs) expectValid(q)
  })

  it('fällige Einträge kommen zuerst', () => {
    let p = emptyProgress()
    for (const c of 'ㅏㅓㅗㅜㅡㅣㄱㄴㄷㄹㅁㅂ') p = recordAnswer(p, c, true, '2026-11-28')
    // Gestern falsch → heute fällig
    p = recordAnswer(p, 'ㅅ', false, '2026-11-27')
    for (let s = 1; s <= 5; s++) expect(makeMix(p, seeded(s), '2026-11-28').map((q) => q.itemId)).toContain('ㅅ')
  })

  it('Intervalle: richtig rückt weiter nach hinten, falsch ist sofort wieder dran', () => {
    let p = emptyProgress()
    p = recordAnswer(p, 'ㄱ', true, '2026-11-28')
    expect(dueDay(p, 'ㄱ')).toBe(addDays('2026-11-28', INTERVALS[1]))
    p = recordAnswer(p, 'ㄱ', true, '2026-11-29')
    expect(dueDay(p, 'ㄱ')).toBe(addDays('2026-11-29', INTERVALS[2]))
    expect(isDue(p, 'ㄱ', '2026-11-30')).toBe(false)
    expect(isDue(p, 'ㄱ', '2026-12-01')).toBe(true)
    p = recordAnswer(p, 'ㄱ', false, '2026-11-30')
    expect(isDue(p, 'ㄱ', '2026-11-30')).toBe(true)
    expect(dueCount(p, '2026-11-30')).toBe(1)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('alter Lernstand ohne Fälligkeit zählt ab dem letzten Übungstag', () => {
    const old = normalizeProgress({ items: { ㄱ: 0, ㄴ: 3, ㄷ: 5 }, best: { vokale1: 9 }, days: ['2026-11-20', '2026-11-27'] })
    expect(dueDay(old, 'ㄱ')).toBe('2026-11-27')
    expect(dueDay(old, 'ㄴ')).toBe(addDays('2026-11-27', INTERVALS[3]))
    expect(isDue(old, 'ㄷ', '2026-11-28')).toBe(false)
    expect(dueCount(old, '2026-11-28')).toBe(1)
  })
})

describe('Fehler nochmal', () => {
  it('hängt falsche Fragen einmal an, höchstens drei', () => {
    let q = ['a', 'b', 'c', 'd', 'e']
    q = requeue(q, 0, 5)
    q = requeue(q, 2, 5)
    expect(q).toEqual(['a', 'b', 'c', 'd', 'e', 'a', 'c'])
    // Wiederholungen selbst nicht nochmal
    expect(requeue(q, 5, 5)).toBe(q)
    q = requeue(q, 3, 5)
    expect(requeue(q, 4, 5)).toHaveLength(8)
  })
})

describe('makeRound', () => {
  it.each(LESSONS.map((l) => [l.id, l] as const))('%s: zehn gültige Fragen', (_, l) => {
    for (const seed of [7, 8, 9]) {
      const qs = makeRound(l, emptyProgress(), seeded(seed))
      expect(qs).toHaveLength(ROUND_SIZE)
      for (const q of qs) expectValid(q)
      // nie zweimal dieselbe Frage direkt hintereinander
      for (let i = 1; i < qs.length; i++) expect(qs[i].itemId).not.toBe(qs[i - 1].itemId)
      // jede Frage lässt sich auch einzeln wieder erzeugen (für die Wiederholung) – außer Paare
      for (const q of qs) if (q.type !== 'pairs') expect(questionForItem(q.itemId, seeded(1))?.type).toBe(l.kind === 'grammar' ? 'attach' : q.type)
    }
  })

  it('Bedeutungs-Runden mischen Auswählen, Antippen und Paare', () => {
    const essen = lesson('essen')
    const fresh = makeRound(essen, emptyProgress(), seeded(4)).map((q) => q.type)
    expect(fresh.filter((t) => t === 'pairs')).toHaveLength(1)
    // Neue Wörter erst wiedererkennen, noch nicht selbst bauen
    expect(fresh.filter((t) => t === 'tiles')).toHaveLength(0)
    expect(fresh[0]).not.toBe('pairs')
    // Sicher erkannte Wörter (Lernstand 2) dürfen gebaut werden
    const words = essen.kind === 'meaning' ? essen.words : []
    const known = { ...emptyProgress(), items: Object.fromEntries(words.map((w) => [`m:${w.ko}`, 2])) }
    const types = makeRound(essen, known, seeded(4)).map((q) => q.type)
    expect(types.filter((t) => t === 'tiles')).toHaveLength(2)
    expect(types.filter((t) => t === 'pairs')).toHaveLength(1)
  })

  it('einsilbige Wörter werden aus Zeichen gebaut', () => {
    const q = questionForItem('s:밥', seeded(1))
    expect(q?.type).toBe('tiles')
    if (q?.type === 'tiles') expect(q.answer).toEqual(['ㅂ', 'ㅏ', 'ㅂ'])
  })

  it('Silben-Ablenker unterscheiden sich in genau einem Bestandteil', () => {
    for (const q of makeRound(lesson('batchim'), emptyProgress(), seeded(3))) {
      if (q.type !== 'choice') throw new Error('Silben sind Auswahlfragen')
      expect(romanizeSyllable(q.prompt)).toBe(q.answer)
      expect(decompose(q.prompt)!.final).not.toBe('')
    }
  })

  it('schwache Zeichen kommen öfter dran', () => {
    const l = lesson('vokale1')
    let p = emptyProgress()
    for (const c of 'ㅏㅓㅗㅜㅡ') for (let i = 0; i < 5; i++) p = recordAnswer(p, c, true)
    const counts = new Map<string, number>()
    for (let s = 1; s <= 30; s++) for (const q of makeRound(l, p, seeded(s))) counts.set(q.itemId, (counts.get(q.itemId) ?? 0) + 1)
    expect(counts.get('ㅣ')!).toBeGreaterThan(counts.get('ㅏ')! * 2)
  })
})

describe('Fortschritt', () => {
  it('richtig steigt bis 5, falsch senkt den Lernstand (statt alles auf 0)', () => {
    let p = emptyProgress()
    for (let i = 0; i < 7; i++) p = recordAnswer(p, 'ㄱ', true)
    expect(p.items['ㄱ']).toBe(5)
    const after = recordAnswer(p, 'ㄱ', false).items['ㄱ']
    expect(after).toBeLessThan(5)
    expect(after).toBeGreaterThan(0)
    // Ein neues Zeichen, gleich falsch, bleibt bei 0
    expect(recordAnswer(emptyProgress(), 'ㄴ', false).items['ㄴ']).toBe(0)
  })

  it('schaltet Stufen ab 8 von 10 frei, behält das beste Ergebnis', () => {
    let p = emptyProgress()
    expect(isUnlocked(lesson('vokale1'), p)).toBe(true)
    expect(isUnlocked(lesson('konsonanten1'), p)).toBe(false)
    p = finishRound(p, 'vokale1', PASS_SCORE - 1, '2026-11-27')
    expect(isUnlocked(lesson('konsonanten1'), p)).toBe(false)
    p = finishRound(p, 'vokale1', PASS_SCORE, '2026-11-27')
    p = finishRound(p, 'vokale1', 3, '2026-11-27')
    expect(p.best.vokale1).toBe(PASS_SCORE)
    expect(isUnlocked(lesson('konsonanten1'), p)).toBe(true)
    // Wörter und Doppelkonsonanten hängen an den Schlusskonsonanten
    expect(isUnlocked(lesson('doppelt'), { ...p, best: { ...p.best, batchim: 9 } })).toBe(true)
    expect(isUnlocked(lesson('doppelt'), { ...p, unlockAll: true })).toBe(true)
    expect(p.days).toEqual(['2026-11-27'])
  })

  it('nächste Stufe: erste freie, noch nicht bestandene', () => {
    const p = emptyProgress()
    expect(nextOpenLesson(p)?.id).toBe('vokale1')
    const after = finishRound(p, 'vokale1', PASS_SCORE, '2026-11-27')
    expect(nextOpenLesson(after)?.id).toBe('konsonanten1')
    expect(nextOpenLesson(after, lesson('vokale1'))?.id).toBe('konsonanten1')
    const all = { ...p, best: Object.fromEntries(LESSONS.map((l) => [l.id, ROUND_SIZE])) }
    expect(nextOpenLesson(all)).toBeUndefined()
    expect(nextOpenLesson(all, lesson('vokale1'))?.id).toBe('konsonanten1')
  })

  it('alter Lernstand ohne Herzen bleibt erhalten und bekommt Herzen nachträglich', () => {
    // So sah der Lernstand vor den Herzen aus (Version 0.7.0)
    const old = { items: { ㄱ: 3, ㅏ: 5 }, best: { vokale1: 9, konsonanten1: 8 }, days: ['2026-11-27'] }
    const p = normalizeProgress(old)
    expect(p.items).toEqual(old.items)
    expect(p.best).toEqual(old.best)
    expect(p.days).toEqual(old.days)
    expect(p.points).toBe(9 + 8 + 3 + 5)
    // Alte Stufen bleiben frei: Ihre Voraussetzungen ändern sich nie, auch wenn neue Stufen dazwischen stehen
    expect(isUnlocked(lesson('silben1'), p)).toBe(true)
    const requires = Object.fromEntries(LESSONS.map((l) => [l.id, l.requires]))
    expect(requires).toMatchObject({
      vokale1: undefined,
      konsonanten1: 'vokale1',
      silben1: 'konsonanten1',
      konsonanten2: 'silben1',
      vokale2: 'konsonanten2',
      batchim: 'vokale2',
      woerter: 'batchim',
      doppelt: 'batchim',
      vokale3: 'doppelt',
      bauen: 'batchim',
    })
    // Jede Stufe außer der ersten nennt ihre Voraussetzung ausdrücklich, und die steht davor
    for (const [i, l] of LESSONS.entries()) {
      if (i === 0) continue
      expect(l.requires, l.id).toBeDefined()
      expect(LESSONS.findIndex((x) => x.id === l.requires), l.id).toBeLessThan(i)
    }
    // Einmal gespeicherte Herzen werden nicht neu berechnet
    expect(normalizeProgress({ ...old, points: 2 }).points).toBe(2)
  })

  it('Herzen, Tagesziel und Ränge', () => {
    let p = emptyProgress()
    p = recordAnswer(p, 'ㄱ', true, '2026-11-28')
    p = recordAnswer(p, 'ㄴ', false, '2026-11-28')
    p = recordAnswer(p, 'ㄷ', true, '2026-11-28')
    expect(p.points).toBe(2)
    expect(todayPoints(p, '2026-11-28')).toBe(2)
    expect(todayPoints(p, '2026-11-29')).toBe(0)
    p = finishRound(p, 'vokale1', ROUND_SIZE, '2026-11-28')
    expect(p.points).toBe(2 + PERFECT_BONUS)
    expect(finishPractice(p, 4, 10, '2026-11-29').points).toBe(p.points)
    expect(rankFor(0).rank.name).toBe('Neuling')
    expect(rankFor(RANKS[1].min).rank).toBe(RANKS[1])
    expect(rankFor(99999).next).toBeUndefined()
  })

  it('zählt Tage in Folge – heute darf noch fehlen', () => {
    expect(streak(['2026-11-25', '2026-11-26', '2026-11-27'], '2026-11-27')).toBe(3)
    expect(streak(['2026-11-25', '2026-11-26'], '2026-11-27')).toBe(2)
    expect(streak(['2026-11-24', '2026-11-26'], '2026-11-27')).toBe(1)
    expect(streak(['2026-11-25'], '2026-11-27')).toBe(0)
    // über den Monatswechsel
    expect(streak(['2026-11-30', '2026-12-01'], '2026-12-01')).toBe(2)
  })
})

describe('Lernkern: Fehlerheft, Schwierigkeit, Mischen', () => {
  it('Fehler landen im Fehlerheft und verschwinden erst an einem späteren Tag', () => {
    let p = recordMistake(emptyProgress(), 'm:사랑해', 'Danke', '2026-11-28')
    p = recordAnswer(p, 'm:사랑해', false, '2026-11-28')
    expect(openMistakes(p).map((m) => m.id)).toEqual(['m:사랑해'])
    // Am selben Tag richtig (Wiederholung in der Runde) – bleibt drin
    p = recordAnswer(p, 'm:사랑해', true, '2026-11-28')
    expect(openMistakes(p)).toHaveLength(1)
    expect(isOldMistake(p, 'm:사랑해', '2026-11-29')).toBe(true)
    p = recordAnswer(p, 'm:사랑해', true, '2026-11-29')
    expect(openMistakes(p)).toHaveLength(0)
    expect(makeMistakesRound(recordMistake(p, 'ㄱ', 'k', '2026-11-29'), seeded(1)).map((q) => q.itemId)).toEqual(['ㄱ'])
  })

  it('erklärt, warum eine Antwort falsch war', () => {
    const q = questionForItem('m:사랑해', () => 0.9)!
    expect(whyWrong(q, 'Danke')).toContain('고마워')
    const l = questionForItem('ㅓ', () => 0.9)!
    expect(whyWrong(l, 'o')).toContain('ㅗ')
    expect(whyWrong(l, answerText(l))).toBeUndefined()
  })

  it('Schwierigkeit folgt der Trefferquote (Ziel etwa 85 %)', () => {
    expect(difficultyFor(emptyProgress())).toBe('normal')
    expect(difficultyFor({ ...emptyProgress(), recent: [1, 1, 0.95] })).toBe('hard')
    expect(difficultyFor({ ...emptyProgress(), recent: [0.5, 0.6] })).toBe('easy')
    // Schwerer erst nach drei sehr guten Runden, leichter schon unter 80 %
    expect(difficultyFor({ ...emptyProgress(), recent: [1, 1] })).toBe('normal')
    expect(difficultyFor({ ...emptyProgress(), recent: [0.9, 0.9, 0.9] })).toBe('normal')
    expect(difficultyFor({ ...emptyProgress(), recent: [0.7, 0.8, 0.8] })).toBe('easy')
    // Schrift-Stufen: auch schwer höchstens vier Antworten
    const hard = makeRound(lesson('vokale1'), { ...emptyProgress(), recent: [1, 1, 1] }, seeded(2))
    for (const q of hard) if (q.type === 'choice') expect(q.options).toHaveLength(4)
    const hardWords = makeRound(lesson('bedeutung'), { ...emptyProgress(), recent: [1, 1, 1] }, seeded(2))
    for (const q of hardWords) if (q.type === 'choice') expect(q.options).toHaveLength(5)
    const easy = makeRound(lesson('bedeutung'), { ...emptyProgress(), recent: [0.4, 0.5] }, seeded(2))
    expect(easy.filter((q) => q.type === 'tiles')).toHaveLength(0)
  })

  it('verwechselbare Zeichen kommen als Ablenker dran', () => {
    let hits = 0
    for (let s = 1; s <= 20; s++) {
      const q = questionForItem('ㅋ', seeded(s))!
      if (q.type === 'choice' && q.options.some((o) => ['ㄱ', 'ㄲ', 'g / k', 'kk'].includes(o))) hits++
    }
    expect(hits).toBe(20)
  })

  it('Mischen: nie zwei gleiche Fragearten hintereinander, wenn es anders geht', () => {
    const ids = ['m:a', 'm:b', 'm:c', 'ㄱ', 'ㄴ', 'o:x']
    const out = interleave(ids, seeded(3))
    expect([...out].sort()).toEqual([...ids].sort())
    for (let i = 1; i < out.length; i++) expect(splitItem(out[i])[0] === splitItem(out[i - 1])[0] && splitItem(out[i])[0] === 'm').toBe(false)
  })

  it('Fähigkeiten, Wort des Tages, Spiele', () => {
    let p = emptyProgress()
    for (let i = 0; i < 4; i++) p = recordAnswer(p, 'ㄱ', true)
    const read = skillLevels(p).find((s) => s.skill === 'read')!
    expect(read.sure).toBe(1)
    expect(read.value).toBeGreaterThan(0)
    expect(wordOfDay('2026-11-28').ko).toBe(wordOfDay('2026-11-28').ko)
    for (const c of 'ㅏㅓㅗㅜㅡㅣ') p = recordAnswer(p, c, true)
    const cards = practicedCards(p)
    expect(cards.length).toBeGreaterThanOrEqual(6)
    const blitz = makeBlitz(cards, 40, seeded(4))
    expect(blitz).toHaveLength(40)
    expect(blitz.some((b) => !b.ok) && blitz.some((b) => b.ok)).toBe(true)
    for (const b of blitz.filter((x) => !x.ok)) expect(cards.find((c) => c.ko === b.ko)!.de).not.toBe(b.de)
  })

  it('Geschichten: Wörter ergeben die Sätze, Fragen sind lösbar, Stufen gibt es', () => {
    for (const s of STORIES) {
      for (const line of s.lines) expect(line.tokens.map((t) => t.ko).join(' ')).toBe(line.ko)
      for (const q of s.questions) expect(q.options).toContain(q.answer)
      expect(LESSONS.some((l) => l.id === s.requires)).toBe(true)
    }
  })

  it('Dialoge und neue Wortlisten sind eindeutig', () => {
    expect(new Set(DIALOGS.map((d) => d.b.ko)).size).toBe(DIALOGS.length)
    expect(new Set(DIALOGS.map((d) => d.a.ko)).size).toBe(DIALOGS.length)
    for (const w of [...CAFE_WORDS, ...FAMILY_WORDS]) expect(w.ko).not.toMatch(/[?!.,]/)
  })
})

describe('Community-Wünsche: Fehler zeigen, sanfter Anstieg, Hangul-Tor', () => {
  const readPassed = { vokale1: 9, konsonanten1: 9, silben1: 9, konsonanten2: 9, vokale2: 9, batchim: 9 }

  it('benennt bei Silben genau, welcher Teil anders ist', () => {
    const q = questionForItem('고', seeded(1))!
    expect(q.type).toBe('choice')
    const why = whyWrong(q, 'geo')!
    expect(why).toContain('거')
    expect(why).toContain('Vokal ㅗ')
    expect(partDiff('가', '간')).toContain('Schlusskonsonant ㄴ')
    expect(partDiff('간', '가')).toContain('kein Schlusskonsonant')
    expect(partDiff('가', '나')).toContain('Anlaut ㄴ')
    expect(partDiff('가', '가')).toBe('')
  })

  it('Baukasten: Unterschied zum richtigen Block', () => {
    const q = questionForItem('b:간', () => 0.1)!
    expect(q.type === 'choice' && q.answer).toBe('간')
    expect(whyWrong(q, '갈')).toContain('Schlusskonsonant ㄴ')
  })

  it('vergleicht Kacheln Platz für Platz', () => {
    expect(compareTiles(['사', '랑', '해'], ['사', '랑', '해'])).toEqual([true, true, true])
    expect(compareTiles(['랑', '사', undefined], ['사', '랑', '해'])).toEqual([false, false, false])
    // gleiche Kacheln sind austauschbar
    expect(compareTiles(['심', '심', '해'], ['심', '심', '해'])).toEqual([true, true, true])
  })

  it('Wörter und Sätze erst, wenn die Grundzeichen sitzen', () => {
    const p = { ...emptyProgress(), best: readPassed }
    expect(isUnlocked(lesson('woerter'), p)).toBe(false)
    expect(waitsForHangul(lesson('woerter'), p)).toBe(true)
    expect(isUnlocked(lesson('doppelt'), p)).toBe(true)
    expect(hangulGap(p)).toHaveLength(HANGUL_BASE.length)
    const sure = Object.fromEntries(HANGUL_BASE.slice(0, HANGUL_READY_COUNT).map((c) => [c, SURE_LEVEL + 1]))
    const ready = { ...p, items: sure }
    expect(hangulReady(ready)).toBe(true)
    expect(isUnlocked(lesson('woerter'), ready)).toBe(true)
    expect(waitsForHangul(lesson('woerter'), ready)).toBe(false)
    // knapp darunter: noch zu
    const almost = { ...p, items: Object.fromEntries(HANGUL_BASE.slice(0, HANGUL_READY_COUNT - 1).map((c) => [c, SURE_LEVEL + 1])) }
    expect(isUnlocked(lesson('woerter'), almost)).toBe(false)
  })

  it('ein schneller Zufallstreffer macht ein Zeichen noch nicht sicher', () => {
    const day = '2026-11-29'
    let p = recordAnswer(emptyProgress(), 'ㄱ', true, day, 1, 3)
    expect(p.items['ㄱ']).toBe(SURE_LEVEL)
    expect(isSure(p, 'ㄱ')).toBe(false)
    p = recordAnswer(p, 'ㄱ', true, day, 1, 3)
    expect(isSure(p, 'ㄱ')).toBe(false)
    p = recordAnswer(p, 'ㄱ', true, day, 1, 3)
    expect(isSure(p, 'ㄱ')).toBe(true)
    // Ein Fehler wirft es zurück
    expect(isSure(recordAnswer(p, 'ㄱ', false, day), 'ㄱ')).toBe(false)
    // Alter Lernstand ab Stufe 3 zählt sofort
    expect(isSure({ ...emptyProgress(), items: { ㄱ: 3 } }, 'ㄱ')).toBe(true)
  })

  it('Bestandsschutz: wer schon weiter war, verliert keine Stufe', () => {
    const p = { ...emptyProgress(), best: { ...readPassed, woerter: 9, bedeutung: 3 } }
    expect(isUnlocked(lesson('woerter'), p)).toBe(true)
    expect(isUnlocked(lesson('bedeutung'), p)).toBe(true)
    expect(isUnlocked(lesson('antippen'), p)).toBe(true)
    expect(isUnlocked(lesson('woerter'), { ...emptyProgress(), best: readPassed, unlockAll: true })).toBe(true)
    // Ein alter Lernstand mit einer Stufe hinter dem Tor
    const old = normalizeProgress({ items: {}, best: { ...readPassed, woerter: 2 }, days: [] })
    expect(isUnlocked(lesson('woerter'), old)).toBe(true)
  })

  it('Runden wiederholen die vorige Stufe desselben Bereichs', () => {
    const p = { ...emptyProgress(), best: readPassed }
    const qs = makeRound(lesson('woerter'), p, seeded(3))
    expect(qs).toHaveLength(ROUND_SIZE)
    expect(qs.filter((q) => !q.itemId.startsWith('w:'))).toHaveLength(2)
    expect(qs[0].itemId.startsWith('w:')).toBe(true)
    // Ohne bestandene Vorstufe: keine Wiederholung
    expect(makeRound(lesson('woerter'), emptyProgress(), seeded(3)).every((q) => q.itemId.startsWith('w:'))).toBe(true)
  })

  it('Sätze: leicht ohne Ablenker, neue Sätze kurz zuerst', () => {
    const s2 = lesson('saetze2')
    const easy = makeRound(s2, { ...emptyProgress(), recent: [0.4, 0.5] }, seeded(5))
    for (const q of easy) if (q.type === 'order') expect(q.tiles).toHaveLength(q.answer.length)
    const lengths = (s2.kind === 'sentences' ? s2.sentences : []).map((s) => s.tokens.length).sort((a, b) => a - b)
    const limit = lengths[Math.max(3, ROUND_SIZE - 1)]
    for (const q of makeRound(s2, emptyProgress(), seeded(5))) if (q.type === 'order') expect(q.answer.length).toBeLessThanOrEqual(limit)
  })

  it('Hören: Diktat erst für Wörter, die man am Klang erkannt hat', () => {
    const fresh = makeRound(lesson('hoeren2'), emptyProgress(), seeded(2))
    expect(fresh.filter((q) => q.type === 'tiles')).toHaveLength(0)
  })

  it('„Hangul festigen“: zehn Zeichenfragen aus den gelernten Stufen', () => {
    const qs = makeHangulRound(emptyProgress(), seeded(1))
    expect(qs).toHaveLength(ROUND_SIZE)
    for (const q of qs) {
      expect('ㅏㅓㅗㅜㅡㅣ').toContain(q.itemId)
      if (q.type === 'choice') expect(q.options.length).toBeLessThanOrEqual(4)
    }
    const more = makeHangulRound({ ...emptyProgress(), best: readPassed }, seeded(1))
    expect(more.every((q) => HANGUL_BASE.includes(q.itemId) || LETTERS.some((l) => l.ch === q.itemId))).toBe(true)
  })
})

describe('Buchstaben-Familien, Hören & bauen, Silbentabelle', () => {
  it('Familien-Fragen sind richtig gestellt: die Lösung steht dabei und passt zur Ableitung', () => {
    for (const ch of FAMILY_ITEMS)
      for (let s = 1; s <= 12; s++) {
        const q = questionForItem(`f:${ch}`, seeded(s))
        expect(q?.type).toBe('choice')
        if (q?.type !== 'choice') continue
        expect(q.options).toContain(q.answer)
        expect(new Set(q.options).size).toBe(q.options.length)
        const step = LETTER_STEPS.find((x) => x.to === ch)
        if (q.caption === 'Welches Zeichen entsteht daraus?') expect(q.answer).toBe(ch)
        else if (q.caption === 'Aus welchem Zeichen ist es entstanden?') expect(q.answer).toBe(step?.from)
        else expect(q.answer).toBe(CONSONANT_FAMILIES.find((f) => f.members.includes(ch))?.place)
      }
  })

  it('jede Familie hat ihre Grundform und keine Lücken', () => {
    for (const f of CONSONANT_FAMILIES) expect(f.members.startsWith(f.base)).toBe(true)
    for (const s of LETTER_STEPS) expect(LETTERS.some((l) => l.ch === s.from) && LETTERS.some((l) => l.ch === s.to)).toBe(true)
  })

  it('Hören & bauen: Kacheln enthalten die Zeichen der Silbe, die Silbe wird nur vorgespielt', () => {
    for (const id of ['hoerbau1', 'hoerbau2'])
      for (let s = 1; s <= 5; s++)
        for (const q of makeRound(lesson(id), emptyProgress(), seeded(s))) {
          if (!q.itemId.startsWith('hb:')) continue
          expect(q.type).toBe('tiles')
          if (q.type !== 'tiles') continue
          expect(q.audio).toBe(true)
          expect(compose(q.answer[0], q.answer[1], q.answer[2] ?? '')).toBe(q.word)
          for (const t of q.answer) expect(q.tiles).toContain(t)
          expect(q.tiles.length).toBeLessThanOrEqual(MAX_TILES)
        }
  })

  it('kein Lernverlust: wer vorher alles bestanden hatte, behält jede Stufe', () => {
    const fresh = ['hoerbau1', 'familien', 'hoerbau2', 'zahlen3', 'zahlen4', 'sino1', 'sino2', 'winter', 'wintersaetze', 'winterdialoge', ...GRAMMAR_TOPICS.map((t) => t.id)]
    const oldIds = LESSONS.map((l) => l.id).filter((id) => !fresh.includes(id))
    const p = { ...emptyProgress(), best: Object.fromEntries(oldIds.map((id) => [id, 9])) }
    // Neue Stufen, die auf neuen aufbauen, werden erst nach und nach frei – alles andere bleibt offen
    for (const l of LESSONS) if (!['zahlen4', 'sino2', 'wintersaetze', 'winterdialoge', ...GRAMMAR_TOPICS.slice(1).map((t) => t.id)].includes(l.id)) expect(isUnlocked(l, p), l.id).toBe(true)
    // Mitten im Lernen: Wer bis „Vokale mit j“ gekommen war, hat die Schlusskonsonanten weiterhin frei
    const mid = { ...emptyProgress(), best: { vokale1: 9, konsonanten1: 9, silben1: 9, konsonanten2: 8, vokale2: 8 } }
    expect(isUnlocked(lesson('batchim'), mid)).toBe(true)
    expect(isUnlocked(lesson('familien'), mid)).toBe(true)
    expect(isUnlocked(lesson('hoerbau1'), mid)).toBe(true)
    // Neue Stufen schließen sich an die schon geschafften an
    expect(isUnlocked(lesson('hoerbau1'), { ...emptyProgress(), best: { vokale1: 9 } })).toBe(false)
  })

  it('Silbentabelle: jede Silbe ist eingesprochen und ihr Lernstand kommt aus allen Übungen', () => {
    const spoken = new Set(spokenTexts())
    for (const c of TABLE_INITIALS) for (const g of TABLE_VOWELS) for (const v of g.vowels) expect(spoken.has(compose(c, v))).toBe(true)
    const p = { ...emptyProgress(), items: { 가: 1, 'b:나': 4, 'hb:다': 2 } }
    expect(syllableLevel(p, '가')).toBe(1)
    expect(syllableLevel(p, '나')).toBe(4)
    expect(syllableLevel(p, '다')).toBe(2)
    expect(syllableLevel(p, '라')).toBe(0)
  })

  it('Alltagsthemen: Voraussetzungen, Bilder, kurze Sätze und eindeutige Antworten', () => {
    const requires = { zahlen2: 'zahlen', reisen: 'bedeutung', einkaufen: 'reisen', wetter: 'bedeutung', zuhause: 'wetter', saetze3: 'einkaufen', saetze4: 'zuhause', dialoge2: 'saetze4' }
    for (const [id, req] of Object.entries(requires)) expect(lesson(id).requires, id).toBe(req)
    for (const id of ['reisen', 'einkaufen', 'wetter', 'zuhause']) {
      const l = lesson(id)
      if (l.kind === 'meaning') for (const w of l.words) expect(emojiFor(w.ko), w.ko).toBeTruthy()
    }
    for (const id of ['saetze3', 'saetze4']) {
      const l = lesson(id)
      if (l.kind === 'sentences') for (const s of l.sentences) expect(s.tokens.length, s.ko).toBeLessThanOrEqual(3)
    }
    // Der Lernstand hängt an der Frage: Sie darf in keiner anderen Dialog-Stufe noch einmal vorkommen
    const dialogs = LESSONS.flatMap((l) => (l.kind === 'dialog' ? l.dialogs : []))
    expect(new Set(dialogs.map((d) => d.a.ko)).size).toBe(dialogs.length)
    expect(new Set(dialogs.map((d) => d.b.ko)).size).toBe(dialogs.length)
  })

  it('Zahlen bis 100: Aufbau, Übersetzung und Voraussetzungen stimmen in beiden Systemen', () => {
    for (const [id, req] of Object.entries({ zahlen3: 'zahlen2', zahlen4: 'zahlen3', sino1: 'zahlen', sino2: 'sino1' })) expect(lesson(id).requires, id).toBe(req)
    const words = (id: string) => {
      const l = lesson(id)
      if (l.kind !== 'meaning') throw new Error(id)
      return l.words
    }
    const value = (w: { de: string }) => Number(/\((\d+)/.exec(w.de)![1])
    const units = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
    const tens = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔']
    const sino = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구']
    const native = (n: number) => (n === 100 ? '백' : tens[Math.floor(n / 10)] + units[n % 10])
    const chinese = (n: number) => (n === 100 ? '백' : (n >= 20 ? sino[Math.floor(n / 10)] : '') + (n >= 10 ? '십' : '') + sino[n % 10])
    for (const id of ['zahlen', 'zahlen2', 'zahlen3', 'zahlen4']) for (const w of words(id)) expect(w.ko, w.de).toBe(native(value(w)))
    for (const id of ['sino1', 'sino2']) for (const w of words(id)) expect(w.ko, w.de).toBe(chinese(value(w)))
    expect(words('zahlen3').map(value)).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100])
    // Jeder Zehner und jeder Einer kommt in den zusammengesetzten Zahlen vor
    const n4 = words('zahlen4').map(value)
    expect(new Set(n4.map((n) => Math.floor(n / 10))).size).toBe(8)
    expect(new Set(n4.map((n) => n % 10)).size).toBe(9)
    const s2 = words('sino2').map(value)
    for (let n = 20; n <= 100; n += 10) expect(s2).toContain(n)
    expect(new Set(s2.map((n) => n % 10)).size).toBe(10)
    // Beide Systeme bleiben an der Übersetzung unterscheidbar (Memory, Paare, Fehlererklärung)
    const de = new Map([...words('zahlen'), ...words('zahlen2'), ...words('zahlen3'), ...words('zahlen4'), ...words('sino1'), ...words('sino2')].map((w) => [w.ko, w.de]))
    expect(new Set(de.values()).size).toBe(de.size)
  })

  it('Winter-Paket: Voraussetzungen, Bilder und kurze Sätze; kein Satz steht in zwei Satz-Stufen', () => {
    for (const [id, req] of Object.entries({ winter: 'bedeutung', wintersaetze: 'winter', winterdialoge: 'wintersaetze' })) expect(lesson(id).requires, id).toBe(req)
    const words = lesson('winter')
    if (words.kind !== 'meaning') throw new Error('winter')
    for (const w of words.words) expect(emojiFor(w.ko), w.ko).toBeTruthy()
    const l = lesson('wintersaetze')
    if (l.kind !== 'sentences') throw new Error('wintersaetze')
    for (const s of l.sentences) expect(s.tokens.length, s.ko).toBeLessThanOrEqual(3)
    // Der Lernstand hängt am Satz – er darf nur in einer Stufe vorkommen
    const all = LESSONS.flatMap((x) => (x.kind === 'sentences' ? x.sentences.map((s) => s.ko.replace(/[.,!?]/g, '')) : []))
    expect(new Set(all).size).toBe(all.length)
  })

  it('ein Wort heißt in allen Stufen dasselbe (der Lernstand hängt am koreanischen Wort)', () => {
    const seen = new Map<string, string>()
    for (const l of LESSONS)
      if ('words' in l)
        for (const w of l.words) {
          expect(seen.get(w.ko) ?? w.de, w.ko).toBe(w.de)
          seen.set(w.ko, w.de)
        }
  })

  it('Weihnachtsspecial: sechs Stufen nach „Was heißt das?“, mit Bild zu jedem Wort und eindeutigen Antworten', () => {
    expect(XMAS_LESSONS.map((id) => lesson(id).requires)).toEqual(['bedeutung', 'weihnachten', 'weihnachtssaetze', 'weihnachten', 'weihnachten', 'weihnachtssaetze'])
    const p = { ...emptyProgress(), unlockAll: false, best: { bedeutung: 8 } }
    // Das Hangul-Tor gilt als offen, weil schon dahinter geübt wurde
    expect(isUnlocked(lesson('weihnachten'), p)).toBe(true)
    expect(isUnlocked(lesson('weihnachtssaetze'), p)).toBe(false)
    expect(isUnlocked(lesson('weihnachten'), emptyProgress())).toBe(false)
    for (const w of CHRISTMAS_WORDS) expect(emojiFor(w.ko), w.ko).toBeDefined()
    const answers = CHRISTMAS_DIALOGS.map((d) => d.b.ko)
    expect(new Set(answers).size).toBe(answers.length)
  })

  it('Weihnachtsspecial ist ein eigener Bereich: zählt nicht für Lernweg, Bereiche und „Als Nächstes“', () => {
    expect(SPECIAL_LESSONS.map((l) => l.id)).toEqual(XMAS_LESSONS)
    expect(CORE_LESSONS.some((l) => XMAS_LESSONS.includes(l.id))).toBe(false)
    // Wer alle normalen Stufen geschafft hat, hat jeden Bereich geschafft – auch ohne die Weihnachtsstufen
    const core = { ...emptyProgress(), best: Object.fromEntries(CORE_LESSONS.map((l) => [l.id, 9])) }
    for (const g of ['read', 'understand', 'drama', 'hear'] as const) expect(groupPassed(g, core), g).toBe(true)
    // „Als Nächstes“ zeigt nie eine Weihnachtsstufe, auch wenn sie frei ist
    const p = { ...emptyProgress(), best: { ...core.best, saetze1: 5 } }
    expect(nextOpenLesson(p)?.id).toBe('saetze1')
    expect(nextOpenLesson(core)).toBeUndefined()
    // Nach einer Weihnachtsstufe geht es im Special weiter
    const x = { ...core, best: { ...core.best, weihnachten: 9 } }
    expect(XMAS_LESSONS).toContain(nextOpenLesson(x, lesson('weihnachten'))?.id)
  })
})

describe('Grammatik-Bausteine', () => {
  const grammarLessons = LESSONS.flatMap((l) => (l.kind === 'grammar' ? [l] : []))
  const everySentence = GRAMMAR_TOPICS.flatMap((t) => [...t.items, ...t.rules.map((r) => r.example), ...t.lab.map((v) => v.sentence)])

  it('jede Endung passt zum letzten Laut des Wortes – in Übungen, Regeln und Labor', () => {
    for (const s of everySentence) {
      const gaps = s.tokens.filter((t) => t.end !== undefined)
      expect(gaps.length, s.ko).toBeGreaterThanOrEqual(1)
      for (const t of gaps) {
        expect(ENDING_ROLE[t.end!], s.ko).toBeTruthy()
        const pair = ENDING_PAIRS.find((p) => p.includes(t.end!))
        if (pair) expect(t.end, s.ko).toBe(pair[endsWithConsonant(t.stem!) ? 0 : 1])
      }
    }
  })

  it('Übungssätze: eindeutig, falsche Endungen sind falsch, 은/는 und 이/가 stehen nie an derselben Lücke zur Wahl', () => {
    for (const t of GRAMMAR_TOPICS) {
      expect(t.items.length, t.id).toBeGreaterThanOrEqual(ROUND_SIZE)
      expect(new Set(t.items.map((s) => s.ko)).size).toBe(t.items.length)
      expect(new Set(t.items.map((s) => s.de)).size).toBe(t.items.length)
      for (const s of t.items) {
        const ends = s.tokens.flatMap((x) => x.end ?? [])
        for (const w of s.wrong) {
          expect(ends, s.ko).not.toContain(w)
          expect(ENDING_ROLE[w], s.ko).toBeTruthy()
        }
        const all = [...ends, ...s.wrong]
        expect(all.some((e) => '은는'.includes(e)) && all.some((e) => '이가'.includes(e)), s.ko).toBe(false)
      }
    }
  })

  it('Satz-Labor: jede Kombination gibt es genau einmal', () => {
    for (const t of GRAMMAR_TOPICS) {
      const as = new Set(t.lab.map((v) => v.a))
      const bs = new Set(t.lab.map((v) => v.b))
      expect(new Set(t.lab.map((v) => `${v.a}|${v.b}`)).size).toBe(t.lab.length)
      expect(t.lab.length, t.id).toBe(as.size * bs.size)
    }
  })

  it('Runden: wenig Auswahl, dann anhängen, ab Lernstand 2 den Satz bauen', () => {
    for (const l of grammarLessons) {
      for (const seed of [1, 2, 3, 4]) {
        const fresh = makeRound(l, emptyProgress(), seeded(seed))
        expect(fresh.filter((q) => q.type === 'choice').length).toBeLessThanOrEqual(GRAMMAR_MAX_CHOICE)
        const ids = l.topic.items.map((s) => `gr:${l.id}/${s.ko}`)
        const at = (level: number) => makeRound(l, { ...emptyProgress(), items: Object.fromEntries(ids.map((id) => [id, level])) }, seeded(seed))
        for (const q of at(1)) expect(q.type).toBe('attach')
        for (const q of at(2)) {
          expectValid(q)
          expect(q.type).toBe(answerText(q).includes(' ') ? 'order' : 'attach')
        }
      }
    }
  })

  it('erklärt falsche Form und falsche Aufgabe', () => {
    const q = questionForItem('gr:gram-objekt/커피를 마셔요', seeded(1))!
    expect(whyWrong(q, '커피을 마셔요')).toBe('커피을: 을 steht nach einem Konsonanten.')
    expect(whyWrong(q, '커피에 마셔요')).toContain('Gesucht ist 를')
    expect(whyWrong(q, '커피를 마셔요')).toBeUndefined()
    // Bei zwei Lücken geht es um das Wort, das wirklich falsch ist
    const two = questionForItem('gr:gram-objekt/저는 겨울을 좋아해요', seeded(1))!
    expect(whyWrong(two, '저는 겨울를 좋아해요')).toBe('겨울를: 를 steht nach einem Vokal.')
    expect(endingReason('물', '을')).toBe('물 endet auf einen Konsonanten → 을')
    expect(itemLabel(q.itemId)).toBe('커피를 마셔요')
  })

  it('eigener Bereich: Lernkarten mit Regeln zuerst, Wiederholung und Boss, andere Bereiche bleiben bestanden', () => {
    for (const l of grammarLessons) {
      expect(lessonGroup(l)).toBe('grammar')
      expect(lessonCards(l).slice(0, 2).every((c) => c.key.startsWith('regel:'))).toBe(true)
      expect(new Set(lessonCards(l).map((c) => c.key)).size).toBe(l.topic.items.length + l.topic.rules.length)
    }
    const best = Object.fromEntries(LESSONS.filter((l) => l.kind !== 'grammar').map((l) => [l.id, 9]))
    for (const g of ['read', 'understand', 'drama', 'hear'] as const) expect(groupPassed(g, { ...emptyProgress(), best })).toBe(true)
    expect(groupPassed('grammar', { ...emptyProgress(), best })).toBe(false)
    const id = 'gr:gram-ort/집에 있어요'
    const p = recordMistake(recordAnswer(emptyProgress(), id, false, '2026-12-20'), id, '집에서 있어요', '2026-12-20')
    expect(dueCount(p, '2026-12-23')).toBe(1)
    expect(makeMistakesRound(p, seeded(1)).map((q) => q.itemId)).toEqual([id])
    expect(makeBossRound('grammar', p, seeded(1))).toHaveLength(1)
  })
})
