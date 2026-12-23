/**
 * Bibliothek, Formular, Details, Entdecken und Statistik: was andere Bereiche benutzen dürfen (geprüft in src/architecture.test.ts).
 * Verzögert geladene Seiten holt App.tsx direkt per import(), damit sie nicht im Startpaket landen.
 */
export { default as DramaDetail } from './DramaDetail'
export { default as DramaForm } from './DramaForm'
export { default as Library } from './Library'
export { bestMatch, completeCandidate, searchFreePosters } from './logic/freePosters'
export { setLibraryFilters } from './logic/session'
export { WatchingRow } from './WatchingRow'
