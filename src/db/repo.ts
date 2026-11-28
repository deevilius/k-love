/**
 * Repository-Schicht: Die UI spricht nur mit diesen Funktionen.
 *
 * Gespeichert wird in der lokalen Datenbank (siehe store.ts). Jede Änderung läuft über transact():
 * Sie liest den aktuellen Stand, sammelt alle Schreibvorgänge und übergibt sie dem Speicher in EINEM Schritt
 * (alles oder nichts). Schreibvorgänge laufen nacheinander, damit sich schnelle Klicks nicht überschreiben.
 */
import {
  DEFAULT_RATING_CATEGORIES,
  DEFAULT_SETTINGS,
  type Drama,
  type Playlist,
  type RatingCategory,
  type Settings,
  type Song,
  type Tombstone,
} from '../types'
import { today } from '../lib/util'
import { normalizeProgress, type HangulProgress } from '../lib/hangul'
import { getStore, keyOf, type DbOp, type DbTable } from './store'
import { useDbQuery } from './live'

export const newId = () => crypto.randomUUID()
const now = () => new Date().toISOString()

export function emptyDrama(partial: Partial<Drama> = {}): Drama {
  const t = now()
  return {
    id: newId(),
    title: '',
    genres: [],
    actors: [],
    status: 'watchlist',
    ratings: {},
    favorite: false,
    tags: [],
    createdAt: t,
    updatedAt: t,
    ...partial,
  }
}

// ---------- Transaktionen ----------

interface KV {
  key: string
  value: unknown
}

/**
 * Sicht auf den Speicher innerhalb einer Transaktion: Lesen sieht die eigenen, noch nicht
 * übergebenen Änderungen bereits; geschrieben wird erst am Ende, in einem Schritt.
 */
export class Tx {
  private overlay = new Map<DbTable, Map<string, object | null>>()
  private cleared = new Set<DbTable>()
  readonly ops: DbOp[] = []

  private layer(t: DbTable) {
    let m = this.overlay.get(t)
    if (!m) this.overlay.set(t, (m = new Map()))
    return m
  }

  async get<T>(t: DbTable, id: string): Promise<T | undefined> {
    const m = this.overlay.get(t)
    if (m?.has(id)) return (m.get(id) ?? undefined) as T | undefined
    if (this.cleared.has(t)) return undefined
    return getStore().get<T>(t, id)
  }

  private merge<T extends object>(t: DbTable, base: T[], filter: (v: T) => boolean = () => true): T[] {
    const m = this.overlay.get(t)
    if (!m?.size) return base
    const out = base.filter((v) => !m.has(keyOf(t, v)))
    for (const v of m.values()) if (v && filter(v as T)) out.push(v as T)
    return out
  }

  async all<T extends object>(t: DbTable): Promise<T[]> {
    return this.merge(t, this.cleared.has(t) ? [] : await getStore().all<T>(t))
  }

  async songsOf(dramaId: string): Promise<Song[]> {
    const base = this.cleared.has('songs') ? [] : await getStore().songsByDrama(dramaId)
    return this.merge<Song>('songs', base, (s) => s.dramaId === dramaId).sort(byOrder)
  }

  put(t: DbTable, value: object) {
    this.layer(t).set(keyOf(t, value), value)
    this.ops.push({ op: 'put', table: t, value })
  }
  del(t: DbTable, id: string) {
    this.layer(t).set(id, null)
    this.ops.push({ op: 'del', table: t, id })
  }
  clear(t: DbTable) {
    this.overlay.delete(t)
    this.cleared.add(t)
    this.ops.push({ op: 'clear', table: t })
  }

  async kvGet<T>(key: string): Promise<T | undefined> {
    return (await this.get<KV>('kv', key))?.value as T | undefined
  }
  kvPut(key: string, value: unknown) {
    this.put('kv', { key, value })
  }
}

const byOrder = (a: Song, b: Song) => (a.order ?? 0) - (b.order ?? 0) || (a.id < b.id ? -1 : 1)

let queue: Promise<unknown> = Promise.resolve()

/** Führt fn als eine Transaktion aus. Nie innerhalb einer anderen Transaktion aufrufen (würde warten). */
export function transact<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const tx = new Tx()
    const result = await fn(tx)
    if (tx.ops.length) await getStore().apply(tx.ops)
    return result
  })
  queue = run.catch(() => {})
  return run
}

