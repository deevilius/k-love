// Tests für die lokale KI: Download gegen einen lokalen Server, Steuerung mit nachgestelltem Prozess (ohne Modell)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EventEmitter } from 'node:events'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { createKiDateien, RESERVE } = require('./kiDateien.cjs')
const { setupKi, eignung, pruefeGespraech, meldungFuer } = require('./ki.cjs')
const { DATEIEN, MODELL } = require('./kiModelle.cjs')

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')
const KLEIN = Buffer.from('kleine datei')
const GROSS = crypto.randomBytes(300_000)

let dir, server, basis, anfragen, verhalten
beforeEach(async () => {
  dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'klove-ki-')), 'ki')
  anfragen = []
  verhalten = {}
  server = http.createServer((req, res) => {
    const range = req.headers.range
    anfragen.push([req.url, range])
    const daten = req.url === '/klein' ? KLEIN : (verhalten.daten ?? GROSS)
    const ab = range && !verhalten.ohneRange ? Number(/bytes=(\d+)-/.exec(range)[1]) : 0
    if (verhalten.status) return res.writeHead(verhalten.status).end()
    res.writeHead(ab ? 206 : 200, { ...(ab ? { 'content-range': `bytes ${ab}-${daten.length - 1}/${daten.length}` } : {}) })
    const bis = req.url === '/gross' ? verhalten.bis : undefined
    if (bis === undefined) return res.end(daten.subarray(ab))
    res.write(daten.subarray(ab, bis))
    if (!verhalten.haengt) setTimeout(() => res.destroy(), 30)
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  basis = `http://127.0.0.1:${server.address().port}`
})
afterEach(async () => {
  server.closeAllConnections()
  await new Promise((r) => server.close(r))
  fs.rmSync(path.dirname(dir), { recursive: true, force: true })
})

const dateien = () => [
  { name: 'stimme/klein.bin', url: `${basis}/klein`, size: KLEIN.length, sha256: sha(KLEIN) },
  { name: MODELL, url: `${basis}/gross`, size: GROSS.length, sha256: sha(GROSS) },
]
const ablage = (opts) => createKiDateien({ dir, dateien: dateien(), fetchFn: fetch, frei: async () => 1e12, ...opts })
const nie = new AbortController().signal

describe('KI-Dateien', () => {
  it('lädt alles, meldet den Fortschritt und lädt danach nichts mehr', async () => {
    const a = ablage()
    const schritte = []
    await a.laden(nie, (n) => schritte.push(n))
    expect(fs.readFileSync(path.join(dir, MODELL)).equals(GROSS)).toBe(true)
    expect(schritte.at(-1)).toBe(a.gesamt)
    expect([...schritte].sort((x, y) => x - y)).toEqual(schritte)
    expect(await a.status()).toEqual({ geladen: a.gesamt, gesamt: a.gesamt, vollstaendig: true })
    const n = anfragen.length
    await a.laden(nie)
    expect(anfragen.length).toBe(n)
  })

  it('setzt nach einem Abbruch an derselben Stelle fort', async () => {
    const a = ablage()
    verhalten.bis = 100_000
    await expect(a.laden(nie)).rejects.toThrow()
    const s = await a.status()
    expect(s.vollstaendig).toBe(false)
    const da = s.geladen - KLEIN.length
    expect(da).toBeGreaterThan(0)
    verhalten = {}
    // Fehlt zusätzlich eine frühere Datei, darf die Anzeige trotzdem nicht zurückspringen
    fs.rmSync(path.join(dir, 'stimme/klein.bin'))
    const schritte = [da]
    await a.laden(nie, (n) => schritte.push(n))
    expect([...schritte].sort((x, y) => x - y)).toEqual(schritte)
    expect(schritte.at(-1)).toBe(a.gesamt)
    expect(anfragen.at(-1)).toEqual(['/gross', `bytes=${da}-`])
    expect(fs.readFileSync(path.join(dir, MODELL)).equals(GROSS)).toBe(true)
  })

  it('beginnt von vorn, wenn der Server kein Fortsetzen kann', async () => {
    const a = ablage()
    verhalten.bis = 50_000
    await expect(a.laden(nie)).rejects.toThrow()
    verhalten = { ohneRange: true }
    await a.laden(nie)
    expect(fs.readFileSync(path.join(dir, MODELL)).equals(GROSS)).toBe(true)
  })

  it('verwirft Dateien mit falscher Prüfsumme oder Überlänge', async () => {
    for (const daten of [crypto.randomBytes(GROSS.length), Buffer.concat([GROSS, KLEIN])]) {
      verhalten = { daten }
      await expect(ablage().laden(nie)).rejects.toThrow('beschädigt')
      expect(fs.existsSync(path.join(dir, MODELL))).toBe(false)
      expect(fs.existsSync(path.join(dir, `${MODELL}.part`))).toBe(false)
    }
  })

  it('prüft vorher den freien Platz', async () => {
    await expect(ablage({ frei: async () => RESERVE }).laden(nie)).rejects.toThrow('Zu wenig Platz')
    expect(anfragen).toEqual([])
  })

  it('hält auf Wunsch an und erkennt Stillstand', async () => {
    verhalten = { bis: 80_000, haengt: true }
    const stop = new AbortController()
    const lauf = ablage().laden(stop.signal, (n) => n > KLEIN.length && stop.abort())
    await expect(lauf).rejects.toThrow()
    await expect(ablage({ stillstandMs: 80 }).laden(nie)).rejects.toThrow('Verbindung ist abgebrochen')
  })

  it('rechnet eine hineinkopierte Datei nach, statt sie zu laden', async () => {
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, MODELL), GROSS)
    expect((await ablage().status()).vollstaendig).toBe(false)
    await ablage().laden(nie)
    expect(anfragen.map((x) => x[0])).toEqual(['/klein'])
  })

  it('meldet Serverfehler und löscht alles', async () => {
    verhalten.status = 503
    await expect(ablage().laden(nie)).rejects.toThrow('503')
    await ablage().loeschen()
    expect(fs.existsSync(dir)).toBe(false)
  })

  it('kennt für jede echte Datei eine feste Fassung', () => {
    for (const d of DATEIEN) {
      expect(d.url).toMatch(/^https:\/\/huggingface\.co\/.+\/resolve\/[0-9a-f]{40}\//)
      expect(d.sha256).toMatch(/^[0-9a-f]{64}$/)
    }
  })
})

