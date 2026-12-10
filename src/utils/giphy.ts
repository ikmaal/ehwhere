const GIPHY_BASE = 'https://api.giphy.com/v1/gifs'

export type GifAvatarOption = {
  id: string
  previewUrl: string
  avatarUrl: string
  width: number
  height: number
}

type GiphyImage = {
  url?: string
  width?: string
  height?: string
}

type GiphyGif = {
  id?: string
  images?: {
    downsized_medium?: GiphyImage
    downsized_small?: GiphyImage
    fixed_height?: GiphyImage
    fixed_width_small?: GiphyImage
    preview_gif?: GiphyImage
  }
}

function getGiphyApiKey(): string | null {
  const key = import.meta.env.VITE_GIPHY_API_KEY
  if (typeof key !== 'string') return null
  const trimmed = key.trim()
  return trimmed.length > 0 ? trimmed : null
}

export function isGifAvatarsConfigured(): boolean {
  return getGiphyApiKey() != null
}

function parseDimension(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function mapGiphyResult(row: GiphyGif): GifAvatarOption | null {
  const id = typeof row.id === 'string' ? row.id : ''
  const images = row.images
  const avatar =
    images?.downsized_medium ??
    images?.fixed_height ??
    images?.downsized_small ??
    images?.fixed_width_small
  const preview =
    images?.fixed_width_small ??
    images?.downsized_small ??
    images?.preview_gif ??
    avatar

  const avatarUrl = avatar?.url?.trim()
  const previewUrl = preview?.url?.trim() ?? avatarUrl
  if (!id || !avatarUrl || !previewUrl) return null

  return {
    id,
    previewUrl,
    avatarUrl,
    width: parseDimension(avatar?.width, 200),
    height: parseDimension(avatar?.height, 200),
  }
}

async function fetchGiphyGifs(
  path: 'search' | 'trending',
  params: Record<string, string>,
): Promise<GifAvatarOption[]> {
  const apiKey = getGiphyApiKey()
  if (!apiKey) return []

  const query = new URLSearchParams({
    api_key: apiKey,
    limit: '24',
    rating: 'g',
    ...params,
  })

  const url =
    path === 'search'
      ? `${GIPHY_BASE}/search?${query.toString()}`
      : `${GIPHY_BASE}/trending?${query.toString()}`

  const response = await fetch(url)
  if (!response.ok) {
    throw new Error('Could not load GIFs right now. Try again in a moment.')
  }

  const body = (await response.json()) as { data?: GiphyGif[] }
  return (body.data ?? [])
    .map(mapGiphyResult)
    .filter((item): item is GifAvatarOption => item != null)
}

export async function searchGifAvatars(query: string): Promise<GifAvatarOption[]> {
  const trimmed = query.trim()
  if (!trimmed) return fetchTrendingGifAvatars()
  return fetchGiphyGifs('search', { q: trimmed })
}

export async function fetchTrendingGifAvatars(): Promise<GifAvatarOption[]> {
  return fetchGiphyGifs('trending', {})
}

export function isLikelyGifAvatarUrl(url: string | null | undefined): boolean {
  if (!url) return false
  const lower = url.toLowerCase()
  if (lower.includes('.gif')) return true
  try {
    const host = new URL(url).hostname.toLowerCase()
    return (
      host.endsWith('.giphy.com') ||
      host === 'giphy.com' ||
      host.endsWith('.tenor.com')
    )
  } catch {
    return false
  }
}