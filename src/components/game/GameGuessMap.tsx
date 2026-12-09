import L from 'leaflet'
import { useEffect, useRef } from 'react'
import {
  SINGAPORE_MAP_BOUNDS,
  SINGAPORE_MAP_CENTER,
} from '../../data/singaporeLocations'
import { CARTO_TILE_ATTRIBUTION, getCartoLightTileUrl } from '../../utils/carto'

export type LatLngGuess = { lat: number; lng: number }

export type MapPlayerPin = {
  userId: string
  guess: LatLngGuess
  color: string
}

const GUESS_MARKER_STYLE: L.CircleMarkerOptions = {
  radius: 9,
  color: '#dc2626',
  fillColor: '#dc2626',
  fillOpacity: 1,
  weight: 2,
}

const ACTUAL_MARKER_STYLE: L.CircleMarkerOptions = {
  radius: 9,
  color: '#15803d',
  fillColor: '#22c55e',
  fillOpacity: 1,
  weight: 3,
}

type GameGuessMapProps = {
  guess: LatLngGuess | null
  playerPins?: MapPlayerPin[]
  actual?: LatLngGuess | null
  onGuess: (guess: LatLngGuess) => void
  interactive: boolean
  layoutKey?: string
}

export function GameGuessMap({
  guess,
  playerPins = [],
  actual,
  onGuess,
  interactive,
  layoutKey,
}: GameGuessMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const guessMarkerRef = useRef<L.CircleMarker | null>(null)
  const playerMarkersRef = useRef<L.CircleMarker[]>([])
  const actualMarkerRef = useRef<L.CircleMarker | null>(null)
  const lineRef = useRef<L.Polyline | null>(null)
  const onGuessRef = useRef(onGuess)
  const interactiveRef = useRef(interactive)
  const revealBoundsFittedRef = useRef(false)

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
      playerMarkersRef.current = []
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
    for (const marker of playerMarkersRef.current) {
      marker.remove()
    }
    playerMarkersRef.current = []
    if (actualMarkerRef.current) {
      actualMarkerRef.current.remove()
      actualMarkerRef.current = null
    }
    if (lineRef.current) {
      lineRef.current.remove()
      lineRef.current = null
    }

    const revealMode = playerPins.length > 0

    if (!revealMode && guess) {
      guessMarkerRef.current = L.circleMarker(
        [guess.lat, guess.lng],
        GUESS_MARKER_STYLE,
      ).addTo(map)
    }

    if (revealMode) {
      for (const pin of playerPins) {
        const marker = L.circleMarker([pin.guess.lat, pin.guess.lng], {
          radius: 9,
          color: pin.color,
          fillColor: pin.color,
          fillOpacity: 1,
          weight: 2,
        }).addTo(map)
        playerMarkersRef.current.push(marker)
      }
    }

    if (actual) {
      actualMarkerRef.current = L.circleMarker(
        [actual.lat, actual.lng],
        ACTUAL_MARKER_STYLE,
      ).addTo(map)
      actualMarkerRef.current.bringToFront()

      if (!revealMode && guess) {
        lineRef.current = L.polyline(
          [
            [guess.lat, guess.lng],
            [actual.lat, actual.lng],
          ],
          { color: '#9aa0aa', weight: 2, dashArray: '6 8' },
        ).addTo(map)
        lineRef.current.bringToBack()
      }

      if (!revealBoundsFittedRef.current) {
        const boundsPoints: L.LatLngExpression[] = [[actual.lat, actual.lng]]
        if (revealMode) {
          for (const pin of playerPins) {
            boundsPoints.push([pin.guess.lat, pin.guess.lng])
          }
        } else if (guess) {
          boundsPoints.push([guess.lat, guess.lng])
        }
        if (boundsPoints.length === 1) {
          map.setView(boundsPoints[0]!, 15)
        } else {
          map.fitBounds(L.latLngBounds(boundsPoints), { padding: [56, 56], maxZoom: 16 })
        }
        revealBoundsFittedRef.current = true
      }
    } else {
      revealBoundsFittedRef.current = false
    }
  }, [guess, playerPins, actual])

  useEffect(() => {
    revealBoundsFittedRef.current = false
  }, [layoutKey])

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