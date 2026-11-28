// Alte Dateien aus der Zeit vor der Datenbank – werden nur noch GELESEN (einmalige Übernahme), nie geschrieben
// oder gelöscht. Ohne Electron-Abhängigkeiten, damit testbar.
const path = require('node:path')
const fs = require('node:fs')

/** Profildateien in der Reihenfolge, in der sie gesucht werden (neuester Stand zuerst) */
const PROFILE_FILES = ['k-love-profil.json', 'k-love-profil.vorher.json']

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

/** Früherer Profilordner aus backup-config.json (oder der Standardordner) */
function legacyProfileDir(userData, documents) {
  const cfg = readJson(path.join(userData, 'backup-config.json'))
  return typeof cfg?.dir === 'string' && cfg.dir ? cfg.dir : path.join(documents, 'K-Love')
}

/** Text des ersten lesbaren alten Profils oder null */
function readLegacyProfile(userData, documents) {
  const dir = legacyProfileDir(userData, documents)
  for (const name of PROFILE_FILES) {
    const file = path.join(dir, name)
    const b = readJson(file)
    if (b && b.app === 'k-love' && Array.isArray(b.dramas)) return { name, text: fs.readFileSync(file, 'utf8') }
  }
  return null
}

/** Frühere Fenster- und Werbeblocker-Einstellungen (prefs.json) */
function readLegacyPrefs(userData) {
  const p = readJson(path.join(userData, 'prefs.json'))
  return p && typeof p === 'object' ? p : null
}

module.exports = { PROFILE_FILES, legacyProfileDir, readLegacyProfile, readLegacyPrefs }
