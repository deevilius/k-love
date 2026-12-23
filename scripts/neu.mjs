// Neuen Branch für eine Änderung anlegen – immer frisch vom aktuellen main:
//   npm run neu -- <name>            z. B. npm run neu -- radio-favoriten
//   npm run neu -- --dry-run         nur zeigen, was aufgeräumt würde
//
// Räumt dabei lokale Branches weg, die erledigt sind: deren Stand schon in main ist
// (Remote-Branch gelöscht) oder genau so per PR gemergt wurde. Branches mit weiteren Commits bleiben,
// ebenso solche, die in einem anderen Ordner (Worktree) offen sind.
import { execFileSync } from 'node:child_process'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const name = args.find((a) => !a.startsWith('--'))

const run = (cmd, a, opts = {}) => execFileSync(cmd, a, { encoding: 'utf8', ...opts }).trim()
const git = (...a) => run('git', a)
const fail = (msg) => {
  console.error('❌ ' + msg)
  process.exit(1)
}

if (!name && !dryRun) fail('Bitte einen Namen angeben, z. B. npm run neu -- radio-favoriten')
if (name && !/^[a-z0-9][a-z0-9._/-]*$/.test(name)) fail('Branch-Namen bitte klein, mit Bindestrichen, ohne Leerzeichen')

git('fetch', '--prune', '--quiet')

if (!dryRun) {
  if (git('status', '--porcelain')) fail('Es gibt noch nicht committete Änderungen. Erst committen (oder stashen), dann neu anfangen.')
  if (git('branch', '--list', name)) fail(`Branch „${name}“ gibt es schon. Bitte einen neuen Namen wählen.`)
  git('switch', '--quiet', '--no-track', '-c', name, 'origin/main')
  console.log(`✅ Neuer Branch „${name}“ vom aktuellen main (${git('log', '-1', '--format=%h %s')})`)
}

// Aufräumen
const current = git('branch', '--show-current')
let merged = new Map()
try {
  const prs = JSON.parse(run('gh', ['pr', 'list', '--state', 'merged', '--limit', '200', '--json', 'headRefName,headRefOid']))
  merged = new Map(prs.map((p) => [p.headRefOid, p.headRefName]))
} catch {
  console.log('ℹ️  gh nicht verfügbar – räume nur Branches auf, deren Remote-Branch weg ist.')
}

const done = []
for (const line of git('for-each-ref', '--format=%(refname:short)|%(objectname)|%(upstream:track)|%(worktreepath)', 'refs/heads').split('\n')) {
  const [branch, sha, track, worktree] = line.split('|')
  if (!branch || branch === 'main' || branch === current) continue
  // Remote-Branch weg: nur löschen, wenn nichts verloren geht (Stand ist schon in main)
  if (merged.get(sha) === branch || (track === '[gone]' && isInMain(sha))) {
    // Git löscht keinen Branch, der noch in einem Ordner offen ist
    if (worktree) console.log(`ℹ️  „${branch}“ ist erledigt, aber noch in ${worktree} offen – bleibt erhalten.`)
    else done.push(branch)
  } else if (track === '[gone]') {
    console.log(`ℹ️  „${branch}“ ist auf GitHub gelöscht, hat aber eigene Commits – bleibt erhalten.`)
  }
}

function isInMain(sha) {
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', sha, 'origin/main'])
    return true
  } catch {
    return false
  }
}

if (!done.length) console.log('Keine erledigten Branches zum Aufräumen.')
else if (dryRun) console.log('Würde aufräumen:\n  ' + done.join('\n  '))
else {
  for (const b of done) git('branch', '-D', b)
  console.log('🧹 Aufgeräumt: ' + done.join(', '))
}
