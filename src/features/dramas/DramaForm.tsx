import { useEffect, useRef, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom'
import { emptyDrama, saveDrama, useDrama, useDramas, useRatingCategories } from '../../db/repo'
import { PLATFORMS, STATUS_LABELS, STATUS_ORDER, type Drama } from '../../types'
import { confirmDialog } from '../../shared/Dialogs'
import { bestMatch, completeCandidate, searchFreePosters, type PosterCandidate } from './logic/freePosters'
import { findDuplicate, libraryMatches } from './logic/duplicates'
import { ensureOst } from '../music'
import { avgRating, cx, fmtRating, today } from '../../shared/util'
import { Poster, RatingHearts, TagInput } from '../../shared/ui'

export default function DramaForm() {
  const { id } = useParams()
  const existing = useDrama(id)
  const all = useDramas()
  const nav = useNavigate()
  const categories = useRatingCategories()
  const [d, setD] = useState<Drama | null>(id ? null : emptyDrama())
  const [error, setError] = useState('')
  // Ausgangsstand, um ungespeicherte Änderungen zu erkennen
  const initial = useRef<string | null>(null)
  const saving = useRef(false)
  if (d && initial.current === null) initial.current = JSON.stringify(d)
  const dirty = !!d && initial.current !== JSON.stringify(d)

  useEffect(() => {
    if (id && existing && !d) setD(structuredClone(existing))
  }, [id, existing, d])

  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !saving.current && currentLocation.pathname !== nextLocation.pathname)
  const asking = useRef(false)
  useEffect(() => {
    if (blocker.state !== 'blocked' || asking.current) return
    asking.current = true
    void confirmDialog('Du hast ungespeicherte Änderungen. Wirklich verlassen und die Änderungen verwerfen?', {
      confirmLabel: 'Verwerfen',
      cancelLabel: 'Weiter bearbeiten',
      danger: true,
    }).then((ok) => {
      asking.current = false
      if (ok) blocker.proceed()
      else blocker.reset()
    })
  }, [blocker])

  const poster = useAutoPoster(d, setD, !!id)

  if (id && existing === undefined && !d) return null
  if (!d) return <p>Drama nicht gefunden.</p>

  const set = <K extends keyof Drama>(k: K, v: Drama[K]) => setD({ ...d, [k]: v })
  const dup = all ? findDuplicate(d, all) : undefined

  /** Vorhandenen Eintrag öffnen – beim Neuanlegen ohne Rückfrage, es geht nur der getippte Titel verloren */
  const openExisting = (x: Drama) => {
    if (!id) saving.current = true
    nav(`/drama/${x.id}`)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!d.title.trim()) return setError('Bitte einen Titel eingeben.')
    if (dup && !(await confirmDialog(`„${dup.title}“ ist schon in deiner Liste. Trotzdem speichern?`, { confirmLabel: 'Trotzdem speichern' }))) return
    const next = { ...d, title: d.title.trim() }
    if (next.status === 'completed' && !next.finishedAt && existing?.status !== 'completed') next.finishedAt = today()
    if (next.status === 'watching' && !next.startedAt) next.startedAt = today()
    await saveDrama(next)
    // OST im Hintergrund suchen – Speichern wartet nicht darauf
    void ensureOst(next).catch(() => {})
    saving.current = true
    nav(`/drama/${d.id}`, { replace: true })
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="h-display text-2xl font-bold">{id ? 'Drama bearbeiten' : 'Neues Drama'}</h1>
        <Link to={id ? `/drama/${id}` : '/'} className="btn-ghost">
          Abbrechen
        </Link>
      </div>

      <div className="card grid gap-5 p-5 sm:grid-cols-[160px_1fr]">
        <div className="space-y-1 text-center">
          <Poster drama={d} className="w-full shadow-md" />
          {poster.status === 'searching' && <p className="text-xs text-stone-500 dark:text-rose-100/60">🔎 Suche Poster …</p>}
          {poster.status === 'none' && <p className="text-xs text-stone-500 dark:text-rose-100/60">Nichts gefunden – probier den englischen oder deutschen Titel.</p>}
          {poster.picked && poster.status !== 'searching' && (
            <p className="text-xs text-stone-500 dark:text-rose-100/60">
              Infos von {poster.picked.source}: {poster.picked.title}
              {poster.picked.year ? ` (${poster.picked.year})` : ''}
            </p>
          )}
          {poster.canCycle && (
            <button type="button" className="btn-ghost w-full text-xs" onClick={poster.next}>
              🔄 Anderes Poster
            </button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="drama-title">
              Titel *
            </label>
            <TitleSuggest
              value={d.title}
              onChange={(v) => (set('title', v), setError(''))}
              autoFocus={!id}
              candidates={poster.cands}
              searching={poster.status === 'searching'}
              library={all ? libraryMatches(d.title, all, d.id) : []}
              onPick={poster.choose}
              onOpen={openExisting}
            />
            {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
            {dup && (
              <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">
                „{dup.title}“ ist schon in deiner Liste.{' '}
                <button type="button" className="font-semibold underline" onClick={() => openExisting(dup)}>
                  Öffnen
                </button>
              </p>
            )}
          </div>
          <div>
            <label className="label">Originaltitel</label>
            <input className="input" value={d.originalTitle ?? ''} onChange={(e) => set('originalTitle', e.target.value || undefined)} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Jahr</label>
              <input className="input" type="number" value={d.year ?? ''} onChange={(e) => set('year', e.target.value ? Number(e.target.value) : undefined)} />
            </div>
            <div>
              <label className="label">Staffeln</label>
              <input className="input" type="number" min={1} value={d.seasons ?? ''} onChange={(e) => set('seasons', e.target.value ? Number(e.target.value) : undefined)} />
            </div>
            <div>
              <label className="label">Episoden</label>
              <input className="input" type="number" min={1} value={d.episodes ?? ''} onChange={(e) => set('episodes', e.target.value ? Number(e.target.value) : undefined)} />
            </div>
          </div>
          <div>
            <label className="label">Plattform</label>
            <input className="input" list="platforms" value={d.platform ?? ''} onChange={(e) => set('platform', e.target.value || undefined)} />
            <datalist id="platforms">
              {PLATFORMS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Status</label>
              <select className="input" value={d.status} onChange={(e) => set('status', e.target.value as Drama['status'])}>
                {STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Bei Episode</label>
              <input
                className="input"
                type="number"
                min={0}
                max={d.episodes}
                value={d.currentEpisode ?? ''}
                onChange={(e) => set('currentEpisode', e.target.value ? Number(e.target.value) : undefined)}
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Genres</label>
            <TagInput value={d.genres} onChange={(v) => set('genres', v)} placeholder="Romanze, Komödie … (Enter)" />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Schauspieler</label>
            <TagInput value={d.actors} onChange={(v) => set('actors', v)} placeholder="Namen mit Enter hinzufügen" />
          </div>
        </div>
      </div>

      <div className="card space-y-4 p-5">
        <h2 className="h-display text-lg font-bold">Meine Bewertung</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {categories.map(({ key, label }) => (
            <div key={key} className="flex items-center justify-between gap-2">
              <span className="font-semibold">{label}</span>
              <RatingHearts label={label} value={d.ratings[key]} onChange={(v) => set('ratings', { ...d.ratings, [key]: v })} />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rose-100 pt-4 dark:border-white/10">
          <div>
            <span className="font-bold">Gesamtnote</span>
            <span className="ml-2 text-xs text-stone-500">leer = Durchschnitt ({fmtRating(avgRating(d))})</span>
          </div>
          <RatingHearts label="Gesamtnote" value={d.overallRating} onChange={(v) => set('overallRating', v)} size="lg" />
        </div>
        <label className="flex cursor-pointer items-center gap-2 font-semibold">
          <input type="checkbox" className="h-5 w-5 accent-pink-600" checked={d.favorite} onChange={(e) => set('favorite', e.target.checked)} />
          ⭐ Lieblingsdrama
        </label>
      </div>

      <div className="card grid gap-4 p-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label">Tags</label>
          <TagInput value={d.tags} onChange={(v) => set('tags', v)} placeholder="z. B. Lieblings-OST, Second Lead Syndrome, Rewatch" />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Notizen</label>
          <textarea className="input min-h-28" value={d.notes ?? ''} onChange={(e) => set('notes', e.target.value || undefined)} placeholder="Was hat mir gefallen? Lieblingsszene? …" />
        </div>
      </div>

      <div className="sticky bottom-20 flex justify-end gap-2 sm:bottom-4">
        <button type="submit" className="btn-primary px-6 py-3 text-base shadow-lg">
          💾 Speichern
        </button>
      </div>
    </form>
  )
}


const isEmpty = (v: unknown) => v === undefined || v === '' || (Array.isArray(v) && v.length === 0)
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Ohne sicheren Treffer nur ein Poster vorschlagen: erste koreanische Serie mit Bild, sonst irgendeine */
const posterGuess = (list: PosterCandidate[]) => list.find((c) => c.korean && c.posterUrl) ?? list.find((c) => c.posterUrl)

/** Fehlen einem vorhandenen Eintrag Angaben, die TVmaze kennen könnte? */
const needsInfo = (d: Drama) => !d.episodes || !d.seasons || !d.originalTitle || !d.actors.length || !d.posterUrl

type Picked = { title: string; year?: number; source: string }

/**
 * Sucht beim Tippen des Titels automatisch bei TVmaze (ohne API-Schlüssel) und ergänzt leere
 * Angaben: Poster, Jahr, Genres, Staffeln, Episoden, Originaltitel, Hauptdarsteller.
 * Angaben, die nur aus einem früheren Treffer stammen, werden beim nächsten Treffer ersetzt –
 * was du selbst eingetragen oder geändert hast, bleibt.
 * Beim Bearbeiten werden fehlende Angaben einmal still nachgeladen (nur bei sicherem Treffer).
 */
function useAutoPoster(d: Drama | null, setD: (d: Drama) => void, editing: boolean) {
  const [cands, setCands] = useState<PosterCandidate[]>([])
  const [status, setStatus] = useState<'idle' | 'searching' | 'none'>('idle')
  const [picked, setPicked] = useState<Picked | null>(null)
  const latest = useRef(d)
  latest.current = d
  /** Titel, für den zuletzt gesucht wurde (null = Formular noch nicht geladen) */
  const searchedFor = useRef<string | null>(null)
  /** Werte, die der letzte Treffer automatisch eingetragen hat */
  const filled = useRef<Partial<Record<keyof Drama, unknown>>>({})
  const req = useRef(0)
  const title = d?.title.trim() ?? ''
  const loaded = !!d

  const apply = async (c: PosterCandidate, n: number, opts: { pick?: boolean; keepPoster?: boolean; posterOnly?: boolean } = {}) => {
    let info: Partial<Drama> = {}
    if (!opts.posterOnly)
      try {
        info = await completeCandidate(c)
      } catch {
        info = c.info
      }
    const cur = latest.current
    if (n !== req.current || !cur) return
    const posterUrl = opts.keepPoster && cur.posterUrl ? cur.posterUrl : c.posterUrl || undefined
    const next = { ...cur, posterUrl } as unknown as Record<string, unknown>
    const nextFilled: Record<string, unknown> = {}
    const keys = new Set([...Object.keys(info), ...Object.keys(filled.current)])
    keys.delete('posterUrl')
    keys.delete('title')
    for (const k of keys) {
      const old = next[k]
      const prev = (filled.current as Record<string, unknown>)[k]
      const fromAuto = prev !== undefined && same(old, prev)
      if (!isEmpty(old) && !fromAuto) continue // selbst eingetragen → nicht anfassen
      const v = (info as Record<string, unknown>)[k]
      if (!isEmpty(v)) {
        next[k] = v
        nextFilled[k] = v
      } else if (fromAuto) {
        next[k] = Array.isArray(old) ? [] : undefined
      }
    }
    // Vorschlag angeklickt → deutschen Titel (falls bekannt), sonst den Serientitel übernehmen
    if (opts.pick) {
      next.title = info.title ?? c.title
      searchedFor.current = String(next.title).trim()
    }
    filled.current = nextFilled
    setPicked(opts.posterOnly ? null : { title: c.title, year: c.year, source: c.source })
    setD(next as unknown as Drama)
  }

  useEffect(() => {
    if (!loaded) return
    const n = ++req.current
    let silent = false
    if (searchedFor.current === null) {
      // Beim Bearbeiten: vorhandenes Poster bleibt, solange der Titel gleich bleibt
      searchedFor.current = latest.current?.posterUrl ? title : ''
      if (editing && title && latest.current && needsInfo(latest.current)) silent = true
    }
    if (!title || (title === searchedFor.current && !silent)) {
      setStatus('idle')
      return
    }
    if (!silent) setStatus('searching')
    const t = setTimeout(
      async () => {
        try {
          const list = await searchFreePosters(title)
          if (n !== req.current) return
          searchedFor.current = title
          setCands(list)
          if (silent) {
            // nur bei sicherem Treffer (oder derselben TVmaze-Serie) still ergänzen
            const cur = latest.current
            const hit = (cur?.tvmazeId && list.find((c) => c.tvmazeId === cur.tvmazeId)) || bestMatch(list, title, cur?.year)
            if (hit) await apply(hit, n, { keepPoster: true })
            return
          }
          setStatus(list.length ? 'idle' : 'none')
          if (!list.length) return
          // ein automatisch eingetragenes Jahr nicht als Suchhilfe verwenden
          const year = latest.current?.year
          const yearIsAuto = filled.current.year !== undefined && same(year, filled.current.year)
          const sure = bestMatch(list, title, yearIsAuto ? undefined : year)
          const guess = sure ?? posterGuess(list)
          if (guess) await apply(guess, n, { posterOnly: !sure })
        } catch {
          if (n === req.current) setStatus('idle')
        }
      },
      silent ? 0 : 450,
    )
    return () => clearTimeout(t)
    // Nur ein neuer Titel löst die Suche aus, nicht jede Eingabe (apply entsteht bei jedem Zeichnen neu)
    // oxlint-disable-next-line react/exhaustive-deps
  }, [title, loaded])

  /** Vorschlag aus der Liste angeklickt */
  const choose = (c: PosterCandidate) => {
    const n = ++req.current
    setStatus('idle')
    void apply(c, n, { pick: true })
  }

  /** Nächstes Poster aus der Trefferliste (lädt die Liste beim ersten Klick, falls noch nicht gesucht wurde) */
  const next = async () => {
    const n = ++req.current
    let list = cands
    if (!list.length) {
      setStatus('searching')
      try {
        list = await searchFreePosters(title)
      } catch {
        list = []
      }
      if (n !== req.current) return
      searchedFor.current = title
      setCands(list)
      setStatus(list.length ? 'idle' : 'none')
    }
    const posters = list.filter((c) => c.posterUrl)
    const cur = latest.current
    if (!posters.length || !cur) return
    const i = posters.findIndex((c) => c.posterUrl === cur.posterUrl)
    setD({ ...cur, posterUrl: posters[(i + 1) % posters.length].posterUrl })
  }

  const posterCount = cands.filter((c) => c.posterUrl).length
  const canCycle = !!title && status !== 'searching' && (posterCount > 1 || (cands.length === 0 && status === 'idle' && !!d?.posterUrl))
  return { status, canCycle, next, cands, choose, picked }
}

type Suggestion = { kind: 'mine'; drama: Drama } | { kind: 'tvmaze'; cand: PosterCandidate }

/**
 * Titelfeld mit Vorschlägen: oben Einträge aus deiner Liste, darunter Serien von TVmaze.
 * Pfeiltasten, Enter und Esc funktionieren; die Liste öffnet sich erst beim Tippen.
 */
function TitleSuggest(props: {
  value: string
  onChange: (v: string) => void
  autoFocus: boolean
  candidates: PosterCandidate[]
  searching: boolean
  library: Drama[]
  onPick: (c: PosterCandidate) => void
  onOpen: (d: Drama) => void
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const items: Suggestion[] = [
    ...props.library.map((drama) => ({ kind: 'mine' as const, drama })),
    ...props.candidates
      .filter((c) => c.source === 'TVmaze')
      .slice(0, 6)
      .map((cand) => ({ kind: 'tvmaze' as const, cand })),
  ]
  const show = open && props.value.trim().length >= 2 && (items.length > 0 || props.searching)

  const pick = (s: Suggestion) => {
    setOpen(false)
    setActive(-1)
    if (s.kind === 'mine') props.onOpen(s.drama)
    else props.onPick(s.cand)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!show) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(items.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(-1, i - 1))
    } else if (e.key === 'Enter' && active >= 0 && items[active]) {
      e.preventDefault()
      pick(items[active])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
    }
  }

  return (
    <div className="relative">
      <input
        id="drama-title"
        className="input text-base font-semibold"
        value={props.value}
        autoFocus={props.autoFocus}
        autoComplete="off"
        role="combobox"
        aria-expanded={show}
        aria-controls="drama-title-suggestions"
        onChange={(e) => (props.onChange(e.target.value), setOpen(true), setActive(-1))}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      {show && (
        <ul
          id="drama-title-suggestions"
          role="listbox"
          className="absolute z-20 mt-1 max-h-96 w-full overflow-auto rounded-xl border border-rose-100 bg-white p-1 shadow-lg dark:border-white/10 dark:bg-stone-900"
        >
          {items.map((s, i) => {
            const key = s.kind === 'mine' ? `mine-${s.drama.id}` : s.cand.key
            const title = s.kind === 'mine' ? s.drama.title : s.cand.title
            const year = s.kind === 'mine' ? s.drama.year : s.cand.year
            return (
              <li
                key={key}
                role="option"
                aria-selected={i === active}
                // mousedown statt click, damit das Feld vorher nicht den Fokus verliert
                onMouseDown={(e) => (e.preventDefault(), pick(s))}
                onMouseEnter={() => setActive(i)}
                className={cx('flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5', i === active && 'bg-rose-50 dark:bg-white/10')}
              >
                <Poster drama={{ title, posterUrl: s.kind === 'mine' ? s.drama.posterUrl : s.cand.posterUrl || undefined }} className="w-8 shrink-0 rounded-md" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">
                    {title}
                    {s.kind === 'tvmaze' && s.cand.korean && ' 🇰🇷'}
                  </div>
                  <div className="truncate text-xs text-stone-500 dark:text-rose-100/60">
                    {[
                      year,
                      s.kind === 'tvmaze' && s.cand.germanTitle && s.cand.germanTitle !== s.cand.title && `Deutsch: ${s.cand.germanTitle}`,
                      s.kind === 'mine' ? 'In deiner Liste – öffnen' : s.cand.info.platform,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
              </li>
            )
          })}
          {props.searching && <li className="px-2 py-1.5 text-xs text-stone-500 dark:text-rose-100/60">🔎 Suche bei TVmaze …</li>}
        </ul>
      )}
    </div>
  )
}
