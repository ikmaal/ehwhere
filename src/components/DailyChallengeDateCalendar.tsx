import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo } from 'react'
import { getDailyChallengeDateKey } from '../utils/dailyChallenge'
import {
  buildDailyCalendarMonth,
  compareChallengeDateKeys,
  formatChallengeMonthLabel,
  getDailyLeaderboardMinDateKey,
  monthContainsChallengeDate,
  parseChallengeDateKey,
  shiftChallengeMonth,
} from '../utils/dailyChallengeCalendar'

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const

type DailyChallengeDateCalendarProps = {
  selectedDateKey: string
  onSelectDate: (dateKey: string) => void
  viewYear: number
  viewMonth: number
  onViewMonthChange: (year: number, month: number) => void
}

export function DailyChallengeDateCalendar({
  selectedDateKey,
  onSelectDate,
  viewYear,
  viewMonth,
  onViewMonthChange,
}: DailyChallengeDateCalendarProps) {
  const todayKey = getDailyChallengeDateKey()
  const minKey = getDailyLeaderboardMinDateKey()
  const maxKey = todayKey

  const cells = useMemo(
    () =>
      buildDailyCalendarMonth(viewYear, viewMonth, {
        todayKey,
        minKey,
        maxKey,
      }),
    [maxKey, minKey, todayKey, viewMonth, viewYear],
  )

  const monthLabel = formatChallengeMonthLabel(viewYear, viewMonth)

  const todayParts = parseChallengeDateKey(todayKey)
  const canGoNext =
    todayParts != null &&
    (viewYear < todayParts.year ||
      (viewYear === todayParts.year && viewMonth < todayParts.month))

  const minParts = parseChallengeDateKey(minKey)
  const canGoPrev =
    minParts != null &&
    (viewYear > minParts.year ||
      (viewYear === minParts.year && viewMonth > minParts.month))

  function goMonth(delta: number) {
    const next = shiftChallengeMonth(viewYear, viewMonth, delta)
    onViewMonthChange(next.year, next.month)
  }

  return (
    <section className="daily-cal" aria-label="Choose daily challenge date">
      <div className="daily-cal__head">
        <button
          type="button"
          className="daily-cal__nav"
          aria-label="Previous month"
          disabled={!canGoPrev}
          onClick={() => goMonth(-1)}
        >
          <ChevronLeft size={18} strokeWidth={2.25} />
        </button>
        <p className="daily-cal__month">{monthLabel}</p>
        <button
          type="button"
          className="daily-cal__nav"
          aria-label="Next month"
          disabled={!canGoNext}
          onClick={() => goMonth(1)}
        >
          <ChevronRight size={18} strokeWidth={2.25} />
        </button>
      </div>

      <div className="daily-cal__weekdays" aria-hidden>
        {WEEKDAY_LABELS.map((label) => (
          <span key={label} className="daily-cal__weekday">
            {label}
          </span>
        ))}
      </div>

      <div className="daily-cal__grid" role="grid">
        {cells.map((cell) => {
          const selected = cell.dateKey === selectedDateKey
          const classNames = [
            'daily-cal__day',
            !cell.inMonth ? 'daily-cal__day--outside' : '',
            cell.isToday ? 'daily-cal__day--today' : '',
            selected ? 'daily-cal__day--selected' : '',
          ]
            .filter(Boolean)
            .join(' ')

          if (!cell.selectable) {
            return (
              <span
                key={`${cell.dateKey}-${cell.inMonth ? 'in' : 'out'}`}
                className={`${classNames} daily-cal__day--disabled`}
                role="gridcell"
                aria-disabled="true"
              >
                {cell.day}
              </span>
            )
          }

          return (
            <button
              key={`${cell.dateKey}-${cell.inMonth ? 'in' : 'out'}`}
              type="button"
              className={classNames}
              role="gridcell"
              aria-selected={selected}
              aria-label={cell.dateKey}
              onClick={() => onSelectDate(cell.dateKey)}
            >
              {cell.day}
            </button>
          )
        })}
      </div>

      <div className="daily-cal__footer">
        <button
          type="button"
          className="daily-cal__today"
          disabled={selectedDateKey === todayKey}
          onClick={() => {
            onSelectDate(todayKey)
            if (todayParts && !monthContainsChallengeDate(viewYear, viewMonth, todayKey)) {
              onViewMonthChange(todayParts.year, todayParts.month)
            }
          }}
        >
          Today
        </button>
        {compareChallengeDateKeys(selectedDateKey, todayKey) < 0 ? (
          <span className="daily-cal__past-label">Past challenge</span>
        ) : null}
      </div>
    </section>
  )
}