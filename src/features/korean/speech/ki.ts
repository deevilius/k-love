/** Stand der lokalen KI für die Oberfläche (die Arbeit macht electron/ki.cjs). Im Browser gibt es sie nicht. */
import { useSyncExternalStore } from 'react'
import type { KiStand } from '../../../electron'
import { setAiVoice } from './speech'

let stand: KiStand | undefined
const listeners = new Set<() => void>()
let started = false

function set(s: KiStand) {
  stand = s
  setAiVoice(s.status === 'bereit')
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  if (!started && window.klove?.ki) {
    started = true
    window.klove.ki.onStand(set)
    void window.klove.ki.status().then(set)
  }
  return () => void listeners.delete(cb)
}

/** undefined: nicht in der Desktop-App oder noch nicht bekannt */
export const useKi = () => useSyncExternalStore(subscribe, () => stand)

export const formatGb = (bytes: number) => `${(bytes / 1e9).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} GB`

/** Electron stellt Fehlern aus dem Hauptprozess einen technischen Vorspann voran */
export const kiError = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
