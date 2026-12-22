import { useCallback, useEffect, useRef, useState } from 'react'
import { LocateFixed } from 'lucide-react'
import type { SingaporeLocation } from '../../data/singaporeLocations'
import { loadGoogleMapsScript } from '../../utils/googleMaps'
import {
  STREET_VIEW_DISABLE_MOTION_OPTIONS,
  bindStreetViewMotionDisabled,
  disableStreetViewMotionTracking,
  findNearestStreetViewPano,
  scheduleStreetViewMotionDisabled,
  snapToStreetViewMetadata,
  triggerStreetViewResize,
  waitForStreetViewPanoramaReady,
} from '../../utils/streetView'
import { GameAerialView } from './GameAerialView'

const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY

type ViewMode = 'loading' | 'street' | 'aerial'

type RoundStartView = {
  pano: string
  lat: number
  lng: number
  heading: number
  pitch: number
}

type GameStreetViewProps = {
  location: SingaporeLocation
  /** Changes heading slightly per round so repeats feel less identical. */
  viewVariant?: number
}

function streetViewHeading(location: SingaporeLocation, viewVariant: number): number {
  let seed = 0
  for (const char of location.id) seed += char.charCodeAt(0)
  const jitter = ((seed * 13 + viewVariant * 47) % 140) - 70
  return (location.heading + jitter + 360) % 360
}

const streetViewPanoramaOptions = {
  zoom: 1,
  addressControl: false,
  fullscreenControl: false,
  disableDefaultUI: true,
  zoomControl: true,
  panControl: true,
  linksControl: true,
  clickToGo: true,
  enableCloseButton: false,
  showRoadLabels: false,
  ...STREET_VIEW_DISABLE_MOTION_OPTIONS,
} as const

export function GameStreetView({ location, viewVariant = 0 }: GameStreetViewProps) {
  const panoRef = useRef<HTMLDivElement>(null)
  const panoramaRef = useRef<InstanceType<typeof google.maps.StreetViewPanorama> | null>(null)
  const motionUnbindRef = useRef<(() => void) | null>(null)
  const resizeObserverRef = useRef<ResizeObserver | null>(null)
  const roundStartRef = useRef<RoundStartView | null>(null)
  const [mode, setMode] = useState<ViewMode>(mapsApiKey ? 'loading' : 'aerial')

  const resetToRoundStart = useCallback(() => {
    const panorama = panoramaRef.current
    const start = roundStartRef.current
    if (!panorama || !start) return

    panorama.setPano(start.pano)
    panorama.setPosition({ lat: start.lat, lng: start.lng })
    panorama.setPov({ heading: start.heading, pitch: start.pitch })
    scheduleStreetViewMotionDisabled(panorama)
  }, [])

  useEffect(() => {
    return () => {
      motionUnbindRef.current?.()
      motionUnbindRef.current = null
      resizeObserverRef.current?.disconnect()
      resizeObserverRef.current = null
      panoramaRef.current = null
      panoRef.current?.replaceChildren()
    }
  }, [])

  useEffect(() => {
    if (!mapsApiKey) {
      setMode('aerial')
      return
    }

    let cancelled = false

    void (async () => {
      try {
        await loadGoogleMapsScript(mapsApiKey)
        if (cancelled || !panoRef.current || !window.google?.maps) {
          if (!cancelled) setMode('aerial')
          return
        }

        let panorama = panoramaRef.current
        if (!panorama) {
          panorama = new google.maps.StreetViewPanorama(panoRef.current, {
            position: { lat: location.lat, lng: location.lng },
            pov: { heading: streetViewHeading(location, viewVariant), pitch: 0 },
            ...streetViewPanoramaOptions,
          })
          panoramaRef.current = panorama
          disableStreetViewMotionTracking(panorama)
          motionUnbindRef.current = bindStreetViewMotionDisabled(panorama)

          if (typeof ResizeObserver !== 'undefined') {
            resizeObserverRef.current = new ResizeObserver(() => {
              const active = panoramaRef.current
              if (active) triggerStreetViewResize(active)
            })
            resizeObserverRef.current.observe(panoRef.current)
          }
        } else {
          disableStreetViewMotionTracking(panorama)
        }

        setMode('loading')
        roundStartRef.current = null

        const heading = streetViewHeading(location, viewVariant)
        const service = new google.maps.StreetViewService()
        let snap = await findNearestStreetViewPano(service, location.lat, location.lng)

        if (!snap && mapsApiKey) {
          const meta = await snapToStreetViewMetadata(location.lat, location.lng, mapsApiKey)
          if (meta) {
            snap = { pano: meta.panoId, lat: meta.lat, lng: meta.lng }
          }
        }

        if (cancelled) return
        if (!snap) {
          setMode('aerial')
          return
        }

        panorama.setPano(snap.pano)
        panorama.setPosition({ lat: snap.lat, lng: snap.lng })
        panorama.setPov({ heading, pitch: 0 })
        scheduleStreetViewMotionDisabled(panorama)

        roundStartRef.current = {
          pano: snap.pano,
          lat: snap.lat,
          lng: snap.lng,
          heading,
          pitch: 0,
        }

        const ready = await waitForStreetViewPanoramaReady(panorama)
        if (cancelled) return
        if (!ready) {
          setMode('aerial')
          return
        }

        scheduleStreetViewMotionDisabled(panorama)
        setMode('street')
        window.requestAnimationFrame(() => {
          const active = panoramaRef.current
          if (cancelled || !active) return
          triggerStreetViewResize(active)
          window.setTimeout(() => {
            const later = panoramaRef.current
            if (!cancelled && later) {
              triggerStreetViewResize(later)
              scheduleStreetViewMotionDisabled(later)
            }
          }, 300)
        })
      } catch {
        if (!cancelled) setMode('aerial')
      }
    })()

    return () => {
      cancelled = true
    }
  }, [location.lat, location.lng, location.id, location.heading, viewVariant])

  return (
    <div className="game-street">
      <div
        ref={panoRef}
        className="game-street__pano"
        aria-hidden={mode === 'aerial'}
      />
      {mode === 'street' ? (
        <button
          type="button"
          className="game-street__reset-start"
          aria-label="Back to starting position"
          title="Back to start"
          onClick={resetToRoundStart}
        >
          <LocateFixed size={20} strokeWidth={2.25} aria-hidden />
        </button>
      ) : null}
      {mode === 'aerial' ? <GameAerialView location={location} /> : null}
      {mode === 'loading' ? <p className="game-street__loading">Loading Street View…</p> : null}
    </div>
  )
}