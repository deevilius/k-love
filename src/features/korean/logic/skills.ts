/** Fortschritt je Fähigkeit (Lesen, Hören, Verstehen, Sprechen). */

import { DRAMA_WORDS } from '../../../lib/koreanContent'
import { CORE_LESSONS, KNOWN_LEVEL, MAX_LEVEL, speakItems } from './lessons'
import type { HangulProgress } from './progress'
import { grammarId } from './grammar'
import { splitItem, type Skill } from './review'

export interface SkillLevel {
  skill: Skill
  /** 0–1: mittlerer Lernstand über alles, was es in dieser Fähigkeit zu lernen gibt */
  value: number
  /** So viele Einträge sitzen schon (Lernstand ≥ KNOWN_LEVEL) */
  sure: number
  total: number
}

/** Alle Einträge einer Fähigkeit, die sich lernen lassen (ohne die riesige Menge an Silbenblöcken) */
function skillPool(skill: Skill): string[] {
  const ids = new Set<string>()
  // Ohne Specials: Sonst sänke ein neues Special die Fähigkeits-Balken
  for (const l of CORE_LESSONS) {
    if (skill === 'read') {
      if (l.kind === 'letters') [...l.letters].forEach((c) => ids.add(c))
      if (l.kind === 'words') DRAMA_WORDS.forEach((w) => ids.add(`w:${w.ko}`))
    }
    if (skill === 'understand') {
      if (l.kind === 'meaning') l.words.forEach((w) => ids.add(`m:${w.ko}`))
      if (l.kind === 'sentences') l.sentences.forEach((s) => ids.add(`o:${s.ko}`))
      if (l.kind === 'dialog') l.dialogs.forEach((d) => ids.add(`g:${d.a.ko}`))
      if (l.kind === 'grammar') l.topic.items.forEach((s) => ids.add(grammarId(l.topic, s)))
    }
    if (skill === 'listen') {
      if (l.kind === 'listen') l.contrasts.forEach((c) => c.syllables.forEach((s) => ids.add(`h:${s}`)))
      if (l.kind === 'listenWords') l.words.forEach((w) => ids.add(`h:${w.ko}`))
    }
    if (skill === 'speak' && l.kind === 'speak') speakItems(l).forEach((x) => ids.add(`sp:${x.ko}`))
  }
  return [...ids]
}

export const SKILLS: { skill: Skill; label: string; emoji: string }[] = [
  { skill: 'read', label: 'Lesen', emoji: '👀' },
  { skill: 'listen', label: 'Hören', emoji: '👂' },
  { skill: 'understand', label: 'Verstehen', emoji: '💬' },
  { skill: 'speak', label: 'Sprechen', emoji: '🗣️' },
]

export function skillLevels(p: HangulProgress): SkillLevel[] {
  return SKILLS.map(({ skill }) => {
    const pool = skillPool(skill)
    const levels = pool.map((id) => Math.min(MAX_LEVEL, p.items[id] ?? 0))
    return {
      skill,
      value: pool.length ? levels.reduce((a, b) => a + b, 0) / (pool.length * MAX_LEVEL) : 0,
      sure: levels.filter((l) => l >= KNOWN_LEVEL).length,
      total: pool.length,
    }
  })
}

/** So viele Wörter sitzen (Bedeutung oder Lesen, Lernstand ≥ KNOWN_LEVEL) – für Abzeichen */
export function sureWords(p: HangulProgress): number {
  const words = new Set<string>()
  for (const [id, level] of Object.entries(p.items)) {
    const [prefix, key] = splitItem(id)
    if ((prefix === 'm' || prefix === 'w' || prefix === 's') && level >= KNOWN_LEVEL) words.add(key)
  }
  return words.size
}
