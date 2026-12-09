import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  fetchUserGameHistory,
  type GameHistoryEntry,
} from '../utils/gameHistoryApi'

function formatFinishedAt(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

type ProfileGameHistoryProps = {
  user: User
}

export function ProfileGameHistory({ user }: ProfileGameHistoryProps) {
  const [entries, setEntries] = useState<GameHistoryEntry[]>([])
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }

    let cancelled = false
    void fetchUserGameHistory(user.id).then((rows) => {
      if (cancelled) return
      setEntries(rows)
      setLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [user.id])

  return (
    <section className="profile-history" aria-labelledby="profile-history-title">
      <h3 id="profile-history-title" className="profile-history__title">
        Game history
      </h3>

      {loading ? (
        <p className="profile-history__empty">Loading your games…</p>
      ) : entries.length === 0 ? (
        <p className="profile-history__empty">
          Finish a signed-in multiplayer match to see it here.
        </p>
      ) : (
        <ul className="profile-history__list">
          {entries.map((game) => (
            <li key={game.id} className="profile-history__card">
              <header className="profile-history__card-head">
                <div>
                  <p className="profile-history__mode">
                    {game.gameMode} · {game.rounds} rounds
                  </p>
                  <p className="profile-history__meta">
                    {game.lobbyCode} · {formatFinishedAt(game.finishedAt)}
                  </p>
                </div>
              </header>
              <ul className="profile-history__standings">
                {game.players.map((player) => (
                  <li key={player.userId} className="profile-history__standing">
                    <span>
                      {player.rank}. {player.displayName}
                      {player.userId === user.id ? ' (you)' : ''}
                    </span>
                    <span>{player.totalPoints.toLocaleString()} pts</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}