// ---------- Schlüssel/Wert (Einstellungen, Zwischenspeicher) ----------
export async function kvGet<T>(key: string): Promise<T | undefined> {
  return ((await getStore().get<KV>('kv', key))?.value ?? undefined) as T | undefined
}
export const kvSet = (key: string, value: unknown) => transact(async (tx) => tx.kvPut(key, value))
export const kvDelete = (key: string) => transact(async (tx) => tx.del('kv', key))

// ---------- Gelöschte Einträge (für das Zusammenführen von Sicherungen) ----------
const TOMB_KEY = 'tombstones'
/** Löschungen werden ein Jahr lang gemerkt */
const TOMB_MAX_AGE = 365 * 86400000

export async function getTombstones(): Promise<Tombstone[]> {
  return (await kvGet<Tombstone[]>(TOMB_KEY)) ?? []
}

/** Vereinigt Löschlisten (jüngster Zeitpunkt gewinnt) und wirft alte Einträge weg */
export function mergeTombstones(...lists: Tombstone[][]): Tombstone[] {
  const m = new Map<string, Tombstone>()
  const cutoff = new Date(Date.now() - TOMB_MAX_AGE).toISOString()
  for (const t of lists.flat()) {
    if (!t || t.at < cutoff) continue
    const k = `${t.kind}:${t.id}`
    const cur = m.get(k)
    if (!cur || t.at > cur.at) m.set(k, t)
  }
  return [...m.values()]
}

async function addTombstones(tx: Tx, kind: Tombstone['kind'], ids: string[]) {
  if (!ids.length) return
  const at = now()
  tx.kvPut(TOMB_KEY, mergeTombstones((await tx.kvGet<Tombstone[]>(TOMB_KEY)) ?? [], ids.map((id) => ({ kind, id, at }))))
}

// ---------- Dramen ----------
export const useDramas = () => useDbQuery(() => getStore().all<Drama>('dramas'), [], ['dramas'])
export const useDrama = (id: string | undefined) =>
  // undefined = lädt noch, null = nicht gefunden
  useDbQuery(async () => (id ? ((await getStore().get<Drama>('dramas', id)) ?? null) : null), [id], ['dramas'])

export async function saveDrama(d: Drama) {
  await transact(async (tx) => tx.put('dramas', { ...d, updatedAt: now() }))
  return d.id
}

/** Ändert einzelne Felder (wie Dexie update: fehlt der Eintrag, passiert nichts) */
async function patch<T extends object>(tx: Tx, t: DbTable, id: string, changes: Partial<T>) {
  const cur = await tx.get<T>(t, id)
  if (cur) tx.put(t, { ...cur, ...changes })
  return !!cur
}

export async function updateDrama(id: string, changes: Partial<Drama>) {
  await transact((tx) => patch<Drama>(tx, 'dramas', id, { ...changes, updatedAt: now() }))
}

export async function deleteDrama(id: string) {
  await transact(async (tx) => {
    const songIds = (await tx.songsOf(id)).map((s) => s.id)
    for (const s of songIds) tx.del('songs', s)
    await removeFromAllPlaylists(tx, songIds)
    tx.del('dramas', id)
    await addTombstones(tx, 'drama', [id])
    await addTombstones(tx, 'song', songIds)
  })
}

/**
 * Eine Folge weiter (+1) oder zurück (−1).
 * Startet bei Bedarf „Schaue gerade“ und setzt nach der letzten Folge automatisch „Fertig“.
 * Liefert die Änderungen (leer, wenn es nicht weiter oder zurück geht).
 */
export function episodeChanges(d: Drama, delta: 1 | -1, day = today()): Partial<Drama> {
  const cur = d.status === 'completed' && d.episodes && delta < 0 ? d.episodes : (d.currentEpisode ?? 0)
  const max = d.episodes ?? Infinity
  const next = Math.max(0, Math.min(max, cur + delta))
  if (next === cur) return {}
  const log = { ...(d.watchLog ?? {}) }
  log[day] = Math.max(0, (log[day] ?? 0) + delta)
  if (!log[day]) delete log[day]
  const changes: Partial<Drama> = { currentEpisode: next, watchLog: log }
  if (delta > 0) {
    if (d.status !== 'watching') changes.status = 'watching'
    if (!d.startedAt) changes.startedAt = day
    if (d.episodes && next >= d.episodes) {
      changes.status = 'completed'
      if (!d.finishedAt) changes.finishedAt = day
    }
  } else if (d.status === 'completed') {
    changes.status = 'watching'
  }
  return changes
}

