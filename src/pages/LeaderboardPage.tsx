import { useEffect, useState } from 'react'
import { Crown, Loader2, Trophy } from 'lucide-react'
import { UserProfileAvatarTrigger } from '../components/UserProfileAvatarTrigger'
import { UserAvatar } from '../components/UserAvatar'
import { useAuth } from '../contexts/AuthContext'
import { getAvatarUrl } from '../utils/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import { SeasonInfoModal } from '../components/SeasonInfoModal'
import {
  fetchSoloLeaderboard,
  type SoloLeaderboardRow,
} from '../utils/soloLeaderboardApi'

const leaderboardHeroUrl = `${import.meta.env.BASE_URL}ehwhere_leaderboard.jpg`

export function LeaderboardPage() {
  const { user } = useAuth()
  const [rows, setRows] = useState<SoloLeaderboardRow[]>([])
  const [loading, setLoading] = useState(true)
  const [seasonInfoOpen, setSeasonInfoOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    void fetchSoloLeaderboard().then((list) => {
      if (!cancelled) {
        setRows(list)
        setLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const showEmpty = !loading && rows.length === 0

  return (
    <main className="screen screen--leaderboard screen--with-nav">
      <img
        className="leaderboard-hero"
        src={leaderboardHeroUrl}
        alt=""
        aria-hidden
        decoding="async"
      />

      <div className="leaderboard-body">
        <header className="leaderboard-head">
          <div className="leaderboard-head__titles">
            <p className="leaderboard-label">Solo Play</p>
            <p className="leaderboard-head__hint">Classic · 5 rounds · 1 min per round</p>
          </div>
          <button
            type="button"
            className="leaderboard-season-info"
            onClick={() => setSeasonInfoOpen(true)}
          >
            Season Info
          </button>
        </header>

        {loading ? (
          <div className="leaderboard-loading" role="status">
            <Loader2 className="leaderboard-loading__icon" size={28} strokeWidth={2} />
            <p className="leaderboard-loading__text">Loading rankings…</p>
          </div>
        ) : showEmpty ? (
          <div className="leaderboard-coming-soon" role="status">
            <span className="leaderboard-coming-soon__icon" aria-hidden>
              <Trophy size={40} strokeWidth={1.75} />
            </span>
            <p className="leaderboard-coming-soon__title">No scores yet</p>
            <p className="leaderboard-coming-soon__text">
              {isSupabaseConfigured
                ? 'Be the first to post a solo run from the home screen.'
                : 'Connect Supabase to enable the solo leaderboard.'}
            </p>
          </div>
        ) : (
          <ul className="leaderboard-list">
            {rows.map((row, index) => {
              const isYou = user?.id === row.userId
              return (
                <li
                  key={row.userId}
                  className={`leaderboard-row${isYou ? ' leaderboard-row--you' : ''}`}
                >
                  <span
                    className={`leaderboard-row__rank${index < 3 ? ' leaderboard-row__rank--top' : ''}`}
                  >
                    {index + 1}
                  </span>

                  <div className="leaderboard-row__player">
                    <span
                      className={
                        index === 0
                          ? 'leaderboard-row__avatar-wrap leaderboard-row__avatar-wrap--first'
                          : 'leaderboard-row__avatar-wrap'
                      }
                    >
                      {isYou ? (
                        <UserAvatar
                          className="leaderboard-row__avatar"
                          avatarUrl={row.avatarUrl ?? getAvatarUrl(user)}
                          iconSize={20}
                        />
                      ) : (
                        <UserProfileAvatarTrigger
                          profile={{
                            userId: row.userId,
                            displayName: row.displayName,
                            avatarUrl: row.avatarUrl,
                          }}
                          className="leaderboard-row__avatar"
                          iconSize={20}
                        />
                      )}
                      {index === 0 ? (
                        <span className="leaderboard-row__crown" aria-hidden>
                          <Crown size={14} strokeWidth={2.25} fill="currentColor" />
                        </span>
                      ) : null}
                    </span>
                    <p className="leaderboard-row__name">
                      <span className="leaderboard-row__name-text">{row.displayName}</span>
                      {isYou ? <span className="leaderboard-row__you">You</span> : null}
                    </p>
                  </div>

                  <span className="leaderboard-row__score">
                    {row.bestScore.toLocaleString()}
                    <span className="leaderboard-row__score-suffix"> pts</span>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {seasonInfoOpen ? <SeasonInfoModal onClose={() => setSeasonInfoOpen(false)} /> : null}
    </main>
  )
}