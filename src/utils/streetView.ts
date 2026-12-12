type StreetViewService = {
  getPanorama: (
    request: Record<string, unknown>,
    callback: (
      data: { location?: { pano?: string; latLng?: unknown } } | null,
      status: string,
    ) => void,
  ) => void
}

function mapsApi() {
  return window.google?.maps ?? null
}

/** Radii (meters) to search outward from a point for the nearest outdoor panorama. */
export const STREET_VIEW_SEARCH_RADII = [50, 100, 200, 500, 1_000, 2_000, 5_000, 15_000, 30_000]

export type StreetViewSnap = {
  panoId: string
  lat: number
  lng: number
}

type MetadataResponse = {
  status: string
  pano_id?: string
  location?: { lat: number; lng: number }
}

export async function snapToStreetViewMetadata(
  lat: number,
  lng: number,
  apiKey: string,
): Promise<StreetViewSnap | null> {
  try {
    const url = new URL('https://maps.googleapis.com/maps/api/streetview/metadata')
    url.searchParams.set('location', `${lat},${lng}`)
    url.searchParams.set('key', apiKey)
    url.searchParams.set('source', 'outdoor')
    const response = await fetch(url.toString())
    if (!response.ok) return null
    const data = (await response.json()) as MetadataResponse
    if (data.status !== 'OK' || !data.pano_id || !data.location) return null
    return {
      panoId: data.pano_id,
      lat: data.location.lat,
      lng: data.location.lng,
    }
  } catch {
    return null
  }
}

type PanoramaResult = {
  pano: string
  lat: number
  lng: number
}

function latLngToNumbers(latLng: unknown): { lat: number; lng: number } | null {
  if (!latLng || typeof latLng !== 'object') return null
  const maybe = latLng as { lat?: () => number; lng?: () => number }
  if (typeof maybe.lat === 'function' && typeof maybe.lng === 'function') {
    return { lat: maybe.lat(), lng: maybe.lng() }
  }
  const literal = latLng as { lat?: number; lng?: number }
  if (typeof literal.lat === 'number' && typeof literal.lng === 'number') {
    return { lat: literal.lat, lng: literal.lng }
  }
  return null
}

function getPanoramaOnce(
  service: StreetViewService,
  lat: number,
  lng: number,
  radius: number,
): Promise<PanoramaResult | null> {
  return new Promise((resolve) => {
    const maps = mapsApi()
    const request: Record<string, unknown> = {
      location: { lat, lng },
      radius,
      preference: maps?.StreetViewPreference?.NEAREST ?? 'nearest',
      source: maps?.StreetViewSource?.OUTDOOR ?? 'outdoor',
    }
    service.getPanorama(request, (data, status) => {
      const ok = maps?.StreetViewStatus.OK ?? 'OK'
      if (status !== ok || !data?.location?.pano) {
        resolve(null)
        return
      }
      const coords = latLngToNumbers(data.location.latLng)
      if (!coords) {
        resolve(null)
        return
      }
      resolve({
        pano: data.location.pano,
        lat: coords.lat,
        lng: coords.lng,
      })
    })
  })
}

export async function findNearestStreetViewPano(
  service: StreetViewService,
  lat: number,
  lng: number,
): Promise<PanoramaResult | null> {
  for (const radius of STREET_VIEW_SEARCH_RADII) {
    const result = await getPanoramaOnce(service, lat, lng, radius)
    if (result) return result
  }
  return null
}

export function waitForStreetViewPanoramaReady(
  panorama: { getStatus: () => string },
  maxMs = 10_000,
): Promise<boolean> {
  const maps = mapsApi()
  const ok = maps?.StreetViewStatus.OK ?? 'OK'
  return new Promise((resolve) => {
    if (panorama.getStatus() === ok) {
      resolve(true)
      return
    }

    let listener: { remove: () => void } | null = null
    const finish = (ready: boolean) => {
      listener?.remove()
      window.clearTimeout(timer)
      resolve(ready)
    }

    if (!maps?.event) {
      window.setTimeout(() => finish(panorama.getStatus() === ok), maxMs)
      return
    }

    listener = maps.event.addListener(panorama, 'status_changed', () => {
      if (panorama.getStatus() === ok) finish(true)
    })

    const timer = window.setTimeout(() => {
      finish(panorama.getStatus() === ok)
    }, maxMs)
  })
}

export function triggerStreetViewResize(panorama: unknown) {
  try {
    mapsApi()?.event.trigger(panorama, 'resize')
  } catch {
    // ignore
  }
}

/** Street View defaults to motion tracking on mobile; keep both off to avoid iOS motion/orientation prompts. */
export const STREET_VIEW_DISABLE_MOTION_OPTIONS = {
  motionTracking: false,
  motionTrackingControl: false,
} as const

type StreetViewPanoramaMotionApi = {
  setMotionTracking?: (enabled: boolean) => void
  setOptions?: (options: Record<string, unknown>) => void
}

export function disableStreetViewMotionTracking(panorama: StreetViewPanoramaMotionApi | null) {
  if (!panorama) return
  try {
    panorama.setMotionTracking?.(false)
    panorama.setOptions?.({ ...STREET_VIEW_DISABLE_MOTION_OPTIONS })
  } catch {
    // ignore — older Maps builds may omit these methods
  }
}

/** Maps may re-enable motion tracking asynchronously after a new pano loads (often round 2+). */
export function scheduleStreetViewMotionDisabled(panorama: StreetViewPanoramaMotionApi | null) {
  if (!panorama) return
  for (const delayMs of [0, 50, 200, 800, 2_000]) {
    window.setTimeout(() => disableStreetViewMotionTracking(panorama), delayMs)
  }
}

/** Re-apply after pano swaps; Google sometimes restores motion UI on mobile. */
export function bindStreetViewMotionDisabled(panorama: unknown) {
  const maps = mapsApi()
  if (!maps?.event || !panorama) return () => {}

  const target = panorama as StreetViewPanoramaMotionApi
  disableStreetViewMotionTracking(target)

  const listeners = [
    maps.event.addListener(panorama, 'pano_changed', () => {
      scheduleStreetViewMotionDisabled(target)
    }),
    maps.event.addListener(panorama, 'position_changed', () => {
      scheduleStreetViewMotionDisabled(target)
    }),
    maps.event.addListener(panorama, 'status_changed', () => {
      scheduleStreetViewMotionDisabled(target)
    }),
  ]

  return () => {
    for (const listener of listeners) listener.remove()
  }
}