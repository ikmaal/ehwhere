import { Trophy } from 'lucide-react'

export function LeaderboardPage() {
  return (
    <main className="screen screen--leaderboard screen--with-nav">
      <h1 className="page-title">Leaderboard</h1>

      <div className="leaderboard-coming-soon" role="status">
        <span className="leaderboard-coming-soon__icon" aria-hidden>
          <Trophy size={40} strokeWidth={1.75} />
        </span>
        <p className="leaderboard-coming-soon__title">Coming soon</p>
        <p className="leaderboard-coming-soon__text">
          Global and friends leaderboards are on the way.
        </p>
      </div>
    </main>
  )
}