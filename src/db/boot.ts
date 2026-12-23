/**
 * Start der Datenhaltung – läuft, bevor die Oberfläche erscheint. Danach gibt es nur noch die Datenbank.
 *
 * Einmaliger Umzug IndexedDB → lokale Datenbank:
 * 1. alles in EINEM Schritt übernehmen
 * 2. zurücklesen und Eintrag für Eintrag vergleichen
 * 3. bei einer Abweichung: Umzug verwerfen, vorerst mit IndexedDB weiterarbeiten, beim nächsten Start neu versuchen
 * IndexedDB selbst wird nie verändert oder gelöscht.
 *
 * Einmalige Übernahme des alten JSON-Profils (DokumenteK-Lovek-love-profil.json): wird zusammengeführt
 * (neuere Fassung gewinnt), die Datei bleibt unverändert liegen und wird danach nicht mehr benutzt.
 */
import { db as legacyDb } from './db'
import { dexieStore } from './dexieStore'
import { setStore, sqliteStore } from './store'
import { importLegacyProfile, restoreBackup, UI_KEY, validateBackup } from './repo'
import { legacyLocalPrefs, loadPrefs } from '../shared/prefs'
import type { DbDump } from '../electron'

export interface BootNotice {
  tone: 'info' | 'warn'
  text: string
}
const notices: BootNotice[] = []
export const getBootNotices = () => notices

/** Sortiert Schlüssel, damit zwei gleiche Objekte denselben Text ergeben */
function canonical(v: unknown): string {
  return JSON.stringify(v, (_k, val) =>
    val && typeof val === 'object' && !Array.isArray(val)
      ? Object.fromEntries(Object.keys(val).sort().map((k) => [k, (val as Record<string, unknown>)[k]]))
      : val,
  )
}
const canonicalDump = (d: DbDump) => {
  const by = (key: 'id' | 'key') => (a: object, b: object) => {
    const x = String((a as Record<string, unknown>)[key])
    const y = String((b as Record<string, unknown>)[key])
    return x < y ? -1 : x > y ? 1 : 0
  }
  return canonical({
    dramas: [...d.dramas].sort(by('id')),
    songs: [...d.songs].sort(by('id')),
    playlists: [...d.playlists].sort(by('id')),
    kv: [...d.kv].sort(by('key')),
  })
}

/** Nur Werte, die JSON verlustfrei abbilden kann – sonst lieber nicht umziehen */
function assertJsonSafe(v: unknown, where: string): void {
  if (v === null || v === undefined || typeof v === 'string' || typeof v === 'boolean') return
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error(`Nicht speicherbarer Zahlenwert in ${where}`)
    return
  }
  if (Array.isArray(v)) return v.forEach((x, i) => assertJsonSafe(x, `${where}[${i}]`))
  if (typeof v === 'object' && Object.getPrototypeOf(v as object) === Object.prototype) {
    for (const [k, x] of Object.entries(v)) assertJsonSafe(x, `${where}.${k}`)
    return
  }
  throw new Error(`Nicht speicherbarer Wert (${Object.prototype.toString.call(v)}) in ${where}`)
}

async function readLegacy(): Promise<DbDump> {
  const [dramas, songs, playlists, kv] = await Promise.all([legacyDb.dramas.toArray(), legacyDb.songs.toArray(), legacyDb.playlists.toArray(), legacyDb.kv.toArray()])
  return { dramas, songs, playlists, kv }
}

/** Bereitet die alten Daten für die neue Datenbank vor (Lernstand eigener Schlüssel, Oberflächen-Einstellungen dazu) */
function prepare(legacy: DbDump): DbDump {
  const plain = JSON.parse(JSON.stringify(legacy)) as DbDump
  const kv = new Map<string, unknown>(plain.kv.map((r) => [r.key, r.value ?? null]))
  const settings = kv.get('settings') as Record<string, unknown> | null | undefined
  if (settings && typeof settings === 'object' && 'hangul' in settings) {
    const { hangul, ...rest } = settings
    if (!kv.has('hangul')) kv.set('hangul', hangul)
    kv.set('settings', rest)
  }
  const ui = legacyLocalPrefs()
  if (Object.keys(ui).length && !kv.has(UI_KEY)) kv.set(UI_KEY, ui)
  return { ...plain, kv: [...kv].map(([key, value]) => ({ key, value })) }
}

