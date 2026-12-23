import { useEffect, useRef, useState } from 'react'
import type { KiStand } from '../../../electron'
import { formatGb, kiError } from '../speech/ki'
import { Bar } from './ui'

const muted = 'text-sm text-stone-600 dark:text-rose-100/70'
const FIT: Record<KiStand['eignung'], string> = {
  gut: '✅ Dein PC hat genug Arbeitsspeicher.',
  knapp: '🟡 Dein PC hat eher wenig Arbeitsspeicher. Es sollte klappen, Antworten können aber dauern. Schließ am besten andere große Programme.',
  schwach: '⚠️ Dein PC hat wahrscheinlich zu wenig Arbeitsspeicher. Wir raten vom Download ab: Die KI würde sehr langsam oder gar nicht laufen.',
}

/** Erstes Einrichten: erklären, einschätzen, auf Klick herunterladen (lässt sich anhalten und fortsetzen) */
export default function KiSetup({ ki }: { ki: KiStand }) {
  const [error, setError] = useState('')
  const loading = ki.status === 'laedt'
  const part = ki.geladen > 0
  const run = (p: Promise<void>) => {
    setError('')
    p.catch((e) => setError(kiError(e)))
  }
  const message = error || (ki.status === 'fehler' ? ki.meldung : '')
  return (
    <div className="card space-y-4 p-6">
      <h2 className="h-display text-xl font-bold">Unterhalte dich auf Koreanisch</h2>
      <p>In kleinen Szenen redest du mit einer KI, zum Beispiel im Café oder beim Kennenlernen. Sie antwortet auf Koreanisch, mit Stimme und Übersetzung.</p>
      <ul className="space-y-1.5 text-sm">
        <li>
          💾 Einmaliger Download von etwa <b>{formatGb(ki.gesamt)}</b>. Danach geht alles ohne Internet und ohne Kosten.
        </li>
        <li>🔒 Alles bleibt auf deinem PC. Gespräche werden nirgendwohin geschickt und nicht gespeichert.</li>
        <li>🤖 Die KI macht manchmal Fehler, beim Koreanisch und beim Übersetzen.</li>
        <li>{FIT[ki.eignung]}</li>
      </ul>
      {(loading || part) && (
        <div role="status">
          <div className="flex justify-between text-sm font-semibold">
            <span>{loading ? (ki.geladen >= ki.gesamt ? 'Wird geprüft …' : 'Wird geladen …') : 'Angehalten'}</span>
            <span className="tabular-nums">
              {formatGb(ki.geladen)} von {formatGb(ki.gesamt)}
            </span>
          </div>
          <Bar value={ki.geladen / ki.gesamt} className="from-pink-500 to-purple-500" />
          {loading && <p className="mt-2 text-xs text-stone-500 dark:text-rose-100/60">Du kannst K-Love so lange normal weiterbenutzen.</p>}
        </div>
      )}
      {message && (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">
          {message}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {loading ? (
          <button type="button" className="btn-outline" onClick={() => run(window.klove!.ki.anhalten())}>
            Anhalten
          </button>
        ) : (
          <button type="button" className={ki.eignung === 'schwach' ? 'btn-outline' : 'btn-primary'} onClick={() => run(window.klove!.ki.herunterladen())}>
            {part ? 'Weiterladen' : ki.eignung === 'schwach' ? 'Trotzdem herunterladen' : 'KI herunterladen'}
          </button>
        )}
        {part && !loading && (
          <button type="button" className="btn-ghost" onClick={() => run(window.klove!.ki.loeschen())}>
            Verwerfen
          </button>
        )}
      </div>
      <p className={muted}>Mit dem Download nimmst du die Nutzungsregeln der KI an.</p>
      <Rules />
    </div>
  )
}

/** Regeln und Lizenzen von Sprachmodell und Stimme (die OpenRAIL-M verlangt, die Regeln weiterzugeben) */
function Rules() {
  const link = 'font-semibold text-pink-700 hover:underline dark:text-pink-300'
  return (
    <details className={muted}>
      <summary className="cursor-pointer font-semibold">Nutzungsregeln und Lizenzen</summary>
      <div className="mt-2 space-y-2">
        <p>Die Stimme darfst du nicht verwenden, um</p>
        <ul className="list-disc space-y-0.5 pl-5">
          <li>gegen Gesetze zu verstoßen,</li>
          <li>Minderjährige auszunutzen oder ihnen zu schaden,</li>
          <li>nachweislich Falsches oder Schädliches zu verbreiten,</li>
          <li>persönliche Daten zu verbreiten, die jemandem schaden können,</li>
          <li>andere zu beleidigen, zu verleumden, zu belästigen oder ohne Zustimmung nachzuahmen,</li>
          <li>Menschen oder Gruppen zu benachteiligen oder ihre Schwächen auszunutzen,</li>
          <li>automatisch über Rechte oder Pflichten von Menschen zu entscheiden,</li>
          <li>medizinischen Rat zu geben oder Befunde zu deuten,</li>
          <li>Aussagen für Justiz, Strafverfolgung, Einwanderung oder Asyl zu erzeugen.</li>
        </ul>
        <p>Gibst du etwas Erzeugtes weiter, sag klar dazu, dass es von einer KI stammt. Verbindlich ist der englische Lizenztext.</p>
        <p>
          Stimme: Supertonic 3 von Supertone,{' '}
          <a className={link} href="https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE" target="_blank" rel="noreferrer">
            BigScience Open RAIL-M
          </a>
          . Sprachmodell: Gemma 4 von Google, komprimiert von Unsloth,{' '}
          <a className={link} href="https://www.apache.org/licenses/LICENSE-2.0" target="_blank" rel="noreferrer">
            Apache 2.0
          </a>
          .
        </p>
      </div>
    </details>
  )
}

/** Unter der Szenenauswahl: Tempo prüfen, Regeln nachlesen */
export function AboutAi() {
  const [speed, setSpeed] = useState<{ ms: number; gpu: boolean } | 'busy' | string>()
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => void (alive.current = false)
  }, [])
  const test = () => {
    setSpeed('busy')
    window.klove!.ki.tempo().then(
      (r) => alive.current && setSpeed(r),
      (e) => alive.current && setSpeed(kiError(e)),
    )
  }
  return (
    <div className="card space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className={`${muted} flex-1`} role="status">
          {speed === undefined
            ? 'Wie schnell antwortet die KI auf deinem PC?'
            : speed === 'busy'
              ? 'Wird getestet …'
              : typeof speed === 'string'
                ? `Der Test hat nicht geklappt: ${speed}`
                : `Eine Antwort dauert etwa ${Math.max(1, Math.round(speed.ms / 1000))} Sekunden. ${speed.ms < 5000 ? 'Das ist schön flüssig.' : speed.ms < 15000 ? 'Das geht, du brauchst aber etwas Geduld.' : 'Das ist ziemlich langsam. Gespräche machen auf diesem PC wahrscheinlich wenig Spaß.'}`}
        </p>
        <button type="button" className="btn-outline px-3 py-1 text-sm" onClick={test} disabled={speed === 'busy'}>
          Tempo testen
        </button>
      </div>
      <Rules />
    </div>
  )
}
