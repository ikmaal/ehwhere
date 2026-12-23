export type MatchKind = 'custom' | 'vs'

export type LobbyNavigationState = {
  code: string
  gameMode: string
  rounds: number
  timeMinutes: number
  matchKind?: MatchKind
}

const LOBBY_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const ACTIVE_LOBBY_SESSION_KEY = 'ehwhere.activeLobby'
const ACTIVE_LOBBY_LOCAL_KEY = 'ehwhere.activeLobby.persist'
const LOBBY_REGISTRY_KEY = 'ehwhere.lobbyRegistry'
const LOBBY_CODE_PATTERN = /^EHW[A-Z2-9]{3}$/

export function normalizeLobbyCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function isValidLobbyCode(raw: string): boolean {
  return LOBBY_CODE_PATTERN.test(normalizeLobbyCode(raw))
}

export function formatLobbyCodeInput(raw: string): string {
  const normalized = normalizeLobbyCode(raw).slice(0, 6)
  if (!normalized) return ''
  if (normalized.startsWith('EHW')) return normalized
  if (normalized.startsWith('EH')) return `EHW${normalized.slice(2, 5)}`
  if (normalized.startsWith('E')) return `EHW${normalized.slice(1, 4)}`
  return `EHW${normalized.slice(0, 3)}`
}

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
  const normalized: LobbyNavigationState = {
    ...lobby,
    code: normalizeLobbyCode(lobby.code),
  }
  registerLobby(normalized)
  const payload = JSON.stringify(normalized)
  try {
    sessionStorage.setItem(ACTIVE_LOBBY_SESSION_KEY, payload)
  } catch {
    // ignore
  }
  try {
    localStorage.setItem(ACTIVE_LOBBY_LOCAL_KEY, payload)
  } catch {
    // ignore
  }
}

export function clearActiveLobby() {
  try {
    sessionStorage.removeItem(ACTIVE_LOBBY_SESSION_KEY)
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(ACTIVE_LOBBY_LOCAL_KEY)
  } catch {
    // ignore
  }
}

function loadLobbyRegistry(): Record<string, LobbyNavigationState> {
  try {
    const raw = localStorage.getItem(LOBBY_REGISTRY_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, LobbyNavigationState>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function registerLobby(lobby: LobbyNavigationState) {
  if (!isValidLobbyCode(lobby.code)) return
  const code = normalizeLobbyCode(lobby.code)
  const entry: LobbyNavigationState = { ...lobby, code }
  try {
    const registry = loadLobbyRegistry()
    registry[code] = entry
    localStorage.setItem(LOBBY_REGISTRY_KEY, JSON.stringify(registry))
  } catch {
    // ignore storage errors (private mode, etc.)
  }
}

export function findLobbyByCode(raw: string): LobbyNavigationState | null {
  const code = normalizeLobbyCode(raw)
  if (!isValidLobbyCode(code)) return null
  return loadLobbyRegistry()[code] ?? null
}

function parseActiveLobby(raw: string | null): LobbyNavigationState | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as LobbyNavigationState
    if (!parsed?.code) return null
    return {
      ...parsed,
      code: normalizeLobbyCode(parsed.code),
    }
  } catch {
    return null
  }
}

export function loadActiveLobby(): LobbyNavigationState | null {
  try {
  return (
      parseActiveLobby(sessionStorage.getItem(ACTIVE_LOBBY_SESSION_KEY)) ??
      parseActiveLobby(localStorage.getItem(ACTIVE_LOBBY_LOCAL_KEY))
    )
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