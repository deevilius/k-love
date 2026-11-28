export {}

export interface BackupConfig {
  dir: string
  enabled: boolean
}
export interface BackupFile {
  name: string
  /** profile = aktuelles Profil, previous = Stand davor, pre-restore = vor der letzten Wiederherstellung,
   *  pre-drop = vor dem Löschen vieler Dramen, daily = Tageskopie im Unterordner Verlauf */
  kind: 'profile' | 'previous' | 'pre-restore' | 'pre-drop' | 'pre-migration' | 'daily' | 'broken'
  date: string
  size: number
  /** Anzahl Dramen in der Datei, -1 = nicht lesbar */
  dramas: number
}

export type DbTable = 'dramas' | 'songs' | 'playlists' | 'kv'
export type DbOp = { op: 'put'; table: DbTable; value: object } | { op: 'del'; table: DbTable; id: string } | { op: 'clear'; table: DbTable }
export interface DbDump {
  dramas: object[]
  songs: object[]
  playlists: object[]
  kv: { key: string; value: unknown }[]
}
export type DbCounts = Record<DbTable, number>
export interface DbSnapshotInfo {
  name: string
  dir: string
  at: string
  reason: string
  counts: DbCounts
}
export interface DbSnapshotFile {
  name: string
  dir: string
  date: string
  size: number
}
export interface DbStatus {
  /** Umzug aus IndexedDB erledigt */
  migrated: boolean
  empty: boolean
  counts: DbCounts
  /** Beim Start repariert: kaputte Datei beiseitegelegt, ggf. Sicherung eingespielt */
  recovered: { reason: string; keptAs: string | null; from: string | null; at: string | null; counts: DbCounts | null } | null
  lastCheck: { at: string; full: boolean; result: string } | null
  lastSnapshot: DbSnapshotInfo | null
  snapshotError: string | null
}

export interface YoutubeHit {
  kind: 'playlist' | 'video'
  id: string
  title: string
}

export interface YoutubeItem {
  id: string
  title: string
  channel: string
}

export interface UpdateNote {
  version: string
  /** reiner Text, Aufzählungen beginnen mit „• “ */
  text: string
}
export interface UpdateState {
  status: 'idle' | 'available' | 'downloading' | 'ready' | 'error'
  version?: string
  currentVersion?: string
  releaseDate?: string
  /** alle Versionen seit der installierten, neueste zuerst */
  notes?: UpdateNote[]
  /** true, wenn ältere Versionen fehlen könnten (GitHub nicht erreichbar oder sehr viele Releases) */
  notesIncomplete?: boolean
  percent?: number
  message?: string
}

declare global {
  interface Window {
    /** Nur in der Desktop-App (Electron) vorhanden */
    klove?: {
      getVersion(): Promise<string>
      checkForUpdates(): Promise<{ status: 'dev' | 'current' | 'available' | 'error'; version?: string; message?: string }>
      diagnostics(): Promise<{ version: string; os: string; hasProfile: boolean; youtubeIssue?: string | null }>
      adblock: {
        get(): Promise<boolean>
        set(enabled: boolean): Promise<boolean>
      }
      youtube: {
        /** Erste passende OST-Playlist zum Drama-Titel, sonst ein OST-Video */
        findOst(title: string): Promise<YoutubeHit | null>
        /** Die ersten (max. 25) Videos einer Playlist */
        playlistItems(listId: string): Promise<YoutubeItem[]>
      }
      update: {
        getState(): Promise<UpdateState>
        download(): Promise<void>
        install(): Promise<void>
        onState(cb: (state: UpdateState) => void): () => void
      }
      db: {
        all(table: DbTable): Promise<unknown[]>
        get(table: DbTable, id: string): Promise<unknown>
        songsByDrama(dramaId: string): Promise<unknown[]>
        apply(ops: DbOp[]): Promise<void>
        status(): Promise<DbStatus>
        importLegacy(payload: DbDump): Promise<DbDump>
        abortImport(): Promise<string | null>
        exportAll(): Promise<DbDump>
        snapshots(): Promise<DbSnapshotFile[]>
        readSnapshot(name: string): Promise<DbDump>
        snapshotNow(reason?: string): Promise<DbSnapshotInfo>
        integrity(): Promise<{ at: string; full: boolean; result: string }>
        onChange(cb: (topics: string[]) => void): () => void
      }
      backup: {
        config(): Promise<BackupConfig>
        setEnabled(enabled: boolean): Promise<BackupConfig>
        chooseDir(): Promise<BackupConfig>
        openDir(): Promise<string>
        list(): Promise<BackupFile[]>
        read(name: string): Promise<string>
        write(json: string, kind: 'profile' | 'pre-restore' | 'pre-migration', force?: boolean): Promise<{ name: string; dir: string; skipped: boolean }>
        onRequest(cb: () => Promise<void>): () => void
      }
    }
  }
}
