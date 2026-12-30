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
  type MatchKind,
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
  /** True after the player taps I'm Ready (resets when a new game starts or they re-enter the lobby). */
  isReady: boolean
}

export type LobbyRoom = LobbyNavigationState & {
  hostId: string
  status: 'waiting' | 'playing'
  locationIds: string[] | null
  currentRound: number
  gamePhase: 'playing' | 'finished'
  currentRoundStartedAt: string | null
  gameStartedAt: string | null
  vsPausedByUserId?: string | null
  vsPauseStartedAt?: string | null
  vsForfeitUserId?: string | null
}

const LOBBY_ROOM_COLUMNS =
  'code, host_id, game_mode, rounds, time_minutes, status, location_ids, current_round, game_phase, current_round_started_at, started_at, match_kind, vs_paused_by_user_id, vs_pause_started_at, vs_forfeit_user_id'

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
  match_kind?: MatchKind | null
  vs_paused_by_user_id?: string | null
  vs_pause_started_at?: string | null
  vs_forfeit_user_id?: string | null
}

function rowMatchKind(value: unknown): MatchKind {
  return value === 'vs' ? 'vs' : 'custom'
}

type LobbyMemberRow = {
  user_id: string
  display_name: string
  avatar_url: string | null
  is_host: boolean
  rejoin_from_round: number | null
  in_lobby: boolean
  is_ready: boolean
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
    matchKind: rowMatchKind(row.match_kind),
    status: row.status,
    locationIds: row.location_ids,
    currentRound: row.current_round ?? 0,
    gamePhase: row.game_phase ?? 'playing',
    currentRoundStartedAt: row.current_round_started_at ?? null,
    gameStartedAt: row.started_at ?? null,
    vsPausedByUserId: row.vs_paused_by_user_id ?? null,
    vsPauseStartedAt: row.vs_pause_started_at ?? null,
    vsForfeitUserId: row.vs_forfeit_user_id ?? null,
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
    isReady: row.is_ready === true,
  }
}

export function activeLobbyMembers(members: readonly LobbyMember[]): LobbyMember[] {
  return members.filter((member) => member.inLobby)
}

/** Members still on /game (or results), not people who stepped out of a waiting lobby. */
export function membersStillInGameUi(
  members: readonly LobbyMember[],
  room: Pick<LobbyRoom, 'status' | 'gamePhase'> | null | undefined,
  playedUserIds?: ReadonlySet<string>,
): LobbyMember[] {
  if (!room || room.status === 'waiting') return []

  return members.filter((member) => {
    if (member.inLobby) return false
    if (room.gamePhase !== 'finished') return true
    if (playedUserIds) return playedUserIds.has(member.userId)
    return member.rejoinFromRound != null
  })
}

export async function fetchLobbyParticipantUserIds(code: string): Promise<Set<string>> {
  if (!isSupabaseConfigured) return new Set()

  const supabase = getSupabase()
  const normalized = normalizeLobbyCode(code)
  const { data } = await supabase
    .from('lobby_round_guesses')
    .select('user_id')
    .eq('lobby_code', normalized)

  return new Set((data ?? []).map((row) => row.user_id as string))
}

export function allLobbyMembersInLobby(members: readonly Pick<LobbyMember, 'inLobby'>[]): boolean {
  const active = members.filter((member) => member.inLobby)
  return active.length > 0 && active.every((member) => member.inLobby)
}

export function allActiveLobbyMembersReady(
  members: readonly LobbyMember[],
  hostId?: string | null,
): boolean {
  const active = activeLobbyMembers(members).filter((member) =>
    hostId ? member.userId !== hostId : !member.isHost,
  )
  if (active.length === 0) return true
  return active.every((member) => member.isReady)
}

export async function setLobbyMemberInLobby(
  code: string,
  userId: string,
  inLobby: boolean,
): Promise<string | null> {
  if (!isSupabaseConfigured) return null

  const supabase = getSupabase()
  const normalized = normalizeLobbyCode(code)
  const patch: { in_lobby: boolean; is_ready?: boolean } = { in_lobby: inLobby }
  if (inLobby) patch.is_ready = false

  const { error } = await supabase
    .from('lobby_members')
    .update(patch)
    .eq('lobby_code', normalized)
    .eq('user_id', userId)

  return error?.message ?? null
}

