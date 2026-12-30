import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  MapPin,
  Layers,
  Clock,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  Check,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { isSupabaseConfigured } from '../lib/supabase'
import { createOnlineLobby, lobbyRoomToNavigation } from '../utils/lobbyApi'
import { generateLobbyCode, saveActiveLobby } from '../utils/lobby'
import { GAME_MODE_HINTS, GAME_MODES, type GameMode } from '../utils/gameModes'

const lobbyArtUrl = `${import.meta.env.BASE_URL}create_lobby.jpg`
const brandIconUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`
const ROUND_OPTIONS = [1, 2, 3, 4, 5] as const
const TIME_OPTIONS = [1, 2, 3, 4, 5] as const

type PickerKind = 'mode'

export function CreateLobbyPage() {
  const navigate = useNavigate()
  const { ensureLobbySession } = useAuth()
  const [gameMode, setGameMode] = useState<GameMode>('Classic')
  const [rounds, setRounds] = useState<number>(5)
  const [timeMinutes, setTimeMinutes] = useState<number>(1)
  const [picker, setPicker] = useState<PickerKind | null>(null)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const closePicker = () => setPicker(null)

  const roundIndex = ROUND_OPTIONS.indexOf(rounds as (typeof ROUND_OPTIONS)[number])
  const safeRoundIndex = roundIndex === -1 ? 0 : roundIndex
  const canDecreaseRounds = safeRoundIndex > 0
  const canIncreaseRounds = safeRoundIndex < ROUND_OPTIONS.length - 1

  function changeRounds(delta: number) {
    const nextIndex = Math.min(
      ROUND_OPTIONS.length - 1,
      Math.max(0, safeRoundIndex + delta),
    )
    setRounds(ROUND_OPTIONS[nextIndex]!)
  }

  const timeIndex = TIME_OPTIONS.indexOf(timeMinutes as (typeof TIME_OPTIONS)[number])
  const safeTimeIndex = timeIndex === -1 ? 0 : timeIndex
  const canDecreaseTime = safeTimeIndex > 0
  const canIncreaseTime = safeTimeIndex < TIME_OPTIONS.length - 1

  function changeTime(delta: number) {
    const nextIndex = Math.min(
      TIME_OPTIONS.length - 1,
      Math.max(0, safeTimeIndex + delta),
    )
    setTimeMinutes(TIME_OPTIONS[nextIndex]!)
  }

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
    <main className="screen screen--create-lobby screen--solo screen--with-nav">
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

      <div className="create-lobby-hero-wrap">
        <img
          className="create-lobby-illustration solo-hero"
          src={lobbyArtUrl}
          alt=""
          aria-hidden
          decoding="async"
        />
      </div>

      <div className="lobby-sheet">
        <ul className="lobby-options">
          <li>
            <button
              type="button"
              className="lobby-option"
              onClick={() => setPicker('mode')}
              aria-haspopup="dialog"
              aria-expanded={picker === 'mode'}
            >
              <span className="lobby-option__icon" aria-hidden>
                <MapPin size={18} strokeWidth={2} />
              </span>
              <span className="lobby-option__label">Game Mode</span>
              <span className="lobby-option__value">{gameMode}</span>
              <ChevronRight className="lobby-option__chevron" size={18} strokeWidth={2} />
            </button>
          </li>

          <li>
            <div className="lobby-option lobby-option--stepper">
              <span className="lobby-option__icon" aria-hidden>
                <Layers size={18} strokeWidth={2} />
              </span>
              <span className="lobby-option__label">Rounds</span>
              <div className="lobby-option__stepper">
                <button
                  type="button"
                  className="lobby-option__step-btn"
                  aria-label="Fewer rounds"
                  disabled={!canDecreaseRounds}
                  onClick={() => changeRounds(-1)}
                >
                  <ChevronLeft size={18} strokeWidth={2.25} />
                </button>
                <span className="lobby-option__value lobby-option__value--stepper">
                  {rounds}
                </span>
                <button
                  type="button"
                  className="lobby-option__step-btn"
                  aria-label="More rounds"
                  disabled={!canIncreaseRounds}
                  onClick={() => changeRounds(1)}
                >
                  <ChevronRight size={18} strokeWidth={2.25} />
                </button>
              </div>
            </div>
          </li>

          <li>
            <div className="lobby-option lobby-option--stepper">
              <span className="lobby-option__icon" aria-hidden>
                <Clock size={18} strokeWidth={2} />
              </span>
              <span className="lobby-option__label">Time</span>
              <div className="lobby-option__stepper">
                <button
                  type="button"
                  className="lobby-option__step-btn"
                  aria-label="Less time per round"
                  disabled={!canDecreaseTime}
                  onClick={() => changeTime(-1)}
                >
                  <ChevronLeft size={18} strokeWidth={2.25} />
                </button>
                <span className="lobby-option__value lobby-option__value--stepper">
                  {timeMinutes}
                </span>
                <button
                  type="button"
                  className="lobby-option__step-btn"
                  aria-label="More time per round"
                  disabled={!canIncreaseTime}
                  onClick={() => changeTime(1)}
                >
                  <ChevronRight size={18} strokeWidth={2.25} />
                </button>
              </div>
            </div>
          </li>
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
              Game Mode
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
            </ul>
          </div>
        </div>
      ) : null}
    </main>
  )
}