import { useEffect, useState } from 'react'
import { onStoreChange, topicMatch } from './store'

/**
 * Wie useLiveQuery: liefert das Ergebnis von fn und rechnet neu, sobald sich eines der Themen ändert.
 * undefined = lädt noch (auch direkt nach einem Wechsel der deps).
 */
export function useDbQuery<T>(fn: () => Promise<T>, deps: readonly unknown[], topics: readonly string[]): T | undefined {
  const key = JSON.stringify(deps)
  const [res, setRes] = useState<{ key: string; value: T } | null>(null)
  useEffect(() => {
    let alive = true
    let seq = 0
    const run = () => {
      const my = ++seq
      fn().then(
        (value) => {
          if (alive && my === seq) setRes({ key, value })
        },
        (e) => console.error('Daten konnten nicht geladen werden', e),
      )
    }
    run()
    const off = onStoreChange((changed) => {
      if (changed.some((c) => topics.some((t) => topicMatch(t, c)))) run()
    })
    return () => {
      alive = false
      off()
    }
    // fn/topics hängen nur von deps ab
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return res && res.key === key ? res.value : undefined
}