/** Liest den aktuellen Stand in der Transaktion – schnelle Doppelklicks gehen so nicht verloren. Liefert true bei „Fertig“. */
export async function stepEpisode(id: string, delta: 1 | -1): Promise<boolean> {
  return transact(async (tx) => {
    const d = await tx.get<Drama>('dramas', id)
    if (!d) return false
    const changes = episodeChanges(d, delta)
    if (!Object.keys(changes).length) return false
    tx.put('dramas', { ...d, ...changes, updatedAt: now() })
    return changes.status === 'completed' && d.status !== 'completed'
  })
}

/** Fertiges Drama noch einmal schauen: Zähler hoch, Fortschritt auf 0 */
export const startRewatch = (d: Drama) =>
  updateDrama(d.id, { rewatchCount: (d.rewatchCount ?? 0) + 1, status: 'watching', currentEpisode: 0 })

// ---------- Songs ----------
export const useSongs = (dramaId: string | undefined) =>
  useDbQuery(async () => (dramaId ? getStore().songsByDrama(dramaId) : []), [dramaId], ['songs'])
export const useAllSongs = () => useDbQuery(() => getStore().all<Song>('songs'), [], ['songs'])

export async function addSong(song: Omit<Song, 'id' | 'order'>) {
  await transact(async (tx) => {
    const count = (await tx.songsOf(song.dramaId)).length
    tx.put('songs', { ...song, id: newId(), order: count, updatedAt: now() })
  })
}
export const updateSong = (id: string, changes: Partial<Song>) => transact((tx) => patch<Song>(tx, 'songs', id, { ...changes, updatedAt: now() }))
export async function deleteSong(id: string) {
  await transact(async (tx) => {
    tx.del('songs', id)
    await removeFromAllPlaylists(tx, [id])
    await addTombstones(tx, 'song', [id])
  })
}

