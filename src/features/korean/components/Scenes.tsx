import type { HangulProgress } from '../logic/progress'
import { gameOf } from '../logic/gamify'
import { useKi } from '../speech/ki'
import { SCENES, type Scene } from '../content/koreanScenes'
import { GameHeader } from './Games'
import KiSetup, { AboutAi } from './KiSetup'
import { useExerciseKeys } from './shared'

/** Gespräche mit KI: beim ersten Mal einrichten, danach eine Szene wählen */
export default function Scenes({ progress, onScene, onBack }: { progress: HangulProgress; onScene: (s: Scene) => void; onBack: () => void }) {
  const ki = useKi()
  const best = gameOf(progress).chats
  useExerciseKeys(true, (e) => e.key === 'Escape' && onBack())
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <GameHeader title="💬 Gespräche mit KI" onBack={onBack} />
      {ki && ki.status !== 'bereit' && <KiSetup ki={ki} />}
      {ki?.status === 'bereit' && (
        <>
          <p className="text-sm text-stone-600 dark:text-rose-100/70">Such dir eine Szene aus. Du lernst zuerst die wichtigsten Wörter und Sätze, dann geht das Gespräch los.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {SCENES.map((s) => (
              <button key={s.id} type="button" onClick={() => onScene(s)} className="card flex items-center gap-4 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md">
                <span className="text-3xl" aria-hidden>
                  {s.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{s.title}</span>
                  <span className="block text-xs text-stone-500 dark:text-rose-100/60">{best[s.id] === undefined ? s.goals.map((g) => g.text).join(' · ') : `Bestes: ${best[s.id]} von ${s.goals.length} Zielen`}</span>
                </span>
              </button>
            ))}
          </div>
          <AboutAi />
        </>
      )}
    </div>
  )
}
