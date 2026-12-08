import { useState } from 'react'
import { Crown } from 'lucide-react'

type Tab = 'global' | 'friends'

const GLOBAL_ROWS = [
  { rank: 1, name: 'PlayerOne', score: '12,480', tier: 'gold' as const },
  { rank: 2, name: 'SGExplorer', score: '11,930', tier: 'silver' as const },
  { rank: 3, name: 'GeoKing', score: '11,720', tier: 'bronze' as const },
  { rank: 4, name: 'MapMaster', score: '11,540' },
  { rank: 5, name: 'Eastie', score: '11,320' },
]

const FRIENDS_ROWS = [
  { rank: 1, name: 'You', score: '8,420', tier: 'gold' as const },
  { rank: 2, name: 'Jayden', score: '7,910', tier: 'silver' as const },
  { rank: 3, name: 'Aisha', score: '7,650', tier: 'bronze' as const },
]

type Row = (typeof GLOBAL_ROWS)[number]

function RankCell({ row }: { row: Row }) {
  if (row.tier) {
    return (
      <Crown
        size={22}
        className={`crown--${row.tier}`}
        fill="currentColor"
        strokeWidth={1.5}
      />
    )
  }
  return <span className="leaderboard-rank">{row.rank}</span>
}

export function LeaderboardPage() {
  const [tab, setTab] = useState<Tab>('global')
  const rows = tab === 'global' ? GLOBAL_ROWS : FRIENDS_ROWS

  return (
    <main className="screen screen--leaderboard screen--with-nav">
      <h1 className="page-title">Leaderboard</h1>

      <div className="segment" role="tablist" aria-label="Leaderboard scope">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'global'}
          className={`segment__btn${tab === 'global' ? ' segment__btn--active' : ''}`}
          onClick={() => setTab('global')}
        >
          Global
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'friends'}
          className={`segment__btn${tab === 'friends' ? ' segment__btn--active' : ''}`}
          onClick={() => setTab('friends')}
        >
          Friends
        </button>
      </div>

      <ul className="leaderboard-list">
        {rows.map((row) => (
          <li key={`${tab}-${row.rank}-${row.name}`} className="leaderboard-row">
            <RankCell row={row} />
            <span className="leaderboard-name">{row.name}</span>
            <span className="leaderboard-score">{row.score}</span>
          </li>
        ))}
      </ul>
    </main>
  )
}