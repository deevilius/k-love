import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDramas, useHangulProgress } from '../db/repo'
import { Empty, Poster } from '../components/ui'
import { WatchingRow } from '../components/WatchingRow'
import CoupleArt from '../components/CoupleArt'
import { currentStreak, todayStr } from '../lib/gamify'
import { dueCount } from '../lib/hangul'
import { useRadio } from '../lib/bgm'
import type { WatchStatus } from '../types'

const muted = 'text-sm text-stone-500 dark:text-rose-100/60'
/** So viele Poster zeigt „Als Nächstes“ – der Rest steht in der Bibliothek */
const NEXT_COUNT = 6

/** Startseite: ruhiger Überblick statt der kompletten Bibliothek */
export default function Home() {
  const dramas = useDramas()
  const progress = useHangulProgress()
  const radio = useRadio()
  const nav = useNavigate()

  const korean = useMemo(() => {
    const today = todayStr()
    return { streak: currentStreak(progress, today).count, due: dueCount(progress, today, dramas ?? []) }
  }, [progress, dramas])

  if (dramas === undefined) return null

  if (dramas.length === 0)
    return (
      <Empty icon={<CoupleArt className="mx-auto w-full max-w-sm" />} title="Willkommen bei K-Love 💕">
        <p>Füge dein erstes K-Drama hinzu – oder stöbere unter Entdecken.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link to="/new" className="btn-primary">
            ➕ Drama hinzufügen
          </Link>
          <Link to="/discover" className="btn-outline">
            ✨ Entdecken
          </Link>
        </div>
      </Empty>
    )

  const watching = dramas.filter((d) => d.status === 'watching').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const completed = dramas.filter((d) => d.status === 'completed').length
  const upNext = dramas
    .filter((d) => d.status === 'watchlist')
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || b.createdAt.localeCompare(a.createdAt))

  /** Bibliothek mit gesetztem Status-Filter öffnen (Library liest die Filter aus sessionStorage) */
  const openLibrary = (status: WatchStatus) => {
    sessionStorage.setItem('klove.filters', JSON.stringify({ status }))
    nav('/library')
  }

  return (
    <div className="space-y-8">
      <section className="flex items-center gap-4">
        <CoupleArt className="w-20 shrink-0 sm:w-24" />
        <div className="min-w-0">
          <h1 className="h-display text-2xl leading-tight font-bold sm:text-3xl">
            <span className="text-pink-600 dark:text-pink-300">안녕하세요!</span> Schön, dass du da bist
          </h1>
          <p className={muted}>
            {dramas.length} Dramen in deiner Bibliothek · {completed} fertig geschaut
          </p>
        </div>
      </section>

      {watching.length > 0 && (
        <section>
          <h2 className="h-display mb-2 text-lg font-bold">
            Schaue gerade 🍿 <span className="text-sm font-semibold text-stone-500 dark:text-rose-100/60">{watching.length}</span>
          </h2>
          <WatchingRow dramas={watching} />
        </section>
      )}

      {upNext.length > 0 && (
        <section>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h2 className="h-display text-lg font-bold">
              Als Nächstes 📌 <span className="text-sm font-semibold text-stone-500 dark:text-rose-100/60">{upNext.length}</span>
            </h2>
            {upNext.length > NEXT_COUNT && (
              <button className="text-sm font-semibold text-pink-600 hover:underline dark:text-pink-300" onClick={() => openLibrary('watchlist')}>
                Alle ansehen ›
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {upNext.slice(0, NEXT_COUNT).map((d) => (
              <Link key={d.id} to={`/drama/${d.id}`} className="group">
                <div className="relative transition group-hover:-translate-y-1">
                  <Poster drama={d} className="w-full shadow-md group-hover:shadow-xl" />
                  {d.favorite && <span className="absolute top-1.5 left-1.5 text-base drop-shadow">⭐</span>}
                </div>
                <div className="mt-1.5 truncate text-sm leading-tight font-bold" title={d.title}>
                  {d.title}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        <Tile to="/music/radio" icon="📻" title="Musik & Radio" text={radio.status !== 'off' ? 'Radio läuft gerade' : 'OSTs, Playlists und koreanisches Radio'} />
        <Tile
          to="/hangul"
          icon="한"
          title="Koreanisch lernen"
          text={
            korean.due > 0
              ? `${korean.due} Wörter heute dran${korean.streak > 1 ? ` · 🔥 ${korean.streak} Tage` : ''}`
              : korean.streak > 1
                ? `🔥 ${korean.streak} Tage in Folge`
                : 'Hangul, Wörter und Sätze aus deinen Dramen'
          }
        />
        <Tile to="/discover" icon="✨" title="Entdecken" text="Neue und klassische K-Dramen finden" />
      </section>

      <p className="text-center">
        <Link to="/library" className="btn-ghost">
          📚 Ganze Bibliothek öffnen
        </Link>
      </p>
    </div>
  )
}

function Tile({ to, icon, title, text }: { to: string; icon: string; title: string; text: string }) {
  return (
    <Link to={to} className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-md">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-pink-500 to-violet-600 text-2xl font-bold text-white shadow" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block font-bold">{title}</span>
        <span className="block text-xs text-stone-500 dark:text-rose-100/60">{text}</span>
      </span>
    </Link>
  )
}
