import { useSyncExternalStore } from 'react'
import { startLofi } from './lofi'
import { startXmasSong } from './xmasSong'
import { getPref, setPref } from '../../../shared/prefs'

/**
 * Musik außerhalb der OST-Songs, in zwei Ebenen:
 *
 * - **Lofi (Hintergrund)**: der eingebaute Song in Schleife. Startet mit der App, ohne Player-Leiste,
 *   an/aus über 🔊 oben. Er macht Platz, solange Radio oder ein OST-Song läuft, und spielt danach weiter.
 * - **Radio (Vordergrund)**: koreanische Internetradios, nur auf Wunsch (Musik → 📻 Radio).
 *   Erscheint unten im Player.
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

export const stationOf = (id: string | undefined) => STATIONS.find((st) => st.id === id)

const LOFI_KEY = 'klove.introMusic' // an/aus – Schlüssel von der früheren Startmusik übernommen
const LOFI_VOLUME_KEY = 'klove.bgmVolume'
const RADIO_KEY = 'klove.radioStation'
const RADIO_VOLUME_KEY = 'klove.radioVolume'
/** Radio-Lautstärke bei mittlerer Reglerstellung (Streams sind laut gemastert) */
const RADIO_VOLUME = 0.25
/** So lange darf ein Sender zum Verbinden brauchen */
const CONNECT_TIMEOUT = 12_000

// ---------- Abo für die UI ----------

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l))

function readVolume(key: string) {
  const raw = getPref(key)
  const v = Number(raw)
  return raw !== null && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5
}

// ---------- Leiser stellen (Vorlesen, Mikrofon) – gilt für Lofi und Radio ----------

const ducks = new Map<string, number>()
const duckLevel = () => Math.min(1, ...ducks.values())

/** Musik leiser (0–1) bzw. mit null wieder normal. Mehrere Gründe gleichzeitig: der leiseste gilt. */
export function duckBgm(reason: string, to: number | null) {
  if (to === null) ducks.delete(reason)
  else ducks.set(reason, to)
  lofiVoice?.setLevel(lofiLevel())
  radioVoice?.setLevel(radioLevel())
}

interface Voice {
  stop(immediate?: boolean): void
  setLevel(level: number): void
}

// =====================================================================
// Lofi – Hintergrund
// =====================================================================

export const lofiEnabled = () => getPref(LOFI_KEY) !== 'off'
export const lofiVolume = () => readVolume(LOFI_VOLUME_KEY)
/** Regler (0.5 → 1) × leiseste Absenkung */
const lofiLevel = () => lofiVolume() * 2 * duckLevel()

let lofiVoice: Voice | null = null
let lofiRun = 0
/** Gründe, warum Lofi gerade schweigt (Radio läuft, OST läuft) */
const holds = new Set<string>()
let started = false

export function setLofiEnabled(on: boolean) {
  setPref(LOFI_KEY, on ? 'on' : 'off')
  started = true // ab jetzt gilt die Einstellung, auch ohne Startaufruf
  syncLofi()
}

export function setLofiVolume(v: number) {
  setPref(LOFI_VOLUME_KEY, String(Math.min(1, Math.max(0, v))))
  lofiVoice?.setLevel(lofiLevel())
  emit()
}

/** Radio oder OST übernimmt (true) bzw. gibt wieder frei (false) */
export function holdLofi(reason: 'radio' | 'ost', on: boolean) {
  if (holds.has(reason) === on) return
  if (on) holds.add(reason)
  else holds.delete(reason)
  syncLofi()
}

/** Einmal pro App-Start (StrictMode ruft Effekte doppelt auf) */
export function startBgmOnStartup() {
  if (started) return
  started = true
  syncLofi()
}

/** Weihnachtszauber: Weihnachtssong statt Lofi-Song (wechselt sofort, falls gerade Musik läuft) */
let xmasMusic = false
export function setXmasMusic(on: boolean) {
  if (xmasMusic === on) return
  xmasMusic = on
  if (!lofiVoice) return emit()
  lofiRun++
  lofiVoice.stop()
  lofiVoice = null
  syncLofi()
}

// Entwicklung: Beim Neuladen dieses Moduls (Hot-Reload) den alten Song beenden,
// sonst spielt er weiter, während das neue Modul einen zweiten startet.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    lofiRun++
    lofiVoice?.stop(true)
    lofiVoice = null
  })
}

/** Header-Knopf */
export const toggleLofi = () => setLofiEnabled(!lofiEnabled())

/** Soll Lofi gerade laufen? */
const lofiWanted = () => started && lofiEnabled() && holds.size === 0

