import type { SingaporeLocation } from '../data/singaporeLocations'
import { distanceMeters } from './geo'
import {
  CURATED_PLAY_LOCATIONS,
  encodeGeneratedLocation,
  locationFromId,
  randomHeading,
} from './gameLocations'
import type { LobbyNavigationState, MatchKind } from './lobby'
import { randomPointInSingaporePlayArea } from './singaporeBoundary'
import { snapToStreetViewMetadata } from './streetView'

const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY

const MIN_ROUND_SPACING_M = 3_200
const RECENT_LOCATIONS_KEY = 'ehwhere.recentLocationIds'
const RECENT_COORDS_KEY = 'ehwhere.recentCoords'
const RECENT_HISTORY_SIZE = 60
const RANDOM_ATTEMPTS_PER_ROUND = 100

export type GameNavigationState = {
  rounds: number
  timeMinutes: number
  gameMode: string
  code?: string
  /** When set, all players in a lobby use the same round locations. */
  locationIds?: string[]
  /** Signed-in solo run; score counts toward the global solo leaderboard. */
  soloRanked?: boolean
  /** One attempt per Singapore day; shared locations for all players. */
  dailyChallenge?: boolean
  dailyChallengeDate?: string
  matchKind?: MatchKind
}

const ACTIVE_GAME_KEY = 'ehwhere.activeGame'

export function lobbyToGameState(lobby: LobbyNavigationState): GameNavigationState {
  return {
    rounds: lobby.rounds,
    timeMinutes: lobby.timeMinutes,
    gameMode: lobby.gameMode,
    code: lobby.code,
    matchKind: lobby.matchKind,
  }
}

export function saveActiveGame(game: GameNavigationState) {
  try {
    sessionStorage.setItem(ACTIVE_GAME_KEY, JSON.stringify(game))
  } catch {
    // ignore
  }
}

export function loadActiveGame(): GameNavigationState | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_GAME_KEY)
    if (!raw) return null
    return JSON.parse(raw) as GameNavigationState
  } catch {
    return null
  }
}

export function clearActiveGame() {
  try {
    sessionStorage.removeItem(ACTIVE_GAME_KEY)
  } catch {
    // ignore
  }
}

function shuffleLocations(pool: SingaporeLocation[]): SingaporeLocation[] {
  const items = [...pool]
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[items[i], items[j]] = [items[j]!, items[i]!]
  }
  return items
}

