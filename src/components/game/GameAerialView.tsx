import L from 'leaflet'
import { useEffect, useRef } from 'react'
import type { SingaporeLocation } from '../../data/singaporeLocations'
import { CARTO_TILE_ATTRIBUTION, getCartoLightTileUrl } from '../../utils/carto'

type GameAerialViewProps = {
  location: SingaporeLocation
}

export function GameAerialView({ location }: GameAerialViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const map = L.map(containerRef.current, {
      center: [location.lat, location.lng],
      zoom: 18,
      zoomControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      touchZoom: false,
      boxZoom: false,
      keyboard: false,
      attributionControl: false,
    })

    L.tileLayer(getCartoLightTileUrl(), {
      attribution: CARTO_TILE_ATTRIBUTION,
      subdomains: 'abcd',
      maxNativeZoom: 20,
      maxZoom: 20,
    }).addTo(map)

    const timer = window.setTimeout(() => map.invalidateSize(), 100)

    return () => {
      window.clearTimeout(timer)
      map.remove()
    }
  }, [location])

  return (
    <div className="game-street__aerial">
      <div ref={containerRef} className="game-street__aerial-map" />
      <p className="game-aerial-hint">
        Street View unavailable — guess from this preview. Add{' '}
        <code>VITE_GOOGLE_MAPS_API_KEY</code> for panorama mode.
      </p>
    </div>
  )
}