type GameFinalCountdownProps = {
  seconds: number
  placement?: 'center' | 'map-top'
}

export function GameFinalCountdown({ seconds, placement = 'center' }: GameFinalCountdownProps) {
  return (
    <div
      className={`game-final-countdown game-final-countdown--${placement}`}
      key={seconds}
      role="status"
      aria-live="assertive"
      aria-atomic="true"
    >
      <span className="game-final-countdown__bubble">
        <span className="game-final-countdown__number">{seconds}</span>
        <span className="game-final-countdown__label">sec left</span>
      </span>
    </div>
  )
}