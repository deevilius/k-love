/**
 * Begrüßung für die Startseite: passend zur Tageszeit, dazu ein kurzer Satz und ein „Wort des Tages“.
 * Alles hängt nur von Uhrzeit und Datum ab – so bleibt es über den Tag gleich und wechselt am nächsten.
 */
import { DRAMA_WORDS, FEELING_WORDS, POLITE_WORDS, type Word } from './koreanContent'

export interface Greeting {
  /** Deutscher Gruß hinter dem koreanischen „안녕하세요!“ */
  title: string
  /** Kurzer Begrüßungstext darunter */
  text: string
}

const LINES: Record<'morning' | 'day' | 'evening' | 'night', string[]> = {
  morning: [
    'Ein Kaffee, eine Folge, ein paar Wörter Koreanisch – so darf der Tag anfangen.',
    'Schön, dass du schon vorbeischaust. Mach es dir gemütlich.',
    'Ein neuer Tag voller Geschichten wartet auf dich.',
  ],
  day: [
    'Zeit für eine kleine Pause mit deinen Lieblingsdramen.',
    'Mach es dir gemütlich – hier wartet alles, was du gerade schaust.',
    'Wie wäre es mit einer Folge zwischendurch?',
  ],
  evening: [
    'Feierabend! Zeit für Snacks, Decke und die nächste Folge.',
    'Der perfekte Abend für ein bisschen Herzklopfen.',
    'Lehn dich zurück – dein Drama wartet schon.',
  ],
  night: [
    'Noch wach? Eine Folge geht immer … oder doch lieber 잘 자 (Schlaf gut)?',
    'Nachts sind die Cliffhanger am spannendsten.',
    'Leise Musik, gedimmtes Licht – gemütlicher wird es nicht.',
  ],
}

const TITLES = { morning: 'Guten Morgen', day: 'Schön, dass du da bist', evening: 'Schönen Abend', night: 'Hallo, Nachteule' }

/** Kleine, stabile Zahl aus einem Text (für die Auswahl pro Tag) */
function hash(s: string): number {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h
}

const pick = <T>(list: T[], seed: string): T => list[hash(seed) % list.length]

export function partOfDay(hour: number): keyof typeof LINES {
  if (hour >= 5 && hour < 11) return 'morning'
  if (hour >= 11 && hour < 17) return 'day'
  if (hour >= 17 && hour < 22) return 'evening'
  return 'night'
}

/** Gruß für eine Uhrzeit; `day` (JJJJ-MM-TT) wählt den Satz, damit er nicht bei jedem Öffnen springt */
export function greetingFor(hour: number, day: string): Greeting {
  const part = partOfDay(hour)
  return { title: TITLES[part], text: pick(LINES[part], `${day}:${part}`) }
}

/** Wörter für das „Wort des Tages“ – alle haben Aufnahmen */
const DAILY_WORDS: Word[] = [...DRAMA_WORDS, ...POLITE_WORDS, ...FEELING_WORDS]

export const wordOfDay = (day: string): Word => pick(DAILY_WORDS, `wort:${day}`)
