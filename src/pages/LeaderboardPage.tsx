import { useEffect, useMemo, useState } from 'react'
import { Calendar, Crown, Loader2, Trophy } from 'lucide-react'
import { UserProfileAvatarTrigger } from '../components/UserProfileAvatarTrigger'
import { UserAvatar } from '../components/UserAvatar'
import { useAuth } from '../contexts/AuthContext'
import { getAvatarUrl } from '../utils/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import { SeasonInfoModal } from '../components/SeasonInfoModal'
import { DailyChallengeDateCalendar } from '../components/DailyChallengeDateCalendar'
import {
  DAILY_CHALLENGE_GAME_MODE,
  DAILY_CHALLENGE_ROUNDS,
  DAILY_CHALLENGE_TIME_MINUTES,
  formatDailyChallengeResetCountdown,
  getDailyChallengeDateKey,
  msUntilDailyChallengeReset,
} from '../utils/dailyChallenge'
import {
  formatChallengeDateLabel,
  parseChallengeDateKey,
} from '../utils/dailyChallengeCalendar'
import {
  fetchDailyChallengeLeaderboard,
  type DailyChallengeLeaderboardRow,
} from '../utils/dailyChallengeApi'
import {
  fetchSoloLeaderboard,
  type SoloLeaderboardRow,
} from '../utils/soloLeaderboardApi'
import { formatRoundsLabel, formatTimeLabel } from '../utils/lobby'

const leaderboardHeroUrl = `${import.meta.env.BASE_URL}ehwhere_leaderboard.jpg`
const LEADERBOARD_LIMIT = 50

type LeaderboardTab = 'solo' | 'daily'

type LeaderboardRowView = {
  userId: string
  displayName: string
  avatarUrl: string | null
  score: number
}

function soloRowsToView(rows: SoloLeaderboardRow[]): LeaderboardRowView[] {
  return rows.map((row) => ({
    userId: row.userId,
    displayName: row.displayName,
    avatarUrl: row.avatarUrl,
    score: row.bestScore,
  }))
}

function dailyRowsToView(rows: DailyChallengeLeaderboardRow[]): LeaderboardRowView[] {
  return rows.map((row) => ({
    userId: row.userId,
    displayName: row.displayName,
    avatarUrl: row.avatarUrl,
    score: row.totalScore,
  }))
}