export async function moveSong(dramaId: string, id: string, dir: -1 | 1) {
  await transact(async (tx) => {
    const list = await tx.songsOf(dramaId)
    const i = list.findIndex((s) => s.id === id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    const t = now()
    list.forEach((s, order) => tx.put('songs', { ...s, order, updatedAt: t }))
  })
}

// ---------- Eigene Playlists ----------
const byName = (a: Playlist, b: Playlist) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
export const usePlaylists = () => useDbQuery(async () => (await getStore().all<Playlist>('playlists')).sort(byName), [], ['playlists'])

export async function createPlaylist(name: string, songIds: string[] = []) {
  const t = now()
  const p: Playlist = { id: newId(), name: name.trim() || 'Neue Playlist', songIds: [...new Set(songIds)], createdAt: t, updatedAt: t }
  await transact(async (tx) => tx.put('playlists', p))
  return p.id
}

export const renamePlaylist = (id: string, name: string) =>
  transact((tx) => patch<Playlist>(tx, 'playlists', id, { name: name.trim() || 'Playlist', updatedAt: now() }))
export const deletePlaylist = (id: string) =>
  transact(async (tx) => {
    tx.del('playlists', id)
    await addTombstones(tx, 'playlist', [id])
  })

async function editPlaylist(id: string, fn: (songIds: string[]) => string[]) {
  await transact(async (tx) => {
    const p = await tx.get<Playlist>('playlists', id)
    if (p) tx.put('playlists', { ...p, songIds: fn([...p.songIds]), updatedAt: now() })
  })
}

/** Fügt Songs am Ende hinzu (Songs, die schon drin sind, werden übersprungen). Liefert die Anzahl neuer Songs. */
export async function addToPlaylist(id: string, songIds: string[]) {
  let added = 0
  await editPlaylist(id, (list) => {
    const have = new Set(list)
    const fresh = [...new Set(songIds)].filter((s) => !have.has(s))
    added = fresh.length
    return [...list, ...fresh]
  })
  return added
}
export const removeFromPlaylist = (id: string, index: number) => editPlaylist(id, (list) => list.filter((_, i) => i !== index))
export const movePlaylistItem = (id: string, index: number, dir: -1 | 1) =>
  editPlaylist(id, (list) => {
    const j = index + dir
    if (j < 0 || j >= list.length) return list
    ;[list[index], list[j]] = [list[j], list[index]]
    return list
  })

/** Gelöschte Songs aus allen Playlists entfernen */
export async function removeFromAllPlaylists(tx: Tx, songIds: string[], touch = true) {
  if (!songIds.length) return
  const gone = new Set(songIds)
  for (const p of await tx.all<Playlist>('playlists')) {
    if (p.songIds.some((s) => gone.has(s))) tx.put('playlists', { ...p, songIds: p.songIds.filter((s) => !gone.has(s)), ...(touch ? { updatedAt: now() } : {}) })
  }
}

// ---------- Einstellungen ----------
// Der Hangul-Lernstand liegt unter einem eigenen Schlüssel ('hangul'), damit sich Einstellungen
// und Lernfortschritt nie gegenseitig überschreiben. In Sicherungen steht er weiterhin unter settings.hangul.
const SETTINGS_KEY = 'settings'
const HANGUL_KEY = 'hangul'

function mergeSettings(v: unknown): Settings {
  const s = (v ?? {}) as Partial<Settings>
  return { ...DEFAULT_SETTINGS, ...s }
}
export function useSettings(): Settings {
  const v = useDbQuery(() => kvGet<Settings>(SETTINGS_KEY), [], [`kv:${SETTINGS_KEY}`])
  return mergeSettings(v)
}
export async function getSettings(): Promise<Settings> {
  return mergeSettings(await kvGet(SETTINGS_KEY))
}
async function txSettings(tx: Tx) {
  return mergeSettings(await tx.kvGet(SETTINGS_KEY))
}
export async function saveSettings(changes: Partial<Settings>) {
  await transact(async (tx) => saveSettingsIn(tx, changes))
}
async function saveSettingsIn(tx: Tx, changes: Partial<Settings>) {
  const { hangul: _h, ...rest } = { ...(await txSettings(tx)), ...changes }
  tx.kvPut(SETTINGS_KEY, rest)
}

// ---------- Hangul-Trainer ----------
async function hangulOf(read: (key: string) => Promise<unknown>): Promise<HangulProgress> {
  const own = (await read(HANGUL_KEY)) as HangulProgress | undefined
  // Rückfall für Daten, die noch nicht getrennt wurden
  return normalizeProgress(own ?? ((await read(SETTINGS_KEY)) as Settings | undefined)?.hangul)
}
export const useHangulProgress = () => {
  const p = useDbQuery(() => hangulOf(kvGet), [], [`kv:${HANGUL_KEY}`, `kv:${SETTINGS_KEY}`])
  return p ?? normalizeProgress(undefined)
}
/** Ändert den Lernstand in einem Schritt (schnelle Antworten überschreiben sich nicht gegenseitig) */
export async function updateHangul(fn: (p: HangulProgress) => HangulProgress) {
  await transact(async (tx) => tx.kvPut(HANGUL_KEY, fn(await hangulOf((k) => tx.kvGet(k)))))
}

// ---------- Bewertungskategorien ----------
export const ratingCategories = (s: Settings): RatingCategory[] => (s.ratingCategories?.length ? s.ratingCategories : DEFAULT_RATING_CATEGORIES)
export const useRatingCategories = () => ratingCategories(useSettings())

export const saveRatingCategories = (list: RatingCategory[]) => saveSettings({ ratingCategories: list })

/** Kategorie entfernen – die Noten dieser Kategorie verschwinden aus allen Dramen, damit der Durchschnitt stimmt */
export async function removeRatingCategory(key: string) {
  const t = now()
  await transact(async (tx) => {
    const cats = ratingCategories(await txSettings(tx)).filter((c) => c.key !== key)
    for (const d of await tx.all<Drama>('dramas')) {
      if (d.ratings?.[key] === undefined) continue
      const { [key]: _gone, ...ratings } = d.ratings
      tx.put('dramas', { ...d, ratings, updatedAt: t })
    }
    await saveSettingsIn(tx, { ratingCategories: cats })
  })
}

// ---------- Backup ----------
export interface Backup {
  app: 'k-love'
  version: 1
  exportedAt: string
  dramas: Drama[]
  songs: Song[]
  /** seit dem Musik-Modul; ältere Sicherungen haben keine */
  playlists?: Playlist[]
  /** Gelöschte Einträge; ältere Sicherungen haben keine */
  deleted?: Tombstone[]
  settings: Settings
  /** Oberflächen-Einstellungen (Lautstärken, Sortierung …); ältere Sicherungen haben keine */
  ui?: Record<string, string>
}

export const UI_KEY = 'ui'

/** Macht aus dem Inhalt einer Datenbank (oder Datenbank-Sicherung) eine Sicherung im bekannten Format */
export function dumpToBackup(dump: { dramas: object[]; songs: object[]; playlists: object[]; kv: { key: string; value: unknown }[] }): Backup {
  const kv = new Map(dump.kv.map((r) => [r.key, r.value]))
  const settings = mergeSettings(kv.get(SETTINGS_KEY))
  const hangul = (kv.get(HANGUL_KEY) as HangulProgress | undefined) ?? settings.hangul
  const ui = kv.get(UI_KEY) as Record<string, string> | undefined
  return {
    app: 'k-love',
    version: 1,
    exportedAt: now(),
    dramas: dump.dramas as Drama[],
    songs: dump.songs as Song[],
    playlists: dump.playlists as Playlist[],
    deleted: (kv.get(TOMB_KEY) as Tombstone[] | undefined) ?? [],
    settings: hangul ? { ...settings, hangul } : settings,
    ...(ui ? { ui } : {}),
  }
}

export async function exportBackup(): Promise<Backup> {
  const s = getStore()
  const [dramas, songs, playlists, kv] = await Promise.all([s.all<Drama>('dramas'), s.all<Song>('songs'), s.all<Playlist>('playlists'), s.all<KV>('kv')])
  return dumpToBackup({ dramas, songs, playlists, kv })
}

/** Prüft eine eingelesene Datei und liefert die typisierte Sicherung oder wirft einen verständlichen Fehler. */
export function validateBackup(raw: unknown): Backup {
  const b = raw as Partial<Backup> | null
  if (!b || typeof b !== 'object' || b.app !== 'k-love') throw new Error('Das ist keine K-Love-Sicherung.')
  if (b.version !== 1) throw new Error(`Unbekannte Sicherungsversion (${String(b.version)}). Bitte K-Love aktualisieren.`)
  if (!Array.isArray(b.dramas)) throw new Error('Die Sicherung enthält keine Dramenliste.')
  if (b.dramas.some((d) => !d || typeof d.id !== 'string' || typeof d.title !== 'string')) throw new Error('Die Sicherung enthält beschädigte Einträge.')
  if (b.songs !== undefined && (!Array.isArray(b.songs) || b.songs.some((s) => !s || typeof s.id !== 'string')))
    throw new Error('Die Songliste in der Sicherung ist beschädigt.')
  if (b.playlists !== undefined && (!Array.isArray(b.playlists) || b.playlists.some((p) => !p || typeof p.id !== 'string' || !Array.isArray(p.songIds))))
    throw new Error('Die Playlists in der Sicherung sind beschädigt.')
  const deleted = Array.isArray(b.deleted) ? b.deleted.filter((t) => t && typeof t.id === 'string' && typeof t.at === 'string') : []
  const ui = b.ui && typeof b.ui === 'object' && !Array.isArray(b.ui) ? b.ui : undefined
  return { ...b, songs: b.songs ?? [], playlists: b.playlists ?? [], deleted, ui } as Backup
}

export interface RestoreResult {
  added: number
  updated: number
  skipped: number
  /** Einträge, die hier oder in der Sicherung gelöscht wurden */
  removed: number
  songsAdded: number
  songsUpdated: number
  /** Songs, die es hier unter anderer ID schon gab (gleiches Drama, gleicher Link) */
  songsSame: number
  playlistsAdded: number
}

/** Erkennungsmerkmal eines Songs unabhängig von seiner ID */
const songKey = (s: Song) => `${s.dramaId}|${(s.url ?? '').trim() || (s.title ?? '').trim().toLowerCase()}`

const UNDO_KEY = 'undoSnapshot'

/** Felder aus früheren Versionen, die es nicht mehr gibt (Profildatei, Erinnerungen) */
const OBSOLETE_SETTINGS = ['lastBackupAt', 'lastAutoBackupHash', 'backupReminderSnoozedUntil'] as const
function withoutObsolete<T extends object>(s: T): T {
  const out = { ...s } as Record<string, unknown>
  for (const k of OBSOLETE_SETTINGS) delete out[k]
  return out as T
}

/** Ersetzt alles durch eine Sicherung (innerhalb einer Transaktion) */
function replaceAll(tx: Tx, b: Backup) {
  for (const t of ['dramas', 'songs', 'playlists'] as const) tx.clear(t)
  b.dramas.forEach((d) => tx.put('dramas', d))
  b.songs.forEach((s) => tx.put('songs', s))
  ;(b.playlists ?? []).forEach((p) => tx.put('playlists', p))
  tx.kvPut(TOMB_KEY, b.deleted ?? [])
  if (b.settings) {
    const { hangul, ...settings } = b.settings
    tx.kvPut(SETTINGS_KEY, withoutObsolete(settings))
    if (hangul) tx.kvPut(HANGUL_KEY, hangul)
    else tx.del('kv', HANGUL_KEY)
  }
  if (b.ui) tx.kvPut(UI_KEY, b.ui)
}

/**
 * Stellt eine Sicherung wieder her. Vorher wird der aktuelle Stand als Rückgängig-Kopie gespeichert.
 * - replace: aktuelle Dramen/Songs/Einstellungen werden durch die Sicherung ersetzt
 * - merge: Neuere Fassung gewinnt (Dramen, Songs, Playlists). Was auf einer Seite gelöscht wurde,
 *   nachdem die andere es zuletzt geändert hat, bleibt gelöscht.
 */
export async function restoreBackup(raw: Backup, mode: 'replace' | 'merge'): Promise<RestoreResult> {
  const b = validateBackup(raw)
  const res: RestoreResult = { added: 0, updated: 0, skipped: 0, removed: 0, songsAdded: 0, songsUpdated: 0, songsSame: 0, playlistsAdded: 0 }
  /** ID in der Sicherung → ID des gleichen, schon vorhandenen Songs */
  const sameSong = new Map<string, string>()
  const playlists = b.playlists ?? []
  await transact(async (tx) => {
    const snapshot = await exportBackup()
    tx.kvPut(UNDO_KEY, snapshot)
    if (mode === 'replace') {
      replaceAll(tx, { ...b, deleted: mergeTombstones(b.deleted ?? []) })
      res.playlistsAdded = playlists.length
      res.added = b.dramas.length
      res.songsAdded = b.songs.length
      return
    }

    const localTomb = new Map((snapshot.deleted ?? []).map((t) => [`${t.kind}:${t.id}`, t.at]))
    const remoteTomb = new Map((b.deleted ?? []).map((t) => [`${t.kind}:${t.id}`, t.at]))
    /** hier gelöscht, nachdem die Sicherung den Eintrag zuletzt geändert hat */
    const deletedHere = (kind: Tombstone['kind'], id: string, changedAt?: string) => {
      const at = localTomb.get(`${kind}:${id}`)
      return at !== undefined && at >= (changedAt ?? '')
    }

    // Dramen
    const local = new Map(snapshot.dramas.map((d) => [d.id, d]))
    for (const d of b.dramas) {
      if (deletedHere('drama', d.id, d.updatedAt)) {
        res.skipped++
        continue
      }
      const cur = local.get(d.id)
      if (!cur) {
        tx.put('dramas', d)
        res.added++
      } else if ((d.updatedAt ?? '') > (cur.updatedAt ?? '')) {
        tx.put('dramas', d)
        res.updated++
      } else res.skipped++
    }
    // In der Sicherung gelöscht, hier seitdem nicht mehr geändert → hier auch löschen
    const goneDramaIds = new Set(
      snapshot.dramas
        .filter((d) => {
          const at = remoteTomb.get(`drama:${d.id}`)
          return at !== undefined && (d.updatedAt ?? '') < at
        })
        .map((d) => d.id),
    )
    goneDramaIds.forEach((id) => tx.del('dramas', id))
    res.removed += goneDramaIds.size

    // Songs. Derselbe Song (gleiches Drama, gleicher Link) kann auf zwei Rechnern unter verschiedenen IDs
    // entstanden sein (z. B. automatische OST-Suche) – er wird nicht doppelt übernommen; Playlists zeigen auf den vorhandenen.
    const localSongs = new Map(snapshot.songs.map((s) => [s.id, s]))
    const byKey = new Map(snapshot.songs.map((s) => [songKey(s), s.id]))
    for (const s of b.songs) {
      if (deletedHere('song', s.id, s.updatedAt) || deletedHere('drama', s.dramaId) || goneDramaIds.has(s.dramaId)) continue
      const cur = localSongs.get(s.id)
      const twin = cur ? undefined : byKey.get(songKey(s))
      if (twin && twin !== s.id) {
        sameSong.set(s.id, twin)
        res.songsSame++
        continue
      }
      if (!cur) {
        byKey.set(songKey(s), s.id)
        tx.put('songs', s)
        res.songsAdded++
      } else if ((s.updatedAt ?? '') > (cur.updatedAt ?? '')) {
        tx.put('songs', s)
        res.songsUpdated++
      }
    }
    const goneSongIds = snapshot.songs
      .filter((s) => goneDramaIds.has(s.dramaId) || (remoteTomb.has(`song:${s.id}`) && (s.updatedAt ?? '') < remoteTomb.get(`song:${s.id}`)!))
      .map((s) => s.id)
    goneSongIds.forEach((id) => tx.del('songs', id))

    // Playlists: fehlende ergänzen, vorhandene nur, wenn die Sicherung neuer ist
    const localPl = new Map((snapshot.playlists ?? []).map((p) => [p.id, p]))
    for (const raw of playlists) {
      if (deletedHere('playlist', raw.id, raw.updatedAt)) continue
      const p = sameSong.size ? { ...raw, songIds: [...new Set(raw.songIds.map((id) => sameSong.get(id) ?? id))] } : raw
      const cur = localPl.get(p.id)
      if (!cur) res.playlistsAdded++
      if (!cur || (p.updatedAt ?? '') > (cur.updatedAt ?? '')) tx.put('playlists', p)
    }
    const gonePl = (snapshot.playlists ?? []).filter((p) => {
      const at = remoteTomb.get(`playlist:${p.id}`)
      return at !== undefined && (p.updatedAt ?? '') < at
    })
    gonePl.forEach((p) => tx.del('playlists', p.id))
    res.removed += gonePl.length
    await removeFromAllPlaylists(tx, goneSongIds)

    tx.kvPut(TOMB_KEY, mergeTombstones(snapshot.deleted ?? [], b.deleted ?? []))
  })
  return res
}

/** Lernfortschritt grob vergleichen: mehr Punkte, bei Gleichstand mehr Karten */
const progressScore = (h?: HangulProgress | null) => [h?.points ?? 0, Object.keys(h?.srs ?? {}).length, Object.keys(h?.items ?? {}).length]
const better = (a: number[], b: number[]) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i]
  return false
}

