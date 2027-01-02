import { useEffect, useState } from 'react'
import { fetchSeason1WinnerUserId } from '../config/season1Winner'

export function useSeason1WinnerUserId(): {
  winnerUserId: string | null
  loading: boolean
} {
  const [winnerUserId, setWinnerUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    void fetchSeason1WinnerUserId()
      .then((id) => {
        if (!cancelled) setWinnerUserId(id)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { winnerUserId, loading }
}