/**
 * Oberflächen-Einstellungen (Lautstärken, Sender, Sortierung …) – gespeichert NUR in der Datenbank (Schlüssel 'ui').
 * Beim Start werden sie einmal geladen und danach synchron aus dem Speicher gelesen.
 * Den früheren Browser-Speicher (localStorage) liest K-Love nur noch einmalig zur Übernahme, geschrieben wird er nie.
 */
import { kvGet, kvSet, UI_KEY } from '../db/repo'
import { onStoreChange } from '../db/store'

const PREFIX = 'klove.'
let prefs: Record<string, string> = {}

export const getPref = (key: string): string | null => prefs[key] ?? null

let timer: ReturnType<typeof setTimeout> | undefined
/** Speichert eine Einstellung (sofort im Speicher, kurz danach in der Datenbank) */
export function setPref(key: string, value: string) {
  prefs = { ...prefs, [key]: value }
  clearTimeout(timer)
  timer = setTimeout(() => void kvSet(UI_KEY, prefs).catch((e) => console.error('Einstellung nicht gespeichert', e)), 500)
}

/** Frühere Werte aus dem Browser-Speicher – nur zum einmaligen Übernehmen */
export function legacyLocalPrefs(): Record<string, string> {
  const out: Record<string, string> = {}
  if (typeof localStorage === 'undefined') return out
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    // Filter waren nur für eine Sitzung gedacht
    if (k?.startsWith(PREFIX) && k !== 'klove.filters') out[k] = localStorage.getItem(k) ?? ''
  }
  return out
}

const clean = (v: unknown): Record<string, string> =>
  v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([k, x]) => k.startsWith(PREFIX) && typeof x === 'string')) : {}

/**
 * Beim Start: Einstellungen aus der Datenbank laden. Werte aus dem früheren Browser-Speicher, die in der
 * Datenbank noch fehlen, werden einmalig übernommen.
 */
export async function loadPrefs() {
  const saved = clean(await kvGet(UI_KEY))
  const legacy = legacyLocalPrefs()
  const missing = Object.fromEntries(Object.entries(legacy).filter(([k]) => !(k in saved)))
  prefs = { ...missing, ...saved }
  if (Object.keys(missing).length) await kvSet(UI_KEY, prefs)
  // Nach einer Wiederherstellung die gesicherten Werte übernehmen (wirkt beim nächsten Öffnen der jeweiligen Funktion)
  onStoreChange(async (topics) => {
    if (!topics.some((t) => t === `kv:${UI_KEY}` || t === 'kv')) return
    prefs = { ...prefs, ...clean(await kvGet(UI_KEY)) }
  })
}
