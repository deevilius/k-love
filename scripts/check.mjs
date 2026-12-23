// Alles prüfen, was auch CI und der Release-Workflow prüfen:
//   npm run check
// Pakete vollständig, Typen, Linter, Tests, App-Build und Syntax der Electron-Skripte. Bricht beim ersten Fehler ab.
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'

// Zuerst: Sind alle Pakete aus package.json in passender Version da? Ein Worktree ohne eigenes node_modules
// würde sonst unbemerkt die (oft veralteten) Pakete des Hauptordners benutzen.
console.log('\n▶ Pakete prüfen')
const ls = spawnSync('npm ls --depth=0', { encoding: 'utf8', shell: true })
if (ls.status !== 0) {
  const lines = (ls.stderr ?? '').split('\n')
  const problems = lines.filter((line) => /(missing|invalid):/.test(line))
  console.error((problems.length ? problems : lines).join('\n').trim())
  console.error('\n❌ Pakete fehlen oder passen nicht zu package.json. Bitte in diesem Ordner ausführen: npm ci')
  process.exit(1)
}

const steps = [
  ['Typen prüfen', 'npm', ['run', 'typecheck']],
  ['Code prüfen (oxlint)', 'npm', ['run', 'lint']],
  ['Tests', 'npm', ['test']],
  ['App bauen', 'npx', ['vite', 'build']],
  ...readdirSync('electron')
    .filter((f) => /\.(cjs|mjs)$/.test(f) && !f.endsWith('.test.mjs'))
    .map((f) => [`Syntax electron/${f}`, process.execPath, ['--check', `electron/${f}`], true]),
]

for (const [name, cmd, args, quiet] of steps) {
  if (!quiet) console.log(`\n▶ ${name}`)
  // npm/npx über die Shell (unter Windows .cmd-Dateien), node direkt
  const r = cmd === process.execPath
    ? spawnSync(cmd, args, { stdio: 'inherit' })
    : spawnSync([cmd, ...args].join(' '), { stdio: 'inherit', shell: true })
  if (r.status !== 0) {
    console.error(`\n❌ ${name} fehlgeschlagen`)
    process.exit(r.status ?? 1)
  }
}
console.log('\n✅ Alles geprüft')
