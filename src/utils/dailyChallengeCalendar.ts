import { DAILY_CHALLENGE_TIME_ZONE, getDailyChallengeDateKey } from './dailyChallenge'

export type DailyCalendarDay = {
  dateKey: string
  day: number
  inMonth: boolean
  isToday: boolean
  selectable: boolean
}

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

export function parseChallengeDateKey(dateKey: string): {
  year: number
  month: number
  day: number
} | null {
  const match = DATE_KEY_RE.exec(dateKey)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  return { year, month, day }
}

export function buildChallengeDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function compareChallengeDateKeys(a: string, b: string): number {
  if (a === b) return 0
  return a < b ? -1 : 1
}

/** Earliest day selectable in the leaderboard calendar (rolling window). */
export function getDailyLeaderboardMinDateKey(now = new Date(), windowDays = 120): string {
  const todayKey = getDailyChallengeDateKey(now)
  const parts = parseChallengeDateKey(todayKey)
  if (!parts) return todayKey
  const anchor = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0))
  anchor.setUTCDate(anchor.getUTCDate() - (windowDays - 1))
  return buildChallengeDateKey(
    anchor.getUTCFullYear(),
    anchor.getUTCMonth() + 1,
    anchor.getUTCDate(),
  )
}

export function getWeekdayForChallengeDateKey(dateKey: string): number {
  const parts = parseChallengeDateKey(dateKey)
  if (!parts) return 0
  const iso = `${buildChallengeDateKey(parts.year, parts.month, parts.day)}T12:00:00+08:00`
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: DAILY_CHALLENGE_TIME_ZONE,
    weekday: 'short',
  }).format(new Date(iso))
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  }
  return map[weekday] ?? 0
}

export function daysInChallengeMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function formatChallengeMonthLabel(year: number, month: number): string {
  return new Intl.DateTimeFormat('en-SG', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 1)))
}

export function formatChallengeDateLabel(dateKey: string): string {
  const parts = parseChallengeDateKey(dateKey)
  if (!parts) return dateKey
  return new Intl.DateTimeFormat('en-SG', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0)))
}

export function buildDailyCalendarMonth(
  viewYear: number,
  viewMonth: number,
  options: { todayKey: string; minKey: string; maxKey: string },
): DailyCalendarDay[] {
  const cells: DailyCalendarDay[] = []
  const firstKey = buildChallengeDateKey(viewYear, viewMonth, 1)
  const startWeekday = getWeekdayForChallengeDateKey(firstKey)
  const daysThisMonth = daysInChallengeMonth(viewYear, viewMonth)

  const prevMonth = viewMonth === 1 ? 12 : viewMonth - 1
  const prevYear = viewMonth === 1 ? viewYear - 1 : viewYear
  const daysPrevMonth = daysInChallengeMonth(prevYear, prevMonth)

  for (let index = 0; index < startWeekday; index += 1) {
    const day = daysPrevMonth - startWeekday + index + 1
    const dateKey = buildChallengeDateKey(prevYear, prevMonth, day)
    cells.push(makeCell(dateKey, day, false, options))
  }

  for (let day = 1; day <= daysThisMonth; day += 1) {
    const dateKey = buildChallengeDateKey(viewYear, viewMonth, day)
    cells.push(makeCell(dateKey, day, true, options))
  }

  while (cells.length % 7 !== 0) {
    const nextIndex = cells.length - startWeekday - daysThisMonth + 1
    const nextMonth = viewMonth === 12 ? 1 : viewMonth + 1
    const nextYear = viewMonth === 12 ? viewYear + 1 : viewYear
    const dateKey = buildChallengeDateKey(nextYear, nextMonth, nextIndex)
    cells.push(makeCell(dateKey, nextIndex, false, options))
  }

  return cells
}

function makeCell(
  dateKey: string,
  day: number,
  inMonth: boolean,
  options: { todayKey: string; minKey: string; maxKey: string },
): DailyCalendarDay {
  const isToday = dateKey === options.todayKey
  const isFuture = compareChallengeDateKeys(dateKey, options.maxKey) > 0
  const isBeforeMin = compareChallengeDateKeys(dateKey, options.minKey) < 0
  return {
    dateKey,
    day,
    inMonth,
    isToday,
    selectable: inMonth && !isFuture && !isBeforeMin,
  }
}

export function shiftChallengeMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1, 12, 0, 0))
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 }
}

export function monthContainsChallengeDate(
  year: number,
  month: number,
  dateKey: string,
): boolean {
  const parts = parseChallengeDateKey(dateKey)
  if (!parts) return false
  return parts.year === year && parts.month === month
}