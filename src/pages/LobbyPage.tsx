import { useMemo, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Copy,
  Plus,
  Settings,
  MapPin,
  Layers,
  Clock,
  ChevronRight,
  Play,
} from 'lucide-react'
import {
  formatTimePerRound,
  loadActiveLobby,
  saveActiveLobby,
  type LobbyNavigationState,
} from '../utils/lobby'
import { useAuth } from '../contexts/AuthContext'
import { getAvatarUrl, getDisplayName } from '../utils/auth'
import { lobbyToGameState, saveActiveGame } from '../utils/game'

const brandIconUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`
const defaultAvatarUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`
const MAX_PLAYERS = 5

function useLobbyState(): LobbyNavigationState | null {
  const location = useLocation()

  return useMemo(() => {
    const fromNav = location.state as LobbyNavigationState | null | undefined
    if (fromNav?.code) {
      saveActiveLobby(fromNav)
      return fromNav
    }
    return loadActiveLobby()
  }, [location.state])
}

export function LobbyPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const lobby = useLobbyState()
  const [copied, setCopied] = useState(false)

  if (!lobby?.code) {
    return <Navigate to="/" replace state={{ joinLobby: true }} />
  }

  const { code, gameMode, rounds, timeMinutes } = lobby
  const hostName = user ? getDisplayName(user) : 'You'
  const hostAvatarUrl = user ? (getAvatarUrl(user) ?? defaultAvatarUrl) : null
  const players = [{ name: hostName, host: true as const, avatarUrl: hostAvatarUrl }]
  const playerCount = players.length
  const emptySlots = MAX_PLAYERS - playerCount

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <main className="screen screen--lobby screen--with-nav">
      <header className="lobby-room-header">
        <button
          type="button"
          className="lobby-room-icon-btn"
          onClick={() => navigate('/')}
          aria-label="Back"
        >
          <ArrowLeft size={20} strokeWidth={2} />
        </button>

        <img
          className="lobby-room-brand"
          src={brandIconUrl}
          alt="Eh Where?"
          decoding="async"
        />

        <button
          type="button"
          className="lobby-room-icon-btn"
          onClick={() => void copyCode()}
          aria-label="Copy lobby code"
        >
          <Copy size={18} strokeWidth={2} />
        </button>
      </header>

      <div className="lobby-room-body">
        <h1 className="lobby-room-title">Lobby</h1>
        <p className="lobby-room-subtitle">Share the lobby code with your friends</p>

        <div className="lobby-code-wrap">
          <button
            type="button"
            className="lobby-code-card"
            onClick={() => void copyCode()}
          >
            <span className="lobby-code-text">{code}</span>
            <Copy size={18} strokeWidth={2} aria-hidden />
          </button>
          <span className="lobby-code-hint" aria-live="polite">
            {copied ? 'Copied!' : ''}
          </span>
        </div>

        <p className="lobby-players-count">
          Players <strong>{playerCount}</strong> / {MAX_PLAYERS}
        </p>

        <ul className="lobby-players">
          {players.map((player) => (
            <li key={player.name} className="lobby-player">
              {player.avatarUrl ? (
                <img
                  className="lobby-player__avatar lobby-player__avatar--photo"
                  src={player.avatarUrl}
                  alt=""
                  decoding="async"
                />
              ) : (
                <span className="lobby-player__avatar lobby-player__avatar--initial">{
                  player.name.charAt(0)
                }</span>
              )}
              {player.host ? (
                <span className="lobby-player__badge">Host</span>
              ) : null}
              <span className="lobby-player__name">{player.name}</span>
            </li>
          ))}
          {Array.from({ length: emptySlots }, (_, index) => (
            <li key={`invite-${index}`} className="lobby-player">
              <button type="button" className="lobby-player__invite" aria-label="Invite player">
                <Plus size={22} strokeWidth={2} />
              </button>
              <span className="lobby-player__name lobby-player__name--muted">Invite</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="lobby-room-footer">
        <section className="lobby-settings-card" aria-label="Lobby settings">
          <div className="lobby-settings-card__head">
            <Settings size={18} strokeWidth={2} />
            <span>Lobby Settings</span>
          </div>

          <div className="lobby-settings-row">
            <MapPin size={18} strokeWidth={2} aria-hidden />
            <span className="lobby-settings-row__label">Game Mode</span>
            <span className="lobby-settings-row__value">
              {gameMode}
              <ChevronRight size={16} strokeWidth={2} />
            </span>
          </div>
          <div className="lobby-settings-row">
            <Layers size={18} strokeWidth={2} aria-hidden />
            <span className="lobby-settings-row__label">Rounds</span>
            <span className="lobby-settings-row__value">
              {rounds}
              <ChevronRight size={16} strokeWidth={2} />
            </span>
          </div>
          <div className="lobby-settings-row lobby-settings-row--last">
            <Clock size={18} strokeWidth={2} aria-hidden />
            <span className="lobby-settings-row__label">Time per Round</span>
            <span className="lobby-settings-row__value">
              {formatTimePerRound(timeMinutes)}
              <ChevronRight size={16} strokeWidth={2} />
            </span>
          </div>
        </section>

        <button
          type="button"
          className="lobby-start"
          onClick={() => {
            const gameState = lobbyToGameState(lobby)
            saveActiveGame(gameState)
            navigate('/game', { state: gameState })
          }}
        >
          <Play size={18} strokeWidth={2} />
          Start Game
        </button>
      </div>
    </main>
  )
}