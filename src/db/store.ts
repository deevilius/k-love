/**
 * Speicher-Schnittstelle der Repository-Schicht.
 * - SqliteStore: die lokale Datenbank im Hauptprozess (Normalfall in der Desktop-App)
 * - DexieStore: IndexedDB – nur als Rückfall, falls der Umzug nicht bestätigt werden konnte
 * Alle Schreibvorgänge laufen als Liste von Operationen, die der Speicher in EINEM Schritt ausführt.
 */
import type { DbOp, DbTable } from '../electron'
import type { Song } from '../types'

export type { DbOp, DbTable }

export interface Store {
  kind: 'sqlite' | 'indexeddb'
  all<T>(table: DbTable): Promise<T[]>
  get<T>(table: DbTable, id: string): Promise<T | undefined>
  songsByDrama(dramaId: string): Promise<Song[]>
  /** alles oder nichts */
  apply(ops: DbOp[]): Promise<void>
  /** Meldet geänderte Themen: 'dramas', 'songs', 'playlists', 'kv' (alle Schlüssel) oder 'kv:<schlüssel>' */
  onChange(cb: (topics: string[]) => void): () => void
}

export const keyOf = (table: DbTable, v: object) => (table === 'kv' ? (v as { key: string }).key : (v as { id: string }).id)

/** Themen, die eine Liste von Operationen berührt (gleiche Regeln wie im Hauptprozess) */
export function topicsOf(ops: DbOp[]): string[] {
  const t = new Set<string>()
  for (const o of ops) t.add(o.table === 'kv' && o.op !== 'clear' ? `kv:${o.op === 'put' ? keyOf('kv', o.value) : o.id}` : o.table)
  return [...t]
}

/** 'kv' passt auf 'kv:settings' und umgekehrt; 'kv:a' passt nicht auf 'kv:b' */
export const topicMatch = (a: string, b: string) => a === b || a.startsWith(`${b}:`) || b.startsWith(`${a}:`)

/** Kleiner Verteiler für Änderungsmeldungen */
export function emitter() {
  const subs = new Set<(topics: string[]) => void>()
  return {
    emit: (topics: string[]) => subs.forEach((s) => s(topics)),
    on: (cb: (topics: string[]) => void) => (subs.add(cb), () => void subs.delete(cb)),
  }
}

/** Die lokale Datenbank im Hauptprozess */
export function sqliteStore(api: NonNullable<Window['klove']>['db']): Store {
  return {
    kind: 'sqlite',
    all: (t) => api.all(t) as Promise<never[]>,
    get: async (t, id) => ((await api.get(t, id)) ?? undefined) as never,
    songsByDrama: (id) => api.songsByDrama(id) as Promise<Song[]>,
    apply: (ops) => api.apply(ops),
    onChange: (cb) => api.onChange(cb),
  }
}

// ---------- aktueller Speicher ----------
let current: Store | null = null
const relay = emitter()
let unhook: (() => void) | null = null

export function setStore(s: Store) {
  unhook?.()
  current = s
  unhook = s.onChange(relay.emit)
  relay.emit(['dramas', 'songs', 'playlists', 'kv'])
}

export function getStore(): Store {
  if (!current) throw new Error('Der Datenspeicher ist noch nicht bereit.')
  return current
}

export const hasStore = () => current !== null

/** Änderungsmeldungen des jeweils aktuellen Speichers */
export const onStoreChange = (cb: (topics: string[]) => void) => relay.on(cb)
