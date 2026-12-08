import { useEffect, useRef, useState } from 'react'
import type { SingaporeLocation } from '../../data/singaporeLocations'
import { loadGoogleMapsScript } from '../../utils/googleMaps'
import { GameAerialView } from './GameAerialView'

const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY

type ViewMode = 'loading' | 'street' | 'aerial'

type GameStreetViewProps = {
  location: SingaporeLocation
}

export function GameStreetView({ location }: GameStreetViewProps) {
  const panoRef = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<ViewMode>(mapsApiKey ? 'loading' : 'aerial')

  useEffect(() => {
    if (!mapsApiKey) {
      setMode('aerial')
      return
    }

    let cancelled = false
    setMode('loading')

    loadGoogleMapsScript(mapsApiKey)
      .then(() => {
        if (cancelled || !panoRef.current || !window.google?.maps) {
          setMode('aerial')
          return
        }

        const panorama = new google.maps.StreetViewPanorama(panoRef.current, {
          position: { lat: location.lat, lng: location.lng },
          pov: { heading: location.heading, pitch: 0 },
          zoom: 1,
          addressControl: false,
          fullscreenControl: false,
          motionTracking: false,
          motionTrackingControl: false,
          linksControl: true,
          panControl: true,
          zoomControl: true,
          clickToGo: true,
          enableCloseButton: false,
          showRoadLabels: false,
        })

        const service = new google.maps.StreetViewService()
        service.getPanorama(
          { location: { lat: location.lat, lng: location.lng }, radius: 200 },
          (data, status) => {
            if (cancelled) return
            if (status === google.maps.StreetViewStatus.OK && data?.location?.pano) {
              panorama.setPano(data.location.pano)
              if (data.location.latLng) {
                panorama.setPosition(data.location.latLng)
              }
              panorama.setPov({ heading: location.heading, pitch: 0 })
              setMode('street')
              window.setTimeout(() => {
                window.dispatchEvent(new Event('resize'))
              }, 250)
              return
            }
            setMode('aerial')
          },
        )
      })
      .catch(() => {
        if (!cancelled) setMode('aerial')
      })

    return () => {
      cancelled = true
    }
  }, [location])

  return (
    <div className="game-street">
      <div
        ref={panoRef}
        className={`game-street__pano${mode !== 'street' ? ' game-street__pano--hidden' : ''}`}
      />
      {mode === 'aerial' ? <GameAerialView location={location} /> : null}
      {mode === 'loading' ? <p className="game-street__loading">Loading Street View…</p> : null}
    </div>
  )
}