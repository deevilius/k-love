import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import type { Grade } from '../logic/srs'
import type { SpeechVoice } from '../speech/clip'
import { speakKorean, useSpeech } from '../speech/speech'
import { cx } from '../../../shared/util'

/** Zusatzinfos zu einer Antwort */
export interface AnswerExtra {
  /** Was gewählt oder gebaut wurde – fürs Fehlerheft und die Erklärung */
  given?: string
  /** Eigene Bewertung (Nachsprechen) */
  grade?: Grade
}

/** Gemeinsame Schnittstelle aller Übungen */
export interface ExerciseProps<Q> {
  q: Q
  /** Abzeichen oben auf der Fragekarte (Combo, Wiederholung …) */
  header?: ReactNode
  /** Die Frage ist beantwortet – Eingaben sind gesperrt */
  answered: boolean
  /** results: bei Übungen mit mehreren Wörtern (Paare) das Ergebnis je Wort */
  onAnswer: (ok: boolean, results?: { itemId: string; ok: boolean }[], extra?: AnswerExtra) => void
  /** So viele Tipps wurden zu dieser Frage schon genommen (Quiz zählt, die Übung zeigt sie) */
  hints?: number
}

/** Gewähltes Kartendesign aus dem Seasonpass (Tailwind-Verlauf) */
export const CardThemeContext = createContext('from-pink-500 to-purple-500')
export const useCardTheme = () => useContext(CardThemeContext)

/** Die große Karte oben mit Aufgabe und Frage */
export function PromptCard({ header, caption, children }: { header?: ReactNode; caption: string; children?: ReactNode }) {
  const theme = useCardTheme()
  return (
    <div className="card relative flex flex-col items-center gap-2 overflow-hidden px-6 pt-10 pb-8 text-center">
      <div className={cx('absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r', theme)} aria-hidden />
      {header}
      <div className="text-sm font-semibold text-stone-500 dark:text-rose-100/60">{caption}</div>
      {children}
    </div>
  )
}

/** Anhören und langsam anhören (🐢) */
export function ListenButtons({ text, voice, big, className }: { text: string; voice?: SpeechVoice; big?: boolean; className?: string }) {
  const speech = useSpeech()
  if (!speech.canSpeak(text)) return null
  return (
    <div className={cx('flex items-center justify-center gap-2', className)}>
      <button
        type="button"
        onClick={() => speakKorean(text, { voice })}
        className={cx(big ? 'btn-primary px-6 py-4 text-3xl' : 'btn-ghost text-lg')}
        aria-label="Anhören"
        title="Anhören (R)"
      >
        🔊
      </button>
      <button
        type="button"
        onClick={() => speakKorean(text, { voice, slow: true })}
        className={cx(big ? 'btn-outline px-5 py-4 text-3xl' : 'btn-ghost text-lg')}
        aria-label="Langsam anhören"
        title="Langsam anhören (L)"
      >
        🐢
      </button>
    </div>
  )
}

/** Eine antippbare Kachel mit Tastennummer */
export function Tile({
  label,
  n,
  onClick,
  disabled,
  className,
}: {
  label: string
  n?: number
  onClick: () => void
  disabled?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'card ko relative min-w-14 px-4 py-3 text-2xl font-bold transition',
        disabled ? 'opacity-25' : 'hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md active:scale-95',
        className,
      )}
    >
      {n !== undefined && <span className="absolute top-1 left-2 font-sans text-[10px] font-bold text-stone-400">{n}</span>}
      {label}
    </button>
  )
}

/**
 * Tastatur für eine Übung, solange sie offen ist. Der Handler wird bei jedem Render erneuert,
 * damit er immer den aktuellen Zustand sieht. Offene Dialoge und Tastenkürzel mit Strg/Alt bleiben unberührt.
 */
export function useExerciseKeys(active: boolean, onKey: (e: KeyboardEvent) => void) {
  const ref = useRef(onKey)
  ref.current = onKey
  useEffect(() => {
    if (!active) return
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('[aria-modal="true"]')) return
      ref.current(e)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [active])
}

/** Hörfrage: beim Erscheinen einmal abspielen, R = nochmal, L = langsam */
export function useAutoListen(text: string | undefined, active: boolean, voice?: SpeechVoice) {
  useEffect(() => {
    if (!text || !active) return
    const t = setTimeout(() => speakKorean(text, { voice }), 250)
    return () => clearTimeout(t)
    // nur beim Erscheinen der Frage
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])
  useExerciseKeys(active && !!text, (e) => {
    if (!text) return
    if (e.key.toLowerCase() === 'r') speakKorean(text, { voice })
    else if (e.key.toLowerCase() === 'l') speakKorean(text, { voice, slow: true })
  })
}
