import { afterEach, beforeEach, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { updateLocalMain } from './localMain.mjs'

let tmp, main, other
const git = (dir, ...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=T', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

// GitHub (origin) ist einen Commit weiter als der Rechner; „other“ ist ein zweiter Worktree
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'klove-git-'))
  const origin = path.join(tmp, 'origin')
  main = path.join(tmp, 'haupt')
  other = path.join(tmp, 'zweit')
  fs.mkdirSync(origin)
  git(origin, 'init', '-q', '-b', 'main')
  git(origin, 'commit', '-q', '--allow-empty', '-m', 'eins')
  git(tmp, 'clone', '-q', origin, main)
  git(main, 'worktree', 'add', '-q', '-b', 'arbeit', other)
  git(origin, 'commit', '-q', '--allow-empty', '-m', 'zwei')
})
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }))

it('aktualisiert main im Ordner, in dem es offen ist', () => {
  expect(updateLocalMain(other)).toMatch(/✅ .*haupt/)
  expect(git(main, 'log', '-1', '--format=%s')).toBe('zwei')
  expect(git(other, 'branch', '--show-current')).toBe('arbeit')
})

it('wechselt auf main, wenn es nirgends offen ist', () => {
  git(main, 'switch', '-q', '-c', 'anderes')
  expect(updateLocalMain(other)).toBe('✅ main ist auf deinem Rechner aktuell.')
  expect(git(other, 'log', '-1', '--format=%s')).toBe('zwei')
})

it('lässt nicht committete Änderungen in Ruhe', () => {
  fs.writeFileSync(path.join(main, 'neu.txt'), 'x')
  expect(updateLocalMain(other)).toContain('nicht committete Änderungen')
  expect(git(main, 'log', '-1', '--format=%s')).toBe('eins')
})

it('wirft nicht, wenn main eigene Commits hat', () => {
  git(main, 'commit', '-q', '--allow-empty', '-m', 'eigener')
  expect(updateLocalMain(other)).toContain('nicht aktualisieren')
  expect(git(main, 'log', '-1', '--format=%s')).toBe('eigener')
})
