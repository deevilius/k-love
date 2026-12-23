// Dateien der lokalen KI laden, prüfen und löschen. Unterbrochene Downloads gehen an derselben Stelle weiter (.part),
// eine Datei gilt erst als vorhanden, wenn ihre Prüfsumme gestimmt hat (geprueft.json).
const path = require('node:path')
const fs = require('node:fs')
const crypto = require('node:crypto')

/** So viel soll nach dem Download noch frei bleiben */
const RESERVE = 1024 ** 3
/** Kommt so lange nichts an, gilt die Verbindung als abgebrochen */
const STILLSTAND_MS = 60 * 1000

const freierPlatz = async (dir) => {
  const s = await fs.promises.statfs(dir)
  return s.bavail * s.bsize
}
const groesse = (file) => fs.promises.stat(file).then((s) => s.size, () => 0)

function createKiDateien({ dir, dateien, fetchFn, frei = freierPlatz, stillstandMs = STILLSTAND_MS }) {
  const ziel = (d) => path.join(dir, d.name)
  const teil = (d) => `${ziel(d)}.part`
  const merkzettel = path.join(dir, 'geprueft.json')
  const gesamt = dateien.reduce((a, d) => a + d.size, 0)

  const geprueft = async () => {
    try {
      const x = JSON.parse(await fs.promises.readFile(merkzettel, 'utf8'))
      return x && typeof x === 'object' && !Array.isArray(x) ? x : {}
    } catch {
      return {}
    }
  }
  const fertig = async (d, ok) => ok[d.name] === d.sha256 && (await groesse(ziel(d))) === d.size

  async function status() {
    const ok = await geprueft()
    let geladen = 0
    let offen = 0
    for (const d of dateien) {
      if (await fertig(d, ok)) geladen += d.size
      else {
        offen++
        geladen += Math.min(await groesse(teil(d)), d.size)
      }
    }
    return { geladen, gesamt, vollstaendig: offen === 0 }
  }

  async function eine(d, signal, fortschritt) {
    const file = teil(d)
    await fs.promises.mkdir(path.dirname(file), { recursive: true })
    // Liegt die Datei schon ganz da, aber ungeprüft (z. B. kopiert), wird sie nur nachgerechnet
    if (!fs.existsSync(file) && (await groesse(ziel(d))) === d.size) await fs.promises.rename(ziel(d), file)
    let da = await groesse(file)
    if (da > d.size) {
      await fs.promises.rm(file)
      da = 0
    }
    let hash = crypto.createHash('sha256')
    if (da > 0) for await (const c of fs.createReadStream(file, { signal, highWaterMark: 1024 * 1024 })) hash.update(c)

    if (da < d.size) {
      const stop = new AbortController()
      const beide = AbortSignal.any([signal, stop.signal])
      let wecker
      const wach = () => {
        clearTimeout(wecker)
        wecker = setTimeout(() => stop.abort(new Error('Die Verbindung ist abgebrochen')), stillstandMs)
      }
      wach()
      let out
      try {
        const res = await fetchFn(d.url, { signal: beide, headers: da ? { Range: `bytes=${da}-` } : {} })
        if (!res.ok) throw new Error(`Der Server antwortet mit ${res.status}`)
        // Ohne Teilantwort beginnt die Datei von vorn
        if (da && !(res.status === 206 && String(res.headers.get('content-range')).startsWith(`bytes ${da}-`))) {
          da = 0
          hash = crypto.createHash('sha256')
        }
        out = await fs.promises.open(file, da ? 'a' : 'w')
        for await (const c of res.body) {
          beide.throwIfAborted()
          da += c.length
          if (da > d.size) break
          await out.writeFile(c)
          hash.update(c)
          fortschritt(da)
          wach()
        }
        beide.throwIfAborted()
      } catch (e) {
        throw stop.signal.aborted ? stop.signal.reason : e
      } finally {
        clearTimeout(wecker)
        await out?.close()
      }
      if (da < d.size) throw new Error('Die Verbindung ist abgebrochen')
    }
    if (da !== d.size || hash.digest('hex') !== d.sha256) {
      await fs.promises.rm(file, { force: true })
      throw new Error('Eine Datei kam beschädigt an. Bitte noch einmal laden.')
    }
    await fs.promises.rename(file, ziel(d))
    const ok = await geprueft()
    await fs.promises.writeFile(merkzettel, JSON.stringify({ ...ok, [d.name]: d.sha256 }))
  }

  /** Fehlendes laden; onStand(geladen) in Bytes über alle Dateien */
  async function laden(signal, onStand = () => {}) {
    await fs.promises.mkdir(dir, { recursive: true })
    const vorher = await status()
    const fehlt = gesamt - vorher.geladen
    if (fehlt > 0 && (await frei(dir)) < fehlt + RESERVE) {
      const e = new Error(`Zu wenig Platz: Es werden noch ${((fehlt + RESERVE) / 1e9).toFixed(1).replace('.', ',')} GB gebraucht.`)
      e.code = 'PLATZ'
      throw e
    }
    const ok = await geprueft()
    // Auch schon Vorhandenes späterer Dateien mitzählen, sonst springt die Anzeige beim Fortsetzen zurück
    let rest = vorher.geladen
    for (const d of dateien) {
      signal.throwIfAborted()
      if (await fertig(d, ok)) continue
      const da = Math.min(await groesse(teil(d)), d.size)
      await eine(d, signal, (n) => onStand(rest - da + n))
      rest += d.size - da
      onStand(rest)
    }
  }

  const loeschen = () => fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })

  return { status, laden, loeschen, gesamt }
}

module.exports = { createKiDateien, RESERVE }
