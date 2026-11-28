/**
 * Koreanische Aussprache.
 * 1. Mitgelieferte Aufnahmen (public/audio/ko, erzeugt mit `npm run audio`) – offline, ohne Installation.
 * 2. Sonst die koreanische Windows-Stimme, falls installiert (für Texte ohne Aufnahme, z. B. eigene Drama-Titel).
 * 3. Sonst bleibt es still.
 */
import { useEffect, useState } from 'react'
import { CLIP_DIR, clipId } from './clip'

const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : undefined)

function koreanVoice(): SpeechSynthesisVoice | undefined {
  return synth()
    ?.getVoices()
    .find((v) => v.lang.toLowerCase().startsWith('ko'))
}

// ---------- Aufnahmen ----------

let clips: Set<string> | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

/** Lädt einmal die Liste der vorhandenen Aufnahmen – so wird nie eine fehlende Datei angefragt */
function loadClips(): Promise<void> {
  loading ??= fetch(`${CLIP_DIR}/index.json`)
    .then((r) => (r.ok ? r.json() : []))
    .then((ids: unknown) => {
      clips = new Set(Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : [])
    })
    .catch(() => {
      clips = new Set()
    })
    .finally(() => listeners.forEach((l) => l()))
  return loading
}

if (typeof window !== 'undefined') void loadClips()

export const hasClip = (text: string) => !!clips?.has(clipId(text))

/** Lässt sich dieser Text gerade aussprechen? */
export const canSpeak = (text: string) => hasClip(text) || !!koreanVoice()

let current: HTMLAudioElement | null = null

export function speakKorean(text: string) {
  const s = synth()
  if (hasClip(text)) {
    s?.cancel()
    current?.pause()
    current = new Audio(`${CLIP_DIR}/${clipId(text)}.mp3`)
    void current.play().catch(() => {})
    return
  }
  const voice = koreanVoice()
  if (!s || !voice) return
  current?.pause()
  s.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice
  u.lang = voice.lang
  u.rate = 0.8
  s.speak(u)
}

/**
 * Stand der Sprachausgabe für die Oberfläche; aktualisiert sich, sobald die Aufnahmen-Liste geladen ist
 * oder Windows die Stimmen nachlädt.
 * - audio: es gibt mitgelieferte Aufnahmen
 * - voice: die koreanische Windows-Stimme ist installiert
 */
export function useSpeech(): { audio: boolean; voice: boolean; any: boolean; canSpeak: (text: string) => boolean } {
  const [, setTick] = useState(0)
  useEffect(() => {
    const update = () => setTick((n) => n + 1)
    listeners.add(update)
    void loadClips().then(update)
    const s = synth()
    s?.addEventListener('voiceschanged', update)
    return () => {
      listeners.delete(update)
      s?.removeEventListener('voiceschanged', update)
    }
  }, [])
  const audio = !!clips?.size
  const voice = !!koreanVoice()
  return { audio, voice, any: audio || voice, canSpeak }
}
