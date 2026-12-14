import { useEffect, useState } from 'react'
import { AchievementBadgeModal } from './AchievementBadgeModal'
import {
  ACHIEVEMENTS,
  getUnlockedAchievementIds,
  type AchievementDefinition,
} from '../data/achievements'
import type { User } from '@supabase/supabase-js'
import { fetchSoloProfileStats, type SoloProfileStats } from '../utils/profileStatsApi'

const EMPTY_SOLO: SoloProfileStats = { gamesPlayed: 0, bestScore: 0, bestRoundScore: 0 }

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
  const [solo, setSolo] = useState<SoloProfileStats>(EMPTY_SOLO)
  const [focusedAchievement, setFocusedAchievement] =
    useState<AchievementDefinition | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setSolo(EMPTY_SOLO)
    void fetchSoloProfileStats(userId).then((stats) => {
      if (cancelled) return
      setSolo(stats)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [userId, refreshKey])

  const unlockedIds = getUnlockedAchievementIds(loading ? EMPTY_SOLO : solo, user)
  const isEarned = (achievementId: string) =>
    unlockedIds.has(achievementId) && (!loading || achievementId === 'day-1')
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
          onClose={() => setFocusedAchievement(null)}
        />
      ) : null}
    </section>
  )
}