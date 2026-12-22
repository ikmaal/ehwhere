const EARTH_RADIUS_M = 6_371_000

export function distanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return EARTH_RADIUS_M * c
}

export const MAX_POINTS_PER_ROUND = 5000

/** Guesses at or inside this radius (meters) earn full round points. */
export const PERFECT_ROUND_RADIUS_M = 10

const SCORE_DECAY_SCALE_M = 1492.7

/** GeoGuessr-style score from distance in meters (max 5,000). */
export function scoreFromDistance(distanceM: number): number {
  if (!Number.isFinite(distanceM) || distanceM < 0) return 0
  if (distanceM <= PERFECT_ROUND_RADIUS_M) return MAX_POINTS_PER_ROUND
  const beyondPerfectM = distanceM - PERFECT_ROUND_RADIUS_M
  const points =
    MAX_POINTS_PER_ROUND * Math.exp(-beyondPerfectM / SCORE_DECAY_SCALE_M)
  return Math.round(Math.max(0, Math.min(MAX_POINTS_PER_ROUND, points)))
}

export type RoundScoreBreakdown = {
  basePoints: number
  speedBonus: number
  points: number
}

/**
 * Classic: accuracy only. Time Pressure: up to +50% of base points as speed bonus
 * (more time left on the clock × better pin).
 */
export function scoreRound(
  distanceM: number,
  options: {
    timePressure: boolean
    timeRemainingSec: number
    roundDurationSec: number
    hadGuess: boolean
  },
): RoundScoreBreakdown {
  const basePoints = options.hadGuess ? scoreFromDistance(distanceM) : 0
  if (
    !options.timePressure ||
    !options.hadGuess ||
    options.roundDurationSec <= 0 ||
    basePoints === 0
  ) {
    return { basePoints, speedBonus: 0, points: basePoints }
  }

  const speedRatio = Math.max(
    0,
    Math.min(1, options.timeRemainingSec / options.roundDurationSec),
  )
  const speedBonus = Math.round(basePoints * speedRatio * 0.5)
  return { basePoints, speedBonus, points: basePoints + speedBonus }
}

export function formatDistance(distanceM: number): string {
  if (!Number.isFinite(distanceM)) {
    return '—'
  }
  if (distanceM < 1000) {
    return `${Math.round(distanceM)} m`
  }
  return `${(distanceM / 1000).toFixed(2)} km`
}