import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { dumpToBackup, restoreBackup, useDramas } from '../../db/repo'
import { getStore, onStoreChange } from '../../db/store'
import type { DbSnapshotFile } from '../../electron'
import { alertDialog } from '../../shared/Dialogs'

const fmtDate = (iso: string) => new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })

/**
 * Schmales Banner, wenn die automatische Datenbank-Sicherung fehlschlägt.
 * Ohne Daten, aber mit vorhandener Sicherung (z. B. neuer Rechner mit OneDrive-Ordner): Laden anbieten.
 */
export function BackupReminder() {
  const dramas = useDramas()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const api = window.klove?.db
  const sqlite = getStore().kind === 'sqlite'

  useEffect(() => {
    if (!api || !sqlite) return
    let t: ReturnType<typeof setTimeout> | undefined
    const check = () => void api.status().then((s) => setError(s.snapshotError), () => {})
    check()
    // Sicherungen laufen kurz nach Änderungen – danach nachsehen, ob es geklappt hat
    const off = onStoreChange(() => {
      clearTimeout(t)
      t = setTimeout(check, 15_000)
    })
    return () => (clearTimeout(t), off())
  }, [api, sqlite])

  if (!api || !sqlite) return null
  if (dramas && !dramas.length) return <SnapshotOffer />
  if (!error) return null

  const backupNow = async () => {
    setBusy(true)
    try {
      await api.snapshotNow('manuell')
      setError(null)
    } catch (e) {
      void alertDialog('Sicherung fehlgeschlagen: ' + (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      role="status"
      className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100"
    >
      <span className="flex-1">
        ⚠️ Die automatische Sicherung ist fehlgeschlagen – ist der Sicherungsordner erreichbar? Deine Daten sind in der Datenbank sicher. <span className="opacity-70">({error})</span>
      </span>
      <button className="btn-primary px-3 py-1 text-sm" onClick={backupNow} disabled={busy}>
        {busy ? 'Sichere …' : 'Erneut versuchen'}
      </button>
      <Link to="/settings#backup" className="btn-ghost px-3 py-1 text-sm">
        Einstellungen
      </Link>
    </div>
  )
}

/** Noch keine Daten, aber im Sicherungsordner liegt eine Sicherung → Laden anbieten */
function SnapshotOffer() {
  const [snap, setSnap] = useState<DbSnapshotFile | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let alive = true
    void (async () => {
      // die neueste Sicherung, die auch Dramen enthält
      for (const s of (await window.klove!.db.snapshots().catch(() => [])).slice(0, 10)) {
        const d = await window.klove!.db.readSnapshot(s.name).catch(() => null)
        if (d?.dramas.length) {
          if (alive) setSnap(s)
          return
        }
      }
    })()
    return () => void (alive = false)
  }, [])
  if (!snap) return null

  const load = async () => {
    setBusy(true)
    try {
      const b = dumpToBackup(await window.klove!.db.readSnapshot(snap.name))
      if (!b.dramas.length && !b.songs.length) throw new Error('Die Sicherung ist leer.')
      await restoreBackup(b, 'replace')
    } catch (e) {
      void alertDialog('Sicherung konnte nicht geladen werden: ' + (e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div
      role="status"
      className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-pink-200 bg-pink-50 px-4 py-2.5 text-sm text-pink-900 dark:border-pink-400/20 dark:bg-pink-400/10 dark:text-pink-100"
    >
      <span className="flex-1">💕 Im Sicherungsordner liegt eine K-Love-Sicherung vom {fmtDate(snap.date)}.</span>
      <button className="btn-primary px-3 py-1 text-sm" onClick={load} disabled={busy}>
        {busy ? 'Lade …' : 'Sicherung laden'}
      </button>
      <button className="btn-ghost px-3 py-1 text-sm" onClick={() => setSnap(null)}>
        Nein danke
      </button>
    </div>
  )
}
