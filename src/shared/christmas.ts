/**
 * Weihnachtszauber: vom 1. Dezember bis 6. Januar Schnee, Festtagsoptik und Weihnachtsmusik.
 * Lässt sich in den Einstellungen abschalten (Settings.christmas, leer = an).
 */
import { useSettings } from '../db/repo'
import { localDay } from './util'

/** Liegt der Tag (JJJJ-MM-TT) in der Weihnachtszeit – 1.12. bis 6.1.? */
export function isChristmasSeason(day: string): boolean {
  const month = Number(day.slice(5, 7))
  const date = Number(day.slice(8, 10))
  return month === 12 || (month === 1 && date <= 6)
}

/** Soll gerade Weihnachtszauber laufen? (Saison und Schalter) */
export function useChristmas(): boolean {
  const settings = useSettings()
  return settings.christmas !== false && isChristmasSeason(localDay())
}
