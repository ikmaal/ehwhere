import { useEffect, useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Hash, X } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { isSupabaseConfigured } from '../lib/supabase'
import { joinOnlineLobby, lobbyRoomToNavigation } from '../utils/lobbyApi'
import {
  findLobbyByCode,
  formatLobbyCodeInput,
  isValidLobbyCode,
  normalizeLobbyCode,
  saveActiveLobby,
} from '../utils/lobby'

type JoinLobbyModalProps = {
  open: boolean
  initialCode?: string
  onClose: () => void
}

export function JoinLobbyModal({ open, initialCode = '', onClose }: JoinLobbyModalProps) {
  const navigate = useNavigate()
  const { ensureLobbySession } = useAuth()
  const titleId = useId()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const codeReady = isValidLobbyCode(code)

  useEffect(() => {
    if (!open) return
    setError(null)
    setBusy(false)
    setCode(initialCode ? formatLobbyCodeInput(initialCode) : '')
  }, [open, initialCode])

  if (!open) return null

  function handleCodeChange(next: string) {
    setError(null)
    setCode(formatLobbyCodeInput(next))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalized = normalizeLobbyCode(code)
    if (!isValidLobbyCode(normalized)) {
      setError('Enter a valid code like EHW4K9.')
      return
    }

    setBusy(true)
    setError(null)

    if (isSupabaseConfigured) {
      const { user, error: sessionError } = await ensureLobbySession()
      if (sessionError || !user) {
        setBusy(false)
        setError(sessionError ?? 'Could not join right now. Try again.')
        return
      }

      const { lobby, error: joinError } = await joinOnlineLobby(normalized, user)
      setBusy(false)
      if (joinError || !lobby) {
        setError(joinError ?? 'Lobby not found. Check the code and try again.')
        return
      }

      const navigationState = lobbyRoomToNavigation(lobby)
      saveActiveLobby(navigationState)
      onClose()
      navigate('/lobby', { state: navigationState })
      return
    }

    const localLobby = findLobbyByCode(normalized)
    setBusy(false)
    if (!localLobby) {
      setError('Lobby not found. Check the code and try again.')
      return
    }

    saveActiveLobby(localLobby)
    onClose()
    navigate('/lobby', { state: localLobby })
  }

  return (
    <div className="join-lobby-backdrop" role="presentation" onClick={onClose}>
      <div
        className="join-lobby-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="join-lobby-modal__close"
          onClick={onClose}
          aria-label="Close"
          disabled={busy}
        >
          <X size={20} strokeWidth={2} />
        </button>

        <h2 id={titleId} className="join-lobby-modal__title">
          Join Game
        </h2>
        <p className="join-lobby-modal__subtitle">Enter the lobby code your host shared</p>

        <form className="join-lobby-modal__form" onSubmit={handleSubmit}>
          <label className="join-lobby-code-field">
            <Hash className="join-lobby-code-field__icon" size={18} strokeWidth={2} />
            <input
              type="text"
              name="lobbyCode"
              value={code}
              onChange={(event) => handleCodeChange(event.target.value)}
              placeholder="EHWABC"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              inputMode="text"
              maxLength={6}
              disabled={busy}
              autoFocus
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'join-lobby-error' : undefined}
            />
          </label>

          {error ? (
            <p id="join-lobby-error" className="sign-in-banner sign-in-banner--error" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            className="lobby-create join-lobby-modal__submit"
            disabled={!codeReady || busy}
          >
            {busy ? 'Joining…' : 'Join Lobby'}
          </button>
        </form>
      </div>
    </div>
  )
}