export async function setLobbyMemberReady(
  code: string,
  userId: string,
  isReady: boolean,
): Promise<string | null> {
  if (!isSupabaseConfigured) return null

  const supabase = getSupabase()
  const normalized = normalizeLobbyCode(code)
  const { error } = await supabase
    .from('lobby_members')
    .update({ is_ready: isReady })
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
    .select(LOBBY_ROOM_COLUMNS)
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

const LIVE_GAME_POST_ROUND_GRACE_MS = 20 * 60 * 1000
const LIVE_GAME_BETWEEN_ROUND_MS = 8 * 60 * 1000

/** True when a lobby row still looks like a match someone could rejoin (not an abandoned stale row). */
export function isLiveMultiplayerGame(
  room: Pick<
    LobbyRoom,
    | 'status'
    | 'gamePhase'
    | 'locationIds'
    | 'currentRound'
    | 'rounds'
    | 'timeMinutes'
    | 'gameStartedAt'
  >,
): boolean {
  if (room.status !== 'playing' || room.gamePhase !== 'playing') return false
  if (!room.locationIds?.length) return false
  if (room.currentRound >= room.rounds) return false

  const startedMs = room.gameStartedAt ? Date.parse(room.gameStartedAt) : Number.NaN
  if (!Number.isFinite(startedMs)) return false

  const elapsedMs = Date.now() - startedMs
  if (elapsedMs > JOINABLE_LOBBY_MAX_AGE_MS) return false

  const roundMs = Math.max(1, room.timeMinutes) * 60 * 1000
  const betweenRoundsMs = Math.max(0, room.rounds - 1) * LIVE_GAME_BETWEEN_ROUND_MS
  const maxPlayMs = room.rounds * roundMs + betweenRoundsMs + LIVE_GAME_POST_ROUND_GRACE_MS
  if (elapsedMs > maxPlayMs) return false

  return true
}

function lobbyRowToJoinable(
  row: {
    code: string
    host_id: string
    game_mode: string
    rounds: number
    time_minutes: number
    created_at: string
  },
  memberRows: { lobby_code: string; user_id: string; display_name: string; in_lobby: boolean }[],
): JoinableLobby {
  const code = row.code
  const hostId = row.host_id
  const lobbyMembers = memberRows.filter((member) => member.lobby_code === code)
  const playerCount = lobbyMembers.filter((member) => member.in_lobby !== false).length
  const hostMember = lobbyMembers.find((member) => member.user_id === hostId)
  const hostDisplayName =
    typeof hostMember?.display_name === 'string'
      ? hostMember.display_name.trim() || 'Host'
      : 'Host'
  return {
    code,
    hostId,
    hostDisplayName,
    gameMode: row.game_mode,
    rounds: row.rounds,
    timeMinutes: row.time_minutes,
    playerCount,
    maxPlayers: 5,
    createdAt: row.created_at,
  }
}

function isJoinableLobby(
  lobby: JoinableLobby,
  hostIsMember: boolean,
  rejoinForUser: boolean,
): boolean {
  if (!hostIsMember) return false
  if (rejoinForUser) return true
  return lobby.playerCount >= 1 && lobby.playerCount < lobby.maxPlayers
}

export async function fetchJoinableLobbies(limit = 40): Promise<JoinableLobby[]> {
  if (!isSupabaseConfigured) return []

  const supabase = getSupabase()
  const sessionUser = await getSessionUser()
  const minCreated = new Date(Date.now() - JOINABLE_LOBBY_MAX_AGE_MS).toISOString()
  const { data: rows, error } = await supabase
    .from('lobbies')
    .select('code, host_id, game_mode, rounds, time_minutes, created_at')
    .eq('status', 'waiting')
    .is('started_at', null)
    .gte('created_at', minCreated)
    .order('created_at', { ascending: false })
    .limit(limit)

  const listedCodes = new Set((rows ?? []).map((row) => row.code as string))
  let memberRows: {
    lobby_code: string
    user_id: string
    display_name: string
    in_lobby: boolean
  }[] = []

  if (rows?.length) {
    const codes = rows.map((row) => row.code as string)
    const { data } = await supabase
      .from('lobby_members')
      .select('lobby_code, user_id, display_name, in_lobby')
      .in('lobby_code', codes)
    memberRows = (data ?? []) as typeof memberRows
  }

  const membersByCode = new Map<string, Set<string>>()
  for (const row of memberRows) {
    if (!membersByCode.has(row.lobby_code)) membersByCode.set(row.lobby_code, new Set())
    membersByCode.get(row.lobby_code)!.add(row.user_id)
  }

  const lobbies: JoinableLobby[] = []
  const seenCodes = new Set<string>()

  for (const row of rows ?? []) {
    const lobby = lobbyRowToJoinable(row as LobbyRow & { created_at: string }, memberRows)
    const rejoin =
      Boolean(sessionUser?.id) &&
      memberRows.some(
        (member) =>
          member.lobby_code === lobby.code &&
          member.user_id === sessionUser!.id &&
          member.in_lobby === false,
      )
    if (
      isJoinableLobby(lobby, membersByCode.get(lobby.code)?.has(lobby.hostId) ?? false, rejoin)
    ) {
      lobbies.push(lobby)
      seenCodes.add(lobby.code)
    }
  }

  if (sessionUser?.id) {
    const { data: inactiveRows } = await supabase
      .from('lobby_members')
      .select('lobby_code')
      .eq('user_id', sessionUser.id)
      .eq('in_lobby', false)

    const extraCodes = (inactiveRows ?? [])
      .map((row) => row.lobby_code as string)
      .filter((code) => !seenCodes.has(code) && !listedCodes.has(code))

    if (extraCodes.length > 0) {
      const { data: extraLobbyRows } = await supabase
        .from('lobbies')
        .select('code, host_id, game_mode, rounds, time_minutes, created_at')
        .in('code', extraCodes)
        .eq('status', 'waiting')
        .is('started_at', null)
        .gte('created_at', minCreated)

      if (extraLobbyRows?.length) {
        const { data: extraMemberRows } = await supabase
          .from('lobby_members')
          .select('lobby_code, user_id, display_name, in_lobby')
          .in('lobby_code', extraLobbyRows.map((row) => row.code as string))

        const mergedMembers = (extraMemberRows ?? []) as typeof memberRows
        for (const member of mergedMembers) {
          if (!membersByCode.has(member.lobby_code)) membersByCode.set(member.lobby_code, new Set())
          membersByCode.get(member.lobby_code)!.add(member.user_id)
        }

        for (const row of extraLobbyRows) {
          const lobby = lobbyRowToJoinable(
            row as LobbyRow & { created_at: string },
            mergedMembers,
          )
          if (isJoinableLobby(lobby, membersByCode.get(lobby.code)?.has(lobby.hostId) ?? false, true)) {
            lobbies.push(lobby)
          }
        }
      }
    }
  }

  if (error && lobbies.length === 0) return []
  return lobbies.sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
  )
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
  if (room.status === 'waiting') {
    const { error } = await supabase.rpc('leave_waiting_lobby', { p_code: normalized })
    if (error) {
      if (error.message.toLowerCase().includes('leave_waiting_lobby')) {
        return 'Leaving the lobby requires a one-time Supabase update. Run supabase/lobby-host-transfer.sql in the SQL Editor.'
      }
      return error.message
    }
    return null
  }

  const { error: memberError } = await supabase
    .from('lobby_members')
    .delete()
    .eq('lobby_code', normalized)
    .eq('user_id', userId)

  if (memberError) return memberError.message

  const remaining = await fetchLobbyMembers(normalized)
  if (remaining.length === 0) {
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
    .select('user_id, display_name, avatar_url, is_host, rejoin_from_round, in_lobby, is_ready')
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

export type LobbySettingsUpdate = {
  gameMode: string
  rounds: number
  timeMinutes: number
}

export async function updateLobbySettings(
  code: string,
  hostUserId: string,
  settings: LobbySettingsUpdate,
): Promise<{ room: LobbyRoom | null; error: string | null }> {
  if (!isSupabaseConfigured) {
    return { room: null, error: 'Online lobbies require Supabase. Check your .env.local settings.' }
  }

  const supabase = getSupabase()
  const normalized = normalizeLobbyCode(code)
  const room = await fetchLobbyRoom(normalized)
  if (!room) {
    return { room: null, error: 'Lobby not found.' }
  }
  if (room.hostId !== hostUserId) {
    return { room: null, error: 'Only the host can change lobby settings.' }
  }
  if (room.matchKind === 'vs') {
    return { room: null, error: 'Ranked match settings cannot be changed here.' }
  }

  const canEdit =
    room.status === 'waiting' ||
    (room.status === 'playing' && room.gamePhase === 'finished')
  if (!canEdit) {
    return { room: null, error: 'Settings cannot be changed while a game is in progress.' }
  }

  const { error: updateError } = await supabase
    .from('lobbies')
    .update({
      game_mode: settings.gameMode,
      rounds: settings.rounds,
      time_minutes: settings.timeMinutes,
    })
    .eq('code', normalized)
    .eq('host_id', hostUserId)

  if (updateError) {
    return { room: null, error: updateError.message }
  }

  const refreshed = await fetchLobbyRoom(normalized)
  return { room: refreshed, error: null }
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
      .select(LOBBY_ROOM_COLUMNS)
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

  const playersInLobby = activeLobbyMembers(members).length

  if (!alreadyJoined && playersInLobby >= 5) {
    return { lobby: null, error: 'This lobby is full.' }
  }

  const supabase = getSupabase()

  if (alreadyJoined) {
    const me = members.find((member) => member.userId === user.id)
    if (room.status === 'waiting' && me && !me.inLobby) {
      const { error } = await supabase
        .from('lobby_members')
        .update({ in_lobby: true, is_ready: false })
        .eq('lobby_code', code)
        .eq('user_id', user.id)
      if (error) {
        return { lobby: null, error: error.message }
      }
    }
  } else {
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
    if (
      room.status === 'playing' &&
      room.gamePhase === 'playing' &&
      room.locationIds?.length
    ) {
      return null
    }
    return 'A game is already in progress.'
  }

  const members = await fetchLobbyMembers(normalized)

  const inLobbyMembers = activeLobbyMembers(members)

  if (canStartFresh) {
    if (inLobbyMembers.length < 1) {
      return 'Need at least one player in the lobby.'
    }
  } else {
    const playedUserIds = await fetchLobbyParticipantUserIds(normalized)
    const notReturned = membersStillInGameUi(members, room, playedUserIds)
    if (notReturned.length > 0) {
      return notReturned.length === 1
        ? '1 player is still in the last game. Everyone must return to the lobby first.'
        : `${notReturned.length} players are still in the last game. Everyone must return to the lobby first.`
    }
  }

  if (!allActiveLobbyMembersReady(members, room.hostId)) {
    const notReadyCount = inLobbyMembers.filter(
      (member) => member.userId !== room.hostId && !member.isReady,
    ).length
    return notReadyCount === 1
      ? '1 player is not ready yet.'
      : `${notReadyCount} players are not ready yet.`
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

  const { error: resetReadyError } = await supabase
    .from('lobby_members')
    .update({ is_ready: false })
    .eq('lobby_code', normalized)
  if (resetReadyError) return resetReadyError.message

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
    const after = await fetchLobbyRoom(normalized)
    if (
      after?.status === 'playing' &&
      after.gamePhase === 'playing' &&
      after.locationIds?.length
    ) {
      return null
    }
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
    matchKind: room.matchKind ?? 'custom',
  }
}

export type InProgressLobbyGame = {
  lobby: LobbyNavigationState
  locationIds: string[]
}

/** Returns lobby details when the user is in an active multiplayer round (not lobby/rematch idle). */
export async function fetchInProgressLobbyGame(
  userId: string,
  rawCode: string,
): Promise<InProgressLobbyGame | null> {
  if (!isSupabaseConfigured) return null

  const code = normalizeLobbyCode(rawCode)
  if (!isValidLobbyCode(code)) return null

  const room = await fetchLobbyRoom(code)
  if (!room || !isLiveMultiplayerGame(room)) {
    return null
  }

  const members = await fetchLobbyMembers(code)
  if (!members.some((member) => member.userId === userId)) {
    return null
  }

  return {
    lobby: lobbyRoomToNavigation(room),
    locationIds: room.locationIds!,
  }
}