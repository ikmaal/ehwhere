import type { User } from '@supabase/supabase-js'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { getAvatarUrl, getDisplayName } from './auth'
import { fetchLobbyMembers, fetchLobbyRoom, type LobbyRoom } from './lobbyApi'
import { normalizeLobbyCode } from './lobby'

export type VsOpponentPreview = {
  userId: string
  displayName: string
  avatarUrl: string | null
  elo: number
}

export type VsQueueIdle = { status: 'idle'; yourElo: number }
export type VsQueueWaiting = { status: 'waiting'; yourElo: number }
export type VsQueueMatched = {
  status: 'matched'
  yourElo: number
  lobbyCode: string
  isHost: boolean
  opponent: VsOpponentPreview
}

export type VsQueueStatus = VsQueueIdle | VsQueueWaiting | VsQueueMatched

export type PlayerEloRow = {
  elo: number
  gamesPlayed: number
  wins: number
  losses: number
  draws: number
}

export type VsProfileStats = PlayerEloRow & {
  /** Perfect 5,000-point rounds in ranked (vs) matches. */
  fiveKRounds: number
}

const EMPTY_VS: VsProfileStats = {
  elo: 1000,
  gamesPlayed: 0,
  wins: 0,
  losses: 0,
  draws: 0,
  fiveKRounds: 0,
}

export async function fetchVsProfileStats(userId: string): Promise<VsProfileStats> {
  if (!isSupabaseConfigured || !userId) return { ...EMPTY_VS }
  const row = await fetchPlayerElo(userId)
  if (!row) return { ...EMPTY_VS }
  return { ...row, fiveKRounds: 0 }
}

export function formatVsRecord(stats: VsProfileStats): string {
  return `${stats.wins}–${stats.losses}–${stats.draws}`
}

export type VsEloPlayerResult = {
  old: number
  new: number
  delta: number
}

export type ApplyVsEloResult = {
  players: Record<string, VsEloPlayerResult>
  alreadyApplied?: boolean
}

const VS_QUEUE_POLL_MS = 800

function isVsQueueMatchResumable(room: LobbyRoom | null): boolean {
  if (!room || room.matchKind !== 'vs') return false
  if (room.gamePhase === 'finished') return false
  if (room.status === 'playing' && room.gamePhase === 'playing') return true
  return room.status === 'waiting'
}

async function clearStaleVsQueueMatch(userId: string): Promise<VsQueueIdle | VsQueueWaiting> {
  await leaveVsQueue()
  const eloRow = await fetchPlayerElo(userId)
  return { status: 'idle', yourElo: eloRow?.elo ?? 1000 }
}

function parseOpponent(raw: Record<string, unknown> | null | undefined): VsOpponentPreview | null {
  if (!raw || typeof raw !== 'object') return null
  const userId =
    typeof raw.user_id === 'string'
      ? raw.user_id
      : raw.user_id != null
        ? String(raw.user_id)
        : ''
  if (!userId) return null
  return {
    userId,
    displayName: typeof raw.display_name === 'string' ? raw.display_name : 'Player',
    avatarUrl: typeof raw.avatar_url === 'string' ? raw.avatar_url : null,
    elo: typeof raw.elo === 'number' ? raw.elo : Number(raw.elo) || 1000,
  }
}

const PLACEHOLDER_OPPONENT: VsOpponentPreview = {
  userId: '',
  displayName: 'Player',
  avatarUrl: null,
  elo: 1000,
}

function parseQueueStatus(data: Record<string, unknown>): VsQueueStatus {
  const status = data.status
  const yourElo =
    typeof data.your_elo === 'number' ? data.your_elo : Number(data.your_elo) || 1000

  if (status === 'matched') {
    const lobbyCode =
      typeof data.lobby_code === 'string' ? normalizeLobbyCode(data.lobby_code) : ''
    const opponent = parseOpponent(data.opponent as Record<string, unknown>)
    if (!lobbyCode) {
      return { status: 'waiting', yourElo }
    }
    return {
      status: 'matched',
      yourElo,
      lobbyCode,
      isHost: data.is_host === true,
      opponent: opponent ?? { ...PLACEHOLDER_OPPONENT },
    }
  }

  if (status === 'waiting') {
    return { status: 'waiting', yourElo }
  }

  return { status: 'idle', yourElo }
}

