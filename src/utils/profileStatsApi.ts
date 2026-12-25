import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { fetchGameLeaderboard } from './gameApi'
import { MAX_POINTS_PER_ROUND } from './geo'

export type SoloProfileStats = {
  gamesPlayed: number
  bestScore: number
  /** Highest points earned in any single solo round (max 5,000). */
  bestRoundScore: number
  /** Rounds with a perfect 5,000-point guess (within 10 m). */
  fiveKRounds: number
}

export type MultiplayerProfileStats = {
  gamesPlayed: number
  wins: number
  fiveKRounds: number
}

export type LobbyFiveKRoundCounts = {
  multiplayer: number
  ranked: number
}

const EMPTY_SOLO: SoloProfileStats = {
  gamesPlayed: 0,
  bestScore: 0,
  bestRoundScore: 0,
  fiveKRounds: 0,
}

function parseNonNegativeInt(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n < 0) return 0
  return Math.floor(n)
}
const EMPTY_MULTI: MultiplayerProfileStats = { gamesPlayed: 0, wins: 0, fiveKRounds: 0 }

export function formatWinRate(wins: number, gamesPlayed: number): string {
  if (gamesPlayed <= 0) return '0%'
  const pct = (wins / gamesPlayed) * 100
  const rounded = Math.round(pct * 10) / 10
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`
}

function normalizeSoloLeaderboardRow(
  row: Record<string, unknown> | null | undefined,
): SoloProfileStats {
  if (!row) return { ...EMPTY_SOLO }

  const bestScore = parseNonNegativeInt(row.best_score)
  let gamesPlayed = parseNonNegativeInt(row.games_played)
  // Before games_played existed, a leaderboard row still meant a finished solo run.
  if (gamesPlayed === 0 && bestScore > 0) {
    gamesPlayed = 1
  }

  return {
    gamesPlayed,
    bestScore,
    bestRoundScore: parseNonNegativeInt(row.best_round_score),
    fiveKRounds: parseNonNegativeInt(row.five_k_rounds),
  }
}

export async function fetchSoloProfileStats(userId: string): Promise<SoloProfileStats> {
  if (!isSupabaseConfigured || !userId) return { ...EMPTY_SOLO }

  const supabase = getSupabase()
  const full = await supabase
    .from('solo_leaderboard')
    .select('games_played, best_score, best_round_score, five_k_rounds')
    .eq('user_id', userId)
    .maybeSingle()

  if (!full.error && full.data) {
    return normalizeSoloLeaderboardRow(full.data as Record<string, unknown>)
  }

  const legacy = await supabase
    .from('solo_leaderboard')
    .select('games_played, best_score')
    .eq('user_id', userId)
    .maybeSingle()

  if (!legacy.error && legacy.data) {
    return normalizeSoloLeaderboardRow({
      ...(legacy.data as Record<string, unknown>),
      best_round_score: 0,
      five_k_rounds: 0,
    })
  }

  const minimal = await supabase
    .from('solo_leaderboard')
    .select('best_score')
    .eq('user_id', userId)
    .maybeSingle()

  if (!minimal.error && minimal.data) {
    return normalizeSoloLeaderboardRow({
      ...(minimal.data as Record<string, unknown>),
      games_played: 0,
      best_round_score: 0,
      five_k_rounds: 0,
    })
  }

  return { ...EMPTY_SOLO }
}

const EMPTY_LOBBY_FIVE_K: LobbyFiveKRoundCounts = { multiplayer: 0, ranked: 0 }

/** Perfect rounds in multiplayer (custom) and ranked (vs) lobbies. */
export async function fetchLobbyFiveKRoundCounts(
  userId: string,
): Promise<LobbyFiveKRoundCounts> {
  if (!isSupabaseConfigured || !userId) return { ...EMPTY_LOBBY_FIVE_K }

  const supabase = getSupabase()
  const { data: guesses, error } = await supabase
    .from('lobby_round_guesses')
    .select('lobby_code')
    .eq('user_id', userId)
    .gte('points', MAX_POINTS_PER_ROUND)

  if (error || !guesses?.length) return { ...EMPTY_LOBBY_FIVE_K }

  const codes = [
    ...new Set(
      guesses
        .map((row) => (typeof row.lobby_code === 'string' ? row.lobby_code : ''))
        .filter(Boolean),
    ),
  ]
  if (codes.length === 0) return { ...EMPTY_LOBBY_FIVE_K }

  const { data: lobbies, error: lobbyError } = await supabase
    .from('lobbies')
    .select('code, match_kind')
    .in('code', codes)

  if (lobbyError || !lobbies) return { ...EMPTY_LOBBY_FIVE_K }

  const kindByCode = new Map<string, string>()
  for (const row of lobbies) {
    if (typeof row.code === 'string') {
      kindByCode.set(row.code, typeof row.match_kind === 'string' ? row.match_kind : 'custom')
    }
  }

  let multiplayer = 0
  let ranked = 0
  for (const row of guesses) {
    const code = typeof row.lobby_code === 'string' ? row.lobby_code : ''
    if (!code) continue
    const kind = kindByCode.get(code) ?? 'custom'
    if (kind === 'vs') ranked += 1
    else multiplayer += 1
  }

  return { multiplayer, ranked }
}

async function listFinishedLobbyCodesForUser(userId: string): Promise<string[]> {
  const supabase = getSupabase()
  const { data: guesses, error } = await supabase
    .from('lobby_round_guesses')
    .select('lobby_code')
    .eq('user_id', userId)

  if (error || !guesses?.length) return []

  const lobbyCodes = [
    ...new Set(
      guesses
        .map((row) => (typeof row.lobby_code === 'string' ? row.lobby_code : ''))
        .filter(Boolean),
    ),
  ]
  if (lobbyCodes.length === 0) return []

  const { data: lobbies, error: lobbyError } = await supabase
    .from('lobbies')
    .select('code')
    .in('code', lobbyCodes)
    .eq('game_phase', 'finished')

  if (lobbyError || !lobbies) return []
  return lobbies
    .map((row) => (typeof row.code === 'string' ? row.code : ''))
    .filter(Boolean)
}

async function countFinishedMultiplayerGames(userId: string): Promise<number> {
  const codes = await listFinishedLobbyCodesForUser(userId)
  return codes.length
}

/** Wins from finished lobbies when game_history rows were not saved. */
async function countFinishedMultiplayerWins(userId: string): Promise<number> {
  const codes = await listFinishedLobbyCodesForUser(userId)
  if (codes.length === 0) return 0

  let wins = 0
  for (const code of codes) {
    const board = await fetchGameLeaderboard(code)
    if (board.length > 0 && board[0].userId === userId) {
      wins += 1
    }
  }
  return wins
}

export async function fetchMultiplayerProfileStats(
  userId: string,
): Promise<MultiplayerProfileStats> {
  if (!isSupabaseConfigured || !userId) return { ...EMPTY_MULTI }

  const supabase = getSupabase()
  const [gamesResult, winsResult] = await Promise.all([
    supabase
      .from('game_history_players')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabase
      .from('game_history_players')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('rank', 1),
  ])

  let gamesPlayed = gamesResult.error ? 0 : (gamesResult.count ?? 0)
  if (gamesPlayed === 0) {
    gamesPlayed = await countFinishedMultiplayerGames(userId)
  }

  let wins = winsResult.error ? 0 : (winsResult.count ?? 0)
  if (wins === 0 && gamesPlayed > 0) {
    wins = await countFinishedMultiplayerWins(userId)
  }

  return { gamesPlayed, wins, fiveKRounds: 0 }
}

/** Solo + multiplayer finished games (same sources as profile stats). */
export function totalGamesPlayed(stats: {
  solo: SoloProfileStats
  multi: MultiplayerProfileStats
}): number {
  return stats.solo.gamesPlayed + stats.multi.gamesPlayed
}

/** True if the player has at least one finished solo or multiplayer game. */
export function hasPlayedFirstGame(stats: {
  solo: SoloProfileStats
  multi: MultiplayerProfileStats
}): boolean {
  if (stats.solo.gamesPlayed >= 1) return true
  if (stats.multi.gamesPlayed >= 1) return true
  if (stats.multi.wins >= 1) return true
  return false
}