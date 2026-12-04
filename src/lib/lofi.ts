/**
 * Lofi-Song – komplett per Web Audio erzeugt (keine Datei, keine Lizenz).
 * Weiche Rhodes-Akkorde, Melodie in koreanischer Pentatonik und ein geswingter Beat.
 * Ein Durchlauf dauert ≈ 40 s und blendet ein und aus, lässt sich also nahtlos wiederholen.
 * Im Weihnachtszauber spielt derselbe Klang stattdessen „Jingle Bells“ (XMAS).
 * Wann und wie oft er spielt, steuert lib/bgm.ts.
 */

export interface LofiVoice {
  stop(immediate?: boolean): void
  /** Lautstärke-Faktor 0–1 (leiser beim Vorlesen, stumm beim Aufnehmen) */
  setLevel(level: number): void
}

const VOLUME = 0.12

/** [Beat im Zyklus, MIDI-Note, Länge in Beats] */
type Note = [number, number, number]

/** Ein Song im Lofi-Klang: Akkorde je Takt, eine Melodie pro Zyklus, Zyklen hintereinander */
export interface LofiSong {
  bpm: number
  /** ein Akkord (MIDI-Noten, tiefste = Bass) pro Takt im 4/4-Takt; ein Zyklus = so viele Takte */
  chords: number[][]
  /** Melodie innerhalb eines Zyklus */
  motif: Note[]
  /** Wie oft der Zyklus läuft */
  cycles: number
  /** Ab welchem Zyklus die Melodie einsetzt (davor nur Akkorde und Beat) */
  melodyFrom: number
  /** Ersetzt im letzten Zyklus das Ende der Melodie ab seinem ersten Beat (Auflösung) */
  ending?: Note[]
  /** Leise Glöckchen eine Oktave über der Melodie */
  bells?: boolean
}

/** Der eingebaute Lofi-Song: Fmaj7 – Em7 – Dm7 – Cmaj7, Melodie in Pentatonik C–D–F–G–A, ≈ 40 s */
export const LOFI: LofiSong = {
  bpm: 72,
  chords: [
    [53, 57, 60, 64],
    [52, 55, 59, 62],
    [50, 53, 57, 60],
    [48, 52, 55, 59],
  ],
  motif: [
    [0, 69, 1], [1, 67, 0.5], [1.5, 65, 1.5], [3, 62, 1],
    [4.5, 65, 0.5], [5, 67, 1], [6, 69, 2],
    [8, 72, 1], [9, 69, 0.5], [9.5, 67, 1.5], [11, 65, 1],
    [12, 62, 1], [13, 65, 0.5], [13.5, 62, 0.5], [14, 60, 2],
  ],
  cycles: 3,
  melodyFrom: 1,
  ending: [[12, 67, 1], [13, 65, 0.5], [13.5, 62, 0.5], [14, 60, 2]],
}

// Weihnachts-Akkorde (C-Dur)
const C = [48, 52, 55, 59]
const F = [53, 57, 60, 64]
const D7 = [50, 54, 57, 60]
const G7 = [55, 59, 62, 65]
// Melodietöne eine Oktave höher, damit sie über den Akkorden klingen
const [mC, mD, mE, mF, mG] = [72, 74, 76, 77, 79]
/** Takt-Bausteine des Refrains von „Jingle Bells“ (J. Pierpont, 1857 – gemeinfrei) */
const bar = (n: number, notes: Note[]): Note[] => notes.map(([b, m, l]) => [n * 4 + b, m, l])
const JINGLE: Note[] = [0, 8].flatMap((o) => [
  ...bar(o + 0, [[0, mE, 1], [1, mE, 1], [2, mE, 2]]),
  ...bar(o + 1, [[0, mE, 1], [1, mE, 1], [2, mE, 2]]),
  ...bar(o + 2, [[0, mE, 1], [1, mG, 1], [2, mC, 1.5], [3.5, mD, 0.5]]),
  ...bar(o + 3, [[0, mE, 4]]),
  ...bar(o + 4, [[0, mF, 1], [1, mF, 1], [2, mF, 1.5], [3.5, mF, 0.5]]),
  ...bar(o + 5, [[0, mF, 1], [1, mE, 1], [2, mE, 1], [3, mE, 0.5], [3.5, mE, 0.5]]),
  ...(o === 0
    ? [...bar(6, [[0, mE, 1], [1, mD, 1], [2, mD, 1], [3, mE, 1]]), ...bar(7, [[0, mD, 2], [2, mG, 2]])]
    : [...bar(14, [[0, mG, 1], [1, mG, 1], [2, mF, 1], [3, mD, 1]]), ...bar(15, [[0, mC, 4]])]),
])

