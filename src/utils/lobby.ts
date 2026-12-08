export type LobbyNavigationState = {
  code: string
  gameMode: string
  rounds: number
  timeMinutes: number
}

const LOBBY_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const ACTIVE_LOBBY_KEY = 'ehwhere.activeLobby'

export function generateLobbyCode() {
  let suffix = ''
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const randomValues = new Uint32Array(3)
    crypto.getRandomValues(randomValues)
    for (let i = 0; i < 3; i += 1) {
      suffix += LOBBY_CODE_CHARS[randomValues[i]! % LOBBY_CODE_CHARS.length]
    }
  } else {
    for (let i = 0; i < 3; i += 1) {
      suffix +=
        LOBBY_CODE_CHARS[Math.floor(Math.random() * LOBBY_CODE_CHARS.length)] ?? 'X'
    }
  }
  return `EHW${suffix}`
}

export function saveActiveLobby(lobby: LobbyNavigationState) {
  try {
    sessionStorage.setItem(ACTIVE_LOBBY_KEY, JSON.stringify(lobby))
  } catch {
    // ignore storage errors (private mode, etc.)
  }
}

export function loadActiveLobby(): LobbyNavigationState | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_LOBBY_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as LobbyNavigationState
    if (!parsed?.code) return null
    return parsed
  } catch {
    return null
  }
}

export function formatRoundsLabel(count: number) {
  return count === 1 ? '1 Round' : `${count} Rounds`
}

export function formatTimeLabel(minutes: number) {
  return minutes === 1 ? '1 Minute' : `${minutes} Minutes`
}

export function formatTimePerRound(minutes: number) {
  return formatTimeLabel(minutes)
}