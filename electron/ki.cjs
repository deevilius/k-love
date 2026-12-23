// Lokale KI für Gespräche auf Koreanisch: Download auf Wunsch, eigener Prozess (kiWorker.mjs), benannte Schnittstellen.
// Nichts verlässt den PC; ohne Klick auf „Laden“ wird nichts geladen und kein Prozess gestartet.
const path = require('node:path')
const os = require('node:os')
const { createKiDateien } = require('./kiDateien.cjs')
const { DATEIEN, MODELL, STIMME_ORDNER } = require('./kiModelle.cjs')

/** So lange ungenutzt, dann wird der Speicher wieder frei */
const LEERLAUF_MS = 5 * 60 * 1000
/** Danach gilt eine Anfrage als hängengeblieben */
const ZEITLIMIT_MS = 3 * 60 * 1000

/** Reicht der Arbeitsspeicher? Die KI braucht ohne Grafikkarte rund 6 GB. */
function eignung(bytes) {
  const gb = bytes / 1024 ** 3
  return gb < 7.5 ? 'schwach' : gb < 15 ? 'knapp' : 'gut'
}

/** Verständliche Meldung statt Fehlercodes */
function meldungFuer(e) {
  const m = String(e?.message ?? e)
  if (e?.code === 'ENOSPC') return 'Auf der Festplatte ist kein Platz mehr.'
  if (/ERR_(INTERNET|NETWORK|NAME|CONNECTION|ADDRESS|TIMED|PROXY)|fetch failed|terminated/.test(m)) return 'Keine Verbindung. Prüfe dein Internet und lade dann weiter.'
  return m
}

const text = (x, max, name) => {
  if (typeof x !== 'string' || !x.trim() || x.length > max) throw new Error(`Ungültige Eingabe: ${name}`)
  return x
}

/** Anfrage aus der Oberfläche prüfen und auf die bekannten Felder kürzen */
function pruefeGespraech(m, mitText) {
  if (!m || typeof m !== 'object') throw new Error('Ungültige Eingabe')
  const verlauf = m.verlauf ?? []
  if (!Array.isArray(verlauf) || verlauf.length > 40) throw new Error('Ungültige Eingabe: verlauf')
  const out = {
    system: text(m.system, 6000, 'system'),
    verlauf: verlauf.map((v) => {
      if (v?.wer !== 'nutzer' && v?.wer !== 'ki') throw new Error('Ungültige Eingabe: verlauf')
      return { wer: v.wer, text: text(v.text, 1500, 'verlauf') }
    }),
  }
  if (!mitText) return out
  return { ...out, text: text(m.text, 300, 'text'), seed: Number.isInteger(m.seed) && m.seed >= 0 ? m.seed % 2 ** 31 : 1 }
}

