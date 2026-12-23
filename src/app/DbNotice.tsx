import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getBootNotices } from '../db/boot'

/** Hinweise aus dem Start (Reparatur der Datenbank, Umzug noch nicht möglich) – bleiben bis zum Schließen sichtbar */
export function DbNotice() {
  const [shown, setShown] = useState(getBootNotices)
  if (!shown.length) return null
  return (
    <>
      {shown.map((n, i) => (
        <div
          key={i}
          role="alert"
          className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100"
        >
          <span className="flex-1">{n.tone === 'warn' ? '⚠️' : 'ℹ️'} {n.text}</span>
          <Link to="/settings#backup" className="btn-ghost px-3 py-1 text-sm">
            Sicherungen
          </Link>
          <button className="btn-ghost px-3 py-1 text-sm" onClick={() => setShown((s) => s.filter((_, j) => j !== i))}>
            Verstanden
          </button>
        </div>
      ))}
    </>
  )
}
