/**
 * Koreanische Aussprache.
 * 1. Mitgelieferte Aufnahmen (public/audio/ko/<Stimme>, erzeugt mit `npm run audio`) – offline, ohne Installation,
 *    wahlweise weiblich oder männlich (Einstellung `koVoice`).
 * 2. Sonst die lokale KI-Stimme, falls heruntergeladen (Antworten im KI-Gespräch, eigene Drama-Titel) – klingt wie die Aufnahmen.
 * 3. Sonst die koreanische Windows-Stimme, falls installiert.
 * 4. Sonst bleibt es still.
 */
import { useEffect, useState } from 'react'
import { DEFAULT_SPEECH_VOICE, SPEECH_VOICES, clipDir, clipId, type SpeechVoice } from './clip'
import { duckBgm } from '../../music'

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

/** Welche Stimme hat eine Aufnahme dieses Texts? Erst die gewünschte (sonst die gewählte), dann die andere. */
function clipVoice(text: string, prefer: SpeechVoice = voice): SpeechVoice | undefined {
  const id = clipId(text)
  return [prefer, ...SPEECH_VOICES.filter((v) => v !== prefer)].find((v) => clips.get(v)?.has(id))
}

export const hasClip = (text: string) => !!clipVoice(text)

/** Adresse der Aufnahme eines Texts (für den Vergleich beim Nachsprechen) */
export function clipUrl(text: string, prefer?: SpeechVoice): string | undefined {
  const v = clipVoice(text, prefer)
  return v && `${clipDir(v)}/${clipId(text)}.mp3`
}

// ---------- KI-Stimme ----------

/** Längster Text, den die KI-Stimme annimmt */
const AI_MAX = 200
let aiVoice = false
/** Fertig gesprochene Sätze, damit „nochmal anhören“ sofort klappt */
const spoken = new Map<string, string>()
const SPOKEN_MAX = 30

/** Ist die KI-Stimme heruntergeladen? (setzt ki.ts) */
export function setAiVoice(on: boolean) {
  if (on === aiVoice) return
  aiVoice = on
  notify()
}
const aiCanSpeak = (text: string) => aiVoice && text.length <= AI_MAX && /[가-힣]/.test(text)

async function aiUrl(text: string, v: SpeechVoice): Promise<string> {
  const key = `${v}:${text}`
  const known = spoken.get(key)
  if (known) return known
  const url = URL.createObjectURL(new Blob([await window.klove!.ki.sprechen(text, v)], { type: 'audio/wav' }))
  spoken.set(key, url)
  if (spoken.size > SPOKEN_MAX) {
    const [oldest, old] = spoken.entries().next().value!
    spoken.delete(oldest)
    URL.revokeObjectURL(old)
  }
  return url
}

/** Lässt sich dieser Text gerade aussprechen? */
export const canSpeak = (text: string) => hasClip(text) || aiCanSpeak(text) || !!koreanVoice()

let current: HTMLAudioElement | null = null
/** Lautstärke der Hintergrundmusik während des Vorlesens */
const SPEECH_DUCK = 0.3

export interface SpeakOptions {
  /** Langsamer (🐢) – gleiche Tonhöhe, nur gedehnt */
  slow?: boolean
  /** Diese Stimme bevorzugen (Dialoge mit zwei Stimmen) */
  voice?: SpeechVoice
  /** Wird aufgerufen, wenn das Vorlesen fertig ist */
  onEnd?: () => void
}

/** Langsam vorlesen: 75 % Tempo */
export const SLOW_RATE = 0.75

/** Zählt jede Anfrage: Kommt die KI-Stimme zu spät, weil schon etwas anderes gesprochen wird, bleibt sie still */
let request = 0

export function speakKorean(text: string, opts: SpeakOptions = {}) {
  const mine = ++request
  const url = clipUrl(text, opts.voice)
  if (url) return playUrl(url, opts)
  if (!aiCanSpeak(text)) return speakSystem(text, opts)
  current?.pause()
  synth()?.cancel()
  aiUrl(text, opts.voice ?? voice).then(
    (u) => mine === request && playUrl(u, opts),
    () => mine === request && speakSystem(text, opts),
  )
}

function playUrl(url: string, opts: SpeakOptions) {
  synth()?.cancel()
  current?.pause()
  const a = new Audio(url)
  if (opts.slow) {
    a.playbackRate = SLOW_RATE
    a.preservesPitch = true
  }
  if (opts.onEnd) a.addEventListener('ended', opts.onEnd, { once: true })
  // Hintergrundmusik leiser, solange vorgelesen wird
  const unduck = () => current === a && duckBgm('speech', null)
  for (const ev of ['ended', 'pause', 'error']) a.addEventListener(ev, unduck)
  current = a
  duckBgm('speech', SPEECH_DUCK)
  void a.play().catch(unduck)
}

function speakSystem(text: string, opts: SpeakOptions) {
  const s = synth()
  const sys = koreanVoice()
  if (!s || !sys) return
  current?.pause()
  s.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.voice = sys
  u.lang = sys.lang
  u.rate = opts.slow ? 0.55 : 0.8
  current = null
  duckBgm('speech', SPEECH_DUCK)
  const unduck = () => current === null && !s.speaking && duckBgm('speech', null)
  u.onend = () => {
    unduck()
    opts.onEnd?.()
  }
  u.onerror = unduck
  s.speak(u)
}

/** Vorlesen anhalten */
export function stopSpeaking() {
  request++
  current?.pause()
  synth()?.cancel()
  duckBgm('speech', null)
}

// ---------- Automatisch vorlesen ----------

let autoplay = true

/** Einstellung „Automatisch vorlesen“ (Lernkarten und Auflösungen) – Hörübungen spielen immer ab */
export function setAutoplay(on: boolean | undefined) {
  autoplay = on !== false
}

/** Vorlesen, sofern „Automatisch vorlesen“ an ist */
export function speakAuto(text: string, opts?: SpeakOptions) {
  if (autoplay) speakKorean(text, opts)
}

/**
 * Stand der Sprachausgabe für die Oberfläche; aktualisiert sich, sobald Aufnahmen-Listen geladen sind,
 * die Stimme wechselt oder Windows die Stimmen nachlädt.
 * - audio: es gibt mitgelieferte Aufnahmen
 * - ai: die KI-Stimme ist heruntergeladen
 * - voice: die koreanische Windows-Stimme ist installiert
 */
export function useSpeech(): { audio: boolean; ai: boolean; voice: boolean; any: boolean; canSpeak: (text: string) => boolean } {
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
  return { audio, ai: aiVoice, voice: sys, any: audio || aiVoice || sys, canSpeak }
}