/**
 * Einmalige Übernahme des alten JSON-Profils: Dramen, Songs und Playlists werden zusammengeführt
 * (neuere Fassung gewinnt, Gelöschtes bleibt gelöscht). Einstellungen und Oberflächen-Werte, die hier
 * noch fehlen, werden ergänzt; der Lernstand wird übernommen, wenn er im Profil weiter ist.
 */
export async function importLegacyProfile(b: Backup): Promise<RestoreResult> {
  const r = await restoreBackup(b, 'merge')
  await transact(async (tx) => {
    const { hangul: theirs, ...theirSettings } = b.settings ?? {}
    const mine = await hangulOf((k) => tx.kvGet(k))
    if (theirs && better(progressScore(normalizeProgress(theirs)), progressScore(mine))) tx.kvPut(HANGUL_KEY, theirs)
    const cur = (await tx.kvGet<Partial<Settings>>(SETTINGS_KEY)) ?? {}
    const { hangul: _h, ...curSettings } = cur
    tx.kvPut(SETTINGS_KEY, withoutObsolete({ ...theirSettings, ...curSettings }))
    if (b.ui) tx.kvPut(UI_KEY, { ...b.ui, ...((await tx.kvGet<Record<string, string>>(UI_KEY)) ?? {}) })
  })
  return r
}

export const useUndoSnapshot = () => useDbQuery(async () => (await kvGet<Backup>(UNDO_KEY)) ?? null, [], [`kv:${UNDO_KEY}`])

/** Macht die letzte Wiederherstellung rückgängig. */
export async function undoRestore() {
  await transact(async (tx) => {
    const snap = await tx.kvGet<Backup>(UNDO_KEY)
    if (!snap) throw new Error('Nichts zum Rückgängigmachen vorhanden.')
    replaceAll(tx, validateBackup(snap))
    tx.del('kv', UNDO_KEY)
  })
}

export const discardUndoSnapshot = () => kvDelete(UNDO_KEY)

export async function bulkAddDramas(list: Drama[]) {
  await transact(async (tx) => list.forEach((d) => tx.put('dramas', d)))
}

export async function allDramas() {
  return getStore().all<Drama>('dramas')
}
export async function allSongs() {
  return getStore().all<Song>('songs')
}
