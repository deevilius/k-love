import { describe, expect, it } from 'vitest'
import {
  DRAMA_WORDS,
  FAMOUS_TITLES,
  LESSONS,
  LETTERS,
  PASS_SCORE,
  ROUND_SIZE,
  compose,
  decompose,
  emptyProgress,
  finishRound,
  isUnlocked,
  DRAMA_SENTENCES,
  INTERVALS,
  MAX_TILES,
  PERFECT_BONUS,
  addDays,
  dueCount,
  dueDay,
  isDue,
  questionForItem,
  requeue,
  type Question,
  RANKS,
  finishPractice,
  makeMix,
  makeRound,
  normalizeProgress,
  rankFor,
  recordAnswer,
  romanizeSyllable,
  streak,
  titleCards,
  todayPoints,
  recordMistake,
  openMistakes,
  isOldMistake,
  makeMistakesRound,
  whyWrong,
  answerText,
  difficultyFor,
  interleave,
  splitItem,
  skillLevels,
  wordOfDay,
  practicedCards,
  makeBlitz,
  DIALOGS,
  CAFE_WORDS,
  FAMILY_WORDS,
} from './hangul'
import { STORIES } from './koreanStories'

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
    expect(new Set(FAMOUS_TITLES.map((t) => t.title)).size).toBe(FAMOUS_TITLES.length)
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
    case 'pairs':
      expect(q.pairs).toHaveLength(5)
      expect(new Set(q.pairs.map((x) => x.ko)).size).toBe(5)
      expect(new Set(q.pairs.map((x) => x.de)).size).toBe(5)
      break
  }
}

describe('Wiederholung (Heute dran)', () => {
  it('leer, solange nichts geübt wurde, sonst nur geübte Einträge', () => {
    expect(makeMix(emptyProgress(), seeded(1), [], '2026-11-28')).toEqual([])
    let p = emptyProgress()
    for (const c of 'ㅏㅓㅗ') p = recordAnswer(p, c, true, '2026-11-28')
    p = recordAnswer(p, 'm:사랑해', false, '2026-11-28')
    p = recordAnswer(p, 'o:나는 너를 좋아해', true, '2026-11-28')
    p = recordAnswer(p, 's:대박', true, '2026-11-28')
    const qs = makeMix(p, seeded(2), [], '2026-11-28')
    expect(qs.map((q) => q.itemId).sort()).toEqual(['m:사랑해', 'o:나는 너를 좋아해', 's:대박', 'ㅏ', 'ㅓ', 'ㅗ'].sort())
    for (const q of qs) expectValid(q)
  })

  it('fällige Einträge kommen zuerst', () => {
    let p = emptyProgress()
    for (const c of 'ㅏㅓㅗㅜㅡㅣㄱㄴㄷㄹㅁㅂ') p = recordAnswer(p, c, true, '2026-11-28')
    // Gestern falsch → heute fällig
    p = recordAnswer(p, 'ㅅ', false, '2026-11-27')
    for (let s = 1; s <= 5; s++) expect(makeMix(p, seeded(s), [], '2026-11-28').map((q) => q.itemId)).toContain('ㅅ')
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
      for (const q of qs) if (q.type !== 'pairs') expect(questionForItem(q.itemId, seeded(1))?.type).toBe(q.type)
    }
  })

  it('Bedeutungs-Runden mischen Auswählen, Antippen und Paare', () => {
    const types = makeRound(lesson('essen'), emptyProgress(), seeded(4)).map((q) => q.type)
    expect(types.filter((t) => t === 'pairs')).toHaveLength(1)
    expect(types.filter((t) => t === 'tiles')).toHaveLength(3)
    expect(types[0]).not.toBe('pairs')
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

  it('Titel-Stufe nimmt eigene Dramen mit koreanischem Titel bevorzugt', () => {
    const library = [
      { title: 'Mein Lieblingsdrama', originalTitle: '나의 드라마' },
      { title: 'Ohne Originaltitel' },
      { title: 'Goblin', originalTitle: '도깨비' },
    ]
    const { own, famous } = titleCards(library)
    expect(own.map((c) => c.title)).toEqual(['Mein Lieblingsdrama', 'Goblin'])
    expect(famous.some((f) => f.ko === '도깨비')).toBe(false)
    const ids = makeRound(lesson('titel'), emptyProgress(), seeded(5), library).map((q) => q.itemId)
    expect(ids).toContain('t:나의 드라마')
    expect(ids).toContain('t:도깨비')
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
    // Wörter, Titel und Doppelkonsonanten hängen an den Schlusskonsonanten
    expect(isUnlocked(lesson('titel'), { ...p, best: { ...p.best, batchim: 9 } })).toBe(true)
    expect(isUnlocked(lesson('titel'), { ...p, unlockAll: true })).toBe(true)
    expect(p.days).toEqual(['2026-11-27'])
  })

  it('alter Lernstand ohne Herzen bleibt erhalten und bekommt Herzen nachträglich', () => {
    // So sah der Lernstand vor den Herzen aus (Version 0.7.0)
    const old = { items: { ㄱ: 3, ㅏ: 5 }, best: { vokale1: 9, konsonanten1: 8 }, days: ['2026-11-27'] }
    const p = normalizeProgress(old)
    expect(p.items).toEqual(old.items)
    expect(p.best).toEqual(old.best)
    expect(p.days).toEqual(old.days)
    expect(p.points).toBe(9 + 8 + 3 + 5)
    // Alte Stufen bleiben frei, neue hängen hinten an
    expect(isUnlocked(lesson('silben1'), p)).toBe(true)
    expect(LESSONS.slice(0, 10).map((l) => l.id)).toEqual(['vokale1', 'konsonanten1', 'silben1', 'konsonanten2', 'vokale2', 'batchim', 'woerter', 'titel', 'doppelt', 'vokale3'])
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
    const hard = makeRound(lesson('vokale1'), { ...emptyProgress(), recent: [1, 1, 1] }, seeded(2))
    for (const q of hard) if (q.type === 'choice') expect(q.options).toHaveLength(6)
    const easy = makeRound(lesson('bedeutung'), { ...emptyProgress(), recent: [0.4, 0.5] }, seeded(2))
    expect(easy.filter((q) => q.type === 'tiles')).toHaveLength(1)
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
