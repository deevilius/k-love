/**
 * Koreanische Aussprache.
 * 1. Mitgelieferte Aufnahmen (public/audio/ko/<Stimme>, erzeugt mit `npm run audio`) – offline, ohne Installation,
 *    wahlweise weiblich oder männlich (Einstellung `koVoice`).
 * 2. Sonst die koreanische Windows-Stimme, falls installiert (für Texte ohne Aufnahme, z. B. eigene Drama-Titel).
 * 3. Sonst bleibt es still.
 */
import { useEffect, useState } from 'react'
import { DEFAULT_SPEECH_VOICE, SPEECH_VOICES, clipDir, clipId, type SpeechVoice } from './clip'

const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : undefined)

function koreanVoice(): SpeechSynthesisVoice | undefined {
  return synth()
    ?.getVoices()
    .find((v) => v.lang.toLowerCase().startsWith('ko'))
}

// ---------- Aufnahmen ----------

let voice: SpeechVoice = DEFAULT_SPEECH_VOICE
const clips = new Map<SpeechVoice, Set<string>>()
const loading = new Map<SpeechVoice, Promise<void>>()
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

/** Lädt einmal die Liste der Aufnahmen einer Stimme – so wird nie eine fehlende Datei angefragt */
function loadClips(v: SpeechVoice): Promise<void> {
  let p = loading.get(v)
  if (!p) {
    p = fetch(`${clipDir(v)}/index.json`)
      .then((r) => (r.ok ? r.json() : []))
      .then((ids: unknown) => {
        clips.set(v, new Set(Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : []))
      })
      .catch(() => {
        clips.set(v, new Set())
      })
      .finally(notify)
    loading.set(v, p)
  }
  return p
}

if (typeof window !== 'undefined') void loadClips(voice)

/**
 * Stimme der Aufnahmen umstellen (die Oberfläche ruft das mit der gespeicherten Einstellung auf).
 * Das Versprechen ist erfüllt, sobald die Aufnahmen-Liste der Stimme geladen ist – erst dann spricht sie wirklich.
 */
export function setSpeechVoice(v: SpeechVoice | undefined): Promise<void> {
  const next = v && SPEECH_VOICES.includes(v) ? v : DEFAULT_SPEECH_VOICE
  if (next !== voice) {
    voice = next
    notify()
  }
  return loadClips(next)
}

/** Welche Stimme hat eine Aufnahme dieses Texts? Erst die gewählte, sonst die andere. */
function clipVoice(text: string): SpeechVoice | undefined {
  const id = clipId(text)
  return [voice, ...SPEECH_VOICES.filter((v) => v !== voice)].find((v) => clips.get(v)?.has(id))
}

export const hasClip = (text: string) => !!clipVoice(text)

/** Lässt sich dieser Text gerade aussprechen? */
export const canSpeak = (text: string) => hasClip(text) || !!koreanVoice()

let current: HTMLAudioElement | null = null

export function speakKorean(text: string) {
  const s = synth()
  const v = clipVoice(text)
  if (v) {
    s?.cancel()
    current?.pause()
    current = new Audio(`${clipDir(v)}/${clipId(text)}.mp3`)
    void current.play().catch(() => {})
    return
  }
  const sys = koreanVoice()
  if (!s || !sys) return
  current?.pause()
  s.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.voice = sys
  u.lang = sys.lang
  u.rate = 0.8
  s.speak(u)
}

/**
 * Stand der Sprachausgabe für die Oberfläche; aktualisiert sich, sobald Aufnahmen-Listen geladen sind,
 * die Stimme wechselt oder Windows die Stimmen nachlädt.
 * - audio: es gibt mitgelieferte Aufnahmen
 * - voice: die koreanische Windows-Stimme ist installiert
 */
export function useSpeech(): { audio: boolean; voice: boolean; any: boolean; canSpeak: (text: string) => boolean } {
  const [, setTick] = useState(0)
  useEffect(() => {
    const update = () => setTick((n) => n + 1)
    listeners.add(update)
    void loadClips(voice).then(update)
    const s = synth()
    s?.addEventListener('voiceschanged', update)
    return () => {
      listeners.delete(update)
      s?.removeEventListener('voiceschanged', update)
    }
  }, [])
  const audio = [...clips.values()].some((c) => c.size > 0)
  const sys = !!koreanVoice()
  return { audio, voice: sys, any: audio || sys, canSpeak }
}
