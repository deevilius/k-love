/**
 * Erzeugt die mitgelieferten Aussprache-Aufnahmen (public/audio/ko/<Stimme>) – offline mit dem freien Sprachmodell
 * Supertonic 3 über sherpa-onnx. Kein Konto, kein Schlüssel; das Modell (~130 MB) wird beim ersten Lauf
 * aus den offiziellen sherpa-onnx-Releases nach .cache/tts geladen.
 *
 *   npm run audio                → fehlende Aufnahmen erzeugen, nicht mehr gebrauchte löschen
 *   npm run audio -- --sample    → Probewörter mit allen Stimmen nach .cache/tts/samples (zum Anhören)
 *   npm run audio -- --limit 20  → nur die ersten 20 fehlenden je Stimme (Probelauf)
 *   npm run audio -- --voice m   → nur eine Stimme (w = weiblich, m = männlich)
 *
 * Welche Texte gesprochen werden, bestimmt spokenTexts() in src/features/korean/logic/speechTexts.ts; die Dateinamen clipId() in src/features/korean/speech/clip.ts.
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { createServer } from 'vite'
import { Mp3Encoder } from '@breezystack/lamejs'

const require = createRequire(import.meta.url)
const ROOT = path.resolve(import.meta.dirname, '..')
const MODEL_NAME = 'sherpa-onnx-supertonic-3-tts-int8-2026-05-11'
const MODEL_URL = `https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${MODEL_NAME}.tar.bz2`
const CACHE = path.join(ROOT, '.cache', 'tts')
const MODEL_DIR = path.join(CACHE, MODEL_NAME)
const OUT = path.join(ROOT, 'public', 'audio', 'ko')

/**
 * Stimmen der App (Ordner public/audio/ko/<Kürzel>) mit der Modell-Stimme (sid 0–9) aus den Stimmproben.
 * Die Kürzel müssen zu SPEECH_VOICES in src/features/korean/speech/clip.ts passen.
 */
const VOICES = { w: { sid: 0, name: 'weiblich' }, m: { sid: 9, name: 'männlich' } }
/** Tempo – etwas langsamer, damit man beim Lernen gut mithört */
const SPEED = Number(process.env.KLOVE_TTS_SPEED ?? 0.9)
const KBPS = 48

const args = process.argv.slice(2)
const SAMPLE = args.includes('--sample')
const LIMIT = args.includes('--limit') ? Number(args[args.indexOf('--limit') + 1]) : Infinity
/** --voice m: nur diese Stimme erzeugen */
const ONLY = args.includes('--voice') ? args[args.indexOf('--voice') + 1] : undefined

// ---------- Modell ----------

async function ensureModel() {
  if (fs.existsSync(path.join(MODEL_DIR, 'tts.json'))) return
  fs.mkdirSync(CACHE, { recursive: true })
  const archive = path.join(CACHE, `${MODEL_NAME}.tar.bz2`)
  if (!fs.existsSync(archive)) {
    console.log(`Lade Sprachmodell (~130 MB) von ${MODEL_URL} …`)
    const res = await fetch(MODEL_URL)
    if (!res.ok) throw new Error(`Download fehlgeschlagen: HTTP ${res.status}`)
    fs.writeFileSync(archive, Buffer.from(await res.arrayBuffer()))
  }
  console.log('Entpacke Modell …')
  execFileSync('tar', ['xjf', archive, '-C', CACHE], { stdio: 'inherit' })
}

function createTts() {
  const sherpa = require('sherpa-onnx-node')
  const f = (name) => path.join(MODEL_DIR, name)
  const tts = new sherpa.OfflineTts({
    model: {
      supertonic: {
        durationPredictor: f('duration_predictor.int8.onnx'),
        textEncoder: f('text_encoder.int8.onnx'),
        vectorEstimator: f('vector_estimator.int8.onnx'),
        vocoder: f('vocoder.int8.onnx'),
        ttsJson: f('tts.json'),
        unicodeIndexer: f('unicode_indexer.bin'),
        voiceStyle: f('voice.bin'),
      },
      debug: false,
      numThreads: 4,
      provider: 'cpu',
    },
    maxNumSentences: 1,
  })
  const speak = (text, sid) =>
    tts.generate({ text, generationConfig: new sherpa.GenerationConfig({ sid, speed: SPEED, numSteps: 8, extra: { lang: 'ko' } }) })
  return { sherpa, speak }
}

// ---------- Audio ----------

/** Stille am Anfang und Ende abschneiden, 60 ms Luft lassen */
function trim(samples, sampleRate) {
  const threshold = 0.01
  let a = 0
  let b = samples.length - 1
  while (a < b && Math.abs(samples[a]) < threshold) a++
  while (b > a && Math.abs(samples[b]) < threshold) b--
  const pad = Math.round(sampleRate * 0.06)
  return samples.subarray(Math.max(0, a - pad), Math.min(samples.length, b + pad))
}

/** Gleich laut: Spitze auf 0,9 anheben (höchstens 4-fach, damit Rauschen nicht aufdreht) */
function normalize(samples) {
  let peak = 0
  for (const v of samples) peak = Math.max(peak, Math.abs(v))
  const gain = peak > 0 ? Math.min(4, 0.9 / peak) : 1
  return samples.map((v) => v * gain)
}

function toMp3(samples, sampleRate) {
  const pcm = new Int16Array(samples.length)
  for (let i = 0; i < samples.length; i++) pcm[i] = Math.max(-1, Math.min(1, samples[i])) * 0x7fff
  const enc = new Mp3Encoder(1, sampleRate, KBPS)
  const chunks = []
  for (let i = 0; i < pcm.length; i += 1152) chunks.push(enc.encodeBuffer(pcm.subarray(i, i + 1152)))
  chunks.push(enc.flush())
  return Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)))
}

