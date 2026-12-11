import L from 'leaflet'
import { useEffect, useRef } from 'react'
import {
  SINGAPORE_MAP_BOUNDS,
  SINGAPORE_MAP_CENTER,
} from '../../data/singaporeLocations'
import { CARTO_TILE_ATTRIBUTION, getCartoLightTileUrl } from '../../utils/carto'
import { getSavedGuessMapView, setSavedGuessMapView } from '../../utils/guessMapViewState'

export type LatLngGuess = { lat: number; lng: number }

export type MapPlayerPin = {
  userId: string
  guess: LatLngGuess
  color: string
  avatarUrl?: string | null
}

const GUESS_PIN_SIZE_PX = 44
const REVEAL_PIN_SIZE_PX = 40

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

function avatarMarkerIcon(
  avatarUrl: string | null | undefined,
  color: string,
  sizePx: number,
): L.DivIcon {
  const inner = avatarUrl
    ? `<img src="${escapeAttr(avatarUrl)}" alt="" class="game-map-pin__img" decoding="async" />`
    : `<span class="game-map-pin__fallback" style="background-color:${escapeAttr(color)}"></span>`

  return L.divIcon({
    className: 'game-map-pin',
    html: `<div class="game-map-pin__frame" style="width:${sizePx}px;height:${sizePx}px;border-color:${escapeAttr(color)}">${inner}</div>`,
    iconSize: [sizePx, sizePx],
    iconAnchor: [sizePx / 2, sizePx / 2],
  })
}

const ACTUAL_MARKER_STYLE: L.CircleMarkerOptions = {
  radius: 9,
  color: '#15803d',
  fillColor: '#22c55e',
  fillOpacity: 1,
  weight: 3,
}

const REVEAL_LINE_STYLE: L.PolylineOptions = {
  weight: 2,
  dashArray: '6 8',
  opacity: 0.9,
}

function revealLine(
  map: L.Map,
  from: LatLngGuess,
  to: LatLngGuess,
  color: string,
): L.Polyline {
  const line = L.polyline(
    [
      [from.lat, from.lng],
      [to.lat, to.lng],
    ],
    { ...REVEAL_LINE_STYLE, color },
  ).addTo(map)
  line.bringToBack()
  return line
}

type GameGuessMapProps = {
  guess: LatLngGuess | null
  guessAvatarUrl?: string | null
  guessPinColor?: string
  playerPins?: MapPlayerPin[]
  actual?: LatLngGuess | null
  onGuess: (guess: LatLngGuess) => void
  interactive: boolean
  layoutKey?: string
  /** When set, map center/zoom are restored after the modal closes and reopens. */
  viewPersistenceKey?: string
}

export function GameGuessMap({
  guess,
  guessAvatarUrl = null,
  guessPinColor = '#dc2626',
  playerPins = [],
  actual,
  onGuess,
  interactive,
  layoutKey,
  viewPersistenceKey,
}: GameGuessMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const guessMarkerRef = useRef<L.Marker | null>(null)
  const playerMarkersRef = useRef<L.Marker[]>([])
  const actualMarkerRef = useRef<L.CircleMarker | null>(null)
  const revealLinesRef = useRef<L.Polyline[]>([])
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

    map.setMaxBounds(SINGAPORE_MAP_BOUNDS)

    const persistView = () => {
      if (!viewPersistenceKey) return
      const center = map.getCenter()
      setSavedGuessMapView(viewPersistenceKey, {
        lat: center.lat,
        lng: center.lng,
        zoom: map.getZoom(),
      })
    }

    const savedView = viewPersistenceKey ? getSavedGuessMapView(viewPersistenceKey) : undefined
    if (savedView) {
      map.setView([savedView.lat, savedView.lng], savedView.zoom, { animate: false })
    } else {
      map.fitBounds(SINGAPORE_MAP_BOUNDS, { padding: [12, 12] })
    }

    map.on('click', (event) => {
      if (!interactiveRef.current) return
      onGuessRef.current({ lat: event.latlng.lat, lng: event.latlng.lng })
    })
    map.on('moveend', persistView)
    map.on('zoomend', persistView)

    mapRef.current = map

    return () => {
      persistView()
      map.off('moveend', persistView)
      map.off('zoomend', persistView)
      map.remove()
      mapRef.current = null
      guessMarkerRef.current = null
      playerMarkersRef.current = []
      actualMarkerRef.current = null
      revealLinesRef.current = []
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
    for (const line of revealLinesRef.current) {
      line.remove()
    }
    revealLinesRef.current = []

    const revealMode = playerPins.length > 0

    if (!revealMode && guess) {
      guessMarkerRef.current = L.marker(
        [guess.lat, guess.lng],
        {
          icon: avatarMarkerIcon(guessAvatarUrl, guessPinColor, GUESS_PIN_SIZE_PX),
          interactive: false,
        },
      ).addTo(map)
    }

    if (revealMode) {
      for (const pin of playerPins) {
        const marker = L.marker([pin.guess.lat, pin.guess.lng], {
          icon: avatarMarkerIcon(pin.avatarUrl, pin.color, REVEAL_PIN_SIZE_PX),
          interactive: false,
        }).addTo(map)
        playerMarkersRef.current.push(marker)
      }
    }

    if (actual) {
      if (revealMode) {
        for (const pin of playerPins) {
          revealLinesRef.current.push(
            revealLine(map, pin.guess, actual, pin.color),
          )
        }
      } else if (guess) {
        revealLinesRef.current.push(
          revealLine(map, guess, actual, guessPinColor),
        )
      }

      actualMarkerRef.current = L.circleMarker(
        [actual.lat, actual.lng],
        ACTUAL_MARKER_STYLE,
      ).addTo(map)
      actualMarkerRef.current.bringToFront()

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
  }, [guess, guessAvatarUrl, guessPinColor, playerPins, actual])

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