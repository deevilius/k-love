/**
 * Nur für Tests: die echte lokale Datenbank (electron/db.cjs) im selben Prozess, mit derselben
 * Schnittstelle wie window.klove.db in der Desktop-App. Daten werden wie bei IPC kopiert (structuredClone).
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { emitter } from './store'
import type { DbDump, DbOp, DbTable } from '../electron'

const require = createRequire(import.meta.url)
const { openStore } = require('../../electron/db.cjs')

export function createTestBridge(dir = fs.mkdtempSync(path.join(os.tmpdir(), 'klove-repo-'))) {
  /** Was das alte JSON-Profil enthalten soll (null = keins vorhanden) */
  let legacy: { name: string; text: string } | null = null
  const store = openStore(dir, { snapshotDirs: () => [path.join(dir, 'Sicherungen')] })
  const ev = emitter()
  const copy = <T>(v: T): T => structuredClone(v)
  const api = {
    all: async (t: DbTable) => copy(store.all(t)),
    get: async (t: DbTable, id: string) => copy(store.get(t, id)),
    songsByDrama: async (id: string) => copy(store.songsByDrama(id)),
    apply: async (ops: DbOp[]) => {
      const topics = store.apply(copy(ops))
      if (topics.length) ev.emit(topics)
    },
    status: async () => ({ ...store.status(), snapshotError: null }),
    importLegacy: async (p: DbDump) => copy(store.importLegacy(copy(p))),
    abortImport: async () => store.abortImport(),
    exportAll: async () => copy(store.exportAll()),
    snapshots: async () => store.snapshots(),
    readSnapshot: async (name: string) => copy(store.readSnapshot(name)),
    snapshotNow: async (reason?: string) => store.snapshot(reason ?? 'manuell'),
    integrity: async () => store.integrity(true),
    getFlag: async (key: string) => store.getMeta(key) ?? null,
    setFlag: async (key: string, value?: unknown) => store.setMeta(key, value ?? true),
    legacyProfile: async () => legacy,
    onChange: ev.on,
  }
  return {
    dir,
    store,
    api: api as unknown as NonNullable<Window['klove']>['db'],
    setLegacyProfile(v: { name: string; text: string } | null) {
      legacy = v
    },
    dispose() {
      try {
        store.close()
      } catch {
        /* schon zu */
      }
      fs.rmSync(dir, { recursive: true, force: true })
    },
  }
}