export async function fetchPlayerElo(userId: string): Promise<PlayerEloRow | null> {
  if (!isSupabaseConfigured || !userId) return null

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('player_elo')
    .select('elo, games_played, wins, losses, draws')
    .eq('user_id', userId)
    .maybeSingle()

  if (error || !data) {
    return {
      elo: 1000,
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      draws: 0,
    }
  }

  const row = data as Record<string, unknown>
  return {
    elo: typeof row.elo === 'number' ? row.elo : 1000,
    gamesPlayed: Number(row.games_played) || 0,
    wins: Number(row.wins) || 0,
    losses: Number(row.losses) || 0,
    draws: Number(row.draws) || 0,
  }
}

export async function joinVsQueue(user: User): Promise<{ status: VsQueueStatus; error: string | null }> {
  if (!isSupabaseConfigured) {
    return { status: { status: 'idle', yourElo: 1000 }, error: 'Supabase is not configured.' }
  }

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('join_vs_queue', {
    p_display_name: getDisplayName(user),
    p_avatar_url: getAvatarUrl(user),
  })

  if (error) {
    return { status: { status: 'idle', yourElo: 1000 }, error: error.message }
  }

  return {
    status: parseQueueStatus((data ?? {}) as Record<string, unknown>),
    error: null,
  }
}

export async function leaveVsQueue(): Promise<string | null> {
  if (!isSupabaseConfigured) return null
  const supabase = getSupabase()
  const { error } = await supabase.rpc('leave_vs_queue')
  return error?.message ?? null
}

async function buildMatchedFromLobby(userId: string, lobbyCodeRaw: string): Promise<VsQueueMatched> {
  const lobbyCode = normalizeLobbyCode(lobbyCodeRaw)
  const [yourEloRow, members] = await Promise.all([
    fetchPlayerElo(userId),
    fetchLobbyMembers(lobbyCode),
  ])
  const me = members.find((m) => m.userId === userId)
  const opponentMember = members.find((m) => m.userId !== userId)
  let opponent: VsOpponentPreview = { ...PLACEHOLDER_OPPONENT }
  if (opponentMember) {
    const oppElo = await fetchPlayerElo(opponentMember.userId)
    opponent = {
      userId: opponentMember.userId,
      displayName: opponentMember.displayName,
      avatarUrl: opponentMember.avatarUrl,
      elo: oppElo?.elo ?? 1000,
    }
  }
  return {
    status: 'matched',
    yourElo: yourEloRow?.elo ?? 1000,
    lobbyCode,
    isHost: me?.isHost === true,
    opponent,
  }
}

/** Prefer reading vs_queue row (RLS) so the waiting player sees match without relying on RPC alone. */
export async function pollVsQueueStatus(userId: string): Promise<VsQueueStatus> {
  if (!isSupabaseConfigured || !userId) return { status: 'idle', yourElo: 1000 }

  const supabase = getSupabase()

  const { data: qRow } = await supabase
    .from('vs_queue')
    .select('matched_lobby_code')
    .eq('user_id', userId)
    .maybeSingle()

  if (qRow?.matched_lobby_code) {
    const lobbyCode = normalizeLobbyCode(qRow.matched_lobby_code)
    const room = await fetchLobbyRoom(lobbyCode)
    if (!isVsQueueMatchResumable(room)) {
      return clearStaleVsQueueMatch(userId)
    }

    const { data, error } = await supabase.rpc('get_vs_queue_status')
    if (!error && data) {
      const parsed = parseQueueStatus(data as Record<string, unknown>)
      if (parsed.status === 'matched') return parsed
      if (parsed.status === 'waiting' || parsed.status === 'idle') return parsed
    }
    return buildMatchedFromLobby(userId, lobbyCode)
  }

  if (qRow) {
    const eloRow = await fetchPlayerElo(userId)
    return { status: 'waiting', yourElo: eloRow?.elo ?? 1000 }
  }

  const { data, error } = await supabase.rpc('get_vs_queue_status')
  if (error || !data) {
    const eloRow = await fetchPlayerElo(userId)
    return { status: 'idle', yourElo: eloRow?.elo ?? 1000 }
  }

  return parseQueueStatus(data as Record<string, unknown>)
}

