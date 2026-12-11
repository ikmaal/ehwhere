import { lobbyToGameState, saveActiveGame, type GameNavigationState } from './game'
import { saveActiveLobby } from './lobby'
import type { InProgressLobbyGame } from './lobbyApi'

export function gameStateFromInProgress(entry: InProgressLobbyGame): GameNavigationState {
  return {
    ...lobbyToGameState(entry.lobby),
    locationIds: entry.locationIds,
  }
}

export function persistInProgressGame(entry: InProgressLobbyGame): GameNavigationState {
  saveActiveLobby(entry.lobby)
  const gameState = gameStateFromInProgress(entry)
  saveActiveGame(gameState)
  return gameState
}