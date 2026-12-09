import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  MapPin,
  Layers,
  Clock,
  ChevronRight,
  UserPlus,
  Check,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { isSupabaseConfigured } from '../lib/supabase'
import { createOnlineLobby, lobbyRoomToNavigation } from '../utils/lobbyApi'
import {
  formatRoundsLabel,
  formatTimeLabel,
  generateLobbyCode,
  saveActiveLobby,
} from '../utils/lobby'
import { GAME_MODE_HINTS, GAME_MODES, type GameMode } from '../utils/gameModes'

const lobbyArtUrl = `${import.meta.env.BASE_URL}create_lobby.jpg`
const brandIconUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`
const ROUND_OPTIONS = [1, 2, 3, 4, 5] as const
const TIME_OPTIONS = [1, 2, 3, 4, 5] as const

type PickerKind = 'mode' | 'rounds' | 'time'

const PICKER_TITLES: Record<PickerKind, string> = {
  mode: 'Game Mode',
  rounds: 'Rounds',
  time: 'Time',
}

export function CreateLobbyPage() {
  const navigate = useNavigate()
  const { ensureLobbySession } = useAuth()
  const [gameMode, setGameMode] = useState<GameMode>('Classic')
  const [rounds, setRounds] = useState<number>(5)
  const [timeMinutes, setTimeMinutes] = useState<number>(1)
  const [picker, setPicker] = useState<PickerKind | null>(null)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const rows = [
    {
      id: 'mode' as const,
      label: 'Game Mode',
      value: gameMode,
      icon: MapPin,
    },
    {
      id: 'rounds' as const,
      label: 'Rounds',
      value: formatRoundsLabel(rounds),
      icon: Layers,
    },
    {
      id: 'time' as const,
      label: 'Time',
      value: formatTimeLabel(timeMinutes),
      icon: Clock,
    },
  ]

  const closePicker = () => setPicker(null)

  async function handleCreateLobby() {
    const settings = { gameMode, rounds, timeMinutes }
    setCreateError(null)
    setCreating(true)

    if (isSupabaseConfigured) {
      const { user, error: sessionError } = await ensureLobbySession()
      if (sessionError || !user) {
        setCreating(false)
        setCreateError(sessionError ?? 'Could not create a lobby. Try again.')
        return
      }

      const { lobby, error } = await createOnlineLobby(settings, user)
      setCreating(false)
      if (error || !lobby) {
        setCreateError(error ?? 'Could not create lobby.')
        return
      }

      const navigationState = lobbyRoomToNavigation(lobby)
      saveActiveLobby(navigationState)
      navigate('/lobby', { state: navigationState })
      return
    }

    const lobby = {
      code: generateLobbyCode(),
      ...settings,
    }
    saveActiveLobby(lobby)
    setCreating(false)
    navigate('/lobby', { state: lobby })
  }

  return (
    <main className="screen screen--create-lobby screen--with-nav">
      <header className="create-lobby-header">
        <button
          type="button"
          className="create-lobby-back"
          onClick={() => navigate('/home')}
          aria-label="Back"
        >
          <ArrowLeft size={20} strokeWidth={2} />
        </button>

        <img
          className="create-lobby-brand"
          src={brandIconUrl}
          alt="Eh Where?"
          decoding="async"
        />

        <h1 className="create-lobby-title">Create Lobby</h1>
        <p className="create-lobby-subtitle">Play with up to 5 players</p>
      </header>

      <img
        className="create-lobby-illustration"
        src={lobbyArtUrl}
        alt=""
        aria-hidden
        decoding="async"
      />

      <div className="lobby-sheet">
        <ul className="lobby-options">
          {rows.map(({ id, label, value, icon: Icon }) => (
            <li key={id}>
              <button
                type="button"
                className="lobby-option"
                onClick={() => setPicker(id)}
                aria-haspopup="dialog"
                aria-expanded={picker === id}
              >
                <span className="lobby-option__icon" aria-hidden>
                  <Icon size={18} strokeWidth={2} />
                </span>
                <span className="lobby-option__label">{label}</span>
                <span className="lobby-option__value">{value}</span>
                <ChevronRight
                  className="lobby-option__chevron"
                  size={18}
                  strokeWidth={2}
                />
              </button>
            </li>
          ))}
        </ul>

        {createError ? (
          <p className="sign-in-banner sign-in-banner--error">{createError}</p>
        ) : null}

        <button
          type="button"
          className="lobby-create"
          disabled={creating}
          onClick={() => void handleCreateLobby()}
        >
          <UserPlus size={20} strokeWidth={2} />
          {creating ? 'Creating…' : 'Create Lobby'}
        </button>
      </div>

      {picker !== null ? (
        <div
          className="lobby-picker-backdrop"
          role="presentation"
          onClick={closePicker}
        >
          <div
            className="lobby-picker"
            role="dialog"
            aria-modal="true"
            aria-labelledby="lobby-picker-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="lobby-picker-title" className="lobby-picker__title">
              {PICKER_TITLES[picker]}
            </h2>

            <ul className="lobby-picker__list">
              {picker === 'mode' &&
                GAME_MODES.map((mode) => {
                  const selected = gameMode === mode
                  return (
                    <li key={mode}>
                      <button
                        type="button"
                        className={`lobby-picker__item${selected ? ' lobby-picker__item--selected' : ''}`}
                        onClick={() => {
                          setGameMode(mode)
                          closePicker()
                        }}
                      >
                        <span className="lobby-picker__item-text">
                          <span>{mode}</span>
                          <span className="lobby-picker__item-hint">{GAME_MODE_HINTS[mode]}</span>
                        </span>
                        {selected ? <Check size={18} strokeWidth={2.5} /> : null}
                      </button>
                    </li>
                  )
                })}

              {picker === 'rounds' &&
                ROUND_OPTIONS.map((count) => {
                  const selected = rounds === count
                  return (
                    <li key={count}>
                      <button
                        type="button"
                        className={`lobby-picker__item${selected ? ' lobby-picker__item--selected' : ''}`}
                        onClick={() => {
                          setRounds(count)
                          closePicker()
                        }}
                      >
                        <span>{formatRoundsLabel(count)}</span>
                        {selected ? <Check size={18} strokeWidth={2.5} /> : null}
                      </button>
                    </li>
                  )
                })}

              {picker === 'time' &&
                TIME_OPTIONS.map((minutes) => {
                  const selected = timeMinutes === minutes
                  return (
                    <li key={minutes}>
                      <button
                        type="button"
                        className={`lobby-picker__item${selected ? ' lobby-picker__item--selected' : ''}`}
                        onClick={() => {
                          setTimeMinutes(minutes)
                          closePicker()
                        }}
                      >
                        <span>{formatTimeLabel(minutes)}</span>
                        {selected ? <Check size={18} strokeWidth={2.5} /> : null}
                      </button>
                    </li>
                  )
                })}
            </ul>
          </div>
        </div>
      ) : null}
    </main>
  )
}