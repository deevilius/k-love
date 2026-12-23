import { describe, expect, it } from 'vitest'
import {
  BADGES,
  DAILY_QUESTS,
  MAX_FREEZES,
  applyActivity,
  claimRewards,
  claimable,
  gameOf,
  ghost,
  questsFor,
  seasonQuest,
  rerollQuest,
  streakInfo,
  weekId,
  xpFor,
} from './gamify'
import { LESSONS } from './lessons'
import { emptyProgress, finishPractice, type HangulProgress } from './progress'
import { lessonCards } from './lessonCards'
import { SEASON_DAYS, SEASON_EPOCH, SEASON_THEMES, TIERS, XP_PER_TIER, expectedTier, isBehind, rewardFor, seasonAt, tierOf } from './seasons'
import { addDays } from './srs'
import { CORE_STORIES, STORIES, XMAS_STORIES } from '../content/koreanStories'

/** Eine Runde an einem Tag (mit Übungstag) */
function playRound(p: HangulProgress, day: string, correct = 8, hour = 12) {
  return applyActivity(finishPractice(p, correct, 10, day), { answers: 10, correct, rounds: 1 }, day, hour)
}

describe('Streak mit Pause-Tagen', () => {
  it('ein ausgelassener Tag pro Woche kostet die Serie nicht', () => {
    // Mo 23.11. – Mi 25.11. geübt, Do 26. ausgelassen, Fr 27. geübt
    const days = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-27']
    const s = streakInfo(days, [], '2026-11-27')
    expect(s.count).toBe(4)
    expect(s.paused).toEqual(['2026-11-26'])
  })

  it('zwei Lücken in derselben Woche beenden die Serie', () => {
    const days = ['2026-11-23', '2026-11-25', '2026-11-27']
    expect(streakInfo(days, [], '2026-11-27').count).toBe(2)
  })

  it('zwei Tage am Stück ausgelassen – ohne verdiente Pause-Tage vorbei', () => {
    expect(streakInfo(['2026-11-24', '2026-11-25'], [], '2026-11-28').count).toBe(0)
  })

  it('heute darf noch fehlen, gestern als Pause-Tag ebenso', () => {
    expect(streakInfo(['2026-11-26', '2026-11-27'], [], '2026-11-28').count).toBe(2)
    expect(streakInfo(['2026-11-25', '2026-11-26'], [], '2026-11-28').count).toBe(2)
  })

  it('alle 7 Tage gibt es einen Pause-Tag, er rettet später eine längere Lücke', () => {
    let p = emptyProgress()
    let day = '2026-11-02'
    for (let i = 0; i < 7; i++) {
      p = playRound(p, day).p
      day = addDays(day, 1)
    }
    expect(gameOf(p).freezes).toBe(1)
    // Drei Tage Pause (09.–11.11.): einen deckt der Wochen-Pausetag, einen der verdiente, … reicht nicht für drei
    const r = playRound(p, '2026-11-11')
    // 09. und 10. fehlen: Mo 09. (neue Woche) als Wochenpause, 10. mit dem verdienten Pause-Tag
    expect(r.freezeUsed).toEqual(['2026-11-10'])
    expect(gameOf(r.p).freezes).toBe(0)
    expect(streakInfo(r.p.days, gameOf(r.p).freezeDays, '2026-11-11').count).toBeGreaterThanOrEqual(8)
  })

  it('höchstens zwei verdiente Pause-Tage', () => {
    let p = emptyProgress()
    let day = '2026-10-01'
    for (let i = 0; i < 30; i++) {
      p = playRound(p, day).p
      day = addDays(day, 1)
    }
    expect(gameOf(p).freezes).toBe(MAX_FREEZES)
  })
})

describe('Quests', () => {
  it('drei Tagesquests, gleich für denselben Tag, neue am nächsten Tag', () => {
    const p = emptyProgress()
    const a = questsFor(p, '2026-11-28')
    expect(a.daily).toHaveLength(3)
    expect(questsFor(p, '2026-11-28').daily.map((s) => s.id)).toEqual(a.daily.map((s) => s.id))
    expect(a.weekly.at(-1)!.id).toBe(`season-${seasonAt('2026-11-28').id}`)
    // Nur Quests, die schon gehen: am Anfang kein Hören, Sprechen oder Spiele
    for (const s of a.daily) expect(['d-listen', 'd-speak', 'd-blitz', 'd-memory', 'd-fixed', 'd-due', 'd-tiles']).not.toContain(s.id)
  })

  it('Fortschritt zählt, erledigte Quests bringen XP', () => {
    let p = emptyProgress()
    const day = '2026-11-28'
    const q = questsFor(p, day)
    const r1 = playRound(p, day, 10)
    p = r1.p
    const daily = gameOf(p).quests!.daily
    const rounds = daily.find((s) => s.id === 'd-rounds')
    if (rounds) expect(rounds.progress).toBe(1)
    const r2 = playRound(p, day, 10)
    const done = r2.quests.map((x) => x.id)
    if (q.daily.some((s) => s.id === 'd-rounds')) expect(done).toContain('d-rounds')
    expect(r2.xp).toBeGreaterThanOrEqual(xpFor({ rounds: 1, correct: 10 }))
  })

  it('eine Tagesquest lässt sich einmal tauschen', () => {
    const day = '2026-11-28'
    const p = rerollQuest(emptyProgress(), day, 0)
    const q = gameOf(p).quests!
    expect(q.rerolled).toBe(true)
    expect(new Set(q.daily.map((s) => s.id)).size).toBe(3)
    expect(rerollQuest(p, day, 1)).toBe(p)
    expect(DAILY_QUESTS.length).toBeGreaterThan(3)
  })
})

