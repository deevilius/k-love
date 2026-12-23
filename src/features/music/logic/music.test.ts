import { describe, expect, it } from 'vitest'
import { detectSource, embedUrl, youtubeVideoId } from './music'

describe('Musik-Links', () => {
  it('erkennt YouTube-Video-IDs', () => {
    expect(youtubeVideoId('https://www.youtube.com/watch?v=abc123&list=x')).toBe('abc123')
    expect(youtubeVideoId('https://youtu.be/xyz')).toBe('xyz')
    expect(youtubeVideoId('https://www.youtube.com/shorts/sh1')).toBe('sh1')
    expect(youtubeVideoId('kein link')).toBeNull()
  })

  it('baut Embed-Adressen', () => {
    expect(embedUrl('https://youtu.be/xyz')).toContain('youtube-nocookie.com/embed/xyz')
    expect(embedUrl('https://open.spotify.com/track/123')).toBe('https://open.spotify.com/embed/track/123')
    expect(detectSource('https://open.spotify.com/track/123')).toBe('spotify')
  })
})
