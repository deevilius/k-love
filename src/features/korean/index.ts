/**
 * Koreanisch-Trainer, Season und KI-Gespräche: was andere Bereiche benutzen dürfen (geprüft in src/architecture.test.ts).
 * Verzögert geladene Seiten holt App.tsx direkt per import(), damit sie nicht im Startpaket landen.
 */
export { DRAMA_WORDS, FEELING_WORDS, POLITE_WORDS, type Word } from './content/koreanContent'
export { currentStreak, todayStr } from './logic/gamify'
export { dueCount } from './logic/review'
export { formatGb, kiError, useKi } from './speech/ki'
export { speakKorean, useSpeech } from './speech/speech'
