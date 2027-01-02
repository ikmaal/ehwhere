import { distanceMeters } from './geo'
import { CURATED_PLAY_LOCATIONS } from './gameLocations'
import type { SingaporeLocation } from '../data/singaporeLocations'

export const DAILY_CHALLENGE_ROUNDS = 5
export const DAILY_CHALLENGE_TIME_MINUTES = 3
export const DAILY_CHALLENGE_GAME_MODE = 'Classic'

const DAILY_SEED_PREFIX = 'ehwhere-daily:'
const MIN_ROUND_SPACING_M = 3_200

export const DAILY_CHALLENGE_TIME_ZONE = 'Asia/Singapore'

/** Calendar date for the daily challenge (Singapore), `YYYY-MM-DD`. */
export function getDailyChallengeDateKey(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: DAILY_CHALLENGE_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** Milliseconds until the next midnight in Singapore (challenge reset). */
export function msUntilDailyChallengeReset(now = new Date()): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: DAILY_CHALLENGE_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
  const parts = formatter.formatToParts(now)
  let hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0)
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0)
  const second = Number(parts.find((part) => part.type === 'second')?.value ?? 0)
  if (!Number.isFinite(hour) || hour >= 24) hour = 0
  const elapsedSec = hour * 3600 + minute * 60 + second
  const remainingSec = Math.max(1, 86400 - elapsedSec)
  return remainingSec * 1000
}

export function formatDailyChallengeResetCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`
  }
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`
}

export function formatDailyChallengeHeading(dateKey: string): string {
  const parsed = parseDailyChallengeDateKey(dateKey)
  if (!parsed) return 'Today’s challenge'
  return new Intl.DateTimeFormat('en-SG', {
    timeZone: DAILY_CHALLENGE_TIME_ZONE,
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(parsed)
}

function parseDailyChallengeDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0))
}

function hashStringToSeed(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function mulberry32(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function isFarEnough(
  location: SingaporeLocation,
  selected: readonly SingaporeLocation[],
): boolean {
  return selected.every(
    (other) =>
      distanceMeters(location.lat, location.lng, other.lat, other.lng) >= MIN_ROUND_SPACING_M,
  )
}

/** Same locations for every player on a given challenge day. */
export function dailyChallengeLocationIds(
  dateKey: string,
  roundCount = DAILY_CHALLENGE_ROUNDS,
): string[] {
  const target = Math.max(1, roundCount)
  const pool = [...CURATED_PLAY_LOCATIONS].sort((a, b) => a.id.localeCompare(b.id))
  if (pool.length === 0) return []

  const random = mulberry32(hashStringToSeed(`${DAILY_SEED_PREFIX}${dateKey}`))
  const shuffled = [...pool]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex]!, shuffled[index]!]
  }

  const selected: SingaporeLocation[] = []
  for (const location of shuffled) {
    if (selected.length >= target) break
    if (isFarEnough(location, selected)) selected.push(location)
  }

  if (selected.length < target) {
    for (const location of shuffled) {
      if (selected.length >= target) break
      if (selected.some((entry) => entry.id === location.id)) continue
      selected.push(location)
    }
  }

  return selected.slice(0, target).map((location) => location.id)
}

const LOCAL_PLAYED_PREFIX = 'ehwhere.dailyChallengePlayed:'

export function markDailyChallengePlayedLocal(dateKey: string) {
  try {
    localStorage.setItem(`${LOCAL_PLAYED_PREFIX}${dateKey}`, '1')
  } catch {
    // ignore
  }
}

export function hasPlayedDailyChallengeLocal(dateKey: string): boolean {
  try {
    return localStorage.getItem(`${LOCAL_PLAYED_PREFIX}${dateKey}`) === '1'
  } catch {
    return false
  }
}