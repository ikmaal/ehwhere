import type { User } from '@supabase/supabase-js'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { getAvatarUrl, getDisplayName } from './auth'
import {
  generateLobbyCode,
  isValidLobbyCode,
  normalizeLobbyCode,
  saveActiveLobby,
  type LobbyNavigationState,
} from './lobby'

export type LobbyMember = {
  userId: string
  displayName: string
  avatarUrl: string | null
  isHost: boolean
  /** First round index (0-based) this member plays after a mid-game absence. */
  rejoinFromRound: number | null
  /** True when the player is on the lobby screen (not still in the game UI). */
  inLobby: boolean
}

export type LobbyRoom = LobbyNavigationState & {
  hostId: string
  status: 'waiting' | 'playing'
  locationIds: string[] | null
  currentRound: number
  gamePhase: 'playing' | 'finished'
  currentRoundStartedAt: string | null
  gameStartedAt: string | null
}

type LobbyRow = {
  code: string
  host_id: string
  game_mode: string
  rounds: number
  time_minutes: number
  status: 'waiting' | 'playing'
  location_ids: string[] | null
  current_round: number
  game_phase: 'playing' | 'finished'
  current_round_started_at: string | null
  started_at: string | null
}

type LobbyMemberRow = {
  user_id: string
  display_name: string
  avatar_url: string | null
  is_host: boolean
  rejoin_from_round: number | null
  in_lobby: boolean
}

function memberPayload(user: User) {
  return {
    user_id: user.id,
    display_name: getDisplayName(user),
    avatar_url: getAvatarUrl(user),
  }
}

function rowToRoom(row: LobbyRow): LobbyRoom {
  return {
    code: row.code,
    hostId: row.host_id,
    gameMode: row.game_mode,
    rounds: row.rounds,
    timeMinutes: row.time_minutes,
    status: row.status,
    locationIds: row.location_ids,
    currentRound: row.current_round ?? 0,
    gamePhase: row.game_phase ?? 'playing',
    currentRoundStartedAt: row.current_round_started_at ?? null,
    gameStartedAt: row.started_at ?? null,
  }
}

function rowToMember(row: LobbyMemberRow): LobbyMember {
  return {
    userId: row.user_id,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    isHost: row.is_host,
    rejoinFromRound:
      typeof row.rejoin_from_round === 'number' ? row.rejoin_from_round : null,
    inLobby: row.in_lobby !== false,
  }
}

export function allLobbyMembersInLobby(members: readonly Pick<LobbyMember, 'inLobby'>[]): boolean {
  return members.length > 0 && members.every((member) => member.inLobby)
}

export async function setLobbyMemberInLobby(
  code: string,
  userId: string,
  inLobby: boolean,
): Promise<string | null> {
  if (!isSupabaseConfigured) return null

  const supabase = getSupabase()
  const normalized = normalizeLobbyCode(code)
  const { error } = await supabase
    .from('lobby_members')
    .update({ in_lobby: inLobby })
    .eq('lobby_code', normalized)
    .eq('user_id', userId)

  return error?.message ?? null
}

export function memberParticipatesInRound(
  member: Pick<LobbyMember, 'rejoinFromRound'>,
  roundIndex: number,
): boolean {
  return member.rejoinFromRound == null || member.rejoinFromRound <= roundIndex
}

export async function fetchLobbyRoom(code: string): Promise<LobbyRoom | null> {
  if (!isSupabaseConfigured) return null
  const supabase = getSupabase()
  const normalized = normalizeLobbyCode(code)
  const { data, error } = await supabase
    .from('lobbies')
    .select(
      'code, host_id, game_mode, rounds, time_minutes, status, location_ids, current_round, game_phase, current_round_started_at, started_at',
    )
    .eq('code', normalized)
    .maybeSingle()

  if (error || !data) return null
  return rowToRoom(data as LobbyRow)
}

export type JoinableLobby = LobbyNavigationState & {
  hostId: string
  hostDisplayName: string
  playerCount: number
  maxPlayers: number
  createdAt: string
}

/** Lobbies older than this are hidden from the public join list. */
const JOINABLE_LOBBY_MAX_AGE_MS = 3 * 60 * 60 * 1000

