/**
 * Poster & Infos aus frei nutzbaren Quellen – ohne Registrierung/API-Schlüssel.
 *  - TVmaze (api.tvmaze.com): Serien-Datenbank mit vielen K-Dramen – Hauptquelle
 *  - Wikidata: deutsche Titel → TVmaze-ID (TVmaze sucht nur über den Hauptnamen)
 *  - Wikipedia (en): Infobox-Poster, nur als Reserve, wenn TVmaze kein Bild hat
 */
import { STREAMING_PROVIDERS, type Drama } from '../../../types'

export interface PosterCandidate {
  key: string
  source: 'TVmaze' | 'Wikipedia'
  title: string
  /** Deutscher Titel, falls bekannt (z. B. aus Wikidata) */
  germanTitle?: string
  year?: number
  posterUrl: string
  korean: boolean
  info: Partial<Drama>
  tvmazeId?: number
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** TVmaze erlaubt ~20 Anfragen in 10 s – bei 429 kurz warten und noch einmal versuchen */
async function tvmazeFetch(url: string): Promise<Response> {
  const res = await fetch(url)
  if (res.status !== 429) return res
  await sleep(2000)
  return fetch(url)
}

const GENRE_DE: Record<string, string> = {
  Comedy: 'Komödie',
  Romance: 'Romanze',
  Crime: 'Krimi',
  Family: 'Familie',
  Medical: 'Medizin',
  Legal: 'Justiz',
  History: 'Historie',
  Supernatural: 'Übernatürlich',
  Music: 'Musik',
  Science_Fiction: 'Science-Fiction',
  'Science-Fiction': 'Science-Fiction',
  Adventure: 'Abenteuer',
  War: 'Krieg',
  Sports: 'Sport',
}

const stripHtml = (s?: string | null) => (s ? s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() || undefined : undefined)

export interface TvmazeShow {
  id: number
  name: string
  language?: string | null
  genres?: string[]
  premiered?: string | null
  status?: string | null
  type?: string | null
  averageRuntime?: number | null
  rating?: { average?: number | null } | null
  network?: { name: string; country?: { code: string } | null } | null
  webChannel?: { name: string } | null
  image?: { medium?: string; original?: string } | null
  summary?: string | null
}

/** TVmaze-Show → Kandidat (ohne Bild ist posterUrl leer) */
export function mapTvmazeShow(s: TvmazeShow): PosterCandidate {
  const platform = s.webChannel?.name ?? s.network?.name
  const posterUrl = s.image?.original ?? s.image?.medium ?? ''
  const year = s.premiered ? Number(s.premiered.slice(0, 4)) : undefined
  return {
    key: `tvmaze-${s.id}`,
    source: 'TVmaze',
    title: s.name,
    year,
    posterUrl,
    korean: s.language === 'Korean' || s.network?.country?.code === 'KR',
    tvmazeId: s.id,
    info: {
      posterUrl: posterUrl || undefined,
      year,
      genres: (s.genres ?? []).map((g) => GENRE_DE[g] ?? g),
      platform: platform ? normalizePlatform(platform) : undefined,
      overview: stripHtml(s.summary),
      episodeRuntime: s.averageRuntime ?? undefined,
      tvmazeId: s.id,
    },
  }
}

/**
 * Plattform für Nutzer in Deutschland: nur Streamingdienste, die es hier gibt.
 * Koreanische TV-Sender (tvN, JTBC, KBS2 …) helfen beim Finden nicht weiter.
 */
export function streamingPlatform(s: Pick<TvmazeShow, 'webChannel' | 'network'>): string | undefined {
  for (const name of [s.webChannel?.name, s.network?.name]) {
    if (!name) continue
    const p = normalizePlatform(name)
    if ((STREAMING_PROVIDERS as string[]).includes(p)) return p
  }
  return undefined
}

/** Kandidat fürs Formular: Plattform nur, wenn sie in Deutschland nutzbar ist */
function formCandidate(s: TvmazeShow, germanTitle?: string): PosterCandidate {
  const c = mapTvmazeShow(s)
  return { ...c, germanTitle, info: { ...c.info, platform: streamingPlatform(s) } }
}

export async function searchTvmaze(q: string): Promise<PosterCandidate[]> {
  const res = await tvmazeFetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`)
  if (!res.ok) return []
  const data = (await res.json()) as { show: TvmazeShow }[]
  return data.map((r) => formCandidate(r.show))
}

interface WikidataEntity {
  labels?: Record<string, { value: string }>
  claims?: Record<string, { mainsnak?: { datavalue?: { value?: unknown } } }[]>
}

/**
 * Deutscher Titel → TVmaze-Serie über Wikidata (Eigenschaft P8600 = TVmaze-ID).
 * Für Titel, unter denen eine Serie in Deutschland läuft, TVmaze sie aber nicht kennt.
 */
async function searchGermanTitle(q: string): Promise<PosterCandidate[]> {
  const api = 'https://www.wikidata.org/w/api.php?format=json&origin=*'
  const found = await fetch(`${api}&action=wbsearchentities&type=item&language=de&uselang=de&limit=7&search=${encodeURIComponent(q)}`)
  if (!found.ok) return []
  const ids = ((await found.json()) as { search?: { id: string }[] }).search?.map((s) => s.id) ?? []
  if (!ids.length) return []
  const res = await fetch(`${api}&action=wbgetentities&props=labels|claims&languages=de&ids=${ids.join('|')}`)
  if (!res.ok) return []
  const entities = ((await res.json()) as { entities?: Record<string, WikidataEntity> }).entities ?? {}
  const hits = ids
    .map((id) => entities[id])
    .map((e) => ({ tvmaze: Number(e?.claims?.P8600?.[0]?.mainsnak?.datavalue?.value) || undefined, de: e?.labels?.de?.value }))
    .filter((h): h is { tvmaze: number; de: string | undefined } => !!h.tvmaze)
    .slice(0, 3)
  const shows = await Promise.all(
    hits.map(async (h) => {
      const r = await tvmazeFetch(`https://api.tvmaze.com/shows/${h.tvmaze}`)
      return r.ok ? formCandidate((await r.json()) as TvmazeShow, h.de) : undefined
    }),
  )
  return shows.filter((c): c is PosterCandidate => !!c)
}

