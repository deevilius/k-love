/**
 * Einstellungen, Sicherung und Updates: was andere Bereiche benutzen dürfen (geprüft in src/architecture.test.ts).
 * Verzögert geladene Seiten holt App.tsx direkt per import(), damit sie nicht im Startpaket landen.
 */
export { BackupReminder } from './BackupReminder'
export { UpdateDialog } from './UpdateDialog'