export async function fetchJoinableLobbies(limit = 40): Promise<JoinableLobby[]> {
  if (!isSupabaseConfigured) return []

  const supabase = getSupabase()
  const minCreated = new Date(Date.now() - JOINABLE_LOBBY_MAX_AGE_MS).toISOString()
  const { data: rows, error } = await supabase
    .from('lobbies')
    .select('code, host_id, game_mode, rounds, time_minutes, created_at')
    .eq('status', 'waiting')
    .is('started_at', null)
    .gte('created_at', minCreated)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error || !rows?.length) return []

  const codes = rows.map((row) => row.code as string)
  const { data: memberRows } = await supabase
    .from('lobby_members')
    .select('lobby_code, user_id, display_name')
    .in('lobby_code', codes)

  const countByCode = new Map<string, number>()
  const membersByCode = new Map<string, Set<string>>()
  for (const row of memberRows ?? []) {
    const lobbyCode = row.lobby_code as string
    const userId = row.user_id as string
    countByCode.set(lobbyCode, (countByCode.get(lobbyCode) ?? 0) + 1)
    if (!membersByCode.has(lobbyCode)) membersByCode.set(lobbyCode, new Set())
    membersByCode.get(lobbyCode)!.add(userId)
  }

  return rows
    .map((row) => {
      const code = row.code as string
      const hostId = row.host_id as string
      const playerCount = countByCode.get(code) ?? 0
      const hostMember = (memberRows ?? []).find(
        (member) => member.lobby_code === code && member.user_id === hostId,
      )
      const hostDisplayName =
        typeof hostMember?.display_name === 'string'
          ? hostMember.display_name.trim() || 'Host'
          : 'Host'
      return {
        code,
        hostId,
        hostDisplayName,
        gameMode: row.game_mode as string,
        rounds: row.rounds as number,
        timeMinutes: row.time_minutes as number,
        playerCount,
        maxPlayers: 5,
        createdAt: row.created_at as string,
      }
    })
    .filter((lobby) => {
      if (lobby.playerCount < 1 || lobby.playerCount >= lobby.maxPlayers) return false
      return membersByCode.get(lobby.code)?.has(lobby.hostId) ?? false
    })
}

/** Steps out until the next round while a match is in progress (stays on the roster). */
export async function markMemberAbsentUntilNextRound(
  code: string,
  userId: string,
): Promise<string | null> {
  if (!isSupabaseConfigured) return null

  const normalized = normalizeLobbyCode(code)
  const room = await fetchLobbyRoom(normalized)
  if (!room || room.status !== 'playing' || room.gamePhase === 'finished') return null

  const supabase = getSupabase()
  const nextRoundIndex = room.currentRound + 1
  const { error } = await supabase
    .from('lobby_members')
    .update({ rejoin_from_round: nextRoundIndex })
    .eq('lobby_code', normalized)
    .eq('user_id', userId)

  return error?.message ?? null
}

export async function updateLobbyMemberDisplayName(
  code: string,
  userId: string,
  displayName: string,
): Promise<string | null> {
  if (!isSupabaseConfigured) return null

  const trimmed = displayName.trim().slice(0, 32)
  if (trimmed.length < 2) return 'Use at least 2 characters.'

  const supabase = getSupabase()
  const normalized = normalizeLobbyCode(code)
  const { error } = await supabase
    .from('lobby_members')
    .update({ display_name: trimmed })
    .eq('lobby_code', normalized)
    .eq('user_id', userId)

  return error?.message ?? null
}

export async function clearMemberRejoinRound(code: string, userId: string): Promise<string | null> {
  if (!isSupabaseConfigured) return null

  const supabase = getSupabase()
  const normalized = normalizeLobbyCode(code)
  const { error } = await supabase
    .from('lobby_members')
    .update({ rejoin_from_round: null })
    .eq('lobby_code', normalized)
    .eq('user_id', userId)

  return error?.message ?? null
}

export async function leaveOnlineLobby(code: string, userId: string): Promise<string | null> {
  if (!isSupabaseConfigured) return null

  const normalized = normalizeLobbyCode(code)
  const room = await fetchLobbyRoom(normalized)
  if (!room) return null

  if (room.status === 'playing' && room.gamePhase !== 'finished') {
    const supabase = getSupabase()
    const { data: submitted } = await supabase
      .from('lobby_round_guesses')
      .select('user_id')
      .eq('lobby_code', normalized)
      .eq('round_index', room.currentRound)
      .eq('user_id', userId)
      .maybeSingle()

    if (!submitted) {
      return markMemberAbsentUntilNextRound(normalized, userId)
    }
    return null
  }

  const supabase = getSupabase()
  const { error: memberError } = await supabase
    .from('lobby_members')
    .delete()
    .eq('lobby_code', normalized)
    .eq('user_id', userId)

  if (memberError) return memberError.message

  const remaining = await fetchLobbyMembers(normalized)
  const shouldDeleteLobby =
    remaining.length === 0 || (room.status === 'waiting' && room.hostId === userId)

  if (shouldDeleteLobby) {
    const { error: lobbyError } = await supabase.from('lobbies').delete().eq('code', normalized)
    if (lobbyError?.message?.toLowerCase().includes('row-level security')) {
      return null
    }
    return lobbyError?.message ?? null
  }

  return null
}

