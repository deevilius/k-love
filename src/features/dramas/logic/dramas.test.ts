import { describe, expect, it } from 'vitest'
import { episodesPerMonth, watchedEpisodes } from './stats'
import { bestMatch, mapShowDetails, streamingPlatform, type PosterCandidate } from './freePosters'
import { findDuplicate, libraryMatches } from './duplicates'
import { emptyDrama } from '../../../db/repo'

describe('Statistik', () => {
  it('zählt Rewatches bei den gesehenen Episoden mit', () => {
    expect(watchedEpisodes(emptyDrama({ status: 'completed', episodes: 16, rewatchCount: 1 }))).toBe(32)
    expect(watchedEpisodes(emptyDrama({ status: 'watching', episodes: 16, currentEpisode: 3 }))).toBe(3)
  })

  it('verteilt das Episoden-Log auf die letzten 12 Monate', () => {
    const now = new Date(2026, 10, 15)
    const months = episodesPerMonth([emptyDrama({ watchLog: { '2026-11-01': 2, '2026-10-31': 1, '2024-01-01': 5 } })], now)
    expect(months).toHaveLength(12)
    expect(months.at(-1)).toMatchObject({ key: '2026-11', value: 2 })
    expect(months.at(-2)).toMatchObject({ key: '2026-10', value: 1 })
    expect(months.reduce((a, m) => a + m.value, 0)).toBe(3)
  })
})

describe('bestMatch', () => {
  const c = (title: string, year: number, korean = true): PosterCandidate => ({ key: title + year, source: 'TVmaze', title, year, posterUrl: 'x', korean, info: {} })
  it('bevorzugt den exakten Titel', () => {
    expect(bestMatch([c('Goblin 2', 2020), c('Goblin', 2016)], 'Goblin')?.year).toBe(2016)
  })
  it('nimmt lieber nichts als etwas Falsches', () => {
    expect(bestMatch([c('Something Else', 2010, false)], 'Goblin', 2016)).toBeUndefined()
  })
})

describe('bestMatch mit deutschem Titel', () => {
  it('zählt den deutschen Titel wie einen exakten Treffer', () => {
    const c: PosterCandidate = { key: 'a', source: 'TVmaze', title: 'Guardian: The Lonely and Great God', germanTitle: 'Goblin', year: 2016, posterUrl: 'x', korean: true, info: {} }
    expect(bestMatch([c], 'goblin')?.key).toBe('a')
  })
})

describe('mapShowDetails', () => {
  const show = {
    id: 1,
    name: 'Guardian: The Lonely and Great God',
    webChannel: null,
    network: { name: 'tvN', country: { code: 'KR' } },
    _embedded: {
      episodes: [{ season: 1 }, { season: 1 }, { season: 2 }],
      cast: ['A', 'B', 'C', 'D', 'E', 'F'].map((name) => ({ person: { name } })),
    },
  }
  it('liest Episoden, Staffeln und die ersten fünf Darsteller', () => {
    const r = mapShowDetails(show)
    expect(r).toMatchObject({ episodes: 3, seasons: 2, actors: ['A', 'B', 'C', 'D', 'E'] })
  })
  it('nimmt den koreanischen und den deutschen Alternativtitel', () => {
    const r = mapShowDetails(show, [
      { name: 'Goblin', country: { code: 'US' } },
      { name: '도깨비', country: { code: 'KR' } },
      { name: 'Goblin – Der einsame Gott', country: { code: 'DE' } },
    ])
    expect(r.originalTitle).toBe('도깨비')
    expect(r.title).toBe('Goblin – Der einsame Gott')
  })
  it('lässt Originaltitel und deutschen Titel leer, wenn es keine gibt', () => {
    const r = mapShowDetails(show, [{ name: 'Goblin', country: { code: 'US' } }])
    expect(r.originalTitle).toBeUndefined()
    expect(r.title).toBeUndefined()
  })
})

describe('streamingPlatform', () => {
  it('trägt nur in Deutschland nutzbare Streamingdienste ein', () => {
    expect(streamingPlatform({ webChannel: null, network: { name: 'tvN' } })).toBeUndefined()
    expect(streamingPlatform({ webChannel: { name: 'Netflix' }, network: { name: 'JTBC' } })).toBe('Netflix')
    expect(streamingPlatform({ webChannel: { name: 'Disney+' }, network: null })).toBe('Disney+')
  })
})

describe('findDuplicate', () => {
  const lib = [
    emptyDrama({ id: 'a', title: 'Crash Landing on You', originalTitle: '사랑의 불시착' }),
    emptyDrama({ id: 'b', title: 'Goblin', tvmazeId: 123 }),
  ]
  it('erkennt andere Schreibweise und Leerzeichen', () => {
    expect(findDuplicate(emptyDrama({ title: '  crash landing on you! ' }), lib)?.id).toBe('a')
  })
  it('erkennt den Originaltitel', () => {
    expect(findDuplicate(emptyDrama({ title: '사랑의 불시착' }), lib)?.id).toBe('a')
  })
  it('erkennt dieselbe TVmaze-Serie unter anderem Titel', () => {
    expect(findDuplicate(emptyDrama({ title: 'Guardian', tvmazeId: 123 }), lib)?.id).toBe('b')
  })
  it('zählt den Eintrag selbst nicht', () => {
    expect(findDuplicate(lib[1], lib)).toBeUndefined()
    expect(findDuplicate(emptyDrama({ title: 'Vincenzo' }), lib)).toBeUndefined()
  })
  it('findet Einträge für die Vorschläge', () => {
    expect(libraryMatches('crash', lib).map((d) => d.id)).toEqual(['a'])
    expect(libraryMatches('g', lib)).toEqual([])
  })
})
