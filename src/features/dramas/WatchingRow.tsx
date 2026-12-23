import { Link } from 'react-router-dom'
import type { Drama } from '../../types'
import { EpisodeStepper, Poster, Progress } from '../../shared/ui'

/** Horizontale Reihe „Schaue gerade“ – Poster, Episode, ±-Knöpfe und Fortschritt */
export function WatchingRow({ dramas }: { dramas: Drama[] }) {
  return (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      {dramas.map((d) => (
        <Link key={d.id} to={`/drama/${d.id}`} className="card flex w-72 shrink-0 snap-start gap-3 p-2.5 transition hover:-translate-y-0.5 hover:shadow-md">
          <Poster drama={d} className="w-16 shrink-0 rounded-lg" />
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
            <div className="truncate font-bold">{d.title}</div>
            <div className="flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-rose-100/60">
              <span>
                Episode {d.currentEpisode ?? 0}
                {d.episodes ? ` / ${d.episodes}` : ''}
              </span>
              <EpisodeStepper drama={d} compact />
            </div>
            <Progress drama={d} />
          </div>
        </Link>
      ))}
    </div>
  )
}