describe('XP, Abzeichen und Wochenvergleich', () => {
  it('XP belohnen vor allem das, was beim Lernen hilft', () => {
    expect(xpFor({ rounds: 1, correct: 8 })).toBe(26)
    expect(xpFor({ fixed: 1 })).toBeGreaterThan(xpFor({ correct: 1 }))
    expect(xpFor({ speak: 1 })).toBeGreaterThan(xpFor({ listen: 1 }))
  })

  it('erste Runde gibt ein Abzeichen, Nachteule nach 22 Uhr', () => {
    const r = playRound(emptyProgress(), '2026-11-28', 8, 23)
    const ids = r.badges.map((b) => b.id)
    expect(ids).toContain('first')
    expect(ids).toContain('night')
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length)
    // Nicht doppelt
    expect(playRound(r.p, '2026-11-28').badges.map((b) => b.id)).not.toContain('first')
  })

  it('Du gegen dich letzte Woche', () => {
    let p = playRound(emptyProgress(), '2026-11-20').p
    p = playRound(p, '2026-11-27').p
    const g = ghost(p, '2026-11-27')
    expect(g.thisWeek).toBeGreaterThan(0)
    expect(g.lastWeek).toBeGreaterThan(0)
    expect(weekId('2026-11-27')).toBe('2026-W48')
    expect(weekId('2027-01-01')).toBe('2026-W53')
  })
})

describe('Seasonpass', () => {
  it('4-Wochen-Seasons ab dem Startdatum', () => {
    expect(seasonAt(SEASON_EPOCH).id).toBe('s1')
    expect(seasonAt(addDays(SEASON_EPOCH, SEASON_DAYS - 1)).id).toBe('s1')
    expect(seasonAt(addDays(SEASON_EPOCH, SEASON_DAYS)).id).toBe('s2')
    expect(seasonAt('2026-01-01').id).toBe('s1')
    expect(seasonAt(SEASON_EPOCH).daysLeft).toBe(SEASON_DAYS)
  })

  it('Belohnungen: alle 30 Stufen haben eine, Stufe 10 der ersten Season ist die Bonus-Geschichte', () => {
    const s = seasonAt(SEASON_EPOCH)
    for (let t = 1; t <= TIERS; t++) expect(rewardFor(s, t)).toBeTruthy()
    expect(rewardFor(s, 10)).toEqual({ kind: 'story', value: 'cafe-date' })
    expect(STORIES.some((x) => x.id === 'cafe-date' && x.season === 's1')).toBe(true)
    // Die Heiligabend-Geschichte gehört zum Weihnachtsspecial und zählt nicht für „Alle Geschichten gelesen“
    expect(XMAS_STORIES.map((x) => x.id)).toEqual(['heiligabend'])
    expect(CORE_STORIES.some((x) => x.special)).toBe(false)
  })

  it('Season-Aufgabe: alle Stufen gibt es, die laufende und die nächste Season haben genug Stoff', () => {
    for (const t of SEASON_THEMES) for (const id of t.focus) expect(LESSONS.some((l) => l.id === id), id).toBe(true)
    for (const n of [1, 2]) {
      const cards = SEASON_THEMES[n].focus.flatMap((id) => lessonCards(LESSONS.find((l) => l.id === id)!).map((c) => c.ko))
      expect(new Set(cards).size, SEASON_THEMES[n].title).toBeGreaterThanOrEqual(55)
    }
    // Wenige Stufen werden genannt, viele über die Markierung beschrieben
    expect(seasonQuest(SEASON_EPOCH).text).toContain('Café & Alltag')
    expect(seasonQuest('2026-12-23').text).toContain('❄️ Season')
  })

  it('XP füllen den Pass, Belohnungen lassen sich abholen', () => {
    let p = emptyProgress()
    const day = addDays(SEASON_EPOCH, 2)
    for (let i = 0; i < 12; i++) p = playRound(p, day, 10).p
    const g = gameOf(p)
    expect(g.season!.id).toBe('s1')
    const tier = tierOf(g.season!.xp)
    expect(tier).toBeGreaterThan(0)
    expect(claimable(g, 's1')).toHaveLength(tier)
    const { p: after, rewards } = claimRewards(p, 's1', day)
    expect(rewards).toHaveLength(tier)
    expect(claimable(gameOf(after), 's1')).toEqual([])
    expect(gameOf(after).cosmetics.stickers.length).toBeGreaterThan(0)
  })

  it('Aufholhilfe: wer hinterherhängt, bekommt doppelte XP', () => {
    const s = seasonAt(addDays(SEASON_EPOCH, 14))
    expect(expectedTier(s)).toBeGreaterThan(10)
    expect(isBehind({ id: s.id, xp: 0, claimed: [] }, s)).toBe(true)
    expect(isBehind({ id: s.id, xp: TIERS * XP_PER_TIER, claimed: [] }, s)).toBe(false)
    const r = playRound(emptyProgress(), addDays(SEASON_EPOCH, 14))
    expect(r.catchUp).toBe(true)
    expect(r.seasonXp).toBe(r.xp * 2)
  })

  it('beim Season-Wechsel wandert die alte Season ins Archiv und lässt sich nachholen', () => {
    let p = playRound(emptyProgress(), addDays(SEASON_EPOCH, 1)).p
    const s2day = addDays(SEASON_EPOCH, SEASON_DAYS + 1)
    p = playRound(p, s2day).p
    const g = gameOf(p)
    expect(g.season!.id).toBe('s2')
    expect(g.archive.s1.xp).toBeGreaterThan(0)
    const before = g.archive.s1.xp
    p = { ...p, game: { ...g, archiveFocus: 's1' } }
    const r = playRound(p, s2day)
    expect(gameOf(r.p).archive.s1.xp).toBe(before + Math.round(r.xp / 2))
  })
})
