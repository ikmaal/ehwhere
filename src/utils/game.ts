import { SINGAPORE_LOCATIONS, type SingaporeLocation } from '../data/singaporeLocations'
import type { LobbyNavigationState } from './lobby'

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

export function pickRoundLocations(roundCount: number): SingaporeLocation[] {
  const pool = [...SINGAPORE_LOCATIONS]
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j]!, pool[i]!]
  }
  return pool.slice(0, Math.min(roundCount, pool.length))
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