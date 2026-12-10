import { useCallback, useEffect, useId, useState } from 'react'
import { Search } from 'lucide-react'
import {
  isGifAvatarsConfigured,
  searchGifAvatars,
  type GifAvatarOption,
} from '../utils/giphy'

const SEARCH_DEBOUNCE_MS = 350

type ProfileGifPickerProps = {
  selectedUrl: string | null
  onSelect: (gif: GifAvatarOption) => void
  disabled?: boolean
}

export function ProfileGifPicker({ selectedUrl, onSelect, disabled = false }: ProfileGifPickerProps) {
  const searchId = useId()
  const [query, setQuery] = useState('')
  const [gifs, setGifs] = useState<GifAvatarOption[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const configured = isGifAvatarsConfigured()

  const loadGifs = useCallback(async (searchQuery: string) => {
    if (!configured) return
    setLoading(true)
    setError(null)
    try {
      const results = await searchGifAvatars(searchQuery)
      setGifs(results)
      if (results.length === 0) {
        setError(searchQuery.trim() ? 'No GIFs found. Try another search.' : 'No GIFs to show yet.')
      }
    } catch (loadError) {
      setGifs([])
      setError(loadError instanceof Error ? loadError.message : 'Could not load GIFs.')
    } finally {
      setLoading(false)
    }
  }, [configured])

  useEffect(() => {
    if (!configured) return
    const timer = window.setTimeout(() => {
      void loadGifs(query)
    }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [configured, loadGifs, query])

  if (!configured) {
    return (
      <p className="profile-gif-picker__setup">
        GIF search is not enabled in this build. Locally, set <code>VITE_GIPHY_API_KEY</code> in{' '}
        <code>.env.local</code> and restart <code>npm run dev</code>. On GitHub Pages, add a repository
        secret named <code>VITE_GIPHY_API_KEY</code> and redeploy. Get a free beta key from{' '}
        <a href="https://developers.giphy.com/dashboard/" target="_blank" rel="noreferrer">
          GIPHY Developers
        </a>
        .
      </p>
    )
  }

  return (
    <div className="profile-gif-picker">
      <label className="profile-gif-picker__search" htmlFor={searchId}>
        <Search className="profile-gif-picker__search-icon" size={18} strokeWidth={2} />
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search GIFs…"
          autoComplete="off"
          disabled={disabled || loading}
        />
      </label>

      {error && gifs.length === 0 ? <p className="profile-gif-picker__hint">{error}</p> : null}

      <div className="profile-gif-picker__grid" role="listbox" aria-label="GIF choices">
        {gifs.map((gif) => {
          const selected = selectedUrl === gif.avatarUrl
          return (
            <button
              key={gif.id}
              type="button"
              role="option"
              aria-selected={selected}
              className={`profile-gif-picker__item${selected ? ' profile-gif-picker__item--selected' : ''}`}
              disabled={disabled}
              onClick={() => onSelect(gif)}
            >
              <span className="profile-gif-picker__thumb">
                <img src={gif.previewUrl} alt="" loading="lazy" decoding="async" />
              </span>
            </button>
          )
        })}
      </div>

      {loading ? <p className="profile-gif-picker__loading">Loading GIFs…</p> : null}

      <p className="profile-gif-picker__credit">
        <a href="https://giphy.com" target="_blank" rel="noreferrer">
          Powered by GIPHY
        </a>
      </p>
    </div>
  )
}