export async function fetchLobbyMembers(code: string): Promise<LobbyMember[]> {
  if (!isSupabaseConfigured) return []
  const supabase = getSupabase()
  const normalized = normalizeLobbyCode(code)
  const { data, error } = await supabase
    .from('lobby_members')
    .select('user_id, display_name, avatar_url, is_host, rejoin_from_round, in_lobby')
    .eq('lobby_code', normalized)
    .order('is_host', { ascending: false })
    .order('joined_at', { ascending: true })

  if (error || !data) return []
  return (data as LobbyMemberRow[]).map(rowToMember)
}

async function getSessionUser(): Promise<User | null> {
  const supabase = getSupabase()
  const {
    data: { session },
  } = await supabase.auth.getSession()
  return session?.user ?? null
}

async function insertHostMember(code: string, user: User) {
  const supabase = getSupabase()
  const sessionUser = (await getSessionUser()) ?? user
  const { error } = await supabase.from('lobby_members').insert({
    lobby_code: code,
    ...memberPayload(sessionUser),
    is_host: true,
  })
  if (error?.message?.toLowerCase().includes('row-level security')) {
    return 'Could not add you to the lobby. In Supabase SQL Editor, run supabase/fix-lobby-members-rls.sql once.'
  }
  return error?.message ?? null
}

export async function createOnlineLobby(
  settings: Omit<LobbyNavigationState, 'code'>,
  user: User,
): Promise<{ lobby: LobbyRoom | null; error: string | null }> {
  if (!isSupabaseConfigured) {
    return { lobby: null, error: 'Online lobbies require Supabase. Check your .env.local settings.' }
  }

  const supabase = getSupabase()
  let lastError: string | null = null

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = generateLobbyCode()
    const { data, error } = await supabase
      .from('lobbies')
      .insert({
        code,
        host_id: user.id,
        game_mode: settings.gameMode,
        rounds: settings.rounds,
        time_minutes: settings.timeMinutes,
        status: 'waiting',
      })
      .select(
      'code, host_id, game_mode, rounds, time_minutes, status, location_ids, current_round, game_phase, current_round_started_at, started_at',
    )
      .single()

    if (error) {
      lastError = error.message
      if (error.code === '23505') continue
      return { lobby: null, error: error.message }
    }

    const hostError = await insertHostMember(code, user)
    if (hostError) {
      await supabase.from('lobbies').delete().eq('code', code)
      return { lobby: null, error: hostError }
    }

    return { lobby: rowToRoom(data as LobbyRow), error: null }
  }

  return { lobby: null, error: lastError ?? 'Could not create a lobby code. Try again.' }
}

export async function joinOnlineLobby(
  rawCode: string,
  user: User,
): Promise<{ lobby: LobbyRoom | null; error: string | null }> {
  if (!isSupabaseConfigured) {
    return { lobby: null, error: 'Online lobbies require Supabase. Check your .env.local settings.' }
  }

  const code = normalizeLobbyCode(rawCode)
  if (!isValidLobbyCode(code)) {
    return { lobby: null, error: 'Enter a valid code like EHW4K9.' }
  }

  const room = await fetchLobbyRoom(code)
  if (!room) {
    return { lobby: null, error: 'Lobby not found. Check the code and try again.' }
  }
  const members = await fetchLobbyMembers(code)
  const alreadyJoined = members.some((member) => member.userId === user.id)

  if (room.status !== 'waiting') {
    if (room.gamePhase === 'finished') {
      return { lobby: null, error: 'This game has ended. Wait for a rematch in the lobby.' }
    }
    if (!alreadyJoined) {
      return { lobby: null, error: 'This game is in progress. You need an invite from the host.' }
    }
    saveActiveLobby(lobbyRoomToNavigation(room))
    return { lobby: room, error: null }
  }

  if (!alreadyJoined && members.length >= 5) {
    return { lobby: null, error: 'This lobby is full.' }
  }

  if (!alreadyJoined) {
    const supabase = getSupabase()
    const { error } = await supabase.from('lobby_members').insert({
      lobby_code: code,
      ...memberPayload(user),
      is_host: false,
    })
    if (error) {
      const message = error.message?.toLowerCase().includes('row-level security')
        ? 'Could not join the lobby. In Supabase SQL Editor, run supabase/fix-lobby-members-rls.sql once.'
        : error.message
      return { lobby: null, error: message }
    }
  }

  return { lobby: room, error: null }
}