async function migrate(api: NonNullable<Window['klove']>['db']) {
  const legacy = await readLegacy()
  const total = legacy.dramas.length + legacy.songs.length + legacy.playlists.length + legacy.kv.length
  if (total === 0 && !Object.keys(legacyLocalPrefs()).length) {
    // Neuinstallation: nichts umzuziehen, nur vermerken
    await api.importLegacy({ dramas: [], songs: [], playlists: [], kv: [] })
    return
  }
  legacy.dramas.forEach((d, i) => assertJsonSafe(d, `Drama ${i}`))
  legacy.songs.forEach((s, i) => assertJsonSafe(s, `Song ${i}`))
  legacy.playlists.forEach((p, i) => assertJsonSafe(p, `Playlist ${i}`))
  legacy.kv.forEach((r) => assertJsonSafe(r.value, `Einstellung ${r.key}`))

  const payload = prepare(legacy)
  let imported = false
  try {
    const back = await api.importLegacy(payload)
    imported = true
    if (canonicalDump(back) !== canonicalDump(payload)) throw new Error('Die übernommenen Daten weichen vom Original ab.')
  } catch (e) {
    // Alles verwerfen, was angekommen ist – die alten Daten bleiben unangetastet
    const st = await api.status().catch(() => null)
    if (imported || !st || !st.empty || st.migrated) await api.abortImport().catch(() => {})
    throw e
  }
}

type Api = NonNullable<Window['klove']>['db']

/** Nach einer Reparatur ohne brauchbare Datenbank-Sicherung: das alte JSON-Profil einspielen (nur lesen) */
async function restoreFromProfile(api: Api): Promise<boolean> {
  try {
    const legacy = await api.legacyProfile()
    if (!legacy) return false
    await restoreBackup(validateBackup(JSON.parse(legacy.text)), 'replace')
    return true
  } catch {
    return false
  }
}

/** Das alte JSON-Profil einmalig in die Datenbank zusammenführen */
async function importOldProfileOnce(api: Api) {
  if (await api.getFlag('import.profile')) return
  const legacy = await api.legacyProfile().catch(() => null)
  let note: string | null = null
  if (legacy) {
    try {
      // vorher eine Datenbank-Sicherung des jetzigen Stands; zusätzlich bietet „Rückgängig machen“ den alten Stand an
      if (!(await api.status()).empty) await api.snapshotNow('vor-profil-uebernahme').catch(() => {})
      const r = await importLegacyProfile(validateBackup(JSON.parse(legacy.text)))
      const changed = r.added + r.updated + r.songsAdded + r.songsUpdated + r.playlistsAdded + r.removed
      if (changed)
        notices.push({
          tone: 'info',
          text: `Dein bisheriges Profil (${legacy.name}) wurde in die Datenbank übernommen: ${r.added} Dramen neu, ${r.updated} aktualisiert, ${r.songsAdded} Songs ergänzt. Die Datei bleibt unverändert liegen, K-Love benutzt sie nicht mehr. Unter Einstellungen → Sicherung kannst du die Übernahme rückgängig machen.`,
        })
    } catch (e) {
      note = (e as Error).message
      console.error('Altes Profil konnte nicht übernommen werden', e)
    }
  }
  await api.setFlag('import.profile', { at: new Date().toISOString(), file: legacy?.name ?? null, error: note })
}

const fmt = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : '?')

export async function boot() {
  const api = window.klove?.db
  if (!api) {
    // ohne Desktop-App (z. B. im Browser): IndexedDB
    setStore(dexieStore())
    await loadPrefs().catch(() => {})
    return
  }
  let status = await api.status()
  if (!status.migrated && status.empty) {
    try {
      await migrate(api)
    } catch (e) {
      console.error('Umzug in die lokale Datenbank fehlgeschlagen', e)
      setStore(dexieStore())
      notices.push({
        tone: 'warn',
        text: `Deine Daten konnten noch nicht in die neue Datenbank umziehen (${(e as Error).message}). Es ist nichts verloren gegangen: K-Love arbeitet vorerst mit dem bisherigen Speicher weiter und versucht es beim nächsten Start erneut.`,
      })
      await loadPrefs().catch(() => {})
      return
    }
    status = await api.status()
  }
  setStore(sqliteStore(api))

  if (status.recovered) {
    const r = status.recovered
    if (r.from) {
      notices.push({
        tone: 'warn',
        text: `Die Datenbank war beschädigt und wurde aus der Sicherung vom ${fmt(r.at)} wiederhergestellt. Die beschädigte Datei wurde aufbewahrt (${r.keptAs ?? '–'}).`,
      })
    } else if (status.migrated && status.empty) {
      const ok = await restoreFromProfile(api)
      notices.push({
        tone: 'warn',
        text: ok
          ? 'Die Datenbank war beschädigt und es gab keine Datenbank-Sicherung. Deine Daten wurden aus der alten Profildatei wiederhergestellt.'
          : 'Die Datenbank war beschädigt und es gab keine lesbare Sicherung. Bitte unter Einstellungen → Sicherung eine Sicherung laden.',
      })
    }
  }
  await importOldProfileOnce(api).catch((e) => console.error('Übernahme des alten Profils fehlgeschlagen', e))
  await loadPrefs().catch((e) => console.error('Oberflächen-Einstellungen nicht geladen', e))
}
