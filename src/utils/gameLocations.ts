import {
  SINGAPORE_LOCATIONS,
  type SingaporeLocation,
} from '../data/singaporeLocations'
import { isInsideSingaporePlayArea } from './singaporeBoundary'

const CURATED_BY_ID = new Map(SINGAPORE_LOCATIONS.map((location) => [location.id, location]))

export const CURATED_PLAY_LOCATIONS = SINGAPORE_LOCATIONS.filter((location) =>
  isInsideSingaporePlayArea(location.lat, location.lng),
)

const GENERATED_ID_PREFIX = 'sg:'

export function encodeGeneratedLocation(
  lat: number,
  lng: number,
  heading: number,
): string {
  return `${GENERATED_ID_PREFIX}${lat.toFixed(5)}:${lng.toFixed(5)}:${Math.round(heading)}`
}

export function locationFromId(id: string): SingaporeLocation | null {
  if (id.startsWith(GENERATED_ID_PREFIX)) {
    const body = id.slice(GENERATED_ID_PREFIX.length)
    const [latRaw, lngRaw, headingRaw] = body.split(':')
    const lat = Number(latRaw)
    const lng = Number(lngRaw)
    const heading = Number(headingRaw)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
    if (!isInsideSingaporePlayArea(lat, lng)) return null
    return {
      id,
      lat,
      lng,
      heading: Number.isFinite(heading) ? heading : 0,
      label: 'Singapore',
    }
  }
  return CURATED_BY_ID.get(id) ?? null
}

export function randomHeading(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const values = new Uint16Array(1)
    crypto.getRandomValues(values)
    return values[0]! % 360
  }
  return Math.floor(Math.random() * 360)
}