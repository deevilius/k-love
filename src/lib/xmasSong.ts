/**
 * Weihnachtssong für den Weihnachtszauber – eigenes Arrangement, kein Lofi:
 * „Jingle Bells“ (J. Pierpont, 1857 – gemeinfrei) mit Strophe und zwei Refrains,
 * gespielt von Spieluhr und Glockenspiel, dazu Schlittenglöckchen, gezupfter Bass,
 * weiche Akkorde und etwas Hall. Komplett per Web Audio erzeugt (keine Datei).
 * Ein Durchlauf dauert ≈ 2 min, blendet ein und aus und lässt sich nahtlos wiederholen.
 */
import { controlVoice, noiseBuffer, type LofiVoice } from './lofi'

const BPM = 112
const BEAT = 60 / BPM
const BAR = BEAT * 4
const VOLUME = 0.35

/** [Beat im Abschnitt, MIDI-Note, Länge in Beats] */
type Note = [number, number, number]

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)
const bar = (n: number, notes: Note[]): Note[] => notes.map(([b, m, l]) => [n * 4 + b, m, l])

// Melodietöne
const G4 = 67, A4 = 69, B4 = 71, C5 = 72, D5 = 74, E5 = 76, F5 = 77, G5 = 79, A5 = 81

/** Strophe: „Dashing through the snow …“ */
const VERSE: Note[] = [
  ...bar(0, [[0, G4, 1], [1, E5, 1], [2, D5, 1], [3, C5, 1]]),
  ...bar(1, [[0, G4, 3], [3, G4, 0.5], [3.5, G4, 0.5]]),
  ...bar(2, [[0, G4, 1], [1, E5, 1], [2, D5, 1], [3, C5, 1]]),
  ...bar(3, [[0, A4, 4]]),
  ...bar(4, [[0, A4, 1], [1, F5, 1], [2, E5, 1], [3, D5, 1]]),
  ...bar(5, [[0, B4, 4]]),
  ...bar(6, [[0, G5, 1], [1, G5, 1], [2, F5, 1], [3, D5, 1]]),
  ...bar(7, [[0, E5, 4]]),
  ...bar(8, [[0, G4, 1], [1, E5, 1], [2, D5, 1], [3, C5, 1]]),
  ...bar(9, [[0, G4, 3], [3, G4, 0.5], [3.5, G4, 0.5]]),
  ...bar(10, [[0, G4, 1], [1, E5, 1], [2, D5, 1], [3, C5, 1]]),
  ...bar(11, [[0, A4, 3], [3, A4, 1]]),
  ...bar(12, [[0, A4, 1], [1, F5, 1], [2, E5, 1], [3, D5, 1]]),
  ...bar(13, [[0, G5, 1], [1, G5, 1], [2, G5, 1], [3, G5, 1]]),
  ...bar(14, [[0, A5, 1], [1, G5, 1], [2, F5, 1], [3, D5, 1]]),
  ...bar(15, [[0, C5, 2]]),
]

/** Refrain: „Jingle bells, jingle bells …“ */
const CHORUS: Note[] = [0, 8].flatMap((o) => [
  ...bar(o + 0, [[0, E5, 1], [1, E5, 1], [2, E5, 2]]),
  ...bar(o + 1, [[0, E5, 1], [1, E5, 1], [2, E5, 2]]),
  ...bar(o + 2, [[0, E5, 1], [1, G5, 1], [2, C5, 1.5], [3.5, D5, 0.5]]),
  ...bar(o + 3, [[0, E5, 4]]),
  ...bar(o + 4, [[0, F5, 1], [1, F5, 1], [2, F5, 1.5], [3.5, F5, 0.5]]),
  ...bar(o + 5, [[0, F5, 1], [1, E5, 1], [2, E5, 1], [3, E5, 0.5], [3.5, E5, 0.5]]),
  ...(o === 0
    ? [...bar(6, [[0, E5, 1], [1, D5, 1], [2, D5, 1], [3, E5, 1]]), ...bar(7, [[0, D5, 2], [2, G5, 2]])]
    : [...bar(14, [[0, G5, 1], [1, G5, 1], [2, F5, 1], [3, D5, 1]]), ...bar(15, [[0, C5, 4]])]),
])

