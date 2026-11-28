import { useSyncExternalStore } from 'react'
import { startLofi } from './lofi'

/**
 * Hintergrundmusik: läuft ab dem Start dauerhaft, solange K-Love offen ist –
 * bis du stummschaltest, stoppst oder einen OST-Song startest.
 * Quelle: der eingebaute Lofi-Song (in Schleife) oder ein koreanisches Internetradio.
 * Ist das Radio nicht erreichbar (offline, Sender weg), springt der Lofi-Song ein.
 */

export interface Station {
  id: string
  name: string
  about: string
  url: string
}

/**
 * Nur Sender mit festen HTTPS-Adressen und MP3/AAC (kein HLS). Die großen Sender (KBS, MBC, SBS)
 * verteilen ablaufende Token-Links und lassen sich deshalb nicht dauerhaft eintragen.
 * Neue Hosts auch in der CSP (vite.config.ts → media-src) freigeben.
 */
export const STATIONS: Station[] = [
  { id: 'yojosuknam', name: 'yojosuknam Radio', about: 'Koreanischer Lofi, Jazz und Gugak – ruhig', url: 'https://stream.yojosuknam.com/live.mp3' },
  { id: 'bigb-kpop', name: 'Big B Radio · K-Pop', about: 'K-Pop rund um die Uhr', url: 'https://antares.dribbcast.com/proxy/kpop?mp=/s' },
  { id: 'listenmoe-kpop', name: 'LISTEN.moe · K-Pop', about: 'K-Pop, von Fans zusammengestellt', url: 'https://listen.moe/kpop/fallback' },
]

export type BgmSource = 'lofi' | (typeof STATIONS)[number]['id']

const KEY = 'klove.introMusic' // an/aus – Schlüssel von der früheren Startmusik übernommen
const SOURCE_KEY = 'klove.bgmSource'
const VOLUME_KEY = 'klove.bgmVolume'
/** Radio-Lautstärke bei mittlerer Reglerstellung (Streams sind laut gemastert) */
const RADIO_VOLUME = 0.25
/** So lange darf ein Sender zum Verbinden brauchen, bevor der Lofi-Song einspringt */
const CONNECT_TIMEOUT = 12_000

// ---------- Einstellungen ----------

export const bgmEnabled = () => localStorage.getItem(KEY) !== 'off'
export function setBgmEnabled(on: boolean) {
  localStorage.setItem(KEY, on ? 'on' : 'off')
  if (!on) stopBgm()
  emit()
}

export function bgmSource(): BgmSource {
  const s = localStorage.getItem(SOURCE_KEY)
  return s === 'lofi' || STATIONS.some((st) => st.id === s) ? (s as BgmSource) : STATIONS[0].id
}
export function setBgmSource(s: BgmSource) {
  localStorage.setItem(SOURCE_KEY, s)
  if (state.status !== 'off') playBgm() // gleich umschalten
  else emit()
}

export const stationOf = (s: BgmSource) => STATIONS.find((st) => st.id === s)

/** Alle Quellen in Reihenfolge (für ⏮/⏭ im Player) */
export const SOURCES: BgmSource[] = [...STATIONS.map((st) => st.id), 'lofi']

/** Nächster/vorheriger Sender */
export function stepBgmSource(dir: 1 | -1) {
  const i = SOURCES.indexOf(bgmSource())
  setBgmSource(SOURCES[(i + dir + SOURCES.length) % SOURCES.length])
  if (state.status === 'off') playBgm()
}

/** Lautstärke 0–1 (Regler); 0.5 = Standard */
export function bgmVolume() {
  const v = Number(localStorage.getItem(VOLUME_KEY))
  return localStorage.getItem(VOLUME_KEY) !== null && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5
}
export function setBgmVolume(v: number) {
  localStorage.setItem(VOLUME_KEY, String(Math.min(1, Math.max(0, v))))
  voice?.setLevel(level())
  emit()
}

// ---------- Zustand + Abo für die UI ----------

export interface BgmState {
  status: 'off' | 'connecting' | 'playing'
  /** Was gerade wirklich läuft (bei Ausfall des Radios: 'lofi') */
  playing?: BgmSource
  /** Das Radio war nicht erreichbar, der Lofi-Song ist eingesprungen */
  fallback: boolean
  /** Im Player pausiert – die Leiste bleibt sichtbar, damit es weitergehen kann */
  paused: boolean
}

interface Voice {
  stop(immediate?: boolean): void
  setLevel(level: number): void
}

let state: BgmState = { status: 'off', fallback: false, paused: false }
let voice: Voice | null = null
/** Jede Wiedergabe bekommt eine Nummer – Rückrufe einer alten Wiedergabe werden ignoriert */
let run = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l))
const set = (patch: Partial<BgmState>) => {
  state = { ...state, ...patch }
  emit()
}