function setupKi({ ipcMain, dir, fetchFn, starteProzess, senden, dateien = DATEIEN, ram = os.totalmem(), leerlaufMs = LEERLAUF_MS, zeitlimitMs = ZEITLIMIT_MS, frei }) {
  const ablage = createKiDateien({ dir, dateien, fetchFn, frei })
  /** status: fehlt | laedt | fehler | bereit */
  let stand = { status: 'fehlt', geladen: 0, gesamt: ablage.gesamt, eignung: eignung(ram) }
  const setze = (patch) => {
    stand = { ...stand, ...patch }
    senden(stand)
  }

  // ---------- Download ----------
  let ladeStopp = null
  let ladeLauf = null

  async function status() {
    if (!ladeLauf) {
      const s = await ablage.status()
      // Während der Abfrage kann ein Download begonnen haben
      if (!ladeLauf) stand = { ...stand, geladen: s.geladen, status: s.vollstaendig ? 'bereit' : stand.status === 'fehler' ? 'fehler' : 'fehlt' }
    }
    return stand
  }

  function herunterladen() {
    ladeLauf ??= (async () => {
      ladeStopp = new AbortController()
      setze({ status: 'laedt', meldung: undefined })
      let zuletzt = 0
      try {
        await ablage.laden(ladeStopp.signal, (geladen) => {
          stand = { ...stand, geladen }
          if (Date.now() - zuletzt < 500) return
          zuletzt = Date.now()
          senden(stand)
        })
        setze({ status: 'bereit', geladen: ablage.gesamt })
      } catch (e) {
        const s = await ablage.status()
        setze(ladeStopp.signal.aborted ? { status: 'fehlt', geladen: s.geladen } : { status: 'fehler', geladen: s.geladen, meldung: meldungFuer(e) })
      } finally {
        ladeLauf = null
      }
    })()
    return ladeLauf
  }

  async function anhalten() {
    ladeStopp?.abort()
    await ladeLauf
  }

  // ---------- KI-Prozess ----------
  let prozess = null
  let bereit = null
  let wecker = null
  let nummer = 0
  /** Nach einem Absturz mit Grafikkarte nur noch der Prozessor (bis K-Love neu startet) */
  let nurProzessor = false
  const offen = new Map()

  function starten() {
    if (prozess) return prozess
    const p = starteProzess(path.join(__dirname, 'kiWorker.mjs'))
    prozess = p
    p.on('message', (m) => {
      const o = offen.get(m.id)
      if (!o) return
      offen.delete(m.id)
      clearTimeout(o.limit)
      ruhe()
      if (m.ok) o.res(m.wert)
      else o.rej(new Error(m.fehler))
    })
    p.on('exit', () => {
      if (prozess === p) {
        prozess = null
        bereit = null
      }
      for (const [id, o] of offen) {
        if (o.p !== p) continue
        offen.delete(id)
        clearTimeout(o.limit)
        const e = new Error('Die KI wurde beendet')
        e.code = p.gewollt ? 'GESTOPPT' : 'ABSTURZ'
        o.rej(e)
      }
    })
    return p
  }

  /** Beendet den Prozess und wartet darauf (Windows gibt die Modelldatei erst dann frei) */
  function beenden(gewollt = true) {
    clearTimeout(wecker)
    const p = prozess
    if (!p) return Promise.resolve()
    // Neue Anfragen sollen nicht mehr bei diesem Prozess landen
    prozess = null
    bereit = null
    p.gewollt = gewollt
    return new Promise((res) => {
      p.once('exit', () => res())
      p.kill()
    })
  }

  function ruhe() {
    clearTimeout(wecker)
    if (offen.size === 0) wecker = setTimeout(() => void beenden(), leerlaufMs)
  }

  function ruf(art, daten) {
    const p = starten()
    clearTimeout(wecker)
    return new Promise((res, rej) => {
      const id = ++nummer
      const limit = setTimeout(() => void beenden(false), zeitlimitMs)
      offen.set(id, { res, rej, limit, p })
      p.postMessage({ ...daten, id, art })
    })
  }

  async function laden() {
    if ((await status()).status !== 'bereit') throw new Error('Die KI ist noch nicht heruntergeladen')
    bereit ??= (async () => {
      const los = () => ruf('laden', { modell: path.join(dir, MODELL), nurProzessor })
      try {
        return await los()
      } catch (e) {
        if (e.code !== 'ABSTURZ' || nurProzessor) throw e
        nurProzessor = true
        return los()
      }
    })()
    const dieses = bereit
    try {
      return await dieses
    } catch (e) {
      if (bereit === dieses) bereit = null
      throw e
    }
  }

  async function mitModell(art, daten) {
    const { gpu } = await laden()
    try {
      return await ruf(art, daten)
    } catch (e) {
      if (e.code === 'ABSTURZ' && gpu) nurProzessor = true
      throw e
    }
  }

  const PROBE = {
    system: 'Antworte kurz auf Koreanisch ("ko") mit deutscher Übersetzung ("de") und drei kurzen Vorschlägen.',
    text: '안녕하세요!',
    seed: 1,
  }
  /** Wie schnell antwortet die KI hier? Der erste Lauf wärmt nur auf. */
  async function tempo() {
    const { gpu } = await laden()
    await mitModell('antworten', PROBE)
    const t = Date.now()
    await mitModell('antworten', { ...PROBE, text: '오늘 날씨가 어때요?' })
    return { ms: Date.now() - t, gpu: !!gpu }
  }

  async function loeschen() {
    await anhalten()
    await beenden()
    await ablage.loeschen()
    setze({ status: 'fehlt', geladen: 0, meldung: undefined })
  }

  const handler = {
    status,
    herunterladen: () => void herunterladen(),
    anhalten,
    loeschen,
    starten: async () => ({ gpu: !!(await laden()).gpu }),
    vorbereiten: (m) => mitModell('vorbereiten', pruefeGespraech(m, false)),
    antworten: (m) => mitModell('antworten', pruefeGespraech(m, true)),
    abbrechen: () => void prozess?.postMessage({ art: 'abbrechen' }),
    sprechen: async (t, stimme) => {
      const daten = { text: text(t, 200, 'text'), stimme: stimme === 'w' ? 'w' : 'm', ordner: path.join(dir, STIMME_ORDNER) }
      if ((await status()).status !== 'bereit') throw new Error('Die KI ist noch nicht heruntergeladen')
      return ruf('sprechen', daten)
    },
    tempo,
  }
  for (const [name, fn] of Object.entries(handler)) ipcMain.handle(`klove:ki-${name}`, (_e, ...a) => fn(...a))

  return { shutdown: () => (ladeStopp?.abort(), beenden()) }
}

module.exports = { setupKi, eignung, pruefeGespraech, meldungFuer }
