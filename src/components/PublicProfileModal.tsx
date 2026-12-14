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

  useEffect(() => {
    ignoreBackdropCloseUntil.current = performance.now() + 400
  }, [])
  const [stats, setStats] = useState<AchievementStats>(EMPTY_STATS)
  const [accountCreatedAt, setAccountCreatedAt] = useState<string | null>(null)
  const [season1Champion, setSeason1Champion] = useState(false)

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
        const [solo, multi, createdAt] = await Promise.all([
          fetchSoloProfileStats(profile.userId),
          fetchMultiplayerProfileStats(profile.userId),
          fetchProfileAccountCreatedAt(profile.userId),
        ])
        if (cancelled) return
        setStats({ solo, multi })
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
        <button
          type="button"
          className="public-profile-modal__close"
          aria-label="Close profile"
          onClick={onClose}
        >
          <X size={20} strokeWidth={2.5} />
        </button>

        <article className="public-profile-card">
          <UserAvatar
            className="public-profile-card__avatar"
            avatarUrl={profile.avatarUrl}
            useIconFallback={!profile.avatarUrl}
            iconSize={40}
          />
          <h2 id={titleId} className="public-profile-card__name">
            {profile.displayName}
          </h2>

          <div className="public-profile-card__stats" aria-label="Player stats">
            <div className="public-profile-stat">
              <span className="public-profile-stat__label">Solo games</span>
              <span className="public-profile-stat__value">
                {loading ? '—' : String(stats.solo.gamesPlayed)}
              </span>
            </div>
            <div className="public-profile-stat">
              <span className="public-profile-stat__label">Solo best</span>
              <span className="public-profile-stat__value">
                {loading ? '—' : stats.solo.bestScore.toLocaleString()}
              </span>
            </div>
            <div className="public-profile-stat">
              <span className="public-profile-stat__label">Multi games</span>
              <span className="public-profile-stat__value">
                {loading ? '—' : String(stats.multi.gamesPlayed)}
              </span>
            </div>
            <div className="public-profile-stat">
              <span className="public-profile-stat__label">Multi wins</span>
              <span className="public-profile-stat__value">
                {loading
                  ? '—'
                  : `${stats.multi.wins} · ${formatWinRate(stats.multi.wins, stats.multi.gamesPlayed)}`}
              </span>
            </div>
          </div>

          <div className="public-profile-card__achievements">
            <h3 className="public-profile-card__achievements-title">Achievements</h3>
            {loading ? (
              <p className="public-profile-card__achievements-empty">Loading…</p>
            ) : earnedAchievements.length === 0 ? (
              <p className="public-profile-card__achievements-empty">None unlocked yet</p>
            ) : (
              <ul className="public-profile-card__badge-grid">
                {earnedAchievements.map((achievement) => (
                  <li key={achievement.id} className="public-profile-card__badge-item">
                    <span className="public-profile-card__badge-media">
                      <img
                        src={achievement.imageUrl}
                        alt=""
                        className="public-profile-card__badge-image"
                        decoding="async"
                      />
                      <span className="achievement-shine" aria-hidden />
                    </span>
                    <span className="public-profile-card__badge-name">{achievement.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </article>
      </div>
    </div>
  )
}