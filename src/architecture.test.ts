import { describe, expect, it } from 'vitest'

/**
 * Wächter für den Aufbau von src/:
 * - Bereiche (features/*) benutzen einander nur über die index.ts des anderen.
 * - Abhängigkeiten laufen nur in eine Richtung (ERLAUBT), damit keine Kreise entstehen.
 */
const sources = import.meta.glob<string>('./**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })

/** Wer darf wen benutzen? Der eigene Bereich und Dateien direkt in src/ (types.ts, electron.d.ts) sind immer erlaubt. */
const ERLAUBT: Record<string, string[]> = {
  shared: ['db'],
  db: ['shared'],
  'features/music': ['shared', 'db'],
  'features/korean': ['shared', 'db', 'features/music'],
  'features/dramas': ['shared', 'db', 'features/music'],
  'features/settings': ['shared', 'db', 'features/music', 'features/korean', 'features/dramas'],
  app: ['shared', 'db', 'features/music', 'features/korean', 'features/dramas', 'features/settings'],
  // src/main.tsx startet die Datenbank und danach die App
  '': ['shared', 'db', 'app'],
}

/** Die Datenbank speichert den Lernstand und kennt dafür genau diese Datei. Über die index.ts entstünde ein Kreis. */
const AUSNAHMEN = ['db/repo.ts → features/korean/logic/progress', 'types.ts → features/korean/logic/progress']

const areaOf = (file: string) => file.match(/^(features\/[^/]+|shared|db|app)(?=\/|$)/)?.[1] ?? ''

function resolve(from: string, spec: string): string {
  const parts = from.split('/').slice(0, -1)
  for (const p of spec.split('/')) {
    if (p === '..') parts.pop()
    else if (p !== '.') parts.push(p)
  }
  return parts.join('/')
}

/** Verstöße einer Datei gegen den Aufbau, leer = in Ordnung */
function violations(file: string, code: string): string[] {
  const out: string[] = []
  const area = areaOf(file)
  for (const m of code.matchAll(/(?:from\s+|import\s+|(import)\(\s*)'(\.[^']+)'/g)) {
    const target = resolve(file, m[2])
    const other = areaOf(target)
    const edge = `${file} → ${target}`
    if (other === area || other === '' || AUSNAHMEN.includes(edge)) continue
    if (!ERLAUBT[area].includes(other)) out.push(`${edge}: ${area || 'src'} darf ${other} nicht benutzen`)
    // Ganze Seiten lädt die App verzögert mit import() – die einzige direkte Verbindung am index vorbei
    else if (other.startsWith('features/') && target !== other && !(area === 'app' && m[1])) out.push(`${edge}: bitte über ${other}/index.ts`)
  }
  return out
}

describe('Aufbau von src/', () => {
  const files = Object.entries(sources).map(([f, code]) => [f.replace(/^\.\//, ''), code] as const)

  it('Bereiche halten sich an ihre Grenzen', () => {
    expect(files.length).toBeGreaterThan(50)
    // Tests dürfen zum Vergleichen überall hineinsehen
    expect(files.filter(([f]) => !f.includes('.test.')).flatMap(([f, code]) => violations(f, code))).toEqual([])
  })

  it('erkennt Verstöße', () => {
    expect(violations('features/dramas/Library.tsx', "import { x } from '../music/logic/bgm'")).toHaveLength(1)
    expect(violations('features/dramas/Library.tsx', "import { x } from '../music'")).toEqual([])
    expect(violations('features/music/Music.tsx', "import { x } from '../korean'")).toHaveLength(1)
    expect(violations('shared/ui.tsx', "import { x } from '../features/music'")).toHaveLength(1)
    expect(violations('app/App.tsx', "const S = lazy(() => import('../features/dramas/Stats'))")).toEqual([])
    expect(violations('app/App.tsx', "import S from '../features/dramas/Stats'")).toHaveLength(1)
  })
})
