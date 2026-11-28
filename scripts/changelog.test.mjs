// Tests für die Changelog-Werkzeuge (Release-Notes, Versionssprung, PR-Wächter)
import { describe, expect, it } from 'vitest'
import { compareChangelogs, nextVersion, parseSections, release, suggestBump, unreleasedNotes } from './changelog.mjs'

const log = (unreleased, old = '- **Alt** – Etwas.') =>
  `# Changelog\n\nVorwort\n\n## Unveröffentlicht\n\n${unreleased}\n\n## 0.9.0 – 2026-11-28\n\nZusammenfassung.\n\n### ✨ Neu\n${old}\n`

describe('parseSections', () => {
  it('zerlegt nach ## und behält das Vorwort', () => {
    const s = parseSections(log('Text'))
    expect(s.map((x) => x.title)).toEqual(['', 'Unveröffentlicht', '0.9.0 – 2026-11-28'])
    expect(s[1].body).toBe('Text')
  })
  it('kommt mit Windows-Zeilenenden zurecht', () => {
    expect(unreleasedNotes(log('A\nB').replace(/\n/g, '\r\n'))).toBe('A\nB')
  })
})

describe('suggestBump', () => {
  it('minor bei Neuem oder Entferntem', () => {
    expect(suggestBump('Satz.\n\n### ✨ Neu\n- **X** – Y')).toBe('minor')
    expect(suggestBump('Satz.\n\n### 👋 Entfernt\n- **X** – Y')).toBe('minor')
  })
  it('patch bei Verbesserungen und Fehlerbehebungen', () => {
    expect(suggestBump('Satz.\n\n### 👍 Verbessert\n- a\n\n### 🐛 Behoben\n- b')).toBe('patch')
    expect(suggestBump('')).toBe('patch')
  })
})

describe('nextVersion', () => {
  it('zählt richtig hoch', () => {
    expect(nextVersion('0.9.3', 'patch')).toBe('0.9.4')
    expect(nextVersion('0.9.3', 'minor')).toBe('0.10.0')
    expect(nextVersion('0.9.3', 'major')).toBe('1.0.0')
  })
})

describe('release', () => {
  it('macht aus „Unveröffentlicht“ die Version und lässt den Abschnitt leer zurück', () => {
    const { text, notes } = release(log('Neues.\n\n### 🐛 Behoben\n- x'), '0.9.1', '2026-12-01')
    expect(notes).toBe('Neues.\n\n### 🐛 Behoben\n- x')
    expect(unreleasedNotes(text)).toBe('')
    expect(text).toContain('## 0.9.1 – 2026-12-01\n\nNeues.')
    expect(text.indexOf('## 0.9.1')).toBeLessThan(text.indexOf('## 0.9.0'))
  })
  it('bricht bei leerem Abschnitt oder doppelter Version ab', () => {
    expect(() => release(log(''), '0.9.1')).toThrow(/steht nichts/)
    expect(() => release(log('x'), '0.9.0')).toThrow(/schon im Changelog/)
  })
})

describe('compareChangelogs', () => {
  it('akzeptiert neue Einträge unter „Unveröffentlicht“', () => {
    const r = compareChangelogs(log(''), log('- **Neu** – Toll.'))
    expect(r.errors).toEqual([])
    expect(r.unreleasedChanged).toBe(true)
  })
  it('meldet Änderungen an veröffentlichten Versionen', () => {
    const r = compareChangelogs(log(''), log('', '- **Alt** – Etwas.\n- **Nachgetragen** – Gehört hier nicht hin.'))
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]).toMatch(/0\.9\.0/)
    expect(r.unreleasedChanged).toBe(false)
  })
  it('meldet von Hand angelegte Versionen', () => {
    const head = log('').replace('## 0.9.0', '## 0.9.1 – 2026-12-01\n\nx\n\n## 0.9.0')
    expect(compareChangelogs(log(''), head).errors[0]).toMatch(/0\.9\.1 ist neu/)
  })
})
