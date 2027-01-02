import { useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import type { AchievementDefinition } from '../data/achievements'

type AchievementBadgeModalProps = {
  achievement: AchievementDefinition
  earned: boolean
  /** Shown under the description while locked (e.g. season end date). */
  statusNote?: string
  onClose: () => void
}

export function AchievementBadgeModal({
  achievement,
  earned,
  statusNote,
  onClose,
}: AchievementBadgeModalProps) {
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
      className="achievement-badge-modal__backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="achievement-badge-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="achievement-badge-modal__close"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={20} strokeWidth={2.5} />
        </button>

        <div
          className={`achievement-badge-modal__badge${
            earned ? ' achievement-badge-modal__badge--earned' : ''
          }`}
        >
          <img
            src={achievement.imageUrl}
            alt=""
            className="achievement-badge-modal__image"
            decoding="async"
          />
          {earned ? <span className="achievement-shine" aria-hidden /> : null}
        </div>

        <h4 id={titleId} className="achievement-badge-modal__title">
          {achievement.title}
        </h4>
        <p className="achievement-badge-modal__description">{achievement.description}</p>
        {statusNote ? (
          <p className="achievement-badge-modal__note">{statusNote}</p>
        ) : null}
        {!earned ? (
          <p className="achievement-badge-modal__status">Locked</p>
        ) : (
          <p className="achievement-badge-modal__status achievement-badge-modal__status--earned">
            Unlocked
          </p>
        )}
      </div>
    </div>,
    document.body,
  )
}