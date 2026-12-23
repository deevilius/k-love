// OST-Suche auf YouTube (ohne API-Schlüssel: Suchseite auslesen)

const OST_RE = /\bost\b|soundtrack|사운드트랙/i

const ytText = (t) => t?.simpleText ?? t?.runs?.map((r) => r.text).join('') ?? t?.content ?? ''

/** Alle Treffer in Dokument-Reihenfolge sammeln (iterativ, die Struktur ist sehr tief verschachtelt) */
function collect(root, pick) {
  const out = []
  const stack = [root]
  while (stack.length) {
    const n = stack.pop()
    if (!n || typeof n !== 'object') continue
    const hit = pick(n)
    if (hit) out.push(hit)
    const children = Array.isArray(n) ? n : Object.values(n)
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i])
  }
  return out
}

const pickPlaylist = (n) => {
  if (n.playlistRenderer?.playlistId) return { kind: 'playlist', id: n.playlistRenderer.playlistId, title: ytText(n.playlistRenderer.title) }
  const l = n.lockupViewModel
  if (l?.contentId && l.contentType === 'LOCKUP_CONTENT_TYPE_PLAYLIST')
    return { kind: 'playlist', id: l.contentId, title: ytText(l.metadata?.lockupMetadataViewModel?.title) }
  return null
}
const pickVideo = (n) => (n.videoRenderer?.videoId ? { kind: 'video', id: n.videoRenderer.videoId, title: ytText(n.videoRenderer.title) } : null)

const normTitle = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

const pickPlaylistVideo = (n) => {
  const r = n.playlistVideoRenderer
  if (r?.videoId) return { id: r.videoId, title: ytText(r.title), channel: ytText(r.shortBylineText) }
  const l = n.lockupViewModel
  if (l?.contentId && l.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO') {
    const md = l.metadata?.lockupMetadataViewModel
    return { id: l.contentId, title: ytText(md?.title), channel: ytText(md?.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text) }
  }
  return null
}

/** Liefert issue(): das letzte Problem beim Auslesen, für „Fehler melden“ */
function setupYoutube({ ipcMain, session }) {
  // Eigene Sitzung nur für diese Abfragen: Ohne Antwort auf die Cookie-Abfrage zeigt YouTube in der EU
  // statt Playlists die Seite „Before you continue“. SOCS=CAI = nur notwendige Cookies.
  let ytSession = null
  async function youtubeSession() {
    if (!ytSession) {
      const ses = session.fromPartition('klove-youtube-search')
      await ses.cookies.set({ url: 'https://www.youtube.com', domain: '.youtube.com', name: 'SOCS', value: 'CAI', secure: true, expirationDate: Date.now() / 1000 + 365 * 24 * 3600 })
      ytSession = ses
    }
    return ytSession
  }

  /**
   * Letztes Problem beim Auslesen von YouTube (für „Fehler melden“). Ändert YouTube das Seitenformat,
   * findet die OST-Suche sonst stillschweigend nichts mehr.
   */
  let youtubeIssue = null
  function noteYoutubeIssue(msg) {
    youtubeIssue = `${new Date().toISOString()} ${msg}`
    console.warn('YouTube:', msg)
  }

  /** Liest die Seitendaten (ytInitialData) einer YouTube-Seite */
  async function youtubeData(url) {
    const ses = await youtubeSession()
    const res = await ses.fetch(url, { headers: { 'Accept-Language': 'en-US,en;q=0.9' }, credentials: 'include' })
    if (!res.ok) {
      noteYoutubeIssue(`HTTP ${res.status}`)
      return null
    }
    const m = (await res.text()).match(/ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s)
    if (!m) {
      noteYoutubeIssue('ytInitialData nicht gefunden – Seitenformat geändert?')
      return null
    }
    try {
      return JSON.parse(m[1])
    } catch {
      noteYoutubeIssue('ytInitialData nicht lesbar – Seitenformat geändert?')
      return null
    }
  }

  const youtubeResults = (query, filter) =>
    youtubeData(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}${filter ? `&sp=${filter}` : ''}`)

  /**
   * Erst eine OST-Playlist, sonst ein OST-Video zum Drama-Titel.
   * Ein Treffer muss „OST“/„Soundtrack“ und den Drama-Titel enthalten – lieber nichts als etwas Falsches.
   */
  async function findYoutubeOst(title) {
    if (typeof title !== 'string' || !title.trim() || title.length > 200) return null
    const t = normTitle(title)
    const fits = (hit) => OST_RE.test(hit.title) && normTitle(hit.title).includes(t)
    const query = `${title.trim()} OST`
    try {
      const pl = collect(await youtubeResults(query, 'EgIQAw%3D%3D'), pickPlaylist).find(fits)
      if (pl) return pl
      const data = await youtubeResults(query)
      const videos = collect(data, pickVideo)
      // Eine Suche ohne einen einzigen erkannten Treffer deutet auf ein neues Format hin
      if (data && !videos.length) noteYoutubeIssue('Suchergebnisse ohne erkannte Videos – Seitenformat geändert?')
      return videos.find(fits) ?? null
    } catch (e) {
      noteYoutubeIssue(`OST-Suche: ${e?.message ?? e}`)
      return null
    }
  }

  /** Die ersten Videos einer YouTube-Playlist ({ id, title, channel }[]), bei Fehlern [] */
  async function youtubePlaylistItems(listId, max = 25) {
    if (typeof listId !== 'string' || !/^[\w-]{10,64}$/.test(listId)) return []
    try {
      const items = collect(await youtubeData(`https://www.youtube.com/playlist?list=${listId}`), pickPlaylistVideo)
      const seen = new Set()
      return items.filter((v) => v.title && !seen.has(v.id) && seen.add(v.id)).slice(0, max)
    } catch {
      return []
    }
  }

  ipcMain.handle('klove:youtube-find-ost', (_e, title) => findYoutubeOst(title))
  ipcMain.handle('klove:youtube-playlist-items', (_e, listId) => youtubePlaylistItems(listId))

  return { issue: () => youtubeIssue }
}

module.exports = { setupYoutube }
