/**
 * Dateinamen der mitgelieferten Aufnahmen (public/audio/ko/<id>.mp3).
 * Rein und ohne Abhängigkeiten, damit App und Erzeugungs-Skript (scripts/audio.mjs) dieselben Namen bilden.
 */

/** Leerzeichen vereinheitlichen – „가지  마“ und „가지 마“ sind dieselbe Aufnahme */
export const normalizeSpoken = (text: string) => text.normalize('NFC').trim().replace(/\s+/g, ' ')

/** FNV-1a (32 Bit) über die UTF-16-Zeichen, als 8-stellige Hex-Zahl */
export function clipId(text: string): string {
  const s = normalizeSpoken(text)
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

/** Stimmen der Aufnahmen: w = weiblich, m = männlich */
export type SpeechVoice = 'w' | 'm'
export const SPEECH_VOICES: SpeechVoice[] = ['w', 'm']
export const DEFAULT_SPEECH_VOICE: SpeechVoice = 'm'

/** Ordner der Aufnahmen einer Stimme, relativ zur index.html (Dev-Server und app://k-love) */
export const clipDir = (voice: SpeechVoice) => `audio/ko/${voice}`
