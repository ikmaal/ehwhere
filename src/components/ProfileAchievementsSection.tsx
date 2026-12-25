import { useEffect, useState } from 'react'
import { AchievementBadgeModal } from './AchievementBadgeModal'
import {
  ACHIEVEMENTS,
  getUnlockedAchievementIds,
  type AchievementDefinition,
  type AchievementStats,
} from '../data/achievements'
import { isSeason1Ended, SEASON_1_END_LABEL } from '../data/seasons'
import type { User } from '@supabase/supabase-js'
import {
  fetchLobbyFiveKRoundCounts,
  fetchMultiplayerProfileStats,
  fetchSoloProfileStats,
  type MultiplayerProfileStats,
  type SoloProfileStats,
} from '../utils/profileStatsApi'
import { fetchSoloLeaderboardFirstPlaceUserId } from '../utils/soloLeaderboardApi'

const EMPTY_SOLO: SoloProfileStats = {
  gamesPlayed: 0,
  bestScore: 0,
  bestRoundScore: 0,
  fiveKRounds: 0,
}
const EMPTY_MULTI: MultiplayerProfileStats = { gamesPlayed: 0, wins: 0, fiveKRounds: 0 }

const EMPTY_STATS: AchievementStats = {
  solo: EMPTY_SOLO,
  multi: EMPTY_MULTI,
  rankedFiveKRounds: 0,
}

type ProfileAchievementsSectionProps = {
  user: User
  refreshKey?: number
}

export function ProfileAchievementsSection({
  user,
  refreshKey = 0,
}: ProfileAchievementsSectionProps) {
  const userId = user.id
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<AchievementStats>(EMPTY_STATS)
  const [season1Champion, setSeason1Champion] = useState(false)
  const [focusedAchievement, setFocusedAchievement] =
    useState<AchievementDefinition | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void (async () => {
      try {
        const [solo, multi, lobbyFiveK] = await Promise.all([
          fetchSoloProfileStats(userId),
          fetchMultiplayerProfileStats(userId),
          fetchLobbyFiveKRoundCounts(userId),
        ])
        if (cancelled) return
        setStats({
          solo,
          multi: { ...multi, fiveKRounds: lobbyFiveK.multiplayer },
          rankedFiveKRounds: lobbyFiveK.ranked,
        })

        if (isSeason1Ended()) {
          const firstPlaceUserId = await fetchSoloLeaderboardFirstPlaceUserId()
          if (!cancelled) {
            setSeason1Champion(firstPlaceUserId === userId)
          }
        } else if (!cancelled) {
          setSeason1Champion(false)
        }
      } catch {
        // Keep prior stats on error so earned badges stay styled correctly.
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId, refreshKey])

  const unlockedIds = getUnlockedAchievementIds(stats, user, { season1Champion })
  const isEarned = (achievementId: string) => unlockedIds.has(achievementId)
  const earnedCount = ACHIEVEMENTS.filter((item) => isEarned(item.id)).length

  return (
    <section className="profile-achievements" aria-label="Achievements">
      <div className="profile-achievements__header">
        <h3 className="profile-achievements__title">Achievements</h3>
        <span className="profile-achievements__count">
          {loading ? '—' : `${earnedCount}/${ACHIEVEMENTS.length}`}
        </span>
      </div>

      <ul className="profile-achievements__grid">
        {ACHIEVEMENTS.map((achievement) => {
          const earned = isEarned(achievement.id)
          return (
            <li key={achievement.id}>
              <button
                type="button"
                className={
                  earned
                    ? 'profile-achievement profile-achievement--earned'
                    : 'profile-achievement profile-achievement--locked'
                }
                onClick={() => setFocusedAchievement(achievement)}
                aria-label={`View ${achievement.title} badge`}
              >
                <span className="profile-achievement__media">
                  <img
                    src={achievement.imageUrl}
                    alt=""
                    className="profile-achievement__image"
                    decoding="async"
                  />
                  {earned ? <span className="achievement-shine" aria-hidden /> : null}
                </span>
                <span className="profile-achievement__caption">
                  <span className="profile-achievement__name">{achievement.title}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {focusedAchievement ? (
        <AchievementBadgeModal
          achievement={focusedAchievement}
          earned={isEarned(focusedAchievement.id)}
          statusNote={
            focusedAchievement.id === 'season-1-champion' &&
            !isEarned('season-1-champion') &&
            !isSeason1Ended()
              ? `Season ends ${SEASON_1_END_LABEL}`
              : undefined
          }
          onClose={() => setFocusedAchievement(null)}
        />
      ) : null}
    </section>
  )
}