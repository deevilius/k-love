// Starttest für die gebaute App – prüft genau das, was Nutzer bekommen:
//   npm run smoke                 testet release/win-unpacked/K-Love.exe (vorher: npm run dist)
//   npm run smoke -- <exe>        testet eine andere gebaute K-Love.exe
//
// Startet die App mit leerem Datenordner (deine Daten und die installierte App bleiben unberührt) und prüft:
// Oberfläche erscheint, Version stimmt, Datenbank ist angelegt, die KI-Module laden aus dem fertigen Paket.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const LIMIT = 60_000
const exe = path.resolve(process.argv[2] ?? 'release/win-unpacked/K-Love.exe')
const expected = JSON.parse(readFileSync('package.json', 'utf8')).version
if (!existsSync(exe)) {
  console.error(`❌ ${exe} fehlt. Erst „npm run dist“ ausführen.`)
  process.exit(1)
}

const end = Date.now() + LIMIT
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ok = (msg) => console.log(`✅ ${msg}`)

/** Wiederholt fn, bis etwas Wahres herauskommt. Fehler zählen als „noch nicht so weit“. */
async function waitFor(what, fn) {
  while (Date.now() < end) {
    const value = await Promise.resolve().then(fn).catch(() => null)
    if (value) return value
    await sleep(250)
  }
  throw new Error(`${what}: nach ${LIMIT / 1000} s nichts gefunden`)
}

/** Verbindung zur Seite über das DevTools-Protokoll */
async function connect(url) {
  const ws = new WebSocket(url)
  await new Promise((resolve, reject) => {
    ws.onopen = resolve
    ws.onerror = () => reject(new Error('Keine Verbindung zur App'))
  })
  const pending = new Map()
  /** Fehler und Warnungen aus der Seite, für die Fehlersuche */
  const messages = []
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data)
    if (d.method === 'Runtime.exceptionThrown') messages.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text)
    if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) messages.push(d.params.args.map((a) => a.value ?? a.description).join(' '))
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') messages.push(`${d.params.entry.text} ${d.params.entry.url ?? ''}`)
    pending.get(d.id)?.(d)
    pending.delete(d.id)
  }
  let id = 0
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = ++id
      const timer = setTimeout(() => reject(new Error(`${method}: keine Antwort`)), 10_000)
      pending.set(n, (d) => (clearTimeout(timer), resolve(d)))
      ws.send(JSON.stringify({ id: n, method, params }))
    })
  await Promise.all([send('Runtime.enable'), send('Log.enable')])
  return {
    send,
    messages,
    evaluate: async (expression) => {
      const { result } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (!result || result.exceptionDetails) throw new Error(result?.exceptionDetails?.exception?.description ?? 'Auswertung fehlgeschlagen')
      return result.result.value
    },
  }
}

async function testApp() {
  const data = mkdtempSync(path.join(os.tmpdir(), 'klove-smoke-'))
  const child = spawn(exe, ['--remote-debugging-port=0'], { env: { ...process.env, KLOVE_USER_DATA: data }, stdio: 'ignore' })
  const exited = new Promise((r) => child.once('exit', r))
  try {
    // Port 0: Electron sucht sich einen freien Port und schreibt ihn in den Datenordner
    const page = await waitFor('Fenster', async () => {
      if (child.exitCode !== null) return { crashed: true }
      const port = readFileSync(path.join(data, 'DevToolsActivePort'), 'utf8').split('\n')[0]
      const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
      return pages.find((p) => p.type === 'page' && p.url.startsWith('app://k-love'))
    })
    if (page.crashed) throw new Error(`Die App hat sich beim Start beendet (Code ${child.exitCode})`)
    const app = await connect(page.webSocketDebuggerUrl)

    // textContent statt innerText: zählt auch, was ein schmales Fenster gerade ausblendet
    await waitFor('Oberfläche', () => app.evaluate(`!!document.querySelector('#root nav a') && document.querySelector('#root').textContent.includes('Bibliothek')`)).catch(async (e) => {
      const seen = await app.evaluate(`JSON.stringify({ fenster: innerWidth + 'x' + innerHeight, stand: document.readyState, text: document.body?.innerText.slice(0, 500), html: document.querySelector('#root')?.innerHTML.slice(0, 500) })`).catch((err) => err.message)
      throw new Error(`${e.message}\n   Zu sehen war: ${seen}\n   Meldungen: ${app.messages.join(' | ') || 'keine'}`)
    })
    ok('Oberfläche erscheint')

    const version = await app.evaluate('window.klove.getVersion()')
    if (version !== expected) throw new Error(`Version ${version} statt ${expected}`)
    ok(`Version ${version}`)

    if (!existsSync(path.join(data, 'k-love.sqlite'))) throw new Error('Die Datenbank wurde nicht angelegt')
    ok('Datenbank angelegt')

    void app.send('Browser.close').catch(() => {})
    if ((await Promise.race([exited.then(() => 'ok'), sleep(10_000)])) !== 'ok') throw new Error('Die App lässt sich nicht beenden')
    ok('App beendet sich sauber')
  } finally {
    if (child.exitCode === null) {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'])
      await Promise.race([exited, sleep(5000)])
    }
    try {
      rmSync(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
    } catch {
      console.log(`ℹ️  Testordner konnte nicht gelöscht werden: ${data}`)
    }
  }
}

/** Die KI läuft in einem eigenen Prozess und wird erst auf Klick geladen – fehlt dort etwas, merkt man es sonst erst beim Nutzer. */
function testNativeModules() {
  const modules = path.join(path.dirname(exe), 'resources', 'app.asar', 'node_modules')
  const code = `
    const { pathToFileURL } = require('node:url')
    const { join } = require('node:path')
    const dir = ${JSON.stringify(modules)}
    require(join(dir, 'sherpa-onnx-node'))
    import(pathToFileURL(join(dir, 'node-llama-cpp', 'dist', 'index.js')))
      .then((m) => m.getLlama({ gpu: false, build: 'never', skipDownload: true, progressLogs: false }))
      .then((llama) => llama.dispose())
      .then(() => process.exit(0), (e) => { console.error(e); process.exit(1) })`
  const r = spawnSync(exe, ['-e', code], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, encoding: 'utf8', timeout: 30_000 })
  if (r.status !== 0) throw new Error(`KI-Module laden nicht: ${r.stderr || r.error?.message || `Code ${r.status}`}`)
  ok('KI-Module laden')
}

try {
  await testApp()
  testNativeModules()
  console.log('\n✅ Starttest bestanden')
  process.exit(0)
} catch (e) {
  console.error(`\n❌ Starttest fehlgeschlagen: ${e.message}`)
  process.exit(1)
}
