import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  discardUndoSnapshot,
  dumpToBackup,
  restoreBackup,
  undoRestore,
  useAllSongs,
  useDramas,
  usePlaylists,
  useUndoSnapshot,
  validateBackup,
  type Backup,
  type RestoreResult,
} from '../../db/repo'
import { getStore, onStoreChange } from '../../db/store'
import type { DbFolder, DbSnapshotFile, DbStatus } from '../../electron'
import { alertDialog, confirmDialog } from '../../shared/Dialogs'

const fmtDate = (iso: string) => new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })

const REASONS: Record<string, string> = {
  auto: 'automatisch',
  beenden: 'beim Beenden',
  'vor-update': 'vor einem Update',
  'vor-migration': 'vor einer Umstellung',
  'vor-wiederherstellung': 'vor einer Wiederherstellung',
  'vor-profil-uebernahme': 'vor der Übernahme des alten Profils',
  'nach-umzug': 'nach dem Umzug',
  'ordner-gewechselt': 'nach dem Ordnerwechsel',
  manuell: 'von Hand',
}

/** Öffnen einer Sicherung → Dialog → Wiederherstellen */
function useRestoreFlow() {
  const [pending, setPending] = useState<{ backup: Backup; source: string } | null>(null)
  const [result, setResult] = useState('')

  /** Sicherung aus dem Sicherungsordner */
  const openSnapshot = async (name: string) => {
    try {
      setPending({ backup: dumpToBackup(await window.klove!.db.readSnapshot(name)), source: name })
    } catch (e) {
      void alertDialog((e as Error).message)
    }
  }

  /** Sicherung von irgendwo: K-Love-Datenbank (.sqlite) oder alte JSON-Sicherung (wird nur gelesen) */
  const openExternal = async () => {
    try {
      const f = await window.klove!.db.openExternal()
      if (!f) return
      const backup = f.kind === 'db' ? dumpToBackup(f.dump) : validateBackup(JSON.parse(f.text))
      setPending({ backup, source: f.name })
    } catch (e) {
      void alertDialog(e instanceof SyntaxError ? 'Die Datei ist keine gültige K-Love-Sicherung.' : (e as Error).message)
    }
  }

  const doRestore = async (mode: 'replace' | 'merge') => {
    if (!pending) return
    try {
      // vorher eine vollständige Datenbank-Sicherung des jetzigen Stands (zusätzlich zu „Rückgängig machen“)
      if (getStore().kind === 'sqlite') await window.klove!.db.snapshotNow('vor-wiederherstellung').catch((e) => console.error(e))
      const r = await restoreBackup(pending.backup, mode)
      setResult(describe(r, mode))
    } catch (e) {
      void alertDialog('Fehler: ' + (e as Error).message)
    } finally {
      setPending(null)
    }
  }

  const dialog = pending && <RestoreDialog backup={pending.backup} source={pending.source} onCancel={() => setPending(null)} onRestore={doRestore} />
  return { openSnapshot, openExternal, result, setResult, dialog }
}