/** Passt einer der Treffer zum Suchtext (Titel oder deutscher Titel enthält ihn)? */
const fits = (list: PosterCandidate[], q: string) => {
  const t = norm(q)
  return list.some((c) => [c.title, c.germanTitle].some((n) => n && (norm(n).includes(t) || t.includes(norm(n)))))
}

interface WikiPage {
  pageid: number
  title: string
  index: number
  description?: string
  thumbnail?: { source: string }
}

async function searchWikipedia(q: string): Promise<PosterCandidate[]> {
  const url = new URL('https://en.wikipedia.org/w/api.php')
  Object.entries({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrsearch: `${q} South Korean television series`,
    gsrlimit: '8',
    prop: 'pageimages|description',
    piprop: 'thumbnail',
    pithumbsize: '500',
    pilicense: 'any', // Poster sind meist "non-free" und würden sonst fehlen
  }).forEach(([k, v]) => url.searchParams.set(k, v))
  const res = await fetch(url)
  if (!res.ok) return []
  const data = (await res.json()) as { query?: { pages?: Record<string, WikiPage> } }
  return Object.values(data.query?.pages ?? {})
    .filter((p) => p.thumbnail && /television series|drama|web series/i.test(p.description ?? ''))
    .sort((a, b) => a.index - b.index)
    .map((p) => {
      const year = p.description?.match(/\b(19|20)\d{2}\b/)?.[0]
      const title = p.title.replace(/\s*\((?:South Korean )?TV series\)$/i, '')
      return {
        key: `wiki-${p.pageid}`,
        source: 'Wikipedia' as const,
        title,
        year: year ? Number(year) : undefined,
        posterUrl: p.thumbnail!.source.replace(/\?.*$/, ''),
        korean: /south korean/i.test(p.description ?? ''),
        info: { posterUrl: p.thumbnail!.source.replace(/\?.*$/, ''), year: year ? Number(year) : undefined },
      }
    })
}

/**
 * Sucht zuerst bei TVmaze, bei Bedarf zusätzlich nach dem deutschen Titel (Wikidata).
 * Wikipedia nur, wenn TVmaze keine Serie mit Bild hat. Koreanische Treffer zuerst.
 */
export async function searchFreePosters(q: string): Promise<PosterCandidate[]> {
  let tv = await searchTvmaze(q).catch(() => [] as PosterCandidate[])
  if (!fits(tv, q)) {
    const de = await searchGermanTitle(q).catch(() => [] as PosterCandidate[])
    tv = [...de, ...tv.filter((c) => !de.some((d) => d.tvmazeId === c.tvmazeId))]
  }
  const wiki = tv.some((c) => c.posterUrl) ? [] : await searchWikipedia(q).catch(() => [])
  return [...tv, ...wiki].sort((a, b) => Number(b.korean) - Number(a.korean))
}

interface TvmazeDetails extends TvmazeShow {
  _embedded?: {
    episodes?: { season?: number | null }[]
    cast?: { person?: { name?: string } | null }[]
  }
}

