// Lokale Datenbank (SQLite über das eingebaute node:sqlite) – ohne Electron-Abhängigkeiten, damit testbar.
//
// Grundsätze:
// - Jede Änderung läuft als EINE Transaktion (alles oder nichts), mit WAL + synchronous=FULL gegen Stromausfall.
// - Der Renderer bekommt kein freies SQL, nur benannte Operationen auf bekannten Tabellen.
// - Sicherungen sind vollständige, geprüfte Datenbankkopien (VACUUM INTO). Alte Kopien werden erst gelöscht,
//   wenn die neue nachweislich lesbar ist.
// - Eine beschädigte Datei wird nie gelöscht, sondern beiseitegelegt; dann wird die neueste geprüfte Kopie eingespielt.
const path = require('node:path')
const fs = require('node:fs')
const { DatabaseSync } = require('node:sqlite')

/** Tabelle → Name des Schlüsselfelds im gespeicherten Objekt */
const TABLES = { dramas: 'id', songs: 'id', playlists: 'id', kv: 'key' }
const TABLE_NAMES = Object.keys(TABLES)
const DB_FILE = 'k-love.sqlite'
/** Liegt neben der Datenbank: „Der Umzug aus IndexedDB ist erledigt“ – auch wenn die Datenbank später ersetzt wird */
const MARKER = 'k-love.umgezogen'
const SNAP_RE = /^k-love-(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-(\d{2})(?:-(\d+))?\.sqlite$/

const pad = (n) => String(n).padStart(2, '0')
const stamp = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`

// ---------- Schema ----------
// Jede Migration läuft in einer eigenen Transaktion; bei bestehenden Daten entsteht vorher eine Sicherung.
const MIGRATIONS = [
  // 1: Grundschema. Die Objekte werden unverändert als JSON gespeichert, Indexspalten werden daraus berechnet.
  `CREATE TABLE dramas (
     id TEXT PRIMARY KEY,
     data TEXT NOT NULL CHECK (json_valid(data))
   ) STRICT;
   CREATE TABLE songs (
     id TEXT PRIMARY KEY,
     data TEXT NOT NULL CHECK (json_valid(data)),
     drama_id TEXT GENERATED ALWAYS AS (json_extract(data, '$.dramaId')) VIRTUAL,
     ord REAL GENERATED ALWAYS AS (json_extract(data, '$.order')) VIRTUAL
   ) STRICT;
   CREATE INDEX songs_by_drama ON songs (drama_id, ord);
   CREATE TABLE playlists (
     id TEXT PRIMARY KEY,
     data TEXT NOT NULL CHECK (json_valid(data))
   ) STRICT;
   CREATE TABLE kv (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL CHECK (json_valid(value))
   ) STRICT;
   CREATE TABLE meta (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL
   ) STRICT;`,
]

function openRaw(file, readOnly = false) {
  const db = new DatabaseSync(file, { readOnly })
  try {
    db.exec('PRAGMA busy_timeout = 5000')
    if (!readOnly) {
      db.exec('PRAGMA journal_mode = WAL')
      db.exec('PRAGMA synchronous = FULL')
      db.exec('PRAGMA foreign_keys = ON')
    }
    return db
  } catch (e) {
    // Windows sperrt offene Dateien – bei einer kaputten Datei die Verbindung sofort wieder schließen
    closeQuiet(db)
    throw e
  }
}

const closeQuiet = (db) => {
  try {
    db?.close()
  } catch {
    /* egal */
  }
}
const unlinkQuiet = (file) => {
  try {
    fs.unlinkSync(file)
  } catch {
    /* gibt es nicht */
  }
}

/** 'ok' oder eine Fehlerbeschreibung */
function check(db, full = false) {
  try {
    const rows = db.prepare(full ? 'PRAGMA integrity_check' : 'PRAGMA quick_check').all()
    const msg = rows.map((r) => Object.values(r)[0]).join('; ')
    return msg === 'ok' ? 'ok' : msg || 'unbekannter Fehler'
  } catch (e) {
    return String(e?.message ?? e)
  }
}

const userVersion = (db) => db.prepare('PRAGMA user_version').get().user_version

function counts(db) {
  const out = {}
  for (const t of TABLE_NAMES) out[t] = db.prepare(`SELECT count(*) AS n FROM ${t}`).get().n
  return out
}

/** Öffnet eine Kopie nur lesend und prüft sie vollständig. Liefert die Zeilenzahlen oder null. */
function verifyFile(file) {
  let db
  try {
    db = openRaw(file, true)
    if (check(db, true) !== 'ok') return null
    if (userVersion(db) < 1) return null
    return counts(db)
  } catch {
    return null
  } finally {
    closeQuiet(db)
  }
}

function fsyncFile(file) {
  const fd = fs.openSync(file, 'r+')
  try {
    fs.fsyncSync(fd)
  } finally {
    fs.closeSync(fd)
  }
}

const selectAll = (t) => (t === 'kv' ? 'SELECT key, value FROM kv' : `SELECT data FROM ${t}`)
const parse = (s) => JSON.parse(s)
const rowOut = (t, r) => (t === 'kv' ? { key: r.key, value: parse(r.value) } : parse(r.data))

/** Vorbereitete Anweisungen für eine geöffnete Verbindung */
function bind(db) {
  const per = (fn) => Object.fromEntries(TABLE_NAMES.map((t) => [t, db.prepare(fn(t))]))
  return {
    all: per(selectAll),
    get: per((t) => (t === 'kv' ? 'SELECT key, value FROM kv WHERE key = ?' : `SELECT data FROM ${t} WHERE id = ?`)),
    put: per((t) => (t === 'kv' ? 'INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)' : `INSERT OR REPLACE INTO ${t} (id, data) VALUES (?, ?)`)),
    del: per((t) => `DELETE FROM ${t} WHERE ${t === 'kv' ? 'key' : 'id'} = ?`),
    clear: per((t) => `DELETE FROM ${t}`),
    songsByDrama: db.prepare('SELECT data FROM songs WHERE drama_id = ? ORDER BY ord, id'),
    metaGet: db.prepare('SELECT value FROM meta WHERE key = ?'),
    metaSet: db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)'),
  }
}

// ---------- Sicherungen ----------

function listSnapshots(dir) {
  let names = []
  try {
    names = fs.readdirSync(dir).filter((n) => SNAP_RE.test(n))
  } catch {
    return []
  }
  return names
    .map((name) => {
      const m = name.match(SNAP_RE)
      const date = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])
      const st = fs.statSync(path.join(dir, name))
      return { name, date: date.toISOString(), size: st.size, n: +(m[7] ?? 1) }
    })
    .sort((a, b) => (a.date === b.date ? b.n - a.n : a.date < b.date ? 1 : -1))
    .map(({ n: _n, ...s }) => s)
}

/**
 * Welche Sicherungen bleiben: die letzten 10, dazu die jeweils neueste
 * der letzten 7 Tage, 4 Wochen und 12 Monate. `list` ist neueste zuerst sortiert.
 */
function snapshotsToKeep(list, now = new Date()) {
  const keep = new Set(list.slice(0, 10).map((s) => s.name))
  const day = 86400000
  const week = (d) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000 + 3 * day) / (7 * day))
  const buckets = [
    { n: 7, key: (d) => d.toDateString() },
    { n: 4, key: (d) => week(d) },
    { n: 12, key: (d) => `${d.getFullYear()}-${d.getMonth()}` },
  ]
  for (const b of buckets) {
    const seen = new Set()
    for (const s of list) {
      const d = new Date(s.date)
      if (d > now) continue
      const k = b.key(d)
      if (seen.has(k)) continue
      if (seen.size >= b.n) break
      seen.add(k)
      keep.add(s.name)
    }
  }
  return keep
}

/**
 * Inhalt einer Datenbankdatei (Sicherung oder Datei von einem anderen Rechner) lesen.
 * Die Datei wird vorher vollständig geprüft und nur lesend geöffnet.
 */
function dumpFile(file) {
  if (!verifyFile(file)) throw new Error('Die Datei ist keine lesbare K-Love-Datenbank.')
  const snapDb = openRaw(file, true)
  try {
    if (userVersion(snapDb) > MIGRATIONS.length) throw new Error('Die Sicherung stammt aus einer neueren K-Love-Version. Bitte K-Love aktualisieren.')
    const read = (t) => snapDb.prepare(selectAll(t)).all().map((r) => rowOut(t, r))
    return { dramas: read('dramas'), songs: read('songs'), playlists: read('playlists'), kv: read('kv') }
  } finally {
    closeQuiet(snapDb)
  }
}

/** Neueste vollständig lesbare Sicherung aus mehreren Ordnern */
function newestGoodSnapshot(dirs) {
  const all = dirs.flatMap((dir) => listSnapshots(dir).map((s) => ({ ...s, dir })))
  all.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  for (const s of all) {
    const file = path.join(s.dir, s.name)
    const c = verifyFile(file)
    if (c) return { ...s, file, counts: c }
  }
  return null
}

// ---------- Datenbank ----------

/**
 * @param {string} dir Ordner der Datenbank (userData)
 * @param {{ snapshotDirs?: () => string[], mirrorDir?: string | null }} opts
 *   snapshotDirs()[0] = Ziel neuer Sicherungen; alle werden bei einer Reparatur durchsucht.
 *   mirrorDir: Notfall-Kopie der neuesten Sicherungen bei den App-Daten – so findet die Reparatur sie auch,
 *   wenn der gewählte Sicherungsordner unbekannt (Einstellung in der kaputten Datenbank) oder nicht erreichbar ist.
 */
function openStore(dir, opts = {}) {
  const mirrorDir = opts.mirrorDir === undefined ? path.join(dir, 'Sicherungen') : opts.mirrorDir
  const snapshotDirs = () => {
    const list = [...(opts.snapshotDirs ? opts.snapshotDirs() : []), ...(mirrorDir ? [mirrorDir] : [])]
    return [...new Set(list.map((d) => path.resolve(d)))]
  }
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, DB_FILE)
  const marker = path.join(dir, MARKER)
  /** Was beim Öffnen repariert wurde (für den Hinweis in der Oberfläche) */
  let recovered = null
  /** @type {import('node:sqlite').DatabaseSync} */
  let db
  /** @type {ReturnType<typeof bind> | null} */
  let stmts = null

  /** Datei samt WAL beiseitelegen (nie löschen). Liefert den neuen Namen. */
  function quarantine(suffix) {
    const base = path.join(dir, `k-love.${suffix}-${stamp()}`)
    for (const ext of ['', '-wal', '-shm']) {
      if (fs.existsSync(file + ext)) fs.renameSync(file + ext, `${base}.sqlite${ext}`)
    }
    return `${path.basename(base)}.sqlite`
  }

  function tryOpen() {
    const d = openRaw(file)
    const res = check(d)
    if (res !== 'ok') {
      closeQuiet(d)
      throw new Error(`Datenbank beschädigt: ${res}`)
    }
    return d
  }

  function migrate() {
    const v = userVersion(db)
    if (v > MIGRATIONS.length) throw new Error(`Die Datenbank stammt aus einer neueren K-Love-Version (Schema ${v}). Bitte K-Love aktualisieren.`)
    if (v === MIGRATIONS.length) return
    if (v > 0) snapshot('vor-migration')
    for (let i = v; i < MIGRATIONS.length; i++) {
      db.exec('BEGIN IMMEDIATE')
      try {
        db.exec(MIGRATIONS[i])
        db.exec(`PRAGMA user_version = ${i + 1}`)
        db.exec('COMMIT')
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    }
  }

  function openAndPrepare() {
    db = tryOpen()
    migrate()
    stmts = bind(db)
  }

  try {
    openAndPrepare()
  } catch (e) {
    if (/neueren K-Love-Version/.test(String(e?.message))) throw e
    // Reparatur: Datei beiseitelegen, neueste geprüfte Sicherung einspielen
    closeQuiet(db)
    const reason = String(e?.message ?? e)
    const keptAs = fs.existsSync(file) ? quarantine('defekt') : null
    const snap = newestGoodSnapshot(snapshotDirs())
    if (snap) {
      fs.copyFileSync(snap.file, file + '.tmp')
      fsyncFile(file + '.tmp')
      fs.renameSync(file + '.tmp', file)
    }
    recovered = { reason, keptAs, from: snap ? snap.name : null, at: snap ? snap.date : null, counts: snap ? snap.counts : null }
    openAndPrepare()
  }

  function assertTable(t) {
    if (typeof t !== 'string' || !Object.hasOwn(TABLES, t)) throw new Error(`Unbekannte Tabelle: ${t}`)
  }

  function all(table) {
    assertTable(table)
    return stmts.all[table].all().map((r) => rowOut(table, r))
  }
  function get(table, id) {
    assertTable(table)
    const r = stmts.get[table].get(String(id))
    return r ? rowOut(table, r) : undefined
  }
  const songsByDrama = (dramaId) => stmts.songsByDrama.all(String(dramaId)).map((r) => parse(r.data))

  /** Prüft und serialisiert eine Operation, bevor die Transaktion beginnt */
  function prepareOp(op) {
    if (!op || typeof op !== 'object') throw new Error('Ungültige Operation')
    assertTable(op.table)
    const keyField = TABLES[op.table]
    if (op.op === 'put') {
      const v = op.value
      if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Ungültiger Datensatz')
      const id = v[keyField]
      if (typeof id !== 'string' || !id) throw new Error(`Datensatz ohne ${keyField}`)
      const json = JSON.stringify(op.table === 'kv' ? (v.value ?? null) : v)
      return { op: 'put', table: op.table, id, json }
    }
    if (op.op === 'del') {
      if (typeof op.id !== 'string') throw new Error('Ungültige ID')
      return { op: 'del', table: op.table, id: op.id }
    }
    if (op.op === 'clear') return { op: 'clear', table: op.table }
    throw new Error(`Unbekannte Operation: ${op.op}`)
  }

  /**
   * Führt alle Operationen in EINER Transaktion aus (alles oder nichts).
   * Liefert die geänderten Themen ('dramas', 'kv:settings', …) für Änderungsmeldungen.
   */
  function apply(ops, meta) {
    if (!Array.isArray(ops)) throw new Error('Ungültige Operationen')
    const prepared = ops.map(prepareOp)
    const topics = new Set()
    db.exec('BEGIN IMMEDIATE')
    try {
      for (const p of prepared) {
        if (p.op === 'put') stmts.put[p.table].run(p.id, p.json)
        else if (p.op === 'del') stmts.del[p.table].run(p.id)
        else stmts.clear[p.table].run()
        topics.add(p.table === 'kv' && p.op !== 'clear' ? `kv:${p.id}` : p.table)
      }
      if (meta) for (const [k, v] of Object.entries(meta)) stmts.metaSet.run(k, JSON.stringify(v))
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
    return [...topics]
  }

  function getMeta(key) {
    const r = stmts.metaGet.get(key)
    return r ? parse(r.value) : undefined
  }
  const setMeta = (key, value) => void apply([], { [key]: value })

  const exportAll = () => ({ dramas: all('dramas'), songs: all('songs'), playlists: all('playlists'), kv: all('kv') })

  /** Zustand für den Start: umgezogen? leer? repariert? */
  function status() {
    const c = counts(db)
    const metaDone = !!getMeta('migration.idb')
    return {
      migrated: metaDone || fs.existsSync(marker),
      empty: c.dramas + c.songs + c.playlists + c.kv === 0,
      counts: c,
      recovered,
      lastCheck: getMeta('check.last') ?? null,
      lastSnapshot: getMeta('snapshot.last') ?? null,
    }
  }

  /**
   * Einmaliger Umzug aus IndexedDB: alles in EINER Transaktion, danach wird zurückgelesen.
   * Nur erlaubt, solange die Datenbank leer ist.
   */
  function importLegacy(payload) {
    const c = counts(db)
    if (c.dramas + c.songs + c.playlists + c.kv > 0) throw new Error('Die Datenbank ist nicht leer – Umzug abgebrochen.')
    const ops = []
    for (const t of TABLE_NAMES) for (const v of payload?.[t] ?? []) ops.push({ op: 'put', table: t, value: v })
    const expected = Object.fromEntries(TABLE_NAMES.map((t) => [t, new Set((payload?.[t] ?? []).map((v) => v[TABLES[t]])).size]))
    const info = { at: new Date().toISOString(), counts: expected }
    apply(ops, { 'migration.idb': info })
    const after = counts(db)
    for (const t of TABLE_NAMES) {
      if (after[t] !== expected[t]) throw new Error(`Umzug unvollständig (${t}: ${after[t]} statt ${expected[t]})`)
    }
    fs.writeFileSync(marker, JSON.stringify(info))
    return exportAll()
  }

  /** Umzug verwerfen: Datei beiseitelegen und leer neu anlegen – die alten Daten bleiben unangetastet */
  function abortImport() {
    closeQuiet(db)
    const keptAs = fs.existsSync(file) ? quarantine('fehlgeschlagen') : null
    unlinkQuiet(marker)
    openAndPrepare()
    return keptAs
  }

  /** Schreibt eine vollständige Kopie, prüft sie und benennt sie erst dann um. Liefert die Zeilenzahlen. */
  function writeVerifiedCopy(finalFile) {
    const tmp = `${finalFile}.tmp`
    unlinkQuiet(tmp)
    const expected = counts(db)
    db.prepare('VACUUM INTO ?').run(tmp)
    fsyncFile(tmp)
    const got = verifyFile(tmp)
    if (!got || TABLE_NAMES.some((t) => got[t] !== expected[t])) {
      unlinkQuiet(tmp)
      throw new Error('Sicherung konnte nicht bestätigt werden – ältere Sicherungen bleiben erhalten.')
    }
    fs.renameSync(tmp, finalFile)
    return got
  }

  /** Sicherung an einen frei gewählten Ort (z. B. USB-Stick, neuer Rechner) */
  function exportTo(file) {
    if (typeof file !== 'string' || !file.toLowerCase().endsWith('.sqlite')) throw new Error('Ungültiger Dateiname')
    return { file, counts: writeVerifiedCopy(file) }
  }

  /**
   * Vollständige, geprüfte Kopie der Datenbank.
   * Alte Kopien werden erst nach erfolgreicher Prüfung aufgeräumt.
   */
  function snapshot(reason = 'auto', now = new Date()) {
    const target = snapshotDirs()[0]
    fs.mkdirSync(target, { recursive: true })
    let name = `k-love-${stamp(now)}.sqlite`
    for (let i = 2; fs.existsSync(path.join(target, name)); i++) name = `k-love-${stamp(now)}-${i}.sqlite`
    const got = writeVerifiedCopy(path.join(target, name))
    const info = { name, dir: target, at: now.toISOString(), reason, counts: got }
    // Notfall-Kopie bei den App-Daten (nur die neuesten 3)
    if (mirrorDir && path.resolve(mirrorDir) !== path.resolve(target)) {
      try {
        fs.mkdirSync(mirrorDir, { recursive: true })
        fs.copyFileSync(path.join(target, name), path.join(mirrorDir, name + '.tmp'))
        fsyncFile(path.join(mirrorDir, name + '.tmp'))
        fs.renameSync(path.join(mirrorDir, name + '.tmp'), path.join(mirrorDir, name))
        for (const old of listSnapshots(mirrorDir).slice(3)) unlinkQuiet(path.join(mirrorDir, old.name))
      } catch (e) {
        console.error('Notfall-Kopie fehlgeschlagen', e)
      }
    }
    if (stmts) setMeta('snapshot.last', info)
    // Aufräumen – erst jetzt, da die neue Kopie bestätigt ist
    const list = listSnapshots(target)
    const keep = snapshotsToKeep(list, now)
    for (const s of list) if (!keep.has(s.name)) unlinkQuiet(path.join(target, s.name))
    return info
  }

  /** Inhalt einer Sicherung lesen (nur Dateien aus den Sicherungsordnern) */
  function readSnapshot(name) {
    if (typeof name !== 'string' || !SNAP_RE.test(name)) throw new Error('Ungültiger Dateiname')
    const found = snapshotDirs().find((d) => fs.existsSync(path.join(d, name)))
    if (!found) throw new Error('Sicherung nicht gefunden')
    return dumpFile(path.join(found, name))
  }

  /** Alle Sicherungen (neueste zuerst) mit Zeilenzahlen, ohne vollständige Prüfung */
  function snapshots() {
    const seen = new Set()
    return snapshotDirs()
      .filter((d) => (seen.has(d) ? false : (seen.add(d), true)))
      .flatMap((d) => listSnapshots(d).map((s) => ({ ...s, dir: d })))
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  }

  /** Vollständige Prüfung (wöchentlich); das Ergebnis wird vermerkt */
  function integrity(full = true) {
    const result = check(db, full)
    const info = { at: new Date().toISOString(), full, result }
    setMeta('check.last', info)
    return info
  }

  /** Vor dem Beenden: WAL in die Hauptdatei schreiben und schließen */
  function close() {
    try {
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    } finally {
      closeQuiet(db)
    }
  }

  return {
    file,
    all,
    get,
    songsByDrama,
    apply,
    exportAll,
    status,
    importLegacy,
    abortImport,
    snapshot,
    exportTo,
    snapshots,
    readSnapshot,
    integrity,
    getMeta,
    setMeta,
    counts: () => counts(db),
    close,
  }
}

module.exports = { openStore, dumpFile, listSnapshots, snapshotsToKeep, verifyFile, TABLES, DB_FILE, MARKER, SNAP_RE }
