import { useEffect, useId, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { UserAvatar } from './UserAvatar'
import {
  ACHIEVEMENTS,
  getUnlockedAchievementIds,
  type AchievementStats,
} from '../data/achievements'
import { isSeason1Ended } from '../data/seasons'
import {
  fetchMultiplayerProfileStats,
  fetchSoloProfileStats,
  formatWinRate,
} from '../utils/profileStatsApi'
import {
  fetchVsProfileStats,
  formatVsRecord,
  type VsProfileStats,
} from '../utils/vsMatchmakingApi'
import { fetchProfileAccountCreatedAt } from '../utils/publicProfileApi'
import { fetchSoloLeaderboardFirstPlaceUserId } from '../utils/soloLeaderboardApi'
import type { UserProfilePreview } from './UserProfileAvatarTrigger'

type PublicProfileModalProps = {
  profile: UserProfilePreview
  onClose: () => void
}

const EMPTY_STATS: AchievementStats = {
  solo: { gamesPlayed: 0, bestScore: 0, bestRoundScore: 0 },
  multi: { gamesPlayed: 0, wins: 0 },
}

export function PublicProfileModal({ profile, onClose }: PublicProfileModalProps) {
  const titleId = useId()
  const ignoreBackdropCloseUntil = useRef(0)
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<AchievementStats>(EMPTY_STATS)
  const [accountCreatedAt, setAccountCreatedAt] = useState<string | null>(null)
  const [season1Champion, setSeason1Champion] = useState(false)
  const [vsStats, setVsStats] = useState<VsProfileStats>({
    elo: 1000,
    gamesPlayed: 0,
    wins: 0,
    losses: 0,
    draws: 0,
  })

  useEffect(() => {
    ignoreBackdropCloseUntil.current = performance.now() + 400
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void (async () => {
      try {
        const [solo, multi, vs, createdAt] = await Promise.all([
          fetchSoloProfileStats(profile.userId),
          fetchMultiplayerProfileStats(profile.userId),
          fetchVsProfileStats(profile.userId),
          fetchProfileAccountCreatedAt(profile.userId),
        ])
        if (cancelled) return
        setStats({ solo, multi })
        setVsStats(vs)
        setAccountCreatedAt(createdAt)

        if (isSeason1Ended()) {
          const firstPlaceUserId = await fetchSoloLeaderboardFirstPlaceUserId()
          if (!cancelled) {
            setSeason1Champion(firstPlaceUserId === profile.userId)
          }
        } else if (!cancelled) {
          setSeason1Champion(false)
        }
      } catch {
        if (!cancelled) {
          setStats(EMPTY_STATS)
          setAccountCreatedAt(null)
          setSeason1Champion(false)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [profile.userId])

  const unlockedIds = getUnlockedAchievementIds(stats, null, {
    season1Champion,
    accountCreatedAt,
  })
  const earnedAchievements = ACHIEVEMENTS.filter((item) => unlockedIds.has(item.id))

  const handleBackdropPointerUp = () => {
    if (performance.now() < ignoreBackdropCloseUntil.current) return
    onClose()
  }

  const multiWinsLabel = loading
    ? '—'
    : stats.multi.gamesPlayed > 0
      ? `${stats.multi.wins}W · ${formatWinRate(stats.multi.wins, stats.multi.gamesPlayed)}`
      : `${stats.multi.wins}W`

  return (
    <div
      className="public-profile-modal__backdrop"
      role="presentation"
      onPointerUp={(event) => {
        if (event.target !== event.currentTarget) return
        handleBackdropPointerUp()
      }}
    >
      <div
        className="public-profile-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <article className="public-profile-card">
          <header className="public-profile-card__head">
            <UserAvatar
              className="public-profile-card__avatar"
              avatarUrl={profile.avatarUrl}
              useIconFallback={!profile.avatarUrl}
              iconSize={28}
            />
            <h2 id={titleId} className="public-profile-card__name">
              {profile.displayName}
            </h2>
            <button
              type="button"
              className="public-profile-card__close"
              aria-label="Close profile"
              onClick={onClose}
            >
              <X size={18} strokeWidth={2.25} />
            </button>
          </header>

          <div className="public-profile-card__stats" role="group" aria-label="Player stats">
            <div className="public-profile-stat">
              <span className="public-profile-stat__label">Solo</span>
              <span className="public-profile-stat__value">
                {loading ? '—' : stats.solo.gamesPlayed}
              </span>
            </div>
            <div className="public-profile-stat">
              <span className="public-profile-stat__label">Best</span>
              <span className="public-profile-stat__value">
                {loading ? '—' : stats.solo.bestScore.toLocaleString()}
              </span>
            </div>
            <div className="public-profile-stat">
              <span className="public-profile-stat__label">Multi</span>
              <span className="public-profile-stat__value">
                {loading ? '—' : stats.multi.gamesPlayed}
              </span>
            </div>
            <div className="public-profile-stat">
              <span className="public-profile-stat__label">Wins</span>
              <span className="public-profile-stat__value">{multiWinsLabel}</span>
            </div>
          </div>

          {!loading && vsStats.gamesPlayed > 0 ? (
            <p className="public-profile-card__vs-elo">
              Ranked ELO {vsStats.elo.toLocaleString()} · {formatVsRecord(vsStats)}
            </p>
          ) : null}

          <section className="public-profile-card__achievements" aria-label="Achievements">
            {loading ? (
              <p className="public-profile-card__achievements-empty">Loading badges…</p>
            ) : earnedAchievements.length === 0 ? (
              <p className="public-profile-card__achievements-empty">No badges yet</p>
            ) : (
              <ul className="public-profile-card__badge-row">
                {earnedAchievements.map((achievement) => (
                  <li key={achievement.id}>
                    <span
                      className="public-profile-card__badge"
                      title={achievement.title}
                    >
                      <img src={achievement.imageUrl} alt="" decoding="async" />
                      <span className="achievement-shine" aria-hidden />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </article>
      </div>
    </div>
  )
}