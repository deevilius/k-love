/** Fragen im Bonbon-Regen: nur Geübtes, Fälliges zuerst, immer zum Auswählen. */

import { pickWeighted, withDifficulty, type Rng } from './picking'
import { difficultyFor, dueDay, isDue, type HangulProgress } from './progress'
import type { ChoiceQuestion } from './questionTypes'
import { questionForItem, splitItem } from './review'

/** Zeichen und Silben, Blöcke, Lesen, Bedeutung, Hören */
const PREFIXES = ['', 'b', 'w', 'm', 'h']

export interface AskState {
  /** Schon gefragt, in dieser Reihenfolge */
  asked: string[]
  /** Falsch beantwortet, kommt noch einmal */
  retry: string[]
}

/** Die nächste Frage. canSpeak: Hörfragen nur, wenn sich der Text vorlesen lässt */
export function candyQuestion(p: HangulProgress, s: AskState, day: string, canSpeak: (text: string) => boolean, rng: Rng = Math.random): ChoiceQuestion | undefined {
  const build = (id: string) => {
    const q = withDifficulty(difficultyFor(p), () => questionForItem(id, rng, p.items[id]))
    return q?.type === 'choice' && (!q.audio || (!!q.say && canSpeak(q.say))) ? q : undefined
  }
  // Fehler nochmal, aber nicht direkt hintereinander
  const last = s.asked[s.asked.length - 1]
  const again = s.retry.find((id) => id !== last)
  const retried = again && build(again)
  if (retried) return retried

  const all = Object.keys(p.items).filter((id) => PREFIXES.includes(splitItem(id)[0]))
  const fresh = all.filter((id) => !s.asked.includes(id))
  const due = fresh.filter((id) => isDue(p, id, day)).sort((a, b) => (dueDay(p, a) ?? '').localeCompare(dueDay(p, b) ?? ''))
  for (const id of due) {
    const q = build(id)
    if (q) return q
  }
  for (const pool of [fresh.filter((id) => !due.includes(id)), all.filter((id) => id !== last), all]) {
    const rest = [...pool]
    while (rest.length) {
      const [id] = pickWeighted(rest, (x) => x, p, 1, rng)
      const q = build(id)
      if (q) return q
      rest.splice(rest.indexOf(id), 1)
    }
  }
  return undefined
}