/** Weihnachtszauber: „Jingle Bells“ gemütlich im Lofi-Klang mit Glöckchen, ≈ 90 s */
export const XMAS: LofiSong = {
  bpm: 84,
  chords: [C, C, C, C, F, C, D7, G7, C, C, C, C, F, C, G7, C],
  motif: JINGLE,
  cycles: 2,
  melodyFrom: 0,
  bells: true,
}

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)
/** Achtel-Offbeats leicht verzögern (Swing) */
const swing = (beat: number) => (beat % 1 === 0.5 ? beat + 0.08 : beat)

/** Spielt den Song einmal; onEnded kommt nach dem letzten Ton (nicht nach stop()) */
export function startLofi(onEnded: () => void, level = 1, song: LofiSong = LOFI): LofiVoice | null {
  const BEAT = 60 / song.bpm
  const BAR = BEAT * 4
  const BARS = song.chords.length
  const DUR = song.cycles * BARS * BAR
  let ctx: AudioContext
  try {
    ctx = new AudioContext()
  } catch {
    return null
  }

  // Ducking-Stufe ganz am Ende, damit sie die Ein-/Ausblendung des Masters nicht stört
  const duck = ctx.createGain()
  duck.gain.value = level
  duck.connect(ctx.destination)

  // Signalweg: Instrumente → Lofi-Tiefpass → Master → Lautsprecher
  const master = ctx.createGain()
  master.connect(duck)
  const muffle = ctx.createBiquadFilter()
  muffle.type = 'lowpass'
  muffle.frequency.value = 2200
  muffle.Q.value = 0.7
  muffle.connect(master)

  // leichtes Leiern wie bei Kassette/Vinyl
  const wobble = ctx.createOscillator()
  wobble.frequency.value = 0.45
  const wobbleDepth = ctx.createGain()
  wobbleDepth.gain.value = 7 // Cent
  wobble.connect(wobbleDepth)

  // Echo für die Melodie
  const delay = ctx.createDelay(1)
  delay.delayTime.value = BEAT * 0.75
  const feedback = ctx.createGain()
  feedback.gain.value = 0.3
  delay.connect(feedback).connect(delay)
  delay.connect(muffle)

  const noise = noiseBuffer(ctx)
  const t0 = ctx.currentTime + 0.15
  const end = t0 + DUR

  master.gain.setValueAtTime(0, t0)
  master.gain.linearRampToValueAtTime(VOLUME, t0 + 2)
  master.gain.setValueAtTime(VOLUME, end - 4)
  master.gain.linearRampToValueAtTime(0, end)
  wobble.start(t0)
  wobble.stop(end)

  const tone = (freq: number, type: OscillatorType, at: number, len: number, gain: number, dest: AudioNode, attack = 0.02) => {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = freq
    wobbleDepth.connect(o.detune)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(gain, at + attack)
    g.gain.exponentialRampToValueAtTime(gain * 0.4, at + Math.min(len, 0.6))
    g.gain.exponentialRampToValueAtTime(0.0001, at + len + 0.4)
    o.connect(g).connect(dest)
    o.start(at)
    o.stop(at + len + 0.5)
  }

  const hit = (at: number, filter: BiquadFilterType, freq: number, gain: number, decay: number) => {
    const s = ctx.createBufferSource()
    s.buffer = noise
    const f = ctx.createBiquadFilter()
    f.type = filter
    f.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(gain, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay)
    s.connect(f).connect(g).connect(muffle)
    s.start(at, Math.random() * 1.5)
    s.stop(at + decay + 0.05)
  }

  const kick = (at: number) => {
    const o = ctx.createOscillator()
    o.frequency.setValueAtTime(120, at)
    o.frequency.exponentialRampToValueAtTime(45, at + 0.15)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.8, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.35)
    o.connect(g).connect(muffle)
    o.start(at)
    o.stop(at + 0.4)
  }

  for (let bar = 0; bar < song.cycles * BARS; bar++) {
    const tb = t0 + bar * BAR
    const chord = song.chords[bar % BARS]
    // Rhodes-artige Akkorde + Bass
    for (const n of chord) {
      tone(hz(n), 'sine', tb, BAR - 0.1, 0.07, muffle, 0.03)
      tone(hz(n + 12), 'triangle', tb, BAR * 0.5, 0.012, muffle, 0.03)
    }
    tone(hz(chord[0] - 12), 'sine', tb, BEAT * 2.5, 0.16, muffle)
    // Beat ab dem zweiten Takt
    if (bar >= 1) {
      kick(tb)
      kick(tb + swing(2.5) * BEAT)
      hit(tb + BEAT, 'bandpass', 1800, 0.25, 0.18)
      hit(tb + 3 * BEAT, 'bandpass', 1800, 0.25, 0.18)
      for (let e = 0; e < 8; e++) hit(tb + swing(e / 2) * BEAT, 'highpass', 7000, e % 2 ? 0.04 : 0.07, 0.05)
    }
  }

  // Melodie ab song.melodyFrom, im letzten Zyklus ggf. aufgelöst
  for (let c = song.melodyFrom; c < song.cycles; c++) {
    const tc = t0 + c * BARS * BAR
    const { ending } = song
    const notes = c === song.cycles - 1 && ending?.length ? [...song.motif.filter(([b]) => b < ending[0][0]), ...ending] : song.motif
    for (const [b, m, len] of notes) {
      const at = tc + swing(b) * BEAT
      tone(hz(m), 'triangle', at, len * BEAT, 0.09, muffle, 0.01)
      tone(hz(m), 'sine', at, len * BEAT, 0.04, delay, 0.01)
      if (song.bells) tone(hz(m + 12), 'sine', at, Math.min(len, 1) * BEAT, 0.025, delay, 0.004)
    }
  }

  // Falls Autoplay blockiert ist: beim ersten Klick/Tastendruck starten
  const resume = () => void ctx.resume()
  const unlock = () => {
    window.removeEventListener('pointerdown', resume, true)
    window.removeEventListener('keydown', resume, true)
  }
  if (ctx.state === 'suspended') {
    window.addEventListener('pointerdown', resume, { capture: true, once: true })
    window.addEventListener('keydown', resume, { capture: true, once: true })
  }

  let stopped = false
  // Ende erkennen (funktioniert auch, wenn der Kontext erst später freigegeben wird)
  wobble.onended = () => {
    if (stopped) return
    stopped = true
    unlock()
    void ctx.close()
    onEnded()
  }

  return {
    stop(immediate = false) {
      if (stopped) return
      stopped = true
      unlock()
      if (immediate || ctx.state !== 'running') {
        void ctx.close()
        return
      }
      const now = ctx.currentTime
      duck.gain.cancelScheduledValues(now)
      duck.gain.setValueAtTime(duck.gain.value, now)
      duck.gain.linearRampToValueAtTime(0, now + 0.8)
      setTimeout(() => void ctx.close(), 900)
    },
    setLevel(l) {
      if (stopped) return
      const now = ctx.currentTime
      duck.gain.cancelScheduledValues(now)
      duck.gain.setValueAtTime(duck.gain.value, now)
      duck.gain.linearRampToValueAtTime(l, now + 0.4)
    },
  }
}

function noiseBuffer(ctx: AudioContext) {
  const len = ctx.sampleRate * 2
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  return buf
}
