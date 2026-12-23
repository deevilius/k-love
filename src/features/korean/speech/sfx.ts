/**
 * Kleine Soundeffekte (richtig, falsch, Combo, Aufstieg) – mit WebAudio erzeugt, ohne Dateien.
 * Leise und kurz; abschaltbar über die Einstellung „Töne“.
 */

type Sfx = 'correct' | 'wrong' | 'combo' | 'levelup' | 'tap'

let enabled = true
let ctx: AudioContext | undefined

export function setSfx(on: boolean | undefined) {
  enabled = on !== false
}

function audio(): AudioContext | undefined {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return undefined
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Platzende Bonbons: mit jedem Schritt einer Kaskade ein Stück höher */
export function playPop(step: number) {
  const a = enabled ? audio() : undefined
  if (!a) return
  const f = 440 * 2 ** (Math.min(step, 8) / 6)
  tone(a, f, 0, 0.09, 'sine', 0.05)
  tone(a, f * 1.5, 0.05, 0.1, 'sine', 0.035)
}

/** Ein Ton: Frequenz, Start (s, relativ), Dauer (s) */
function tone(a: AudioContext, freq: number, start: number, dur: number, type: OscillatorType = 'sine', volume = 0.07) {
  const t = a.currentTime + start
  const osc = a.createOscillator()
  const gain = a.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(gain).connect(a.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

export function playSfx(kind: Sfx) {
  if (!enabled) return
  const a = audio()
  if (!a) return
  switch (kind) {
    case 'correct':
      tone(a, 880, 0, 0.12)
      tone(a, 1320, 0.08, 0.18)
      break
    case 'wrong':
      tone(a, 220, 0, 0.22, 'triangle', 0.06)
      break
    case 'combo':
      ;[660, 880, 1100, 1320].forEach((f, i) => tone(a, f, i * 0.06, 0.12, 'sine', 0.05))
      break
    case 'levelup':
      ;[523, 659, 784, 1046].forEach((f, i) => tone(a, f, i * 0.11, 0.25, 'triangle', 0.07))
      tone(a, 1568, 0.45, 0.4, 'sine', 0.05)
      break
    case 'tap':
      tone(a, 1200, 0, 0.05, 'sine', 0.03)
      break
  }
}
