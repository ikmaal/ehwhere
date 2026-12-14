import { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import { ACHIEVEMENTS, getUnlockedAchievementIds } from '../data/achievements'
import { fetchSoloProfileStats } from '../utils/profileStatsApi'

type ProfileAchievementsSectionProps = {
  userId: string
  refreshKey?: number
}

export function ProfileAchievementsSection({
  userId,
  refreshKey = 0,
}: ProfileAchievementsSectionProps) {
  const [loading, setLoading] = useState(true)
  const [unlockedIds, setUnlockedIds] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void fetchSoloProfileStats(userId).then((solo) => {
      if (cancelled) return
      setUnlockedIds(getUnlockedAchievementIds(solo))
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [userId, refreshKey])

  const earnedCount = ACHIEVEMENTS.filter((item) => unlockedIds.has(item.id)).length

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
          const earned = !loading && unlockedIds.has(achievement.id)
          return (
            <li key={achievement.id}>
              <figure
                className={
                  earned
                    ? 'profile-achievement profile-achievement--earned'
                    : 'profile-achievement profile-achievement--locked'
                }
              >
                <div className="profile-achievement__media">
                  <img
                    src={achievement.imageUrl}
                    alt=""
                    className="profile-achievement__image"
                    decoding="async"
                  />
                  {!earned ? (
                    <span className="profile-achievement__lock" aria-hidden>
                      <Lock size={16} strokeWidth={2.5} />
                    </span>
                  ) : null}
                </div>
                <figcaption className="profile-achievement__caption">
                  <span className="profile-achievement__name">{achievement.title}</span>
                </figcaption>
              </figure>
            </li>
          )
        })}
      </ul>
    </section>
  )
}