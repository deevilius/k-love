/** Die Fragearten und was für alle gilt (Lösung, Herzen, Antwortzeit). */

import type { SpeechVoice } from '../../../lib/clip'

interface QuestionBase {
  /** Schlüssel für den Lernstand */
  itemId: string
  /** Wird vorgelesen */
  say?: string
  /** Nach der Antwort: Erklärung */
  explain?: string
  /** Aufgabe über der Frage, z. B. „Wie klingt dieses Zeichen?“ */
  caption: string
}

/** Auswählen aus vier Antworten */
export interface ChoiceQuestion extends QuestionBase {
  type: 'choice'
  prompt: string
  /** 'ko': Hangul groß zeigen, 'latin': Umschrift/Titel */
  promptLang: 'ko' | 'latin'
  options: string[]
  optionLang: 'ko' | 'latin'
  answer: string
  /** Hörfrage: Die Frage wird nicht gezeigt, nur vorgespielt */
  audio?: boolean
  /** Kleine Zeile unter der Frage (z. B. die Übersetzung) */
  sub?: string
  /** Stimme für say (Dialoge: zwei Stimmen) */
  voice?: SpeechVoice
  /** Nach der Antwort zusätzlich vorlesen (Dialoge: die Antwort mit der anderen Stimme) */
  reply?: { say: string; voice: SpeechVoice }
}

/** Silben antippen: ein Wort aus Kacheln zusammensetzen */
export interface TilesQuestion extends QuestionBase {
  type: 'tiles'
  /** Deutsche Bedeutung */
  prompt: string
  emoji?: string
  /** Das fertige Wort */
  word: string
  /** Richtige Kachelfolge: Silben, bei einsilbigen Wörtern die Zeichen */
  answer: string[]
  /** Alle Kacheln gemischt, mit Ablenkern */
  tiles: string[]
  /** Diktat: Das Wort wird nur vorgespielt, die Bedeutung bleibt verborgen */
  audio?: boolean
}

/** Nachsprechen: hören, selbst sprechen, vergleichen und sich selbst bewerten */
export interface SpeakQuestion extends QuestionBase {
  type: 'speak'
  ko: string
  rom?: string
  de: string
  say: string
}

/** Paare finden: Koreanisch ↔ Deutsch zuordnen; jedes Wort wird einzeln gewertet */
export interface PairsQuestion extends QuestionBase {
  type: 'pairs'
  pairs: { itemId: string; ko: string; de: string; emoji?: string }[]
}

/** Sätze bauen: Wort-Kacheln in die richtige Reihenfolge bringen */
export interface OrderQuestion extends QuestionBase {
  type: 'order'
  /** Deutscher Satz */
  prompt: string
  sentence: string
  answer: string[]
  tiles: string[]
  /** Jedes Wort mit Bedeutung – für die Auflösung */
  gloss: { ko: string; de: string }[]
}

/** Endungen anhängen: Kacheln an die Wörter im Satz setzen */
export interface AttachQuestion extends QuestionBase {
  type: 'attach'
  /** Deutscher Satz */
  prompt: string
  sentence: string
  /** Wörter des Satzes; gap: an dieses Wort gehört eine Endung (ko ist dann das Wort ohne Endung) */
  words: { ko: string; gap: boolean }[]
  /** Richtige Endungen, in der Reihenfolge der Lücken */
  answer: string[]
  tiles: string[]
  /** Jedes Wort mit Bedeutung – für die Auflösung */
  gloss: { ko: string; de: string }[]
}

export type Question = ChoiceQuestion | TilesQuestion | PairsQuestion | OrderQuestion | SpeakQuestion | AttachQuestion

/** Lösung als Text, z. B. für „Richtig wäre: …“ */
export const answerText = (q: Question): string =>
  q.type === 'choice' ? q.answer : q.type === 'tiles' ? q.word : q.type === 'order' || q.type === 'attach' ? q.sentence : q.type === 'speak' ? q.ko : ''

/** Selbst bauen oder sprechen (Abrufen statt Wiedererkennen) – zählt mehr */
export const isProduction = (q: Question) => q.type === 'tiles' || q.type === 'order' || q.type === 'attach' || q.type === 'speak'

/** Herzen für eine richtige Antwort: Selbst-Zusammensetzen ist schwerer als Auswählen */
export const pointsFor = (q: Question) => (isProduction(q) ? 2 : 1)

/** Hörfragen (für Fähigkeit, Quests und XP) */
export const isListening = (q: Question) => (q.type === 'choice' || q.type === 'tiles') && !!q.audio

/** Bis zu dieser Antwortzeit gilt eine richtige Antwort als schnell und sicher (srs.ts) */
export const fastMs = (q: Question) => (q.type === 'tiles' || q.type === 'attach' ? 7000 : q.type === 'order' ? 10000 : 3000) + (isListening(q) ? 1500 : 0)