export function LeaderboardPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState<LeaderboardTab>('solo')
  const [soloRows, setSoloRows] = useState<LeaderboardRowView[]>([])
  const [dailyRows, setDailyRows] = useState<LeaderboardRowView[]>([])
  const [loadingSolo, setLoadingSolo] = useState(true)
  const [loadingDaily, setLoadingDaily] = useState(true)
  const [seasonInfoOpen, setSeasonInfoOpen] = useState(false)
  const [dailyResetLabel, setDailyResetLabel] = useState(() =>
    formatDailyChallengeResetCountdown(msUntilDailyChallengeReset()),
  )

  const todayChallengeDate = getDailyChallengeDateKey()
  const todayParts = parseChallengeDateKey(todayChallengeDate)
  const [selectedDailyDate, setSelectedDailyDate] = useState(todayChallengeDate)
  const [calendarViewYear, setCalendarViewYear] = useState(() => todayParts?.year ?? 2026)
  const [calendarViewMonth, setCalendarViewMonth] = useState(() => todayParts?.month ?? 1)
  const [dailyCalendarOpen, setDailyCalendarOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    void fetchSoloLeaderboard().then((list) => {
      if (!cancelled) {
        setSoloRows(soloRowsToView(list))
        setLoadingSolo(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoadingDaily(true)
    void fetchDailyChallengeLeaderboard(selectedDailyDate, LEADERBOARD_LIMIT).then((list) => {
      if (!cancelled) {
        setDailyRows(dailyRowsToView(list))
        setLoadingDaily(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [selectedDailyDate])

  useEffect(() => {
    if (tab !== 'daily') return
    const tick = () => {
      setDailyResetLabel(formatDailyChallengeResetCountdown(msUntilDailyChallengeReset()))
    }
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [tab])

  const rows = tab === 'solo' ? soloRows : dailyRows
  const loading = tab === 'solo' ? loadingSolo : loadingDaily
  const showEmpty = !loading && rows.length === 0

  const soloHint = 'Classic · 5 rounds · 1 min per round'

  const dailyRulesHint = useMemo(
    () =>
      `${DAILY_CHALLENGE_GAME_MODE} · ${formatRoundsLabel(DAILY_CHALLENGE_ROUNDS)} · ${formatTimeLabel(DAILY_CHALLENGE_TIME_MINUTES)}`,
    [],
  )

  const dailySecondaryHint = useMemo(() => {
    if (selectedDailyDate === todayChallengeDate) {
      return `Resets in ${dailyResetLabel}`
    }
    return formatChallengeDateLabel(selectedDailyDate)
  }, [dailyResetLabel, selectedDailyDate, todayChallengeDate])

  function handleSelectDailyDate(dateKey: string) {
    setSelectedDailyDate(dateKey)
    const parts = parseChallengeDateKey(dateKey)
    if (parts) {
      setCalendarViewYear(parts.year)
      setCalendarViewMonth(parts.month)
    }
    setDailyCalendarOpen(false)
  }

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
        <div
          className="segment leaderboard-tabs"
          role="tablist"
          aria-label="Leaderboard type"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'solo'}
            className={`segment__btn${tab === 'solo' ? ' segment__btn--active' : ''}`}
            onClick={() => {
              setTab('solo')
              setDailyCalendarOpen(false)
            }}
          >
            Solo Play
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'daily'}
            className={`segment__btn${tab === 'daily' ? ' segment__btn--active' : ''}`}
            onClick={() => {
              setTab('daily')
            }}
          >
            Daily
          </button>
        </div>

        <header className="leaderboard-head">
          <div className="leaderboard-head__titles">
            <p className="leaderboard-label">{tab === 'solo' ? 'Solo Play' : 'Daily Challenge'}</p>
            {tab === 'solo' ? (
              <p className="leaderboard-head__hint">{soloHint}</p>
            ) : (
              <>
                <p className="leaderboard-head__hint">{dailyRulesHint}</p>
                <p className="leaderboard-head__hint leaderboard-head__hint--secondary">
                  {dailySecondaryHint}
                </p>
              </>
            )}
          </div>
          {tab === 'solo' ? (
            <button
              type="button"
              className="leaderboard-season-info"
              onClick={() => setSeasonInfoOpen(true)}
            >
              Season Info
            </button>
          ) : (
            <button
              type="button"
              className={`leaderboard-date-toggle${dailyCalendarOpen ? ' leaderboard-date-toggle--open' : ''}${selectedDailyDate !== todayChallengeDate ? ' leaderboard-date-toggle--past' : ''}`}
              aria-label="Choose challenge date"
              aria-expanded={dailyCalendarOpen}
              onClick={() => setDailyCalendarOpen((open) => !open)}
            >
              <Calendar size={17} strokeWidth={2} aria-hidden />
            </button>
          )}
        </header>

        {tab === 'daily' ? (
          <div
            className={`daily-cal-wrap${dailyCalendarOpen ? ' daily-cal-wrap--open' : ''}`}
            aria-hidden={!dailyCalendarOpen}
          >
            <DailyChallengeDateCalendar
              selectedDateKey={selectedDailyDate}
              onSelectDate={handleSelectDailyDate}
              viewYear={calendarViewYear}
              viewMonth={calendarViewMonth}
              onViewMonthChange={(year, month) => {
                setCalendarViewYear(year)
                setCalendarViewMonth(month)
              }}
            />
          </div>
        ) : null}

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
              {!isSupabaseConfigured
                ? 'Connect Supabase to enable leaderboards.'
                : tab === 'solo'
                  ? 'Be the first to post a solo run from the home screen.'
                  : selectedDailyDate === todayChallengeDate
                    ? 'Be the first to finish today’s daily challenge.'
                    : 'No one scored on this day.'}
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
                    {row.score.toLocaleString()}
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