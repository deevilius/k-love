import { useMemo } from 'react'

const FLAKES = ['❄', '❅', '❆', '•', '•']

/**
 * Leiser Schneefall über der ganzen App (Weihnachtszauber).
 * Nur Deko: klickt nicht mit und ist bei „Bewegung reduzieren“ ausgeblendet.
 */
export function Snowfall({ count = 36 }: { count?: number }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const dur = 9 + Math.random() * 10
        return {
          left: Math.random() * 100,
          dur,
          // negativ: beim Start schneit es schon überall, nicht erst von oben
          delay: -Math.random() * dur,
          size: 8 + Math.random() * 12,
          drift: (Math.random() - 0.5) * 80,
          opacity: 0.45 + Math.random() * 0.45,
          ch: FLAKES[i % FLAKES.length],
        }
      }),
    [count],
  )
  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden motion-reduce:hidden" aria-hidden>
      {flakes.map((f, i) => (
        <span
          key={i}
          className="klove-flake absolute -top-6 select-none"
          style={
            {
              left: `${f.left}%`,
              fontSize: f.size,
              opacity: f.opacity,
              '--drift': `${f.drift}px`,
              animation: `klove-snow ${f.dur}s linear ${f.delay}s infinite`,
            } as React.CSSProperties
          }
        >
          {f.ch}
        </span>
      ))}
    </div>
  )
}
