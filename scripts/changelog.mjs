// Changelog-Werkzeuge. Als Skript:
//
//   node scripts/changelog.mjs 0.2.0 [CHANGELOG.md] [release-notes.md]
//     Macht aus „Unveröffentlicht“ die neue Version und schreibt deren Text nach release-notes.md
//     (wird zur Beschreibung des GitHub-Releases und erscheint im Update-Dialog der App).
//
//   node scripts/changelog.mjs --bump [CHANGELOG.md]
//     Gibt den passenden Versionssprung aus (minor bei „✨ Neu“ oder „👋 Entfernt“, sonst patch).
//     Bricht ab, wenn „Unveröffentlicht“ leer ist.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

export const HEADING = '## Unveröffentlicht'
const UNRELEASED = 'Unveröffentlicht'

/** Zerlegt den Changelog in Abschnitte („## …“). Der Text vor dem ersten Abschnitt hat den Titel ''. */
export function parseSections(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const sections = [{ title: '', body: [] }]
  for (const line of lines) {
    if (line.startsWith('## ')) sections.push({ title: line.slice(3).trim(), body: [] })
    else sections.at(-1).body.push(line)
  }
  return sections.map((s) => ({ title: s.title, body: s.body.join('\n').trim() }))
}

/** Die Versionsnummer eines Abschnittstitels („0.9.0 – 2026-11-28“ → „0.9.0“), sonst null. */
export const versionOf = (title) => /^(\d+\.\d+\.\d+)\b/.exec(title)?.[1] ?? null

export function unreleasedNotes(text) {
  return parseSections(text).find((s) => s.title === UNRELEASED)?.body ?? null
}

/** minor, sobald es Neues gibt oder etwas wegfällt – sonst patch. major nur ausdrücklich. */
export function suggestBump(notes) {
  return /^###\s*(✨ Neu|👋 Entfernt)/m.test(notes ?? '') ? 'minor' : 'patch'
}

export function nextVersion(version, bump) {
  const [ma, mi, pa] = version.split('.').map(Number)
  if (bump === 'major') return `${ma + 1}.0.0`
  if (bump === 'minor') return `${ma}.${mi + 1}.0`
  return `${ma}.${mi}.${pa + 1}`
}

/**
 * Vergleicht zwei Fassungen des Changelogs.
 * errors: veröffentlichte Versionen wurden verändert oder entfernt (gehört nach „Unveröffentlicht“).
 * unreleasedChanged: ob „Unveröffentlicht“ angefasst wurde.
 */
export function compareChangelogs(baseText, headText) {
  const released = (text) =>
    new Map(parseSections(text).filter((s) => versionOf(s.title)).map((s) => [versionOf(s.title), s]))
  const base = released(baseText)
  const head = released(headText)
  const errors = []
  for (const [version, section] of base) {
    const now = head.get(version)
    if (!now) errors.push(`Der Abschnitt der veröffentlichten Version ${version} fehlt.`)
    else if (now.body !== section.body || now.title !== section.title)
      errors.push(`Der Abschnitt der veröffentlichten Version ${version} wurde geändert. Neue Einträge gehören unter „${UNRELEASED}“.`)
  }
  for (const version of head.keys())
    if (!base.has(version)) errors.push(`Version ${version} ist neu im Changelog – Versionen legt nur der Release-Workflow an.`)
  return { errors, unreleasedChanged: unreleasedNotes(baseText) !== unreleasedNotes(headText) }
}

/** Macht aus „Unveröffentlicht“ die Version und liefert den neuen Text samt Notes. */
export function release(text, version, date = new Date().toISOString().slice(0, 10)) {
  text = text.replace(/\r\n/g, '\n')
  const start = text.indexOf(HEADING + '\n')
  if (start < 0) throw new Error(`„${HEADING}“ fehlt im Changelog`)
  const bodyStart = start + HEADING.length + 1
  const next = text.indexOf('\n## ', bodyStart)
  const bodyEnd = next < 0 ? text.length : next + 1
  const notes = text.slice(bodyStart, bodyEnd).trim()
  if (!notes) throw new Error(`Unter „${HEADING}“ steht nichts. Trag zuerst ein, was sich geändert hat – das sehen die Nutzer vor dem Update.`)
  if (parseSections(text).some((s) => versionOf(s.title) === version)) throw new Error(`Version ${version} steht schon im Changelog`)
  const updated = text.slice(0, bodyStart) + '\n' + `## ${version} – ${date}\n\n${notes}\n\n` + text.slice(bodyEnd)
  return { text: updated, notes }
}

function main(args) {
  try {
    if (args[0] === '--bump') {
      const notes = unreleasedNotes(readFileSync(args[1] ?? 'CHANGELOG.md', 'utf8'))
      if (!notes) throw new Error(`Unter „${HEADING}“ steht nichts – ohne Release-Notes kein Release.`)
      console.log(suggestBump(notes))
      return
    }
    const [version, file = 'CHANGELOG.md', notesFile = 'release-notes.md'] = args
    if (!/^\d+\.\d+\.\d+/.test(version ?? '')) throw new Error('Bitte die neue Version angeben, z. B. 0.2.0')
    const { text, notes } = release(readFileSync(file, 'utf8'), version)
    writeFileSync(file, text)
    writeFileSync(notesFile, notes + '\n')
    console.log(`CHANGELOG.md: „${HEADING}“ → ${version}\n\n${notes}`)
  } catch (e) {
    console.error('❌ ' + e.message)
    process.exit(1)
  }
}

/** true, wenn die Datei direkt mit node gestartet wurde (nicht importiert). */
export const isMain = (url) =>
  !!process.argv[1] && path.resolve(fileURLToPath(url)).toLowerCase() === path.resolve(process.argv[1]).toLowerCase()

if (isMain(import.meta.url)) main(process.argv.slice(2))