export const getBgm = () => state
export const useBgm = () => useSyncExternalStore(subscribe, getBgm)
export const useBgmEnabled = () => useSyncExternalStore(subscribe, bgmEnabled)
export const useBgmSource = () => useSyncExternalStore(subscribe, bgmSource)
export const useBgmVolume = () => useSyncExternalStore(subscribe, bgmVolume)
export const isBgmPlaying = () => state.status !== 'off'
/** Radio-Leiste unten zeigen? (läuft oder ist pausiert) */
export const bgmBarVisible = (s: BgmState = state) => s.status !== 'off' || s.paused

// ---------- Leiser stellen (Vorlesen, Mikrofon) ----------

const ducks = new Map<string, number>()
/** Gesamtpegel: Regler (0.5 → 1) × leiseste Absenkung */
const level = () => bgmVolume() * 2 * Math.min(1, ...ducks.values())

/** Musik leiser (0–1) bzw. mit null wieder normal. Mehrere Gründe gleichzeitig: der leiseste gilt. */
export function duckBgm(reason: string, to: number | null) {
  if (to === null) ducks.delete(reason)
  else ducks.set(reason, to)
  voice?.setLevel(level())
}

// ---------- Abspielen ----------

let autoStarted = false
/** Einmal pro App-Start (StrictMode ruft Effekte doppelt auf) */
export function playBgmOnStartup() {
  if (autoStarted || !bgmEnabled()) return
  autoStarted = true
  playBgm()
}

export function stopBgm(immediate = false) {
  run++
  voice?.stop(immediate)
  voice = null
  if (state.status !== 'off' || state.paused) set({ status: 'off', playing: undefined, fallback: false, paused: false })
}

/** Pausieren (Player-Leiste): stoppt, die Leiste bleibt aber da */
export function pauseBgm() {
  stopBgm()
  set({ paused: true })
}

export function playBgm() {
  stopBgm(true)
  const id = run
  const st = stationOf(bgmSource())
  if (st) playRadio(id, st)
  else playLofi(id, false)
}

/** Lofi-Song in Schleife */
function playLofi(id: number, fallback: boolean) {
  const loop = () => {
    if (id !== run) return
    voice = startLofi(loop, level())
    if (!voice) return stopBgm(true)
  }
  loop()
  set({ status: 'playing', playing: 'lofi', fallback })
}

function playRadio(id: number, st: Station) {
  const a = new Audio()
  a.preload = 'none'
  const vol = (l: number) => Math.min(1, RADIO_VOLUME * l)
  let target = vol(level())
  let fade: ReturnType<typeof setInterval> | undefined
  const fadeTo = (to: number, ms: number, then?: () => void) => {
    clearInterval(fade)
    const from = a.volume
    const t0 = performance.now()
    fade = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms)
      a.volume = from + (to - from) * k
      if (k === 1) {
        clearInterval(fade)
        then?.()
      }
    }, 50)
  }

  let dead = false
  const release = () => {
    dead = true
    clearTimeout(timeout)
    clearInterval(fade)
    unlock()
    a.removeAttribute('src')
    a.load() // Verbindung zum Sender wirklich schließen
  }
  const fail = () => {
    if (dead || id !== run) return
    release()
    playLofi(id, true)
  }

  // Autoplay blockiert (nur im Browser, Electron erlaubt es): beim ersten Klick/Tastendruck starten
  const resume = () => void a.play().catch(fail)
  const unlock = () => {
    window.removeEventListener('pointerdown', resume, true)
    window.removeEventListener('keydown', resume, true)
  }

  const timeout = setTimeout(fail, CONNECT_TIMEOUT)
  a.addEventListener('playing', () => {
    clearTimeout(timeout)
    if (id === run) set({ status: 'playing' })
    fadeTo(target, 2000)
  })
  a.addEventListener('error', fail)
  a.addEventListener('ended', fail) // Sender hat die Verbindung beendet

  a.volume = 0
  a.src = st.url
  a.play().catch((e: unknown) => {
    if (e instanceof DOMException && e.name === 'NotAllowedError') {
      window.addEventListener('pointerdown', resume, { capture: true, once: true })
      window.addEventListener('keydown', resume, { capture: true, once: true })
    } else fail()
  })

  voice = {
    stop(immediate = false) {
      if (dead) return
      if (immediate || a.paused) return release()
      clearTimeout(timeout)
      fadeTo(0, 800, release)
    },
    setLevel(l) {
      target = vol(l)
      if (!dead && !a.paused) fadeTo(target, 400)
    },
  }
  set({ status: 'connecting', playing: st.id, fallback: false })
}

/** Kurzbeschreibung für Tooltips: was läuft gerade? */
export function bgmTitle(s: BgmState = state) {
  if (s.status === 'off') return 'Keine Musik'
  if (s.playing === 'lofi') return s.fallback ? 'Radio nicht erreichbar – Lofi läuft' : 'Lofi läuft'
  const name = stationOf(s.playing ?? 'lofi')?.name ?? 'Radio'
  return s.status === 'connecting' ? `Verbinde mit ${name} …` : `📻 ${name}`
}

/** Header-Knopf: läuft Musik → stoppen und stummschalten; sonst einschalten und abspielen */
export function toggleBgm() {
  if (isBgmPlaying()) setBgmEnabled(false)
  else {
    setBgmEnabled(true)
    playBgm()
  }
}
