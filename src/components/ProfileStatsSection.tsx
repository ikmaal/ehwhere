import { useEffect, useState } from 'react'
import {
  fetchLobbyFiveKRoundCounts,
  fetchMultiplayerProfileStats,
  fetchSoloProfileStats,
  formatWinRate,
  type MultiplayerProfileStats,
  type SoloProfileStats,
} from '../utils/profileStatsApi'
import { fetchVsProfileStats, type VsProfileStats } from '../utils/vsMatchmakingApi'

type StatsMode = 'solo' | 'multiplayer' | 'ranked'

type ProfileStatsSectionProps = {
  userId: string
  refreshKey?: number
  className?: string
  /** Prefix for tab/panel element ids (avoids duplicates when embedded in a modal). */
  idPrefix?: string
}

function StatRow({
  label,
  value,
  loading,
}: {
  label: string
  value: string
  loading: boolean
}) {
  return (
    <div className="profile-stats-row">
      <span className="profile-stats-row__label">{label}</span>
      <span className="profile-stats-row__value">{loading ? '—' : value}</span>
    </div>
  )
}

export function ProfileStatsSection({
  userId,
  refreshKey = 0,
  className,
  idPrefix = '',
}: ProfileStatsSectionProps) {
  const statsTabIds: Record<StatsMode, string> = {
    solo: `${idPrefix}profile-stats-tab-solo`,
    multiplayer: `${idPrefix}profile-stats-tab-multi`,
    ranked: `${idPrefix}profile-stats-tab-ranked`,
  }
  const statsPanelId = `${idPrefix}profile-stats-panel`

  const [mode, setMode] = useState<StatsMode>('solo')
  const [loading, setLoading] = useState(true)
  const [solo, setSolo] = useState<SoloProfileStats>({
    gamesPlayed: 0,
    bestScore: 0,
    bestRoundScore: 0,
    fiveKRounds: 0,
  })
  const [multi, setMulti] = useState<MultiplayerProfileStats>({
    gamesPlayed: 0,
    wins: 0,
    fiveKRounds: 0,
  })
  const [vs, setVs] = useState<VsProfileStats>({
    elo: 1000,
    gamesPlayed: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    fiveKRounds: 0,
  })

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void Promise.all([
      fetchSoloProfileStats(userId),
      fetchMultiplayerProfileStats(userId),
      fetchVsProfileStats(userId),
      fetchLobbyFiveKRoundCounts(userId),
    ])
      .then(([soloStats, multiStats, vsStats, lobbyFiveK]) => {
        if (cancelled) return
        setSolo(soloStats)
        setMulti({ ...multiStats, fiveKRounds: lobbyFiveK.multiplayer })
        setVs({ ...vsStats, fiveKRounds: lobbyFiveK.ranked })
        setLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [userId, refreshKey])

  if (!userId) return null

  const sectionClass = className
    ? `profile-stats-section ${className}`
    : 'profile-stats-section'

  return (
    <section className={sectionClass} aria-label="Player stats">
      <div className="profile-stats-toggle" role="tablist" aria-label="Stats mode">
        <button
          type="button"
          role="tab"
          id={statsTabIds.solo}
          aria-selected={mode === 'solo'}
          aria-controls={statsPanelId}
          className={
            mode === 'solo'
              ? 'profile-stats-toggle__btn profile-stats-toggle__btn--active'
              : 'profile-stats-toggle__btn'
          }
          onClick={() => setMode('solo')}
        >
          Solo
        </button>
        <button
          type="button"
          role="tab"
          id={statsTabIds.multiplayer}
          aria-selected={mode === 'multiplayer'}
          aria-controls={statsPanelId}
          className={
            mode === 'multiplayer'
              ? 'profile-stats-toggle__btn profile-stats-toggle__btn--active'
              : 'profile-stats-toggle__btn'
          }
          onClick={() => setMode('multiplayer')}
        >
          Multiplayer
        </button>
        <button
          type="button"
          role="tab"
          id={statsTabIds.ranked}
          aria-selected={mode === 'ranked'}
          aria-controls={statsPanelId}
          className={
            mode === 'ranked'
              ? 'profile-stats-toggle__btn profile-stats-toggle__btn--active'
              : 'profile-stats-toggle__btn'
          }
          onClick={() => setMode('ranked')}
        >
          Ranked
        </button>
      </div>

      <div
        id={statsPanelId}
        role="tabpanel"
        aria-labelledby={statsTabIds[mode]}
        className="profile-stats-panel"
      >
        {mode === 'solo' ? (
          <>
            <StatRow
              label="Games played"
              value={String(solo.gamesPlayed)}
              loading={loading}
            />
            <StatRow
              label="Best score"
              value={(solo.bestScore ?? 0).toLocaleString()}
              loading={loading}
            />
            <StatRow
              label="5K Rounds"
              value={String(solo.fiveKRounds)}
              loading={loading}
            />
          </>
        ) : mode === 'multiplayer' ? (
          <>
            <StatRow
              label="Games played"
              value={String(multi.gamesPlayed)}
              loading={loading}
            />
            <StatRow label="Wins" value={String(multi.wins)} loading={loading} />
            <StatRow
              label="Win rate"
              value={formatWinRate(multi.wins, multi.gamesPlayed)}
              loading={loading}
            />
            <StatRow
              label="5K Rounds"
              value={String(multi.fiveKRounds)}
              loading={loading}
            />
          </>
        ) : (
          <>
            <StatRow
              label="ELO"
              value={(Number.isFinite(vs.elo) ? vs.elo : 1000).toLocaleString()}
              loading={loading}
            />
            <StatRow
              label="Games played"
              value={String(vs.gamesPlayed)}
              loading={loading}
            />
            <StatRow label="Wins" value={String(vs.wins)} loading={loading} />
            <StatRow
              label="Win rate"
              value={formatWinRate(vs.wins, vs.gamesPlayed)}
              loading={loading}
            />
            <StatRow
              label="5K Rounds"
              value={String(vs.fiveKRounds)}
              loading={loading}
            />
          </>
        )}
      </div>
    </section>
  )
}