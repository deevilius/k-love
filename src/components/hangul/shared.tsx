import { useEffect, useRef, type ReactNode } from 'react'
import { cx } from '../../lib/util'

/** Gemeinsame Schnittstelle aller Übungen */
export interface ExerciseProps<Q> {
  q: Q
  /** Abzeichen oben auf der Fragekarte (Combo, Wiederholung …) */
  header?: ReactNode
  /** Die Frage ist beantwortet – Eingaben sind gesperrt */
  answered: boolean
  /** results: bei Übungen mit mehreren Wörtern (Paare) das Ergebnis je Wort */
  onAnswer: (ok: boolean, results?: { itemId: string; ok: boolean }[]) => void
}

/** Die große Karte oben mit Aufgabe und Frage */
export function PromptCard({ header, caption, children }: { header?: ReactNode; caption: string; children?: ReactNode }) {
  return (
    <div className="card relative flex flex-col items-center gap-2 px-6 pt-10 pb-8 text-center">
      {header}
      <div className="text-sm font-semibold text-stone-500 dark:text-rose-100/60">{caption}</div>
      {children}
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