/** Oberste Karte der Einstellungen: Datenbank, Sicherungsordner, Sicherungen */
export function BackupSection() {
  const undo = useUndoSnapshot()
  const flow = useRestoreFlow()
  const api = window.klove?.db
  const sqlite = getStore().kind === 'sqlite'
  const [status, setStatus] = useState<DbStatus | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!api || !sqlite) return
    const load = () => void api.status().then(setStatus, () => {})
    load()
    let t: ReturnType<typeof setTimeout> | undefined
    const off = onStoreChange(() => {
      clearTimeout(t)
      t = setTimeout(load, 15_000)
    })
    return () => (clearTimeout(t), off())
  }, [api, sqlite])

  const doUndo = async () => {
    if (!(await confirmDialog('Den Stand von vor der letzten Wiederherstellung zurückholen?', { confirmLabel: 'Zurückholen' }))) return
    try {
      await undoRestore()
      flow.setResult('↩️ Wiederherstellung rückgängig gemacht.')
    } catch (e) {
      void alertDialog((e as Error).message)
    }
  }

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
      if (api) setStatus(await api.status())
    } catch (e) {
      void alertDialog((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const backupNow = () =>
    run(async () => {
      await api!.snapshotNow('manuell')
      flow.setResult('✅ Sicherung angelegt.')
    })
  const exportTo = () =>
    run(async () => {
      const r = await api!.exportTo()
      if (r) flow.setResult(`✅ Gespeichert: ${r.file} (${r.counts.dramas} Dramen, ${r.counts.songs} Songs)`)
    })
  const check = () =>
    run(async () => {
      const r = await api!.integrity()
      void alertDialog(r.result === 'ok' ? '✅ Die Datenbank ist in Ordnung.' : `⚠️ Bei der Prüfung wurde ein Problem gefunden: ${r.result}`)
    })

  if (!api || !sqlite)
    return (
      <section className="card space-y-3 p-5" id="backup">
        <h2 className="h-display text-lg font-bold">💾 Daten</h2>
        <p className="text-sm">Deine Daten liegen vorerst noch im bisherigen Speicher. Der Umzug in die Datenbank wird beim nächsten Start erneut versucht.</p>
      </section>
    )

  const last = status?.lastSnapshot
  return (
    <section className="card space-y-3 p-5" id="backup">
      <h2 className="h-display text-lg font-bold">💾 Daten & Sicherung</h2>
      <p className="text-sm font-semibold">
        {status?.snapshotError
          ? `⚠️ Letzte Sicherung fehlgeschlagen: ${status.snapshotError}`
          : last
            ? `✅ Alles liegt in deiner Datenbank auf diesem Rechner · zuletzt gesichert ${fmtDate(last.at)}`
            : '✅ Alles liegt in deiner Datenbank auf diesem Rechner.'}
      </p>
      <p className="text-xs text-stone-500 dark:text-rose-100/60">
        Kurz nach Änderungen (höchstens alle 10 Minuten), beim Beenden und vor Updates entsteht eine vollständige, geprüfte Sicherung. K-Love behält die letzten 10 sowie je eine
        pro Tag (7), Woche (4) und Monat (12).
        {status?.lastCheck && ` Datenbank geprüft am ${fmtDate(status.lastCheck.at)}: ${status.lastCheck.result === 'ok' ? 'in Ordnung' : status.lastCheck.result}.`}
      </p>

      <BackupFolder />

      <div className="flex flex-wrap gap-2">
        <button className="btn-outline" disabled={busy} onClick={backupNow}>
          💾 Jetzt sichern
        </button>
        <button className="btn-outline" disabled={busy} onClick={exportTo} title="z. B. für einen neuen Rechner oder einen USB-Stick">
          📤 Sicherung speichern unter …
        </button>
        <button className="btn-outline" disabled={busy} onClick={flow.openExternal} title="K-Love-Sicherung (.sqlite) oder alte Sicherung (.json)">
          ⬆️ Sicherung laden …
        </button>
        <button className="btn-ghost" disabled={busy} onClick={check}>
          Datenbank prüfen
        </button>
      </div>

      <Snapshots onRestore={flow.openSnapshot} />

      {flow.result && <p className="text-sm font-semibold break-all text-emerald-600">{flow.result}</p>}

      {undo && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 p-3 text-sm dark:bg-white/5">
          <span className="flex-1">
            Vor der letzten Wiederherstellung wurde dein vorheriger Stand ({undo.dramas.length} Dramen, {fmtDate(undo.exportedAt)}) aufgehoben.
          </span>
          <button className="btn-outline px-3 py-1 text-sm" onClick={doUndo}>
            ↩️ Rückgängig machen
          </button>
          <button className="btn-ghost px-3 py-1 text-sm" onClick={() => (discardUndoSnapshot(), flow.setResult(''))}>
            Verwerfen
          </button>
        </div>
      )}

      {flow.dialog}
    </section>
  )
}

/** Ordner, in dem die Sicherungen liegen (z. B. OneDrive) */
function BackupFolder() {
  const api = window.klove!.db
  const [folder, setFolder] = useState<DbFolder | null>(null)
  useEffect(() => void api.folder().then(setFolder, () => {}), [api])
  if (!folder) return null
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-lg bg-rose-50 px-2 py-1 text-xs dark:bg-white/5" title={folder.snapshotDir}>
          {folder.snapshotDir}
        </code>
        <button className="btn-outline px-3 py-1 text-sm" onClick={async () => setFolder(await api.chooseFolder())}>
          📁 Ordner ändern
        </button>
        <button className="btn-ghost px-3 py-1 text-sm" onClick={() => api.openFolder()}>
          Öffnen
        </button>
      </div>
      <p className="text-xs text-stone-500 dark:text-rose-100/60">Tipp: Ein Ordner in OneDrive oder Dropbox legt deine Sicherungen automatisch zusätzlich in die Cloud.</p>
    </div>
  )
}

/** Vorhandene Sicherungen – aufklappbar, mit „Wiederherstellen“ */
function Snapshots({ onRestore }: { onRestore: (name: string) => void }) {
  const [files, setFiles] = useState<DbSnapshotFile[] | null>(null)
  const [status, setStatus] = useState<DbStatus | null>(null)
  const load = () => {
    void window.klove!.db.snapshots().then(setFiles, () => setFiles([]))
    void window.klove!.db.status().then(setStatus, () => {})
  }
  return (
    <details className="rounded-xl bg-rose-50/60 p-3 text-sm dark:bg-white/5" onToggle={(e) => (e.currentTarget.open ? load() : undefined)}>
      <summary className="cursor-pointer font-semibold">🛟 Sicherungen</summary>
      {status?.lastSnapshot && (
        <p className="mt-2 text-xs text-stone-500 dark:text-rose-100/60">
          Letzte: {fmtDate(status.lastSnapshot.at)} ({REASONS[status.lastSnapshot.reason] ?? status.lastSnapshot.reason}) · {status.lastSnapshot.counts.dramas} Dramen,{' '}
          {status.lastSnapshot.counts.songs} Songs
        </p>
      )}
      {files === null ? null : files.length === 0 ? (
        <p className="mt-2 text-xs">Noch keine Sicherungen vorhanden.</p>
      ) : (
        <ul className="mt-2 divide-y divide-rose-100 dark:divide-white/5">
          {files.map((f) => (
            <li key={f.dir + f.name} className="flex flex-wrap items-center gap-2 py-1.5">
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{fmtDate(f.date)}</span>
                <span className="text-stone-500 dark:text-rose-100/60"> · {Math.max(1, Math.round(f.size / 1024))} KB</span>
              </span>
              <button className="btn-outline px-3 py-1 text-xs" onClick={() => onRestore(f.name)}>
                Wiederherstellen …
              </button>
            </li>
          ))}
        </ul>
      )}
    </details>
  )
}

