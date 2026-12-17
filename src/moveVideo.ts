import videos from './moveVideos.json'
import type { Move } from './types'

const defaults = new Map(Object.entries(videos))

export function youtubeId(link?: string): string | undefined {
  if (!link) return
  try {
    const url = new URL(link.trim())
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return
    const path = url.pathname.replace(/\/+$/, '')
    let id: string | null | undefined
    if (url.hostname === 'youtu.be') id = path.slice(1)
    else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
      id = path === '/watch' ? url.searchParams.get('v') : path.match(/^\/(?:shorts|embed)\/(.+)$/)?.[1]
    }
    if (id && /^[\w-]{11}$/.test(id)) return id
  } catch {
    return undefined
  }
}

export function videoId(move: Pick<Move, 'name' | 'youtube_url'>) {
  return move.youtube_url == null ? defaults.get(move.name.trim().toLowerCase()) : youtubeId(move.youtube_url)
}

export const watchUrl = (id: string) => 'https://www.youtube.com/watch?v=' + id
