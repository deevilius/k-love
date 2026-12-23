import type { Drama } from '../../../types'
import { norm } from './freePosters'

type Key = Pick<Drama, 'id' | 'title' | 'originalTitle' | 'tvmazeId'>

const names = (d: Pick<Drama, 'title' | 'originalTitle'>) => [d.title, d.originalTitle].map((s) => (s ? norm(s) : '')).filter(Boolean)

/**
 * Ist diese Serie schon in der Liste? Gleich gilt: derselbe Titel oder Originaltitel
 * (Groß-/Kleinschreibung, Leer- und Satzzeichen egal) oder dieselbe TVmaze-Serie.
 * Der Eintrag selbst zählt nicht.
 */
export function findDuplicate(d: Key, all: readonly Drama[]): Drama | undefined {
  const mine = new Set(names(d))
  return all.find((x) => x.id !== d.id && ((!!d.tvmazeId && x.tvmazeId === d.tvmazeId) || names(x).some((n) => mine.has(n))))
}

/** Einträge aus der eigenen Liste, deren Titel den Suchtext enthält – für die Vorschläge */
export function libraryMatches(q: string, all: readonly Drama[], exceptId?: string, limit = 3): Drama[] {
  const t = norm(q)
  if (t.length < 2) return []
  return all.filter((x) => x.id !== exceptId && names(x).some((n) => n.includes(t))).slice(0, limit)
}
