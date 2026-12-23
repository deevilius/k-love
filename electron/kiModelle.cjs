// Dateien der lokalen KI: feste Fassungen mit Größe und SHA-256, damit nie etwas anderes geladen wird als getestet.
// Sprachmodell: Gemma 4 E4B (Google, Apache 2.0), 4-Bit-Fassung von unsloth.
// Stimme: Supertonic 3 (Supertone, OpenRAIL-M – Nutzungsregeln gelten auch für Nutzer), dieselben Dateien wie in scripts/audio.mjs.
const HF = 'https://huggingface.co'
const GEMMA = `${HF}/unsloth/gemma-4-e4b-it-qat-GGUF/resolve/8c5a9e4fd5482e2be20fe0bf013b4c262a8f4265`
const STIMME = `${HF}/csukuangfj2/sherpa-onnx-supertonic-3-tts-int8-2026-05-11/resolve/cca5a0e6c96e1d2c720986bf7e75fcc81dee3ae4`

const stimme = (name, size, sha256) => ({ name: `stimme/${name}`, url: `${STIMME}/${name}`, size, sha256 })

/** Kleine Dateien zuerst: Netzprobleme zeigen sich so sofort und nicht erst nach 4 GB */
const DATEIEN = [
  stimme('tts.json', 8253, '42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09'),
  stimme('unicode_indexer.bin', 262144, '8402ca48e5189a8950138580b0fff64db6f072f24ac07cd54ba8b2fbb9883b30'),
  stimme('voice.bin', 517168, '67d5209b0ee8ce6c74105ffbe12fe6a7628aea3b4ba2fcb308a4a67938a93ce8'),
  stimme('duration_predictor.int8.onnx', 3700147, 'c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db'),
  stimme('vocoder.int8.onnx', 25991073, 'e923d60f53f95eb1ce235f1dc33ec56d9c057823c96fa6f8acf98f32b0da6152'),
  stimme('text_encoder.int8.onnx', 36416150, 'c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff'),
  stimme('vector_estimator.int8.onnx', 78400833, '20cd86fa5c6effedfda0e7cffe5b0569ca401c440a0c3a1d72bf39286c0db3fd'),
  {
    name: 'gemma-4-e4b.gguf',
    url: `${GEMMA}/gemma-4-E4B-it-qat-UD-Q4_K_XL.gguf`,
    size: 4215695776,
    sha256: 'df0fd4ee07072c607c29a0a1cb4f98918426cca12f45a2776bdd6ee6d09a4de3',
  },
]

module.exports = { DATEIEN, MODELL: 'gemma-4-e4b.gguf', STIMME_ORDNER: 'stimme' }