/** Nachgestellter KI-Prozess: antwortet über regeln[art] */
function pruefstand(regeln = {}, opts = {}) {
  const prozesse = []
  const handler = {}
  const gesendet = []
  const ki = setupKi({
    ipcMain: { handle: (name, fn) => (handler[name.replace('klove:ki-', '')] = (...a) => Promise.resolve().then(() => fn({}, ...a))) },
    dir,
    fetchFn: fetch,
    dateien: dateien(),
    frei: async () => 1e12,
    ram: 32 * 1024 ** 3,
    senden: (s) => gesendet.push(s),
    starteProzess: () => {
      const p = new EventEmitter()
      p.post = []
      p.kill = () => setTimeout(() => p.emit('exit', 0))
      p.postMessage = (m) => {
        p.post.push(m)
        const r = regeln[m.art]?.(m, p)
        if (r !== undefined) setTimeout(() => p.emit('message', { id: m.id, ...r }))
      }
      prozesse.push(p)
      return p
    },
    ...opts,
  })
  return { ki, handler, prozesse, gesendet }
}
const NORMAL = {
  laden: (m) => ({ ok: true, wert: { gpu: m.nurProzessor ? null : 'vulkan' } }),
  antworten: () => ({ ok: true, wert: { ko: '네.', de: 'Ja.', vorschlaege: [] } }),
  sprechen: () => ({ ok: true, wert: Buffer.from('RIFF') }),
}
const FRAGE = { system: 'Anweisung', text: '안녕하세요' }

