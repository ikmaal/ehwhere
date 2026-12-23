import { useEffect, useState } from 'react'
import {
  fetchMultiplayerProfileStats,
  fetchSoloProfileStats,
  formatWinRate,
  type MultiplayerProfileStats,
  type SoloProfileStats,
} from '../utils/profileStatsApi'
import { fetchVsProfileStats, type VsProfileStats } from '../utils/vsMatchmakingApi'

type StatsMode = 'solo' | 'multiplayer' | 'ranked'

const STATS_TAB_IDS: Record<StatsMode, string> = {
  solo: 'profile-stats-tab-solo',
  multiplayer: 'profile-stats-tab-multi',
  ranked: 'profile-stats-tab-ranked',
}

type ProfileStatsSectionProps = {
  userId: string
  refreshKey?: number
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

export function ProfileStatsSection({ userId, refreshKey = 0 }: ProfileStatsSectionProps) {
  const [mode, setMode] = useState<StatsMode>('solo')
  const [loading, setLoading] = useState(true)
  const [solo, setSolo] = useState<SoloProfileStats>({
    gamesPlayed: 0,
    bestScore: 0,
    bestRoundScore: 0,
  })
  const [multi, setMulti] = useState<MultiplayerProfileStats>({ gamesPlayed: 0, wins: 0 })
  const [vs, setVs] = useState<VsProfileStats>({
    elo: 1000,
    gamesPlayed: 0,
    wins: 0,
    losses: 0,
    draws: 0,
  })

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void Promise.all([
      fetchSoloProfileStats(userId),
      fetchMultiplayerProfileStats(userId),
      fetchVsProfileStats(userId),
    ]).then(([soloStats, multiStats, vsStats]) => {
        if (cancelled) return
        setSolo(soloStats)
        setMulti(multiStats)
        setVs(vsStats)
        setLoading(false)
      },
    )
    return () => {
      cancelled = true
    }
  }, [userId, refreshKey])

  return (
    <section className="profile-stats-section" aria-label="Your stats">
      <div className="profile-stats-toggle" role="tablist" aria-label="Stats mode">
        <button
          type="button"
          role="tab"
          id="profile-stats-tab-solo"
          aria-selected={mode === 'solo'}
          aria-controls="profile-stats-panel"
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
          id="profile-stats-tab-multi"
          aria-selected={mode === 'multiplayer'}
          aria-controls="profile-stats-panel"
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
          id="profile-stats-tab-ranked"
          aria-selected={mode === 'ranked'}
          aria-controls="profile-stats-panel"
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
        id="profile-stats-panel"
        role="tabpanel"
        aria-labelledby={STATS_TAB_IDS[mode]}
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
          </>
        ) : (
          <>
            <StatRow label="ELO" value={vs.elo.toLocaleString()} loading={loading} />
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
          </>
        )}
      </div>
    </section>
  )
}