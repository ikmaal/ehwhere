import { useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import { UtensilsCrossed, X } from 'lucide-react'
import { ACHIEVEMENTS } from '../data/achievements'
import { SEASON_1_PERIOD_LABEL } from '../data/seasons'

const SEASON_1_TOP_PLAYER_BADGE = ACHIEVEMENTS.find(
  (item) => item.id === 'season-1-champion',
)!

type SeasonInfoModalProps = {
  onClose: () => void
}

export function SeasonInfoModal({ onClose }: SeasonInfoModalProps) {
  const titleId = useId()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return createPortal(
    <div
      className="season-info-modal__backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="season-info-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="season-info-modal__head">
          <h2 id={titleId} className="season-info-modal__title">
            Season 1
          </h2>
          <button
            type="button"
            className="season-info-modal__close"
            aria-label="Close"
            onClick={onClose}
          >
            <X size={16} strokeWidth={2.25} />
          </button>
        </div>

        <dl className="season-info-modal__details">
          <div className="season-info-modal__item">
            <dt className="season-info-modal__label">Period</dt>
            <dd className="season-info-modal__value">{SEASON_1_PERIOD_LABEL}</dd>
          </div>
          <div className="season-info-modal__item season-info-modal__item--prize">
            <dt className="season-info-modal__label">#1 prize</dt>
            <dd className="season-info-modal__prizes">
              <div className="season-info-modal__prize">
                <img
                  src={SEASON_1_TOP_PLAYER_BADGE.imageUrl}
                  alt=""
                  className="season-info-modal__prize-badge"
                  width={40}
                  height={40}
                  decoding="async"
                />
                <span className="season-info-modal__prize-text">
                  <span className="season-info-modal__prize-name">
                    {SEASON_1_TOP_PLAYER_BADGE.title}
                  </span>
                  <span className="season-info-modal__prize-note">
                    Solo leaderboard #1 when the season ends
                  </span>
                </span>
              </div>
              <div className="season-info-modal__prize">
                <span className="season-info-modal__prize-icon" aria-hidden>
                  <UtensilsCrossed size={20} strokeWidth={2} />
                </span>
                <span className="season-info-modal__prize-text">
                  <span className="season-info-modal__prize-name">Free Meal</span>
                  <span className="season-info-modal__prize-note">
                    For the Season 1 solo leaderboard champion
                  </span>
                </span>
              </div>
            </dd>
          </div>
        </dl>
      </div>
    </div>,
    document.body,
  )
}