import { isSupabaseConfigured } from '../lib/supabase'
import type { User } from '@supabase/supabase-js'
import { joinOnlineLobby, lobbyRoomToNavigation } from './lobbyApi'
import {
  findLobbyByCode,
  isValidLobbyCode,
  normalizeLobbyCode,
  saveActiveLobby,
  type LobbyNavigationState,
} from './lobby'

export async function joinLobbyWithCode(
  rawCode: string,
  user: User | null,
  ensureLobbySession: () => Promise<{ user: User | null; error: string | null }>,
): Promise<{ lobby: LobbyNavigationState | null; error: string | null }> {
  const normalized = normalizeLobbyCode(rawCode)
  if (!isValidLobbyCode(normalized)) {
    return { lobby: null, error: 'Enter a valid code like EHW4K9.' }
  }

  if (isSupabaseConfigured) {
    let activeUser = user
    if (!activeUser) {
      const { user: sessionUser, error: sessionError } = await ensureLobbySession()
      if (sessionError || !sessionUser) {
        return { lobby: null, error: sessionError ?? 'Could not join right now. Try again.' }
      }
      activeUser = sessionUser
    }

    const { lobby, error: joinError } = await joinOnlineLobby(normalized, activeUser)
    if (joinError || !lobby) {
      return { lobby: null, error: joinError ?? 'Lobby not found. Check the code and try again.' }
    }

    const navigationState = lobbyRoomToNavigation(lobby)
    saveActiveLobby(navigationState)
    return { lobby: navigationState, error: null }
  }

  const localLobby = findLobbyByCode(normalized)
  if (!localLobby) {
    return { lobby: null, error: 'Lobby not found. Check the code and try again.' }
  }

  saveActiveLobby(localLobby)
  return { lobby: localLobby, error: null }
}