function syncLofi() {
  const want = lofiWanted()
  if (want && !lofiVoice) {
    const id = ++lofiRun
    const loop = () => {
      if (id !== lofiRun) return
      lofiVoice = (xmasMusic ? startXmasSong : startLofi)(loop, lofiLevel())
    }
    loop()
  } else if (!want && lofiVoice) {
    lofiRun++
    lofiVoice.stop()
    lofiVoice = null
  }
  emit()
}

export interface LofiState {
  enabled: boolean
  /** gerade hörbar */
  playing: boolean
  /** eingeschaltet, macht aber gerade Platz für Radio/OST */
  held: boolean
  /** Weihnachtszauber: es läuft (bzw. liefe) die Weihnachtsmelodie */
  xmas: boolean
}
let lofiSnap: LofiState = { enabled: true, playing: false, held: false, xmas: false }
const getLofi = () => {
  const next = { enabled: lofiEnabled(), playing: !!lofiVoice, held: lofiEnabled() && holds.size > 0, xmas: xmasMusic }
  if (next.enabled !== lofiSnap.enabled || next.playing !== lofiSnap.playing || next.held !== lofiSnap.held || next.xmas !== lofiSnap.xmas) lofiSnap = next
  return lofiSnap
}
export const useLofi = () => useSyncExternalStore(subscribe, getLofi)
export const useLofiVolume = () => useSyncExternalStore(subscribe, lofiVolume)

// =====================================================================
// Radio – Vordergrund
// =====================================================================

export interface RadioState {
  status: 'off' | 'connecting' | 'playing'
  /** Sender, der läuft oder zuletzt lief */
  station: string
  /** Im Player pausiert – die Leiste bleibt sichtbar, damit es weitergehen kann */
  paused: boolean
  /** Sender war nicht erreichbar */
  error?: string
}

const lastStation = () => (stationOf(getPref(RADIO_KEY) ?? '') ?? STATIONS[0]).id
let radio: RadioState = { status: 'off', station: lastStation(), paused: false }
let radioVoice: Voice | null = null
/** Jede Wiedergabe bekommt eine Nummer – Rückrufe einer alten Wiedergabe werden ignoriert */
let radioRun = 0

const setRadio = (patch: Partial<RadioState>) => {
  radio = { ...radio, ...patch }
  // pausiert zählt als „Radio aktiv“: Lofi soll nicht in die Pause hineinspielen
  holdLofi('radio', radioBarVisible(radio))
  emit()
}

export const getRadio = () => radio
export const useRadio = () => useSyncExternalStore(subscribe, getRadio)
export const radioVolume = () => readVolume(RADIO_VOLUME_KEY)
export const useRadioVolume = () => useSyncExternalStore(subscribe, radioVolume)
const radioLevel = () => radioVolume() * 2 * duckLevel()

export function setRadioVolume(v: number) {
  setPref(RADIO_VOLUME_KEY, String(Math.min(1, Math.max(0, v))))
  radioVoice?.setLevel(radioLevel())
  emit()
}

/** Radio-Leiste unten zeigen? (läuft oder ist pausiert) */
export const radioBarVisible = (s: RadioState = radio) => s.status !== 'off' || s.paused

function releaseRadio(immediate: boolean) {
  radioRun++
  radioVoice?.stop(immediate)
  radioVoice = null
}

export function stopRadio(immediate = false) {
  releaseRadio(immediate)
  if (radioBarVisible() || radio.error) setRadio({ status: 'off', paused: false, error: undefined })
}

/** Pausieren (Player-Leiste): stoppt, die Leiste bleibt aber da */
export function pauseRadio() {
  releaseRadio(false)
  setRadio({ status: 'off', paused: true })
}

/** Sender abspielen (ohne Angabe: der zuletzt gewählte) */
export function playRadio(stationId: string = radio.station) {
  const st = stationOf(stationId) ?? STATIONS[0]
  releaseRadio(true)
  setPref(RADIO_KEY, st.id)
  const id = radioRun
  radioVoice = connect(st, () => {
    if (id !== radioRun) return
    radioVoice = null
    setRadio({ status: 'off', paused: false, error: `${st.name} ist gerade nicht erreichbar.` })
  }, () => id === radioRun && setRadio({ status: 'playing' }))
  setRadio({ status: 'connecting', station: st.id, paused: false, error: undefined })
}

/** Nächster/vorheriger Sender */
export function stepRadio(dir: 1 | -1) {
  const i = STATIONS.findIndex((st) => st.id === radio.station)
  playRadio(STATIONS[(i + dir + STATIONS.length) % STATIONS.length].id)
}

function connect(st: Station, onFail: () => void, onPlaying: () => void): Voice {
  const a = new Audio()
  a.preload = 'none'
  const vol = (l: number) => Math.min(1, RADIO_VOLUME * l)
  let target = vol(radioLevel())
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
    if (dead) return
    release()
    onFail()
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
    onPlaying()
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

  return {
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
}
