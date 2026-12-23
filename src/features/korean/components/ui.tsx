import { useMemo } from 'react'
import { cx } from '../../../shared/util'

export function Bar({ value, className, thin }: { value: number; className: string; thin?: boolean }) {
  return (
    <div className={cx('mt-1.5 overflow-hidden rounded-full bg-rose-100 dark:bg-white/10', thin ? 'h-1.5' : 'h-2')}>
      <div
        className={cx('h-full rounded-full bg-gradient-to-r transition-all duration-700', className)}
        style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }}
      />
    </div>
  )
}

/** Ein-/Aus-Schalter als Chip */
export function Toggle({ on, onChange, label, icon }: { on: boolean; onChange: (on: boolean) => void; label: string; icon: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={cx(
        'rounded-full px-3 py-1 text-xs font-semibold transition',
        on ? 'bg-pink-100 text-pink-700 dark:bg-pink-500/25 dark:text-pink-200' : 'bg-stone-100 text-stone-500 line-through dark:bg-white/5 dark:text-stone-400',
      )}
    >
      <span aria-hidden>{icon}</span> {label}
    </button>
  )
}

const BITS = ['💗', '✨', '🎉', '⭐', '💖', '🌸']

/**
 * Kleiner Konfetti-Regen für besondere Momente (Aufstieg, Abzeichen, perfekte Runde).
 * Nur Deko: bei „Bewegung reduzieren“ ausgeblendet.
 */
export function Confetti({ count = 24 }: { count?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        dur: 1.6 + Math.random() * 1.2,
        size: 14 + Math.random() * 14,
        ch: BITS[i % BITS.length],
      })),
    [count],
  )
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden motion-reduce:hidden" aria-hidden>
      {bits.map((b, i) => (
        <span
          key={i}
          className="absolute -top-8"
          style={{ left: `${b.left}%`, fontSize: b.size, animation: `klove-confetti ${b.dur}s ease-in ${b.delay}s forwards` }}
        >
          {b.ch}
        </span>
      ))}
    </div>
  )
}
