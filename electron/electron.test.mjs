// Tests für die Electron-Hilfsmodule (ohne Electron selbst)
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { htmlToText, compareVersions } = require('./text.cjs')
const { readLegacyProfile, readLegacyPrefs, legacyProfileDir } = require('./legacyFiles.cjs')
const { createImageCache, decodeUrl } = require('./imageCache.cjs')

const profile = (n) => JSON.stringify({ app: 'k-love', dramas: Array.from({ length: n }, (_, i) => ({ id: String(i), title: `D${i}` })) })

let dir
beforeEach(() => (dir = fs.mkdtempSync(path.join(os.tmpdir(), 'klove-test-'))))
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

describe('htmlToText', () => {
  it('macht aus Release-HTML lesbaren Text', () => {
    expect(htmlToText('<ul><li>Neu &amp; schön</li><li>Fix</li></ul>')).toBe('• Neu & schön\n• Fix')
    expect(htmlToText('<p>A</p><p>B</p>')).toBe('A\nB')
  })
})

describe('compareVersions', () => {
  it('vergleicht numerisch', () => {
    expect(compareVersions('0.10.0', '0.9.9')).toBeGreaterThan(0)
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0)
  })
})

describe('Alte Dateien (nur lesen)', () => {
  it('findet das alte Profil im früher gewählten Ordner', () => {
    const userData = path.join(dir, 'ud')
    const prof = path.join(dir, 'Meins')
    fs.mkdirSync(userData)
    fs.mkdirSync(prof)
    fs.writeFileSync(path.join(userData, 'backup-config.json'), JSON.stringify({ dir: prof, enabled: true }))
    fs.writeFileSync(path.join(prof, 'k-love-profil.json'), profile(4))
    expect(legacyProfileDir(userData, dir)).toBe(prof)
    expect(JSON.parse(readLegacyProfile(userData, dir).text).dramas).toHaveLength(4)
    // nichts wurde verändert
    expect(fs.readFileSync(path.join(prof, 'k-love-profil.json'), 'utf8')).toBe(profile(4))
  })

  it('nimmt „vorher“, wenn das Profil unlesbar ist, und liefert sonst null', () => {
    const docs = path.join(dir, 'docs')
    fs.mkdirSync(path.join(docs, 'K-Love'), { recursive: true })
    expect(readLegacyProfile(dir, docs)).toBeNull()
    fs.writeFileSync(path.join(docs, 'K-Love', 'k-love-profil.json'), '{ kaputt')
    fs.writeFileSync(path.join(docs, 'K-Love', 'k-love-profil.vorher.json'), profile(2))
    expect(readLegacyProfile(dir, docs).name).toBe('k-love-profil.vorher.json')
  })

  it('liest prefs.json, wenn vorhanden', () => {
    expect(readLegacyPrefs(dir)).toBeNull()
    fs.writeFileSync(path.join(dir, 'prefs.json'), JSON.stringify({ adblock: false }))
    expect(readLegacyPrefs(dir)).toEqual({ adblock: false })
  })
})

describe('Poster-Zwischenspeicher', () => {
  const enc = (u) => `klove-img://cache/${Buffer.from(u).toString('base64url')}`

  it('akzeptiert nur https-Adressen', () => {
    expect(decodeUrl(enc('https://static.tvmaze.com/a.jpg'))).toBe('https://static.tvmaze.com/a.jpg')
    expect(decodeUrl(enc('file:///C:/Windows/win.ini'))).toBeNull()
    expect(decodeUrl('klove-img://anders/abc')).toBeNull()
  })

  it('lädt ein Bild einmal und danach von der Festplatte', async () => {
    let calls = 0
    const fetchFn = async () => {
      calls++
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/jpeg' } })
    }
    const cache = createImageCache(dir, fetchFn)
    const req = { url: enc('https://example.org/p.jpg') }
    expect((await cache.handle(req)).status).toBe(200)
    const res = await cache.handle(req)
    expect(res.headers.get('content-type')).toBe('image/jpeg')
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
    expect(calls).toBe(1)
  })

  it('speichert keine Nicht-Bilder', async () => {
    const cache = createImageCache(dir, async () => new Response('<html>', { headers: { 'content-type': 'text/html' } }))
    expect((await cache.handle({ url: enc('https://example.org/x') })).status).toBe(502)
    expect(fs.readdirSync(dir)).toEqual([])
  })
})
