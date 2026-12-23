/**
 * Begrüßung für die Startseite: passend zur Tageszeit, dazu ein kurzer Satz und ein „Wort des Tages“.
 * Alles hängt nur von Uhrzeit und Datum ab – so bleibt es über den Tag gleich und wechselt am nächsten.
 */
import { DRAMA_WORDS, FEELING_WORDS, POLITE_WORDS, type Word } from '../features/korean'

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

const XMAS_LINES = [
  'Kekse, Kerzenschein und eine Folge zum Aufwärmen – gemütlicher wird der Winter nicht.',
  'Draußen ist es kalt, hier wartet dein Lieblingsdrama mit einer heißen Schokolade.',
  'Wie wäre es mit einem Winterdrama voller Schnee und Herzklopfen?',
  'Kuscheldecke an, Lichterkette an, nächste Folge an.',
]
const NEW_YEAR_LINES = [
  '새해 복 많이 받으세요 – „Viel Glück im neuen Jahr!“ Auf ein Jahr voller schöner Geschichten.',
  'Neues Jahr, neue Dramen – was schaust du als Erstes?',
]

/** Festtagsgruß im Weihnachtszauber (1.12.–6.1.) */
function christmasGreeting(day: string): Greeting {
  const month = Number(day.slice(5, 7))
  const date = Number(day.slice(8, 10))
  if (month === 1) return { title: 'Frohes neues Jahr', text: pick(NEW_YEAR_LINES, `neujahr:${day}`) }
  if (date === 31) return { title: 'Guten Rutsch', text: 'Der letzte Abend des Jahres – Zeit für ein Finale mit Gänsehaut.' }
  if (date >= 24 && date <= 26) return { title: 'Frohe Weihnachten', text: '메리 크리스마스! – So sagt man in Korea „Frohe Weihnachten“. Schöne Feiertage!' }
  return { title: date < 24 ? 'Schöne Adventszeit' : 'Schöne Feiertage', text: pick(XMAS_LINES, `xmas:${day}`) }
}

/**
 * Gruß für eine Uhrzeit; `day` (JJJJ-MM-TT) wählt den Satz, damit er nicht bei jedem Öffnen springt.
 * Mit `xmas` (Weihnachtszauber an und Weihnachtszeit) gibt es einen Festtagsgruß.
 */
export function greetingFor(hour: number, day: string, xmas = false): Greeting {
  if (xmas) return christmasGreeting(day)
  const part = partOfDay(hour)
  return { title: TITLES[part], text: pick(LINES[part], `${day}:${part}`) }
}

/** Wörter für das „Wort des Tages“ – alle haben Aufnahmen */
const DAILY_WORDS: Word[] = [...DRAMA_WORDS, ...POLITE_WORDS, ...FEELING_WORDS]

export const wordOfDay = (day: string): Word => pick(DAILY_WORDS, `wort:${day}`)
