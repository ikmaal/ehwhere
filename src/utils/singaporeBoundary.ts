import boundaryGeo from '../data/singapore_geoguessr_boundary.json'

export type LatLng = { lat: number; lng: number }

type BoundaryFeatureCollection = {
  type: 'FeatureCollection'
  features: Array<{
    type: 'Feature'
    geometry: {
      type: 'LineString'
      coordinates: [number, number][]
    }
  }>
}

const boundary = boundaryGeo as unknown as BoundaryFeatureCollection
const ring: LatLng[] = boundary.features[0]!.geometry.coordinates.map(([lng, lat]) => ({
  lat,
  lng,
}))

function computeBounds(polygon: LatLng[]): [[number, number], [number, number]] {
  let minLat = Number.POSITIVE_INFINITY
  let maxLat = Number.NEGATIVE_INFINITY
  let minLng = Number.POSITIVE_INFINITY
  let maxLng = Number.NEGATIVE_INFINITY
  for (const point of polygon) {
    minLat = Math.min(minLat, point.lat)
    maxLat = Math.max(maxLat, point.lat)
    minLng = Math.min(minLng, point.lng)
    maxLng = Math.max(maxLng, point.lng)
  }
  return [
    [minLat, minLng],
    [maxLat, maxLng],
  ]
}

function computeCenter(bounds: [[number, number], [number, number]]): LatLng {
  return {
    lat: (bounds[0][0] + bounds[1][0]) / 2,
    lng: (bounds[0][1] + bounds[1][1]) / 2,
  }
}

const bounds = computeBounds(ring)
export const SINGAPORE_PLAY_BOUNDS = bounds
export const SINGAPORE_PLAY_CENTER = computeCenter(bounds)
export const SINGAPORE_PLAY_POLYGON = ring

/** Ray-casting point-in-polygon (GeoGuessr play area). */
export function isInsideSingaporePlayArea(lat: number, lng: number): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i]!.lng
    const yi = ring[i]!.lat
    const xj = ring[j]!.lng
    const yj = ring[j]!.lat
    const intersects =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 0.0) + xi
    if (intersects) inside = !inside
  }
  return inside
}

export function randomPointInSingaporePlayArea(): LatLng {
  const [[minLat, minLng], [maxLat, maxLng]] = bounds
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const lat = minLat + Math.random() * (maxLat - minLat)
    const lng = minLng + Math.random() * (maxLng - minLng)
    if (isInsideSingaporePlayArea(lat, lng)) {
      return { lat, lng }
    }
  }
  return { ...SINGAPORE_PLAY_CENTER }
}