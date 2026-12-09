import { SINGAPORE_LOCATIONS, type SingaporeLocation } from '../data/singaporeLocations'
import { distanceMeters } from './geo'
import type { LobbyNavigationState } from './lobby'

const MIN_ROUND_SPACING_M = 2_800
const RECENT_LOCATIONS_KEY = 'ehwhere.recentLocationIds'
const RECENT_HISTORY_SIZE = 40

export type GameNavigationState = {
  rounds: number
  timeMinutes: number
  gameMode: string
  code?: string
  /** When set, all players in a lobby use the same round locations. */
  locationIds?: string[]
}

const ACTIVE_GAME_KEY = 'ehwhere.activeGame'

export function lobbyToGameState(lobby: LobbyNavigationState): GameNavigationState {
  return {
    rounds: lobby.rounds,
    timeMinutes: lobby.timeMinutes,
    gameMode: lobby.gameMode,
    code: lobby.code,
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

function rememberLocationIds(ids: string[]) {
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
}

function isFarEnough(
  candidate: SingaporeLocation,
  selected: SingaporeLocation[],
  minDistanceM: number,
): boolean {
  return selected.every(
    (other) =>
      distanceMeters(candidate.lat, candidate.lng, other.lat, other.lng) >= minDistanceM,
  )
}

/** Picks spread-out locations and avoids repeats from recent games. */
export function pickRoundLocations(roundCount: number): SingaporeLocation[] {
  const target = Math.min(roundCount, SINGAPORE_LOCATIONS.length)
  const recent = new Set(loadRecentLocationIds())

  const ranked = shuffleLocations(SINGAPORE_LOCATIONS).sort((a, b) => {
    const aPenalty = recent.has(a.id) ? 1 : 0
    const bPenalty = recent.has(b.id) ? 1 : 0
    if (aPenalty !== bPenalty) return aPenalty - bPenalty
    return Math.random() - 0.5
  })

  const selected: SingaporeLocation[] = []
  for (const location of ranked) {
    if (selected.length >= target) break
    if (isFarEnough(location, selected, MIN_ROUND_SPACING_M)) {
      selected.push(location)
    }
  }

  if (selected.length < target) {
    for (const location of shuffleLocations(SINGAPORE_LOCATIONS)) {
      if (selected.length >= target) break
      if (!selected.some((entry) => entry.id === location.id)) {
        selected.push(location)
      }
    }
  }

  rememberLocationIds(selected.map((location) => location.id))
  return selected
}

export function resolveRoundLocations(game: GameNavigationState): SingaporeLocation[] {
  if (game.locationIds?.length) {
    const byId = new Map(SINGAPORE_LOCATIONS.map((location) => [location.id, location]))
    return game.locationIds
      .map((id) => byId.get(id))
      .filter((location): location is SingaporeLocation => Boolean(location))
  }
  return pickRoundLocations(game.rounds)
}

export function locationIdsForRounds(roundCount: number): string[] {
  return pickRoundLocations(roundCount).map((location) => location.id)
}