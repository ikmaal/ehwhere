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

/** GeoGuessr-style score from distance in meters (max 5,000). */
export function scoreFromDistance(distanceM: number): number {
  if (!Number.isFinite(distanceM) || distanceM < 0) return 0
  const points = 5000 * Math.exp(-distanceM / 1492.7)
  return Math.round(Math.max(0, Math.min(5000, points)))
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