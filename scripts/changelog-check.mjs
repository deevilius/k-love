// Changelog-Wächter für Pull Requests:
//   node scripts/changelog-check.mjs [base-ref]   (Standard: origin/main)
//
// - Fehler, wenn der PR den Abschnitt einer schon veröffentlichten Version ändert
//   (neue Einträge gehören unter „Unveröffentlicht“, sonst fehlen sie im nächsten Update-Dialog).
// - Hinweis, wenn App-Code geändert wurde, „Unveröffentlicht“ aber nicht.
// - Zeigt die Release-Notes so, wie sie beim nächsten Release im Update-Dialog stehen
//   (in GitHub Actions in der Zusammenfassung des Laufs).
import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { compareChangelogs, unreleasedNotes } from './changelog.mjs'

const base = process.argv[2] ?? 'origin/main'
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })

const mergeBase = git('merge-base', base, 'HEAD').trim()
const baseText = git('show', `${mergeBase}:CHANGELOG.md`)
const headText = readFileSync('CHANGELOG.md', 'utf8')
const changedFiles = git('diff', '--name-only', mergeBase, 'HEAD').split('\n').filter(Boolean)

const { errors, unreleasedChanged } = compareChangelogs(baseText, headText)
const appChanged = changedFiles.some((f) => /^(src|electron|public)\//.test(f))
const warnings = []
if (appChanged && !unreleasedChanged)
  warnings.push('App-Code wurde geändert, „Unveröffentlicht“ im CHANGELOG.md aber nicht. Wenn Nutzer etwas davon merken: bitte eintragen. Rein interne Änderungen gehören nicht hinein.')

const notes = unreleasedNotes(headText)
const summary = [
  '## Release-Notes für das nächste Update',
  '',
  notes ? notes : '_„Unveröffentlicht“ ist leer – ohne Eintrag ist kein Release möglich._',
  '',
  ...errors.map((e) => `> ❌ ${e}`),
  ...warnings.map((w) => `> ⚠️ ${w}`),
].join('\n')

if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n')
for (const w of warnings) console.log(process.env.GITHUB_ACTIONS ? `::warning title=Changelog::${w}` : `⚠️  ${w}`)
for (const e of errors) console.log(process.env.GITHUB_ACTIONS ? `::error file=CHANGELOG.md,title=Changelog::${e}` : `❌ ${e}`)
if (!process.env.GITHUB_STEP_SUMMARY) console.log('\n' + summary)
if (errors.length) process.exit(1)
console.log('✅ Changelog in Ordnung')