// Akkorde: [Bass-Grundton, Bass-Quinte, Akkordtöne]
type Chord = [number, number, number[]]
const C: Chord = [36, 43, [60, 64, 67]]
const F: Chord = [41, 36, [60, 65, 69]]
const G7: Chord = [43, 38, [59, 62, 65, 67]]
const D7: Chord = [38, 45, [57, 60, 62, 66]]
const VERSE_CHORDS = [C, C, C, F, F, G7, G7, C, C, C, C, F, F, G7, G7, C]
const CHORUS_CHORDS = [C, C, C, C, F, C, D7, G7, C, C, C, C, F, C, G7, C]

// Ablauf in Takten
const INTRO = 2
const VERSE_AT = INTRO
const CHORUS1_AT = VERSE_AT + 16
const CHORUS2_AT = CHORUS1_AT + 16
const OUTRO_AT = CHORUS2_AT + 16
const BARS = OUTRO_AT + 3
const DUR = BARS * BAR

/** Akkord für einen Takt (Intro und Schluss auf C) */
function chordAt(b: number): Chord {
  if (b >= VERSE_AT && b < CHORUS1_AT) return VERSE_CHORDS[b - VERSE_AT]
  if (b >= CHORUS1_AT && b < OUTRO_AT) return CHORUS_CHORDS[(b - CHORUS1_AT) % 16]
  return C
}