export function pollQueueStatus(
  userId: string,
  onUpdate: (status: VsQueueStatus) => void,
): () => void {
  let stopped = false

  const tick = () => {
    if (stopped) return
    void pollVsQueueStatus(userId).then(onUpdate)
  }

  tick()
  const id = window.setInterval(tick, VS_QUEUE_POLL_MS)

  return () => {
    stopped = true
    window.clearInterval(id)
  }
}

/** Fill opponent when poll returns matched before lobby_members are readable. */
export async function resolveMatchedQueueStatus(
  status: VsQueueMatched,
  currentUserId: string,
): Promise<VsQueueMatched> {
  if (status.opponent.userId) return status

  const members = await fetchLobbyMembers(status.lobbyCode)
  const opponentMember = members.find((m) => m.userId !== currentUserId)
  if (!opponentMember) return status

  const eloRow = await fetchPlayerElo(opponentMember.userId)
  return {
    ...status,
    opponent: {
      userId: opponentMember.userId,
      displayName: opponentMember.displayName,
      avatarUrl: opponentMember.avatarUrl,
      elo: eloRow?.elo ?? 1000,
    },
  }
}

export function subscribeVsQueue(
  userId: string,
  onUpdate: (status: VsQueueStatus) => void,
): () => void {
  if (!isSupabaseConfigured || !userId) return () => {}

  const supabase = getSupabase()
  const refresh = () => {
    void pollVsQueueStatus(userId).then(onUpdate)
  }

  const channel = supabase
    .channel(`vs-queue:${userId}`, { config: { broadcast: { self: false } } })
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'vs_queue',
        filter: `user_id=eq.${userId}`,
      },
      refresh,
    )
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'vs_queue',
        filter: `user_id=eq.${userId}`,
      },
      refresh,
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') refresh()
    })

  refresh()

  return () => {
    void supabase.removeChannel(channel)
  }
}

function parseApplyVsElo(data: Record<string, unknown>): ApplyVsEloResult | null {
  if (data.already_applied === true && !data.players) {
    return { players: {}, alreadyApplied: true }
  }

  const playersRaw = data.players
  if (!playersRaw || typeof playersRaw !== 'object') return null

  const players: Record<string, VsEloPlayerResult> = {}
  for (const [userId, value] of Object.entries(playersRaw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue
    const row = value as Record<string, unknown>
    players[userId] = {
      old: Number(row.old) || 0,
      new: Number(row.new) || 0,
      delta: Number(row.delta) || 0,
    }
  }

  return { players, alreadyApplied: data.already_applied === true }
}

export async function pauseVsMatch(lobbyCode: string): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured) return { error: 'Supabase is not configured.' }
  const supabase = getSupabase()
  const { error } = await supabase.rpc('pause_vs_match', {
    p_lobby_code: normalizeLobbyCode(lobbyCode),
  })
  return { error: error?.message ?? null }
}

export async function resumeVsMatch(lobbyCode: string): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured) return { error: 'Supabase is not configured.' }
  const supabase = getSupabase()
  const { error } = await supabase.rpc('resume_vs_match', {
    p_lobby_code: normalizeLobbyCode(lobbyCode),
  })
  return { error: error?.message ?? null }
}

export async function forfeitVsMatch(lobbyCode: string): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured) return { error: 'Supabase is not configured.' }
  const supabase = getSupabase()
  const { error } = await supabase.rpc('forfeit_vs_match', {
    p_lobby_code: normalizeLobbyCode(lobbyCode),
  })
  return { error: error?.message ?? null }
}

export async function applyVsElo(lobbyCode: string): Promise<{
  result: ApplyVsEloResult | null
  error: string | null
}> {
  if (!isSupabaseConfigured) {
    return { result: null, error: 'Supabase is not configured.' }
  }

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('apply_vs_elo', {
    p_lobby_code: normalizeLobbyCode(lobbyCode),
  })

  if (error) {
    return { result: null, error: error.message }
  }

  const parsed = parseApplyVsElo((data ?? {}) as Record<string, unknown>)
  return { result: parsed, error: parsed ? null : 'Unexpected ELO response.' }
}