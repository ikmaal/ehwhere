type ResumeGameModalProps = {
  open: boolean
  lobbyCode: string
  onRejoin: () => void
  onDismiss: () => void
  busy?: boolean
}

export function ResumeGameModal({
  open,
  lobbyCode,
  onRejoin,
  onDismiss,
  busy = false,
}: ResumeGameModalProps) {
  if (!open) return null

  return (
    <div
      className="resume-game-backdrop"
      role="presentation"
      onClick={busy ? undefined : onDismiss}
    >
      <div
        className="resume-game-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="resume-game-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="resume-game-title" className="resume-game-modal__title">
          Game in progress
        </h2>
        <p className="resume-game-modal__text">
          Your friends are still playing in lobby <strong>{lobbyCode}</strong>. Rejoin now?
        </p>
        <div className="resume-game-modal__actions">
          <button
            type="button"
            className="resume-game-modal__secondary"
            disabled={busy}
            onClick={onDismiss}
          >
            Not now
          </button>
          <button type="button" className="resume-game-modal__primary" disabled={busy} onClick={onRejoin}>
            {busy ? 'Loading…' : 'Rejoin game'}
          </button>
        </div>
      </div>
    </div>
  )
}