/**
 * Oberflächen-Einstellungen (Lautstärken, Sender, Sortierung …).
 * Zur Laufzeit liest die App sie schnell und synchron aus localStorage; zusätzlich wird jede Änderung
 * in der Datenbank gespiegelt (Schlüssel 'ui'), damit sie in Sicherungen landen und ein beschädigter
 * Browser-Speicher sie nicht verliert.
 */
import { kvGet, kvSet, UI_KEY } from '../db/repo'
import { onStoreChange } from '../db/store'

const PREFIX = 'klove.'

/** Alle eigenen Einträge aus localStorage */
export function localPrefs(): Record<string, string> {
  const out: Record<string, string> = {}
  if (typeof localStorage === 'undefined') return out
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k?.startsWith(PREFIX)) out[k] = localStorage.getItem(k) ?? ''
  }
  return out
}

let timer: ReturnType<typeof setTimeout> | undefined
/** Speichert eine Einstellung (sofort lokal, kurz danach in der Datenbank) */
export function setPref(key: string, value: string) {
  localStorage.setItem(key, value)
  clearTimeout(timer)
  timer = setTimeout(() => void kvSet(UI_KEY, localPrefs()).catch((e) => console.error('Einstellung nicht gespeichert', e)), 500)
}

/** Werte aus der Datenbank in localStorage übernehmen (nach dem Start oder einer Wiederherstellung) */
function hydrate(saved: Record<string, string> | undefined, overwrite: boolean) {
  if (!saved || typeof saved !== 'object' || typeof localStorage === 'undefined') return
  for (const [k, v] of Object.entries(saved)) {
    if (!k.startsWith(PREFIX) || typeof v !== 'string') continue
    if (overwrite || localStorage.getItem(k) === null) localStorage.setItem(k, v)
  }
}

/**
 * Beim Start: fehlende Werte aus der Datenbank ergänzen (z. B. wenn der Browser-Speicher verloren ging)
 * und lokale Werte, die in der Datenbank noch fehlen, dort nachtragen.
 */
export async function syncPrefsOnStartup() {
  const saved = await kvGet<Record<string, string>>(UI_KEY)
  hydrate(saved, false)
  const local = localPrefs()
  if (Object.keys(local).length && JSON.stringify(local) !== JSON.stringify(saved ?? {})) await kvSet(UI_KEY, local)
  // Nach einer Wiederherstellung die gesicherten Werte übernehmen (wirkt beim nächsten Öffnen der jeweiligen Funktion)
  onStoreChange(async (topics) => {
    if (!topics.some((t) => t === `kv:${UI_KEY}` || t === 'kv')) return
    const next = await kvGet<Record<string, string>>(UI_KEY)
    if (next && JSON.stringify(next) !== JSON.stringify(localPrefs())) hydrate(next, true)
  })
}
