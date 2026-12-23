export {}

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
  /** Ordner, in den neue Sicherungen geschrieben werden */
  snapshotDir: string
}
export interface DbFolder {
  dir: string
  snapshotDir: string
  isDefault: boolean
}
/** Von außen geladene Sicherung: K-Love-Datenbank oder alte JSON-Sicherung (nur lesen) */
export type ExternalBackup = { name: string; kind: 'db'; dump: DbDump } | { name: string; kind: 'json'; text: string }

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

/** Stand der lokalen KI (Download und Eignung des PCs) */
export interface KiStand {
  status: 'fehlt' | 'laedt' | 'fehler' | 'bereit'
  /** Bytes, auch von unterbrochenen Downloads */
  geladen: number
  gesamt: number
  /** Arbeitsspeicher: gut (ab 16 GB), knapp (ab 8 GB), schwach (weniger) */
  eignung: 'gut' | 'knapp' | 'schwach'
  meldung?: string
}
export interface KiAnfrage {
  system: string
  /** Bisheriges Gespräch; Antworten der KI als JSON wie geliefert */
  verlauf?: { wer: 'nutzer' | 'ki'; text: string }[]
}
export interface KiSatz {
  ko: string
  de: string
}
export interface KiAntwort extends KiSatz {
  vorschlaege: KiSatz[]
}

declare global {
  interface Window {
    /** Nur in der Desktop-App (Electron) vorhanden */
    klove?: {
      getVersion(): Promise<string>
      checkForUpdates(): Promise<{ status: 'dev' | 'current' | 'available' | 'error'; version?: string; message?: string }>
      diagnostics(): Promise<{ version: string; os: string; hasData: boolean; youtubeIssue?: string | null }>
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
      ki: {
        status(): Promise<KiStand>
        /** Startet oder setzt fort; der Fortschritt kommt über onStand */
        herunterladen(): Promise<void>
        anhalten(): Promise<void>
        loeschen(): Promise<void>
        /** Modell in den Speicher laden */
        starten(): Promise<{ gpu: boolean }>
        /** Anweisung und Verlauf vorab rechnen, damit die nächste Antwort schneller kommt */
        vorbereiten(anfrage: KiAnfrage): Promise<void>
        antworten(anfrage: KiAnfrage & { text: string; seed?: number }): Promise<KiAntwort>
        abbrechen(): Promise<void>
        /** WAV-Datei */
        sprechen(text: string, stimme: 'w' | 'm'): Promise<Uint8Array<ArrayBuffer>>
        /** Dauer einer kurzen Antwort auf diesem PC */
        tempo(): Promise<{ ms: number; gpu: boolean }>
        onStand(cb: (stand: KiStand) => void): () => void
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
        getFlag(key: string): Promise<unknown>
        setFlag(key: string, value?: unknown): Promise<void>
        /** Altes JSON-Profil, nur lesen (einmalige Übernahme) */
        legacyProfile(): Promise<{ name: string; text: string } | null>
        folder(): Promise<DbFolder>
        chooseFolder(): Promise<DbFolder>
        openFolder(): Promise<string>
        exportTo(): Promise<{ file: string; counts: DbCounts } | null>
        openExternal(): Promise<ExternalBackup | null>
        onChange(cb: (topics: string[]) => void): () => void
      }
    }
  }
}
