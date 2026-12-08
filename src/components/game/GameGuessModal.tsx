import { useEffect, useState } from 'react'
import { isCartoConfigured } from '../../utils/carto'
import { GameGuessMap, type LatLngGuess } from './GameGuessMap'

type GameGuessModalProps = {
  open: boolean
  guess: LatLngGuess | null
  actual?: LatLngGuess | null
  onGuess: (guess: LatLngGuess) => void
  onClose: () => void
  onSubmit: () => void
  submitLabel?: string
  readOnly?: boolean
  distanceLabel?: string | null
  pointsLabel?: string | null
  locationLabel?: string | null
  onNextRound?: () => void
  nextRoundLabel?: string
}

export function GameGuessModal({
  open,
  guess,
  actual,
  onGuess,
  onClose,
  onSubmit,
  submitLabel = 'Submit guess',
  readOnly = false,
  distanceLabel = null,
  pointsLabel = null,
  locationLabel = null,
  onNextRound,
  nextRoundLabel = 'Next round',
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
            <p className="game-guess-modal__reveal-points">{pointsLabel ?? '0 points'}</p>
            {distanceLabel ? (
              <p className="game-guess-modal__reveal-distance">{distanceLabel}</p>
            ) : null}
            {locationLabel ? (
              <p className="game-guess-modal__reveal-place">{locationLabel}</p>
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
          {mapReady ? (
            <GameGuessMap
              guess={guess}
              actual={actual}
              onGuess={onGuess}
              interactive={!readOnly}
              layoutKey={readOnly ? 'reveal' : 'guess'}
            />
          ) : null}
        </div>

        <div
          className={
            readOnly
              ? 'game-guess-modal__actions game-guess-modal__actions--reveal'
              : 'game-guess-modal__actions'
          }
        >
          {readOnly && onNextRound ? (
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