interface TvmazeAka {
  name: string
  country?: { code?: string } | null
}

const HANGUL = /[가-힣]/

/** TVmaze-Details (+ Alternativtitel) → Angaben fürs Formular */
export function mapShowDetails(show: TvmazeDetails, akas: TvmazeAka[] = []): Partial<Drama> {
  const eps = show._embedded?.episodes ?? []
  const seasons = new Set(eps.map((e) => e.season).filter((s) => s != null)).size
  const actors = [...new Set((show._embedded?.cast ?? []).map((c) => c.person?.name?.trim()).filter((n): n is string => !!n))].slice(0, 5)
  const korean = akas.find((a) => a.country?.code === 'KR' && HANGUL.test(a.name)) ?? akas.find((a) => HANGUL.test(a.name))
  const german = akas.find((a) => a.country?.code === 'DE')
  const out: Partial<Drama> = {
    episodes: eps.length || undefined,
    seasons: seasons || undefined,
    actors,
    originalTitle: korean?.name.trim() || (HANGUL.test(show.name) ? show.name : undefined),
    platform: streamingPlatform(show),
  }
  if (german?.name.trim()) out.title = german.name.trim()
  return out
}

/**
 * Beim Auswählen: Episoden, Staffeln, Hauptdarsteller, Original- und deutschen Titel bei TVmaze nachladen.
 * Der deutsche Titel kommt als `title` zurück – übernommen wird er nur, wenn du einen Vorschlag anklickst.
 */
export async function completeCandidate(c: PosterCandidate): Promise<Partial<Drama>> {
  const base: Partial<Drama> = { ...c.info, ...(c.germanTitle ? { title: c.germanTitle } : {}) }
  if (!c.tvmazeId) return base
  try {
    const [res, akaRes] = await Promise.all([
      tvmazeFetch(`https://api.tvmaze.com/shows/${c.tvmazeId}?embed[]=episodes&embed[]=cast`),
      tvmazeFetch(`https://api.tvmaze.com/shows/${c.tvmazeId}/akas`).catch(() => undefined),
    ])
    if (!res.ok) return base
    const akas = akaRes?.ok ? ((await akaRes.json()) as TvmazeAka[]) : []
    const details = mapShowDetails((await res.json()) as TvmazeDetails, akas)
    const out: Partial<Drama> = { ...base }
    for (const [k, v] of Object.entries(details)) if (v !== undefined && !(Array.isArray(v) && !v.length)) (out as Record<string, unknown>)[k] = v
    if (c.germanTitle) out.title = c.germanTitle // Wikidata-Label passt zum Gesuchten
    return out
  } catch {
    return base // egal – dann mit dem, was die Suche schon hatte
  }
}

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9가-힣]+/g, '')

/** Für das automatische Nachladen: besten Treffer wählen (Titel exakt > koreanisch > Jahr). */
export function bestMatch(list: PosterCandidate[], title: string, year?: number): PosterCandidate | undefined {
  const t = norm(title)
  const yearOk = (c: PosterCandidate) => !!year && c.year === year
  // Koreanische Treffer aus dem passenden Jahr (für Titel wie „Goblin“ ↔ „Guardian: …“)
  const sameYearKorean = list.filter((c) => c.korean && yearOk(c))
  const sameYearTitles = new Set(sameYearKorean.map((c) => norm(c.title)))

  // Regeln, vorsichtig – lieber kein Poster als ein falsches:
  //  exakter Titel → ok · Titel ähnlich → nur mit passendem Jahr ·
  //  Titel anders → nur wenn es genau EINE koreanische Serie aus dem Jahr gibt
  const score = (c: PosterCandidate) => {
    const ct = norm(c.title)
    const base = (c.korean ? 1 : 0) + (yearOk(c) ? 2 : 0) + (c.source === 'TVmaze' ? 0.5 : 0) + (c.posterUrl ? 0.25 : 0)
    if (ct === t || (c.germanTitle && norm(c.germanTitle) === t)) return 10 + base
    if ((ct.includes(t) || t.includes(ct)) && yearOk(c)) return 6 + base
    if (c.korean && yearOk(c) && sameYearTitles.size === 1) return 5 + base
    return 0
  }
  const ranked = [...list].sort((a, b) => score(b) - score(a))
  const top = ranked[0]
  return top && score(top) > 0 ? top : undefined
}

export function normalizePlatform(p: string) {
  if (/netflix/i.test(p)) return 'Netflix'
  if (/viki/i.test(p)) return 'Viki'
  if (/disney/i.test(p)) return 'Disney+'
  if (/amazon|prime/i.test(p)) return 'Prime Video'
  if (/apple/i.test(p)) return 'Apple TV+'
  return p
}