function describe(r: RestoreResult, mode: 'replace' | 'merge') {
  if (mode === 'replace') return `✅ Daten ersetzt: ${r.added} Dramen, ${r.songsAdded} Songs, ${r.playlistsAdded} Playlists.`
  const parts = [`${r.added} neu`, `${r.updated} aktualisiert`]
  if (r.skipped) parts.push(`${r.skipped} unverändert (hier neuer, gleich oder gelöscht)`)
  if (r.removed) parts.push(`${r.removed} entfernt (in der Sicherung gelöscht)`)
  const songs = [r.songsAdded && `${r.songsAdded} Songs ergänzt`, r.songsUpdated && `${r.songsUpdated} Songs aktualisiert`, r.songsSame && `${r.songsSame} Songs waren schon da`].filter(Boolean)
  return `✅ Zusammengeführt: ${parts.join(', ')}${songs.length ? `, ${songs.join(', ')}` : ''}${r.playlistsAdded ? `, ${r.playlistsAdded} Playlists ergänzt` : ''}.`
}

function RestoreDialog({
  backup,
  source,
  onCancel,
  onRestore,
}: {
  backup: Backup
  source: string
  onCancel: () => void
  onRestore: (mode: 'replace' | 'merge') => Promise<void>
}) {
  const dramas = useDramas()
  const songs = useAllSongs()
  const playlists = usePlaylists()
  const [busy, setBusy] = useState(false)
  const run = async (mode: 'replace' | 'merge') => {
    setBusy(true)
    await onRestore(mode)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  // Portal: .card nutzt backdrop-blur, das würde position:fixed auf die Karte begrenzen
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onClick={() => !busy && onCancel()}>
      <div role="dialog" aria-modal="true" aria-labelledby="restore-title" className="card w-full max-w-lg space-y-4 bg-white p-5 shadow-xl dark:bg-[#1a1220]" onClick={(e) => e.stopPropagation()}>
        <h3 id="restore-title" className="h-display text-lg font-bold">
          Sicherung wiederherstellen
        </h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-stone-500">
              <th className="font-normal"></th>
              <th className="font-semibold">Sicherung</th>
              <th className="font-semibold">Jetzt auf diesem Gerät</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="text-stone-500">Stand</td>
              <td>{fmtDate(backup.exportedAt)}</td>
              <td>–</td>
            </tr>
            <tr>
              <td className="text-stone-500">Dramen</td>
              <td className="font-bold">{backup.dramas.length}</td>
              <td className="font-bold">{dramas?.length ?? '…'}</td>
            </tr>
            <tr>
              <td className="text-stone-500">Songs</td>
              <td>{backup.songs.length}</td>
              <td>{songs?.length ?? '…'}</td>
            </tr>
            <tr>
              <td className="text-stone-500">Playlists</td>
              <td>{backup.playlists?.length ?? 0}</td>
              <td>{playlists?.length ?? '…'}</td>
            </tr>
          </tbody>
        </table>
        <p className="truncate text-xs text-stone-500" title={source}>
          Datei: {source}
        </p>

        <div className="space-y-2">
          <button className="btn-primary w-full justify-center" disabled={busy} onClick={() => run('merge')}>
            Zusammenführen (empfohlen)
          </button>
          <p className="text-xs text-stone-500 dark:text-rose-100/60">Fehlendes wird ergänzt, bei Dramen, Songs und Playlists gewinnt die neuere Fassung. Was du hier gelöscht hast, kommt nicht zurück.</p>
          <button className="btn-danger w-full justify-center border border-red-200 dark:border-red-500/30" disabled={busy} onClick={() => run('replace')}>
            Aktuelle Daten durch die Sicherung ersetzen
          </button>
          <p className="text-xs text-stone-500 dark:text-rose-100/60">Alles auf diesem Gerät wird durch den Stand der Sicherung ersetzt.</p>
        </div>
        <p className="rounded-lg bg-rose-50 p-2 text-xs dark:bg-white/5">🛟 In beiden Fällen wird dein jetziger Stand vorher aufgehoben und kann danach mit „Rückgängig machen“ zurückgeholt werden.</p>
        <div className="flex justify-end">
          <button className="btn-ghost" disabled={busy} onClick={onCancel}>
            Abbrechen
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