export async function startOnlineGame(
  code: string,
  hostUserId: string,
  locationIds: string[],
): Promise<string | null> {
  if (!isSupabaseConfigured) return 'Supabase is not configured.'
  const supabase = getSupabase()
  const normalized = normalizeLobbyCode(code)
  const room = await fetchLobbyRoom(normalized)
  if (!room) return 'Lobby not found.'
  if (room.hostId !== hostUserId) return 'Only the host can start the game.'

  const canStartFresh = room.status === 'waiting'
  const canRematch = room.status === 'playing' && room.gamePhase === 'finished'
  if (!canStartFresh && !canRematch) {
    return 'A game is already in progress.'
  }

  const members = await fetchLobbyMembers(normalized)
  if (!allLobbyMembersInLobby(members)) {
    const waiting = members.filter((member) => !member.inLobby).length
    return waiting === 1
      ? '1 player is still in the last game. Everyone must return to the lobby first.'
      : `${waiting} players are still in the last game. Everyone must return to the lobby first.`
  }

  const { error: clearError } = await supabase
    .from('lobby_round_guesses')
    .delete()
    .eq('lobby_code', normalized)
  if (clearError) return clearError.message

  const { error: resetRejoinError } = await supabase
    .from('lobby_members')
    .update({ rejoin_from_round: null })
    .eq('lobby_code', normalized)
  if (resetRejoinError) return resetRejoinError.message

  let update = supabase
    .from('lobbies')
    .update({
      status: 'playing',
      location_ids: locationIds,
      started_at: new Date().toISOString(),
      current_round: 0,
      game_phase: 'playing',
      current_round_started_at: new Date().toISOString(),
    })
    .eq('code', normalized)
    .eq('host_id', hostUserId)

  update = canStartFresh
    ? update.eq('status', 'waiting')
    : update.eq('status', 'playing').eq('game_phase', 'finished')

  const { data, error } = await update.select('code').maybeSingle()

  if (error) return error.message
  if (!data) {
    return 'Could not start the game. Refresh the lobby and try again.'
  }
  return null
}

export type LobbySubscription = {
  onRoomUpdate: (room: LobbyRoom) => void
  onMembersUpdate: (members: LobbyMember[]) => void
}

const LOBBY_POLL_MS = 2500

export function subscribeLobbyRoom(
  code: string,
  handlers: LobbySubscription,
): () => void {
  if (!isSupabaseConfigured) return () => undefined

  const supabase = getSupabase()
  const normalized = normalizeLobbyCode(code)
  let channel: RealtimeChannel | null = null

  const refreshMembers = () => {
    void fetchLobbyMembers(normalized).then(handlers.onMembersUpdate)
  }

  const refreshRoom = () => {
    void fetchLobbyRoom(normalized).then((room) => {
      if (room) handlers.onRoomUpdate(room)
    })
  }

  const refreshAll = () => {
    refreshRoom()
    refreshMembers()
  }

  channel = supabase
    .channel(`lobby:${normalized}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'lobbies', filter: `code=eq.${normalized}` },
      () => refreshRoom(),
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'lobby_members', filter: `lobby_code=eq.${normalized}` },
      () => refreshMembers(),
    )
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'lobby_members', filter: `lobby_code=eq.${normalized}` },
      () => refreshMembers(),
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'lobby_members', filter: `lobby_code=eq.${normalized}` },
      () => refreshMembers(),
    )
    .subscribe()

  refreshAll()
  const pollTimer = window.setInterval(refreshAll, LOBBY_POLL_MS)

  return () => {
    window.clearInterval(pollTimer)
    if (channel) void supabase.removeChannel(channel)
  }
}

export function lobbyRoomToNavigation(room: LobbyRoom): LobbyNavigationState {
  return {
    code: room.code,
    gameMode: room.gameMode,
    rounds: room.rounds,
    timeMinutes: room.timeMinutes,
  }
}