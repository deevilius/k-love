// Release starten, ohne GitHub im Browser zu öffnen:
//   npm run release                  Versionssprung aus dem Changelog (✨ Neu/👋 Entfernt → minor, sonst patch)
//   npm run release -- minor         Sprung selbst festlegen (patch, minor, major)
//   npm run release -- --dry-run     nur anzeigen, nichts starten
//   npm run release -- --yes         ohne Rückfrage
//
// Veröffentlicht wird immer der Stand von main auf GitHub. Das Skript startet den Workflow
// „Release (Windows)“, wartet auf ihn und holt danach main auf deinen Rechner.
import { execFileSync, spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'
import { nextVersion, suggestBump, unreleasedNotes } from './changelog.mjs'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const yes = args.includes('--yes')
const forced = args.find((a) => ['patch', 'minor', 'major'].includes(a))

const run = (cmd, a) => execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const git = (...a) => run('git', a)
const gh = (...a) => run('gh', a)
const fail = (msg) => {
  console.error('❌ ' + msg)
  process.exit(1)
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

try {
  gh('auth', 'status')
} catch {
  fail('gh ist nicht angemeldet. Einmal „gh auth login“ ausführen.')
}

git('fetch', '--prune', '--quiet')
const version = JSON.parse(git('show', 'origin/main:package.json')).version
const notes = unreleasedNotes(git('show', 'origin/main:CHANGELOG.md'))
if (!notes) fail('„Unveröffentlicht“ ist auf main leer – ohne Release-Notes kein Release. Erst eintragen und per PR mergen.')

const bump = forced ?? suggestBump(notes)
const next = nextVersion(version, bump)

console.log(`\nRelease ${version} → ${next} (${bump}${forced ? '' : ', aus dem Changelog'})\n`)
console.log('Das sehen die Nutzer im Update-Dialog:\n')
console.log(notes.replace(/^/gm, '  │ '))
console.log()

// Hinweise auf Arbeit, die nicht im Release landet
const open = JSON.parse(gh('pr', 'list', '--state', 'open', '--json', 'number,title,headRefName'))
const openFeature = open.filter((p) => !p.headRefName.startsWith('dependabot/'))
if (openFeature.length) {
  console.log('⚠️  Offene Pull Requests sind NICHT enthalten:')
  for (const p of openFeature) console.log(`   #${p.number} ${p.title}`)
  console.log()
}
const branch = git('branch', '--show-current')
const ahead = branch ? Number(git('rev-list', '--count', `origin/main..${branch}`)) : 0
if (ahead) console.log(`⚠️  Dein Branch „${branch}“ hat ${ahead} Commit(s), die noch nicht auf main sind – sie sind nicht enthalten.\n`)

if (dryRun) {
  console.log('(Trockenlauf – nichts gestartet)')
  process.exit(0)
}

if (!yes) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = (await rl.question(`K-Love ${next} jetzt veröffentlichen? [j/N] `)).trim().toLowerCase()
  rl.close()
  if (!['j', 'ja', 'y', 'yes'].includes(answer)) fail('Abgebrochen')
}

const started = Date.now()
gh('workflow', 'run', 'release.yml', '--ref', 'main', '-f', `bump=${bump}`)
console.log('▶ Release-Workflow gestartet, warte auf den Lauf …')

let runId
for (let i = 0; i < 30 && !runId; i++) {
  await sleep(2000)
  const runs = JSON.parse(gh('run', 'list', '--workflow', 'release.yml', '--event', 'workflow_dispatch', '--limit', '5', '--json', 'databaseId,createdAt'))
  runId = runs.find((r) => Date.parse(r.createdAt) >= started - 10_000)?.databaseId
}
if (!runId) fail('Den gestarteten Lauf nicht gefunden. Bitte unter GitHub → Actions nachsehen.')

const watch = spawnSync('gh', ['run', 'watch', String(runId), '--exit-status', '--interval', '10'], { stdio: 'inherit' })
if (watch.status !== 0) fail(`Release fehlgeschlagen – Details: gh run view ${runId} --log-failed`)

git('fetch', '--prune', '--quiet', '--tags')
if (!git('status', '--porcelain')) {
  git('switch', '--quiet', 'main')
  git('pull', '--ff-only', '--quiet')
  console.log('✅ main ist auf deinem Rechner aktuell.')
} else {
  console.log('ℹ️  Du hast nicht committete Änderungen – main habe ich nur geholt, nicht ausgecheckt.')
}
console.log(`🎉 K-Love ${next} ist veröffentlicht: ${gh('release', 'view', `v${next}`, '--json', 'url', '-q', '.url')}`)