describe('KI-Steuerung', () => {
  it('startet ohne Download keinen Prozess', async () => {
    const { handler, prozesse } = pruefstand(NORMAL)
    expect((await handler.status()).status).toBe('fehlt')
    await expect(handler.antworten(FRAGE)).rejects.toThrow('noch nicht heruntergeladen')
    await expect(handler.sprechen('네', 'w')).rejects.toThrow('noch nicht heruntergeladen')
    expect(prozesse).toEqual([])
  })

  const geladen = async (regeln, opts) => {
    const s = pruefstand(regeln, opts)
    await s.handler.herunterladen()
    await vi.waitFor(() => expect(s.gesendet.at(-1)?.status).toBe('bereit'))
    return s
  }

  it('lädt herunter, lädt das Modell einmal und antwortet', async () => {
    const { handler, prozesse, gesendet } = await geladen(NORMAL)
    expect(gesendet[0].status).toBe('laedt')
    expect((await Promise.all([handler.antworten(FRAGE), handler.antworten(FRAGE)]))[0].ko).toBe('네.')
    expect(prozesse.length).toBe(1)
    expect(prozesse[0].post.filter((m) => m.art === 'laden').length).toBe(1)
    await handler.sprechen('네', 'x')
    expect(prozesse[0].post.at(-1)).toMatchObject({ art: 'sprechen', stimme: 'm' })
  })

  it('wechselt nach einem Absturz mit Grafikkarte auf den Prozessor', async () => {
    const { handler, prozesse } = await geladen({
      ...NORMAL,
      laden: (m, p) => (m.nurProzessor ? NORMAL.laden(m) : void setTimeout(() => p.emit('exit', 1))),
    })
    expect(await handler.starten()).toEqual({ gpu: false })
    expect(prozesse.length).toBe(2)
  })

  it('erholt sich, wenn die KI mitten in der Antwort abstürzt', async () => {
    let kaputt = true
    const { handler, prozesse } = await geladen({ ...NORMAL, antworten: (m, p) => (kaputt ? void setTimeout(() => p.emit('exit', 1)) : NORMAL.antworten(m)) })
    await expect(handler.antworten(FRAGE)).rejects.toThrow('beendet')
    kaputt = false
    expect((await handler.antworten(FRAGE)).ko).toBe('네.')
    expect(prozesse[1].post[0]).toMatchObject({ art: 'laden', nurProzessor: true })
  })

  it('beendet hängende Anfragen und gibt ungenutzten Speicher frei', async () => {
    const haengt = await geladen({ ...NORMAL, antworten: () => undefined }, { zeitlimitMs: 40 })
    await expect(haengt.handler.antworten(FRAGE)).rejects.toThrow('beendet')
    const ruht = await geladen(NORMAL, { leerlaufMs: 30 })
    await ruht.handler.antworten(FRAGE)
    const ende = vi.fn()
    ruht.prozesse[0].on('exit', ende)
    await vi.waitFor(() => expect(ende).toHaveBeenCalled())
    await ruht.handler.antworten(FRAGE)
    expect(ruht.prozesse[1].post[0]).toMatchObject({ art: 'laden', nurProzessor: false })
  })

  it('hält an, setzt fort und löscht', async () => {
    verhalten = { bis: 80_000, haengt: true }
    const { handler, gesendet } = pruefstand(NORMAL)
    await handler.herunterladen()
    await vi.waitFor(() => expect(anfragen.at(-1)[0]).toBe('/gross'))
    await handler.anhalten()
    expect(gesendet.at(-1).status).toBe('fehlt')
    verhalten = {}
    await handler.herunterladen()
    await vi.waitFor(() => expect(gesendet.at(-1).status).toBe('bereit'))
    await handler.starten()
    await handler.loeschen()
    expect(await handler.status()).toMatchObject({ status: 'fehlt', geladen: 0 })
    expect(fs.existsSync(dir)).toBe(false)
  })

  it('lehnt ungültige Eingaben ab', () => {
    const ok = { ...FRAGE, verlauf: [{ wer: 'ki', text: 'x', mehr: 1 }], pfad: 'C:/' }
    expect(pruefeGespraech(ok, true)).toEqual({ ...FRAGE, verlauf: [{ wer: 'ki', text: 'x' }], seed: 1 })
    for (const m of [null, {}, { system: 'x' }, { ...FRAGE, text: 'x'.repeat(301) }, { ...FRAGE, verlauf: [{ wer: 'system', text: 'x' }] }, { ...FRAGE, verlauf: 'x' }])
      expect(() => pruefeGespraech(m, true)).toThrow('Ungültige Eingabe')
  })

  it('schätzt den Arbeitsspeicher ein und erklärt Netzfehler', () => {
    const gb = 1024 ** 3
    expect([3.9, 7.8, 15.7, 31.9].map((n) => eignung(n * gb))).toEqual(['schwach', 'knapp', 'gut', 'gut'])
    expect(meldungFuer(new Error('net::ERR_INTERNET_DISCONNECTED'))).toContain('Keine Verbindung')
    expect(meldungFuer(Object.assign(new Error('x'), { code: 'ENOSPC' }))).toContain('kein Platz')
  })
})
