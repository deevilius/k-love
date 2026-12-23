// Eigener Prozess für die lokale KI (utilityProcess, gestartet von ki.cjs): Stürzt hier etwas ab, läuft K-Love weiter.
// Nachrichten: { id, art, … } → { id, ok, wert } oder { id, ok: false, fehler }
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

/** Wie in scripts/audio.mjs, damit KI und mitgelieferte Aufnahmen gleich klingen (sid je Stimme aus clip.ts) */
const SID = { w: 0, m: 9 }
const TEMPO = 0.9

let ki = null
let tts = null
let abbruch = null

const SATZ = { type: 'object', properties: { ko: { type: 'string' }, de: { type: 'string' } } }
const ANTWORT = {
  type: 'object',
  properties: { ko: { type: 'string' }, de: { type: 'string' }, vorschlaege: { type: 'array', items: SATZ, minItems: 3, maxItems: 3 } },
}

async function starten(lib, modell, gpu) {
  const llama = await lib.getLlama({ gpu, build: 'never', skipDownload: true, progressLogs: false, logLevel: 'error' })
  try {
    // „auto“: nur so viel auf die Grafikkarte, wie dort gerade frei ist
    const model = await llama.loadModel({ modelPath: modell, gpuLayers: gpu ? 'auto' : 0 })
    const context = await model.createContext({ contextSize: 4096 })
    return { lib, llama, model, seq: context.getSequence(), grammar: await llama.createGrammarForJsonSchema(ANTWORT), gpu: gpu || null, schichten: model.gpuLayers }
  } catch (e) {
    await llama.dispose()
    throw e
  }
}

async function laden({ modell, nurProzessor }) {
  if (!ki) {
    const lib = await import('node-llama-cpp')
    let grund
    if (!nurProzessor) {
      try {
        ki = await starten(lib, modell, 'vulkan')
      } catch (e) {
        grund = String(e?.message ?? e)
      }
    }
    ki ??= await starten(lib, modell, false)
    ki.grund = grund
  }
  return { gpu: ki.gpu, schichten: ki.schichten, grund: ki.grund }
}

/** Gespräch mit dem bisherigen Verlauf – gleiche Anfänge bleiben im Kontext und werden nicht neu gerechnet */
function gespraech({ system, verlauf = [] }) {
  if (!ki) throw new Error('Die KI ist nicht geladen')
  const s = new ki.lib.LlamaChatSession({
    contextSequence: ki.seq,
    chatWrapper: new ki.lib.Gemma4ChatWrapper({ reasoning: false }),
    systemPrompt: system,
    autoDisposeSequence: false,
  })
  s.setChatHistory([...s.getChatHistory(), ...verlauf.map((v) => (v.wer === 'nutzer' ? { type: 'user', text: v.text } : { type: 'model', response: [v.text] }))])
  return s
}

async function vorbereiten(m) {
  const s = gespraech(m)
  try {
    await s.preloadPrompt('')
  } finally {
    s.dispose({ disposeSequence: false })
  }
}

async function antworten(m) {
  const s = gespraech(m)
  abbruch = new AbortController()
  try {
    const roh = await s.prompt(m.text, { grammar: ki.grammar, temperature: 0.5, topP: 0.9, seed: m.seed, maxTokens: 400, signal: abbruch.signal })
    return ki.grammar.parse(roh)
  } finally {
    abbruch = null
    s.dispose({ disposeSequence: false })
  }
}

function sprechen({ ordner, text, stimme }) {
  const sherpa = require('sherpa-onnx-node')
  const f = (name) => path.join(ordner, name)
  tts ??= new sherpa.OfflineTts({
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
  const generationConfig = new sherpa.GenerationConfig({ sid: SID[stimme] ?? SID.m, speed: TEMPO, numSteps: 8, extra: { lang: 'ko' } })
  // Electron erlaubt keine fremden Speicherbereiche → Kopie verlangen
  const a = tts.generate({ text, generationConfig, enableExternalBuffer: false })
  return wav(a.samples, a.sampleRate)
}

/** 16-Bit-WAV (mono) */
function wav(samples, rate) {
  const b = Buffer.alloc(44 + samples.length * 2)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + samples.length * 2, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(rate, 24)
  b.writeUInt32LE(rate * 2, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(samples.length * 2, 40)
  for (let i = 0; i < samples.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2)
  return b
}

const ARTEN = { laden, vorbereiten, antworten, sprechen }
// Nacheinander abarbeiten: Modell und Kontext vertragen keine zwei Anfragen gleichzeitig
let reihe = Promise.resolve()

process.parentPort.on('message', ({ data: m }) => {
  if (m.art === 'abbrechen') return void abbruch?.abort()
  reihe = reihe.then(async () => {
    try {
      process.parentPort.postMessage({ id: m.id, ok: true, wert: await ARTEN[m.art](m) })
    } catch (e) {
      process.parentPort.postMessage({ id: m.id, ok: false, fehler: String(e?.message ?? e) })
    }
  })
})
