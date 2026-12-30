type ResumeGameModalProps = {
  open: boolean
  lobbyCode: string
  onRejoin: () => void
  onDismiss: () => void
  busy?: boolean
  /** Ranked (VS) match — forfeit or rejoin; no dismiss-on-backdrop. */
  variant?: 'friends' | 'ranked'
  onForfeit?: () => void
  errorMessage?: string | null
}

export function ResumeGameModal({
  open,
  lobbyCode,
  onRejoin,
  onDismiss,
  busy = false,
  variant = 'friends',
  onForfeit,
  errorMessage,
}: ResumeGameModalProps) {
  if (!open) return null

  const ranked = variant === 'ranked'

  return (
    <div
      className="resume-game-backdrop"
      role="presentation"
      onClick={busy || ranked ? undefined : onDismiss}
    >
      <div
        className={`resume-game-modal${ranked ? ' vs-pause-modal' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="resume-game-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="resume-game-title" className="resume-game-modal__title">
          {ranked ? 'Ranked match waiting' : 'Game in progress'}
        </h2>
        <p className="resume-game-modal__text">
          {ranked ? (
            <>
              You left a <strong>ranked match</strong> in lobby{' '}
              <strong>{lobbyCode}</strong>. Your opponent is paused until you return.
              Rejoin to continue, or forfeit and take an ELO loss.
            </>
          ) : (
            <>
              Your friends are still playing in lobby <strong>{lobbyCode}</strong>. Rejoin
              now?
            </>
          )}
        </p>
        {errorMessage ? (
          <p className="resume-game-modal__error" role="alert">
            {errorMessage}
          </p>
        ) : null}
        <div className="resume-game-modal__actions">
          {ranked ? (
            <button
              type="button"
              className="resume-game-modal__secondary"
              disabled={busy}
              onClick={() => onForfeit?.()}
            >
              Forfeit
            </button>
          ) : (
            <button
              type="button"
              className="resume-game-modal__secondary"
              disabled={busy}
              onClick={onDismiss}
            >
              Not now
            </button>
          )}
          <button
            type="button"
            className="resume-game-modal__primary"
            disabled={busy}
            onClick={onRejoin}
          >
            {busy ? 'Please wait…' : ranked ? 'Rejoin match' : 'Rejoin game'}
          </button>
        </div>
      </div>
    </div>
  )
}