function loadRecentLocationIds(): string[] {
  try {
    const raw = sessionStorage.getItem(RECENT_LOCATIONS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

type StoredCoord = { lat: number; lng: number }

function loadRecentCoords(): StoredCoord[] {
  try {
    const raw = sessionStorage.getItem(RECENT_COORDS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (entry): entry is StoredCoord =>
        typeof entry === 'object' &&
        entry != null &&
        typeof (entry as StoredCoord).lat === 'number' &&
        typeof (entry as StoredCoord).lng === 'number',
    )
  } catch {
    return []
  }
}

function rememberLocationIds(ids: string[], locations: SingaporeLocation[]) {
  try {
    const previous = loadRecentLocationIds()
    const merged = [...ids, ...previous.filter((id) => !ids.includes(id))].slice(
      0,
      RECENT_HISTORY_SIZE,
    )
    sessionStorage.setItem(RECENT_LOCATIONS_KEY, JSON.stringify(merged))
  } catch {
    // ignore
  }

  try {
    const previous = loadRecentCoords()
    const coords = locations.map((location) => ({ lat: location.lat, lng: location.lng }))
    const merged = [
      ...coords,
      ...previous.filter(
        (coord) =>
          !coords.some(
            (next) =>
              distanceMeters(coord.lat, coord.lng, next.lat, next.lng) < 50,
          ),
      ),
    ].slice(0, RECENT_HISTORY_SIZE)
    sessionStorage.setItem(RECENT_COORDS_KEY, JSON.stringify(merged))
  } catch {
    // ignore
  }
}

function isFarEnoughFromCoords(
  lat: number,
  lng: number,
  selected: SingaporeLocation[],
  recentCoords: StoredCoord[],
  minDistanceM: number,
): boolean {
  for (const other of selected) {
    if (distanceMeters(lat, lng, other.lat, other.lng) < minDistanceM) return false
  }
  for (const coord of recentCoords) {
    if (distanceMeters(lat, lng, coord.lat, coord.lng) < minDistanceM) return false
  }
  return true
}

async function pickRandomLocationWithCoverage(
  selected: SingaporeLocation[],
  recentCoords: StoredCoord[],
): Promise<SingaporeLocation | null> {
  for (let attempt = 0; attempt < RANDOM_ATTEMPTS_PER_ROUND; attempt += 1) {
    const { lat, lng } = randomPointInSingaporePlayArea()
    if (!isFarEnoughFromCoords(lat, lng, selected, recentCoords, MIN_ROUND_SPACING_M)) {
      continue
    }

    let useLat = lat
    let useLng = lng
    if (mapsApiKey) {
      const snap = await snapToStreetViewMetadata(lat, lng, mapsApiKey)
      if (!snap) continue
      useLat = snap.lat
      useLng = snap.lng
      if (
        !isFarEnoughFromCoords(useLat, useLng, selected, recentCoords, MIN_ROUND_SPACING_M)
      ) {
        continue
      }
    }

    const heading = randomHeading()
    const id = encodeGeneratedLocation(useLat, useLng, heading)
    return { id, lat: useLat, lng: useLng, heading, label: 'Singapore' }
  }
  return null
}

function pickRandomLocation(
  selected: SingaporeLocation[],
  recentCoords: StoredCoord[],
): SingaporeLocation | null {
  for (let attempt = 0; attempt < RANDOM_ATTEMPTS_PER_ROUND; attempt += 1) {
    const { lat, lng } = randomPointInSingaporePlayArea()
    if (!isFarEnoughFromCoords(lat, lng, selected, recentCoords, MIN_ROUND_SPACING_M)) {
      continue
    }
    const heading = randomHeading()
    const id = encodeGeneratedLocation(lat, lng, heading)
    return { id, lat, lng, heading, label: 'Singapore' }
  }
  return null
}

/** Random points inside the GeoGuessr boundary; spread across rounds and games. */
export function pickRoundLocations(roundCount: number): SingaporeLocation[] {
  const target = Math.max(1, roundCount)
  const recent = new Set(loadRecentLocationIds())
  const recentCoords = loadRecentCoords()
  const selected: SingaporeLocation[] = []

  while (selected.length < target) {
    const randomLocation = pickRandomLocation(selected, recentCoords)
    if (randomLocation) {
      selected.push(randomLocation)
      continue
    }

    const ranked = shuffleLocations(CURATED_PLAY_LOCATIONS).sort((a, b) => {
      const aPenalty = recent.has(a.id) ? 1 : 0
      const bPenalty = recent.has(b.id) ? 1 : 0
      if (aPenalty !== bPenalty) return aPenalty - bPenalty
      return Math.random() - 0.5
    })

    let added = false
    for (const location of ranked) {
      if (selected.some((entry) => entry.id === location.id)) continue
      if (
        !isFarEnoughFromCoords(
          location.lat,
          location.lng,
          selected,
          recentCoords,
          MIN_ROUND_SPACING_M,
        )
      ) {
        continue
      }
      selected.push(location)
      added = true
      break
    }

    if (!added) {
      const randomLocationRelaxed = pickRandomLocation(selected, [])
      if (randomLocationRelaxed) {
        selected.push(randomLocationRelaxed)
      } else {
        break
      }
    }
  }

  rememberLocationIds(
    selected.map((location) => location.id),
    selected,
  )
  return selected
}

/** Like pickRoundLocations, but only keeps random points with Street View coverage when Maps is configured. */
export async function pickRoundLocationsAsync(roundCount: number): Promise<SingaporeLocation[]> {
  const target = Math.max(1, roundCount)
  const recent = new Set(loadRecentLocationIds())
  const recentCoords = loadRecentCoords()
  const selected: SingaporeLocation[] = []

  while (selected.length < target) {
    const randomLocation = mapsApiKey
      ? await pickRandomLocationWithCoverage(selected, recentCoords)
      : pickRandomLocation(selected, recentCoords)
    if (randomLocation) {
      selected.push(randomLocation)
      continue
    }

    const ranked = shuffleLocations(CURATED_PLAY_LOCATIONS).sort((a, b) => {
      const aPenalty = recent.has(a.id) ? 1 : 0
      const bPenalty = recent.has(b.id) ? 1 : 0
      if (aPenalty !== bPenalty) return aPenalty - bPenalty
      return Math.random() - 0.5
    })

    let added = false
    for (const location of ranked) {
      if (selected.some((entry) => entry.id === location.id)) continue
      if (
        !isFarEnoughFromCoords(
          location.lat,
          location.lng,
          selected,
          recentCoords,
          MIN_ROUND_SPACING_M,
        )
      ) {
        continue
      }
      selected.push(location)
      added = true
      break
    }

    if (!added) {
      const randomLocationRelaxed = mapsApiKey
        ? await pickRandomLocationWithCoverage(selected, [])
        : pickRandomLocation(selected, [])
      if (randomLocationRelaxed) {
        selected.push(randomLocationRelaxed)
      } else {
        break
      }
    }
  }

  rememberLocationIds(
    selected.map((location) => location.id),
    selected,
  )
  return selected
}

export function resolveRoundLocations(game: GameNavigationState): SingaporeLocation[] {
  if (game.locationIds?.length) {
    return game.locationIds
      .map((id) => locationFromId(id))
      .filter((location): location is SingaporeLocation => Boolean(location))
  }
  return pickRoundLocations(game.rounds)
}

export function locationIdsForRounds(roundCount: number): string[] {
  return pickRoundLocations(roundCount).map((location) => location.id)
}

export async function locationIdsForRoundsAsync(roundCount: number): Promise<string[]> {
  const locations = await pickRoundLocationsAsync(roundCount)
  return locations.map((location) => location.id)
}