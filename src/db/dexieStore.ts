/** IndexedDB (Dexie) als Speicher – Rückfall, falls der Umzug in die lokale Datenbank nicht bestätigt werden konnte */
import { db } from './db'
import { emitter, topicsOf, type Store } from './store'
import type { DbTable } from '../electron'
import type { Song } from '../types'

const tableOf = (t: DbTable) => db[t] as unknown as import('dexie').Table<object, string>

export function dexieStore(): Store {
  const ev = emitter()
  return {
    kind: 'indexeddb',
    all: (t) => tableOf(t).toArray() as unknown as Promise<never[]>,
    get: (t, id) => tableOf(t).get(id) as unknown as Promise<never>,
    songsByDrama: (id) => db.songs.where('dramaId').equals(id).sortBy('order') as Promise<Song[]>,
    async apply(ops) {
      if (!ops.length) return
      await db.transaction('rw', db.dramas, db.songs, db.playlists, db.kv, async () => {
        for (const o of ops) {
          if (o.op === 'put') await tableOf(o.table).put(o.value)
          else if (o.op === 'del') await tableOf(o.table).delete(o.id)
          else await tableOf(o.table).clear()
        }
      })
      ev.emit(topicsOf(ops))
    },
    onChange: ev.on,
  }
}