/** Spielt den Weihnachtssong einmal; onEnded kommt nach dem letzten Ton (nicht nach stop()) */
export function startXmasSong(onEnded: () => void, level = 1): LofiVoice | null {
  let ctx: AudioContext
  try {
    ctx = new AudioContext()
  } catch {
    return null
  }

  // Signalweg: Instrumente → Bus → (trocken + Hall) → Master → Ducking → Lautsprecher
  const duck = ctx.createGain()
  duck.gain.value = level
  duck.connect(ctx.destination)
  const master = ctx.createGain()
  master.connect(duck)
  const bus = ctx.createGain()
  bus.connect(master)
  const reverb = ctx.createConvolver()
  reverb.buffer = hallImpulse(ctx, 2.4)
  const wet = ctx.createGain()
  wet.gain.value = 0.28
  bus.connect(reverb).connect(wet).connect(master)
  // Akkorde gedämpft, damit die Melodie vorne bleibt
  const padFilter = ctx.createBiquadFilter()
  padFilter.type = 'lowpass'
  padFilter.frequency.value = 1500
  padFilter.connect(bus)

  const noise = noiseBuffer(ctx)
  const t0 = ctx.currentTime + 0.15
  const end = t0 + DUR

  master.gain.setValueAtTime(0, t0)
  master.gain.linearRampToValueAtTime(VOLUME, t0 + 1.2)
  master.gain.setValueAtTime(VOLUME, end - 3)
  master.gain.linearRampToValueAtTime(0, end)

  // Stummer Taktgeber: sein Ende markiert das Songende
  const clock = ctx.createOscillator()
  const silent = ctx.createGain()
  silent.gain.value = 0
  clock.connect(silent).connect(ctx.destination)
  clock.start(t0)
  clock.stop(end)

  /** Glockenartiger Ton aus Teiltönen: [Verhältnis, Anteil, Ausklingzeit in s] */
  const bell = (midi: number, at: number, gain: number, partials: [number, number, number][], maxDecay: number) => {
    for (const [ratio, amp, decay] of partials) {
      const d = Math.min(decay, maxDecay)
      const o = ctx.createOscillator()
      o.frequency.value = hz(midi) * ratio
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(gain * amp, at + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, at + d)
      o.connect(g).connect(bus)
      o.start(at)
      o.stop(at + d + 0.05)
    }
  }
  const musicBox = (midi: number, at: number, len: number, gain = 0.1) =>
    bell(midi, at, gain, [[1, 1, 1.8], [2, 0.35, 1], [3, 0.12, 0.5], [4.2, 0.05, 0.25]], Math.max(0.6, len * BEAT + 0.5))
  const glock = (midi: number, at: number, gain = 0.05) =>
    bell(midi, at, gain, [[1, 1, 1.3], [2.76, 0.25, 0.4], [5.4, 0.1, 0.15]], 1.3)

  const pad = (notes: number[], at: number, len: number) => {
    for (const n of notes) {
      const o = ctx.createOscillator()
      o.type = 'triangle'
      o.frequency.value = hz(n)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(0.03, at + 0.25)
      g.gain.setValueAtTime(0.03, at + len - 0.3)
      g.gain.linearRampToValueAtTime(0, at + len)
      o.connect(g).connect(padFilter)
      o.start(at)
      o.stop(at + len + 0.05)
    }
  }

  const bass = (midi: number, at: number) => {
    for (const [type, gain] of [['sine', 0.2], ['triangle', 0.06]] as const) {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = hz(midi)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(gain, at + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, at + BEAT * 1.6)
      o.connect(g).connect(bus)
      o.start(at)
      o.stop(at + BEAT * 1.7)
    }
  }

  /** Schlittenglöckchen: zwei kurz versetzte, helle Rausch-Klicks */
  const sleigh = (at: number, gain: number) => {
    for (const off of [0, 0.018]) {
      const s = ctx.createBufferSource()
      s.buffer = noise
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 7500 + off * 40000
      bp.Q.value = 2.5
      const g = ctx.createGain()
      g.gain.setValueAtTime(gain, at + off)
      g.gain.exponentialRampToValueAtTime(0.0001, at + off + 0.14)
      s.connect(bp).connect(g).connect(bus)
      s.start(at + off, Math.random() * 1.5)
      s.stop(at + off + 0.16)
    }
  }

  // Begleitung: Akkorde, Bass auf 1 und 3, Glöckchen in Achteln (Betonung auf 2 und 4)
  for (let b = 0; b < BARS; b++) {
    const tb = t0 + b * BAR
    const [root, fifth, notes] = chordAt(b)
    const last = b === BARS - 1
    if (b < OUTRO_AT) {
      pad(notes, tb, BAR)
      bass(root, tb)
      bass(fifth, tb + 2 * BEAT)
      for (let e = 0; e < 8; e++) sleigh(tb + (e / 2) * BEAT, e === 2 || e === 6 ? 0.07 : e % 2 ? 0.02 : 0.035)
    } else if (b === OUTRO_AT) {
      // Schluss: C-Akkord klingt aus, Glockenspiel läuft abwärts
      pad(notes, tb, BAR * 2.5)
      bass(root, tb)
      ;[84, 79, 76, 72].forEach((m, i) => glock(m, tb + i * BEAT, 0.045))
      sleigh(tb, 0.06)
    } else if (!last) {
      musicBox(C5, tb, 4, 0.07)
      musicBox(60, tb, 4, 0.05)
    }
  }

  // Intro: Glockenspiel-Arpeggio aufwärts
  ;[60, 64, 67, 72, 76, 79, 84, 79].forEach((m, i) => glock(m, t0 + i * BEAT, 0.04))

  // Melodie: Strophe und erster Refrain auf der Spieluhr, im zweiten Refrain mit Glockenspiel darüber
  const play = (notes: Note[], atBar: number, withGlock: boolean) => {
    for (const [b, m, len] of notes) {
      const at = t0 + atBar * BAR + b * BEAT
      musicBox(m, at, len)
      if (withGlock) glock(m + 12, at, 0.035)
    }
  }
  play(VERSE, VERSE_AT, false)
  play(CHORUS, CHORUS1_AT, false)
  play(CHORUS, CHORUS2_AT, true)

  return controlVoice(ctx, duck, clock, onEnded)
}

/** Künstlicher Hall: abklingendes Rauschen (Stereo) */
function hallImpulse(ctx: AudioContext, seconds: number) {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3
  }
  return buf
}
