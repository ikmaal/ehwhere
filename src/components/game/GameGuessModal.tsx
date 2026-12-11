import { useEffect, useState } from 'react'
import { isCartoConfigured } from '../../utils/carto'
import { GameFinalCountdown } from './GameFinalCountdown'
import { GameGuessMap, type LatLngGuess, type MapPlayerPin } from './GameGuessMap'
import { RoundScoreDisplay } from './RoundScoreDisplay'

export type PlayerRevealRow = {
  userId: string
  displayName: string
  points: number
  distanceLabel: string
  color: string
  isYou: boolean
}

type GameGuessModalProps = {
  open: boolean
  countdownSeconds?: number | null
  guess: LatLngGuess | null
  actual?: LatLngGuess | null
  onGuess: (guess: LatLngGuess) => void
  onClose: () => void
  onSubmit: () => void
  submitLabel?: string
  readOnly?: boolean
  distanceLabel?: string | null
  pointsLabel?: string | null
  roundBasePoints?: number | null
  roundSpeedBonus?: number | null
  roundComment?: string | null
  pointsSuffix?: string | null
  locationLabel?: string | null
  onNextRound?: () => void
  nextRoundLabel?: string
  playerPins?: MapPlayerPin[]
  guessAvatarUrl?: string | null
  guessPinColor?: string
  playerResults?: PlayerRevealRow[]
  waitingForHost?: boolean
  hostWaitingForPlayers?: boolean
  hostWaitingLabel?: string
  waitingForOthers?: boolean
  waitingForOthersLabel?: string
  mapViewPersistenceKey?: string
}

export function GameGuessModal({
  open,
  countdownSeconds = null,
  guess,
  actual,
  onGuess,
  onClose,
  onSubmit,
  submitLabel = 'Submit guess',
  readOnly = false,
  distanceLabel = null,
  pointsLabel = null,
  roundBasePoints = null,
  roundSpeedBonus = null,
  roundComment = null,
  pointsSuffix = null,
  locationLabel = null,
  onNextRound,
  nextRoundLabel = 'Next round',
  playerPins = [],
  guessAvatarUrl = null,
  guessPinColor = '#dc2626',
  playerResults = [],
  waitingForHost = false,
  hostWaitingForPlayers = false,
  hostWaitingLabel = 'Waiting for all players to finish this round…',
  waitingForOthers = false,
  waitingForOthersLabel = 'Waiting for everyone to finish this round…',
  mapViewPersistenceKey,
}: GameGuessModalProps) {
  const [mapReady, setMapReady] = useState(false)

  useEffect(() => {
    if (!open) {
      setMapReady(false)
      return
    }
    const timer = window.setTimeout(() => setMapReady(true), 50)
    return () => window.clearTimeout(timer)
  }, [open])

  if (!open) return null

  return (
    <div
      className="game-guess-backdrop"
      role="presentation"
      onClick={readOnly ? undefined : onClose}
    >
      <div
        className="game-guess-modal"
        role="dialog"
        aria-modal="true"
        aria-label={readOnly ? 'Round result on map' : 'Place your guess on the map'}
        onClick={(event) => event.stopPropagation()}
      >
        {!readOnly ? (
          <h2 className="game-guess-modal__title">Where in Singapore?</h2>
        ) : null}
        {readOnly ? (
          <div className="game-guess-modal__reveal-stats">
            {roundBasePoints != null ? (
              <RoundScoreDisplay
                basePoints={roundBasePoints}
                speedBonus={roundSpeedBonus ?? 0}
                suffix={pointsSuffix ?? undefined}
                variant="modal"
              />
            ) : (
              <p className="game-guess-modal__reveal-points">{pointsLabel ?? '0 points'}</p>
            )}
            {roundComment ? (
              <p className="game-round-comment game-round-comment--modal">{roundComment}</p>
            ) : null}
            {distanceLabel ? (
              <p className="game-guess-modal__reveal-distance">{distanceLabel}</p>
            ) : null}
            {locationLabel ? (
              <p className="game-guess-modal__reveal-place">{locationLabel}</p>
            ) : null}
            {playerResults.length > 0 ? (
              <ul className="game-guess-modal__players">
                {playerResults.map((row) => (
                  <li key={row.userId} className="game-guess-modal__player-row">
                    <span
                      className="game-guess-modal__player-swatch"
                      style={{ backgroundColor: row.color }}
                      aria-hidden
                    />
                    <span className="game-guess-modal__player-name">
                      {row.displayName}
                      {row.isYou ? ' (you)' : ''}
                    </span>
                    <span className="game-guess-modal__player-score">
                      {row.points.toLocaleString()} pts · {row.distanceLabel}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <p className="game-guess-modal__hint">Tap the map to drop your pin</p>
        )}
        {!readOnly && !isCartoConfigured() ? (
          <p className="game-guess-modal__warn">
            Add <code>VITE_CARTO_API_KEY</code> to <code>.env.local</code> (from{' '}
            <a href="https://carto.com/basemaps/apikey/" target="_blank" rel="noreferrer">
              CARTO basemaps
            </a>
            ), save the file, then restart <code>npm run dev</code>.
          </p>
        ) : null}

        <div className="game-guess-modal__map">
          {countdownSeconds != null && !readOnly ? (
            <GameFinalCountdown seconds={countdownSeconds} placement="map-top" />
          ) : null}
          {mapReady ? (
            <GameGuessMap
              guess={playerPins.length > 0 ? null : guess}
              guessAvatarUrl={guessAvatarUrl}
              guessPinColor={guessPinColor}
              playerPins={readOnly ? playerPins : []}
              actual={actual}
              onGuess={onGuess}
              interactive={!readOnly}
              layoutKey={readOnly ? 'reveal' : 'guess'}
              viewPersistenceKey={readOnly ? undefined : mapViewPersistenceKey}
            />
          ) : null}
          {readOnly && actual ? (
            <p className="game-guess-modal__map-legend">
              <span className="game-guess-modal__map-legend-dot" aria-hidden />
              Actual location
            </p>
          ) : null}
        </div>

        <div
          className={
            readOnly
              ? 'game-guess-modal__actions game-guess-modal__actions--reveal'
              : 'game-guess-modal__actions'
          }
        >
          {readOnly && waitingForOthers ? (
            <p className="game-guess-modal__waiting-host">{waitingForOthersLabel}</p>
          ) : null}
          {readOnly && waitingForHost ? (
            <p className="game-guess-modal__waiting-host">Waiting for the host to continue…</p>
          ) : null}
          {readOnly && hostWaitingForPlayers ? (
            <p className="game-guess-modal__waiting-host">{hostWaitingLabel}</p>
          ) : null}
          {readOnly && onNextRound && !waitingForHost && !hostWaitingForPlayers ? (
            <button type="button" className="game-guess-modal__submit" onClick={onNextRound}>
              {nextRoundLabel}
            </button>
          ) : null}
          {!readOnly ? (
            <>
              <button type="button" className="game-guess-modal__cancel" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="game-guess-modal__submit"
                disabled={!guess}
                onClick={onSubmit}
              >
                {submitLabel}
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}