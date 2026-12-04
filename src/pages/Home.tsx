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
import { setLibraryFilters } from '../lib/session'
import { greetingFor, wordOfDay } from '../lib/greeting'
import { useChristmas } from '../lib/christmas'
import { speakKorean, useSpeech } from '../lib/speech'
import type { Word } from '../lib/koreanContent'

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
    return { streak: currentStreak(progress, today).count, due: dueCount(progress, today) }
  }, [progress])

  const day = todayStr()
  const xmas = useChristmas()
  const greeting = greetingFor(new Date().getHours(), day, xmas)
  const word = wordOfDay(day)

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

  /** Bibliothek mit gesetztem Status-Filter öffnen */
  const openLibrary = (status: WatchStatus) => {
    setLibraryFilters({ status })
    nav('/library')
  }

  return (
    <div className="space-y-8">
      <section className="flex items-center gap-4">
        <CoupleArt className="w-20 shrink-0 sm:w-24" />
        <div className="min-w-0">
          <h1 className="h-display text-2xl leading-tight font-bold sm:text-3xl">
            <span className="text-pink-600 dark:text-pink-300">안녕하세요!</span> {greeting.title}
          </h1>
          <p className="mt-0.5 text-stone-700 dark:text-rose-50/85">{greeting.text}</p>
          <p className={`mt-1 ${muted}`}>
            {dramas.length} {dramas.length === 1 ? 'Drama' : 'Dramen'} in deiner Bibliothek · {completed} fertig geschaut
          </p>
        </div>
      </section>

      <WordOfDay word={word} />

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
              ? `${korean.due} ${korean.due === 1 ? 'Wort' : 'Wörter'} heute dran${korean.streak > 1 ? ` · 🔥 ${korean.streak} Tage` : ''}`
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

/** Ein koreanisches Wort pro Tag – zum Anhören und Weiterlernen */
function WordOfDay({ word }: { word: Word }) {
  const speech = useSpeech()
  return (
    <section className="card flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
      <span className="text-xs font-bold tracking-wide text-pink-600 uppercase dark:text-pink-300">Wort des Tages</span>
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="text-2xl font-bold" lang="ko">
          {word.ko}
        </span>
        <span className="truncate text-sm text-stone-500 dark:text-rose-100/60">
          {word.rom} · {word.de}
        </span>
      </span>
      {speech.canSpeak(word.ko) && (
        <button type="button" className="btn-ghost" onClick={() => speakKorean(word.ko)} aria-label={`${word.ko} anhören`}>
          🔊 Anhören
        </button>
      )}
      <Link to="/hangul" className="text-sm font-semibold text-pink-600 hover:underline dark:text-pink-300">
        Mehr lernen ›
      </Link>
    </section>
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
