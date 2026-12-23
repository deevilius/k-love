/** Zustand, der nur bis zum Schließen der App gilt – bewusst nur im Speicher, nicht in der Datenbank */
let filters: Record<string, unknown> = {}

/** Filter der Bibliothek (überleben den Wechsel zur Drama-Seite und zurück) */
export const libraryFilters = () => filters
export const setLibraryFilters = (f: object) => void (filters = { ...f })
