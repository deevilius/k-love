// main auf dem eigenen Rechner nachziehen – auch wenn es in einem anderen Ordner (Worktree) ausgecheckt ist.
import { execFileSync } from 'node:child_process'

/** Holt main nach einem Release. Liefert die Meldung für die Ausgabe und wirft nie: Das Release ist da schon veröffentlicht. */
export function updateLocalMain(cwd = process.cwd()) {
  const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  try {
    const here = git(cwd, 'rev-parse', '--show-toplevel')
    // Ordner, in dem main gerade offen ist (leer: nirgends)
    const dir = git(cwd, 'for-each-ref', '--format=%(worktreepath)', 'refs/heads/main') || here
    const where = dir === here ? '' : ` (${dir})`
    if (git(dir, 'status', '--porcelain')) return `ℹ️  Es gibt nicht committete Änderungen${where} – main habe ich nur geholt, nicht aktualisiert.`
    if (git(dir, 'branch', '--show-current') !== 'main') git(dir, 'switch', '--quiet', 'main')
    git(dir, 'pull', '--ff-only', '--quiet')
    return `✅ main ist auf deinem Rechner aktuell${where}.`
  } catch (e) {
    return `ℹ️  main konnte ich auf deinem Rechner nicht aktualisieren: ${String(e.stderr || e.message).trim()}`
  }
}