// ---------- Quellen aus src/ (TypeScript, über Vite geladen) ----------

async function loadSources() {
  const server = await createServer({ root: ROOT, configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' })
  try {
    const speech = await server.ssrLoadModule('/src/features/korean/logic/speechTexts.ts')
    const clip = await server.ssrLoadModule('/src/features/korean/speech/clip.ts')
    return { texts: speech.spokenTexts(), clipId: clip.clipId, voices: clip.SPEECH_VOICES }
  } finally {
    await server.close()
  }
}

// ---------- Ablauf ----------

async function sample() {
  const { sherpa, speak } = createTts()
  const dir = path.join(CACHE, 'samples')
  fs.mkdirSync(dir, { recursive: true })
  const words = ['가', '밥', '사랑해', '괜찮아', '안녕하세요', '같이 밥 먹을래?']
  const rows = []
  for (let sid = 0; sid <= 9; sid++) {
    const cells = []
    for (const [i, w] of words.entries()) {
      const audio = speak(w, sid)
      const file = `sid${sid}-${i}.wav`
      sherpa.writeWave(path.join(dir, file), { samples: normalize(trim(audio.samples, audio.sampleRate)), sampleRate: audio.sampleRate })
      cells.push(`<td>${w}<br><audio controls src="${file}"></audio></td>`)
    }
    rows.push(`<tr><th>Stimme ${sid}</th>${cells.join('')}</tr>`)
  }
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    `<!doctype html><meta charset="utf-8"><title>Stimmproben</title><style>body{font-family:sans-serif}td{padding:6px;text-align:center}</style><table>${rows.join('')}</table>`,
  )
  console.log(`Stimmproben in ${dir} (index.html öffnen)`)
}

async function generate() {
  const { texts, clipId, voices } = await loadSources()
  for (const key of voices) if (!VOICES[key]) throw new Error(`Stimme „${key}“ aus clip.ts fehlt in VOICES (scripts/audio.mjs)`)
  const wanted = new Map(texts.map((t) => [clipId(t), t]))
  if (wanted.size !== texts.length) throw new Error('clipId-Kollision – bitte clip.ts prüfen')
  let tts = null

  for (const key of voices) {
    if (ONLY && ONLY !== key) continue
    const { sid, name } = VOICES[key]
    const dir = path.join(OUT, key)
    fs.mkdirSync(dir, { recursive: true })

    // Wurden Stimme oder Tempo geändert, gelten alle Aufnahmen dieses Ordners als veraltet
    const metaFile = path.join(dir, 'voice.json')
    const meta = { model: MODEL_NAME, sid, speed: SPEED, kbps: KBPS }
    const old = fs.existsSync(metaFile) ? fs.readFileSync(metaFile, 'utf8').trim() : null
    const changed = old !== null && old !== JSON.stringify(meta)
    if (changed) console.log(`[${name}] Stimme oder Tempo geändert – erzeuge alle Aufnahmen neu`)

    // Nicht mehr gebrauchte (oder veraltete) Aufnahmen entfernen
    let removed = 0
    for (const f of fs.readdirSync(dir)) {
      if (f.endsWith('.mp3') && (changed || !wanted.has(f.slice(0, -4)))) {
        fs.unlinkSync(path.join(dir, f))
        removed++
      }
    }

    const missing = [...wanted].filter(([id]) => !fs.existsSync(path.join(dir, `${id}.mp3`))).slice(0, LIMIT)
    let chars = 0
    if (missing.length) {
      tts ??= createTts()
      const start = Date.now()
      for (const [n, [id, text]] of missing.entries()) {
        const audio = tts.speak(text, sid)
        fs.writeFileSync(path.join(dir, `${id}.mp3`), toMp3(normalize(trim(audio.samples, audio.sampleRate)), audio.sampleRate))
        chars += text.length
        if ((n + 1) % 50 === 0 || n + 1 === missing.length) console.log(`[${name}] ${n + 1}/${missing.length} (${Math.round((Date.now() - start) / 1000)} s)`)
      }
    }

    const present = [...wanted.keys()].filter((id) => fs.existsSync(path.join(dir, `${id}.mp3`))).sort()
    fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(present) + '\n')
    // Erst nach einem vollständigen Lauf festhalten, womit die Aufnahmen erzeugt wurden
    if (present.length === wanted.size) fs.writeFileSync(metaFile, JSON.stringify(meta) + '\n')
    const size = present.reduce((a, id) => a + fs.statSync(path.join(dir, `${id}.mp3`)).size, 0)
    console.log(
      `[${name}] ${missing.length} neu (${chars} Zeichen), ${present.length - missing.length} schon da, ${removed} entfernt, ` +
        `${present.length}/${wanted.size} vorhanden, ${(size / 1e6).toFixed(1)} MB.`,
    )
  }

  fs.writeFileSync(
    path.join(OUT, 'LICENSE.txt'),
    `Koreanische Aussprache-Aufnahmen für K-Love, erzeugt mit scripts/audio.mjs.\n\n` +
      `Sprachmodell: Supertonic 3 von Supertone Inc. (https://github.com/supertone-inc/supertonic),\n` +
      `in der sherpa-onnx-Fassung ${MODEL_NAME} (https://github.com/k2-fsa/sherpa-onnx).\n` +
      `Modell-Lizenz: OpenRAIL-M (https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE),\n` +
      `Beispielcode: MIT. Tempo ${SPEED}. Stimmen: ` +
      Object.entries(VOICES)
        .map(([k, v]) => `${k}/ = ${v.name} (Stimme ${v.sid})`)
        .join(', ') +
      `.\n`,
  )
}

await ensureModel()
await (SAMPLE ? sample() : generate())
