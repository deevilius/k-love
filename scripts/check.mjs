// Alles prüfen, was auch CI und der Release-Workflow prüfen:
//   npm run check
// Typen, Tests, App-Build und Syntax der Electron-Skripte. Bricht beim ersten Fehler ab.
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'

const steps = [
  ['Typen prüfen', 'npm', ['run', 'typecheck']],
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
