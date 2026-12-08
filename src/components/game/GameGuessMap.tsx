import L from 'leaflet'
import { useEffect, useRef } from 'react'
import {
  SINGAPORE_MAP_BOUNDS,
  SINGAPORE_MAP_CENTER,
} from '../../data/singaporeLocations'
import { CARTO_TILE_ATTRIBUTION, getCartoLightTileUrl } from '../../utils/carto'

export type LatLngGuess = { lat: number; lng: number }

const GUESS_MARKER_STYLE: L.CircleMarkerOptions = {
  radius: 9,
  color: '#dc2626',
  fillColor: '#dc2626',
  fillOpacity: 1,
  weight: 2,
  zIndexOffset: 100,
}

const ACTUAL_MARKER_STYLE: L.CircleMarkerOptions = {
  radius: 9,
  color: '#15803d',
  fillColor: '#22c55e',
  fillOpacity: 1,
  weight: 3,
  zIndexOffset: 1000,
}

type GameGuessMapProps = {
  guess: LatLngGuess | null
  actual?: LatLngGuess | null
  onGuess: (guess: LatLngGuess) => void
  interactive: boolean
  /** Bumps when the map container is shown (e.g. modal open) for Leaflet layout. */
  layoutKey?: string
}

export function GameGuessMap({
  guess,
  actual,
  onGuess,
  interactive,
  layoutKey,
}: GameGuessMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const guessMarkerRef = useRef<L.CircleMarker | null>(null)
  const actualMarkerRef = useRef<L.CircleMarker | null>(null)
  const lineRef = useRef<L.Polyline | null>(null)
  const onGuessRef = useRef(onGuess)
  const interactiveRef = useRef(interactive)

  onGuessRef.current = onGuess
  interactiveRef.current = interactive

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center: [SINGAPORE_MAP_CENTER.lat, SINGAPORE_MAP_CENTER.lng],
      zoom: 11,
      minZoom: 10,
      maxZoom: 18,
      zoomControl: true,
      scrollWheelZoom: true,
    })

    L.tileLayer(getCartoLightTileUrl(), {
      attribution: CARTO_TILE_ATTRIBUTION,
      subdomains: 'abcd',
      maxNativeZoom: 20,
      maxZoom: 20,
    }).addTo(map)

    map.fitBounds(SINGAPORE_MAP_BOUNDS, { padding: [12, 12] })
    map.setMaxBounds(SINGAPORE_MAP_BOUNDS)

    map.on('click', (event) => {
      if (!interactiveRef.current) return
      onGuessRef.current({ lat: event.latlng.lat, lng: event.latlng.lng })
    })

    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
      guessMarkerRef.current = null
      actualMarkerRef.current = null
      lineRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (interactive) {
      map.dragging.enable()
      map.scrollWheelZoom.enable()
      map.getContainer().style.cursor = 'crosshair'
    } else {
      map.dragging.enable()
      map.scrollWheelZoom.enable()
      map.getContainer().style.cursor = ''
    }
  }, [interactive])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (guessMarkerRef.current) {
      guessMarkerRef.current.remove()
      guessMarkerRef.current = null
    }
    if (actualMarkerRef.current) {
      actualMarkerRef.current.remove()
      actualMarkerRef.current = null
    }
    if (lineRef.current) {
      lineRef.current.remove()
      lineRef.current = null
    }

    if (guess) {
      guessMarkerRef.current = L.circleMarker(
        [guess.lat, guess.lng],
        GUESS_MARKER_STYLE,
      ).addTo(map)
    }

    if (actual) {
      actualMarkerRef.current = L.circleMarker(
        [actual.lat, actual.lng],
        ACTUAL_MARKER_STYLE,
      ).addTo(map)
      actualMarkerRef.current.bringToFront()

      if (guess) {
        lineRef.current = L.polyline(
          [
            [guess.lat, guess.lng],
            [actual.lat, actual.lng],
          ],
          { color: '#9aa0aa', weight: 2, dashArray: '6 8' },
        ).addTo(map)
        lineRef.current.bringToBack()
      }

      const boundsPoints: L.LatLngExpression[] = [[actual.lat, actual.lng]]
      if (guess) {
        boundsPoints.push([guess.lat, guess.lng])
      }
      if (boundsPoints.length === 1) {
        map.setView(boundsPoints[0]!, 15)
      } else {
        map.fitBounds(L.latLngBounds(boundsPoints), { padding: [56, 56], maxZoom: 16 })
      }
    }
  }, [guess, actual])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !layoutKey) return
    const timer = window.setTimeout(() => {
      map.invalidateSize()
    }, 120)
    return () => window.clearTimeout(timer)
  }, [layoutKey])

  return <div ref={containerRef} className="game-guess-map" />
}