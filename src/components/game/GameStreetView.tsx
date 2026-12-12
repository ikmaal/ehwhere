import { useEffect, useRef, useState } from 'react'
import type { SingaporeLocation } from '../../data/singaporeLocations'
import { loadGoogleMapsScript } from '../../utils/googleMaps'
import {
  STREET_VIEW_DISABLE_MOTION_OPTIONS,
  bindStreetViewMotionDisabled,
  disableStreetViewMotionTracking,
  findNearestStreetViewPano,
  snapToStreetViewMetadata,
  triggerStreetViewResize,
  waitForStreetViewPanoramaReady,
} from '../../utils/streetView'
import { GameAerialView } from './GameAerialView'

const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY

type ViewMode = 'loading' | 'street' | 'aerial'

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

export function GameStreetView({ location, viewVariant = 0 }: GameStreetViewProps) {
  const panoRef = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<ViewMode>(mapsApiKey ? 'loading' : 'aerial')

  useEffect(() => {
    if (!mapsApiKey) {
      setMode('aerial')
      return
    }

    let cancelled = false
    let resizeObserver: ResizeObserver | null = null
    let unbindMotionGuard: (() => void) | null = null
    let panorama: InstanceType<typeof google.maps.StreetViewPanorama> | null = null

    setMode('loading')

    void (async () => {
      try {
        await loadGoogleMapsScript(mapsApiKey)
        if (cancelled || !panoRef.current || !window.google?.maps) {
          if (!cancelled) setMode('aerial')
          return
        }

        const heading = streetViewHeading(location, viewVariant)
        panorama = new google.maps.StreetViewPanorama(panoRef.current, {
          position: { lat: location.lat, lng: location.lng },
          pov: { heading, pitch: 0 },
          zoom: 1,
          addressControl: false,
          fullscreenControl: false,
          ...STREET_VIEW_DISABLE_MOTION_OPTIONS,
          linksControl: true,
          panControl: true,
          zoomControl: true,
          clickToGo: true,
          enableCloseButton: false,
          showRoadLabels: false,
        })
        disableStreetViewMotionTracking(panorama)
        unbindMotionGuard = bindStreetViewMotionDisabled(panorama)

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
        disableStreetViewMotionTracking(panorama)

        const ready = await waitForStreetViewPanoramaReady(panorama)
        if (cancelled) return
        if (!ready) {
          setMode('aerial')
          return
        }

        setMode('street')
        window.requestAnimationFrame(() => {
          if (cancelled || !panorama) return
          triggerStreetViewResize(panorama)
          window.setTimeout(() => {
            if (!cancelled && panorama) triggerStreetViewResize(panorama)
          }, 300)
        })

        if (panoRef.current && typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => {
            if (panorama) triggerStreetViewResize(panorama)
          })
          resizeObserver.observe(panoRef.current)
        }
      } catch {
        if (!cancelled) setMode('aerial')
      }
    })()

    return () => {
      cancelled = true
      resizeObserver?.disconnect()
      unbindMotionGuard?.()
      unbindMotionGuard = null
      panorama = null
    }
  }, [location.lat, location.lng, location.id, location.heading, viewVariant])

  return (
    <div className="game-street">
      <div
        ref={panoRef}
        className="game-street__pano"
        aria-hidden={mode === 'aerial'}
      />
      {mode === 'aerial' ? <GameAerialView location={location} /> : null}
      {mode === 'loading' ? <p className="game-street__loading">Loading Street View…</p> : null}
    </div>
  )
}